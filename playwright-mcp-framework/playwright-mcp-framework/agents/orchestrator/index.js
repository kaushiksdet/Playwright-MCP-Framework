/**
 * ═══════════════════════════════════════════════════════════════════
 *  ORCHESTRATOR AGENT  —  The Master Brain
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Responsibilities:
 *  • Accept a plain-English test instruction or test goal
 *  • Use Claude AI (tool_use) to classify and decompose the request
 *  • Route tasks to the correct specialist agent:
 *      → FunctionalAgent  : UI/E2E scenarios
 *      → NonFunctionalAgent: Performance / API / Accessibility / Security
 *  • Collect results from all agents
 *  • Generate a unified final report
 *
 *  Decision Flow:
 *
 *    User Instruction
 *         │
 *         ▼
 *   [Orchestrator AI] ──── classifyAndDecompose() ────►  Task Plan
 *         │
 *    ┌────┴────┐
 *    ▼         ▼
 * Functional  NonFunctional
 *  Agent        Agent
 *    │            │
 *    └────┬───────┘
 *         ▼
 *   Unified Report
 */

'use strict';

const Anthropic        = require('@anthropic-ai/sdk');
const FunctionalAgent  = require('./functional-agent');
const NonFunctionalAgent = require('./nonfunctional-agent');
const ReportTool       = require('./tools/report-tool');
require('dotenv').config();

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Tool definitions (Claude tool_use) ──────────────────────────────────────

const ORCHESTRATOR_TOOLS = [
  {
    name: 'classify_test_request',
    description: `Classify a test request and produce a structured execution plan.
Determine which testing types are needed: functional (UI/E2E) and/or
non-functional (performance, api, accessibility, security).
Return a JSON plan with agent assignments and priority.`,
    input_schema: {
      type: 'object',
      properties: {
        test_types: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['functional', 'performance', 'api', 'accessibility', 'security'],
          },
          description: 'List of test types required for this request',
        },
        functional_scenarios: {
          type: 'array',
          items: { type: 'string' },
          description: 'Specific functional test scenarios to execute (if applicable)',
        },
        nonfunctional_suites: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['performance', 'api', 'accessibility', 'security'],
          },
          description: 'Non-functional test suites to run (if applicable)',
        },
        priority: {
          type: 'string',
          enum: ['functional_first', 'nonfunctional_first', 'parallel'],
          description: 'Execution order strategy',
        },
        reasoning: {
          type: 'string',
          description: 'Brief explanation of why these test types were selected',
        },
      },
      required: ['test_types', 'priority', 'reasoning'],
    },
  },
  {
    name: 'summarise_results',
    description: 'Produce a final executive summary of all agent results.',
    input_schema: {
      type: 'object',
      properties: {
        overall_status: {
          type: 'string',
          enum: ['PASSED', 'FAILED', 'PARTIAL'],
        },
        key_findings: {
          type: 'array',
          items: { type: 'string' },
        },
        recommendations: {
          type: 'array',
          items: { type: 'string' },
        },
        next_steps: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['overall_status', 'key_findings', 'recommendations'],
    },
  },
];

// ─── Orchestrator Agent class ─────────────────────────────────────────────────

class OrchestratorAgent {
  constructor(options = {}) {
    this.model       = 'claude-sonnet-4-20250514';
    this.verbose     = options.verbose ?? true;
    this.conversationHistory = [];
    this.executionLog = [];
  }

  log(emoji, message, data = null) {
    const entry = { timestamp: new Date().toISOString(), message };
    this.executionLog.push(entry);
    if (this.verbose) {
      console.log(`\n${emoji}  [ORCHESTRATOR] ${message}`);
      if (data) console.log(JSON.stringify(data, null, 2));
    }
  }

  // ── Step 1: Classify the user request via Claude tool_use ────────────────

