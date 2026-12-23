'use strict';
// job-window.js - run-command window:true (2026-12-24): show one background job in its own console window.
//
// The job belongs to the Pulsar window, so its output is written to a log file in the temp folder and a
// PowerShell console follows that file. The console only reads: closing it does not stop the job. It stays
// open after the job ends, until the user closes it. Windows only. Plain Node, no Atom dependency.

const fs = require('fs');
const os = require('os');
const path = require('path');
const childProcess = require('child_process');

let counter = 0;

const psQuote = (s) => "'" + String(s).replace(/'/g, "''") + "'";

function openJobWindow({ command, dir = os.tmpdir(), spawn = childProcess.spawn, platform = process.platform }) {
  if (platform !== 'win32') return { ok: false, error: 'window:true is only supported on Windows' };
  const logPath = path.join(dir, `mcp-job-${Date.now().toString(36)}-${process.pid}-${++counter}.log`);
  try {
    fs.writeFileSync(logPath, `$ ${command}\n`, 'utf8');
    // Only the log path goes on the command line, never the job's command, so nothing needs cmd escaping.
    const script = `$host.UI.RawUI.WindowTitle = 'MCP job output'; Get-Content -LiteralPath ${psQuote(logPath)} -Wait -Encoding UTF8`;
    // `start` gives the console its own window; its first quoted argument is that window's title.
    const proc = spawn('cmd.exe', ['/d', '/c', 'start', 'MCP job output', 'powershell.exe', '-NoLogo', '-NoProfile', '-Command', script],
      { windowsHide: true, stdio: 'ignore' });
    proc.on('error', () => {});
    proc.unref();
  } catch (err) {
    return { ok: false, error: `could not open the window: ${err.message}` };
  }
  return { ok: true, logPath, write(text) { try { fs.appendFileSync(logPath, text, 'utf8'); } catch (_) {} } };
}

module.exports = { openJobWindow };
