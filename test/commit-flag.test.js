'use strict';
// 2026-12-25: every edit tool says dryRun:false when it changed the file. The framework goes by it: a waiting preview or
// short retry for that file must not be applied to lines that have moved. Run from the package root:
//   node test/commit-flag.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const TEXT = 'one\ntwo\nthree\nfour\n\nint f(void)\n{\n\treturn 1;\n}\n';
const EDITS = {
  'replace': { old_str: 'one', new_str: 'ONE\nand' },
  'replace fragment': { old_str: 'on', new_str: 'ON', fragment: true, guardIdentifier: false },
  'replace edits': { edits: [{ old_str: 'one', new_str: '1' }] },
  'replace block': { startContent: 'one', endContent: 'two', new_str: 'x' },
  'insert': { new_str: 'zero', startOfFile: true },
  'insert after text': { new_str: 'zero', afterString: 'one' },
  'delete text': { matchString: 'one' },
  'delete fragment': { matchString: 'on', fragment: true, guardIdentifier: false },
  'delete block': { startContent: 'one', endContent: 'two' },
  'delete lines': { startLine: 1, endLine: 1, expectedContent: 'one' },
  'delete function': { inFunction: 'f' },
  'replace-function-body': { newBody: 'int f(void)\n{\n\treturn 2;\n}' },
  'replace-all': { query: 'one', replacement: '1' },
  'sed': { expression: '1d' },
  'write-file': { text: 'new\n', overwrite: true },
};

(async () => {
  const h = createHarness({ groups: { advancedEdit: true, fileAdmin: true } });
  try {
    let i = 0;
    for (const [label, args] of Object.entries(EDITS)) {
      const tool = label.split(' ')[0];
      if (!h.toolNames().includes(tool)) { console.log('SKIP ' + label); continue; }
      const file = path.join(h.root, `f${i++}.c`);
      const ed = h.openEditor(file, TEXT);
      await h.callTool('insert', { filePath: file, new_str: 'NEW', afterString: 'three', dryRun: true }, ed);
      const r = await h.callTool(tool, { filePath: file, ...args }, ed);
      const changed = ed.getText() !== TEXT;
      const text = ed.getText();
      const c = await h.callTool('insert', { filePath: file, commitLastPreview: true }, ed);
      ok(`${label}: changed, and the waiting preview is gone`, changed && (tool === 'insert' || ed.getText() === text), `changed ${changed}, dryRun ${r.dryRun}: ${textOf(r).slice(0, 200)} | then: ${textOf(c).slice(0, 200)}`);
    }
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
