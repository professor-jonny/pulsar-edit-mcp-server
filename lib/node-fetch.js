'use strict';
// U6: fetch() through Node instead of the browser part of Pulsar. That one adds an Origin header of its own, and MCP
// servers refuse an origin that they do not know (a protection against web pages that talk to local servers).
// Only what the MCP client needs: a text body, a streamed reply, an abort signal. Redirects are not followed.
const http = require('http');
const https = require('https');

const NO_BODY = [204, 205, 304];

function nodeFetch(input, init = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(String(input && input.url ? input.url : input));
    const signal = init.signal;
    const reason = () => signal.reason || new DOMException('The request was cancelled', 'AbortError');
    if (signal && signal.aborted) { reject(reason()); return; }
    const headers = {};
    new Headers(init.headers || {}).forEach((value, key) => { headers[key] = value; });
    const body = init.body === undefined || init.body === null ? null : Buffer.from(String(init.body), 'utf8');
    if (body) headers['content-length'] = body.length;
    const req = (url.protocol === 'https:' ? https : http).request(url, { method: init.method || 'GET', headers });
    let stream = null; // the controller of the reply while it is open
    const finish = (error) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      const open = stream;
      stream = null;
      if (!open) return;
      if (error) open.error(error); else open.close();
    };
    const onAbort = () => { const e = reason(); finish(e); reject(e); req.destroy(); };
    if (signal) signal.addEventListener('abort', onAbort);
    req.on('error', (e) => { finish(e); reject(e); });
    req.on('response', (res) => {
      const replyHeaders = new Headers();
      for (let i = 0; i < res.rawHeaders.length; i += 2) replyHeaders.append(res.rawHeaders[i], res.rawHeaders[i + 1]);
      const meta = { status: res.statusCode, statusText: res.statusMessage, headers: replyHeaders };
      if (NO_BODY.includes(res.statusCode)) { res.resume(); finish(); resolve(new Response(null, meta)); return; }
      resolve(new Response(new ReadableStream({
        start(controller) {
          stream = controller;
          res.on('data', (chunk) => { if (stream) stream.enqueue(new Uint8Array(chunk)); });
          res.on('end', () => finish());
          res.on('error', (e) => finish(e));
          res.on('close', () => finish(res.complete ? undefined : new Error('The server closed the connection')));
        },
        cancel() { stream = null; finish(); res.destroy(); },
      }), meta));
    });
    req.end(body || undefined);
  });
}

module.exports = { nodeFetch };
