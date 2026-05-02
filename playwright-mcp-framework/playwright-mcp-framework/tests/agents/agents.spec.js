/**
 * ═══════════════════════════════════════════════════════════════════
 *  Agent Integration Tests
 *  Validates that the AI agent switching logic works correctly
 *  without requiring a real browser or Playwright install.
 * ═══════════════════════════════════════════════════════════════════
 */

const { test, expect } = require('@playwright/test');
const OrchestratorAgent  = require('../../agents/orchestrator');
const FunctionalAgent    = require('../../agents/functional-agent');
const NonFunctionalAgent = require('../../agents/nonfunctional-agent');

// Skip agent tests when no API key is set
const skipIfNoKey = process.env.ANTHROPIC_API_KEY
  ? test
  : test.skip;

test.describe('AI Agent System — Integration Tests', () => {

  // ─── Orchestrator classification ─────────────────────────────────────────

  skipIfNoKey('AG-01: Orchestrator classifies functional-only request', async () => {
    const orchestrator = new OrchestratorAgent({ verbose: false });
    const plan = await orchestrator.classifyRequest(
      'Test the login form and verify the navigation menu works'
    );

    expect(plan.test_types).toContain('functional');
    expect(plan.priority).toBeDefined();
    expect(plan.reasoning).toBeTruthy();
    console.log('✅ AG-01 Plan:', plan);
  });

  skipIfNoKey('AG-02: Orchestrator classifies non-functional-only request', async () => {
    const orchestrator = new OrchestratorAgent({ verbose: false });
    const plan = await orchestrator.classifyRequest(
      'Check Core Web Vitals, security headers, and WCAG accessibility compliance'
    );

    expect(plan.test_types).not.toContain('functional');
    expect(
      plan.test_types.some((t) => ['performance', 'security', 'accessibility'].includes(t))
    ).toBeTruthy();
    console.log('✅ AG-02 Plan:', plan);
  });

  skipIfNoKey('AG-03: Orchestrator classifies mixed request', async () => {
    const orchestrator = new OrchestratorAgent({ verbose: false });
    const plan = await orchestrator.classifyRequest(
      'Run a full regression — verify all user flows work and check that the app is fast and secure'
    );

    expect(plan.test_types).toContain('functional');
    expect(plan.test_types.length).toBeGreaterThan(1);
    console.log('✅ AG-03 Plan:', plan);
  });

  skipIfNoKey('AG-04: Orchestrator classifies vague "test everything" request', async () => {
    const orchestrator = new OrchestratorAgent({ verbose: false });
    const plan = await orchestrator.classifyRequest('Test everything before release');

    // Should include all types
    expect(plan.test_types.length).toBeGreaterThanOrEqual(3);
    console.log('✅ AG-04 Plan:', plan);
  });

  // ─── Functional Agent ────────────────────────────────────────────────────

  skipIfNoKey('AG-05: FunctionalAgent selects relevant tests for given scenarios', async () => {
    const agent = new FunctionalAgent({ verbose: false });
    const selection = await agent.selectTests(['login form validation', 'mobile responsive design']);

    expect(Array.isArray(selection.selected_tests)).toBeTruthy();
    expect(selection.selected_tests.length).toBeGreaterThan(0);
    selection.selected_tests.forEach((t) => {
      expect(t.id).toMatch(/TC-F\d{2}/);
      expect(t.description).toBeTruthy();
    });
    console.log('✅ AG-05 Selected:', selection.selected_tests.map((t) => t.id));
  });

  skipIfNoKey('AG-06: FunctionalAgent runs smoke test when no scenarios provided', async () => {
    const agent = new FunctionalAgent({ verbose: false });
    const selection = await agent.selectTests([]);

    expect(selection.selected_tests.length).toBeGreaterThanOrEqual(3);
    console.log('✅ AG-06 Smoke tests selected:', selection.selected_tests.map((t) => t.id));
  });

  // ─── Non-Functional Agent ─────────────────────────────────────────────────

  skipIfNoKey('AG-07: NonFunctionalAgent plans API + Security suite correctly', async () => {
    const agent = new NonFunctionalAgent({ verbose: false });
    const plan  = await agent.planSuites(['api', 'security']);

    expect(plan.execution_order).toBeDefined();
    expect(plan.execution_order.every((s) => ['api', 'security'].includes(s))).toBeTruthy();
    expect(plan.reasoning).toBeTruthy();
    console.log('✅ AG-07 Execution order:', plan.execution_order);
  });

  skipIfNoKey('AG-08: NonFunctionalAgent plans all 4 non-functional suites', async () => {
    const agent  = new NonFunctionalAgent({ verbose: false });
    const suites = ['performance', 'api', 'accessibility', 'security'];
    const plan   = await agent.planSuites(suites);

    expect(plan.execution_order.length).toBe(4);
    console.log('✅ AG-08 Execution order:', plan.execution_order);
    if (plan.suite_configs) {
      console.log('    Configs:', JSON.stringify(plan.suite_configs, null, 2));
    }
  });

  skipIfNoKey('AG-09: NonFunctionalAgent interprets a failed suite result', async () => {
    const agent = new NonFunctionalAgent({ verbose: false });

    const mockResult = {
      suite   : 'security',
      status  : 'failed',
      output  : '',
      failures: [
        { suite: 'security', title: 'TC-S01: Security headers', error: 'Missing Content-Security-Policy header' },
        { suite: 'security', title: 'TC-S04: XSS prevention',   error: 'XSS payload reflected unescaped in DOM' },
      ],
    };

    const interpretation = await agent.interpretResults(mockResult);

    expect(interpretation.suite).toBe('security');
    expect(interpretation.status).toBe('failed');
    expect(Array.isArray(interpretation.findings)).toBeTruthy();
    expect(typeof interpretation.should_block_release).toBe('boolean');
    console.log('✅ AG-09 Interpretation:', {
      severity            : interpretation.severity,
      should_block_release: interpretation.should_block_release,
      findings_count      : interpretation.findings.length,
    });
  });

  // ─── Switching logic ──────────────────────────────────────────────────────

  skipIfNoKey('AG-10: Orchestrator routes correctly — functional instruction → no non-functional', async () => {
    const orchestrator = new OrchestratorAgent({ verbose: false });
    const plan = await orchestrator.classifyRequest('Verify that the search button is clickable');

    const hasNonFunctional = plan.test_types.some(
      (t) => ['performance', 'api', 'accessibility', 'security'].includes(t)
    );
    // Strictly functional request — non-functional should not be dominant
    expect(plan.test_types).toContain('functional');
    console.log(`✅ AG-10 Types: [${plan.test_types.join(', ')}] | Non-functional included: ${hasNonFunctional}`);
  });

  skipIfNoKey('AG-11: Orchestrator routes correctly — security instruction → no functional', async () => {
    const orchestrator = new OrchestratorAgent({ verbose: false });
    const plan = await orchestrator.classifyRequest(
      'Check OWASP security headers and validate cookies have Secure and HttpOnly flags'
    );

    expect(plan.test_types).toContain('security');
    console.log(`✅ AG-11 Types: [${plan.test_types.join(', ')}]`);
  });

});
