/**
 * Agent System Configuration
 * Central registry for all agent settings, routing rules, and thresholds.
 */

module.exports = {

  // ─── Model ──────────────────────────────────────────────────────────────────
  model: 'claude-sonnet-4-20250514',
  maxTokens: 1024,

  // ─── Routing Keywords ────────────────────────────────────────────────────────
  // Used as fallback if Claude API is unavailable (keyword-based routing)
  routing: {
    functional: [
      'ui', 'e2e', 'end-to-end', 'login', 'navigation', 'form', 'button',
      'click', 'page', 'browser', 'user flow', 'smoke', 'regression',
      'mobile', 'responsive', 'search', 'checkout', 'signup', 'menu',
    ],
    performance: [
      'performance', 'speed', 'load time', 'lcp', 'fid', 'cls', 'ttfb',
      'core web vitals', 'web vitals', 'lighthouse', 'slow', 'fast', 'latency',
      'memory', 'render', 'blocking', 'bundle size', 'weight',
    ],
    api: [
      'api', 'endpoint', 'rest', 'graphql', 'request', 'response', 'status code',
      'json', 'crud', 'post', 'put', 'patch', 'delete', 'get', 'http',
      'schema', 'contract', 'backend', 'server',
    ],
    accessibility: [
      'accessibility', 'a11y', 'wcag', 'aria', 'screen reader', 'keyboard',
      'colour contrast', 'color contrast', 'alt text', 'focus', 'landmark',
      'tab order', 'disability', 'inclusive', 'axe',
    ],
    security: [
      'security', 'owasp', 'xss', 'csrf', 'injection', 'auth', 'authentication',
      'headers', 'cookies', 'https', 'hsts', 'csp', 'content security',
      'vulnerability', 'penetration', 'pentest', 'sensitive data', 'redirect',
    ],
  },

  // ─── Default Thresholds (overridable by AI agent) ───────────────────────────
  thresholds: {
    performance: {
      lcp_ms:       2500,
      fid_ms:        100,
      cls:           0.1,
      ttfb_ms:       800,
      tti_ms:       3800,
      page_size_kb: 3000,
      requests:       80,
    },
    api: {
      latency_ms:        3000,
      concurrent_req:      10,
      max_response_size: 1024 * 1024, // 1MB
    },
    accessibility: {
      wcag_level:    'AA',
      fail_on_minor: false,
    },
  },

  // ─── Execution Strategy ──────────────────────────────────────────────────────
  execution: {
    // Default priority when AI doesn't specify
    defaultPriority: 'functional_first',
    // Timeout per suite (ms)
    suiteTimeouts: {
      functional   : 120_000,
      performance  : 180_000,
      api          :  60_000,
      accessibility: 120_000,
      security     : 180_000,
    },
    // Max retries on flaky tests
    retries: {
      functional: 1,
      default   : 0,
    },
  },

  // ─── Report Settings ─────────────────────────────────────────────────────────
  reports: {
    dir            : './reports',
    orchestrator   : 'orchestrator-report.json',
    functional     : 'functional-report.json',
    nonfunctional  : 'nonfunctional-report.json',
    retentionDays  : 30,
  },
};
