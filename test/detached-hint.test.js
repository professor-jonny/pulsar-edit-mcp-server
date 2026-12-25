'use strict';
// 2026-12-25: run-command says how to run a long program without a window when a command starts one outside it.
// Run from the package root:   node test/detached-hint.test.js
const { createHarness } = require('./harness');
const { detachedHint } = require('../lib/detached-hint');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 600));
}
const yes = (c) => typeof detachedHint(c) === 'string';

// seen on 2026-12-25
const SEEN = '$x=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine="cmd.exe /c `"$pwd\\k36\\go2.bat`""}; python rbd.py';
ok('1 WMI', yes(SEEN) && /background:true/.test(detachedHint(SEEN)) && /ShowWindow = 0/.test(detachedHint(SEEN)), detachedHint(SEEN));
ok('2 the older ways', yes('wmic process call create "cmd /c go.bat"') && yes('([wmiclass]"Win32_Process").Create("go.bat")'));
ok('3 not when it is hidden already', !yes('$s=New-CimInstance -ClassName Win32_ProcessStartup -Property @{ShowWindow=0} -ClientOnly; ' + SEEN));
ok('4 not for reading processes', !yes('Get-CimInstance Win32_Process | ? { $_.CreationDate }') && !yes('Invoke-CimMethod -Query "select * from Win32_Process" -MethodName GetOwner'));
ok('5 Start-Process of a console program', yes('Start-Process cmd.exe "/c go.bat"') && yes('cd x; Start-Process -FilePath .\\go.bat') && /WindowStyle Hidden/.test(detachedHint('Start-Process go.bat')));
ok('6 not when hidden, or in the same window', !yes('Start-Process powershell.exe -WindowStyle Hidden -ArgumentList x') && !yes('Start-Process python a.py -NoNewWindow -Wait'));
ok('7 not for a program with its own window, or a page', !yes('Start-Process notepad.exe') && !yes('Start-Process "C:\\Program Files\\Pulsar\\Pulsar.exe"') && !yes('Start-Process https://example.com'));
ok('8 not for an ordinary command', !yes('node test/check.js') && !yes('Select-String x -Pattern "Start-Process"') && !yes('') && !yes(undefined));

(async () => {
  const h = createHarness();
  try {
    // the command only prints; the hint goes by its text
    const text = async (args) => { const r = await h.callTool('run-command', { cwd: h.root, ...args }); return JSON.parse(r.content[0].text); };
    const quoted = "echo 'x'; if ($false) { Start-Process go.bat }";
    let r = await text({ command: process.platform === 'win32' ? quoted : 'echo x # ; Start-Process go.bat' });
    ok('9 in the reply, and the command ran', /background:true/.test(r.windowHint || '') && r.exitCode === 0 && /x/.test(r.stdout), JSON.stringify(r));
    r = await text({ command: 'echo x' });
    ok('10 nothing otherwise', !('windowHint' in r), JSON.stringify(r));
    r = await text({ command: process.platform === 'win32' ? quoted : 'echo x # ; Start-Process go.bat', background: true });
    ok('11 also for a background job', /outside run-command/.test(r.windowHint || ''), JSON.stringify(r));
    await h.callTool('command-status', { jobId: r.jobId, wait: 10000 });
  } finally { h.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
