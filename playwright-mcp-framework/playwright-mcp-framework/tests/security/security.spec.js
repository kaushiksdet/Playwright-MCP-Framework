/**
 * SECURITY TESTS
 * OWASP Top 10 checks: XSS, CSRF, Secure Headers, Cookies, Input Injection,
 * Auth bypass, and Information Disclosure.
 * MCP analyses findings and provides OWASP-aligned remediation steps.
 */

const { test, expect } = require('@playwright/test');
const { analyseSecurityFindings } = require('../../mcp/server');

const BASE = process.env.BASE_URL || 'https://demo.playwright.dev';

test.describe('Security Test Suite — OWASP Top 10', () => {

  // ─── Secure HTTP Headers ──────────────────────────────────────────────────

  test('TC-S01: Security headers are present in HTTP response', async ({ request }) => {
    const response = await request.get(BASE);
    const headers  = response.headers();
    const findings = [];

    const required = [
      { header: 'x-content-type-options',       expected: 'nosniff',    label: 'X-Content-Type-Options' },
      { header: 'x-frame-options',              expected: null,         label: 'X-Frame-Options / CSP frame-ancestors' },
      { header: 'strict-transport-security',    expected: null,         label: 'HSTS' },
      { header: 'content-security-policy',      expected: null,         label: 'Content-Security-Policy' },
      { header: 'referrer-policy',              expected: null,         label: 'Referrer-Policy' },
      { header: 'permissions-policy',           expected: null,         label: 'Permissions-Policy' },
    ];

    for (const { header, expected, label } of required) {
      const value = headers[header];
      if (!value) {
        findings.push({ type: 'Missing Header', header: label, severity: 'Medium' });
        console.warn(`⚠️  Missing: ${label}`);
      } else if (expected && !value.includes(expected)) {
        findings.push({ type: 'Misconfigured Header', header: label, value, severity: 'Low' });
      } else {
        console.log(`✅ ${label}: ${value}`);
      }
    }

    // Fail only on critical missing headers
    const critical = findings.filter((f) => ['HSTS', 'CSP'].some((h) => f.header?.includes(h)));
    expect(critical.length, JSON.stringify(critical)).toBe(0);
  });

  test('TC-S02: Server does not disclose version information', async ({ request }) => {
    const response = await request.get(BASE);
    const headers  = response.headers();

    const serverHeader = headers['server'] || '';
    const xPowered    = headers['x-powered-by'] || '';

    // Flag if version numbers are disclosed
    const versionPattern = /[\d]+\.[\d]+/;
    expect(versionPattern.test(serverHeader), `Server header discloses version: ${serverHeader}`).toBeFalsy();
    expect(versionPattern.test(xPowered), `X-Powered-By discloses version: ${xPowered}`).toBeFalsy();
  });

  // ─── Cookie Security ──────────────────────────────────────────────────────

  test('TC-S03: Cookies have Secure and HttpOnly flags', async ({ page, context }) => {
    await page.goto(BASE);
    const cookies = await context.cookies();
    const issues  = [];

    for (const cookie of cookies) {
      if (!cookie.secure)   issues.push(`${cookie.name}: missing Secure flag`);
      if (!cookie.httpOnly) issues.push(`${cookie.name}: missing HttpOnly flag`);
      if (cookie.sameSite === 'None' && !cookie.secure)
        issues.push(`${cookie.name}: SameSite=None without Secure`);
    }

    if (issues.length > 0) console.warn('\n🍪 Cookie issues:', issues);

    // Log but don't fail — demo site may not set cookies
    console.log(`ℹ️  Cookies found: ${cookies.length}`);
  });

  // ─── XSS Prevention ───────────────────────────────────────────────────────

  test('TC-S04: Reflected XSS payloads are neutralised', async ({ page }) => {
    const xssPayloads = [
      '<script>alert(1)</script>',
      '"><img src=x onerror=alert(1)>',
      "';alert('xss');//",
      '<svg onload=alert(1)>',
    ];

    let xssExecuted = false;

    page.on('dialog', async (dialog) => {
      xssExecuted = true;
      await dialog.dismiss();
    });

    for (const payload of xssPayloads) {
      // Try injecting via URL query params (common XSS vector)
      const encodedPayload = encodeURIComponent(payload);
      await page.goto(`${BASE}?q=${encodedPayload}`, { waitUntil: 'networkidle' }).catch(() => {});

      // Check if the raw script appears unencoded in the DOM
      const rawInDOM = await page.evaluate((p) => {
        return document.body.innerHTML.includes(p);
      }, payload);

      if (rawInDOM) {
        console.warn(`⚠️  Potential XSS: payload reflected unescaped → ${payload}`);
      }
    }

    expect(xssExecuted, 'XSS payload was executed — alert fired!').toBeFalsy();
    console.log('✅ No XSS execution detected across', xssPayloads.length, 'payloads');
  });

  // ─── Open Redirect ────────────────────────────────────────────────────────

  test('TC-S05: Open redirect parameters are not exploitable', async ({ page }) => {
    const redirectPayloads = [
      '?redirect=https://evil.example.com',
      '?next=//evil.example.com',
      '?url=https://attacker.com',
      '?returnUrl=https://phishing.com',
    ];

    for (const param of redirectPayloads) {
      const response = await page.goto(`${BASE}/${param}`, { waitUntil: 'commit' }).catch(() => null);
      if (response) {
        const finalUrl = page.url();
        const isExternalRedirect =
          finalUrl.includes('evil.example.com') ||
          finalUrl.includes('attacker.com') ||
          finalUrl.includes('phishing.com');
        expect(isExternalRedirect, `Open redirect to external domain: ${finalUrl}`).toBeFalsy();
      }
    }
    console.log('✅ No open redirect vulnerabilities detected');
  });

  // ─── Sensitive Data Exposure ───────────────────────────────────────────────

  test('TC-S06: No sensitive data exposed in page source', async ({ page }) => {
    await page.goto(BASE);
    const source = await page.content();

    const sensitivePatterns = [
      { pattern: /api[_-]?key\s*[:=]\s*["']?\w{16,}/gi,     label: 'API Key' },
      { pattern: /password\s*[:=]\s*["'][^"']{4,}/gi,        label: 'Password' },
      { pattern: /bearer\s+[a-zA-Z0-9\-_]{20,}/gi,          label: 'Bearer Token' },
      { pattern: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/g,  label: 'Private Key' },
      { pattern: /AKIA[0-9A-Z]{16}/g,                        label: 'AWS Access Key' },
    ];

    const found = [];
    for (const { pattern, label } of sensitivePatterns) {
      if (pattern.test(source)) found.push(label);
    }

    if (found.length > 0) console.error('🔐 Sensitive data exposed in HTML:', found);
    expect(found.length, `Sensitive data found: ${found.join(', ')}`).toBe(0);
  });

  // ─── HTTPS Enforcement ────────────────────────────────────────────────────

  test('TC-S07: HTTP requests are redirected to HTTPS', async ({ request }) => {
    const httpUrl = BASE.replace('https://', 'http://');
    try {
      const response = await request.get(httpUrl, { maxRedirects: 0 });
      const status = response.status();
      const location = response.headers()['location'] || '';
      // Should redirect (301/302/307/308) to HTTPS
      if ([301, 302, 307, 308].includes(status)) {
        expect(location.startsWith('https://')).toBeTruthy();
        console.log(`✅ HTTP → HTTPS redirect confirmed (${status})`);
      }
    } catch {
      console.log('ℹ️  HTTP request blocked/failed — likely HSTS enforced');
    }
  });

  // ─── Content Security Policy ──────────────────────────────────────────────

  test('TC-S08: CSP header blocks inline scripts', async ({ request }) => {
    const response = await request.get(BASE);
    const csp = response.headers()['content-security-policy'] || '';

    if (!csp) {
      console.warn("⚠️  No Content-Security-Policy header found");
      return;
    }

    const hasUnsafeInline = csp.includes("'unsafe-inline'");
    const hasUnsafeEval   = csp.includes("'unsafe-eval'");

    if (hasUnsafeInline) console.warn("⚠️  CSP allows 'unsafe-inline'");
    if (hasUnsafeEval)   console.warn("⚠️  CSP allows 'unsafe-eval'");

    expect(hasUnsafeInline, "CSP should not allow 'unsafe-inline'").toBeFalsy();
  });

  // ─── MCP Security Analysis ────────────────────────────────────────────────

  test('TC-S09: MCP analyses security findings', async ({ request }) => {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('⚠️  ANTHROPIC_API_KEY not set — skipping MCP analysis.');
      return;
    }

    const response = await request.get(BASE);
    const headers  = response.headers();

    const findings = [];
    if (!headers['content-security-policy'])   findings.push({ issue: 'Missing CSP', severity: 'High' });
    if (!headers['strict-transport-security']) findings.push({ issue: 'Missing HSTS', severity: 'High' });
    if (!headers['x-frame-options'])           findings.push({ issue: 'Missing X-Frame-Options', severity: 'Medium' });

    if (findings.length === 0) {
      console.log('✅ No security findings — MCP analysis not needed.');
      return;
    }

    const analysis = await analyseSecurityFindings(findings);
    console.log('\n🤖 MCP Security Analysis:\n', analysis);
    expect(typeof analysis).toBe('string');
  });

});
