'use strict';
// 2026-12-23: every new MCP session reloads mcp-registration.js (and calls its deactivate first). Jobs must survive that.
{
  const src = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', 'lib', f), 'utf8');
  const bad = [];
  if (!require('../lib/command-jobs').sharedStore) bad.push('command-jobs.js exports no sharedStore');
  if (!/const commandJobs = sharedStore;/.test(src('mcp-registration.js'))) bad.push('registration does not use sharedStore');
  if (/commandJobs\.killAll/.test(src('mcp-registration.js'))) bad.push('registration deactivate still kills jobs');
  if (!/sharedStore\.killAll\(\)/.test(src('pulsar-edit-mcp-server.js'))) bad.push('package deactivate does not kill jobs');
  if (bad.length) { bad.forEach(b => console.log('FAIL ' + b)); process.exit(1); }
  console.log('PASS jobs outlive a module reload');
}
// XW7 (2026-12-23): background mode for run-command.
//
// A full build takes about as long as the tool call may last, so run-command can now start a command, return a job id
// at once, and let command-status poll for output and the exit code. The job bookkeeping is lib/command-jobs.js.
//
// These tests start real node processes (no shell), so they also prove that kill and timeout end a child.
//
// Run from the package root:   node test/command-jobs.test.js
// Plain Node, no Pulsar needed.

const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
function check(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && detail ? '\n       ' + detail : ''));
}
const J = (x) => JSON.stringify(x);

let mod = null;
try { mod = require('../lib/command-jobs'); } catch (e) { check('0 lib/command-jobs.js loads', false, e.message); }
const { createJobStore, reloadChanged } = mod || {};

