'use strict';
// XW22 step 4 (2026-12-24): `execute` runs a short JavaScript program in QuickJS that calls this server's tools.
// Run from the package root:   node test/execute.test.js

const path = require('path');
const { z } = require('zod');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const { runExecute } = require('../lib/execute');
  const log = [];
  let active = 0, peak = 0;
  const reply = (text, extra) => ({ content: [{ type: 'text', text }], ...extra });
  const tool = (shape, run) => ({ inputSchema: shape, run });
  const tools = {
    echo: tool({ s: z.string() }, async (a) => { log.push(a.s); return reply(a.s); }),
    json: tool({}, async () => reply('{"n":[1,2,3]}')),
    bad: tool({}, async () => reply('\u274C nope')),
    slow: tool({ ms: z.number() }, async (a) => { active++; peak = Math.max(peak, active); await sleep(a.ms); active--; log.push('slow'); return reply('done'); }),
    broken: tool({}, async () => ({ content: [null] })),
    execute: tool({}, async () => reply('nested')),
    batch: tool({}, async () => reply('nested')),
  };
  const run = (code, more) => runExecute({ code, ...more }, tools);

  let r = await run('return 1 + 2;');
  ok('1 returns the value', !r.isError && /(^|\n)3(\n|$)/.test(textOf(r)), textOf(r));

  r = await run('const a = await call("echo", { s: "hi" }); const b = await call("json"); return [a.text, a.ok, b.json.n.length];');
  ok('2 call() gives text, ok and parsed json', /\["hi",true,3\]/.test(textOf(r)) && r.calls === 2, textOf(r));

  r = await run('for (const s of ["a","b","c"]) { const x = await call("echo", { s }); if (x.text === "b") log("found", x.text); } return "end";');
  ok('3 log() lines are returned, other results are not', /found b/.test(textOf(r)) && !/\bc\b/.test(textOf(r)), textOf(r));

  log.length = 0;
  r = await run('await call("echo", { s: "first" }); await call("bad"); await call("echo", { s: "never" });');
  ok('4 a failed call stops the script and says what ran', r.isError && /nope/.test(textOf(r)) && /echo, bad/.test(textOf(r)) && log.join() === 'first', textOf(r));

  r = await run('const x = await tryCall("bad"); return x.ok;');
  ok('5 tryCall() returns ok:false', !r.isError && /false/.test(textOf(r)), textOf(r));

  for (const [t, re] of [['execute', /cannot be run/], ['batch', /cannot be run/], ['missing', /No enabled tool/], ['constructor', /No enabled tool/]]) {
    r = await run('await call(' + JSON.stringify(t) + ');');
    ok('6 refuses ' + t, r.isError && re.test(textOf(r)), textOf(r));
  }

  r = await run('await call("echo", { s: 5 });');
  ok('7 arguments are checked against the tool schema', r.isError && /Invalid arguments for echo/.test(textOf(r)), textOf(r));

  r = await run('return [typeof require, typeof process, typeof fetch, typeof module, typeof window, typeof atom];');
  ok('8 no access to the host', (textOf(r).match(/undefined/g) || []).length === 6, textOf(r));
  r = await run('return call.constructor("return typeof process")();');
  ok('8b the Function constructor stays inside the sandbox', /undefined/.test(textOf(r)), textOf(r));

  r = await run('while (true) {}', { timeoutMs: 300 });
  ok('9 an endless loop is stopped', r.isError && /timed out/.test(textOf(r)), textOf(r));

  r = await run('await call("slow", { ms: 800 }); await call("echo", { s: "late" });', { timeoutMs: 200 });
  ok('10 a slow tool times out the script', r.isError && /timed out/.test(textOf(r)) && /still running/.test(textOf(r)), textOf(r));
  log.length = 0;
  await sleep(900);
  ok('10b no further calls start after the timeout', !log.includes('late'), log.join());

  r = await run('for (let i = 0; i < 10; i++) await call("echo", { s: "x" });', { maxToolCalls: 3 });
  ok('11 the call limit holds', r.isError && r.calls === 3 && /limit of 3/.test(textOf(r)), textOf(r));

  r = await run('return "y".repeat(100000);', { maxOutputChars: 500 });
  ok('12 output is capped', textOf(r).length < 800 && /truncated/.test(textOf(r)), textOf(r).length);

  peak = 0;
  r = await run('await Promise.all([1,2,3].map(() => call("slow", { ms: 30 }))); return "ok";');
  ok('13 parallel calls run one at a time', peak === 1 && r.calls === 3, peak + ' ' + textOf(r));

  log.length = 0;
  r = await run('call("slow", { ms: 50 }); return "returned";');
  ok('14 an unawaited call finishes before the reply', log.includes('slow') && !r.isError, textOf(r));

  r = await run('const = ;');
  ok('15 a syntax error is reported', r.isError && /SyntaxError/.test(textOf(r)), textOf(r));
  r = await run('return 7;');
  ok('16 still works afterwards', /7/.test(textOf(r)), textOf(r));

  r = await run('await call("broken"); return "no";', { timeoutMs: 2000 });
  ok('16b an internal error is reported at once, not as a timeout', r.isError && /broken/.test(textOf(r)) && !/timed out/.test(textOf(r)), textOf(r));

  // cancel: the client's abort signal stops the script, and no further call starts
  const cancelAfter = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
  log.length = 0;
  // 500 ms: on a busy computer the script needs more than 50 ms to get to its first call
  r = await runExecute({ code: 'await call("slow", { ms: 1200 }); await call("echo", { s: "after" });' }, tools, { signal: cancelAfter(500) });
  ok('18 a cancel stops the script', r.isError && r.cancelled === true && /cancelled/.test(textOf(r)) && /still running/.test(textOf(r)), textOf(r));
  await sleep(1000);
  ok('18b no further calls start after a cancel', !log.includes('after'), log.join());

  const gone = new AbortController();
  gone.abort();
  log.length = 0;
  r = await runExecute({ code: 'await call("echo", { s: "x" });' }, tools, { signal: gone.signal });
  ok('18c an already cancelled request runs nothing', r.cancelled === true && r.calls === 0 && !log.length, textOf(r));

  r = await runExecute({ code: 'for (let i = 0; i < 200; i++) await call("echo", { s: "x" });', maxToolCalls: 200 }, tools, { signal: cancelAfter(0) });
  ok('18d a cancel gets through a run of instant calls', r.cancelled === true && r.calls < 200, r.calls + ' ' + textOf(r).slice(0, 200));

  r = await run('call("bad"); return "x";');
  ok('19 a failed call that nobody awaited is reported with its message', /bad: .*nope/.test(textOf(r)), textOf(r));
  r = await run('await call("bad");');
  ok('19b a failure already in the error is not repeated', (textOf(r).match(/nope/g) || []).length === 1, textOf(r));

  // through the real registration: the tool exists, edits go through the normal handlers
  const h = createHarness();
  try {
    const file = path.join(h.root, 'a.js');
    h.openEditor(file, 'function f() {\n  return 1;\n}\n');
    const code = 'const r = await call("replace", { filePath: ' + JSON.stringify(file) + ', old_str: "  return 1;", new_str: "  return 2;" }); return r.ok;';
    r = await h.callTool('execute', { code });
    ok('17 execute is registered and can edit', /true/.test(textOf(r)) && /return 2/.test(h.openEditor(file).getText()), textOf(r));
    r = await h.callTool('execute', { code: 'return 1;' }, null, { signal: gone.signal });
    ok('20 the registered tool receives the cancel signal', r.cancelled === true, textOf(r));
  } finally {
    h.close();
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
