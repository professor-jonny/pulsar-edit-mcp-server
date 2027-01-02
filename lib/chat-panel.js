'use strict';

const fs   = require('fs');
const path = require('path');
const { marked } = require('marked');
const DOMPurify = require('dompurify');
const { handleSendMessage, cancelChat, fetchModels, modelToolSupport, clearContextHistory, clearMcpTools } = require('./chat-functions');
const { createServerPicker } = require('./server-picker');
const { setModel } = require('./llm-servers');
const { addTextMenu } = require('./text-menu');
const { createHub } = require('./mcp-hub'); // U6: other MCP servers
const { createMcpPicker, askInChat } = require('./mcp-picker');
const { runFromChat, listProcedures } = require('./procedures'); // @//name runs a procedure without the model

class ChatPanel {
  constructor(serializedState) {
    this.element = document.createElement('div');
    this.element.classList.add('chat-panel', 'settings-view');

    // Pending images attached to the next message [{dataUrl, mimeType, name}]
    this._pendingImages = [];

    const chatDisplay = document.createElement('div');
    chatDisplay.id = 'chat-display';
    chatDisplay.classList.add('chat-display');
    chatDisplay.setAttribute('tabindex', '-1');

    const topDisplay = document.createElement('div');
    topDisplay.classList.add('top-display');

    const clearButton = document.createElement('button');
    clearButton.id = 'clear-button';
    clearButton.textContent = 'Clear';
    clearButton.classList.add('btn', 'btn-error', 'top-button');
    clearButton.addEventListener('click', () => {
      chatDisplay.innerHTML = '';
      clearContextHistory();
    });

    const thinkingIndicator = document.createElement('div');
    thinkingIndicator.classList.add('thinking-indicator');
    const thinkingIcon = document.createElement('div');
    thinkingIcon.classList.add('thinking-icon');
    thinkingIcon.style.display = 'none';
    thinkingIndicator.appendChild(thinkingIcon);

    // ── image preview strip ─────────────────────────────────────────────────
    // Shown above the textarea when images are queued
    const imagePreviewStrip = document.createElement('div');
    imagePreviewStrip.id = 'image-preview-strip';
    imagePreviewStrip.classList.add('image-preview-strip');
    imagePreviewStrip.style.display = 'none';
    this._imagePreviewStrip = imagePreviewStrip;

    const chatInputContainer = document.createElement('div');
    chatInputContainer.id = 'chat-input-container';

    const chatInput = document.createElement('textarea');
    chatInput.rows = 3;
    chatInput.id = 'chat-input';
    chatInput.placeholder = 'Type your message… (paste or drop images to attach)';
    chatInput.classList.add('input-textarea','native-key-bindings');

    // ── model selector combobox (searchable, sorted, persistent) ─────────────
    // U4: each server remembers its own model
    this._serverPicker = createServerPicker({
      onChange: () => loadModels(true),
      onError: (message) => setTimeout(() => this.showError(message), 0),  // it can happen before the panel is built
    });
    this._modelSelectValue = this._serverPicker.current().model || '';
    // U2: only when the server says so; most say nothing
    const modelNote = document.createElement('div');
    modelNote.id = 'model-tools-note';
    modelNote.classList.add('model-tools-note');
    modelNote.textContent = 'This model cannot use tools: it can chat, but not read or edit files.';
    const showModelNote = () => { modelNote.style.display = modelToolSupport(this._modelSelectValue) === false ? '' : 'none'; };
    showModelNote();
    const saveModel = (id) => {
      this._modelSelectValue = id;
      showModelNote();
      const server = this._serverPicker.current();
      server.model = id;
      try { setModel(server.name, id); } catch (err) { this.showError(err.message); }
    };

    const modelCombo = document.createElement('div');
    modelCombo.id = 'model-combo';
    modelCombo.classList.add('model-combo');

    const modelInputRow = document.createElement('div');
    modelInputRow.classList.add('model-combo-row');

    const modelInput = document.createElement('input');
    modelInput.type = 'text';
    modelInput.id = 'model-combo-input';
    modelInput.classList.add('input-text', 'native-key-bindings');
    modelInput.placeholder = 'Search model…';
    modelInput.setAttribute('autocomplete', 'off');
    if (this._modelSelectValue) modelInput.value = this._modelSelectValue;

    const modelClearBtn = document.createElement('button');
    modelClearBtn.id = 'model-combo-clear';
    modelClearBtn.classList.add('model-combo-clear', 'btn', 'btn-xs');
    modelClearBtn.textContent = '✕';
    modelClearBtn.title = 'Clear model selection';
    modelClearBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      modelInput.value = '';
      saveModel('');
      modelInput.focus();
      renderModelList('');  // show full list after clearing
    });

    const modelDropdown = document.createElement('ul');
    modelDropdown.id = 'model-combo-list';
    modelDropdown.classList.add('model-combo-list');
    modelDropdown.style.setProperty('display', 'none', 'important');

    // Populate dropdown; allModelIds holds the sorted master list
    let allModelIds = [];
    let noModels = 'Loading the models...';  // why the list is empty
    const renderModelList = (filter) => {
      modelDropdown.innerHTML = '';
      if (!allModelIds.length) {
        // say why, instead of a box that does nothing
        const li = document.createElement('li');
        li.textContent = noModels;
        li.classList.add('model-combo-empty');
        li.addEventListener('mousedown', (e) => e.preventDefault());
        modelDropdown.appendChild(li);
        modelDropdown.style.setProperty('display', 'block', 'important');
        return;
      }
      const q = filter.toLowerCase();
      const label = (id) => (modelToolSupport(id) === false ? id + '  (no tools)' : id);
      const filtered = q ? allModelIds.filter(id => label(id).toLowerCase().includes(q)) : allModelIds;
      filtered.forEach(id => {
        const li = document.createElement('li');
        li.textContent = label(id);
        li.classList.add('model-combo-item');
        if (id === this._modelSelectValue) li.classList.add('selected');
        li.addEventListener('mousedown', (e) => {
          e.preventDefault();
          modelInput.value = id;
          saveModel(id);
          modelDropdown.style.setProperty('display', 'none', 'important');
        });
        modelDropdown.appendChild(li);
      });
      modelDropdown.style.setProperty('display', filtered.length ? 'block' : 'none', 'important');
    };

    modelInput.addEventListener('focus', () => {
      renderModelList(modelInput.value);
      // Models not loaded yet — retry fetch (e.g. apiKey set after panel opened)
      if (!allModelIds.length) loadModels(false);
    });
    // The box keeps the focus after a choice, so a click must open the list too
    modelInput.addEventListener('click', () => {
      renderModelList(modelInput.value);
    });
    modelInput.addEventListener('input', () => {
      renderModelList(modelInput.value);
    });
    modelInput.addEventListener('blur', () => {
      // Delay hide so mousedown on list item fires first
      setTimeout(() => { modelDropdown.style.setProperty('display', 'none', 'important'); }, 150);
    });

    // Reads the model list of the server in use. switched: another server was chosen, so show its model and any error.
    let loadCount = 0;
    const loadModels = async (switched) => {
      const server = this._serverPicker.current();
      const turn = ++loadCount;
      if (switched) {
        allModelIds = [];
        noModels = 'Loading the models...';
        this._modelSelectValue = server.model || '';
        modelInput.value = this._modelSelectValue;
      }
      modelInput.disabled = !!server.needsKey;
      if (server.needsKey) { modelInput.value = 'No API key set'; return; }
      modelInput.placeholder = 'Loading models…';
      const noneFrom = (why) => 'No models from ' + server.name + ': ' + why + (server.builtin ? '. Check the address in the settings of this package.' : '. Choose another LLM server below, for example Settings.');
      try {
        const models = await fetchModels(server);
        if (turn !== loadCount) return;  // another server was chosen meanwhile
        allModelIds = models.slice().sort((a, b) => a.localeCompare(b));
        noModels = noneFrom('its list is empty');
        if (allModelIds.length && !allModelIds.includes(this._modelSelectValue)) saveModel(allModelIds[0]);
        modelInput.value = this._modelSelectValue;
        showModelNote();
      } catch (err) {
        console.error('Could not load models:', err);
        if (turn === loadCount) noModels = noneFrom(err.message);
        if (switched && turn === loadCount) this.showError('Could not load the models of ' + server.name + ': ' + err.message);
      } finally {
        if (turn === loadCount) {
          modelInput.placeholder = 'Search model…';
          if (modelDropdown.style.display === 'block') renderModelList(modelInput.value); // an open list fills in by itself
        }
      }
    };
    loadModels(false);

    modelInputRow.appendChild(modelInput);
    modelInputRow.appendChild(modelClearBtn);
    modelCombo.appendChild(modelInputRow);
    modelCombo.appendChild(modelDropdown);
    modelCombo.appendChild(modelNote);

    // ── @// shortcut system ───────────────────────────────────────────────────
    // Parse shortcuts.md from project root. Format:
    //   @//name {
    //     freeform prompt text
    //   }
    const getShortcutsPath = () => {
      const roots = atom.project.getPaths();
      return (roots && roots.length) ? path.join(roots[0], 'shortcuts.md') : null;
    };

    const SHORTCUTS_SAMPLE = [
      '@//start {',
      '  read session notes',
      '  get repo map',
      '}',
      '',
      '@//audit-c {',
      '  run checkpatch on the active file and summarise violations by severity',
      '  run namingcheck and report any issues',
      '  fix all ERROR level violations first then WARNING level',
      '}',
      '',
      '@//fix-errors {',
      '  run checkpatch on the active file, fix all ERROR level style violations only',
      '}',
      '',
      '@//check-docs {',
      '  run check-function-docs on the active file and report missing or wrong-style docs',
      '  then run insert-function-doc for each function flagged as missing',
      '}',
      '',
      '@//session-end {',
      '  write session notes summarising what was done and the current version',
      '  call get-edit-stats and add the totals to the notes (do not reset them)',
      '}',
    ].join('\n');

    const ensureShortcutsFile = () => {
      const shortcutsFile = getShortcutsPath();
      if (!shortcutsFile) return;
      if (!fs.existsSync(shortcutsFile)) {
        try {
          fs.writeFileSync(shortcutsFile, SHORTCUTS_SAMPLE + '\n', 'utf8');
        } catch (e) {
          console.warn('pulsar-edit-mcp-server: could not create shortcuts.md:', e.message);
        }
      }
    };

    const parseShortcuts = () => {
      const shortcutsFile = getShortcutsPath();
      if (!shortcutsFile) return [];
      let text;
      try {
        text = fs.readFileSync(shortcutsFile, 'utf8');
      } catch (e) {
        return null;  // null = file not found, distinct from [] = file found but empty
      }
      const shortcuts = [];
      const re = /^@\/\/([^\s{]+)\s*\{([\s\S]*?)\}/gm;
      let match;
      while ((match = re.exec(text)) !== null) {
        shortcuts.push({ name: match[1].trim(), body: match[2].trim() });
      }
      return shortcuts;
    };

    // Shortcut dropdown element
    const shortcutDropdown = document.createElement('ul');
    shortcutDropdown.id = 'shortcut-dropdown';
    shortcutDropdown.classList.add('shortcut-dropdown');
    shortcutDropdown.style.setProperty('display', 'none', 'important');

    const renderShortcutList = (shortcuts, filter) => {
      shortcutDropdown.innerHTML = '';
      const q = filter.toLowerCase();
      const filtered = q ? shortcuts.filter(s => s.name.toLowerCase().includes(q)) : shortcuts;
      if (filtered.length === 0) {
        const li = document.createElement('li');
        li.classList.add('shortcut-item', 'shortcut-empty');
        li.textContent = shortcuts === null ? 'No shortcuts.md found in project root' : 'No matches';
        shortcutDropdown.appendChild(li);
      } else {
        filtered.forEach(s => {
          const li = document.createElement('li');
          li.classList.add('shortcut-item');
          li.textContent = `@//${s.name}`;
          li.title = s.body;
          li.addEventListener('mousedown', (e) => {
            e.preventDefault();
            // Suppress input event re-trigger before changing value
            _shortcutActive = false;
            shortcutDropdown.style.setProperty('display', 'none', 'important');
            // Replace the @//... trigger text with the shortcut body
            const val = chatInput.value;
            const triggerRe = /@\/\/\S*$/;
            // a procedure keeps its name in the box (Enter then runs it); a shortcut expands to its prompt
            chatInput.value = val.replace(triggerRe, '') + (s.procedure ? `@//${s.name}` : s.body);
            chatInput.selectionStart = chatInput.selectionEnd = chatInput.value.length;
            chatInput.focus();
          });
          shortcutDropdown.appendChild(li);
        });
      }
      shortcutDropdown.style.setProperty('display', 'block', 'important');
    };

    // Track whether shortcut picker is active
    let _shortcutActive = false;

    // Accept chat message with enter key; intercept @// shortcut trigger
    chatInput.addEventListener('keydown', (event) => {
      if (_shortcutActive) {
        if (event.key === 'Escape') {
          event.preventDefault();
          shortcutDropdown.style.setProperty('display', 'none', 'important');
          _shortcutActive = false;
          return;
        }
        if (event.key === 'Enter') {
          // If dropdown is showing, first Enter selects the focused/first item rather than sending
          const first = shortcutDropdown.querySelector('.shortcut-item:not(.shortcut-empty)');
          if (first) {
            event.preventDefault();
            first.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            _shortcutActive = false;
            return;
          }
        }
      }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        this.handleSend();
      }
    });

    // Watch input for @// trigger sequence
    chatInput.addEventListener('input', () => {
      const val = chatInput.value;
      const triggerMatch = val.match(/@\/\/(\S*)$/);
      if (triggerMatch) {
        _shortcutActive = true;
        const shortcuts = parseShortcuts();
        const root = atom.project.getPaths()[0];
        const procedures = root ? listProcedures(root).map(p => ({ name: p.name, body: p.description, procedure: true })) : [];
        renderShortcutList(procedures.concat(shortcuts || []), triggerMatch[1]);
      } else {
        _shortcutActive = false;
        shortcutDropdown.style.setProperty('display', 'none', 'important');
      }
    });

    chatInput.addEventListener('blur', () => {
      setTimeout(() => {
        shortcutDropdown.style.setProperty('display', 'none', 'important');
        _shortcutActive = false;
      }, 150);
    });

    // ── image paste ──────────────────────────────────────────────────────────
    // Listen on document at capture phase — Pulsar has its own capture listeners
    // on the workspace element that fire before this.element handlers, so we must
    // go higher. Guard with panel membership check so we only act when focus is
    // inside our panel.
    this._pasteHandler = (event) => {
      if (!this.element.contains(document.activeElement) &&
          !this.element.contains(event.target)) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      let hasImage = false;
      for (const item of items) {
        if (item.type.startsWith('image/')) { hasImage = true; break; }
      }
      if (!hasImage) return;   // let text paste fall through to textarea normally
      event.preventDefault();
      event.stopImmediatePropagation();
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) this._attachImageFile(file);
        }
      }
    };
    document.addEventListener('paste', this._pasteHandler, true);  // document capture — beats everything

    // ── drag-and-drop: images attach, other files insert path ───────────────
    chatInput.addEventListener('dragover', (event) => {
      event.preventDefault();
    }, true);
    chatInput.addEventListener('drop', (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const files = event.dataTransfer?.files;
      if (!files || files.length === 0) return;
      for (const file of files) {
        if (file.type.startsWith('image/')) {
          this._attachImageFile(file);
        } else {
          // Insert file path at cursor position
          const path = file.path || file.name;
          const start = chatInput.selectionStart;
          const end = chatInput.selectionEnd;
          chatInput.value = chatInput.value.slice(0, start) + path + chatInput.value.slice(end);
          chatInput.selectionStart = chatInput.selectionEnd = start + path.length;
        }
      }
    }, true);   // capture phase

    const sendButton = document.createElement('button');
    sendButton.textContent = 'Send';
    sendButton.id = 'send-button';
    sendButton.classList.add('btn','btn-primary');
    sendButton.addEventListener('click', () => this.handleSend());

    // U3: takes the place of Send while a reply or a tool call is running
    const cancelButton = document.createElement('button');
    cancelButton.textContent = 'Cancel';
    cancelButton.id = 'cancel-button';
    cancelButton.classList.add('btn', 'btn-warning');
    cancelButton.style.display = 'none';
    cancelButton.addEventListener('click', () => cancelChat());
    this._sendButton = sendButton;
    this._cancelButton = cancelButton;
    this._busy = false;

    // Wrap textarea + shortcut dropdown in a relative-positioned div
    // so the dropdown can be position:absolute and float above the textarea
    const chatInputWrapper = document.createElement('div');
    chatInputWrapper.classList.add('chat-input-wrapper');
    chatInputWrapper.appendChild(chatInput);
    chatInputWrapper.appendChild(shortcutDropdown);

    // U6: the chat talks to the hub, which adds the tools of other MCP servers to ours
    this._hub = createHub({
      ask: (question) => askInChat(chatDisplay, question),
      onNote: (message) => this.showError(message),
      onStatus: () => this._mcpPicker && this._mcpPicker.render(),
    });
    this._mcpPicker = createMcpPicker({ hub: this._hub, onError: (message) => this.showError(message) });

    this.modelCombo = modelCombo;
    chatInputContainer.appendChild(imagePreviewStrip);
    chatInputContainer.appendChild(chatInputWrapper);
    chatInputContainer.appendChild(sendButton);
    chatInputContainer.appendChild(cancelButton);
    chatInputContainer.appendChild(modelCombo);
    chatInputContainer.appendChild(this._serverPicker.element);
    chatInputContainer.appendChild(this._mcpPicker.element);

    topDisplay.appendChild(thinkingIndicator);
    topDisplay.appendChild(clearButton);

    this.element.appendChild(topDisplay);
    this.element.appendChild(chatDisplay);
    this.element.appendChild(chatInputContainer);

    // First-open hint (2026-11-04): the @// shortcut dropdown is easy to miss, so say how to use it once,
    // when the panel is built. The Clear button removes it like any other line.
    const tip = document.createElement('div');
    tip.classList.add('chat-command-output', 'chat-command-info', 'chat-shortcut-tip');
    tip.textContent = 'Tip: type @// in the message box to list your procedures (procedures folder) and shortcuts (shortcuts.md), both in the project root.';
    chatDisplay.appendChild(tip);

    // Right-click context menu on the chat display — Copy and Select All
    this._commandsDisposable = atom.commands.add(this.element, {  // B5: store for dispose
      'chat-panel:copy':       () => document.execCommand('copy'),
      'chat-panel:cut':        () => document.execCommand('cut'),
      'chat-panel:select-all': () => {
        const focused = document.activeElement;
        if (focused && focused.id === 'chat-input') {
          focused.select();
        } else {
          const sel = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(this.element.querySelector('#chat-display'));
          sel.removeAllRanges();
          sel.addRange(range);
        }
      },
    });
    this._contextMenuDisposable = atom.contextMenu.add({  // B4: store for dispose
      '.chat-panel #chat-display': [
        { label: 'Copy',       command: 'chat-panel:copy' },
        { label: 'Select All', command: 'chat-panel:select-all' },
      ],
    });
    this._textMenu = addTextMenu(this.element, '.chat-panel'); // U7: Cut, Copy, Paste in every box

    // Create shortcuts.md with sample content if it doesn't exist yet
    ensureShortcutsFile();
  }

  // ── image attachment helpers ────────────────────────────────────────────────

  _attachImageFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const imgEntry = { dataUrl, mimeType: file.type, name: file.name || 'image' };
      this._pendingImages.push(imgEntry);
      this._renderImagePreview(imgEntry);
    };
    reader.readAsDataURL(file);
  }

  _renderImagePreview(imgEntry) {
    const strip = this._imagePreviewStrip;
    strip.style.display = 'flex';

    const wrapper = document.createElement('div');
    wrapper.classList.add('image-preview-item');

    const img = document.createElement('img');
    img.src = imgEntry.dataUrl;
    img.classList.add('image-preview-thumb');
    img.title = imgEntry.name;

    const removeBtn = document.createElement('button');
    removeBtn.textContent = '✕';
    removeBtn.classList.add('image-preview-remove', 'btn', 'btn-xs');
    removeBtn.addEventListener('click', () => {
      const idx = this._pendingImages.indexOf(imgEntry);
      if (idx !== -1) this._pendingImages.splice(idx, 1);
      wrapper.remove();
      if (this._pendingImages.length === 0) strip.style.display = 'none';
    });

    wrapper.appendChild(img);
    wrapper.appendChild(removeBtn);
    strip.appendChild(wrapper);
  }

  _clearPendingImages() {
    this._pendingImages = [];
    this._imagePreviewStrip.innerHTML = '';
    this._imagePreviewStrip.style.display = 'none';
  }

  // ── panel API ───────────────────────────────────────────────────────────────

  getTitle() {
    return 'LLM Chat';
  }

  getURI() {
    return 'atom://pulsar-edit-mcp-server/chat';
  }

  getDefaultLocation() {
    return 'right';
  }

  getAllowedLocations() {
    return ['left','right'];
  }

  getPreferredWidth() {
    return 300;
  }

  setMcpClient(inClient) {
    this.mcpClient = inClient;
    this._hub.setOwn(inClient);
    this._mcpWarnShown = false;
    clearMcpTools();  // force re-fetch of tool list from new MCP session
  }

  _setBusy(busy) {
    this._busy = busy;
    this._sendButton.style.display = busy ? 'none' : '';
    this._cancelButton.style.display = busy ? '' : 'none';
  }

  handleSend() {
    const chatInput = this.element.querySelector('#chat-input');
    const chatDisplay = this.element.querySelector('#chat-display');
    const model = (this._modelSelectValue || '').trim();
    const server = this._serverPicker.current();
    if (!chatInput.value && this._pendingImages.length === 0) return;  // nothing to send
    // "@//name" on its own runs procedures/<name>.proc.json directly: no model and no API key needed.
    const procedure = runFromChat(this, chatInput.value, atom.project.getPaths()[0]);
    if (procedure) {
      chatInput.value = '';
      procedure.catch(err => this.showError(err.message || 'Unexpected error'));
      return;
    }
    if (this._busy) return;  // one message at a time: the text stays in the box until the reply ends or is cancelled
    if (server.needsKey) {
      this.showError('No API key set — configure one in Settings → Pulsar Edit MCP Server.');
      return;
    }
    // mcpClient may be null — chat still works, tools just won't be available
    // Only warn once (flag cleared when mcpClient is set)
    if (!this.mcpClient && !this._mcpWarnShown) {
      this._mcpWarnShown = true;
      this.showError('⚠ MCP server not connected — tool use disabled. Chat messages will still send.');
    }
    const pendingImages = this._pendingImages.slice();
    this._clearPendingImages();
    this._setBusy(true);
    handleSendMessage(this, chatDisplay, marked, DOMPurify,
                      chatInput.value, model || "gpt-4o", this._hub, pendingImages, server)
      .catch(err => {
        this.thinkingOnOff(false);
        this.showError(err.message || 'Unexpected error');
      })
      .finally(() => this._setBusy(false));
    chatInput.value = '';
  }

  showError(message) {
    const chatDisplay = this.element.querySelector('#chat-display');
    const errDiv = document.createElement('div');
    errDiv.classList.add('chat-message', 'chat-error');
    errDiv.textContent = message;
    chatDisplay.appendChild(errDiv);
    chatDisplay.scrollTop = chatDisplay.scrollHeight;
  }

  // Called by mcp-registration run-command spawn handler for live stdout/stderr
  appendOutput(text, type) {
    const chatDisplay = this.element.querySelector('#chat-display');
    const div = document.createElement('div');
    div.classList.add('chat-command-output', `chat-command-${type}`);
    div.textContent = text;
    chatDisplay.appendChild(div);
    chatDisplay.scrollTop = chatDisplay.scrollHeight;
  }

  // Called by wrapHandler in mcp-registration when a tool throws unexpectedly
  appendFault(toolName, message) {
    const chatDisplay = this.element.querySelector('#chat-display');
    const div = document.createElement('div');
    div.classList.add('chat-command-fault');
    div.textContent = `⚠ Tool fault [${toolName}]: ${message}`;
    chatDisplay.appendChild(div);
    chatDisplay.scrollTop = chatDisplay.scrollHeight;
  }

  thinkingOnOff(inStatus) {
    const thinkingIcon = this.element.querySelector('.thinking-icon');
    if (!thinkingIcon) return;

    if (inStatus) {
      thinkingIcon.style.display = '';
      thinkingIcon.classList.add('is-animating');
    } else {
      thinkingIcon.style.display = 'none';
      thinkingIcon.classList.remove('is-animating');
    }
  }

  getElement() {
    return this.element;
  }

  destroy() {
    if (this._busy) cancelChat();  // a closed panel has no Cancel button left
    this._hub.close();
    this._textMenu.dispose();
    if (this._commandsDisposable)    { this._commandsDisposable.dispose();    this._commandsDisposable    = null; } // B5
    if (this._contextMenuDisposable) { this._contextMenuDisposable.dispose(); this._contextMenuDisposable = null; } // B4
    if (this._pasteHandler) {
      document.removeEventListener('paste', this._pasteHandler, true);
      this._pasteHandler = null;
    }
    this.element.remove();
  }
}

module.exports = ChatPanel;
