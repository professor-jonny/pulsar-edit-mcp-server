'use strict';
// compiler-check.js (2026-12-25) - syntax check of one C/C++ file with gcc, clang or cl, for get-compiler-diagnostics and
// verify-file. Moved out of mcp-registration.js. Plain Node, no Atom dependency.
const childProcess = require('child_process');

const IS_WINDOWS = process.platform === 'win32';

async function findCompiler() {
  const candidates = IS_WINDOWS ? ['gcc', 'clang', 'cl'] : process.platform === 'darwin' ? ['clang', 'gcc', 'cc'] : ['gcc', 'clang', 'cc'];
  for (const exe of candidates) {
    const probe = IS_WINDOWS ? `where ${exe}` : `which ${exe}`;
    const found = await new Promise((resolve) => {
      childProcess.exec(probe, { timeout: 3000, windowsHide: true }, (err) => resolve(!err));
    });
    if (found) return exe;
  }
  return null;
}

function buildCmd(compiler, filePath, includeDirs, options) {
  const cl = compiler === 'cl';
  const includes = includeDirs.map((dir) => `${cl ? '/I' : '-I'}"${dir}"`).join(' ');
  return `${compiler} ${cl ? '/Zs /W3' : '-fsyntax-only -Wall -Wextra'} ${includes} ${options} "${filePath}"`;
}

// "fatal error" (a missing header) counts as an error. It used to be skipped, so a file that does not compile gave 0 errors.
const gccRe  = /^(.+?):(\d+):(\d+):\s*(?:fatal )?(error|warning|note):\s*(.+)$/;
const msvcRe = /^(.+?)\((\d+)\)\s*:\s*(?:fatal )?(error|warning)\s+\w+:\s*(.+)$/;

function parseLine(line, compiler) {
  const m = (compiler === 'cl' ? msvcRe : gccRe).exec(line);
  if (!m) return null;
  return compiler === 'cl'
    ? { severity: m[3], file: m[1], line: parseInt(m[2], 10), col: 0, message: m[4], source: 'cl' }
    : { severity: m[4], file: m[1], line: parseInt(m[2], 10), col: parseInt(m[3], 10), message: m[5], source: compiler };
}

// The messages for one file. A run that failed without a message we understand gives one error that says so, never an empty list.
function compileFile(compiler, filePath, { includeDirs = [], options = '', cwd = null, timeout = 15000 } = {}) {
  const shell = IS_WINDOWS ? 'powershell.exe' : '/bin/sh';
  return new Promise((resolve) => {
    childProcess.exec(buildCmd(compiler, filePath, includeDirs, options), { cwd, timeout, maxBuffer: 1024 * 1024, shell, windowsHide: true }, (err, stdout, stderr) => {
      const output = (stdout + '\n' + stderr).split(/\r?\n/);
      const found = output.map((l) => parseLine(l, compiler)).filter(Boolean);
      if (err && !found.some((m) => m.severity === 'error')) {
        const first = output.find((l) => l.trim()) || err.message;
        const why = err.killed ? `stopped after ${timeout / 1000} s` : `failed: ${first.trim().slice(0, 200)}`;
        found.push({ severity: 'error', file: filePath, line: 0, col: 0, message: `${compiler} ${why}`, source: compiler });
      }
      resolve(found);
    });
  });
}

// Several files, one after another, until the deadline or a cancel. -> { results, checked, stopped }
async function compileMany(files, compileOne, { deadline, signal, now = Date.now } = {}) {
  const results = [];
  let checked = 0;
  for (const file of files) {
    if (now() > deadline || (signal && signal.aborted)) break;
    results.push(...await compileOne(file));
    checked++;
  }
  return { results, checked, stopped: checked < files.length };
}

module.exports = { findCompiler, buildCmd, parseLine, compileFile, compileMany };
