/**
 * ═══════════════════════════════════════════════════════════════════
 *  FUNCTIONAL AGENT  —  UI / E2E Test Specialist
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Responsibilities:
 *  • Receive scenarios from the Orchestrator
 *  • Use Claude (multi-turn + tool_use) to:
 *      - Map natural-language scenarios to test IDs
 *      - Generate new Playwright test cases on the fly
 *      - Decide which test cases to skip vs run
 *  • Execute chosen test cases via Playwright CLI
 *  • Analyse failures and suggest fixes
 *  • Return structured results to Orchestrator
 */

'use strict';

const Anthropic = require('@anthropic-ai/sdk');
const { execSync } = require('child_process');
const path = require('path');
require('dotenv').config();

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Tool definitions ─────────────────────────────────────────────────────────

const FUNCTIONAL_TOOLS = [
  {
    name: 'select_test_cases',
    description: 'Select which functional test cases to run based on the scenarios requested.',
    input_schema: {
      type: 'object',
      properties: {
        selected_tests: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id:          { type: 'string', description: 'Test ID e.g. TC-F01' },
              description: { type: 'string' },
              reason:      { type: 'string', description: 'Why this test is relevant' },
            },
            required: ['id', 'description'],
          },
        },
        skipped_tests: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id:     { type: 'string' },
              reason: { type: 'string' },
            },
          },
        },
        generate_new: {
          type: 'boolean',
          description: 'Whether to generate new test cases using AI',
        },
        new_test_description: {
          type: 'string',
          description: 'Feature description for generating new tests (if generate_new is true)',
        },
      },
      required: ['selected_tests'],
    },
  },
  {
    name: 'analyse_functional_failure',
    description: 'Analyse a functional test failure and provide fix suggestions.',
    input_schema: {
      type: 'object',
      properties: {
        test_id:       { type: 'string' },
        root_cause:    { type: 'string' },
        fix_suggestion: { type: 'string' },
        code_fix:      { type: 'string', description: 'Code snippet showing the fix' },
        severity:      { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
      },
      required: ['test_id', 'root_cause', 'fix_suggestion', 'severity'],
    },
  },
];

// ─── Available functional test catalogue ─────────────────────────────────────

const FUNCTIONAL_TEST_CATALOGUE = [
  { id: 'TC-F01', description: 'Page loads successfully with correct title' },
  { id: 'TC-F02', description: 'Main navigation links are visible and clickable' },
  { id: 'TC-F03', description: 'Form validation shows error on empty submission' },
  { id: 'TC-F04', description: 'Search functionality returns relevant results' },
  { id: 'TC-F05', description: 'Buttons respond to click events' },
  { id: 'TC-F06', description: 'External links open in new tab' },
  { id: 'TC-F07', description: 'Page is responsive on mobile viewport' },
  { id: 'TC-F08', description: 'Images load without broken src' },
  { id: 'TC-F09', description: 'MCP generates additional test cases on demand' },
];

class FunctionalAgent {
  constructor(options = {}) {
    this.model   = 'claude-sonnet-4-20250514';
    this.verbose = options.verbose ?? true;
    this.conversationHistory = [];
  }

  log(emoji, message, data = null) {
    if (this.verbose) {
      console.log(`\n${emoji}  [FUNCTIONAL AGENT] ${message}`);
      if (data) console.log(JSON.stringify(data, null, 2));
    }
  }

  // ── Step 1: AI selects which tests to run ────────────────────────────────

