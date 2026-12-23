'use strict';
// 2026-12-23: the server listens on the loopback addresses only, never on the network.
// Run from the package root:   node test/listen-local.test.js

const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}
const get = (host, port) => new Promise((resolve) => {
  const req = http.get({ host, port, path: '/', agent: false, timeout: 2000 }, (res) => {
    let b = ''; res.on('data', d => { b += d; }); res.on('end', () => resolve(b));
  });
  req.on('timeout', () => req.destroy(new Error('timeout')));
  req.on('error', (e) => resolve('ERR ' + (e.code || e.message)));
});

(async () => {
  const { listenLocal } = require('../lib/listen-local');
  const app = (req, res) => res.end('hi');
  const server = listenLocal(app, 0);
  await new Promise(r => server.once('listening', r));
  const port = server.address().port;
  ok('1 the primary address is 127.0.0.1', server.address().address === '127.0.0.1', JSON.stringify(server.address()));
  ok('2 answers on 127.0.0.1', (await get('127.0.0.1', port)) === 'hi');
  const hasV6 = Object.values(os.networkInterfaces()).flat().some(i => i.address === '::1');
  ok('3 answers on ::1 too, so "localhost" works either way', !hasV6 || (await get('::1', port)) === 'hi');
  const lan = Object.values(os.networkInterfaces()).flat().find(i => !i.internal && i.family === 'IPv4');
  ok('4 does not answer on the network address', !lan || (await get(lan.address, port)).startsWith('ERR'), lan && lan.address);

  await new Promise(r => server.close(r));
  ok('5 close stops both', (await get('127.0.0.1', port)).startsWith('ERR') && (await get('::1', port)).startsWith('ERR'));

  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
  ok('6 the package uses it everywhere', !/app\.listen\(/.test(src) && (src.match(/listenLocal\(app, mcpServerPort\)/g) || []).length === 2);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exitCode = 1; });
