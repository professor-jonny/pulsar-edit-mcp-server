'use strict';
// F1/F3 (2026-12-25): when an anchor is not found, resending only { filePath, <the corrected anchor> } re-runs the failed
// call, so the new text is not sent twice. For insert, replace (scope hints, startContent, endContent) and
// replace-function-body. Run from the package root:   node test/retry-field.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  try {
    const TEXT = ['int first(void)', '{', '\tstart();', '\treturn 1;', '}', '', 'int later(void)', '{', '\tstart();', '\ttwo();', '\treturn 2;', '}', ''].join('\n');
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, TEXT);
    const other = path.join(h.root, 'b.c');
    const ed2 = h.openEditor(other, TEXT);
    const reset = () => { ed.getBuffer().setText(TEXT); ed2.getBuffer().setText(TEXT); };
    const call = async (tool, args, e = ed) => { const r = await h.callTool(tool, { filePath: e.getPath(), ...args }, e); return { r, t: textOf(r) }; };
    const same = () => ed.getText() === TEXT;
    const OFFER = (tool, field) => new RegExp(`Retry: ${tool}\\(\\{ filePath, ${field}:`);

    // --- insert
    let { t } = await call('insert', { new_str: '\tnew();', afterString: 'twoo();' });
    ok('1 insert: the failure offers the short retry', same() && OFFER('insert', 'afterString').test(t) && /new_str/.test(t), t);
    ({ t } = await call('insert', { afterString: 'two();' }));
    ok('2 and it works', ed.getText() === TEXT.replace('\ttwo();\n', '\ttwo();\n\tnew();\n'), t);
    ({ t } = await call('insert', { afterString: 'return 1;' }));
    ok('3 once only: a second one is refused', /new_str is required/.test(t) && !/return 1;\n\tnew/.test(ed.getText()), t);
    reset();
    await call('insert', { new_str: '\tnew();', afterString: 'nope();' });
    await call('insert', { beforeString: 'two();' });
    ok('4 another anchor takes the place of the first', ed.getText() === TEXT.replace('\ttwo();', '\tnew();\n\ttwo();'), ed.getText());
    reset();
    await call('insert', { new_str: '// x', scope: { afterFunction: 'frist' } });
    await call('insert', { scope: { afterFunction: 'first' } });
    ok('5 also inside scope:{...}', /return 1;\n\}\n\/\/ x/.test(ed.getText()), ed.getText());
    reset();
    await call('insert', { new_str: '\tnew();', afterString: 'nope();', dryRun: true });
    const dry = await call('insert', { afterString: 'two();' });
    ok('6 a dry run stays a dry run', same() && dry.r.dryRun === true, dry.t);
    await call('insert', { new_str: '\tnew();', afterString: 'nope();' });
    ({ t } = await call('insert', { afterString: 'two();' }, ed2));
    ok('7 not for another file', /new_str is required/.test(t) && ed2.getText() === TEXT, t);
    await call('insert', { new_str: '\tnew();', afterString: 'nope();' });
    await call('replace', { old_str: '\treturn 1;', new_str: '\treturn 3;' });
    ({ t } = await call('insert', { afterString: 'two();' }));
    ok('8 not after another edit of the file', /new_str is required/.test(t), t);
    reset();
    await call('insert', { new_str: '\tnew();', afterString: 'nope();' });
    ({ t } = await call('insert', { afterString: 'two();', beforeString: 'two();' }));
    ok('9 two anchors are no retry', same() && /new_str is required/.test(t), t);
    ({ t } = await call('insert', { new_str: '\tnew();', afterString: 'start();' }));
    ok('10 an ambiguous anchor offers occurrence, not a field', /occurrence:N/.test(t) && !OFFER('insert', 'afterString').test(t), t);
    await call('insert', { occurrence: 2 });
    ok('11 which still works', /start\(\);\n\tnew\(\);\n\ttwo/.test(ed.getText()), ed.getText());
    reset();
    ({ t } = await call('insert', { new_str: 'x', betweenHint: { start: 'nope();', end: '}' } }));
    ok('12 betweenHint: offered under its own name', OFFER('insert', 'betweenHint').test(t), t);
    ({ t } = await call('insert', { new_str: 'x', afterContent: 'nope();' }));
    ok('13 afterContent too', OFFER('insert', 'afterContent').test(t), t);
    ({ t } = await call('insert', { afterContent: '\ttwo();' }));
    ok('14 and it works', /two\(\);\nx\n/.test(ed.getText()), t);
    reset();
    ({ t } = textRes(await h.callTool('insert', { filePath: path.join(h.root, 'gone.c'), new_str: 'x', afterString: 'nope' }, ed)));
    ok('15 a wrong path is no reason to retry the anchor', !/Retry:/.test(t), t);
    ({ t } = await call('insert', { new_str: 'x', afterString: 'a', beforeString: 'b' }));
    ok('16 nor is a refused call', !/Retry:/.test(t), t);

    // --- replace
    ({ t } = await call('replace', { old_str: '\tstart();', new_str: '\tbegin();', scope: { inFunction: 'latr' } }));
    ok('17 replace: a wrong scope hint offers it', same() && OFFER('replace', 'inFunction').test(t) && !/Retry cheaply/.test(t), t);
    await call('replace', { scope: { inFunction: 'later' } });
    ok('18 and it works', ed.getText() === TEXT.replace('\tstart();\n\ttwo();', '\tbegin();\n\ttwo();'), ed.getText());
    reset();
    ({ t } = await call('replace', { startContent: '\tstart();', endContent: '\ttwoo();', new_str: '\tboth();', scope: { inFunction: 'later' } }));
    ok('19 replace of a block: the end line', same() && OFFER('replace', 'endContent').test(t), t);
    await call('replace', { endContent: '\ttwo();' });
    ok('20 and it works', ed.getText() === TEXT.replace('\tstart();\n\ttwo();', '\tboth();'), ed.getText());
    reset();
    ({ t } = await call('replace', { startContent: 'two(', endContent: '}', new_str: 'x' }));
    ok('21 part of a line: one short answer, with the line to send', t.split('\n').length <= 4 && t.includes(JSON.stringify('\ttwo();')) && OFFER('replace', 'startContent').test(t) && !/NOT inside|Similarity/.test(t), t);
    await call('replace', { old_str: '\tzzz();', new_str: '\tnew();' });
    await call('replace', { old_str: '\ttwo();' });
    ok('22 the old_str retry works as before', ed.getText() === TEXT.replace('\ttwo();', '\tnew();'), ed.getText());
    reset();

    // --- replace-function-body
    const BODY = 'int later(void)\n{\n\treturn 9;\n}';
    ({ t } = await call('replace-function-body', { newBody: BODY, scope: { afterString: 'nope();' } }));
    ok('23 replace-function-body: offered', same() && OFFER('replace-function-body', 'afterString').test(t) && /newBody/.test(t), t);
    ({ t } = await call('replace-function-body', { scope: { afterString: 'return 1;' } }));
    ok('24 and it works', /return 9;/.test(ed.getText()) && !/two\(\)/.test(ed.getText()), t);

    // --- delete is left out: { filePath, inFunction } alone is a whole command there
    reset();
    ({ t } = await call('delete', { matchString: '\ttwo();', scope: { inFunction: 'latr' } }));
    ok('25 delete does not offer it', same() && !/Retry: delete\(\{ filePath, inFunction/.test(t), t);

    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false);
    const n = () => [stats.editStats.insert.retryMerges, stats.editStats.insert.retryMergeHits];
    const before = n();
    await call('insert', { new_str: '\tnew();', afterString: 'nope();' });
    await call('insert', { afterString: 'two();' });
    ok('26 it is counted', n()[0] === before[0] + 1 && n()[1] === before[1] + 1, JSON.stringify([before, n()]));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

function textRes(r) { return { r, t: textOf(r) }; }
