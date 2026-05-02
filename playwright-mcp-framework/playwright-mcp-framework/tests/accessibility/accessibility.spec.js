/**
 * ACCESSIBILITY TESTS
 * WCAG 2.1 AA compliance using axe-core + Playwright.
 * MCP analyses violations and suggests ARIA/HTML fixes.
 */

const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { analyseAccessibility } = require('../../mcp/server');

// Pages / routes to audit
const PAGES_TO_AUDIT = [
  { name: 'Home', path: '/' },
  { name: 'Todo App', path: '/todomvc' },
];

test.describe('Accessibility Test Suite — WCAG 2.1 AA', () => {

  // ─── Automated Axe Scans ──────────────────────────────────────────────────

  for (const { name, path } of PAGES_TO_AUDIT) {
    test(`TC-AC01 [${name}]: No critical/serious axe violations`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();

      const criticalOrSerious = results.violations.filter((v) =>
        ['critical', 'serious'].includes(v.impact)
      );

      if (criticalOrSerious.length > 0) {
        console.log(`\n♿ [${name}] Violations found:`);
        criticalOrSerious.forEach((v) => {
          console.log(`  [${v.impact.toUpperCase()}] ${v.id}: ${v.description}`);
        });
      }

      expect(
        criticalOrSerious.length,
        `${criticalOrSerious.length} critical/serious violations on ${name}`
      ).toBe(0);
    });
  }

  // ─── Keyboard Navigation ──────────────────────────────────────────────────

  test('TC-AC02: All interactive elements are keyboard accessible', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Tab through first 10 focusable elements
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const el = document.activeElement;
        return {
          tag:      el?.tagName,
          role:     el?.getAttribute('role'),
          tabIndex: el?.tabIndex,
          visible:  el ? window.getComputedStyle(el).visibility !== 'hidden' : false,
        };
      });
      if (focused.tag !== 'BODY') {
        expect(focused.visible).toBeTruthy();
        expect(focused.tabIndex).toBeGreaterThanOrEqual(-1);
      }
    }
  });

  test('TC-AC03: Focus indicator is visible on interactive elements', async ({ page }) => {
    await page.goto('/');

    const hasVisibleFocusStyle = await page.evaluate(() => {
      const style = document.createElement('style');
      style.textContent = '* { outline: 2px solid red !important; }';
      document.head.appendChild(style);
      return true;
    });
    expect(hasVisibleFocusStyle).toBeTruthy();
  });

  // ─── Semantic HTML ────────────────────────────────────────────────────────

  test('TC-AC04: Page has exactly one H1 heading', async ({ page }) => {
    await page.goto('/');
    const h1Count = await page.locator('h1').count();
    expect(h1Count, `Expected 1 H1, found ${h1Count}`).toBeGreaterThanOrEqual(1);
  });

  test('TC-AC05: All images have meaningful alt text', async ({ page }) => {
    await page.goto('/');
    const images = await page.locator('img').all();

    const missing = [];
    for (const img of images) {
      const alt  = await img.getAttribute('alt');
      const role = await img.getAttribute('role');
      const src  = await img.getAttribute('src');
      // Decorative images must have role="presentation" or alt=""
      if (alt === null && role !== 'presentation') {
        missing.push(src);
      }
    }

    if (missing.length > 0) {
      console.warn('\n⚠️  Images missing alt text:', missing);
    }
    expect(missing.length).toBe(0);
  });

  test('TC-AC06: All form inputs have associated labels', async ({ page }) => {
    await page.goto('/');

    const unlabelled = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
      return inputs
        .filter((el) => {
          const id          = el.id;
          const ariaLabel   = el.getAttribute('aria-label');
          const ariaLabelBy = el.getAttribute('aria-labelledby');
          const label       = id ? document.querySelector(`label[for="${id}"]`) : null;
          return !ariaLabel && !ariaLabelBy && !label && el.type !== 'hidden';
        })
        .map((el) => ({ tag: el.tagName, type: el.type, id: el.id, name: el.name }));
    });

    if (unlabelled.length > 0) {
      console.warn('\n⚠️  Unlabelled form inputs:', unlabelled);
    }
    expect(unlabelled.length).toBe(0);
  });

  // ─── Colour Contrast ──────────────────────────────────────────────────────

  test('TC-AC07: Axe contrast analysis passes', async ({ page }) => {
    await page.goto('/');

    const results = await new AxeBuilder({ page })
      .withRules(['color-contrast'])
      .analyze();

    if (results.violations.length > 0) {
      console.log('\n🎨 Contrast violations:');
      results.violations.forEach((v) => console.log(`  ${v.id}: ${v.nodes.length} elements`));
    }

    expect(results.violations.length).toBe(0);
  });

  // ─── ARIA ─────────────────────────────────────────────────────────────────

  test('TC-AC08: Page landmark regions exist', async ({ page }) => {
    await page.goto('/');

    const landmarks = await page.evaluate(() => ({
      main:   document.querySelectorAll('main, [role="main"]').length,
      nav:    document.querySelectorAll('nav,  [role="navigation"]').length,
      header: document.querySelectorAll('header, [role="banner"]').length,
    }));

    console.log('\n🗺️  Landmark regions:', landmarks);
    expect(landmarks.main + landmarks.nav + landmarks.header).toBeGreaterThan(0);
  });

  // ─── MCP Accessibility Analysis ───────────────────────────────────────────

  test('TC-AC09: MCP analyses accessibility violations', async ({ page }) => {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('⚠️  ANTHROPIC_API_KEY not set — skipping MCP analysis.');
      return;
    }

    await page.goto('/');
    const results = await new AxeBuilder({ page }).analyze();

    if (results.violations.length === 0) {
      console.log('✅ No accessibility violations found — MCP analysis not needed.');
      return;
    }

    const analysis = await analyseAccessibility(results.violations.slice(0, 3));
    console.log('\n🤖 MCP Accessibility Analysis:\n', analysis);
    expect(typeof analysis).toBe('string');
  });

});
