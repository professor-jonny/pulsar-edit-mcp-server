'use strict';
// run-command window:true (2026-12-24): a console window that follows one background job's log file.
// Run from the package root:   node test/job-window.test.js

const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

const { openJobWindow } = require('../lib/job-window');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "job-window-'test-"));
const calls = [];
const spawn = (file, args, options) => {
  calls.push({ file, args, options });
  return { on() {}, unref() {} };
};

try {
  const w = openJobWindow({ command: 'make all', dir, spawn, platform: 'win32' });
  ok('1 it starts one console through cmd start', w.ok && calls.length === 1 && calls[0].file === 'cmd.exe' && calls[0].args.includes('start'), JSON.stringify(calls));
  const script = calls[0].args[calls[0].args.length - 1];
  ok('2 the window follows the log file', /Get-Content/.test(script) && /-Wait/.test(script) && script.includes(w.logPath.replace(/'/g, "''")), script);
  ok('3 a quote in the path is doubled, no double quote is passed', script.includes("''test-") && !script.includes('"'), script);
  ok('4 the command is not put on the command line', !calls[0].args.join(' ').includes('make all'), calls[0].args.join(' '));
  w.write('line one\n');
  w.write('line two\n');
  const log = fs.readFileSync(w.logPath, 'utf8');
  ok('5 the log starts with the command and takes output in order', log === '$ make all\nline one\nline two\n', JSON.stringify(log));

  calls.length = 0;
  const other = openJobWindow({ command: 'make', dir, spawn, platform: 'linux' });
  ok('6 not on Windows: refused with a reason, nothing started', !other.ok && /Windows/.test(other.error) && calls.length === 0, JSON.stringify(other));

  const broken = openJobWindow({ command: 'make', dir, platform: 'win32', spawn: () => { throw new Error('no shell'); } });
  ok('7 a window that cannot start is reported, not thrown', !broken.ok && /no shell/.test(broken.error), JSON.stringify(broken));

  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'mcp-registration.js'), 'utf8');
  ok('8 run-command takes window and it implies background', /window:\s*z\.boolean\(\)\.optional\(\)/.test(src) && /if \(openWindow\) background = true;/.test(src));
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
