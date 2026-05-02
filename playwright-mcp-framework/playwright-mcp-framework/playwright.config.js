// @ts-check
const { defineConfig, devices } = require('@playwright/test');
require('dotenv').config();

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 60000,
  expect: { timeout: 10000 },

  reporter: [
    ['html', { outputFolder: 'reports/html-report', open: 'never' }],
    ['json', { outputFile: 'reports/test-results.json' }],
    ['junit', { outputFile: 'reports/junit-results.xml' }],
    ['line'],
  ],

  use: {
    baseURL: process.env.BASE_URL || 'https://demo.playwright.dev',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
    headless: true,
    actionTimeout: 15000,
    navigationTimeout: 30000,
  },

  projects: [
    // --- Functional Tests ---
    {
      name: 'functional-chromium',
      testDir: './tests/functional',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'functional-firefox',
      testDir: './tests/functional',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'functional-mobile',
      testDir: './tests/functional',
      use: { ...devices['Pixel 5'] },
    },

    // --- Performance Tests ---
    {
      name: 'performance',
      testDir: './tests/performance',
      use: { ...devices['Desktop Chrome'] },
      timeout: 120000,
    },

    // --- API Tests ---
    {
      name: 'api',
      testDir: './tests/api',
      use: { baseURL: process.env.API_BASE_URL || 'https://jsonplaceholder.typicode.com' },
    },

    // --- Accessibility Tests ---
    {
      name: 'accessibility',
      testDir: './tests/accessibility',
      use: { ...devices['Desktop Chrome'] },
    },

    // --- Security Tests ---
    {
      name: 'security',
      testDir: './tests/security',
      use: { ...devices['Desktop Chrome'] },
    },

    // --- Agent Integration Tests ---
    {
      name: 'agents',
      testDir: './tests/agents',
      use: { ...devices['Desktop Chrome'] },
      timeout: 120000,
    },
  ],
});
