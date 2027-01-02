'use strict';
// U6: what the chat talks to instead of one MCP client: Pulsar's own tools, and those of the servers in
// lib/mcp-servers.js under the name <server>__<tool>. It has listTools() and callTool() like an MCP client.
// - A tool of another server runs only when the user allows it (ask); our own approval of destructive commands does not
//   know those tools.
// - A server that is down never stops the chat: its tools are left out, and the user is told once.
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { SSEClientTransport } = require('@modelcontextprotocol/sdk/client/sse.js');
const { nodeFetch } = require('./node-fetch');
const store = require('./mcp-servers');

const CONNECT_MS = 8000;
const CALL_MS = 10 * 60 * 1000;
const RETRY_MS = 60 * 1000;  // a server that does not answer at all costs CONNECT_MS, so not with every message
const MAX_NAME = 64;         // the longest function name that the LLM servers take

const failure = (text) => ({ isError: true, content: [{ type: 'text', text }] });

// U9: something answered while connecting, but not as an MCP server does: a refusal (not one of the key, the load or
// the time), a page, or other JSON. The raw reply says nothing to the user.
function notMcp(error) {
  const code = error.code;
  if (code >= 400 && code < 500 && ![401, 403, 408, 429].includes(code)) return ' (HTTP ' + code + ')';
  return /Unexpected content type/.test(error.message) || /ZodError/.test(error.name) ? '' : null;
}

function describe(error) {
  const code = error && (error.code || (error.cause && error.cause.code));
  const other = error && error.connecting ? notMcp(error) : null;
  if (other !== null) return 'no MCP server answers at that address' + other + '; the address usually ends in /mcp';
  if (code === 401 || code === 403) return 'it refused the API key (HTTP ' + code + ')';
  if (code === 'ECONNREFUSED') return 'nothing answers at that address; is it running?';
  if (code === 'ENOTFOUND') return 'there is no computer with that name';
  return String((error && error.message) || error).split('\n')[0].slice(0, 200);
}

// The present kind of server (streamable HTTP), or the older kind (SSE) when the address does not know the first.
async function connect(server) {
  const url = new URL(server.url);
  const options = { fetch: nodeFetch, requestInit: server.apiKey ? { headers: { Authorization: 'Bearer ' + server.apiKey } } : undefined };
  const attempt = async (Transport) => {
    const client = new Client({ name: 'pulsar-chat', version: '1' });
    const transport = new Transport(url, options);
    let timer;
    try {
      await Promise.race([
        client.connect(transport, { timeout: CONNECT_MS }),
        new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('no answer within ' + CONNECT_MS / 1000 + ' seconds'), { slow: true })), CONNECT_MS); }),
      ]);
      return client;
    } catch (e) { client.close().catch(() => {}); throw e; }
    finally { clearTimeout(timer); }
  };
  if (/\/sse\/?$/.test(url.pathname)) return attempt(SSEClientTransport);
  try { return await attempt(StreamableHTTPClientTransport); }
  catch (e) {
    if (![400, 404, 405, 406].includes(e.code)) throw e;
    try { return await attempt(SSEClientTransport); } catch (_) { throw e; }
  }
}

