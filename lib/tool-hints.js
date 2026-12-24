'use babel';
// ---------------------------------------------------------------------------
// lib/tool-hints.js — contextual hint/suggestion engine + consecutive failure
// counters for the MCP tool layer.
//
// Extracted from mcp-registration.js (Phase A, 2026-06-11).
// Zero Atom API dependencies — safe to require() at module load without Atom.
//
// Exports:
//   anchorError(hintName, hintValue, result, symbols)
//   smartSuggestion(ctx)
//   successNudge(ctx)
//   ambiguityCheck({ needle, fullText, scopedText, noScopeHint, toolName, isCodeFile, existingMatchLines })
// ---------------------------------------------------------------------------
const { calculateSimilarity } = require('./string-utils');

// XW23: files that already got the "no scope hint" success nudge this Pulsar session (in memory, cleared by a restart).
const _scopeNudged = new Set();

// ---------------------------------------------------------------------------
// anchorError — format a resolveAnchor failure/ambiguity into a user-facing
// error string. Returns a string or null (null = no error, anchor resolved OK).
// hintName:  'afterString' | 'beforeString' | 'afterLine' | 'beforeLine' | 'betweenHint.start' | 'betweenHint.end'
// result:    return value of resolveAnchor (null = not found, else check .ambiguous)
// ---------------------------------------------------------------------------
// symbols (optional) — array from getSymbols(); when provided and result===null,
//   a Levenshtein nearest-match suggestion is appended for symbol-name-style hints.
function anchorError(hintName, hintValue, result, symbols) {
  if (result === null) {
    let msg = `❌ ${hintName} "${hintValue}" not found — no matching symbol, line number, or string in file.`;
    // B30: distinguish "this specific name is missing" from "this file has no
    // function-like symbols at all" (unsupported file type, or a parse failure
    // that also defeated the regex fallback) — same generic wording previously
    // covered both cases, misleading anyone debugging what looked like a typo.
    if (symbols && symbols.length === 0) {
      msg += `\n⚠️  No function/symbol-like patterns were found anywhere in this file at all — this may not be a supported code file type, or tree-sitter parsing failed. Consider afterString/beforeString or afterLine/beforeLine instead.`;
    } else if (symbols && symbols.length > 0 && /^\w+$/.test(hintValue)) {
      let bestPct = 0, bestName = '';
      for (const s of symbols) {
        const pct = calculateSimilarity(hintValue, s.name);
        if (pct > bestPct) { bestPct = pct; bestName = s.name; }
      }
      if (bestPct >= 60) {
        msg += `\n💡 Nearest symbol: "${bestName}" (${bestPct}% match) — did you mean that?`;
      }
    }
    return msg;
  }
  if (result.ambiguous) {
    if (Array.isArray(result.matches)) {
      // resolveSymbolPosition shape — { ambiguous: true, matches: [{name,startRow,endRow,kind}...] }
      const list = result.matches
        .map(m => `  L${m.startRow + 1}–L${m.endRow + 1}: ${m.name}`)
        .join('\n');
      // The "use inFunction instead" tail is only useful advice for the anchor-style hints
      // (afterFunction/beforeFunction/afterSymbol/beforeSymbol), where the caller is placing a
      // position relative to a symbol. When the failing hint IS inFunction the caller has
      // already done exactly that, so suggesting it is circular -- omit it.
      const _scopeTail = hintName === 'inFunction' ? '' : ' To scope the edit inside a specific function body, use inFunction instead.';
      return `❌ ${hintName} "${hintValue}" is ambiguous — ${result.matches.length} functions with that name:\n${list}\nUse occurrence:N to disambiguate.${_scopeTail}`;
    }
    // resolveStringPosition shape — { ambiguous: true, rows: [number...] }
    const list = result.rows.map(r => `  L${r + 1}`).join('\n');
    return `❌ ${hintName} "${hintValue}" is ambiguous — appears on ${result.rows.length} lines:\n${list}\nUse a more unique anchor string, or occurrence:N to target a specific match.`;
  }
  return null; // resolved OK
}

