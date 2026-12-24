'use strict';

// ---------------------------------------------------------------------------
// lib/string-utils.js — Pure string / regex / glob utilities
//
// Extracted from mcp-registration.js so they are independently require()-able
// (no Pulsar dependency) and unit-testable via the Tier-2 test harness.
//
// Consumers in mcp-registration.js destructure this module:
//   const { escapeRegex, applyReplacement, expandBraces, globToRegex } =
//       require('./string-utils');
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Helper: escape a plain string for use inside a RegExp
// ---------------------------------------------------------------------------
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// Helper: apply a replacement string with $1/$2/$&/$`/$'/$<name> interpolation.
// Mirrors String.prototype.replace(regex, replacementString) semantics so
// callbacks in replace-all, replace-across-files, and sed can count matches
// while still honouring capture-group backreferences -- exactly what VS Code
// and every LLM is trained to expect from regex replace operations.
//   rep         -- the replacement template string (may contain $1, $2, $&, $<name>, etc.)
//   m           -- the full match string  ($&)
//   groups      -- captured groups array from the match callback (...args slice)
//   pre         -- the string before the match ($`)
//   post        -- the string after the match  ($')
//   namedGroups -- match.groups object (named capture groups for $<name> syntax); optional
// ---------------------------------------------------------------------------
function applyReplacement(rep, m, groups, pre, post, namedGroups) {
  return rep.replace(/\$(<([^>]+)>|\d+|&|`|')/g, function(_, token, namedKey) {
    if (namedKey !== undefined) {
      // $<name> named capture group
      return (namedGroups && namedGroups[namedKey] !== undefined) ? namedGroups[namedKey] : '';
    }
    if (token === '&') return m;
    if (token === '`') return pre !== undefined ? pre : '';
    if (token === "'") return post !== undefined ? post : '';
    const n = parseInt(token, 10);
    return (n > 0 && groups[n - 1] !== undefined) ? groups[n - 1] : '';
  });
}

// ---------------------------------------------------------------------------
// Helper: compile a glob pattern to a RegExp (supports ** and *)
// ---------------------------------------------------------------------------
function expandBraces(pattern) {
  const m = pattern.match(/^(.*?)\{([^{}]+)\}(.*)$/);
  if (!m) return [pattern];
  return m[2].split(",").flatMap(alt => expandBraces(m[1] + alt.trim() + m[3]));
}

function globToRegex(glob) {
  const alts = expandBraces(glob);
  const toRe = g => g
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    // XW25 2026-12-24: "**/" also matches no folder at all; a leading one still starts at a folder boundary
    .replace(/^\*\*\//, "__ROOT__")
    .replace(/\*\*\//g, "__DSS__")
    .replace(/\*\*/g, "__DS__")
    .replace(/\*/g, "[^/\\\\]*")
    .replace(/__DS__/g, ".*")
    .replace(/__DSS__/g, "(?:.*/)?")
    .replace(/__ROOT__/g, "(?:^|/)");
  const parts = alts.map(toRe);
  // Use suffix match (no ^ anchor) so absolute paths match glob patterns like 'lib/*.js'
  return new RegExp("(" + parts.join("|") + ")$", "i");
}

// ---------------------------------------------------------------------------
// Levenshtein edit distance and similarity percentage.
//
// levenshteinDistance(a, b) — classic DP, O(min(m,n)) space (two-row).
// calculateSimilarity(a, b) — returns integer 0-100:
//   100 * (1 - distance / max(a.length, b.length))
//   Returns 100 for two empty strings (identical), 0 when one is empty.
// ---------------------------------------------------------------------------
function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  // Keep b as the shorter string to minimise memory.
  if (a.length < b.length) { const t = a; a = b; b = t; }
  let prev = [];
  let curr = [];
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    const tmp = prev; prev = curr; curr = tmp;
  }
  return prev[b.length];
}

function calculateSimilarity(a, b) {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 100;
  return Math.round(100 * (1 - levenshteinDistance(a, b) / maxLen));
}

// ---------------------------------------------------------------------------
// normUnicode — normalise Unicode variants that commonly differ between an
// LLM-generated old_str and the actual buffer content, without touching real
// content differences: smart quotes -> straight, em/en dash -> hyphen,
// NBSP -> space, zero-width chars stripped, surrogate-pair emoji stripped.
// Extracted (B24) so match-engine.js and any tool can share one
// implementation instead of private copies drifting.
// ---------------------------------------------------------------------------
function normUnicode(str) {
  if (!str) return str;
  return str
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '');
}
// ---------------------------------------------------------------------------

// Unpack the argument list of a String#replace callback (pass it `arguments`).
// The callback receives (match, p1..pn, offset, string) and, ONLY when the regex has at
// least one named group, a trailing groups object: (match, p1..pn, offset, string, groups).
// Reading the slots by fixed position from the end (the old code in replace-all, sed and
// replace-across-files) is wrong in one of the two shapes: with a named group, `offset` read
// the whole string, `$`` came out empty and `$'` the whole text; without one, namedGroups
// was the whole string, so `$<length>` gave the text length. Here the trailing object is
// detected first. Returns { m, groups, offset, string, named } with named undefined when
// the regex has no named group.
function unpackReplaceArgs(args) {
  const a = Array.prototype.slice.call(args);
  const last = a[a.length - 1];
  const named = (last !== null && typeof last === 'object') ? a.pop() : undefined;
  const string = a.pop();
  const offset = a.pop();
  const m = a.shift();
  return { m, groups: a, offset, string, named };
}

module.exports = { escapeRegex, applyReplacement, unpackReplaceArgs, expandBraces, globToRegex, levenshteinDistance, calculateSimilarity, normUnicode };
