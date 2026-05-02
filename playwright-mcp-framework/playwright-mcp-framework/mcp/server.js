/**
 * MCP Server — AI-Assisted Test Orchestration
 * Connects Playwright test suite to Claude (Anthropic) for intelligent
 * test generation, failure analysis, and fix suggestions.
 */

const Anthropic = require('@anthropic-ai/sdk');
require('dotenv').config();

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Analyse a test failure and suggest a fix using Claude.
 * @param {object} failureContext - { testName, error, screenshot, logs }
 * @returns {Promise<string>} AI-generated diagnosis and fix suggestion
 */
async function analyseFailure(failureContext) {
  const { testName, error, logs } = failureContext;
  const prompt = `
You are a senior QA engineer analysing a Playwright test failure.

Test Name: ${testName}
Error: ${error}
Logs: ${logs || 'N/A'}

Provide:
1. Root cause analysis (2–3 sentences)
2. Suggested fix (code snippet if applicable)
3. Prevention strategy (1–2 sentences)

Be concise and actionable.
`;

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  });

  return message.content[0].text;
}

/**
 * Generate additional test cases for a given feature using Claude.
 * @param {string} featureDescription - Plain-language description of the feature
 * @returns {Promise<string>} AI-generated test cases in Playwright JS format
 */
async function generateTestCases(featureDescription) {
  const prompt = `
You are an expert Playwright test engineer.

Generate 5 Playwright test cases in JavaScript for the following feature:
"${featureDescription}"

Requirements:
- Use @playwright/test syntax
- Include positive and negative scenarios
- Add clear test descriptions
- Use best-practice locators (role, label, text)
- Keep each test independent

Return only the code, no explanation.
`;

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  });

  return message.content[0].text;
}

/**
 * Suggest performance improvements based on Lighthouse/Web Vitals results.
 * @param {object} metrics - { LCP, FID, CLS, TTI, TTFB }
 * @returns {Promise<string>} AI-generated performance recommendations
 */
async function analysePerformance(metrics) {
  const prompt = `
You are a web performance expert. Analyse these Core Web Vitals and suggest improvements:

LCP  (Largest Contentful Paint): ${metrics.LCP}ms
FID  (First Input Delay):        ${metrics.FID}ms
CLS  (Cumulative Layout Shift):  ${metrics.CLS}
TTI  (Time to Interactive):      ${metrics.TTI}ms
TTFB (Time to First Byte):       ${metrics.TTFB}ms

Provide 3 prioritised, actionable recommendations with expected impact.
`;

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  });

  return message.content[0].text;
}

/**
 * Analyse accessibility violations and suggest WCAG-compliant fixes.
 * @param {Array} violations - Axe-core violation objects
 * @returns {Promise<string>} Prioritised accessibility fixes
 */
async function analyseAccessibility(violations) {
  const prompt = `
You are a WCAG 2.1 accessibility expert.

Analyse these accessibility violations and provide prioritised fixes:
${JSON.stringify(violations, null, 2)}

For each violation:
1. Explain the impact on users with disabilities
2. Provide a concrete HTML/CSS/ARIA fix
3. Indicate WCAG success criterion

Focus on Critical and Serious violations first.
`;

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  });

  return message.content[0].text;
}

/**
 * Analyse security findings and provide remediation guidance.
 * @param {Array} findings - Security issue objects
 * @returns {Promise<string>} Security remediation report
 */
async function analyseSecurityFindings(findings) {
  const prompt = `
You are an application security expert (OWASP Top 10 specialist).

Analyse these security findings and provide remediation steps:
${JSON.stringify(findings, null, 2)}

For each finding:
1. OWASP category and CVE reference if applicable
2. Severity rating (Critical/High/Medium/Low)
3. Step-by-step remediation
4. Code example of the fix

Prioritise by severity.
`;

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  });

  return message.content[0].text;
}

module.exports = {
  analyseFailure,
  generateTestCases,
  analysePerformance,
  analyseAccessibility,
  analyseSecurityFindings,
};
