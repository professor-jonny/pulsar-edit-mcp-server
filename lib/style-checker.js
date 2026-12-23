'use strict';
// ---------------------------------------------------------------------------
// style-checker.js — Linux kernel coding style checks in pure JS.
//
// API:
//   checkLines(newStr, filePath, isWholeFile?) → { violations: [{line, col, type, message}], totalViolations }
//   isKernelFile(filePath)       → true for .c / .h files
//
// DESIGN:
//   - Operates on the new_str (added lines) only — diff-only operation.
//   - Each violation has a 1-based line number relative to the start of newStr.
//   - Silent when clean (violations array is empty).
//   - No external dependencies — pure JS string operations.
//
// VIOLATION TYPES (keys match styleStats shape):
//   High confidence (deterministic):
//     trailing_whitespace, wrong_indentation, line_too_long, missing_newline_eof,
//     keyword_spacing, space_before_semicolon, paren_spacing, comma_spacing,
//     operator_spacing, logical_op_spacing, consecutive_blanks
//   Medium confidence (higher false positive risk):
//     pointer_spacing, brace_placement, single_line_comment, cuddled_else,
//     macro_do_while, camel_case, trailing_statement
//
// FALSE POSITIVE MITIGATIONS:
//   - A line-by-line sanitize pass blanks string/char literal contents and
//     ALL comment text — both same-line /* */ spans and /* */ blocks that
//     open on one line and continue across later lines — before any of the
//     punctuation/spacing regexes run. A '=' or '*' written as prose inside
//     a comment, or a lone ',' inside a string/char literal, can no longer
//     match operator_spacing, pointer_spacing or comma_spacing.
//   - single_line_comment is detected from the same pass (the first bare
//     '//' outside a string or an existing /* */ span), so a "//" that
//     merely appears inside a /* */ comment's prose (e.g. a URL) is not
//     mistaken for a real // comment. Line 1 is exempt when it is the
//     SPDX-License-Identifier line (a fixed, intentional convention).
//   - brace_placement requires the previous (sanitized) line to actually
//     leave its block open: a one-line "if (x) y;" immediately followed by
//     an unrelated standalone '{' no longer matches just because the line
//     started with "if".
// ---------------------------------------------------------------------------

const KERNEL_EXTENSIONS = /\.(c|h)$/i;

/**
 * Returns true if the file path is a C source or header file.
 */
function isKernelFile(filePath) {
  if (!filePath) return false;
  return KERNEL_EXTENSIONS.test(filePath);
}

// -----------------------------------------------------------------------
// sanitizeLines(lines) — single pass across the whole snippet that blanks
// (to same-length spaces, so column math on the sanitized string stays
// valid) everything that is not "real code": string/char literal contents,
// /* */ comment spans (including ones that open on one line and continue
// across later lines), and // line comments (to end of line). Tracks
// block-comment state across lines so a comment that spans several lines
// is blanked on every one of them, not just the line it opens on.
//
// Returns { sanitized: string[], lineCommentCol: number[] } where
// lineCommentCol[i] is the 0-based column of the first bare '//' found on
// line i outside any string/comment (-1 if none) — used by the
// single_line_comment check, which needs to know // happened without the
// rest of the line being blanked away along with it.
// -----------------------------------------------------------------------
function sanitizeLines(lines) {
  const sanitized = [];
  const lineCommentCol = [];
  let inBlockComment = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    let out = '';
    let lcCol = -1;
    let j = 0;

    while (j < raw.length) {
      if (inBlockComment) {
        const end = raw.indexOf('*/', j);
        if (end === -1) {
          out += ' '.repeat(raw.length - j);
          j = raw.length;
        } else {
          // Blank the comment interior but keep '*/' itself literal, so
          // code that butts tight against the comment (no real space)
          // doesn't gain a fabricated space next to a real '(' or ';'.
          out += ' '.repeat(end - j) + '*/';
          j = end + 2;
          inBlockComment = false;
        }
        continue;
      }

      const ch = raw[j];

      if (ch === '"' || ch === "'") {
        const quote = ch;
        let k = j + 1;
        while (k < raw.length) {
          if (raw[k] === '\\') { k += 2; continue; }
          if (raw[k] === quote) { k++; break; }
          k++;
        }
        // Keep the quote delimiters themselves (non-space, real tokens);
        // blank only the interior. A tightly-packed call like
        // adp_log("text") must still read as '(' immediately touching a
        // non-space character, not '(' + fabricated spaces.
        const closedProperly = k > j + 1 && raw[k - 1] === quote;
        if (closedProperly) {
          out += quote + ' '.repeat(Math.max(0, k - j - 2)) + quote;
        } else {
          out += quote + ' '.repeat(Math.max(0, k - j - 1));
        }
        j = k;
        continue;
      }

      if (ch === '/' && raw[j + 1] === '*') {
        const end = raw.indexOf('*/', j + 2);
        if (end === -1) {
          inBlockComment = true;
          out += '/*' + ' '.repeat(raw.length - j - 2);
          j = raw.length;
        } else {
          out += '/*' + ' '.repeat(end - j - 2) + '*/';
          j = end + 2;
        }
        continue;
      }

      if (ch === '/' && raw[j + 1] === '/') {
        lcCol = j;
        out += '//' + ' '.repeat(raw.length - j - 2);
        j = raw.length;
        continue;
      }

      out += ch;
      j++;
    }

    sanitized.push(out);
    lineCommentCol.push(lcCol);
  }

  return { sanitized, lineCommentCol };
}

