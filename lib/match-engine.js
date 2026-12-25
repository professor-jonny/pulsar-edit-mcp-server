'use strict';
// ---------------------------------------------------------------------------
// lib/match-engine.js — Universal Match Engine (B24)
// ---------------------------------------------------------------------------
// Every edit tool needs the same five-step pipeline: read the buffer, resolve
// a scope from hints, find the content inside that scope, write the edit,
// build a response. Historically only replace got real investment in
// this pipeline — every other tool (insert, delete-line-range, delete-block,
// replace-block, replace-function-body, sed, apply-patch) reimplemented a
// thinner version privately, so hint parity, ambiguity checks, and smart
// failure diagnostics drifted or were missing entirely (see
// mcp-server-refactor-plan.md B24 and session-notes for the audit that led
// here).
//
// This module is the single shared implementation. A tool built on it looks
// like:
//
//   const scope = resolveScope({ editor, buffer, allLines, text, filePath, params });
//   if (scope.error) return buildFailResponse({ tool, ctx, scope, needle, isCodeFile });
//   const match = matchContent(needle, { allLines, text }, scope, opts);
//   if (!match.matched) return buildFailResponse({ tool, ctx, scope, match, needle, isCodeFile });
//   const edit = applyEdit(buffer, match, newStr);
//   return buildMatchResponse({ tool, match, edit, buffer, scopeLabel: scope.scopeLabel, warnings });
//
// Every tool that adopts this gets fuzzy matching, unicode normalisation,
// ambiguity checking, and scanForOldStr drift diagnostics for free, instead
// of a private, unmaintained copy.
//
// NOTE ON MIGRATION: insert, delete, read, replace, replace-block,
// replace-function-body, the apply-patch hunk rescue and the sed scope all run
// on this engine; replace-all uses the shared span pathway (lib/edit-match.js).
// New edit tools should be built on this engine.
// ---------------------------------------------------------------------------

const {
  getSymbols,
  resolveAnchor,
  resolveSymbolPosition,
  resolveStringPosition,
  resolveLinePosition,
  HINT_RADIUS,
} = require('./tree-sitter-symbols');

const {
  ambiguityCheck,
  smartSuggestion,
  scanForOldStr,
  anchorError,
} = require('./tool-hints');

const { normUnicode } = require('./string-utils');
const { resolveStructuralAnchor } = require('./buffer-helpers'); // banner/ifdefBlock (hint-gap closure)
const { buildEditResponse } = require('./edit-response');
const { profiledMatch } = require('./recover'); // B32
const { diagnose } = require('./fail-diagnostics'); // S4 (2026-09-21): pure failure diagnosis
const { midLineAdvice, midLineKind, midLineWhat } = require('./mid-line-hint'); // R1e/R1h 2026-10-17: NOTE for a whole-line replace whose old_str starts/ends mid-line; R1j 2026-10-18: per-tool wording (midLineKind/midLineWhat)
const { bump } = require('./edit-stats');           // S4 (2026-09-21): engine owns the shared fails.* tally

// ── STEP 2: SCOPE ──────────────────────────────────────────────────────────

/**
 * resolveScope({ editor, buffer, allLines, text, filePath, params })
 *
 * Reads every hint style and resolves them to a single search window, using the
 * same decision-ladder priority replace's description teaches the LLM:
 *   afterRow > banner/ifdefBlock > inFunction > betweenHint >
 *   afterFunction/beforeFunction > afterSymbol/beforeSymbol >
 *   afterString/beforeString > afterLine/beforeLine > (whole file)
 * Only the first matching group is used; the rest are ignored.
 *
 * buffer may be null (read passes null): every branch works from allLines/text.
 *
 * params: {
 *   banner, ifdefBlock, ifdefEdge('open'|'close'),  -- structural anchors
 *   inFunction, betweenHint:{start,end},
 *   afterFunction, beforeFunction, afterSymbol, beforeSymbol,
 *   afterString, beforeString, afterLine, beforeLine,
 *   afterRow,        -- internal raw-row override ("search from this row to EOF"); wins over all
 *   occurrence,      -- disambiguates any hint that matches more than once
 *   hintRadius,      -- window size for the directional hints (default HINT_RADIUS)
 *   fuzzyWhitespace  -- forwarded to afterString/beforeString matching
 * }
 *
 * Returns on success:
 *   { searchStart, searchEnd, scopeLabel, _hasScope, via,
 *     anchorRow?, endAnchorRow?, positional? }
 *   searchStart/searchEnd are 0-based row bounds, inclusive.
 *   anchorRow    -- the landmark row (function start, banner row, matched string row, ...).
 *   endAnchorRow -- only set when the hint resolves to a RANGE: banner, ifdefBlock
 *                   and betweenHint. For those, searchStart..searchEnd IS the range, so a
 *                   caller can delete it (delete) or position after it (insert).
 *   positional   -- true only for afterLine/beforeLine (drifts if lines shift).
 *   _hasScope    -- false when no hint was given at all (whole file is the window).
 *
 * Returns on failure:
 *   { error: { kind: 'notFound'|'ambiguous'|'anchorError'|'needsTreeSitter',
 *              hintName, hintValue, symbols?, raw?, message?, ambiguous?, candidates? } }
 *   kind 'anchorError' carries a complete pre-formatted `message` (structural anchors and
 *   betweenHint); callers should surface it verbatim. For the STRUCTURAL anchors it also
 *   sets `ambiguous:true` on an ambiguity, plus `candidates` (1-based lines); betweenHint's
 *   anchorError carries only `message`, with no ambiguous flag.
 *   'notFound'/'ambiguous' carry raw resolver output for buildFailResponse to format.
 */
