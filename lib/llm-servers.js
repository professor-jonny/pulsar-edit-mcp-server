'use strict';
// U4: the LLM servers of the built-in chat. The first one, "Settings", is the endpoint and key of the package
// settings; the others, and which one is selected, are kept in a JSON file in the Pulsar folder (outside the
// package, so an update or a git commit never touches it). The keys are plain text there, as in config.cson.
const fs = require('fs');
const path = require('path');

const SETTINGS = 'Settings';
const CONFIG = 'pulsar-edit-mcp-server.';

const filePath = () => path.join(atom.getConfigDirPath(), 'pulsar-edit-mcp-server-llm.json');

function settingsServer() {
  const apiKey = atom.config.get(CONFIG + 'apiKey') || '';
  return { name: SETTINGS, builtin: true, needsKey: !apiKey, url: atom.config.get(CONFIG + 'apiEndpointPrefix'), apiKey, model: atom.config.get(CONFIG + 'lastSelectedModel') || '' };
}

// Throws on a damaged file, so that it is never overwritten: it may hold the only copy of a key.
function read() {
  let text;
  try { text = fs.readFileSync(filePath(), 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return { selected: SETTINGS, servers: [] }; throw e; }
  let data = null;
  try { data = JSON.parse(text); } catch (_) { /* reported below */ }
  if (!data || !Array.isArray(data.servers)) throw new Error('The LLM server list is not valid JSON; fix or delete ' + filePath());
  return data;
}

function write(data) {
  const tmp = filePath() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, filePath());
}

// { selected, servers }: the settings server first, then the saved ones
function load() {
  const data = read();
  const servers = [settingsServer()].concat(data.servers);
  return { selected: servers.some((s) => s.name === data.selected) ? data.selected : SETTINGS, servers };
}

// The part before /v1/chat/completions, whichever form was pasted in.
function cleanUrl(url) {
  const text = String(url || '').trim();
  if (!/^https?:\/\/[^\s/]+/i.test(text)) throw new Error('The server address must start with http:// or https://');
  if (/\/(mcp|sse)\/*$/i.test(text)) throw new Error('This looks like the address of an MCP server (tools), not of an LLM server (a model). Add it with the Add button of MCP servers, at the bottom.');
  return text.replace(/\/+$/, '').replace(/\/v1(\/chat\/completions)?$/, '');
}

// Adds a server, or replaces the one called oldName.
function save({ name, url, apiKey }, oldName) {
  if (!String(name || '').trim()) throw new Error('Give the server a name.');
  const clean = { name: String(name).trim(), url: cleanUrl(url), apiKey: String(apiKey || '').trim(), model: '' };
  const data = read();
  const at = oldName === undefined ? -1 : data.servers.findIndex((s) => s.name === oldName);
  if (clean.name === SETTINGS || data.servers.some((s, i) => s.name === clean.name && i !== at)) throw new Error('There is already a server called ' + clean.name + '.');
  if (at === -1) data.servers.push(clean);
  else {
    clean.model = data.servers[at].model || '';
    data.servers[at] = clean;
    if (data.selected === oldName) data.selected = clean.name;
  }
  write(data);
  return clean;
}

function remove(name) {
  const data = read();
  data.servers = data.servers.filter((s) => s.name !== name);
  if (data.selected === name) data.selected = SETTINGS;
  write(data);
}

function select(name) {
  const data = read();
  if (data.selected === name) return;
  data.selected = name;
  write(data);
}

function setModel(name, model) {
  if (name === SETTINGS) { atom.config.set(CONFIG + 'lastSelectedModel', model); return; }
  const data = read();
  const server = data.servers.find((s) => s.name === name);
  if (!server || server.model === model) return;
  server.model = model;
  write(data);
}

module.exports = { filePath, settingsServer, load, save, remove, select, setModel };
