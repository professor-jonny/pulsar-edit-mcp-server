'use strict';
// XW19: a note keeps its id when a delete shifts the indexes (2026-12-24).
// Run from the package root:   node test/session-notes-id.test.js

const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const { createHarness } = require('./harness');
  const h = createHarness();
  const project = path.basename(h.root);
  const notes = async (args) => (await h.callTool('session-notes', args)).content.map(c => c.text).join('\n');
  const idOf = (text, title) => ((text.split('## ' + title)[1] || '').match(/\[id ([0-9a-f]{8})\]/) || [])[1];
  const wait = () => new Promise(r => setTimeout(r, 5));
  try {
    for (const t of ['One', 'Two', 'Three']) { await notes({ action: 'write', project, note: t + '\nbody of ' + t }); await wait(); }
    let all = await notes({ action: 'read', project });
    const id = idOf(all, 'Three');
    ok('1 every note shows an id, all different', !!id && new Set([idOf(all, 'One'), idOf(all, 'Two'), id]).size === 3, all);

    await notes({ action: 'delete', project, index: 0 });
    let t = await notes({ action: 'read', project, id });
    ok('2 the id still finds the note after a delete', /body of Three/.test(t) && !/body of Two/.test(t) && /\[note 1\]/.test(t), t);

    await notes({ action: 'append', project, id, note: 'more' });
    await notes({ action: 'edit', project, id, note: 'Renamed\nnew body' });
    all = await notes({ action: 'read', project });
    ok('3 edit by id changes that note and keeps the id', !!id && idOf(all, 'Renamed') === id && /body of Two/.test(all), all);

    t = await notes({ action: 'delete', project, id: 'ffffffff' });
    ok('4 an unknown id is refused', /no note with id/.test(t), t);
    t = await notes({ action: 'delete', project, id, index: 0 });
    ok('5 index and id that disagree are refused', /not the same note/.test(t), t);

    await notes({ action: 'delete', project, id });
    all = await notes({ action: 'read', project });
    ok('6 delete by id removes that note only', !/Renamed/.test(all) && /body of Two/.test(all), all);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
