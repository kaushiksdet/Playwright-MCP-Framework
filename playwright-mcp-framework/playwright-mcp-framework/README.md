# 🎭 Playwright MCP Framework

> \*\*A comprehensive, production-ready test automation framework\*\* powered by \*\*Playwright\*\* + \*\*Model Context Protocol (MCP / Claude AI)\*\* — covering Functional, Performance, API, Accessibility, and Security testing in a single unified pipeline.

[!\[CI](https://github.com/your-org/playwright-mcp-framework/actions/workflows/playwright-tests.yml/badge.svg)](https://github.com/your-org/playwright-mcp-framework/actions)
[!\[Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org)
[!\[Playwright](https://img.shields.io/badge/playwright-1.42-blue)](https://playwright.dev)
[!\[License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

\---

## 📋 Table of Contents

* [Architecture Overview](#architecture-overview)
* [Tech Stack](#tech-stack)
* [Project Structure](#project-structure)
* [Prerequisites](#prerequisites)
* [Quick Start](#quick-start)
* [Test Suites](#test-suites)
* [MCP AI Integration](#mcp-ai-integration)
* [Running Tests](#running-tests)
* [CI/CD Pipeline](#cicd-pipeline)
* [Configuration](#configuration)
* [Reports](#reports)
* [Contributing](#contributing)

\---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                   Playwright MCP Framework               │
├────────────┬──────────┬───────────┬────────┬────────────┤
│ Functional │   Perf   │    API    │  A11y  │  Security  │
│   Tests    │  Tests   │   Tests   │ Tests  │   Tests    │
├────────────┴──────────┴───────────┴────────┴────────────┤
│              Playwright Test Runner (JS)                  │
├─────────────────────────────────────────────────────────┤
│          MCP Server  ←→  Claude AI (Anthropic)           │
│  • Failure Analysis  • Test Generation  • Remediation    │
├─────────────────────────────────────────────────────────┤
│               GitHub Actions CI/CD Pipeline              │
└─────────────────────────────────────────────────────────┘
```

\---

## 🛠️ Tech Stack

|Layer|Technology|
|-|-|
|Test Runner|[@playwright/test](https://playwright.dev) v1.42|
|Language|JavaScript (Node.js ≥ 18)|
|AI Orchestration|[Anthropic MCP](https://anthropic.com) / Claude|
|Accessibility|[@axe-core/playwright](https://github.com/dequelabs/axe-core-npm)|
|API Testing|Playwright APIRequestContext (built-in)|
|Performance|Playwright + Web Vitals API|
|Security|Custom OWASP checks + Header analysis|
|CI/CD|GitHub Actions|
|Reporting|HTML · JSON · JUnit|

\---

## 📁 Project Structure

```
playwright-mcp-framework/
├── .github/
│   └── workflows/
│       └── playwright-tests.yml     # GitHub Actions CI pipeline
├── mcp/
│   └── server.js                    # MCP / Claude AI integration
├── tests/
│   ├── functional/
│   │   └── functional.spec.js       # E2E UI test scenarios
│   ├── performance/
│   │   └── performance.spec.js      # Core Web Vitals \& load tests
│   ├── api/
│   │   └── api.spec.js              # REST API test scenarios
│   ├── accessibility/
│   │   └── accessibility.spec.js    # WCAG 2.1 AA compliance
│   └── security/
│       └── security.spec.js         # OWASP Top 10 checks
├── utils/
│   └── helpers.js                   # Shared test utilities
├── reports/                         # Generated test reports (git-ignored)
├── .env.example                     # Environment variable template
├── .gitignore
├── package.json
├── playwright.config.js             # Playwright configuration
└── README.md
```

\---

## ✅ Prerequisites

* **Node.js** v18 or higher → [Download](https://nodejs.org)
* **npm** v9+ (comes with Node.js)
* **Git**
* *(Optional)* **Anthropic API Key** for MCP AI features → [Get one](https://console.anthropic.com)

\---

## 🚀 Quick Start

### 1\. Clone the repository

```bash
git clone https://github.com/your-org/playwright-mcp-framework.git
cd playwright-mcp-framework
```

### 2\. Install dependencies

```bash
npm install
```

### 3\. Install Playwright browsers

```bash
npx playwright install --with-deps
```

### 4\. Configure environment

```bash
cp .env.example .env
# Edit .env with your BASE\_URL and optional ANTHROPIC\_API\_KEY
```

### 5\. Run all tests

```bash
npm run test:all
```

### 6\. View the report

```bash
npm run report
```

\---

## 🧪 Test Suites

### ✅ Functional Tests (`tests/functional/`)

End-to-end UI scenarios covering:

|Test ID|Scenario|
|-|-|
|TC-F01|Page loads with correct title|
|TC-F02|Navigation links are visible and clickable|
|TC-F03|Form validation on empty submission|
|TC-F04|Search functionality returns results|
|TC-F05|Buttons respond to click events|
|TC-F06|External links open in new tab|
|TC-F07|Responsive design on mobile viewport|
|TC-F08|Images load without broken src|
|TC-F09|MCP generates test cases on demand|

\---

### ⚡ Performance Tests (`tests/performance/`)

Core Web Vitals and resource analysis:

|Test ID|Scenario|Threshold|
|-|-|-|
|TC-P01|Core Web Vitals (LCP, CLS)|LCP < 2.5s, CLS < 0.1|
|TC-P02|Page load timing (TTFB, DOM, Full Load)|TTFB < 800ms|
|TC-P03|Total page weight and request count|< 3MB, < 80 requests|
|TC-P04|No render-blocking resources|≤ 2 blocking resources|
|TC-P05|Memory usage within bounds|< 200 MB JS heap|
|TC-P06|MCP analyses performance results|AI recommendations|

\---

### 🔌 API Tests (`tests/api/`)

REST API validation across all HTTP methods:

|Test ID|Scenario|
|-|-|
|TC-A01|GET list — status 200, array schema|
|TC-A02|GET by ID — correct resource returned|
|TC-A03|GET non-existent ID — 404 response|
|TC-A04|GET users — schema validation|
|TC-A05|POST — resource creation (201)|
|TC-A06|POST — missing fields handling|
|TC-A07|PUT — full resource update|
|TC-A08|PATCH — partial resource update|
|TC-A09|DELETE — resource removal|
|TC-A10|Content-Type header validation|
|TC-A11|Query parameter filtering|
|TC-A12|Concurrent requests latency SLA|

\---

### ♿ Accessibility Tests (`tests/accessibility/`)

WCAG 2.1 AA compliance via axe-core:

|Test ID|Scenario|
|-|-|
|TC-AC01|No critical/serious axe violations|
|TC-AC02|All interactive elements keyboard accessible|
|TC-AC03|Focus indicator visible on elements|
|TC-AC04|Exactly one H1 heading per page|
|TC-AC05|All images have alt text|
|TC-AC06|All form inputs have associated labels|
|TC-AC07|Colour contrast passes axe analysis|
|TC-AC08|Landmark regions (main, nav, header) exist|
|TC-AC09|MCP analyses accessibility violations|

\---

### 🔐 Security Tests (`tests/security/`)

OWASP Top 10 focused security checks:

|Test ID|Scenario|OWASP Category|
|-|-|-|
|TC-S01|Security headers present|A05: Security Misconfiguration|
|TC-S02|No server version disclosure|A05: Security Misconfiguration|
|TC-S03|Cookies have Secure + HttpOnly flags|A02: Cryptographic Failures|
|TC-S04|XSS payloads neutralised|A03: Injection|
|TC-S05|Open redirect not exploitable|A01: Broken Access Control|
|TC-S06|No sensitive data in page source|A02: Cryptographic Failures|
|TC-S07|HTTP redirects to HTTPS|A02: Cryptographic Failures|
|TC-S08|CSP blocks unsafe-inline|A05: Security Misconfiguration|
|TC-S09|MCP analyses security findings|AI remediation guidance|

\---

## 🤖 AI Agent System — Intelligent Test Switching

The framework includes a **multi-agent AI system** built on Claude's `tool\_use` API that intelligently decides whether to run Functional or Non-Functional tests (or both) based on a plain-English instruction.

### Agent Architecture

```
 Plain-English Instruction
          │
          ▼
 ┌─────────────────────────────────────────────────────┐
 │           ORCHESTRATOR AGENT  (Claude AI)            │
 │                                                       │
 │  1. classify\_test\_request  → produces execution plan  │
 │  2. Routes to correct agent(s)                        │
 │  3. summarise\_results      → executive report         │
 └──────────────┬───────────────────────┬───────────────┘
                │                       │
    ┌───────────▼──────────┐  ┌─────────▼──────────────┐
    │  FUNCTIONAL AGENT    │  │  NON-FUNCTIONAL AGENT   │
    │  (Claude AI)         │  │  (Claude AI)            │
    │                      │  │                         │
    │  select\_test\_cases   │  │  plan\_nonfunctional\_    │
    │  ↓                   │  │  suites                 │
    │  Run Playwright E2E  │  │  ↓                      │
    │  ↓                   │  │  Run suites in AI-      │
    │  analyse\_functional\_ │  │  prioritised order      │
    │  failure             │  │  ↓                      │
    └──────────────────────┘  │  interpret\_suite\_       │
                              │  results (per suite)    │
                              └─────────────────────────┘
```

### How Switching Works

|User Instruction|AI Routes To|
|-|-|
|`"Test the login form"`|✅ Functional Agent only|
|`"Check security headers"`|🔐 Non-Functional → Security only|
|`"Validate API endpoints"`|🔌 Non-Functional → API only|
|`"Check WCAG and performance"`|⚡♿ Non-Functional → Performance + Accessibility|
|`"Full regression before release"`|✅🔬 Both agents — all 5 suites|
|`"Verify checkout works and loads fast"`|✅⚡ Functional + Performance|

### Running the Agent System

```bash
# Full AI-orchestrated run (AI decides everything)
node run-agents.js "Run full regression" https://your-app.com

# Or with npm shortcuts
npm run agents:functional
npm run agents:performance
npm run agents:security
npm run agents:accessibility
npm run agents:api
npm run agents:full
```

### Agent Test IDs

|ID|Scenario|
|-|-|
|AG-01|Orchestrator classifies functional-only request|
|AG-02|Orchestrator classifies non-functional-only request|
|AG-03|Orchestrator classifies mixed request|
|AG-04|Orchestrator handles vague "test everything"|
|AG-05|FunctionalAgent selects relevant tests for scenarios|
|AG-06|FunctionalAgent runs smoke test with no scenarios|
|AG-07|NonFunctionalAgent plans API + Security suite|
|AG-08|NonFunctionalAgent plans all 4 suites in correct order|
|AG-09|NonFunctionalAgent interprets failed suite result|
|AG-10|Routing: functional instruction → no non-functional|
|AG-11|Routing: security instruction → no functional|

\---



The MCP server (`mcp/server.js`) connects Playwright to **Claude (Anthropic)** for intelligent test assistance:

### Features

|Feature|Description|
|-|-|
|**Failure Analysis**|Claude diagnoses test failures and suggests fixes in plain English|
|**Test Generation**|Describe a feature; Claude generates Playwright test cases automatically|
|**Performance Analysis**|Submit Web Vitals; Claude returns prioritised optimisation recommendations|
|**Accessibility Analysis**|Claude maps axe violations to WCAG criteria and provides HTML/ARIA fixes|
|**Security Analysis**|Claude maps findings to OWASP categories with step-by-step remediation|

### Setup

```bash
# Add to .env
ANTHROPIC\_API\_KEY=sk-ant-your-key-here
```

### Usage in tests

```javascript
const { analyseFailure, generateTestCases } = require('../../mcp/server');

// Generate new test cases
const tests = await generateTestCases('User registration with email verification');
console.log(tests);

// Analyse a failure
const fix = await analyseFailure({
  testName: 'TC-F03: Form validation',
  error: 'Expected element to be visible',
  logs: 'TimeoutError: locator.click: Timeout 10000ms exceeded'
});
console.log(fix);
```

\---

## ▶️ Running Tests

```bash
# Run all test suites
npm run test:all

# Individual suites
npm run test:functional
npm run test:performance
npm run test:api
npm run test:accessibility
npm run test:security

# Run with browser visible
npm run test:headed

# Debug mode (step through)
npm run test:debug

# Open HTML report
npm run report
```

\---

## 🔄 CI/CD Pipeline

The GitHub Actions workflow (`.github/workflows/playwright-tests.yml`) runs:

* **On push** to `main` / `develop`
* **On pull requests** to `main`
* **Nightly schedule** at 2 AM UTC
* **Manual trigger** with suite selection

Each suite runs as a separate job in parallel. HTML reports are uploaded as artifacts (retained 30 days).

### Required GitHub Secrets / Variables

|Name|Type|Purpose|
|-|-|-|
|`ANTHROPIC\_API\_KEY`|Secret|Claude AI for MCP features|
|`BASE\_URL`|Variable|Target application URL|
|`API\_BASE\_URL`|Variable|API base URL|

\---

## ⚙️ Configuration

Edit `playwright.config.js` to customise:

* **Browsers**: Chromium, Firefox, WebKit, Mobile
* **Timeouts**: Action, Navigation, Test
* **Parallelism**: Workers and retries
* **Reporting**: HTML, JSON, JUnit
* **Thresholds**: Per-suite in each spec file

Edit `.env` to set environment-specific values:

```env
BASE\_URL=https://your-app.com
API\_BASE\_URL=https://api.your-app.com
ANTHROPIC\_API\_KEY=sk-ant-...
TEST\_USERNAME=user@example.com
TEST\_PASSWORD=YourPassword123!
```

\---

## 📊 Reports

After test runs, reports are saved in `reports/`:

```
reports/
├── html-report/       # Interactive HTML report (open in browser)
├── test-results.json  # Raw JSON results
└── junit-results.xml  # JUnit XML for CI integration
```

Open the HTML report:

```bash
npm run report
```

\---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/add-new-tests`
3. Write tests following the existing patterns
4. Run the full suite: `npm run test:all`
5. Submit a Pull Request

\---

## 📄 License

MIT © Lead SDET / QA Architect Team

\---

> Built by Kaushik Sudhir using \[Playwright](https://playwright.dev) + \[Claude MCP](https://anthropic.com)

