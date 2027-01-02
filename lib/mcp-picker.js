'use strict';
// U6: the part of the chat panel for other MCP servers: the list with an On/Off button each, the form, and the question before
// a tool runs. Stored by lib/mcp-servers.js, connected by lib/mcp-hub.js. Text of a server is never used as HTML.
const store = require('./mcp-servers');

function make(tag, id, classes, text) {
  const el = document.createElement(tag);
  if (id) el.id = id;
  el.className = classes || '';
  if (text) el.textContent = text;
  return el;
}

const MANY = 100; // some models refuse more tools than about this, and all of them are slower with it

// hub: from createHub. onError(message) shows a mistake.
function createMcpPicker({ hub, onError }) {
  const element = make('div', 'mcp-picker', 'mcp-picker');
  const head = make('div', '', 'model-combo-row');
  head.appendChild(make('span', '', 'mcp-title', 'MCP servers (more tools)'));
  const addBtn = make('button', 'mcp-add', 'btn btn-xs', 'Add');
  head.appendChild(addBtn);
  const list = make('div', 'mcp-list', 'mcp-list');

  const form = make('div', 'mcp-form', 'server-form');
  const input = (id, placeholder, type) => {
    const el = make('input', id, 'input-text native-key-bindings');
    el.type = type || 'text';
    el.placeholder = placeholder;
    form.appendChild(el);
    return el;
  };
  const nameInput = input('mcp-name', 'Name, for example Ghidra');
  const urlInput = input('mcp-url', 'Address, for example http://localhost:8080/mcp');
  const keyInput = input('mcp-key', '', 'password');
  const buttons = make('div', '', 'model-combo-row');
  const saveBtn = make('button', 'mcp-save', 'btn btn-xs btn-primary', 'Save');
  const askBtn = make('button', 'mcp-ask-again', 'btn btn-xs', 'Ask again');
  askBtn.title = 'Forget which tools of this server may run without a question';
  const closeBtn = make('button', 'mcp-cancel', 'btn btn-xs', 'Close');
  [saveBtn, askBtn, closeBtn].forEach((b) => buttons.appendChild(b));
  form.appendChild(buttons);
  form.style.display = 'none';
  [head, list, form].forEach((el) => element.appendChild(el));

  let editing = null; // the server in the form, null for a new one
  const attempt = (fn) => { try { fn(); return true; } catch (e) { onError(e.message); return false; } };
  const closeForm = () => { form.style.display = 'none'; keyInput.value = ''; };
  const openForm = (s) => {
    editing = s;
    nameInput.value = s ? s.name : '';
    urlInput.value = s ? s.url : '';
    keyInput.value = '';
    keyInput.placeholder = s && s.apiKey ? 'API key (empty: keep the saved one)' : 'API key (usually empty for a local server)';
    askBtn.style.display = s && s.allow.length ? '' : 'none';
    form.style.display = '';
    nameInput.focus();
  };
  const tryNow = (name) => { hub.retry(name); hub.listTools().catch(() => {}); render(); };

  const stateOf = (s) => {
    if (!s.on) return 'off';
    const state = hub.status(s.name);
    if (state !== 'connected') return state === 'connecting' ? 'connecting...' : state || 'not connected yet';
    const n = hub.toolCount(s.name);
    return n + (n === 1 ? ' tool' : ' tools') + (n > MANY ? ', too many for some models' : '');
  };
  function render() {
    let servers = [];
    try { servers = store.load(); } catch (e) { list.textContent = e.message; return; }
    list.textContent = '';
    for (const s of servers) {
      const row = make('div', '', 'model-combo-row');
      // a button: the themes of Pulsar draw a check box in this row with no width
      const onOff = make('button', '', 'btn btn-xs mcp-on-off' + (s.on ? ' selected' : ''), s.on ? 'On' : 'Off');
      onOff.title = s.on ? 'The model gets the tools of this server. Click to turn it off' : 'Click to give the tools of this server to the model';
      onOff.addEventListener('click', () => { if (attempt(() => store.setOn(s.name, !s.on))) { if (!s.on) tryNow(s.name); else { hub.forget(s.name); render(); } } });
      const label = make('span', '', 'mcp-server-name');
      label.appendChild(make('span', '', '', s.name));
      const state = stateOf(s);
      const small = make('span', '', 'mcp-server-state' + (s.on && hub.status(s.name) && !/^connect/.test(hub.status(s.name)) ? ' text-warning' : ''), ' ' + state);
      small.title = state;
      label.appendChild(small);
      const edit = make('button', '', 'btn btn-xs', 'Edit');
      edit.addEventListener('click', () => attempt(() => openForm(store.load().find((x) => x.name === s.name) || s)));
      const remove = make('button', '', 'btn btn-xs', 'Remove');
      remove.addEventListener('click', () => {
        const answer = atom.confirm({ message: 'Remove the MCP server ' + s.name + '?', detailedMessage: 'Its address, its key and what you allowed are deleted from the list. The server itself is not touched.', buttons: ['Remove', 'Cancel'] });
        if (answer === 0 && attempt(() => store.remove(s.name))) { hub.forget(s.name); closeForm(); render(); }
      });
      [onOff, label, edit, remove].forEach((el) => row.appendChild(el));
      list.appendChild(row);
    }
  }

  addBtn.addEventListener('click', () => openForm(null));
  closeBtn.addEventListener('click', closeForm);
  askBtn.addEventListener('click', () => { if (attempt(() => store.askAgain(editing.name))) askBtn.style.display = 'none'; });
  saveBtn.addEventListener('click', () => {
    let saved;
    const key = keyInput.value || (editing ? editing.apiKey : '');
    if (!attempt(() => { saved = store.save({ name: nameInput.value, url: urlInput.value, apiKey: key }, editing ? editing.name : undefined); })) return;
    if (editing && editing.name !== saved.name) hub.forget(editing.name);
    closeForm();
    if (saved.on) tryNow(saved.name); else render();
  });

  render();
  return { element, render };
}

// The question in the chat itself. Resolves 'once', 'always' or 'no'; a cancelled reply takes it away.
function askInChat(display, { server, tool, args, signal }) {
  return new Promise((resolve) => {
    const box = make('div', '', 'mcp-ask');
    box.appendChild(make('div', '', 'mcp-ask-title', 'The model wants to use ' + tool + ' of the MCP server ' + server + ':'));
    const text = JSON.stringify(args === undefined ? {} : args, null, 2);
    box.appendChild(make('pre', '', 'mcp-ask-args', text.length > 3000 ? text.slice(0, 3000) + '\n... (' + (text.length - 3000) + ' more characters)' : text));
    const row = make('div', '', 'model-combo-row');
    const done = (answer) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      box.remove();
      resolve(answer);
    };
    const onAbort = () => done('no');
    for (const [label, answer, look] of [['Allow once', 'once', 'btn-primary'], ['Always allow', 'always', ''], ['Don\'t allow', 'no', '']]) {
      const b = make('button', '', 'btn btn-xs ' + look, label);
      if (answer === 'always') b.title = 'This tool of this server may run without a question from now on';
      b.addEventListener('click', () => done(answer));
      row.appendChild(b);
    }
    box.appendChild(row);
    display.appendChild(box);
    box.scrollIntoView({ block: 'end' });
    if (signal) { if (signal.aborted) onAbort(); else signal.addEventListener('abort', onAbort); }
  });
}

module.exports = { createMcpPicker, askInChat };
