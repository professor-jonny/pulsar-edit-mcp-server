'use strict';
// command-jobs.js - background commands for run-command (XW7, 2026-12-23).
//
// start() spawns a command and returns a job id at once; status() reports the output produced since the last status
// call and, once the command has ended, the exit code; kill() and killAll() end running jobs. Jobs live in memory, so
// a Pulsar restart forgets them (deactivate() kills them first). Plain Node, no Atom dependency.

const childProcess = require('child_process');

const IS_WINDOWS = process.platform === 'win32';

// proc.kill() ends only the shell; a compiler or make started by it would keep running (and keep the pipes open).
// since: when the command was started (ms), needed on Windows to find a child that taskkill missed (H18).
function killTree(proc, since) {
  const fallback = () => { try { proc.kill(); } catch (_) {} };
  if (!proc.pid) return fallback();
  if (IS_WINDOWS) {
    const k = childProcess.spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    k.on('error', fallback);
    k.on('close', (code) => { if (code !== 0) fallback(); if (since) killOrphans(proc.pid, since); });
  } else {
    try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) { fallback(); }
  }
}

// H18 (2026-12-25): taskkill lists the tree and then ends it, so a child that the shell is just creating is missed and
// runs on (4 of 60 kills timed to hit that moment). Its parent id still names the ended shell. Windows reuses ids, so
// only a process created after `since` counts. Resolves when done; it never fails.
function killOrphans(pid, since) {
  const script = `Get-CimInstance Win32_Process -Filter 'ParentProcessId=${Number(pid)}' | ` +
    `Where-Object { ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() -ge ${Number(since)} } | ` +
    'ForEach-Object { taskkill /pid $_.ProcessId /T /F }';
  return new Promise((resolve) => {
    const p = childProcess.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: 'ignore' });
    p.on('error', () => resolve());
    p.on('close', () => resolve());
  });
}

