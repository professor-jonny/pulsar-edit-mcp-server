'use strict';
// TODO R2h (2026-12-23): Pulsar decodes a file that is not UTF-8 lossily, so any edit destroys the bad bytes.
// Edit tools refuse such a file unless allowInvalidUtf8:true. Run:   node test/utf8-guard.test.js

const fs   = require('fs');
const os   = require('os');
const path = require('path');
const { firstInvalidUtf8, checkFile } = require('../lib/utf8-guard');
const { makeRegisterMcpTool } = require('../lib/tool-framework');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}
const hex = (h) => Buffer.from(h, 'hex');

// -- the scanner ------------------------------------------------------------
ok('1 valid text, BOM and 4-byte characters pass', firstInvalidUtf8(Buffer.from('\uFEFFcaf\u00e9 \u2014 \ud83d\ude00\r\n')) === -1);
ok('2 Latin-1 e9', firstInvalidUtf8(hex('636166e90a')) === 3, String(firstInvalidUtf8(hex('636166e90a'))));
const bad = { ff: '41ff', truncated: '41e280', overlong: '41c0af', surrogate: '41eda080', tooBig: '41f4908080', strayCont: '4180' };
ok('3 each invalid form is found at its first byte', Object.values(bad).every(h => firstInvalidUtf8(hex(h)) === 1), JSON.stringify(Object.entries(bad).map(([k, h]) => [k, firstInvalidUtf8(hex(h))])));
// Differential check against the platform decoder.
let agree = true;
const dec = new TextDecoder('utf-8', { fatal: true });
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647);
const pool = [0x41, 0x80, 0xbf, 0xc0, 0xc2, 0xe0, 0xa0, 0xed, 0xf0, 0x90, 0xf4, 0xf5, 0xff];
for (let n = 0; n < 20000 && agree; n++) {
  const b = Buffer.from(Array.from({ length: rnd() % 6 }, () => pool[rnd() % pool.length]));
  let valid = true;
  try { dec.decode(b); } catch (_) { valid = false; }
  if (valid !== (firstInvalidUtf8(b) === -1)) { agree = false; console.log('      differs on ' + b.toString('hex')); }
}
ok('4 agrees with TextDecoder on 20000 random byte strings', agree);

// -- the file check ---------------------------------------------------------
const dir    = fs.mkdtempSync(path.join(os.tmpdir(), 'utf8-guard-'));
const latin1 = path.join(dir, 'latin1.c');
const good   = path.join(dir, 'good.c');
fs.writeFileSync(latin1, hex('2f2f206f6b0a2f2f20636166e90a'));
fs.writeFileSync(good, 'int x;\n');
const msg = checkFile(latin1) || '';
ok('5 the message gives the byte, offset, line and the override', /0xE9/.test(msg) && /offset 12/.test(msg) && /line 2/.test(msg) && /allowInvalidUtf8/.test(msg), msg);
ok('6 a valid file and a missing file pass', checkFile(good) === null && checkFile(path.join(dir, 'none')) === null);
ok('7 a buffer opened in another encoding passes (it saves back the same way)', checkFile(latin1, { getEncoding: () => 'windows1252' }) === null);

// -- through the framework --------------------------------------------------
global.atom = {
  workspace: { getTextEditors: () => [], getActiveTextEditor: () => null },
  project:   { bufferForPath: async () => ({ getLines: () => [''], getText: () => '', getPath: () => latin1, getEncoding: () => 'utf8' }), getBuffers: () => [], getPaths: () => [] },
  config:    { get: () => undefined },
};
const tools = {}, schemas = {};
const server = { registerTool: (name, meta, fn) => { tools[name] = fn; schemas[name] = meta.inputSchema; } };
const noop = () => '';
const register = makeRegisterMcpTool(server, { bump: noop, bumpHint: noop, buildEditResponse: async () => ({ content: [] }), decorateEditedLines: noop, applyStyleCheck: noop, maybeLintSuffix: async () => '', smartSuggestion: noop });
let ran = 0;
const handler = async () => { ran++; return { content: [{ type: 'text', text: 'done' }] }; };
register({ name: 'replace', category: 'edit', inputSchema: {}, handler });
register({ name: 'write-file', category: 'edit', skipFilePreload: true, inputSchema: {}, handler });
register({ name: 'read', category: 'nav', inputSchema: {}, handler });
const text = (r) => r.content[0].text;

(async () => {
  let r = await tools.replace({ filePath: latin1 });
  ok('8 an edit tool is refused and the handler does not run', ran === 0 && /^\u274C/.test(text(r)) && /UTF-8/.test(text(r)), text(r));
  r = await tools.replace({ filePath: latin1, allowInvalidUtf8: true });
  ok('9 allowInvalidUtf8:true lets it run', ran === 1 && text(r) === 'done', text(r));
  r = await tools['write-file']({ filePath: latin1, overwrite: true });
  ok('10 write-file overwrite is refused too', ran === 1 && /UTF-8/.test(text(r)), text(r));
  await tools['write-file']({ filePath: latin1 });
  await tools.read({ filePath: latin1 });
  ok('11 write-file without overwrite and read tools are not guarded', ran === 3, String(ran));
  ok('12 only the guarded tools advertise the flag', 'allowInvalidUtf8' in schemas.replace && !('allowInvalidUtf8' in schemas.read));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})();
