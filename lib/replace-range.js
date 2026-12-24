'use strict';
// replace-range.js (R2f, 2026-12-25) - replace with startContent + endContent: finds the block from the first text to the
// NEAREST second text after it, by the same rules as delete with that pair (whole lines, no automatic rescue, an ambiguous
// start is refused). The caller writes it through the normal whole-line path. Pure.

const MAX_LINE = 300;

// The refusal text for a call that mixes this mode with another, or null.
function rangeProblem({ startContent, endContent, old_str, edits, fragment, fuzzyWhitespace, fuzzyContent }) {
  if (!startContent || !endContent) return 'startContent and endContent go together, and neither may be empty';
  if (old_str !== undefined || edits !== undefined) return 'pass old_str, edits, or startContent + endContent, not more than one of them';
  if (fragment || fuzzyWhitespace || fuzzyContent) return 'startContent + endContent match whole lines exactly: no fragment, fuzzyWhitespace or fuzzyContent';
  return null;
}

/**
 * resolveRange({ startContent, endContent, inclusive, occurrence, scope, allLines, text, matchContent })
 *   -> { match }                          the block, in the shape that the engine gives for a whole-line match
 *    | { which, needle, scope, match }    which text was not found (match.reason as from the engine)
 *    | { empty: true }                    inclusive:false and nothing between the two
 */
function resolveRange({ startContent, endContent, inclusive = true, occurrence, scope, allLines, text, matchContent }) {
  const ctx = { allLines, text };
  const start = matchContent(startContent, ctx, scope, { occurrence, autoRescue: false });
  if (!start.matched) return { which: 'startContent', needle: startContent, scope, match: start };
  const endScope = { ...scope, searchStart: start.matchEndLine + 1, occurrenceConsumed: false, via: 'afterRow', _hasScope: true,
    scopeLabel: `${scope.scopeLabel || ''} after startContent (line ${start.matchLine + 1})` };
  const end = endScope.searchStart > scope.searchEnd ? { matched: false, reason: 'noMatch' } : matchContent(endContent, ctx, endScope, { occurrence: 1, autoRescue: false });
  if (!end.matched) return { which: 'endContent', needle: endContent, scope: { ...endScope, searchStart: Math.min(endScope.searchStart, scope.searchEnd) }, match: end };
  const from = inclusive ? start.matchLine : start.matchEndLine + 1;
  const to = inclusive ? end.matchEndLine : end.matchLine - 1;
  if (from > to) return { empty: true };
  return { match: { matched: true, matchLine: from, matchEndLine: to, actualLines: allLines.slice(from, to + 1), transforms: [], totalMatches: 1 } };
}

// When the text is only part of a line: that line, ready to pass. A start must be in one line only; for the end the nearest counts.
function wholeLineAdvice({ which, needle, scope, allLines }) {
  if (/[\r\n]/.test(needle)) return '';
  const rows = [];
  for (let i = scope.searchStart; i <= scope.searchEnd && i < allLines.length; i++) if (allLines[i].includes(needle)) rows.push(i);
  if (!rows.length || (which === 'startContent' && rows.length > 1) || allLines[rows[0]] === needle || allLines[rows[0]].length > MAX_LINE) return '';
  return `\n${which} matches a whole line only. It is part of line ${rows[0] + 1}; pass ${which}:${JSON.stringify(allLines[rows[0]])}`;
}

module.exports = { rangeProblem, resolveRange, wholeLineAdvice };