function _resolveScopeCore({ editor, buffer, allLines, text, filePath, params }) {
  const {
    inFunction, betweenHint, afterFunction, beforeFunction,
    afterSymbol, beforeSymbol, afterString, beforeString,
    afterLine, beforeLine, startLine, endLine, afterRow, occurrence, hintRadius, fuzzyWhitespace = false,
    banner, ifdefBlock, ifdefEdge,
  } = params || {};
  const radius = hintRadius || HINT_RADIUS;
  const symbols = getSymbols(editor, text, filePath);
  const hasHint = !!(inFunction || betweenHint || afterFunction || beforeFunction ||
    afterSymbol || beforeSymbol || afterString || beforeString ||
    afterLine != null || beforeLine != null || startLine != null || endLine != null || afterRow != null || occurrence != null ||
    banner !== undefined || ifdefBlock !== undefined);

  // Raw row passthrough — for callers (delete_block's start/end pair,
  // apply-patch's hunk rescue) that already know a specific row to resume
  // searching from and don't need named-hint resolution. Unlike afterLine
  // (a user-facing hint windowed to ±radius around a line number), this is
  // an internal scope override: "search from this exact row to EOF", no
  // radius clamping. Takes priority over named hints when both are present,
  // since it represents an already-resolved position, not a fresh lookup.
  if (afterRow != null) {
    const anchorRow = Math.max(0, Math.min(allLines.length - 1, afterRow));
    return { searchStart: anchorRow, searchEnd: Math.max(anchorRow, allLines.length - 1), scopeLabel: '', _hasScope: true, anchorRow, via: 'afterRow' };
  }

  // Structural anchors -- banner (banner comment) / ifdefBlock
  // (#ifdef..#endif). Resolved via buffer-helpers.resolveStructuralAnchor so the
  // B44 ambiguity rules (occurrence omitted + >1 match refuses; occurrence given,
  // including 1, resolves directly) are shared, not forked. A structural anchor
  // resolves to a ROW RANGE, so searchStart/searchEnd/anchorRow/endAnchorRow are
  // the range itself -- callers that position relative to the landmark (insert
  // after endAnchorRow) or delete the range (delete) read those directly.
  // scopeLabel is deliberately neutral (no "after"/"before"): insert and delete
  // use the same range differently and each builds its own wording.
  // Failures are returned as kind:'anchorError' with the message pre-formatted
  // here (wording carried over verbatim from insert/delete's former hand-rolled
  // branches), because anchorError() in tool-hints.js is shaped for symbol/string
  // results and would mislabel banner/#ifdef matches as "functions".
  // resolveStructuralAnchor only ever calls buffer.getLines(), so it is fed an
  // adapter over allLines -- callers such as read pass buffer:null, and this
  // must not throw for them.
  if (banner !== undefined || ifdefBlock !== undefined) {
    const hintName  = banner !== undefined ? 'banner' : 'ifdefBlock';
    const hintValue = banner !== undefined ? banner : ifdefBlock;
    const resolved = resolveStructuralAnchor({ getLines: () => allLines }, { banner, ifdefBlock, ifdefEdge, occurrence });
    if (!resolved) {
      return { error: { kind: 'anchorError', hintName, hintValue, message: `\u274C ${hintName}: "${hintValue}" not found. Use get-structural-anchors to list available anchors.` } };
    }
    if (resolved.ambiguous) {
      const lines = resolved.matches.map(m => m.startRow + 1).join(', ');
      if (resolved.outOfRange) {
        return { error: { kind: 'anchorError', ambiguous: true, hintName, hintValue, candidates: resolved.matches.map(m => m.startRow + 1), message: `\u274C ${hintName}: "${hintValue}" has only ${resolved.matches.length} match${resolved.matches.length === 1 ? '' : 'es'} (lines ${lines}) but occurrence:${resolved.occurrence} was requested. Nothing was changed — use an occurrence between 1 and ${resolved.matches.length}.` } };
      }
      return { error: { kind: 'anchorError', ambiguous: true, hintName, hintValue, candidates: resolved.matches.map(m => m.startRow + 1), message: `\u274C ${hintName}: "${hintValue}" matches ${resolved.matches.length} places (lines ${lines}). Narrow the hint or add occurrence:N to pick one.` } };
    }
    return {
      searchStart: resolved.startRow, searchEnd: resolved.endRow,
      scopeLabel: ` at ${hintName} "${hintValue}"`, _hasScope: true,
      anchorRow: resolved.startRow, endAnchorRow: resolved.endRow, via: hintName,
      occurrenceConsumed: occurrence != null, // S1: occurrence was spent picking this anchor; content matchers must not re-apply it
    };
  }

  if (inFunction) {
    const r = resolveSymbolPosition(symbols, inFunction, 'function', 'inside', radius);
    if (r.notFound)   return { error: { kind: 'notFound', hintName: 'inFunction', hintValue: inFunction, symbols } };
    if (r.ambiguous) {
      if (Number.isInteger(occurrence) && occurrence >= 1 && occurrence <= r.matches.length) {
        const m = r.matches[occurrence - 1];
        return { searchStart: m.startRow, searchEnd: m.endRow, scopeLabel: ` within function "${inFunction}" (occurrence ${occurrence})`, _hasScope: true, anchorRow: m.startRow, via: 'inFunction', occurrenceConsumed: true };
      }
      return { error: { kind: 'ambiguous', hintName: 'inFunction', hintValue: inFunction, raw: r } };
    }
    return { searchStart: r.startRow, searchEnd: r.endRow, scopeLabel: ` within function "${inFunction}"`, _hasScope: true, anchorRow: r.anchorRow, via: 'inFunction' };
  }

  if (betweenHint) {
    const rs = resolveAnchor(betweenHint.start, symbols, text);
    const es = anchorError('betweenHint.start', betweenHint.start, rs, symbols);
    if (es) return { error: { kind: 'anchorError', message: es } };
    const re = resolveAnchor(betweenHint.end, symbols, text);
    const ee = anchorError('betweenHint.end', betweenHint.end, re, symbols);
    if (ee) return { error: { kind: 'anchorError', message: ee } };
    return { searchStart: rs.row, searchEnd: re.row, scopeLabel: ' within betweenHint region', _hasScope: true, anchorRow: rs.row, endAnchorRow: re.row, via: 'betweenHint' };
  }

  if (afterFunction || beforeFunction) {
    const name = afterFunction || beforeFunction;
    const dir  = afterFunction ? 'after' : 'before';
    const r = resolveSymbolPosition(symbols, name, 'function', dir, radius);
    const hintName = afterFunction ? 'afterFunction' : 'beforeFunction';
    if (r.notFound)  return { error: { kind: 'notFound', hintName, hintValue: name, symbols } };
    if (r.ambiguous) {
      if (Number.isInteger(occurrence) && occurrence >= 1 && occurrence <= r.matches.length) {
        const m = r.matches[occurrence - 1];
        const anchorRow = dir === 'after' ? m.endRow : m.startRow;
        const searchStart = dir === 'after' ? anchorRow : Math.max(0, anchorRow - radius);
        const searchEnd   = dir === 'after' ? anchorRow + radius : anchorRow;
        return { searchStart, searchEnd, scopeLabel: ` ${dir} function "${name}" (occurrence ${occurrence})`, _hasScope: true, anchorRow, via: hintName, occurrenceConsumed: true };
      }
      return { error: { kind: 'ambiguous', hintName, hintValue: name, raw: r } };
    }
    return { searchStart: r.startRow, searchEnd: r.endRow, scopeLabel: ` ${dir} function "${name}"`, _hasScope: true, anchorRow: r.anchorRow, via: hintName };
  }

  if (afterSymbol || beforeSymbol) {
    const name = afterSymbol || beforeSymbol;
    const dir  = afterSymbol ? 'after' : 'before';
    const r = resolveSymbolPosition(symbols, name, 'any', dir, radius);
    const hintName = afterSymbol ? 'afterSymbol' : 'beforeSymbol';
    if (r.needsTreeSitter) return { error: { kind: 'needsTreeSitter', hintName, hintValue: name } };
    if (r.notFound)        return { error: { kind: 'notFound', hintName, hintValue: name, symbols } };
    if (r.ambiguous) {
      if (Number.isInteger(occurrence) && occurrence >= 1 && occurrence <= r.matches.length) {
        const m = r.matches[occurrence - 1];
        const anchorRow = dir === 'after' ? m.endRow : m.startRow;
        const searchStart = dir === 'after' ? anchorRow : Math.max(0, anchorRow - radius);
        const searchEnd   = dir === 'after' ? anchorRow + radius : anchorRow;
        return { searchStart, searchEnd, scopeLabel: ` ${dir} symbol "${name}" (occurrence ${occurrence})`, _hasScope: true, anchorRow, via: hintName, occurrenceConsumed: true };
      }
      return { error: { kind: 'ambiguous', hintName, hintValue: name, raw: r } };
    }
    return { searchStart: r.startRow, searchEnd: r.endRow, scopeLabel: ` ${dir} symbol "${name}"`, _hasScope: true, anchorRow: r.anchorRow, via: hintName };
  }

  if (afterString || beforeString) {
    const val = afterString || beforeString;
    const dir = afterString ? 'after' : 'before';
    const r = resolveStringPosition(allLines, val, dir, radius, { fuzzyWhitespace });
    const hintName = afterString ? 'afterString' : 'beforeString';
    if (r.notFound)  return { error: { kind: 'notFound', hintName, hintValue: val, multiLine: r.multiLine } };
    if (r.ambiguous) {
      if (Number.isInteger(occurrence) && occurrence >= 1 && occurrence <= r.rows.length) {
        const anchorRow = r.rows[occurrence - 1];
        const searchStart = dir === 'after' ? anchorRow : Math.max(0, anchorRow - radius);
        const searchEnd   = dir === 'after' ? anchorRow + radius : anchorRow;
        return { searchStart, searchEnd, scopeLabel: ` (occurrence ${occurrence})`, _hasScope: true, anchorRow, via: hintName, occurrenceConsumed: true };
      }
      return { error: { kind: 'ambiguous', hintName, hintValue: val, raw: r } };
    }
    return { searchStart: r.startRow, searchEnd: r.endRow, scopeLabel: r.viaFuzzyWhitespace ? ' [fuzzyWhitespace]' : '', _hasScope: true, anchorRow: r.anchorRow, via: hintName };
  }

  // startLine / endLine (2026-11-12, TODO R3a / H13 step A1) -- the MATCH given by POSITION: an exact 1-based inclusive
  // row range, as matchString is the match by content. Checked BEFORE afterLine/beforeLine (an exact range is more
  // specific than a radius window) but after every named hint. positional:true, so the drift nudge applies; occurrence
  // is NOT consumed (a content match inside the range may still use it). Failures are anchorError results with the
  // message pre-formatted (wording carried over verbatim from delete's former Mode 6) and a `reason` the caller can tally.
  if (startLine != null || endLine != null) {
    const lineCount = allLines.length;
    const hintValue = [startLine, endLine].map(v => (v == null ? '' : v)).join('-');
    const lineFail = (reason, message) => ({ error: { kind: 'anchorError', reason, hintName: 'startLine', hintValue, message } });
    if (startLine == null || endLine == null) {
      return lineFail('missingEnd', `\u274C startLine and endLine must be given together (got startLine=${startLine}, endLine=${endLine}).`);
    }
    if (startLine < 1 || endLine < 1) {
      return lineFail('notOneBased', [`\u274C Line numbers must be 1-based (got startLine=${startLine}, endLine=${endLine}).`, `   File has ${lineCount} lines.`].join('\n'));
    }
    if (startLine > endLine) {
      return lineFail('inverted', [`\u274C startLine (${startLine}) must be <= endLine (${endLine}).`, `   Did you mean startLine=${endLine}, endLine=${startLine}?`].join('\n'));
    }
    if (endLine > lineCount) {
      const tailStart = Math.max(0, lineCount - 1 - 4);
      const tail = allLines.slice(tailStart).map((l, i) => `${String(tailStart + i + 1).padStart(4)}: ${l}`).join('\n');
      return lineFail('outOfRange', [`\u274C endLine ${endLine} exceeds file length ${lineCount}.`, `\n\u26A0\uFE0F End of file (lines ${tailStart + 1}\u2013${lineCount}):\n${tail}`].join('\n'));
    }
    return { searchStart: startLine - 1, searchEnd: endLine - 1, scopeLabel: ` at lines ${startLine}\u2013${endLine}`, _hasScope: true, anchorRow: startLine - 1, endAnchorRow: endLine - 1, via: 'startLine', positional: true };
  }

  if (afterLine != null || beforeLine != null) {
    const n   = afterLine != null ? afterLine : beforeLine;
    const dir = afterLine != null ? 'after' : 'before';
    const r = resolveLinePosition(allLines.length, n, dir, radius);
    return { searchStart: r.startRow, searchEnd: r.endRow, scopeLabel: '', _hasScope: true, anchorRow: r.anchorRow, via: afterLine != null ? 'afterLine' : 'beforeLine', positional: true };
  }

  // No scoping hint at all — whole file is the window.
  return { searchStart: 0, searchEnd: Math.max(0, allLines.length - 1), scopeLabel: '', _hasScope: hasHint, via: 'none' };
}

// ---------------------------------------------------------------------------
// resolveScope -- public entry point. Thin wrapper over _resolveScopeCore (S4, 2026-09-21).
//
// WHY A WRAPPER: the core has ~13 separate return literals. buildFailResponse now needs the
// RAW HINT VALUES the caller passed (afterLine's number for the drift nudge, afterString's
// text for the "Hint used:" label, ...) so fail-diagnostics.js can name the active hint and
// pick the finer failure reason. Attaching them here, once, means NO call site changes and no
// edit to any of the core's return statements.
//
// The hints ride on the scope object as `scope.hints`. Error results are returned untouched
// (buildFailResponse's scope-failure branch does not use them). The list below must match the
// hints fail-diagnostics.js reads: activeHintLabel() and classify().
// ---------------------------------------------------------------------------
const DIAG_HINT_KEYS = ['afterString', 'afterLine', 'beforeString', 'beforeLine', 'inFunction', 'betweenHint',
                        'afterFunction', 'beforeFunction', 'afterSymbol', 'beforeSymbol', 'startLine', 'endLine',
                        'occurrence']; // occurrence is NOT read by diagnose(); buildFailResponse uses it for replace's "occurrence > 1" scope rule
