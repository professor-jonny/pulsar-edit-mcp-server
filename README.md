# Pulsar Edit MCP Server & LLM Coding Assistant

An MCP (Model Context Protocol) server and built-in chat panel that let an LLM read and edit code in the [Pulsar](https://github.com/pulsar-edit) editor. Use the built-in chat panel or any MCP client, for example [AnythingLLM](https://github.com/Mintplex-Labs/anything-llm) or [Claude.ai](https://claude.ai).

The tools came from Ghidra, Cline and Claude Code workflows and were extended with failure diagnosis, edit statistics and persistent notes. Every feature answers an LLM edit failure that was measured, not guessed at; the analysis is in [LLM-FAILURE-MODES.md](LLM-FAILURE-MODES.md).

> **Beta software**  --  tested but not production-hardened. Bug reports and suggestions are welcome.

## Status (version 0.29.0)

| | |
|---|---|
| Tools | 59 in the tool catalogue (34 on by default, 25 in groups that are off by default), plus `run-command`, `command-status`, `enable-group`, `get-repo-map`, `close-file`, `goto-focus`, `get-project-paths` and `add-project-path`, which are always available |
| Off by default | `checkpoints`, `debugging`, `ghidra`, `kernelChecks`, `fileAdmin`, `advancedEdit` (turn one on with `enable-group`, no restart needed) |
| Tool definitions | about 36,800 JSON characters served by `tools/list` for the 42 tools that are on by default (measured 2027-01-02 with `node test/live/tool-sizes.js`) |
| Source | `lib/` has 84 modules; `lib/mcp-registration.js` is about 6,300 lines and holds the handlers |
| Tests | 146 test files, 6,971 checks, 0 failing (`npm test`, or `node test/check.js` before restarting Pulsar) |
| Open work | [TODO.md](TODO.md) (open items only) |
| History | [CHANGELOG.md](CHANGELOG.md) |

Recent changes worth knowing about (details in the CHANGELOG):

- **Fixed: an open tab could be saved over newer text on disk**, after a command had changed the file. Update if you use an older version.
- `grep-project` and regex searches are much faster in big projects.
- The boxes of the chat panel and the Command Output panel have Paste in the right-click menu.
- **Fixed: an edit could change the wrong lines.** The automatic retry that ignores indentation or Unicode look-alikes (`replace`, `insert`, `apply-patch`) could land on other lines when the file had arrows, box-drawing lines or zero-width characters above the match, or an earlier line that began the same. Update if you use an older version.
- **Fixed: `restore-checkpoint` could overwrite another file** when that was the active one. It now refuses.
- After a failed edit only the wrong field has to be sent again, and a search can be repeated by sending only what changes.
- `view-panel` (group `debugging`) gives a client the text of this package's own panels.
- Every tool and every kind of failure is counted; the stats panel has a group Other tools. `list-checkpoints` is short.
- `get-compiler-diagnostics` with `scope:'project'` stays in one project and stops after 40 seconds.
- The chat panel can connect to other MCP servers by address, and asks before one of their tools runs.
- The chat panel says when a model cannot use tools, if its server tells.
- `reload-server` (group `debugging`) loads changed server code without a Pulsar restart, after you agree in Pulsar.
- `verify-file` checks one file in one call (structure, compiler, linter, kernel style) and shows what is new since the last git commit.
- A `run-command` that reaches its `timeout` ends the whole program, not only the shell. Output keeps special characters, and a file that PowerShell damaged is reported.
- `delete` with `inFunction` never matches text outside that function.
- The chat panel has a Cancel button and a list of LLM servers, each with its own API key and model.
- Tool definitions are about a quarter smaller; `apply-patch` and `replace-all` moved to the `advancedEdit` group, which is off by default.
- `grep-file` and `grep-project` give the same lines, counts and context as GNU grep 3.11, and `grep-project` only names a matching binary file.
- The stats panel and `run-command` show which project files a shell command changed.
- `execute` runs a short JavaScript program in a sandbox that calls the tools and returns only what it needs; `batch` runs a fixed list of calls.
- `run-command` has `background:true` (read it with `command-status`), `window:true`, and git checkpoints before each command.
- `@//name` in the chat panel runs a saved procedure with no model.
- The server accepts connections from this computer only, and edit tools refuse a file that is not valid UTF-8.
- `replace` takes `startContent` + `endContent` to replace a whole block without quoting it, and `edits:[{old_str,new_str},...]` for several literal edits in one all-or-nothing step, with `dryRun` and `backup:true`.
- Whole-line `replace`, `apply-patch` and end-of-file `insert` keep each line's own LF or CRLF ending, in files with mixed endings too.
- `apply-patch` was fixed and live-tested: fuzzy rescue, `confirm:true`, and a refusal if the file changed since the preview.
- Edit tools no longer take regex; use `sed`. `grep-file` and `grep-project` use POSIX regex like plain `grep`.
- `get-repo-map`, `replace-across-files`, `grep-project` and `get-project-files` are scoped to one project (the one holding the active file, or `project:"name"`), and stay inside their budgets.
- `session-notes` is stored one file per project folder.

## What makes this different

Most MCP servers expose editor actions and stop there. This one treats LLM edit failures as a first-class problem.

- **Content-anchored editing.** `inFunction`, `afterString`/`beforeString`, `afterFunction`/`beforeFunction`, `afterSymbol`/`beforeSymbol`, `betweenHint`, `banner`, `ifdefBlock` and `occurrence:N` find the place by content, so edits do not drift when lines move. `afterLine`/`beforeLine` are search windows, not positions: the text must still match inside them.
- **It refuses instead of guessing.** An ambiguous match, a hit glued to a longer identifier, a match only found outside the narrowed scope, a trailing-comment mismatch and a regex given to an edit tool are all refused with nothing written, and the response says why.
- **Failures name their cause.** A miss reports whitespace or Unicode differences line by line, how many lines matched before it diverged, a similarity score, the closest area, and where the text exists if it is elsewhere. A mid-line `old_str` given to a whole-line edit is named as that, with the two ways to fix it.
- **Cheap corrections.** After a failed `replace`, `insert` or `replace-function-body` the reply names the field that was wrong; resend just `{ filePath, <that field> }` and the server merges it into the failed call, so the new text is not sent twice. To repeat a `grep-file`, `grep-project` or `search-functions` search, leave out `query` and send only what changes, e.g. `{ caseSensitive:false }`. After an `insert` preview, send `{ filePath, commitLastPreview:true }`.
- **Rescue where it is safe.** One automatic retry for indentation and Unicode differences inside the narrowed scope; two candidates mean refusal. `fuzzyWhitespace` and `fuzzyContent` can also be asked for explicitly.
- **Every edit is checked afterwards.** A structure check (braces, block comments, `#if`/`#endif`) reports damage introduced by this edit only; `.c`/`.h` edits get a kernel style check; linter diagnostics are appended for the lines touched. The commit step re-verifies the exact text in the live buffer before writing, and edits are saved.
- **The model can read its own failure data.** `get-edit-stats` (per tool and per reason) and `get-failure-log` (structured fault records) let the agent change strategy mid-session.
- **Persistent project memory.** `session-notes` carries lessons between sessions, one file per project.
- **Edits never touch your active tab.** Every edit tool works on a `filePath`; closed files are edited through a buffer with full undo and no tab.

Screenshots:

<img src="https://github.com/user-attachments/assets/52c74f89-d76f-4faa-9265-009bdc78c32c" width="700" />

**AnythingLLM external client:**

<img src="https://github.com/user-attachments/assets/5e796c45-c0e8-4e15-a9db-1b5dcb27057d" width="700" />

**Shortcut use:**

<img src="https://github.com/professor-jonny/pulsar-edit-mcp-server/blob/main/assets/shortcut_use.jpg" width="700" />

**Stats panel:**

<img src="https://github.com/professor-jonny/pulsar-edit-mcp-server/blob/main/assets/stats.jpg" width="700" />

**Fault Log:**

<img src="https://github.com/professor-jonny/pulsar-edit-mcp-server/blob/main/assets/fault_log.jpg" width="700" />

**Fault Log Entry:**

<img src="https://github.com/professor-jonny/pulsar-edit-mcp-server/blob/main/assets/fault_log_entry.jpg" width="700" />

---

## Installation

```sh
ppm install https://github.com/professor-jonny/pulsar-edit-mcp-server
```

Start the server with **Packages → MCP Server → Listen**, or turn on **Auto-Start**. A **`MCP:On`** tile appears in the bottom-left status bar while it runs; click it to toggle the server.

### Settings

| Setting | Default | Description |
|---|---|---|
| MCP Server Port | `3000` | Port the server listens on |
| OpenAI API Endpoint | `https://api.openai.com` | Base URL for the built-in chat (everything before `/v1/chat/completions`). Needs a restart |
| API Key | _(empty)_ | API key for the built-in chat |
| Auto-Start MCP Server | `false` | Start the server when Pulsar opens |
| Focus Edited File | `true` | After an LLM edit, bring the edited file's tab to the front. Closed files are always edited silently. Toggle with **Packages → MCP Server → Toggle Focus Edited File** |
| Max Tokens | `4096` | Maximum tokens for built-in chat replies |
| Show Chat Panel on Startup | `true` | Open the built-in chat panel when Pulsar launches |
| Sound and Taskbar Flash for Destructive-Command Approval | `true` | Chime and flash when `run-command` is waiting for your click on Run |
| Tool Groups | see below | Turn tool groups on or off to control token use |

### External client configuration

```json
{
  "mcpServers": {
    "pulsar-edit-mcp-server": {
      "url": "http://localhost:3000/mcp",
      "disabled": false,
      "alwaysAllow": [],
      "type": "streamable"
    }
  }
}
```

MCP sessions live in memory. After a Pulsar restart or package reload the server answers an old session id with `404` / JSON-RPC `-32001` "Session not found" so the client re-initialises; expect the first one or two calls after a reload to fail with a connector error, then retry.

---

## Tool groups

Disabling a group in **Settings → Tool Groups** takes effect when the client reconnects. `enable-group` turns a group on at runtime without a restart. Counts are from the live tool catalogue.

### Core (6, always on)

| Tool | Description |
|---|---|
| `get-file-summary` | Structure of a file: functions, includes, defines, TODOs |
| `save-all` | Save all modified editor tabs. A tab whose file is newer on disk, or gone, is not saved but listed in `notSaved` |
| `list-tools` | Every tool with its group and enabled state |
| `get-edit-stats` | Per-tool hits, failure reasons, hint usage. Compact by default (current session only, zero counters left out); `scope:'lifetime'` or `'both'`, `tool:'name'`, `full:true`, `reset:true`. `_faultTable` counts why edits failed, per reason and edit tool; `run_command.outcomes` counts files changed through the shell |
| `session-notes` | Persistent notes, one file per project; `append` and `replace-text` change part of one note, `read` with `index` returns one, a note's stable `id` works instead of `index`, and `export` copies a project's notes to TEMP (see [Session notes](#session-notes-and-edit-stats)) |
| `get-failure-log` | Query the structured fault log by `tool`, `reason`, `filePath`, `tail` |

`enable-group` is also always available.

### Edit (9)

| Tool | Description |
|---|---|
| `replace` | The default edit tool. `old_str` matches whole lines; `fragment:true` replaces just a part of a line or a multi-line span (hits glued to a longer identifier are refused unless `guardIdentifier:false`). Scope hints, `occurrence:N`, `fuzzyWhitespace`, `fuzzyContent`, `dryRun`. `edits:[{old_str,new_str}]` applies several literal edits together: one undo step, all or nothing, each must match exactly once, `dryRun` checks the whole set, `backup:true` copies the file to TEMP first. `startContent` + `endContent` instead of `old_str` replaces the block between two lines (`inclusive:false` keeps them). A whole-line replace keeps each line's LF or CRLF |
| `insert` | Insert lines by anchor (`afterFunction`/`beforeFunction`, `afterString`/`beforeString`, `afterSymbol`/`beforeSymbol`, `betweenHint`, `banner`, `ifdefBlock`, `afterContent`/`beforeContent`), or `endOfFile`/`startOfFile`. Positional `afterLine`/`beforeLine`/`onLine` (with `expectedContent`) drift after other edits. `dryRun`, then `commitLastPreview:true` |
| `delete` | Delete by content in six modes: `banner`, `ifdefBlock`, `inFunction`, `startContent`+`endContent`, `matchString` (`fragment:true` removes only the span), `startLine`+`endLine` (with `expectedContent`). Delete uses strict matching, no automatic rescue. Ambiguous anchors are refused with the candidate lines; an anchor that is only part of a line is refused with the `startLine`/`endLine` call that works |
| `sed` | GNU sed 4.9 scripts on one file, run by our own implementation (BRE, or ERE with `extended:true`, `s///` flags, addresses, `{ }`, hold space, `a`/`i`/`c`). Scope hints restrict the script to a region. `w W r R e` are refused |
| `replace-function-body` | Replace a named function's signature and body in one step; the function is found by the name in the first line of `newBody` |
| `write-file` | Write a whole file (`text`); a new path is created and opened, an existing file needs `overwrite:true` and goes through the buffer (undo works). A call with no `text` is refused |
| `read` | Read a section of any file without opening it, by the same anchors as the edit tools, or `startLine`/`endLine`, or `centerLine`/`nearLine` + `radius`. Ambiguous anchors are refused |
| `get-structural-anchors` | List section banners and `#ifdef` names to use as anchors |
| `get-selection` | The selected text and its range |

### Advanced edit (2, off by default)

| Tool | Description |
|---|---|
| `apply-patch` | Apply a unified diff to one file. Previews by default (`dryRun:true`). A failing hunk is retried with fuzzy, indent-aware matching and shown corrected; `confirm:true` applies the rescued version. For diffs from outside (for example `git diff`), not ones the model writes itself |
| `replace-all` | Replace every occurrence of a literal string in one file; `dryRun` shows the count and places |

### File operations (6)

| Tool | Description |
|---|---|
| `get-project-files` | List files under a project, optionally by glob |
| `list-project-functions` | Every function definition with line numbers |
| `file-line-count` | A file's line count without loading it |
| `replace-across-files` | Literal find and replace across project files. The first call previews; `confirm:true` commits. Edits go through buffers (undo kept) and each file is saved; a failed save is reported as `NOT SAVED` or `PARTLY SAVED` |
| `batch` | Run up to 25 tool calls in order in one request; stops at the first failure unless `stopOnError:false`, or on a client cancel |
| `execute` | Run a short JavaScript program (QuickJS sandbox: no files, process or network) that calls the tools with `call`/`tryCall`, with loops and filtering; only the return value and `log()` lines come back. Edits and commands included, one call at a time; a client cancel stops it. Limits: `timeoutMs`, `maxToolCalls`, `maxOutputChars` |

Also always available: `get-repo-map` (see Search), `get-project-paths`, `add-project-path`, and `run-command` with `command-status` (see [Command Output panel](#command-output-panel)).

### File admin (6, off by default)

`move-file`, `copy-file`, `create-folder`, `rename-folder` (open tabs are retargeted, undo history kept), `get-includes-and-defines` and `normalize-line-endings` (a file's line endings to LF or CRLF).

### Navigation (4)

`open-file`, `goto-line`, `list-open-files`, `get-file-info` (name, path, line count; for an open file also language, cursor and modified state). Also available: `close-file` and `goto-focus`.

### Search (2)

| Tool | Description |
|---|---|
| `grep-file` | Search one file. `contextLines`, `occurrence:N`, `wordRegexp`, `lineRegexp`, `invertMatch`, `onlyMatching`, `countOnly`. Buffer-first, so unsaved edits are seen |
| `grep-project` | Search the project; same options, plus `project:"name"` scoping, `glob` / `excludeGlob`, and `filesWithoutMatch` (like `grep -L`). In a glob, `**/` also matches no folder. A matching binary file is only named, in `binaryFilesMatched` |

`regex:true` is POSIX like `grep` (basic syntax; `extended:true` for `grep -E`), not JavaScript: `\d` is the letter d, `*?` is greedy, and a bare `| + ? ( ) { }` is literal in a basic regex. Matching is case-sensitive like `grep`; `caseSensitive:false` is `grep -i`, and a case-sensitive miss is re-run once ignoring case and reported. Without `regex:true` the query is a plain literal.

`get-repo-map` gives an Aider-style compressed index: symbols from tree-sitter (or regex for closed files), ranked by cross-file references, kept inside `maxTokens`, scoped to one project. It flags files with `[unicode]`, `[mojibake xN]` and `[crlf xN]`. Use it first on an unfamiliar project.

### Safety (2) and checkpoints (4, off by default)

`undo` and `redo` are on by default. They and `restore-checkpoint` save the file, and say `NOT SAVED` when they could not. `checkpoint`, `restore-checkpoint`, `list-checkpoints` and `diff-preview` are in the `checkpoints` group; checkpoints are in memory and are cleared when the server restarts; `reload-server` keeps them. Every `run-command` also takes one of each open file; `list-checkpoints` shows those as one entry per command, and with `name` the files of one. `restore-checkpoint` works on the active file and refuses a checkpoint of another file.

### Diagnostics (4)

| Tool | Description |
|---|---|
| `verify-file` | Structure, compiler, linter and kernel style of one file in one reply, showing only what is new since the last git commit or a checkpoint. A check that could not run is named, never taken for clean |
| `get-diagnostics` | Live linter diagnostics from linter-bundle, no save needed |
| `get-compiler-diagnostics` | Syntax check of the saved C/C++ file with gcc, clang or cl; `scope:'project'` checks the C/C++ files of one project for at most 40 seconds |
| `check-struct` | Absolute brace, block-comment and `#if` balance of a file |

### Kernel checks (4, off by default)

`checkpatch` (kernel style audit of a whole file), `namingcheck` (verb-tier names, camelCase, macro case) and `check-function-docs` (missing or wrong-style kernel-doc comments). `insert-function-doc` inserts a kernel-doc skeleton above a function. All four are for Linux-kernel-style C only.

### Debugging (2, off by default) and highlight (1)

`view-panel` (also in the `debugging` group) gives a client the text of a panel of this package: Edit Stats, Fault Log, the chat, Command Output, the open dialog or the last notifications. Nothing else can be read: not the settings, not editors, not typed text; keys are blanked. It also says when content is drawn past the edge of its box.

`reload-server` is for work on this package itself: it loads changed `lib/*.js` files without a Pulsar restart. Pulsar shows which files changed and asks; nothing is loaded unless you press Reload within 45 seconds. The same is in **Packages → MCP Server → Reload Changed Server Code...**. Connected clients, running background commands, statistics and checkpoints are kept, and a call that is running finishes on the old code, so other clients need not pause. A preview or failed edit that waits for its short follow-up call is forgotten; send the full call again. Code that does not load is refused and the old code goes on working. The panels, the package file and `mcp-ignore.js` still need a restart.

`get-debug-log` returns recent tool-call log entries (`tail`, `filter`, `clear`). `highlight-range` highlights a line range in the editor.

### Ghidra (6, off by default)

Tools for Ghidra-exported C: `list-functions`, `search-functions`, `get-function-body`, `get-xrefs`, `add-comment`, `get-function-list-with-comments`. Ghidra's decompiler output is pseudocode and not always valid C, so these pair with a real compiler (`gcc`/`clang`) and with `replace-function-body` for cleaning up decompiled functions one at a time.

---

## How edits behave

**Matching.** The shared engine (`lib/match-engine.js`) resolves the scope hints to one search window, matches inside it, re-verifies the target rows in the live buffer immediately before writing, and builds the response. Matching is tolerant of CR/LF differences, and new text takes the line ending of the text it replaces.

**Ambiguity.** More than one match with no scope hint is refused with every line number listed. An explicit `occurrence:N` is a deliberate choice and disables the guard; an N beyond the number of matches is refused, never clamped. `old_str:"count"` does not match inside `discount`, and a needle that appears twice on one line counts as two occurrences.

**Failure responses.** The first failure already explains why: whitespace or encoding differences, a partial match, a comment mismatch, text found outside the scope or elsewhere in the file, a similarity score, and the closest area. After repeated failures the response suggests a different tool. On a successful unhinted edit in a file over 300 lines it suggests a hint for next time.

**Failure log.** Every failed edit is written to `session/session-faults.ndjson` with the active hints, a diff against the closest buffer area, a preview and the proposed text. Hint failures are logged as `hintFault:<hint>:<variant>`. Read it with `get-failure-log` or **MCP: Show Fault Log...**.

**Response format.** Every edit returns the same shape, built in `lib/edit-response.js`:

```
✅ replace — line 42, +3 lines [fuzzyWhitespace]
🎨 style: [L2] wrong indentation
⚠️ struct: unmatched opening brace (net +1 { })
```

The warning lines are silent when clean.

**Lint and style.** Linter feedback is always on (the old `lint` parameter is accepted and ignored). It covers the rows the edit touched, plus or minus a few lines; `apply-patch`, `replace-all` and `sed` use the whole file but report only what the edit changed. For `.c`/`.h` files the kernel style checker runs on the added or changed lines only; `checkpatch` audits a whole file on demand. In a folder whose C files are clearly indented with spaces the check after an edit is skipped, because that is not kernel style. The inline and on-demand counters are separate in `get-edit-stats`.

**Unicode.** `fuzzyContent:true` compares after normalising smart quotes, dashes, non-breaking and zero-width spaces, and commits against the original text. `fuzzyWhitespace:true` ignores indentation when matching; `replace` also reindents the new text to the buffer's own whitespace.

**Buffers.** Edits go through the Pulsar buffer, so undo history is kept, and the file is saved after each edit. A buffer that is behind its file is refreshed first. When Pulsar holds unsaved text and the file on disk is newer, the edit is refused and the user has to choose. A file that is not open is edited through a background buffer with no tab. Preview any edit with `dryRun:true`.

**Mass edits.** `replace-across-files` can touch documentation or generated files if the scope is wide. Use `glob` and read the preview before `confirm:true`.

## Session notes and edit stats

These give the model memory across sessions. Suggested protocol (repeat it in your prompt or in `shortcuts.md`):

1. At the start call `session-notes({ action: "read" })`. With no `project` it reads the current project and lists the other projects that have notes; `project:"name"` reads one, `project:"all"` reads everything, `tail:N` limits it.
2. While working, if `replace` fails twice in a row call `get-edit-stats()` and read the failure class before retrying.
3. At the end call `session-notes({ action: "write", project: "<name>", note: "..." })` with what worked, what failed and what would have saved a retry. Counters are saved to `session/session-stats.json` automatically; only `reset:true` flushes the session into the lifetime totals.

Notes are NDJSON, one file per project folder, in `session/notes/`. `edit`, `delete` and `clear` need an explicit `project` and work by per-project index (shown as `[note N]`); deleting shifts later indexes down, so delete the highest index first. Keep one "current state" note updated in place rather than many parallel ones.

The stats panel (**Packages → MCP Server → Show Edit Stats...**) shows the same counters, grouped as Edit, Search, Nav / file, RE / Ghidra, Kernel, Shell and Other tools. Dry runs are counted separately and never as hits.

## Chat panel

An LLM chat interface (when an API key is set) and a live display of tool activity from external clients. Open it with **Packages → MCP Server → Show Chat Panel** or `pulsar-edit-mcp-server:show-chat-panel`. While a reply or a tool call is running, **Cancel** takes the place of **Send**: it stops both, keeps the text received so far, and the chat can go on from there. A tool that was already running may have finished its work. When OpenRouter refuses a request with HTTP 402 because earlier requests are still being billed, the chat waits as long as the server asks (30 s if it does not say) and sends it again, up to three times; Cancel ends the wait.

- **Servers:** the row under the model list chooses the LLM server; Add, Edit and Remove manage the list. `Settings` is the endpoint and key from the package settings. Each server keeps its own API key (optional, for a local server) and model. The list is saved in `pulsar-edit-mcp-server-llm.json` in your Pulsar folder. The keys are plain text in that file, like the one in `config.cson`, so do not share it.
- **MCP servers:** the list at the bottom connects the model to other MCP servers that are already running. Add one with a name and an address, for example `http://localhost:8080/mcp` (an older server that ends in `/sse` works too); the On/Off button turns its tools on or off, and the text beside the name says how many tools it has or why it cannot be reached. Its tools get its name in front (`Ghidra__rename_function`), so they never clash with the tools of this package. For Ghidra, start the bridge of GhidraMCP with `--transport streamable-http --mcp-host 127.0.0.1 --mcp-port 8081 --expose facade` and add `http://127.0.0.1:8081/mcp`; the port of the Ghidra plugin itself does not work. Its tool `ghidra_call` can run every action, also ones that change the project, so choose Allow once for it.
  - **Before one of those tools runs, the chat asks:** Allow once, Always allow (that tool of that server) or Don't allow. The approval of destructive commands of this package does not know the tools of other servers, so read what it asks. **Edit**, then **Ask again**, takes permissions back; another address forgets them too.
  - A server that is down does not stop the chat; its tools are left out. Every tool costs room in each message, and some models refuse more than about 100 of them.
  - The list, with any API key in plain text, is saved in `pulsar-edit-mcp-server-mcp.json` in your Pulsar folder. It is for the built-in chat only: other clients, such as Claude, have their own list.
- **Model selector:** a searchable list fetched from the chosen server; the last model of each server is remembered across restarts.
- **`@//` shortcuts:** type `@//` in the input to pick a named block from `shortcuts.md` in the project root; it expands into the input for editing. The file is re-read on every trigger, and created with samples if missing.
- Text is selectable and right-click offers Copy, Cut, Paste and Select All. Only text can be pasted, not images.

## Command Output panel

`run-command` runs a shell command (PowerShell on Windows, `/bin/sh` elsewhere) and returns stdout, stderr and the exit code. `cwd` defaults to the first project root; `"root:<rootFolderName>/<subpath>"` picks a root. `timeout` defaults to 30 seconds. `background:true` returns a job id at once (timeout default 10 minutes, stdin closed, the same destructive-command approval); `command-status` returns the state, exit code and new output, can wait up to 45 seconds or kill the job, and lists the jobs when no id is given. Jobs are forgotten, and killed, when Pulsar restarts. A command's reply lists the project files it changed (`filesChangedByCommand`), and warns when PowerShell damaged the text of one (`encodingWarning`: ANSI, UTF-16, a BOM or garbled characters). When a command starts a console program outside `run-command`, which opens a black window on your screen, the reply says how to run it without one (`windowHint`).

When the working folder is in a git repository, the files (ignored ones excepted) are first snapshotted to a `refs/mcp/checkpoints/` ref, without touching your staging or branch. The result's `gitCheckpoint` gives the restore command.

`run-command` with `window:true` also shows a background job in its own console window (Windows only, view only). To replay a list of checks against the running server, without a model: `node test/live/run.js test/live/smoke.json`. A script can also be run by name with variables (`node test/live/run.js find-line needle=beta`) and can use `if` and `on_fail` steps; the header of `lib/procedures.js` gives the format. In the chat panel, `@//name` runs `procedures/name.proc.json` from the first project folder directly, with no model.

The server accepts connections from this computer only (`127.0.0.1` and `::1`).

- **Before the command:** every open editor is checkpointed, and modified buffers in the project that holds `cwd` are saved so the shell sees current content. Modified buffers elsewhere stay unsaved and are listed as `leftUnsaved`. A buffer that cannot be saved does not stop the command; it is listed in `notSavedBeforeRun`. The same for a tab whose file is newer on disk, or gone: it is never saved over the file. After the command, open tabs of files that it changed are refreshed (`reloadedAfterRun`); a tab that was typed in meanwhile is left alone (`notReloaded`).
- **Output** goes live to the Command Output panel (a dockable pane), not the chat. You can type into the running process's stdin there, or close stdin, for commands that wait for input. `showOutput:false` keeps a noisy command out of the panel; do not use that for anything that might prompt.
- **Destructive commands** (`rm`, `rmdir`, `del`, `rd`, `Remove-Item`, `format`, `git clean`, `git reset --hard` and similar) pause until you click **Run** in the panel; `confirm:true` does not skip it, and no answer within 45 seconds means the command is not run, and the reply names the word that needed approval.
- **Open the panel** with **Packages → MCP Server → Show Command Output Panel** or `pulsar-edit-mcp-server:show-command-terminal-panel`.

> **Security warning:** `run-command` has unrestricted shell access. The destructive-command check is pattern-based and not exhaustive: commands that do damage indirectly (`patch`, `robocopy /purge`, output redirection, PowerShell scripts) are not caught, and it can match harmless commands that contain the words. If the panel cannot be opened a matching command is blocked. Run Pulsar in a sandboxed or virtual environment when this tool is on.

Known limits of `run-command` (tracked in TODO.md): a foreground command over the timeout is killed (use `background:true`); a command that reads a file of another project sees its last saved copy; changed files are not counted in a project over 5,000 files or one that takes over 2 s to read, and anything else that changes while the command runs is counted too.

## Emergency revert

If an edit to the live server crashes it, restore a known-good copy. The baseline is not automatic: use **Packages → MCP Server → Save Backup** while the server is healthy (it copies the server files to `.mcp-baseline/`). To restore, press `Ctrl+Alt+Shift+R`, or right-click the editor → **MCP: Emergency Revert Server File...**, or use the Packages menu. The restore rewrites the file and restarts the HTTP server. If the package itself failed to load, try in order: **Restart Server**, **Reload Packages**, a full Pulsar restart, then restart the LLM client.

Saving files under `lib/` changes nothing in the running server, and a client that connects again gets the code that is loaded, not the code on disk. Run `node test/check.js` (syntax, load and tests), then use `reload-server` or restart Pulsar.

## Source layout

`lib/mcp-registration.js` holds the tool handlers. Shared logic is in small modules, most of them pure (no Pulsar, no I/O) and each with its own test file:

| Area | Modules |
|---|---|
| Tool framework | `tool-framework.js` (buffer by `filePath`, `ctx.commit`, dry run, retry stash, failure counters), `tool-catalogue.js`, `schema.js`, `scope-arg.js`, `project-scope.js`, `regex-guard.js`, `repeat-last.js`, `retry-field.js`, `reload-guard.js` |
| Matching | `match-engine.js`, `edit-match.js`, `fragment-match.js`, `identifier-boundary.js`, `mid-line-hint.js`, `recover.js`, `substring-lines.js` |
| Failure diagnosis | `fail-diagnostics.js`, `comment-diagnosis.js`, `outside-scope-diagnosis.js`, `tool-hints.js`, `retry-context.js` |
| Edit planners | `replace-fragment.js`, `replace-range.js`, `replace-all-plan.js`, `multi-edit-plan.js`, `patch-rescue.js`, `patch-utils.js`, `write-plan.js`, `raf-commit.js`, `line-endings.js`, `utf8-guard.js`, `string-utils.js` |
| sed and grep | `sed-parse.js`, `sed-run.js`, `sed-tool.js`, `posix-regex.js`, `search-engine.js` |
| Reading and maps | `read-page.js`, `read-response.js`, `repo-map.js`, `tree-sitter-symbols.js`, `buffer-helpers.js`, `mcp-ignore.js` |
| After the edit | `edit-response.js`, `struct-check.js`, `style-checker.js`, `style-profile.js`, `naming-checker.js`, `lint-helpers.js`, `compiler-check.js`, `verify-file.js` |
| Commands and programs | `batch.js`, `execute.js`, `command-jobs.js`, `job-window.js`, `git-checkpoint.js`, `preflight-save.js`, `tab-sync.js`, `scan-reader.js`, `shell-edits.js`, `shell-encoding.js`, `detached-hint.js`, `test-outcome.js` |
| State | `edit-stats.js`, `session-notes-store.js`, `checkpoint-list.js` |
| Interface | `pulsar-edit-mcp-server.js`, `chat-panel.js`, `chat-functions.js`, `command-terminal-panel.js`, `command-confirm.js`, `pulsar-edit-mcp-server-view.js`, `listen-local.js`, `llm-servers.js`, `server-picker.js`, `mcp-servers.js`, `mcp-hub.js`, `mcp-picker.js`, `node-fetch.js`, `text-menu.js`, `model-tools.js`, `procedures.js`, `panel-text.js` |

## Tests

A plain-Node suite with no framework. `npm test` (or `node test/run-all.js`) runs every `test/*.test.js` in its own process, prints one PASS or FAIL line per file and exits 1 on any failure; `node test/run-all.js <name-filter>` runs a subset. `node test/check.js` also checks syntax and that every module loads, and is the check to run before restarting Pulsar. A file passes only if it exits 0, prints no FAIL line and reports zero failed checks. Tests are named after the module they cover (`<module>.test.js` or `<module>.<topic>.test.js`); small related files were merged on 2026-11-19, so some files contain several blocks. Current: 146 files, 6,971 checks, 0 failing.

To test a tool itself, `test/harness.js` calls it in process against a mock editor, with no HTTP and no Pulsar: `const h = require('./harness').createHarness(); await h.callTool('replace', args, mockEditor); h.close();` (see `test/harness.test.js`).

## Files that are not UTF-8

Pulsar reads such a file lossily, so saving an edit would replace the bad bytes. The edit tools refuse, naming the first bad byte. Change the encoding in Pulsar's status bar, or pass `allowInvalidUtf8:true` to accept the loss.

## Editing the repository's files (encoding)

The text files are UTF-8 without a BOM. On Windows do not edit them with PowerShell text cmdlets or redirection (`Get-Content`, `Set-Content`, `Out-File`, `>`): Windows PowerShell 5.1 reads BOM-less UTF-8 as the ANSI code page and garbles every non-ASCII character on write-back, and `Set-Content -Encoding UTF8` adds a BOM and CRLF. Use the package's own edit tools or a real editor, or in a script read and write with an explicit encoding (`[IO.File]::ReadAllText(path, [Text.UTF8Encoding]::new($false))`).
