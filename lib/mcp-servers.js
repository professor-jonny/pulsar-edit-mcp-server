'use strict';
// U6: the other MCP servers of the built-in chat, kept in a JSON file in the Pulsar folder (outside the package, so an
// update or a git commit never touches it). A key is plain text there, as in config.cson.
// One entry: { name, url, apiKey, on, allow }; allow lists the tools that may run without a question.
const fs = require('fs');
const path = require('path');

const filePath = () => path.join(atom.getConfigDirPath(), 'pulsar-edit-mcp-server-mcp.json');

// What stands before the name of a tool. Models take letters, digits, _ and - only; two __ end it.
const prefixOf = (name) => name.trim().replace(/[^A-Za-z0-9-]+/g, '_').slice(0, 24).replace(/^_+|_+$/g, '') || 'server';

// Throws on a damaged file, so that it is never overwritten: it may hold the only copy of a key.
function load() {
  let text;
  try { text = fs.readFileSync(filePath(), 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  let data = null;
  try { data = JSON.parse(text); } catch (_) { /* reported below */ }
  if (!data || !Array.isArray(data.servers)) throw new Error('The MCP server list is not valid JSON; fix or delete ' + filePath());
  return data.servers;
}

function write(servers) {
  const tmp = filePath() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ servers }, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, filePath());
}

// Adds a server, or replaces the one called oldName.
function save({ name, url, apiKey }, oldName) {
  const clean = { name: String(name || '').trim(), url: String(url || '').trim(), apiKey: String(apiKey || '').trim(), on: true, allow: [] };
  if (!clean.name) throw new Error('Give the server a name.');
  try { if (!/^https?:$/.test(new URL(clean.url).protocol)) throw new Error(); }
  catch (_) { throw new Error('The server address must start with http:// or https://, for example http://localhost:8080/mcp'); }
  const servers = load();
  const at = oldName === undefined ? -1 : servers.findIndex((s) => s.name === oldName);
  const taken = (s, i) => i !== at && prefixOf(s.name).toLowerCase() === prefixOf(clean.name).toLowerCase();
  if (servers.some(taken)) throw new Error('There is already a server called ' + clean.name + ', or one with a name that is too much like it.');
  if (at === -1) servers.push(clean);
  else {
    clean.on = servers[at].on;
    if (servers[at].url === clean.url) clean.allow = servers[at].allow; // another address may be another program
    servers[at] = clean;
  }
  write(servers);
  return clean;
}

const remove = (name) => write(load().filter((s) => s.name !== name));

function change(name, fn) {
  const servers = load();
  const server = servers.find((s) => s.name === name);
  if (!server) return;
  fn(server);
  write(servers);
}
const setOn = (name, on) => change(name, (s) => { s.on = !!on; });
const allow = (name, tool) => change(name, (s) => { if (!s.allow.includes(tool)) s.allow.push(tool); });
const askAgain = (name) => change(name, (s) => { s.allow = []; });

module.exports = { filePath, prefixOf, load, save, remove, setOn, allow, askAgain };