function resolveScope(args) {
  const scope = _resolveScopeCore(args);
  if (scope && !scope.error) {
    const p = (args && args.params) || {};
    const hints = {};
    for (const k of DIAG_HINT_KEYS) if (p[k] !== undefined) hints[k] = p[k];
    scope.hints = hints;
    // 2026-10-15: the radius the line / string / symbol resolvers actually used, so the drift nudge can
    // print it. Kept OFF scope.hints on purpose: hints feed classify() and the fault log's hint names.
    scope.hintRadius = p.hintRadius || HINT_RADIUS;
    scope.symbolsNow = () => getSymbols(args.editor, args.text, args.filePath); // R3s: only a failure message needs it
  } else if (scope && scope.error && scope.error.kind === 'ambiguous' && args && args.params && args.params.occurrence != null) {
    // 2026-10-14: the core only returns 'ambiguous' WITH an occurrence when that occurrence was
    // past the matches (an in-range one resolves directly). Tag the error so buildFailResponse can
    // say so, instead of advising "use occurrence:N" to a caller who already passed one.
    scope.error.occurrence = args.params.occurrence;
  }
  return scope;
}

// -- scopeErrorIsOutOfRange (2026-10-14) ------------------------------------------
// Bucket helper for callers that tally scope failures (insert, replace-block,
// replace-function-body). _resolveScopeCore resolves an ambiguous anchor DIRECTLY whenever
// the caller's occurrence is within the number of matches (occurrenceConsumed), so an
// 'ambiguous' scope error that still carries an occurrence can only mean the occurrence was
// BEYOND the matches: an out-of-range request, not a missing or an unscoped duplicate.
// Pure: takes the error object resolveScope returned and the occurrence the caller passed.
function scopeErrorIsOutOfRange(error, occurrence) {
  if (!error || occurrence == null) return false;
  return error.kind === 'ambiguous' || error.ambiguous === true;
}

// ── STEP 3: MATCH ──────────────────────────────────────────────────────────

function scanBlock(lines, needleLines, cmp) {
  const n = needleLines.length;
  const hits = [];
  for (let i = 0; i + n <= lines.length; i++) {
    let ok = true;
    for (let j = 0; j < n; j++) {
      if (!cmp(lines[i + j], needleLines[j])) { ok = false; break; }
    }
    if (ok) hits.push(i);
  }
  return hits;
}

// -- S1 (2026-09-20): occurrence safety for every content matcher ---------------
// Engine defaults must be safe for DESTRUCTIVE callers (delete, replace-block,
// replace-function-body). Before S1 the matchers did hits[Math.min(occurrence, n) - 1],
// so occurrence:5 with 2 matches silently picked match 2 -- a wrong-target write.
//
// Two rules, shared by matchContent / matchBlock / matchFunction:
//   1. occurrence is spent ONCE. If resolveScope() already used it to disambiguate an
//      ambiguous anchor (scope.occurrenceConsumed), the content matcher must not
//      re-apply it -- callers such as replace-block forward the same occurrence to
//      both stages. With it spent, the content stage is judged on its own: exactly one
//      hit in the window proceeds, more than one is refused as ambiguous.
//   2. An occurrence that reaches the content stage must be an integer in 1..total.
//      Anything else is refused with reason:'occurrenceOutOfRange' and NOTHING is
//      written -- it is never clamped.
function contentOccurrence(scope, occurrence) {
  return (scope && scope.occurrenceConsumed) ? undefined : occurrence;
}

function occurrenceOutOfRange(occurrence, total) {
  return occurrence != null && (!Number.isInteger(occurrence) || occurrence < 1 || occurrence > total);
}

function occurrenceFail(occurrence, total, matchLines) {
  return { matched: false, reason: 'occurrenceOutOfRange', occurrence, totalMatches: total, matchLines };
}

/**
 * matchContent(needle, { allLines, text }, scope, opts)
 *
 * Finds needle (one or more lines) inside the window scope resolved. Waterfall, stopping
 * at the first stage that finds a hit:
 *   1. exact line-for-line match
 *   2. fuzzyWhitespace -- trim-compare each line          (only if opts.fuzzyWhitespace)
 *   3. fuzzyContent    -- unicode-normalised compare      (only if opts.fuzzyContent)
 *   4. autoRescue      -- recover.js combined whitespace+unicode diagnosis, within scope only
 *                         (it never strips a needle's extra trailing comment, and there is no
 *                         search outside the resolved scope; both were removed 2026-10-11)
 *
 * opts: { fuzzyWhitespace, fuzzyContent, occurrence, autoRescue, allOccurrences }
 *   allOccurrences (default false, S5) — when true, bypasses the occurrence/ambiguity
 *   waterfall entirely and returns EVERY hit in scope as { matched, totalMatches, hits: [...] },
 *   where each hits[] entry has the usual { matchLine, matchEndLine, actualLines } shape.
 *   For replace-all-style callers that want every match, not one disambiguated match.
 *   occurrence is ignored when this is set. matched is false only when totalMatches is 0.
 *   autoRescue (default true, B32) — after the explicit waterfall above finds
 *   nothing, automatically try lib/recover.js's combined-transform diagnosis
 *   (catches a line needing BOTH whitespace and encoding fixes at once, which
 *   the sequential fuzzyWhitespace/fuzzyContent passes above can miss since
 *   neither combines trim+normalize). It stays inside the resolved scope. A needle
 *   that matches only partly, only outside the scope, or only apart from a
 *   trailing comment is NOT rescued: it returns noMatch and diagnose() explains
 *   it (PARTIAL MATCH / FOUND OUTSIDE SCOPE / FOUND ELSEWHERE / COMMENT MISMATCH).
 *   Set false for callers that want strict, predictable matching only, with no
 *   automatic transform guessing.
 *
 * Returns on success:
 *   { matched: true, matchLine, matchEndLine, transforms: [...], totalMatches,
 *     actualLines: [...] }   (actualLines = real buffer content at the match —
 *     used by applyEdit()/applyEditAll() for B39/B40 drift verification
 *     (confirming the target rows still hold this content immediately before
 *     writing). NOTE: this does NOT make a fuzzyWhitespace commit preserve
 *     the buffer's real indentation -- applyEdit() writes the caller's newStr
 *     verbatim, with whatever indentation the caller supplied. fuzzyWhitespace
 *     only relaxes indentation-sensitivity during MATCHING, not on commit.
 *     Audited 2026-09-27, session notes [60].)
 *
 * Returns on failure:
 *   { matched: false, reason: 'noMatch'|'ambiguous', ...}
 */
function matchContent(needle, { allLines, text }, scope, opts = {}) {
  const { fuzzyWhitespace = false, fuzzyContent = false, autoRescue = true, allOccurrences = false } = opts;
  const occurrence = contentOccurrence(scope, opts.occurrence); // S1: null/undefined when the scope anchor already spent it
  const startRow = Math.max(0, scope.searchStart);
  const endRow   = Math.min(allLines.length - 1, scope.searchEnd);
  const scopedLines = allLines.slice(startRow, endRow + 1);

  const needleLines = needle.split('\n');
  const n = needleLines.length;
  const transforms = [];
  let matchLineCount = n; // may grow/shrink if a recover.js rescue rebuilds a needle of different length

  let hits = scanBlock(scopedLines, needleLines, (a, b) => a === b);

  if (hits.length === 0 && fuzzyWhitespace) {
    hits = scanBlock(scopedLines, needleLines, (a, b) => a.trim() === b.trim());
    if (hits.length > 0) transforms.push('fuzzyWhitespace');
  }

  if (hits.length === 0 && fuzzyContent) {
    const normNeedleLines = needleLines.map(normUnicode);
    hits = scanBlock(scopedLines, normNeedleLines, (a, b) => normUnicode(a) === b);
    if (hits.length > 0) transforms.push('fuzzyContent');
  }

  // B32 recover stage #1 — combined single-pass diagnosis (recover.js
  // profiledMatch). Only attempted automatically once the explicit waterfall
  // above has found nothing; stays within the resolved scope.
  // Skipped when the caller passed a whole-number occurrence above 1 (2026-10-15). The rescue ignores
  // occurrence and yields at most one candidate, so occurrence:K could never mean "the Kth rescued match",
  // and there was no exact list for K to refer to. Fail as plain noMatch and let diagnose() explain.
  if (hits.length === 0 && autoRescue && !(Number.isInteger(occurrence) && occurrence > 1)) {
    const scopedText = scopedLines.join('\n');
    const profiled = profiledMatch(needle, scopedText, { stripComment: false });
    if (profiled && profiled.ambiguous) {
      // B41: recover.js signalled two similar-enough lines within the scoped
      // window -- do not silently pick one. Surface as a normal ambiguous
      // match failure (same shape the caller already handles from the exact
      // waterfall above).
      // disproportionate (2026-09-26): a distinct sub-case -- ONE candidate
      // whose unicode-normalized rebuild span grew far longer than the
      // needle, not several similar candidates. Different cause, different
      // message; same refuse-don't-guess shape as the rest of this block.
      if (profiled.disproportionate) {
        return { matched: false, reason: 'ambiguous', matchLines: null,
          message: 'unicode-normalized fuzzy rescue matched a span far larger than old_str -- likely zero-width/BOM/box-drawing characters collapsing under normalization. Narrow old_str or tighten the scope hint.' };
      }
      return { matched: false, reason: 'ambiguous', matchLines: null,
        message: 'fuzzy rescue found more than one similar candidate in scope -- narrow old_str, tighten the scope hint, or use occurrence:N.' };
    }
    if (profiled) {
      const idx = scopedText.indexOf(profiled.rebuiltNeedle);
      if (idx !== -1) {
        const pick = scopedText.substring(0, idx).split('\n').length - 1;
        hits = [pick];
        matchLineCount = profiled.rebuiltNeedle.split('\n').length;
        if (profiled.tags.fuzzyContent)          transforms.push('fuzzyContent');
        else if (profiled.tags.fuzzyWhitespace)  transforms.push('fuzzyWhitespace');
      }
    }
  }

  // There is deliberately NO stage 2 here any more (PJ, 2026-10-11). recover.js partialMatchRescue used to
  // search the WHOLE buffer and commit text found OUTSIDE the resolved scope, even an exact needle that lived
  // only outside the caller's inFunction/afterString scope. A needle that matches only partly, or only
  // outside the scope, now falls through to noMatch and diagnose() explains it (PARTIAL MATCH / FOUND OUTSIDE
  // SCOPE), so the caller retries with the right scope or text instead of an edit it did not ask for.

  if (hits.length === 0) {
    // R2g: if only occurrence kept the rescue above from running, and it would have found the text, say so.
    const skipped = autoRescue && Number.isInteger(occurrence) && occurrence > 1
      && !!profiledMatch(needle, scopedLines.join('\n'), { stripComment: false });
    return { matched: false, reason: 'noMatch', transforms, ...(skipped ? { rescueSkipped: occurrence } : {}) };
  }
  if (allOccurrences) {
    // S5 (2026-09-25): literal-match sibling of the regex branch above -- same
    // contract: always the hits[] shape, occurrence/ambiguity rules below don't apply.
    return {
      matched: true,
      reason: null,
      transforms,
      totalMatches: hits.length,
      hits: hits.map(h => {
        const matchLine = startRow + h;
        return { matchLine, matchEndLine: matchLine + matchLineCount - 1, actualLines: allLines.slice(matchLine, matchLine + matchLineCount) };
      }),
    };
  }
  if (hits.length > 1 && occurrence == null) {
    return { matched: false, reason: 'ambiguous', matchLines: hits.map(h => startRow + h + 1) };
  }

  if (occurrenceOutOfRange(occurrence, hits.length)) {
    return occurrenceFail(occurrence, hits.length, hits.map(h => startRow + h + 1));
  }
  const pick = hits[(occurrence ?? 1) - 1];
  const matchLine = startRow + pick;
  return {
    matched: true,
    matchLine,
    matchEndLine: matchLine + matchLineCount - 1,
    transforms,
    totalMatches: hits.length,
    actualLines: allLines.slice(matchLine, matchLine + matchLineCount),
  };
}

