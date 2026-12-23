'use strict';
// TODO G1 (2026-12-23): a git snapshot before run-command that leaves the index, branch and working tree alone.
// Run from the package root:   node test/git-checkpoint.test.js
// Uses real git in temporary repositories under the OS temp folder, removed afterwards.

const fs   = require('fs');
const os   = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const { findGit, snapshot } = require('../lib/git-checkpoint');
  const git = findGit();
  ok('0 git is found', !!git, String(git));
  if (!git) return;

  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-gitcp-'));
  const run = (cwd, ...args) => execFileSync(git, ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const put = (cwd, f, text) => { fs.mkdirSync(path.dirname(path.join(cwd, f)), { recursive: true }); fs.writeFileSync(path.join(cwd, f), text); };
  try {
    const plain = path.join(base, 'plain'); fs.mkdirSync(plain);
    ok('1 no repository: null, no error', (await snapshot(plain)) === null);

    const repo = path.join(base, 'repo'); fs.mkdirSync(repo); run(repo, 'init', '-q');
    put(repo, 'a.txt', 'one\n'); put(repo, '.gitignore', 'secret.txt\n');
    run(repo, 'add', '-A'); run(repo, 'commit', '-qm', 'init');
    put(repo, 'a.txt', 'staged\n'); run(repo, 'add', 'a.txt');
    put(repo, 'a.txt', 'working\n'); put(repo, 'sub/new.txt', 'untracked\n'); put(repo, 'secret.txt', 'x\n');
    const state = () => [run(repo, 'status', '--porcelain'), run(repo, 'diff', '--cached'), run(repo, 'rev-parse', 'HEAD'), run(repo, 'branch', '--show-current')].join('|');
    const before = state();

    const first = await snapshot(path.join(repo, 'sub'));
    ok('2a returns a ref under refs/mcp/checkpoints/', !!first && /^refs\/mcp\/checkpoints\/\d+/.test(first.ref || ''), JSON.stringify(first));
    ok('2b index, branch, HEAD and working tree are unchanged', state() === before, state());
    ok('2c the snapshot holds the working content', run(repo, 'show', first.ref + ':a.txt') === 'working');
    ok('2d untracked files are in it', run(repo, 'show', first.ref + ':sub/new.txt') === 'untracked');
    ok('2e ignored files are not', !run(repo, 'ls-tree', '-r', '--name-only', first.ref).includes('secret.txt'));

    const again = await snapshot(repo);
    ok('3 nothing changed: the same ref is reused', !!again && again.ref === first.ref && again.reused === true, JSON.stringify(again));

    put(repo, 'a.txt', 'damaged\n');
    run(repo, 'restore', '--source=' + first.ref, '--', 'a.txt');
    ok('4 a file can be restored from it', fs.readFileSync(path.join(repo, 'a.txt'), 'utf8') === 'working\n');

    for (let i = 0; i < 4; i++) { put(repo, 'a.txt', 'v' + i + '\n'); await snapshot(repo, { keep: 2 }); }
    const refs = run(repo, 'for-each-ref', '--format=%(refname)', 'refs/mcp/checkpoints/').split(/\r?\n/);
    ok('5 old checkpoints are pruned to `keep`', refs.length === 2 && run(repo, 'show', refs[1] + ':a.txt') === 'v3', JSON.stringify(refs));

    const empty = path.join(base, 'empty'); fs.mkdirSync(empty); run(empty, 'init', '-q'); put(empty, 'f.txt', 'f\n');
    const e = await snapshot(empty);
    ok('6 a repository with no commits works', !!e && !!e.ref && run(empty, 'show', e.ref + ':f.txt') === 'f', JSON.stringify(e));
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
})().catch((e) => { ok('test crashed', false, e && e.stack || e); }).then(() => {
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
});
