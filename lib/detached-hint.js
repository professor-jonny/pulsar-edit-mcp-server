'use strict';
// detached-hint.js (2026-12-25) - a command that starts a program outside run-command (through WMI, or Start-Process for a
// console program) opens a black window on the user's screen that no setting of ours can hide. The command still runs; the
// reply says how to do it without a window. Pure.

const WMI = /\b(Invoke-CimMethod|Invoke-WmiMethod|icim|iwmi|wmic|\[wmiclass\])/i;
const CREATE = /Win32_Process\b[\s\S]*\bCreate\b|\bprocess\s+call\s+create\b/i;
const CONSOLE = /(\.(bat|cmd|ps1)\b|\b(cmd|powershell|pwsh|python|py|node|java|gradlew|make|bash|wsl)(\.exe)?\b)/i;
const HIDDEN = /-(WindowStyle\s+['"]?Hidden|w\s+hidden|NoNewWindow|nnw)\b/i;

function detachedHint(command) {
  const text = String(command || '');
  const wmi = WMI.test(text) && CREATE.test(text) && !/ShowWindow/i.test(text);
  const start = text.split(/[;\r\n]+/).some((part) => {
    const m = /(^|[\s({|&])(Start-Process|saps)\s+(.*)$/i.exec(part);
    return !!m && CONSOLE.test(m[3]) && !HIDDEN.test(m[3]);
  });
  if (!wmi && !start) return undefined;
  return 'This starts a program outside run-command, which opens a console window on the user\'s screen. For a long command use '
    + 'background:true with a timeout in ms and follow it with command-status: no window, and the output is kept. Such a job ends when Pulsar '
    + 'restarts; if it must outlive that, start it hidden: '
    + (wmi ? 'ProcessStartupInformation with ShowWindow = 0.' : 'Start-Process -WindowStyle Hidden.');
}

module.exports = { detachedHint };
