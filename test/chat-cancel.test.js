'use strict';
// U3: the Cancel button of the chat panel (2026-12-24). A real local HTTP server plays the LLM; the panel itself
// needs a browser, so its wiring is checked in the source.
// Run from the package root:   node test/chat-cancel.test.js
const fs = require('fs');
const http = require('http');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 600));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms) => Promise.race([p.then(() => 'done', (e) => 'error: ' + e.message), sleep(ms).then(() => 'still running')]);
async function until(cond) { for (let i = 0; i < 100 && !cond(); i++) await sleep(20); }

const makeEl = () => ({
  children: [], textContent: '', innerHTML: '',
  classList: { add() {}, remove() {} },
  appendChild(c) { this.children.push(c); },
  querySelectorAll: () => [], scrollIntoView() {},
});
const sse = (delta) => 'data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n';

(async () => {
  const requests = [];
  let closed = 0;
  let reply = () => {};
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      requests.push(JSON.parse(body));
      res.on('close', () => { if (!res.writableEnded) closed++; });
      reply(res);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  global.document = { createElement: makeEl };
  global.atom = { config: { get: (k) => (/apiEndpointPrefix/.test(k) ? 'http://127.0.0.1:' + server.address().port : /maxTokens/.test(k) ? 100 : 'key') } };
  console.error = () => {};

  const chat = require('../lib/chat-functions');
  const cancel = () => (chat.cancelChat ? chat.cancelChat() : undefined);
  const display = makeEl();
  const panel = { thinkingOnOff(v) { this.thinking = v; } };
  const send = (text, client) => chat.handleSendMessage(panel, display, { parse: (t) => t }, { sanitize: (t) => t }, text, 'm', client || null, []);
  const shown = () => display.children.map((c) => c.innerHTML || c.textContent).join('|');
  const lastMessages = () => requests[requests.length - 1].messages;
  const answer = (text) => (res) => { res.write(sse({ content: text })); res.end('data: [DONE]\n\n'); };

  try {
    ok('1 with nothing running, cancel does nothing', cancel() === false);

    // cancel while the reply streams
    reply = (res) => { res.write(sse({ content: 'partial' })); };
    let run = send('one');
    await until(() => /partial/.test(shown()));
    ok('2 cancel reports that it stopped a run', cancel() === true);
    ok('3 the send ends, without an error', (await within(run, 2000)) === 'done');
    await until(() => closed > 0);
    ok('4 the connection to the server is closed', closed === 1, closed);
    ok('5 the thinking indicator is off', panel.thinking === false);
    ok('6 the panel keeps the partial text and says Cancelled', /partial/.test(shown()) && /Cancelled/.test(shown()), shown());

    reply = answer('fine');
    run = send('two');
    ok('7 the next message works, and the send waits for its reply', (await within(run, 2000)) === 'done' && /fine/.test(shown()), shown());
    let m = lastMessages();
    ok('8 the history alternates and holds the partial reply', m.map((x) => x.role).join() === 'system,user,assistant,user' && /partial/.test(m[2].content) && /ancelled/.test(m[2].content), JSON.stringify(m));

    // cancel while a tool runs
    chat.clearContextHistory();
    let toolSignal = null, calls = 0;
    const client = {
      listTools: async () => ({ tools: [{ name: 't', inputSchema: {} }] }),
      callTool: (params, schema, options) => { calls++; toolSignal = options && options.signal; return new Promise((_, rej) => { if (toolSignal) toolSignal.addEventListener('abort', () => rej(new Error('aborted'))); }); },
    };
    const before = requests.length;
    reply = (res) => {
      res.write(sse({ tool_calls: [{ index: 0, id: 'a', function: { name: 't', arguments: '{}' } }, { index: 1, id: 'b', function: { name: 't', arguments: '{}' } }] }));
      res.end('data: [DONE]\n\n');
    };
    run = send('use tools', client);
    await until(() => calls > 0);
    cancel();
    ok('9 cancel stops a running tool call', (await within(run, 2000)) === 'done' && toolSignal && toolSignal.aborted);
    ok('10 no more tools and no more requests after it', calls === 1 && requests.length === before + 1, calls + ' ' + requests.length);
    reply = answer('fine');
    await within(send('three', client), 2000);
    m = lastMessages();
    ok('11 every tool call has an answer in the history', ['a', 'b'].every((id) => m.filter((x) => x.tool_call_id === id).length === 1), JSON.stringify(m));

    // Clear while a reply streams: nothing of the old chat comes back
    chat.clearContextHistory();
    reply = (res) => { res.write(sse({ content: 'old' })); };
    run = send('four');
    await until(() => /old/.test(shown()));
    chat.clearContextHistory();
    ok('12 clearing the chat stops the run', (await within(run, 2000)) === 'done');
    reply = answer('fine');
    await within(send('five'), 2000);
    ok('13 the new chat holds nothing of the old one', lastMessages().map((x) => x.role).join() === 'system,user', JSON.stringify(lastMessages()));

    // a real error still reaches the panel
    reply = (res) => { res.statusCode = 500; res.end('{"error":{"message":"boom"}}'); };
    ok('14 an HTTP error is passed on, not hidden', /boom/.test(await within(send('six'), 2000)));
    ok('15 nothing is left running after an error', cancel() === false && panel.thinking === false);
  } finally {
    server.closeAllConnections();
    server.close();
  }

  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'chat-panel.js'), 'utf8');
  ok('16 the panel has a Cancel button wired to cancelChat', /cancelButton\.textContent = 'Cancel'/.test(src) && /cancelButton\.addEventListener\('click', \(\) => cancelChat\(\)\)/.test(src));
  ok('17 the buttons swap back when the send ends, whatever happened', /\.finally\(\(\) => this\._setBusy\(false\)\)/.test(src));
  ok('18 a second message is not sent while one is running', /if \(this\._busy\) return;/.test(src));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0; // not process.exit(): on Windows it can crash Node right after a fetch
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
