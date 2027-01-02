'use strict';
// U4: the server row of the chat panel: choose, add, edit and remove LLM servers (stored by lib/llm-servers.js).
const servers = require('./llm-servers');

function make(tag, id, classes, text) {
  const el = document.createElement(tag);
  el.id = id;
  el.className = classes;
  if (text) el.textContent = text;
  return el;
}

// onChange(server) runs when another server is in use, or the one in use was edited; onError(message) shows a mistake.
function createServerPicker({ onChange, onError }) {
  const element = make('div', 'server-picker', 'server-picker');
  const row = make('div', 'server-row', 'model-combo-row');
  const select = make('select', 'server-select', 'input-select server-select');
  select.title = 'LLM server';
  const addBtn = make('button', 'server-add', 'btn btn-xs', 'Add');
  const editBtn = make('button', 'server-edit', 'btn btn-xs', 'Edit');
  const removeBtn = make('button', 'server-remove', 'btn btn-xs', 'Remove');
  [select, addBtn, editBtn, removeBtn].forEach((el) => row.appendChild(el));

  const form = make('div', 'server-form', 'server-form');
  const input = (id, placeholder, type) => {
    const el = make('input', id, 'input-text native-key-bindings');
    el.type = type || 'text';
    el.placeholder = placeholder;
    form.appendChild(el);
    return el;
  };
  const nameInput = input('server-name', 'Name');
  const urlInput = input('server-url', 'Address, for example http://localhost:8080');
  const keyInput = input('server-key', '', 'password');
  const buttons = make('div', 'server-form-buttons', 'model-combo-row');
  const saveBtn = make('button', 'server-save', 'btn btn-xs btn-primary', 'Save');
  const cancelBtn = make('button', 'server-cancel', 'btn btn-xs', 'Close');
  buttons.appendChild(saveBtn);
  buttons.appendChild(cancelBtn);
  form.appendChild(buttons);
  form.style.display = 'none';
  element.appendChild(make('div', 'server-title', 'mcp-title', 'LLM server (runs the model)'));
  element.appendChild(form);
  element.appendChild(row);

  let server = servers.settingsServer();
  let editing = null; // the server in the form, null for a new one

  const refresh = () => {
    const list = servers.load();
    server = list.servers.find((s) => s.name === list.selected);
    select.innerHTML = '';
    for (const s of list.servers) {
      const option = document.createElement('option');
      option.value = s.name;
      option.textContent = s.name;
      select.appendChild(option);
    }
    select.value = server.name;
    editBtn.disabled = removeBtn.disabled = !!server.builtin;
  };
  const attempt = (fn) => { try { fn(); return true; } catch (e) { onError(e.message); return false; } };
  const openForm = (s) => {
    editing = s;
    nameInput.value = s ? s.name : '';
    urlInput.value = s ? s.url : '';
    keyInput.value = '';
    keyInput.placeholder = s && s.apiKey ? 'API key (empty: keep the saved one)' : 'API key (may be empty for a local server)';
    form.style.display = '';
    nameInput.focus();
  };
  const closeForm = () => { form.style.display = 'none'; keyInput.value = ''; };
  const change = (fn) => {
    if (!attempt(() => { fn(); refresh(); })) return;
    closeForm();
    onChange(server);
  };

  select.addEventListener('change', () => change(() => servers.select(select.value)));
  addBtn.addEventListener('click', () => openForm(null));
  editBtn.addEventListener('click', () => openForm(server));
  cancelBtn.addEventListener('click', closeForm);
  saveBtn.addEventListener('click', () => change(() => {
    const saved = servers.save({ name: nameInput.value, url: urlInput.value, apiKey: keyInput.value || (editing ? editing.apiKey : '') }, editing ? editing.name : undefined);
    servers.select(saved.name);
  }));
  removeBtn.addEventListener('click', () => {
    const answer = atom.confirm({ message: 'Remove the server ' + server.name + '?', detailedMessage: 'Its address, API key and model are deleted from the list.', buttons: ['Remove', 'Cancel'] });
    if (answer === 0) change(() => servers.remove(server.name));
  });

  attempt(refresh);
  return {
    element,
    // the settings are read again each time, so a changed key or address counts at once
    current: () => (server.builtin ? servers.settingsServer() : server),
  };
}

module.exports = { createServerPicker };
