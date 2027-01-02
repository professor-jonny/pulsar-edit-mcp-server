'use strict';
// U8: OpenRouter's "in-flight requests" 402 is tried again after Retry-After (2027-01-03). A local HTTP server plays
// the LLM.
// Run from the package root:   node test/chat-retry.test.js
const http = require('http');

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

const HELD = 'This request would exceed your available credits given your current in-flight requests. Retry after in-flight requests settle, or add credits.';
const EMPTY = 'This request requires more credits, or fewer max_tokens.';
const answer = (res) => { res.write(sse({ content: 'fine' })); res.end('data: [DONE]\n\n'); };
const refuse = (status, message, headers, metadata) => (res) => {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json' }, headers));
  res.end(JSON.stringify({ error: { code: status, message, metadata } }));
};

(async () => {
  const requests = [];
  let replies = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      requests.push({ body: JSON.parse(body), at: Date.now() });
      (replies.length > 1 ? replies.shift() : replies[0])(res);   // the last reply repeats
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  global.document = { createElement: makeEl };
  global.atom = { config: { get: () => 100 } };
  console.error = () => {};

  const chat = require('../lib/chat-functions');
  const llm = { name: 'n', url: 'http://127.0.0.1:' + server.address().port, apiKey: '' };
  const panel = { thinkingOnOff(v) { this.thinking = v; } };
  let display;
  const shown = () => display.children.map((c) => c.innerHTML || c.textContent).join('|');
  const send = (list) => {
    chat.clearContextHistory();
    display = makeEl();
    requests.length = 0;
    replies = list;
    return chat.handleSendMessage(panel, display, { parse: (t) => t }, { sanitize: (t) => t }, 'x', 'm', null, [], llm);
  };

  try {
    let result = await within(send([refuse(402, HELD, { 'Retry-After': '1' }), answer]), 4000);
    ok('1 held credits: tried again, and the reply arrives', result === 'done' && requests.length === 2 && /fine/.test(shown()), result + ' ' + requests.length);
    ok('2 it waits as long as Retry-After says', requests.length === 2 && requests[1].at - requests[0].at >= 950);
    ok('3 the chat says that it waits, how long and which try', /1 s\b/.test(shown()) && /1 of 3/.test(shown()), shown());
    ok('4 the same messages are sent again', requests.length === 2 && JSON.stringify(requests[0].body) === JSON.stringify(requests[1].body));

    result = await within(send([refuse(402, HELD, {}, { headers: { 'Retry-After': '0' } }), answer]), 4000);
    ok('5 Retry-After in the body is used when no header can be read', result === 'done' && requests.length === 2, result + ' ' + requests.length);

    result = await within(send([refuse(402, HELD, { 'Retry-After': '0' })]), 4000);
    ok('6 three more tries at most, then the error is shown', /^error: HTTP 402.*in-flight/.test(result) && requests.length === 4, result + ' ' + requests.length);

    result = await within(send([refuse(402, EMPTY, { 'Retry-After': '0' }), answer]), 4000);
    ok('7 credits used up: no retry', /^error: HTTP 402/.test(result) && requests.length === 1, result + ' ' + requests.length);

    result = await within(send([refuse(500, HELD, { 'Retry-After': '0' }), answer]), 4000);
    ok('8 another status: no retry', /^error: HTTP 500/.test(result) && requests.length === 1, result + ' ' + requests.length);

    result = await within(send([refuse(402, HELD, { 'Retry-After': '3600' }), answer]), 4000);
    ok('9 a wait of more than 5 minutes is not waited out', /^error: HTTP 402/.test(result) && requests.length === 1, result + ' ' + requests.length);

    const run = send([refuse(402, HELD), answer]);
    await until(() => /1 of 3/.test(shown()));
    ok('10 without Retry-After it waits 30 s', /30 s\b/.test(shown()), shown());
    chat.cancelChat();
    result = await within(run, 2000);
    ok('11 Cancel ends the wait, and nothing more is sent', result === 'done' && requests.length === 1 && /Cancelled/.test(shown()), result + ' ' + requests.length);
    ok('12 the thinking indicator is off', panel.thinking === false);
  } finally {
    chat.cancelChat();
    server.closeAllConnections();
    server.close();
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0; // not process.exit(): on Windows it can crash Node right after a fetch
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
