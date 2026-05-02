/**
 * Shared Test Utilities
 * Reusable helpers across all test suites.
 */

const fs   = require('fs');
const path = require('path');

// ─── Wait Helpers ─────────────────────────────────────────────────────────

/**
 * Wait for a network request matching a URL pattern.
 * @param {import('@playwright/test').Page} page
 * @param {string|RegExp} urlPattern
 * @param {number} timeout
 */
async function waitForApiCall(page, urlPattern, timeout = 10000) {
  return page.waitForResponse(
    (response) =>
      (typeof urlPattern === 'string'
        ? response.url().includes(urlPattern)
        : urlPattern.test(response.url())) && response.status() < 400,
    { timeout }
  );
}

// ─── Screenshot Helpers ───────────────────────────────────────────────────

/**
 * Take a full-page screenshot with a timestamped filename.
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 */
async function takeScreenshot(page, name) {
  const dir = path.join(__dirname, '..', 'reports', 'screenshots');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const filename = `${name}-${Date.now()}.png`;
  await page.screenshot({ path: path.join(dir, filename), fullPage: true });
  console.log(`📸 Screenshot saved: ${filename}`);
}

// ─── Performance Helpers ──────────────────────────────────────────────────

/**
 * Collect Navigation Timing API metrics.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<object>} timing object
 */
async function collectTimingMetrics(page) {
  return page.evaluate(() => {
    const t = performance.timing;
    return {
      TTFB:        t.responseStart - t.requestStart,
      DOMLoaded:   t.domContentLoadedEventEnd - t.navigationStart,
      FullLoad:    t.loadEventEnd - t.navigationStart,
      DNS:         t.domainLookupEnd - t.domainLookupStart,
      TCP:         t.connectEnd - t.connectStart,
    };
  });
}

// ─── API Helpers ──────────────────────────────────────────────────────────

/**
 * Make a timed API request and return response + latency.
 * @param {import('@playwright/test').APIRequestContext} request
 * @param {string} url
 * @param {object} options - fetch options
 * @returns {Promise<{response, latencyMs}>}
 */
async function timedRequest(request, url, options = {}) {
  const start    = Date.now();
  const response = await request.fetch(url, options);
  const latencyMs = Date.now() - start;
  return { response, latencyMs };
}

// ─── DOM Helpers ──────────────────────────────────────────────────────────

/**
 * Scroll page to bottom and back to top (triggers lazy-load).
 * @param {import('@playwright/test').Page} page
 */
async function scrollToBottomAndTop(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let totalHeight = 0;
      const distance  = 200;
      const timer = setInterval(() => {
        window.scrollBy(0, distance);
        totalHeight += distance;
        if (totalHeight >= document.body.scrollHeight) {
          clearInterval(timer);
          window.scrollTo(0, 0);
          resolve();
        }
      }, 100);
    });
  });
}

/**
 * Check if an element is visible in the viewport.
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 */
async function isInViewport(page, selector) {
  return page.evaluate((sel) => {
    const el   = document.querySelector(sel);
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      rect.top    >= 0 &&
      rect.left   >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right  <= (window.innerWidth  || document.documentElement.clientWidth)
    );
  }, selector);
}

// ─── Report Helpers ───────────────────────────────────────────────────────

/**
 * Write a JSON summary report to the reports directory.
 * @param {string} filename
 * @param {object} data
 */
function writeReport(filename, data) {
  const dir = path.join(__dirname, '..', 'reports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, filename),
    JSON.stringify({ timestamp: new Date().toISOString(), ...data }, null, 2)
  );
  console.log(`📄 Report saved: ${filename}`);
}

module.exports = {
  waitForApiCall,
  takeScreenshot,
  collectTimingMetrics,
  timedRequest,
  scrollToBottomAndTop,
  isInViewport,
  writeReport,
};