// ask({ server, tool, args, signal }) -> 'once' | 'always' | 'no'. onNote(text): something the user should know.
// onStatus(): the state of a server changed.
function createHub({ ask, onNote, onStatus = () => {} }) {
  let own = null;
  let ownNames = null;       // the names of our own tools, as last listed
  let routes = new Map();    // the name that the model sees -> { server, tool }
  const links = new Map();   // server name -> { url, apiKey, client, tools, opening, error, retryAt, told }
  let listError = '';

  const servers = () => {
    try { listError = ''; return store.load(); }
    catch (e) { if (listError !== e.message) onNote(e.message); listError = e.message; return []; }
  };
  const linkOf = (server) => {
    let link = links.get(server.name);
    if (link && (link.url !== server.url || link.apiKey !== server.apiKey)) { drop(server.name); link = null; }
    if (!link) links.set(server.name, link = { url: server.url, apiKey: server.apiKey });
    return link;
  };
  function drop(name) {
    const link = links.get(name);
    links.delete(name);
    if (link && link.client) link.client.close().catch(() => {});
  }
  const disconnect = (link) => {
    const client = link.client;
    link.client = link.tools = null;
    if (client) { client.onclose = undefined; client.close().catch(() => {}); }
  };

  async function allTools(client) {
    const tools = [];
    let cursor;
    do {
      const page = await client.listTools(cursor ? { cursor } : undefined, { timeout: CONNECT_MS });
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor && tools.length < 5000);
    return tools;
  }

  // The link of a server with its tools, or one with .error. Never throws.
  async function open(server) {
    const link = linkOf(server);
    if (link.tools || (link.retryAt && Date.now() < link.retryAt)) return link;
    if (!link.opening) {
      link.opening = (async () => {
        try {
          const client = link.client || await connect(server).catch((e) => { e.connecting = true; throw e; });
          if (links.get(server.name) !== link) { client.close().catch(() => {}); return; } // removed or changed meanwhile
          link.client = client;
          client.onclose = () => { if (link.client === client) { link.client = link.tools = null; onStatus(); } };
          link.tools = await allTools(client);
          link.error = ''; link.retryAt = 0; link.told = false;
        } catch (e) {
          disconnect(link);
          link.error = describe(e);
          link.retryAt = e.slow ? Date.now() + RETRY_MS : 0;
          if (!link.told) onNote('MCP server ' + server.name + ' is not available: ' + link.error + '. The chat goes on without its tools.');
          link.told = true;
        } finally { link.opening = null; onStatus(); }
      })();
    }
    await link.opening;
    return link;
  }

  async function listTools() {
    const list = own ? [...(await own.listTools()).tools] : [];
    ownNames = new Set(list.map((t) => t.name));
    const names = new Set(ownNames);
    const next = new Map();
    const on = servers().filter((s) => s.on);
    const opened = await Promise.all(on.map(open));
    on.forEach((server, i) => {
      for (const tool of opened[i].tools || []) {
        const full = store.prefixOf(server.name) + '__' + tool.name.replace(/[^A-Za-z0-9_-]/g, '_');
        let name = full.slice(0, MAX_NAME);
        for (let k = 2; names.has(name); k++) name = full.slice(0, MAX_NAME - 4) + '_' + k;
        names.add(name);
        next.set(name, { server: server.name, tool: tool.name });
        list.push({ name, description: tool.description || '', inputSchema: tool.inputSchema });
      }
    });
    routes = next;
    return { tools: list };
  }

  async function allowed(server, tool, args, signal) {
    if (server.allow.includes(tool)) return true;
    const stopped = new Promise((_, no) => { if (signal) signal.addEventListener('abort', () => no(signal.reason), { once: true }); });
    const answer = await Promise.race([ask({ server: server.name, tool, args, signal }), stopped]);
    if (answer === 'always') store.allow(server.name, tool);
    return answer === 'always' || answer === 'once';
  }

  async function callTool(call, schema, options = {}) {
    const route = routes.get(call.name);
    if (!route) return own && (!ownNames || ownNames.has(call.name)) ? own.callTool(call, schema, options) : failure('There is no tool called ' + call.name + ' (any more).');
    const server = servers().find((s) => s.name === route.server && s.on);
    if (!server) return failure('The user has turned off the MCP server ' + route.server + '.');
    const signal = options.signal;
    if (!await allowed(server, route.tool, call.arguments, signal)) return failure('The user did not allow this call of ' + route.tool + '. Do not try it again; ask what to do instead.');
    for (let again = false; ; again = true) {
      const link = await open(server);
      if (signal) signal.throwIfAborted();
      if (!link.client) return failure('MCP server ' + server.name + ' is not available: ' + link.error + '.');
      try {
        const result = await link.client.callTool({ name: route.tool, arguments: call.arguments }, undefined, { signal, timeout: CALL_MS });
        const hasText = (result.content || []).some((c) => c.text);
        return !hasText && result.structuredContent ? { ...result, content: [{ type: 'text', text: JSON.stringify(result.structuredContent) }] } : result;
      } catch (e) {
        if (signal) signal.throwIfAborted();
        // 404: the server was restarted and does not know this session, so nothing ran: once more on a new one
        const lost = e.code === 404 || !(e.code < 0); // a negative code is an answer of the server itself
        if (lost) disconnect(link);
        if (e.code === 404 && !again) continue;
        return failure('The call failed: ' + describe(e) + (lost ? '. It may have done some of its work.' : ''));
      }
    }
  }

  return {
    listTools, callTool,
    setOwn(client) { own = client; },
    retry(name) { const link = links.get(name); if (link) { link.retryAt = 0; link.told = false; } },
    // 'connected', 'connecting', an error text, or '' when it was not tried yet
    status(name) { const l = links.get(name); return !l ? '' : l.opening ? 'connecting' : l.tools ? 'connected' : l.error || ''; },
    toolCount(name) { const l = links.get(name); return l && l.tools ? l.tools.length : 0; },
    forget: drop,
    async close() { for (const name of [...links.keys()]) drop(name); },
  };
}

module.exports = { createHub };
