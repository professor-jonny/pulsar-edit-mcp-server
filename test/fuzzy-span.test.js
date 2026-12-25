'use strict';
// R2i (2026-12-25): a tolerant match covers exactly the lines that match the text that was sent: never other lines, never
// more of them. Random files with characters that the normaliser shortens, lengthens or drops, before and in the match.
// Run from the package root:   node test/fuzzy-span.test.js
require('./atom-shim').install();
const { matchContent } = require('../lib/match-engine');
const { _norm } = require('../lib/recover');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const find = (needle, lines, opts = {}) => matchContent(needle, { allLines: lines, text: lines.join('\n') }, { searchStart: 0, searchEnd: lines.length - 1 }, opts);

// -- the plain cases
const head = ['// a \u2192 b \u2192 c \u2192 d', '// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 section', 'int one;', 'int two;', 'int three;'];
let r = find('x = "a";', [...head, 'x = \u201Ca\u201D;', 'int four;']);
ok('1 arrows and a box-drawing line above the match: the right line', r.matched && r.matchLine === 5 && r.matchEndLine === 5, JSON.stringify(r));
r = find('x = "a";\ny;', [...head, 'x = \u201Ca\u201D;', 'y;', 'int four;']);
ok('2 two lines', r.matched && r.matchLine === 5 && r.matchEndLine === 6, JSON.stringify(r));
r = find('x = "a";', ['\uFEFF\u200B\u200B\u200B\u200B\u200B\u200B\u200B\u200Bfirst', 'second', 'x = \u201Ca\u201D;', 'last']);
ok('3 zero-width characters above it', r.matched && r.matchLine === 2 && r.matchEndLine === 2, JSON.stringify(r));
r = find('// -- part', ['int a;', '// ' + '\u2500'.repeat(2000) + ' part', 'int b;']);
ok('4 one long line for a short one is still one line, or refused', r.matched ? r.matchLine === 1 && r.matchEndLine === 1 : r.reason === 'ambiguous', JSON.stringify(r).slice(0, 200));
r = find('  }', ['if (a) {', '\t} else {', '\tb();', '\t}', 'end']);
ok('4b spaces for a tab: the line itself, not an earlier line that begins the same', r.matched && r.matchLine === 3 && r.matchEndLine === 3, JSON.stringify(r));

// -- random (mulberry32)
let seed = 20261225;
const rnd = (n) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
const odd = ['\u2192', '\u2500\u2500\u2500\u2500', '\u2014', '\u201C', '\u2019', '\u200B', '\uFEFF', '\u00A0', '\uD83D\uDE00', '\u21D2'];
const words = ['int', 'x', 'foo', 'bar();', '{', '}', 'return', 'a', '//', '->', '--', '-', '"', ' '];
const line = (o) => { let s = '\t'.repeat(rnd(3)); for (let i = 1 + rnd(5); i > 0; i--) s += (rnd(10) < o ? odd[rnd(odd.length)] : words[rnd(words.length)]) + (rnd(3) ? ' ' : ''); return s; };
const plain = (s) => _norm(s).replace(/\u{1F4CC}/gu, '\uD83D\uDE00');
let tried = 0, matched = 0;
const wrong = [], longer = [];
for (let k = 0; k < 40000; k++) {
  const lines = Array.from({ length: 3 + rnd(12) }, () => line(3));
  const n = 1 + rnd(3);
  const at = rnd(lines.length - n + 1);
  const needle = lines.slice(at, at + n).map((l) => (rnd(2) ? plain(l) : l)).map((l) => (rnd(3) ? l : l.trim())).join('\n');
  if (!needle.trim()) continue;
  const opts = [{}, { fuzzyWhitespace: true }, { fuzzyContent: true }, { fuzzyWhitespace: true, fuzzyContent: true }][rnd(4)];
  tried++;
  const m = find(needle, lines, opts);
  if (!m.matched) continue;
  matched++;
  const same = (a, b) => _norm(a.trim()).trim() === _norm(b.trim()).trim();
  const got = lines.slice(m.matchLine, m.matchEndLine + 1);
  const sent = needle.split('\n');
  if (got.length !== sent.length) longer.push([needle, lines, m]);
  else if (!got.every((l, i) => same(l, sent[i]))) wrong.push([needle, lines, m]);
}
ok(`5 random files (${tried} searches, ${matched} matches): never other lines`, matched > 5000 && wrong.length === 0, wrong.length + ' wrong, e.g. ' + JSON.stringify(wrong[0]));
ok('6 never more or fewer lines than were sent', longer.length === 0, longer.length + ' wrong, e.g. ' + JSON.stringify(longer[0]));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
