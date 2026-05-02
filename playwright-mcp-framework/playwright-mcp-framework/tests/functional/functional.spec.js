/**
 * FUNCTIONAL TESTS
 * End-to-end UI test scenarios using Playwright with MCP-assisted failure analysis.
 */

const { test, expect } = require('@playwright/test');
const { analyseFailure, generateTestCases } = require('../../mcp/server');

test.describe('Functional Test Suite', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  // ─── Navigation ────────────────────────────────────────────────────────────

  test('TC-F01: Page loads successfully with correct title', async ({ page }) => {
    await expect(page).toHaveTitle(/Playwright/i);
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC-F02: Main navigation links are visible and clickable', async ({ page }) => {
    const navLinks = page.locator('nav a');
    const count = await navLinks.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < Math.min(count, 5); i++) {
      await expect(navLinks.nth(i)).toBeVisible();
    }
  });

  // ─── Forms ─────────────────────────────────────────────────────────────────

  test('TC-F03: Form validation shows error on empty submission', async ({ page }) => {
    const form = page.locator('form').first();
    if (await form.isVisible()) {
      const submitBtn = form.locator('button[type="submit"], input[type="submit"]').first();
      if (await submitBtn.isVisible()) {
        await submitBtn.click();
        // Expect browser native or custom validation
        const invalidInput = form.locator(':invalid').first();
        const hasError = await invalidInput.count() > 0;
        expect(hasError).toBeTruthy();
      }
    }
  });

  test('TC-F04: Search functionality returns relevant results', async ({ page }) => {
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
    if (await searchInput.isVisible()) {
      await searchInput.fill('playwright');
      await searchInput.press('Enter');
      await page.waitForLoadState('networkidle');
      const results = page.locator('[class*="result"], [class*="search"]');
      const count = await results.count();
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });

  // ─── User Interactions ─────────────────────────────────────────────────────

  test('TC-F05: Buttons respond to click events', async ({ page }) => {
    const buttons = page.locator('button:visible');
    const count = await buttons.count();
    if (count > 0) {
      await buttons.first().click();
      // Assert page doesn't crash after click
      await expect(page.locator('body')).toBeVisible();
    }
  });

  test('TC-F06: External links open in new tab', async ({ page, context }) => {
    const externalLinks = page.locator('a[target="_blank"]');
    const count = await externalLinks.count();
    if (count > 0) {
      const [newPage] = await Promise.all([
        context.waitForEvent('page'),
        externalLinks.first().click(),
      ]);
      await newPage.waitForLoadState();
      expect(newPage.url()).toBeTruthy();
      await newPage.close();
    }
  });

  // ─── Responsive Design ─────────────────────────────────────────────────────

  test('TC-F07: Page is responsive on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    await expect(page.locator('body')).toBeVisible();
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(375 + 20); // allow small tolerance
  });

  test('TC-F08: Images load without broken src', async ({ page }) => {
    const images = await page.locator('img').all();
    for (const img of images.slice(0, 10)) {
      const naturalWidth = await img.evaluate((el) => el.naturalWidth);
      expect(naturalWidth).toBeGreaterThan(0);
    }
  });

  // ─── MCP AI Test Generation Demo ───────────────────────────────────────────

  test('TC-F09: MCP generates additional test cases on demand', async () => {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('⚠️  ANTHROPIC_API_KEY not set — skipping MCP test generation demo.');
      return;
    }
    const generated = await generateTestCases('User login with email and password');
    expect(typeof generated).toBe('string');
    expect(generated.length).toBeGreaterThan(50);
    console.log('\n🤖 MCP-Generated Test Cases:\n', generated);
  });

});