const SPDX_LINE1 = /^\/\/\s*SPDX-License-Identifier\b/;

// Count ';' at paren/brace nesting depth 0 — used to tell a single-statement
// macro body from a multi-statement one that needs do { ... } while (0).
function countTopLevelSemicolons(s) {
  let depth = 0;
  let count = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '{') depth++;
    else if (c === ')' || c === '}') depth = Math.max(0, depth - 1);
    else if (c === ';' && depth === 0) count++;
  }
  return count;
}

const DO_WHILE_WRAPPED = /^do\s*\{[\s\S]*\}\s*while\s*\(\s*0\s*\)\s*;?$/;
const DEFINE_FUNCLIKE = /^\s*#\s*define\s+\w+\s*\(/;

/**
 * Scan for function-like macros (#define NAME(args) body, including
 * backslash-continued multi-line bodies) whose body has more than one
 * top-level statement but is not wrapped in do { ... } while (0) — the
 * classic "macro expands wrong next to an unbraced if" hazard.
 * Uses the sanitized lines (comments/strings already blanked) so a
 * semicolon inside a string or comment in the macro body can't miscount.
 */
function checkMacroDoWhile(lines, sanitized, lineOffset) {
  const violations = [];
  let i = 0;
  while (i < lines.length) {
    if (!DEFINE_FUNCLIKE.test(lines[i])) { i++; continue; }

    const startLine = i;
    let body = '';
    let j = i;
    for (;;) {
      const continues = /\\\s*$/.test(lines[j]);
      const seg = sanitized[j].replace(/\\\s*$/, '');
      body += (j === startLine ? seg.replace(DEFINE_FUNCLIKE, '') : seg) + ' ';
      if (!continues || j + 1 >= lines.length) { j++; break; }
      j++;
    }

    const bodyTrim = body.trim();
    if (countTopLevelSemicolons(bodyTrim) >= 2 && !DO_WHILE_WRAPPED.test(bodyTrim)) {
      violations.push({
        line: lineOffset + startLine + 1, col: 1, type: 'macro_do_while',
        message: 'Multi-statement macro should be wrapped in do { ... } while (0)',
      });
    }
    i = j;
  }
  return violations;
}

/**
 * Check the added lines (new_str) for Linux kernel style violations.
 * @param {string} newStr  — the replacement/inserted text
 * @param {string} filePath — used to determine if checks apply (.c/.h only)
 * @param {boolean} [isWholeFile] — true for whole-file rewrites (enables EOF newline check)
 * @param {number} [lineOffset] — 0-based row where newStr starts in the buffer;
 *   added to each violation's line number so it reads as an absolute buffer line
 *   instead of a line relative to the start of newStr. Default 0 preserves the
 *   original snippet-relative behavior for callers that don't know the absolute
 *   position (replace, replace_block, replace_function_body, apply_patch).
 * @returns {{ violations: Array, totalViolations: number }}
 */