// ---------------------------------------------------------------------------
// smartSuggestion — fires on EVERY failure, not just after 3.
// Also used to append nudges on success when no hints were used.
// ctx = { toolName, counter, noHintsUsed, fileLines, oldStr, isCodeFile, byContent }
// byContent: the call searched for text, so advice about drifting line numbers does not apply (delete).
// ---------------------------------------------------------------------------
function smartSuggestion(ctx) {
  const { toolName, counter, noHintsUsed, fileLines, oldStr, isCodeFile, byContent } = ctx;
  const parts = [];
  const n = counter ? counter.count : 0;

  // ── Hint nudge: always on failure when no hints were used ─────────────────
  if (noHintsUsed) {
    if (toolName === "replace-block") {
      parts.push("💡 NO HINTS USED — retry with one of:");
      parts.push("   inFunction:\"name\"     → scope search to a named function body (immune to line drift)");
      parts.push("   afterString:\"text\"    → start search after the line containing this text");
      parts.push("   beforeString:\"text\"   → start search before the line containing this text");
      parts.push("   betweenHint:{start,end} → restrict to region between two anchors");
      parts.push("   occurrence:N          → target the Nth match if the pattern repeats");
      parts.push("   fuzzyWhitespace:true  → retry ignoring indentation differences");
      parts.push("   fuzzyContent:true     \u2192 retry ignoring encoding variants (smart-quotes, BOM, NBSP, box-drawing runs) — use when you know the chars but encoding may differ");
      parts.push('   sed tool              -> regex edits live in the sed tool now (GNU sed syntax); regex:true is refused on this tool');
    } else if (toolName === "insert") {
      parts.push("💡 NO HINTS USED — retry with:");
      parts.push("   afterFunction:\"name\" / beforeFunction:\"name\" → insert after/before a named function (tree-sitter backed, drift-immune)");
      parts.push("   afterString:\"text\"   / beforeString:\"text\"   → insert after/before the line containing this text");
      parts.push("   afterSymbol:\"name\"   / beforeSymbol:\"name\"   → insert after/before any named symbol (class, const, etc)");
    } else if (toolName === "delete" && byContent) {
      parts.push('NO HINTS USED: the whole file was searched. inFunction:"name" limits it to one function.');
    } else if (toolName === "delete") {
      // Consolidated tool (2026-09-17): replaces the retired delete-line / delete-line-range /
      // delete-block branches, which no longer match any registered tool name.
      parts.push("💡 NO HINTS USED — line numbers shift after every edit. Prefer content-stable alternatives:");
      parts.push("   inFunction:\"name\"          → delete an entire named function");
      parts.push("   startContent + endContent  → delete lines between two unique anchor strings");
      parts.push("   matchString:\"text\"         → delete one exact block by content");
      parts.push("   banner:\"name\"         → delete a named /* ===...=== */ banner block");
      parts.push("   ifdefBlock:\"MACRO\"       → delete a #ifdef...#endif pair by macro name");
      parts.push("   → Call get-structural-anchors to list available banner/ifdefBlock names");
    }
  }

  // ── Consecutive failure escalation ────────────────────────────────────────
  if (n >= 2) {
    const alts = {
      "insert":            "afterFunction/beforeFunction (named function anchor), afterString/beforeString (content anchor), or get-structural-anchors to list available names",
      "delete":            "a mode not tried yet, after a fresh read of the lines: startLine+endLine with expectedContent, matchString, startContent+endContent, or banner/ifdefBlock (get-structural-anchors lists the names)",
      "replace":           "read the lines again and copy old_str from the reply; fragment:true for part of a line; sed for a pattern; replace-function-body for a whole function",
      "replace-block":     "replace-function-body if replacing a named function, or replace for smaller targeted edits",
      "apply-patch":       "replace for targeted edits or replace-function-body for whole-function rewrites",
      "sed":               "replace for single targeted edits"
    };
    const alt = alts[toolName] || "a fresh read of the target lines, then a different editing tool";
    parts.push(`\n🔁 ${n} consecutive failures on ${toolName} — strongly consider switching to: ${alt}`);
  }

  // ── Large file nudge on first failure ────────────────────────────────────
  if (n === 1 && fileLines > 500 && noHintsUsed) {
    parts.push(`\n📏 File is ${fileLines} lines — on large files, hint-scoped edits are far more reliable than bare string matching.`);
  }

  return parts.length ? "\n" + parts.join("\n") : "";
}

