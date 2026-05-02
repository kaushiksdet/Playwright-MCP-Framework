/**
 * ═══════════════════════════════════════════════════════════════════
 *  NON-FUNCTIONAL AGENT  —  Multi-Suite Specialist
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Responsibilities:
 *  • Receive a list of suites from the Orchestrator
 *    (performance | api | accessibility | security — any combination)
 *  • Use Claude (tool_use) to:
 *      - Prioritise suite execution order
 *      - Configure suite-specific thresholds dynamically
 *      - Interpret results and produce remediation plans
 *  • Execute each Playwright non-functional suite
 *  • Return structured per-suite results to Orchestrator
 */

'use strict';

const Anthropic   = require('@anthropic-ai/sdk');
const { execSync } = require('child_process');
const path         = require('path');
require('dotenv').config();

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Tool definitions ─────────────────────────────────────────────────────────

const NONFUNCTIONAL_TOOLS = [
  {
    name: 'plan_nonfunctional_suites',
    description: 'Plan the execution order and configuration for non-functional test suites.',
    input_schema: {
      type: 'object',
      properties: {
        execution_order: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['performance', 'api', 'accessibility', 'security'],
          },
          description: 'Ordered list of suites to execute (most impactful first)',
        },
        suite_configs: {
          type: 'object',
          description: 'Per-suite dynamic configuration',
          properties: {
            performance: {
              type: 'object',
              properties: {
                lcp_threshold_ms:  { type: 'number' },
                ttfb_threshold_ms: { type: 'number' },
                cls_threshold:     { type: 'number' },
              },
            },
            api: {
              type: 'object',
              properties: {
                latency_sla_ms:      { type: 'number' },
                concurrent_requests: { type: 'number' },
              },
            },
            accessibility: {
              type: 'object',
              properties: {
                wcag_level:    { type: 'string', enum: ['A', 'AA', 'AAA'] },
                fail_on_minor: { type: 'boolean' },
              },
            },
            security: {
              type: 'object',
              properties: {
                check_headers: { type: 'boolean' },
                check_xss:     { type: 'boolean' },
                check_csrf:    { type: 'boolean' },
                check_cookies: { type: 'boolean' },
              },
            },
          },
        },
        reasoning: {
          type: 'string',
          description: 'Why this order and configuration was chosen',
        },
      },
      required: ['execution_order', 'reasoning'],
    },
  },
  {
    name: 'interpret_suite_results',
    description: 'Interpret results from a completed non-functional suite and classify severity.',
    input_schema: {
      type: 'object',
      properties: {
        suite:    { type: 'string' },
        status:   { type: 'string', enum: ['passed', 'failed', 'partial'] },
        severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low', 'none'] },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              issue:          { type: 'string' },
              impact:         { type: 'string' },
              remediation:    { type: 'string' },
              owasp_category: { type: 'string', description: 'OWASP / WCAG ref if applicable' },
            },
            required: ['issue', 'impact', 'remediation'],
          },
        },
        should_block_release: {
          type: 'boolean',
          description: 'Whether these results should block a production release',
        },
      },
      required: ['suite', 'status', 'severity', 'findings', 'should_block_release'],
    },
  },
];

// ─── Suite → Playwright test path mapping ─────────────────────────────────────

const SUITE_MAP = {
  performance   : 'tests/performance/',
  api           : 'tests/api/',
  accessibility : 'tests/accessibility/',
  security      : 'tests/security/',
};

class NonFunctionalAgent {
  constructor(options = {}) {
    this.model   = 'claude-sonnet-4-20250514';
    this.verbose = options.verbose ?? true;
    this.conversationHistory = [];
  }

  log(emoji, message, data = null) {
    if (this.verbose) {
      console.log(`\n${emoji}  [NON-FUNCTIONAL AGENT] ${message}`);
      if (data) console.log(JSON.stringify(data, null, 2));
    }
  }

  // ── Step 1: AI plans suite order and config ───────────────────────────────

