'use strict';
// TODO G8 tier 3 (2026-12-24): named procedures, run from the chat panel with no model.
// Run from the package root:   node test/procedures.test.js

const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const P = require('../lib/procedures');

  // a fake tool: "exit N" sets exitCode, "flaky" fails the first time only
  const calls = [];
  let flaky = 0;
  const callTool = async (name, args) => {
    calls.push(args.msg);
    let exitCode = 0;
    const m = /^exit (\d+)$/.exec(args.msg);
    if (m) exitCode = Number(m[1]);
    if (args.msg === 'flaky') exitCode = flaky++ ? 0 : 1;
    return { content: [{ type: 'text', text: args.msg }], exitCode };
  };
  const step = (msg, more) => Object.assign({ tool: 'echo', args: { msg } }, more);
  const run = async (steps, vars) => {
    calls.length = 0;
    const lines = [];
    const r = await P.runProcedure({ steps }, { callTool, vars, log: (s) => lines.push(s) });
    return { r, log: lines.join('\n') };
  };
  const zero = { exitCode: 0 };

  let t = await run([step('exit 1', { assert: zero, on_fail: 'abort' }), step('after')]);
  ok('1 assert is checked and on_fail abort stops the procedure', t.r.failed === 1 && t.r.aborted === true && calls.join() === 'exit 1' && /aborted/.test(t.log), t.log);

  t = await run([step('exit 1', { assert: zero, on_fail: 'continue' }), step('after')]);
  ok('2 on_fail continue carries on', t.r.failed === 1 && t.r.passed === 1 && !t.r.aborted, t.log);

  t = await run([step('flaky', { assert: zero, on_fail: 'retry' })]);
  ok('3 on_fail retry runs the step once more and counts the final result', t.r.passed === 1 && t.r.failed === 0 && calls.length === 2 && /retry/.test(t.log), t.log);

  t = await run([step('exit 2', { assert: zero, on_fail: 'retry' }), step('after')]);
  ok('4 a step that keeps failing is retried once only, then counted once', t.r.failed === 1 && calls.join() === 'exit 2,exit 2,after', calls.join());

  t = await run([step('x', { on_fail: 'explode', assert: { contains: 'nope' } })]);
  ok('5 an unknown on_fail is reported', t.r.failed === 1 && /unknown on_fail/.test(t.log), t.log);

  t = await run([step('exit 3'), step('saw {{exitCode}}', { if: '{{exitCode}} == 3' }), step('no', { if: '{{exitCode}} != 0' })]);
  ok('6 {{exitCode}} is the last reply\'s, usable in if with == and !=', calls.join() === 'exit 3,saw 3' && t.r.skipped === 1, calls.join() + '\n' + t.log);

  t = await run([step('x', { if: '{{nothing}} == 0' })]);
  ok('7 a condition with no value fails instead of being skipped', t.r.failed === 1 && t.r.skipped === 0, t.log);

  // invocation text
  const i = P.parseInvocation('  @// post-edit-verify file=lib/a.js ');
  ok('8 @//name var=value is read', i && i.name === 'post-edit-verify' && i.vars.file === 'lib/a.js', JSON.stringify(i));
  ok('9 other chat text is not an invocation', P.parseInvocation('please run @//post-edit-verify') === null && P.parseInvocation('hello') === null && P.parseInvocation('@//a some words') === null);

  // chat panel entry point
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'procs-'));
  fs.mkdirSync(path.join(root, 'procedures'));
  fs.writeFileSync(path.join(root, 'procedures', 'hello.proc.json'), JSON.stringify({ description: 'says hi', vars: { who: 'world' }, steps: [step('hi {{who}}')] }));
  fs.writeFileSync(path.join(root, 'procedures', 'broken.proc.json'), '{ not json');
  const shown = [];
  const panel = {
    mcpClient: { callTool: async ({ name, arguments: a }) => callTool(name, a) },
    appendOutput: (text) => shown.push(text),
    showError: (text) => shown.push('ERROR ' + text),
  };
  const fromChat = async (text) => {
    calls.length = 0; shown.length = 0;
    const p = P.runFromChat(panel, text, root);
    if (p) await p;
    return { handled: !!p, shown: shown.join('\n') };
  };

  let c = await fromChat('@//hello who=PJ');
  ok('10 the panel runs the procedure and shows each step', c.handled && calls.join() === 'hi PJ' && /ok +1 echo/.test(c.shown) && /1 passed/.test(c.shown), c.shown);
  c = await fromChat('what is in this file?');
  ok('11 ordinary text is left for the model', !c.handled && !c.shown, c.shown);
  c = await fromChat('@//nosuch');
  ok('12 an unknown name is an error, not a message to the model', c.handled && /ERROR.*nosuch/.test(c.shown) && calls.length === 0, c.shown);
  c = await fromChat('@//broken');
  ok('13 a procedure that does not parse is reported', c.handled && /ERROR.*broken/.test(c.shown), c.shown);
  panel.mcpClient = null;
  c = await fromChat('@//hello');
  ok('14 without the server connection it says so', c.handled && /ERROR.*connected/.test(c.shown), c.shown);

  const list = P.listProcedures(root);
  ok('15 procedures are listed for the picker', list.map(p => p.name).join() === 'broken,hello' && list[1].description === 'says hi', JSON.stringify(list));
  fs.rmSync(root, { recursive: true, force: true });

  const shipped = P.listProcedures(path.join(__dirname, '..'));
  ok('16 the shipped example is listed', shipped.some(p => p.name === 'post-edit-verify'), JSON.stringify(shipped));
  const panelSrc = fs.readFileSync(path.join(__dirname, '..', 'lib', 'chat-panel.js'), 'utf8');
  ok('17 the panel tries a procedure before asking for an API key', panelSrc.indexOf('runFromChat(') > -1 && panelSrc.indexOf('runFromChat(') < panelSrc.indexOf('if (server.needsKey) {\n      this.showError'));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