function checkLines(newStr, filePath, isWholeFile, lineOffset = 0) {
  if (!isKernelFile(filePath) || !newStr) {
    return { violations: [], totalViolations: 0 };
  }

  const violations = [];
  const lines = newStr.split('\n');
  const { sanitized, lineCommentCol } = sanitizeLines(lines);

  // Track consecutive blank lines (needs across-line state)
  let consecutiveBlanks = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = lineOffset + i + 1;  // 1-based, shifted to absolute buffer line when lineOffset is set
    const raw = lines[i];
    const san = sanitized[i];   // raw with string/char literal and comment text blanked (same length)

    // -----------------------------------------------------------------------
    // Missing newline at EOF — only check last line if it's non-empty
    // -----------------------------------------------------------------------
    if (i === lines.length - 1 && raw.length > 0) {
      // newStr ending without \n means no newline at EOF
      // Only report for whole-file writes — snippet replacements never end with \n
      if (isWholeFile && !newStr.endsWith('\n')) {
        violations.push({ line: lineNum, col: raw.length + 1, type: 'missing_newline_eof', message: 'No newline at end of file' });
      }
    }

    // Skip further checks on empty lines except consecutive blank tracking
    if (raw.trim() === '') {
      consecutiveBlanks++;
      if (consecutiveBlanks > 1) {
        violations.push({ line: lineNum, col: 1, type: 'consecutive_blanks', message: `Consecutive blank lines (${consecutiveBlanks} in a row)` });
      }
      continue;
    }
    consecutiveBlanks = 0;

    // -----------------------------------------------------------------------
    // Trailing whitespace
    // -----------------------------------------------------------------------
    if (/[ \t]+$/.test(raw)) {
      violations.push({ line: lineNum, col: raw.trimEnd().length + 1, type: 'trailing_whitespace', message: 'Trailing whitespace' });
    }

    // -----------------------------------------------------------------------
    // Line length > 100 characters (kernel allows 100, strict limit is 80 but
    // 100 is the common modern tolerance)
    // -----------------------------------------------------------------------
    if (raw.length > 100) {
      violations.push({ line: lineNum, col: 101, type: 'line_too_long', message: `Line ${raw.length} chars (limit 100)` });
    }

    // -----------------------------------------------------------------------
    // Wrong indentation — spaces used instead of tabs for leading indent.
    // Kernel uses tabs. A line starting with spaces (not inside a string,
    // not a #define continuation) is wrong.
    // Heuristic: starts with 2+ spaces (single space could be alignment).
    // -----------------------------------------------------------------------
    if (/^  /.test(raw) && !/^\s*\*/.test(raw)) {
      // Skip: comment continuation lines (spaces before *), preprocessor alignment
      const stripped = raw.trimStart();
      if (!stripped.startsWith('*') && !stripped.startsWith('#')) {
        violations.push({ line: lineNum, col: 1, type: 'wrong_indentation', message: 'Spaces used for indentation (use tabs)' });
      }
    }

    // Skip further checks on preprocessor lines to reduce false positives
    const trimmed = raw.trimStart();
    if (trimmed.startsWith('#')) continue;

    // -----------------------------------------------------------------------
    // Keyword spacing: if(  for(  while(  switch(  → should be if (  etc.
    // Runs against the sanitized line: a comment reading "call sizeof(x)"
    // no longer matches, only real code does.
    // -----------------------------------------------------------------------
    const kwMatch = san.match(/\b(if|for|while|switch|return|sizeof)\(/);
    if (kwMatch) {
      // 'return(' is also wrong but rarer; sizeof( is kernel style violation
      const kw = kwMatch[1];
      violations.push({ line: lineNum, col: kwMatch.index + 1, type: 'keyword_spacing', message: `Missing space after '${kw}' keyword: use '${kw} ('` });
    }

    // -----------------------------------------------------------------------
    // Space before semicolon: x ; → x;
    // -----------------------------------------------------------------------
    {
      const scIdx = san.indexOf(' ;');
      if (scIdx >= 0) {
        violations.push({ line: lineNum, col: scIdx + 1, type: 'space_before_semicolon', message: "Space before semicolon" });
      }
    }

    // -----------------------------------------------------------------------
    // Spaces inside parentheses: ( x ) → (x)
    // Detect '( ' or ' )' that aren't part of a cast or function-like macro
    // -----------------------------------------------------------------------
    const parenOpen  = san.match(/\(\s+\S/);
    const parenClose = san.match(/\S\s+\)/);
    if (parenOpen) {
      violations.push({ line: lineNum, col: parenOpen.index + 1, type: 'paren_spacing', message: "Space after '('" });
    } else if (parenClose) {
      violations.push({ line: lineNum, col: parenClose.index + 1, type: 'paren_spacing', message: "Space before ')'" });
    }

    // -----------------------------------------------------------------------
    // Comma spacing: f(a,b) → f(a, b)
    // Match comma not followed by space, newline, or end. Runs against the
    // sanitized line so a lone ',' inside a string/char literal (e.g. a
    // strtok delimiter, or "," as prose) can't match.
    // -----------------------------------------------------------------------
    const commaMatch = san.match(/,[^\s\n]/);
    if (commaMatch) {
      violations.push({ line: lineNum, col: commaMatch.index + 1, type: 'comma_spacing', message: "Missing space after comma" });
    }

    // -----------------------------------------------------------------------
    // Operator spacing: x=1 → x = 1
    // Careful to exclude: ==, !=, <=, >=, ->, ++, --, +=, -=, *=, /=, %=, &=, |=, ^=
    // Runs against the sanitized line, so "key=value" written as prose in a
    // comment can't match — only a real '=' in code can.
    // -----------------------------------------------------------------------
    {
      // Plain = not preceded or followed by another = or ! or < or > or + - * / % & | ^ ~
      const opRx = /(?<![=!<>+\-*/%&|^~])=(?![=])/g;
      let m;
      while ((m = opRx.exec(san)) !== null) {
        const pos = m.index;
        const before = san[pos - 1];
        const after  = san[pos + 1];
        if (before && before !== ' ' && after && after !== ' ') {
          violations.push({ line: lineNum, col: pos + 1, type: 'operator_spacing', message: "Missing spaces around '='" });
          break; // one report per line is enough
        }
      }
    }

    // -----------------------------------------------------------------------
    // Logical operator spacing: a&&b → a && b, a||b → a || b
    // Unlike '*'/'+'/'-', these two-char operators have no unary meaning, so
    // this is unambiguous. Runs against the sanitized line.
    // -----------------------------------------------------------------------
    {
      const logRx = /(&&|\|\|)/g;
      let lm;
      while ((lm = logRx.exec(san)) !== null) {
        const pos = lm.index;
        const before = san[pos - 1];
        const after  = san[pos + lm[0].length];
        if (before && before !== ' ' && after && after !== ' ') {
          violations.push({ line: lineNum, col: pos + 1, type: 'logical_op_spacing', message: `Missing spaces around '${lm[0]}'` });
          break; // one report per line is enough
        }
      }
    }

    // -----------------------------------------------------------------------
    // CamelCase naming: fooBar → foo_bar. Codebase convention is snake_case;
    // flag an identifier that starts lowercase and contains an embedded
    // uppercase letter. Runs against the sanitized line so this never
    // matches text inside a comment or string.
    // -----------------------------------------------------------------------
    {
      const camelMatch = san.match(/\b[a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*\b/);
      if (camelMatch) {
        violations.push({ line: lineNum, col: camelMatch.index + 1, type: 'camel_case', message: `'${camelMatch[0]}' is camelCase, project convention is snake_case` });
      }
    }

    // -----------------------------------------------------------------------
    // Trailing statement on the same line as if/else if/while/for/else:
    // if (x) foo(); → the statement should be on its own next line (or in
    // braces). Finds the control keyword's balanced closing ')' (bare 'else'
    // has none) and flags anything after it that isn't just '{'.
    // -----------------------------------------------------------------------
    {
      const ctrlMatch = san.match(/^\s*(if|while|for)\b\s*\(/);
      if (ctrlMatch) {
        const openIdx = san.indexOf('(', ctrlMatch.index);
        let depth = 0, k = openIdx;
        for (; k < san.length; k++) {
          if (san[k] === '(') depth++;
          else if (san[k] === ')') { depth--; if (depth === 0) break; }
        }
        if (depth === 0 && k < san.length) {
          // A trailing '//' or '/* */' comment marker is preserved literally
          // in `san` (so single_line_comment can still see it) — cut it off
          // before judging whether anything real follows the ')'.
          const restEnd = (lineCommentCol[i] >= 0 && lineCommentCol[i] > k) ? lineCommentCol[i] : san.length;
          const rest = san.slice(k + 1, restEnd).replace(/\/\*[\s\S]*\*\/\s*$/, '').trim();
          if (rest && rest !== '{') {
            violations.push({ line: lineNum, col: k + 2, type: 'trailing_statement', message: 'Trailing statement should be on the next line' });
          }
        }
      } else {
        const elseMatch = san.match(/^\s*else\b(?!\s+if\b)/);
        if (elseMatch) {
          const restEnd = (lineCommentCol[i] >= 0 && lineCommentCol[i] > elseMatch[0].length) ? lineCommentCol[i] : san.length;
          const rest = san.slice(elseMatch[0].length, restEnd).replace(/\/\*[\s\S]*\*\/\s*$/, '').trim();
          if (rest && rest !== '{') {
            violations.push({ line: lineNum, col: elseMatch[0].length + 1, type: 'trailing_statement', message: 'Trailing statement should be on the next line' });
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Cuddled else: a standalone '}' line immediately followed by a line
    // starting with 'else' should instead read '} else {' on one line.
    // -----------------------------------------------------------------------
    if (/^\s*\}\s*$/.test(san) && i + 1 < lines.length) {
      const nextSanTrimmed = sanitized[i + 1].trim();
      if (/^else\b/.test(nextSanTrimmed)) {
        violations.push({ line: lineOffset + i + 2, col: 1, type: 'cuddled_else', message: "'else' should follow the closing '}' on the same line" });
      }
    }

    // -----------------------------------------------------------------------
    // Pointer spacing: char* x → char *x  (pointer binds to variable, not type)
    // Medium confidence — only flag clear declaration patterns. Runs against
    // the sanitized line so a wildcard pattern written in a comment (e.g.
    // "xpp_relay_*  matches everything") can't match.
    // -----------------------------------------------------------------------
    {
      // Match: word* word (type*name pattern, no space before *)
      const ptrMatch = san.match(/\b\w+\*\s+\w/);
      if (ptrMatch) {
        violations.push({ line: lineNum, col: ptrMatch.index + 1, type: 'pointer_spacing', message: "Pointer '*' should bind to variable name, not type: use 'type *name'" });
      }
    }

    // -----------------------------------------------------------------------
    // Brace placement: control flow opening brace on its own line
    // e.g.:  if (x)\n{\n  instead of if (x) {\n
    // Detect a line that is ONLY { (with optional whitespace) that follows a
    // control-flow statement line which actually left its block open (does
    // NOT already end with ';' or '}') — a one-line "if (x) y;" immediately
    // followed by an unrelated standalone '{' is not this.
    // -----------------------------------------------------------------------
    if (/^\s*\{\s*$/.test(raw) && i > 0) {
      // Strip a trailing '//'-marker or '/* ... */' comment remnant (both
      // are preserved literally in `sanitized` now) before judging whether
      // the previous line actually ends with ';' or '}' — otherwise a
      // one-liner followed only by a trailing comment looks unclosed.
      let prevSan = sanitized[i - 1];
      const prevLcCol = lineCommentCol[i - 1];
      if (prevLcCol >= 0) prevSan = prevSan.slice(0, prevLcCol);
      prevSan = prevSan.replace(/\/\*[\s\S]*\*\/\s*$/, '');
      const prevSanTrimmed = prevSan.trim();
      // A previous line ending in '{' already put its own brace on the same
      // line (K&R-compliant); a bare '{' after it is a deliberate nested
      // scope block, not a misplaced brace for that control statement.
      if (/^(if|else|for|while|do|switch)\b/.test(prevSanTrimmed) &&
          !/[;}{]$/.test(prevSanTrimmed)) {
        violations.push({ line: lineNum, col: 1, type: 'brace_placement', message: "Opening '{' should be on the same line as the control statement (K&R style)" });
      }
    }

    // -----------------------------------------------------------------------
    // Single-line comments: // comment → /* comment */
    // The kernel prefers C89-style block comments. lineCommentCol[i] is the
    // column of the first bare '//' outside any string or /* */ span (so a
    // "//" appearing only inside a block comment's prose, e.g. a URL, is
    // not mistaken for one). Line 1 is exempt when it is the
    // SPDX-License-Identifier line — a fixed, intentional convention.
    // -----------------------------------------------------------------------
    {
      const lcCol = lineCommentCol[i];
      // The SPDX tag is exempt wherever it appears (not just line 1) — some
      // files have an #ifndef/#define guard ahead of it.
      if (lcCol >= 0 && !SPDX_LINE1.test(raw.trimStart())) {
        violations.push({ line: lineNum, col: lcCol + 1, type: 'single_line_comment', message: "Use /* */ style comments instead of //" });
      }
    }
  }

  violations.push(...checkMacroDoWhile(lines, sanitized, lineOffset));
  violations.sort((a, b) => (a.line - b.line) || (a.col - b.col));

  return { violations, totalViolations: violations.length };
}

/**
 * Format violations into a compact inline string for tool responses.
 * Returns null if no violations.
 * Caps the rendered list at MAX_RENDERED violations to avoid burning tokens
 * on large multi-line inserts with pervasive style issues — the full count
 * is still shown, and a summary line replaces the remainder rather than
 * listing each one, since past the first handful the LLM already has
 * enough signal to know the edit needs a review pass.
 */
const MAX_RENDERED_VIOLATIONS = 8;

function formatViolations(violations) {
  if (!violations || violations.length === 0) return null;
  const shown = violations.slice(0, MAX_RENDERED_VIOLATIONS);
  const parts = shown.map(v => `[L${v.line}] ${v.type.replace(/_/g, ' ')}`);
  const remaining = violations.length - shown.length;
  if (remaining > 0) {
    parts.push(`+${remaining} more — this edit has widespread style issues, review it directly rather than relying on this list`);
  }
  return `🎨 style (${violations.length}): ${parts.join(' | ')}`;
}

module.exports = { isKernelFile, checkLines, formatViolations };