// ── STEP 3b: MATCH A BRACE-DELIMITED BLOCK ──────────────────────────────────

/**
 * matchBlock(anchor, { allLines }, scope, opts)
 *
 * Shares resolveScope() with every other tool for hint resolution, then does
 * what matchContent() can't: locate an anchor LINE within the resolved scope
 * and brace-match forward from it to find a whole { } block, rather than
 * matching a literal multi-line needle. Built for replace-block (T-block,
 * 2026-09-18), which previously hand-rolled its own scope resolution AND its
 * own brace-counting privately (see session notes [28]) — this only replaces
 * the anchor-finding half; brace-counting itself has no meaningful "fuzzy" or
 * "regex" variant so it stays a single plain algorithm here, shared for any
 * future block-shaped tool rather than duplicated again.
 *
 * opts: { occurrence, fuzzyWhitespace } — same semantics as matchContent:
 *   occurrence == null with >1 anchor hit in scope → ambiguous (safe refusal);
 *   occurrence:N picks the Nth anchor line, including occurrence:1 explicit
 *   (the [27] fix — no separate off-by-one convention introduced here).
 *
 * Returns on success:
 *   { matched: true, matchLine: anchorRow, matchEndLine: closeBraceRow,
 *     braceStartRow, transforms: [], totalMatches, actualLines }
 *   (matchLine/matchEndLine name-match matchContent's shape so applyEdit()
 *   and buildMatchResponse() work unmodified on the result.)
 *
 * Returns on failure:
 *   { matched: false, reason: 'noMatch'|'ambiguous'|'braceMatchFailed', ... }
 */
function matchBlock(anchor, { allLines }, scope, opts = {}) {
  const { fuzzyWhitespace = false, fuzzyContent = false } = opts;
  const occurrence = contentOccurrence(scope, opts.occurrence); // S1
  const startRow = Math.max(0, scope.searchStart);
  const endRow   = Math.min(allLines.length - 1, scope.searchEnd);

  // XW23 (2026-11-18): fuzzyContent compares through the same unicode normalisation matchContent uses (curly quotes,
  // dashes, NBSP, zero-width characters). The default stays an exact substring test.
  const _n = fuzzyContent ? normUnicode : (s) => s;
  const _a = _n(anchor);
  const cmp = fuzzyWhitespace
    ? (line) => _n(line).trim().includes(_a.trim())
    : (line) => _n(line).includes(_a);

  const hits = [];
  for (let i = startRow; i <= endRow; i++) {
    if (cmp(allLines[i])) hits.push(i);
  }

  if (hits.length === 0) {
    return { matched: false, reason: 'noMatch', transforms: [] };
  }
  if (hits.length > 1 && occurrence == null) {
    return { matched: false, reason: 'ambiguous', matchLines: hits.map(h => h + 1) };
  }

  if (occurrenceOutOfRange(occurrence, hits.length)) {
    return occurrenceFail(occurrence, hits.length, hits.map(h => h + 1));
  }
  const anchorRow = hits[(occurrence ?? 1) - 1];

  // Find next { at or after anchorRow (bail on a bare declaration `;` first)
  let braceStartRow = -1;
  for (let i = anchorRow; i < allLines.length; i++) {
    if (allLines[i].includes('{')) { braceStartRow = i; break; }
    if (i > anchorRow && allLines[i].includes(';')) break;
  }
  if (braceStartRow === -1) {
    return { matched: false, reason: 'braceMatchFailed', anchorRow };
  }

  // Brace-count forward to the matching close.
  let depth = 0;
  let closeRow = -1;
  for (let i = braceStartRow; i < allLines.length; i++) {
    for (const ch of allLines[i]) {
      if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) { closeRow = i; break; } }
    }
    if (closeRow !== -1) break;
  }
  if (closeRow === -1) {
    return { matched: false, reason: 'braceMatchFailed', anchorRow, braceStartRow };
  }

  return {
    matched: true,
    matchLine: anchorRow,
    matchEndLine: closeRow,
    braceStartRow,
    transforms: [],
    totalMatches: hits.length,
    actualLines: allLines.slice(anchorRow, closeRow + 1),
  };
}

// ── STEP 4: EDIT ───────────────────────────────────────────────────────────
// ── STEP 3b: MATCH — matchFunction (replace-function-body port, 2026-09-18) ─
//
// Resolves a NAMED FUNCTION to its complete tree-sitter symbol range
// (signature line through closing brace) inside the window resolveScope()
// already computed. Unlike matchBlock, no anchor-scan or brace-count is
// needed — resolveSymbolPosition already returns exact bounds from the
// parse tree. scope's other hints (afterFunction/afterString/betweenHint/
// etc.) act purely as a disambiguation WINDOW here, narrowing which
// same-named candidate is meant — they do not themselves name the target.
//
// Ambiguity/occurrence follows the same convention as matchBlock/resolveScope
// (fixed per the occurrence:1-explicit vs omitted distinction, session note
// [27]): omitted + >1 candidate in scope → refuse with candidate line list;
// occurrence:N → resolve directly, never silently guesses.
//
// NOTE: intentionally does NOT accept an "outer containing function" hint
// (replace-function-body's old inFunction-as-outer-scope). That parameter
// was a modifier on the implicit target name rather than a real anchor,
// had zero real-world usage, and the scenario it existed for (two function
// DEFINITIONS sharing a name in one translation unit) isn't legal C —
// removed rather than ported. See session notes [33]-[37].
function matchFunction(fnName, { allLines }, scope, opts = {}) {
  const { symbols = [] } = opts;
  const occurrence = contentOccurrence(scope, opts.occurrence); // S1
  const startRow = Math.max(0, scope.searchStart);
  const endRow   = Math.min(allLines.length - 1, scope.searchEnd);

  const candidates = symbols
    .filter(s => s.name === fnName && s.startRow >= startRow && s.startRow <= endRow)
    .sort((a, b) => a.startRow - b.startRow);

  if (candidates.length === 0) {
    return { matched: false, reason: 'noMatch', transforms: [] };
  }
  if (candidates.length > 1 && occurrence == null) {
    return { matched: false, reason: 'ambiguous', matchLines: candidates.map(c => c.startRow + 1) };
  }

  if (occurrenceOutOfRange(occurrence, candidates.length)) {
    return occurrenceFail(occurrence, candidates.length, candidates.map(c => c.startRow + 1));
  }
  const sym = candidates[(occurrence ?? 1) - 1];

  return {
    matched: true,
    matchLine: sym.startRow,
    matchEndLine: sym.endRow,
    transforms: [],
    totalMatches: candidates.length,
    actualLines: allLines.slice(sym.startRow, sym.endRow + 1),
    sig: sym.sig,
    kind: sym.kind,
  };
}

// ── STEP 4: EDIT ───────────────────────────────────────────────────────────