  async selectTests(scenarios) {
    this.log('🤔', 'AI selecting relevant functional test cases...');

    const systemPrompt = `You are a functional QA specialist AI agent.
You have access to this test catalogue:
${JSON.stringify(FUNCTIONAL_TEST_CATALOGUE, null, 2)}

Given the requested scenarios, use the select_test_cases tool to:
1. Pick the most relevant tests from the catalogue
2. Skip tests that are clearly irrelevant
3. Flag if new tests should be generated
Be decisive — always select at least 3 tests unless instructed otherwise.`;

    const userMessage = scenarios.length > 0
      ? `Please select tests for these scenarios: ${scenarios.join(', ')}`
      : 'Run a standard smoke test covering the most critical functional areas.';

    this.conversationHistory.push({ role: 'user', content: userMessage });

    const response = await client.messages.create({
      model      : this.model,
      max_tokens : 1024,
      system     : systemPrompt,
      tools      : FUNCTIONAL_TOOLS,
      tool_choice: { type: 'any' },
      messages   : this.conversationHistory,
    });

    const toolUse = response.content.find((b) => b.type === 'tool_use');
    if (!toolUse) throw new Error('Functional agent failed to select tests');

    this.log('✅', 'Tests selected', toolUse.input);

    this.conversationHistory.push({ role: 'assistant', content: response.content });
    this.conversationHistory.push({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: 'Selection accepted' }],
    });

    return toolUse.input;
  }

  // ── Step 2: Run the Playwright functional suite ───────────────────────────

  async executePlaywrightTests(targetUrl) {
    this.log('▶️ ', 'Executing Playwright functional suite...');

    const env = {
      ...process.env,
      BASE_URL: targetUrl,
    };

    try {
      const output = execSync(
        'npx playwright test tests/functional/ --reporter=json --quiet',
        {
          env,
          cwd    : path.resolve(__dirname, '../..'),
          timeout: 120_000,
          encoding: 'utf8',
        }
      );
      return { status: 'passed', output, failures: [] };
    } catch (err) {
      // Playwright exits non-zero on failure; stdout still has JSON
      const output = err.stdout || '';
      const failures = this._parseFailures(output);
      return { status: 'failed', output, failures };
    }
  }

  _parseFailures(output) {
    try {
      const json = JSON.parse(output);
      return (json.suites || [])
        .flatMap((s) => s.specs || [])
        .filter((spec) => spec.ok === false)
        .map((spec) => ({
          title: spec.title,
          error: spec.tests?.[0]?.results?.[0]?.error?.message || 'Unknown error',
        }));
    } catch {
      return [];
    }
  }

  // ── Step 3: AI analyses failures ─────────────────────────────────────────

  async analyseFailures(failures) {
    if (failures.length === 0) return [];

    this.log('🔍', `Analysing ${failures.length} failure(s)...`);
    const analyses = [];

    for (const failure of failures) {
      this.conversationHistory.push({
        role: 'user',
        content: `Test "${failure.title}" failed with: ${failure.error}. Use analyse_functional_failure to diagnose.`,
      });

      const response = await client.messages.create({
        model      : this.model,
        max_tokens : 1024,
        tools      : FUNCTIONAL_TOOLS,
        tool_choice: { type: 'any' },
        messages   : this.conversationHistory,
      });

      const toolUse = response.content.find((b) => b.type === 'tool_use');
      if (toolUse) {
        analyses.push(toolUse.input);
        this.log('💡', `Fix for "${failure.title}"`, toolUse.input);
        this.conversationHistory.push({ role: 'assistant', content: response.content });
        this.conversationHistory.push({
          role: 'user',
          content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: 'Analysis noted' }],
        });
      }
    }

    return analyses;
  }

  // ── Main run ──────────────────────────────────────────────────────────────

  async run({ targetUrl, scenarios = [] }) {
    this.log('🚀', `Starting Functional Agent | URL: ${targetUrl}`);
    const start = Date.now();

    const selection      = await this.selectTests(scenarios);
    const execution      = await this.executePlaywrightTests(targetUrl);
    const failureAnalysis = await this.analyseFailures(execution.failures);

    const result = {
      agent           : 'FunctionalAgent',
      status          : execution.status,
      selectedTests   : selection.selected_tests,
      skippedTests    : selection.skipped_tests || [],
      generatedNew    : selection.generate_new || false,
      failures        : execution.failures,
      failureAnalyses : failureAnalysis,
      durationMs      : Date.now() - start,
    };

    this.log('🏁', `Functional Agent done — status: ${result.status.toUpperCase()}`);
    return result;
  }
}

module.exports = FunctionalAgent;