// ---------------------------------------------------------------------------
// successNudge — soft nudge appended to SUCCESS responses when no hints used
// on a large file. Returns empty string on small files or when hints were used.
// ctx = { toolName, noHintsUsed, afterLineOnly, matchedLineContent,
//         fileLines, oldStr, isCodeFile, symbols }
// symbols (optional) — array from getSymbols() for the edited file. When
// provided and empty (B31), the file has no parseable function/symbol table
// (unsupported type, or a parse failure) — see the empty-symbols branch below.
// ---------------------------------------------------------------------------
function successNudge(ctx) {
  const { toolName, noHintsUsed, afterLineOnly, positionalHintName, matchedLineContent, fileLines, oldStr, isCodeFile, symbols, filePath } = ctx;
  // XW23 (2026-11-18): every nudge is ASCII only and ONE line (the old ones were 2-3 lines with emoji and arrows,
  // and repeated on every edit). The anchor example is kept: it is the useful part.
  // Case 1: a purely positional hint (afterLine or insert_line) was used with no content-stable hint. Suggest an
  // afterString upgrade carrying the matched line so the LLM can self-correct on the very next call. Shown every
  // time (its anchor is specific to this edit). B21: covers insert_line as well as afterLine.
  const _posName = positionalHintName || (afterLineOnly ? 'afterLine' : null);
  const anchor = matchedLineContent ? matchedLineContent.trim().substring(0, 80).replace(/"/g, '\\"') : '';
  if (_posName && matchedLineContent && fileLines >= 100) {
    return `\nHint: ${_posName} is positional and drifts; use afterString:"${anchor}" instead.`;
  }
  // Case 2: no hints at all on a large file. Shown ONCE per file per Pulsar session when the caller passes
  // filePath (the memory is in-process and cleared by a restart); a caller without filePath is never silenced.
  if (!noHintsUsed || fileLines < 300) return "";
  if (filePath) {
    if (_scopeNudged.has(filePath)) return "";
    _scopeNudged.add(filePath);
  }
  // B31: this file has no parseable function/symbol table (unsupported type, e.g. .txt, or a parse failure), so
  // inFunction/afterFunction/afterSymbol can never resolve here: steer to a content anchor instead.
  if (symbols && symbols.length === 0) {
    const eg = anchor ? ` (e.g. afterString:"${anchor}")` : '';
    return `\nHint: no scope hint on a ${fileLines}-line file and no symbol table for this file type; use afterString or beforeString${eg}.`;
  }
  return `\nHint: no scope hint on a ${fileLines}-line file; add inFunction, afterString or betweenHint.`;
}

// ---------------------------------------------------------------------------
// ambiguityCheck — shared by replace-block, replace-function-body,
// delete, insert. Counts occurrences of needle in fullText and returns
// a blocking error object if ambiguous with no scope hint, or null if safe.
//
// needle        — the string/anchor being searched for
// fullText      — complete buffer text to scan (used for line number reporting)
// scopedText    — optional substring of fullText already restricted to the hint
//                 region; when provided the occurrence count is done on this
//                 narrower text so inFunction/betweenHint scopes don't
//                 count matches outside the region (fixes BUG-A).
// noScopeHint   — true when no scoping hint at all and occurrence<=1
// toolName      — for suggestions
// isCodeFile    — for code-specific suggestions
// existingMatchLines[] — optional pre-computed array of line numbers (avoids re-scan)
// ---------------------------------------------------------------------------
function ambiguityCheck({ needle, fullText, scopedText, noScopeHint, toolName, isCodeFile, existingMatchLines }) {
  if (!noScopeHint) return null; // scoped — caller is being deliberate
  // Use scopedText for the occurrence count when the caller already narrowed the
  // region (e.g. inFunction, betweenHint). Line numbers are reported relative to
  // fullText so we need the offset of scopedText inside fullText.
  const scanText   = scopedText !== undefined ? scopedText : fullText;
  const scanOffset = (scopedText !== undefined && scopedText !== fullText)
    ? fullText.indexOf(scopedText)   // may be -1 on huge files; safe fallback below
    : 0;
  const matchLines = existingMatchLines || (() => {
    const lines = [];
    let pos = 0;
    while (lines.length <= 20) {
      const idx = scanText.indexOf(needle, pos);
      if (idx === -1) break;
      // Report line numbers relative to the full buffer so they're meaningful to the LLM.
      const absIdx = scanOffset >= 0 ? scanOffset + idx : idx;
      lines.push(fullText.substring(0, absIdx).split("\n").length);
      pos = idx + 1;
    }
    return lines;
  })();
  if (matchLines.length <= 1) return null; // unique — safe to proceed
  const lineList = matchLines.slice(0, 20).join(", ") + (matchLines.length > 20 ? "…" : "");
  const hints = [
    `⚠️  AMBIGUOUS — "${needle.substring(0, 60).replace(/\n/g, "↵")}" found ${matchLines.length}+ times in file (lines: ${lineList}).`,
    `   Nothing was changed: with no scope hint and no occurrence, match 1 would be a blind pick. Be explicit:`,
    `   • inFunction:"name"       → scope to a named function body`,
    `   • afterString:"string"      → start search after a unique anchor`,
    `   • betweenHint:{start,end}  → restrict to a region`,
    `   • occurrence:N             → explicitly target the Nth match (1=${matchLines[0]}, 2=${matchLines[1] || "?"}, ...)`,
    isCodeFile && toolName === "replace-block"
      ? `   • Or use replace-function-body if this block is a named function` : "",
    isCodeFile && (toolName === "delete" || toolName === "insert")
      ? `   • Or use delete/insert with banner if this is a named section` : "",
  ].filter(Boolean).join("\n");
  return {
    content: [{ type: "text", text: hints }],
    matched: false, ambiguous: true,
    totalMatches: matchLines.length, matchAtLines: matchLines,
  };
}

// ---------------------------------------------------------------------------
// scanForOldStr — called on a noMatch when a scope hint was active.
// Scans the FULL buffer for old_str to detect "match exists but outside scope".
//
// needle     — the old_str that failed to match
// allLines   — full buffer lines array
// scopeStart — 0-based line index of the active scope start (or -1 if no scope)
// scopeEnd   — 0-based line index of the active scope end   (or -1 if no scope)
//
// Returns null when needle is not found anywhere in the full buffer.
// Returns { hitsOutsideScope, hitsInsideScope, total, truncated } when hits exist.
// Each hit: { line (1-based), funcCtx } where funcCtx is 'inside fn()' or 'top-level'.
// ---------------------------------------------------------------------------
// symbols (optional): () => the symbol table. Without it the function name is a guess from the lines above the hit.
function scanForOldStr({ needle, allLines, scopeStart, scopeEnd, symbols }) {
  if (!needle || !allLines || allLines.length === 0) return null;

  const fullText = allLines.join('\n');
  const hasScope = scopeStart >= 0 && scopeEnd >= 0 && scopeStart < scopeEnd;
  const MAX_HITS = 20;
  const hits     = [];
  let   pos      = 0;

  while (hits.length < MAX_HITS) {
    const idx = fullText.indexOf(needle, pos);
    if (idx === -1) break;
    const lineNum = fullText.substring(0, idx).split('\n').length; // 1-based
    hits.push({ lineNum });
    pos = idx + 1;
  }

  if (hits.length === 0) return null;

  // Lightweight function-context scanner — walks up from hit looking for a signature.
  const FN_SIG_RE = /^\s*(?:(?:async|static|export|function|def)\s+)?(\w+)\s*[=(]/;
  // R3s (2026-12-25): the guess takes "start();" or "x = 1;" for a function, so the real symbols go first.
  const fns = symbols ? symbols().filter((s) => s.kind !== 'class' && s.endRow > s.startRow) : null;
  function getFuncCtx(lineNum) {
    const row = lineNum - 1; // 0-based
    if (fns) {
      const holding = fns.filter((s) => s.startRow <= row && row <= s.endRow);
      const inner = holding.sort((a, b) => b.startRow - a.startRow)[0];
      return inner ? `inside ${inner.name}()` : 'top-level';
    }
    for (let i = row; i >= Math.max(0, row - 40); i--) {
      const m = FN_SIG_RE.exec(allLines[i]);
      if (m) return `inside ${m[1]}()`;
    }
    return 'top-level';
  }

  const hitsInsideScope  = [];
  const hitsOutsideScope = [];
  for (const h of hits) {
    const row0   = h.lineNum - 1;
    const inside = hasScope && row0 >= scopeStart && row0 <= scopeEnd;
    const entry  = { line: h.lineNum, funcCtx: getFuncCtx(h.lineNum) };
    if (inside) hitsInsideScope.push(entry);
    else         hitsOutsideScope.push(entry);
  }

  return {
    hitsInsideScope,
    hitsOutsideScope,
    total: hits.length,
    truncated: hits.length >= MAX_HITS,
  };
}

module.exports = {
  anchorError,
  smartSuggestion,
  successNudge,
  ambiguityCheck,
  scanForOldStr,
};
