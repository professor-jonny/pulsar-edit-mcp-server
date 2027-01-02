'use strict';
// Reload of the server code without a Pulsar restart (2026-12-25). All server modules are replaced in one go, so new code
// never runs against old (S7), and only after the user agreed in Pulsar: the code decides what a tool may do without
// asking, so a client must not be able to put its own changes live. Plain Node, no Atom dependency.
const fs = require('fs');
const path = require('path');

// This one holds live data (the ignore rules and their file watcher): a change needs a full restart.
const KEPT = ['mcp-ignore.js'];
// These hold live data too, and give it to their successor: takeOver(old exports), then retire() on the old one if it has it.
const HAND_OVER = ['edit-stats.js', 'command-jobs.js'];
// The package itself and its panels. The server tools do not use them; a change waits for the next restart.
const WINDOW = ['pulsar-edit-mcp-server.js', 'pulsar-edit-mcp-server-view.js', 'chat-panel.js', 'chat-functions.js', 'server-picker.js',
  'llm-servers.js', 'mcp-servers.js', 'mcp-hub.js', 'mcp-picker.js', 'node-fetch.js', 'text-menu.js', 'model-tools.js', 'command-terminal-panel.js', 'listen-local.js', 'reload-guard.js'];
const isServerFile = (name) => name.endsWith('.js') && !KEPT.includes(name) && !WINDOW.includes(name);

// Content, not modification time: a save that changes nothing is not a change, and a restored time is not exact.
function content(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (_) { return null; }
}

// name -> content of every .js file in dir.
function snapshot(dir) {
  const out = new Map();
  for (const name of fs.readdirSync(dir)) if (name.endsWith('.js')) out.set(name, content(path.join(dir, name)));
  return out;
}

const differing = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((name) => a.get(name) !== b.get(name)).sort();

// What changed on disk since `loaded`: { changed: a reload brings these in, blocked: live data, later: package and panels }.
function plan(loaded, now) {
  const all = differing(loaded, now);
  return { changed: all.filter(isServerFile), blocked: all.filter((n) => KEPT.includes(n)), later: all.filter((n) => WINDOW.includes(n)) };
}

// The snapshot of the running code after the server files of `disk` were loaded; the other files still run as in `loaded`.
const afterLoad = (loaded, disk) => new Map([...[...loaded].filter(([n]) => !isServerFile(n)), ...[...disk].filter(([n]) => isServerFile(n))]);

// Loads every server module fresh and hands over the live data. When something fails, the modules that were loaded before
// are put back: { err }. Otherwise { reg, undo, retireOld }; call one of the two.
// strict:false (first start): only mcp-registration.js has to load; a fault in another module shows when it is used.
function swap(dir, { strict = true } = {}) {
  const mine = () => Object.keys(require.cache).filter((id) => path.dirname(id) === dir && isServerFile(path.basename(id)));
  const old = new Map(mine().map((id) => [id, require.cache[id]]));
  for (const id of old.keys()) delete require.cache[id];
  const main = path.join(dir, 'mcp-registration.js');
  try {
    const reg = require(main);
    for (const name of fs.readdirSync(dir).filter(isServerFile)) {
      try { require(path.join(dir, name)); } catch (err) { if (strict) throw err; console.warn(`[pulsar-edit-mcp-server] ${name}: ${err.message}`); }
    }
    const retired = [];
    for (const [id, was] of old) {
      if (!HAND_OVER.includes(path.basename(id))) continue;
      try { require(id).takeOver(was.exports); } catch (err) { if (strict) throw err; console.warn(`[pulsar-edit-mcp-server] ${path.basename(id)}: ${err.message}`); }
      if (was.exports.retire) retired.push(was.exports.retire);
    }
    return { reg, undo: () => putBack(old, mine), retireOld: () => retired.forEach((f) => f()) };
  } catch (err) {
    putBack(old, mine);
    return { err };
  }
}

function putBack(old, mine) {
  for (const id of mine()) {
    const made = require.cache[id].exports || {};
    if (typeof made.retire === 'function') made.retire();                                                  // no writes, no hooks
    if (path.basename(id) === 'mcp-registration.js' && typeof made.deactivate === 'function') made.deactivate(); // its timer
    delete require.cache[id];
  }
  for (const [id, m] of old) require.cache[id] = m;
}

// Gives a connected server its tools again from other code. The client keeps its session and is told once.
function reattach(server, attach) {
  server.sendToolListChanged = () => {};
  try {
    for (const tool of Object.values(server._registeredTools)) tool.remove();
    for (const key of ['__batchTools', '__origRegisterTool', 'registerTool']) delete server[key]; // set by mcp-registration.js
    attach(server);
  } finally {
    delete server.sendToolListChanged;
  }
  server.sendToolListChanged();
}

let busy = false;
/**
 * reloadCode({ dir, loaded, servers, current, attachWith, ask }) -> { done, text, reg, loaded, retireOld }
 *   loaded      snapshot of the code that runs now;  servers: the connected McpServers;  current: the module in use
 *   attachWith  (reg) => (server) => registers the tools of that module on the server
 *   ask         async (plan) => true (reload) | false (refused) | null (no answer)
 * Nothing changes unless done is true. The caller then uses reg and loaded, stops `current` and calls retireOld().
 */
async function reloadCode(args) {
  if (busy) return { done: false, text: 'Not reloaded: another reload is waiting for an answer in Pulsar.' };
  busy = true;
  try { return await run(args); } finally { busy = false; }
}

async function run({ dir, loaded, servers, current, attachWith, ask }) {
  const no = (text) => ({ done: false, text: 'Not reloaded: ' + text });
  const shown = snapshot(dir);
  const p = plan(loaded, shown);
  const later = p.later.length ? ` ${p.later.join(', ')} changed too; ${p.later.length === 1 ? 'that needs' : 'those need'} a Pulsar restart.` : '';
  if (p.blocked.length) return no(`${p.blocked.join(', ')} changed and hold${p.blocked.length === 1 ? 's' : ''} live data. Restart Pulsar to load the changes.`);
  if (!p.changed.length) return no('no server code changed since it was loaded.' + later);

  const answer = await ask(p);
  if (answer === null) return no('nobody answered the prompt in Pulsar.');
  if (!answer) return no('the user pressed Cancel in Pulsar.');
  if (differing(shown, snapshot(dir)).length) return no('a file changed while the prompt was open. Ask again, so that the user sees the final list.');

  const { reg, undo, retireOld, err } = swap(dir);
  if (err) return no(`the new code does not load (${err.message.split('\n')[0]}). The old code goes on working.`);
  try {
    for (const server of servers) reattach(server, attachWith(reg));
  } catch (e) {
    undo();
    for (const server of servers) reattach(server, attachWith(current));
    return no(`the new code does not register its tools (${e.message.split('\n')[0]}). The old code goes on working.`);
  }
  if (reg.checkpoints && current.checkpoints) for (const [k, v] of current.checkpoints) reg.checkpoints.set(k, v);
  return { done: true, reg, retireOld, loaded: afterLoad(loaded, shown), text: `Reloaded ${p.changed.length} changed file(s) without a restart: ${p.changed.join(', ')}.${later}` };
}

module.exports = { WINDOW, snapshot, plan, afterLoad, swap, reattach, reloadCode };
