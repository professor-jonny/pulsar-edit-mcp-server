'use strict';
// lib/test-outcome.js (XW5, 2026-12-24): did the command's output end in a test summary? Pure.
// Reads "N passed, M failed" (also "N checks passed, ...") in the last 5 non-empty lines; the last one wins.
const SUMMARY = /\b\d+\s+(?:checks?\s+)?passed,\s*(\d+)\s+failed\b/gi;

// -> 'testsPassed' | 'testsFailed' | null
function testOutcome(text) {
  const tail = String(text || '').split(/\r?\n/).filter((l) => l.trim()).slice(-5).join('\n');
  const found = [...tail.matchAll(SUMMARY)].pop();
  if (!found) return null;
  return Number(found[1]) > 0 ? 'testsFailed' : 'testsPassed';
}

module.exports = { testOutcome };