const node = (script, extra) => Object.assign({ command: 'node -e', file: process.execPath, args: ['-e', script], cwd: __dirname, timeout: 20000 }, extra || {});
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (_) { return false; } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  check('1a both helpers are exported', typeof createJobStore === 'function' && typeof reloadChanged === 'function');

  if (typeof createJobStore === 'function') {
    // 2. start returns at once; status reports the output and the exit code
    const store = createJobStore();
    const seen = [];
    let closed = null;
    const t0 = Date.now();
    const a = store.start(node("setTimeout(()=>{process.stdout.write('out1');process.stderr.write('err1');process.exit(3)},400)",
      { onData: (stream, text) => seen.push(stream + ':' + text), onClose: (j) => { closed = j; } }));
    check('2a start returns a job id before the command ends', a.ok === true && typeof a.jobId === 'string' && Date.now() - t0 < 350, J(a));
    const early = await store.status(a.jobId);
    check('2b a status with no wait says running, with no exit code', early.state === 'running' && early.exitCode === null, J(early));
    const done = await store.status(a.jobId, { wait: 10000 });
    check('2c a status with wait returns when the command ends', done.state === 'finished' && done.exitCode === 3, J(done));
    check('2d stdout and stderr are kept apart', done.stdout === 'out1' && done.stderr === 'err1', J(done));
    check('2e onData saw both streams', seen.includes('stdout:out1') && seen.includes('stderr:err1'), J(seen));
    check('2f onClose got the finished job', !!closed && closed.jobId === a.jobId && closed.exitCode === 3 && closed.state === 'finished', J(closed));
    const again = await store.status(a.jobId);
    check('2g output already reported is not repeated', again.stdout === '' && again.stderr === '' && again.exitCode === 3, J(again));
    const all = await store.status(a.jobId, { all: true });
    check('2h all:true returns the kept output again', all.stdout === 'out1' && all.stderr === 'err1', J(all));

    // 3. stdin is closed, so a command that reads it cannot hang the job
    const b = store.start(node("process.stdin.on('data',()=>{});process.stdin.on('end',()=>process.stdout.write('eof'))"));
    const bd = await store.status(b.jobId, { wait: 10000 });
    check('3a a command that reads stdin gets end of file', bd.state === 'finished' && bd.stdout === 'eof', J(bd));

    // 4. kill
    const c = store.start(node('setInterval(()=>{},1000)'));
    check('4a kill reports true for a running job', store.kill(c.jobId) === true);
    const cd = await store.status(c.jobId, { wait: 10000 });
    check('4b a killed job says killed, exit code -1', cd.state === 'killed' && cd.exitCode === -1, J(cd));
    await sleep(200);
    check('4c the process is gone', !alive(c.pid), String(c.pid));
    check('4d kill reports false for a job that has ended', store.kill(c.jobId) === false);

    // 5. timeout
    const d = store.start(node('setInterval(()=>{},1000)', { timeout: 300 }));
    const dd = await store.status(d.jobId, { wait: 10000 });
    check('5a a job past its timeout says timedOut, exit code -1', dd.state === 'timedOut' && dd.exitCode === -1, J(dd));

    // 6. unknown ids and the list
    check('6a an unknown job id gives null', (await store.status('job-nope')) === null);
    check('6b kill on an unknown id gives false', store.kill('job-nope') === false);
    const listed = store.list();
    check('6c list names every kept job with its state', listed.length === 4 && listed.every(j => j.jobId && j.command && j.state), J(listed));
    const wordy = createJobStore();
    const long = wordy.start(node('', { command: 'first line\nsecond ' + 'x'.repeat(3000) }));
    const inList = wordy.list()[0].command;
    check('6d the list shows a long command in one short line', inList.startsWith('first line second') && inList.length <= 125 && !inList.includes('\n'), inList.slice(0, 200));
    check('6e the status of one job keeps the whole command', (await wordy.status(long.jobId, { wait: 10000 })).command.length > 3000);

    // 7. a command that cannot be started
    const e = store.start({ command: 'nope', file: path.join(__dirname, 'no-such-program'), args: [], cwd: __dirname, timeout: 5000 });
    const ed = await store.status(e.jobId, { wait: 10000 });
    check('7a a spawn failure says error and names it', ed.state === 'error' && ed.exitCode === -1 && /ENOENT/.test(ed.stderr), J(ed));

    // 8. limits
    const small = createJobStore({ maxOutput: 10 });
    const f = small.start(node("process.stdout.write('0123456789abcdefghij')"));
    const fd = await small.status(f.jobId, { wait: 10000 });
    check('8a only the last maxOutput characters are kept, and the reply says so', fd.stdout === 'abcdefghij' && fd.truncated === true, J(fd));
    const one = createJobStore({ maxRunning: 1 });
    const g = one.start(node('setInterval(()=>{},1000)'));
    const h = one.start(node('0'));
    check('8b a start over the running limit is refused, not queued', h.ok === false && /running/.test(h.error), J(h));
    one.killAll();
    const gd = await one.status(g.jobId, { wait: 10000 });
    check('8c killAll ends every running job', gd.state === 'killed', J(gd));
    const keep = createJobStore({ maxKept: 2 });
    const ids = [];
    for (let i = 0; i < 4; i++) { const r = keep.start(node('0')); ids.push(r.jobId); await keep.status(r.jobId, { wait: 10000 }); }
    check('8d old finished jobs are dropped, the newest stay', keep.list().length === 2 && (await keep.status(ids[0])) === null && (await keep.status(ids[3])) !== null, J(keep.list()));
  }

  if (typeof reloadChanged === 'function') {
    // 9. after a background job: reload changed files, never over unsaved edits
    const ed = (p, modified) => { const calls = []; return { calls, getPath: () => p, isModified: () => modified, getBuffer: () => ({ setTextViaDiff: (t) => calls.push(t) }) }; };
    const changed = ed('a', false), same = ed('b', false), dirty = ed('c', true);
    const io = { statSync: (p) => ({ mtimeMs: p === 'b' ? 1 : 2 }), readFileSync: (p) => 'new-' + p };
    const got = await reloadChanged([changed, same, dirty], { a: 1, b: 1, c: 1 }, io);
    check('9a a changed, unmodified file is reloaded', J(got) === J(['a']) && J(changed.calls) === J(['new-a']), J(got));
    check('9b an unchanged file is left alone', same.calls.length === 0);
    check('9c a buffer with unsaved edits is never overwritten', dirty.calls.length === 0);
  }

  // 10. wiring in lib/mcp-registration.js
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'mcp-registration.js'), 'utf8');
  check('10a run-command accepts background', /background:\s*z\.boolean\(\)\.optional\(\)/.test(src));
  check('10b command-status is registered', /name:\s*'command-status'/.test(src));
  const approve = src.indexOf('if (DESTRUCTIVE_RE.test(command))');
  const startAt = src.indexOf('commandJobs.start(');
  check('10c a background job starts only after the destructive-command approval', approve > -1 && startAt > approve, J({ approve, startAt }));
  check('10d closing the package kills running jobs', /sharedStore\.killAll\(\)/.test(fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8')));
  const stats = fs.readFileSync(path.join(__dirname, '..', 'lib', 'edit-stats.js'), 'utf8');
  const panel = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
  check('10e command_status is in the stats schema, the registry and the panel', /command_status:\s*\{/.test(stats) && /key:\s*'command_status'/.test(stats) && /'command_status'/.test(panel));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