  async classifyRequest(userInstruction) {
    this.log('🧠', `Classifying request: "${userInstruction}"`);

    const systemPrompt = `You are a senior QA architect and test orchestration AI.
Your job is to analyse a test instruction and produce a precise execution plan.

Rules:
- If the instruction mentions UI, user flow, login, navigation, form, button, page → include "functional"
- If it mentions speed, load time, web vitals, Core Web Vitals, LCP, TTI → include "performance"
- If it mentions API, endpoint, REST, GraphQL, status code, response → include "api"
- If it mentions accessibility, WCAG, screen reader, keyboard, colour contrast → include "accessibility"
- If it mentions security, OWASP, XSS, headers, authentication, vulnerability → include "security"
- If the instruction is vague (e.g. "test everything", "full regression") → include ALL types
- Always use the classify_test_request tool to return your plan.`;

    this.conversationHistory.push({
      role: 'user',
      content: userInstruction,
    });

    const response = await client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system: systemPrompt,
      tools: ORCHESTRATOR_TOOLS,
      tool_choice: { type: 'any' },
      messages: this.conversationHistory,
    });

    // Extract tool call
    const toolUse = response.content.find((b) => b.type === 'tool_use');
    if (!toolUse || toolUse.name !== 'classify_test_request') {
      throw new Error('Orchestrator failed to classify the request');
    }

    const plan = toolUse.input;
    this.log('📋', 'Execution plan created', plan);

    // Continue conversation
    this.conversationHistory.push({ role: 'assistant', content: response.content });
    this.conversationHistory.push({
      role: 'user',
      content: [{
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: JSON.stringify({ status: 'plan_accepted', plan }),
      }],
    });

    return plan;
  }

  // ── Step 2: Route to agents based on the plan ────────────────────────────

  async executeAgents(plan, targetUrl) {
    const results = {};

    const runFunctional = plan.test_types.includes('functional');
    const nonFuncSuites = (plan.nonfunctional_suites || []).filter(
      (s) => plan.test_types.includes(s)
    );
    const runNonFunctional = nonFuncSuites.length > 0;

    if (plan.priority === 'parallel') {
      this.log('⚡', 'Running Functional + Non-Functional agents in PARALLEL');
      const tasks = [];
      if (runFunctional)    tasks.push(this._runFunctional(plan, targetUrl).then((r) => (results.functional = r)));
      if (runNonFunctional) tasks.push(this._runNonFunctional(nonFuncSuites, targetUrl).then((r) => (results.nonfunctional = r)));
      await Promise.allSettled(tasks);

    } else if (plan.priority === 'functional_first') {
      this.log('🔢', 'Running Functional agent FIRST, then Non-Functional');
      if (runFunctional)    results.functional    = await this._runFunctional(plan, targetUrl);
      if (runNonFunctional) results.nonfunctional = await this._runNonFunctional(nonFuncSuites, targetUrl);

    } else {
      this.log('🔢', 'Running Non-Functional agent FIRST, then Functional');
      if (runNonFunctional) results.nonfunctional = await this._runNonFunctional(nonFuncSuites, targetUrl);
      if (runFunctional)    results.functional    = await this._runFunctional(plan, targetUrl);
    }

    return results;
  }

  async _runFunctional(plan, targetUrl) {
    this.log('✅', 'Handing off to → FunctionalAgent');
    const agent = new FunctionalAgent({ verbose: this.verbose });
    return agent.run({
      targetUrl,
      scenarios: plan.functional_scenarios || [],
    });
  }

  async _runNonFunctional(suites, targetUrl) {
    this.log('🔬', `Handing off to → NonFunctionalAgent [${suites.join(', ')}]`);
    const agent = new NonFunctionalAgent({ verbose: this.verbose });
    return agent.run({ targetUrl, suites });
  }

  // ── Step 3: Summarise results via Claude ──────────────────────────────────

  async summariseResults(results) {
    this.log('📊', 'Asking Claude to summarise all agent results...');

    this.conversationHistory.push({
      role: 'user',
      content: `All agents have finished. Here are the raw results:
${JSON.stringify(results, null, 2)}

Please call summarise_results with an executive summary including:
- Overall pass/fail status
- Key findings (3-5 bullet points)
- Actionable recommendations
- Suggested next steps`,
    });

    const response = await client.messages.create({
      model: this.model,
      max_tokens: 1024,
      tools: ORCHESTRATOR_TOOLS,
      tool_choice: { type: 'any' },
      messages: this.conversationHistory,
    });

    const toolUse = response.content.find((b) => b.type === 'tool_use');
    if (!toolUse || toolUse.name !== 'summarise_results') {
      return { overall_status: 'PARTIAL', key_findings: [], recommendations: [] };
    }

    return toolUse.input;
  }

  // ── Main entry point ──────────────────────────────────────────────────────

  async run(userInstruction, targetUrl) {
    console.log('\n' + '═'.repeat(65));
    console.log('  🎭  PLAYWRIGHT MCP — AI AGENT ORCHESTRATOR');
    console.log('═'.repeat(65));
    console.log(`  Instruction : ${userInstruction}`);
    console.log(`  Target URL  : ${targetUrl}`);
    console.log('═'.repeat(65));

    const startTime = Date.now();

    try {
      // Phase 1 – Classify
      const plan = await this.classifyRequest(userInstruction);

      // Phase 2 – Execute
      const agentResults = await this.executeAgents(plan, targetUrl);

      // Phase 3 – Summarise
      const summary = await this.summariseResults(agentResults);

      // Phase 4 – Write report
      const report = {
        instruction : userInstruction,
        targetUrl,
        plan,
        agentResults,
        summary,
        executionLog: this.executionLog,
        durationMs  : Date.now() - startTime,
      };

      ReportTool.write('orchestrator-report.json', report);
      ReportTool.printSummary(summary);

      return report;
    } catch (err) {
      this.log('❌', `Orchestrator error: ${err.message}`);
      throw err;
    }
  }
}

module.exports = OrchestratorAgent;
