'use strict';
// R4m (2027-01-02): a JavaScript regex rejects lines before the POSIX engine looks at them. It may let too much
// through, never too little: with and without it every search must give the same answer.
// Run from the package root:   node test/posix-prefilter.test.js [number of random patterns]
const { compile } = require('../lib/posix-regex');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const J = JSON.stringify;
const show = (m) => (m ? J([[...m.start], [...m.end]]) : 'null');
const same = (pattern, opts, lines) => {
  let a, b;
  try { b = compile(pattern, { ...opts, prefilter: false }); } catch (e) { return ''; } // not a valid pattern
  a = compile(pattern, opts);
  for (const line of lines) {
    let x, y;
    try { y = show(b.exec(line, 0)); } catch (e) { continue; } // too complex without the filter
    try { x = show(a.exec(line, 0)); } catch (e) { x = e.message; }
    if (x !== y) return `${J(pattern)} ${J(opts)} on ${J(line)}: ${x}, without the filter ${y}`;
  }
  return '';
};

// 1. chosen cases
const LINES = ['', 'a', 'A', 'abc', 'xABCx', 'foo bar', 'foo_bar', 'kernel_sent', 'x = 0xBE;', '\u00e9t\u00e9', '\u00c9T\u00c9', '\u{1F600}', 'a\u{1F600}b', '\udc80', 'a\udcffb', 'line\nbreak', 'aXbXc', '   ', '\tx', '{2}', 'a{2', 'a+b', '^a$', '12:34', '\u017f', 'K', '\u212a', 'ss', 'abab', 'aa', '\u0130', '\u0131', 'i', 'I'];
const CASES = ['a', 'a*', 'a+b', 'kernel_sent|0xBE', '^$', '^a|c$', '[[:upper:]]+', '[^a]', '[^[:space:]]', '.', '^.$', 'a.b', '(ab)*', '(ab)\\1', '(a|b)\\1', '\\bfoo\\b', '\\<bar\\>', '\\w+_\\w+', '\\W', '\\s', '\\S+', 'x{0}', 'a{2}', 'a{1,2}', 'b{0,300}c', '[a-c]{3}', '((a*)*)*b', '(a|aa)+$', '[\u00e0-\u00ff]', '\u00e9', '[[:alpha:]]{3}', 'k', '\u212a', '\u017f', 's', 'i', '\u0130', '\\`a', "c\\'", '[]a]', '[^]a]', '(^a)', '(a$)', '()', '(|a)b', 'line.break', '\u{1F600}', '[\u{1F600}]', '\udc80', '{2}', 'a{2', '^*a', '*a', 'a**', '[.]', '[a.b]', '\\.', '/', '-', '[+-]', '\\n'];
let bad = '';
for (const p of CASES) for (const extended of [true, false]) for (const icase of [false, true]) for (const grep of [false, true]) for (const multiline of [false, true]) bad = bad || same(p, { extended, icase, grep, multiline }, LINES);
ok('1 chosen patterns', bad === '', bad);

// 2. random patterns; the seed is fixed so a failure can be repeated
let seed = 12345;
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };
const pick = (list) => list[rnd(list.length)];
const ATOMS = ['a', 'b', 'c', 'A', '_', ' ', '0', '.', '[ab]', '[^ab]', '[a-c0]', '[[:alpha:]]', '[^[:space:]_]', '\\w', '\\W', '\\s', '\u00e9', '[\u00e9a]', '\\b', '\\<', '\\>', '\\B', '^', '$'];
function random(depth) {
  let s = '';
  for (let k = 1 + rnd(3); k > 0; k--) {
    let atom = depth > 0 && rnd(4) === 0 ? '(' + random(depth - 1) + ')' : pick(ATOMS);
    if (rnd(3) === 0) atom += pick(['*', '+', '?', '{2}', '{1,}', '{0,2}', '{2,3}']);
    s += atom;
  }
  if (rnd(25) === 0) s = '(' + s + ')\\1';
  return rnd(5) === 0 ? s + '|' + (depth > 0 ? random(depth - 1) : pick(ATOMS)) : s;
}
const CHARS = ['a', 'b', 'c', 'A', 'B', '_', ' ', '0', '\u00e9', '\u00c9', 'x', '\u{1F600}', '\udc80', '\n'];
const COUNT = Number(process.argv[2]) || 6000;
bad = '';
let matched = 0;
for (let i = 0; i < COUNT && !bad; i++) {
  const pattern = random(2);
  const lines = Array.from({ length: 12 }, () => Array.from({ length: rnd(9) }, () => pick(CHARS)).join(''));
  const opts = { extended: true, icase: rnd(2) === 1, grep: rnd(2) === 1, multiline: rnd(4) === 0 };
  bad = same(pattern, opts, lines);
  try { if (compile(pattern, opts).exec(lines[0], 0)) matched++; } catch (e) { /* counted only */ }
}
ok('2 ' + COUNT + ' random patterns', bad === '', bad);
ok('3 the random patterns match often enough to mean something, and not always', matched > COUNT * 0.1 && matched < COUNT * 0.95, matched);

// 3. it is used, and it is fast
const text = Array.from({ length: 200000 }, (_, i) => '\tint some_variable_' + i + ' = call(' + i + ');');
const re = compile('kernel_sent|0xBE', { extended: true, grep: true });
let t = Date.now(), hits = 0;
for (const line of text) if (re.exec(line, 0)) hits++;
t = Date.now() - t;
ok('4 200,000 lines without a match take less than half a second', hits === 0 && t < 500, t + ' ms');
const nested = compile('(a*)*b|(x+x+)+y', { extended: true, grep: true });
t = Date.now();
nested.exec('a'.repeat(40) + 'x'.repeat(40), 0);
ok('5 nested repeats do not blow up the filter', Date.now() - t < 500, (Date.now() - t) + ' ms');
const longLine = (prefilter) => { const s = Date.now(); try { compile('a.*b.*c.*d', { extended: true, grep: true, prefilter }).exec('ab'.repeat(20000), 0); } catch (e) { /* too complex, as always */ } return Date.now() - s; };
t = longLine(false);
ok('6 nor does a very long line', longLine(undefined) < t * 1.5 + 300, t);
// patterns that take a plain JavaScript regex forever; each must cost about what it costs without the filter
const EVIL = ['(a|aa)+$', '(a|a)*b', '(a|ab|b)*c', 'a*a*a*a*b', 'a*a*b', 'a?'.repeat(25) + 'a'.repeat(25), '(a|a)'.repeat(25) + 'b', '(a|aa){20}b', '(a{0,20}){0,20}b', '.*.*.*b', '[ab]*[ab]*[ab]*c', '(a.*)*b', 'a{0,20}'.repeat(8) + 'b', '((a|b)(a|b)?)+c'];
let slow = '';
for (const p of EVIL) for (const size of [30, 60, 200, 1000]) {
  const line = 'a'.repeat(size) + '!';
  const took = (prefilter) => { const r = compile(p, { extended: true, grep: true, prefilter }); const s = Date.now(); try { r.exec(line, 0); } catch (e) { /* too complex */ } return Date.now() - s; };
  const without = took(false), withIt = took(undefined);
  if (withIt > without * 1.5 + 150) slow = slow || `${p} on ${size} characters: ${withIt} ms, without the filter ${without} ms`;
}
ok('8 no pattern gets slower by much', slow === '', slow);
ok('7 a search that starts inside the line is not filtered', show(compile('^a|b', { extended: true }).exec('ab', 1)) === '[[1],[2]]');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