function createJobStore({ maxOutput = 100000, maxRunning = 8, maxKept = 20 } = {}) {
  const jobs = new Map();
  let counter = 0;

  const newStream = () => ({ text: '', dropped: 0, read: 0 }); // read counts from the very first character
  const append = (s, chunk) => {
    s.text += chunk;
    const over = s.text.length - maxOutput;
    if (over > 0) { s.text = s.text.slice(over); s.dropped += over; }
  };
  const take = (s, all) => {
    const from = all ? 0 : Math.max(0, s.read - s.dropped);
    const lost = all ? s.dropped > 0 : s.read < s.dropped;
    const text = s.text.slice(from);
    s.read = s.dropped + s.text.length;
    return { text, lost };
  };

  const summary = (job) => ({
    jobId: job.jobId, command: job.command, state: job.state, exitCode: job.exitCode,
    elapsedMs: (job.endedAt || Date.now()) - job.startedAt,
  });

  function prune() {
    for (const [id, job] of jobs) {
      if (jobs.size <= maxKept) break;
      if (job.state !== 'running') jobs.delete(id);
    }
  }

  function start({ command, file, args, cwd, timeout, onData, onClose }) {
    const running = [...jobs.values()].filter(j => j.state === 'running').length;
    if (running >= maxRunning) return { ok: false, error: `${running} background jobs are already running; wait for one or kill it (command-status).` };

    const jobId = `job-${Date.now().toString(36)}-${++counter}`;
    const job = { jobId, command, state: 'running', exitCode: null, startedAt: Date.now(), endedAt: null,
      stdout: newStream(), stderr: newStream(), stopped: null, proc: null, done: null };
    let resolveDone;
    job.done = new Promise((r) => { resolveDone = r; });
    jobs.set(jobId, job);

    let timer = null;
    const finish = (state, exitCode) => {
      if (job.state !== 'running') return;
      clearTimeout(timer);
      job.state = state;
      job.exitCode = exitCode;
      job.endedAt = Date.now();
      // A failing callback (panel closed, editor gone) must not leave the job unfinished.
      try { if (onClose) onClose(summary(job)); } catch (_) {}
      resolveDone();
      prune();
    };
    const collect = (name) => (chunk) => {
      const text = String(chunk); // already text: see setEncoding below
      append(job[name], text);
      try { if (onData) onData(name, text); } catch (_) {}
    };

    try {
      job.proc = childProcess.spawn(file, args, { cwd, shell: false, windowsHide: true, detached: !IS_WINDOWS });
    } catch (err) {
      append(job.stderr, err.message);
      finish('error', -1);
      return { ok: true, jobId };
    }
    const proc = job.proc;
    for (const s of [proc.stdout, proc.stderr]) if (s.setEncoding) s.setEncoding('utf8'); // keeps a character split over two chunks whole
    proc.stdout.on('data', collect('stdout'));
    proc.stderr.on('data', collect('stderr'));
    proc.on('error', (err) => { append(job.stderr, err.message); finish('error', -1); });
    proc.on('close', (code) => finish(job.stopped || 'finished', job.stopped ? -1 : (code ?? -1)));
    // Nobody can type into a background job, so a prompt gets end of file instead of hanging until the timeout.
    if (proc.stdin) { proc.stdin.on('error', () => {}); proc.stdin.end(); }
    timer = setTimeout(() => { job.stopped = 'timedOut'; killTree(proc, job.startedAt); }, timeout);
    return { ok: true, jobId, pid: proc.pid };
  }

  async function status(jobId, { wait = 0, all = false } = {}) {
    const job = jobs.get(jobId);
    if (!job) return null;
    if (wait > 0 && job.state === 'running') {
      let t;
      await Promise.race([job.done, new Promise((r) => { t = setTimeout(r, wait); })]);
      clearTimeout(t);
    }
    const out = take(job.stdout, all);
    const err = take(job.stderr, all);
    const result = { ...summary(job), stdout: out.text, stderr: err.text };
    if (out.lost || err.lost) result.truncated = true;
    return result;
  }

  function kill(jobId) {
    const job = jobs.get(jobId);
    if (!job || job.state !== 'running' || !job.proc) return false;
    job.stopped = 'killed';
    killTree(job.proc, job.startedAt);
    return true;
  }

  function killAll() {
    for (const id of jobs.keys()) kill(id);
  }

  // One short line per command: a script of several KB would otherwise be repeated for every job in the list.
  const oneLine = (s) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > 120 ? t.slice(0, 120) + '...' : t; };
  const list = () => [...jobs.values()].map((job) => ({ ...summary(job), command: oneLine(job.command) }));

  // H19: a reload gives the jobs to the store of the new code. A job object keeps its shape: status(), kill() and list()
  // of newer code work on it, while its own output handlers stay the old ones until it ends.
  const contents = () => ({ jobs: [...jobs], counter });
  function adopt(other) {
    const from = other.contents();
    for (const [id, job] of from.jobs) jobs.set(id, job);
    counter = Math.max(counter, from.counter);
  }

  return { start, status, kill, killAll, list, contents, adopt };
}

const { refreshTab } = require('./tab-sync');

// After a background job ends: bring open editors up to date with files the command changed. A buffer with unsaved
// edits is never touched (the user may have typed while the job ran).
async function reloadChanged(editors, mtimeBefore, io) {
  const reloaded = [];
  for (const ed of editors) {
    const fp = ed.getPath();
    if (!fp || ed.isModified()) continue;
    try {
      if (io.statSync(fp).mtimeMs === mtimeBefore[fp]) continue;
      await refreshTab(ed, io);
      reloaded.push(fp);
    } catch (_) { /* deleted or unreadable: leave the buffer as it is */ }
  }
  return reloaded;
}

// One store for the whole window; a reload hands it over.
const sharedStore = createJobStore();
const takeOver = (old) => sharedStore.adopt(old.sharedStore);

module.exports = { createJobStore, sharedStore, reloadChanged, killTree, killOrphans, takeOver };
