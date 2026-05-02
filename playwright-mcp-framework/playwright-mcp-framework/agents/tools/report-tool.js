/**
 * Report Tool — shared across all agents
 * Writes JSON reports and prints formatted console summaries.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const REPORTS_DIR = path.resolve(__dirname, '../../reports');

function ensureDir() {
  if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

function write(filename, data) {
  ensureDir();
  const filepath = path.join(REPORTS_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
  console.log(`\n📄  Report saved → ${filepath}`);
}

function printSummary(summary) {
  console.log('\n' + '═'.repeat(65));
  console.log('  📊  ORCHESTRATOR FINAL SUMMARY');
  console.log('═'.repeat(65));
  console.log(`  Overall Status : ${summary.overall_status}`);

  if (summary.key_findings?.length) {
    console.log('\n  Key Findings:');
    summary.key_findings.forEach((f) => console.log(`    • ${f}`));
  }

  if (summary.recommendations?.length) {
    console.log('\n  Recommendations:');
    summary.recommendations.forEach((r) => console.log(`    → ${r}`));
  }

  if (summary.next_steps?.length) {
    console.log('\n  Next Steps:');
    summary.next_steps.forEach((s) => console.log(`    ☐ ${s}`));
  }

  console.log('═'.repeat(65) + '\n');
}

module.exports = { write, printSummary };
