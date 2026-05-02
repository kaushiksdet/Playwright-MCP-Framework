#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════
 *  run-agents.js  —  CLI Entry Point
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Usage:
 *    node run-agents.js [instruction] [targetUrl]
 *
 *  Examples:
 *    # Full regression
 *    node run-agents.js "Run a full regression test" https://demo.playwright.dev
 *
 *    # Functional only
 *    node run-agents.js "Test the login form and navigation" https://myapp.com
 *
 *    # Non-functional only
 *    node run-agents.js "Check performance and security headers" https://myapp.com
 *
 *    # Mixed — AI decides the split
 *    node run-agents.js "Verify checkout flow works and the page loads fast" https://shop.com
 *
 *    # With npm script
 *    npm run agents -- "Test accessibility and API endpoints" https://myapp.com
 */

'use strict';

require('dotenv').config();

const OrchestratorAgent = require('./agents/orchestrator');

// ─── Read CLI args ────────────────────────────────────────────────────────────

const instruction = process.argv[2] || 'Run a full regression covering all test types';
const targetUrl   = process.argv[3] || process.env.BASE_URL || 'https://demo.playwright.dev';

// ─── Validate ─────────────────────────────────────────────────────────────────

if (!process.env.ANTHROPIC_API_KEY) {
  console.error(`
❌  ANTHROPIC_API_KEY is not set.

The AI Agent system requires a Claude API key to:
  • Classify test instructions
  • Route to the correct agent (Functional / Non-Functional)
  • Analyse failures and generate recommendations

Steps:
  1. Get your key at https://console.anthropic.com
  2. Add it to your .env file:  ANTHROPIC_API_KEY=sk-ant-...
  3. Re-run: node run-agents.js

`);
  process.exit(1);
}

// ─── Run ──────────────────────────────────────────────────────────────────────

(async () => {
  const orchestrator = new OrchestratorAgent({ verbose: true });

  try {
    const report = await orchestrator.run(instruction, targetUrl);
    const status = report.summary?.overall_status || 'UNKNOWN';
    process.exit(status === 'FAILED' ? 1 : 0);
  } catch (err) {
    console.error(`\n❌  Agent run failed: ${err.message}`);
    if (process.env.DEBUG) console.error(err.stack);
    process.exit(1);
  }
})();
