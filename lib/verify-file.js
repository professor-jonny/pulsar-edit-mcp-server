'use strict';
// verify-file.js (G7 tier 3, 2026-12-25) - the report of the verify-file tool: structure, compiler, linter and style in one
// reply, showing what is new since a base text (git HEAD or a checkpoint). buildReport is pure; gitBase runs git.
const path = require('path');
const { execFile } = require('child_process');
const { snapshot, delta, isStructFileType } = require('./struct-check');

const C_FILE = /\.(c|h|cpp|hpp|cc|cxx)$/i;
const MAX_ITEMS = 10;
const MAX_TEXT = 160;

// The committed text of a file: { text } | { text: '' , isNew: true } (not committed yet) | { why } (no git, no commit).
async function gitBase(filePath, git = require('./git-checkpoint').findGit()) {
  if (!git) return { why: 'git was not found' };
  const run = (...args) => new Promise((resolve) => {
    execFile(git, ['-C', path.dirname(filePath), ...args], { windowsHide: true, timeout: 10000, maxBuffer: 64 * 1024 * 1024 }, (err, out) => resolve(err ? null : out));
  });
  if (await run('rev-parse', '--verify', 'HEAD') === null) return { why: 'the file is not in a git repository with a commit' };
  const text = await run('show', 'HEAD:./' + path.basename(filePath));
  return text === null ? { text: '', isNew: true } : { text };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const counts = (items) => {
  const errors = items.filter((m) => m.severity === 'error').length;
  return [errors && plural(errors, 'error'), items.length - errors && plural(items.length - errors, 'warning')].filter(Boolean).join(', ');
};
const oneLine = (m) => {
  const t = String(m.message == null ? '' : m.message).replace(/\s+/g, ' ').trim();
  const where = (m.other ? m.other + ' ' : '') + (m.line ? `L${m.line}${m.col ? ':' + m.col : ''} ` : '');
  return `    ${where}${m.severity ? m.severity + ': ' : ''}${t.length > MAX_TEXT ? t.slice(0, MAX_TEXT) + '...' : t}`;
};
const list = (items) => {
  const sorted = [...items].sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1));
  const more = sorted.length - MAX_ITEMS;
  return sorted.slice(0, MAX_ITEMS).map(oneLine).concat(more > 0 ? [`    ... and ${more} more`] : []);
};

/**
 * buildReport({ filePath, text, base, rows, compiler, lint, style }) -> { text, problems, notChecked }
 *   base      { label, text } | { why }    without a text everything counts as new
 *   rows      0-based rows changed since the base; null without one
 *   compiler, lint   { by, items } | { why }     items: { severity, line (1-based, 0 = none), col, message, other }
 *   style     { items } | null             remarks only: they never count as a problem
 * A compiler error always counts: an edit can break a line that it did not touch. A check that did not run is named and is
 * never taken for a clean one.
 */
function buildReport({ filePath, text, base, rows, compiler, lint, style }) {
  const near = rows && new Set(rows.flatMap((r) => [r, r + 1, r + 2])); // 1-based lines: the row, and one on each side
  const isNew = (m) => !near || !m.line || near.has(m.line);
  const out = [];
  const notChecked = [];
  let problems = 0;

  const section = (name, check, alwaysNew = () => false) => {
    if (check.why) { notChecked.push(name); out.push(`  ${name}: NOT CHECKED (${check.why})`); return; }
    const fresh = check.items.filter((m) => alwaysNew(m) || isNew(m));
    const older = check.items.length - fresh.length;
    problems += fresh.length;
    out.push(`  ${name}${check.by ? ` (${check.by})` : ''}: ${fresh.length ? counts(fresh) : 'ok'}${older ? `; ${older} older not shown` : ''}`, ...list(fresh));
  };

  if (isStructFileType(filePath)) {
    const now = snapshot(text);
    const off = [now.braces && `braces ${now.braces > 0 ? '+' : ''}${now.braces}`, now.comments && plural(now.comments, 'unclosed comment'),
      now.ifdepth && `#if depth ${now.ifdepth > 0 ? '+' : ''}${now.ifdepth}`].filter(Boolean).join(', ');
    const worse = base.text === undefined ? off : delta(snapshot(base.text), now);
    if (worse) problems++;
    out.push(`  structure: ${worse ? `${off} (a brace inside a string counts too)` : off ? `ok; ${off} was there before` : 'ok'}`);
  } else {
    notChecked.push('structure');
    out.push('  structure: NOT CHECKED (not a source file with braces)');
  }
  section('compiler', compiler, (m) => m.severity === 'error');
  const same = new Set((compiler.items || []).map((m) => m.line + '|' + m.message));
  section('linter', lint.why ? lint : { ...lint, items: lint.items.filter((m) => !same.has(m.line + '|' + m.message)) });
  if (style) {
    const fresh = style.items.filter(isNew);
    const shown = rows ? list(fresh) : [];
    out.push(`  style: ${fresh.length ? plural(fresh.length, 'remark') + (rows ? ' on changed lines' : '; checkpatch lists them') + ', not counted' : 'ok'}`, ...shown);
  }

  const since = base.text === undefined ? `the whole file: ${base.why}`
    : base.isNew ? `the whole file: it is not in ${base.label} yet`
      : `compared with ${base.label}: ${rows.length ? plural(rows.length, 'line') + ' changed' : 'nothing changed'}`;
  const nothingRan = notChecked.length === 3;
  const verdict = problems ? plural(problems, base.text === undefined ? 'problem' : 'new problem') : nothingRan ? 'NOT VERIFIED, no check could run'
    : 'no problems found' + (notChecked.length ? `; not checked: ${notChecked.join(', ')}` : '');
  return { text: `verify-file ${path.basename(filePath)}: ${verdict} (${since})\n${out.join('\n')}`, problems, notChecked };
}

module.exports = { buildReport, gitBase, C_FILE };