/**
 * applyEdit(buffer, match, newStr)
 * Writes newStr over the matched line range. Returns { linesChanged, newLineCount, startRow, endRow }.
 * Caller is responsible for old_str/new_str semantics (e.g. new_str:'' = delete).
 *
 * B39/B40 port (2026-09-17) — replace's own hand-rolled commit path has two
 * safety checks match-engine.js never had: B39 re-verifies the buffer hasn't
 * drifted since matchContent() ran (a fast successive edit can shift line
 * numbers between match-time and write-time) and relocates or refuses rather
 * than write at a stale row; B40 verifies the live buffer's actual content at
 * the target rows is still byte-for-byte what matchContent() reported
 * (match.actualLines) immediately before writing, refusing rather than
 * splicing into the wrong place if it isn't. Both are real, independently
 * battle-tested (B39: v0.20.0; B40 follow-on same session) safety nets replace
 * has and this engine didn't — ported here because they're strictly better
 * than the bare setTextInRange() this function previously did, not because
 * replace itself needed porting (see mcp-server-refactor-plan.md B32 —
 * the rest of replace's hand-rolled matching logic was independently
 * hardened via B38/B57/B58 and is NOT a gap versus this engine).
 *
 * Adapted from replace's offset-based version (buffer.getText() substring
 * compare) to this engine's row-based match shape: compares actual buffer
 * lines at [startRow, endRow] against match.actualLines instead of a raw
 * character-offset substring. Verification is skipped if the caller didn't
 * provide actualLines (older/partial match results) to avoid a hard
 * dependency on every caller populating it — never a hard requirement, only
 * ever a safety upgrade when available.
 *
 * Returns on drift/verification failure: { error: 'driftUnrecoverable' | 'verifyFailed' }
 * instead of the usual success shape — caller must check for `error` before
 * treating the return as a completed edit.
 *
 * REINDENT (2026-09-27, closes the item 3 audit gap in session notes [60]):
 * when match.transforms includes 'fuzzyWhitespace' (the match tolerated an
 * indentation difference between needle and buffer) and a `needle` string is
 * passed as the 4th argument, newStr's lines are reindented before writing so
 * the buffer's REAL indentation is preserved instead of whatever indentation
 * the caller's newStr happened to have. needle is OPTIONAL and OFF BY
 * DEFAULT (existing callers that don't pass it get byte-for-byte the same
 * behavior as before this fix -- no silent behavior change for callers that
 * haven't opted in). Delta is computed the same way apply-patch's existing
 * indentDelta/reindent already does it (mcp-registration.js ~L5072-5091):
 *   indentDelta = (leading whitespace of match.actualLines[0])
 *               - (leading whitespace of needle's first line)
 * then every line of newStr has that same delta applied to its own leading
 * whitespace (clamped at 0, never negative). Only fires when actualLines and
 * needle are both non-empty and transforms includes 'fuzzyWhitespace' --
 * exact/regex/fuzzyContent-only matches are already correctly indented by
 * construction and are left untouched.
 */
function reindentForFuzzyWhitespace(newStr, match, needle) {
  if (!needle || !match || !match.actualLines || match.actualLines.length === 0) return newStr;
  if (!(match.transforms || []).includes('fuzzyWhitespace')) return newStr;
  const bufIndent    = (match.actualLines[0].match(/^[ \t]*/) || [''])[0];
  const needleFirst   = needle.split('\n')[0] || '';
  const needleIndent  = (needleFirst.match(/^[ \t]*/) || [''])[0];
  const indentDelta   = bufIndent.length - needleIndent.length;
  if (indentDelta === 0) return newStr;
  return newStr.split('\n').map(l => {
    if (!l) return l;
    const lineIndent = (l.match(/^[ \t]*/) || [''])[0];
    const newLen     = Math.max(0, lineIndent.length + indentDelta);
    return ' '.repeat(newLen) + l.slice(lineIndent.length);
  }).join('\n');
}

/**
 * withRowEndings(buffer, startRow, endRow, newStr)   (R2d / XW1, 2026-11-19)
 * setTextInRange gives every inserted line the ending of the FIRST replaced row, so replacing rows that
 * end in CRLF after an LF row (or the reverse) changed the line ending of the last row. This writes
 * each new line with the ending of the original row it takes over (extra new lines use the last
 * replaced row's ending). Buffers without lineEndingForRow (test doubles) get the old behaviour.
 */
function withRowEndings(buffer, startRow, endRow, newStr) {
  const ensured = newStr.endsWith('\n') || newStr === '' ? newStr : newStr + '\n';
  if (newStr === '' || !buffer) return { text: ensured, explicit: false };
  // row endings straight from the text (getLines() carries none); lineEndingForRow only for buffer doubles
  let eols = null;
  if (typeof buffer.getText === 'function') eols = buffer.getText().split('\n').map((seg, i, all) => (i === all.length - 1 ? '' : (seg.endsWith('\r') ? '\r\n' : '\n')));
  else if (typeof buffer.lineEndingForRow === 'function') { const n = buffer.getLineCount(); eols = []; for (let r = 0; r < n; r++) eols.push(buffer.lineEndingForRow(r)); }
  if (!eols) return { text: ensured, explicit: false };
  const body  = newStr.endsWith('\n') ? newStr.slice(0, -1) : newStr;
  const lines = body.split(/\r?\n/).map(l => l.replace(/\r$/, '')); // a stray trailing CR on new_str is the row ending, not content
  const eolAt = (i) => { const e = eols[Math.min(startRow + i, endRow)]; return e === undefined ? '\n' : e; };
  // only the LAST new line may keep "no ending" (the replaced row was the file's unterminated last row)
  return { text: lines.map((l, i) => l + (i < lines.length - 1 ? (eolAt(i) || '\n') : eolAt(i))).join(''), explicit: true };
}

function applyEdit(buffer, match, newStr, needle) {
  newStr = reindentForFuzzyWhitespace(newStr, match, needle);
  let startRow = match.matchLine;
  let endRow   = match.matchEndLine;

  // B39: re-verify the target rows still hold what matchContent() found.
  // If not (buffer drifted since matching), try to relocate by searching for
  // the same actualLines block nearby; if that fails too, refuse rather than
  // guess — same remediation shape as replace's commitIndex fallback.
  if (match.actualLines && match.actualLines.length > 0) {
    const liveLines = buffer.getLines();
    const stillThere = match.actualLines.every((l, i) => liveLines[startRow + i] === l);
    if (!stillThere) {
      const blockText = match.actualLines.join('\n');
      const liveText  = liveLines.join('\n');
      const idx = liveText.indexOf(blockText);
      if (idx === -1) {
        return { error: 'driftUnrecoverable' };
      }
      startRow = liveText.substring(0, idx).split('\n').length - 1;
      endRow   = startRow + match.actualLines.length - 1;
    }

    // B40: byte-for-byte verify the (possibly relocated) target rows one more
    // time immediately before writing — catches drift the row realignment
    // above wouldn't (e.g. genuinely identical-looking lines at a different
    // location that happened to satisfy the indexOf above by coincidence).
    const freshLines = buffer.getLines();
    const verifyOk = match.actualLines.every((l, i) => freshLines[startRow + i] === l);
    if (!verifyOk) {
      return { error: 'verifyFailed' };
    }
  }

  const oldLineCount = endRow - startRow + 1;
  const _we = withRowEndings(buffer, startRow, endRow, newStr);
  buffer.setTextInRange([[startRow, 0], [endRow + 1, 0]], _we.text, _we.explicit ? { normalizeLineEndings: false } : undefined);
  const newLineCount = buffer.getLineCount();
  const newLines = newStr === '' ? 0 : newStr.split('\n').length;
  const linesChanged = newLines - oldLineCount;
  return { linesChanged, newLineCount, startRow, endRow };
}

/**
 * applyEditAll(buffer, hits, newStrFor)   (S5, 2026-09-25)
 *
 * Batch sibling of applyEdit, for matchContent's allOccurrences:true result.
 * hits is the hits[] array matchContent returns (each { matchLine, matchEndLine,
 * actualLines }), in the order matchContent found them (ascending row / occurrence
 * order). newStrFor(hit, index) returns the replacement text for that specific
 * hit -- a function, not a single string, because regex replacements with
 * backreferences ($1, named groups) produce different text per hit even for
 * the same pattern. index is the hit's ORIGINAL occurrence index (0 = first
 * occurrence in the file, matching what a caller building per-hit text off
 * matches[i] would expect) -- NOT its position in the highest-row-first write
 * order described below, which would silently hand each hit the wrong index.
 *
 * WHY NOT loop applyEdit(): applyEdit's own drift-relocation searches the
 * WHOLE buffer for actualLines if the expected row doesn't hold them any
 * more. Mid-batch, after earlier hits have already been rewritten, that
 * full-buffer search could relocate onto a DIFFERENT hit's original text
 * (especially likely -- these are, by definition, the same pattern appearing
 * multiple times) and double-edit it. So this function does its own
 * intentionally narrower verification: only the exact expected row is
 * checked, no buffer-wide relocation. A hit whose row has drifted or whose
 * content no longer matches is skipped and reported, never guessed onto a
 * different location.
 *
 * ORDER: hits are sorted and written HIGHEST ROW FIRST. Writing bottom-up
 * means every not-yet-written hit still has a valid row number when its turn
 * comes -- if we instead wrote top-down, each write would shift the line
 * count below it, invalidating every remaining hit's stored row.
 *
 * Returns:
 *   { applied: [{ matchLine, linesChanged }...],   -- hits actually written, original row
 *     skipped: [{ matchLine, reason: 'drifted' }...], -- hits NOT written, buffer untouched for these
 *     totalLinesChanged, newLineCount }
 * Writes nothing at all if hits is empty.
 */
