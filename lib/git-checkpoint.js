'use strict';
// G1 (2026-12-23): snapshot a repository before run-command without touching the user's index, branch or files.
// The working tree (tracked and untracked, not ignored) is added to a TEMPORARY copy of the index, written as a
// commit, and kept under refs/mcp/checkpoints/<ms>. Restore one file with: git restore --source=<ref> -- <path>

const fs   = require('fs');
const os   = require('os');
const path = require('path');
const { execFile, execFileSync } = require('child_process');

const REF_PREFIX = 'refs/mcp/checkpoints/';
let _git; // cached path

function _newest(dir, pattern, rest) {
  try {
    const num = (s) => s.split(/\D+/).filter(Boolean).map(Number);
    const cmp = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
    return fs.readdirSync(dir).filter(n => pattern.test(n)).sort(cmp).reverse().map(n => path.join(dir, n, rest));
  } catch (_) { return []; }
}

// PATH first, then the copies Windows users often have without one on PATH (GitHub Desktop, Git for Windows, Pulsar).
function findGit() {
  if (_git && (_git === 'git' || fs.existsSync(_git))) return _git;
  try { execFileSync('git', ['--version'], { stdio: 'ignore', windowsHide: true }); return (_git = 'git'); } catch (_) {}
  const local = process.env.LOCALAPPDATA || '', programs = process.env.ProgramFiles || '';
  const candidates = [
    ...(local ? _newest(path.join(local, 'GitHubDesktop'), /^app-\d/, path.join('resources', 'app', 'git', 'cmd', 'git.exe')) : []),
    ...(programs ? [path.join(programs, 'Git', 'cmd', 'git.exe'),
                    path.join(programs, 'Pulsar', 'resources', 'app.asar.unpacked', 'node_modules', 'dugite', 'git', 'cmd', 'git.exe')] : []),
  ];
  _git = candidates.find(p => fs.existsSync(p)) || null;
  return _git;
}

// Returns null when there is nothing to do (no git, not a repository), { ref, reused } on success, { error } otherwise.
// Never throws.
async function snapshot(cwd, { keep = 50, timeout = 20000 } = {}) {
  const git = findGit();
  if (!git) return null;
  const env = { ...process.env, GIT_AUTHOR_NAME: 'mcp', GIT_AUTHOR_EMAIL: 'mcp@localhost', GIT_COMMITTER_NAME: 'mcp', GIT_COMMITTER_EMAIL: 'mcp@localhost' };
  let dir = cwd;
  const run = (args, extra) => new Promise((resolve, reject) => {
    execFile(git, args, { cwd: dir, env: { ...env, ...extra }, timeout, windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
      (err, stdout, stderr) => err ? reject(new Error(String(stderr || err.message).trim())) : resolve(String(stdout).trim()));
  });

  try { dir = path.resolve(await run(['rev-parse', '--show-toplevel'])); } catch (_) { return null; }

  const tmp = path.join(os.tmpdir(), `mcp-git-index-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  try {
    const index = path.resolve(dir, await run(['rev-parse', '--git-path', 'index']));
    if (fs.existsSync(index)) {
      const st = fs.statSync(index);
      fs.copyFileSync(index, tmp);
      fs.utimesSync(tmp, st.atime, st.mtime); // git compares file times with the index time to spot same-second edits
    }
    const own = { GIT_INDEX_FILE: tmp };
    await run(['add', '-A'], own);
    const tree = await run(['write-tree'], own);

    const refs = (await run(['for-each-ref', '--sort=refname', '--format=%(refname)', REF_PREFIX])).split(/\r?\n/).filter(Boolean);
    const last = refs[refs.length - 1];
    if (last && (await run(['rev-parse', `${last}^{tree}`])) === tree) return { ref: last, reused: true };

    let parent = null;
    try { parent = await run(['rev-parse', '--verify', '-q', 'HEAD']); } catch (_) {} // no commits yet
    const commit = await run(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', 'mcp checkpoint before run-command']);
    let stamp = Date.now();
    const lastStamp = last ? Number(last.slice(REF_PREFIX.length)) : 0;
    if (stamp <= lastStamp) stamp = lastStamp + 1;
    const ref = REF_PREFIX + stamp;
    await run(['update-ref', ref, commit]);

    for (const old of refs.slice(0, Math.max(0, refs.length + 1 - keep))) await run(['update-ref', '-d', old]);
    return { ref, reused: false };
  } catch (e) {
    return { error: e.message.slice(0, 300) };
  } finally {
    try { fs.unlinkSync(tmp); } catch (_) {}
  }
}

module.exports = { findGit, snapshot, REF_PREFIX };
