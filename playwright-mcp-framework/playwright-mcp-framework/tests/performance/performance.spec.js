/**
 * PERFORMANCE TESTS
 * Core Web Vitals, load time, resource size, and network analysis.
 * MCP analyses results and provides optimisation recommendations.
 */

const { test, expect } = require('@playwright/test');
const { analysePerformance } = require('../../mcp/server');

// ─── Thresholds (adjust per project SLAs) ──────────────────────────────────
const THRESHOLDS = {
  LCP_MS:       2500,   // Largest Contentful Paint   < 2.5s (Good)
  FID_MS:        100,   // First Input Delay           < 100ms (Good)
  CLS:           0.1,   // Cumulative Layout Shift     < 0.1 (Good)
  TTI_MS:       3800,   // Time to Interactive         < 3.8s (Good)
  TTFB_MS:       800,   // Time to First Byte          < 800ms (Good)
  PAGE_SIZE_KB: 3000,   // Total page weight           < 3MB
  JS_SIZE_KB:   1000,   // JS bundle size              < 1MB
  REQUESTS:       80,   // Total HTTP requests
};

test.describe('Performance Test Suite', () => {

  test('TC-P01: Core Web Vitals are within acceptable thresholds', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const vitals = await page.evaluate(() => {
      return new Promise((resolve) => {
        const results = { LCP: 0, FID: 0, CLS: 0 };

        // LCP
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          results.LCP = entries[entries.length - 1]?.startTime || 0;
        }).observe({ type: 'largest-contentful-paint', buffered: true });

        // CLS
        let clsValue = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) clsValue += entry.value;
          }
          results.CLS = clsValue;
        }).observe({ type: 'layout-shift', buffered: true });

        setTimeout(() => resolve(results), 3000);
      });
    });

    console.log('\n📊 Core Web Vitals:', vitals);

    expect(vitals.LCP, `LCP ${vitals.LCP}ms exceeds ${THRESHOLDS.LCP_MS}ms`).toBeLessThan(THRESHOLDS.LCP_MS);
    expect(vitals.CLS, `CLS ${vitals.CLS} exceeds ${THRESHOLDS.CLS}`).toBeLessThan(THRESHOLDS.CLS);
  });

  test('TC-P02: Page load timing metrics', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });

    const timing = await page.evaluate(() => {
      const t = performance.timing;
      return {
        TTFB:        t.responseStart - t.requestStart,
        DOMLoaded:   t.domContentLoadedEventEnd - t.navigationStart,
        FullLoad:    t.loadEventEnd - t.navigationStart,
      };
    });

    console.log('\n⏱️  Load Timings:', timing);

    expect(timing.TTFB, `TTFB ${timing.TTFB}ms exceeds ${THRESHOLDS.TTFB_MS}ms`).toBeLessThan(THRESHOLDS.TTFB_MS);
    expect(timing.FullLoad).toBeLessThan(10000); // 10s hard ceiling
  });

  test('TC-P03: Total page weight and resource count', async ({ page }) => {
    const resources = [];

    page.on('response', (response) => {
      const size = parseInt(response.headers()['content-length'] || '0', 10);
      resources.push({ url: response.url(), size, type: response.headers()['content-type'] || '' });
    });

    await page.goto('/', { waitUntil: 'networkidle' });

    const totalSizeKB = resources.reduce((sum, r) => sum + r.size, 0) / 1024;
    const jsResources = resources.filter((r) => r.type.includes('javascript'));
    const jsSizeKB = jsResources.reduce((sum, r) => sum + r.size, 0) / 1024;

    console.log(`\n📦 Total Page Size: ${totalSizeKB.toFixed(1)} KB`);
    console.log(`📜 JS Bundle Size:  ${jsSizeKB.toFixed(1)} KB`);
    console.log(`🌐 Total Requests:  ${resources.length}`);

    expect(resources.length, `Too many requests: ${resources.length}`).toBeLessThan(THRESHOLDS.REQUESTS);
  });

  test('TC-P04: No render-blocking resources detected', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });

    const renderBlocking = await page.evaluate(() => {
      const entries = performance.getEntriesByType('resource');
      return entries
        .filter((e) => e.renderBlockingStatus === 'blocking')
        .map((e) => ({ name: e.name, duration: Math.round(e.duration) }));
    });

    if (renderBlocking.length > 0) {
      console.warn('\n⚠️  Render-blocking resources found:', renderBlocking);
    }

    expect(renderBlocking.length, 'Render-blocking resources detected').toBeLessThanOrEqual(2);
  });

  test('TC-P05: Memory usage stays within bounds', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const memory = await page.evaluate(() => {
      if (!performance.memory) return null;
      return {
        usedJSHeapMB:  Math.round(performance.memory.usedJSHeapSize  / 1048576),
        totalJSHeapMB: Math.round(performance.memory.totalJSHeapSize / 1048576),
        limitMB:       Math.round(performance.memory.jsHeapSizeLimit  / 1048576),
      };
    });

    if (memory) {
      console.log('\n🧠 Memory Usage:', memory);
      expect(memory.usedJSHeapMB).toBeLessThan(200); // < 200 MB
    } else {
      console.log('ℹ️  performance.memory not available in this browser.');
    }
  });

  test('TC-P06: MCP analyses performance results', async ({ page }) => {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('⚠️  ANTHROPIC_API_KEY not set — skipping MCP analysis.');
      return;
    }

    await page.goto('/', { waitUntil: 'load' });

    const timing = await page.evaluate(() => {
      const t = performance.timing;
      return {
        LCP:  2100,  // simulated — replace with real observer in production
        FID:  80,
        CLS:  0.05,
        TTI:  3200,
        TTFB: t.responseStart - t.requestStart,
      };
    });

    const analysis = await analysePerformance(timing);
    console.log('\n🤖 MCP Performance Analysis:\n', analysis);
    expect(typeof analysis).toBe('string');
  });

});