function applyEditAll(buffer, hits, newStrFor, opts = {}) {
  // REINDENT (2026-09-27, same fix as applyEdit -- see its comment for the full
  // rationale/formula). opts: { transforms, needle } -- both optional, off by
  // default. transforms is the top-level matchContent() transforms array (all
  // hits from one allOccurrences pass share it; individual hits[] entries don't
  // carry their own transforms). needle is the original search text whose
  // first-line indent anchors the delta. Existing callers that don't pass opts
  // get byte-for-byte the same behavior as before this fix.
  const _fuzzyWs = !!(opts.needle && (opts.transforms || []).includes('fuzzyWhitespace'));
  // Tag with original (occurrence) index BEFORE sorting into write order, so
  // newStrFor always sees index 0 = first occurrence in the file regardless
  // of the highest-row-first order it's actually invoked in below.
  const withIndex = hits.map((hit, originalIndex) => ({ hit, originalIndex }));
  const ordered = withIndex.slice().sort((a, b) => b.hit.matchLine - a.hit.matchLine); // highest row first
  const applied = [];
  const skipped = [];
  let totalLinesChanged = 0;

  for (const { hit, originalIndex } of ordered) {
    const startRow = hit.matchLine;
    const endRow   = hit.matchEndLine;

    if (hit.actualLines && hit.actualLines.length > 0) {
      const liveLines = buffer.getLines();
      const stillThere = hit.actualLines.every((l, j) => liveLines[startRow + j] === l);
      if (!stillThere) {
        skipped.push({ matchLine: startRow, reason: 'drifted' });
        continue;
      }
    }

    let newStr = newStrFor(hit, originalIndex);
    if (_fuzzyWs && hit.actualLines && hit.actualLines.length > 0) {
      newStr = reindentForFuzzyWhitespace(newStr, { actualLines: hit.actualLines, transforms: ['fuzzyWhitespace'] }, opts.needle);
    }
    const oldLineCount = endRow - startRow + 1;
    const _we = withRowEndings(buffer, startRow, endRow, newStr);
    buffer.setTextInRange([[startRow, 0], [endRow + 1, 0]], _we.text, _we.explicit ? { normalizeLineEndings: false } : undefined);
    const newLines = newStr === '' ? 0 : newStr.split('\n').length;
    const linesChanged = newLines - oldLineCount;
    totalLinesChanged += linesChanged;
    applied.push({ matchLine: startRow, linesChanged });
  }

  return { applied, skipped, totalLinesChanged, newLineCount: buffer.getLineCount() };
}

/**
 * applyEditSpan(buffer, match, newStr)   (S4b, 2026-09-22)
 *
 * Span-mode sibling of applyEdit: writes newStr over a single-line
 * [row, startCol, endCol) fragment (lib/fragment-match.js's matchFragment
 * shape) instead of a whole-row range. Pure addition -- no existing tool
 * calls this yet; nothing changes until a caller opts in.
 *
 * Keeps the same B39/B40 shape as applyEdit (re-verify the target hasn't
 * drifted since matching, relocate if possible, refuse rather than guess) but
 * expressed in row+column terms against match.actualText instead of
 * match.actualLines:
 *   B39 -- if buffer.getLines()[row].slice(startCol, endCol) no longer equals
 *   actualText, first try the SAME row (a same-row edit before this one can
 *   shift columns without shifting rows -- cheap common case worth trying
 *   before a full-buffer search); then fall back to a full-buffer search for
 *   actualText and relocate to wherever it's found. Refuses (driftUnrecoverable)
 *   if it can't be found at all.
 *   B40 -- byte-for-byte re-verify at the (possibly relocated) span
 *   immediately before writing, exactly as applyEdit does for rows.
 *
 * Returns on success: { row, startCol, endCol, newLineCount }
 * Returns on drift/verification failure: { error: 'driftUnrecoverable' | 'verifyFailed' }
 * -- caller must check `error` before treating the return as a completed edit.
 */
function applyEditSpan(buffer, match, newStr) {
  // 2026-10-16: MULTI-ROW span. When match.endRow is set and differs from match.row, the span is
  // [row,startCol]..[endRow,endCol] and match.actualText is the covered text with the rows joined
  // by LF. No relocation: a drifted multi-row span is refused (a commit's planner refuses it
  // first), because guessing a new location for text that crosses lines is not safe. Result shape:
  // { row, startCol, endRow, endCol, newLineCount }.
  if (match.endRow != null && match.endRow !== match.row) {
    const spanNow = (lines) => {
      const a = lines[match.row];
      const b = lines[match.endRow];
      if (typeof a !== 'string' || typeof b !== 'string') return undefined;
      const parts = [a.slice(match.startCol)];
      for (let r = match.row + 1; r < match.endRow; r++) {
        if (typeof lines[r] !== 'string') return undefined;
        parts.push(lines[r]);
      }
      parts.push(b.slice(0, match.endCol));
      return parts.join('\n');
    };
    if (spanNow(buffer.getLines()) !== match.actualText) return { error: 'driftUnrecoverable' };
    // B40: byte-for-byte re-verify immediately before writing, as the single-row path does.
    if (spanNow(buffer.getLines()) !== match.actualText) return { error: 'verifyFailed' };
    buffer.setTextInRange([[match.row, match.startCol], [match.endRow, match.endCol]], newStr);
    return {
      row: match.row, startCol: match.startCol, endRow: match.endRow, endCol: match.endCol,
      newLineCount: buffer.getLineCount ? buffer.getLineCount() : undefined,
    };
  }
  let { row, startCol, endCol } = match;
  const actualText = match.actualText;

  const stillThere = (lines) => typeof lines[row] === 'string' && lines[row].slice(startCol, endCol) === actualText;

  let liveLines = buffer.getLines();
  if (!stillThere(liveLines)) {
    // Same-row rescan first (cheap, common case: another edit shifted columns on this row only).
    const sameRowCol = typeof liveLines[row] === 'string' ? liveLines[row].indexOf(actualText) : -1;
    if (sameRowCol !== -1) {
      startCol = sameRowCol;
      endCol   = sameRowCol + actualText.length;
    } else {
      // Full-buffer relocate: first row anywhere that contains actualText.
      let found = false;
      for (let r = 0; r < liveLines.length; r++) {
        if (typeof liveLines[r] === 'string') {
          const c = liveLines[r].indexOf(actualText);
          if (c !== -1) { row = r; startCol = c; endCol = c + actualText.length; found = true; break; }
        }
      }
      if (!found) return { error: 'driftUnrecoverable' };
    }
  }

  // B40: byte-for-byte re-verify the (possibly relocated) span immediately before writing.
  const freshLines = buffer.getLines();
  if (!stillThere(freshLines)) {
    return { error: 'verifyFailed' };
  }

  buffer.setTextInRange([[row, startCol], [row, endCol]], newStr);
  const newLineCount = buffer.getLineCount ? buffer.getLineCount() : undefined;
  return { row, startCol, endCol, newLineCount };
}

// ── STEP 5: RESPOND ────────────────────────────────────────────────────────

/**
 * buildMatchResponse({ tool, match, edit, buffer, scopeLabel, warnings, dryRun })
 * Success path — wraps buildEditResponse with tags derived from match.transforms.
 */
async function buildMatchResponse({ tool, match, edit, buffer, scopeLabel = '', warnings = {}, dryRun = false }) {
  const tags = (match.transforms || []).slice();
  if (match.totalMatches > 1) tags.push(`occurrence used (${match.totalMatches} total matches)`);
  return buildEditResponse(
    { tool, line: edit.startRow + 1, linesChanged: edit.linesChanged, scopeLabel, tags, dryRun, buffer },
    warnings
  );
}

// features.retryOnFail field lookup, by tool name — kept here rather than
// plumbed in from tool-framework.js's features object, since match-engine.js
// is meant to stay self-contained (same reasoning smartSuggestion already
// uses toolName for its own tool-specific behavior rather than taking a
// features object). Only tools that really merge such a retry (I4, 2026-12-25): delete and
// replace-function-body were listed too, and advertised a retry that the framework cannot do.
// Keep in sync with each tool's features.retryOnFail.field in mcp-registration.js.
const RETRY_FIELD_BY_TOOL = {
  replace: 'old_str',
};

function retryNudge(tool) {
  const field = RETRY_FIELD_BY_TOOL[tool];
  if (!field) return '';
  return `\n💡 Retry cheaply: read or grep-file the actual current content first, then call ${tool} again with just { filePath, ${field}: '<corrected value>' } — no need to resend the rest of the call.`;
}

/**
 * diagnoseFailure({ tool, ctx, scope, needle, subject, fuzzyAdvice })   (S4, 2026-09-21)
 *
 * The DIAGNOSE + TALLY half of a content-match failure, extracted from buildFailResponse so a
 * tool with its OWN framing (a different header, tool-specific notes, its own retry policy) can
 * still share the diagnosis and the fails.* counters instead of hand-rolling a weaker copy.
 * buildFailResponse calls this with the defaults; delete Mode 4 (startContent/endContent) calls it
 * directly. replace will too (S4e).
 *
 * It runs diagnose() (PURE, lib/fail-diagnostics.js) and does the shared bump()s. It returns the
 * message pieces but does NOT assemble a response: the caller owns the header, smartSuggestion
 * (which needs its own noHintsUsed rule), the retry nudge and the return shape.
 *
 *   subject     what to call the needle in the messages (default 'old_str').
 *   fuzzyAdvice false = do not recommend fuzzyWhitespace:true (for calls that do not honour it).
 *
 * returns {
 *   diag,      the raw diagnose() result
 *   hasScope,  boolean -- use it for smartSuggestion's noHintsUsed if you have no better rule
 *   statKey,   which shared fails.* key was bumped ('whitespace'|'encoding'|'comment'|'partialMatch'|'noMatch')
 *   pre,       string[]  header-less: whitespace/partial/closest-area/similarity/drift nudge
 *   post,      string[]  the scanForOldStr messages (NOT FOUND ANYWHERE / inside / outside scope)
 * }
 * Order the caller should use: header, ...pre, [tool notes], smartSuggestion, ...post, [retry nudge].
 */
