'use strict';
// R3a (2026-12-24): replace-function-body warns when the new body unbalances the file, and says when a
// position hint (which drifts) picked the function.
// Run from the package root:   node test/replace-function-body.checks.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}

const filler = Array.from({ length: 120 }, (_, i) => `const v${i} = ${i};`).join('\n');
const source = `${filler}\nfunction one() {\n  return 1;\n}\n\nfunction two() {\n  return 2;\n}\n`;

(async () => {
  const h = createHarness();
  try {
    let n = 0;
    const run = async (args) => {
      const file = path.join(h.root, `f${n++}.js`);
      const editor = h.openEditor(file, source);
      const res = await h.callTool('replace-function-body', { filePath: file, ...args }, editor);
      return { text: res.content.map(c => c.text).join('\n'), res, after: editor.getText() };
    };

    const good = await run({ newBody: 'function one() {\n  return 11;\n}' });
    ok('a balanced body commits', good.res.found === true && good.after.includes('return 11;'), good.text);
    ok('a balanced body gets no structure warning and no hint', !/brace|Hint:/i.test(good.text), good.text);
    ok('the result fields are kept', good.res.functionName === 'one' && good.res.oldStartLine === 121 && good.res.dryRun === false,
      JSON.stringify(good.res));

    const bad = await run({ newBody: 'function one() {\n  if (x) {\n  return 11;\n}' });
    ok('an unbalanced body is reported', /brace/i.test(bad.text), bad.text);

    const byLine = await run({ newBody: 'function two() {\n  return 22;\n}', afterLine: 123 });
    ok('a position hint gets the drift hint', /Hint: afterLine is positional/.test(byLine.text), byLine.text);

    // A file with no tab: the structure check must not depend on an editor.
    const closed = path.join(h.root, 'closed.js');
    require('fs').writeFileSync(closed, source, 'utf8');
    const res = await h.callTool('replace-function-body', { filePath: closed, newBody: 'function one() {\n  if (x) {\n  return 11;\n}' });
    const text = res.content.map(c => c.text).join('\n');
    ok('a file with no tab is checked too', /brace/i.test(text), text);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