  async planSuites(suites) {
    this.log('🤔', `Planning execution for suites: [${suites.join(', ')}]`);

    const systemPrompt = `You are a non-functional QA specialist AI agent.
You manage: Performance, API, Accessibility, and Security test suites.

Planning rules:
- API tests are fastest — run first to catch broken endpoints early
- Performance tests need a stable app — run after API
- Accessibility scans are thorough — run after performance
- Security tests are last — they're comprehensive and slowest
- If only one suite is requested, run it with default config
- Always use plan_nonfunctional_suites tool to return your plan.`;

    this.conversationHistory.push({
      role: 'user',
      content: `Plan the execution for these non-functional suites: ${suites.join(', ')}. Apply smart defaults for each suite configuration.`,
    });

    const response = await client.messages.create({
      model      : this.model,
      max_tokens : 1024,
      system     : systemPrompt,
      tools      : NONFUNCTIONAL_TOOLS,
      tool_choice: { type: 'any' },
      messages   : this.conversationHistory,
    });

    const toolUse = response.content.find((b) => b.type === 'tool_use');
    if (!toolUse) throw new Error('Non-functional agent failed to plan suites');

    this.log('📋', 'Suite plan created', toolUse.input);

    this.conversationHistory.push({ role: 'assistant', content: response.content });
    this.conversationHistory.push({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: 'Plan accepted' }],
    });

    return toolUse.input;
  }

  // ── Step 2: Execute a single Playwright suite ────────────────────────────

  async executeSuite(suite, targetUrl, config = {}) {
    this.log('▶️ ', `Executing [${suite.toUpperCase()}] suite...`);

    const suitePath = SUITE_MAP[suite];
    if (!suitePath) throw new Error(`Unknown suite: ${suite}`);

    // Inject dynamic thresholds as environment vars
    const env = {
      ...process.env,
      BASE_URL     : targetUrl,
      API_BASE_URL : process.env.API_BASE_URL || 'https://jsonplaceholder.typicode.com',
      // Spread suite-specific config as env vars
      ...(config.lcp_threshold_ms  && { PERF_LCP_MS:    String(config.lcp_threshold_ms) }),
      ...(config.ttfb_threshold_ms && { PERF_TTFB_MS:   String(config.ttfb_threshold_ms) }),
      ...(config.latency_sla_ms    && { API_LATENCY_MS:  String(config.latency_sla_ms) }),
      ...(config.wcag_level        && { A11Y_WCAG_LEVEL: config.wcag_level }),
    };

    try {
      const output = execSync(
        `npx playwright test ${suitePath} --reporter=json --quiet --project=${suite}`,
        { env, cwd: path.resolve(__dirname, '../..'), timeout: 180_000, encoding: 'utf8' }
      );
      return { suite, status: 'passed', output, failures: [] };
    } catch (err) {
      const output   = err.stdout || '';
      const failures = this._parseFailures(output, suite);
      return { suite, status: 'failed', output, failures };
    }
  }

  _parseFailures(output, suite) {
    try {
      const json = JSON.parse(output);
      return (json.suites || [])
        .flatMap((s) => s.specs || [])
        .filter((spec) => spec.ok === false)
        .map((spec) => ({
          suite,
          title: spec.title,
          error: spec.tests?.[0]?.results?.[0]?.error?.message || 'Unknown',
        }));
    } catch {
      return [];
    }
  }

  // ── Step 3: AI interprets results per suite ───────────────────────────────

  async interpretResults(executionResult) {
    this.log('🔍', `Interpreting [${executionResult.suite.toUpperCase()}] results...`);

    const failureSummary = executionResult.failures.length > 0
      ? executionResult.failures.map((f) => `• ${f.title}: ${f.error}`).join('\n')
      : 'No failures detected.';

    this.conversationHistory.push({
      role: 'user',
      content: `The ${executionResult.suite} suite finished with status: ${executionResult.status}.
Failures:\n${failureSummary}

Use interpret_suite_results to classify severity and provide remediation steps.`,
    });

    const response = await client.messages.create({
      model      : this.model,
      max_tokens : 1024,
      tools      : NONFUNCTIONAL_TOOLS,
      tool_choice: { type: 'any' },
      messages   : this.conversationHistory,
    });

    const toolUse = response.content.find((b) => b.type === 'tool_use');

    this.conversationHistory.push({ role: 'assistant', content: response.content });
    if (toolUse) {
      this.conversationHistory.push({
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: 'Interpretation noted' }],
      });
      this.log('💡', `${executionResult.suite} interpretation`, toolUse.input);
      return toolUse.input;
    }

    return { suite: executionResult.suite, status: executionResult.status, findings: [], should_block_release: false };
  }

  // ── Main run ──────────────────────────────────────────────────────────────

  async run({ targetUrl, suites }) {
    this.log('🚀', `Starting Non-Functional Agent | Suites: [${suites.join(', ')}] | URL: ${targetUrl}`);
    const start = Date.now();

    const plan         = await this.planSuites(suites);
    const orderedSuites = plan.execution_order.filter((s) => suites.includes(s));
    const suiteResults  = [];

    for (const suite of orderedSuites) {
      const config      = plan.suite_configs?.[suite] || {};
      const execution   = await this.executeSuite(suite, targetUrl, config);
      const interpreted = await this.interpretResults(execution);
      suiteResults.push({ ...execution, interpretation: interpreted });
    }

    const blockers = suiteResults.filter((r) => r.interpretation?.should_block_release);

    const result = {
      agent        : 'NonFunctionalAgent',
      overallStatus: blockers.length > 0 ? 'failed' : 'passed',
      plan,
      suiteResults,
      blockers     : blockers.map((b) => b.suite),
      durationMs   : Date.now() - start,
    };

    this.log('🏁', `Non-Functional Agent done — ${result.overallStatus.toUpperCase()} | Blockers: [${result.blockers.join(', ') || 'none'}]`);
    return result;
  }
}

module.exports = NonFunctionalAgent;
