'use strict';
// 2027-01-01: grep-project reads files ahead (it timed out on a project of 9,236 files), and says what it did not reach.
// Run from the package root:   node test/grep-project-speed.test.js
const fs = require('fs');
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const wait = (n) => new Promise((r) => setTimeout(r, n));

(async () => {
  const h = createHarness();
  let t16;
  const realRead = fs.promises.readFile, realNow = Date.now;
  try {
    const { readAhead } = require('../lib/buffer-helpers');
    ok('1 readAhead is exported', typeof readAhead === 'function');
    if (typeof readAhead === 'function') {
      let running = 0, most = 0, started = 0;
      const names = Array.from({ length: 100 }, (_, i) => 'f' + i);
      const read = async (f) => {
        started++; most = Math.max(most, ++running);
        await wait(f === 'f0' ? 30 : 1);
        running--;
        if (f === 'f7') throw new Error('unreadable');
        return { text: 'text of ' + f };
      };
      const seen = [];
      for await (const r of readAhead(names, read, 10)) seen.push(r);
      ok('2 every file once, in order', seen.map((r) => r.filePath).join() === names.join());
      ok('3 with its own text', seen[42].text === 'text of f42');
      ok('4 a file that cannot be read does not stop it', seen[7].error && /unreadable/.test(seen[7].error.message) && !seen[8].error);
      ok('5 several at a time, but not more than asked', most > 1 && most <= 10, most);
      started = 0;
      for await (const r of readAhead(names, read, 10)) { if (r.filePath === 'f3') break; }
      await wait(40);
      ok('6 it stops reading when the caller stops', started < 20, started);
    }

    // the tool
    for (const dir of ['alpha', 'beta', 'gamma']) {
      fs.mkdirSync(path.join(h.root, dir));
      for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(h.root, dir, `f${String(i).padStart(2, '0')}.txt`), `start\nneedle ${dir} ${i}\nend\n`);
    }
    fs.writeFileSync(path.join(h.root, 'beta', 'x.bin'), Buffer.from('a\0needle\0b'));
    let j = JSON.parse(textOf(await h.callTool('grep-project', { query: 'needle' })));
    ok('7 the same matches in the same order', j.matchCount === 120 && /alpha 0$/.test(j.matches[0].text) && /gamma 39$/.test(j.matches[119].text) && j.matches.every((m) => m.line === 2), j.matchCount);
    ok('8 a binary file is only named', j.binaryFilesMatched && j.binaryFilesMatched.length === 1);

    // the quick reader gives the same answers as the general one
    const odd = path.join(h.root, 'odd');
    fs.mkdirSync(odd);
    const put = (name, bytes) => fs.writeFileSync(path.join(odd, name), bytes);
    put('bom.txt', '\uFEFFZebra first\n');
    put('degree.txt', 'at 20 \u00b0C\nzebras\n');
    put('latin1.txt', Buffer.from([0x7a, 0xe9, 0x62, 0x72, 0x61, 0x0a]));
    put('rom.bin', Buffer.concat([Buffer.from([0, 0xff, 0xe9]), Buffer.from('ZEBRA\0zebra')]));
    const { makeScanReader } = require('../lib/scan-reader');
    const { readTextFromFile } = require('../lib/buffer-helpers');
    const { compilePattern, scanLines, splitLines } = require('../lib/search-engine');
    const searches = [{ query: 'Zebra' }, { query: 'zebra', caseSensitive: false }, { query: 'zebra', wordRegexp: true }, { query: 'zebra', wordRegexp: true, caseSensitive: false },
      { query: '\u00b0C' }, { query: 'z\uFFFDbra' }, { query: 'Zebra first', lineRegexp: true }, { query: 'z.bra', regex: true }, { query: 'zebra', invertMatch: true }, { query: 'nowhere' }, { query: '(', caseSensitive: false }];
    const wrong = [];
    for (const s of searches) {
      const quick = makeScanReader(s), pattern = compilePattern(s);
      const count = (text) => scanLines(splitLines(text), pattern, { invertMatch: s.invertMatch, countOnly: true }).matchCount;
      for (const name of fs.readdirSync(odd)) {
        const f = path.join(odd, name), r = await quick(f);
        const was = count((await readTextFromFile(f)).text), now = r.noMatch ? 0 : count(r.text);
        if (was !== now) wrong.push(JSON.stringify(s) + ' ' + name + ' ' + was + '/' + now);
      }
    }
    ok('13 the quick reader finds the same', wrong.length === 0, wrong.join('; '));
    ok('14 and does not decode what cannot match', (await makeScanReader({ query: 'nowhere' })(path.join(odd, 'bom.txt'))).noMatch === true);
    h.openEditor(path.join(odd, 'bom.txt')).getBuffer().setText('unsaved giraffe\n');
    j = JSON.parse(textOf(await h.callTool('grep-project', { query: 'giraffe' })));
    ok('15 unsaved text in a tab is searched', j.matchCount === 1, j.matchCount);
    j = JSON.parse(textOf(await h.callTool('grep-project', { query: 'zebras', glob: '**/odd/*', filesWithoutMatch: true })));
    ok('16 files without a match', j.files.length === 3 && !j.files.some((f) => /degree/.test(f)), JSON.stringify(j.files));
    t16 = textOf(await h.callTool('grep-project', { query: 'GIRAFFE' }));
    ok('17 the hint about upper and lower case still works', /caseSensitive:false/.test(t16), t16);
    await h.openEditor(path.join(odd, 'bom.txt')).getBuffer().reload();
    fs.rmSync(odd, { recursive: true });

    let slow = 0, most = 0;
    fs.promises.readFile = async function (...a) { most = Math.max(most, ++slow); await wait(5); try { return await realRead.apply(this, a); } finally { slow--; } };
    await h.callTool('grep-project', { query: 'needle' });
    ok('9 the tool reads ahead', most > 4, most);

    // out of time in the middle of beta
    let late = 0;
    Date.now = () => realNow() + late;
    fs.promises.readFile = async function (p, ...a) { if (/beta.f38/.test(String(p))) late = 20000; /* read ahead: the search itself is still near the start of beta */ return realRead.call(this, p, ...a); };
    let t = textOf(await h.callTool('grep-project', { query: 'needle' }));
    ok('10 a search that runs out of time says how far it came', /TIMED OUT/.test(t) && /[Ss]earched \d+ of 121 files/.test(t), t.slice(0, 500));
    ok('11 and which folders it did not finish', /gamma/.test(t.split('{')[0]) && !/alpha/.test(t.split('{')[0]), t.slice(0, 500));
    late = 0;
    t = textOf(await h.callTool('grep-project', { query: 'absent everywhere' }));
    ok('12 also when nothing was found', /TIMED OUT/.test(t) && /[Ss]earched \d+ of 121 files/.test(t) && /gamma/.test(t), t.slice(0, 500));
  } finally {
    fs.promises.readFile = realRead;
    Date.now = realNow;
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