function diagnoseFailure({ tool, ctx, scope, needle, subject, fuzzyAdvice, midLine, midLineWhatText }) {
  // replace counts occurrence toward "has a scope" ONLY when > 1 (mcp-registration.js L278-281);
  // the engine's own _hasScope also counts occurrence:1. When no real scope resolved (via 'none')
  // apply replace's rule, so the "inside scope" vs "found at" wording and the NO HINTS USED
  // nudge agree between tools. (Found live 2026-09-21: occurrence:1 alone flipped the message.)
  const hasScope = !!(scope && scope._hasScope) &&
    !(scope.via === 'none' && !(scope.hints && scope.hints.occurrence > 1));
  // Window = WHOLE FILE (diagStart 0, diagEnd null) EXCEPT where replace narrows it or where the
  // search itself was a raw-row window:
  //   - inFunction / betweenHint: replace narrows its diagnosis to the function/region
  //     (mcp-registration.js L1011-1016) and so must we, or the two tools diagnose different text
  //     (found live 2026-09-21: 89% vs 61%).
  //   - via 'afterRow' (delete Mode 4's start/end anchors; PJ 2026-09-21: "narrow the window"): the search
  //     covered ONLY searchStart..EOF, so diagnosing the rows above it reports text the search never looked
  //     at as a near miss (found live: an endContent existing exactly BEFORE the start anchor was called
  //     "100% ... whitespace drift", with a Closest area above the start anchor). replace has no
  //     afterRow analogue, so there is no fidelity constraint against it here.
  // scope.searchStart..searchEnd are 0-based INCLUSIVE rows, hence the +1 for a slice end.
  // Narrowing every OTHER hint's window to the real scope is still a deliberate later change (PJ).
  // scanStart/scanEnd are the engine's real scope, gated on hasScope, as before.
  const _narrow = !!(scope && ((scope.hints && (scope.hints.inFunction || scope.hints.betweenHint)) || scope.via === 'afterRow'));
  const diag = diagnose({
    needle,
    allLines: ctx.allLines,
    scope: {
      diagStart: _narrow ? scope.searchStart : 0,
      diagEnd:   _narrow ? scope.searchEnd + 1 : null,
      hasScope: !!hasScope,
      scanStart: hasScope ? scope.searchStart : -1,
      scanEnd:   hasScope ? scope.searchEnd   : -1,
      label: scope && scope.scopeLabel ? scope.scopeLabel : '',
      symbols: scope ? scope.symbolsNow : undefined,
    },
    hints: (scope && scope.hints) || {},
    hintRadius: (scope && scope.hintRadius) || HINT_RADIUS,
    subject,
    fuzzyAdvice,
    midLine,
    midLineWhat: midLineWhatText,   // R1j: per-tool phrase for the "only matches complete lines" sentence; undefined keeps the replace wording
  });
  // PARALLEL TALLY (PJ, 2026-09-21): these shared keys count the DIAGNOSIS. A tool's own
  // call site may ALSO bump its tool-specific key (delete: fails.anchorNotFound) for the
  // same failure, so one failure can land in two keys on purpose. A missing key is a silent
  // no-op in bump(), which is why every engine tool's fails block carries all six (noMatch, whitespace,
  // encoding, partialMatch, comment, foundOutsideScope).
  // Reason -> stats key mapping is replace's own (its L1055-1061), NOT the finer reason, plus 'comment'
  // (2026-10-11): whitespace/encoding -> that key; comment when a line differs only by its trailing comment;
  //   partialMatch only when 0 < run < needle lines; else noMatch.
  const statKey = diag.wsIssues.length > 0
    ? (diag.hasEncodingIssue ? 'encoding' : 'whitespace')
    : diag.commentIssues.length > 0 ? 'comment'
    : (diag.partialMatchLines > 0 && diag.partialMatchLines < diag.needleLineCount) ? 'partialMatch'
    : 'noMatch';
  bump(tool, 'fails.' + statKey);
  if (diag.foundOutsideScope) bump(tool, 'fails.foundOutsideScope');
  // messagesPre[0] is replace's own '? No match found for ...' header; the caller supplies its own.
  return { diag, hasScope, statKey, pre: diag.messagesPre.slice(1), post: diag.messagesPost };
}

/**
 * buildFailResponse({ tool, ctx, scope, match, needle, isCodeFile })
 * Failure path — covers BOTH scope-resolution failures (bad hint) and
 * content-match failures (hint fine, needle not found/ambiguous inside it).
 * ctx: { consec, allLines, text } — same shape as tool-framework's ctx.
 */
function buildFailResponse({ tool, ctx, scope, match, needle, isCodeFile = false, extraAdvice = [], midLine = null, subject }) {
  // -- scope resolution failed (bad/ambiguous hint) --
  if (scope && scope.error) {
    const { kind, hintName, hintValue, symbols, raw } = scope.error;
    // F1: the hint itself is wrong, so it is the one field to correct (betweenHint errors carry no name). Not for an ambiguous one.
    const retryable = kind === 'ambiguous' || scope.error.ambiguous ? {} : { retryable: { kind: 'field', field: hintName || 'betweenHint' } };
    if (kind === 'anchorError') {
      // Pre-formatted message from resolveScope (betweenHint anchors, and the
      // structural banner/ifdefBlock anchors). `ambiguous` is only set by
      // the structural anchors today; carried through so callers and the retry
      // framework can tell an ambiguity failure from a plain not-found.
      return { content: [{ type: 'text', text: scope.error.message }], matched: false, ambiguous: scope.error.ambiguous === true, ...retryable };
    }
    if (kind === 'needsTreeSitter') {
      return { content: [{ type: 'text', text: `❌ ${hintName}: "${hintValue}" requires an open editor with tree-sitter support (symbol kind 'any' needs a live parse tree). Open the file in a tab first, or use afterString/afterLine instead.` }], matched: false, ...retryable };
    }
    // 2026-10-14: an 'ambiguous' error that carries the caller's occurrence means the occurrence
    // was PAST the matches. Say that (same wording as the banner/ifdefBlock out-of-range message)
    // instead of the generic "use occurrence:N", which tells the caller to do what they already did.
    if (kind === 'ambiguous' && scope.error.occurrence != null && raw) {
      const _rows = Array.isArray(raw.matches) ? raw.matches.map(m => m.startRow + 1)
                  : Array.isArray(raw.rows)    ? raw.rows.map(r => r + 1) : [];
      if (_rows.length > 1) {
        const _occ = scope.error.occurrence;
        // occurrence counts matches from 1, so 0, a negative number and a fraction can never be right.
        const _bad = !Number.isInteger(_occ) || _occ < 1;
        return { content: [{ type: 'text', text: `\u274C ${hintName} "${hintValue}" has ${_bad ? '' : 'only '}${_rows.length} matches (lines ${_rows.join(', ')}) but occurrence:${_occ} was requested. Nothing was changed \u2014 ${_bad ? `occurrence must be a whole number between 1 and ${_rows.length} (it counts matches from 1).` : `use an occurrence between 1 and ${_rows.length}.`}` }], matched: false, ambiguous: true };
      }
    }
    const msg = kind === 'notFound'
      ? anchorError(hintName, hintValue, null, symbols)
      : anchorError(hintName, hintValue, raw, null);
    const sugg = smartSuggestion({ toolName: tool, counter: ctx.consec, noHintsUsed: false, fileLines: ctx.allLines.length, oldStr: needle, isCodeFile });
    // No retryNudge here, deliberately: this branch is a HINT failure (bad/ambiguous
    // function, symbol, string or line anchor), not a content-match failure. The retry
    // field a tool advertises (old_str / matchString / anchor) is the CONTENT being
    // matched, so retrying with a corrected value cannot fix a bad hint -- advertising it
    // here pointed callers at the wrong field (and, for tools without features.retryOnFail
    // wired, at a mechanism that does not exist). Fixed 2026-09-19 (hint-gap closure).
    return { content: [{ type: 'text', text: [msg, sugg].filter(Boolean).join('\n') }], matched: false, ambiguous: kind === 'ambiguous', ...retryable };
  }

  // -- content match failed inside a resolved (or whole-file) scope --
  if (match && !match.matched) {
    // S1: occurrence asked for a match that does not exist. Refused, never clamped -- say so
    // plainly (this is NOT "content not found": the content matched, the index did not).
    if (match.reason === 'occurrenceOutOfRange') {
      const found = match.totalMatches;
      const at    = (match.matchLines || []).slice(0, 20).map(l => `L${l}`).join(', ');
      const range = found === 1 ? 'occurrence:1 (or omit it)' : `an occurrence between 1 and ${found}`;
      return { content: [{ type: 'text', text: `❌ ${tool}: occurrence:${match.occurrence} requested but only ${found} match${found === 1 ? '' : 'es'} found${scope && scope.scopeLabel ? scope.scopeLabel : ''}${at ? ` (${at})` : ''}. Nothing was changed — use ${range}, or tighten the scope hint.` }], matched: false, ambiguous: false };
    }
    if (match.reason === 'ambiguous') {
      const ambig = ambiguityCheck({
        needle, fullText: ctx.text, noScopeHint: true, toolName: tool, isCodeFile,
        existingMatchLines: match.matchLines,
      });
      if (ambig) return ambig;
    }
    // The diagnosis and the shared fails.* tally live in diagnoseFailure() (above) so tools with their
    // own framing can share them. This is the DEFAULT framing: the engine's tool-naming header, the
    // diagnosis, smartSuggestion BETWEEN the pre and post groups, retryNudge LAST -- the original
    // replace order. (replace's own '? No match found...' header is dropped by diagnoseFailure.)
    // R1j (2026-10-18): subject (the caller's own parameter name: matchString, afterContent, beforeContent) names the needle in the
    // mid-line NOTE; midLineKind(tool) picks the per-tool wording; replace and any unknown tool keep the original sentence and NOTE.
    // R1k (2026-10-22): subject is now forwarded for EVERY content failure, not only mid-line ones, so the diagnosis (similarity,
    // whitespace, comment, found-outside-scope lines) names the caller's own parameter. A caller that passes no subject (replace
    // and the other tools) still gets the old_str wording byte-for-byte.
    const _mlKind = midLine ? midLineKind(tool) : null;
    const { diag, hasScope, pre, post } = diagnoseFailure({ tool, ctx, scope, needle, midLine, subject, ...(midLine ? { midLineWhatText: midLineWhat(_mlKind, subject) } : {}) });
    const parts = [`❌ ${tool}: content not found${scope && scope.scopeLabel ? scope.scopeLabel : ''}.`];
    for (const m of pre) parts.push(m);
    parts.push(smartSuggestion({ toolName: tool, counter: ctx.consec, noHintsUsed: !hasScope, fileLines: ctx.allLines.length, oldStr: needle, isCodeFile, byContent: true }));
    for (const m of post) parts.push(m);
    // R1e (2026-10-17): caller-supplied advice goes after the diagnosis and before the retry nudge, which stays last.
    // R1h (2026-10-17): midLine (from lib/mid-line-hint.js) is passed to the diagnosis so it stops blaming a typo or
    // whitespace, and the matching NOTE is added here so the wording lives in one place.
    if (midLine) parts.push(midLineAdvice(_mlKind, subject));
    for (const a of extraAdvice) parts.push(a);
    if (match.rescueSkipped) parts.push(`NOTE: the whitespace/unicode rescue was not tried because occurrence:${match.rescueSkipped} was given (it cannot count rescued matches). Without occurrence it finds a near match: omit occurrence and narrow with a scope hint, or copy the exact text from the file.`);
    // R1g (2026-10-17): no retry nudge for a FOUND OUTSIDE SCOPE failure. The text exists, so the fix is the
    // scope hint; a bare resend keeps the stashed (wrong) scope and would fail again with the same message.
    // R1i (2026-10-17): none for a mid-line failure either. The text is right, and a bare { filePath, old_str }
    // resend would merge the stashed PARTIAL new_str: extending old_str to the whole line would then replace the
    // whole line with it. retryStash:false tells lib/tool-framework.js not to stash this failure and to clear any
    // older one, so a bare resend can never merge.
    if (!diag.foundOutsideScope && !midLine) parts.push(retryNudge(tool));
    // R3m (2026-11-07): diagnoseFailure() above already counted this failure in the shared fails.* tally. Mark the
    // response (non-enumerable, so spread, Object.keys and JSON never see it and no tool result changes) so a caller
    // that also keeps its own key (buildCountedFailResponse below) does not count the same failure a second time.
    const _resp = { content: [{ type: 'text', text: parts.filter(Boolean).join('\n') }], matched: false, ...(midLine ? { retryStash: false } : {}),
      ...(subject && !diag.foundOutsideScope ? { retryable: { kind: 'field', field: subject } } : {}) }; // F1: subject is the caller's own parameter name
    Object.defineProperty(_resp, 'diagBumped', { value: true, enumerable: false });
    return _resp;
  }

  return { content: [{ type: 'text', text: `❌ ${tool}: unknown match-engine failure` }], matched: false };
}

