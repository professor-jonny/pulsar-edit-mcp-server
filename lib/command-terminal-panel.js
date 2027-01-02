'use strict';

// CommandTerminalPanel — a dockable pane, separate from the LLM chat panel,
// that shows live output from run-command's spawned process and lets the
// user type input directly into the process's stdin (Enter to send, or
// close stdin/EOF explicitly). This exists because neither Claude Code nor
// Cline can detect or supply input to a process blocked reading stdin —
// they only hang or time out. Since run-command already spawns a real
// child process inside Pulsar, this panel gives a genuine interactive
// channel instead of just better failure handling.
//
// One panel instance is reused across command runs (like ChatPanel);
// attachProcess() rebinds it to a new proc each time run-command spawns one.

const { addTextMenu } = require('./text-menu');

class CommandTerminalPanel {
  constructor(serializedState) {
    this.element = document.createElement('div');
    this.element.classList.add('command-terminal-panel', 'settings-view');

    this._proc = null;
    this._pendingConfirms = new Set(); // finish() callbacks of open askConfirm prompts

    const topDisplay = document.createElement('div');
    topDisplay.classList.add('top-display');

    this._statusLabel = document.createElement('span');
    this._statusLabel.classList.add('command-terminal-status');
    this._statusLabel.textContent = 'No command running';
    topDisplay.appendChild(this._statusLabel);

    const clearButton = document.createElement('button');
    clearButton.textContent = 'Clear';
    clearButton.classList.add('btn', 'btn-error', 'top-button');
    clearButton.addEventListener('click', () => {
      this._output.innerHTML = '';
    });
    topDisplay.appendChild(clearButton);

    this.element.appendChild(topDisplay);

    const output = document.createElement('div');
    output.id = 'command-terminal-output';
    output.classList.add('command-terminal-output');
    output.setAttribute('tabindex', '-1');
    this._output = output;
    this.element.appendChild(output);

    // -- stdin input row -------------------------------------------------
    const inputRow = document.createElement('div');
    inputRow.id = 'command-terminal-input-row';
    inputRow.classList.add('command-terminal-input-row');

    const stdinInput = document.createElement('input');
    stdinInput.type = 'text';
    stdinInput.id = 'command-terminal-stdin';
    stdinInput.classList.add('input-text', 'native-key-bindings');
    stdinInput.placeholder = 'Type input for the running command and press Enter…';
    stdinInput.disabled = true;
    this._stdinInput = stdinInput;

    stdinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.sendLine(stdinInput.value);
        stdinInput.value = '';
      }
    });

    const sendBtn = document.createElement('button');
    sendBtn.textContent = 'Send';
    sendBtn.classList.add('btn', 'btn-primary');
    sendBtn.disabled = true;
    this._sendBtn = sendBtn;
    sendBtn.addEventListener('click', () => {
      this.sendLine(stdinInput.value);
      stdinInput.value = '';
      stdinInput.focus();
    });

    const eofBtn = document.createElement('button');
    eofBtn.textContent = 'Close stdin (EOF)';
    eofBtn.title = "Signal end-of-input to the running command, e.g. if it is blocked waiting for input you don't need to give.";
    eofBtn.classList.add('btn');
    eofBtn.disabled = true;
    this._eofBtn = eofBtn;
    eofBtn.addEventListener('click', () => {
      this.closeStdin();
    });

    inputRow.appendChild(stdinInput);
    inputRow.appendChild(sendBtn);
    inputRow.appendChild(eofBtn);
    this.element.appendChild(inputRow);
    this._textMenu = addTextMenu(this.element, '.command-terminal-panel'); // U7: Cut, Copy, Paste in the box
  }

  // -- called by run-command's spawn handler --------------------------------
  attachProcess(proc, { command, cwd } = {}) {
    this._proc = proc;
    this._statusLabel.textContent = `Running: ${command || '(command)'}${cwd ? '  —  ' + cwd : ''}`;
    this._stdinInput.disabled = false;
    this._sendBtn.disabled = false;
    this._eofBtn.disabled = false;
    this._stdinInput.value = '';
    this._stdinInput.focus();

    const onEnd = () => {
      this._stdinInput.disabled = true;
      this._sendBtn.disabled = true;
      this._eofBtn.disabled = true;
      this._statusLabel.textContent = `Finished: ${command || '(command)'}`;
      if (this._proc === proc) this._proc = null;
    };
    proc.once('close', onEnd);
    proc.once('error', onEnd);
  }

  sendLine(text) {
    if (!this._proc || !this._proc.stdin || this._proc.stdin.destroyed) return;
    try {
      this._proc.stdin.write(text + '\n');
      this.appendOutput('> ' + text, 'stdin-echo');
    } catch (_) { /* pipe already closed — ignore */ }
  }

  closeStdin() {
    if (!this._proc || !this._proc.stdin || this._proc.stdin.destroyed) return;
    try {
      this._proc.stdin.end();
      this.appendOutput('[stdin closed]', 'info');
    } catch (_) { /* ignore */ }
    this._stdinInput.disabled = true;
    this._sendBtn.disabled = true;
    this._eofBtn.disabled = true;
  }

  // -- destructive-command approval (see lib/command-confirm.js) -------------------
  // Shows the command with Run / Cancel buttons and resolves 'approved' | 'declined' | 'timeout' | 'closed'.
  // Only a click on Run approves; a timer, a destroyed panel or anything else resolves to an outcome that
  // does NOT run the command. The command text is set with textContent, never innerHTML.
  askConfirm(command, { cwd, timeoutMs = 45000 } = {}) {
    const ms = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 45000;
    return new Promise((resolve) => {
      let done = false;
      let timer = null;

      const row = document.createElement('div');
      row.classList.add('command-terminal-line', 'command-terminal-confirm');

      const msg = document.createElement('div');
      msg.textContent = 'Destructive command - approve to run it:';
      row.appendChild(msg);

      const code = document.createElement('code');
      code.textContent = command;
      row.appendChild(code);

      if (cwd) {
        const where = document.createElement('div');
        where.textContent = 'in ' + cwd;
        row.appendChild(where);
      }

      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;gap:6px;margin-top:6px';

      const runBtn = document.createElement('button');
      runBtn.textContent = 'Run';
      runBtn.title = 'Run this destructive command';
      runBtn.classList.add('btn', 'btn-error');

      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = 'Cancel';
      cancelBtn.title = 'Do not run it';
      cancelBtn.classList.add('btn');

      const answers = {
        approved: 'Approved: the command will run.',
        declined: 'Declined: the command was not run.',
        timeout: 'No answer in time: the command was not run.',
        closed: 'Panel closed: the command was not run.',
      };
      const finish = (outcome) => {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        this._pendingConfirms.delete(finish);
        row.remove();
        this.appendOutput(answers[outcome] || answers.declined, 'info');
        if (outcome !== 'approved') this._statusLabel.textContent = 'Not run: ' + command;
        resolve(outcome);
      };

      runBtn.addEventListener('click', () => finish('approved'));
      cancelBtn.addEventListener('click', () => finish('declined'));
      btnRow.appendChild(runBtn);
      btnRow.appendChild(cancelBtn);
      row.appendChild(btnRow);

      this._pendingConfirms.add(finish);
      this._statusLabel.textContent = 'Waiting for your approval: ' + command;
      this._output.appendChild(row);
      this._output.scrollTop = this._output.scrollHeight;
      timer = setTimeout(() => finish('timeout'), ms);
    });
  }

  // Same call signature as ChatPanel.appendOutput so run-command can write
  // to whichever panel(s) it's configured to use with one call shape.
  appendOutput(text, type) {
    const div = document.createElement('div');
    div.classList.add('command-terminal-line', `command-terminal-${type}`);
    div.textContent = text;
    this._output.appendChild(div);
    this._output.scrollTop = this._output.scrollHeight;
  }

  // -- panel API -------------------------------------------------------------

  getTitle() {
    return 'Command Output';
  }

  getURI() {
    return 'atom://pulsar-edit-mcp-server/command-terminal';
  }

  getDefaultLocation() {
    return 'bottom';
  }

  getAllowedLocations() {
    return ['bottom', 'left', 'right'];
  }

  getPreferredHeight() {
    return 260;
  }

  getElement() {
    return this.element;
  }

  // No serialize() on purpose (2026-11-15), the same as ChatPanel. It used to return
  // { deserializer: 'CommandTerminalPanel' } but nothing registered that deserializer, so Pulsar logged
  // "No deserializer found" on every start and dropped the saved item. activate() re-creates the panel by URI,
  // and Pulsar remembers where a panel was last placed by its URI (workspace itemLocationStore), so nothing is lost.

  destroy() {
    // Answer every open approval prompt so no run-command call is left hanging.
    for (const finish of Array.from(this._pendingConfirms)) finish('closed');
    this._textMenu.dispose();
    this.element.remove();
  }
}

module.exports = CommandTerminalPanel;