// ---------------------------------------------------------------------------
// buildCountedFailResponse(args, ownKey)   (R3m, 2026-11-07)
// buildFailResponse plus exactly ONE stats count for the failed call, for a tool whose handler keeps its own
// fails.* key but is NOT flagged parallelDiag in edit-stats.js (replace: its own key, noMatch, is also a shared
// diagnosis key, so a flag would hide every failure from the headline).
//   - Content-match failures go through diagnoseFailure(), which counts them in the shared tally and marks the
//     response (diagBumped). The handler's own key is then NOT bumped.
//   - Paths that never reach the diagnosis (an ambiguous match, occurrenceOutOfRange, a scope error) have no mark,
//     so ownKey is bumped here. It must be a key the tool's fails block really has: bump() drops unknown keys
//     silently, which is how a content-ambiguous replace failure used to go uncounted.
// args are buildFailResponse's args; ownKey is a bump() sub-path such as 'fails.noMatch'.
// ---------------------------------------------------------------------------
function buildCountedFailResponse(args, ownKey) {
  const resp = buildFailResponse(args);
  if (!resp.diagBumped && ownKey) bump(args.tool, ownKey);
  return resp;
}

// ---------------------------------------------------------------------------
// buildInsertPreview — shared dryRun preview builder for `insert` (T2, 2026-07-20)
// ---------------------------------------------------------------------------
// insert's three content/structural-anchor branches (afterFunction/afterSymbol/
// afterString/betweenHint, banner/ifdefBlock, afterContent/beforeContent)
// each hand-rolled an identical context+insert-lines preview block, differing
// only in (a) the sentence describing *where* the insert lands and (b) a small
// per-branch offset on how far back the "before" context window starts (see
// beforeOffset below — the banner/ifdefBlock branch and the
// beforeContent case both need +1 because their insertRow already sits one
// row past the anchor they still want shown in context). Collapsing these
// was the last open item under T2 in mcp-server-refactor-plan.md.
//
// suffix       — appended directly after "line(s)" in the header sentence,
//                e.g. ' within function "foo" (anchor line 12)' — include any
//                leading space the caller wants.
// beforeOffset — extra rows to look further back before insertRow when
//                building the "before" context window (0 for a plain
//                after-anchor insert, 1 when insertRow is already one past
//                the anchor line that should still show as context).
function buildInsertPreview({ allLines, lineCount, insertRow, new_str, suffix = '', radius = 3, beforeOffset = 0 }) {
  const cs = Math.max(0, insertRow - radius - beforeOffset);
  const ce = Math.min(lineCount - 1, insertRow + radius);
  const ctxLines   = allLines.slice(cs, Math.min(insertRow, ce + 1)).map((l, i) => `${String(cs + i + 1).padStart(4)}   ${l}`);
  const insLines   = new_str.split('\n').map(l => `    + ${l}`);
  const afterLines = allLines.slice(insertRow, ce + 1).map((l, i) => `${String(insertRow + i + 1).padStart(4)}   ${l}`);
  const lineCountIns = new_str.split('\n').length;
  return {
    content: [{ type: 'text', text: [
      `🔍 DRY RUN — will insert ${lineCountIns} line(s)${suffix}.`,
      `\nContext (+ = lines to be inserted):\n${[...ctxLines, ...insLines, ...afterLines].join('\n')}`,
      `\nReply with the same call without dryRun (or dryRun:false) to commit \u2014 or just insert({ filePath, commitLastPreview: true }) to apply this exact preview without resending new_str.`
    ].join('\n') }],
    dryRun: true,
    insertRow: insertRow + 1,
    lineCount,
  };
}

// ---------------------------------------------------------------------------
// buildReplacePreview — shared dryRun preview builder for replace-style tools
// (S4d, 2026-09-23)
// ---------------------------------------------------------------------------
// replace's own dry-run block (mcp-registration.js, the "DRY RUN — match
// found" branch) hand-rolls this exact shape: a context window with the
// matched rows marked, then a "- old" / "+ new" diff, then the commit
// instruction. It is the replace-side sibling of buildInsertPreview above,
// which did the same collapsing job for insert's three anchor branches (T2).
// Nothing calls this yet -- pure addition, no existing tool's behavior
// changes until something opts in, same as S4b's fragment-match.js.
//
// Shape chosen to match matchContent/matchBlock/matchFunction's own return
// values directly: matchLine/matchLines are already what those three
// functions hand back, so a caller can pass its `match` result through with
// no reshaping.
//
//   matchLine   0-based row of the first matched line (matchContent's
//               match.matchLine / matchBlock's / matchFunction's own field).
//   matchLines  the actual matched lines (string[]), e.g. match.actualLines --
//               used both to mark the context window and to build the "- "
//               half of the diff.
//   new_str     replacement text (possibly multi-line).
//   scopeLabel  e.g. ' within function "foo"' -- appended verbatim after
//               "match found at line N", matching replace's own wording.
//   tags        string[] of bracketed annotations, e.g. ['fuzzyWhitespace'],
//               rendered as ' [fuzzyWhitespace] [regex]' etc. -- replaces
//               replace's own inline ternary chain
//               (fuzzyWhitespace?...:"")(fuzzyContent?...)(regex?...) with a
//               plain array so callers don't have to hand-build that chain.
function buildReplacePreview({ allLines, lineCount, matchLine, matchLines, new_str, scopeLabel = '', tags = [] }) {
  const radius = 3;
  const matchLineCount = matchLines.length;
  const ctxStart = Math.max(0, matchLine - radius);
  const ctxEnd = Math.min(lineCount - 1, matchLine + matchLineCount - 1 + radius);
  const preview = allLines.slice(ctxStart, ctxEnd + 1)
    .map((l, i) => {
      const abs = ctxStart + i;
      const inMatch = abs >= matchLine && abs < matchLine + matchLineCount;
      return `${String(abs + 1).padStart(4)}${inMatch ? ' ❯' : '  '} ${l}`;
    }).join('\n');
  const diffLines = matchLines.map(l => `- ${l}`).concat(new_str.split('\n').map(l => `+ ${l}`)).join('\n');
  const tagSuffix = tags.length ? tags.map(t => ` [${t}]`).join('') : '';
  return {
    content: [{ type: 'text', text: [
      `🔍 DRY RUN — match found at line ${matchLine + 1}${scopeLabel}${tagSuffix}.`,
      `\nContext (❯ = lines to be replaced):\n${preview}`,
      `\nProposed diff:\n${diffLines}`,
      `\nReply with the same call without dryRun (or dryRun:false) to commit.`
    ].join('\n') }],
    matched: true,
    dryRun: true,
    matchLine: matchLine + 1,
  };
}

module.exports = {
  resolveScope,
  scopeErrorIsOutOfRange, // 2026-10-14: failure-bucket helper for insert / replace-block / replace-function-body
  occurrenceOutOfRange,   // 2026-10-15: shared with lib/substring-lines.js (one definition of "out of range")
  occurrenceFail,         // 2026-10-15: the { reason:'occurrenceOutOfRange', ... } failure shape
  matchContent,
  matchBlock,
  matchFunction,
  applyEdit,
  applyEditAll,
  applyEditSpan,
  reindentForFuzzyWhitespace, // exported 2026-09-27 for direct testing of the item 3 reindent fix
  buildMatchResponse,
  buildFailResponse,
  buildCountedFailResponse,
  diagnoseFailure,
  buildInsertPreview,
  buildReplacePreview,
  retryNudge,
};

