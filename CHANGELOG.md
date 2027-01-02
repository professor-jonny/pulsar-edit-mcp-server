# pulsar-edit-mcp-server — Work Tracking

> Package version: **0.29.0** (was 0.28.0). 0.29.0 adds every entry above `## Version 0.28.0`: the chat panel can use other MCP servers, a right-click menu with Paste, open tabs and files that stay in step, a much faster `grep-project` and regex search, zod 4, and fixes to the model list, the kernel style check and the STALE warning. 0.28.0 adds every entry from there down to, but not including, `## Version 0.27.0`: two fixes for edits that could hit the wrong text (a tolerant match on the wrong lines, a checkpoint restored into another file), short retries and repeated searches that send only what changes, `replace` by first and last line, the `reload-server` and `view-panel` tools, every tool and failure in the statistics, and a compiler check that stays in one project. 0.27.0 adds every entry from there down to, but not including, `## Version 0.26.0`: the new `verify-file` and `normalize-line-endings` tools, a Cancel button and a list of LLM servers in the chat panel, smaller tool definitions with `apply-patch` and `replace-all` off by default, search options and results that match GNU grep, `run-command` timeouts that end the whole program, output that keeps special characters, a list of the files a command changed, stable session-note ids, and the fixes dated with them. 0.26.0 adds every entry from there down to, but not including, `## README and LLM-FAILURE-MODES brought up to date (2026-11-19)`: the new `execute`, `batch` and `command-status` tools, `run-command` background mode, console window and git checkpoints, occurrence retry, live test procedures and the in-process test harness, named procedures in the chat panel, real parser symbols, refusal of files that are not UTF-8, the server listening on this computer only, and the fixes dated with them. 0.25.0 adds the entries dated 2026-11-18 and 2026-11-19 at the top of this file: write-file, finer tool groups, the scope object, search-symbol and replace-block removed, the lint cap and count, `replace` edits[], the apply-patch rework and the line-ending fixes. Earlier: `package.json` was still at 0.17.0 while this file had reached v0.21.1; it reached 0.22.0, then 0.23.0, then 0.24.0. 0.24.0 adds every entry above `## Engine failure diagnosis (S4)`: S4a to S4e, the fault-log, stats and structural-anchor work, B32 and B84, `replace` part-line mode, the shared span pathway Stages 1 to 5, the engine's no-guess failure messages, the test reorganisation and the 2026-10-14 entries. 0.23.0 added the two next-newest entries, `## Engine failure diagnosis (S4)` and `## Engine safety (S3)`. 0.22.0 covers every entry from `## Engine occurrence safety (S2b/S2c/S2d)` down to the `## v0.21.1` heading — the `delete`/`read` consolidations, `resendlessCommit`, `retryOnFail`, the engine hint-gap closure and S1 occurrence safety.
## Version 0.29.0 (2027-01-03)

- Version number only; the changes are in the entries below, down to `## Version 0.28.0`.

## A clear message for an address that is no MCP server (U9, 2027-01-03)

- When an address under MCP servers answers, but not as an MCP server (a refusal such as 404, a web page, other JSON), the chat says that no MCP server answers there and that the address usually ends in `/mcp`. Before, it showed the raw reply, or only `[`. A refused API key and a server error keep their own text.
- Code: `lib/mcp-hub.js`. Tests: `test/mcp-hub.test.js`. Needs a full Pulsar restart.

## The chat tries again when OpenRouter is still billing (U8, 2027-01-03)

- HTTP 402 "would exceed your available credits given your current in-flight requests" is no longer the end of a reply. The chat says that it waits, waits as long as `Retry-After` says (header or error body; 30 s if neither says) and sends the same request again, three more times at most. Cancel ends the wait. Used-up credits, other errors and a wait of more than 5 minutes are shown at once, as before.
- Code: `lib/chat-functions.js`. Tests: `test/chat-retry.test.js`. Needs a full Pulsar restart.

## Paste with the right mouse button (U7, 2027-01-02)

- Every box of the chat panel and the Command Output panel has Cut, Copy, Paste and Select All in its right-click menu. Before, only Ctrl+V could paste. A line end at the end of copied text is left out in a one-line box, and a picture can be pasted into the message box.
- Code: `lib/text-menu.js`. Tests: `test/text-menu.test.js`. Needs a full Pulsar restart.

## The chat panel can use other MCP servers (U6 step 1, 2027-01-02)

- A list of MCP servers under the LLM server row: add one by name and address (and key), edit, remove, and turn it on or off. The model gets their tools beside ours, with the name of the server in front.
- Before a tool of another server runs, the chat shows the server, the tool and its arguments and asks: Allow once, Always allow, Don't allow. Permissions are per tool and server, can be taken back, and are forgotten when the address changes.
- A server that is down, refuses the key or was restarted does not stop the chat. Cancel also ends an open question and a running call. Streamable HTTP and the older SSE servers.
- The requests go through Node, not through the browser part of Pulsar, because that adds an `Origin` header that MCP servers refuse.
- The list of tools is read again for every message, so a server that was started later is used.
- The rows are labelled `LLM server (runs the model)` and `MCP servers (more tools)`. The address of an MCP server is refused in the first one, with a message that says where it goes. When an LLM server has no models, the model box says why instead of doing nothing.
- Code: `lib/mcp-servers.js`, `lib/mcp-hub.js`, `lib/mcp-picker.js`, `lib/node-fetch.js`. Tests: `test/mcp-hub.test.js`, against real servers of the SDK. Needs a full Pulsar restart. Tried live on 2027-01-02: a demo server was added in the panel, a model rolled its dice after the question, and `Always allow` was kept. A real Ghidra server was added the same evening: 5 tools listed, and the model called `ghidra_status` and got the answer.

## zod 4 (2027-01-02)

- `zod` 3.25.76 to 4.6.7. `npm audit` reported that versions below 4.6.6 can use up the memory on a very large input (GHSA-mrhx-c7xc-m3w5); it reports nothing now. No other package changed.
- The tool list was compared before and after with every group on: the same 67 tools, parameters and descriptions, about 2 percent shorter. zod 4 writes the limits of whole numbers into it, and no longer writes `additionalProperties: false`; unknown parameters are dropped as before.
- The messages for wrong arguments are worded differently, for example `Invalid input: expected string, received number`.
- Needs a full Pulsar restart. Live-verified 2027-01-02: the 22 steps of `test/live/smoke.json`, edits with `scope` and `edits`, and two wrong calls.

## A regex search of a big project is about nine times faster (R4m, 2027-01-02)

- `kernel_sent|0xBE` over 3.6 million lines (806 files, 375 million characters) took 37 seconds and ran into the limit of 8; it takes 4.3 now, with the same 793 hits. `sed` uses the same engine and gains too.
- The POSIX engine now makes a looser JavaScript regex from its own parse tree. A line that fails it cannot match and is skipped; every other line goes to the engine as before. Patterns that could make a JavaScript regex run away are loosened further, or get no filter on long lines.
- Checked with and without the filter: 150,000 random patterns, and 4 patterns on 638,000 lines of a real project, no difference.
- A few patterns that gave "too complex" now give the right answer, no match.
- The refusal for a file with unsaved text in Pulsar and newer text on disk now says to open the file first; it may have no tab.
- Code: `buildPrefilter` in `lib/posix-regex.js`. Tests: `test/posix-prefilter.test.js`. Live-verified 2027-01-02: the search finishes inside the limit, 793 hits.

## `grep-project` is fast enough for a big project (2027-01-01)

- It gave up after 8 seconds in a project of 9,236 files (373 MB, with ROMs, DLLs and a copy of binutils), before it reached the folder that was wanted. A literal search of all of it now takes about 1.5 seconds.
- Files are read 24 at a time, without three extra looks at the disk for each, and for a literal query the bytes show which files cannot match; those are not decoded. Checked against the old reader on that project: 13 searches, the same matching lines in every file.
- A search that still runs out of time says how many files it searched and which folders it did not finish.
- Code: `lib/scan-reader.js`, `readAhead` in `lib/buffer-helpers.js`. Tests: `test/grep-project-speed.test.js`. Live-verified 2027-01-02: a search of that project finishes.

## Tools never work on text that is behind the file (2027-01-01)

- Pulsar refreshes a changed file by itself, but a moment later. In that moment a read gave the old text, and an edit could have saved it over the newer text, above all for a file without a tab. Every tool that gets a `filePath` now refreshes the buffer first, with or without a tab.
- An edit of a file with unsaved text in Pulsar and newer text on disk is refused, and nothing is changed: the user has to choose.
- The disk is checked once more just before an edit is saved; when the file changed in between, the reply says `SAVE FAILED`.
- Code: `syncBuffer` and `newerOnDisk` in `lib/tab-sync.js`. Tests: `test/buffer-sync.test.js`. Live-verified 2027-01-02: a read and an edit right after a command, and the refusal.

## Small fixes: model list, kernel style check, STALE warning (2026-12-26)

- U5, chat panel: the model list closes when a model is chosen; it stayed open over the Send button. A click in the box opens it again, and a search for "no tools" finds the models that cannot use tools.
- XW6: no kernel style warnings after an edit in a folder whose C files are clearly indented with spaces, and such edits are not counted. The text that the edit wrote is not evidence, so spaces written into a project with tabs are still reported. `checkpatch` and `verify-file` check as before. Code: `lib/style-profile.js`.
- The STALE warning is no longer given when the text that is returned is what is on disk now: a closed file, or a tab that Pulsar refreshed itself.
- Tests: `test/style-profile.test.js`, `test/tab-sync.test.js` (20 to 22), `test/llm-servers.test.js` (32 to 34).

## Open tabs and their files stay in step (2026-12-26)

- **Fixed: an open tab could be saved over newer text on disk.** When a command changed an open file, the tab got the new text but stayed marked as unsaved. Pulsar then stopped following the file, and the next `run-command` saved the old tab text over whatever had been written since. Reproduced live: "version 3" on disk was replaced by "version 2". The tab is now reloaded and not marked as unsaved; undo is kept.
- `run-command` and `save-all` no longer save a tab whose file is newer on disk, or gone (a deleted or moved file came back). They leave both alone and give the reason, in `notSavedBeforeRun` or `notSaved`. One tab that cannot be saved no longer stops `save-all`.
- **Fixed: `undo`, `redo` and `restore-checkpoint` did not save the file.** They do now, and say `NOT SAVED` when they could not. `restore-checkpoint` writes a file again that is gone.
- Text typed into a tab while a command ran is kept when the command changed that file too; the file is listed in `notReloaded`.
- The next read after a command no longer gives a false STALE warning for a tab that was refreshed.
- Code: `lib/tab-sync.js`. Tests: `test/tab-sync.test.js`. Live-verified 2026-12-26: refresh after a command, `undo`, a read-only file, and a tab older than its file.

## `run-command` says how to avoid a console window (2026-12-25)

- A client started long Ghidra runs with `Invoke-CimMethod Win32_Process Create`. That goes around `run-command`, and each run opened a black `cmd.exe` window on the user's screen. The programs that this server starts itself are all hidden.
- The command still runs, but the reply now has a `windowHint`: use `background:true` with a timeout and `command-status`, or start it hidden when it must outlive a restart of Pulsar. The same for `Start-Process` with a console program. Not for a program that is started hidden or has its own window.
- Code: `lib/detached-hint.js`. Tests: `test/detached-hint.test.js`. Live-verified 2026-12-26.

## Version 0.28.0 (2026-12-25)

- Version number only; the changes are in the entries below, down to `## Version 0.27.0`.

## README brought up to date, and a test that keeps it so (2026-12-25)

- The status table (tools, modules, size of the definitions, tests), the recent changes, the source layout (18 files were missing) and the parts about checkpoints, the compiler check and the stats panel.
- `test/readme.test.js` fails when a tool or a source file is not in README.md, when a file there is gone, and when the version, the number of tools or modules, or the test counts do not agree.
- TODO.md: H13 (splitting the main file) is shortened and corrected; handlers can be tested without Pulsar since G8.

## New tool `view-panel` (G2 stage 1, 2026-12-25)

- A client can read what a panel of this package shows, to check a change itself: `edit-stats`, `fault-log`, `chat`, `command-output`, `dialog` (the one that is open) or `notifications` (the last 10). Without `panel` it lists them and says which are open. `find` keeps only lines with a text; `maxChars` and `offset` page through it.
- A closed Edit Stats or Fault Log dialog is opened, read and closed again; one that the user has open is left open. The panels in the docks are never opened.
- It reports content that is drawn past the right edge of its box, as in the Edit Stats dialog of 2026-12-25.
- Limits on purpose: a fixed list of panels, so not the settings page with the API key; no free CSS selector and no free editor command, which the first design had; typed text and file editors are left out; keys are blanked. Group `debugging`, off by default.
- Tried live on 2026-12-25: it read Edit Stats (1000 px wide, nothing past the edge), Command Output and the notifications. It did not know the Edit Stats dialog that it had opened, because that has no title, and left it open; it now closes whatever its own command opened. Live-verified 2026-12-26 with both dialogs.
- `test/commit-flag.test.js` checks for 15 kinds of edit that a waiting preview for the same file is dropped.
- Code: `lib/panel-text.js`. Tests: `test/panel-text.test.js`.

## Smaller items (XW23, U2, S2, I5, XW21, 2026-12-25)

- `get-compiler-diagnostics` with `scope:'project'` compiled every C file of every open project, one by one, without a limit. It now takes the project of the active file (or `project:'<folder>'`), stops after 40 s or when the client cancels, and says how many files it checked and how many it did not.
- U2: when the server says that the chosen model cannot use tools, the chat panel shows a note, and the model list marks it with (no tools). Most local servers do not say; then nothing is shown. Code: `lib/model-tools.js`.
- S2: the stats panel has a row for block replaces (`rangeCommits`) and no longer four rows for counters that do not exist. The unused `regexCommits` counter is gone. Each kind of `replace` dry run counts once (tested).
- The `group:` labels in `lib/mcp-registration.js` are those of the catalogue; a test keeps them so.
- Closed without a change: I5 (the `autoPartialMatch` tag no longer exists), XW21 (the prefix of the tool names comes from the client, and one lookup loads several tools), and the part of XW23 about `get-includes-and-defines` (it reads one file only).
- Tests: `test/todo-batch.test.js`, `test/llm-servers.test.js`.

## Fixed: a tolerant match could change the wrong lines (R2i, 2026-12-25)

- When `replace`, `insert` (`afterContent` / `beforeContent`) or the hunk rescue of `apply-patch` does not find the exact text, one automatic retry ignores indentation and Unicode look-alikes. It compared the right lines, but then worked out their place in two unsafe ways:
  - With a Unicode difference, a position in the simplified text was used in the real text. An arrow, a box-drawing line or a zero-width character above the match shifted it, to one line more or to other lines.
  - With an indentation difference, the text was searched for again from the top, so `}` could be found inside an earlier `} else {`.
- Both now use the lines that were compared. In 38,000 matches in random files full of such characters about 3,200 were wrong before and none now. `delete` and `read` never use this retry and were not affected.
- In use: `replace` has 0 lifetime commits through the Unicode case and 13 through the indentation case; whether one of those hit a wrong line is not recorded, and `insert` and `apply-patch` do not count it. Live-verified 2026-12-25 with both cases.
- R2i asked for a limit on the size of such a match. It is not needed: a match is always as many whole lines as were sent. The earlier size guard is gone with the code that needed it.
- Tests: `test/fuzzy-span.test.js`.
- The Edit Stats and Fault Log dialogs are as wide as their contents (they stuck out on the right).

## Checkpoints: a short list, less memory, and never into another file (XW26, 2026-12-25)

- `list-checkpoints` returned 65,000 characters after 6 commands, because `run-command` takes a checkpoint of every open file each time. It now lists the named checkpoints in full and one entry per command, the newest 10. `list-checkpoints({ name:'_run-command-...' })` lists the files of that command.
- Each command stored a new copy of every open file until Pulsar was closed. A file that did not change now shares one copy. All checkpoints are still kept.
- `restore-checkpoint` put the text into the active file, also when the checkpoint was of another file. That is now refused, with the file to open.
- Code: `lib/checkpoint-list.js`. Tests: `test/checkpoint-list.test.js`. Live-verified 2026-12-25, loaded with the Reload prompt that PJ pressed: its first real use; statistics and checkpoints were kept.

## Dropped: ignoring case as an automatic retry of `replace` (G9, 2026-12-25)

- Decided by PJ. Of 861 logged misses of the edit tools since June, 3 differ from the file only in case: the word `PLACEHOLDER`, which then matches 2 to 9 other places. It would have helped no real edit, and in C a name in another case can be another thing.

## Every tool is in the statistics (S4, 2026-12-25)

- 17 tools never appeared in the statistics, among them `move-file`, `copy-file`, `checkpoint`, `restore-checkpoint` and `session-notes`. They are now counted where every call passes, as a hit or a refusal, and have their own group in `get-edit-stats` and in the panel (Other tools). `execute` is now in the panel too.
- `get_linter_messages` is now `get_diagnostics`, the name of its tool. In `replace-function-body` the key `ambiguousHint` is gone: a hint that is not found counts as `anchorNotFound`, an ambiguous one as `ambiguous`. Saved totals move to the new names when they are loaded.
- `test/stats-all-tools.test.js` fails when a new tool is missing from the counters, the report or the panel. Live-verified 2026-12-25 (report, saved totals and panel).
- `delete`: a branch for an ambiguous `endContent` that could not be reached is removed.

## Failures that were not counted (S6, 2026-12-25)

- A counter that the statistics do not have was dropped without a word. Now counted: a timeout or a clash of options in `grep-project`, a bad pattern in `search-functions`, a missing file in `get-file-info` and `get-structural-anchors`, `write-file` without `text`, and `read` of a whole file (`hintsUsed.wholeFile`).
- The tools of the `ghidra` group keep their counters under another name than the tool; errors that the framework counts for them now arrive there.
- `delete` with an `occurrence` past the last `startContent` is in the fault log.
- `test/stats-keys.test.js` reads every counter used in `lib/*.js` and fails when the statistics lack it.
- The fault-log entries without a tool name (56) come from `find-text` and `search-symbol`, removed in November; none since 2026-11-06.

## Repeat a search by sending only what changes (R4k step 3, 2026-12-25)

- A `grep-file` call without `query` or without `filePath` repeats the last one with the fields that are sent laid on top: `{ caseSensitive:false }`, `{ query:'other' }` in the same file, `{ filePath:'other' }` for the same search. `false` or `0` switches an option off. The file is read again. A call with both fields takes nothing from the last one.
- The reply starts with `Repeated search: {...}`, the whole call as it ran. The last call is kept per connection, for 30 minutes since its last use; two chats on one connection share it. With nothing to repeat, the call is refused and says what is missing.
- When only the case is wrong, the zero-match hint now gives the short repeat.
- Counted as `repeats`, `repeatEmpty` and `repeatExpired`, also in the stats panel. Code: `lib/repeat-last.js`, `features.repeatLast` in `lib/tool-framework.js`. Tests: `test/repeat-search.test.js`. `grep-file` live-verified 2026-12-25, also from a client that still had the old tool definition.
- Then the same for `grep-project` and `search-functions`: a call without `query` repeats the last one, e.g. `{ glob:'**/*.c' }`. With `query` it is a full call. Live-verified 2026-12-25.

## Correct one wrong field without resending the call (F1, F3, 2026-12-25)

- When an `insert` anchor, a scope hint of `replace` or `replace-function-body`, or the `startContent` / `endContent` of a `replace` is not found, the reply now ends with the short retry, e.g. `insert({ filePath, afterString:'<corrected>' })`. The rest of the failed call, the new text included, is kept. Before, only `old_str` of `replace` could be corrected this way.
- Another anchor may take the place of the wrong one (`beforeString` for `afterString`); two anchors are not a retry. It works once, for the same file, until any tool edits that file. A dry run stays a dry run. It is not offered for a wrong path or a refused call.
- After a wrong scope hint, `replace` no longer accepts a bare `{ filePath, old_str }`, which kept the wrong hint and failed again.
- `delete` is left out: one anchor alone is a complete delete there.
- `replace` with a `startContent` or `endContent` that is only part of a line gives just the whole line to pass; the general diagnosis around it contradicted itself.
- Counted in `retryMerges`, `retryMergeHits` and `retryMergeFails`. Code: `lib/retry-field.js`, `lib/tool-framework.js`. Tests: `test/retry-field.test.js`. Live-verified 2026-12-25.

## Smaller tool definitions, second pass (XW23, 2026-12-25)

- 39,704 characters (43 default tools) to 36,850 (42). The limit in `test/tool-sizes.test.js` went from 40,000 to 38,500.
- The `regex` option that was removed on 2026-10-28 is no longer listed by `replace`, `insert`, `delete`, `read` and `replace-function-body`. A call that sends `regex:true` is still refused with the pointer to `sed`.
- `insert-function-doc` moved to the `kernelChecks` group, which is off by default: it is for Linux-kernel-style C only and was never used here.
- Shorter texts for `goto-focus`, `close-file`, `open-file`, `highlight-range`, `enable-group`, `list-tools` and `get-failure-log`.
- Tests: `test/regex-unlisted.test.js` (over the real SDK), `test/tool-sizes.test.js`, `test/tool-groups.test.js`. Live-verified 2026-12-25.

## `replace` a whole block by its first and last line (R2f, 2026-12-25)

- `replace` takes `startContent` + `endContent` instead of `old_str`: the block from that line to the nearest such end line is replaced, without quoting it. `inclusive:false` keeps the two lines. Same rules as `delete` with that pair: whole lines, both inside the scope hint, an ambiguous start is refused (or picked with `occurrence:N`), and a nearest end is taken. The reply names the lines that went; `dryRun:true` shows them.
- It goes through the normal whole-line path, so line endings, the structure check, lint and one undo step are the same. It cannot be combined with `old_str`, `edits`, `fragment` or the fuzzy flags.
- When a text is only part of a line, the refusal gives the whole line to pass. Such edits are counted as `rangeCommits`.
- Code: `lib/replace-range.js`. Tests: `test/replace-range.test.js`. Live-verified 2026-12-25.

## New server code without a Pulsar restart: `reload-server` (2026-12-25)

- **New tool `reload-server`** (group `debugging`, off by default) and menu item **Reload Changed Server Code...**: all server modules are replaced in one go, so new code never runs against old. Connected clients keep their session and are told once that the tools changed. Running background commands, statistics and checkpoints are kept.
- **Other clients need not pause.** The swap takes under a tenth of a second and nothing else runs during it. A command or batch that is running finishes on the old code and answers its client; calls sent all through a reload were all answered (tested). Only a waiting preview (`commitLastPreview`) or short retry is forgotten.
- **The user decides.** Pulsar lists the changed files and asks; without a press on Reload within 45 seconds nothing happens. The server code holds the rules for what a client may do without asking, so a client must not be able to put its own changes live. A file that changes while the prompt is open cancels the reload.
- **Closed on the way:** every new client connection used to load `mcp-registration.js`, `tool-framework.js`, `schema.js` and `lint-helpers.js` from disk without asking. It now gets the code that is loaded. Restart Server and Emergency Revert in the menu still load from disk.
- Code that does not load, or cannot register its tools, is refused and the old code goes on working.
- **Live data (H19):** `edit-stats.js` and `command-jobs.js` can be replaced too. The new code takes over the counts and the background jobs; the old statistics module stops writing and removes its exit hooks. Statistics are written only by a module that holds the saved totals, so a failed reload (or a very early write at start) cannot overwrite the lifetime numbers with zeros.
- Still a restart: the package file, the panels, `reload-guard.js` and `mcp-ignore.js`.
- Code: `lib/reload-guard.js`, `lib/pulsar-edit-mcp-server.js`, `takeOver` in `lib/edit-stats.js` and `lib/command-jobs.js`. Tests: `test/reload-guard.test.js`, `test/reload-server.http.test.js` (the package file over HTTP, with a fake page for the prompt), `test/live/reload-guard.js`. Live-verified 2026-12-25: a new connection keeps the loaded code. With nobody at the screen the prompt closed after 45 seconds and nothing changed; pressing Reload is still to be tried.

## Better advice after a failed edit, and crashes are counted (F4, S6 part, 2026-12-25)

- **After two failures in a row**, `replace` only said "a different editing tool". It now names what to do: read the lines again, `fragment:true`, `sed` or `replace-function-body`. `delete` recommended `matchString` even when that was the mode in use; it now says to take a mode not tried yet.
- A `delete` that searched for text no longer lectures about line numbers that shift (seven lines); one line about `inFunction` replaces it. With line numbers the old text stays.
- **Closest area:** when a line differs only in its trailing comment, the lines shown are the ones with that difference. A similar line earlier in the file could be shown before.
- **S6:** a tool that throws an error instead of answering (for example `read` past the end of a file) was in no statistic. It is now counted as `exceptions`, shown by `get-edit-stats` and taken as a fault in the totals, for every tool.
- Tests: `test/failure-advice.test.js`. Live-verified 2026-12-25 (the closest area by the test only). These changes come after 0.27.0.

## Version 0.27.0 (2026-12-25)

- Version set in `package.json`, `package-lock.json`, README and TODO. README: the changes since 0.26.0 are at the top of "Recent changes", and the module count is 69.
- Not live-checked yet: the Cancel button (U3), the LLM server list (U4) and the stats panel row for shell commands (XW4).

## verify-file, and a file that does not compile no longer looks clean (G7 tier 3, R3s, 2026-12-25)

- **New tool `verify-file`** (group `diagnostics`, on by default): structure, compiler (C/C++), linter and kernel style (`.c`/`.h`) of one file in one reply. It shows the problems on lines changed since the last git commit, or since a checkpoint (`since:'<name>'`); `since:'none'` takes the whole file, and so does a file outside git. Older problems are only counted. Compiler errors always show, because an edit can break a line that it did not touch. Style remarks are shown but do not count as problems.
- A check that could not run (no compiler, no linter for the language, linter still busy) is named as NOT CHECKED and never taken for a clean one. The linters that ran are named. Found live: C files were called "linter: ok" although nothing had linted them, because `linter-gcc` only looks at the active tab, as you type or save.
- **Fixed:** `get-compiler-diagnostics` reported 0 errors for a file with a missing header: gcc and cl write "fatal error" there, which was not recognised. A compiler that fails without a message we understand now gives an error too.
- **R3s:** the failure text of the edit tools names the function that really holds the line. A call such as `start();` above the hit was taken for the function.
- Code: `lib/verify-file.js`, `lib/compiler-check.js` (moved out of `mcp-registration.js`), `lintMessages` in `lib/lint-helpers.js`. Tests: `test/verify-file.test.js`, `test/lint-coverage.test.js`, `test/fail-function-label.test.js`. Live-verified 2026-12-25.

## A run-command timeout now ends the program (H18, 2026-12-25)

- **Timeout:** a direct `run-command` that reached its `timeout` ended only the shell. The program went on, and the reply waited for it: with a limit of 5 seconds the answer came after 30. The whole process tree is ended now, as background jobs already did, and the reply comes at once. Something the command itself started, for example with `Start-Process`, can be ended too; use `background:true` with a long `timeout` for work that must go on.
- **H18:** a timeout, cancel or kill that landed just as PowerShell was starting its program could miss that program. After `taskkill`, programs left behind by the ended shell are now looked up and ended; a process older than the command is never touched. Measured with 60 kills at that moment: 11 missed before, 0 after.
- `command-status` without a `jobId` shows each command as one line of at most 120 characters. The whole script of every job was repeated before.
- **R3r:** `write-file` without `text` on a new path no longer adds "the file does not exist, check the path".
- **R2e:** `replace` counts its position hints in one place instead of three; the counts are the same.
- Tests: `test/kill-tree.test.js`, `test/replace.hint-counters.test.js`, more checks in `test/command-jobs.test.js` and `test/write-file-text.test.js`. Timeout, job list and `write-file` live-verified 2026-12-25.

## delete stays inside the named function, and three small items (I3, R2c, I4, H7, 2026-12-25)

- **I3, a bug found on the way:** `delete` with `startContent`/`endContent` and `inFunction` began at that function but searched to the end of the file. A text that was not in the named function could be found, and deleted, in a later one. Both texts must now be inside the function; otherwise the call is refused and nothing is deleted.
- With two functions of the same name (two `#ifdef` versions), `occurrence` now picks the function, as in the other modes; without it the call is refused. With one function `occurrence` still picks the start text.
- **R2c:** the "fragment appears N times" message of `replace` lists a line once: `lines 1, 3 (x2)`.
- **I4:** the "Retry cheaply" advice is shown only by `replace`, the one tool that can do it. `delete` and `replace-function-body` offered it too, but such a call could not work.
- **H7:** the last two dependency patches, the `postinstall` script and the `patch-package` dependency are gone (Node 20 in Pulsar needs neither patch). The lock file lost only `patch-package` and its own dependencies.
- `test/cancel.test.js` cancelled after a fixed time and failed on a busy machine; it now cancels once the command is running.
- Tests: `test/delete-same-name-function.test.js`. Live-verified 2026-12-25 (the two-functions case by the tests only).

## Why delete failed so often, and a shorter refusal (I1, 2026-12-25)

- **Measured again:** `delete` succeeds 92 percent of the time (200 of 217 lifetime calls), close to `insert` (91) and `replace` (97). The old 13 to 18 percent came from before the counters were fixed (2026-09-24) and before all six modes moved to the shared engine (2026-11-12). Of the 30 failures logged since then most are our own test files; the real ones are mainly a `startContent` that is only part of a line, a missing indentation, and a function name that is not in the file.
- **The refusal gives the call that works:** when `startContent` or `endContent` is only part of a line, and each text is in exactly one line, the reply ends with `startLine:N, endLine:M, expectedContent:"..."`. Nothing is deleted without that second call, and the call is not offered when a text is in more than one line.
- **Long lines are cut** at 300 characters in the "Closest area found" block of every edit tool, and in the lines shown after `startContent`. One refused `delete` on TODO.md had returned about 10 KB.
- Code: `anchorRangeCall` in `lib/mid-line-hint.js`, `clipLine` in `lib/fail-diagnostics.js`. Tests: `test/delete-anchor-range.test.js`. Live-verified 2026-12-25, except the cut of long lines.

## run-command keeps special characters and reports files that PowerShell damaged (H10, H11, 2026-12-25)

- **Output:** Windows PowerShell 5.1 printed in the console code page (850 here), so an em dash came back as a hyphen and an accented letter as garbage. Each command now starts with a line that sets the console output to UTF-8; `cmd` programs such as `dir` follow it. A script that starts with `using`, `param` or a comment runs without that line. The reply shows the command as it was given; a PowerShell error message counts one line more than before.
- A character that arrives split over two pieces of output is no longer broken, in direct and in background commands.
- **Files:** `Set-Content` writes ANSI, `>` and `Out-File` write UTF-16, `-Encoding UTF8` adds a BOM, and reading a UTF-8 file without `-Encoding` and saving it garbles it. Changing those defaults would change what a command means, so they stay. Instead, after a command that writes text, the files it changed are checked and the reply gets an `encodingWarning` with the file, the problem and what to use instead. A background job can only say it in the Command Output panel. Limits: the first 10 changed files, up to 2 MB each, and a file that was already damaged is reported too.
- Not done: using PowerShell 7 when it is installed (now H17); the planned start-up probe is not needed, because the output is simply set right.
- Code: `lib/shell-encoding.js`. Tests: `test/shell-encoding.test.js`. Live-verified 2026-12-25.

## TODO.md cleared of finished items (2026-12-25)

- Removed because they are finished; their own entries are further down: R2b, R2d, R2g, R2h, R3a, R3f, R3q, R4g, F2, S1, S5, S7, S8, G8 (tiers 1 to 3), G10, H15, H16, XW1 to XW5, XW7 to XW14, XW16 to XW20, XW22, XW24 and XW25, and tier 1 of G7 (the structure check runs in `insert`, `replace`, `delete` and `replace-function-body`).
- Closed without an entry until now: **R3e** (`deactivate()` threw `statusBarTile.destroy is not a function`): `setStatusbar` already keeps the tile that `addLeftTile` returns; not checked live by unloading a window. **R3k** (an extra Pulsar window opened by itself): fixed upstream, see H14. If it comes back: Task Manager, Details, add the Command line column, and copy the command line of the new `pulsar.exe`.
- Parts that were left out on purpose: trimming the "not found anywhere" block (R2b), a rescue that lists every candidate when `occurrence` is above 1 (R2g), counting compiler output lines (XW5), `grep -z` (R4g). Moved to its own item: the misleading "file does not exist" line of `write-file` (R3r).
- The tool-size measurements of November (XW23) are gone from the TODO; `node test/live/tool-sizes.js` replaces them.

## apply-patch and replace-all are off by default (XW23, 2026-12-25)

- Both moved from the `edit` group to a new group, `advancedEdit`, which is off by default. Turn it on with `enable-group` or in Settings, Tool Groups. The default set is now 42 tools and 38,714 characters. `sed` and `get-structural-anchors` stay on.
- The hint shown after repeated `sed` failures no longer suggests `replace-all` for patterns (it takes literal text only). Tests: `test/tool-groups.test.js`. Live-verified 2026-12-25.

## Shorter tool descriptions (XW23, 2026-12-25)

- The 21 longest tool descriptions are rewritten: repetition, history and reply-format notes are gone, the rules a caller needs are kept. The 44 default tools went from 50,021 to 40,457 characters as served (minus 19 percent; descriptions alone 29,272 to 19,715). No tool, parameter or behaviour changed.
- `grep-file` and `grep-project` now say that `extended:true` needs `regex:true`; without it the query is searched as literal text.
- New: `node test/live/tool-sizes.js` measures every tool exactly as a client receives it, and `test/tool-sizes.test.js` fails when the total or one description grows over a limit. Live-verified 2026-12-25.

## Stats panel: files changed by shell commands (XW4, 2026-12-25)

- The `run-command` row of the stats panel now shows the files changed by shell commands and the test runs, which were only in `get-edit-stats`. Only files in the project folder that the command ran in are seen. Tests: `test/outcome-rows.test.js`. Live check pending a Pulsar restart.

## A list of LLM servers in the chat panel (U4, 2026-12-24)

- A row under the model list chooses, adds, edits and removes OpenAI-compatible servers. Each keeps its own address, API key and model. The first entry, `Settings`, is the endpoint and key of the package settings, which work as before.
- Stored in `pulsar-edit-mcp-server-llm.json` in the Pulsar folder (PJ's decision: keys in a file), outside the package, so an update or a commit does not touch it. The keys are plain text, as in `config.cson`. A damaged file is reported and never overwritten.
- An added server may have no key (a local server); then no Authorization header is sent. A pasted address may end in `/v1`.
- Code: `lib/llm-servers.js` (store), `lib/server-picker.js` (the row). Tests: `test/llm-servers.test.js`, which also builds the whole panel on a fake page. Live check pending a Pulsar restart.

## grep-project names binary files instead of listing their lines (R4g, 2026-12-24)

- A file with a NUL byte that matches is listed in `binaryFilesMatched`, as GNU grep's "binary file matches". `countOnly`, `filesWithMatches` and `filesWithoutMatch` treat it like any other file, as grep does. Tests: `test/grep-project-binary.test.js`. Live-verified 2026-12-25.

## Cancel button in the chat panel (U3, 2026-12-24)

- While a reply or a tool call is running, Cancel takes the place of Send. It closes the connection to the LLM server, cancels the running tool call and starts no more. The partial reply stays, marked as cancelled, and every open tool call gets an answer in the history, so the server accepts the next message.
- A second message is no longer sent while one is running: the text stays in the box. Clear, and closing the panel, also stop the running reply; before, an old reply could land in the cleared chat.
- Fixed on the way: errors from the LLM server (a wrong API key, for example) went to the console only and are now shown in the panel; the thinking indicator now also stops after an empty reply.
- Tests: `test/chat-cancel.test.js` (a local HTTP server plays the LLM; the panel wiring is checked in the source only). Live check pending a Pulsar restart.

## No extra empty line at the end of a searched file (R4g, 2026-12-24)

- `grep-file` and `grep-project` treated a file's last newline as one more, empty line: `^$` matched it, `-v` and `-c -v` counted it, context showed it, and `filesWithMatches` listed files for it. Lines are now cut as grep cuts them, and an empty file has none.
- Tests: `test/search-lines.test.js`; `node test/grep-oracle/grep-diff.js text` (the only differences left are for a file with a NUL byte). Live-verified 2026-12-25.

## Search options match grep (R4g, 2026-12-24)

- `-B 0` or `-A 0` given with `-C` now wins over it, `maxMatches: 0` selects nothing, and `grep-file` `countOnly` stops at `maxMatches` like `grep -c -m`.
- Checked against GNU grep 3.11 (`node test/grep-oracle/grep-diff.js options`): 360 combinations, 0 mismatches. Tests: `test/search-options.test.js`. Live-verified 2026-12-25. Found live and fixed the same day (needs a restart): with `maxMatches: 0` the reply claimed that nothing matched with the exact case.

## Server session folder no longer counted as changed by a command (XW4, 2026-12-24)

- A command run in the plugin's own folder counted `session/session-stats.json` in `filesChangedByCommand`. The `session` folder is now skipped. Tests: `test/shell-edits-skip.test.js`. Live-verified 2026-12-25.

## TODO items closed without code (2026-12-24)

- XW13 (`grep-project` on a large tree): already covered by the XW23 work; checked live, a search over every project returned `timedOut` after 8 s.
- R3a: its last part (moving `delete` Mode 6 warning text into the shared nudge) was dropped by PJ, as it would not change behaviour.

## grep-project: excludeGlob and filesWithoutMatch (R4g, 2026-12-24)

- `excludeGlob` leaves matching files out (like `grep --exclude`). `filesWithoutMatch:true` lists the files with no matching line (like `grep -L`); asking for both file lists is refused.
- Test: `test/grep-project-exclude.test.js`. Live-verified 2026-12-24.

## run-command: files changed through the shell (XW4, 2026-12-24)

- The reply lists `filesChangedByCommand` (count and up to 10 paths). `get-edit-stats` counts `commandsThatChangedFiles` and `filesChanged` under `run_command.outcomes`.
- Looks only at the project that holds `cwd`, skips `.mcp-ignore` entries, and counts nothing when the project is over 5,000 files or takes over 2 s to read. Build output and anything else that changes during the command is counted too.
- Test: `test/command-shell-edits-stats.test.js`. Live-verified 2026-12-24.

## get-edit-stats: why edits failed (S8, 2026-12-24)

- New `_faultTable` in the report: one row per fail reason with a total and a count per edit tool, biggest first. Rows can overlap (`insert` / `delete` tally a shared and an own reason for one failure). Left out when nothing failed.
- Test: `test/get-edit-stats.fault-table.test.js`. Live-verified 2026-12-24.

## Glob `**/` also matches no folder (XW25, 2026-12-24)

- `lib/**/*.js` now matches files directly in `lib` as well as in subfolders; before, `**/` needed at least one folder. A leading `**/` still starts at a folder boundary. Affects every `glob` / `excludeGlob` argument.
- Test: `test/glob-regex.test.js` (red 3 of 10, then 11 of 11). Live-verified 2026-12-24.

## session-notes: stable ids and export (XW19, XW20, 2026-12-24)

- Each note shows an `[id ...]` taken from its creation time, so it survives edits and deletes. `id` can be passed instead of `index`.
- New action `export` copies one project's notes to a new `.ndjson` file in TEMP.
- Tests: `test/session-notes-id.test.js`, `test/session-notes-edit.test.js`. Live-verified 2026-12-24.
## README and TODO brought up to date (2026-12-24)

- README: test counts, `write-file` refusal, the `session-notes` part edits, which buffers `run-command` saves, and its known limits.
## session-notes: smaller edits (XW20 part, 2026-12-24)

- New actions `append` (add lines to one note) and `replace-text` (change text that occurs exactly once in it), and `read` with `index` returns one note.
- Test: `test/session-notes-edit.test.js`. Live-verified 2026-12-24 after a restart.
## run-command saves only its own project's buffers (XW10, 2026-12-24)

- It used to save every modified buffer, including ones from other open projects. It now saves those in the project that holds `cwd` (or under `cwd` when no project does). Other modified buffers stay unsaved, are not reloaded over, and are listed as `leftUnsaved`.
- Test: `test/preflight-scope.test.js`. Live-verified 2026-12-24: an unsaved file of another project stayed unsaved and was listed.
## write-file refuses a call with no `text` (R3q, 2026-12-24)

- A missing or misnamed `text` argument used to write an empty file and report success; with `overwrite:true` it wiped the file. It is now refused and nothing is written. `text:''` still makes an empty file.
- Test: `test/write-file-text.test.js` (4 of its 6 checks failed before the fix). Live-verified 2026-12-24 after a restart.
## New tool `normalize-line-endings` (XW3, 2026-12-24)

- Rewrites every line ending of a file to LF or CRLF and saves it. `dryRun:true` reports how many would change. A file holding a NUL is refused, as is a file that is not valid UTF-8 unless `allowInvalidUtf8:true`.
- In the `fileAdmin` group, which is off by default (switch it on with `enable-group`). It is registered inside the edit block, so `edit` must be on too.
- Test: `test/normalize-line-endings.test.js`. Live-verified 2026-12-24 on a scratch file with mixed endings (dry run and commit to LF); the NUL refusal was not reached live.
## `run-command` counts test runs; its description explains doubled backslashes (XW5 part and XW16, 2026-12-24)

- When one of the last 5 output lines reads "N passed, M failed", `run-command` counts `testsPassed` or `testsFailed` under `outcomes` in `get-edit-stats`, for direct and background runs. These are not hits or misses. Other summary styles and compiler output lines are not counted.
- The `run-command` description says a backslash shows doubled in its JSON replies and should be typed once.
- Test: `test/command-test-outcome-stats.test.js`. Live check `test/live/todo-1224.js` passed 2026-12-24.
## The disable-group prompt has labelled sections (G10, 2026-12-24)

- The group buttons are shown under Edit, Search, Nav / file, RE / Ghidra, Kernel and Other (`debugging`), like the stats panel.
- Test: `test/tool-catalogue.group-sections.test.js`. Checked live 2026-12-24 (PJ, screenshot).
## A skipped rescue is now named (R2g, 2026-12-24)

- With `occurrence` above 1 the whitespace/unicode rescue is not run. If it would have found the text, the "content not found" refusal now says so and what to do.
- Test: `test/match-engine.rescue-skipped.test.js`. Live check `test/live/todo-1224.js` passed 2026-12-24.
## A part-line `replace` that finds nothing says where the text is (R2b, 2026-12-24)

- "fragment not found in scope" now adds one of: the line outside the scope that holds the text, a line that differs only in case or spacing, or the closest line. Nothing is added when no line is close. For a multi-line `old_str` only its first line is compared, and the message says so.
- Test: `test/replace-fragment.near.test.js`. Live check `test/live/todo-1224.js` passed 2026-12-24.
## `replace-function-body` checks its result; the reload guard compares contents (R3a part and S7, 2026-12-24; live-verified 2026-12-24)

- `replace-function-body` now warns when the new body unbalances braces, comments or `#if`, and suggests the signature as an anchor when `afterLine` or `beforeLine` picked the function. It commits through `ctx.commit` like `insert`.
- The structure warning no longer needs the file to be open in a tab (all tools that declare it).
- The S7 guard compared modification times. A time restored by a program is not exact, so an unchanged file blocked every later reload. It now compares contents.
- Test: `test/replace-function-body.checks.test.js`, live check `test/live/replace-function-body.js`.
## A new client connection no longer half-reloads the server (S7, 2026-12-24; live-verified 2026-12-24)

- Each new client session re-read `mcp-registration.js`, `tool-framework.js`, `schema.js` and `lint-helpers.js` but kept every other module cached. After an edit, new code could run against old: on 2026-12-24 `insert` failed with `bumpModifiers is not a function`.
- Now, if any other module has changed since start, nothing is reloaded: the loaded set stays in use and Pulsar shows one warning to restart. Chosen over also reloading `edit-stats.js`, which would have lost the counts of sessions still connected.
- Limit: an edit made after Pulsar starts but before the first client connects is not covered.
- New `lib/reload-guard.js`; test `test/reload-guard.test.js`, live check `test/live/reload-guard.js`.
## `run-command` description warns about the blank `ExitCode` (XW8, 2026-12-24)

- Windows PowerShell 5.1 often leaves `ExitCode` blank after `Start-Process -PassThru` unless `$p.Handle` is read before waiting. The tool description now says so.
- Also new: `test/session-404.test.js` (R3f), source checks on the 404 and 400 answers for unknown and missing session IDs.

## Stats panel shows failed hints (S1, 2026-12-24; live-verified 2026-12-24)

- Each tool row now has a `hints failed:` line beside `hints:`, for the tools that count hint success and failure.
- Test: `test/hints-failed-row.test.js` (the panel part is a source check).

## `sed` failures are written to the fault log (S6, part, 2026-12-24; live-verified 2026-12-24)

- A scope hint that is not found or is ambiguous, a script that does not parse or fails to run, and a script that changes nothing now each write one record for `get-failure-log`. Before, only the counters moved.
- Test: `test/sed-fault-log.test.js`.
## Failures counted in the kernel check tools (S6, part, 2026-12-24; live-verified 2026-12-24)

- `checkpatch`, `check-struct`, `namingcheck` and `check-function-docs` now count hits and failures. Before, `checkpatch` counted nothing, `check-struct` counted only calls (as hits), `check-function-docs` counted under a hyphenated key that `get-edit-stats` does not read, and the lifetime totals of the two naming and docs tools stayed at zero.
- New counters: `cannotRead` (those four and `insert-function-doc`), `notSupported` (`check-struct`). `check-struct` failures now count as faults in the totals. A `hit` is a file that was read and checked.
- Test: `test/kernel-check-stats.test.js`.
## Edit stats count the hint modifiers (S5, 2026-12-24; live-verified 2026-12-24)

- `insert`, `replace` and `sed` accepted `hintRadius`, `ifdefEdge`, `fuzzyWhitespace` and `fuzzyContent` (`sed` not the last) but counted some or none of them in `hintsUsed`. Each given one is now counted once; success rates are unchanged.
- Test: `test/hint-modifier-stats.test.js`.

## Line-ending mix in `get-file-summary` and the repo map (XW2, 2026-12-24; live-verified 2026-12-24)

- `get-file-summary` returns `lineEndings`, for example `LF 5980, CRLF 108 (mostly LF)`.
- The repo map's health flag `[crlf xN]` is now `[endings: ...]` with the same wording, still only for files that have CRLF lines.
- Test: `test/line-endings-report.test.js`.

## `insert` refuses an after anchor together with its before twin (XW14, 2026-12-24; live-verified 2026-12-24)

- `afterString` with `beforeString` (also the `Content`, `Function` and `Symbol` pairs) inserted at the `after` side and ignored the other without saying so. It is now refused, nothing changes, and it counts as `fails.conflictingAnchors`.
- Test: `test/insert-conflicting-anchors.test.js`.

## Edit stats count a command that did not run (2026-12-24; live-verified 2026-12-24)

- `run_command` gained the misses `declined`, `unanswered` (no answer, or the panel closed), `noPanel` and `cancelled` (not started, or ended by a cancel). Before, a command that was not run left no trace.
- They count as misses, not faults, so the hit percentage is unchanged.
- Test: `test/command-notrun-stats.test.js`.

## Destructive-command prompt: answers before the client gives up (XW9, 2026-12-24; live-verified 2026-12-24)

- The Run/Cancel prompt now waits 45 seconds, not 120. MCP clients commonly give up at 60 s, so the caller saw a time-out with no result, and a later click on Run still ran the command.
- A command that was not run is reported with the reason, the word that needed approval (`matched` inside the reason) and, on time-out, `Not approved` and a request to ask the user before sending it again.
- A command approved late in the window that then runs long can still outlast the client. `background:true` does not change the wait.
- Test: `test/command-confirm.test.js` 4d and X1 to X5.

## Session notes: a write with no `project` says which project was picked (XW17, 2026-12-24; live-verified 2026-12-24)

- With more than one project open, the reply now warns that the project was picked from the active file (or was the first open project), names the other open projects, and gives the call that removes the note so it can be written again.
- Nothing changes when `project` is given or only one project is open. `project` is still optional.
- Test: `test/session-notes-store.test.js` 6s to 6w.

## Session notes: index tags read `[note N]` (XW18, 2026-12-24; live-verified 2026-12-24)

- A read showed each note's index as a bare `[3]`, which a bracketed number in a note body could not be told from. Tags are now `[note 3]`, and the hint line says only those are indexes. Note text is unchanged.
- The stored file and `edit` / `delete` (by position) were never affected.
- Test: `test/session-notes-store.test.js` 6p to 6r.

## Cancel: `batch` stops, and a command started by `execute` or `batch` is ended (XW24, 2026-12-24; live-verified 2026-12-24)

- A client cancel now stops `batch`: no further step starts, and the reply says `Cancelled by the client.`
- A `run-command` running inside `execute` or `batch` is ended on a cancel, child processes included. A call that had not started does not start.
- A `run-command` called directly and already started still runs to its end, as before. One whose request was already cancelled is not started.
- Test: `test/cancel.test.js`. Live: `node test/live/cancel.js`.

## `npm audit fix`: six of the seven vulnerable packages updated (H15, 2026-12-24)

- `cross-spawn` 7.1.2, `body-parser` 2.4.0, `dompurify` 3.5.2, `hono` 4.13.28, `@hono/node-server` 2.1.13, `fast-uri` 3.1.9 (and `iconv-lite` 0.7.3). `zod` 3 is left: its fix is the move to zod 4 (H8).
- `npm audit fix` changed only `package-lock.json` and reported `up to date` with the old versions still in `node_modules`; `npm ci` installed them.
- `npm ci` also removes the two hand-applied patches (`router`, `merge-descriptors`), because `patch-package` is not installed. Both patched `index.js` files were copied back.

## `@//session-end` no longer resets the edit stats (H16, 2026-12-24)

- The shortcut told the model to call `get-edit-stats` with `reset:true`. It now adds the totals to the notes and leaves the counters (`shortcuts.md`, `SHORTCUTS_SAMPLE` in `lib/chat-panel.js`). An existing copy of the shortcuts file is not rewritten.

> Last audited against live code: 2026-11-03, latest pass: the regex work of 2026-10-28 to 2026-11-03 -- regex removed from every edit tool (TODO R2a), the `sed` change-report fix (R4i), the POSIX regex layer of the search tools with its `extended` parameter and grep syntax mode (R4g step 1, R4e, R4j), and `wordRegexp` and `lineRegexp` (R4g step 2), each live-verified after a restart, with the matching checked against real GNU grep 3.11 (`test/grep-oracle/`) and GNU sed 4.9 (`test/sed-oracle/`); not probed live: `find-text` and a positive `search-functions` match (both need an active editor) -- see the top five entries; the entries between them and 2026-10-25 were not re-audited in this pass; previous audit, 2026-10-25, latest pass: the `sed` tool rewrite (TODO R4a to R4d, 2026-10-18 to 2026-10-25, running real GNU sed 4.9 scripts, live-verified after a restart together with its scope hints and one real commit), the `replace-block` wording fix (R1l), the `replace-function-body` description fix (R1m) and the README and tool catalogue updates, each live-verified after a restart where it touches running code -- see the top entries; the entries between them and 2026-10-17 were not re-audited in this pass; previous audit, 2026-10-17, latest pass: the `replace` follow-up work of 2026-10-16 and 2026-10-17 (multi-line `fragment:true` spans, the cheap retry, and the outside-scope and mid-line failure handling, TODO R1a to R1i, plus the `matchSpan` move, R1f), each marked live-verified after a restart in its own entry -- see the top entries; the entries dated 2026-10-14 to 2026-10-16 below them were not re-audited in this pass; previous audit, 2026-10-12, latest pass: Stages 4 and 5 (`replace-all` and `sed` on pure planners), the engine failure-reason work of 2026-10-11 and the 2026-10-12 message fixes, all live-verified -- see the three top entries; previous audit, 2026-10-10, latest pass: the named-group replacement bug fixed in `replace-all`, `sed` and `replace-across-files` (new helper `unpackReplaceArgs`, live-verified after a restart), plus the Stage 2 tests and golden captures and the Stage 3 matcher `lib/edit-match.js` (pure, not wired) -- see the top entry; Stage 1 of the same plan (2026-10-09) is the entry just below it. Previous audit, 2026-10-08, latest pass: `replace` gained opt-in part-line mode (`fragment:true`) and two unit test files, both mutation-checked, live-verified after restarts -- see the 2026-10-08 entry below the Stage 1 one. Previous audit, 2026-09-30, latest pass: stats coverage and the stats panel completed (20 previously uncounted tools added to the schema, `replace`/`delete` and a Kernel group added to the panel, silent-counting defects fixed), stats side live-verified after a restart -- see the top two entries. Previous audit, 2026-09-27 (latest pass: `fuzzyWhitespace` now reindents on commit for `replace`, live-verified; audited and confirmed this is NOT shared across all engine tools -- `replace_block`/`replace_function_body` no-op by design, `applyEditSpan` and `str_replace`'s own commit path do not get it at all -- see the top entry.) Previous audit, 2026-09-24 (latest pass: S4e closed match-only, with Section 3's commit half deliberately not wired; the stats double-count fixed and live-verified; `_s4e_section3_fragment.js` header, README and this file corrected -- see the top entry. Earlier the same day: S4e: Section 2 (scope resolution) confirmed wired since 2026-09-23 and live-verified, including its `occurrence`-default ambiguity fix; `str_replace`'s `allSymbols is not defined` ReferenceError -- the real reason committed edits sat unsaved in the buffer -- fixed and live-verified after a restart, all 7 standing suites 213/213 clean; Section 3 wired and live-verified earlier the same day; see the second entry below. Earlier 2026-09-23 audit follows, where the "Sections 2 and 3 remain unwired" wording is now historical.) Previous audit, 2026-09-23 (S4e: Section 1 (dry-run preview) wired into `mcp-registration.js` and fully live-verified after a restart — all 7 standing tests clean, `get-diagnostics` 0/0/0, and a real live dry-run + commit through the actual edited code both confirmed the expected `🔍 DRY RUN`/`❯` output; Sections 2 and 3 remain unwired (bug-fixed, unit-tested, policy-approved from an earlier session — 2 confirmed bugs found+fixed: Section 3's wrong import path, Section 2's per-hint-type wording gaps plus a nonexistent `candidates` field fixed as `raw`; both open policy questions answered by the user: Section 1's marker/header byte-change approved, Section 3's two-hits-per-line counting confirmed correct; all 3 sections unit-tested clean 33/10/10 against real or mocked engine code); S4d: `buildReplacePreview`, the shared replace-style dry-run preview builder in `match-engine.js`, confirmed live-verified after a restart — 6/6 standing tests clean before and after, plus a new 16/16 functional test run directly against the real live module; still a pure addition, not wired into any tool yet; S4c: audit found `str_replace` already had sectionHint/preprocBlock/preprocSide, logHintFailure, and occurrence-on-hint from an earlier session; fixed the one confirmed remaining gap — `fuzzyWhitespace` forwarding on the afterString/beforeString scope-narrowing call — live; the structural "str_replace still doesn't call resolveScope() itself" gap remains, recommended to fold into S4e; S4b: new pure `lib/fragment-match.js` character-span matcher + `applyEditSpan` in `lib/match-engine.js`, additive only, not wired into any live tool yet, 29/29 new tests plus all 5 standing tests still clean — NOT live-restart-tested since nothing calls it yet; S4a: `str_replace` now delegates its own inline rescue to `lib/recover.js`, live-verified after a restart across all five `profiledMatch`/`partialMatchRescue` branches; S4 shared failure diagnosis and counters for `insert`/`delete`/`replace-block`, `delete` Mode 4 fuzzy/regex flags, the S4 regex row fix, per-line `^`/`$` anchors and the drift/exact-outside-scope wording changes all live-verified; `insert` `afterContent`/`beforeContent` now forward `regex`/`fuzzyContent` too, live-verified 2026-09-22 after a restart (closing the gap found the same day); the S3 identifier-boundary helper is unit-tested and not wired into any tool; earlier: engine occurrence safety S1, S2, S2b, S2c and S2d, hint-gap closure for `delete`/`read`, stats-counting fixes, and `retryOnFail` all live-verified; `apply-patch` dryRun-default shipped but NOT live-verified — see below)
## Version 0.26.0: `execute` added to the tool catalogue (2026-12-24)

- `execute` was registered but missing from `lib/tool-catalogue.js`, so `list-tools` did not show it. Added (group `fileOps`), and the `fileOps` setting's description now names `batch` and `execute`.
- README brought up to date for 0.26.0.
## `get-edit-stats` shows the miss counters of `batch` and `execute` (2026-12-24; live-verified after a restart, as is the catalogue entry below)

- `misses.stepFailed` (`batch`) and `misses.scriptFailed` / `misses.cancelled` (`execute`) were counted and saved but not shown, because these tools are left out of the headline totals. They now appear in the tool's own block; the totals are unchanged.
- Test: `test/get-edit-stats.compact.test.js` block 6.
## `execute`: stops on a client cancel, and names failed calls (2026-12-24; cancel live-verified with `node test/live/cancel.js`)

- A cancel from the client now stops the script and no further call starts. A call already running finishes. The reply says `execute cancelled.` and counts as `misses.cancelled`, not `scriptFailed`.
- A failed call whose message the script did not pass on (a `call` nobody awaited, or an ignored `tryCall`) is listed under `Failed calls:` (at most 5). Before, only the count was shown.
- Tool handlers now get `ctx.signal`, the request's abort signal.
- Not covered: a `run-command` already started by the script keeps running after a cancel, and `batch` does not stop on a cancel.
- Test: `test/execute.test.js` cases 18 to 20.
## New tool `execute`: a short JavaScript program that calls the other tools (XW22 step 4, 2026-12-24; live-verified)

- `execute` runs `code` in QuickJS (WebAssembly, new dependency `quickjs-emscripten` 0.32.0). The program has no `require`, `process`, files or network; `call(name, args)` and `tryCall(name, args)` reach the server's tools through the same wrapped handler as a direct call, edits and commands included. Only the return value and `log()` lines come back.
- Limits: `timeoutMs` (default 50000), `maxToolCalls` (default 50, at most 200), `maxOutputChars` (default 20000), 64 MB of memory. Calls run one at a time. A call still running at the timeout finishes; no new one starts.
- QuickJS is loaded with `require`, not the package's own `import()`, so that it works in Pulsar.
- `batch` cannot run `execute`, and `execute` cannot run `batch`, `execute` or `enable-group`.
- Test: `test/execute.test.js`. Live: `node test/live/run.js execute`.
- Step 3 (trying Claude Code's own Code Mode) was skipped (PJ): it runs only in an interactive terminal session with the Claude Code command line, which is not installed here.

## Garbled icons and dashes in tool replies repaired (2026-12-24; replies live-verified with `run.js icons`, chat tip needs a restart)

- 482 characters in `lib/mcp-registration.js` had been read as Windows-1252 and saved again (the run-command padlock showed as four odd characters). Restored, plus three icons in the `diff-preview` replies that had become `?`.
- `test/fix-mojibake.js` (dry run unless `--write`) repairs a file; `test/mojibake.test.js` fails if a `lib/` file has such text again.
- The chat panel tip now mentions procedures as well as shortcuts.

## Tools with their own string `scope` work again (2026-12-24; live-verified)

- `get-diagnostics`, `get-compiler-diagnostics` (`scope: "file"|"project"`) and `get-edit-stats` (`scope: "session"|"lifetime"|"both"`) refused every `scope` value with "scope must be an object", because the position-hint `scope` object check ran for all tools. `lib/tool-framework.js` now skips that check and the flattening for a tool that declares its own `scope`. Tools with the hint object behave as before.
- Test: `test/tool-framework.own-scope.test.js`. Live: `node test/live/run.js own-scope`.

## Named procedures run from the chat panel, with no model (G8 Tier 3, 2026-12-24; live-verified in the panel)

- Typing `@//name` (optionally `var=value`) as the whole chat message runs `procedures/<name>.proc.json` from the first project folder and shows each step. No API key is needed. The `@//` picker lists procedures beside the `shortcuts.md` prompts.
- The engine moved to `lib/procedures.js` and `test/live/run.js` uses it. New: `assert` (same as `expect`), `on_fail` of `"abort"`, `"continue"` or `"retry"` (a list of steps still works), `if` as `"a == b"` or `"a != b"`, and `{{exitCode}}`. No loops.
- Example: `procedures/post-edit-verify.proc.json`, run with `run.js` on the running server (3 of 3; with a missing file it aborts). Test: `test/procedures.test.js`.

## A background command can be watched in its own console window (2026-12-24; live-verified)

- `run-command` takes `window:true` (implies `background`, Windows only). The job's output is written to `%TEMP%\mcp-job-*.log` and a PowerShell console follows that file (`lib/job-window.js`).
- The console is view only: closing it does not stop the job. It stays open after the job ends until you close it. The log files are not deleted.
- Test: `test/job-window.test.js`. `test/live/job-window.json` passed 3 of 3 on the running server.

## Live test procedures take variables, conditions and clean-up steps (G8 Tier 3, 2026-12-24; live-verified)

- `node test/live/run.js <name>` runs `test/live/<name>.json`. `var=value` on the command line overrides the script's `vars`; a `{{name}}` with no value fails the step instead of being sent to the tool.
- A step may have `if` (`"passed"`, `"failed"` or `{ var, equals }`) and `on_fail` (steps run when it fails; the failure still counts). An unknown condition fails, so nothing is skipped by mistake. Skipped steps are counted apart.
- Running a procedure from the chat panel came next: see the entry above.
- Test: `test/live-runner.test.js` (17 checks). Example: `test/live/find-line.json`, run on the running server both ways (found, and `needle=gamma`); `smoke.json` still passes 22 of 22.

## A tool can be called in a test, with no HTTP and no Pulsar (G8 Tier 2, 2026-12-24)

- `test/harness.js`: `createHarness()` registers the real tools against a mock editor and buffer in a temp project folder; `callTool(name, args, mockEditor)` checks the arguments as `batch` does and returns the tool's result. Stats are paused and the package folder is a temp one, so nothing reaches `session/`.
- The mock has no grammar and no linter: symbols come from the regex finder. It proves tool logic, not Pulsar behaviour, so `test/live/run.js` is still the check for that.
- Test: `test/harness.test.js` (11 checks). No `lib/` file changed, so no restart is needed.
## Edit tools refuse a file that is not valid UTF-8 (R2h, 2026-12-23)

- Pulsar's buffer decodes such a file lossily, so any edit and save replaced each bad byte with U+FFFD, silently. The write tools now check the bytes on disk first and refuse, naming the byte, offset and line (`lib/utf8-guard.js`). `allowInvalidUtf8:true` overrides. A buffer opened in another encoding in Pulsar is left alone.
- `write-file` is guarded only with `overwrite:true`. `replace-across-files` skips such files and lists them in `skipped` (no override there). A UTF-16 file opened as UTF-8 is refused too.
- Test: `test/utf8-guard.test.js`. `test/live/utf8-guard.json` passed 6 of 6 on the running Pulsar; the `replace-across-files` skip was probed live after a restart.

## One-letter C functions are found (2026-12-23; live-verified after a restart)

- `replace-function-body` on a `.c` file said "No functions detected" for `int f(void)`: the regex symbol finder dropped one-letter names in C (it allowed them in JS only). Test: `test/tree-sitter-symbols.short-c-name.test.js`; S16 in `tree-sitter-symbols.test.js`, which asserted the old rule, now asserts the new one. Live script: `test/live/c-functions.json`.
## Pulsar's parser is now really used for symbols (2026-12-23; live-verified after a restart)

- The tree-sitter symbol path had never returned anything here: Pulsar's `captures()` wrapper throws when given no second argument, and our `catch` turned that into an empty list, so every language ran on the regex finder. It now passes `{}`.
- With it working: C/C++ definitions span the whole `function_definition` (a return type on its own line is included, prototypes are skipped); a definition on the first row no longer stretches to the end of the file; names only the regex finder knows (`registerTool`) are merged in.
- `replace-function-body` reads the name from line 2 of `newBody` when line 1 is only a type.
- Effect to expect: more symbols than before (class methods, for one), so `occurrence` counts and symbol lists can differ.
- Test: `test/tree-sitter-symbols.parser-path.test.js`. `test/live/c-functions.json` passed 12 of 12 in a fresh session on the running Pulsar.

## The server listens on this computer only (2026-12-23; live-verified after a restart)

- `app.listen(port)` accepted connections from the whole network, with no authentication seen in the request handling. It now binds `127.0.0.1` and `::1` only (`lib/listen-local.js`). A client on another machine can no longer connect. Needs a Pulsar restart. Test: `test/listen-local.test.js`.

## `batch` tool (XW22 step 2) and the live test runner (G8 tier 1) (2026-12-23)

- `batch` runs up to 25 tool calls in order (`calls: [{ tool, args }]`), stopping at the first failed step unless `stopOnError:false`. No interpreter. Each step is validated against the tool's schema and goes through the same wrapped handler as a direct call, so ignore rules and the destructive-command approval still apply. A client that asks for approval per tool sees only `batch`. In the `fileOps` group.
- `node test/live/run.js <script.json> [port]` replays a script against the running server and checks `matched`, `exitCode`, `messageCount`, `contains`, `notContains`; `{{tmp}}` and `save` pass values between steps. `test/live/smoke.json` covers F2, G1, XW7 and `batch` (22 of 22 passed on the running server).
- Fixed: every new MCP session reloads `mcp-registration.js` and calls its `deactivate()`, which killed all background jobs. The job store now lives in `lib/command-jobs.js` and jobs are killed only when the package closes. Live-verified after a restart (`test/live/jobs-start.json`, then `jobs-survive.json`).

## `run-command` git checkpoints (TODO G1) (2026-12-23; live-verified)

- When the working folder is in a git repository, `run-command` first snapshots it (tracked and untracked files, not ignored ones) to `refs/mcp/checkpoints/<ms>` and returns `gitCheckpoint: { ref, restore }`. Restore a file with `git restore --source=<ref> -- <path>`.
- This replaces the TODO's `git add -A` before and after each command, which would have overwritten partial staging and lost the recovery point. The index, branch, HEAD and working tree are not touched. The newest 50 checkpoints are kept; an unchanged tree reuses the last one.
- `git` is taken from PATH, then GitHub Desktop, Git for Windows or Pulsar's bundled copy (`lib/git-checkpoint.js`). No git or no repository: nothing happens. A git error is reported in `gitCheckpoint.error` and the command still runs.
- Not built: the optional session-end commit.
- Test: `test/git-checkpoint.test.js`.

## Occurrence retry (TODO F2) (2026-12-23; live-verified)

- After an ambiguous anchor, `insert({ filePath, occurrence:N })` alone now re-runs the failed call at match N. No need to resend `new_str` or the anchor. The failure text says so.
- One-shot, same file only. Cleared by any other `insert` result or a commit to that file by any tool. A retry that fails again (N past the last match) can be corrected. A fresh ambiguous call with no `occurrence` still refuses, and with nothing pending a bare `occurrence` call is refused as before.
- Framework feature `retryOccurrence` (`lib/tool-framework.js`). Also on `delete`, `replace` and `replace-function-body` (the same bare `{ filePath, occurrence }` call). `delete`'s ambiguous `startContent` and `replace-function-body`'s duplicate-name reply now return `matched:false, ambiguous:true`; `newBody` is optional in the schema, and the handler refuses a real call without it. All four count `retryMerges`, `retryMergeHits`, `retryMergeFails`.
- Test: `test/tool-framework.occurrence-retry.test.js`.

## `run-command` background mode and the new `command-status` tool (TODO XW7) (2026-12-23; start, poll and kill live-verified)

- Why: a full build takes about as long as a tool call may last, so builds were killed by the timeout.
- `run-command` with `background:true` returns a `jobId` at once. The pre-flight and the destructive-command approval are the same as before. The timeout then defaults to 10 minutes, stdin is closed (a prompt gets end of file), and output still streams to the Command Output panel.
- `command-status` (new, group `fileOps`): state, exit code and the output since the last call; `wait` (up to 45 s), `kill`, `all`; no `jobId` lists the jobs. A separate tool rather than a mode of `run-command`, following the design rules.
- Kill and timeout end the whole process tree (`taskkill /T /F` on Windows). `deactivate()` kills running jobs. At most 8 run at once. Each stream keeps its last 100,000 characters and a reply says `truncated` when something was lost.
- After a job ends, open files it changed are reloaded, but never over unsaved edits.
- New module `lib/command-jobs.js`; new test `test/command-jobs.test.js` (seen failing first). Stats key `command_status`. `node test/check.js`: 69 test files, 5,957 checks, 0 failing.
## Ghost window fixed upstream in `linter-bundle` (TODO H14) (2026-12-23; no change in this repository)

- The window that stayed stuck half-closed after one click on X was an upstream bug: `linter-bundle` 2.6.2 called `instance.deleteLinter` after `deactivate()` had set `instance` to null (reported as https://github.com/asiloisad-pulsar/linter-bundle/issues/6).
- PJ reports it fixed upstream. Checked in the installed copy: version 2.6.3, where the provider's disposal returns early once the package has been deactivated, so the local one-line guard is no longer needed.
- Not re-run for this entry: the Explorer-open-then-X test.
## README and LLM-FAILURE-MODES brought up to date (2026-11-19)

- Why: PJ asked for both documents to show the server as it is now, without references to old tools and numbers.
- README.md rewritten (571 to about 290 lines): a status table (version 0.25.0, 53 catalogue tools of which 34 are on by default, tool-definition size, 68 test files and 5,926 checks), recent changes, one accurate table per tool group, the real settings list, how edits behave, session notes, the Command Output panel and its known limits, emergency revert, a source-layout table and the test commands. Removed: tools that no longer exist, the old "~7,400 lines" and "47 test files" figures, and the long module-by-module history (that stays in this CHANGELOG).
- LLM-FAILURE-MODES.md: removed-tool references (replace-block, find-text, get-active-editor-info, `lint:true`) corrected or marked as removed; apply-patch evidence now says the 50 failures predate the 2026-11-19 repair; new Failure Modes 26 (mixed line endings) and 27 (several edits all-or-nothing); open items list the run-command field-test items (XW4 to XW10) and the line-ending items (XW2, XW3). The historical counters for removed tools stay, marked as such.
- package.json: the Edit and Navigation group descriptions in Settings listed tools that were removed long ago (`replace-text`, `insert-at-line`, `get-surrounding-context`); they now list the real tools.

## Test files merged: 99 to 68 (2026-11-19)

- Why: PJ said the flat test folder needed sorting and merging. Chosen scope: merge small related files, keep the folder flat.
- 15 merged files replace 46 originals: tool-removals, scope, project-scope, replace-edits, apply-patch, lint-scope, tree-sitter-symbols, tool-groups, repo-map, fail-diagnostics.cases, delete, mid-line-hint, match-engine.match-content, match-engine.occurrence (and see the git history / scratch/merged-originals for the originals). Each former file runs in its own block in the merged file, so names and counters stay separate; the merged file prints one aggregated "N passed, M failed" line because run-all.js reads only the last such line.
- Not merged on purpose: files with async tests (their summary prints later), files whose process.exit is not a plain end-of-file exit (match-engine.preview, match-engine.subject-wording), and groups that share module state (edit-stats, tool-framework: the pause/fault-log test sets up a temp session folder).
- Check: `node test\check.js` 68 test files, 5926 checks passed, 0 failed (the same 5926 as before the merge). Originals kept in scratch/merged-originals (PJ clears scratch).

## Line endings kept on whole-line replace (R2d, XW1; 2026-11-19)

- Why: setTextInRange gives every inserted line the ending of the FIRST replaced row, so a replace over an LF row followed by a CRLF row changed the CRLF row to LF; replacing the last row of a file with no final newline added a newline.
- lib/match-engine.js withRowEndings(): applyEdit and applyEditAll write each new line with the ending of the original row it takes over (read from the buffer text), pass normalizeLineEndings:false, and leave an unterminated last row unterminated. apply-patch confirm uses the same option. A stray trailing CR on new_str is treated as the row ending.
- Tests: test/apply-edit.row-endings.test.js (7); test/match-engine.crlf-bom.test.js W8 now expects the row ending kept (it asserted the old dropping behaviour). Full check: 99 test files, 5926 checks, 0 failing. Live-checked 2026-11-19 over raw MCP, 8 cases (LF row + CRLF row replaced by 3 lines, one CRLF row, CRLF row to two lines in a mixed file, CRLF-only and LF-only files, delete a CRLF row, replace-all over mixed rows, unterminated last row): all pass; the 4 apply-patch confirm cases still pass.

## apply-patch fixed and live-tested (2026-11-19)

- Why: it had never been tested and failed in use. Probed live with 14 cases (LF, CRLF, mixed, multi-hunk, drift, wrong counts, no final newline, indent drift, add-only hunk, confirm).
- Bugs found and fixed in the fuzzy rescue (new lib/patch-rescue.js, pure, 12 tests): rescued added lines kept the patch indent instead of the file indent; an add-only hunk landed BEFORE its context; confirm called buffer.setTextInBufferRange, which does not exist (it threw, nothing was written); a mixed LF/CRLF file lost its CRs on confirm (now only the changed rows are rewritten, each with its own line ending). The preview is now in patch order.
- Confirm now refuses when the rescued patch was for a different file or the file changed since the preview. A hunk whose old lines do not all match is reported, not guessed.
- Direct commit reply now says `N hunk(s), +a/-r`; garbled characters (mojibake, stray `?`) removed from its messages.
- No description change and no promotion (PJ: not needed). Live results: all 4 confirm cases and the 10 direct/preview cases correct.

## replace edits[] (XW11), end-of-file insert fix (XW1), read ranges (XW12) (2026-11-19; live-checked)

- XW11: `replace` takes `edits:[{old_str,new_str},...]` in place of old_str/new_str: all or nothing, each literal span must match exactly once (checked after the earlier edits), one undo step, `dryRun` for the set, `backup:true` copies the text to %TEMP%\pulsar-mcp-backup. Planner: lib/multi-edit-plan.js (pure, 11 tests) + test/replace-edits.wiring.test.js. Live probe on a mixed LF/CRLF file: dryRun, ambiguous second edit (nothing written), two edits + backup, mixing refused, plain replace unchanged. apply-patch is not needed for this.
- XW1: about 20 byte-level cases showed replace/insert/delete already match LF/CRLF alike and write in the surrounding line ending. Real bug fixed: `insert endOfFile` on a file with no final newline joined the text onto the last line (lib/mcp-registration.js; test/insert-eof-no-newline.test.js; live-checked). Still open: a replace whose anchor ends on a CRLF row and adds lines loses that CR (same as R2d).
- XW12: `read` already has startLine/endLine (and pages 2000 lines); nothing to build.

## Lint detail capped (2026-11-19; live-checked: a file with 6 warnings returned 5 messages, "+1 more" and the label "(6 warnings)")

- Why: PJ asked to limit the lint that comes back with an edit (XW23). Lint was already scoped to the edited rows, but the detail itself had no limit: every message and every excerpt came back whole.
- lib/lint-helpers.js formatLintDetail(msgs, opts): at most 5 messages (LINT_MAX_MESSAGES, errors first, then in the order given), each excerpt collapsed to one line and cut at 140 characters with an ellipsis (LINT_MAX_EXCERPT). The headline now counts errors and warnings separately (lintCountLabel: "2 errors, 10 warnings", zero counts left out; the count-only line for whole-file writes uses it too, replacing "N issues"); a tail says how many were left out ("... +7 more: call get-diagnostics on this file for all"). lintSnapshot calls it; the count-only mode (whole-file writes) is unchanged.
- Tests: test/lint-helpers.cap.test.js (10). Full check: 94 test files, 5924 checks, 0 failing.

## scope rollout with a loose schema; search-symbol and replace-block removed (2026-11-19; live-verified after a restart over raw MCP)

- Why: PJ asked to roll the scope object out to the remaining tools (XW23). The first version (typed scope on delete, read, replace-block, replace-function-body, sed) made the list BIGGER (the five tools went from 5,545 to 6,499 characters: a typed object costs more than the bare flat hints). PJ kept scope, so it is now a loose object with a short description (290 characters) and the typing moved to the call.
- scope now: z.record(z.any()) with a one-line list of the keys. lib/scope-arg.js keeps the typed schema as SCOPE_STRICT_SCHEMA; checkScope(args) refuses a non-object, a wrong type (afterLine:'x') or an unknown key (inFuncton) with a message that lists the valid keys, and the tool framework runs it before flattenScope on both registration paths. Flat hints still work (passthrough).
- Rolled out to delete, read, replace-function-body and sed (replace and insert already had it); each served schema dropped by about 480 characters against the typed version.
- Removed search-symbol (0 lifetime uses; whole-word grep that grep-file and grep-project cover) and replace-block (0 lifetime uses; a non-function block is now a longer replace, or delete + insert). match-engine.js and tool-hints.js keep their replace-block labels and branches (dead code, used by shared tests).
- Usage numbers behind the choice (lifetime hits): replace 341, grep-file 97, insert 85, read 82, grep-project 16, replace-all 15, delete 11, sed 11, replace-function-body 2, get-structural-anchors 1, replace-block 0, apply-patch 0, search-symbol 0. Hint uses: afterString 85, afterLine 38, beforeString 24, inFunction 18, afterFunction 4, ifdefBlock 4, banner 3, beforeLine 2; never used: beforeFunction, afterSymbol, beforeSymbol, betweenHint, hintRadius, ifdefEdge. Trimming hints would save about 40 characters per tool, so they were left alone.
- Live: tools 47 to 45 (checkpoints group is on in this setup), served size 49,811 to 43,245 characters. read with scope:{inFunction} and with a flat inFunction returned identical text; scope:{afterLine:'x'} and scope:{inFuncton:'f'} were refused with the key list; a string scope is refused by the schema. Full check: 93 test files, 5914 checks, 0 failing.

## Finer tool groups, five off by default, enable-group fixed (2026-11-19; live-verified after a restart over raw MCP)

- Why: PJ asked whether more tools should default off (XW23). Tools are now gated one by one by their catalogue group, so a group can be small.
- Off by default: kernelChecks (checkpatch, namingcheck, check-function-docs), checkpoints (checkpoint, restore-checkpoint, list-checkpoints, diff-preview), fileAdmin (move-file, copy-file, create-folder, rename-folder, get-includes-and-defines), debugging (get-debug-log only), ghidra (package default was true). get-edit-stats, get-failure-log and session-notes moved to core (they are feedback on failing edits); check-struct moved to diagnostics.
- Fixed: enable-group re-ran the whole registration and the SDK throws "Tool X is already registered", so a runtime enable could not work. registerTool now skips a tool that is already registered and keeps the SDK original once; enable-group re-runs with the saved settings. The kernel check tools had been outside every group block (always on).
- Live: tools 62 to 43, served size 56,090 to 46,820 characters. enable-group checkpoints added 4 tools without a restart (43 to 47, 48,857 characters, no duplicates); a second call said already enabled.
- Note: an enable-group call saves the group as enabled in the settings, so it stays on after a restart until switched off in Settings. Existing explicit group settings are not overridden by the new defaults.
- Full check: 89 test files, 5913 checks, 0 failing (test/tool-groups.defaults.test.js, 13).

## write-file replaces create-file and replace-document (2026-11-18; live-verified after a restart over raw MCP)

- Why: PJ asked whether the two whole-file writers needed to be separate (XW23, fewer tools). One tool `write-file(filePath, text, overwrite?)` now does both.
- New path: folders are created, the file is written and saved, a tab opens, a lint count is added. Existing file: refused unless `overwrite:true`; with it the whole content is replaced through the buffer (undo works, style check runs).
- The decision is in lib/write-plan.js (planWrite, refuseExistingMessage) with test/write-file.test.js. create-file and replace-document are gone from the registration, tool-catalogue.js, README, edit-stats keys (now write_file), the panel lists, package.json and the tests that named them.
- Live: tools 63 to 62, write-file definition 677 characters; create on a new nested path, refusal without the flag (file untouched), overwrite with the flag all behaved. Served size 56,724 to 56,090. Full check: 88 test files, 5900 checks, 0 failing.
- Known quirk: the line count is the number of split pieces, so text ending in a newline reports one more line than an editor shows.

## find-text removed, read-file merged into read (2026-11-18; live-verified after a restart over raw MCP)

- Why: PJ asked about find-text, read-file and read (XW23, fewer tools). find-text was grep-file for the active editor only (0 lifetime uses); read-file was the whole-file reader that read lacked.
- `read` with no anchor now returns the whole file in pages of 2000 lines; `startLine` alone starts at that line; the note says which `startLine` gives the next page. Pure paging in lib/read-page.js (`wholeFilePage`, test/read-page.test.js, 14 checks). All other read modes are unchanged; the old "must provide an anchor" refusal is gone. Description gets mode (7).
- find-text and read-file are gone from the registration, tool-catalogue.js, README, edit-stats keys, the panel lists, package.json and regex-guard.js (REGEX_KEEP is now grep-file, grep-project, search-functions). test/regex-guard.test.js and test/search-engine.test.js counted four search tools and now count three (deliberate).
- Live: tools 65 to 63, neither name listed; read on a 6,325-line file with no anchor returned lines 1-2000 with the note; startLine 4001 returned 4001-6000 with a note to startLine 6001; a small file returned whole with no note; inFunction on a missing name gave the normal not-found message; a 10-12 range returned 3 lines; startLine 99999 gave "exceeds file line count".
- Served size: 59,064 to 56,724 characters (descriptions 33,689, schemas 20,917). Full check: 87 test files, 5890 checks, 0 failing.

## Six redundant tools removed, get-active-editor-info becomes get-file-info with an optional filePath (2026-11-18; live-verified after a restart over raw MCP)

- Why: PJ asked to drop tools that other tools already cover (XW23, fewer tool definitions) and to give the file-info tool a path parameter like the other tools.
- Removed: get-document (read / read-file cover it), rename-file (move-file renames and retargets the tab), save-file (edit tools auto-save; save-all stays), get-line-count, get-filename, get-full-path (folded into get-file-info). Gone from the registration, tool-catalogue.js, README, edit-stats keys, the stats panel lists and package.json; descriptions and the SAVE FAILED message that named them now say save-all, read-file or get-file-info.
- get-file-info (was get-active-editor-info): optional filePath, omit for the active editor; returns filename, filePath, lineCount and open; for a file open in a tab also active, language, cursorLine, cursorCol, modified; a file that is not open is counted from disk. requiresEditor is false, and it stays on the ignore-exempt list. Live: a closed file (package.json: 174 lines, open:false), an open file (open:true, active:false, language JavaScript), the active editor with no argument, and a missing file (clear error) all behaved.
- Served tools: 71 to 65; total characters 60,673 to 59,064 (descriptions 35,215, schemas 21,672).
- Test: test/tool-removals.get-file-info.test.js (12). Full check: 86 test files, 5877 checks, 0 failing. Old counters for the removed tools stay in session-stats.json, harmless.

## XW23 idea 1, step 2 and a second description trim (2026-11-18; live-verified after a restart, served size measured over HTTP)

- Step 2: the flat position hints are no longer listed in the `replace` and `insert` schemas (`withoutScopeHints` in lib/scope-arg.js); `scope` describes them. A tool that declares `scope` is registered as a passthrough object (`wrapScopeSchema`, called from lib/tool-framework.js), so flat hints (an old cached client schema, or a call that follows the description) still reach the handler instead of being stripped silently. Live: flat afterString worked unlisted, scope hints were honoured, the flat hint won over scope, a bad type inside scope was refused. Trade-off: flat hints are no longer type-checked. Test: test/scope-arg.test.js (20), test/schema.xw23-trim.test.js adjusted.
- Descriptions: the POSIX regex paragraph that sat word for word in grep-file, grep-project and find-text is about 210 characters shorter in each; shorter contextLines wording; get-edit-stats, session-notes and the sed scope paragraph rewritten shorter. test/session-notes-store.test.js now matches "explicit project".
- Served size (tools/list, 71 tools, JSON characters; script r25_desc_sizes.js): before this step 63,446 (descriptions 37,626, schemas 23,446); after step 2 62,244; after the description trim 60,673 (descriptions 36,052, schemas 22,244). Largest descriptions now: replace 1,731, sed 1,572, insert 1,519, delete 1,467, get-repo-map 1,221, read 1,170, grep-project 1,169.
- Left: the same `scope` change for delete, read, replace-block, replace-function-body and sed (about 2,500 to 3,000 characters); trimming replace, insert, delete and read descriptions; the goal of about 25,000 is still far off (the measure_tools.js and r25 numbers use different counting).

## XW23 idea 1, step 1: optional `scope` object for the position hints on replace and insert (2026-11-18; live-verified after a restart, by raw MCP calls)

- Why: the repeated position hints are the biggest part of the tool schemas (about 21,000 characters, 37 percent); idea 1 of XW23 is to carry them in one object. Step 1 only ADDS the object (no saving yet), to see that it works before hiding the flat names.
- `lib/scope-arg.js`: `SCOPE_KEYS`, `SCOPE_OBJECT_SCHEMA`, pure `flattenScope(args)`; `lib/tool-framework.js` calls it first thing in every tool call, so handlers still read the flat names. Only position hints go in `scope` (inFunction, afterFunction, beforeFunction, afterSymbol, beforeSymbol, afterString, beforeString, afterLine, beforeLine, betweenHint, hintRadius, banner, ifdefBlock, ifdefEdge); a flat hint wins over the same key in `scope`. Declared on `replace` and `insert` only. Test: test/scope-arg.test.js (14). Full check: 85 test files, 5859 checks, 0 failing.
- Live (script r25_mcp_probe.js sends raw JSON-RPC to the running server, because the chat client here still sends the OLD cached schema and turned `scope` into a string): replace with scope:{inFunction:'beta'} edited the right function; insert with scope:{afterFunction:'alpha'} worked; flat inFunction 'gamma' beat scope 'alpha'; scope:{afterLine:'x'} was refused with a clear type error. The server's tools/list has `scope` on replace and insert and not on the others.
- Served size measured for the first time (tools/list over HTTP, JSON characters, 71 tools): total 63,446, descriptions 37,626, schemas 23,446. This is not comparable to measure_tools.js (65 tools, raw text); use r25_mcp_probe.js for before and after from now on.
- Step 2 (not done) must not simply hide the flat hints: a client with an older cached schema keeps sending them, zod strips unknown keys, and the hint would be silently ignored. Needs a guard that refuses unknown top-level hint names.

## get-repo-map keeps to its budget, project scope on the search and listing tools, walks that stop early (2026-11-18; get-repo-map, get-project-files and grep-project live-verified after a restart; list-project-functions and search-symbol not yet probed)

- Why: PJ asked to fix get-repo-map ignoring maxTokens and the project-wide tools not being project-scoped, and noted that limits used to be applied only after everything had been searched.
- get-repo-map: output stays inside maxTokens (binary search on symbols per file, then on number of files; new lib/repo-map.js); each file is read once; cross-file references are counted in one pass per file (`countRefs`) with the same results as the old loop; stops analysing at 60 s and says so; health block only for shown files, at most 10 lines; indented (local) symbols are no longer listed. Live: 300-token budget gave about 120 tokens for one project and about 289 for `project:'all'` over 219 files (before, `all` hit the 80 s device timeout).
- `project` param (active file's project by default, `'all'`, or a folder name; unknown name = error listing the open projects) added to get-project-files, list-project-functions, grep-project and search-symbol through the shared `_projectRoots` helper; scope label reads "project X; N open, project:'all' covers them all".
- `walkDir(dir, files, opts)` takes opts.deadline and opts.maxFiles and sets opts.hit; the four tools above stop their walk at 20 s (grep-project keeps its 8 s deadline, now also inside one huge root) and report a partial list; list-project-functions also stops its symbol scan at 40 s. Without opts walkDir is unchanged.
- Tests: test/walkdir.limits.test.js (8), test/project-scope.wiring2.test.js (11), plus the get-repo-map ones. Full check: 84 test files, 5845 checks, 0 failing.
- Still open: get-compiler-diagnostics (scope:'project') and get-includes-and-defines read every root; search-functions and get-xrefs not checked for early stop.


## Lint only on the edited rows, project-scoped mass tools, fault log honours the stats pause (2026-11-18; live-verified after a restart)

- Why: PJ asked that lint output cover only the lines edited, that mass replace and map tools be scoped per project (otherwise they return noise from unrelated projects), and that a stats pause really leaves no trace.
- Lint: `sed`, `replace-all` and `apply-patch` (both commit paths) used to lint the whole file (`maybeLintSuffix(..., null, null)`), so every unrelated warning in a big file came back with each edit. They now pass the changed rows, found with `diffLines`, plus one row of padding. New pure `filterLintMessages` in lib/lint-helpers.js with an optional `rows` list (pad defaults to 0 in rows mode; file-level messages are always kept). `replace`, `insert`, `replace-block`, `replace-function-body` and `delete` were already scoped to their edited rows plus 5 rows of padding (left as is).
- Project scoping: new lib/project-scope.js (`resolveProjectRoots`, pure). `replace-across-files` and `get-repo-map` take an optional `project`: default is the project holding the active file (else the first root), `'all'` is every open root, a folder name picks one; an unknown or ambiguous name is refused with the list of names. `replace-across-files` shows a `scope` field in the preview and the commit result, and its confirm key includes the roots, so a preview of one project cannot be committed against another. `get-repo-map` names the scope in its header.
- Stats pause: `logFailure` (lib/edit-stats.js) now returns early while paused, so a paused session no longer grows session-faults.ndjson. The node tests cannot touch the real stats (no `atom`, so no session folder).
- Tests: `lint-helpers.scope.test.js` (9), `sed.lint-scope.test.js` (6), `replace-all-apply-patch.lint-scope.test.js` (10), `project-scope.test.js` (14), `project-scope.wiring.test.js` (18), `edit-stats.pause-faultlog.test.js` (5, against a temp folder). Suite: 46 modules, 80 test files, 5802 checks, 0 failing.
- Live probes (stats paused): `sed`, `replace-all` and `apply-patch` edits on an unrelated line of a file with 7 existing warnings returned no lint, and an edit on line 28 returned only line 28's warning; default `get-repo-map` mapped only this project and said so; `project:'nope'` was refused with the names; a `replace-across-files` preview showed the `scope` field (never confirmed). Not completed: `get-repo-map` with `project:'all'` hit the 80 second device timeout (four roots including the large Ghidra folders), so the all-projects path is untested live.
- Found, not fixed: `get-repo-map` ignores `maxTokens` when there are many files (it keeps at least one symbol per file, so maxTokens:200 returned about 3,400 tokens for 152 files). The other project-wide tools (`grep-project`, `list-project-functions`, `get-project-files`) still cover every open root.

## XW23: smaller tool definitions, ASCII nudges, and the same hints on every edit tool (2026-11-18; live-verified after a restart)

- Why: tool names, descriptions and schemas are re-read every turn (about 65,400 characters, roughly 16,300 tokens, measured earlier the same day). PJ asked to trim them, and for hint names and behaviour to be identical on every tool.
- Descriptions of 14 tools shortened (about 9,000 characters, roughly 2,250 tokens a turn). Two behaviours a test caught were restored in the `delete` description (matchString with a line range, and expectedContent being ignored when matchString is given).
- Success nudges (lib/tool-hints.js) are now ASCII and one line; the "no scope hint" nudge shows once per file per Pulsar session (all three direct call sites in mcp-registration.js and the framework path now pass `filePath`). Failure and ambiguity messages were deliberately left untouched.
- `delete` Mode 6 nudges are shorter and ASCII. The `regex` parameter description is short (the refusal message explains the rest). The dead `afterContent`/`beforeContent` are no longer advertised on `delete`.
- New `SCOPE_ANCHOR_SCHEMA` in lib/schema.js (the shared hints minus the insert-only `afterContent`/`beforeContent`). `delete`, `replace-block` and `replace-function-body` use it; `replace-function-body` also leaves out `fuzzyContent` (it matches an exact symbol name).
- `replace-block` and `replace-function-body` now accept `banner`, `ifdefBlock` and `ifdefEdge`; `replace-block` also accepts `fuzzyContent` (`matchBlock` in lib/match-engine.js compares through `normUnicode`; strict is still the default, ambiguity and occurrence rules unchanged). All the new hints are counted in the stats and recorded in the failure log.
- Tests: `test/tool-hints.success-nudge.test.js`, `test/schema.xw23-trim.test.js`, `test/match-engine.matchblock-fuzzycontent.test.js` (11) and `test/replace-block-function-body.uniform-hints.test.js` (35), plus an update to `delete.mode6-framework.test.js`. Suite: 45 files, 45 modules, 74 test files, 5740 checks, 0 failing.
- Live probes after the restart: `replace-block` with `ifdefBlock` picked the right block where the same anchor was ambiguous without it; `fuzzyContent` matched a curly-quote line with a straight-quote anchor and missed it without the flag; `replace-function-body` accepted and resolved `ifdefBlock` and `banner` (a banner is only the comment block itself, so a function below it is outside that scope, same as on the other tools); the "no scope hint" nudge showed on the first `replace` of a file and not the second. Not confirmed: the tool list the client shows still looked like the old schemas (long descriptions, `delete` still listing `afterContent`), so the served size saving is not measured yet.

## Destructive-command guard covers more: erase, disk tools, git clean / reset --hard, reg delete, robocopy mirror, Clear-Content, .NET deletes (2026-11-15; suite verified, live check pending)

- Why: after the 2026-11-15 tightening, the guard still let several commands that destroy data run without asking: erase (cmd's del), Clear-Disk, git clean and others. PJ asked for the gaps to be closed.
- lib/command-confirm.js: DESTRUCTIVE_RE is now built from a list of named parts (DESTRUCTIVE_PARTS) joined with `|`, so each rule has its own comment. Same whole-word rule as before (not glued to a longer name by a letter, digit, underscore, hyphen or dot; ".exe" allowed). Added: `erase` to the delete words; Clear-Disk, Remove-Partition and diskpart; Clear-Content (empties a file); `git clean`; `git reset ... --hard`; `reg delete` (also reg.exe); `robocopy` with /mir or /purge (they delete files in the destination); and the .NET calls [IO.File]::Delete and [IO.Directory]::Delete (with or without `System.`).
- Deliberately NOT covered (stated in the code comment): redirection and Set-Content/Out-File that overwrite a file, because they would ask on almost every file write; and anything that deletes from inside a script it runs (node x.js, python x.py). The pattern matches the command text, so it is a speed bump and not a sandbox.
- The run-command tool description in lib/mcp-registration.js lists the new commands.
- Tests: test/command-guard.test.js now has 108 checks (was 71) and passes. Suite via `npm run check`: 45 files, 45 modules, 69 test files, 5623 checks, 0 failing.
- NOT yet checked live: the running server uses the new pattern only after a Pulsar restart.
- Process note: this change was first applied by a run that timed out; the retry found the edits already in place, so the code and tests above come from that first run and were verified afterwards.

## Command Output panel is no longer saved into Pulsar's layout (2026-11-15; suite verified; location and size memory confirmed live by PJ, console warning not yet checked)

- Why: CommandTerminalPanel.serialize() returned `{ deserializer: 'CommandTerminalPanel' }` but nothing registered a deserializer of that name (no `deserializers` entry in package.json, no atom.deserializers.add). So Pulsar saved the panel on every close and then, on every start, logged `No deserializer found for { deserializer: 'CommandTerminalPanel' }` (console.warn at deserializer-manager.js line 77 in Pulsar's source) and dropped the item. Harmless but noisy.
- Fix: removed serialize() from lib/command-terminal-panel.js, so the panel is simply not saved, the same as ChatPanel. activate() already re-creates the panel by its URI at start-up, and Pulsar remembers where a panel was last placed by its URI (workspace.js itemLocationStore, lines 839 and 1342), so nothing is lost.
- Considered and rejected: a real deserializer. Pulsar rebuilds saved panels BEFORE activate() runs, the package's opener always creates a new panel, and the open() call in activate() only searches the active pane, so a restored panel sitting in a dock would be missed and a second Command Output panel created. Doing it safely would need a package.json deserializers entry, an exported deserialize function, adoption of an existing panel in activate(), searchAllPanes on the other open() calls, and tests, for no gain over what the location store already does.
- Test: new check 6i in test/command-confirm.test.js (no serialize(), no deserializer named in the panel source, no `deserializers` key in package.json).
- Live (PJ, after a restart): the panel kept the location and size it had in the previous session. It is not visible at start-up, as intended (activate() opens it in the background and the dock stays hidden), and appears at the saved location and size the first time a command needs it. NOT yet checked: that the DevTools console no longer shows the "No deserializer found" warning.

## Approval prompt makes a noise; destructive-command guard tightened (2026-11-15; suite + live verified 2026-11-15)

- Why (PJ): a destructive run-command call waits for a click on Run in the Command Output panel, but nothing drew attention to it, so PJ often only found out when told. Separately, the guard asked for approval on harmless commands: `Get-Process | Format-Table`, `--format`, `format.js` and `del.txt` all matched, because the old pattern used `\b`, which treats `-` and `.` as word boundaries.
- Alert: lib/command-confirm.js has a new alertApproval(), called from confirmDestructive() right after panel.askConfirm() has put the prompt on screen and before the answer is awaited, so it can never delay or change the question. It plays a three-note Web Audio chime (880, 660, 880 Hz, about 0.6 s). If the audio context is not running after 800 ms (autoplay blocked) it falls back to atom.beep(); with no Web Audio it beeps at once. When Pulsar is not the focused window it also calls flashFrame(true) so the taskbar button flashes. Everything is best effort: it never throws and is not awaited. confirmDestructive() takes an injectable `notify` for tests.
- Setting: new package setting `approvalAlert` (boolean, default true, title "Sound and Taskbar Flash for Destructive-Command Approval") in the package.json configSchema. False means silent.
- Guard pattern: DESTRUCTIVE_RE moved out of the run-command handler in lib/mcp-registration.js into lib/command-confirm.js (exported; mcp-registration imports it) so it can be unit-tested. rm, rmdir, del, rd and Remove-Item now count only as a WHOLE word: not glued to a longer name by a letter, digit, underscore, hyphen or dot. A ".exe" suffix and a "/" after the word are allowed, so rm.exe, `rd/s/q` and `del/f/q` still match. `ri` (the Remove-Item alias) counts only when followed by whitespace. `format` counts only as the disk command (`format D:`, `format /fs:ntfs`, `format.com D:`) or as Format-Volume, which the old pattern caught only by accident.
- No longer asks for approval: Format-Table, Format-List, `--format=`, `--pretty=format:`, format.js, del.txt, rm-notes.md, and words that merely contain a delete word ("information", "transform", "3rd"). Still asks: rm, git rm, `cmd /c del`, `rd /s /q`, Remove-Item (also inside `powershell -Command "..."` and ForEach-Object blocks), `format C:`, Format-Volume, and rm.exe by full path.
- Gap closed: the old pattern had a stray `\b` after `ri\s`, so `ri x` was guarded but `ri -Recurse x` slipped through. The new pattern guards both.
- The run-command tool description now lists "rm, rmdir, del, rd, Remove-Item, format D:, Format-Volume".
- Not covered at the time: erase, Clear-Disk, git clean, and redirection that overwrites a file. (erase, Clear-Disk and git clean are now covered, see the entry above; redirection is still deliberately not covered.)
- Tests: new test/command-guard.test.js (71 checks: must-guard list, must-not-guard list, and the new pattern may only guard more than the old one for the listed gap, and may only stop guarding commands listed on purpose). New test/command-alert.test.js (15 checks: alert fires once after the prompt is raised, a throwing alert changes nothing, setting off is silent, chime plays three notes, beep fallback when audio never starts, taskbar flash only when unfocused, setting declared and wired). Pin 6e in test/command-confirm.test.js ("the pattern is unchanged") replaced by "the pattern lives in lib/command-confirm.js and mcp-registration imports it". Suite via `npm run check`: 45 files, 45 modules, 69 test files, 5585 checks, 0 failing.
- Live (after a Pulsar restart, 2026-11-15): `Get-Date | Format-Table` ran with no prompt; a harmless Remove-Item on a file that does not exist showed the prompt and PJ heard the chime. NOT observed live: the taskbar flash and the beep fallback (unit tests only).

## Reference sources moved out of the package; test/ is tests again (2026-11-17)

- test/ held 10,799 files and 253 MB, of which only 70 test files and 3 helpers (atom-shim.js, check.js, run-all.js) are tests. The rest was reference source of other agents: test/opencode-dev (6,634 files, 129 MB), test/_aider_src (691 files, 76 MB) and test/_cline_src (3,379 files, 46 MB). No test or lib file loaded them, run-all only picks top-level *.test.js files, and .gitignore did not exclude them.
- Moved (not deleted) with Move-Item to C:\Users\j.brophy.CORKILLSYSTEMS\.pulsar\reference-sources\ (outside the package); file counts matched exactly at the destination. test/ is now 95 files and 2.2 MB. node test/check.js after the move: 45 files, 45 modules, 70 test files, 5653 checks, 0 failing.
- Kept on purpose, small and in use: test/golden (the suite reads posix-regex.golden.json and sed-run-cases.js; the two generators are for regenerating them), test/sed-oracle (differential checks against real GNU sed 4.9; regenerates the golden files) and test/grep-oracle (GNU grep 3.11 comparisons, still needed by TODO R4g). The oracle .exe binaries are the maintainer's own and the TODO says they are not part of the package, but .gitignore does not list them yet.
- TODO.md: R2i now cites the new path of the opencode source; the pointer to SED-R4-HANDOFF.md (no longer kept) now points at CHANGELOG.md and test/sed-oracle/README.md.
- Expected side effects (not measured): a smaller project tree and file scan for Pulsar, and a grep-project over the package that should no longer time out because of these folders.

## get-edit-stats is compact by default (2026-11-17; code + tests done, live-probed 2026-11-17 after a full restart)

- Measured first: the saved lifetime stats alone were 21,075 characters pretty-printed (about 6,500 tokens) and 692 of the 757 values (91%) were zero. The handler returned that for lifetime AND session across all 54 tool blocks, pretty-printed, and returned the report twice (once as `content` text, once spread into the result object): about 13,000 tokens per call, with `reset` as its only parameter.
- New parameters: `scope` ('session' default | 'lifetime' | 'both'), `tool` (one tool's block; hyphen or underscore name such as 'replace-block'; an unknown name returns an error plus `activeTools`) and `full` (true keeps every zero counter and idle tool, the old content; very large). One tool with a parameter, not separate session and lifetime tools, so the tool list and descriptions do not grow.
- Default output: the session only, zero counters and tool blocks with nothing but zeros left out, summaries (`sessionEditSummary` etc.) and the `_xGroup` totals kept, a block's `pct` kept whenever the block has anything else (0% is information), compact JSON (no indent), no second copy of the report, and a `more` line saying how to ask for more. `reset:true` is unchanged (the report is shaped before the reset, so a reset still returns the numbers it zeroes) and adds `reset.sessionCount`.
- Code: new pure `shapeStatsReport(full, opts)` in lib/edit-stats.js (exported), used by the handler in lib/mcp-registration.js; description and lib/tool-catalogue.js entry and the README row updated.
- Size, on a fresh all-zero report (test): 73,966 characters returned before (two pretty-printed copies) against 421 now; 700 with scope 'both'. On real stats, expect roughly 1 to 2 thousand tokens instead of 13 thousand.
- Test: new test/get-edit-stats.compact.test.js (33 checks; red first: 3 passed, 11 failed). Suite: 70 test files, 5652 checks, 0 failing (node test/check.js).
- Side note found while reading the handler: it syncs the session counters into the lifetime totals before it reads them, so the lifetime block already includes the current session. That is why a session block can look empty while the lifetime block shows today's calls.
- Live probe 2026-11-17 after a full restart: the default call on an idle session returned about 170 tokens (the summaries and the group totals only); scope 'lifetime' about 1,500 to 2,000 tokens with every zero gone and the per-tool detail intact (insert, delete, replace, replace_all, sed, grep, read, run_command, style stats); scope 'both' with tool 'replace-block' returned `{hits:0}` per side and echoed the tool as `replace_block`; scope 'lifetime' with tool 'delete' returned just that block (hits 6, fragmentCommits 1, fragmentFails 3, dryRuns 5); an unknown tool gave the error plus `activeTools`; after one dry run and one refused call the default session report held only the `delete` block with its non-zero counters and `pct:0` kept. Not exercised on purpose: `full:true` (the large output) and `reset`.
- One stale sentence found by the probe and fixed afterwards (needs one more restart to show): the description still opened with "for this session AND lifetime totals"; it now says compact by default and that the lifetime block already includes the current session. Pinned by a new check in test/get-edit-stats.compact.test.js (34 checks; suite 70 test files, 5653 checks).

## str_replace scrub finished: tests, README.md, LLM-FAILURE-MODES.md (2026-11-15)

- Tests (0 mentions left outside test/str-replace.removed.test.js): command-guard (a sample search pattern), regex-guard (dropped from the tool list the guard test loops over; the retired-counter label reworded), tool-framework.retry-stats (the second retry-enabled tool used to be named str_replace; now a neutral `second_tool`, same check), fail-diagnostics and match-engine.fail-response (comments and labels only: the live control values kept as pins, now described as the legacy tool's), replace-fragment.pieces (its header said the fragment branch still needed extracting into a pure module; it has been, as planFragmentReplace in lib/replace-fragment.js, so the header now says what is true).
- README.md (27 mentions, 0 left): every behaviour statement now names `replace`; the str_replace row and the bullet for the three deleted wrapper modules are removed; `lib/recover.js` is described as used by the engine and by the outside-scope diagnosis (what the code does); the retry shortcut, reindent-on-commit and the failure-analysis paragraph no longer describe the removed tool's behaviour (the "suggestion engine fires on failure #1: replace-function-body / replace-block" sentence is gone, it was that tool's nudge); the match-engine paragraph lists the tools that run on the engine today (replace, insert, delete, read, replace-block, replace-function-body, apply-patch rescue); and the `delete` row now documents `fragment:true` and the A3 rule that startLine/endLine with matchString mean "find it inside that range" (the old text called the range a legacy last resort).
- LLM-FAILURE-MODES.md: statements about CURRENT behaviour corrected (regex refusal list, which tool declares the structural hints individually (checked in the code: replace does), retryOnFail, the "retired fallback" paragraph, leftover CHECK markers, the dry-run-versus-commit gap now stated for replace as unchecked). The measured evidence (lifetime counters, incident narratives) is kept on purpose and labelled in the introduction as the last counters of the removed tool, since its counters were pruned and cannot be regenerated.
- Left on purpose: stats-review-after-tree-sitter-migration.md, the dated handoff documents, SED-R4-HANDOFF.md and the history in TODO.md and this file.
- Suite: node test/check.js passes (45 files, 45 modules, 69 test files, 5619 checks).

## Pre-restart check without Pulsar: test/atom-shim.js and test/check.js; TODO.md cleaned (2026-11-14)

- New test/atom-shim.js (PJ): a stand-in for `require('atom')` (Disposable, CompositeDisposable), a stub `window` and a permissive deep-stub `atom` global, installed before a lib file is required. It lets every lib/*.js file load under plain node. It proves syntax, imports and wiring only, NOT editor behaviour, so a live probe is still needed for behaviour.
- New test/check.js: `node test/check.js` runs three steps and ends with "CHECK PASSED: safe to restart Pulsar.": (1) syntax of every lib file (45 files), (2) load of every module under the shim (45 modules), (3) the whole test suite (67 test files, 5499 checks, 0 failing on 2026-11-14). It catches a leftover reference to a removed import, which the plain `node test/run-all.js` can miss. Run it after every lib edit and before a restart.
- This replaces the open TODO item B12 (a bare `require('atom')` in lib/pulsar-edit-mcp-server.js and lib/mcp-registration.js crashed outside Pulsar): the shim solves it for the tests without changing lib, so B12 was removed.
- TODO.md: finished items removed (R3g, moot after the removal of str_replace; B12; the F4 bullets about str_replace extras and the stale `name` parameter text, both gone with the old nudge; the S6 bullet about str_replace hint failures; the "porting str_replace" out-of-scope line), R3a rewritten to its open part (all six delete modes are done; left: Mode 6 nudges into successNudge, replace-function-body then replace-block onto ctx.commit, the replace-versus-delete whole-line difference, and the live re-probe of the step B wording fixes), and every other mention of the old tool updated. The status lines now give 67 test files and 5499 checks.

## str_replace REMOVED, no alias, no redirect, no stats (2026-11-13; suite + live verified 2026-11-14)

- Deregistered and deleted: the whole tool handler (908 lines) in lib/mcp-registration.js, its catalogue entry, its stats block and summary row in lib/edit-stats.js, its retry-field entry in lib/match-engine.js, its entry in the stats tool list in lib/pulsar-edit-mcp-server.js, and its dead branches in lib/tool-hints.js (code-aware "use replace-function-body / replace-block" suggestions and the alternatives map entry). A call to it is now just an unknown tool.
- Wrapper modules only that handler used, deleted with their tests: lib/str-replace-scope.js, lib/str-replace-fragment.js, lib/str-replace-preview.js, test/str-replace-fragment.test.js, test/str-replace-preview.test.js. lib/recover.js stays (shared with match-engine and outside-scope-diagnosis).
- Persisted lifetime stats: session/session-stats.json written before the removal carried a str_replace block, and mergeInto() creates any key it finds on disk, so edit-stats.js now drops it on load (_pruneRemovedTools, the list marked legacy-key-prune is the one allowed mention of the old name left in lib). Verified: the file after the restart has no str_replace and the delete block has fragmentCommits/fragmentFails (step B's stats keys, unconfirmed until now).
- Wording: every other lib mention was reworded to the surviving tool (replace). A mechanical pass over-reached on sentences ABOUT the old tool's status (the replace description said "takes over from replace, which is retired"; a comment block called replace a "parallel sibling" with "a baseline to compare against replace"; two "parity with replace" comments; the match-engine migration note; one edit-stats comment). Found by a phrase scan and fixed by hand 2026-11-14; scan for doubled wording (replace, replace) is clean. No git history exists here, so the pass could not be diffed.
- Tests: new test/str-replace.removed.test.js (20 checks, red first: not registered, not catalogued, no alias, stats gone, prune function, no mention left in lib, wrapper modules and tests deleted). Suite: 67 files, 5499 checks, 0 failing.
- Live (after a Pulsar restart): list-tools shows 64 tools, no str_replace, replace-function-body in edit (13 tools in the group), replace description corrected.
- Leftover mentions in tests and docs: scrubbed 2026-11-15 (see the entry above).

## Tool catalogue: replace-function-body moved to the edit group (2026-11-13)

- lib/tool-catalogue.js had replace-function-body in group "fileOps" while lib/mcp-registration.js registers it 'edit', so list-tools and enable-group showed it under fileOps (turning the edit group off would have left it on). Now "edit" in both. replace, replace-block, replace-all, replace-document, insert, delete, sed and apply-patch were already edit; replace-across-files stays fileOps (project-wide).
- New test/tool-catalogue.groups.test.js (13 checks; red first, then green): any tool that is edit in either place must be edit in both. Not compared on purpose: navigation tools the catalogue moves to the always-on core group or the safety group.
- Suite: 68 files, 5508 checks, 0 failing. Needs a Pulsar restart to show in list-tools.
- str_replace removal and deregistration is a separate change set (see the session note for the survey).

## R3a / H13, step B: delete gets fragment:true (part-line delete) (2026-11-13; code + tests done, live-probed 2026-11-13; stats keys fragmentCommits/fragmentFails confirmed in the saved stats 2026-11-14; the three wording fixes re-probed live 2026-11-15, all verified)

- New delete params fragment and guardIdentifier. With matchString, fragment:true removes ONLY the matched span; the LINE STAYS (PJ's design). If the span was the entire line text the line is left empty and the commit response carries a NOTE saying how to remove the line itself (call delete again without fragment). Whole-line delete is still the default.
- Same planner as replace's fragment mode (planFragmentReplace, newStr ''): literal match, may span lines (rows are joined; linesChanged = -(rows joined)), exactly one hit unless occurrence picks one, guardIdentifier default true refuses a hit glued to a longer identifier, fuzzyWhitespace/fuzzyContent refused, no auto rescue, drift pre-check on commit. Scope hints and the A3 startLine/endLine range scope the match as for whole-line matchString. Commits through applyEditSpan + ctx.snapshotOriginal + ctx.commit; dry run through ctx.dryRunReturn, showing the line as it will be after the edit.
- Usage errors refused up front (no consec bump, no fails.* counter): fragment without matchString; fragment with banner, ifdefBlock or startContent+endContent.
- Stats: delete has fragmentCommits and fragmentFails (also in the summary extras).
- mid-line advice for delete matchString now says pass fragment:true (it used to send callers to replace fragment:true new_str ''); deleteAnchor advice unchanged.
- FINDING (not changed here): replace with new_str '' on a span that is the whole line text drops the row (live, 2026-11-13, both whole-line and fragment mode), so replace and delete differ on that case. PJ: leave delete as is, maybe revisit. Open question: why replace drops the row (applyEditSpan only clears the span; not found yet).
- Tests: new test/delete.fragment.test.js (41 checks; red first 7 passed/31 failed, then 3 more red for the wording fixes). Updated stale controls: mid-line-hint.per-tool (2 checks + comment), delete.mode5-framework (commit/snapshot now pick the whole-line branch), delete.mode5-range (3 logMatchFailure calls), delete.mode6-framework (6 ctx.commit call sites). Suite: 67 files, 5495 checks, 0 failing.
- Live probe 2026-11-13 (r10_scratch.txt, hash baseline 4C2DB02A...B38B18 restored exactly): ' gamma' dry run + commit left 'beta'; whole-line 'delta' left an empty line 3 and nothing else moved (NOTE shown); 'foo' twice on one line refused ('appears 2 times'), occurrence:2 dry run gave 'foo(bar) + (baz)'; 'ba' refused as glued to a longer identifier; fragment without matchString, fragment + startContent/endContent and fragment + fuzzyWhitespace all refused; a multi-line span 'beta\n\nfoo(bar)' joined rows 2-4 and reported '-2 lines' (read-back correct).
- Wording bugs the probe found, fixed the same day (test section 9): the dry-run header said '[fragment, fragment]'; the whole-line NOTE ran straight on from the response line ('line 3NOTE:'); planner refusals began with 'replace:' / 'replace refused:' (now 'delete').
- Re-probed live 2026-11-15 after a full restart (scratch file, SHA-256 baseline 4C2DB02A...B38B18 restored exactly): the dry-run header reads `[fragment]` once; the whole-line NOTE starts on its own line; the three planner refusals (ambiguous, glued identifier, fuzzy-flag clash) start with `delete`. Everything in this entry is now verified live.

## R3a / H13, step A3: delete matchString + startLine/endLine = match inside that range (2026-11-13; code + tests done, live-verified 2026-11-13)

- delete Mode 5 (matchString) now passes startLine/endLine to resolveScope (and to both logMatchFailure hints), so the shared range hint scopes the content match. Before, matchString won and the range was ignored. Priority is unchanged: named hints (inFunction, afterString, ...) resolve first, then startLine+endLine, then afterLine/beforeLine.
- Range errors from the engine are tallied like Mode 6: reason inverted -> fails.inverted; outOfRange / notOneBased / missingEnd -> fails.outOfRange; other scope errors keep fails.anchorAmbiguous / fails.anchorNotFound. buildFailResponse prints the anchorError message verbatim; a no-match inside the range is diagnosed with startLine:S-endLine:E.
- expectedContent stays a range-only option (Mode 6); it is ignored when matchString is given (the content match is the check). Said in the tool description.
- Tool description (and lib/tool-catalogue.js) no longer call startLine/endLine LEGACY/LAST RESORT or say scope hints are ignored with them.
- Test: new test/delete.mode5-range.test.js (21 source-scan checks; red 7 passed/14 failed, green after). Suite: 66 files, 5452 checks, 0 failing.
- Live probe 2026-11-13 (scratch file, dup at lines 2 and 8, hash baseline restored exactly): matchString dup + 7-9 dry run then commit deleted only line 8; + 3-5 refused with "FOUND OUTSIDE SCOPE ... (hint: startLine:3-endLine:5)", hits L2 and L8; inverted 9/7 refused with "Did you mean startLine=7, endLine=9?"; endLine 500 refused with the end-of-file context. get-edit-stats: delete hits 1, dryRuns 1, fails.inverted 1, fails.outOfRange 1, matchString hint 5 (one per call). The delete tool description loaded in the new session carries the new wording.
- Stats note (checked 2026-11-15, on the persisted stats before/after one refusal): a matchString refused because the text lies outside the startLine/endLine range bumps three buckets at once: fails.anchorNotFound (by design since S1: every matchString failure is counted as an anchor failure, mcp-registration.js Mode 5 no-match path), fails.noMatch and fails.foundOutsideScope (the failure diagnosis); failTotal counts the refusal once. Not a bug, not an A3 regression; the buckets overlap on purpose.

## R3a / H13, step A: startLine/endLine merged into the shared scope hints; delete Mode 6 moved onto the Tool Framework (2026-11-12; A1 pure-function tested, A2 live-verified 2026-11-12)

PJ's direction: `startLine`/`endLine` are the MATCH given by position (as `matchString` is the match by content), so they belong in the shared hint system next to `afterLine`/`beforeLine`, not in a delete-only "Mode 6". Done in two parts.

A1, `lib/match-engine.js` and `lib/fail-diagnostics.js`: `resolveScope` has a new hint `startLine` + `endLine` (exact 1-based inclusive row range). It resolves to `searchStart/searchEnd/anchorRow/endAnchorRow`, `via:'startLine'`, `positional:true`, occurrence not consumed, and is checked before `afterLine`/`beforeLine` (an exact range is more specific than a radius window) but after every named hint. Failures come back as `anchorError` with the message pre-formatted (wording carried over verbatim from delete's former Mode 6) and a `reason`: `missingEnd`, `notOneBased`, `inverted`, `outOfRange`. `DIAG_HINT_KEYS` carries both keys so `scope.hints` and the fault log see them, and `activeHintLabel` prints `startLine:N-endLine:M` in a failed diagnosis. No tool passed these keys to `resolveScope` before, so A1 changes no tool by itself. New `test/match-engine.line-range-hint.test.js`, 21 real behaviour checks (range rows, flags, label, single-line range, bounds, content match inside and outside the range, the four failure reasons and their wording, the diagnosis label, afterLine/no-hint/named-hint priority). Red first (6 passed, 15 failed), green after.

A2, `lib/mcp-registration.js`: `delete` Mode 6 resolves its range through `resolveScope({ params: { startLine, endLine } })` and tallies a scope error (`fails.inverted` for an inverted range, `fails.outOfRange` otherwise) with the engine's message plus `smartSuggestion`; the hand-written range checks are gone. The optional `expectedContent` check is untouched. The dry run returns through `ctx.dryRunReturn`; the commit takes `ctx.snapshotOriginal()`, `buffer.deleteRows`, then `ctx.commit({ line: startLine, linesChanged: -deletedCount }, { lint, nudge })`. The hand-built drift nudge and the "not content-verified" nudge are kept as they are and passed as `warnings.nudge` (which `ctx.commit` honours ahead of `successNudge`): their wording is delete-specific (matchString / startContent+endContent, not afterString) and `successNudge` is gated at 100 lines and has no "not content-verified" line, so folding them into `successNudge` is a separate, later step. The return keeps `staleLinesWarning` and `contentVerified`. New user-visible effects, the same as for the other modes: the edited tab gets focus, `Show Last Edited File` includes the edit, a diff-based decoration with no cursor jump, and `structCheck` now runs for a raw-range delete. After this step NO `delete` mode keeps a hand-rolled commit tail.

Tests: new `test/delete.mode6-framework.test.js`, 44 source-text checks (including "no `decorateLine`, `buildEditResponse` or manual hit bump anywhere in the delete handler" and exactly 5 `ctx.commit` call sites). Written before the change but NOT run red first (an honest gap; the checks were reviewed against the old source). The Mode 6 control in `delete.mode4-framework.test.js` now says "Mode 6 is on ctx.commit". Suite: 65 files, 5431 checks, 0 failing. Needs a full Pulsar restart and a new MCP session before A2 is live; probe on a scratch file: range-only delete (dry run, commit, restore), `expectedContent` match and mismatch, an inverted range, an out-of-range range, a 0 line number, a missing `endLine`, and one `.js` range that unbalances a brace (structCheck).

Still to do for step A: A3, pass `startLine`/`endLine` into Mode 5's `resolveScope` so `matchString` + range means "match inside that range" (today `matchString` wins and the range is ignored), and fold `expectedContent` into it.

A2 live result (2026-11-12, after a full restart, scratch file `r8_scratch.js`, 8 lines of JS with a function and three consts, baseline SHA-256 F376B3ED...73522, 96 bytes): a range-only dry run (`startLine:6, endLine:7`) showed `will delete 2 line(s) (6-7)` in the old format; the commit returned `delete - line 6, -2 lines` with BOTH nudges (positional drift with the "Prefer inFunction, startContent+endContent, or matchString" line, and "not content-verified"); with `expectedContent:'const c'` the commit succeeded and only the drift nudge remained; `expectedContent:'zzz not here'` was refused with the unchanged mismatch message and actual content; an inverted range (7, 6), `endLine:20`, `startLine:0` each gave the old wording (including the end-of-file preview) through the shared engine, and the consecutive-failure escalation counted up to 4; only `startLine` gave the unchanged "Provide one of" message; deleting the lone `}` with `expectedContent:'}'` returned `struct: unmatched opening brace (net +1 { })` (structCheck now runs for a raw range). Everything was restored with `insert`; the final hash is identical to the baseline. `get-edit-stats`: `delete` hits 3 (the three commits), dryRuns 1, failTotal 4 (outOfRange 2, inverted 1, expectedContentMismatch 1), so no double counting; failed dry runs are not counted as dry runs, as before.

## R3a / H13, step 3: delete Mode 4 (startContent + endContent) moved onto the Tool Framework (2026-11-12; live-verified 2026-11-12)

Only Mode 4's dry-run return and commit tail changed, the same way as steps 1 and 2: the dry run returns through `ctx.dryRunReturn` (payload and text unchanged, including the `(startContent matched via ...)` and `(endContent matched via ...)` hints), and the commit calls `ctx.snapshotOriginal()` before `buffer.deleteRows`, then `ctx.commit({ line: delStart + 1, linesChanged: -deletedCount }, { lint })`, and returns the commit result plus `dryRun:false`, `deleted:true`, `newLineCount`, `deletedCount`. The hand-written `decorateLine`, hit bump, consecutive-failure reset and `buildEditResponse` are gone from Mode 4. All of Mode 4's long failure handling is deliberately untouched (start and end ambiguity, not-found diagnosis, mid-line hints, the four `logMatchFailure` reasons, the S1/S2/S2c/S2d/S4 behaviour, the empty-range refusal), and the new test pins it. No `nudgeCtx`: content anchors are drift-immune, so `successNudge` stays silent, as in steps 1 and 2.

Tests: new `test/delete.mode4-framework.test.js`, 36 source-text checks. Red first (24 passed, 12 failed: exactly the migration checks), green after. The Mode 4 control in `test/delete.mode12-3-framework.test.js` was changed from "Mode 4 is NOT migrated" to "Mode 4 is on ctx.commit". Suite: 63 files, 5366 checks, 0 failing. Only Mode 6 (raw `startLine`/`endLine`) is still on its own tail. Needs a full Pulsar restart and a new MCP session before it is live; probe on a scratch file (`startContent` + `endContent`, inclusive true and false, delete then restore).

Live result (2026-11-12, after a full restart, scratch file `r7_scratch.txt`, 10 text lines with two BEGIN/END blocks, baseline SHA-256 B1C6E4F6...1B544, 87 bytes): `startContent:'BEGIN block'` + `endContent:'END block'` (inclusive) dry run showed lines 2 to 5 in the old preview format, the commit returned `delete - line 2, -4 lines`; `inclusive:false` on `BEGIN block2` / `END block2` removed only the line between the anchors (`delete - line 8, -1 line`); both restored with `insert`, hash identical to the baseline. A dry run with a missing `endContent` still returned the full untouched diagnosis (not found after startContent, lines after the anchor, tip, NO HINTS USED block, NOT FOUND ANYWHERE). `get-edit-stats`: `delete` hits 2, dryRuns 2, `fails.endNotFound` 1 and `fails.noMatch` 1 (the one deliberate failed dry run, tallied by the existing failure path), `startContent` and `endContent` each 5 uses (5 calls), so no double counting.

## R3a / H13, step 2: delete Modes 1/2 (banner, ifdefBlock) and 3 (inFunction) moved onto the Tool Framework (2026-11-11; live-verified 2026-11-11)

Same change as step 1, for the two modes whose commit tails were line-for-line the same logic as Mode 5's. Each mode's dry run now returns through `ctx.dryRunReturn` (payload and message text unchanged, including Mode 3's `, function "<name>"`), and each commit calls `ctx.snapshotOriginal()` before `buffer.deleteRows`, then `ctx.commit({ line: delStart + 1, linesChanged: -deletedCount }, { lint })`, and returns the commit result plus `dryRun:false`, `deleted:true`, `newLineCount`, `deletedCount`. The hand-written `decorateLine`, hit bump, consecutive-failure reset and `buildEditResponse` are gone from both. Row ranges are unchanged (Mode 1/2 from `anchorRow`/`endAnchorRow`, Mode 3 from `searchStart`/`searchEnd`); failure paths untouched. The user-visible effects are those of step 1 (tab focus, `Show Last Edited File`, diff-based decoration, `structCheck`); `structCheck` matters most for Mode 3, which removes whole functions.

Tests: new `test/delete.mode12-3-framework.test.js`, 48 source-text checks (the Mode 5 checks run on each segment, plus row-source pins and controls: Mode 5 still on `ctx.commit`, Mode 4 still on its own tail). Red first (24 passed, 24 failed), green after. Suite: 62 files, 5330 checks, 0 failing. Still on their own tails: Mode 4 (`startContent` + `endContent`) and Mode 6 (`startLine`/`endLine`). Needs a full Pulsar restart and a new MCP session before it is live; probe each mode on a scratch file (banner or ifdefBlock, then inFunction, delete then restore).

Live result (2026-11-11, after a full restart, scratch file `r6_scratch.c`, 11 lines of C with a banner, an `#ifdef FEATURE_X ... #endif /* FEATURE_X */` block and two functions): `ifdefBlock:'FEATURE_X'` dry run showed lines 5 to 7 in the old preview format, the commit returned `delete - line 5, -3 lines`; `banner:'SECTION ALPHA'` removed line 1 (`delete - line 1, -1 line`); `inFunction:'gamma'` dry run printed `function "gamma"` in the old text, the commit returned `delete - line 8, -3 lines` with no `struct:` line (balanced removal). Each was restored with `insert` and the file hash is identical to the baseline (SHA-256 32BFEA9A...8C60A, 167 bytes). `get-edit-stats`: `delete` hits 4 (the 3 migrated modes plus one raw `startLine`/`endLine` clean-up of my own restore slip), dryRuns 3, failTotal 1 (my first `ifdefBlock` try: the scratch `#endif` had no `/* NAME */` comment, so the anchor was not found, which is existing behaviour and not a regression), so no double counting. Note for probes: `ifdefBlock` needs a named `#endif` comment; check with `get-structural-anchors` first.

## R3a / H13, step 1: delete Mode 5 (matchString) moved onto the Tool Framework (2026-11-11; fully live-verified 2026-11-11)

First of the one-mode-at-a-time steps of the `delete` migration (TODO R3a, H13). `delete` Mode 5 had its own hand-written commit tail (`buffer.deleteRows`, `decorateLine`, hit bump, consecutive-failure reset, `buildEditResponse`) and its own dry-run return. It now works like `insert`: the dry run returns through `ctx.dryRunReturn` (payload and message text unchanged), and the commit calls `ctx.snapshotOriginal()` before `buffer.deleteRows`, then `ctx.commit({ line: delStart + 1, linesChanged: -deletedCount }, { lint })`, and returns the commit result plus the old fields (`dryRun:false`, `deleted:true`, `newLineCount`, `deletedCount`). The `delete` registration now declares `features.structCheck:true`; `ctx.commit` only runs it for a handler that called `ctx.snapshotOriginal()`, so Modes 1 to 4 and 6 (not migrated yet) behave as before. No `nudgeCtx` is passed: a content anchor is drift-immune by construction, so `successNudge` stays silent. The failure paths of Mode 5 are untouched (`buildFailResponse` and their own stats keys).

User-visible changes for a `matchString` delete (the ones PJ agreed to): the edited tab gets focus (setting `focusEditedFile`), `Show Last Edited File` now includes the edit (`onCommit`), the removed row is marked by the diff-based decoration (no cursor jump, cleared on the next buffer change) instead of `decorateLine`, and a brace, bracket or comment imbalance caused by the delete is reported (`structCheck`, code files only).

Tests: new `test/delete.mode5-framework.test.js`, 26 source-text checks on the registration and the Mode 5 segment (snapshot before the delete, commit after it with the right meta and lint, `ctx.dryRunReturn`, no `decorateLine`, no `buildEditResponse`, no manual hit bump or consec reset, return fields kept, failure paths and the S1/S2 engine options kept). Red first (12 passed, 14 failed), green after. Suite: 61 files, 5282 checks, 0 failing. Needs a full Pulsar restart and a new MCP session before it is live; then probe on a scratch file (delete a line with `matchString`, restore it, verify bytes).

Live result (2026-11-11, after a full restart, scratch file `r5_scratch.js`, 4 lines of JS): `matchString` dry run gave the same preview text as before; the commit returned `delete - line 2, -1 line` plus the lint line; a second delete of the closing `}` returned `struct: unmatched opening brace (net +1 { })` (structCheck works, code files only); the file was restored with `insert` and is byte-identical (38 bytes, LF). `get-edit-stats`: `delete` hits 2, dryRuns 1, `hintsUsed.matchString` 3, failTotal 0, so no double counting. Tab focus and the `Show Last Edited File` menu entry were confirmed by PJ (the `r5_scratch.js` tab came to the front and the menu item opened it).

## Docs: the README rows for `run-command` and `replace-across-files` describe the R3l and R3p behaviour (2026-11-09)

The README tool table now says what the tools do when a save fails. `replace-across-files`: a failed save gives `WARNING: NOT SAVED` or `WARNING: PARTLY SAVED`, `filesNotSaved` lists each unsaved file with its reason, `filesAffected`, `totalReplacements` and `filesSaved` count only files that reached the disk, and the buffer of an unsaved file keeps the edit (R3l, live-verified 2026-11-09). `run-command`: a buffer that cannot be saved no longer stops the command; it runs on the disk copy of that file, `notSavedBeforeRun` lists the buffer with the reason, `savedBeforeRun` lists only buffers that really saved, and the Command Output panel shows a warning (R3p). The R3p sentence was probed live on 2026-11-10 (see the R3p entry above), including the warning in the Command Output panel (confirmed from PJ's screenshot). Also this day, with no code change: `TODO.md` gained H13, the analysis of splitting the handlers out of `lib/mcp-registration.js`, which notes that the `delete` handler is abnormally large.

## R3p: run-command no longer stops when one buffer cannot be saved (2026-11-09; live-verified 2026-11-10)

Found in the R3l live probe: while the modified buffer of a read-only file was open (the one `replace-across-files` leaves after a failed save), `run-command` returned only `EACCES, open <path>` and ran nothing. Cause: its pre-flight saved every modified buffer in a bare loop (`for (const ed of openEditors) { if (ed.isModified()) await ed.save(); }`), so one failing save threw out of the handler before the command ran, and the error did not say which buffer was the problem. `savedBeforeRun` also listed every modified path as saved, whether the save worked or not.

Fix: new `lib/preflight-save.js` with `saveModifiedEditors(editors)` (tries each save on its own, never throws, returns `{ saved, notSaved }`) and `notSavedWarningLines(notSaved)`. The handler runs the command anyway. `savedBeforeRun` now lists only buffers that really reached the disk; the new `notSavedBeforeRun` lists `{ filePath, reason }` for the others; the pre-flight summary in the Command Output panel gets a plain-ASCII warning (`WARNING: N modified buffer(s) could NOT be saved; the command runs on the disk copy of:` and one line per buffer); and the post-command reload skips a buffer that holds unsaved edits, so a command that changes that file on disk cannot overwrite them. The command sees the disk copy of such a file, which the warning says. The old `modifiedPaths` variable is gone.

Tests: new `test/preflight-save.test.js`, 28 checks: modified buffers saved in order and unmodified ones left alone, the bug case (one save rejects: nothing is thrown, the buffers after it are still saved, the failing one is listed with its real reason), a synchronous throw, a rejection that is not an Error, nothing modified, no editors, every buffer failing, the warning lines (count, path and reason, disk copy, plain ASCII) and source checks on the handler. Red first (2 passed, 9 failed), green after. Suite: 60 files, 5256 checks, 0 failing.

Live result (2026-11-10, after PJ's full restart): `r3c_ro_scratch.txt` was set read-only, a `replace-across-files` preview and `confirm:true` made its buffer modified and unsaved (`WARNING: NOT SAVED`, see R3l), and a `run-command` was then run WITHOUT undoing that buffer. It ran (exit code 0) and the result carried `notSavedBeforeRun` with the file and the real EACCES reason, no `savedBeforeRun` (nothing else was modified), and the command read the unchanged disk copy (`r3c_gamma`, 51 bytes). Before the fix the same call returned only `EACCES, open <path>` and ran nothing. Cleanup: `open-file`, `undo`, `modified: false`; the read-only attribute was cleared; the next `run-command` carried no `notSavedBeforeRun`. The warning in the Command Output panel was confirmed from PJ's screenshot (2026-11-10): the pre-flight block of that command showed `WARNING: 1 modified buffer(s) could NOT be saved; the command runs on the disk copy of:` followed by the file and its EACCES reason, while the commands before and after it showed no warning. Not checked: the post-command reload skip (unit-tested only).

## R3l: replace-across-files no longer reports success when a save failed (2026-11-09; live-verified 2026-11-09)

Found 2026-11-06 in the failed-save probe (a read-only scratch file): the `confirm:true` result said "Committed - replaced 1 occurrence(s) across 1 file(s)" with `filesAffected` 1 and `totalReplacements` 1, and only the `skipped` array carried the reason "edited in the buffer but not saved: EACCES". Cause: the commit loop pushed each file onto its success list BEFORE the save, so a file that never reached the disk counted as a success. A caller that read only the summary believed the file was written; the text on disk was unchanged and the buffer was left modified.

Fix: new `commitResult({ saved, notSaved, skipped, staleFiles })` in `lib/raf-commit.js` builds the result. The handler collects `saved` (new text on disk), `notSaved` (edited but NOT written: a failed save, or a write that threw; each with its reason) and `skipped` (as before). `filesAffected`, `totalReplacements` and `files` now describe what is on disk (saved files only); `filesSaved` (the same list as `files`, which stays for older callers) and `filesNotSaved` are new. A clean commit keeps its old summary; otherwise the summary starts with `WARNING: NOT SAVED - no file was written to disk` or `WARNING: PARTLY SAVED - replaced N occurrence(s) across M file(s) on disk, but K file(s) ... were edited and NOT saved`, in plain ASCII, and says that a buffer may still hold the edit (save it by hand or undo). A file that could not be read stays only in `skipped` (nothing was edited). A commit where nothing was saved no longer counts as a hit in the stats (`fails.skipped` is counted as before). The buffers of failed saves are left as they are, so the edit stays visible; reverting them would be a separate decision.

Tests: new `test/raf-commit-result.test.js`, 34 checks: a clean commit unchanged, NOT SAVED, PARTLY SAVED, a write that threw, an unreadable file, pass-through fields, an end-to-end run with mock editors and the real `applyAndSave`, and source checks on the handler. Red first (2 passed, 7 failed), green after. The existing `test/raf-commit.test.js` (42 checks) still passes. Suite: 59 files, 5228 checks, 0 failing.

Live result (2026-11-09, after PJ's full restart): `r3c_ro_scratch.txt` had lost its read-only attribute after the 2026-11-06 probe, so it was set again for this probe and cleared afterwards. Preview: 1 line, 1 occurrence. `confirm:true` returned `WARNING: NOT SAVED - no file was written to disk. 1 occurrence(s) in 1 file(s) were edited but not saved: see filesNotSaved for each reason.` (plus the buffer advice), `filesAffected` 0, `totalReplacements` 0, `files` and `filesSaved` empty, the file in `filesNotSaved` with the real EACCES reason, and `skipped` unchanged; the file on disk stayed at its original 51 bytes. `get-edit-stats` (session, `replace_across_files`): `hits` 0, `failTotal` 1 (`fails.skipped` 1), `dryRuns` 1, so the failed commit was not counted as a hit (lifetime `hits` 17, `skipped` 2). The buffer was left modified, as designed; `open-file` and then `undo` restored the original text and `modified: false`. Side effect found: while that buffer was modified, `run-command` failed with `EACCES, open <path>` and ran nothing, probably because its pre-flight save of all modified buffers throws (see R3p above).

## R3o: apply-patch no longer corrupts the @@ header of multi-line hunks, so patches can apply directly (2026-11-08; live-verified 2026-11-08)

Found in the R3n live probe. `fixHunkHeaders` (a closure in the apply-patch handler) recomputes the `@@ -old,count +new,count @@` counts from the hunk body, but its regex ended the lazy body with `$` while having the `m` flag it needs for `^`, so `$` matched at the end of every line: the body it saw was only the first line, and a 3-line hunk with one change got the header `@@ -1,1 +1,1 @@`. diff's `applyPatch()` then threw `Unknown line 5`, the handler treated that as a context mismatch and went to the fuzzy rescue. So no multi-line hunk ever applied directly (lifetime `apply_patch`: hits 0, every failure an exception, 5 rescued commits); the tool only worked through `confirm:true` on the fuzzy preview. Hunks with a one-line body were not affected. Checked with the real `diff` package.

Fix: `fixHunkHeaders` moved to the new `lib/patch-utils.js` (so it can be tested without Pulsar), and the body now ends at the next `@@`, the next file header or the end of input, written `(?![\s\S])`, as `hunkRe` further down the handler already did. It also leaves the `\ No newline at end of file` marker out of the counts (it was counted as both an old and a new line). The handler imports it; nothing else changed. Known limit, unchanged: a removed or added line whose content starts with `--` or `++` (so the patch line starts with `---` or `+++`) ends the body early, as in `hunkRe`.

Tests: new `test/patch-fix-hunk-headers.test.js`, 12 checks with the real `diff` package: the bug case (a 3-line hunk with one change), wrong counts from the caller, a pure add, a pure delete, two hunks in one patch, a one-line body, the no-newline marker, all body lines survive, idempotent, text without hunks unchanged, and a real mismatch still returns false. Written first (red: the module did not exist), green after. Suite: 58 files, 5194 checks, 0 failing.

Live result (2026-11-08, after PJ's full restart): a dry-run `apply-patch` on `r3b_scratch.txt` with a correct hunk (one change, one context line each side) reported that the patch applies cleanly and showed the diff preview, directly, with no 'Patch failed' or fuzzy-rescue message and no exception entry in `get-debug-log` (before the fix a hunk like this always threw). A second dry run, with a hunk whose context does not exist, failed with the fuzzy rescue locating 0 of 1 hunks. `get-edit-stats`, session block, `apply_patch`: `failTotal` 1, `fails.contextMismatch` 1, `fails.exception` 0, `dryRuns` 1 and 1 fault in the edit group, so the successful patch counted no failure; this is also the first live check of the plain context-mismatch path of R3n. Lifetime: `contextMismatch` 25 -> 26, `failTotal` 52 -> 53, `exception` unchanged at 27. A committed patch was probed live afterwards (2026-11-09): two real `dryRun:false` commits on `r3b_scratch.txt` (a one-line change and its reverse) both applied directly, with no fuzzy rescue (`rescuedCommits` unchanged at 0 for the session), `apply_patch` `hits` went 0 -> 2 lifetime (the first hits ever recorded) and `failTotal` did not move; the file came back to its original 116 bytes. Not probed live: the no-newline marker and two hunks in one patch (unit-tested only). This also answers TODO item I2 (apply-patch had 0% lifetime success): the cause was the header bug fixed here.

## R3n: a failed apply-patch is counted once in the stats (2026-11-08; live-verified 2026-11-08: the thrown path, and the plain-mismatch path after R3o)

Found while closing R3m: the lifetime counters of `apply-patch` showed `fails.contextMismatch` 25 and `fails.exception` 25 for `failTotal` 50. Cause: when diff's `applyPatch()` threw (malformed hunk, bad header), the handler bumped `fails.exception` in the `catch` block, set `result = false` (the patch is then treated like a context mismatch and goes to the fuzzy rescue), and the shared `result === false` branch bumped `fails.contextMismatch` for the same failure. `apply_patch` has no `parallelDiag`, so its headline is the plain sum of its fail keys and every patch that threw counted twice. The equal 25 and 25 mean that every lifetime failure threw; that is inferred from the counters, because `apply-patch` writes no records to the fault log.

Fix: new `bumpApplyPatchFailure(threw)` in `lib/edit-stats.js` bumps ONE key per failed patch: `exception` when `applyPatch` threw, `contextMismatch` when it returned false. The two keys now partition the failures. The handler no longer bumps in the `catch` (it sets a `_patchThrew` flag) and calls the helper once, in the `result === false` branch. Messages and the fuzzy rescue are unchanged. Counts already in the lifetime stats stay as they are, so the old `apply-patch` numbers stay inflated.

Tests: new `test/apply-patch.fail-count.test.js`, 9 checks, using the real `diff` package: a context mismatch and a malformed patch each move the headline by exactly one; four failures move it by exactly four; the two keys sum to the headline. Red before the fix (2 passed, 7 failed), green after. Suite: 57 files, 5182 checks, 0 failing.

Live result (2026-11-08, after PJ's full restart): a dry-run `apply-patch` on `r3b_scratch.txt` with two file sections made `applyPatch()` throw (debug log: exception, Unknown line 5). Session block of `get-edit-stats`: `apply_patch` `failTotal` 1, `fails.exception` 1, `fails.contextMismatch` 0 and 1 fault in the edit group (the old code would have shown `contextMismatch` 1 as well, `failTotal` 2); lifetime `failTotal` 50 -> 51, `exception` 25 -> 26, `contextMismatch` unchanged at 25. A second probe, a well-formed single-file patch whose context does not exist, ALSO threw (`failTotal` 2, `exception` 2, `contextMismatch` 0), so the plain context-mismatch path (`applyPatch` returns false) was NOT exercised live: it is unit-tested only. Reason: every multi-line hunk throws because of a separate bug in `fixHunkHeaders` (see R3o above). The plain-mismatch path was probed live after R3o: `contextMismatch` 1, `exception` 0.

## R3m: a failed replace is counted once in the stats, and a content-ambiguous replace failure is counted at all (2026-11-07; live-verified 2026-11-08 after a full Pulsar restart)

Found in the R3i live probe: three failed `replace` calls gave `failTotal` 6 and `fails.noMatch` 6. Cause: the `replace` handler bumped `fails.noMatch` itself, then `buildFailResponse` -> `diagnoseFailure` bumped the shared diagnosis key (`noMatch`, `whitespace`, `encoding`, `comment` or `partialMatch`) for the same failure, and `replace` is not `parallelDiag` (its own key IS `noMatch`, so that flag would hide every failure from the headline). Every content-mismatch failure counted twice in the headline and in the hit % (the lifetime `fails.noMatch` of 140 against 67 `noMatch` records in the fault log fits that). It was not caused by R3i. A second gap on the same line: a content-ambiguous match bumped `fails.ambiguous`, a key `replace` does not have (`bump()` drops unknown keys silently), and that path never reaches `diagnoseFailure`, so it was counted nowhere.

Fix: new `buildCountedFailResponse(args, ownKey)` in `lib/match-engine.js` = `buildFailResponse` plus exactly one count per failed call. `buildFailResponse` marks a response the diagnosis already counted with a non-enumerable `diagBumped` property (invisible to spread, `Object.keys` and JSON, so no tool result changes), and the helper bumps the handler's own key only when that mark is missing (ambiguous, `occurrenceOutOfRange`). The `replace` handler uses it, with `fails.anchorAmbiguous` for an ambiguous match (the key `delete` already uses for it) and `fails.noMatch` otherwise. Messages are unchanged. Other tools are untouched (`insert`, `delete` and `replace-block` keep `parallelDiag`). Counts already in the lifetime stats stay as they are, so the old `replace` numbers stay inflated.

Tests: new `test/replace.fail-count.test.js`, 14 checks: one fault per failure for noMatch, partialMatch, whitespace, found outside scope, occurrenceOutOfRange and ambiguous; five failures move the headline by exactly five; the message text is identical to `buildFailResponse`; the flag does not leak into results; `insert` is unchanged. Red before the fix (4 passed, 10 failed), green after. Suite: 56 files, 5173 checks, 0 failing.

Live result (2026-11-08, after PJ's full restart on 2026-11-07 at 23:06): ONE failing `replace` (a typo in `old_str`, on `r3b_scratch.txt`, which stayed unchanged) gave, in the session block of `get-edit-stats`, `replace` `failTotal` 1 and `fails.noMatch` 1 (before the fix a single failure showed 2) and 1 fault in the edit group; the lifetime `replace` counters moved by exactly one (`failTotal` 169 -> 170, `noMatch` 140 -> 141). Then a dry-run `replace` of `}` (a whole line that occurs 21 or more times in `lib/match-engine.js`) without `occurrence` returned the AMBIGUOUS message, changed nothing, and moved `anchorAmbiguous` 0 -> 1 (lifetime 13 -> 14) with `noMatch` still 1 and `failTotal` 2. Not probed live: whitespace, partialMatch and occurrenceOutOfRange (unit-tested only). Checked by reading and by the lifetime numbers, not by a live double-count probe: `replace-function-body` (its failure keys add up, shared `noMatch` is 0) and `sed` (consistent); `replace-across-files` does not use `buildFailResponse`.

## R3i: the retry shortcut is counted in the stats, and a failed retry is marked in the fault log (2026-11-07; live-verified after a full Pulsar restart)

Problem: a failed `replace` or `str_replace` call is stashed (`features.retryOnFail` in `lib/tool-framework.js`) and a bare `{ filePath, old_str }` resend merges into it, but nothing counted a merge, so there was no measure of whether the model uses the shortcut or whether the failure-text nudge works.

Change. Per tool (`replace` and `str_replace` each have their own keys): `retryMerges` counts every bare resend that was merged into a stashed failure; `retryMergeHits` counts a merged call that succeeded (`matched:true`, or a real commit with `dryRun:false`); `retryMergeFails` counts a merged call that failed again (`matched:false`). Any other result shape (a dry run, an early error return) counts as neither, so hits plus fails is never more than merges. Take-up rate = `retryMerges` against the failure count of the same tool. A resend that is not merged (a full fresh call, a different file, nothing stashed) and every tool without `retryOnFail` count nothing.

Fault log: the merged call now runs inside the new `lib/retry-context.js` (`runAsRetry`, `isRetryCall`, built on AsyncLocalStorage like `runWithLintTarget`, so two calls running at the same time cannot mix their markers). `logFailure` in `lib/edit-stats.js` now builds its record with the new pure `buildFailureRecord(entry)`, which adds `viaRetry:true` when `isRetryCall()` is true, so `get-failure-log` can tell retry failures from first attempts.

Display: the three keys are in the `replace` and `str_replace` schemas and `extras` lists in `lib/edit-stats.js` (so they appear in `get-edit-stats`), and the stats panel in `lib/pulsar-edit-mcp-server.js` shows one row, for example `retryMerges: 3 (hits 2, fails 1)`, next to `fragmentFails`.

Tests: new `test/tool-framework.retry-stats.test.js`, 17 checks (a fresh failure counts nothing; a bare resend counts once; a merged failure and a merged success are counted separately; a full fresh call, a different file and an empty stash count nothing; a tool without `retryOnFail` counts nothing; `str_replace` has its own key; the marker does not leak out of the call; concurrent calls do not mix; `buildFailureRecord` adds `viaRetry` only inside a retry call). Red first (module missing), then green. Negative control, run as a script in TEMP against copies of `lib/`: with the counters removed 2a, 3, 4 and 9 fail; with the retry context removed 2b fails; with the merge not marked as a retry 2b, 3, 4 and 9 fail. Suite: 55 test files, 5159 checks, 0 failing.

Not done here: the wider version for every tool and for read-only replays is the shared last-call stash design in TODO section 2 (P8).

Live probe (run 2026-11-07, result in the next paragraph), after a full Pulsar restart and a new MCP session: make a `replace` fail on purpose (a wrong `old_str` with a `new_str`), resend `{ filePath, old_str }` with a correction, then call `get-edit-stats` and check `retryMerges`, `retryMergeHits` or `retryMergeFails` for `replace`, the panel row, and (for a resend that fails again) `get-failure-log` for `viaRetry:true`.

Live result (2026-11-07, after PJ's restart and a new MCP session; scratch file `r3b_scratch.txt`, restored afterwards and checked). A `replace` with a typo in `old_str` plus a `new_str` failed; a bare resend of `{ filePath, old_str }` with the corrected text committed and applied the stashed `new_str` (a retry hit). A second failing call, a resend with another typo (failed again) and a correct resend followed. `get-edit-stats`, session block, `replace`: `retryMerges` 3, `retryMergeHits` 2, `retryMergeFails` 1, exactly the three resends. `get-failure-log`: the resend that failed again carries `viaRetry:true` and the merged `new_str` as `proposedNewStr`; the two first-attempt failures carry no `viaRetry`. Not probed: the stats panel row and `str_replace`. Observation, fixed under R3m (entry above): the same session block showed `failTotal` 6 and `noMatch` 6 for `replace` after three failed calls, so a failure may be counted twice; the retry keys are exact; the cause was older code, not R3i (see R3m above).

## R3j: replace-across-files no longer triggers a false STALE warning after its own save (2026-11-06; live-verified after a full Pulsar restart)

Problem (found in the live probe of R3c and R3d, scratch file `r3b_scratch.txt`): after a `confirm:true` commit, which saves each file, the next preview listed that file under `staleFiles` and the next `grep-file` printed the STALE warning, although the only change on disk was the tool's own save. Cause: `checkStale` in `lib/buffer-helpers.js` compares the file's current mtime with `_knownMtimes`, which `recordKnownMtime` refreshes. The other edit tools call `recordKnownMtime` right after their save (`lib/edit-response.js`); the commit loop of `replace-across-files` saved through `applyAndSave` in `lib/raf-commit.js` and never refreshed the record, so the next read saw a newer mtime than the one recorded.

Fix: `applyAndSave(editor, updated, onSaved)` takes an optional callback and calls it with the buffer path after a SUCCESSFUL save only (not after a failed save, not when setting the text failed); an error inside the callback is swallowed so it can never turn a good save into a failed one. The handler in `lib/mcp-registration.js` passes `recordKnownMtime` (now imported from `./buffer-helpers`, line 14). No other behaviour changed: the result shape, the skipped list and the counts are as before. This replaces the "expected" wording about the STALE warning in the R3c and R3d entry: the warning on a file the tool just wrote was a defect, not a feature.

Tests: `test/raf-commit.test.js` 42 checks (new 3h to 3l: the callback gets the path after the save, in order; not called after a failed save or a failed set; a throwing callback keeps `saved:true`; new 4m and 4n: the handler passes `recordKnownMtime` and imports it). Seen failing first on the old code (3h, 4m, 4n red), then green. Suite: 54 test files, 5142 checks, 0 failing. `node --check` OK on both lib files.

Live probe after the restart (reload tools first): a scratch file in a project root; `replace-across-files` preview, then `confirm:true`, then `grep-file` on the file: expect no STALE warning and the next preview must not list the file under `staleFiles`. Repeat with the file closed before the commit.

**Live result (2026-11-06, after PJ's full restart; scratch file `r3b_scratch.txt`, three rounds of preview, `confirm:true` and `grep-file` straight after, text swapped `r3b_alpha` to `r3b_beta` and back):** with the file not open in a tab, then with it open as a tab, `grep-file` on the file right after the commit printed NO STALE warning, and the following preview carried no `staleFiles` entry. Counts as before (2 line(s), 3 occurrence(s)); the scratch file is back at its original text. Not probed: the failed-save path (mock-tested only).

## R4k step 2: a search that misses only on case says so (2026-11-06; live-verified after a full Pulsar restart)

**Why.** Since step 1 the search tools are case-sensitive like grep, so a query with the wrong case finds nothing and says nothing: the caller sees "No matches" and may conclude the text is not there.

**What changed.** New `makeCaseProbe(args, { unit })`, `caseHintForLines(lines, args)` and `caseNoteSuffix(note)` in `lib/search-engine.js`, next to `regexHint`. When a case-sensitive search finds nothing, the same search is re-run once with the case folded (the same `regex`, `extended`, `wordRegexp` and `lineRegexp`, compiled by `compilePattern`, counted by `scanLines`); if that finds lines, the no-match answer gets a note: "Note: nothing matched with the exact case, but ignoring case finds N lines, the first at line L: <text>. Retry with caseSensitive:false." The text is trimmed and cut at 80 characters. `find-text` appends it to "No matches."; `grep-file` joins it with the `regexHint` text in the `hint` field of the zero-match JSON (still `ctx.noMatch`, so the consecutive-failure counter is untouched); `grep-project` feeds the probe file by file in a second pass with its own 3-second budget (`CASE_PROBE_MS`), skipped when the first pass timed out, and the note names the first file and says how many files hold hits; `search-functions` feeds it the function names and says "N function names, the first is <name>". No pass at all when the search found something, when `caseSensitive:false` was passed, with `invertMatch` (a zero count there means every line matched), when the query has no letter with a case (digits, punctuation, a class such as `[0-9]`), or when the folded pattern does not compile. A call that fails on `occurrence N not found` is a different path and gets no note.

**Tests.** `test/search-engine.test.js` section 15, checks 15a to 15o: the note's count, first line, singular and plural wording and retry text; no hint when nothing matches even ignoring case; no probe for `caseSensitive:false`, `invertMatch`, a query without cased letters, or an invalid pattern; BRE, ERE, `wordRegexp` and `lineRegexp` honoured in the second pass; a long line shortened; the file-by-file form (total, first file and line, number of files); the function-name form; an empty probe gives no hint; source checks that the four handlers call the probe and that `grep-project` bounds the second pass. Seen failing first (15 failed, 101 passed, before the code), then 116 passed. Suite before and after: 54 test files; 5120 checks before, 5135 now, 0 failing.

**Live result (2026-11-06, after PJ's full restart; scratch file `r3b_scratch.txt`):** `grep-file` for `R3B_ALPHA` returned 0 matches plus the hint "ignoring case finds 2 lines, the first at line 1: r3b line one: r3b_alpha. Retry with caseSensitive:false."; `grep-project` with a glob gave the same hint naming the file ("4 lines in 2 files", the first in `r3b_scratch.txt` line 1). No note, as designed: `caseSensitive:false` (2 matches), `invertMatch` with `countOnly` (5, the count of non-matching lines), a query with no cased letter (`[0-9][0-9][0-9]` with `regex:true`) and a real zero-match search (`zzz_nothing_here`). Not probed live: `find-text` and `search-functions` (they need the right file as the active editor).

## R4k step 1: the search tools are case-sensitive by default, like grep (2026-11-06; live-verified after a full Pulsar restart)

**BEHAVIOUR CHANGE for `grep-file`, `grep-project`, `find-text` and `search-functions`.** The default of `caseSensitive` is now true (it was false). A search for `foo` no longer finds `Foo` or `FOO` unless the caller passes `caseSensitive:false`, which is `grep -i`. This is what real GNU grep does (grep 3.11 was run on 2026-10-31: `grep ABC` on `abc` finds nothing, `grep -i ABC` finds it) and it settles the question left open in R4g, where the engine was insensitive but the `grep-file` description said sensitive and the `find-text` description said insensitive. Returned lines keep the file's own casing. It applies to the literal path (`regex:false`), to `regex:true` (BRE and ERE) and to `wordRegexp` and `lineRegexp`. NOT changed: `replace-across-files` and `replace-all` keep their own default (insensitive); they are edit tools and R4k does not cover them.

**Code.** `lib/search-engine.js`: `compilePattern` defaults `caseSensitive = true` (header comment updated). `lib/mcp-registration.js`: the four handlers destructure `caseSensitive = true`; the four tool descriptions now say `(default is case-sensitive)` (find-text said the opposite, grep-project said nothing, search-functions had no case text). `lib/tool-catalogue.js` (find-text line) and the README Regex paragraph updated.

**Tests.** `test/search-engine.test.js`: checks 1a, 6a and 13c encoded the old default and were rewritten; new section 14 (14a to 14g: literal, BRE and ERE, lineRegexp and wordRegexp, onlyMatching, the handler defaults, the edit tools unchanged, the descriptions). Seen red first (9 failing on the old code, 14f passing because it guards the unchanged edit tools), then green. Suite: 54 files, 5120 checks, 0 failing. Backups in TEMP: search-engine.pre-R4k.bak, mcp-registration.pre-R4k.bak (taken before the lib edits), search-engine.test.pre-R4k.bak (taken AFTER the test edits).

**Live result (2026-11-06, after a full Pulsar restart; scratch file `r3b_scratch.txt` in the package root, which holds `r3b_alpha` on two lines):** (1) `list-tools` shows the new description text: `find-text` says `caseSensitive defaults to true, like grep`. (2) `grep-file` for `R3B_ALPHA` with the default finds 0 lines; with `caseSensitive:false` it finds lines 1 and 3. (3) The same with `regex:true` and `extended:true` (`R3B_(ALPHA|beta)`): 0 by default, 2 with `caseSensitive:false`. (4) `lineRegexp:true` on the whole of line four in capitals: 0 by default, 1 with `caseSensitive:false`. (5) `grep-project` with `countOnly:true` and a glob on the scratch file: 0 by default, 2 with `caseSensitive:false`. Not probed live: `find-text` and a positive `search-functions` match (both need the right file as the active editor). The zero-match case hint (step 2) does not exist yet, so a miss on casing prints no note.

**Still to do in R4k.** Step 2, the zero-match case hint (a case-sensitive search that finds nothing re-runs ignoring case and says how many lines match and how to retry), then step 3, `again:true`. Callers who relied on the insensitive default will see fewer matches until step 2 lands, which is why it follows.
## Unknown session IDs get a 404 and a console log, so a Pulsar restart no longer needs a Claude restart (2026-11-06; live-verified after a Pulsar restart and a window reload)

**Before:** the session map `transports` lives in memory, so every server restart or hot reload forgets all sessions. A request carrying the old `mcp-session-id` fell through to `400 Bad Request: No valid session ID provided` (POST) or `400 Invalid or missing session ID` (GET/DELETE). A 400 reads as a plain error, so Claude did not send a new `initialize` and had to be restarted. Credentials were never the cause: there is no auth and the port is fixed (`mcpServerPort`). Nothing was logged on the Pulsar side when a stale ID was rejected.

**Now:** a request with a session ID that is not in `transports` gets `404`, the MCP Streamable HTTP response for an unknown session, which tells the client to drop the session and send a new `initialize`. POST answers with a JSON-RPC error (code -32001, "Session not found"); GET and DELETE answer with the text "Session not found". A missing header still gets `400`, and so does a POST with no session ID that is not an `initialize`. Each 404 also writes one line to the Pulsar console: `[pulsar-edit-mcp-server] <ISO time> stale session ID rejected (<METHOD>): <id> -> 404, client should re-initialize`. Sessions are deliberately not kept across a reload: a kept session would keep the old tool handlers and the client would not get the new tool list.

**Code:** `app.post('/mcp')` and `handleSessionRequest` in `lib/pulsar-edit-mcp-server.js`. No test added; checked live.

**Live result (2026-11-06):** after a Pulsar restart with Claude left open, tool calls kept working without restarting Claude. A `curl` POST with a made-up session ID returned `HTTP/1.1 404` with `{"jsonrpc":"2.0","error":{"code":-32001,"message":"Session not found"},"id":null}`. The console log lines did not appear until a window reload (Ctrl+Shift+F5); after it, the console showed the line for a real stale session ID. The first one or two tool calls after a reload fail ("connector returned an error") before the client re-initializes, then calls succeed. Not probed: GET and DELETE with a stale ID, and which client (Claude's bridge or the package's own client) sent the logged request.

**Found, not fixed:** `deactivate()` throws `_this$statusBarTile.destroy is not a function` on window unload. `setStatusbar` stores the status-bar service in `this.statusBarTile` (line 497) instead of the tile that `addLeftTile` returns, so `this.statusBarTile?.destroy()` (line 414) fails. The lines before it in `deactivate` have already run; only the tile is not removed. Not related to the session change.

## `replace-across-files` saves each file after a commit and its preview counts occurrences (2026-11-05; live-verified 2026-11-06 after a Pulsar restart)

**Found by:** the first live run of the confirm path (TODO R3b), on a scratch file. Two defects, TODO R3c and R3d.

**R3c, before:** the commit edited each buffer with `setTextViaDiff` and never saved it. Right after a commit the file was `modified: true`, so the disk copy lagged until something else saved it (the `run-command` pre-flight did, and listed the file under `savedBeforeRun`). Every other edit tool saves after a commit. **Now:** each file is saved after its edit, through a new `applyAndSave` in `lib/raf-commit.js` (`buffer.save()`, as the framework does for the other tools). A save that fails does not hide the edit: the file is listed in `skipped` with the reason "edited in the buffer but not saved: ...".

**R3d, before:** the preview counted lines ("2 match(es)") while the commit counted occurrences ("replaced 3 occurrence(s)"), so the number changed between the two steps whenever a line held the text twice. **Now:** the summary reads "Preview: 2 line(s) with 3 occurrence(s) across 1 file(s)", and the result carries `totalOccurrences` and, per file, `occurrenceCount`. `totalMatches` is still the number of lines and `maxMatches` still caps lines. The no-match wording is unchanged.

**Code and tests:** new `lib/raf-commit.js` (pure: `occurrencesInLine`, `previewSummary`, `applyAndSave`), the handler and tool description in `lib/mcp-registration.js`, `lib/tool-catalogue.js` and the README row. New `test/raf-commit.test.js` (35 checks: counting, summary wording, save order and save failure with a mock editor, and source checks on the handler; seen failing first, and against the old `mcp-registration.js` 9 wiring checks fail). Suite: 54 test files, 5113 checks, 0 failing. Probed live on 2026-11-06, see the result below.

**Live result (2026-11-06, after a full Pulsar restart; scratch files `r3b_scratch.txt` and `r3b_scratch2.txt` in the package root):** (1) Preview of a glob on one file: "Preview: 2 line(s) with 3 occurrence(s) across 1 file(s)", with `totalOccurrences: 3` and `occurrenceCount: 3` on the file entry (R3d). (2) Commit on a file that was NOT open in a tab: "replaced 3 occurrence(s) across 1 file(s)"; the commit opened a buffer for it, and `get-active-editor-info` read `modified: false` (R3c), checked before any `run-command` pre-flight could save it. The text was correct afterwards. (3) A glob matching two files, one open in a tab and one closed: preview "4 line(s) with 6 occurrence(s) across 2 file(s)", commit "replaced 6 occurrence(s) across 2 file(s)", both files `modified: false`, all six occurrences replaced. Side effects: a commit leaves a tab open for each file that was closed, and `grep-project` shows a STALE warning for the files it just wrote (the on-disk content changed since the server last touched them), which is expected. (4) Failed-save path (2026-11-06, scratch file `r3c_ro_scratch.txt` set read-only with Set-ItemProperty, closed, then preview and `confirm:true`): the commit returned `skipped` with the reason \"edited in the buffer but not saved: EACCES, open '<path>'\", so a failed save is reported as designed. The text of the summary still said \"Committed - replaced 1 occurrence(s) across 1 file(s)\" with `filesAffected: 1` although the file was not saved (TODO R3l). The buffer was closed without saving, the disk file kept its old text, and the read-only flag was cleared again.

## `session-notes` keeps one notes file per project folder (2026-11-05; live-verified after a Pulsar restart)

**Before:** one shared `session/session-notes.ndjson`. The optional `project` was only a label: `read` ignored it, `tail:N` counted across every project, and edit and delete used one shared index, so notes from different codebases mixed.

**Now:** `session/notes/<project folder name>.ndjson`, one file per project (new `lib/session-notes-store.js`). `read` with no `project` returns the notes of the CURRENT project (the open root that holds the active file, else the first root) and ends with a one-line index of the other projects that have notes (name, count, last title). `project:"name"` reads another project and `project:"all"` reads every project; `tail:N` now applies per project, and indexes are per project. `write` with no `project` appends to the current project, and a new name must match an open folder or an existing file, so a typo cannot create a stray file. `edit`, `delete` and `clear` require an explicit `project` (`"all"` is refused, so `clear` can no longer wipe everything), and edit and delete refuse a file that has unreadable lines, because rewriting it would drop them. `write` is now a real append, not a read-modify-write of the whole file. Fixed: `delete` reported `removed.timestamp`, which newer records do not have ("was: undefined"); it now uses `ts`.

**Migration:** the first call after the restart splits the old file by its `project` label into the new files (case variants merge; records with no usable label go to the package's own folder name, `pulsar-edit-mcp-server`), keeps the old file as `session-notes.ndjson.migrated`, never mixes into a folder that already has per-project files, and removes what it wrote if anything fails midway. A dry run on the real file showed all 18 notes landing in `pulsar-edit-mcp-server`.

**Code and tests:** `lib/session-notes-store.js` (new), the session-notes block in `lib/mcp-registration.js`, and the tool catalogue and README text. New `test/session-notes-store.test.js` (82 checks: names, current-project rules, append/load/save, listing, project resolution, formatting, the migration, and source checks on the wiring; the wiring checks were seen failing first). Suite: 53 test files, 5078 checks, 0 failing. **Live result (2026-11-05, after PJ's restart):** the first call reported that it migrated the 19 existing notes into per-project files (pulsar-edit-mcp-server 19). Probed live and passing: `read` with no project (current project plus the index footer), `read` of an unknown project (refused, lists the known projects), `edit` with no project (refused), `clear` with `project:"all"` (refused), `write` to another open root and read it back (indexes per project), in-place `edit` (timestamp kept), `read` with `project:"all"` and `tail:1` (one note per project), and `clear` of the throwaway project. Not probed live: `delete`, and a check on disk that `session/notes/pulsar-edit-mcp-server.ndjson` and `session-notes.ndjson.migrated` exist.

## The chat panel says how to use the `@//` shortcuts when it opens (2026-11-04; live-verified 2026-11-06)

The `@//` shortcut picker (names defined in `shortcuts.md` in the first project root) was easy to miss. When the chat panel is built it now adds one info line: "Tip: type @// in the message box to list your shortcuts (defined in shortcuts.md in the project root)." It uses the existing `chat-command-info` style and the Clear button removes it like any other line. The picker itself is unchanged. New `test/chat-panel-tip.test.js` (8 source checks, seen failing first, including that the trigger the tip names is the real `triggerRe`); Follow-up the same day: the tip first showed in the small monospace command-output size, so it now has its own `.chat-shortcut-tip` style (message-box font size, normal font, full opacity), with checks 2a to 2e (13 in all in that file). Suite: 52 test files, 4996 checks, 0 failing. Live (2026-11-06, after a restart): PJ confirmed the tip text is now bigger and the size is fixed.

## Destructive `run-command` calls are approved with a Run / Cancel button in the Command Output panel (2026-11-04; live-verified 2026-11-06)

**A person approves, in the panel they are already watching.** `run-command` still matches the command against the same pattern (`rm`, `rmdir`, `del`, `rd`, `format`, `Remove-Item`, `ri`, `rd /s`). Before, a match asked in the chat panel and was **blocked outright** when no chat panel was open, which is the usual case with Claude Desktop. Now the Command Output panel opens (without taking editor focus), shows the exact command and its working folder, and offers a red **Run** and a **Cancel** button. The tool call waits for the click.

**Only a click on Run lets it through.** The new `lib/command-confirm.js` takes no `confirm` or `force` argument, so `confirm:true` from the caller no longer skips the question (the parameter stays in the schema and is ignored). No answer within two minutes means "do not run" (outcome `timeout`), closing the panel answers every open prompt (`closed`), and any answer other than exactly `approved` is a refusal. The command text is shown with `textContent`, never `innerHTML`. The chat panel's own Run / Cancel row was removed the same day (needs a second restart): the question is asked only in the Command Output panel, and if that panel cannot be opened the command is still blocked, with an error that says to open it. Live-verified after the first restart: Run ran the command and Cancel returned `cancelled: true`; the two-minute timeout is covered by the unit test only. Live again 2026-11-06 after the later restarts (chat-panel row removed): `Remove-Item` on a path that does not exist asked in the Command Output panel; Cancel returned `cancelled:true` (reason 'User declined destructive command.') and Run ran it (exit 1, path not found). A plain `echo del probe run` was not asked about, so the pattern needs the command word, not an argument. The timeout stays unit-tested only (PJ, 2026-11-06: not needed live).

**Code.** `CommandTerminalPanel.askConfirm(command, { cwd, timeoutMs })` and `destroy()` answering open prompts (`lib/command-terminal-panel.js`); `confirmDestructive()` and `revealCommandPanel()` (`lib/command-confirm.js`, new); the guard in `run-command` rewritten (`lib/mcp-registration.js`); the tool description and README warning say that `confirm:true` does not skip the prompt. New test `test/command-confirm.test.js` (56 checks: fake-DOM tests of the prompt, stub tests of the decision logic, source checks that the guard runs before the process is spawned). Negative controls: against the old panel the test crashes, and against the old `mcp-registration.js` checks 6a to 6d and 6f fail. Suite: 51 test files, 4974 checks, 0 failing.

**Output only in the Command Output panel (same day; live-verified 2026-11-06 in the panel).** `run-command` no longer writes anything to the chat panel: the `$ command` echo, stdout and stderr lines, the exit line, the pre-flight summary, the reloaded-files notice and a spawn error now go to the Command Output panel only, and the tool description says so. New checks 7a to 7i in `test/command-confirm.test.js` (65 checks in all; seen failing first); suite: 51 test files, 4983 checks, 0 failing. Tool-fault lines for other tools (`appendFault`) still go to the chat panel. Live (2026-11-06): an `echo` showed the pre-flight line, the `$ echo` line, the output and `[exit 0]` in the Command Output panel (PJ's screenshot). The chat panel was not in that screenshot, so its staying empty was not seen.
## Four failure-wording fixes (TODO F4): PARTIAL MATCH reason, missing-file note, zero-match `grep-file` banner, `insert` out-of-range retry line (2026-11-03; live-verified after a Pulsar restart)

**PARTIAL MATCH says why the line diverged.** The message always ended "Likely a trailing-whitespace or indentation difference", even when the line differed in content. New `partialWhy()` in `lib/fail-diagnostics.js` picks one of three sentences: the whitespace sentence when the two lines are equal once all whitespace is removed; "Line N differs in content, not only in whitespace."; or "The searched region ends after those lines, so line N has nothing to match." when the needle runs past the end of the region. Tests: the existing partialMatch check pinned the misleading wording and now expects the content sentence (seen failing first); three new checks cover whitespace-only, content and past-the-end; the source check for this message now reads `lib/fail-diagnostics.js`, because the module no longer copies the retired `str_replace` text on purpose (`str_replace` keeps its old wording). Live: a `replace` dryRun whose third line was wrong printed "Line 3 differs in content, not only in whitespace."; a whitespace-only difference was matched by `fuzzyWhitespace`, so that sentence is covered by the unit test only.

**A missing path is named as the likely cause.** An edit tool pointed at a path that is not on disk gets an empty buffer, so every failure blamed the anchor ("afterString not found"). `lib/tool-framework.js` now notes when an edit tool's file is missing on disk and its buffer is empty, and `annotateMissingFile()` in `lib/fail-diagnostics.js` appends "The file does not exist on disk: <path> ... probably caused by a wrong path" to a FAILING result only (an error text starting with the cross mark, or `matched:false`). Successes and dry-run previews are untouched, and an edit that succeeds on a missing path still creates the file as before. Tests: three checks in `test/fail-diagnostics.test.js` plus cases 5 to 7 in the new `test/tool-framework.no-match.test.js`. Live: an `insert` dryRun with an afterString on a nonexistent file printed the original line plus the note.

**A search that finds nothing is not a failure.** `grep-file` answered a zero-match search through `ctx.fail`, which counted it toward the consecutive-failure counter, so the 3rd empty search in a row got the tool-switch suggestion appended. New `ctx.noMatch(msg, extra)` in `lib/tool-framework.js` returns the same shape and still bumps `fails.noMatch` (so the stats panel is unchanged), but does not touch the counter and adds no suggestion. `grep-file`'s zero-match answer uses it; the `occurrence N not found` case stays a real failure, and `ctx.fail` is unchanged. Tests: cases 1 to 4 in `test/tool-framework.no-match.test.js` (seen failing first). Live: four empty `grep-file` calls in a row returned only the plain zero-match JSON.

**`insert` out-of-range line says how to retry.** The message showed the end of the file but no way forward. It now adds "Retry: pass a line number from 1 to N, or use endOfFile:true (append) or startOfFile:true (prepend)." Pinned by a source check in `test/fail-diagnostics.test.js` (seen failing first). Live: `insert` dryRun with `onLine:9999` on a 5-line file printed the new line.

Suite before and after: 49 files, 4902 checks before the two small fixes above; now 50 test files, 4918 checks, 0 failing (one new test file).

## Two small fixes: the double space in the FOUND OUTSIDE SCOPE message (TODO F4) and a dead `diffLines` call in `apply-patch` (TODO G6 cleanup) (2026-11-03; live-verified after a Pulsar restart)

**FOUND OUTSIDE SCOPE double space.** Scope labels begin with a space (for example ` within betweenHint region`) and the message template added another one, so the text read "NOT inside  within ...". `lib/fail-diagnostics.js` (the shared diagnosis) and the retired `str_replace` copy of the message in `lib/mcp-registration.js` now trim the label. Tests: check H4 in `test/match-engine.fail-response.test.js` had been pinning the double space; it now expects one space (seen failing against the old code, then passing), and the source check in `test/fail-diagnostics.test.js` follows the new wording. Live: a `replace` dryRun with a `betweenHint` region that did not hold the text printed "NOT inside within betweenHint region." with a single space. Left as it is: "inside within" still reads clumsily because the labels themselves start with "within"; changing that would touch every scope label and the tests that pin them.

**Dead code in the `apply-patch` `confirm:true` path.** The line `_diffHunks = diffLines(buffer.getText(), newText)` diffed the buffer against itself and its result was never used. It is removed together with the `newText` line above it, which nothing else in that block used. `diffLines` itself is still used elsewhere in the file. Live: a patch with a whitespace-drifted context on a scratch file was rescued by `fuzzyWhitespace`, `confirm:true` applied it ("1 hunk(s) [rescued]") and the file read back correct.

Suite before and after: 49 test files, 4902 checks, 0 failing (no check was added or removed).

## `grep-file`, `grep-project` and `find-text` get `wordRegexp` (grep -w) and `lineRegexp` (grep -x) (TODO R4g, second step) (2026-11-03; live-verified after a full Pulsar restart)

**New parameters, on `grep-file`, `grep-project` and `find-text`** (not on `search-functions`, which matches function names): `wordRegexp:true` keeps only matches that form whole words, like `grep -w`: the character before the match and the one after it must not be a letter, digit or underscore. `lineRegexp:true` keeps only lines that match entirely, like `grep -x`. When both are given `lineRegexp` wins, as in grep. Both work with `regex:true` (BRE or `extended:true`) and without it (the query stays a literal, like `grep -F -w` and `grep -F -x`), and with `caseSensitive:false`. They also shape `onlyMatching`: `-ow` lists each bounded match. Without them nothing changes, and the plain literal path is still a plain `RegExp`.

**How grep does it, and what was copied.** For `-w`, GNU grep takes the leftmost-longest match; if the characters around it fail the word test it tries shorter matches anchored at the same start (matching the text cut one character short), and only then the next start. `lib/search-engine.js` does exactly that (`findWord`), so `a[a-z ]*` with `-w` on "a bc1" finds `a`, where a plain boundary wrapper would find nothing. `-x` requires the leftmost-longest match to be the whole line. Word characters are letters, digits and the underscore (Unicode letters and digits count, like a UTF-8 grep). `compilePattern({ query, regex, extended, caseSensitive, wordRegexp, lineRegexp })` builds a matcher from one `find(line, from)` function; the POSIX path and a new literal path (`compileLiteralWhole`, overlapping occurrences included) share it.

**Checked against the real thing.** New mode `node test/grep-oracle/grep-diff.js words` runs every pattern of the curated BRE and ERE lists plus a list of fixed strings through `-w`, `-x` and both, compares `grep -n` and `grep -o -n` with `scanLines`, and also covers `-F` and `-i`: 876 pattern and flag combinations, **0 new differences** (39 back-reference cases skipped because that grep build cannot run them; 69 known: the GNU-internal disagreements listed in the earlier entries, and one quirk, `grep -o -w -x` prints an empty match for an empty line, which neither flag does alone). Before the change the same run showed 1,106 differences.

**Tests.** `test/search-engine.test.js`: 94 checks (13 new in section 13, with answers taken from real grep 3.11: literal, BRE and ERE, `-i`, the shorter-match rule, `-x` winning over `-w`, the empty pattern, special characters, `onlyMatching`; and two source checks that exactly `find-text`, `grep-file` and `grep-project` pass and declare the options). Suite: 49 test files, 4902 checks, 0 failing.

**Still to do in R4g.** `-L` (files without a match) and `--exclude` for `grep-project`, `-z`, and the default case sensitivity (undecided: the engine is insensitive by default, real grep is sensitive, and the `grep-file` description says sensitive). Live-verified after the restart (2026-11-03) on a scratch file: `wordRegexp` on `foo` keeps the whole-word lines only (`foo`, `foo bar`, `foo-bar`, `(foo)`, `a foo b`, `foofoo foo`, and `Foo` because matching is still case-insensitive by default); `lineRegexp` keeps `foo` and `Foo`; with both, `lineRegexp` wins; an ERE `a[a-z ]*` with `wordRegexp` and `onlyMatching` gives `a` for "a bc1" (the shorter-match rule) and the whole bounded `a foo b`; `grep-project` with `wordRegexp`: the prefix `REGEX_REMOVED` finds 3 lines in `lib/schema.js` without the option and 0 with it, the whole identifier finds 3. Not probed live: `find-text` (needs the right active editor). The case default is still open.

## The search tools accept the patterns GNU grep accepts: a grep syntax mode for the POSIX engine (TODO R4j) (2026-10-31; live-verified after a full Pulsar restart)

**Why.** The grep oracle (`test/grep-oracle/`, real GNU grep 3.11) showed that the matching of `regex:true` already agreed with grep (300 random patterns, 0 differences) but that GNU grep is more lenient than `sed` about malformed patterns, and the engine had been written to follow `sed`. So `grep-file`, `grep-project`, `find-text` and `search-functions` returned `invalidRegex` for patterns that real grep runs. **What now works, as in grep:** in an ERE a repetition operator with nothing before it is ignored (`*a`, `+a`, `?a`, `(*a)`, `a|*b` behave as `a`, `a`, `a`, `(a)`, `a|b`) and so is every operator right after it (`+{2,1}`), and a valid interval there (`{1}`, `{,2}`, `{1,2}a`) is ignored too; a `{` that does not start a valid interval is literal text (`{`, `a{`, `a{1`, `a{x}`, `a{1,x}`); an unmatched `)` is literal text (`)`, `a)`); `(?:a)` is accepted and is the group `(:a)`; an operator right after an anchor repeats the anchor, so `^*a` and `a$*` select every line with an `a`; stacked repetition is allowed in both syntaxes (`a**`, `a?*`, and in a BRE `a\{1\}*` and `a\+*`); in a BRE a leading `\{` is a literal brace. **What stays an error, as in grep:** a well-formed but wrong interval after an atom (`a{2,1}`, `a{}`, `a{99999}`), an unmatched `(`, `\(` or `\)` in a BRE, a BRE `\{` that is never closed (`a\{1`), and a bad back-reference.

**How.** `lib/posix-regex.js` has a new option `grep: true` (`compile(pattern, { extended, icase, multiline, grep })`), documented in the file header. Everything above is behind it, so `sed` keeps its strict behaviour; `compilePosix` in `lib/search-engine.js` turns it on. Two things in the engine changed for both modes, because real GNU sed 4.9 confirmed them: a brace followed by junk and then the end of the pattern (`a\{(ab`, `a\{1,x`, `a{(ab`) is now "Unmatched \{" (glibc reads on to the next comma or closing brace; it used to say "Invalid content of \{\}"), while junk followed by a closing brace still gives "Invalid content of \{\}". Where GNU grep's own two engines disagree with each other (line selection and `-o` give different answers for a leading `{1}` and for an operator right after an anchor) the line selection is followed, so `-o` output can differ for those patterns; the oracle harness counts them as known.

**Checked against the real thing.** `grep-diff.js curated` (264 patterns): 26 differences before, 0 new now (13 back-reference cases skipped because that grep build cannot run them, 2 known). New mode `grep-diff.js lenient` (random strings of operators, braces, parentheses and anchors in odd places, both syntaxes): 0 new differences over three seeds of 500 (1,500 patterns per syntax, about 50 per seed counted as known GNU-internal disagreements), and `fuzz` seeds 1 and 5: 0. The `sed` oracle (`test/sed-oracle/regex-diff.js`, real GNU sed 4.9) gives the identical result before and after the change (4 known deviations on the curated list, 2 on `fuzz 1 150`), so `sed` is not less faithful.

**Tests.** `test/search-engine.test.js` now has 79 checks (18 new in section 12, one rewritten: 5d expected `(?:x)` to be an error, which real grep contradicted): every rule above with the answers real grep gave, what must stay an error and with which message, the strict sed mode unchanged (`posix-regex` without `grep` still rejects `*a`, `a{1`, `)`, `a**`), and the new "Unmatched \{" wording in both modes. The new cases were red first. Suite: 49 test files, 4887 checks, 0 failing.

**Live (2026-10-31, after the restart).** `grep-file` with `extended:true`: `a{1` finds the line `a{1` as literal text, and `(?:x)` finds both `(?:x)` and `:x`; `\(ab` with `regex:true` still returns "Invalid regex: Unmatched ( or \(".

## The search tools compile `regex:true` as a POSIX regex like plain grep, with a new `extended` parameter (TODO R4g, first step: the regex layer) (2026-10-31; live-verified after a full Pulsar restart)

**BEHAVIOUR CHANGE for anyone passing `regex:true` to `grep-file`, `grep-project`, `find-text` or `search-functions`.** Until now their `regex:true` was a JavaScript regex. It is now a POSIX regex compiled by `lib/posix-regex.js`, the engine `sed` already uses, and the default flavour is the basic one (BRE), as in plain `grep` (decided by PJ, 2026-10-27). In a BRE the operators are `\|`, `\(` `\)`, `\+`, `\?` and `\{n\}`, and a bare `| + ? ( ) { }` is literal text, so a pattern written the JavaScript way (`foo|bar`, `(a|b)+`, `x{2}`) now looks for that literal text and usually finds nothing. The new boolean `extended` (the same parameter `sed` has) selects the extended flavour, like `grep -E`: `foo|bar`, `(a|b)+` and `x{2}` work without backslashes. `extended` does nothing without `regex:true`. Without `regex:true` nothing changes: the query is still an escaped literal in a plain `RegExp`, the fast path, equal to `grep -F`. POSIX, not JavaScript, also means: `\d` matches the letter d (use `[0-9]` or `[[:digit:]]`), a lazy `*?` is greedy, alternation is leftmost-longest (`a|ab` on `ab` gives `ab`), `(?:x)` is the group `(:x)` (as in grep, see the next entry), and a pattern that is too complex fails while matching with the same `invalidRegex` code. Case handling is unchanged (insensitive unless `caseSensitive:true`), and so are `occurrence`, the context options, `invertMatch`, `onlyMatching` (leftmost-longest, non-overlapping, empty matches skipped, like `grep -o`), `countOnly` and `maxMatches`.

**What changed in the code.** `lib/search-engine.js`: `compilePattern({ query, regex, extended, caseSensitive })` sends `regex:true` to a new POSIX matcher (an object with `test(line)` and `all(line)`); `scanLines` now works on a matcher, and wraps a plain `RegExp` (what `search-symbol` passes, and the literal path) so nothing changes for them, including the `/g` state reset. The four tools got the `extended` parameter, its description and the matcher; `search-functions` no longer builds its own JavaScript `RegExp` from the query (it also reports a bad regex as `invalidRegex` now, instead of an uncaught SyntaxError). New pure helper `regexHint`: when a regex search finds nothing, the reply carries a note if the pattern uses a bare `| + ? ( ) { }` without `extended:true` (pass `extended:true` or use a backslash), a backslash-d (POSIX has no digit shorthand), or a lazy quantifier in an ERE; backslash pairs and bracket expressions are not counted, and a literal query never gets a note. `find-text` and `search-functions` append it to their no-match text, `grep-file` and `grep-project` add a `hint` field to their JSON.

**Tests.** New `test/search-engine.test.js` (61 checks; `lib/search-engine.js` had no test file before): the literal path and the `scanLines` options pinned down first (they pass before and after), then the BRE and ERE behaviour, the POSIX traps, case, `onlyMatching`, errors, a speed check (5,000 lines in well under 2 seconds), RegExp pass-through, source checks that all four tools pass `extended` and use the note, and the eleven `regexHint` cases. The BRE and POSIX cases failed before the change (red first). Suite: 49 test files, 4869 checks, 0 failing.

**Not done yet (R4g continues).** The audit against GNU grep: the default case sensitivity (the engine is case-insensitive by default, while the `grep-file` description says case-sensitive), and the missing `-w`, `-x`, `--exclude` and `-L`. There is now a real GNU grep 3.11 to compare against (`test/grep-oracle/`, the Windows build from mbuilov/grep-windows that PJ placed on 2026-10-31; see its README.md and HASHES.txt; not part of the test suite). `node test/grep-oracle/grep-diff.js fuzz 1 150` (300 random patterns) gives 0 differences with grep on selected lines and `-o` output, and `curated` (264 patterns, 13 back-reference cases skipped because that build cannot run back-references) shows 26 differences of one kind: GNU grep is more lenient than `sed`, so some patterns that grep accepts (`*a`, `a**`, `a{1`, `)` in an ERE, a leading `\{` in a BRE, `(?:a)`) were `invalidRegex` here until the next entry (R4j) added grep's lenient syntax. Still to audit: the default case sensitivity (the engine is case-insensitive by default, real grep is case-sensitive, while the `grep-file` description says case-sensitive), and the missing `-w`, `-x`, `--exclude` and `-L`. Live-verified after the restart (2026-10-31): `grep-file` with `cat|dog` and `regex:true` finds nothing and returns the hint; with `extended:true`, or as `cat\|dog`, it finds both lines; `foo|bar` without `regex` is still a literal; `\(ab` returns "Invalid regex: Unmatched ( or \("; `grep-project` accepts `extended:true`, lists files and carries the hint on a miss; `search-functions` appends the hint. Not probed live: `find-text` and a positive `search-functions` match (both need the right active editor). The default case sensitivity is still undecided: `grep-file` found `Foo` for the query `foo` although its description says case-sensitive.

## The `sed` change report no longer lists the whole stretch between two far-apart edits as changed (TODO R4i) (2026-10-31; live-verified after a full Pulsar restart)

**The bug.** `diffLines` in `lib/sed-tool.js` trims the common first and last lines and then runs an exact LCS table on the block in between. When that block was bigger than 4,000,000 cells (old length times new length, which two edits more than about 2,000 rows apart are enough for) it gave up and reported the WHOLE block as changed. Only the preview was wrong (the `Changes:` text, also shown by `dryRun`); the write itself was always correct, which a line diff against a copy confirmed each time. Observed on `lib/mcp-registration.js` (about 7,500 lines): 4 edits on rows 2572 to 4759 were reported as 2188 lines removed, 2188 added and "4346 more changed line(s)", and 2 edits on rows 316 and 4753 as 4438. Reproduced first, with exactly those numbers, on a generated 7,500-line file.

**The fix.** New `myersDiff(a, b, maxD)` (Myers O(ND) diff, exported from `lib/sed-tool.js`). `diffLines` uses it for blocks over the LCS limit, where it finds the true minimal edit script whenever few lines changed: the 4 edits above are now 4 removed and 4 added at rows 2572, 2759, 3725 and 4759, the 2 edits are 2 and 2, and a 78-line deletion plus a far edit plus 2 inserted lines is 79 removed and 3 added. Blocks small enough for the LCS table still use it, unchanged, so every existing preview is identical. The search stops at an edit distance of 2,000 (`MYERS_MAX_D`, memory about that number squared ints, 16 MB at the cap); past that it returns null and the old fallback applies, so more than about 1,000 changed lines scattered across a big file are still reported as the whole stretch changed. Measured on a 7,500-line file: 44 to 49 ms at the cap, 12 MB heap, 0 ms for 3 far edits in a 20,000-line file.

**Tests.** `test/sed-tool.test.js` has 10 new checks (6j to 6s): the 4-edit and 2-edit cases with their rows and text, the deletion and insertion case, `buildSedPreview` counts and no "more changed" line on the big file, 2,000 seeded random pairs where the Myers result must be a valid edit script (the kept lines are equal) and minimal (the same distance as the LCS), the limit returning null, and empty or one-sided input. Negative control: against a copy of the pre-fix `lib/`, 6j, 6k, 6l, 6m, 6n and 6p fail. Suite: 48 test files, 4808 checks, 0 failing.

**Live verification (2026-10-31, after a full restart).** `sed` dry runs on `lib/mcp-registration.js` (about 7,500 lines): one changed line reports 1 removed and 1 added at the right row; two edits on rows 316 and 4753 report 2 removed and 2 added (the same pair was reported as 4438 changed lines before the fix); four edits plus a 78-line deletion report 82 removed or changed and 4 added, and the only truncation is the normal 30-line preview limit ("56 more changed line(s)"). The `read` refusal wording from the R2a entry below was live-verified in the same restart.

## Regex is removed from every edit tool and every anchor; it lives only in `sed` and the search tools (TODO R2a) (2026-10-28 to 2026-10-30; live-verified after a full Pulsar restart)

**What changed.** `regex:true` is now refused, with nothing changed, on `replace`, `str_replace`, `replace-all`, `replace-across-files`, `delete`, `insert`, `replace-block`, `replace-function-body` and `read` (the last one because it shares the anchor schema; being read-only it gets its own wording that points to `grep-file` and `startLine`/`endLine` instead of claiming that a change was undone). The refusal names the tool, says nothing was changed and points to the `sed` tool (GNU sed syntax, `extended:true` for `-E`) or to `replace` with `fragment:true` for a literal part-line edit. Regex still works, unchanged, on `find-text`, `grep-file`, `grep-project` and `search-functions`; `sed` has no `regex` flag because its script is the regex. The refusal is one central guard, the new pure module `lib/regex-guard.js` (`REGEX_KEEP` and `regexRefusal(name, args)`), called first thing in the `registerTool` wrapper in `lib/mcp-registration.js`, so it runs before any handler, the retry stash or a dry run. The parameter is still ACCEPTED by the tool schemas (`REGEX_REMOVED_PARAM` in `lib/schema.js`, described as REMOVED) only so that the value reaches the guard: if it were dropped from the schema, zod would strip it silently and the pattern would be matched as a plain literal, which is the failure the old `insert` regex bug had.

**Code removed.** The `str_replace` handler lost its whole regex matching block, the `!regex` conditions, the regex-only occurrence message, the `regexCommits` bump and the `regex` tag (78 lines). `regex` is gone from the argument lists and the matcher calls of `insert`, `delete`, `replace-block`, `replace`, `replace-across-files` and `replace-all`; `replace-all` and `replace-across-files` now always match their query as an escaped literal (to change a pattern across files, find the files with `grep-project` and `filesWithMatches:true`, then run `sed` once per file). `lib/match-engine.js`: `matchContent` lost its regex branch (about 70 lines) and the `invalidRegex` reason. `lib/edit-match.js` (`findHits` and its pattern builder), `lib/replace-all-plan.js` (the `regex` option and the `invalidRegex` result), `lib/mid-line-hint.js`, `lib/replace-fragment.js` (the flag-clash message and check) and `lib/str-replace-preview.js` (the `regex` tag) lost theirs too. The tool descriptions, `lib/tool-catalogue.js` and the failure advice in `lib/tool-hints.js` no longer offer `regex:true`; that advice now points to `sed`. Left on purpose: the `regexCommits` and regex-hint counters in `lib/edit-stats.js` (they hold historic lifetime data that is loaded from disk), and the `regex` flag filter inside the `sed` handler.

**Behaviour changes.** (1) `regex:true` on an edit tool is an error instead of a regex edit. (2) `regex:false`, or no `regex` at all, behaves exactly as before. (3) `replace-all` and `replace-across-files` can no longer take capture-group replacements; use `sed`.

**Tests.** New `test/regex-guard.test.js` (52 checks): the guard on every edit tool and `read`, pass-through for the four search tools, `regex:false`, no key, no arguments and non-boolean values, plus source checks that the wrapper calls the guard before the handler, that the schema stubs are in place and that only the four search handlers still destructure `regex`. `test/mcp-registration.insert-regex.test.js` was renamed `mcp-registration.insert-fuzzy.test.js` and keeps only its `fuzzyContent` checks (18). The source-marker strings in three mid-line tests no longer expect `regex`, and the flag-clash test in `match-engine.retry-nudge.test.js` now uses `fuzzyWhitespace`. The regex cases of the engine test files were deleted with the code they tested: `edit-match.test.js` (G3 to G6, G8, G9, C4 to C7, C12, Z1 to Z4, L2, P2b, P11, P14, H1 to H3, H6, H7), `match-engine.fail-response.test.js` (I5, I6, I9 and the whole J and K regex-row and anchor sections), `replace-all-plan.test.js` (the regex rows of the differential matrix and G3 to G5, G8, G9, P2), `mid-line-hint.test.js` (the regex-call check) and `str-replace-preview.test.js` (the regex tag check); the leftover `regex: true` options in `replace-fragment.*`, `match-engine.occurrence` and the retry-nudge flag-clash test were changed or removed. Two of these files, `mid-line-hint.test.js` and `replace-fragment.multiline.test.js`, were damaged on 2026-10-30 by a faulty one-off edit script (every `a`, respectively every `f`, was overwritten with `n`, respectively `l`) and no copy existed, so they were rebuilt from the damaged text and the identifiers of the rest of the repository and then run: 32 and 52 checks, all passing. They are reconstructions, not the original bytes: variable names that could not be recovered were chosen (the baseline result in M6 of the multiline test is now called `lf`), so a diff against any older copy may show cosmetic differences. Suite: 48 test files, 4798 checks, 0 failing (it was 47 files, 5019 checks before this work; the drop is the deleted regex cases, the added guard test has 52 checks).

**Live verification (2026-10-30, after a full restart).** Dry runs of all nine tools above with `regex:true` on a scratch file were refused with the new message and wrote nothing; `replace` with `regex:false` and `inFunction`, `replace` with `fragment:true`, `insert` without `regex` and a `sed` dry run with a `\(...\)` group all behaved normally; `grep-file` with `regex:true` returned both matches. `find-text` and `search-functions` were not probed live (the first needs an active editor); an offline harness that ran the real registration (72 tools) confirmed the nine refusals through the real wrapper.

## `CHANGELOG.md` repaired: 1051 garbled character sequences converted back (TODO H4, H10) (2026-10-25; documentation only)

Earlier edits of this file through Windows PowerShell 5.1 text cmdlets had read its UTF-8 text as Windows-1252 and written it back as UTF-8, which turned every non-ASCII character (em and en dashes, arrows, check and cross marks, emoji) into two to four garbled characters. The mechanism was reproduced on scratch files (TODO H10). The file was repaired with a node script that converts each garbled run back only when its bytes decode as strictly valid UTF-8: 1051 runs in 29 distinct forms, 428889 bytes down to 423924, no BOM, 2173 lines before and after, the 2 CRLF line endings kept, and no line that was pure ASCII before was touched. The standing rule (never edit repository files with PowerShell `Get-Content`, `Set-Content`, `Out-File` or `>`) is now in the README, TODO.md and the handoff. Only this file was affected: every other text file in the project was scanned and is clean. Suite unchanged: 47 test files, 5019 checks, 0 failing.

## `postinstall` no longer fails without `patch-package`, and the `match-engine.js` header is current (TODO H7 part, H3) (2026-10-25; install behaviour and a comment only, no restart needed)

`package.json` ran `patch-package` as `postinstall` while listing it only under `devDependencies`, so an install without dev dependencies could fail at that step (the command is "not recognized" and exits 1; reproduced on the main machine, where `patch-package` is not installed). The script is now `patch-package || exit 0`: `npm run postinstall` exits 0 there, and nothing else in `package.json` changed. The two existing patches (`merge-descriptors`, `router`) are already applied in the current `node_modules`; whether to retire them is still open in TODO H7 (Pulsar 1.132.1 runs Node 20.16.0, which does not need them). The header comment of `lib/match-engine.js` no longer says `str_replace` is "not yet refactored" onto the engine: it says `str_replace` is retired, lists the tools that run on the engine and says new edit tools should be built on it. Suite: 47 test files, 5019 checks, 0 failing.

## `replace-function-body` no longer advertises a `name` parameter it does not have (TODO R1m) (2026-10-25; live-verified after a full Pulsar restart)

The tool description in `lib/mcp-registration.js` said "name - the function name", but the input schema has only `newBody` plus the scope hints: the function is found from the name in the signature line of `newBody` (or from `inFunction` when `newBody` has no signature line). The description now says that, the unused `name` is gone from the handler's argument list, a stale comment names `_fnName`, and the `replace-function-body` entry of `lib/tool-catalogue.js` says how the function is found. No behaviour change. Suite: 47 test files, 5019 checks, 0 failing. Live-verified after a full restart: the reloaded tool description shows the new wording and the schema has no `name`; a dry-run call on `lib/sed-tool.js` found `diffLines` (lines 66-101) from the signature line of `newBody`.

## `replace-block` failures name `anchor` instead of `old_str` (TODO R1l) (2026-10-25; live-verified after a full Pulsar restart)

The content-failure messages of `replace-block` (not found anywhere, near miss, whitespace or comment difference, found outside the scope) said `old_str`, a parameter that tool does not have; its parameter is `anchor`. The tool's two `buildFailResponse` calls now pass `subject: 'anchor'`, and the `regex:true` example in the shared "NO HINTS USED" advice (`lib/tool-hints.js`) names `anchor` for `replace-block` too. `str_replace` keeps its wording byte for byte. `replace-function-body` and `insert-function-doc` needed no change: their `buildFailResponse` calls only reach the scope-error and out-of-range-occurrence messages, which never name the needle. Tests: `test/match-engine.subject-wording.test.js` now also drives `replace-block` with subject `anchor` through its seven failure scenarios (80 checks, was 66). Suite: 47 test files, 5019 checks, 0 failing. Live-verified after a full restart (dry runs on `lib/sed-tool.js`): a missing anchor says `anchor` in all four places, including the `regex:true` example; a found-outside-scope failure says `anchor`; `str_replace` (control) still says `old_str`.

## The `sed` documentation and tool catalogue describe the GNU sed tool (TODO R4d) (2026-10-25)

`README.md` (the `sed` row of the tool table, the module list and the match-engine paragraph) and the `sed` entry of `lib/tool-catalogue.js` still described the old JS-regex tool, `lib/sed-plan.js` and the "N match(es)" response. They now describe the GNU sed 4.9 tool (`lib/sed-tool.js`, `lib/sed-parse.js`, `lib/sed-run.js`, `lib/posix-regex.js`), the scope hints, `occurrence` as a hint picker only, the refused `w W r R e`, and the "N removed, M added" response. The hints `afterSymbol`, `beforeSymbol`, `afterFunction`, `beforeFunction`, `beforeString`, `beforeLine`, `fuzzyWhitespace`, `banner`, `ifdefBlock` and `ifdefEdge` were also checked live (dry runs on scratch files) with the expected result. The old `lib/sed-plan.js` and `test/sed-plan.test.js` were deleted the same day (nothing required them any more). No tool behaviour changed. Suite: 47 test files, 5005 checks, 0 failing.

## The `sed` tool runs real GNU sed 4.9 scripts (TODO R4d) (2026-10-24; live-verified after a full Pulsar restart)

**What changed.** The `sed` tool no longer uses the old JavaScript-regex subset (`lib/sed-plan.js`: `s`, `/addr/s`, `/a/,/b/d`, `/addr/d`). Its `expression` is now a complete GNU sed 4.9 script, parsed by `lib/sed-parse.js` (sandbox mode) and run by `lib/sed-run.js`: all commands (`s y d p P D n N g G h H x a i c = l q Q { } b t T :`), all address forms, POSIX basic regexes with the GNU extensions and leftmost-longest matching (`extended:true` is sed `-E`), `\1`..`\9`, `&` and the case escapes in replacements (a `$` stays literal), the `s` flags `g p N i I m M`, and `#n` as sed `-n`. The result of the script is the whole new file, written back the way `sed -i` would; a script that prints nothing (`#n` without `p`) empties the file, as `sed -n -i` does. `e r R w W` and the `s` flags `e` and `w` are refused (sandbox). `-z`, `-s` and `-l` are not offered.

**New `lib/sed-tool.js` (pure, no Pulsar).** `runSed({ expression, extended, text, scope, fileName })` parses and runs a script and returns `{ ok, output, exitCode, quit, silent }` or `{ ok:false, kind:'parse'|'run', message, ... }` with sed's own error text (for example `-e expression #1, char 5: unterminated \`s' command`). `diffLines` and `buildSedPreview` build the dry-run preview (changed lines with their rows; at most 30 entries, then a summary line).

**Scope hints.** All the hints of the other edit tools now work for `sed`, all optional: `inFunction`, `betweenHint`, `afterFunction`/`beforeFunction`, `afterSymbol`/`beforeSymbol`, `afterString`/`beforeString`, `afterLine`/`beforeLine`, `banner`, `ifdefBlock` (+ `ifdefEdge`), `hintRadius`, `fuzzyWhitespace` and `occurrence`. They are resolved by `resolveScope` in `lib/match-engine.js`, exactly as for `str_replace` and `insert` (so `inFunction`, `betweenHint`, `banner` and `ifdefBlock` give the whole region, and the `after*`/`before*` hints give a window of `hintRadius` lines, default 25, from the anchor). The resolved rows become the interpreter's `scope`: the script runs as if wrapped in `FROM,TO{ ... }`; line numbers and `$` inside the script keep their whole-file meaning. With no hint the whole file is the scope. `occurrence` now only picks which match of an ambiguous hint is meant; it is no longer the `s///N` count (write `s/a/b/2` in the script). A bad or ambiguous hint fails through `buildFailResponse`, as before.

**Behaviour changes.** (1) Patterns are POSIX, not JavaScript: `\(a\|b\)\+` in a basic regex, `(a|b)+` with `extended:true`. (2) A script whose output equals the file is reported as a failure ("sed made no changes"), counted like the old no-match case. (3) Parse errors and run errors carry sed's exact message and nothing is changed. (4) The result fields are `linesRemoved` / `linesAdded` (the old `matchCount` / `linesDeleted` are gone). (5) The old empty-pattern refusal is gone: an empty regex reuses the last regex, as in sed (with none yet it is the run error "no previous regular expression"). (6) The tool's input schema is the shared hint schema without `regex` and `fuzzyContent`, plus `banner`, `ifdefBlock`, `ifdefEdge`, `expression`, `extended` and `lint`.

**Stats.** `lib/edit-stats.js`: the `sed` block gets the failure keys `runError`, `anchorNotFound` and `anchorAmbiguous` (the last two were bumped by the old handler into keys that did not exist, so they counted nothing); `splitFails` counts `addressNotFound`, `badExpression`, `runError`, `anchorNotFound` and `anchorAmbiguous` as faults and `noMatch` as a miss.

**Tests.** New `test/sed-tool.test.js` (78 checks): scripts, `-E`, scope (`$` and line numbers keep their whole-file meaning), `q5` exit status, sed's error wording, sandbox refusals, the line diff and the preview, and source guards that the handler forwards every hint to `resolveScope`, turns rows into 1-based sed line numbers and uses `runSed` and `buildSedPreview`. Suite: 48 test files, 8973 checks, 0 failing. `lib/sed-plan.js` and `test/sed-plan.test.js` are no longer used by the tool.

**Live verification (2026-10-24, after a full Pulsar restart).** Dry runs on `README.md` (580 lines) and `lib/sed-tool.js`, plus one real commit on a scratch file outside the repo, all gave the expected result: a plain `s///g` on an address range; `-E` with `s/(MCP|Pulsar)/\L\1-\U\1/g`; a malformed `s/foo/bar` (sed's own error text, nothing changed); a script that changes nothing (reported as "sed made no changes"); an ambiguous `afterString` (refused, all 57 candidate lines listed) and the same hint with `occurrence:1` (only the first window edited); `2q5` (file cut to two lines, exit status 5 shown in the preview header); `#n` with `/^# /p` (silent mode, 578 of 580 lines removed in the preview); the scope hints `afterLine` with `hintRadius`, `betweenHint` and `inFunction` (only rows inside the resolved region changed, and the header names the region); and a committed script that combines an address block, an `s` with the `\u` escape, `a\` text and `$d`, read back row by row from the edited file.

## `delete` and `insert` failure messages name their own parameter (TODO R1k) (2026-10-22; takes effect after a full Pulsar restart)

**What changed.** `buildFailResponse` in `lib/match-engine.js` now forwards `subject` (the caller's own parameter name) to the diagnosis for EVERY content failure, not only for the mid-line ones added in R1j. The similarity, whitespace, comment and "found outside scope" lines and the "found at" line of a failed `delete` (`matchString`, `startContent`, `endContent`) or `insert` (`afterContent`, `beforeContent`) therefore say `matchString` / `afterContent` / ... instead of `old_str`, a parameter those tools do not have. Callers that pass no subject (`replace` and the other tools) are byte-for-byte unchanged.

**Tests.** New `test/match-engine.subject-wording.test.js` (66 checks): for `delete` and `insert`, seven kinds of failure (not found anywhere, found outside scope, indentation, near miss, `occurrence:1` alone, `occurrence:2`, trailing comment) never mention `old_str` and name the caller's parameter; without a subject the output equals the `old_str` wording; the mid-line wording of R1j is unchanged. Case 4 of `test/mid-line-hint.per-tool.test.js` now pins the new rule (a subject without a mid-line condition only renames the needle) instead of "byte-identical". Suite: 47 test files, 8895 checks, 0 failing. Not changed: the failures of `replace-block`, `replace-function-body` and `insert-function-doc` still say `old_str` (TODO R1l).

## `lib/sed-run.js`: the sed interpreter, byte-exact like GNU sed 4.9 (TODO R4c) (2026-10-22; not wired into any tool yet)

**What it is.** `runScript(parsed, input, opts)` runs the output of `lib/sed-parse.js` over the text of one file and returns `{ output, exitCode, quit }`. Options: `silent` (-n), `lineWrap` (-l, default 70), `fileName` (for `F`), `scope: { from, to }` (runs the script exactly as if it were wrapped in `from,to{ ... }`; this is how `inFunction` will be expressed), `maxSteps` (safety stop, exit code 4). `r R w W e` and the `w`/`e` flags of `s` throw `SedRunError`; the parser's sandbox already rejects them. Also exports `encodeBytes` / `decodeBytes`: GNU sed works on bytes, so bytes that are not valid UTF-8 travel through the JS string as lone surrogates U+DC80..U+DCFF and come back unchanged (the future tool must read files with `decodeBytes` and write with `encodeBytes`).

**Behaviour found by probing real sed (and pinned by tests).** A missing final newline stays missing (each space carries a "chomped" flag: `h g` copy it, `x` swaps it, `G H N` take it from the added text; `P` on an unterminated last line prints without newline, `q` always ends its output with a newline). `n`/`N` reset the `t` flag, `N` on the last line prints the pattern space, `c` in a range prints once at the end (once per line with `!`), `ADDR,~N` ends at `l + N - l%N`, a numeric range start fires at the first line seen at or after it (not only at the exact line), an `a` text is flushed when the next line is read, `D` restarts without reading. The empty regex means the last regex used at run time; reusing an ADDRESS regex in an `s` with a bad group reference is an error, a regex of an earlier `s` is not checked. `l` works on bytes (octal for everything outside printable ASCII) and wraps at `width - 1`. After an EMPTY match sed steps ONE BYTE, so `s/x*/-/g` on a multibyte character puts the replacement between its bytes (and writes invalid UTF-8): lib/sed-run.js does exactly that, but only for patterns that glibc treats as byte-safe (no I flag, `.`, range, class, negated bracket, `\w \W \s \S`, `\b \B \< \>` or back-reference). Stray bytes are invalid characters: `.`, brackets and classes do not match them, but for `\b \B \< \>` they count as word characters.

**Other files.** `lib/posix-regex.js` (3 small changes for stray bytes: sets and `.` refuse U+DC80..U+DCFF, `\b` family treats them as word characters), `lib/sed-parse.js` (only the header comment of the `y` map: keyed by character, not code point), `test/sed-run.test.js` (2241 checks) with `test/golden/sed-run-cases.js` (1852 + 312 cases recorded from a real sed by `test/sed-oracle/gen-run-test.js`), 12 new checks in `test/posix-regex.test.js`, and the differential tool `test/sed-oracle/run-diff.js` (+ oracle.js now passes bytes). Mutation check: 24 of 26 deliberate breaks of sed-run.js are caught; the other two are an equivalent mutant (scope block end) and one dead line, which was removed.

**Verified (2026-10-22, Windows sed 4.9 from mbuilov/sed-windows).** `run-diff.js`: `--quick` 3260 cases, `--rest` 3260 (28 known), `--mb` 1098 (23 known), 0 mismatches. Suite: 46 test files, 8829 checks, 0 failing. The "known" cases are differences of the Windows port, not of this module: `l` prints a tab as a real tab, characters outside the BMP (16-bit wchar_t), a lone stray byte has no word boundary; Linux sed 4.9 (checked in a sandbox) agrees with lib/sed-run.js in all of them. Known limitations: `\xHH` in a regex is a raw byte in GNU sed but a character here; `-s`, `-z` and `-E` handling is left to the tool layer.

## `sed-parse` `v` version check fixed, and the sed oracle tools added under `test/sed-oracle/` (2026-10-21; follow-up to R4a and R4b)

**What changed.** (1) `lib/sed-parse.js`: the `v` command now compares its version argument the way real sed does (glibc strverscmp: digit runs compare as numbers, everything else by character code). Before, `v {` was accepted; real GNU sed 4.9 rejects it. Found by the new corpus. (2) `test/sed-parse.test.js`: 5 new `v` cases, so 644 checks (was 639). (3) New folder `test/sed-oracle/` (consolidated differential tools that compare `lib/posix-regex.js` and `lib/sed-parse.js` with a REAL GNU sed 4.9): `oracle.js` (shared helpers), `corpus.js`, `seeds.json`, `regex-diff.js`, `parse-diff.js`, `parse-sem.js`, `parse-fuzz.js`, `gen-parse-test.js`, a `README.md`, `HASHES.txt` and `PLACE-THESE-FILES.txt`. They need `sed` on PATH and are NOT part of `npm test`.

**Windows.** The tools also run with the native Windows sed 4.9 (mbuilov/sed-windows, copied as `test/sed-oracle/sed.exe`, not part of the package). For that `oracle.js` got three small changes, Linux behaviour unchanged: `SED_ORACLE_LOCALE` overrides the locale (the Windows build rejects `C.UTF-8`; `.UTF-8` works), `-b` is added on Windows, and CRLF in sed's stderr becomes LF. The README has a "Running on Windows" section. Results: `parse-diff.js` 2529 cases, `parse-fuzz.js` 1174 scripts and `parse-sem.js` 9312 comparisons agree with sed (0 mismatches; the 80 scripts that use `w /dev/null` cannot run on Windows); `regex-diff.js curated` has 4 mismatches, all for the BRE pattern `\(a$\)`, where the Windows build differs from Linux sed 4.9, and Linux sed agrees with `lib/posix-regex.js`. Test suite after this change: 45 test files, 6576 checks, 0 failing.

## `lib/sed-parse.js`: a parser for GNU sed 4.9 scripts (TODO R4b) (2026-10-18; second step of R4)

**What changed.** New pure module `lib/sed-parse.js` (about 615 lines, no I/O, never opens the files a script names): `parseScript(script, { extended, sandbox })` returns `{ cmds, silent }`, a flat command vector like sed's own (`{` carries `blockEnd`, b / t / T carry `jump`, addresses are typed num / last / step / regex / plus / mod / null, `s` carries its compiled regex, GNU's replacement pieces and flags, `y` a character map, a / i / c their final text). Errors are `SedParseError` with sed's exact message and its "char N" position (counted in bytes). It uses `lib/posix-regex.js` (R4a) to compile every regex, so invalid patterns give glibc's message at sed's position. **Nothing requires the module yet**: the `sed` tool and `sed-plan.js` are untouched, so no restart and no behaviour change. It is the foundation for R4c (interpreter) and R4d (wiring).

**Behaviour reproduced (all checked against GNU sed 4.9).** The whole command set and address syntax (`first~step`, `addr,+N`, `addr,~N`, `0,/re/`, `0r file`, `+0` and `~0` as null addresses, `!`, ranges, `I` and `M` address flags); blocks, labels (ending at whitespace, `;`, `}` or `#`) and branches resolved at the end; `#n` silent mode; a / i / c in every text form (`a text`, `a\` newline, `a\text`, continuations, escapes); `s` with any delimiter, all flags (whitespace between flags is skipped, `w` takes the rest of the line), the delimiter scanner that is bracket-aware for patterns only, escape normalisation per context (`\x5e` raw in a regex but a literal `&` in a replacement, `\c` rules), and sed's replacement-piece algorithm for `\U \L \E \u \l`; `y` with its own unescaping; `v` version check; the sandbox option (e / r / R / w / W and the s flags e and w are refused with sed's message and position); the `-E` option; "[:alpha:] outside brackets" refusal.

**Tests.** New `test/sed-parse.test.js` (639 checks): 380 error-corpus verdicts (accept, or the exact message and char position), 204 single-command results (s, y, a, i, c applied to a line, output recorded from real sed, using a small evaluator in the test), and the shape of the parse result, sandbox, `-E` and error fields. Built with differential tests that are NOT part of the package: every prefix and single-character deletion of about 300 seed scripts (2511 cases), about 10000 semantic comparisons, and 7000+ random token-soup scripts, all at 0 differences once the harness artifacts were discounted. Facts that differed from what was expected and were fixed from probing: `//` with no earlier regex is a RUN-TIME error, address 0 is legal for `r`, `#` ends a label, whitespace does not end `s` flags, `\cA` is converted in a / i / c text. Mutation check: nine deliberate parser bugs, all caught (two as a crash). Suite: 45 test files, 0 failing, 6571 checks (was 44 and 5932), run on PJ's machine, stderr empty. Both new files were written with the Pulsar tools and checked byte for byte by SHA-256.

**Known deviations.** `L` is rejected as an unknown command (sed 4.9 accepts it and fails when run). sed opens `w` files while parsing, so a failed open hides later syntax errors; this pure parser cannot model that. "no previous regular expression" is left to the runner (R4c), as in sed.

**Not done.** The interpreter (R4c), the tool wiring and gating (R4d), the shared regex layer (R4e). `SED-R4-HANDOFF.md` in the project root records the design, every verified sed fact and how the verification was built.

## `lib/posix-regex.js`: a POSIX BRE / ERE regex engine that behaves like GNU sed's (TODO R4a) (2026-10-18; first step of R4, `sed` as a JS implementation of GNU sed)

**What changed.** New pure module `lib/posix-regex.js` (about 625 lines, no dependencies, no I/O): `compile(pattern, { extended, icase, multiline })` returns `{ nsub, exec(str, from) }`; `exec` gives `{ start, end }` Int32Arrays (index 0 is the whole match, -1 is a group that did not take part), or null. Errors are `RegexError` with the exact glibc message ("Unmatched ( or \\(", "Invalid preceding regular expression", "Invalid range end", and so on). **Nothing requires the module yet**: the `sed` tool, `sed-plan.js` and every other tool are untouched, so this change needs no restart and changes no behaviour. It is the foundation for R4b to R4e (script parser, interpreter, wiring, shared regex layer).

**Behaviour it reproduces (all checked against GNU sed 4.9).** Basic and extended syntax with the GNU extensions (`\+ \? \|` in BRE, `\w \W \s \S \b \B \< \> \` \'`, back-references `\1` to `\9`, intervals including `{,n}`, bracket expressions with `[:class:]`, `[=x=]` and `[.x.]`); leftmost match, then the longest overall match, then the first path in priority order for the groups (what glibc does); context rules for `*`, `^` and `$` in BRE; no repetition after an anchor; glibc's `X{m,n}` expansion and its "optional group that matches empty keeps its old capture" register rule; back-references that cannot see groups from an earlier alternative; the `I` flag; the `M` flag (`^` `$` at line breaks, `.` and `[^x]` stop at a newline, `\W` does not); `from` moves where the search starts while `^` and the word tests still look at the whole string; astral characters count as one character.

**Robustness.** State memoization makes catastrophic patterns such as `(a*)*b` or `(a|aa)+$` linear. One-character repeats (`.*`, `[a-z]+`, `a{2,9}`) run iteratively, so `.*foo` on a 30000-character line needs no recursion. A stack overflow in a deep group loop, or a runaway back-reference pattern (step limit 60 million), becomes `RegexError` "Regular expression too complex" instead of a hang or a raw RangeError.

**Tests.** New `test/posix-regex.test.js` (367 checks): 259 golden cases recorded from a real GNU sed 4.9 (`test/golden/posix-regex.golden.json`: s///g output on 10 fixed lines, group captures, and the exact error message for 48 invalid patterns), the search API, 18 `M`-flag results, and the robustness cases. No sed is needed to run it; `test/golden/gen-golden.js` and `curated-lists.js` regenerate the golden file on a machine that has sed. Built with a differential harness (the same pattern through real sed and through the engine, 245 curated patterns plus several thousand random ones): the curated set is at 0 differences and the random runs found and fixed back-reference scoping, bracket `-` handling, empty-iteration captures and the bounded-interval shape. Mutation check: five deliberate engine bugs, all caught; one (later equal-length path overwrites the earlier one) first survived, which exposed a gap in the golden set, so equal-length-path and back-reference cases were added. Suite: 44 test files, 0 failing, 5932 checks (was 43 and 5565), run on PJ's machine (Node 24, no sed installed), stderr empty. All five new files were written with the Pulsar tools and checked byte for byte against the sandbox copies by SHA-256.

**Known deviations (not asserted, listed in TODO R4a-dev).** (1) Assertions (`\< \> \b \B`, a mid-pattern `^` or `$`) inside repeated groups: GNU sed sometimes matches what no matcher can justify, for example `(^[Ab](b)){0,2}` on `abab` finds no match at all and `(\w\>a){,2}a` matches `ba` although `\>` cannot hold between `b` and `a`. (2) Capture assignment for three-level nested optional groups that match empty, for example `((.{0,2}){0,1}){2}`. About 0.5 percent of random patterns hit these; ordinary patterns do not.

**Not done.** `sed`'s own script-level rules (R4b), the interpreter (R4c), the tool wiring and gating (R4d), and the shared regex layer (R4e). sed-level escapes such as `\t`, `\xHH` and `s///` delimiter handling around brackets (`s/[/]/x/`) belong to R4b, not to this module.

## Mid-line failure wording for `delete` `startContent` / `endContent` (TODO R1j, part 2) (2026-10-18; live-verified after a restart)

**What changed.** A `delete` in Mode 4 (`startContent` + `endContent`) whose start or end anchor starts or ends mid-line now says what is actually wrong instead of blaming a typo or whitespace. The anchors match whole lines, so a fragment of a line cannot match. The failure now (1) names the anchor that failed ("startContent starts and ends in the middle of a line, and delete startContent only matches complete lines.", and the same for `endContent`); (2) drops the similarity line and the "close but not identical" blame; (3) ends with a NOTE as its last line: "<anchor> only matches whole lines. Extend <anchor> to cover the whole line (a range delete has no part-line mode). To remove just a span inside one line, use replace with fragment:true and new_str:''." Mode 4 has no retry nudge and no stash by design, so there was nothing to drop.

**Where.** `lib/mid-line-hint.js`: new kind `deleteAnchor` in `midLineWhat` (gives "delete " plus the anchor name, default `startContent`) and in `midLineAdvice`; `midLineKind('delete')` is still `deleteMatch`, because the two anchor paths pass `deleteAnchor` explicitly. `lib/mcp-registration.js`: imports `midLineHint`, `midLineAdvice` and `midLineWhat`; the start-anchor not-found path (about L2001) computes `_startMid` and the end-anchor path (about L2054) computes `_endMid`, each passed to `diagnoseFailure` as `midLine` plus `midLineWhatText`; each wrapper appends the NOTE after `_sd.post` / `_ed.post`, so the NOTE is the last line. The end-anchor hint is computed against the end scope (the lines after the start anchor), so text that exists only before the start anchor still says FOUND OUTSIDE SCOPE. The match engine needed no change: `diagnoseFailure` already supported `midLine` and `midLineWhatText` since part 1.

**Behaviour that did not change.** An absent anchor keeps the old wording (similarity line, "NOT FOUND ANYWHERE"). Mode 4 keeps its own "Closest area" block, the "Lines after startContent" list and the Tip on the end-anchor failure. A valid whole-line pair still gives a normal dry-run preview. `delete` `matchString`, `insert` and `replace` are unchanged from part 1.

**Tests.** New `test/mid-line-hint.delete-anchors.test.js` (25 checks), written first and seen red (14 failing; the engine-side checks already passed because the engine already supported the hint, so the red checks were the new kind and the wiring). Suite: 43 test files, 0 failing, 5565 checks (was 42 and 5540), re-run after the live probes with empty stderr.

**Live-verified.** After a full restart, on a scratch file in Windows TEMP (disk read back unchanged, 9 lines), delete dry runs only: (1) a mid-line `startContent` ("const total") with a valid `endContent` failed with the sentence naming `startContent`, no similarity line, and the NOTE as the last line; (2) a valid `startContent` with a mid-line `endContent` ("return total") failed with the sentence naming `endContent`, the "Lines after startContent" list and the Tip still present, and the NOTE as the last line (the consecutive-failure banner sits above the match-location line, and the NOTE is still last). Controls: an absent `startContent` and an absent `endContent` each kept the old wording (similarity 94 and 93 percent, NOT FOUND ANYWHERE, no NOTE); a valid whole-line pair previewed "will delete 2 line(s) (lines 2-3)" as before.

**Not done.** `delete` and `insert` failures that are not mid-line still say `old_str`; passing `subject` for all failures is a possible later change (TODO R1k).

## Mid-line failure wording for `delete` `matchString` and `insert` `afterContent` / `beforeContent` (TODO R1j, part 1) (2026-10-18; live-verified after a restart)

**What changed.** A `delete` whose `matchString`, or an `insert` whose `afterContent` / `beforeContent`, starts or ends mid-line now says what is actually wrong instead of blaming a typo or whitespace. These parameters match whole lines, like `replace`'s `old_str`, so a fragment of a line cannot match. The failure now (1) names the caller's own parameter ("matchString starts and ends in the middle of a line, and delete matchString only matches complete lines.", and the same for `afterContent` / `beforeContent` with "insert"), never `old_str`; (2) ends with a NOTE that gives the right alternative per tool; (3) prints no "Retry cheaply" nudge and returns `retryStash:false` (R1i, for free).

**The NOTE per tool.** `delete` `matchString`: use `replace` with `fragment:true` and `new_str:''` to remove just that span, or extend `matchString` to whole lines if those lines are to be deleted. `insert` `afterContent`: use `afterString` (it matches text inside a line and inserts after that line) or extend to whole lines; `beforeContent` says `beforeString` and "before". `replace` is unchanged: same sentence, same NOTE.

**Where.** `lib/mid-line-hint.js`: new `midLineKind(tool)`, `midLineWhat(kind, subject)`, and `midLineAdvice(kind, subject)`; `midLineAdvice()` with no argument is still the `replace` wording. `lib/fail-diagnostics.js` `diagnose()`: new `midLineWhat` parameter replaces the hard-coded "a whole-line replace". `lib/match-engine.js`: `diagnoseFailure()` forwards it (`midLineWhatText`); `buildFailResponse()` takes an optional `subject`, used ONLY when `midLine` is set, so every other failure keeps its old text byte-for-byte (pinned by a test). `lib/mcp-registration.js`: the `insert` content-anchor failure path and the `delete` `matchString` failure path compute `midLineHint` (skipped for an ambiguous match, scope bounds as in `replace`) and pass `midLine` and `subject` (`hintName` for `insert`, `'matchString'` for `delete`).

**Tests.** New `test/mid-line-hint.per-tool.test.js` (42 checks), written first and seen red (28 failing) before the code: the three helpers, the engine wording per tool, `replace` unchanged, a subject without a midLine changes nothing, and a source scan that the two handlers are wired (the ambiguity check is anchored to the `_midLine` assignment so it cannot pass vacuously). Suite: 42 test files, 0 failing, 5540 checks (was 41 and 5498). `insert` has no retry nudge (it is not in `RETRY_FIELD_BY_TOOL`), so the nudge is asserted for `delete` only.

**Live-verified.** After a full restart, on `lib/mid-line-hint.js`, dry runs only (disk not written): a mid-line `delete` `matchString`, `insert` `afterContent` and `insert` `beforeContent` each failed with the new sentence naming their own parameter, the right NOTE as the last line, no `old_str`, and no "Retry cheaply" line. Controls: an absent `matchString` and an absent `afterContent` kept the old wording (`old_str`, similarity, and for `delete` the retry nudge); a valid whole-line `delete` and `insert` still gave a normal dry-run preview; and the NOTE's own alternatives ran as dry runs (`replace` with `fragment:true` and an empty `new_str`, and `insert` with `afterString`).

**Not done in part 1 (R1j part 2, since done: see the entry above).** `delete` `startContent` / `endContent` showed the old wording; they call `diagnoseFailure` directly (the not-found paths at about L2001 and L2050 of `lib/mcp-registration.js`; the `buildFailResponse` call at about L1979 only handles `occurrenceOutOfRange`) with their own `subject`, so they already name their own parameter but have no mid-line hint. Their messages are hand-written wrappers around `_sd.pre` / `_ed.pre` and keep Mode 4's own context preview, so part 2 needs `midLine` computed against each anchor's own scope, a `midLineAdvice` kind of its own (extend the anchor to whole lines), and the wrapper to append that NOTE. Non-mid-line failures of `delete` and `insert` still say `old_str`; passing `subject` for all failures is a possible later change.

## `replace` description and refusal mention the mid-line case, docs follow-up to R1i (2026-10-17; live-verified after a restart)

**What changed.** Text only, no logic. `lib/mcp-registration.js`, `replace` registration: the description sentence about the bare-retry shortcut now also says it is not offered when `old_str` starts or ends mid-line (resend the whole call with `fragment:true`; a mid-line failure is not kept for the shortcut and also clears any older stashed failure), and the "new_str is required" refusal now says the failed-call shortcut is "not possible after a mid-line failure". Docs: the README `lib/fragment-match.js` entry now mentions `matchSpan()`; the "Not covered" line about `matchSpan` in the 2026-10-16 multi-line entry is marked fixed (R1f); the "Last audited" blockquote is updated for the 2026-10-16 and 2026-10-17 `replace` work and says the 2026-10-14 to 2026-10-16 entries were not re-audited. No test pinned either string. Suite: 41 test files, 0 failing, 5498 checks.

**Live-verified.** After a full restart: the `replace` description shown by the client includes the new mid-line sentence; and on a scratch file in Windows TEMP (disk not written), a mid-line `replace` dry run failed with the NOTE as its last line, and a bare `{ filePath, old_str }` call straight after it was refused with "new_str is required ..., unless you are retrying a failed call (not possible after a mid-line failure) with just ...".

## Mid-line failure: wording said once, no retry nudge, not stashed (TODO R1i) (2026-10-17; live-verified after a restart)

**What changed.** A `replace` failure whose `old_str` starts or ends mid-line (R1e, R1h) now (1) explains itself once: the NOTE is cut to the action only and no longer repeats the "a whole-line replace only matches complete lines" sentence the diagnosis already has, and it now says to resend the whole call (`new_str` included) with `fragment:true`, or to extend `old_str` to whole lines and make `new_str` the full replacement lines; (2) prints no "Retry cheaply" nudge; (3) is not stashed for the bare `{ filePath, old_str }` retry, and clears any older stashed failure for that tool.

**Why (data-loss hazard).** The bare-retry merge fires for exactly `{ filePath, old_str }` and carries the old `new_str`. After a mid-line failure, extending `old_str` to the whole line and bare-resending would have replaced the whole line with the partial `new_str` (for example `const sum = 1` replacing `  const total = 1;`, dropping the indent and the semicolon). The new framework test reproduced exactly this before the fix.

**Where.** `lib/match-engine.js` `buildFailResponse`: no nudge when `midLine` is set, and the result carries `retryStash:false`. `lib/tool-framework.js`: a result with `retryStash:false` is not stashed and deletes this tool's pending failure (`matched:true` still clears it as before). `lib/mid-line-hint.js`: `midLineAdvice()` takes no argument and returns the action-only NOTE; `midLineEdge` is now used by the diagnosis only.

**Tests.** New `test/match-engine.mid-line-nudge.test.js` (18 checks) and `test/tool-framework.retry-stash.test.js` (5 checks, stubbed `atom`, scripted handler); `test/mid-line-hint.test.js` and `test/fail-diagnostics.mid-line.test.js` updated for the new wording. Suite: 41 test files, 0 failing, 5498 checks (was 39 and 5476).

**Live-verified.** After a full restart, on a scratch file in Windows TEMP (disk read back unchanged): (1) a mid-line `replace` dry run showed the explanation once, ended with the NOTE, and had no "Retry cheaply" line; (2) a bare `{ filePath, old_str }` call straight after it was not merged and was refused with "new_str is required" (the new framework test shows the old code merged the stashed `new_str` and `dryRun` here; the pre-fix behaviour was not run live); (3) a normal not-found failure still showed the nudge, and a bare retry after it still merged (it returned the dry-run preview); (4) a normal failure, then a mid-line failure, then a bare resend: the older stashed call was NOT merged (refused with "new_str is required"), so the mid-line failure cleared it. The "new_str is required" refusal still says "unless you are retrying a failed call", which is slightly off after a mid-line failure but harmless.

## `matchSpan` moved into `lib/fragment-match.js` (TODO R1f) (2026-10-17; live-verified after a restart)

**What changed.** Refactor only, no behaviour change. The multi-line span matcher `matchSpan()` and its identifier-guard helper `spanGlued()` moved from `lib/replace-fragment.js` into `lib/fragment-match.js`, which now exports `{ matchFragment, matchSpan }`. Other tools (for example a future port of the retired `str_replace` fragment path) can reuse the span matcher without importing the `replace` planner.

**Where.**
- `lib/fragment-match.js`: requires `findHits` from `lib/edit-match.js` (no circular require: `edit-match.js` does not require `fragment-match.js`); gains `spanGlued` and `matchSpan`, copied verbatim; the SCOPE header comment now says `matchSpan` handles multi-line needles while `matchFragment` stays single-line.
- `lib/replace-fragment.js`: imports `matchSpan` from `./fragment-match`; the `findHits` and `checkIdentifierBoundary` requires were dropped because nothing else in the file used them; `spanText` (used by the drift check) stays. Two stale comments reworded.

**Behaviour that did not change.** Same inputs give the same refusals, messages and stat keys. `node --check` clean on both files. Suite before and after: 39 test files, 0 failing, 5476 checks.

**Live-verified.** After a full restart, six `replace` dry runs on a scratch file in Windows TEMP, nothing written (disk read back unchanged): (1) a multi-line `fragment:true` span that starts mid-line on one row and ends mid-line on the next matched at the right line and the diff kept the text around the span; (2) a span whose first edge is glued to a longer identifier (`ount` inside `count`) was refused with the identifier-glued message; (3) the same span with `guardIdentifier:false` matched; (4) `occurrence:2` with one candidate gave the out-of-range refusal; (5) a multi-line needle that is not in the file gave "fragment not found in scope"; (6) a single-line `fragment:true` dry run still matched (the unchanged `matchFragment` path).

## A mid-line whole-line `replace` failure no longer blames a typo or whitespace (TODO R1h) (2026-10-17; live-verified after a restart)

**What changed.** The R1e NOTE (retry with `fragment:true`) used to sit underneath older lines that pointed at the wrong cause: "Content is close but not identical ... a typo, a wrong character, or an invisible/Unicode difference", "MATCH LOCATION FOUND ... but exact text comparison failed (see whitespace/partial match detail above)" and "Re-read lines around N ... rebuild old_str". When the mid-line hint fires, the failure now reads: the Closest area block, then "The text itself exists in the file, so the problem is not the text: old_str starts and ends in the middle of a line (or just starts / just ends), and a whole-line replace only matches complete lines", then the match location ending "the text is there; it only fails as a whole-line match." (no re-read advice), then the NOTE, then the retry nudge last. The PARTIAL MATCH "likely trailing whitespace" blame is suppressed in the same case.

**Where.**
- `lib/fail-diagnostics.js`: `diagnose()` takes an optional `midLine`. It adds one similarity-line branch (after the exact-outside-scope and found-elsewhere branches, which keep priority, and before the comment-led branch), changes the two location messages (scoped and unscoped), and gates the PARTIAL MATCH line. It requires `lib/mid-line-hint.js` for the shared edge wording.
- `lib/mid-line-hint.js`: new export `midLineEdge()`, used by both the diagnosis and the NOTE.
- `lib/match-engine.js`: `diagnoseFailure` and `buildFailResponse` take `midLine`; `buildFailResponse` passes it to the diagnosis and now adds the NOTE itself, so the wording lives in one place.
- `lib/mcp-registration.js`: the `replace` whole-line failure path passes `midLine` instead of building the advice.
- `test/fail-diagnostics.test.js`: the negative-control copy list gained `mid-line-hint.js` (13 controls failed without it, because the temp copy of `fail-diagnostics.js` could not require the new module).

**Behaviour that did not change.** Without `midLine` every old string is identical (a test pins it). Text that exists only outside the scope still says FOUND OUTSIDE SCOPE with no mid-line wording, and text found only ignoring whitespace still says FOUND ELSEWHERE. Only `replace` receives the hint; `delete`, `replace-block`, `replace-function-body`, `insert` and the retired `str_replace` keep their old wording for mid-line needles.

**Tests.** New `test/fail-diagnostics.mid-line.test.js`, 39 checks, seen red first (21 failing). Suite: 39 test files, 0 failing, 5476 checks (was 38 files, 5437).

**Live-verified (scratch file in Windows TEMP, dry runs).** Mid-line `old_str` with `inFunction:'alpha'`: new sentence, location ending "the text is there", NOTE, retry nudge last, and none of the old typo, "exact text comparison failed" or "Re-read lines" lines. The same without a scope hint: the same shape with "old_str found at L8 (inside beta())". Mid-line text that exists only in `beta`, searched in `alpha`: FOUND OUTSIDE SCOPE, no mid-line wording. A whole-line `old_str`: matches. Absent text: the old NOT FOUND ANYWHERE wording, unchanged.

**Known leftover.** The NOTE and the new similarity-line sentence both say the text starts/ends mid-line, and the retry nudge after them still reads as if the content were wrong. It is repetitive but no longer contradictory.

## A mid-line whole-line `replace` failure says to retry with `fragment:true` (TODO R1e) (2026-10-17; live-verified after a restart)

**What changed.** When a whole-line `replace` fails because `old_str` starts or ends in the middle of a line, the failure now carries one extra line before the retry nudge: `NOTE: old_str exists in the file but starts and ends in the middle of a line (or just starts / just ends), and a whole-line replace only matches complete lines. Retry with fragment:true to replace just that span (the rest of the line is left untouched), or extend old_str to cover the whole line(s).` Before, the caller got a generic "not found" and no hint that fragment mode existed.

**Where.**
- New `lib/mid-line-hint.js` (pure): `midLineHint()` returns which edge is mid-line for the first literal hit that is inside the searched scope rows, else null. It stays silent for `regex`, `fuzzyWhitespace` and `fuzzyContent` calls, for an empty or whitespace-only needle, and for hits outside the scope (that case is a FOUND OUTSIDE SCOPE failure and a fragment retry would fail the same way). CRLF text is treated like LF. `midLineAdvice()` builds the ASCII wording.
- `lib/match-engine.js`, `buildFailResponse`: new optional `extraAdvice` array. The lines go after the diagnosis and before the retry nudge, which stays last. Without it nothing changes.
- `lib/mcp-registration.js`: the `replace` whole-line failure path computes the hint (skipped for an ambiguous match) and passes it as `extraAdvice`. Only `replace` is wired; `delete`, `replace-block`, `replace-function-body`, `insert` and the retired `str_replace` are untouched.

**Tests.** New `test/mid-line-hint.test.js`, 34 checks (detection, scope rows, CRLF, wording, ordering before the nudge, wiring), seen red first. Suite: 38 test files, 0 failing, 5437 checks (was 37 files, 5403).

**Live-verified (scratch file in Windows TEMP, dry runs).** Mid-line `old_str` in `inFunction:'alpha'`: the NOTE appears above the retry line. The same text as a whole line matches normally. Absent text: no NOTE. The mid-line text with `fragment:true`: matches. Mid-line text that exists only in another function: FOUND OUTSIDE SCOPE and no NOTE.

**Known gap (fixed the same day, see the R1h entry above).** The older lines of the same failure still blamed whitespace or a typo ("close but not identical", "exact text comparison failed", "re-read lines around N"), so the NOTE sat under text that pointed at the wrong cause.

## `replace` description and title no longer say EXPERIMENTAL (TODO R1d) (2026-10-17; live-verified after a restart and a new MCP session)

**What changed.** Wording only, no behaviour change. The `replace` tool description, title and catalogue entry now present it as the default edit tool that takes over from the retired `str_replace`, instead of an experimental sibling "for comparison" with `str_replace` as the "reference tool for everyday use". This was the last open item of TODO R1 (replace parity): R1a and R1b (retry), R1c (rescue-path audit, closed) and R1g (no nudge after an outside-scope failure) are done, and the multi-line fragment gap closed earlier on 2026-10-17.

**Where.**
- `lib/mcp-registration.js`, `replace` registration: title `Replace (engine-native)` is now `Replace`; the first description line says "a PART of a line or a multi-line span" (it said "a single line", which has been wrong since multi-line fragments landed); the "EXPERIMENTAL / FOR COMPARISON" sentence is replaced by a statement that this is the default edit tool, that `str_replace` is retired (still registered, not extended), and how the bare retry works, including that it is not offered when the text exists outside the scope hint.
- `lib/tool-catalogue.js`, the `replace` entry: the same change. It also said "no mid-line fragment matching ... for a mid-line edit use str_replace instead", which has been wrong since `fragment:true`, so it now describes fragment mode and the retry.

**Behaviour that did not change.** `str_replace` is registered with its old description and is untouched. Schemas, handlers and stats are unchanged. Suite: 37 test files, 0 failing, 5403 checks, same as before; `node --check` clean on both files.

**Live-verified.** After a full restart and a new MCP session the `replace` tool description starts with the new first line (a PART of a line or a multi-line span), says it is the default edit tool that takes over from the retired `str_replace`, explains the bare retry, and contains no EXPERIMENTAL or FOR COMPARISON text. The title is not shown in the tool schema, so only the description was checked.

## No retry nudge after a FOUND OUTSIDE SCOPE failure (TODO R1g) (2026-10-17; live-verified after a restart)

**What changed.** When `old_str` exists in the file but not inside the resolved scope (for example `inFunction:'alpha'` while the text lives in `beta`), the failure still prints the FOUND OUTSIDE SCOPE diagnosis but no longer ends with the "Retry cheaply ... just { filePath, old_str }" line. That advice was wrong for this failure: the text is right and the scope hint is what needs changing, and a bare resend merges the stashed call, which keeps the wrong scope, so following the nudge failed again with the same message.

**Where.** `lib/match-engine.js`, `buildFailResponse` default framing: `diagnoseFailure` already returned `diag`; the nudge line is now `if (!diag.foundOutsideScope) parts.push(retryNudge(tool))`. It applies to every tool that gets the nudge (`replace`, `delete`, `replace-block`, `replace-function-body`).

**Behaviour that did not change.** The failure still returns `matched:false` (so it still stashes; nothing advertises a bare resend any more). Every other failure keeps the nudge exactly as before: not found anywhere, with or without a scope hint, and a near miss inside the scope. `insert` never had a nudge. `str_replace` is retired and untouched (it keeps the same wording).

**Tests.** New `test/match-engine.outside-scope-nudge.test.js`, 20 checks, seen red first (4 failures, one per tool), then green. Suite: 37 test files, 0 failing, 5403 checks (was 36 files, 5383).

**Live-verified (scratch file in Windows TEMP, dry runs).** `replace` with `inFunction:'alpha'` on text that exists only in `beta` shows FOUND OUTSIDE SCOPE (hit at L7 inside beta()) and no retry line. The same call with text that exists nowhere still ends with the retry nudge.

## `replace` supports the cheap retry: bare resend and retry nudge (TODO R1a, R1b) (2026-10-17; live-verified after a restart)

**What changed.** When a `replace` call fails in a way the caller can fix by correcting `old_str`, the refusal now ends with the same retry nudge `str_replace` gives, and the failed call is stashed. The caller can then resend just `{ filePath, old_str: '<corrected>' }`: the stashed `new_str` and flags are merged in. Before this, `replace` had no retry support at all, which was one of the three remaining gaps before it could take over from `str_replace` (the other two are the rescue-path audit R1c and the description reword R1d).

**Where.**
- `lib/match-engine.js`: `RETRY_FIELD_BY_TOOL` gets `replace: 'old_str'`.
- `lib/replace-fragment.js`: new exported `isRetryableRefusal(reason)`. It is true only for `noMatch`, `ambiguous` and `onlyIdentifierGlued`.
- `lib/mcp-registration.js`, `replace` registration: `features.retryOnFail { field: 'old_str' }`. The schema now declares `new_str` as optional (`z.string().optional()`). A guard at the very top of the handler refuses a call with no `new_str` and returns `found:false` with no `matched` key, so a refused bare call stashes nothing. `_fragRefuse` returns `matched:false` plus `retryNudge(curTool)` for the retryable reasons only. Whole-line failures already carried `matched:false` through `buildFailResponse`, so they stash with no further change.

**Behaviour that did not change.** Flag-clash refusals (`fragment:true` with `regex`, `fuzzyWhitespace` or `fuzzyContent`) and out-of-range `occurrence` refusals carry no nudge, because correcting `old_str` cannot fix them. `delete`, `replace-block` and `replace-function-body` are in `RETRY_FIELD_BY_TOOL` but still register no `retryOnFail` (TODO I4). `str_replace` is untouched.

**Tests.** New `test/match-engine.retry-nudge.test.js`, 12 checks: nudge text; the four existing tools unchanged; a source scan that every `retryOnFail` registration has a matching nudge field; `new_str` optional with the guard first and without a `matched:` key; `isRetryableRefusal` against real planner refusals. Suite: 36 test files, 0 failing, 5383 checks (was 35 files, 5371).

**Live-verified (after a full restart, on a scratch file; dry runs except where stated).**
- A whole-line not-found refusal shows the nudge, and a bare `{ filePath, old_str }` resend merges the stashed `new_str` and `dryRun` and matches the right line.
- Fragment not-found, glued-identifier and ambiguous refusals each carry the nudge and stash; a bare resend merged `fragment:true` and `new_str` every time.
- A call with no `new_str` and no pending failure is refused with the text `new_str is required (pass '' to delete the matched text), unless you are retrying a failed call ...`, and a pending failure on another path is not disturbed.
- Flag-clash and out-of-range `occurrence` refusals carry no nudge.
- After a successful commit on the same file, a bare resend is refused (the stale pending failure is swept). A successful dry run sweeps it as well.
- Disk read back after the probes: only the one intended commit had landed.

## `replace` with `fragment:true` now matches multi-line spans (2026-10-16 to 2026-10-17; live-verified after a restart)

**What changed.** A multi-line `old_str` is no longer refused in part-line mode. It may start and end mid-line, and only the matched span is replaced; the text before the first line's match and after the last line's match is untouched. Before this, only a single-line fragment worked, so a span such as the end of one line plus the start of the next had no `replace` equivalent (the gap that mattered most for retiring `str_replace`, which has always matched exact spans).

**Where.**
- `lib/replace-fragment.js`: `MSG_MULTI_LINE` removed. New `matchSpan()` matches a multi-line needle with `findHits` from `lib/edit-match.js` (scope `wholeText`, rows joined with LF) and returns the matchFragment shape plus `endRow`. `spanGlued()` applies the identifier guard at both ends: the character before the first row's match and the character after the last row's match. The planner returns `endRow` on the edit.
- `lib/match-engine.js`: `applyEditSpan` has a multi-row branch (used when `match.endRow` differs from `match.row`). It re-verifies the covered text byte for byte before writing and refuses on drift; it does not relocate, because guessing a new location for text that crosses lines is not safe. Single-row behaviour is unchanged.
- `lib/mcp-registration.js`: the `replace` fragment branch builds the dry-run preview over the whole row range, reports `linesChanged` as new lines minus old rows, and returns `matchEndLine` as the last row. The tool description now says a fragment may span several lines.

**Behaviour that did not change.** `fragment:true` still refuses `regex`, `fuzzyWhitespace` and `fuzzyContent`; ambiguity, `occurrence` (out of range is refused, never clamped) and `guardIdentifier:false` work as for a single line. `str_replace` is untouched.

**Tests.** New `test/replace-fragment.multiline.test.js`, 52 checks. Suite: 35 test files, 0 failing, 5371 checks (was 34 files, 5319).

**Live-verified (after a full restart, on a scratch file).** Dry runs: a two-line span starting and ending mid-line (diff shows only the matched span changed); a span whose first edge is glued to a longer identifier (`count` inside `discount`) is refused; a span whose last edge is glued (`func` inside `function`) is refused; three identical call lines give an ambiguity refusal listing lines 6 and 7 (overlapping spans count separately, as overlapping single-line hits already did); `occurrence:2` picks the second span; `fragment:true` with `regex:true` is refused with the flag-clash text; `guardIdentifier:false` lets the glued span through. Commits: a two-row span replaced by three rows reported `+1 line`, and the revert reported `-1 line`; the file on disk was byte-identical to the original afterwards.

**Not covered.**
- A drifted multi-row span is covered by unit tests only; it cannot be triggered live.
- CRLF multi-line needles were not probed live.
- `matchSpan` lives in `replace-fragment.js`, not `fragment-match.js`, so other tools would have to import it from the `replace` planner. (Fixed 2026-10-17: moved into `lib/fragment-match.js`, TODO R1f, see the entry near the top.)

## Function ranges survive braces in comments, strings, templates and regex literals (2026-10-16)

**Bug.** `inFunction:'matchContent'` on `lib/match-engine.js` resolved the function to its signature line only (394 to 394 instead of 394 to 567). `bodyEndRow` in `lib/tree-sitter-symbols.js` counted every brace in the body, including braces inside comments and strings. `matchContent` has exactly one stray brace, in a comment that quotes the text `function alpha() {`, so the depth never returned to 0, `bodyEndRow` returned -1 and `getSymbolsFromText` turned that into "end row = signature row". Every tool that resolves a function range (`inFunction`, `afterFunction`, `beforeFunction`, `replace-function-body`, `read`, `delete`) inherited the one-line range. A scan of `lib`, `test` and the package root found 9 real functions in this state: `findFunctionInBuffer`, `ChatPanel`, `matchContent`, `matchBlock`, `mcpRegistration`, `checkLines`, `makeRegisterMcpTool`, `bodyEndRow` itself and `getSymbolsFromText`. This is the open-work item "braces inside strings, comments and regex literals are still counted".

**Fix.** New `makeLineMasker()` in `lib/tree-sitter-symbols.js`: a stateful function that returns each line with comment text, string and char literal contents, template literal text and regex literals blanked to spaces (same length, so columns still line up). It carries block comments and multi-line template literals (with nested `${ }` expressions) from row to row, and decides regex versus division from the previous significant character or keyword. `bodyEndRow` now runs its signature scan (parens) and its body scan (braces) on the masked rows, lazily and in order, so only rows up to the closing brace are scanned. Heuristic, not a parser.

**Not changed.**
- `braceEndRow` is untouched (the `U` tests pin it, and `lib/mcp-registration.js` imports it as `_tssBraceEndRow`). The no-body fallback inside `bodyEndRow` and the `registerTool` path still count every brace.
- Strings and regex literals end at the end of the line; a backslash line continuation inside a string is not followed.
- The tree-sitter path (`getSymbolsFromEditor`) takes ranges from the syntax tree and was never affected.

**Tests.** New `test/tree-sitter-symbols.code-mask.test.js`, 25 checks: 13 `M` cases (line and block comments, single, double and escaped quotes, multi-line template with a nested expression, regex literals, division, `//` and `/*` inside strings and regexes, a paren in a signature default), 6 `N` cases that must not change, and 6 `G` cases including the real `matchContent`. 12 failed before the fix (the real-file check reproduced `[393, 393]`). In `test/tree-sitter-symbols.test.js`, `B13` used to pin the old limitation ("} inside a string ends the body early", expected 1) and now expects 2. Suite: 34 test files, 0 failing, 5319 checks (was 33 files, 5294). Rescan after the fix: only brace-less one-line declarations still return -1, which is correct for them.

**Live status.** Live-verified after a restart (2026-10-16): `read` with `inFunction:'matchContent'` on `lib/match-engine.js` returned lines 394 to 567 (174 lines, last line the closing brace); before the fix it returned line 394 only. `inFunction:'bodyEndRow'` on `lib/tree-sitter-symbols.js` returned lines 215 to 247.

## Drift nudge prints the window the caller used, not always the default (2026-10-15)

**Bug.** A failed edit that used `afterLine` or `beforeLine` printed "window (25 lines)" even when the caller passed `hintRadius`. The real window was right all along: `resolveScope` hands the caller's radius to the line, string and symbol resolvers. Only the label was wrong, because `buildFailResponse` gave `diagnose()` the constant `HINT_RADIUS`. Reproduced end to end before the fix with `{afterLine:1, hintRadius:5}` (and 7, 40).

**Fix.** Two small edits in `lib/match-engine.js`. `resolveScope` records the effective radius (`params.hintRadius || HINT_RADIUS`, the same expression the resolvers use) on the scope as `scope.hintRadius`, and `buildFailResponse` passes that to `diagnose()`. It is deliberately NOT added to `scope.hints`, because hints feed `classify()` and the hint names in the fault log. `lib/fail-diagnostics.js` already printed whatever radius it was given and is unchanged.

**Not changed.**
- The retired `str_replace` still prints the constant, on purpose: `lib/mcp-registration.js` (lines 383 and 953 at the time of writing) reproduces the old label.
- The comment on `hintRadius` in `lib/schema.js` still says "+/-25 window" although the windows are one-sided (after: anchor to anchor+radius, before: anchor-radius to anchor). Fixed on 2026-10-16: the comment now describes the one-sided window (comment-only change).

**Tests.** New `test/match-engine.hint-radius-label.test.js`, 8 checks, 3 failing before the fix, all passing after. They also check that the real window honours the radius, that no label is printed for other hints, that a hand-built scope falls back to the default, and that `scope.hints` gains no `hintRadius` key. Suite: 33 test files, 0 failing, 5294 checks (was 32 files, 5286).

**Live status.** Live-verified after a restart (2026-10-15), on a scratch file: `replace` with `dryRun:true`, `afterLine:1`, `hintRadius:5` and an old_str that is not in the file printed "afterLine:1 window (5 lines)"; the same call without `hintRadius` still printed "window (25 lines)".

## autoRescue no longer guesses when occurrence is above 1 (2026-10-15)

**Bug.** `matchContent` runs the combined whitespace + unicode rescue (`recover.js` `profiledMatch`) only when the exact and fuzzy waterfall found nothing. The rescue ignores `occurrence` and reduces its answer to one hit, so `occurrence:K` could never mean "the Kth rescued match". Reproduced in `test/match-engine.rescue-occurrence.test.js` before the fix: with one fuzzy-only candidate, `occurrence:2` (or 9) failed as "has only 1 match" although nothing had matched exactly; with two fuzzy-only candidates, `occurrence:2` failed as `ambiguous` and told the caller to "use occurrence:N", which they had just done.

**Fix.** One condition in `lib/match-engine.js`: the rescue is skipped when `occurrence` is a whole number above 1. The result is a plain `noMatch`, which the existing diagnosis explains. Unchanged: no occurrence and `occurrence:1` still rescue; `autoRescue:false` is unchanged; `0`, `-1` and `1.5` are still refused as out of range; exact matches never reach the rescue (two exact matches with `occurrence:2` still pick the second).

**Tests.** New `test/match-engine.rescue-occurrence.test.js`, 11 checks, 3 failing before the fix, all passing after. Suite: 32 test files, 0 failing, 5286 checks (was 31 files, 5275).

**Not done.** No wording was added saying why the rescue was skipped; what the caller sees is the existing noMatch diagnosis (seen live: it reports the whitespace mismatch and suggests `fuzzyWhitespace:true`). Option (c), a rescue that lists every candidate and honours the occurrence, was not attempted.

**Live status.** Live-verified after a restart (2026-10-15), on a scratch file whose line differed from old_str by indentation only (the curly-quote variant is covered by the unit test): `replace` with `dryRun:true` and `occurrence:2` gave "content not found" with the whitespace-mismatch diagnosis; `occurrence:1` still previewed the rescued match.

## Read pair anchors: out-of-range occurrence refused the way the engine refuses it (2026-10-15)

**Bug.** `read` with `startContent` + `endContent` (or `betweenHint`) falls back to a substring-per-line match when the engine finds no whole-line match. That fallback, `findSubstringInLines`, mishandled `occurrence`. A whole number past the matches came back as plain "start anchor not found", with no count and no line list. `0`, a negative number or a fraction came back as `matched:true` with an undefined `matchLine` and a NaN `matchEndLine`. (The open-work note called this "clamping"; nothing was clamped.)

**Fix.**
- `findSubstringInLines` moved, unchanged, out of the read handler (it was a closure, so it could not be unit tested) into `lib/substring-lines.js`; `lib/mcp-registration.js` requires it.
- It now refuses an occurrence that is not a whole number from 1 to the number of matches, using `occurrenceFail(...)`: the exact result shape `lib/match-engine.js` gives. The read handler already had a branch for it, so the message is: "start anchor: occurrence:K requested but only N matches found (lines ...). Use an occurrence between 1 and N."
- `occurrenceOutOfRange` and `occurrenceFail` are now exported from `lib/match-engine.js`, so there is one definition of "out of range" and no second copy to drift.
- Unchanged and pinned by the test: no occurrence with one match, several matches (still ambiguous), `fromRow`, nothing found (still noMatch, even when an occurrence is given).
- Counting: the failure still counts under `read` `fails.startNotFound`, as before. No new stats key.
- Tests: new `test/substring-lines.test.js`, 18 checks. Seen red first (7 failing against the old logic), then green. Suite: 31 test files, 0 failing, 5275 checks (was 30 files, 5257).
- Side effect: `lib/substring-lines.js` requires `match-engine.js`, so running its test outside Pulsar prints the harmless `[edit-stats] _flushSync failed` line described in the session notes.

**Live status.** Live-verified after a restart (2026-10-15), on a scratch file with three `call foo(` lines: `read` with `startContent`, `endContent` and `occurrence:5` gave "start anchor: occurrence:5 requested but only 3 matches found (lines 4, 6, 8). Use an occurrence between 1 and 3."; `occurrence:2` still read from the second match. The `read` schema declares `occurrence` as an integer with a minimum of 1, so `0` and `1.5` never reach the handler and are covered by the unit test only.

## Out-of-range occurrence: right failure bucket and right wording (2026-10-14)

**Bug.** An `occurrence` past the matches was misfiled and mis-worded. `insert` and `replace-block` counted it under `fails.anchorNotFound`, and `replace-function-body` under `fails.ambiguous` / `fails.ambiguousHint`. For `inFunction`, `afterFunction`, `beforeFunction`, `afterSymbol`, `beforeSymbol`, `afterString` and `beforeString` the message said "Use occurrence:N to disambiguate" (or "use a more unique anchor") although `occurrence` had been passed.

**Fix.**
- Buckets: `scopeErrorIsOutOfRange(error, occurrence)` in `lib/match-engine.js` tells the three tools when a scope error is really an out-of-range request, and they count it under `fails.outOfRange`.
- Wording: `resolveScope` tags an ambiguous error with the occurrence the caller passed, and `buildFailResponse` says "has only N matches (lines ...) but occurrence:K was requested. Nothing was changed -- use an occurrence between 1 and N.", the same wording banner and ifdefBlock already used. With no occurrence the original advice is unchanged.
- The `ambiguityCheck` text no longer says an unscoped duplicate "would target occurrence 1 blindly"; it says match 1 would be a blind pick.
- Occurrence guard: `occurrence` counts occurrences, so it must be a whole number from 1. `0`, negative numbers and fractions such as `1.5` used to slip past `occurrence <= matches` and make `resolveScope` throw `Cannot read properties of undefined (reading 'startRow')` for `inFunction`, `afterFunction`, `beforeFunction`, `afterSymbol`, `beforeSymbol`, `afterString` and `beforeString`. They are now refused and counted under `fails.outOfRange`, with a message that says why: "has N matches (lines ...) but occurrence:K was requested. Nothing was changed -- occurrence must be a whole number between 1 and N (it counts matches from 1)." A whole number past the end keeps the plain "use an occurrence between 1 and N" advice.

**Tests.** `test/match-engine.scope-error-bucket.test.js` (10 checks; its `ifdefBlock` fixture needed `#endif /* FOO */` lines, because the anchor only pairs an `#endif` that names the macro) and `test/match-engine.scope-error-message.test.js` (20 checks, written first and seen failing, including the whole-number guard and its wording). Suite: 30 files, 5257 checks, 0 failing.

**Live status.** Live and probed after a full Pulsar restart (2026-10-14). `replace-function-body` with `inFunction` on a name defined twice and `occurrence:5` says "has only 2 matches (lines 2, 10) but occurrence:5 was requested" and counts one `fails.outOfRange`; with no `occurrence` it still says "Use occurrence:N to disambiguate" and counts one `fails.ambiguousHint`. `insert` and `replace-block` were not probed live; they share the helper and are covered by the unit tests. Probed again after the 2026-10-15 restart (0.24.0 code loaded): `occurrence:5` and the no-occurrence case behave exactly as above. The tool schemas (`occurrence` is an integer, minimum 1) refuse `0` and `1.5` before the engine sees them, so the whole-number wording is covered by the unit test only.

## Docs and comment cleanup: stale lib headers, README and plan statements (2026-10-14)

**What changed.** Comments and docs only, no code. 28 test files, 0 failing, 5224 checks, the same as before.
- **Lib headers.** `lib/edit-match.js`, `lib/replace-all-plan.js`, `lib/sed-plan.js` and `lib/replace-fragment.js` still said they were NOT wired in or that nothing required them. They are wired: `replace-all-plan.js` and `sed-plan.js` require `edit-match.js`, and the `replace-all`, `sed` and `replace` (fragment mode) handlers in `lib/mcp-registration.js` call the planners. The header lines were reworded; `node --check` passes on all four.
- **README.** Removed the Tests sentence that pointed to `test/fixtures/` and `test/golden/`; neither folder exists.
- **Refactor plan.** The Stage 2 status line now says that `test/golden/replace-all-sed.md` no longer exists.
- **Live status.** Comment-only edits, so nothing changes in behaviour; the next full Pulsar restart simply loads them.
## Diagnosis module renamed: `lib/elsewhere-diagnosis.js` is now `lib/outside-scope-diagnosis.js` (2026-10-14)

**What changed.** The file name only. No behaviour changed: 28 test files, 0 failing, 5224 checks, the same before and after. The exported function names (`diagnoseElsewhere`, `formatElsewhereAdvice`) and the `elsewhere` field on the `diagnose()` result were deliberately left alone, so no caller and no message text changed.
- **Why.** The old name did not say what the module does. It reports text that IS in the file (ignoring whitespace) but OUTSIDE the scope the edit was limited to, as a failure reason, never as an edit. The new name says that.
- **Files.** `lib/elsewhere-diagnosis.js` -> `lib/outside-scope-diagnosis.js`; `test/elsewhere-diagnosis.test.js` -> `test/outside-scope-diagnosis.test.js` (38 checks, unchanged).
- **References updated.** The `require` in `lib/fail-diagnostics.js` (line 43) and the comment on its `elsewhere` result field (line 411); the header of the lib file; the four references inside the test file; the copy list in `test/fail-diagnostics.test.js` (line 522). No reference was left in `lib/`, `test/` or TEMP.
- **Not live until a full Pulsar restart.** `lib/*.js` is not hot-reloaded and the old file name no longer exists on disk, so the running server keeps its already-loaded copy until the restart. Verified on disk only (`node --check` on both lib files, `node test/run-all.js`); the live probe is still to do.
- **History.** Entries below this one still use the old name; they describe work done under it.

## Test suite reorganised: tests named after the lib module they cover, scratch moved aside, `npm test` added (2026-10-13)

**What changed.** No behaviour changed. Only files under `test/`, header comments in eight `lib/` files, README.md, the refactor plan and one `package.json` script were touched; the check total is unchanged (5224 checks, 0 failing, before and after).
- **Names.** Every test is named after the `lib` module it covers: `<module>.test.js`, or `<module>.<topic>.test.js` when a module has several, so same-module tests sort together. The session and stage prefixes (`s1_`, `s3_`, `s4_`, `s4b_`, `s4d_`) are gone. Tests that cover one module were NOT merged into one file: each is a standalone script with its own counters and exit handling, and merging them would risk silently losing checks for no gain.
- **Runner.** New `test/run-all.js` runs every `test/*.test.js` in its own node process, prints one PASS/FAIL line per file and exits 1 on any failure; `npm test` runs it, and `node test/run-all.js <name-filter>` runs a subset. A file passes only if it exits 0, prints no FAIL line and reports no failed checks. Checked against a throwaway folder with a passing file, a failed-count file, a FAIL-line file, a crashing file and an exit-1 file.
- **Fixtures.** Seven tiny files that were named `*_test.js` but assert nothing (the live edit tools were pointed at them) moved to `test/fixtures/` with neutral names, together with the three `.c` fixtures. `golden_replace_all_sed.md` moved to `test/golden/replace-all-sed.md`. Earlier "all test files pass" counts that included those fixtures overstated the number of real tests: 28 real test files remain.
- **Scratch.** Moved to `test/_delete_me/` for deletion by hand: `_audit_bumps_0930.js`, `_audit_ctxfail_0930.js`, `_b84_probe_scratch.js`, `_burst_probe.js`, `_rename_probe.js`, `_verify_rename_1008_scratch.js`. The older `test/_to_delete_2026-10-06/` folder (the two stray `test_s4e_section*.js` files that used to sit in `lib/`, and the s4e drafts) is also for deletion. `s4_engine_probe.js` was kept: it asserts and passes, so it became `match-engine.fail-response.test.js`.
- **Headers and references.** Stage and session labels removed from the test headers; the two `str-replace-*` tests no longer say "scratch, deleted after" (they test live modules); every `Run:` line and `*_PATH` note names the new file; the test references in the header comments of `lib/edit-match.js`, `fail-diagnostics.js`, `fragment-match.js`, `identifier-boundary.js`, `replace-all-plan.js`, `sed-plan.js`, `str-replace-fragment.js` and `str-replace-preview.js`, in README.md, in the refactor plan and in `test/golden/replace-all-sed.md` point at the new names. Entries BELOW this one still use the old names, as written at the time; use the map here.

**Old name to new name.**

| Old | New |
|---|---|
| `tree_sitter_symbols_test.js` | `tree-sitter-symbols.test.js` |
| `symbols_short_names_test.js` | `tree-sitter-symbols.short-names.test.js` |
| `s4_diagnostics_test.js` | `fail-diagnostics.test.js` |
| `fail_diagnostics_comment_test.js` | `fail-diagnostics.comment.test.js` |
| `comment_led_diagnosis_test.js` | `fail-diagnostics.comment-led.test.js` |
| `no_row_similarity_test.js` | `fail-diagnostics.no-row.test.js` |
| `match_content_comment_test.js` | `match-engine.match-content-comment.test.js` |
| `match_content_scope_test.js` | `match-engine.match-content-scope.test.js` |
| `s1_occurrence_test.js` | `match-engine.occurrence.test.js` |
| `replace_wholeline_crlf_bom_test.js` | `match-engine.crlf-bom.test.js` |
| `s4d_replace_preview_test.js` | `match-engine.preview.test.js` |
| `apply_edit_b39_b40_verify.js` | `match-engine.apply-edit.test.js` |
| `s4_engine_probe.js` | `match-engine.fail-response.test.js` |
| `replace_fragment_plan_test.js` | `replace-fragment.plan.test.js` |
| `replace_fragment_test.js` | `replace-fragment.pieces.test.js` |
| `s4b_fragment_match_test.js` | `fragment-match.test.js` |
| `s3_identifier_boundary_test.js` | `identifier-boundary.test.js` |
| `comment_diagnosis_test.js` | `comment-diagnosis.test.js` |
| `elsewhere_diagnosis_test.js` | `elsewhere-diagnosis.test.js` |
| `recover_optout_test.js` | `recover.test.js` |
| `edit_match_test.js` | `edit-match.test.js` |
| `replace_all_plan_test.js` | `replace-all-plan.test.js` |
| `sed_plan_test.js` | `sed-plan.test.js` |
| `string_utils_replace_test.js` | `string-utils.replace.test.js` |
| `test_stats_no_double_count.js` | `edit-stats.no-double-count.test.js` |
| `str_replace_fragment_test.js` | `str-replace-fragment.test.js` |
| `str_replace_preview_test.js` | `str-replace-preview.test.js` |
| `insert_regex_wiring_test.js` | `mcp-registration.insert-regex.test.js` |
| `b84_verify_test.js` | `fixtures/lint-race.js` |
| `lintrace_verify_test.js` | `fixtures/lint-unused-var.js` |
| `delete_infunction_dup_test.js` | `fixtures/delete-in-function-duplicate.js` |
| `replaceblock_verify_test.js` | `fixtures/replace-block.js` |
| `resendless_commit_test.js` | `fixtures/insert-resendless-commit.js` |
| `rfb_port_verify_test.js` / `.c` | `fixtures/replace-function-body.js` / `.c` |
| `t3_delete_block_verify_test.js` | `fixtures/delete-block.js` |
| `s1_structural_probe.c` | `fixtures/structural-anchors-probe.c` |
| `structural_anchor_test.c` | `fixtures/structural-anchors.c` |
| `golden_replace_all_sed.md` | `golden/replace-all-sed.md` |

**KNOWN, NOT FIXED / NOT VERIFIED.**
- About a dozen `lib` modules have no node test (several need Pulsar's `atom`): `lint-helpers`, `mcp-ignore`, `naming-checker`, `search-engine`, `struct-check`, `style-checker`, `tool-framework`, `read-response`, `edit-response` and others.
- The third-party reference trees under `test/` (`opencode-dev`, `_aider_src`, `_cline_src`) are kept in the development tree only and are not meant to be committed.
- The fixture renames were matched by content; nothing in the code refers to them by path.

## Engine failure messages tightened: comment-led diagnosis, no percentage without a located row, one-letter function names (2026-10-12; live-verified after a restart)

**What changed.** Three behaviour fixes and two tidy-ups, all on the failure side of the shared engine; none changes what is committed.
- **Comment mismatch no longer contradicts itself (`lib/fail-diagnostics.js`).** When COMMENT MISMATCH is the lead diagnosis (a comment issue exists, the text is not exact outside the scope and not found elsewhere ignoring whitespace), the generic `Similarity: N%` line and the `NOT FOUND ANYWHERE` block are replaced by "The code on the line(s) flagged under COMMENT MISMATCH matches the buffer; only the trailing comment differs." and "Fix the trailing comment(s) shown under COMMENT MISMATCH and retry; re-read the target area only if it still fails." (plus the `Hint used:` line when a hint was active). The claim is limited to the flagged lines on purpose, because the rest of `old_str` can still differ. FOUND OUTSIDE SCOPE and FOUND ELSEWHERE keep priority; with an AMBIGUOUS elsewhere match the comment-led wording is not used.
- **No percentage when there is no plausible row (PJ chose "option 1", precision edits).** The percentage is ONE Levenshtein call on ONE needle-sized slice. `closestArea` picks the slice by word overlap over the diagnosis window (the scoped region, or the whole file when unscoped); with no plausible row it used to fall back to the first rows of the window, so the number described unrelated text. Now, with no plausible row and no located diagnosis (whitespace, encoding, partial match), the line reads "No similar location found in the search window: no line shares a distinctive word with old_str. Verify scope hints and re-read the target area." and no percentage is printed. A plausible row (row 0 included) keeps `Closest area found` and `Similarity: N%`. `similarity` and `similarityTier` stay on the result object.
- **One-letter function names (`lib/tree-sitter-symbols.js`).** `getSymbolsFromText` dropped every name shorter than two characters, so `inFunction:'g'` on `function g()` failed with "No function/symbol-like patterns". The filter exists because the regex also matches bare `const a = 1` and `let i = 0`. A short name is now allowed for an explicit `function x` or `class X`, and for a `const`/`let`/`var` only when the line is visibly a function or arrow expression. C files keep the old rule.
- **Step 2c (dead code, no behaviour change).** The `salvagedComment` variable, the `autoStripComment` transform push and the `salvagedComment` result field are gone from `matchContent` in `lib/match-engine.js`; nothing outside the engine read them.
- **Step 2d (comments only).** The `matchContent` doc comment now describes the waterfall as it is: the rescue stays inside the scope, never strips a needle's extra trailing comment, and a partial, outside-scope or comment-only match returns noMatch and is explained by `diagnose()`.

**Tests added or updated.** `test/symbols_short_names_test.js` 16 checks (8 of 8 mutants killed); `test/comment_led_diagnosis_test.js` 29 (9 of 10; the survivor, dropping `!_exactOnlyOutside`, is equivalent because exact-only-outside implies the scan total is above zero); `test/no_row_similarity_test.js` 14 (8 of 8). Four older assertions that pinned `Similarity:` or "Low match" for no-row cases were updated: `W3c` in `elsewhere_diagnosis_test.js`, two in `s4_diagnostics_test.js` (the 249-character test now has a second token so a row is found and its point, a rounded 100% is neither exact nor drift, is kept) and `C9b`. All 32 `test/*_test.js` files exit 0 with no FAIL lines.

**Live-verified (one full restart, REPLACE dry runs on a scratch file).** The comment-led refusal (no `Similarity:`, no `NOT FOUND ANYWHERE`); `inFunction:'g'` matches at line 7; a needle with no distinctive word gets the "No similar location" line and no percentage; a typo on a real line still shows `Closest area found` and `Similarity: 53%`. The stats panel afterwards showed `replace` fails as `noMatch` and `comment` only, with no new keys.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- A needle whose only distinctive token is the typo itself (one long identifier with one wrong character) shares no word with any line and now gets the "No similar location" line; the old output for that case was only right by accident of the first-row fallback.
- `NOT FOUND ANYWHERE` is still printed after the "No similar location" line. That is true there, since the full scan found nothing.
- `lib/elsewhere-diagnosis.js` still has its original name (PJ called it a dumb name; the rename is not done).
- README and the package version line (0.23.0) are not updated; whether this and the work below earn a bump is PJ's call.

## Engine stops committing guesses: a comment mismatch and a partial match are now failures with exact advice (2026-10-11; live-verified after restarts)

**Decision (PJ, 2026-10-11).** `str_replace` is retired and is not touched or ported; every feature worth keeping goes into the engine (`match-engine.js`, `fail-diagnostics.js`, `recover.js`, `edit-stats.js`) so the tools can become thin shims. The partial-match commit is dumped (a partial match becomes a failure with a diagnosis), and the trailing-comment auto-strip becomes a failure that names the lines to fix. Whitespace and unicode auto-rescue stay.

**What changed.**
- **Step 1: comment mismatch as a failure reason.** `lib/fail-diagnostics.js` builds on `lib/comment-diagnosis.js` (kinds extra, missing and different, on any needle line) and adds a COMMENT MISMATCH section with one "It should read: ..." line per issue; it suppresses the generic PARTIAL MATCH guess when comment issues exist. The engine maps it to the stat key `comment` (`fails.comment`); `lib/edit-stats.js` gained `comment: 0` in the seven `fails` blocks that carry `partialMatch` and in `SHARED_DIAG_KEYS`.
- **Step 2a: the engine no longer strips an extra trailing comment.** `profiledMatch` in `lib/recover.js` takes `opts.stripComment` (default true, so every other caller is identical) and `matchContent` passes `false`. The old rescue only ever fired for an extra comment on the needle's LAST line with enough text left over; those needles used to commit silently and now fail with the advice.
- **Step 2b: stage 2 of `matchContent` removed.** The partial-match rescue differed from stage 1 only for a target OUTSIDE a narrowed scope, and it committed there silently, including exact text that existed only outside the scope. Both cases are now noMatch.
- **Where-is-it advice (`lib/elsewhere-diagnosis.js` wired into `diagnose()`).** For a narrowed-scope edit whose text exists elsewhere ignoring whitespace, the caller now gets FOUND ELSEWHERE with the lines, the whitespace differences and the fix, instead of "NOT FOUND ANYWHERE" and a misleading low percentage. An ambiguous match says so. Stats keys are unchanged.
- **`replace` refusals counted.** The flag-clash and multi-line refusals of `fragment:true` now also bump `fails.noMatch` (`statKeys` in `lib/replace-fragment.js`), so the eight golden refusals read as eight fails, not four. Messages and the consecutive-failure rule are unchanged.
- **`inFunction` scope on functions with destructured parameters.** `braceEndRow` returned the signature row for `function f({ a, b }) {`, so `inFunction`, `afterFunction` and `beforeFunction` collapsed to one line for every such function (at least seven in `match-engine.js`); that is what let the old rescue commit out of scope. The new `bodyEndRow` in `lib/tree-sitter-symbols.js` finds the body brace at paren depth 0 and counts braces from there. `braceEndRow` is unchanged because the `registerTool` caller needs the old behaviour. `diagnoseFailure` now reads lines 1041 to 1095 live (it was 1041 to 1041).
- **Stats panel.** `lib/pulsar-edit-mcp-server.js` now draws `regex`, `fragmentCommits` and `fragmentFails` for `replace` (three rows after the `fuzzyContent` row).

**Tests added.** `fail_diagnostics_comment_test.js` 39 checks (12 of 12 mutants killed), `recover_optout_test.js` 18 (7 of 8; the survivor is equivalent), `match_content_comment_test.js` 13 (6 of 6), `match_content_scope_test.js` 22 (6 of 6), `elsewhere_diagnosis_test.js` 38 (24 of 27; the three survivors are equivalent by construction), `tree_sitter_symbols_test.js` 29 (16 of 16); the `replace_fragment_plan_test.js` pins were updated (114 checks, 17 of 17). `s4_diagnostics_test.js` (88) copies the new dependencies in its negative controls.

**Live-verified (after restarts).** Five `replace` flag-clash and multi-line dry runs gave the golden texts and `fails.noMatch:5`; `delete` dry runs gave the COMMENT MISMATCH section for missing, extra and different comments and `comment:3`; the `inFunction` read returned 1041 to 1095; on REPLACE dry runs the extra-comment case is refused with the advice (no `[autoStripComment]` commit), exact text outside the scope is refused with FOUND OUTSIDE SCOPE (it used to commit there), the whitespace-different case is refused with FOUND ELSEWHERE, and a plain indentation drift still dry-runs as a `fuzzyWhitespace` match.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- `matchBlock` and `matchContent` still get one-line `inFunction` ranges, because their bodies contain braces in strings and comments; a string- and comment-aware counter is not written.
- The new stats panel rows were edited on 2026-10-11 and a live look at them is not recorded. A `hintsFailed` row is not shown, and `dryRuns` did not match the number of probes run.
- `str_replace` keeps its own inline partial-match and comment-strip code, untouched on purpose.
- Who wrote `lib/comment-diagnosis.js` and its test (timestamped 2026-10-11 10:00) was never confirmed.
- The fault-log `reason` names differ from the stats keys for the same failure (cause not investigated).

## Shared span pathway: Stages 4 and 5, `replace-all` and `sed` now run on pure planners (2026-10-10 to 2026-10-11; live-verified after restarts)

**What changed.** Both handlers keep their scope resolution, response text, dry-run previews, buffer writes and stats; only matching and planning moved into pure, unit-tested modules.
- **Stage 4, `replace-all`.** `replace-all` now runs on `lib/replace-all-plan.js` (Stage 4a built it, Stage 4b wired the handler). Live-verified 2026-10-10: dry runs (7 occurrences with locations, case-sensitive 6, `^foo` no matches, a `foo\nbar` regex with an empty location list, `(` giving the golden invalid-regex error) and four commits read back from disk (plain, named group, `$<length>`, a CRLF file keeping its CRs).
- **Stage 5, `sed`.** `lib/sed-plan.js` (`planSed`, `parseSed`) replaced the handler's inline parse-and-execute section; `lib/mcp-registration.js` went from 7670 to 7607 lines. The handler builds all failure text from the planner's reason: `badExpression`, `badAddress` (no counter bump, as before), `badSubstitution`, `badRange`, `rangeEndNotFound`, `emptyPattern` and `noMatch`. Live-verified 2026-10-11: 19 dry runs on the golden fixture and five commits read back from disk.
- **Deliberate behaviour changes** (all recorded in `test/golden_replace_all_sed.md`): `replace-all` refuses an empty query (it used to insert the replacement between every character) and counts it as a noMatch miss; `sed` refuses an empty substitution pattern, `s//X/` and `/a/s//X/` (it used to insert at the start of every row, and real sed reuses the last regex), with the text "Empty substitution pattern in sed expression: <expr> - nothing changed. An empty pattern is not supported (real sed would reuse the last regex)." Everything else is preserved on purpose: case defaults, the scope-wide `N` counter, reverse-ordered delete previews, only the first range deleted, and the per-line trimmed `replace-all` location list.

**Tests added.** `replace_all_plan_test.js` 452 checks (20 of 20 mutants killed); `sed_plan_test.js` 3968 checks (24 of 24), of which 3936 are differential cases against a verbatim copy of the old handler logic.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- The `replace_all` and `sed` stats rows were never read after the live checks. That the empty-query and empty-pattern refusals count as noMatch misses rests on code reading, and the "bad address reported before empty pattern" order rests on a unit test, not a live probe.
- The `replace-across-files` confirm path, which shares the named-group fix, has never been run live.
- The `replace-all` and `sed` handlers are inline closures that need `atom`, so they are covered by live golden replays rather than node tests.

## Shared span pathway: Stages 2 and 3 added, and the named-group replacement bug fixed (2026-10-09 to 2026-10-10; the bug fix live-verified after a restart, Stages 2 and 3 are tests and a pure module only)

**What changed.** Three things, in the order they were done.
- **Stage 2 (tests only, no code change).** `replace-all` and `sed` keep their logic inline in `lib/mcp-registration.js`, which requires `atom`, so plain `node` cannot load their handlers. Only `applyReplacement` and `escapeRegex` in `lib/string-utils.js` are shared and pure. So `test/string_utils_replace_test.js` pins those two (29 checks, 13 of 13 mutants killed) and `test/golden_replace_all_sed.md` records the handlers' behaviour, captured LIVE on scratch files: the fixtures, every probed call with its exact output, and a 7-item list of behaviours to preserve or change on purpose in Stages 4 and 5. A driver harness with a fake `atom`, and extracting pure `sedPlan` / `replaceAllPlan` cores, were weighed and left for Stages 4 and 5.
- **Stage 3 (pure module, not wired).** New `lib/edit-match.js` exports `findHits`, `planEdit` and `expandHit`. Nothing requires it, so no tool behaves differently. It was written on 2026-10-09 as `regex-match.js`, then renamed and reworked Edit-style on 2026-10-10 (modelled on Claude Code's Edit tool): `oldString` matches exactly (literal, case-sensitive) unless `regex:true` or `caseSensitive:false`; it must match once or the plan refuses as `ambiguous`; `replaceAll:true` accepts every hit; `occurrence:N` picks the Nth hit (an extension, the live tools already have it). Refusals come back as `{ ok:false, reason }` with no message text, and an invalid regex is returned as `invalidRegex`, not thrown. A hit is a span with both rows because `replace-all`'s regex crosses lines; the scope is `'wholeText'` (replace-all) or `'perLine'` (sed). Hits come from `RegExp#exec`, so the slot bug below cannot happen in it. Test: `test/edit_match_test.js`, 60 checks passing, including the PARITY block that ties it to the golden file's live numbers.
- **The bug (fixed, live-verified).** `replace-all`, `sed` (both branches) and `replace-across-files` (confirm path) read the `String#replace` callback arguments by fixed position from the end. With a NAMED group the callback gets an extra groups object, so the offset slot held the whole string: `` $` `` came out empty and `$'` was the whole text (the whole file in `replace-all`, the whole line in `sed`). Found while fixing it: with NO named group the groups slot held the whole text, so `$<length>` gave the text length (a test file became `const [32] = 1;`) and `$<0>` its first character. A new pure helper, `unpackReplaceArgs` in `lib/string-utils.js`, detects the trailing groups object first. It replaces the six-line slot-reading block at exactly four sites in `lib/mcp-registration.js` (about L3731, L4743, L5047 and L5055; the import is at L13). A search of `lib/*.js` for the old slot reads now finds none.

**Behaviour change.** Only this, and only for regexes with capture groups: with a named group, `` $` `` and `$'` now give the text before and after the match; `$<name>` in a pattern with no named group now gives empty. Everything else is meant to be identical.

**Tests added.** `test/string_utils_replace_test.js` grew to 44 checks. U1-U10 feed REAL `String#replace` callbacks through the helper (no groups, numbered, a group that did not take part, named, numbered plus named, plain `arguments` objects, a null last argument); E1-E5 are end-to-end cases including the `$<length>` and `$<0>` regressions. Mutation-checked: 20 of 20 mutants killed (13 for the older helpers plus 7 for `unpackReplaceArgs`; throwaway harness in the Windows TEMP folder, the real files were never written). Every suite that prints a summary line passed after the edits.

**Live-verified (one full restart).** On scratch files: the `sed` dry run `s/(?<w>foo)/[$`|$<w>|$']/` previews `const [const |foo| = 2;] = 2;` (before: `const [|foo|const foo = 2;] = 2;`); a `replace-all` commit with a named group read back from disk exactly as expected (exact string comparison, LF endings); `replace-all` of `(foo)` with `[$<length>]` read back `const [] = 1;` (before: `const [32] = 1;`).

**Pinned in the golden file and deliberately NOT changed.** `replace-all` is case-insensitive by default and matches over the whole text with no `m` flag, so `^` anchors to the file start; `$&` is expanded even with `regex:false`; `$$` stays literal, `$0` is dropped and `$10` reads both digits (all unit tested); `sed`'s `N` flag counts across the whole scope, not per line; `sed` cannot take an escaped separator (`s/a\/b/c/` fails to parse); `replace-all` throws on an invalid regex while `sed` returns text; `replace-all`'s dry-run location list is per line and trimmed, so it can disagree with the match count.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- The `replace-across-files` confirm path (one of the four fixed sites) has never been run live, before or after the fix. It makes the same helper call as `replace-all`.
- `sed` was verified through a dry run only, not a committed edit.
- The header of `lib/edit-match.js` still describes the named-group slot bug in the present tense (about L40-43); it is stale since this fix.
- The reworked matcher test (`edit_match_test.js`) was not mutation-checked after the rework; the first version of the matcher (30 of 30 killed) was.
- Stage 3 is not wired: no tool uses `lib/edit-match.js`. Stages 4 and 5 (moving `replace-all` and `sed` onto one pathway) have not started, and `applyEditAll`'s hit shape was not read. `replace` with `regex:true` on a fragment pattern still replaces the whole line with no warning (plan item, untouched).
- `wholeText` joins rows with `\n`. Rows from `buffer.getLines()` carry no CRs, while the live `replace-all` runs on text that keeps them, so a `\r\n` pattern behaves differently on CRLF files. A Stage 4 adapter concern.
- README not updated. The package version line still says 0.23.0; whether this earns a bump is PJ's call.
- Backups of the pre-fix `mcp-registration.js` and `string-utils.js` are in `session/backup-2026-10-10-named-group-fix/`.
## `replace` fragment branch extracted into a pure planner, `lib/replace-fragment.js` (Stage 1 of the shared span pathway plan; 2026-10-09, live-verified after three restarts)

**What changed.** New `lib/replace-fragment.js` (pure: no Pulsar objects, no I/O) exports `planFragmentReplace` and `describeApplyError`. The `replace` handler's fragment branch (`lib/mcp-registration.js`, about L2869-2923) no longer matches, builds refusal text or checks drift itself. It makes ONE `planFragmentReplace` call and then:
- on a refusal: increments the consecutive-failure counter when the plan's `consecBump` is true, bumps the plan's `statKeys` (apart from `fragmentFails`, which the unchanged `_fragRefuse` helper bumps together with `hintsFailed.*` and the fault-log write) and returns the plan's message;
- on success: reads the span and the tags (`fragment`, plus `guardedOut:N`) from the plan, then does the dry-run preview, the `applyEditSpan` write, the lint/style/struct/nudge suffixes and the success stat bumps exactly as before; a write error goes through `describeApplyError`.

The planner keeps the old order: flag clash (`regex`/`fuzzyWhitespace`/`fuzzyContent`), multi-line `old_str` (LF or CR), the matcher, then, on a commit only (`liveLines: buffer.getLines()` is passed; a dry run omits it), the drift pre-check. The handler's now-dead `matchFragment` import was removed.

**Behaviour is meant to be unchanged.** Same refusal texts, reasons and stat keys, same consecutive-failure rule:
- `fragmentUnsupportedFlag`, `fragmentMultiLine`, `fragmentDrift`: `fragmentFails` only, no consecutive-failure bump.
- `ambiguous`: `fails.anchorAmbiguous` + `fragmentFails`, no consecutive-failure bump.
- `noMatch`, `invalidInput` (empty needle), `onlyIdentifierGlued`, `occurrenceOutOfRange`: `fails.noMatch` + `fragmentFails`, consecutive-failure bump.
- write error (`applyEditSpan` returns an error): `fails.noMatch` + `fragmentFails`, not fault-logged, no bump.
- every refusal also bumps `hintsFailed.<hint>` for each hint the call passed (still done by `_fragRefuse`).

**Test added (plain `node`, no Pulsar).** `test/replace_fragment_plan_test.js`, 114 checks: pins the golden refusal messages (A-F captured live, G and H from source), the stat keys, the 10-line cap on the ambiguity list, the scope window, the guard default (only an explicit `false` turns it off), refusal ordering, `new_str` carried verbatim (`$&`, `$1`, tab, newline, empty), that the input lines are never mutated, and parity with `matchFragment`. Mutation-checked: 17 of 17 mutants killed (throwaway harness in the Windows TEMP folder; the real files were never written). Writing it exposed two test defects, both fixed: an assertion that threw instead of failing when a mutant turned a refusal into a success, and a wrong guess that `process.exit()` was truncating piped output (the real cause was the throw; the test now sets `process.exitCode`).

**Live-verified (three full restarts: flag clash + multi-line first, then all matcher refusals, then drift + success path + write error together).** After each restart, on a scratch file: the eight refusals (flag clash with each of the three flags, multi-line, ambiguous, every hit glued, occurrence out of range, not found) and the dry-run preview were byte-identical to the golden strings; the last eight fault-log records were those refusals in order; the stats read `fragmentFails` 8 with `fails` `anchorAmbiguous` 1 and `noMatch` 3 and nothing else; real commits (a plain edit, `occurrence:2` skipping a glued hit with the response tag `guardedOut:1`, a mid-identifier edit with `guardIdentifier:false`, and a fragment edit whose `new_str` spans two lines, response `line 2, +1 line`) were read back from disk and reverted, leaving the file byte-identical.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- The consecutive-failure counter is not observable from the fragment path (`_fragRefuse` returns no `consecFailures` or suggestion text). The rule rests on `consecBump`, pinned by the planner test and read in the handler code; it was not checked live.
- `fragmentDrift` and the `applyEditSpan` error path cannot be triggered live; they are covered by the planner test and code read-back only. The plan takes `liveLines` in the same call as the lines it matches, so a drift refusal is probably unreachable in practice (as before).
- The `onAmbiguous` option sketched in the plan was NOT added: the planner only refuses. It belongs with Stage 3, when an `'all'` policy exists.
- `_fragHintBump` still duplicates the whole-line `hintsSucceeded`/`hintsFailed` blocks (plan item 1(c) not done).
- Flag-clash and multi-line refusals still bump no `fails.*` key, so eight refusals read as four fails in the headline.
- `replace` counts `fuzzyWhitespace` but not `regex` or `fuzzyContent` in `hintsUsed` (pre-existing; those bumps sit above the fragment branch).
- `applyEditAll` and `commitFragmentEdit` still have no callers (pre-existing lint warnings).
- README not updated. The package version line still says 0.23.0; whether this and the fragment work earn a bump is PJ's call.
## `replace` gains opt-in part-line mode (`fragment:true`); two unit test files added and mutation-checked (2026-10-08, live-verified after restarts)

**Decision (PJ, 2026-10-08).** The 2026-09-27 ruling in `## B32 closed` (replace stays whole-line permanently, part-line matching rejected) is SUPERSEDED. PJ asked for fragment matching in the shared engine for `replace` ("one of the few things not ported"). It is opt-in: without `fragment:true` `replace` is unchanged and whole-line. `str_replace` is untouched. The older entries below still describe `replace` as whole-line only; they are history, not edited.

**What was built (`lib/mcp-registration.js`, fragment branch ~L2850-2924, unless noted).**
- `fragment:true` and `guardIdentifier` (default true) in the `replace` schema, handler and description. The branch sits before the whole-line `matchContentEngine` call. It runs `matchFragment` (`lib/fragment-match.js`) over the resolved scope rows and writes only the matched span with `applyEditSpan` (`lib/match-engine.js`). `applyEditSpan` relocates to the first other occurrence if the span drifted, so the branch pre-checks the live span and refuses on drift instead.
- Refusals, all "Nothing was written", fault-logged and counted: fragment combined with `regex`/`fuzzyWhitespace`/`fuzzyContent`; a multi-line `old_str`; ambiguous (the message lists the first 10 lines, then "... and N more"); every hit glued to a longer identifier (`count` inside `discount`, escape hatch `guardIdentifier:false`); `occurrence` out of range (refused, never clamped); drift; an `applyEditSpan` error.
- Stats (`lib/edit-stats.js`): `fragmentCommits` and `fragmentFails` added to the `replace` counter block and to its TOOL_REGISTRY extras. Successful commits also bump `hits` and `hintsSucceeded.*`; refusals bump `fragmentFails` and `hintsFailed.*`. Ambiguous refusals bump `fails.anchorAmbiguous` (`replace`'s own schema name: the first version bumped `fails.ambiguous`, which `bump()` silently dropped).
- Parity with `str_replace`: struct-balance suffix and `successNudge` on BOTH the fragment and whole-line paths of `replace` (helper `_replNudge`), plus `features.styleCheck`.

**Live-verified (after full restarts).** Dry runs and commits on `package.json` (an em dash on the line survived, edit reverted); ambiguous, `occurrence:2`, out-of-range, regex clash, multi-line and identifier guard on and off; the struct warning on both paths; `successNudge` on both paths; on a 320-hit scratch file the ambiguous refusal listed 10 lines then "... and 310 more" and the stats read `fails.anchorAmbiguous` 1, `fragmentFails` 1.

**Tests added (both run with plain `node`, no Pulsar).**
- `test/replace_fragment_test.js`, 47 checks: drives `matchFragment` and `applyEditSpan` the way the fragment branch does (match, live-span drift pre-check, span edit) on a fake buffer. Covers an em dash line, an astral character (UTF-16 columns), a trailing CR, a BOM, a scope window across rows, ambiguity with 1-based rows, `occurrence` 0/-1/1.5/out of range, two hits on a line, literal `new_str` (`$&`, `$1`, backslash, tab), empty `new_str`, the identifier guard, overlapping hits, the drift guard and a split/join negative control. Mutation check: 6 of 6 injected breaks caught (drift pre-check dropped, occurrence clamped, replace-all, scope window ignored, guard always off, span end off by one). The span-end break is caught only by one check, because `applyEditSpan`'s own drift fallback hides most wrong columns.
- `test/replace_wholeline_crlf_bom_test.js`, 22 checks: pins how the whole-line engine (`matchContent`, `applyEdit`) treats a BOM, a trailing CR and CRLF, as probed on 2026-10-08. Strict matching treats them as real characters (mismatch is a `noMatch`); the default auto-rescue matches across them but is always flagged with a transform; `fuzzyContent` handles the BOM case; `applyEdit` writes `new_str` verbatim, so a CR or BOM on the replaced row survives only if `new_str` carries it; two identical CR rows are ambiguous without `occurrence`. Mutation check against a COPY of `lib/`: 8 of 8 injected engine breaks caught. This closes the open "CRLF/BOM regression test" item for the whole-line path.
- Generic matcher and `applyEditSpan` cases were already in `test/s4b_fragment_match_test.js`.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- Neither new test calls the `replace` handler (it needs Pulsar). Untested: refusal message text, `bump()` keys, fault logging, the struct and nudge suffixes, the dry-run preview, a `new_str` containing a newline. Covering them means extracting the fragment branch into a pure module (like `lib/str-replace-fragment.js`), a refactor not started.
- The fake buffer in the CRLF/BOM test does not normalise line endings the way Pulsar's `setTextInRange` does, so what Pulsar writes for a `new_str` containing CRLF is untested, and the test does not show whether Pulsar's buffer ever holds a BOM or CRs.
- The flag-clash and multi-line refusals bump `fragmentFails` but no `fails.*` key.
- `_fragHintBump` duplicates the whole-line `hintsSucceeded`/`hintsFailed` blocks.
- Fragment mode is a single-line plain literal: no regex, no fuzzy, no auto-rescue. The older footgun is unchanged: `replace` with `regex:true` on a fragment pattern matches, then replaces the WHOLE line, with no warning.
- Whole-line `replace` drops a CR or BOM on the replaced row unless `new_str` includes it (pinned by the new test); whether that deserves a warning is undecided.
- Still different from `str_replace`: `retryOnFail` (blocked on the `_sameFile` relative-path fix), the auto-rescue cascade (not fully audited), the `occurrence` default.
- A failing `replace` dry run counts as a fault but is not tallied in the `dryRuns` counter.
- README and the plan were not updated for this work.

## B84 closed: edit tools wait for their own lint pass, files with no open tab are linted, and the fix needs a patched linter-bundle (2026-10-04 to 2026-10-06, live-verified)

**Symptom.** The lint suffix on an edit response showed the PREVIOUS edit's state (a fix still reported the error it had just removed), and a file edited with no open tab got no lint at all.

**Root causes.** (1) The change-driven lint pass is debounced and not awaitable, and linter-bundle's MessageRegistry applies results on a further 100ms trailing debounce; `GetLinterMessages` reads `registryMessages.messages`, which is only assigned when that debounce fires. (2) The forced-lint step in `lint-helpers.js` never ran at all: linter-bundle keeps `instance` module-private, so `mainModule.registryLinters` and `registryEditors` were always undefined and the old gate never opened (a debug log showed `hasEditorLinter:false, hasLint:false`). (3) With no open tab `ctx.editor` is null (write tools work on a bare TextBuffer from `bufferForPath()`), and `lintSnapshot` returned early on `!editor`.

**Fix in this repo.** `lib/lint-helpers.js`: `lintSnapshot` awaits linter-bundle's exported `lintEditor(editor)` inside a 3000ms `Promise.race`. On timeout it returns "lint (pending): still running after 3s, results not yet current - call get-diagnostics on this file shortly." instead of printing a result that may belong to an earlier edit. For a null editor it uses the current call's buffer: `lib/tool-framework.js` runs each handler inside `runWithLintTarget({ buffer, filePath }, ...)` (Node AsyncLocalStorage, so parallel calls on different files cannot see each other's buffer), and `lintSnapshot` calls linter-bundle's `lintBuffer(buffer)`, or, if that export is missing, lints through its own hidden `TextEditor` cached per buffer in a WeakMap. The hidden editor is never destroyed by us (destroying the last holder of a project buffer has crashed the renderer: B68/B69/B70). None of the ~19 `maybeLintSuffix` call sites changed.

**Fix in linter-bundle (separate repo; MERGED upstream as PR #4 and PR #5 on asiloisad-pulsar/linter-bundle).** PR #4 gives the four provider bookkeeping keys a package-specific prefix (the clash fix). PR #5 adds the `lintEditor` and `lintBuffer` exports and the debounce flush in `GetLinterMessages`. The maintainer reworked `lintBuffer` before merging (commit 2f2b43a): instead of our cached hidden editor on the caller's buffer, it lints a temporary editor holding a snapshot of the buffer's text, path and grammar, waits for Tree-sitter to initialise, and destroys that editor after every pass; the caller's buffer is never retained or destroyed, and results stay attributed to the original buffer (`registryLinters.lint` gained a `buffer` argument). It also added a README section and `spec/main-spec.js`. Upstream's `package.json` still says 2.6.1 (no release yet), so a normal Pulsar package update does NOT bring these in: the installed `~/.pulsar/packages/linter-bundle` was replaced by hand with merged upstream (lib/, spec/ and README identical to commit 1a1c70b; backups of the previous patched copy are in `session/linter-bundle-installed-backup-2026-10-07/`). An update from an older release would silently remove the fix, and lint then falls back to the old stale or missing behaviour.

**linter-bundle 2.6.1 breaks next to the original `linter` package.** Both store bookkeeping on the provider object under the same `__$sb_linter_*` keys. 2.6.1 keeps a per-buffer WeakMap in `request_last_received`; the original `linter` writes a number there, so `linter[$requestLastReceived].get is not a function` throws before `did-update-messages` and linter-bundle's registry stays empty (`get-diagnostics` returns 0 while another UI shows the error). Keep `linter` and `linter-ui-default` disabled; a restart is needed after changing that, because the clobbered value stays on the provider object until linter-bundle consumes it again. The key rename in `fix-shared-registry-keys` makes it work even with both enabled.

**Live-verified (after full restarts).** Break and fix edits report their own lint state in the same response, with and without an open tab, including a 6,003-line file (the cold first edit finished inside the 3s timeout). `get-diagnostics` with a `filePath` returns a tab-less file's messages. With `linter` and `linter-ui-default` enabled again, the registry receives ESLint results and the dev console stays free of the TypeError.

**KNOWN, NOT FIXED / NOT VERIFIED.**
- Edits fired genuinely in parallel were never tested (the client ran the calls one at a time); "newest pass wins" rests on the registry's `requestLastReceived` check.
- The timeout message path fired live exactly once (2026-10-07, the first lint of a freshly created tab-less file took more than 3s and the response carried "lint (pending)..."); it has not been tested deliberately. No latency figure exists.
- Upstream's merged `lintBuffer` creates and destroys one temporary editor (and Tree-sitter parser) per lint of a tab-less file and parses the whole file each time; its per-edit cost on large files, and the stability of that create/destroy cycle on this Pulsar build, have not been measured (burst test pending). Our own fallback (used only when `lintBuffer` is missing) keeps one hidden editor per buffer alive for the session.
- `get-diagnostics` with `scope:'project'` lists only open files' messages, by design.
- `ctx.commit()`'s own lint gate (`features.lint && editor` in `tool-framework.js`) still skips tab-less files; only handlers that call `maybeLintSuffix` directly are covered.
- Separate finding, not investigated: `str_replace` fails with "commit-time verification failed" on CRLF files (reproduced on a 160-line all-CRLF file; the same edit on an LF copy succeeds). The message comes from `mcp-registration.js` around L1179.
- Upstream now ships `spec/main-spec.js` covering `lintEditor` and `lintBuffer`; there is no test for `runWithLintTarget` or for this repo's own hidden-editor fallback.

## B32 closed: `str_replace` will NOT be ported onto the engine, `replace` is grown instead; engine work from the 2026-09-25 research pass recorded (2026-09-25 to 2026-09-27, plan closed 2026-10-01)

**Status of B32.** Stages S1, S2/S2b/S2c/S2d, S3 (helper), S4-1, S4a, S4b, S4c, S4d and S4e Sections 1-3 (plus the `allSymbols` follow-up fix) are all done and live-verified; each has its own entry further down this file. Nothing in B32 is still in progress.

**Decision (PJ, 2026-09-27): do NOT port `str_replace` onto the engine.** Instead the new `replace` tool is grown until it has `str_replace`'s features. This answers open decision A (a parallel tool wins over growing in place) and CANCELS the rest of S4e: non-plain (multi-line, regex, fuzzy) matching and `str_replace`'s own failure builder stay hand-rolled inside `str_replace`, which remains the reference and the control. The commit half of S4e Section 3 (`commitFragmentEdit`/`applyEditSpan`) stays unwired by design (decided 2026-09-25: the existing block already does the B39/B40 drift re-check and write-verify, and a second commit path is needed for fuzzy/regex/multi-line either way).

**Decision (PJ, 2026-09-27): `replace` stays whole-line only, permanently.** No fragment or mid-line matching in any new tool (this restates the S3 ruling); sub-line editing stays inside `str_replace`, guarded by `guardIdentifier`. Also decided 2026-09-27: `delete` needs no `fuzzyWhitespace` reindent fix, because it never writes a caller-supplied replacement.

**Engine steps done 2026-09-25** (smoke-tested): `sed`'s `inFunction` now resolves through `resolveScope()` (it used to call `findFunctionInBuffer` directly and silently take the first match on duplicate names; `occurrence` added to its schema, `buildFailResponse` wired in). `matchContent()` gained an `allOccurrences:true` mode (regex and literal) that returns `{matched, totalMatches, hits[]}` instead of refusing an ambiguous match. `applyEditAll(buffer, hits, newStrFor)` is the batch-write sibling of `applyEdit`. Gotcha kept: `newStrFor(hit, index)` must receive the hit's ORIGINAL occurrence index (ascending row order), not its position in the highest-row-first write order, or replacement text is silently inverted on multi-hit edits. Investigated and NOT needed: `replace-all` and `replace-across-files` already work through a different valid pattern (`String.replace` plus the shared `applyReplacement()` and `buffer.setTextViaDiff()`), and `ghidraFindFn` needs no ambiguity detection because Ghidra's `FUN_xxxxxxxx` names are unique by construction.

**`replace` tool live tests and fixes (2026-09-25).** Two bugs found and fixed, both live-verified after a restart: a duplicate `[regex]` tag in the dry-run header (the handler re-pushed a tag the engine had already set), and genuine ambiguity refusals counted as failures, which tripped the "N consecutive failures, consider switching tools" nudge exactly when the tool was refusing to guess. The counter now skips ambiguity refusals, and `fails.anchorAmbiguous` is split from `fails.anchorNotFound`. The lint/style suffix behaves like `str_replace` (the scratch file produced no lint output, so end-to-end rendering against a file with real lint output is still unverified), and the partial-match and similarity diagnostics were checked and are sensible.

**Research pass: what to take from Cline, Aider and opencode (2026-09-25).** Done and verified 2026-09-26/27: (1) `diffVsBuffer` is now populated on match failures and the "Closest area found" block has a plausibility floor. The false "2% similarity" readings had one root cause: `fuzzyRow`, a word-overlap scorer, locks onto the WRONG row on files with repetitive vocabulary or very long lines, and every downstream field inherited it; `calculateSimilarity` itself was correct. (2) Disproportionate-match guard in `match-engine.js` (`profiled.disproportionate`): a fuzzy rescue whose rebuilt span is far larger than the needle is refused as ambiguous. Only `profiledMatch`'s needsEncoding/_norm rebuild branch needed it (the other two rebuild paths are line-bounded by construction); the threshold was checked on both sides of the boundary (508 characters for an 8-character needle). (3) The `fuzzyWhitespace` indentation audit found real mangled indentation, fixed by `reindentForFuzzyWhitespace()` (entry below). REJECTED, do not reopen without new evidence: block-anchor similarity matching (known-harmful upstream and against refuse-don't-guess), escape-normalised matching (3 of 200 sampled failures), Aider's `...` elision (a chat-format feature), Aider's fuzzy edit-distance fallback (dead code upstream), Aider's "did you mean" (weaker than `lib/fail-diagnostics.js`).

**Housekeeping.** `README.md` mojibake fixed 2026-09-27 (89 stray U+009D characters, mangled arrows, ellipses, plus-minus signs and emoji). The verbatim B32 stage text, the research section and the old session notes were archived before the 2026-10-01 cleanup as `session/refactor-plan-2026-10-01-pre-cleanup.md`, `session/CHANGELOG-2026-10-01-pre-cleanup.md` and `session/notes-archive-2026-10-01-pre-cleanup.ndjson`.

## Stats: silent-counting defects fixed, every bumping tool now in the schema, stats panel completed (2026-09-30, stats live-verified)

**Silent-counting fixes.** `bump()` only increments a key that already exists as a number in the schema, so a bump to a missing key does nothing and says nothing (this had already bitten S4-0, `replace`'s `anchorAmbiguous` and `banner`/`ifdefBlock`). Four more instances found and fixed, each verified on a fresh process:
- `insert` `fails.onLineContentMismatch` did not exist in `edit-stats.js`, so the onLine+expectedContent mismatch was never counted. Key added; counts.
- `delete` Mode 4: an ambiguous `startContent` was counted as `startNotFound`. Now `anchorAmbiguous` (`occurrenceOutOfRange` too). The end-anchor bump got the same mapping but is probably unreachable, see the fault-log entry below.
- `insert` positional hints: `afterLine`, `beforeLine`, `onLine` (and `expectedContent` for onLine+expectedContent) are now counted in `hintsUsed` at attempt time (`mcp-registration.js`, ~L1649). `startOfFile` was added to `FULL_HINT_KEYS`; its bump had no key, so `startOfFile` inserts had never been counted. Verified: each of the five reads 1 after one dry run apiece.
- Dry runs are now counted centrally in `tool-framework.js`: a handler that returns `dryRun:true` without going through `ctx.dryRunReturn` is counted once (`ctx._dryRunCounted` stops a double count). Restart test #1 found three defects, all fixed: `str_replace` had no `dryRuns` key in its schema, and `replace` and `replace_function_body` had direct bumps that were counted twice. Side effect: `replace_block`, `sed` and `apply_patch` (whose `dryRun` defaults to true, so every preview counts) now count dry runs too; earlier history is undercounted and is not backfilled. Dry runs deliberately do not count toward hits or edit ops. PJ reports the dry-run stats fixed, and lifetime `str_replace.dryRuns` now reads non-zero after the restart; the full seven-tool restart checklist was not recorded.

**Audit.** `test/_audit_bumps_0930.js` (read-only) checks every literal `bump(tool, path)` against the live schema, and `test/_audit_ctxfail_0930.js` does the same for `ctx.fail(reason)`. It found 19 tools calling `bump(<tool>, 'hits')` with no schema entry at all, so their counts were silently dropped, plus `get_linter_messages` (2 sites). Limit learned the hard way: the first run missed `str_replace`'s absent `dryRuns` key because it only checked literal call sites; dynamic `statsKey` values and `TOOL_REGISTRY` extras need checking too.

**Schema additions** (`edit-stats.js`: the `editStats` initialiser plus `TOOL_REGISTRY`, all `countAs: 'none'`, hits only). Search group: `get_linter_messages`, `get_document`, `read_file`, `get_file_summary`, `get_includes_and_defines`, `list_project_functions`, `file_line_count`, `get_line_count`. Nav group: `get_filename`, `get_full_path`, `get_project_files`, `open_file`, `goto_line`, `list_open_files`, `get_active_editor_info`, `undo`, `redo`, `save_file`, `save_all`. Kernel group: `check_struct`. The `check-struct` handler's `bump('check-struct', ...)` is now `bump('check_struct', ...)`; the hyphenated key could never have matched. Audit after the change: 242 literal bump sites resolve (was 223) and definite silent no-ops fell from 20 to 1, the one left being a false positive inside a comment near L2129. Counts start from the restart; nothing is backfilled.

**Stats panel** (`lib/pulsar-edit-mcp-server.js`, `GROUP_DEFS`). The panel draws only the keys listed for each group and silently skips everything else. The Edit group still listed the pre-rename names `delete_line_range` and `delete_block` and never listed `replace` or `delete`, so neither tool appeared. Fixed. New "Kernel tools" group (`_kernelGroup`) with `namingcheck`, `check_function_docs`, `insert_function_doc`, `checkpatch` and `check_struct`. The Search list gained the 7 read tools and the Nav / file list the 11 file tools. Verified: after a restart `get-edit-stats` shows all 20 new keys in both session and lifetime, and one live `read-file` plus one `list-project-functions` call moved `read_file` and `list_project_functions` to 1 hit each (session and lifetime). A screenshot of the panel confirms `replace` and `delete` under Edit tools. The new Search, Nav and Kernel rows were not yet confirmed by eye.

**KNOWN, NOT FIXED:**
- The Shell group looks for `_cmdGroup` but the stats key is `_shellGroup`, and the Nav group has no key although `_navGroup` exists, so both group badges never render (one-word fixes).
- A tool that never calls `bump()` is still invisible in the stats and the panel; this was not audited tool by tool. Central counting in `tool-framework.js` would cover them if they go through the framework.
- `ctx.fail` reasons with no `fails` key: `find-text` `invalidRegex`, `search-symbol` `noRoot`, and `goto-line` (which now has a schema entry but no `fails` block).
- `insert` still does not count `fuzzyWhitespace`, `fuzzyContent`, `regex`, `ifdefEdge` or `hintRadius` in `hintsUsed`, and has no `hintsSucceeded` counting on its positional branch.
- No catch-all "Other" group in the panel, so the next added or renamed tool can vanish the same way.
- Scratch files still to delete by hand: `test/_dryrun_scratch.txt` and `test/_verify_0930_scratch.js`.

## Fault log: `replace`, `insert` and `delete` failures now record every active hint, the closest buffer area, a diff and the proposed text (2026-09-28 to 2026-09-30, live-verified)

**Requirement (PJ, 2026-09-28):** every hint used is logged, and every match failure saves the diff against the buffer, the buffer text ("before") and the proposed text. Before this, `replace` wrote no fault-log entries at all, `insert` and `delete` logged only the one hint that failed with `diffVsBuffer` always null, and no tool recorded the proposed `new_str`.

**New helper `logMatchFailure()`** in `lib/mcp-registration.js`, next to `logHintFailure`. Takes `{tool, filePath, reason, needle, proposedNewStr, allLines, hints}` and records: `hintsSet` (every active hint, not just the failing one), a closest-area row (same word-overlap and plausibility floor as `str_replace`'s own no-match branch), a `diffLines()` diff (existing `diff` package, no new dependency), a +/-5-line `bufferPreview`, and `proposedNewStr` (the first tool anywhere to log it).
- **`replace`:** wired into both failure branches (scope error, match failed). `hintsSucceeded` is now written on commit and `hintsFailed` on both failure branches; the buckets existed but nothing ever wrote to them. Side fix: the match-failure branch had no `bump()` at all, so `fails.noMatch` and `fails.ambiguous` were never counted there. Verified 2026-09-28 (scope failures and a content-not-found): full `hintsSet`, populated `proposedNewStr`/`diffVsBuffer`/`bufferPreview`, and `hintSuccessRate` matching the real attempts (`ifdefBlock` ok 1; `inFunction`, `afterString`, `banner`, `occurrence` fail 1).
- **`insert` (4 sites) and `delete` (6 sites):** all 7 `logHintFailure` calls replaced. Three `delete` sites had no fault-log entry before and now do: Mode 1/2 `banner`/`ifdefBlock` scope error, Mode 4 `startContent` not found, Mode 4 `endContent` not found. `delete`'s `proposedNewStr` is always null (destructive, there is no replacement text). `insert`'s onLine+expectedContent branch now diffs against the known target line rather than a fuzzy search. The two purely numeric `outOfRange` checks stay bump-only (no needle to diff against). `logHintFailure()` is no longer called from `insert` or `delete`, but it is NOT unused: `str_replace`'s scope resolver (`lib/_s4e_section2_scope.js`, four call sites) still calls it, so `str_replace` hint failures still log in the older thinner shape (`hintFault:<hint>:<variant>`, one hint, no proposed text). Verified live 2026-09-29 by triggering five failures (insert afterString bad, insert onLine+expectedContent mismatch, delete banner ambiguous, delete startContent/endContent missing, delete matchString missing); the `hintsUsed` counters incremented exactly as expected, so nothing regressed.
- **`delete` Mode 4 ambiguous branches** (start and end early returns) now log reasons `startAmbiguous` and `endAmbiguous`. `startAmbiguous` verified on a fresh process 2026-09-30 (full `hintsSet`, `bufferPreview`, `diffVsBuffer`, `proposedNewStr` null; the caller-facing text is unchanged). The first attempt showed no row because the server process pre-dated the edit, not because the code was wrong. Lesson: after a restart, confirm the process is fresh with `get-debug-log` (near-empty) and session counters at zero before testing.
- **Unwired plumbing:** `bumpHint()` (creates missing keys on demand) and an expanded `FULL_HINT_KEYS`/`ALL_HINT_NAMES` are in `edit-stats.js` and threaded into `tool-framework.js`'s deps, but nothing calls them. The planned framework-level auto-counting (wrap `ctx.commit`/`ctx.fail`) does not work because `str_replace`, `insert` and `delete` mostly return raw result objects; manual `bump()` calls remain the only hint counting.

**KNOWN, NOT FIXED:**
- `replace_block` and `replace_function_body` still use `buildFailResponse`/`logFailure` with the thinner data.
- `delete` Mode 4's `occurrenceOutOfRange` branch delegates to `buildFailResponse`; whether that path fault-logs has not been audited.
- The end-anchor `anchorAmbiguous` bump and the `endAmbiguous` log are probably dead code for plain matches, because Mode 4's end match is pinned to `occurrence:1` (S2c). Untested whether `regex` or fuzzy matching can reach them. Decide: keep as harmless, or remove.
- 52 malformed entries in `session/session-faults.ndjson` (no `tool` field; a string spread into an object in a `find_text` `logFailure` call) were found and left unfixed.

## Structural-anchor parameters renamed (HARD rename, no aliases); `replace` gains them (2026-09-28)

**Renamed everywhere, old names no longer accepted:** `sectionHint` -> `banner`, `preprocBlock` -> `ifdefBlock`, `preprocSide` -> `ifdefEdge`. The old names described neither what is matched (a `/* === NAME === */` banner comment, an `#ifdef..#endif` block) nor what the third one selects (the `'open'` or `'close'` line of that block). Any caller, saved prompt or note that still passes the old names will have them silently ignored by the schema, so grep for them before assuming a tool call is scoped. Applied across `lib/` (7 files: schemas, handlers, `resolveScope` params, stats keys, descriptions, failure messages), the two tests that name them, `README.md` and `LLM-FAILURE-MODES.md`. Earlier entries in this file and in `mcp-server-refactor-plan.md` keep the old names deliberately: they record what was true when written. The frozen `test/_tmp_buggy/` copy was restored from backup and NOT renamed.

**Lifetime stats are migrated, not reset.** `edit-stats.js` now folds counts stored under the old key names into the new ones when the stats file is loaded (`_migrateRenamedHintKeys`, idempotent, safe to delete after a few releases). Checked against the real `session/session-stats.json` in memory before shipping: e.g. `insert.sectionHint` 30 -> `insert.banner` 30, `delete.preprocBlock` 28 -> `delete.ifdefBlock` 28, nothing lost. Note: importing `edit-stats.js` in a throwaway script is NOT safe -- its process-exit hook overwrites the stats file with empty in-memory data.

**`replace` now takes `banner`, `ifdefBlock`, `ifdefEdge`** (parity with the other tools). Also added `anchorAmbiguous` to `replace`'s `fails` and `banner`/`ifdefBlock` to `FULL_HINT_KEYS`, without which their counters silently did nothing. Ambiguous structural anchors are now recognised via `scope.error.ambiguous === true` (they report `kind:'anchorError'`, not `kind:'ambiguous'`), so they no longer raise the consecutive-failure counter or get logged as not-found.

**KNOWN, NOT FIXED:** `banner` resolves to the banner comment only, not the code beneath it, so it cannot scope a `replace` search to a section's contents (`ifdefBlock` is unaffected and works). Awaiting a decision: widen `banner` to run from the banner's end to the next banner/EOF for `replace`, or drop it from `replace`.

## `fuzzyWhitespace` reindent-on-commit fix for `replace`; scope audited and found NOT engine-wide (2026-09-27, live-verified)

Context: an earlier audit (2026-09-26) found that `fuzzyWhitespace` tolerated indentation
differences only when *matching* -- on commit, the replacement text was spliced in with
whatever indentation the caller's `new_str` happened to have, not the buffer's real
indentation. Fixed the same day in `lib/match-engine.js` (`reindentForFuzzyWhitespace()`,
wired into `applyEdit`/`applyEditAll`, and into `replace`'s call site passing `old_str` as
the needle) but not yet restarted or live-tested at the time that entry was written.

Live-verified this session: confirmed a restart had picked up the change, then ran a real
`replace` call against a fresh scratch file with a genuine indentation mismatch (buffer at
8-space indent, `old_str`/`new_str` both written at 2-space indent, `fuzzyWhitespace:true`).
Read the committed result back from disk directly (not the buffer, not a cached tool
result) and confirmed the write landed at 8-space indent -- the buffer's real indentation,
not the caller's. Dry-run preview correctly still shows the diff at the caller's original
indentation (expected -- `buildReplacePreview` does not reindent, only the commit path does).

SCOPE CORRECTION (found by grepping every `applyEdit`/`applyEditAll`/`applyEditSpan`/
`commitFragmentEdit` call site in `mcp-registration.js`, not assumed from the design intent):
this fix is **not** shared across all engine-backed tools. Breakdown:
- `replace` -- opted in, passes `old_str` as the needle. This is the only tool that gets
  the reindent behavior today.
- `replace_block` and `replace_function_body` -- both call `applyEdit`, but without a
  needle, so the reindent step no-ops for them by design (whole-block/whole-function
  replacement doesn't have a single "line indentation" the way a line-level replace does).
- `applyEditAll` -- has the reindent logic wired in, gated on the caller supplying
  `opts.needle` and the hit carrying `fuzzyWhitespace` in its transforms; not confirmed
  whether any current caller actually supplies that.
- `applyEditSpan` (the row/column committer used by Section 3's fragment-match path) --
  does not call `reindentForFuzzyWhitespace` at all. Nothing committed through that path
  gets reindented.
- `str_replace` -- its own hand-rolled commit path was deliberately left untouched (per PJ,
  `str_replace` is being retired in favor of `replace`), so it still has the original bug:
  `fuzzyWhitespace` tolerates the match but writes `new_str` verbatim, unreindented.
- `sed` -- does not go through `applyEdit`/`applyEditAll` for its substitutions at all, so
  this fix does not apply to it.

NOT YET DONE: no standing regression test file for this fix (only the one live case above
was exercised end-to-end); `delete`'s Mode 4 (`startContent`/`endContent`) and any other
`fuzzyWhitespace`-capable tool have not been audited for whether they should also opt in;
the negative/edge cases from the original unit tests (no-op when `transforms` lacks
`fuzzyWhitespace`, no-op when `needle` is omitted, negative-delta clamp-at-0, blank-line
handling) were verified as pure function calls but not re-exercised through a live buffer.


## S4e closed match-only; stats double-count fixed and live-verified; `_s4e_section3_fragment.js` header, README and this file brought up to date (2026-09-24)

**Context.** Final S4e pass. Two separate things were settled: the last open S4e decision, and a stats bug that had made every lifetime counter read exactly 2x. Nothing in this entry changes how `str_replace` matches or commits.

**S4e is CLOSED as match-only (PJ's decision, 2026-09-24).** Section 3's commit half is deliberately not wired. `commitFragmentEdit()` is exported from `lib/_s4e_section3_fragment.js` and imported at `lib/mcp-registration.js` L28 but never called (verified by grep 2026-09-24: 1 occurrence, the import); `applyEditSpan()` has 0 occurrences in `mcp-registration.js` and no live tool calls it. `str_replace` keeps its own character-index splice (`buffer.setTextInRange`), which already performs the B39 drift-relocate and B40 byte-for-byte verify, so swapping it would replace proven code with equivalent never-run code, and fuzzy/regex/multi-line matches would still need the old block. If it is ever wired: dry run, full restart, live test, standing suite; every earlier S4e wiring step shipped a bug the standing suites could not see (the missing wiring, the `const` reassignment crash, the `allSymbols` ReferenceError). All three S4e sections (1 dry-run preview, 2 scope resolution, 3 plain single-line match) are wired and live-verified. `str_replace` is still a hybrid, not fully engine-backed: multi-line, regex and fuzzy matching, its failure builder and its commit remain its own code.

**Section 3's two behaviour changes are now documented and probed.** Both refuse instead of silently committing, both covered by `lib/test_s4e_section3.js` (10/10). (1) Identifier guard: `old_str:"count"` no longer matches inside `discount`; `guardIdentifier:false` is the escape hatch. Probed 2026-09-24 with a MIXED case (`let discount = 5;` plus `let count = 1;`): the glued hit is excluded (`guardedOut:1`, `totalMatches:1`) and the whole-word hit matches on its own; with `guardIdentifier:false` both count and the call is ambiguous. (2) Same-line double hit: a needle twice on one line is now 2 occurrences (probe: `totalMatches:2`, `matchRows:[1,1]`), so an unscoped call is refused as ambiguous and `occurrence:1`/`occurrence:2` pick the first/second hit. Previously the second hit was invisible and the edit silently went to the first. Known cosmetic wart, NOT fixed: the ambiguity message lists the same row twice ("Found at line(s): 1, 1").

**Stats double-count FIXED and live-verified.** Symptom: every lifetime counter was exactly 2x its true value (ratios stayed valid, absolutes did not). Root cause, confirmed by reproduction: `bump()` writes both `editStats` and `lifetimeStats`, and `syncToLifetime()` then added `(session - _lastSynced)` to lifetime a second time. That function runs on a 5-second timer and on every `get-edit-stats` read, reset, unload and process exit, which is why the factor was exactly 2 and not something messier. Fix (`lib/edit-stats.js`): `syncToLifetime()` is now an exported no-op with an explanatory comment; `bump()`/`bumpStyle()` are the only lifetime writers. `resetLastSynced()`, `_lastSynced` and the 6 call sites in `mcp-registration.js` are untouched and harmless. `styleStats` were never affected: every style increment already writes session and lifetime as a matched pair, and no direct `editStats` increments exist outside `bump()`. Verified: new `test/test_stats_no_double_count.js` passes 8/8 on the fixed code and FAILS 4 checks against a copy with the old body restored, with the exact bug numbers (10 bumps -> lifetime 20; interleaved 30 vs 15; nested `fails.*` 8 vs 4); `node --check` clean on `edit-stats.js` and `mcp-registration.js`; the 7 standing suites unchanged. Live after a Pulsar restart: 3 real `str_replace` commits raised lifetime `str_replace.hits` by exactly 3 (2022 -> 2025) and edit ops by exactly 3, and a 12-second idle wait added nothing, where the old code would have moved by 6. That test cannot touch real stats (`STATS_PATH` is null outside Pulsar).

**Lifetime totals recorded BEFORE the fix are not recoverable and must not be quoted as absolutes.** They are doubled AND incomplete. `session/session-history.ndjson` shows why (re-derived from the file 2026-09-24): a session record is only written when `get-edit-stats` is called with `reset:true`, nothing told the assistant to do that, and so the file holds only 37 records: 35 between 2026-06-16 and 2026-07-18, then a 48-day gap, then 2 records (2026-09-03 and 2026-09-17), and none since. Together they log 576 edits against 2,990 lifetime edit ops, and the session counter has restarted from 1 twice (46,47,48 then 1..32, then 1,2). PJ's diagnosis, confirmed: the standing notes never said to flush, so it was never done. Fix applied to the session notes (standing-rules note [0]): an END OF SESSION rule (write the handoff, then call `get-edit-stats` with `reset:true` once, never mid-session) plus a corrected STATS paragraph. Not done, still PJ's call: what to do with the inflated `session/session-stats.json` (recommendation: dated backup, then zero and re-baseline; halving is NOT safe because the history shows the file is not just doubled).

**Housekeeping in this pass.** `lib/_s4e_section3_fragment.js` header rewritten: it said "DRAFT, not wired in" and carried a "NOT YET VERIFIED / FLAG FOR REVIEW" block about same-line counting that was resolved long ago (PJ confirmed the two-hits-per-line behaviour on 2026-09-23); it now states the wired/not-wired split, the reasons, and both behaviour changes. `README.md` corrected in four places: the `lib/match-engine.js` entry contradicted itself (it still said Section 2 was "not yet wired in" two sentences before saying Section 3 was live); it now states that the commit half is not on the engine; the "ambiguity guard" section gained Section 3's two refusals; and the `lib/edit-stats.js` entry notes `syncToLifetime()` is now a no-op.

**Not done / needs PJ.** (1) Delete by hand, because the destructive-command guard blocks `Remove-Item -Recurse`/`rmSync` and `confirm:true` was not authorised: `test/_tmp_buggy/` (contains a deliberately buggy copy of `edit-stats.js`; never run or require it from real code), `test/_stats_live_scratch.txt`, `test/_save_fix_scratch.js`, and this pass's throwaway probes and their `.out`/`.err` captures in `test/` (`_s4e_close_probe.*`, `_s4e_mixed*`, `_readme_*`, `_cl_facts*`, `_cl_history*`, `_docs_scan.out`, `_chk*.out`, `_chk.err`, `_s3out.txt`, `_s3err.txt`). (2) Still stale and unresolved: the `s4e/` drafts (`_s4e_section1_preview.js`, `_s4e_section2_scope.js` v2) and `lib/mcp-registration.js.bac`. (3) The inflated `session-stats.json` decision above. (4) Not investigated: the `get-edit-stats` reset handler's zeroing loop only resets counters it names, so any counter not named there is never zeroed on reset; possibly a separate source of drift. (5) The bigger stage after S4e (porting `str_replace`'s multi-line/regex/fuzzy matching, failure builder and commit onto the engine, plus `sed`/`replace-all` and a second start/end tool) is undecided.

## S4e: Section 2 (scope resolution) confirmed wired + live-verified; `str_replace` allSymbols ReferenceError (edits landing in the buffer but never saved) fixed and live-verified (2026-09-24)

**Context.** Closing out the three planned S4e sections (this is NOT a claim that `str_replace` is fully ported to the engine -- see the last paragraph). Two things were settled this pass: (1) Section 2's real status, which several docs still described as "not wired", and (2) the cause of a long-running buffer-vs-disk confusion in which `str_replace` edits appeared to succeed but never reached disk.

**Section 2 status -- wired and live-verified (correcting the stale "Sections 2/3 still not wired" text in the entries below and in `mcp-server-refactor-plan.md`).** `resolveStrReplaceScope()` in `lib/_s4e_section2_scope.js` (the live `lib/` copy is v3, 322 lines; the `s4e/` copy is the older v2 draft) has been wired into `lib/mcp-registration.js` since 2026-09-23: the require sits at ~L27 and the call at ~L302, replacing the ~145-line hand-rolled scope if/else chain. v3 differs from v2 in one important way: v2 only had failure-path wording verified against live source, so wiring it as-is would have silently changed every SUCCESS `scopeLabel`; v3 rebuilds each hint type's success wording to match `str_replace`'s exact prior output. The caller deliberately passes `resolvedRadius: HINT_RADIUS` (the bare constant) to reproduce a pre-existing label quirk (the afterString/beforeString label prints the constant, not the caller's `hintRadius`), per the standing "reproduce quirks first, fix later" rule.

**Live bug found and fixed in Section 2 (2026-09-23).** `str_replace`'s handler defaults `occurrence = 1`, but `resolveScope()` treats any non-null `occurrence` (including 1) as an explicit disambiguation pick, so a genuinely ambiguous `inFunction`/`afterFunction`/`afterSymbol` hint (e.g. two functions named `beta`) was silently resolved to the first match instead of being refused. Fix in `lib/_s4e_section2_scope.js` (~L113): only forward `occurrence` into `resolveScope()` when it is greater than 1 (`scopeOccurrence`). Live-verified after a restart: `inFunction:"beta"` now refuses as ambiguous and lists both lines, `occurrence:2` narrows to the second `beta`, and a unique `inFunction:"alpha"` still resolves. Section 3 received the same treatment (`_fragOccurrence`). Note: no dedicated Section 2 test file exists; the "213/213" figure is the sum of the 7 standing suites, not a Section 2-specific count.

**Bug found and fixed: `allSymbols is not defined` in `str_replace` (2026-09-24).** The Section 2 rewire removed the hand-rolled scope block, which also contained the only `const allSymbols = getSymbols(...)` declaration in `str_replace`'s handler. The success path still passes `symbols: allSymbols` to `successNudge()` (~L1139), so every committed (non-dry-run) `str_replace` threw a `ReferenceError` AFTER `buffer.setTextInRange()` (~L1105) and BEFORE `buildEditResponse()`, which is the call that saves the buffer. Result: the buffer was edited, disk was never written, and buffer-first read tools kept agreeing with the unsaved buffer. This was the real mechanism behind the README buffer/disk loop of 2026-09-23/24. Dry-run paths return earlier, which is why Section 2 and Section 3 dry-run verification never hit it. The "allSymbols is not defined" error previously logged as benign was NOT benign.

**Correction to an earlier conclusion: `str_replace` was never missing an auto-save.** A session note claimed `str_replace` had no save because a grep found no `.save()` inside its handler. That was wrong: `str_replace` passes `buffer` to `buildEditResponse()` (B26), which calls `buffer.save()` when `buffer` is set and `dryRun` is false (`lib/edit-response.js` ~L93-95), exactly as documented in the 2026-09-16 "Auto-save architecture confirmed universal" entry below. No save call should be added to `str_replace`. The only defect was the exception thrown before that save was reached.

**Fix.** Added `const allSymbols = getSymbols(editor, text, ctx.filePath);` in `str_replace`'s handler directly after the `isCodeFile` line (~L298). Applied with `insert` (dry-run previewed, then committed), so it was saved to disk; `node --check` clean and the line confirmed on disk via a raw PowerShell read.

**Live-verified after a restart.** Two real non-dry-run `str_replace` commits on a scratch fixture, one scoped (`inFunction:"alpha"`) and one with no hints, both returned a clean success line with no `allSymbols` error, and a separate raw disk read showed the new content each time. Standing suite re-run clean, all 7: `s4_diagnostics_test` 88/88, `s1_occurrence_test` 23/23, `s3_identifier_boundary_test` 23/23, `s4_engine_probe` 0 failures, `insert_regex_wiring_test` 34/34, `s4b_fragment_match_test` 29/29, `s4d_replace_preview_test` 16/16 (213 total), plus `lib/test_s4e_section1.js` 10/10 and `lib/test_s4e_section3.js` 10/10.

**Not done.** `str_replace` is still a hybrid, not fully ported to the engine. Verified by grep of its handler (2026-09-24): the engine now backs its scope resolution (Section 2), dry-run preview (Section 1), plain single-line match (Section 3) and rescue paths (S4a, `recover.js`), but the commit itself is still a hand-rolled character-index splice via `buffer.setTextInRange`, multi-line/regex/fuzzy matching is still its own code, and its failure/diagnostic builder is still its own (no `buildFailResponse`/`matchContentEngine` calls inside its handler). S4 as a whole is therefore not complete; `sed`/`replace-all` and the second start/end pair tool were not re-audited. `test/_save_fix_scratch.js` (the live-test fixture) still needs deleting by hand -- the destructive-command guard blocked `Remove-Item` and `confirm:true` was not authorised. Optional hardening not applied: wrap the post-`setTextInRange` bookkeeping in `str_replace` (decorate, nudge, lint, style) in try/finally so a late throw can never again leave an unsaved buffer. `README.md` is not yet updated for this fix. Still-outstanding housekeeping: the stale `s4e/_s4e_section1_preview.js` and `s4e/_s4e_section2_scope.js` (v2) drafts and `lib/mcp-registration.js.bac`.

## S4e: `str_replace` switch-over — Section 1 (dry-run preview) wired in and live-verified after a restart; Sections 2/3 still not wired (2026-09-23)

**Context.** The user authored a design doc (`s4e/S4E_DESIGN.md`) and three draft modules splitting the S4e switch-over into three independent, separately-revertible pieces: Section 1 (dry-run preview → `buildReplacePreview`), Section 2 (scope resolution → `resolveScope`), Section 3 (plain single-line match+commit → `matchFragment`+`applyEditSpan`, closing the S3 count/discount hazard). All three were marked DRAFT, not applied. This session's job was to verify, fix, and test them — not to design them.

**Bugs found and fixed**, both by checking the drafts directly against live source rather than trusting their own comments:
- Section 3 imported `matchFragment` from `./match-engine`, but it's actually exported from `lib/fragment-match.js` (confirmed via both files' real `module.exports`) — would have thrown `MODULE_NOT_FOUND` at load time. Fixed: split into two correct `require()`s.
- Section 2 (v1 → v2, larger rewrite): (a) used one generic message builder for all 5 hint types, but str_replace's real wording is NOT uniform — header text, `[kind]` tag presence, and ambiguous-message shape all differ across `inFunction` / `afterFunction`+`beforeFunction` / `afterSymbol`+`beforeSymbol` / `afterString`+`beforeString`, transcribed and fixed per-group with live line citations; (b) destructured a `candidates` field off `scope.error` that doesn't exist anywhere in `match-engine.js` — the real field is `raw` (`raw.matches` for symbol-based hints, `raw.rows` for the string-based hints), a *quiet* bug that would have silently rendered empty "(none)" listings rather than crashing.

**Policy questions closed.** Both open items flagged in the design doc were answered explicitly by the user this session: Section 1's dry-run output byte-change (`?`→`❯` marker, header text) is approved. Section 3's intended behavior change — `matchFragment` counts two overlapping hits on the same line as two separate matches, where str_replace's old `.includes()`-based check only ever counted one hit per line regardless of repeats — is confirmed as the correct behavior going forward.

**Unit-tested this session** (all scratch test/stub files, deleted after each run — none left in the tree): Section 2 33/33 (mock `resolveScope` via a temporary stub, covering every hint-group's exact wording plus bump()/logHintFailure() side effects); Section 3 10/10 (real `lib/match-engine.js`+`lib/fragment-match.js`, fake buffer, covers the count/discount guard, the escape hatch, the confirmed two-hits-per-line counting, and cross-line ambiguity with/without an explicit `occurrence`); Section 1 10/10 (real `buildReplacePreview`, covers the marker/header change, all four tags, and the trailer appearing exactly once).

**Standing regression suite** re-run clean after cleanup, all 7: `s4_diagnostics_test` 88/88, `s1_occurrence_test` 23/23, `s3_identifier_boundary_test` 23/23, `s4_engine_probe` 0 failures, `insert_regex_wiring_test` 34/34, `s4b_fragment_match_test` 29/29, `s4d_replace_preview_test` 16/16.

**Section 1 wired in and live-verified (2026-09-23, continuation of the same push).** Re-grepped `mcp-registration.js` for current line numbers (design doc's citations had drifted, as expected — `str_replace` now spans ~222–1320, dry-run block at 1121–1142). Added `require('./_s4e_section1_preview')` after the existing `recover.js` require, then replaced the hand-rolled dry-run block with a call to `buildDryRunResult({...})`. Found along the way: the draft module only existed at `s4e/_s4e_section1_preview.js` in the project root, not at `lib/` where the require path needed it — fixed via `copy-file` into `lib/` (the `s4e/` original is now a stale duplicate, not yet deleted). `node --check` clean; a whole-file `check-struct` brace-imbalance flag (+1) was traced and dismissed as the same known heuristic noise documented under S4a (isolating the edited region confirmed it balances). After a full restart: `get-diagnostics` on `mcp-registration.js` returned 0/0/0; all 7 standing tests re-run clean (88/23/23/0-fail/34/29/16, no regressions); a real live `dryRun:true` call against a scratch fixture produced the expected `🔍 DRY RUN` / `❯` output end-to-end through the actual edited code, and a real non-dry-run commit on the same fixture succeeded normally. This closes Section 1 as fully live-verified, not just syntax-checked.

**Not done.** Sections 2 and 3 are still not wired into `lib/mcp-registration.js`. The design doc's line-number citations for their target blocks will have drifted further since Section 1's own re-grep already found drift; re-confirm current line numbers before drafting either swap. Suggested order unchanged: Section 2 next, then Section 3, each dryRun-previewed and live-verified individually per standing practice. The stale `s4e/_s4e_section1_preview.js` duplicate and `lib/mcp-registration.js.bac` (now stale across many sessions) are still outstanding cleanup/housekeeping items, not blocking further work.

## S4e: Section 3 (plain single-line match) wired in and live-verified after multiple restarts (2026-09-24)

**Context.** Continuation of the S4e switch-over. A prior session had Section 3's wiring drop out of `lib/mcp-registration.js` entirely before it was ever live-verified -- the standalone `lib/_s4e_section3_fragment.js` module and its unit test (10/10) survived untouched, but the registration-side `require`, the `guardIdentifier` schema/handler param, and the `tryPlainFragmentMatch` call were all absent from the live file (confirmed via `grep-file` returning 0 matches for all four). This session re-applied that wiring from the design doc and the fragment module's own header comment, then live-verified it end-to-end.

**Bug found and fixed this session (new, distinct from the earlier-session import-path/Section 2 bugs already logged above).** The first re-wire attempt assigned into `allOccurrenceLines`, which is declared `const allOccurrenceLines = []` a few lines above and is meant to be `.push()`ed into everywhere else in the surrounding code. `allOccurrenceLines = [...]` in the matched branch and `allOccurrenceLines = _frag.matchRows` in the ambiguous branch both throw `Assignment to constant variable` -- and because the buggy branch runs on *every* plain-text `str_replace` match, not just the identifier-guard edge case, this crashed `str_replace` globally (any file, any call) once loaded, not just against the specific test case. Root-caused by testing a completely unrelated trivial dry-run on a scratch file and getting the identical crash. Fixed by changing both sites to `.push(...)` (with a spread for the array case). Also cost real time this session: two edit attempts made via `str_replace` itself reported apparent success (no thrown error visible in the response, `grep-file` appeared to confirm the change) but never actually wrote to disk -- root cause unconfirmed, but consistent with the handler crashing before reaching its own write step. The fix that actually landed was applied via `run-command` + PowerShell + `[System.IO.File]::WriteAllText`, bypassing `str_replace` entirely, and was independently verified via raw `Get-Content`/regex checks and `LastWriteTime`, not via `grep-file` or the tool's own response.

**Live-verified after the corrective restart**, all 5 of the design doc's scenarios against a scratch fixture: (a) `old_str:"count"` vs `"let discount = 5;"` -> correct `onlyIdentifierGlued` refusal; (b) same + `guardIdentifier:false` -> correct clean match (escape hatch works); (c) `old_str:"total"` vs an unrelated line -> correct plain match, unaffected by the guard; (d) `old_str:"dup"` with two matching lines and no `occurrence` -> correct ambiguous refusal listing both lines (not a silent first-match pick -- the exact bug class Section 2 already had fixed once); (e) same + `occurrence:2` -> correctly resolves to the second line. Standing regression suite re-run clean at every stage (before the re-wire, after the re-wire, after the `.push()` fix, and after the final restart): `s4_diagnostics_test` 88/88, `s1_occurrence_test` 23/23, `s3_identifier_boundary_test` 23/23, `s4_engine_probe` 0 failures, `insert_regex_wiring_test` 34/34, `lib/test_s4e_section1.js` 10/10, `lib/test_s4e_section3.js` 10/10 -- unsurprising, since none of these exercise the wired code path in `mcp-registration.js` directly (they test the standalone modules), so neither the missing-wiring state nor the `const`-reassignment crash was ever caught by the standing suite. Only the live probe against a real scratch file caught both bugs. Scratch fixture `test/_s4e_section3_live_scratch.js` deleted after the final clean run.


## S4d: `buildReplacePreview` — shared dry-run preview builder for replace-style tools (2026-09-23, live-verified after a restart)

**Context.** Per the plan doc's own ordering (S4d, "a shared match-preview builder for every tool"): `str_replace`'s own dry-run block hand-rolls a context window with matched rows marked plus a `- old`/`+ new` diff (~20 lines), and `insert` already had its own equivalent, `buildInsertPreview` (T2, 2026-07-20). `buildReplacePreview` is the replace-side sibling, placed directly after `buildInsertPreview` in `match-engine.js`. The function itself was already written and exported before this session's work began — no session note describes that authorship, so it is recorded here as found rather than as done-this-session; what this entry covers is verification.

**Shape.** `buildReplacePreview({ allLines, lineCount, matchLine, matchLines, new_str, scopeLabel = '', tags = [] })`. Takes `matchLine`/`matchLines` directly from what `matchContent`/`matchBlock`/`matchFunction` already return, so a caller can pass its `match` result through with no reshaping. Context window uses the same `radius = 3` convention as `buildInsertPreview`, marking matched rows with `❯` and leaving other rows plain. Diff is `matchLines.map(l => '- '+l)` concatenated with `new_str.split('\n').map(l => '+ '+l)`. `tags` is a `string[]` of bracketed annotations (e.g. `['fuzzyWhitespace']`) rendered as `[fuzzyWhitespace]` in the header, replacing the hand-built ternary chain `str_replace` uses today. Returns `{content, matched:true, dryRun:true, matchLine}` (1-based), the same shape `buildMatchResponse`'s dry branch produces, so a caller can adopt it without reshaping its return. Unlike `buildInsertPreview`, its trailer does NOT offer `commitLastPreview` — confirmed by direct source read, a real behavioral difference, not an oversight.

**Verified this session (live, after a user-initiated restart).** Before restart: `node --check` clean; `grep-project` (glob `lib/*.js`) confirmed the function had zero callers anywhere in `lib/` — only its own definition and `module.exports` entry — matching its header comment's claim that nothing calls it yet. All 6 standing tests (the original 5 plus `s4b_fragment_match_test.js`) passed with the function present but unreachable. After the restart: `get-diagnostics` on `match-engine.js` confirmed 0/0/0 (linter active, file loaded clean); all 6 standing tests re-run with identical clean results. A new functional test was written that `require`s the real live module (not a re-implementation) and calls `buildReplacePreview` directly with two fixtures — a single-line replace inside `function beta` with a `fuzzyWhitespace` tag, and a multi-line replace with no `scopeLabel`/`tags` — checking the raw rendered output line-by-line, not just return-shape booleans. 16/16 passed, confirming: the `❯` marker lands on exactly the matched row(s); the header renders scopeLabel and tags verbatim; the diff produces correct `- `/`+ ` lines for both single- and multi-line matches; empty `scopeLabel`/`tags` produce no stray `undefined` or `[]` artifacts.

**Tests:** `test/s4d_replace_preview_test.js` (new, 16/16) — promoted from a one-off manual probe (`test/_s4d_manual_probe.js`, now a stale duplicate needing manual deletion) after live verification succeeded.

**Not done:** no negative-control check yet (unlike S4b's fragment-match test, which deliberately breaks its own guard to prove the test can fail) — this test currently only proves the happy path renders correctly. `buildReplacePreview` is still not wired into any tool; `str_replace`'s own hand-rolled ~20-line preview block is unchanged. Whether to wire it into `str_replace` now (a smaller, separable step) or leave it unwired until the full S4e switch-over is an open question, not decided here.

## S4c: audit found the scope-hint gap mostly already closed; `fuzzyWhitespace` forwarding fixed (2026-09-23, live)

**Context.** Per the plan doc's own ordering, S4c was next: "extend `resolveScope` with what `str_replace` has and it lacks." Before designing anything, read `str_replace`'s actual hint-resolution block in `mcp-registration.js` (L220-1267) directly, rather than trusting the plan doc's "not started" framing — the same correction pattern as the S4-1 finding above. That block's own comment at L247 already read "S4c (2026-09-22): sectionHint/preprocBlock/preprocSide are new to str_replace" — meaning `str_replace` had already gained `sectionHint`/`preprocBlock`/`preprocSide` (schema L253-255), `logHintFailure` calls in every hint branch, `fails.outOfScope`/`fails.afterNotFound` stat naming, and occurrence-on-hint handling per branch, in an earlier session than the notes trail showed. None of this had previously been marked done anywhere.

**Change.** Compared `str_replace`'s hint block against `match-engine.js`'s `resolveScope`/`_resolveScopeCore` directly. Found exactly one real remaining gap: `str_replace`'s `afterString`/`beforeString` call to `resolveStringPosition` (`mcp-registration.js` L407) omitted the `{ fuzzyWhitespace }` options object that the engine's `resolveScope` forwards (`match-engine.js` L236) — so `str_replace`'s anchor-*scoping* step lacked fuzzy-whitespace tolerance even though its later content-match step (via S4a's `profiledMatch`) already has it. Fixed: `mcp-registration.js` L407 now reads `resolveStringPosition(allLines, hintVal, dir, _radius, { fuzzyWhitespace })`. One-line parity patch, not a redesign; `fuzzyWhitespace` was already in scope at that point (handler destructure L265).

**Remaining gap, deliberately not touched.** `str_replace` still does not call `resolveScope()` itself — its L294-435 block is a complete parallel hand-rolled scope-resolution implementation, not a delegate, so the "Known functions:"/"Known symbols:" listings and ambiguity messages are still duplicated by hand rather than shared with the engine. This is structural enough that it's recommended to fold into S4e's switch-over (`str_replace` moves onto the engine last) rather than remain its own stage — S4c as originally scoped is now essentially closed.

**Verified.** `mcp-registration.js` L407 change committed via `str_replace` with an `afterString` anchor, confirmed by the tool's own line-number echo. The standing regression suite (`s4_diagnostics_test.js`, `s1_occurrence_test.js`, `s3_identifier_boundary_test.js`, `s4_engine_probe.js`, `insert_regex_wiring_test.js`) was **not** re-run this session — only a `resolveStringPosition` call site gained one argument, and `mcp-registration.js` changes are picked up by a new MCP session rather than requiring a full restart — but re-running them is recommended before treating this as fully regression-clean.

**Not done.** The structural `resolveScope()`-delegation gap itself; a README.md staleness check for S4c (S4a and S4b both needed one); PJ's confirmation that folding the remaining work into S4e is the right call.

## S4b: character-span fragment matcher + `applyEdit` span mode (2026-09-22, pure additions, no live tool wired in yet)

**Context:** the identifier-boundary hazard (`str_replace`'s plain single-line branch matches `count` inside `discount`; a single such hit commits silently) has had a safety-guard helper since S3 (`lib/identifier-boundary.js`), but nothing could wire it in because the engine had no sub-line (character-span) match shape — `matchContent`/`scanBlock` only ever compare whole lines.

**Change:**
- New pure module `lib/fragment-match.js` — `matchFragment({ lines, needle, startRow, endRow, occurrence, guardIdentifier })`. Single-line by design (fragments don't span lines; that's `matchContent`'s job). Returns a row+column span shape: `{ matched, row, startCol, endCol, actualText, totalMatches, guardedOut, boundary }`. Uses `checkIdentifierBoundary` from S3's helper on every raw hit. **DECIDED 2026-09-22 (open question 4): refuse, not warn** — `guardIdentifier:true` (the default) EXCLUDES glued hits from the candidate set; when only some hits on a line are glued they're filtered out (not refuse-and-list), with `guardedOut` on the result reporting how many were excluded so a caller isn't left guessing. `guardIdentifier:false` is the named escape hatch for intentional mid-identifier edits — it returns glued hits too, each still carrying its own `boundary`, for a caller that wants warn-not-refuse semantics to inspect directly.
- New `applyEditSpan(buffer, match, newStr)` in `lib/match-engine.js`, added directly after `applyEdit` and exported alongside it. Span-mode sibling of `applyEdit`: keeps the same B39 (drift relocate) / B40 (byte-for-byte re-verify immediately before write) safety shape, expressed in row+column terms against `match.actualText` instead of whole-row `match.actualLines`. Tries a same-row rescan first (cheap common case: an edit on the same row shifted columns only), then a full-buffer search for `actualText`, before refusing with `driftUnrecoverable`.
- **Shape choice (row + column, not a global buffer-text character offset):** rows are what every other part of the engine already keys on, and a row+column span verifies/relocates against `buffer.getLines()` directly with no text-vs-lines offset conversion needed. This does NOT require the plan doc's "open question 1" (rows vs. characters in `resolveScope`) to be answered first — that question is about the scope-WINDOW layer; `matchFragment` still takes row bounds from a resolved scope and searches within them line by line.

**Additive, no existing tool changed:** neither `matchFragment` nor `applyEditSpan` is called by any registered tool yet. `str_replace`'s plain single-line branch, and every other tool, behaves exactly as before this session.

**Tests:** `test/s4b_fragment_match_test.js` (new, 29/29) — plain hits, the count-inside-discount hazard refused by default and exposed via `guardIdentifier:false`, a both-edges-protected fragment correctly NOT flagged (contrasted with the glued case), a negative control (`split().join()`, never `String.replace`, per the standing testing rule), ambiguity/occurrence-out-of-range refusal, scoped `startRow`/`endRow`, bad-input handling, and `applyEditSpan` against a fake buffer (plain object: `getLines`/`setTextInRange`/`getLineCount`) covering no-drift, same-row drift, full-buffer (row-shifted) drift, unrecoverable drift, and `matchFragment` → `applyEditSpan` integration. All 5 standing regression tests re-run clean afterward: `s4_diagnostics_test.js` 88/88, `s1_occurrence_test.js` 23/23, `s3_identifier_boundary_test.js` 23/23, `s4_engine_probe.js` 0 failures, `insert_regex_wiring_test.js` 34/34.

**Not done:** S3's guard is still not wired into any live tool (that needs PJ's answer to open question 4, plus S4c's scope work per the plan doc); `node --check` was run on both new/changed files but there has been NO live Pulsar restart or in-editor exercise of these two modules (unlike S4a, nothing here is reachable from a registered tool yet, so a restart isn't required before this is "real" — but it also means there is no live-integration test the way S4a got one). Test-output capture files from this session (see CLEANUP CHECKLIST) still need manual deletion — `run-command`'s destructive-command guard blocks the assistant from doing it directly.

## S4a: `str_replace`'s own inline rescue now delegates to `lib/recover.js` (2026-09-22, live-verified after a restart)

**Context.** `str_replace` had its own ~260-line hand-rolled copy of the profiling/rescue logic (`mcp-registration.js` L743-1000) that `lib/recover.js` already exposed as `profiledMatch()`/`partialMatchRescue()` for the shared engine (see S4). Per standing direction, `str_replace` was deliberately left on its own code as the control until the shared module could be proven to reproduce it exactly. This entry swaps `str_replace` onto `recover.js`.

**Change.** `mcp-registration.js`: added `const { profiledMatch, partialMatchRescue } = require('./recover');`. Replaced the inline profiling head (needle/haystack line-splitting, the local `_norm` unicode map, the local `_profileScan` needle classifier, and the fuzzy-rebuild scan) with a single `profiledMatch(old_str, searchText)` call. Replaced the inline partial-match block (2-line leader search across the full buffer) with a single `partialMatchRescue(old_str, text, searchStart, searchEnd)` call. `recover.js`'s functions are pure — no `bump()` calls, no message strings — so every existing stat counter and every user-facing message string was preserved verbatim in the caller, unchanged in wording.

**Bug introduced and fixed during the edit, both caught before commit reached PJ.** (1) The inline block's replacement left 4 orphaned closing braces from the deleted code's deeper nesting; `node --check` failed with a syntax error, `check-struct` confirmed a net brace imbalance, and the exact original closing sequence was recovered from `lib/mcp-registration.js.bac` (the pre-edit backup) to fix it precisely rather than by guesswork. (2) The fix overshot by one brace; isolating just `str_replace`'s own object literal (grepped boundary: L221-1262) into a scratch file and running `check-struct` on it alone confirmed it was actually balanced — the whole-file heuristic's "+1" was noise from elsewhere in the 7000+ line file, not a real defect in the edited region.

**Live-verified, 2026-09-22, after PJ restarted Pulsar.** All five of `profiledMatch`'s/`partialMatchRescue`'s branches were exercised through the real edited `mcp-registration.js` on a scratch file, content re-read via `read-file` immediately before each test (not assumed from memory):
1. Comment-strip: `old_str` without a trailing comment matched a buffer line that had one; correct rebuild, correct diff.
2. `fuzzyWhitespace`-only: a differently-indented `old_str` (no comment involved) matched the buffer's real indentation.
3. `partialMatchRescue`: search scoped away from the target (`beforeLine` pointed at unrelated lines) still found a 2-line needle at its real location elsewhere in the file — confirms the full-buffer fallback actually searches beyond the caller's window, not a coincidental in-window hit.
4. `fuzzyContent`/encoding: `old_str` with smart/curly quotes matched a buffer line with straight ASCII quotes.
5. Ambiguity guard: two identical buffer lines, one differently-indented `old_str` that fuzzy-matches both — refused with the same "found similar text in more than one place" message as before, not a silent first-pick.

An earlier apparent failure on path 1 was a false alarm: a test string one character under `recover.js`'s `STRIP_MIN_TOTAL=10` anchor-length guard, and a second test where the buffer content assumed to exist was never actually written — not a code defect. Traced fully before concluding so.

**Verified.** Offline: `test/_s4a_parity_probe.js` 13/13 (tests `recover.js` against a separately re-implemented copy of the old inline logic — confirms `recover.js` itself, not the live integration). `test/s4_diagnostics_test.js` 88/88 (including all 21 `source-identical` wording-pin checks, re-run against the post-swap source), `test/s1_occurrence_test.js` 23/23, `test/s4_engine_probe.js` 0 failures, `test/insert_regex_wiring_test.js` 34/34 — no regressions in any of the four standing suites. `node --check` and an isolated `check-struct` on `str_replace`'s own object literal both clean.

**Not done.** PJ has not reviewed the literal diff line-by-line; the edit proceeded on his general go-ahead plus a restart, not a turn-by-turn sign-off on the exact patch text. `lib/mcp-registration.js.bac` is now stale (pre-S4a) and was not refreshed. `str_replace`'s own object-literal boundary (`mcp-registration.js` L221-1262 as of this entry) will drift on the next edit to this file — re-grep for `name: 'str_replace'` / `name: 'find-text'` rather than trusting these line numbers on a later pass.

## Engine failure diagnosis (S4): `insert`, `delete` and `replace-block` now explain a miss the way `str_replace` does; regex and partial-match handling in the engine tightened (2026-09-21; live-verified across five restarts, the final regex/wording round on 2026-09-22)

**Context.** After S1 to S3 the engine was safe but mute. When a content match failed, `insert`, `delete` and `replace-block` printed two or three lines, while `str_replace` (which has its own inline code) explained *why*: a whitespace mismatch, a partial match, the closest area, a similarity score, and where else the text lives. S4 moves that diagnosis into one pure module that every engine tool shares, together with the same `fails.*` counters. `str_replace` itself is deliberately NOT moved yet (S4e, last): its hand-rolled branch stays as the live control until a live diff shows the engine reproduces it.

**Shared diagnosis (live-verified).**
- `lib/fail-diagnostics.js` (new, pure, no Pulsar or I/O): `diagnose()` returns message pieces plus raw counts. It reports a **whitespace mismatch** (a needle line equals a buffer line after trimming but not raw), a **partial match** (the first N of M needle lines matched consecutively, then diverged; multi-line needles only), the **closest area** (±4 lines), a **similarity** score in three tiers, a **drift nudge** when `afterLine`/`beforeLine` is used, and **where else the text exists** (nowhere / inside the scope / outside the scope). An optional `subject` names the input in the messages (`startContent`, `endContent`; default `old_str`), and `fuzzyAdvice:false` drops the "retry with `fuzzyWhitespace:true`" recommendation for calls that do not honour it.
- `lib/match-engine.js`: `resolveScope()` is now a thin wrapper that attaches the raw hint values as `scope.hints` (no call site changed); a new exported `diagnoseFailure()` runs `diagnose()` and does the shared counter bumps; `buildFailResponse()`'s not-found branch calls it and keeps the engine's own `❌ <tool>: content not found` header. Ambiguous, out-of-range-occurrence, hint-resolution and scope-error failures are untouched.
- **Tools sharing it now:** `insert` (`afterContent`/`beforeContent`), `delete` `matchString`, `delete` Mode 4 (`startContent`/`endContent`), `replace-block` (`anchor`).
- **Counters.** `whitespace`, `encoding`, `partialMatch` and `foundOutsideScope` (plus `noMatch` where absent) were added to the `fails` block of `insert`, `delete`, `replace_function_body`, `replace_block`, `replace_all` and `sed`, and `encoding` to `str_replace`. `bump()` ignores a missing leaf silently, so `str_replace`'s `fails.encoding` had never counted anything. Defaults overlay the on-disk lifetime stats, so the new keys start at 0 with no migration. The tally is PARALLEL: the engine bumps the shared key and the tool's own call site still bumps its specific one (`anchorNotFound`, `startNotFound`, ...), so one failure counts in two places on purpose. Confirmed for `delete`, `insert` and `replace_block`.

**Four fidelity fixes, each found by running the SAME failing call through the engine tool and through `str_replace` and diffing the output (all live-verified).**
1. **Diagnosis window.** `str_replace` diagnoses only inside the function or region for `inFunction`/`betweenHint`. The first engine cut diagnosed the whole file, so one scoped miss scored 89% with a whitespace hit at L7 in the engine and 61% with no hit in `str_replace`. The engine now narrows for the same two hints, and for `delete` Mode 4's anchors, which search from a start row to the end and so must not be diagnosed above it. Every other hint stays whole-file, as in `str_replace`.
2. **What counts as a scope.** `str_replace` counts `occurrence` toward "has a scope" only when it is greater than 1. The engine counted `occurrence:1` too, so `delete ... occurrence:1` printed "inside scope" and suppressed the NO HINTS USED nudge. Aligned.
3. **`delete` Mode 4 messages.** A `startContent`/`endContent` miss now gets the whole diagnosis, names the input that missed, and no longer prints "(occurrence undefined)" when no occurrence was passed. Mode 4 keeps its own 10-line preview and tip. It gets no retry nudge, because that would advertise `matchString` and silently switch the call to Mode 5.
4. **Text that exists exactly, just outside the search.** An `endContent` that exists only before `startContent` was reported as "Similarity: 100% — likely whitespace/indentation drift". Nothing had drifted; the search looked in the wrong place. The message now says so. It is keyed on the scan result (exact text found only outside the scope), not on the percentage, because the score is rounded: a 250-character needle with one wrong character also scores 100%.

**Partial and fuzzy matching in the engine.** The failure message now names a partial match ("first N of M lines matched consecutively, then diverged") and counts it under `fails.partialMatch` only when 0 < N < M, otherwise under `noMatch`, which is `str_replace`'s own classification. The automatic partial-match rescue from B32 is unchanged, and `delete` still refuses to use it. **`delete` Mode 4 now honours `fuzzyWhitespace`, `fuzzyContent` and `regex` on both anchors.** It is opt-in: with none set, behaviour is unchanged and `autoRescue` stays false. Live-verified as dry runs: a whitespace-only start anchor fails without the flag (and now recommends it) and previews "delete 2 line(s) (lines 2–3) ... matched via fuzzyWhitespace" with it; with the flag already set the advice is not repeated; a fuzzy anchor that matches two lines differing only in indentation is refused as ambiguous and deletes nothing, and `occurrence:2` then selects the second; `hintsUsed.fuzzyWhitespace` counts each call. The `delete` tool description now says the flags apply to both anchors.

**Regex matching in the engine — LIVE-VERIFIED (2026-09-22, after the fifth restart).** Found by dry-running the newly enabled Mode 4 regex, and already present in `delete` `matchString`:
1. **Rows came from the raw match edges.** A pattern with a leading `\s*` swallowed the newline before the line, so `delete {matchString:'\s*const total = \d;', regex:true, dryRun:true}` previewed "delete 2 line(s) (lines 1–2)" and a real call would have removed `function alpha() {` too; Mode 4 previewed lines 1–3. Rows now come from the first and last NON-WHITESPACE character of the match (a whitespace-only match keeps its raw edges). Everything that takes whole rows from a regex match is affected: `delete` (both modes) and `replace-block`. Live-verified: `\s*const total = \d;` now previews lines 2–2, and Mode 4 with a leading `^\s*` start anchor previews lines 2–3. **`insert` is NOT verifiable here:** its handler (`mcp-registration.js` ~L1564) destructures `fuzzyWhitespace` but not `regex` or `fuzzyContent`, so `insert` `afterContent`/`beforeContent` never reach the engine's regex branch (see "Not covered yet").
2. **`^` and `$` were whole-text anchors.** The engine compiled with `'g'`; `str_replace` compiles with `'gm'` (`mcp-registration.js` ~L575). So `^\s*const ...` never matched, and `^function` silently took the FIRST of two matching lines. The engine now uses `'gm'`: `^` and `$` are line anchors, `^function` reports both lines as ambiguous, and `occurrence:N` chooses. Match counts equal `str_replace`'s for the 8 patterns compared. **Behaviour change:** a pattern that relied on `^`/`$` as a whole-text anchor can now match more places and report "ambiguous" where it used to pick one. `str_replace`'s own regex path is separate code and is unchanged; it replaces the exact matched characters, so it never had the over-delete.
3. **Wording, same round.** "Likely whitespace/indentation drift" is now said only when a whitespace mismatch was actually found: a typo such as `totl` for `total` scored 83% and was blamed on drift, and now reads "close but not identical ... a typo, a wrong character, or an invisible/Unicode difference". In the exact-text-outside-the-scope case the similarity percentage is hidden (it is still returned on the result object).

**Verified.** Offline: `test/s4_diagnostics_test.js` 88/88 (13 negative controls), `test/s4_engine_probe.js` 107 checks with 0 failures (it drives the real engine in plain Node), `test/s1_occurrence_test.js` 23/23, `test/s3_identifier_boundary_test.js` 23/23, and `node --check` clean on `match-engine.js`, `fail-diagnostics.js`, `mcp-registration.js` and `edit-stats.js`. Live, after five restarts, all dry runs on scratch files: everything above, including the regex round on 2026-09-22 (`\s*const total = \d;` previews lines 2–2, `^\s*const total = \d;` matches, Mode 4 regex anchors preview lines 2–3, `^function` is refused as ambiguous with `occurrence:2` selecting the second line, a typo anchor reads "close but not identical" with no drift claim, an end anchor that exists only before the start anchor says the text exists exactly and prints no similarity line, and a real whitespace-only mismatch still says "likely whitespace/indentation drift"). Stats read from `session/session-stats.json` after its ~70 s async flush: one whitespace-only `delete` `startContent` failure moved `startNotFound` and `whitespace` (+2 each, the known doubling) and nothing else, re-confirmed on 2026-09-22 after a 75 s stable baseline; `hintsUsed.fuzzyWhitespace` moved once per fuzzy call. The offline suites were re-run on 2026-09-22 with the same results. **Not done:** a real, non-dry-run commit was never exercised for the new Mode 4 flags; `replace-block` with `regex:true` was not live-tested; `insert` with `regex:true` cannot be tested until the gap below is closed.

**Not covered yet.** `sed`, `replace-all`, `replace-function-body` (its needle is a function name, so a similarity score would be meaningless) and the second start/end pair tool (~L2475) do not use the shared diagnosis; `str_replace` is S4e. **`insert` `afterContent`/`beforeContent` now honour `regex` and `fuzzyContent` (written 2026-09-22, live-verified 2026-09-22 after a restart).** The gap found earlier the same day: the tool's Zod schema advertised `regex`/`fuzzyContent` (via `STRUCTURAL_ANCHOR_SCHEMA` → `ANCHOR_SCHEMA`) but the handler (`mcp-registration.js` L1564) destructured only `fuzzyWhitespace`, and its call into `matchContentEngine` (~L1744) forwarded only `{ fuzzyWhitespace, occurrence }`. Both now include `fuzzyContent` and `regex`. This is opt-in and additive — neither flag defaults to true, so a plain `afterContent`/`beforeContent` call with no flags is unaffected. `autoRescue` was already on by default for `insert` (a non-destructive caller), which is unchanged. Offline: `node test/insert_regex_wiring_test.js` (34 checks, 3 of them negative controls that revert the fix in a copy of the source and confirm the checks then fail) drives the real engine with the exact option shape the handler forwards and confirms: the regex row fix now applies to `insert` (a trailing `\s*` no longer inserts one row too low); `^function` matching two lines is refused as ambiguous rather than picking the first, and `occurrence:2` resolves it; an invalid regex reports `matched:false` rather than throwing. It also found that `fuzzyContent` was rarely observable before this fix, because `insert` already runs with `autoRescue` on and the rescue path normalises common unicode cases anyway — the difference shows only with `autoRescue:false`, or where the rescue path mislabels the transform (a BOM was tagged `fuzzyWhitespace` instead of `fuzzyContent`; forwarding the flag gives the correct label). `node --check` clean on `lib/match-engine.js` and `lib/mcp-registration.js`; `s4_diagnostics_test.js` 88/88, `s1_occurrence_test.js` 23/23, `s3_identifier_boundary_test.js` 23/23, `s4_engine_probe.js` 107 ok / 0 failures all still pass. **Live-verified 2026-09-22, on `test/_s4_live_scratch.c` after a restart:** `insert {afterContent:'const total = \d;', regex:true, dryRun:true}` inserts after line 2 (previously failed with "content not found"); `insert {afterContent:'const total = \d;\s*', regex:true, dryRun:true}` still targets line 2, not line 3; `insert {afterContent:'^function', regex:true, dryRun:true}` is refused as ambiguous (lines 1, 6), and `occurrence:2` resolves it to line 6 (the `beta` function). `beforeContent` shares the same code path as `afterContent` (`const anchor = afterContent ?? beforeContent` feeding one call into `matchContentEngine`) so is very likely fine, but was not separately live-tested; neither was `replace-block`, `sed`, `replace-all` or `replace-function-body` — see "Not covered yet" below. **Known limits, inherited from `str_replace` and reproduced on purpose:** `hasEncodingIssue` looks unreachable (two lines that share a trim cannot differ by a non-ASCII character once whitespace is stripped), so `fails.encoding` will probably stay 0 — a hypothesis from the code plus a brute-force sweep, not a proof; the fault log's `diffVsBuffer` is always null and its `bufferPreview` anchors at the scope start, not the failure row; "NOT inside  <label>" has a double space; the FOUND OUTSIDE SCOPE tail ("widen the scope hint or change inFunction/betweenHint") does not fit an `endContent` that sits before `startContent`; and with `regex:true` the similarity score compares the pattern as literal text. **The stats counters are about 2x inflated.** In `session/session-stats.json` each real event counted twice in both controlled measurements, and 136 of the 137 non-zero counters were even. It pre-dates S4 and its cause was not investigated, so absolute counts (including the lifetime figures quoted in `match-engine.js`'s header comment and any quoted in earlier entries) are roughly doubled; ratios are unaffected.

## Engine safety (S3): identifier-boundary check for fragment matches, built and unit-tested but NOT wired into any tool (2026-09-20)

**Problem.** `str_replace`'s single-line branch matches with `String#includes`, so `old_str:'count'` matches inside `discount`. The B38 ambiguity guard only refuses when there is more than one hit; a single hit inside the wrong token commits silently.

**What exists.** `lib/identifier-boundary.js` (pure: no Pulsar, no buffer, no I/O) exports `isIdentChar()`, `checkIdentifierBoundary(line, index, len)` returning `{inside, left, right, leftChar, rightChar}`, and `scanLineForFragments(line, needle)`. A boundary only matters on an edge where the fragment itself ends in an identifier character, so `(count` and `count;` carry their own edge. Identifier characters are `[A-Za-z0-9_$]` only, on purpose: `-` and `.` are separators, and non-ASCII letters are not handled (revisit if a real case appears). Bad input never throws.

**Scope decision (PJ, 2026-09-20).** Safety guard only. The module says whether a hit sits inside a longer identifier. It does not implement part-line search/replace, and whether to refuse or warn is left to the caller.

**Verified / not done.** `test/s3_identifier_boundary_test.js` passes 23/23 with a negative control. Nothing requires the module (a grep of `lib/` finds only the file itself), so no live behaviour changed. The module's header said S4 would import it into the engine's substring matcher; S4 as built did not, so wiring it in is still to do.

## Engine occurrence safety (S2b/S2c/S2d): `delete` Mode 4 (`startContent`/`endContent`) honours `occurrence` and takes the nearest closer (2026-09-20, live-verified in a fresh MCP session)

**S2b: `occurrence` now reaches the `startContent` match.** `lib/mcp-registration.js` (~L2087): `matchContentEngine(startContent, ..., _startScope, { occurrence, autoRescue: false })`. `resolveScope()`'s `afterRow` branch returns without reading `occurrence` and without setting `occurrenceConsumed`, so before this a duplicate `startContent` could not be disambiguated even though the ambiguity message advised `occurrence:N`. Same shape as the Mode 5 bug fixed in S2; `read`'s pair mode already forwarded it.

**S2c: the `endContent` match is now the NEAREST hit at or after `startRow+1` (`{ occurrence: 1 }`, ~L2124).** S2b alone was only half a fix. The end match searched to EOF with no `occurrence`, and the engine refuses when more than one hit is found, so every `BEGIN`/`END` pair except the last one in the file failed with "endContent is ambiguous". `occurrence:2` on the probe file worked only because a single `END` follows the last `BEGIN`. The caller's `occurrence` is deliberately still NOT forwarded to the end match: forwarding the same N there would skip closers.

**Behaviour change, supersedes an earlier entry.** The `delete_block` port entry further down (the one that says the engine's ambiguity guard "now covers both anchors") describes a duplicate `endContent` no longer silently taking the first match. For Mode 4 that is reversed on purpose: an `endContent` that occurs more than once after the start now resolves to the nearest one, which is the ordinary meaning of a start/end pair. An `endContent` that must match a later closer needs a more specific string. The "endContent is ambiguous" refusal branch (~L2132-2138) is now unreachable for Mode 4, because `occurrence:1` means the engine never returns `ambiguous` for that call. The branch was left in place; removing it is a separate cleanup.

**S2d: `delete` Mode 4's start-failure block now handles an out-of-range `occurrence` (`mcp-registration.js` ~L2092-2102).** Forwarding `occurrence` (S2b) introduced a failure reason, `occurrenceOutOfRange`, that this hand-written block never handled, so `occurrence:5` against two matches was reported as `startContent not found (occurrence 5)`. Safe, since nothing was written, but the wrong reason. That one reason now goes through the shared `buildFailResponse()` (the same wording Mode 5 uses) and is counted under `fails.anchorAmbiguous`; the block's own ambiguous and not-found messages are unchanged. Found on the first fresh-session run: S2b alone was predicted to give the shared wording, and it did not.

**Verified.** Static: `node --check lib/mcp-registration.js` exit 0; `node test/s1_occurrence_test.js` 23/23 (run after S2c and again after S2d). Engine level, on `test/delete_mode4_occurrence_probe.txt` (`BEGIN` at L2 and L6, `END` at L4 and L8): for `occurrence:1` the old end match was AMBIGUOUS [4, 8] and the new one is L4 (the before/after contrast). **Live, in a fresh MCP session after a restart** (all dry runs, nothing written), `delete {startContent:'BEGIN', endContent:'END', dryRun:true}`: `occurrence:1` previews L2-4 (was refused with "endContent is ambiguous ... lines 4, 8"); `occurrence:2` previews L6-8 (unchanged); `occurrence:5` refuses with "occurrence:5 requested but only 2 matches found (L2, L6). Nothing was changed" (was "startContent not found"); `occurrence` omitted refuses with "startContent is ambiguous ... (lines 2, 6)", naming `startContent`. **Not done:** a negative control against the previous `lib/` for the live tool (the engine-level contrast above stands in for it).

**Finding, not a bug: `inFunction` does not consume `occurrence` in Mode 4.** On `test/delete_infunction_dup_test.js` (`dupfn` at L1-3 and L8-10), `delete {inFunction:'dupfn', startContent:'  return "second";', endContent:'}', occurrence:2}` refuses with "occurrence:2 requested but only 1 match found (L9)", while the same call without `occurrence` previews L9-10. Mode 4's `searchFrom` comes from `findFunctionInBuffer()`, a hand-rolled lookup, not from `resolveScope()`, so `occurrence` is not spent on choosing the function; it counts `startContent` hits from the function's first row to end of file. There is no double application, but `inFunction:'dupfn'` + `occurrence:2` does not mean "the second `dupfn`" here the way it does in Mode 5. The refusal is safe. Whether that meaning is intended is undecided, and it is the `searchFrom` that the planned `str_replace`/hand-rolled-tool port (B32 S4) would move onto `resolveScope()`.

## Engine occurrence safety (S2): `delete` Mode 5 (`matchString`) now honours `occurrence` (2026-09-20, live-verified in a fresh MCP session)

**The change.** One line in `lib/mcp-registration.js` (~L2205): the opts object `delete` passes to `matchContentEngine` is now `{ fuzzyWhitespace, fuzzyContent, regex, occurrence, autoRescue: false }`. Before this, `delete {matchString, occurrence:N}` could not select the Nth duplicate because `occurrence` never reached the content matcher, so the ambiguity message's advice to use `occurrence:N` was wrong for it. This closes S1 known limit (1) for Mode 5 and S1 found-item (6).

**Why it is safe.** `contentOccurrence(scope, occurrence)` in `match-engine.js` returns `undefined` when `scope.occurrenceConsumed` is set, so `occurrence` is not spent twice when `resolveScope()` already used it on an anchor hint (`inFunction`, `afterFunction`, `afterString`, ...). This is the S1 "occurrence is spent once" rule, applied to `delete`.

**Hot-reload gotcha, corrected.** `mcp-registration.js` is only re-read when a *new* MCP session is created (`loadMcpModules()` busts the require cache, called from the session-creation handler in `pulsar-edit-mcp-server.js`). The session that made the edit kept the old module and still returned AMBIGUOUS, which is expected, not a failure. `match-engine.js`, `buffer-helpers.js` and `tool-hints.js` still need a full Pulsar restart.

**Verified.** Static: `node --check lib/mcp-registration.js` exit 0; `test/s1_occurrence_test.js` 23/23 under plain Node. Engine level, `matchContent` on `test/engine_safety_probe.txt` with `autoRescue:false`: `occurrence` omitted is ambiguous (L2, L4), 1 picks L2, 2 picks L4, 3 and 5 are `occurrenceOutOfRange` (total 2). **Live, in a fresh MCP session** (all dry runs, nothing written): on `test/engine_safety_probe.txt`, `delete {matchString:'dup target', occurrence:2}` previews deleting L4 only, `occurrence:1` previews L2 only, `occurrence:5` refuses with "occurrence:5 requested but only 2 matches found (L2, L4). Nothing was changed", and omitting `occurrence` is still AMBIGUOUS with a message advising `occurrence:N` that is now true. On `test/delete_infunction_dup_test.js` (`dupfn` at L1-3 and L8-10), `delete {matchString:'  return "second";', inFunction:'dupfn', occurrence:2}` previews L9 only: the scope consumes `occurrence` once and it is not re-applied to the match. **Not done:** a negative control against the previous `lib/`.

**Test-design note.** A first attempt with `matchString:'return'` + `inFunction:'dupfn'` failed with "content not found" for both `occurrence:1` and `occurrence:2`. That was the test, not the fix: each `dupfn` body contains exactly one `return`, and the failure hint listed the other `return` lines as outside the active scope. A matchString spanning the whole body line resolves correctly. Worth remembering when writing further probes.

**Still open under S2.** `delete` Mode 4 (`startContent`/`endContent`) ignored `occurrence` when this entry was written, because `resolveScope()`'s `afterRow` path returns before reading it. That is now fixed (S2b/S2c/S2d, see the entry above) and live-verified. S1 found-items (4) stats bucketing and (5) misleading `inFunction` wording are still untouched.

## Engine occurrence safety (S1): an out-of-range `occurrence` is refused, never clamped; `delete` no longer auto-rescues (2026-09-20, live-verified after full restart; two stats-bucketing defects and one misleading message found, see Known limits)

**Context — the direction this belongs to.** The decided plan is one universal match engine that every edit tool shares (`resolveScope()` → `matchContent()`/`matchBlock()`/`matchFunction()` → `applyEdit()` → `buildFailResponse()`), with `str_replace`, `sed`, `replace-all` and `replace-document` ported onto it and the hand-rolled matching code deleted. That **supersedes B32's "do not port `str_replace`" ruling** (`mcp-server-refactor-plan.md` still carries the old wording and has not been updated). A read-only audit first established that `resolveScope()` already handles *every* scope hint including `sectionHint`/`preprocBlock`/`preprocSide`, so the scope-level hint gap is closed; what blocked the `str_replace` port was engine *safety*. `str_replace` refuses an out-of-range `occurrence`, but the engine clamped it, so a straight port would have made the highest-traffic tool less safe.

**The bug: six clamp sites, not the two first suspected.** The pattern `hits[Math.min(occurrence ?? 1, n) - 1]` silently turned `occurrence:5` with two matches into match 2. It appeared in `matchContent()` (regex and exact paths), `matchBlock()`, `matchFunction()`, and — missed by the first version of the audit — in `resolveStructuralAnchor()` for both `sectionHint` and `preprocBlock`. That audit had claimed anchor hints already refused safely; that was true for symbol/string anchors (they fall through to an ambiguity error) but **wrong for structural anchors**. Live proof on the old code: `delete {sectionHint:'INIT', occurrence:5, dryRun:true}` on a file with only two `INIT` banners previewed deleting banner 2. Not every site was reachable: `delete`'s `matchString` branch never forwarded `occurrence` to the content matcher, so the `matchContent` clamp could not fire through it. The live exposures were `replace-block` (`matchBlock`), `replace-function-body` (`matchFunction`) and `delete` Modes 1–2 (structural anchors).

**Fix.** Every clamp is replaced by a refusal. Content matchers return `{matched:false, reason:'occurrenceOutOfRange', occurrence, totalMatches, matchLines}`; the structural resolver returns `{ambiguous:true, outOfRange:true, ...}` and `resolveScope()` words it as "has only N matches … occurrence:K was requested. Nothing was changed". `occurrence` must be an integer from 1 to the number of matches — `0`, negatives and non-integers are refused too. `buildFailResponse()` has a dedicated branch so the failure reads as what it is, not as "content not found".

**Design rule: `occurrence` is spent once.** `replace-block`, `replace-function-body` and `insert` forward the *same* `occurrence` to both the scope anchor and the content match, and the old clamp made that double use quietly "work" whenever the scoped window held fewer hits than N. A blanket "out of range is an error" would have broken those calls. So `resolveScope()` now sets `occurrenceConsumed` when an ambiguous anchor was resolved *by* `occurrence`, and the content matchers then ignore it: exactly one hit in the window proceeds, more than one is refused as ambiguous. **One behaviour change to be aware of:** an anchor-consumed `occurrence` with more than one content hit used to pick hit N silently and now refuses.

**Callers updated so the new failure is described truthfully.** `replace-function-body` got its own branch ahead of its "did you mean…" name-suggestion path, which would otherwise have misdescribed it; `replace-block` and `insert` already route content failures through `buildFailResponse()`; `read`'s anchor-pair mode no longer falls back to substring matching on this failure and reports it directly.

**`delete` hardening.** Modes 4 (`startContent`/`endContent`) and 5 (`matchString`) now pass `autoRescue:false`. The engine's automatic rescue can fall through to a full-buffer partial match that lands *outside* the resolved scope (`outsideScope:true`, which `delete`'s `matchString` branch never checked), so a destructive call could be redirected to text the caller never scoped. Explicit `fuzzyWhitespace`/`fuzzyContent`/`regex` still work. Also fixed the first defect from the bump-to-missing-key sweep flagged under "Stats: three silent counting defects" below: `delete`'s `matchString` failure bumped `fails.matchStringNotFound`, a key `edit-stats.js` never had, so every `matchString` failure went uncounted. It now bumps the existing `fails.anchorAmbiguous` (ambiguous / out-of-range occurrence) or `fails.anchorNotFound`; the stats schema was left alone to avoid any lifetime-merge risk.

**Verified.** Static: `node --check` passes on `match-engine.js`, `buffer-helpers.js` and `mcp-registration.js`; `get-diagnostics` 0/0/0 on `match-engine.js`; `test/s1_occurrence_test.js` passes 23/23 under plain Node (pure functions — no Pulsar, no files touched) covering all four content matchers, both structural anchors, the consumed-occurrence rule (including the `replace-block` double-use case) and the failure wording; re-run after the restart, still 23/23. **Live, after a full Pulsar restart** (all dry runs — nothing was written): a probe run *before* the restart still previewed deleting lines 6–8 for `occurrence:5`, confirming the old code was resident until the restart; after it, `delete {sectionHint:'INIT', occurrence:5, dryRun:true}` on `test/s1_structural_probe.c` refuses with "has only 2 matches (lines 1, 6) but occurrence:5 was requested. Nothing was changed"; `occurrence:2` still previews lines 6–8; omitting `occurrence` still reports ambiguity. On `test/delete_infunction_dup_test.js` (`dupfn` at L1–3 and L8–10), `replace-block` and `replace-function-body` with `occurrence:5` both refuse with the new "only 2 matches found (L1, L8)" message and `occurrence:2` previews L8–10 correctly. On `test/engine_safety_probe.txt` (`dup target` at L2 and L4), `insert {afterContent, occurrence:5}` refuses and `occurrence:2` inserts after L4. `get-edit-stats` confirms `delete` `matchString` ambiguity now counts under `fails.anchorAmbiguous` (previously uncounted). **Not done:** a negative control (the same test against the last committed `lib/`) — the run-command guard blocked the extraction as destructive and it was not overridden; the range cases cannot pass on old code since the reason string did not exist. The stats reading was a single post-hoc snapshot, not a controlled before/after delta.

**Known limits, deliberately not addressed here.** (1) `delete`'s `matchString` still cannot select the Nth duplicate because `occurrence` is not forwarded to the content matcher, and the shared ambiguity message advises `occurrence:N`, which does not work for it — forwarding it is the next stage. (Mode 5 was fixed in S2; `delete` Mode 4 had the same gap because `resolveScope()`'s `afterRow` path returns before reading `occurrence`, now fixed by S2b/S2c/S2d and live-verified.) (2) With an explicit `occurrence` and *zero* exact hits, the automatic rescue can still guess a fuzzy match for non-`delete` callers such as `insert`. (3) The substring fallback in `read`'s pair mode was not audited for the same clamp.

**Found during live verification, not fixed.** (4) **Out-of-range refusals are miscounted in stats.** An `insert {afterContent, occurrence:5}` refusal was counted under `insert` `fails.anchorNotFound` (`fails.outOfRange` stayed 0), and a `replace-block {occurrence:5}` refusal was likewise counted under `fails.anchorNotFound`. The user-facing message is correct in both; only the counter bucket is wrong or imprecise. `replace-function-body` bucketed its refusals under `ambiguous`/`ambiguousHint`. Not yet traced to the responsible `bump()` calls, and it is not established whether `outOfRange` is the right target bucket for each tool. (5) **Misleading wording on a duplicated `inFunction` name.** `replace-function-body {inFunction:'dupfn', occurrence:5}` refuses with `inFunction "dupfn" is ambiguous — 2 functions with that name … Use occurrence:N to disambiguate`, although `occurrence` *was* passed. Safe (nothing was written) but the advice is wrong for that call; whether `inFunction` is read there as a scope hint or as the function name has not been checked in the source. (6) **The `delete` `matchString` ambiguity message still advises `occurrence:N`**, which delete Mode 5 cannot honour until `occurrence` is forwarded to the content matcher — this is limit (1) confirmed live, and it is fixed by the next stage rather than by wording.

## Hint-gap closure: `delete` and `read` now resolve every structural hint through the shared `resolveScope()` engine (2026-09-19 to 2026-09-20, live-verified)

**Context:** `insert` had already been ported so that `sectionHint`/`preprocBlock` went through `resolveScope()`, but `delete` still resolved them with its own hand-rolled `resolveStructuralAnchor()` call, and `read` did not accept them at all. That meant a structural anchor failed differently depending on which tool you used, and the shared failure response (ambiguity candidates, retry guidance) never reached them. This was a prerequisite for Stage 1 of the retryable-failures plan, which needs one failure shape across tools.

**`delete` Modes 1-3 ported.** `sectionHint`/`preprocBlock` (Modes 1/2) and `inFunction` alone (Mode 3) now call `resolveScope()` and delete `anchorRow..endAnchorRow` / `searchStart..searchEnd`. Failures go through `buildFailResponse()`. Verified against 10 dry-run baselines recorded *before* the port: the 8 structural cases and the `zeta` `inFunction` case were byte-identical or differed only in wording (`sectionHint "X"` became `sectionHint: "X"`), with identical candidate line lists. One consequence worth recording: a **duplicated function name is now refused with both candidates listed** where the old `findFunctionInBuffer()` path silently took the first — a real silent-wrong-delete hazard, now closed. `occurrence:1` and `occurrence:2` resolve correctly, and a real commit of `occurrence:2` deleted exactly the second definition. One trap in the port: for `inFunction`, `anchorRow` is only the function's *start* row; the full body range is `searchStart..searchEnd`. Using `anchorRow` would have deleted one line.

**`delete` Mode 6: `betweenHint` and `afterString` removed (design decision).** `afterString` pinned only `startLine` while `endLine` still came from the raw parameter — half content-anchored, half positional — and `betweenHint`'s start-to-end range is exactly what `startContent`+`endContent` already does with engine-backed ambiguity handling. Lifetime stats showed **zero** uses of either on `delete`. The rule is now: hints *scope* a content match (`matchString`); only `startLine`/`endLine` are positional, and they are labelled legacy.

**Dead-code bug found and fixed: `tool-hints.js` was keyed on retired tool names.** After `delete-line-range`/`delete-block` were consolidated into `delete` (2026-09-17), `smartSuggestion()` and `ambiguityCheck()` still keyed on the old names, so for `delete` the "NO HINTS USED" nudge never fired, the consecutive-failure escalation fell through to the useless generic "a different editing tool", and the ambiguity suggestion never fired. Nothing errored — it was silently dead behaviour for days. Fixed, and live-verified: after two failures the banner now names `matchString`/`startContent+endContent`/`sectionHint`. `tool-catalogue.js` also still carried the three retired entries and was collapsed to one accurate `delete` entry. **Process note:** after any tool rename or consolidation, grep `lib/*.js` for the OLD name as a string literal *and* as a table key.

**Retry nudge misfired on hint failures (fixed).** `buildFailResponse()` appended `retryNudge()` to *hint* failures too (bad or ambiguous `inFunction`/`afterFunction`/etc.), advertising the tool's *content* field (`matchString`/`old_str`/`anchor`) — which cannot fix a bad hint. Removed from the hint-failure branch; kept on the content-not-found branch. This also stops the same wrong advice on `insert`/`replace-block`/`replace-function-body`. Separately, the ambiguous-function message told callers who had already passed `inFunction` to "use inFunction instead"; that sentence is now suppressed for `inFunction` and kept for `afterFunction`/`afterSymbol`, where it is useful.

**`read` now accepts `sectionHint`/`preprocBlock`/`preprocSide`.** The engine's structural branch already handled a null buffer, so no engine change was needed. Three places had to agree or the feature would half-work silently: the Zod schema, the handler's destructure-and-forward, and the `READ_HINT_KEYS` table in `edit-stats.js` (without which the stat counters have no key to land on). The schema params were added explicitly rather than by spreading `STRUCTURAL_ANCHOR_SCHEMA`, because that bundle also carries `afterContent`/`beforeContent`, which position new text and are meaningless on a read tool. Structural failures now surface `anchorError` messages verbatim, so an ambiguous anchor keeps its candidate line list. Verified live: `sectionHint` unique/ambiguous/`occurrence`, `preprocBlock` with `preprocSide` `open`/`close` returning exactly one line each, not-found, and a regression pass over every pre-existing `read` mode.

**Docblocks rebuilt from the code.** The `resolveScope()` docblock now documents the real priority ladder, `sectionHint`/`preprocBlock`/`preprocSide`/`afterRow`, `endAnchorRow` (set only for range hints), and the `anchorError` contract. The `matchContent()` docblock had been **corrupted by an old botched edit** (a truncated sentence, a stray `* *`, and a duplicated garbled tail) and was rewritten from the actual 5-stage waterfall; `isCodeFile` was dropped from its documented options because the code never reads it.

**Still hand-rolled, deliberately deferred:** `delete` Mode 4's `inFunction`-scoped `searchFrom` (uses `findFunctionInBuffer()`), and `str_replace`'s own resolver block.

## Stats: three silent counting defects fixed (2026-09-20, live-verified)

**Root cause of all three: `bump()` silently no-ops on a key that is not in the tool's schema.** A counter can be wired into a handler and never move, and the aggregate then *looks healthy*.

1. **`read`'s pair-anchor failures were never counted.** The handler bumped `fails.startNotFound`/`fails.endNotFound`, but `read`'s stats schema only had `outOfRange`/`anchorNotFound`/`ambiguous`. Every pair-anchor failure was invisible, which is how `read` showed a perfect 100% (1906 hits / 8 fails). Keys added; lifetime `read` moved to an honest 99%.
2. **`startContent`/`endContent` counters could never move** because the pair mode always bumped `betweenHint`. Now counted under the spelling the caller used. Historical `betweenHint` counts are inflated by this and cannot be split retroactively.
3. **Ambiguous hints were counted as not-found** on `read` and on three `delete` sites, while `delete`'s existing `anchorAmbiguous` key was never bumped. Split correctly, using `e.kind === 'ambiguous' || e.ambiguous === true` (verified against `match-engine.js`: only the *ambiguous* structural `anchorError` sets the flag; the not-found one deliberately does not).

Verified live: `read` session counters moved as `anchorNotFound:1, ambiguous:1, startNotFound:1, endNotFound:1`, and `delete` as `anchorAmbiguous:2, anchorNotFound:1`. Dry-run failures *do* count toward these stats, so deliberate baseline probes drag pass rates down — that is not a regression. **Caution:** several lifetime counters moved by twice the session delta (and every lifetime counter seen is even), which points to lifetime deltas being applied twice. Pre-existing and not investigated; treat lifetime *absolutes* as roughly doubled and trust only ratios. **Not yet audited:** `insert`, `replace-block`, `replace-function-body`, `str_replace`, `sed`, `apply-patch` and the search tools for the same bump-to-missing-key defect (first hit already found: `delete`'s `matchString` failure bumps `fails.matchStringNotFound`, which is not in its schema).

## `features.retryOnFail`: bare-retry after a failed edit, live-verified on `str_replace`; path-comparison bug fixed (2026-09-18 to 2026-09-19)

**Context:** after `resendlessCommit` shipped, `get-edit-stats` showed dry-run previews get almost no real use (0 dry runs across `str_replace`/`insert`/`delete`/`replace-block` despite 1200+/58/10/10 real hits), while *failures* are heavy and real (`str_replace`: 282 lifetime fails — 62 `noMatch`, 78 `ambiguous`, 34 `outOfScope`, 34 `afterNotFound`). Preview-then-commit and failure-then-correct-one-field are different problems, and the second is where the real usage is.

**Design:** fires only on a genuine failure (`matched:false`), never wraps success. Only the last failed call per tool is stashed (`retryPending`, same lifecycle as `pendingCommits` but kept separate, since a tool can have both a pending successful preview and a pending failed attempt). The retry shape is implicit: the caller sends only `{filePath, <field>}` where `<field>` is what `features.retryOnFail.field` names (`old_str` for `str_replace`), and the framework merges that one field into the stashed args and re-runs the full call. The failure text must actively advertise this ("read/grep-file first, then retry with just `{filePath, field}`") — the main lesson from `resendlessCommit`'s near-zero real usage is that an unadvertised capability does not get used. The staleness sweep was extended, not duplicated: any real commit to a file clears both stores for that file. A retry that matches nothing pending falls through to a normal call rather than a custom error, because `{filePath, old_str}` is genuinely ambiguous with "a real but incomplete call". The nudge was deliberately **not** added to the *ambiguous* failure case, whose fix is `occurrence:N` or a scope hint, not a corrected `old_str`.

**Bug found and fixed — relative paths never matched the stash.** `tool-framework.js` compared the caller's path to the stash with bare `path.resolve()`. The stash holds the resolved *absolute* path; a project-*relative* path resolves against `process.cwd()`, not the project root, so the same file compared unequal. Isolated with a controlled test (relative failed twice; absolute, same sequence, merged and committed — path form was the only variable, ruling out stale reload code, a merge-logic bug, and schema-default keys). It hit both the `resendlessCommit` splice and the `retryOnFail` merge; earlier `resendlessCommit` tests happened to use a shape that resolved, so it never surfaced. Fixed with a `_samePath()` helper that runs both sides through `resolveProjectPath()` then `path.resolve()` and returns `true`/`false`/`null`; only a *proven* match counts as the same file (`false` and `null` both refuse — never splice into a possibly-wrong file). **A self-inflicted bug worth recording:** the first insert anchored on a JSDoc opener and landed the helper *inside* the factory's comment block, so it was never defined and every bare-retry call threw `_samePath is not defined`. Repaired and read back. Lesson: read the surrounding lines before inserting next to a comment block; an `afterString` anchor on a comment line is dangerous.

**Verified live after restart:** relative-path bare retry merges and commits; relative-path `insert` + `commitLastPreview:true` commits (previously "Pending preview ... was for a different file" naming the *same* file); absolute-path retry still works; the staleness sweep holds (`str_replace` fails, `insert` commits to the same file, bare retry then falls through to the `new_str is required` guard and writes nothing); `str_replace`'s own hand-rolled not-found return now carries the nudge; the ambiguous failure correctly shows none.

**Scope, honestly stated:** only `str_replace` has `features.retryOnFail` wired. `delete`, `replace-block` and `replace-function-body` are in `RETRY_FIELD_BY_TOOL` (the nudge side is ready) but have no `retryOnFail` registration, so **`delete`'s content-not-found message advertises a bare retry the framework does not support** — it works only by accident, as a fresh complete call with no stashed-hint reuse. Failure flags are also inconsistent across tools (`matched:false`, `inserted:false`, `deleted:false`, `found:false`, `applied:false`), which is why the plan introduces one explicit `retryable:{kind,...}` contract in Stage 1. `insert` returns a misleading `afterString "X" not found` for a *nonexistent file* (blames the anchor for a missing path); small, to be fixed first after Stage 0. Full plan (Stages 0-4, decisions A/B/C) is in `mcp-server-refactor-plan.md`.

## `apply-patch` now previews by default — SHIPPED BUT NOT LIVE-VERIFIED (2026-09-18)

`dryRun` now defaults to `true`, matching the pattern every other dry-run tool uses (preview, then resend with `dryRun:false` to commit). Exactly one line of real behaviour changed; the existing fuzzy-rescue `confirm:true` + `patchRescueStore` path is untouched. An earlier version of this work invented a bespoke `confirm`/`patchCommitStore` commit mechanism and was **reverted** once it was pointed out that a unified, per-tool-capability edit backend is the decided architecture — an ad-hoc mechanism for one tool would have gone against it. Description text updated in both `mcp-registration.js` and `tool-catalogue.js`. `get-diagnostics` clean. **The four planned live checks (no-`dryRun` previews only; `dryRun:false` applies; `dryRun:false` on a never-previewed patch applies directly; the rescue path is unaffected) were never recorded as run.** Also open: `apply-patch` has a **0% lifetime pass rate** (44 fails, split evenly between `contextMismatch` and `exception`), which is worth investigating separately.

## `B84` lint race: two confirmed `linter-bundle` limitations, upstream issues filed, local fallbacks not implemented (2026-09-16 to 2026-09-17, BLOCKED)

**Scope of impact:** this affects **every** `features.lint` tool (`str_replace`, `insert`, `create-file`, and the rest), not just `create-file`/B84 specifically. B84's own `countOnly` mode is not at fault; it inherited a pre-existing race that was already present, and presumably already silently under-reporting, in every lint-enabled tool.

**1. Tab-open case — one edit behind.** Our `lint-helpers.js` force-triggers `editorLinter.lint(false)` and waits for `onDidUpdateMessages` once. `linter-bundle`'s `lint()` gives each request a number used by an internal staleness guard, but the emitted `did-update-messages` event does not carry it, so we cannot tell whether an event is the completion of the pass we just triggered or the tail of a still-running previous one. Reproduced live: each edit reports the *previous* edit's lint state (a separate `get-diagnostics` call was fresh, so the bug is specific to our force-trigger-and-wait path). A deterministic fix needs upstream to add the number to the event.

**2. No-tab case — a hard architectural wall, not a bug.** A file edited via `bufferForPath` with no open tab gets *zero* lint feedback (not stale — empty), confirmed live and by reading source at two independent layers: `EditorLinter`'s constructor throws unless given a real `TextEditor`, and `linter-eslint`'s own `provideLinter().lint()` independently returns null for anything but a `TextEditor`. This is the documented provider contract, so it very likely holds for every `linter`-service provider. `linter-bundle`'s `linter-indie` service is tab-free but accepts only already-computed diagnostics — no `lintText(path, source)` entry point — so using it would mean running ESLint ourselves.

**Status:** two upstream issues filed against `asiloisad/pulsar-linter-bundle`, both awaiting a maintainer response. Local fallbacks ready but *not implemented*: a trailing-quiet-window debounce filtered on `event.buffer === editor.getBuffer()` (heuristic, not deterministic) for #1, and opening the file in a background tab via `atom.workspace.open(path, {activateItem:false})` for #2. The earlier "no lint output" symptom was initially suspected to be a provider or activation problem; it was not. `linter-eslint` was active and correct throughout, and the cause was the debounce race described above.

## New framework capability: `features.resendlessCommit` — commit a dry-run preview without resending arguments (prototyped on `insert`, 2026-09-18)

**Context:** every dryRun-capable tool already follows the same convention — preview, then the caller resends the *entire* call again with `dryRun:false` to commit. For a large `new_str` or a complex set of anchors, that's real duplicated effort on every single edit. `apply-patch` had grown its own bespoke answer to this for one narrow case (`confirm:true` + `patchRescueStore`, fuzzy-rescue only) — but that's exactly the kind of one-off, tool-specific mechanism `mcp-server-refactor-plan.md`'s "unified edit backend with per-tool capability tickboxes" direction exists to replace. An early attempt this session to solve the same problem by hand-rolling a second bespoke mechanism directly on `apply-patch` was deliberately reverted mid-session once that direction was pointed out — the general capability belongs in `tool-framework.js`, gated by a `features` tickbox like `dryRun`/`lint`/`successNudge` already are, not reinvented per tool. `insert` was chosen as the prototype vehicle per the plan's own insert-first sequencing.

**Mechanism (tool-framework.js, entirely generic — no handler code changes required beyond opting in):**
- A tool declares `features: { resendlessCommit: true }`.
- A new module-level store, `pendingCommits` (keyed by tool name), holds `{ args, filePath, timestamp }`.
- Right after `await handler(args, ctx)` returns, if the tool has the feature and the result carries `dryRun: true` (the existing convention every dryRun tool already returns — no new signal needed), the framework stashes that call's full `args`.
- If the *next* call to that same tool is exactly `{ filePath, commitLastPreview: true }` (no other meaningful args), the framework splices the stashed args back in, forces `dryRun: false`, and re-invokes the handler — which never has to know a splice happened.
- One-shot: cleared on a successful splice-commit, on the handler itself returning `dryRun: false` directly (covers a normal `dryRun:false` call too), and — the staleness guard — cleared for *any* tool's pending entry on a file whenever *any* tool commits to that file, since the previewed state may no longer be accurate.
- Two friendly, specific error paths instead of a crash or silent no-op: `commitLastPreview:true` with nothing pending, and `commitLastPreview:true` naming a different `filePath` than what's actually pending.

**Why `commitLastPreview` and not `commit`:** the first draft used `commit:true`, matching `apply-patch`'s existing shorter precedent. Renamed on request to be self-documenting — the param name itself now states the contract (there must have been a prior preview) rather than relying on the error message to explain it.

**Bugs found and fixed during live verification (four real, distinct issues, not variations of one root cause):**
1. **Required-field coercion.** `insert`'s `new_str` is normally required; a bare `{filePath, commitLastPreview:true}` call arrives with `new_str` coerced to `""` rather than truly absent, which the original splice-detection logic counted as "a real extra argument" and refused to splice. Fixed generically — `undefined`/`null`/`""`/`false` are all treated as "not really provided" for this check, not hardcoded to `new_str` by name, so any future `resendlessCommit` tool with a similarly-optional-but-coercible field works the same way automatically.
2. **Missing nudge in the most common path.** `insert`'s three *inline* dryRun response blocks got the `commitLastPreview` nudge added to their text, but its most-used path — anchor-based inserts (`afterFunction`/`afterSymbol`/`afterString`/`betweenHint`) — goes through a shared helper, `buildInsertPreview()` in `match-engine.js`, added in an earlier refactor and missed entirely by a literal-text grep sweep since its response text is generated once, centrally, not duplicated per call site. Fixed once, at the shared helper, covering all three of its callers.
3. **Zod transport-layer rejection.** The `""`-coercion fix above only helps once a call actually reaches the handler — but MCP's own schema validation runs *before* that, and `new_str: z.string()` (required) rejected a bare `commitLastPreview:true` call outright with a raw "new_str: Required" error, never even reaching `tool-framework.js`'s splice logic. Fixed by making `new_str` `.optional()` at the schema level, with an explicit, equivalent guard added inside the handler body (`if (new_str === undefined) return an explicit error`) so a genuine call that omits `new_str` without `commitLastPreview` still gets the same rejection it always did — the schema relaxation only exists to let the narrow splice-eligible shape through.
4. **Staleness guard didn't cover most tools.** The first version of the cross-tool invalidation sweep lived inside `ctx.commit()` — but `str_replace`, the highest-traffic edit tool in the codebase, doesn't call `ctx.commit()` at all; it builds its return value directly via `buildEditResponse()` and returns it from the handler. A sweep placed only inside `ctx.commit()` therefore missed the majority of the codebase's edit tools' commits, `str_replace` foremost among them — live-tested and confirmed: a pending `insert` preview survived a `str_replace` commit to the same file and (by luck of where the stale anchor happened to still resolve) applied anyway on a later `commitLastPreview:true`. Fixed by moving the sweep to the one place that genuinely sees every tool's result regardless of internal path — the same post-handler block where stash-detection already lives — triggered by any `dryRun: false` result with a resolved `filePath`, deliberately *not* gated on the committing tool's own `resendlessCommit` support (a plain `str_replace` must still be able to invalidate `insert`'s pending preview). The original `ctx.commit()`-based sweep, now fully redundant, was removed rather than left as a second parallel mechanism. A scoping bug in the first draft of this fix (`path.resolve` called where `path` wasn't in scope, which would have thrown on every single commit in the codebase) was caught and fixed before it ever reached a restart.

**Verified live, all cases, post-restart, in order:** (a) a plain call with no `dryRun`/`commitLastPreview` — unaffected, writes immediately, confirming the feature is a true no-op unless a real preview occurred. (b) `dryRun:true` — previews correctly, response text includes the `commitLastPreview:true` shortcut (confirmed on the `buildInsertPreview`-backed anchor path specifically, the one that was missing it). (c) `insert({filePath, commitLastPreview:true})` immediately after — spliced the stashed args and applied the exact previewed insert, confirmed via `read-file` showing the exact previewed content at the exact previewed location, with zero `new_str` resent in that final call. Regression-checked a second time after the staleness-guard fix, still passes. (d) `commitLastPreview:true` with nothing pending — friendly, specific error, no crash. (e) `commitLastPreview:true` naming a different file than what's pending — friendly error correctly naming the actual pending file, refuses rather than misapplying. (f) staleness guard — `insert` dryRun-previewed on a file, `str_replace` committed to that same file, then `commitLastPreview:true` correctly refused with "no pending preview" rather than applying a stale insert; confirmed via `read-file` that no stale content landed.

**Status:** closed and live-verified for `insert`. `get-diagnostics` clean throughout on every touched file (`tool-framework.js`, `mcp-registration.js`, `match-engine.js`, `tool-catalogue.js`) after all fix rounds. This went through an unusually high number of restart-and-retest cycles — every one of them surfaced a genuinely new, real bug rather than a false alarm, which is worth keeping in mind as a caution for the next tool that adopts this feature: budget for iteration, not a single clean pass. `apply-patch`'s own bespoke `confirm`/`patchRescueStore` mechanism (fuzzy-rescue only) is a reasonable candidate to migrate onto this now-proven general mechanism instead, unifying the two — not started, suggested as a follow-up rather than pursued unprompted.

## `get-region` and `read-lines` merged into `read` and retired (2026-09-18)

**Context:** `get-region` and `read-lines` were two separate, largely overlapping read-side tools — `get-region` did content-anchor-pair reads (`startContent`/`endContent`, substring match), `read-lines` did line-number and symbol-based reads (`inFunction`, `nearLine`+`radius`, `startLine`+`endLine`, `afterString`, `betweenHint`) via its own hand-rolled matching rather than the shared `resolveScope()`/`matchContentEngine()` engine. Both had real but incomplete hint coverage — `read-lines` had no `afterFunction`/`beforeFunction`/`afterSymbol`/`beforeSymbol`/`occurrence`/`fuzzyWhitespace`/`fuzzyContent`/`regex`, and `get-region`'s own `occurrence` param existed in schema but had zero real-world uses and no real ambiguity guard behind it.

**Change:** built `read` as a single generic anchor-based read tool on `resolveScope()`/`matchContentEngine()`, covering every mode either source tool had plus the previously-missing hints, and added a local substring-fallback (`findSubstringInLines()`) so `get-region`'s original "unique text at or near the start/end" partial-line matching semantics were preserved rather than silently tightened to exact full-line matches. After `read` was built additively and live-verified against its own fixture, `get-region` and `read-lines` were removed outright rather than kept as alias wrappers — `read` is now the only entry point for anchor/line-based reads (`read-file` remains separate — whole-file/paginated dump, a different tool class, untouched by this merge).

**Bug caught and fixed before the tools were retired:** the pair-anchor mode's first draft called `matchContentEngine` directly for `startContent`/`endContent`, which does full-line exact-equality matching — a real, silent regression from `get-region`'s original substring behavior (a caller passing partial-line text, which `get-region`'s own description explicitly invited, would have gotten a false "not found"). Caught via live testing before the aliasing/retirement step, so no existing caller was ever exposed to it. Fixed with a substring-per-line fallback that only engages when `matchContentEngine`'s own attempts find nothing — a genuine ambiguity result from the engine is trusted as-is and never masked by a lucky substring hit landing on just one line elsewhere.

**Housekeeping — stale description text fixed across the file:** every other tool's description or inline error/nudge message that referenced `read-lines` by name (`str_replace`'s failure diagnostics, `insert`'s positional-hint warnings, `read-file`'s truncation note, `grep-file`/`grep-project`/`file-line-count`'s "follow up with" pointers) was updated to point at `read` instead, so no user-facing text references a tool name that no longer exists. `read`'s own header comment, which still described itself as an "additive first step" pending a future alias conversion, was updated to reflect that the merge is now complete rather than in progress. Comments explaining *why* the substring fallback exists (referencing `get-region`'s original behavior as historical context, not as a live tool) were left as-is — they remain accurate.

**Not yet done at write time, now resolved:** this edit touched `mcp-registration.js` and needed a restart before it could be confirmed live. After restart, `list-tools` initially still showed `get-region`/`read-lines` as present and `read` as absent — this turned out **not** to be the ordinary stale-process hazard (a genuine restart had already happened), but a second, independent bug: `tool-catalogue.js` is a separate file that `list-tools` reads its metadata from, and it still had the old entries because the original merge work only touched `mcp-registration.js`. Fixed by updating `tool-catalogue.js` directly — removed the `get-region`/`read-lines` entries, added `read` (group `edit`, matching its actual handler registration), and fixed two more stale `read-lines` mentions in that file's own `list-project-functions`/`file-line-count` descriptions. Confirmed via `list-tools` post-fix: `read` present with correct description and group, `get-region`/`read-lines` fully absent, all cross-references correct.

**Process note for future tool renames/retirements:** `mcp-registration.js` holds the real implementation and its own inline description, but `tool-catalogue.js` is an independent second source of truth that `list-tools` specifically depends on — a rename, port, or retirement needs both files updated, and a project-wide grep for the old tool name (not just a check of `mcp-registration.js`) should be a standard last step before considering any such change closed.

**Status:** closed, source-confirmed and live-confirmed post-restart. Universal hint-naming cleanup (`old_str`/`afterContent`+`beforeContent`/`expectedContent`/`startContent`+`endContent`/`matchString` → one canonical name) remains separate, later, not started.

## `replace-function-body` ported onto the shared match-engine.js, live-verified (2026-09-18 code and verification)

**Context:** `replace-function-body` was fully hand-rolled — its own inline `afterString`/`betweenHint` resolution, its own `occurrence <= 1` ambiguity gate (the same pre-fix convention the `occurrence:1` off-by-one entry below closed everywhere else), and its own call into `findFunction()` (`tree-sitter-symbols.js`) for the actual function lookup. It also carried an `inFunction` parameter with a different, narrower meaning than every other tool on the shared engine: rather than "the function itself" (as `inFunction` means for `str_replace`/`insert`/`delete`/`replace-block`), it meant "restrict the target-name lookup to *inside* this other named function" — an outer-container filter, not an anchor. `afterFunction`/`beforeFunction`/`afterSymbol`/`beforeSymbol` were present in the schema and destructured in the handler but never actually consulted — dead schema, the same class of gap `replace-block`'s port (see entry below) found and fixed for its own hints.

**Decision — drop `inFunction`'s outer-container meaning rather than reconcile or rename it:** confirmed via `get-edit-stats` that `inFunction` had 0 real lifetime uses on this tool across 1486 lifetime edit ops project-wide, and 0 of `replace-function-body`'s 8 lifetime fails were `ambiguous` (all `notFound`) — no evidence any real duplicate-name case ever needed it. Structurally, it was never a real anchor to begin with: every other hint in the schema can resolve a position on its own, but this one only ever modified an already-otherwise-supplied target name (parsed from `newBody`'s own signature line) — a filter, not an anchor. Further, C doesn't allow two function *definitions* sharing a name in one translation unit, so the scenario this hint existed to disambiguate — two real nested bodies with the same name — is close to impossible in valid C, not just empirically rare here. Removed outright, not renamed/preserved. Post-port, `inFunction` on this tool now means what it means everywhere else on the shared engine — "the function itself" — consistent with `str_replace`/`insert`/`delete`/`replace-block`.

**Change:** added `matchFunction(fnName, {allLines}, scope, opts)` to `match-engine.js`, after `matchBlock` and before `applyEdit()` (STEP 4), exported alongside it. Given a `scope` from `resolveScope()` and a `symbols` array passed in via `opts` (reuses the handler's own `getSymbols()` call rather than re-parsing), filters symbols by `name === fnName` and `startRow` within the resolved scope, sorts by `startRow`, then applies the same `occurrence == null`-ambiguous / `occurrence:N`-explicit convention as `matchContent`/`matchBlock` — refusing with the candidate lines rather than ever silently picking one. No anchor-scan or brace-count needed at all (unlike `matchBlock`), since tree-sitter symbol boundaries (`sym.startRow`/`endRow`) are already exact. Returns the same shape `matchBlock` does (`matchLine`/`matchEndLine`/`actualLines`/`sig`/`kind`), so `applyEdit()`/`buildFailResponse()` work on it unmodified. `replace-function-body`'s handler in `mcp-registration.js` was rewritten to: `resolveScope()` → `matchFunction()` → dryRun preview → `applyEdit()` → `buildEditResponse()`, dropping the old inline `afterString`/`betweenHint` resolution, the old outer-container `inFunction` block, and the old `occurrence <= 1` gate entirely. This also gives the tool the B39/B40 drift/verify safety net on its commit path for free, same as `replace-block`'s port.

**Behavior change, not just a refactor:** `afterFunction`/`beforeFunction`/`afterSymbol`/`beforeSymbol` were already present in the schema and destructured in the old handler, but never actually consulted for disambiguation — dead parameters. Post-port, all of them are live and genuinely scope the search, same finding as `replace-block`'s port below.

**Bug caught and fixed before ship (source-inspection, not a live failure):** the first draft of `matchFunction` read `scope.symbols`, assuming `resolveScope()`'s success return carried the full symbols array. Grepped every `symbols` reference in `match-engine.js` before committing and confirmed `symbols` only ever appears inside `scope.ERROR` objects (diagnostic use), never in a success return. Fixed by passing `symbols` in via `opts` instead, computed once by the handler.

**Verified live (2026-09-18), post-restart** against a purpose-built fixture (`test/rfb_port_verify_test.c`): (a) simple single-match case — dryRun preview and commit both correct, no `[signatureChanged]` tag on a body-only change; (b) ambiguous same-name case (`scopeDup`, two definitions) — omitted `occurrence` correctly refuses with both candidate lines listed and the full hint list (`occurrence`/`afterString`/`afterFunction`/`afterSymbol`/`betweenHint`), `occurrence:1` now resolves directly to the first definition, `occurrence:2` resolves to the second (regression check, no issue); (c) previously-dead hints — `afterFunction` and `afterSymbol` (tried independently, same anchor) both correctly scoped to the definition *after* the anchor rather than falling back to a whole-file/first-match default, proving the wiring is real; (d) a function preceded by an 11-line doc comment — matched the full body (signature through closing brace), not just the signature line, confirming a previously-parked, unrelated `read`/`inFunction` anomaly on a different symbol in a different file does not reproduce via `matchFunction`; (e) `[signatureChanged]` tag fired correctly on a real signature change and was correctly absent on a body-only change; (f) `applyEdit()`'s drift/verify safety net was transparent across all 4 real commits made this session — `check-struct` on the fixture post-all-edits reports fully clean (braces balanced, no unclosed comments, `#if` depth 0).

**Restart note:** the code for this port was written in an earlier session; that session's first live-test attempt (before any restart) failed with `matchFunction is not a function` — confirmed by source inspection to be the already-documented stale-server hazard (editing `mcp-registration.js`/`match-engine.js` needs a real restart, not a reload), not a code defect. A user-initiated restart resolved it immediately; the first call afterward worked with no further issues, and no code changes were needed in the verification session itself.

**Status:** closed. Universal hint-naming cleanup (`old_str`/`afterContent`+`beforeContent`/`expectedContent`/`startContent`+`endContent`/`matchString` → one canonical name) remains separate, later, not started.

## `replace-block` ported onto the shared match-engine.js, live-verified (2026-09-17 code / 2026-09-18 verification)

**Context:** `replace-block` was fully hand-rolled — its own scope resolution (`findFunctionInBuffer`, `resolveAnchor`, `resolveStringPosition`), its own anchor-scan loop, its own `occurrence <= 1` ambiguity gate (the same pre-fix convention the prior entry above closed everywhere else), and its own brace-counting logic — despite a header comment claiming it was "migrated to Tool Framework," which turned out to mean only the `registerMcpTool` registration wrapper (`dryRun`/`lint`/`consecutiveFailureCounter`), not the matching engine. Confirmed by direct source inspection that none of its scope resolution went through `resolveScope`/`matchContentEngine`.

**Change:** added `matchBlock(anchor, {allLines}, scope, opts)` to `match-engine.js`, placed after `matchContent` (STEP 3) and before `applyEdit()` (STEP 4). It reuses `resolveScope()` for all hint resolution (`inFunction`/`betweenHint`/`afterFunction`+`beforeFunction`/`afterSymbol`+`beforeSymbol`/`afterString`+`beforeString`/`afterLine`+`beforeLine`), then does its own occurrence-aware anchor-line scan within the resolved scope (same `occurrence == null`-ambiguous / `occurrence:N`-explicit convention as `matchContent` — no `occurrence <= 1` reintroduced), then brace-counts forward to the matching close. Returns `matchLine`/`matchEndLine`/`actualLines` in the same shape `matchContent` returns, so `applyEdit()` and `buildFailResponse()` work on it unmodified. `replace-block`'s handler in `mcp-registration.js` was rewritten to: `resolveScope()` → `matchBlock()` → dryRun preview → `applyEdit()` → `buildEditResponse()`. Brace-matching itself is unchanged, just relocated into `matchBlock()`. `braceMatchFailed` keeps its own bespoke error message rather than being folded into `buildFailResponse`'s anchor-not-found/ambiguity shape, since it's a genuinely different failure class. This also gives `replace-block` the B39/B40 drift/verify safety net on its commit path for free, which the old hand-rolled `setTextInRange` call never had.

**Behavior change, not just a refactor:** `afterFunction`/`beforeFunction`/`afterSymbol`/`beforeSymbol`/`afterLine`/`beforeLine` were already present in the tool's schema and destructured in the old handler, but the old hand-rolled if/else chain only ever checked `inFunction`/`betweenHint`/`afterString` — the rest were silently ignored dead parameters. Post-port, all of them are live and actually scope the search.

**Verified live (2026-09-18)** against a purpose-built fixture (`test/replaceblock_verify_test.js`): (a) simple single-match anchor+brace block — dryRun preview and commit both correct; (b) ambiguous anchor (same string in two blocks) — omitted `occurrence` correctly refuses with the candidate line list, `occurrence:1` now resolves directly to the first match (confirms the `occurrence == null` fix carried through this port correctly), `occurrence:2` still resolves correctly (no regression); (c) previously-dead hints — built a sharper test than a single anchor allows: the same ambiguous anchor string duplicated across two sibling functions, then `afterFunction` and `inFunction` each targeted against it independently. Both resolved to two different, correct matches with no ambiguity error, proving the scoping is genuinely wired in rather than schema-present-but-ignored; (d) `braceMatchFailed` — an anchor with no following `{` produces its own distinct error with the anchor line and surrounding context, doesn't fall through to the wrong error shape or crash. `check-struct` and `get-diagnostics` clean throughout (0 errors; only the fixture's deliberately-unused-var/undef warnings). `beforeFunction`/`afterSymbol`/`beforeSymbol`/`afterLine`/`beforeLine` were not individually exercised — `afterFunction`+`inFunction` were enough to confirm the shared `resolveScope` wiring is real; lower priority to test the rest exhaustively unless a bug surfaces. `applyEdit()`'s drift/verify safety net was not actively observed under real drift in this session (nothing else touched the file concurrently) — expected to be transparent per how it behaves for the other tools, but not directly exercised here.

**Status:** closed.

## `occurrence:1` off-by-one fixed and live-verified — explicit occurrence:1 no longer indistinguishable from omitted (2026-09-17)

**Problem:** every ambiguity guard across the shared matching infrastructure (`resolveStructuralAnchor` in `buffer-helpers.js`; `resolveScope`'s `inFunction`/`afterFunction`+`beforeFunction`/`afterSymbol`+`beforeSymbol`/`afterString`+`beforeString` branches and `matchContent`'s regex and fuzzy/exact paths, both in `match-engine.js`) used the same `occurrence > 1` / `occurrence <= 1` shape: every handler defaulted `occurrence = 1` in its own destructuring, so an omitted `occurrence` and an explicitly-passed `occurrence:1` were indistinguishable by the time they reached these checks. Result: `occurrence:1` was always treated as ambiguous whenever more than one match existed — it was structurally impossible to ever select the first of several matches without first hitting the ambiguity refusal and retrying with `occurrence:2`+ (which worked correctly). Surfaced while live-testing the new `delete` tool's `sectionHint` mode (see previous entry) against a file with two similarly-named banners.

**Corrected semantics (per PJ, deliberately distinct from a naive "just remove the check"):** omitted `occurrence` with more than one match still safely refuses and lists the candidates — this is the important safety behavior and was explicitly preserved, never weakened. Only an *explicit* `occurrence:1` changes: it now resolves directly to the first match, exactly as `occurrence:2`+ already did.

**Fix:** removed the `= 1` handler-level defaults in `insert` and `delete` (`mcp-registration.js`) so `undefined` actually propagates instead of being pre-collapsed. In `buffer-helpers.js`/`match-engine.js`, every ambiguity guard changed from `occurrence <= 1` (or `occurrence > 1` for the inverse) to `occurrence == null` (`occurrence != null`), and the two `matchContent` indexing lines changed to `occurrence ?? 1` so a single match with `occurrence` genuinely omitted still resolves. `str_replace` (never used this shared code — confirmed via B32's earlier gap analysis and a direct call-site check), `replace-block`/`get-region` (own hand-rolled matching, confirmed by inspection — `get-region` has its own `findAnchorInLines`), and `tree-sitter-symbols.js`'s `findFunction` (a different, non-guarded pattern used only for read-side navigation, not edit safety) were deliberately left untouched — out of scope, no bug present.

**Bonus cleanup:** `insert-function-doc`'s `hintLine` disambiguation had a hand-built `bestIdx === 0` bypass, comment-tagged `[B64 follow-on]`, that hand-constructed a scope object specifically to work around this exact bug rather than calling `resolveScope`. Now dead weight once the source fix landed — simplified to call `resolveScope` uniformly for every `bestIdx` including 0; comment updated to explain the history.

**Verified live** with a throwaway fixture (two similarly-named section banners, a duplicate function name) against both `delete` (`sectionHint`) and `insert` (`afterFunction`): omitted `occurrence` still correctly refuses with the candidate list; `occurrence:1` now resolves directly (the fix); `occurrence:2` still resolves directly (regression check). `get-diagnostics` clean (0/0/0) on all three touched files before and after the `insert-function-doc` cleanup.

**Status:** closed.

## `delete` tool shipped — consolidates `delete-line`, `delete-line-range`, `delete-block` into one tool with 5 match modes, live-verified (2026-09-17)

**Change:** per a spec drafted, reviewed, and revised together with PJ (including catching an early draft's `content` param name as itself a third redundant synonym for `old_str`/`afterContent`+`beforeContent` before settling on `matchString`), `delete-line`, `delete-line-range`, and `delete-block` were removed and replaced with a single `delete` tool exposing a 6-rung decision ladder: `sectionHint`/`preprocBlock` (+`preprocSide`) → `inFunction` (whole function body) → `startContent`+`endContent` (+`inclusive`) → `matchString` (new — single-block match-and-delete, delegating to the same `resolveScope`/`matchContentEngine`/`buildFailResponse` pipeline `insert`'s `afterContent`/`beforeContent` and `str_replace`'s `old_str` already share, not new matching logic) → `startLine`+`endLine` (+`expectedContent` verification). `delete-line` folded in via `startLine == endLine`. Stats consolidated into a single `delete` bucket in `edit-stats.js` (mode-level history from the three old buckets not preserved, per PJ's call) with `matchString` added to tracked hint keys.

**Bug caught and fixed before ship:** the first draft's `matchString` mode called `buildFailResponse` with an invented parameter shape that didn't match any real call site in the codebase, and was missing the `scope.error` early-return check every other `resolveScope` caller has. Fixed to match the established `{ tool, ctx: { consec, allLines, text }, scope, needle, isCodeFile }` signature before shipping.

**Verified live post-restart** against a purpose-built fixture (section banner, `#ifdef` block, named function, `START_BLOCK`/`END_BLOCK` markers): all 6 modes exercised via `dryRun`, including the `inclusive:false` variant and `expectedContent`'s both success and mismatch-rejection paths; two real (non-dry-run) commits confirmed the actual write path end-to-end, not just the preview path. `get-edit-stats` confirmed the three old tools are fully absent from lifetime stats and the merged `delete` bucket is tracking correctly.

**Found, not fixed here (see next entry above — now closed separately):** the `occurrence:1`-always-ambiguous bug in `resolveStructuralAnchor`, hit while testing `delete`'s `sectionHint` mode against a file with two similarly-named banners.

**Status:** closed.

## B32 re-scoped — gap analysis found no bug to port, but ported B39/B40's write-safety checks into match-engine.js's applyEdit() (2026-09-17)

**Context:** Went looking to finally do the B32 str_replace-onto-match-engine port (str_replace: 2778+ lifetime hits, ~1100-line hand-rolled handler — much larger than match-engine.js's own header comment estimate of "~350 lines"). Before touching the highest-traffic tool in the file, did a full behavioral gap analysis first: read str_replace's entire handler end-to-end and compared every piece of its matching/ambiguity/commit logic against `match-engine.js`'s equivalents.

**Finding — the original premise (B32's addendum, "str_replace silently resolves ambiguous matches") is stale.** That bug is already fixed, independently, by **B38** (2026-07-20, plain-string path) and **B57/B58** (2026-09-12, `fuzzyWhitespace`/`fuzzyContent`/`regex` paths) — none of this history was previously written up as closing B32's motivating bug, it was scattered across separate bug-number entries. str_replace's hand-rolled ambiguity guards are correct and independently battle-tested; porting them onto the engine's equivalent (already-correct) guard would be pure deduplication, not a bugfix, at real risk to the file's most-used tool.

**Finding — going the other direction, match-engine.js was actually missing two things str_replace has and needed:** **B39** (buffer-drift re-check between match-time and write-time — a fast successive edit can shift line numbers before the write happens) and **B40** (byte-for-byte verification of the live buffer's actual content at the write target immediately before writing). `match-engine.js`'s `applyEdit()` previously did a bare `setTextInRange()` with neither check.

**Change — ported B39/B40 into `applyEdit()`, adapted from str_replace's character-offset version to this engine's row-based match shape:** compares live buffer lines at `[matchLine, matchEndLine]` against `match.actualLines` (a field `matchContent()` already returns); on mismatch, attempts to relocate by searching the live buffer for the same `actualLines` block and retries verification at the new location; if that also fails, refuses and returns `{ error: 'driftUnrecoverable' | 'verifyFailed' }` instead of writing. Verification is entirely opt-in — skipped with no behavior change if `match.actualLines` isn't populated — so this is a pure safety upgrade, never a new hard requirement on the calling convention.

**Important — this port is currently inert.** Traced every call site of `resolveScope()`/`matchContentEngine()` across the codebase (`insert`, `apply-patch`'s hunk rescue, `delete_block`, `insert-function-doc`): all of them write via their own direct `buffer.setTextInRange()` calls using `matchLine`/`matchEndLine` from the match result — **none of them call `applyEdit()` itself**. `applyEdit()` has been dead code since it was written; this port doesn't change that, it just means the function is safer/more complete whenever a future caller (or a real B32 str_replace port, if ever revisited) adopts it.

**Verified** via a standalone test (`test/apply_edit_b39_b40_verify.js`, deleted after running) against a mock buffer object — no live tool call was possible since nothing calls this function yet. 13/13 assertions passed: normal no-drift write; drift with the target block still findable elsewhere (relocates and succeeds); drift with the block gone entirely (refuses, buffer untouched); multi-line ranges; delete (`new_str:''`); and the no-`actualLines`-provided case (verification skipped, behaves exactly like the old bare version). `node -c` confirms the file is syntactically valid.

**Status:** B32 itself remains explicitly NOT pursued — the gap analysis found no correctness gain and real risk, so the plan doc's "hold off" decision stands, now on firmer evidence rather than an assumption. This entry closes out the useful side-effect of that investigation (the applyEdit() hardening) as its own small, independently-verified change.

## T1 fixed — `apply-patch`'s hunk fuzzy-rescue migrated off `findAnchor` onto match-engine (2026-09-12, backfilled to CHANGELOG 2026-09-17)

**Change:** `apply-patch`'s fuzzy-rescue path (triggered when the initial unified-diff apply fails on context mismatch) previously re-located each hunk's anchor via the old bespoke `findAnchor(buffer, anchor, { afterRow: searchAfter })`. Migrated onto `resolveScope()`/`matchContentEngine()` — same framework `insert` got under T2 — using the `afterRow` passthrough added to `resolveScope()` specifically to unblock this and T3. Format and behavior are unchanged from the caller's perspective: this was purely an internals swap, not a rebuild (the T1 "build a new `block-edit` tool" plan was investigated and explicitly shelved in favor of this narrower scope — see the 2026-07-20 decision entry below).

**Bugfix bundled with the migration:** the anchor-line filter previously dropped any context line with `trim().length <= 2`, intended to skip near-empty lines but incidentally also dropping short-but-structurally-meaningful lines like a bare `{` or `}`. That was harmless for the old `findAnchor`'s representative-sampling search, but `matchContentEngine`'s `scanBlock` requires anchor lines to be consecutive in the buffer — dropping a middle line (e.g. the `{` between a function signature and its body) broke that adjacency and caused the anchor to silently fail to match content that was actually present. Fixed to only drop genuinely empty lines, preserving adjacency.

**Inherited for free:** hunk-rescue now shares the same ambiguity guard (B41-class) as every other match-engine tool — a hunk whose context matches more than one location in the buffer is now reported as ambiguous (with the candidate line numbers) instead of the old fuzzy-rescue silently picking one.

**Status:** closed. This was the last remaining piece of T1's revised scope. Combined with T3's own migration (`delete_block`, closed 2026-09-17 — see above), `findAnchor` is now fully retired from the codebase.

## `findAnchor` fully retired — `delete_block` ported onto match-engine, live-verified (2026-09-17)

**Change:** `delete_block`'s `startContent`/`endContent` anchor lookups (the last two live callers of the old bespoke `findAnchor()` helper in `buffer-helpers.js`, per the retirement plan's caller table) ported onto the shared `resolveScope()`/`matchContentEngine()` framework — same `afterRow` passthrough / adapter-shape pattern (`hit = { row, matchedRows, strategy }`) T1 already proved for `apply-patch`'s hunk rescue. `findAnchor()`'s function body and its export removed from `buffer-helpers.js`; the now-unused import removed from `mcp-registration.js`.

**Bug fixed as a side effect:** previously only `startContent` had any ambiguity check (a separate bespoke `ambiguityCheck()` call), and `endContent` had none at all — a duplicate `endContent` string in scope would silently resolve to the first match with no warning. `matchContentEngine()`'s native ambiguity guard now covers both anchors; the old bespoke `ambiguityCheck()` call was removed as redundant/superseded. All existing custom failure-message formatting (the "here are the lines after startContent" preview, `smartSuggestion` calls) was preserved as-is — this was a matching-internals swap, not a UX rewrite.

**Verified live post-restart** with a purpose-built fixture (`test/t3_delete_block_verify_test.js`, two functions each containing an identical `// BLOCK_MARKER start` / `// BLOCK_MARKER end` pair): an unscoped `delete_block` call correctly reported startContent as ambiguous instead of silently deleting the first match; the same call scoped with `inFunction:'beta'` correctly resolved to and deleted only `beta`'s block, leaving `alpha`'s identical-looking block fully untouched. Confirmed the restart actually landed the change (not testing stale cached code) via the live lint-suffix response on the real delete commit.

**Status:** closed. `findAnchor` retirement (tracked in the refactor plan's "`findAnchor` retirement" section) is now complete — both previously-remaining callers (`apply-patch` under T1, `delete_block` under T3) are migrated. No remaining call sites reference the function; only comments mention the old name for historical context.

## 2026-09-17 — `read-file` pagination fix live-verified (large files no longer hard-fail)

**Problem:** `read-file` had no size guard — it returned a file's entire content regardless of size and simply hard-failed with a generic "tool result too large" error past roughly 1MB, with no truncation, pagination, or way to request the rest. Hit live reading `CHANGELOG.md` at 1032 lines.

**Fix:** added an optional `offset` (default 0) to `read-file`'s input schema. The handler now slices output into 2000-line pages instead of returning the full line array unconditionally. When a file exceeds one page, the response is prefixed with a truncation note (`"⚠️ Large file — showing part N of M (lines X-Y of Z). Call again with offset:<next> for the next part."`, or "This is the last part." on the final page), plus a pointer to `read-lines` for callers who only need a section. New response fields (`returnedLines`, `offset`, `truncated`, `totalPages`, `currentPage`) let a caller page programmatically without re-parsing the warning text. Description text updated in both `mcp-registration.js` and the separate `tool-catalogue.js` summary copy.

**Verified:** 4 acceptance tests, no restart needed this session (fix was already live). Against `lib/mcp-registration.js` (7358 lines): no-offset call correctly returned part 1 of 4 (lines 1-2000) with the right truncation note and `offset:2000` hint; `offset:2000` correctly picked up at line 2001 (part 2 of 4); `offset:6000` correctly returned the last page (lines 6001-7358, part 4 of 4, "this is the last part," ending exactly at true EOF with no off-by-one). Regression check against `lib/schema.js` (59 lines) returned the full file with zero truncation note and an unchanged response shape.

**Status:** closed — all "not yet done" items from the original fix (restart+cache-clear, first/mid/last page boundaries, small-file regression) are now confirmed. The 2000-line-per-page threshold itself was a conservative guess rather than a measurement against the actual ~1MB byte cap — left as an open nice-to-have, not blocking.

## `grep-project` unscoped-search timeouts fixed — return-with-truncation instead of gather-then-truncate

**Problem:** an unscoped `grep-project` (no glob) against a large project — notably one with a big nested codebase like the full Ghidra C++ source tree — could time out entirely ("No result received... after waiting 4 minutes"), observed alongside elevated Pulsar memory (~7GB) and tree-sitter WASM parser crashes. The search was gathering every match across every file before truncating the response, so the full unscoped scan had to complete (and hold the full match set in memory) regardless of how large the eventual truncated response would be.

**Fix:** `grep-project` now truncates as it goes rather than gathering all results first and truncating afterward — the scan stops once the response's match/result cap is reached instead of continuing to walk the rest of the project. This avoids doing (and holding in memory) far more work than the response will ever return.

**Status:** closed. Scoping searches with an explicit `glob` remains good practice for precision, but is no longer required as a timeout workaround for large unscoped searches.

## B44 fixed and verified — `resolveStructuralAnchor` silent-ambiguous-match bug (2026-09-12)

**Bug fixed — `resolveStructuralAnchor` (`buffer-helpers.js` L49-119) had no ambiguity guard, same silent-wrong-location-write bug class as B38/B41 but in a separate, never-audited code path:** used by `insert`'s `sectionHint`/`preprocBlock` branch and `delete-block`'s equivalent — both call this helper directly rather than going through `match-engine.js`. Its `sectionHint` and `preprocBlock` branches matched via case-insensitive substring against every line and `return`ed on the *first* hit, with no collection of further matches, no ambiguity check, and no `occurrence` param in the function signature at all. A file with two section banners or two preproc blocks whose keyword/macro-name text shared a substring (e.g. `sectionHint:'Wi-Fi'` matching both `/* ---- Wi-Fi Config ---- */` and `/* ---- Wi-Fi Legacy ---- */`) would silently resolve to whichever appeared first and commit there with zero warning.

**Reproduced live** with a purpose-built fixture (`test/b44_structural_anchor_ambiguity_test.c`, two overlapping section banners and two overlapping preproc blocks, kept in-repo as a regression fixture): `sectionHint:"Wi-Fi"` and `preprocBlock:"CONFIG_WIFI_NEW"` (each a substring of two real anchors in the fixture) both confirmed silently resolving to the first match with dry-run previews giving no indication a second match existed.

**Fix:** both branches now collect every match instead of returning on the first hit, gained an `occurrence` param (default 1), and return `{ ambiguous: true, matches: [...] }` when `matches.length > 1 && occurrence <= 1` — same shape/pattern as `match-engine.js`'s `resolveScope` ambiguous branches. Both call sites (`insert`, `delete-block`) updated to pass `occurrence` through and surface a dedicated ambiguous-match error distinct from not-found, with a new `fails.anchorAmbiguous` stat.

**Verified live post-restart** against the fixture: `sectionHint:"Wi-Fi"` and `preprocBlock:"CONFIG_WIFI_NEW"` now correctly report both match lines instead of silently resolving to the first; `occurrence:2` correctly disambiguates to the second match; a full unique-name hint (`"Wi-Fi Config"`) resolves normally with zero added friction; `delete-block` inherited the fix automatically via the shared helper, with no separate patch needed there.

**Restart note:** editing/saving `buffer-helpers.js` and `mcp-registration.js` via headless `str_replace` (files not open in any tab) did not reliably trigger the server's package-reload file-watcher this time — a manual Pulsar restart was required before the fix took effect, a previously undocumented case distinct from the in-tab-save reload path assumed by earlier restart-hazard notes.

**Left open:** wiring `sectionHint`/`preprocBlock` as a proper `resolveScope()` branch in `match-engine.js` — actually consolidating into the shared framework rather than fixing the bug in place at `buffer-helpers.js` — was deliberately not done as part of this fix (fix-then-port, not port-then-fix). Whether `delete-block` ever joins the shared `match-engine.js` backend remains a separate, undecided architecture question.

## T3 fixed and verified — `delete-line-range` raw-line path gains content verification (2026-09-12)

**Gap fixed — `delete-line-range`'s raw `startLine`/`endLine` path had no content verification at all**, unlike `str_replace` which even in its weakest `afterLine` fallback mode still requires `old_str` to match inside a narrowed window. `delete-line-range`/`delete-block` both had ~100% lifetime hit rates, so this wasn't "these tools are broken" — it was one narrow, specific gap: nothing stopped a raw line-range delete from silently removing the wrong lines if line numbers had drifted since they were last read.

**Fix:** added an optional `expectedContent` param to `delete-line-range` (schema, handler destructuring, and a new verification block after the existing bounds checks). Fires only when `expectedContent` is passed (opt-in — doesn't break existing lifetime callers) and only on the two flagged gaps: `_resolvedVia === 'positional'` (raw `startLine`/`endLine`) or `'afterString+endLine'` (the half-drift-immune case where `afterString` only pins `startLine`, `endLine` stays raw). On mismatch, returns a loud error showing the actual content of the target range plus a `smartSuggestion` nudge — same shape as `insert`'s `onLine`+`expectedContent` check and B44's ambiguous-match errors. New stat key: `fails.expectedContentMismatch`. Both description strings (the live decision-ladder text and the `tool-catalogue.js` summary) updated to document and recommend it.

**Verified live post-restart** against the B44 fixture: a deliberate content mismatch on a line range is correctly blocked with the actual content shown; a real matching string passes through with a normal preview; calling with no `expectedContent` at all (the existing-caller pattern) is completely unaffected — zero regression.

**Status:** closes the last "confident wrong-location write, zero verification" gap in the edit-tool family — B38 fixed it in `str_replace`, B44 fixed it in `resolveStructuralAnchor` for `insert`/`delete-block`'s `sectionHint`/`preprocBlock`, this closes it for `delete-line-range`'s raw path. `delete-block` was deliberately left untouched, out of scope for this pass — whether it ever joins the shared `match-engine.js` backend remains open.

## 2026-09-17 — Migration audit gap-fix (`delete-line`, `add-comment`) live-verified with disk-level confirmation

**Verified:** the two real auto-save gaps found in the 2026-09-16 migration audit (`delete-line` and `add-comment` mutated the buffer directly and returned without ever triggering a save) were fixed same-session by migrating both onto `buildEditResponse()`, following the same pattern as their already-safe siblings (`delete-line-range`, `insert-function-doc`/`replace-block`). This entry records live verification post-restart.

**Method:** for each tool, created a fresh test file, made an edit, then called `close-file` with `save:false` (deliberately discarding any unsaved buffer state) before reading the file back from disk — ruling out a false-positive from `read-file`'s live-buffer preference, which every prior verification in this project had relied on instead.

**Result:** both edits were present on disk after the tab was closed without an explicit save — `delete-line-range`'s deletion and `add-comment`'s inserted block comment both survived, confirming the `buildEditResponse` migration genuinely saves rather than just returning a success message.

**Status:** closes the full migration-audit arc — audited all 13 `category:'edit'` tools, found 11 already safe (via `ctx.commit()` or direct `buildEditResponse()` calls, all exit branches checked), found and fixed 2 real gaps, now both live-verified with disk-level confirmation rather than live-buffer re-reads.

## 2026-09-16 — Auto-save migration audit: 2 real gaps found and fixed (`delete-line`, `add-comment` were not persisting edits)

**Bug found — `delete-line` and `add-comment` mutated the buffer directly and returned without ever calling `buildEditResponse()` or `ctx.commit()`:** a full audit of all 13 `category:'edit'` tool registrations (prompted by confirming `str_replace`'s auto-save coverage via a separate, non-`ctx.commit()` route through `buildEditResponse()`) found these two were the only tools that never reached either save path. `delete-line` (already deprecated in favor of `delete-line-range`) called `buffer.deleteRows()` directly; `add-comment` (Ghidra RE block-comment tool, not deprecated, actively used) called `ctx.buffer.insert()` directly. Both returned a plain `content: [...]` response afterward with zero persistence — an edit made via either tool was silently buffer-only unless something else later saved the buffer.

**Fix:** migrated both onto `buildEditResponse()`, mirroring the pattern used by structurally similar already-safe tools (`delete-line-range` for `delete-line`; `insert-function-doc`/`replace-block` for `add-comment`). `delete-line` also gained `features: { lint: true }` (previously had no lint support at all). `add-comment` kept all its existing logic (Ghidra function lookup, indent detection, Ghidra-file style-check gating) unchanged, but its manually-concatenated `styleSuffix` string is now passed through `buildEditResponse`'s standard `style` warnings field instead of being hand-formatted.

**Status:** code-complete, verified via `node --check` and on-disk persistence checks at write time; live disk-level verification (tab closed without save, then re-read) completed 2026-09-17 — see entry above.

## 2026-09-16 — Auto-save architecture confirmed universal across both save routes (`ctx.commit()` and direct `buildEditResponse()`)

**Investigated:** whether tools not migrated onto the shared framework's `ctx.commit()` path (e.g. `str_replace`, which has its own hand-rolled match/commit logic) were missing the "auto-save on every edit" guarantee.

**Finding:** `buildEditResponse()` (`edit-response.js`), not `ctx.commit()`, is the true single save point for the whole edit surface. `ctx.commit()` saves earlier itself (for decoration/struct-check ordering) then omits `buffer` from its own `buildEditResponse()` call to avoid a double-save; every hand-rolled tool (including `str_replace`, on both its primary match path and its partial-match rescue path) calls `buildEditResponse()` directly with `buffer` passed in, which saves unconditionally when present. Both routes converge on the same guarantee — `str_replace` was never a gap.

**Follow-up audit:** enumerated all 13 `category:'edit'` tools and checked each against this two-route model, including secondary/rescue exit branches — 11 confirmed safe, 2 real gaps found and fixed (see entries above/below).

**Also fixed this session — 4 stale tool descriptions written under the old manual-save model:** `get-compiler-diagnostics` and `diff-preview` (both `mcp-registration.js` and `tool-catalogue.js` copies) previously instructed the LLM to call `save-file` first; now correctly note that edit tools auto-save. `save-file` itself now clarifies it's rarely needed for MCP-made changes, still useful for non-MCP-sourced buffer changes (e.g. a human typing directly in Pulsar).

## 2026-09-16 — `create-file` lint-count mode (B84) added to the framework; live-verified except for one unproven detail (ESLint debounce race found, not yet fixed)

**Feature — `ctx.commit()`'s `features.lint` now accepts `'count'` as well as `true`:** whole-file/large-block tools like `create-file` previously had no lint wiring at all; dumping every message's full per-line detail for a freshly-created large file would be noisy. `features: { lint: 'count' }` now returns a condensed `⚠️ lint (N issue(s)) — call get-diagnostics on this file to review.` instead of the full per-message breakdown, while existing `features: { lint: true }` tools (`str_replace`, `insert`, etc.) are unaffected. `create-file` was migrated to use this, gaining `ctx.commit()`'s save/decorate/focus side effects along the way (its own `fs.writeFile` still does the actual disk write; `ctx.commit()`'s `buffer.save()` is now a second, harmless, idempotent save).

**Verified:** silent-when-clean behavior, tab-focus, and save-on-create all confirmed correct via live testing. The countOnly *output format* itself was never actually observed live — every test file's lint messages weren't ready at response time (see the debounce-race finding below), so the wiring is proven not-broken but the specific string it produces is still unconfirmed.

**Bug found, not yet fixed — ESLint debounce race affects every lint-enabled edit tool, not just `create-file`:** lint feedback queried immediately after an edit/create can reflect the *previous* edit's state (or nothing, for a brand-new file) because ESLint's own ~300ms debounce hasn't completed yet by the time `maybeLintSuffix` runs. Confirmed via a stale-message reproduction (`str_replace` showed the prior edit's warning, not the new one) and via a timing test (natural round-trip latency already exceeds the debounce window in most cases; a deliberate ~200-300ms delay reliably let the real result settle). This is a pre-existing, broader issue that B84 inherited rather than caused. **Not yet fixed** — candidate approaches (flat delay, poll/retry, document as a known limitation, or check for a synchronous lint API) were identified but no decision made.

## 2026-09-16 — Move/copy/rename tab-opening bug fixed; two-round description cleanup; second stale-description source (`tool-catalogue.js`) discovered

**Bug fixed — `move-file`, `copy-file`, `rename-file` unconditionally opened a new tab for the destination even when the source was never open in one:** each had an unconditional `else await atom.workspace.open(destPath)` (or unconditional call) after the write, regardless of whether the source file had a tab to begin with. Fixed so a new tab only opens when the source was already open (and, for `copy-file`, specifically when the *source* was open — the copy tab-opening is now correctly gated on that, not unconditional).

**Description cleanup (two rounds, `mcp-registration.js`):** per the stated principle that tab mechanics are invisible plumbing the LLM should never need to reason about — the only genuinely query-relevant tab facts are "is a file open" (`list-open-files`) and "what's selected" (`get-selection`) — removed pure UI-mechanic trivia ("works whether or not the file is open in a tab", "tabs are retargeted automatically", etc.) from 16 tool descriptions across both rounds. Kept the substance where it's actually query-relevant (e.g. `grep-file`/`read-lines` still note they read from the live buffer, which affects correctness of results).

**Second source found — `lib/tool-catalogue.js`:** after restart, `list-tools` still showed the old stale descriptions on 6 tools. Root cause: `list-tools` reads from a separate, independently-hand-maintained `TOOL_CATALOGUE` array (`tool-catalogue.js`), used only for that one diagnostic view — not the actual tool registration used by real MCP calls. The earlier fixes were not wasted (they fixed what an MCP client actually sees when it lists/calls a tool), but `list-tools`'s own display was reading a second, drifted copy. Mirrored the same 6 description edits into `tool-catalogue.js`; confirmed via post-second-restart `list-tools` output that both files are now consistent with each other and match the stated end-state (only `save-all`, `open-file`, `list-open-files` mention tabs at all).

**Lesson recorded for future description-cleanup passes:** grep both `mcp-registration.js` and `tool-catalogue.js` from the start — they can drift independently.

## 2026-09-15/16 — B73: `tool-framework.js`'s generic tool wrapper had its own unpatched copy of the B68 buffer-leak bug

**Bug found — `makeRegisterMcpTool()`'s shared scaffold (used by every tool registered via `registerMcpTool`, not just the read-only family B69 patched) unconditionally called `atom.project.bufferForPath()` for any tool call with a `filePath`, with zero buffer lifecycle management:** this ran even for pure read/nav/search tools — confirmed via `read-file` (`category:'nav'`), which even has its own separate `readTextFromFile` call in its handler body, meaning this wrapper's `bufferForPath` call was 100% wasted *and* dangerous for that tool specifically. Same unbounded-buffer-leak class as B68 (native renderer crash via `INVALID_POINTER_WRITE`, per B70/B71's crash-dump analysis, when a leaked buffer is later torn down while still referenced) — but a completely separate code path upstream of every framework-registered tool, never touched by B69's fix in `buffer-helpers.js`. Found while diagnosing a real session outage (repeated intermittent tool-call failures, including on tools that had just worked seconds earlier) coinciding with heavy tool usage against a project with the full external Ghidra C++ source tree open as a root.

**Fix (mirrors B69's final, post-B71 architecture):** in the "not open in a tab" branch, compute `alreadyRegistered` via `atom.project.getBuffers()` lookup. If `category === 'edit'` or `alreadyRegistered`, behavior is unchanged (real `bufferForPath` call). Otherwise (nav/search/command, no buffer already registered): skip `bufferForPath` entirely, read via `fs.promises.readFile`, strip a UTF-8 BOM manually, and hand back a lightweight shim exposing only `getLines()`/`getText()`/`getPath()` — the only methods any non-edit-category tool ever touches. No real `TextBuffer` is ever created for this path, so there's nothing to leak or race-destroy.

**Live-verified:** `read-file` on files not open in any tab returned correct content via the new shim path with zero exceptions; memory stayed flat (`Get-Process Pulsar` working set: 934.1MB → 915.8MB across two calls, within noise); `str_replace` (`category:'edit'`) regression-checked unaffected, still goes through the real `bufferForPath` path.

**Follow-up bug found same investigation — `create-file` broken by B73's own preload:** the generic wrapper's preload (`fs.readFile` for non-`'edit'`-category tools, per the fix above) ran *before* any handler body, including `create-file`'s — whose whole point is a path that doesn't exist yet. The preload's `ENOENT` short-circuited the call before `create-file`'s actual `fs.writeFile` logic ever ran. Fixed by adding a `skipFilePreload` cfg flag to `registerMcpTool` (defaults `false`); set `true` on `create-file`'s registration so the wrapper only resolves `ctx.filePath` without attempting to read it.

## 2026-09-16 — Command Output panel stdin: four chained bugs found and fixed (never appeared, focus lost, stale input on timeout)

**Bug fixed — `commandTerminalPanelRef` was never populated on a fresh session, so the Command Output panel could never appear at all:** unlike the chat panel (auto-opened at `activate()` via the `showChatPanel` config), nothing ever called `atom.workspace.open()` for the `command-terminal` URI on a fresh install/session with no saved workspace layout. The `addOpener` callback that sets `commandTerminalPanelRef` only fires in response to that call, and `run-command`'s own logic to open the panel only ran *inside* `if (commandTerminalPanel && showOutput)` — requiring the panel to already exist. This was a chicken-and-egg deadlock: the only code that could create the panel required the panel to already be created.

**Fix:** `pulsar-edit-mcp-server.js` `activate()` now opens the `command-terminal` URI once at startup (`{ activatePane: false, activateItem: false }`), immediately after the chat panel's own auto-open, so `commandTerminalPanelRef` is always populated before any `run-command` call can need it.

**Bug fixed — `enable-group`'s runtime re-registration silently dropped `chatPanel`/`getCommandTerminalPanel`:** the `mcpRegistration()` calls inside the `enable-group` tool handler (used to enable a disabled tool group without a full restart) passed only 4 of the function's 6 parameters, leaving `chatPanel` and `getCommandTerminalPanel` at their `null` defaults for the rest of the session — breaking the panel for every subsequent `run-command` call after any group was enabled at runtime, even though startup registration had wired it correctly.

**Fix:** both `mcpRegistration()` call sites inside `enable-group` (ghidra-group branch and generic single-group branch) now forward `chatPanel, getCommandTerminalPanel` from the enclosing closure.

**Bug fixed — `atom.workspace.open(..., { activatePane: false })` alone doesn't reliably surface a collapsed/hidden dock, and `attachProcess()`'s `.focus()` call raced against the open Promise:** the panel could be created and enabled but never actually visible, or visible without keyboard focus reaching the stdin input.

**Fix:** `run-command`'s panel-open call now chains a `.then()` that explicitly calls `atom.workspace.getBottomDock().show()` and re-focuses `commandTerminalPanel._stdinInput` once the pane item is confirmed open, instead of relying on the synchronous `attachProcess()` focus call alone.

**Bug fixed — stdin left live in the gap between a timeout's `proc.kill()` and the async `close` event:** on timeout, `setTimeout`'s handler called `proc.kill()` but didn't disable the input box until `close` eventually fired asynchronously. A keystroke typed in that window (or already sitting in the box) could be delivered to a stale `_proc` reference or linger and get sent to whatever process `attachProcess()` bound next — confirmed live: text typed against a timed-out `Read-Host` was delivered as stdin to an unrelated second command run moments later.

**Fix:** the timeout handler now calls `commandTerminalPanel.closeStdin()` synchronously (guarded on `commandTerminalPanel._proc === proc`) at the same time it calls `proc.kill()`, so the box is disabled and cleared immediately on timeout rather than waiting on the async exit event.

**Status:** all four fixes applied and restart-verified live — the panel now appears on a fresh session, survives `enable-group` calls, pops into view with focus on every `run-command`, and immediately goes inert (input disabled, buttons grayed, status reads "No command running") the moment a command times out, with no stale keystrokes leaking into the next command.


## 2026-09-15 — B72 followup: `root:<rootName>/<rest>` path prefix fixed (was silently unreachable for every tool)

**Bug fixed — `lib/tool-framework.js` — the generic `registerMcpTool` wrapper bypassed `resolveProjectPath()` entirely, so B72's `root:<rootName>/<rest>` addressing never actually ran for any tool:** B72 added `root:` prefix parsing to `resolveProjectPath()` in `buffer-helpers.js`, wired into `readTextFromFile`/`readFileOrBuffer`. But every tool registered via `registerMcpTool` — including `read-file`, `str_replace`, and the rest of the `filePath`-accepting tools — had its `args.filePath` resolved and loaded directly by the wrapper itself (`path.resolve()` + `atom.project.bufferForPath()`) *before* the tool's own handler body ever executed. This happened unconditionally, so a `root:...` path was handed straight to `bufferForPath`/`fs` as a literal string, producing `EINVAL, open 'root:...'` regardless of what `resolveProjectPath` was capable of — the handler-level code was simply never reached. Confirmed by two independent debug markers (one in `resolveProjectPath` itself, one at the top of `read-file`'s handler) that both failed to fire across multiple full restarts, proving neither `buffer-helpers.js` nor `read-file`'s handler was ever executing on a `root:`-prefixed call.

**Fix:** `tool-framework.js`'s wrapper now calls `resolveProjectPath(args.filePath)` at the top of its `if (args.filePath)` block, before any `bufferForPath`/`fs` access. On failure (e.g. an unknown `root:` name), the clear `resolveProjectPath` error is returned directly instead of falling through to a raw filesystem call on the unresolved string. This makes `root:` addressing — and the existing B62 relative-path-against-project-root fallback — work uniformly across every tool that goes through `registerMcpTool`'s `filePath` handling, not just the read-only tools that happened to call `readTextFromFile` themselves.

**Scope:** applies to every tool with a `filePath` argument (`read-file`, `str_replace`, `insert`, `delete-line-range`, `delete-block`, `replace-function-body`, `replace-block`, `replace-document`, `replace-all`, `sed`, `apply-patch`, `grep-file`, `read-lines`, `get-region`, `get-file-summary`, `get-structural-anchors`, `get-includes-and-defines`, `check-struct`, `namingcheck`, `check-function-docs`, `insert-function-doc`, `file-line-count`, `get-diagnostics`, `close-file`). Tools with no `filePath` param — `get-project-paths`, `add-project-path`, `get-project-files`, `grep-project`/`search-symbol`/`find-text` (project-wide, glob-scoped), `list-project-functions`, `get-repo-map`, `run-command` (uses `cwd`, resolved via a separate `root:`-aware path added in the original B72 commit) — were never in scope for this bug and are unaffected.

**Verified live post-restart:** negative control `read-file` with `root:TotallyBogusRootName/foo.txt` now returns the correct `resolveProjectPath: no open project root named "TotallyBogusRootName"...` error (previously the generic `EINVAL`). Positive case `read-file` with `root:Ghidra-H8-Processor/h8/data/languages/h8539f.slaspec` now correctly resolves and returns the real file content.

## 2026-09-14/15 — B72: `root:<rootName>/<rest>` explicit multi-root addressing added

**Feature — `lib/buffer-helpers.js` `resolveProjectPath()` and `lib/mcp-registration.js` `run-command` — explicit unambiguous path addressing across multiple open Pulsar project roots (B72):** with 3 independent project roots open at once, `resolveProjectPath`'s existing relative-path fallback (B62) tries each root in turn and silently uses the first match — fine for a single-project workspace, ambiguous when the same relative path could plausibly exist under more than one root. Added a `root:<rootFolderName>/<rest>` prefix: `root:Ghidra-H8-Processor/h8/data/languages/h8539f.slaspec` resolves only against the project root whose folder basename matches `Ghidra-H8-Processor`, and throws a clear error naming the known open roots if no match is found — no silent fallback to guessing, since removing ambiguity is the entire point of the prefix. Also wired into `run-command`'s `cwd` handling so a command can be run in an explicit root (e.g. `cwd: "root:ghidra"`) instead of the previous silent default of whichever root was added first. `get-project-paths` returns the list of valid root basenames to address.

**Note:** this feature shipped with a bug that made it silently non-functional for every tool except direct callers of `resolveProjectPath` — see the 2026-09-15 "B72 followup" entry above for the fix.

## 2026-09-12 — B68/B69: `grep-project` memory leak and renderer crash on large unscoped searches fixed

**Bug fixed — `lib/buffer-helpers.js` `readTextFromFile()` — every non-open file touched by a search tool leaked a retained, tree-sitter-parsed buffer (B68):** the read path called `atom.project.bufferForPath()` for any file not already open in a tab, but never released the resulting buffer. `bufferForPath()` registers a live `TextBuffer` (file watcher + grammar/tree-sitter parser) that stays alive indefinitely unless explicitly destroyed. An unscoped `grep-project` across a large project (hundreds of files) leaked one such buffer per file, observed as Pulsar memory climbing to ~7GB and repeated tree-sitter WASM parser crashes (`RuntimeError: Aborted`) even with no tabs open.

**First fix attempted (create-then-destroy) caused a worse problem — a native renderer crash:** checking whether a buffer was already registered, then destroying it immediately after reading, closed the leak (memory confirmed flat post-fix) but introduced a race: the registered-buffer check ran before `bufferForPath` fully resolved, so a concurrent consumer could start using the buffer in that window: `destroy()` then tore it out from under that consumer at the native layer. Confirmed via Windows minidump analysis (`cdb.exe !analyze -v`) as a genuine `INVALID_POINTER_WRITE` access violation inside a native `.node` addon — not a catchable JS exception, so no amount of try/catch around the destroy call could have prevented it.

**Root fix:** stopped creating a buffer at all for files with no already-registered buffer. `readTextFromFile` now checks `atom.project.getBuffers()` for an existing registration *before* deciding how to read: if one exists (a concurrent edit tool, or a buffer open outside any visible tab), it goes through `bufferForPath` as before and leaves it alone; if none exists, it reads the file directly via `fs.promises.readFile()` — no buffer is ever created, so there is nothing to race or destroy. A manual UTF-8 BOM strip was added to match what `bufferForPath`'s `getText()` would have presented, since Pulsar's automatic encoding detection is bypassed on this path. The existing open-tab check (live buffer, unsaved edits included) is untouched and still runs first.

**Verified live post-restart:** an unscoped `grep-project` across the full project (including the largest subtree, hundreds of C++ files) returned 200 matches with memory staying flat (~132MB) and no renderer crash — previously reproduced reliably under the same conditions.

## 2026-09-12 — B57/B58: `str_replace`'s own fuzzyWhitespace/fuzzyContent/regex match paths were excluded from the shared ambiguity guard

**Bug fixed — `lib/mcp-registration.js` `str_replace` handler — the B38 ambiguity guard silently excluded `str_replace`'s own `fuzzyWhitespace`/`fuzzyContent` matching from ambiguity detection (B57):** `str_replace` has its own inline fuzzy-matching branches, separate from `match-engine.js` (which other tools like `insert` use and which already has its own ambiguity guard). Calling `str_replace` with `fuzzyWhitespace:true` or `fuzzyContent:true` against `old_str` text that matched more than once in the file committed silently to whichever match came first, with no warning — the same silent-wrong-location class of bug as the original B38/B41 fixes, just in a code path those fixes didn't reach.

**Fix:** extended the same ambiguity check already used for plain-string matches to also apply when a fuzzy strategy resolves the match, refusing with the same "matches N times ... Found at line(s): ..." message naming every match. A follow-on bug surfaced during this fix's own live testing — a "double-count" false positive that spuriously reported an unambiguous fuzzyContent match as matching twice — was found and fixed in the same session.

**Bug fixed — `str_replace`'s regex mode had no ambiguity guard at all (B58):** the B38 guard was explicitly gated to skip regex mode, with a comment claiming regex already had an equivalent guard elsewhere — true for tools migrated onto `match-engine.js`, but `str_replace`'s own regex branch is not migrated and has no other ambiguity check. Compounding this, the regex-matching loop itself stopped scanning as soon as it found the requested occurrence, so the match count it reported could never exceed 1 even when the pattern matched multiple times later in the file — confirmed live: a regex matching two lines in a fixture silently committed to the first with zero warning.

**Fix:** removed the early-exit from the regex matching loop so it always scans the whole file and records every match, then dropped the regex exclusion from the B38 guard entirely so ambiguous regex matches now refuse exactly like plain-string ones. A same-session follow-on bug (a temporal-dead-zone `ReferenceError` introduced by the fix itself, caught by the first live test after restart, not by `node --check`) was found and fixed before the feature shipped.

**Verified live post-restart**, both fixes, full three-case pattern (ambiguous refuses / unique proceeds / `occurrence:N` disambiguates) against a fixture with two structurally identical function bodies: all cases passed for `fuzzyWhitespace`, `fuzzyContent`, and `regex` modes, closing out the last unaudited match paths in `str_replace` alongside the original B38 plain-string guard.

## 2026-09-12 — B62 (relative-path resolution) and B64 (insert-function-doc disambiguation) fixed

**Bug fixed — `lib/buffer-helpers.js` — relative paths failed in `read-file`/`grep-file`/etc. depending on the MCP host process's `cwd` (B62):** `readTextFromFile()` (backing `read-file`, `grep-file`, `get-repo-map`, `read-lines`, `get-region`, `search-symbol`, `file-line-count`, `list-project-functions`, `get-file-summary`, `get-includes-and-defines`, `get-structural-anchors`, `namingcheck`, `check-function-docs`) and `readFileOrBuffer()` (backing `replace-across-files`'s commit path) both called `fs.existsSync(filePath)` directly with no project-root fallback — a relative path only worked when the host process's `cwd` happened to equal the Pulsar project root, which isn't guaranteed. `get-project-files`, `grep-project`, and `apply-patch` were unaffected (they resolve via `atom.project.getPaths()` or `atom.project`'s own path APIs).

Fix: added `resolveProjectPath(filePath)` — if the raw path doesn't already resolve, tries `path.join(root, filePath)` against every `atom.project.getPaths()` root in turn, returning the first candidate that exists; falls through unchanged (letting the caller's own `existsSync` check fire the normal "File not found" error) if nothing resolves, so behavior for genuinely-missing files is unchanged. Wired into both `readTextFromFile` and `readFileOrBuffer`.

**Verified live post-restart:** `read-file` and `grep-file` with a relative path (`test/b44_structural_anchor_ambiguity_test.c`) that previously threw "File not found" now resolve correctly; a genuinely nonexistent relative path still throws the normal error, confirming the fallback doesn't mask real failures.

**Bug fixed — `lib/mcp-registration.js` — `insert-function-doc`'s `line` param (its own documented way to disambiguate an ambiguous function name) had no effect (B64):** the handler passed the caller's `line` through to `resolveScope()` as `afterLine`, but `resolveScope`'s `inFunction` branch only reads `occurrence` to disambiguate — `afterLine` is never consulted once `inFunction` is resolved. Result: passing `line` to disambiguate a duplicate function name produced the identical ambiguous refusal as passing nothing, and the error message even suggested `occurrence:N`, a parameter this tool doesn't expose.

Fix: resolve `inFunction` first without a line hint; if ambiguous and `line` was given, find whichever candidate match's `startRow` is closest to `line` and retry with that match's index as `occurrence`.

**Follow-on bug found during this fix's own live verification and fixed — `occurrence:1` was indistinguishable from "not specified" (B64 follow-on):** `resolveScope`'s ambiguous branch only honors `occurrence` when `occurrence > 1`, so when the closest candidate was the *first* match (`occurrence:1`), the retry fell through to the same ambiguous error — asymmetric with later matches, which resolved fine. Fixed by bypassing `resolveScope`'s occurrence re-check for that one case and building the scope directly from the chosen match's own `startRow`/`endRow`.

**Verified live post-restart**, fixture `test/b64_dup_function_name_test.c` (two identically-named functions in `#ifdef`/`#else` branches): `line` pointing at the first function now resolves and inserts correctly; `line` pointing at the second function still resolves correctly (regression check); no `line` given still correctly refuses ambiguous, naming both candidates.

`node --check` clean on both files throughout both fixes. All changes independently confirmed persisted to disk (PowerShell `Select-String`/`LastWriteTime`, outside any Pulsar/MCP tool self-report) before each restart+cache-clear, per this project's standing rule for edits to the server's own source.

---

## Decision — T1 (apply-patch replacement) shelved, revised to framework-migration-only (2026-07-20, no code change)

**Investigated and decided against** building a new tool to replace `apply-patch` — neither a `block-edit` tool (Codex-style `*** Begin Patch`) nor a `multi_str_replace` batch-mode extension to `str_replace`. Full investigation, source reading, and reasoning preserved in `test/t1-block-edit-design.md` (marked NOT PURSUED, kept as a record).

What drove it: read Cline's (`replace_in_file.ts`/`diff.ts`) and Aider's (`editblock_coder.py`/`search_replace.py`) actual shipping source rather than working from assumption. Both are structurally just content-anchored search+replace pairs — no independent "block-edit" concept exists in either to model a new tool on. Separately, `LLM-FAILURE-MODES.md`'s Failure Mode 11 had already independently concluded the same root cause (unified diff is position-anchored, 0/40+ hits) but recommends **keeping** apply-patch specifically for human-provided/external diffs (applying a `git diff` the LLM didn't generate itself) rather than retiring it. A batch str_replace mode wouldn't cover that use case at all. Finally, quantified the token-savings case for a batch/multi-edit mode directly against the fault-log/stats evidence base and found it thin: none of the 16 documented failure modes are about round-trip/call-count overhead — all are single-edit reliability issues (matching, drift, ambiguity, scope) — so the case for the new surface area, validation, and semantics (all-or-nothing vs. partial-apply, etc.) that a batch mode would require didn't hold up against the evidence.

**Revised T1 scope:** `apply-patch` keeps its existing unified-diff format and behavior exactly as-is. The only remaining work is migrating its internals onto `resolveScope()`/`matchContent()` (`lib/match-engine.js`) — the same framework migration `insert` already got in T2, and the same one `block-delete` will get in T3 — so it inherits the shared ambiguity guard and `scanForOldStr` diagnostics instead of its old bespoke `findAnchor`-based fuzzy-rescue block. No new tool, no rename, no format change. `mcp-server-refactor-plan.md`'s T1 row and build order updated accordingly.

## v0.21.1 — B38 fixed: str_replace no longer silently resolves ambiguous matches (2026-07-20)

**Bug fixed — `lib/mcp-registration.js` — str_replace silently edited the first match when old_str matched more than once and occurrence wasn't specified (B38):** both occurrence-counting loops in the plain-string match path (multi-line branch and single-line branch, ~lines 526-596) `break`d the instant they hit the requested `occurrence` count (default 1), never scanning the rest of the resolved scope to check for additional matches. The only related check (`occurrence > occurrencesFound`) only fired when the caller explicitly requested an occurrence number higher than what existed — it required `matchIndex === -1`, which was never true in the silent-duplicate case since the first match had already succeeded. Net effect: if `old_str` matched more than once in scope and `occurrence` wasn't given, str_replace edited the first match with zero indication other matches existed — a wrong-location-edit risk, not just a missing diagnostic.

Fix: both loops now scan the entire resolved scope unconditionally, collecting every match's line number into `allOccurrenceLines` while still recording `matchIndex`/`matchLine` only for the requested occurrence. A new guard runs after both loops: `if (!regex && occurrencesFound > 1 && occurrence <= 1)` returns an ambiguous-match error (all matched line numbers, a suggestion to pass `occurrence:N` or add a scope hint, plus the existing `smartSuggestion` footer) instead of proceeding to commit. Mirrors `match-engine.js`'s `matchContent()` ambiguity guard (`hits.length > 1 && occurrence <= 1`) — same threshold, same "default counts as unspecified" semantics. Regex mode is unaffected (guarded by `!regex`; it has its own separate match-counting path untouched by this fix).

**Verified live post-restart (full Pulsar restart + cache clear)** with new fixture `test/b38_ambiguous_match_test.js` (a line duplicated 3× across 3 functions, plus one unique-match line): no-occurrence call against the 3× duplicate correctly blocked with all three line numbers reported (8, 13, 18) and the buffer left untouched; `occurrence:2` correctly committed to only the 2nd match, others unaffected; the unique single-match line committed normally with no added friction from the new guard. `get-diagnostics` (project scope) reports 0 errors/warnings.

---

## v0.21.0 — T2 closed: buildInsertPreview() unifies insert's 3 dryRun preview blocks; housekeeping (2026-07-20)

**Feature — `lib/match-engine.js` — added `buildInsertPreview()`, the last open item under T2:** `insert`'s three content/structural-anchor branches (`afterFunction`/`afterSymbol`/`afterString`/`betweenHint`, `sectionHint`/`preprocBlock`, `afterContent`/`beforeContent`) each hand-rolled an identical context+insert-lines dryRun preview block, differing only in the "where it lands" sentence and a small offset on how far back the "before" context window starts. Collapsed onto one shared builder: `buildInsertPreview({ allLines, lineCount, insertRow, new_str, suffix, radius = 3, beforeOffset = 0 })`. `suffix` carries the per-branch landing-location sentence; `beforeOffset` (0 or 1) reproduces each branch's original context-window math exactly — 0 for the afterFunction/afterSymbol/afterString/betweenHint branch and the `afterContent` case, 1 for the `sectionHint`/`preprocBlock` branch and the `beforeContent` case (both of those have `insertRow` sitting one row past the anchor line that should still show as context). Exported from `match-engine.js` and imported into `mcp-registration.js` alongside the existing `matchContentEngine`/`buildFailResponse` imports. Net: -18 lines across the three call sites, +40 lines shared once — pure dedup, no intended behavior change.

**Verified live post-restart:** created a scratch `.c` file and exercised all three branches with `dryRun:true` — `afterFunction` (beforeOffset 0), `preprocBlock` (beforeOffset 1, using a `#endif /* NAME */`-style named comment per `get-structural-anchors`' actual requirement), `afterContent` (beforeOffset 0), and `beforeContent` (beforeOffset 1) — all four previews rendered correct line numbers, context radius, and footer text, matching pre-refactor output exactly. A real (non-dryRun) `afterFunction` commit was also verified to insert correctly. `node --check` clean on both files throughout; `get-diagnostics` reported 0 errors/warnings. Scratch file removed after.

**T2 ("Invest in insert — full hint system + diagnostics") is now fully closed.** Every row in the str_replace-vs-insert Feature Parity Inventory is `yes` across all branches: match/rescue cascade, `scanForOldStr`, `ambiguityCheck`, `successNudge`, struct-check, and now the shared preview builder. Full audit trail and branch-by-branch progress notes from the migration (afterRow passthrough, afterContent port, afterFunction/sectionHint successNudge+structCheck additions, the `matchContent` shadowing bug found and fixed mid-session) are preserved above in v0.20.0 and below in v0.19.0/v0.17.0 — not repeated here.

**Bug closed, not previously logged — B40, `insert` reported line 1 instead of line 2 for an `afterContent` insert:** investigated during T2 live-testing (2026-07-19). On inspection the source was already correct (`line: insertRow + 1`, and `match.matchEndLine` correctly computed for both single- and multi-line needles) — the discrepancy was the live Pulsar process still running stale compiled code, the same class of issue as the `matchContent` shadowing confusion found the same session. Confirmed via post-restart retest: the same `afterContent` insert correctly reported line 2. No code change. **B40 closed — stale-cache artifact, not a real bug.**

**False positives closed, not previously logged — B42 (`delete-block` apparent hang) and B43 (`close-file` apparent hang):** both tools appeared to hang for 4+ minutes during T2-adjacent testing (2026-07-19), initially treated as potential critical server-side hangs. Root cause was mundane: both tool calls were sitting on pending human approval while the operator was away from the keyboard, indistinguishable from a genuine hang until retested with the operator confirmed present — both then executed instantly and correctly. No code changes made or needed. Lesson recorded: checking whether *other* tool calls still respond only rules out a global lockup, not a single call waiting on approval.

**B24 (universal match engine) — item 8 decision, not previously logged — `betweenHint`/`sectionHint` scope stay as-is:** following item 7's closure (v0.17.0 — both hints already work standalone for `insert`, no gap existed), PJ decided neither hint should be removed or restricted: `betweenHint` has real if narrow use, `sectionHint` is less useful but removing it would leave inconsistent hint sets across tools. If either becomes a real problem later, the fix is the deferred per-tool `SUPPORTED_HINTS` declaration (see plan's FUTURE WORK section) rather than removing the hint. B24 is fully closed as of this decision — only B32 (the deliberately-deferred str_replace-onto-engine port) remains open under that umbrella.

**Housekeeping:** Removed completed items from `mcp-server-refactor-plan.md`: the T2 TODO-table row (superseded by this entry), B24 TODO items 7–8 (superseded by v0.17.0 and this entry), the full "str_replace → insert Feature Parity Inventory" section (superseded by this entry and v0.20.0/v0.19.0/v0.17.0), and the "BUGS FOUND DURING T2 LIVE TESTING" section covering B39–B43 (B39/B41 already logged v0.20.0; B40/B42/B43 logged above for the first time). The `findAnchor` retirement table's completed `insert` row was also dropped, leaving only the two still-open callers (`delete_block` under T3, `apply-patch` under T1). Plan file now retains only open work: B12, B20, B22 (partial), B38 (open, high-priority correctness bug), B32 (open, deliberately deferred str_replace port), the Gap Audit's still-relevant items 1–4, the `findAnchor` retirement tracking for T1/T3, the T1/T3/T4/T5/T6 tool-consolidation roadmap, and the not-yet-designed ideas (universal edit tool, stacking anchors, line-offset modifier, per-tool SUPPORTED_HINTS).

---

## v0.20.0 — T2: insert's afterContent/afterFunction/sectionHint branches migrated onto match-engine; B39 buffer-corruption bug fixed; B41 create-file bug fixed (2026-07-19)

**Feature — `lib/match-engine.js` — `resolveScope()` gained a raw `afterRow` passthrough:** previously `resolveScope()` only resolved scope from named hints (`afterFunction`, `afterString`, `betweenHint`, etc.); callers needing "just start searching from row N" (no named hint) had no way to ask for that. Added `afterRow` as a first-priority param — when given, returns `{ searchStart: afterRow, searchEnd: allLines.length - 1, anchorRow: afterRow, via: 'afterRow' }` directly, clamped to valid bounds, taking priority over any named hint passed alongside it. Distinct from the existing `afterLine` hint (a user-facing hint windowed to ±radius around a line number) — this is an internal, unwindowed scope override. Verified with a standalone script: `afterRow` beats a named hint when both given, clamps correctly past EOF, and the no-hint baseline is unchanged. This unblocks T1 (apply-patch) and T3 (delete_block) migrating off `findAnchor` in the future, per `mcp-server-refactor-plan.md`'s retirement-criterion section — not used by any caller yet.

**Feature — `lib/mcp-registration.js` — `insert`'s `afterContent`/`beforeContent` branch migrated off `findAnchor()` onto `resolveScope()`/`matchContent()`/`buildFailResponse()` (T2):** this was the last `insert` branch still calling `findAnchor()` directly. Now inherits, for free: the 5-tier match/rescue cascade (exact→trim→unicode-norm, trailing-comment-strip rescue, full-buffer drift rescue, encoding-vs-whitespace diagnosis, fuzzy cold-failure locator), `scanForOldStr` diagnostics, `ambiguityCheck` (via `matchContent`'s built-in multi-hit guard), and on the success path, `successNudge` and struct-check (`preEditSnapshot`/`postEditDelta`) — none of which this branch had before. Live-tested: exact match, dryRun (buffer correctly untouched), ambiguity detection (correctly blocks and reports all match lines), `occurrence:N` resolving an ambiguous match, `beforeContent` (unaffected by the below bug since `insertAfter` is false), `endOfFile`/`startOfFile` regression-checked alongside.

**Feature — `afterFunction`/`beforeFunction`/`afterSymbol`/`beforeSymbol`/`afterString`/`beforeString`/`betweenHint` branch and `sectionHint`/`preprocBlock` branch — added `successNudge` and struct-check to the success path:** these branches already used `resolveScope()`/`buildFailResponse()` on the failure path from earlier work, but were missing `successNudge`/struct-check (`preEditSnapshot`/`postEditDelta`) on success — the last two rows of the str_replace-vs-insert feature-parity table. Added, plus `hintsSucceeded.*` stat tracking (previously only `hintsUsed.*` was tracked, not which hints led to a successful commit). Live-tested: `afterFunction`, `sectionHint`, and `preprocBlock` (after fixing the test fixture to use a `#endif // MACRO`-style named comment, which is what `preprocBlock` actually requires — confirmed via `get-structural-anchors`, not a bug) all commit correctly.

**Bug found and fixed during implementation — `matchContent` naming collision silently broke the new afterContent branch:** `insert`'s handler already destructures a tool parameter literally named `matchContent` (pre-existing — lets a caller verify `onLine:N`'s content before inserting). Importing the engine's `matchContent` function under the same name meant the parameter shadowed the import for the whole handler scope, so the new branch was silently calling `undefined` instead of the engine function. Fixed by aliasing the import: `const { resolveScope, matchContent: matchContentEngine, buildFailResponse } = require('./match-engine')`, with the one call site updated to `matchContentEngine(...)`. The `onLine`+`matchContent` parameter itself is untouched and still works exactly as before — confirmed via regression test (`onLine:1` + `matchContent:'#include <stdio.h>'`, both matching and mismatching, both behaved correctly).

**Bug found, root-caused, and fixed — general buffer corruption on line-count-changing edits (B39), CRITICAL:** discovered while live-testing the above — an `insert` (any branch) immediately followed by a `str_replace` targeting content after the insertion point corrupted the buffer (merged lines, stray leftover characters). Further isolation showed this is **not insert-specific at all** — plain `str_replace` → `str_replace` reproduces it too, with the precise trigger being: edit #1 changes the buffer's total line count, edit #2 immediately targets content whose row shifted as a result. Root-caused to `str_replace`'s commit path (`mcp-registration.js` ~L1146-1151): `matchIndex` (a character offset found by searching an earlier-captured `text` string) was converted to a row/col `Position` via `buffer.positionForCharacterIndex(matchIndex)` against the **live** buffer, with no check that the live buffer still matched the `text` snapshot `matchIndex` was found against — a stale offset silently resolves to the wrong position if the two have drifted. **Fixed:** added a drift check immediately before commit — if the live buffer's text no longer matches the snapshot, relocate `effectiveOldStr` fresh (searching near the original offset first, then anywhere in the file); if relocation isn't possible, refuse the edit with a clear error rather than risk corrupting an unrelated line. **Verified live post-restart:** the exact original corruption repro (2-line-adding str_replace immediately followed by str_replace on the shifted content) now produces correct content; the non-drifted case (same-line edit immediately followed by another same-line edit) still works unchanged, confirming no regression in the common path.

**Bug found and fixed — `create-file` intermittently returned success with an empty buffer (B41):** observed twice — `create-file` with a non-empty `content` param reported success but the resulting editor buffer was empty. Leading hypothesis (not fully confirmed): `atom.workspace.open(filePath)` can return an existing, stale/empty buffer for a path rather than one reflecting the just-written disk content. **Fixed** defensively regardless of the exact cause: after opening, if `editor.getText() !== content`, force it with `editor.setText(content)` — guarantees the tool's own success claim can't be wrong about what ends up in the buffer. **Verified live post-restart:** 3 consecutive `create-file` calls with distinct paths/content, each checked via `get-document`/`read-lines` immediately after — all correct.

**False positives investigated and closed — B42/B43, `delete_block` and `close-file` "hangs":** both tools appeared to hang for 4+ minutes during testing. Initially treated as critical server-side hangs (a `delete_block` repro with `startContent`/`endContent`/`occurrence` was reproduced twice with 0 hits recorded server-side). Root cause turned out to be mundane: the tool calls were sitting on pending human approval while the operator was away from the keyboard, indistinguishable from a real hang until retested with the operator confirmed present — both tools then executed instantly and correctly on retry. No code changes made or needed; recorded in `mcp-server-refactor-plan.md` as a lesson on distinguishing approval-wait from actual unresponsiveness (checking whether *other* tool calls still respond only rules out a *global* lockup, not a single pending approval).

**Not done this session, left for follow-up (see `mcp-server-refactor-plan.md` for full detail):** T1 (`apply-patch`) and T3 (`delete_block`'s `startContent`/`endContent` pair) still call `findAnchor()` directly and have not been migrated onto `match-engine.js` — the `afterRow` passthrough added above exists to support that future work but isn't used yet. The 3 dryRun preview blocks across `insert`'s branches remain hand-rolled, not yet unified into one shared preview builder. `apply-patch`, `sed`, `replace-all`, `replace-across-files`, checkpoint/restore, and undo/redo were not exercised this session.

`node --check` clean on `mcp-registration.js` and `match-engine.js` throughout. All fixes verified against live behavior post-restart, not just statically.

---

## v0.19.0 — B37: insert positional hints split into afterLine/beforeLine/onLine, insert_line removed (2026-07-19)

**Feature — `lib/mcp-registration.js` — `insert`'s ambiguous `insert_line:N` replaced with three directional params (B37):** `insert_line:N` had no direction word, so callers naturally assumed the number was the target line, but the actual behavior was "insert AFTER line N" — a silent off-by-one mismatch. Replaced with: `afterLine:N` (insert after line N, new content becomes line N+1 — identical to `insert_line`'s old behavior); `onLine:N` (new content becomes line N itself, pushing the old line N and everything below it down by one); `beforeLine:N` (new content becomes line N-1, one line before N — equivalent to `onLine:N-1`). All three resolve through one shared row-normalization block feeding the existing range-check/dryRun/commit path, rather than three duplicated handlers.

**Feature — `onLine` + `matchContent` verification:** `onLine:N` accepts an optional `matchContent:'expected text'` — if given, the current content of line N is checked before inserting; on mismatch the call fails loudly with the actual line content instead of silently inserting in the wrong place. Wired through the existing `logHintFailure`/`smartSuggestion` machinery (reason: `hintFault:onLine:contentMismatch`), consistent with B20's disambiguated-fault-reason work.

**Bug fixed during implementation — `beforeLine` initially shared `onLine`'s row math:** first pass incorrectly resolved `beforeLine:N` to the same row as `onLine:N` (both `N-1`). Corrected: `beforeLine:N` resolves to row `N-2` (0-based), placing new content one full line before N, not on N. Added a guard for `beforeLine:1` (which would resolve before row 0) — fails cleanly with a message pointing to `startOfFile:true` or `onLine:1` instead of crashing.

**Design change from original B37 plan — `insert_line` removed entirely, not kept as a deprecated alias (decided by PJ):** the original design kept `insert_line` working as a silent alias for `afterLine` so existing callers wouldn't break. Superseded by an explicit decision to remove it outright — `insert_line` is no longer in `insert`'s `inputSchema`; calling it now falls through to the "no anchor provided" error (rejected at the schema level via `additionalProperties: false` before reaching the handler). All description text, code comments, and the "no anchor provided" error message updated to drop every `insert_line` reference.

**`positionalHintName` now reflects the actual param used:** `ctx.commit()`'s drift-nudge (B21/B22) previously hardcoded `positionalHintName: 'insert_line'` for this code path. Now passes whichever of `afterLine`/`onLine`/`beforeLine` was actually supplied, so the nudge correctly names the hint that drifted.

**Live-tested post-restart (2026-07-19):** `afterLine:12`, `onLine:12`, and `beforeLine:12` on `test/test.c` all produced the correct resulting line layout (verified by direct read-lines inspection after a real, non-dry-run commit). `beforeLine:1` correctly rejected instead of crashing. `onLine` + wrong `matchContent` correctly failed with the actual line content shown. `onLine` + correct `matchContent` proceeded normally. Calling `insert_line` post-restart correctly falls through to the "no anchor provided" error — confirmed it's no longer accepted at the schema level, not just undocumented.

`node --check` clean on `mcp-registration.js` throughout.

---



**Feature — `lib/search-engine.js` (new file):** Read-side counterpart to `match-engine.js` (B24) — `find-text`, `grep-file`, and `grep-project` had each independently reimplemented the same ~35-line pattern-compile + line-scan + context/occurrence/truncation loop (the exact "only str-replace got investment" pattern the T1–T6 tool-consolidation section already documents, just not previously written up on the search side). Extracted once as `compilePattern({query, regex, caseSensitive})` and `scanLines(lines, pattern, opts)`. Zero Atom dependencies, same discipline as `recover.js` — the engine only scans an array of strings; callers own how they get `lines` (live buffer / single file / walked project files), stats bumping, response envelope shape, and stale-file tracking. Closes the loop identified in conversation, not from a pre-existing TODO row.

**Feature — previously-missing grep semantics added, verified against the GNU grep manual (not against GPL source — see rationale below):** `scanLines()` supports `before`/`after` (asymmetric context, real `-A`/`-B` semantics — the tools previously only had symmetric `contextLines`/`-C`), `invertMatch` (`-v`), `onlyMatching` (`-o`), `countOnly` (`-c`), and `stopAtFirst` (cheap existence check, backing `grep-project`'s new `filesWithMatches`/`-l`). A generic `filter(text, i)` hook was added specifically so `search-symbol`'s `definitionsOnly` — a secondary predicate on top of its word-boundary match — could use the shared loop too, without the engine needing any concept of what a "definition" looks like.

**Licensing note:** GNU grep's actual C source (`src/grep.c`) was deliberately not read or copied from — it's GPL-3.0, and copying real code into this package would pull GPL terms onto that file. Its README also explains it hand-rolls a DFA + Boyer-Moore matcher because C has no built-in regex engine; that specific problem doesn't apply here since V8's `RegExp` already does equivalent optimization, so there was no algorithmic core worth porting regardless. Only documented *option semantics* were used, sourced from the GNU grep manual and man7.org.

**Wiring — all four call sites in `lib/mcp-registration.js` migrated, not just the engine file added:** `find-text` (line ~1210), `grep-file` (~3673), `grep-project` (~3749), and `search-symbol` (~5107) all now call `compilePattern()`/`scanLines()` instead of their private loops. This was necessary, not optional — a shared engine file that nothing calls has no effect; `search-engine.js` on its own does not change tool behavior until each tool's handler is rewritten to use it, the same way `match-engine.js` sat with only `insert` wired onto it for several versions (see v0.15.5/v0.16.0 entries below) before other tools adopted it. `grep-project` and `search-symbol` needed extra care since they loop across multiple files but still need one *global* `occurrence`/`maxMatches` budget — each per-file `scanLines()` call now gets a shrinking `maxMatches` (`maxMatches - matches.length so far`) and a recalculated `occurrence` target (`occurrence - globalIndex so far`), so cross-file Nth-match and result-capping behave identically to the old single-array implementation.

**Verified:** `get-diagnostics` clean (0 errors/warnings) on both `search-engine.js` and `mcp-registration.js` after every edit. Not yet live-tested post-restart — this touches `mcp-registration.js`, so per existing policy (see v0.16.0 entry below) it needs the full babel-cache-clear + Pulsar restart before any of the four tools' new options actually take effect; hot-reload-on-save does not apply to `registerTool`/schema changes in that file.

---

## v0.17.0 — B21 drift-warning generalized, T5 startOfFile added, B36 fixed, B37 designed (2026-07-19)

**Bug fixed — `lib/tool-hints.js` — `successNudge()`'s positional drift warning was hardcoded to `afterLine`, so `insert`'s `insert_line` never got it (B21):** Case 1 of `successNudge()` only fired on an `afterLineOnly` boolean and always said "afterLine is positional…", regardless of which positional hint was actually used. Generalized to a `positionalHintName` field so the message names whichever hint applies. `lib/tool-framework.js`'s `ctx.commit()` now forwards `positionalHintName` from `nudgeCtx` (kept `afterLineOnly` for back-compat). `insert`'s `insert_line` commit call now passes `positionalHintName: 'insert_line'`, so it gets the same targeted, low-threshold (100+ line) warning `afterLine` already had, instead of only qualifying for the generic, higher-threshold (300+ line) "no hints used" message that didn't call out drift by name. Deprecating `insert_line` outright remains an open, low-urgency question — not decided, superseded by B37's design below.

**Feature — `lib/mcp-registration.js` — added `startOfFile:true` to `insert`, symmetric with `endOfFile` (T5):** `endOfFile` already existed; `startOfFile` was missing. Both are dynamic (resolved at call time to the file's actual current first/last line), so unlike `insert_line` neither is a stale positional number and neither can drift. Repositioned both as option (0) in the tool description, explicitly called out as not-positional, ahead of the content-anchor options and clearly distinct from `insert_line`'s last-resort caution (option 7).

**Bug fixed — `lib/tree-sitter-symbols.js` — regex symbol fallback treated markdown code-fence content as real symbols (B36):** `getSymbolsFromText()` fell through to an "unknown extension — try both" branch for any non-C/non-JS `filePath` (e.g. `.md`), running `JS_FN_RE`/`C_FN_RE` against every line including fenced-code-block content — so a doc's own illustrative JS snippets (e.g. `const scope = resolveScope(...)`) got returned as fake symbols, silently defeating B30/B31's `symbols.length === 0` empty-symbol-table gate. Fixed with an early `if (!isC && !isJs) return [];` right after computing the extension flags; removed the now-unreachable "unknown extension — try both" branch. Verified via `get-diagnostics` — 0 errors/warnings.

**Design only, not yet built — `insert` — replace ambiguous `insert_line` with `afterLine`/`beforeLine`/`onLine` (B37):** Raised and refined in conversation: `insert_line:N` has no direction word, so LLMs naturally assume the number IS the target line, but the actual behavior is "insert AFTER line N" — a silent off-by-one mismatch. There's also no way to verify a line's content before trusting its number (`afterString`/`beforeString` match content with no number; `insert_line` uses a number with zero verification). Agreed design: `afterLine:N` (insert after, today's behavior), `beforeLine:N` (insert before, the missing case), `onLine:N` + optional `matchContent:'...'` (new content becomes line N, verified against expected content if given, failing loudly on mismatch instead of silently inserting wrong). `insert_line` would remain as a deprecated alias for `afterLine`, not removed outright. See `mcp-server-refactor-plan.md` B37 for the full writeup — not implemented yet.

**Closed, re-verified against code — B24 (universal match engine) item 7 was not actually a gap:** The plan's claim that `betweenHint`/`sectionHint` don't work as standalone anchors for `insert` was checked directly against the handler and found incorrect — both already resolve fine alone (`betweenHint` via the main anchor block's `resolveScope()`, `sectionHint` via its own `resolveStructuralAnchor()` block), and the tool description/error message already list both correctly. No code or doc change was needed. B24 is now fully closed; only B32 (the deliberately-deferred str_replace port) remains as follow-on work under that umbrella.

---

## v0.16.0 — B26/B28/B35 finalized + live-tested, B32 re-audit, match-engine.js hot-reload policy decided (2026-07-19)

**Bug fixed — `lib/edit-response.js` — most edit tools never called `buffer.save()` (B26):** Only `ctx.commit()` (2 call sites) saved to disk; the other 16+ handlers using `buildEditResponse()` directly wrote to the in-memory buffer and returned success without saving. Fix: `buildEditResponse()` now takes an optional `buffer` in `meta` and awaits `buffer.save()` itself before building the response, with save failures surfaced (icon downgrades ✅→⚠️, explicit "SAVE FAILED" message) instead of silently swallowed. Live-tested across headless (`bufferForPath`) and open-tab edit paths — confirmed synchronous, confirmed disk content matches via independent `Get-Content` reads.

**Feature — read-side staleness detection completed (B28):** Edit-side disk-vs-buffer drift warnings existed already; the read half is now wired into `readTextFromFile()` (returns `{ text, staleWarning }`) and a new `lib/read-response.js` (`buildSearchResponse()` — deliberately separate from the edit-shaped `buildEditResponse()`, no save/icon/line-delta logic). All 14 read call sites updated (`get-region`, `read-file`, `get-file-summary`, `grep-file`, `read-lines`, `get-structural-anchors`, `file-line-count`, `namingcheck`, `check-function-docs`, etc.), plus multi-file scanners (`grep-project`, `search-symbol`, `replace-across-files`) via a `staleFiles` array. Live-tested end-to-end: first-touch silent seed, stale warning on external change, warning clears after being shown once, plain-text and multi-file paths all confirmed.

**Bug fixed, then superseded upstream — `lib/lint-helpers.js` — lint reported messages for the wrong file (B35):** `lintSnapshot()` queried `linter-bundle`'s `GetLinterMessages` in `"file"` viewMode, which reports whatever tab is UI-focused — completely independent of which file the edit tool actually targeted. An edit to an unfocused or never-opened file could return another open file's lint messages. Interim fix used `viewMode:"project"` + client-side path filtering. **Superseded 2026-07-19:** filed upstream bug report got `linter-bundle` fixed directly (now v2.6.0, adds a `filePath` filter to `GetLinterMessages.execute()`); `lintSnapshot()` refactored to call it directly, removing ~15 lines of workaround. Live-tested: zero cross-file leakage, correct messages when targeting the right file.

**Re-audit — B32 (match-engine vs str_replace feature parity):** All five originally-identified gaps (successNudge wiring, autoPartialMatch rescue, autoStripComment rescue, combined single-pass transform diagnosis, struct-check gating) confirmed closed in code via `lib/recover.js` and `tool-framework.js`'s declarative `features.*` gates. Only the str_replace-onto-match-engine port itself remains open — deliberately deferred given the tool's hit count and battle-tested status; will be tackled as its own careful, tested change, not opportunistically.

**Decision — `lib/match-engine.js` hot-reload behavior:** Previously logged as "unconfirmed" after several fixes needed a full restart to take effect. Closed as a non-issue rather than root-caused further: `match-engine.js` is now simply treated the same as `mcp-registration.js` — always clear the babel cache and do a full Pulsar restart for any change to this file, no reliance on hot-reload.

**Housekeeping:** Removed completed items from `mcp-server-refactor-plan.md` (B25–B35, FILE_SCHEMA migration note, functionEnd removal history, multi-line anchor fix, list-open-files field removal) — all now captured here or in earlier changelog entries. Plan file retains only open items: the B32 str_replace port, the betweenHint/sectionHint scope-only documentation gap, B20/B21/B22 (partial), B24 (engine still being built out), the T1–T6 tool consolidation roadmap, and not-yet-designed ideas (universal edit tool, stacking anchors, line-offset modifier).

---

## v0.15.5 — B31-B34: successNudge/struct-check declarative gating, lib/recover.js extraction (2026-07-17)


**Bug fixed — `lib/tool-hints.js` — `successNudge()` recommended symbol-based anchors (`inFunction`/`afterFunction`/`afterSymbol`) even on files with no parseable symbol table (B31):** The "no scoping hints used on a large file" success-path nudge always suggested `inFunction`/`afterString`/`betweenHint` regardless of file type. On a file tree-sitter can't parse (`.txt`, or any unsupported extension), `inFunction` et al. can never resolve — the suggestion was dead advice. `successNudge()` now accepts an optional `symbols` array in its `ctx`; when `symbols.length === 0`, it states plainly that the file has no parseable symbol table and recommends only `afterString`/`beforeString`, building a concrete example anchor from `matchedLineContent` when available.

**Bug fixed — `lib/mcp-registration.js` — `delete-line-range`'s hand-rolled drift nudge had the same B31 symptom (B32):** Its inline `_driftNudge` unconditionally suggested `inFunction` for any positional delete, same root cause as B31 but undocumented until an audit of `match-engine.js` against `str_replace`'s actual handler code (not just prior documentation of it) turned it up. Fixed with the same empty-symbols check, lazily fetching `getSymbols()` only when the delete is positional to avoid the tree-sitter parse cost otherwise.

**Bug fixed — `lib/mcp-registration.js` — regression introduced while fixing the above, caught same session:** the `delete-line-range` fix accidentally dropped the `const _isPositional = _resolvedVia === ...` declaration line while keeping two usages of it. Passed `node --check` (syntactically valid — a runtime-only scope error) but threw `_isPositional is not defined` on the first live call post-restart. Fixed by restoring the declaration. Caught only by a live-test pass, not by static checks — recorded in the refactor plan as a standing lesson: `node --check` does not catch scope/reference errors from a careless multi-part edit.

**Feature — `lib/recover.js` (new file):** Extracted `str_replace`'s two hand-rolled rescue mechanisms into a standalone, tool-agnostic module — zero Atom dependencies. `profileNeedle()`/`profiledMatch()` do single-pass combined-transform diagnosis: classify whitespace/encoding/trailing-comment mismatches together and retry once with a needle combining whichever transforms are needed, catching mixed-issue lines (e.g. indent + smart-quote on the same line) that a strict sequential waterfall tries independently and can miss. `partialMatchRescue()` does a full-buffer drift rescue: searches outside the resolved scope for the needle's leading lines when the in-scope search finds nothing, rescuing the case where a prior edit shifted the target region. `str_replace`'s own inline implementation is unchanged by this — the module exists for `match-engine.js` and future tools ported onto it.

**Feature — `lib/match-engine.js` — `recover.js` wired into `matchContent()` via a new `autoRescue` opt (default `true`):** after the existing exact→fuzzyWhitespace→fuzzyContent waterfall, `matchContent()` now automatically tries the combined-diagnosis rescue (stays in-scope) and, for multi-line needles, the full-buffer partial-match rescue (early-returns — operates outside the scope-relative `hits[]`/`pick` math the rest of the function uses). `autoRescue:false` opts out for strict/predictable-only matching. Note: `matchContent()`/`buildMatchResponse()` are not yet called by any tool in production — `insert` (the only tool on `match-engine.js` so far) only uses `resolveScope()`/`buildFailResponse()` — so this fix is structurally complete but unexercised until a future tool (T1-T6's `block-edit`/`block-delete`, or an eventual `str_replace` port) actually calls it.

**Feature — `lib/tool-framework.js` — declarative `features.successNudge` and `features.structCheck` gating added to `ctx.commit()`:** mirrors the existing `features.lint`/`features.styleCheck` pattern exactly. A tool opts in with one config line instead of hand-rolling its own duplicate nudge/struct-check logic — the root cause of the B31/B32 divergence in the first place. `features.successNudge:true` plus a handler-supplied `meta.nudgeCtx: { noHintsUsed, afterLineOnly, matchedLineContent, oldStr, isCodeFile, symbols? }` computes the `nudge` warning slot via `successNudge()`, lazily fetching `symbols` only when `noHintsUsed` is true. `features.structCheck:true` computes the `struct` warning slot via `struct-check.js`'s `snapshot()`/`delta()`, gated on (1) `ctx.snapshotOriginal()` having been called before the write (reuses the existing decoration-support snapshot rather than requiring a second one) and (2) the new `isStructFileType(filePath)` export, so non-code files like `.txt` are excluded automatically — and the check only ever runs for tools that explicitly opt in.

**Feature — `lib/struct-check.js` — `isStructFileType(filePath)` added:** exports the file-extension gate (previously an inline-only regex duplicated inside `edit-response.js`'s `preEditSnapshot()`) as a reusable helper, single source of truth for the new `ctx.commit()` call site. `edit-response.js`'s own existing inline copy is left untouched — working code, no reason to touch it.

**Change — `lib/mcp-registration.js` — `insert`'s `insert_line` (legacy positional) path migrated onto the new gating:** added `successNudge: true` and `structCheck: true` to `insert`'s `features`. `insert_line`'s previous hand-rolled `_driftNudge` (B21 — always correctly suggested `afterString`, never actually had the B31 symptom) replaced with a `ctx.commit()` call carrying `nudgeCtx`. Added `ctx.snapshotOriginal()` before the write so `structCheck` has a pre-edit baseline. Trade-off: the old nudge's dynamic "line numbers have shifted by +N lines" sentence is dropped, since `successNudge()` doesn't carry that context — the core actionable advice (positional, switch to `afterString`) is preserved and now also gets B31's empty-symbol-table awareness. `insert`'s other four success paths (`endOfFile`, `betweenHint`, `sectionHint`/`preprocBlock`, content-anchor) were deliberately left untouched — they always have a hint present, so the new gating would produce nothing for them regardless, and converting them offered no behaviour change for real regression risk on a live, heavily-used tool.

**Live-verified (2026-07-17, post-restart):** `insert`'s `insert_line` nudge correctly omits `inFunction`/`afterFunction`/`afterSymbol` on a `.txt` file and suggests `afterString` using the real matched line as an example; `delete-line-range` positional correctly omits `inFunction` on the same `.txt` and correctly keeps it on a `.js` file with real symbols; struct-check correctly warns on an unbalanced-brace insert into a `.js` file, stays silent on a balanced insert, and stays silent on a `.txt` file regardless of brace content.

**Discovered, not yet fixed — logged as B35 in the refactor plan:** an unrelated `lint` warning citing JavaScript-specific ESLint rules (`no-unreachable`, `no-constant-condition`) fired on a `.txt` file during the struct-check live test, from a call that never requested linting. Not caused by anything in this entry — logged separately for follow-up, not yet root-caused.

`node --check` clean on `tool-framework.js`, `struct-check.js`, `match-engine.js`, `recover.js`, `mcp-registration.js`. `recover.js` and `struct-check.js`'s new `isStructFileType()` export were both smoke-tested standalone via `node -e require(...)` (zero Atom dependencies, safe outside Pulsar).

---

## v0.15.4 — B25: multi-line afterString/beforeString anchors, full diagnostic parity (2026-06-20)

**Feature — `lib/tree-sitter-symbols.js` — `resolveMultiLineStringPosition()` added:** `resolveStringPosition` previously scanned single lines only (`allLines[i].includes(text)`), so any multi-line `afterString`/`beforeString` (containing `\n`) could never match — always `notFound`, silently. `resolveStringPosition` now detects `text.includes('\n')` and delegates to the new `resolveMultiLineStringPosition()`, which scans for N consecutive `allLines` entries matching the split anchor text — exact match first, falling back to trim-fuzzy (handles indentation drift between lines) if no exact block is found. Returns the same `{ anchorRow, startRow, endRow }` shape (plus `multiLine: true` / `viaTrim`) so all callers work unchanged.

**Docs — `lib/schema.js` — `ANCHOR_SCHEMA` comments updated:** `afterString`/`beforeString` field comments now state multi-line text is supported as a consecutive-line block match but should be used only when no single line is unique enough — prefer a single unique line for reliability.

**Improvement — `lib/mcp-registration.js` — multi-line match tip added to `notFound` diagnostics on all 5 `afterString`/`beforeString` call sites:** Previously only `str_replace` told the LLM when its anchor had matched (or failed) as a multi-line block. The same `r.multiLine`-driven tip — *"matched as a multi-line block (N lines) — prefer a SINGLE unique line for reliability"* — has been added to the `notFound` failure path of `insert`, `delete-line-range`, `replace-block`, and `replace-function-body`, bringing all 5 tools that use `afterString`/`beforeString` to parity.

**Root cause / history:** Live incident this session — an LLM session passed a 3-line `afterString`, got a bare `notFound`, and escalated to a PowerShell workaround instead of recognising the anchor itself was malformed for the (then-broken) matcher. Tracked as bug B25 in the refactor plan. The core feature fix and schema doc update were completed in an earlier session; this entry finishes the diagnostic-message parity across all five tools.

`node --check` + `eslint@8` clean (0 errors, 0 warnings) on `mcp-registration.js`, `tree-sitter-symbols.js`, `schema.js`.

---

## v0.15.3 — insert_line convention fix (2026-06-18)

**Bug fixed — `lib/mcp-registration.js` — `insert_line:N` was inserting BEFORE line N, not after:** Standard editor convention (Cline, Claude Code, VS Code) is that inserting at line N places new content after line N, pushing subsequent lines down. The insert handler was using `row = insert_line - 1` which inserted before the target line — off by one from what any LLM familiar with other tools would expect.

Fix: changed `row` from `insert_line - 1` to `insert_line`. New content now appears after line N. Also updated the dryRun context slices and the dryRun message ("before line N" → "after line N"). Description updated to explicitly state "inserts AFTER line N, matching standard editor convention".

---

## v0.15.2 — str_replace failure messages: full scan diagnostics (2026-06-18)

**Improvement — `lib/mcp-registration.js` — str_replace fail path now scans full file and reports all match locations (B22 partial):**

Previously the `scanForOldStr` block only ran when a scope hint was active (`_hasScope`), only reported hits outside the active scope, silently discarded `hitsInsideScope`, and had a broken `=== null` check that never fired for "not found anywhere" (zero-hit results return `{ total: 0 }`, not `null`).

Three new diagnostic messages now appear in every str_replace failure:

- `❌ NOT FOUND ANYWHERE` — fires when `old_str` has zero hits anywhere in the file (`_fullScan.total === 0`). Names the active hint (`afterLine:40`, `afterString:"foo"`, `inFunction:"bar"`, etc.) so the LLM knows both the hint and the `old_str` need verifying. Always runs regardless of whether a scope hint was active.

- `🔍 MATCH LOCATION FOUND inside scope at L<n>` — fires when the exact text of `old_str` is present inside the hint window but the commit failed due to whitespace mismatch or partial match. Previously these hits were found and discarded silently. Now the LLM gets the exact line number and function context so it can re-read that area and fix `old_str` directly.

- `🚨 FOUND OUTSIDE SCOPE` — existing message, now also names the active hint in parentheses (e.g. `hint: inFunction:"test_smart_quotes"`).

- No-scope-hint path added: when no hint is set and `old_str` fails, all hits across the file are listed with line numbers and function context so the LLM can identify which occurrence to target and add an appropriate scope hint.

**Improvement — `lib/mcp-registration.js` — `afterLine`/`beforeLine` drift nudge fires on all failure types (B22):**

Previously the drift nudge (suggesting `afterString` as a drift-immune alternative) was guarded by `wsIssues.length === 0 && partialMatchLines === 0` — it was suppressed when the failure involved a whitespace mismatch or partial match. The guard is removed. The nudge now fires whenever a positional line hint was active, regardless of failure type. Message also improved: `"use afterString:'...' instead of afterLine"` rather than the passive `"next time use afterString"`.

**Improvement — `lib/tool-hints.js` — `successNudge` Case 1 wording sharpened:**

On a successful `str_replace` that used only `afterLine` (no content-stable hint), the upgrade suggestion changed from `"Next time use afterString:… — it's content-stable"` to `"Switch to afterString:… — that anchor is content-stable and will find the right location even after edits."` Removes passive framing; reads as an immediate actionable correction.

---

## v0.15.1 — Hint failures now visible in fault log (2026-06-18)

**Bug fixed — `lib/mcp-registration.js` — hint failures not logged to fault log (B18 + B19):** All hint early-return paths in `str_replace` (12 sites) and `insert` (8 sites) bumped stats counters but never called `logFailure`. The fault log only ever received `noMatch`/`whitespace`/`partialMatch` entries — content failures. All hint resolution failures (`afterString` not found, `inFunction` not found/ambiguous/needsTreeSitter, `betweenHint` start/end not found, `afterFunction`/`beforeFunction`/`afterSymbol`/`beforeSymbol` not found/ambiguous, `afterContent`/`beforeContent` not found/ambiguous, `functionEnd` not found) were completely invisible and uninspectable.

Fix: added `logHintFailure()` module-level helper that wraps `logFailure` with a structured `reason` field: `"hintFault:<hintName>:<variant>"` (e.g. `hintFault:afterString:notFound`, `hintFault:inFunction:ambiguous`). Also records `hintValue` (the failing anchor string, truncated to 80 chars) and `oldStrPreview`. Wired at all 20 sites across both tools. The `sectionHint`/`preprocBlock` structural anchor path in `insert` already had `logFailure` — left untouched.

The fault log `reason` field now takes one of two forms: content failures (`noMatch`, `whitespace`, `partialMatch`, `encoding`) or hint failures (`hintFault:<hintName>:<variant>`). Both the list view Reason column and the detail view in the Fault Log panel now show the distinction clearly.

---

## v0.15.0 — filePath routing, focus toggle, critical bump fix, lint cleanup (2026-06-18)

**Bug fixed — `lib/tool-framework.js` — `bump` missing from deps destructure (critical):** `bump` was passed to `makeRegisterMcpTool()` in `mcp-registration.js` but was never destructured from `deps` in `tool-framework.js`. Every `ctx.fail()`, `ctx.commit()`, and `ctx.dryRunReturn()` call threw `ReferenceError: bump is not defined` at runtime, meaning stats were never bumped, `onCommit` never fired, and `lastEditedFilePath` was never set. All framework-routed tools were silently broken for stats tracking.

**Bug fixed — `lib/pulsar-edit-mcp-server.js` — `loadMcpModules` only cache-busted `mcp-registration.js`:** `tool-framework.js` and `schema.js` were not invalidated on hot-reload, so changes to either file were silently ignored until a full Pulsar window reload. Now all three are busted via a `bust()` helper before re-requiring.

**Bug fixed — `lib/buffer-helpers.js` — `readTextFromFile` `fs.readFileSync` fallback removed:** The fallback bypassed Pulsar's encoding detection and could return BOM-prefixed text (`\uFEFF`). `bufferForPath` is reliable and handles encoding correctly; if it throws, the error now surfaces visibly rather than falling back silently to a raw disk read.

**Bug fixed — `lib/mcp-registration.js` — 14 `no-undef` lint warnings:** `replace-block`, `replace-function-body`, `delete-line-range`, and `delete-block` handler destructures were missing newer hint names added to `ANCHOR_SCHEMA`: `afterFunction`, `beforeFunction`, `afterSymbol`, `beforeSymbol`, `beforeString`, `afterLine`, `beforeLine`. All four updated to match full hint set.

**Bug fixed — lint cleanup across project:** `chat-functions.js` — `eslint-disable-next-line` on intentional `while(true)` SSE loop. Both spec files — `eslint-env jasmine` + `global waitsForPromise` + unused imports prefixed `_`. `pulsar-edit-mcp-server.js` — unused `tools` var renamed `_tools`.

**Feature — `lib/schema.js` — `filePath` added to `ANCHOR_SCHEMA`:** All edit tools that spread `ANCHOR_SCHEMA` now accept an optional `filePath` parameter. The framework resolves the buffer by path rather than using the active tab for writes.

**Feature — `lib/tool-framework.js` — buffer-by-path acquisition:** Editor acquisition block rewritten with three priority paths: (1) `args.filePath` + file open in tab → use existing `TextEditor` buffer directly; (2) `args.filePath` + file not open → `atom.project.bufferForPath()` — no tab created, full undo and save support, no focus change ever; (3) no `filePath` + `requiresEditor` → active tab (read/nav/cursor tools only). Active tab is now never used for writes. Added `ctx.filePath` to ctx object.

**Feature — focus edited file toggle:** Post-commit, if the edited file is open in a tab and `pulsar-edit-mcp-server.focusEditedFile` config is `true`, the tab is brought to front via `activateItem`. Closed files (edited via `bufferForPath`) never trigger a focus change regardless of toggle state. Config key added to `package.json` configSchema (boolean, default `true`, order 6). `Packages → MCP Server → Toggle Focus Edited File` command reads/writes the config and shows a notification. `onCommit` callback now fires for both open-tab and bufferForPath edits (previously only fired when `editor` was non-null).

**Feature — `Packages → MCP Server → Show Last Edited File`:** After any successful commit, `lastEditedFilePath` is set via `onCommit`. The menu command calls `atom.workspace.open(filePath, { activateItem: true, searchAllPanes: true })` to bring that file to front on demand. Shows an info notification if no file has been edited yet this session.

---

## v0.14.4 — Bug fixes: stats, logging, disposable leaks, duplicate detection (2026-06-17)

**Bug fixed — `lib/edit-stats.js` — silent catch in `appendSessionHistory` / `logFailure` (B1):** Both `catch (_) {}` blocks were empty, making disk-full or permission errors completely invisible. Both now log `console.warn('[edit-stats] X failed:', e.message)`.

**Bug fixed — `lib/edit-stats.js` — redundant stats writes on shutdown (B2):** `process.on('exit')`, `SIGTERM`, and `SIGHUP` each duplicated the `syncToLifetime()` + `writeFileSync` inline, meaning up to 3 writes on graceful shutdown. Extracted into a single `_flushSync()` helper (with its own `console.warn` on error) called by all three handlers.

**Bug fixed — `lib/tree-sitter-symbols.js` — silent catch in `getSymbolsFromEditor` (B8):** Top-level `try/catch` returned `[]` with no logging on any error, making grammar load failures and tree-sitter API breakage invisible. Now logs `console.warn('[tree-sitter-symbols] getSymbolsFromEditor failed:', ...)` before returning `[]`.

**Bug fixed — `lib/tool-framework.js` — no duplicate tool name detection (B7):** `server.registerTool` with a duplicate name silently overwrote the previous registration. Added a `_registeredNames` Set inside `makeRegisterMcpTool`; any duplicate now logs `console.warn('[tool-framework] duplicate tool name "X" — previous registration will be overwritten')`.

**Bug fixed — `lib/chat-panel.js` — `atom.commands.add` disposable not tracked (B5):** Return value of `atom.commands.add(this.element, {...})` was never stored or disposed, causing commands to persist after the panel was destroyed. Now stored as `this._commandsDisposable` and disposed in `destroy()`.

**Bug fixed — `lib/chat-panel.js` — `atom.contextMenu.add` accumulates on every panel instantiation (B4):** Return value of `atom.contextMenu.add(...)` was never stored or disposed, causing context-menu entries to stack up on every open/close cycle. Now stored as `this._contextMenuDisposable` and disposed in `destroy()`.

**Feature — `lib/edit-stats.js` + `mcp-registration.js` — fuzzy trigger detail in stats (#4):** Added `fuzzyTriggerReasons: { needsWhitespace, needsContent, needsComment, partial }` to `str_replace` stats. Each flag is bumped when the auto-retry diagnosis fires for that reason. Surfaced in `get-edit-stats` via `TOOL_REGISTRY compute()` (suppressed when all zero).

**Feature — `lib/edit-stats.js` + `mcp-registration.js` — hint performance tracking + fault classification (#5a):** Added `hintsSucceeded` and `hintsFailed` objects (parallel to `hintsUsed`) to `str_replace` stats, bumped at commit and noMatch respectively for each active hint. Added `faultBuckets: { contentFaults, hintFaults }` — `contentFaults` when old_str is genuinely absent, `hintFaults` alongside every `outOfScope`/`afterNotFound`/`wrongOccurrence`. `get-edit-stats` now exposes `hintSuccessRate: { [hint]: { ok, fail, pct } }` for any hint that has been used.

---

## v0.14.3 — Auto-save on edit commit (2026-06-16)

**Feature — `lib/tool-framework.js` — auto-save on `ctx.commit()` (#20):** Added `if (buffer) await buffer.save()` inside `ctx.commit()`, after `decorateEditedLines` and before the hit counter bump. Every tool that goes through the framework now saves the file automatically on a successful edit — no more manual `save-file` calls needed after edits. Framework version bumped to v1.1 in header comment.

---

## v0.14.2 — Bug fixes: stats, str_replace, grep_project, named capture groups (2026-06-16)

**Bug fixed — `lib/edit-stats.js` — nearLine hint silently dropped:** `READ_LINES_HINT_KEYS` was missing the `nearLine` key, so `read-lines` handler's `bump('nearLine')` call hit no slot and was silently discarded. Fix: added `READ_LINES_HINT_KEYS = { ...FULL_HINT_KEYS, nearLine: 0 }` and wired it into the `read_lines` editStats block. (#22 side-effect fix)

**Bug fixed — `lib/mcp-registration.js` — `afterLineOnly` hardcoded `false` in `successNudge` (#23):** Case 1 of `successNudge` (the "you used only a line-number hint" nudge) could never fire because `afterLineOnly` was always `false`. Fixed to compute from actual hint params.

**Bug fixed — `lib/edit-stats.js` + `mcp-registration.js` — stale `get_linter_messages` counter (#24):** Dead counter block and `TOOL_REGISTRY` entry for the old `get_linter_messages` tool removed from both files.

**Bug fixed — `lib/mcp-registration.js` — `_hasScope` TDZ crash on `tool-catalogue.js` hot-reload (#26):** `const _hasScope` was declared at ~L971 inside the `str_replace` handler body but used at ~L895 (the `noMatch` path). `const` puts the binding in TDZ for the entire enclosing block, so any `noMatch` execution crashed with "Cannot access '_hasScope' before initialization". This also caused `str_replace` to abort writes to `tool-catalogue.js` on every hot-reload. Fix: moved `_hasScope` declaration to top of handler (after `_radius`). `str_replace` on `tool-catalogue.js` now works correctly.

**Bug fixed — `lib/string-utils.js` + `.mcp-ignore` + `lib/buffer-helpers.js` — `grep_project` broken on all globbed searches (#28):** Three fixes: (1) `globToRegex` built `^(pattern)$` — the `^` anchor means it only matches strings that start with the pattern, but `walkDir` returns absolute paths like `C:\Users\...\lib\foo.js`, so `^lib/*.js` never matched. Fix: removed `^`, now suffix-match `(pattern)$`. (2) `node_modules/` was absent from `.mcp-ignore`, causing unglobbed searches to walk 5000+ files. (3) `readTextFromFile` hardened with `fs.readFileSync` fallback if `bufferForPath` throws.

**Feature — `lib/string-utils.js` + `mcp-registration.js` + `tool-catalogue.js` — named capture groups `$<name>` in replace tools (#10):** `applyReplacement` now accepts a 6th `namedGroups` argument. Regex extended to handle `$<name>` syntax. Four call sites in `mcp-registration.js` updated to extract and pass `namedGroups`. `replace-all` and `replace-across-files` descriptions in `tool-catalogue.js` updated to document `$<name>` syntax.

**Docs — `lib/tool-catalogue.js` — string anchors for unstructured files (#15):** `str_replace` description updated to include a worked example of `afterString:'## Installation'` and `betweenHint:{start:'## Config',end:'## Usage'}` for markdown/config files. Matches the example already in the `insert` description.

**Milestone — Tool Framework migration fully complete (all tools):** All deferred tools confirmed migrated by code inspection: `run-command` (L2496), `replace-across-files` (L2722), `get-repo-map` (L5060), and all 6 Ghidra tools (L5337–L5531). No bare `server.registerTool` call sites remain for tool handlers. The deferred tool migrations section has been removed from the refactor plan.

 Added `SESSION_HISTORY_PATH` and `appendSessionHistory(entry)` to `edit-stats.js`. Called at both `get-edit-stats reset:true` sites (inline handler + `resetEditStats()`). `getEditStats()` reads the last 5 lines of `session-history.ndjson` and returns them as `recentSessions`. Schema: `{ts, session, edits, hits, faults, misses, hitRate, searches, searchHits}`.

---

## v0.14.1 — Fix grep-project 0-match race on large closed files (2026-06-16)

**Bug fixed — `lib/buffer-helpers.js`:** `readFileOrBuffer()` used `atom.workspace.open(filePath, { activateItem: false })` as its fallback for closed files. On large files (~6600+ lines) this had a race condition where `getText()` returned empty or partial text because the buffer wasn't fully populated when the promise resolved. This caused `grep-project` (and all other read-only tools) to return 0 matches on `mcp-registration.js` and any other large closed file. Also opened a hidden Pulsar tab for every file scanned, polluting the workspace.

**Fix:** Added `readTextFromFile()` — a new read-only helper that uses `await atom.project.bufferForPath(filePath)` for closed files. `bufferForPath()` resolves only when the buffer is fully loaded, uses Pulsar's encoding detection (no `\uFFFD` mojibake), and creates no pane item. All 14 read-only call sites in `mcp-registration.js` (`grep-file`, `grep-project`, `read-file`, `read-lines`, `get-region`, `search-symbol`, `file-line-count`, `get-repo-map`, `get-function-body`, `add-comment`, `list-project-functions`, and others) switched to `readTextFromFile()`. The write-path call in `replace-across-files` (commit step) retains `atom.workspace.open()` — it needs a real pane item for undo history and checkpoint support. `readFileOrBuffer()` kept in exports for write-path callers.

---

## v0.14.0 — Tool Framework Phase 4f–4g complete: full migration (2026-06-12)

**Change — Tool Framework Phase 4f (`lib/mcp-registration.js`):** 4 debugging-group tools migrated to `registerMcpTool({ category:'command', requiresEditor:false, group:'debugging' })`: `get-debug-log`, `get-failure-log`, `get-edit-stats`, `session-notes`. `loadNotes()` helper lifted out of old `{ const curTool }` scope to `if(g('debugging'))` outer scope (same pattern as `findCompiler()` in 4d). All `dbg(curTool,...)` calls replaced with string literals.

**Change — Tool Framework Phase 4g (`lib/mcp-registration.js`):** 5 kernelC-group tools migrated to `registerMcpTool({ category:'command', group:'kernelC' })`: `checkpatch` (requiresEditor:false), `check-struct` (requiresEditor:false), `namingcheck` (requiresEditor:false), `check-function-docs` (requiresEditor:false), `insert-function-doc` (requiresEditor:true). `curStats = editStats[curTool] || ...` inline init patterns updated to use string literals. `bump(curTool, "hits")` in check-struct updated to `bump("check-struct", "hits")`.

**Milestone — Tool Framework migration complete:** All non-deferred tools now on `registerMcpTool()`. Remaining SKIP/DEFER tools: `run-command`, `replace-across-files`, `get-repo-map`, 6× Ghidra tools (deferred indefinitely per refactor plan).

## v0.13.0 — Tool Framework Phase 4a–4e: remaining tool migrations (2026-06-12)

**Change — Tool Framework Phase 4a (`lib/mcp-registration.js`):** 6 fileOps file-management tools migrated to `registerMcpTool({ category:'command', requiresEditor:false })`: `create-file`, `move-file`, `copy-file`, `rename-file`, `create-folder`, `rename-folder`. Thin wrappers with no stats bumping — `console.log(CMD)` lines dropped (framework handles logging).

**Change — Tool Framework Phase 4b (`lib/mcp-registration.js`):** 4 edit-group tools migrated: `delete-line` (deprecated wrapper), `get-selection`, `get-region`, `get-structural-anchors`. `get-region` and `get-structural-anchors` used `delete-line-range` + `insert` pattern due to deep nesting (8-space indent inside outer `{ const curTool }` block made `str_replace` fuzzyWhitespace unreliable on 90+ line handlers).

**Change — Tool Framework Phase 4c (`lib/mcp-registration.js`):** 4 safety-group tools migrated to `registerMcpTool({ category:'command' })`: `diff-preview`, `checkpoint`, `restore-checkpoint` (`requiresEditor:true`), `list-checkpoints` (`requiresEditor:false`). No stats bumping — command category thin wrappers.

**Change — Tool Framework Phase 4d (`lib/mcp-registration.js`):** 2 diagnostics-group tools migrated: `get-compiler-diagnostics`, `get-diagnostics`. `get-compiler-diagnostics` had three helper functions (`findCompiler`, `buildCmd`, `parseLine`) and two regexes (`gccRe`, `msvcRe`) nested inside the old `{ const curTool }` scope block — these were lifted out and dedented one level into the `if (g('diagnostics'))` block scope, where the handler can still close over them. `get-diagnostics` retains its direct `bump('get_linter_messages', 'hits')` calls — correct, as these are named stat keys not `ctx.commit()` paths. Both `requiresEditor:false`.

**Change — Tool Framework Phase 4e (`lib/mcp-registration.js`):** 3 tools migrated: `highlight-range` (`group:'highlight'`, `requiresEditor:true`), `list-tools` (`group:'core'`, `requiresEditor:false`), `enable-group` (`group:'core'`, `requiresEditor:false`). `list-tools` and `enable-group` were always-on discovery tools with no `if (g(...))` guard — they register in sequence without a group gate and use `group:'core'` matching the tool catalogue.

## v0.13.0 — Tool Framework Phase 3+4 complete: all search/nav tools migrated, legacy aliases removed (2026-06-12)

**Change — Tool Framework Phase 3 (`lib/mcp-registration.js`):** All search and nav tools migrated from bare `server.registerTool()` to `registerMcpTool()`. Search tools migrated: `grep-file`, `grep-project`, `search-symbol`, `find-text`. Nav tools migrated: `get-document`, `get-line-count`, `get-filename`, `get-full-path`, `get-project-files`, `open-file`, `goto-line`, `list-open-files`, `get-active-editor-info`, `close-file`, `goto-focus`, `get-project-paths`, `add-project-path`, `undo`, `redo`, `read-file`, `save-file`, `save-all`, `get-file-summary`, `get-includes-and-defines`, `list-project-functions`, `read-lines`, `file-line-count`. Total `registerMcpTool()` call count: 38. `get-repo-map` deferred (complex handler). Ghidra tools left as-is (minimal boilerplate).

**Change — Tool Framework Phase 4 cleanup (`lib/mcp-registration.js`):** All 7 legacy per-tool consecutive failure counter alias declarations removed: `strReplFailures`, `insertFailures`, `deleteFailures`, `deleteBlockFailures`, `replaceBlockFailures`, `sedFailures`, `patchFailures`. All usages replaced with `ctx.consec` directly (`ctx.consec.count++`, `counter: ctx.consec`, `ctx.consec.count = 0`). Return object keys standardised from `xxxFailures: alias.count` to `consecFailures: ctx.consec.count`. Counter ownership now fully consolidated in `tool-framework.js` `consecCounters` map.

**Change — `lib/buffer-helpers.js` (v0.12.0 carry-forward):** `readFileOrBuffer` fallback now uses `atom.workspace.open(filePath, { activateItem: false })` instead of `fs.promises.readFile` — Pulsar's encoding-aware buffer is always used, fixing silent `grep-file` misses on files with non-ASCII content.

## v0.12.0 — UTF-8 clean + grep always uses live buffer (2026-06-12)

**Bug fixed — `mcp-registration.js` mojibake:** 194 `\uFFFD` replacement characters remained in inline comments throughout `mcp-registration.js` — all were em-dashes (`—`) that survived previous partial repairs. Replaced all 194 with U+2014 directly on disk via a one-line Node script. File is now fully clean UTF-8. All other `lib/*.js` files were already clean (0 `\uFFFD`).

**Bug fixed — `readFileOrBuffer` encoding mismatch (`lib/buffer-helpers.js`):** When a file was not already open in Pulsar, `readFileOrBuffer` fell back to `fs.promises.readFile(path, "utf8")`. Node's UTF-8 decoder replaces invalid byte sequences with `\uFFFD`, so any file with residual cp1252 bytes on disk would cause `grep-file` queries containing Unicode chars (arrows, em-dashes) to silently return no matches even when the content was visually present. Fix: replaced the `fs.promises.readFile` fallback with `atom.workspace.open(filePath, { activateItem: false, searchAllPanes: true })` — Pulsar's own encoding detection is used, producing a buffer that exactly matches what an already-open editor returns. `activateItem: false` means the file opens silently without switching focus.


## v0.11.9 — Tool Framework Phase 2 complete: all edit tools migrated (2026-06-12)

**Change — `lib/tool-framework.js` + `lib/mcp-registration.js`:** All 8 main edit tools now registered via `registerMcpTool()` instead of bare `server.registerTool()`. Migrated in sessions 40–47: `str_replace`, `insert`, `delete-line-range`, `delete-block`, `replace-function-body`, `replace-block`, `sed`, `apply-patch`. Each handler receives a `ctx` object with `editor`, `buffer`, `allLines`, `text`, `ctx.consec` (consecutive failure counter), `ctx.fail()`, `ctx.commit()`, `ctx.dryRunReturn()`, and `ctx.snapshotOriginal()` — eliminating per-tool boilerplate for editor acquisition, stats bumping, and failure counter management.

**Change — `apply-patch` group corrected:** `apply-patch` was incorrectly placed in the `fileOps` toggle group. Moved to `edit` group in both `mcp-registration.js` (`if (g('edit'))` guard) and `lib/tool-catalogue.js`. It is an edit tool — it modifies buffer content — and should be enabled/disabled with the other edit tools.

**Removed from module scope:** Per-tool failure counter objects (`strReplFailures`, `insertFailures`, `deleteFailures`, `replaceBlockFailures`, `patchFailures`, `sedFailures`) no longer declared at module scope in `mcp-registration.js`. All are now managed internally by the framework's `consecCounters` map.

## v0.11.8 — .mcp-ignore: periodic rescan via onDidChangePaths (2026-06-11)

**Bug fixed:** `.mcp-ignore` rules only took effect if the ignore list was populated at server startup. If the user added rules to `.mcp-ignore` after startup, or switched to a different project root (File → Add/Remove Folder), the ignore state would not update.

**Root cause:** `reloadMcpIgnore()` was called once on `require` in `mcp-ignore.js`. The `fs.watch` watcher was set up on the project root at that moment. If `atom.project.getPaths()` returned `[]` at require-time (before Pulsar fully activates), the watcher was attached to `process.cwd()` instead of the real project root, so changes to `.mcp-ignore` were never seen. Even when the project root was correct, switching roots left the old watcher in place.

**Change — `lib/mcp-ignore.js`:** Added `initMcpIgnore()` export. Calls `reloadMcpIgnore()` immediately (with the now-correct project root), then subscribes to `atom.project.onDidChangePaths` so any future root change triggers a fresh reload. Returns a `Disposable` for cleanup.

**Change — `lib/mcp-registration.js`:** Destructures `initMcpIgnore` from `./mcp-ignore`. Calls `packageDisposables.add(initMcpIgnore())` immediately after `packageDisposables` is created — at this point `mcp-registration.js` is loaded via `restartServer()` which is deferred to `onDidActivateInitialPackages`, so `atom.project` is fully ready.


## v0.11.7 — .mcp-ignore: wire _checkIgnored into registerTool wrapper (2026-06-11)

**Change — `lib/mcp-registration.js`:** `_checkIgnored()` was defined but never called. Added a `EDIT_TOOL_NAMES` Set (built once from `TOOL_CATALOGUE.filter(t => t.group === 'edit')`) inside `mcpRegistration()`. The `server.registerTool` wrapper now checks `EDIT_TOOL_NAMES.has(name)` and calls `_checkIgnored(atom.workspace.getActiveTextEditor())` before invoking the handler — a single guard covering all edit-group tools. Unused `reloadMcpIgnore` and `getMcpIgnoreInfo` imports renamed to `_reloadMcpIgnore` / `_getMcpIgnoreInfo` to satisfy ESLint no-unused-vars.

**Complete `.mcp-ignore` coverage (three locations):**
1. `buffer-helpers.js` `walkDir()` — filters ignored files/dirs from directory traversal (grep-project, get-repo-map, replace-across-files).
2. `buffer-helpers.js` `readFileOrBuffer()` — throws on ignored paths for all read tools that call it.
3. `mcp-registration.js` `server.registerTool` wrapper — blocks all edit-group tool handlers when the active editor's file is ignored.

## v0.11.5 — run-command focus restore: await before resolve (2026-06-11)

**Bug fixed:** `run-command` reported the tool result before the active tab restore had actually completed. `atom.workspace.open()` is async — calling it fire-and-forget then immediately calling `resolve()` meant the tab switch raced the tool return and lost. In practice the previously active tab appeared unchanged (still the default) rather than being visibly restored.

**Change — `lib/mcp-registration.js`:** `resolve()` is now called inside `focusPromise.then()` instead of after it. `focusPromise` is either the `atom.workspace.open()` promise (with `.catch(()=>{})`) or `Promise.resolve()` when no active path was captured. This guarantees the tab has switched before the tool returns.

## v0.11.6 — remove filePath from insert-function-doc (2026-06-11)

**Change — `lib/mcp-registration.js`:** `insert-function-doc` no longer accepts a `filePath` parameter. All edit tools now require `open-file` first to set the active editor — passing a path to an edit tool was a false affordance that silently hit the wrong file when the target wasn't active. Description updated to say "Use open-file to switch to the target file before calling this tool." Handler simplified to always use `atom.workspace.getActiveTextEditor()`.

 — run-command restores active editor focus (2026-06-11)

**Change — `lib/mcp-registration.js`:** `run-command` pre-flight now captures the active editor path (`activeEditorPath`) alongside `openEditors`. After the post-execution reload loop completes, `atom.workspace.open(activeEditorPath, { activateItem: true, searchAllPanes: true })` is called (fire-and-forget, errors ignored) to restore the tab that had focus before the command ran. Prevents the active editor shifting to whichever reloaded file was processed last.

## v0.11.3 — BUG-B fix: autoStripComment short-needle guard (2026-06-11)

**Bug fixed:** `autoStripComment` could silently commit to the wrong line when stripping a trailing comment left a needle too short to be a reliable anchor inside the hint window (e.g. a single token or empty last line). The fuzzy trimmed-line search would then match the wrong occurrence and commit with a `/* CHECK: ... */` marker at the wrong location.

**Change — `lib/mcp-registration.js`:** Added minimum-length guard before the `autoStripComment` fuzzy search. If `strippedLast` has fewer than 8 non-whitespace chars, or the full stripped needle fewer than 10, the rescue is skipped and falls through to normal failure reporting. Named constants `STRIP_MIN_LAST = 8` and `STRIP_MIN_TOTAL = 10` inline.

## v0.11.2 — BUG-A fix: ambiguityCheck scope awareness (2026-06-11)

**Bug fixed:** `fuzzyContent:true` combined with `inFunction` (or any non-`functionHint` scope hint) triggered a false ambiguity error because `ambiguityCheck` was scanning the full buffer and `noScopeHint` did not include `inFunction`, `inSymbol`, `lineContentHint`, `afterFunction`, `beforeFunction`, `afterSymbol`, `beforeSymbol`, `afterString`, `beforeString`, `afterLine`, or `beforeLine`.

**Changes:**
- `lib/tool-hints.js` — `ambiguityCheck` accepts optional `scopedText` parameter; when provided, occurrence counting runs on the scoped region only (with line numbers reported relative to the full buffer for LLM readability). JSDoc updated.
- `lib/mcp-registration.js` — `ambiguityCheck` call: `noScopeHint` replaced with `_hasScope` flag that covers all 12 scoping hints + `occurrence > 1`. `scopedText` passed as `text.substring(searchStart, searchEnd)` when the region has been narrowed. `successNudge` call: `noHintsUsed` and `lineNumberHintOnly` likewise updated to cover the full hint set.


**New tools:**
- `get-failure-log` (debugging group) — query `failure-log.ndjson` directly from the LLM. Args: `tail` (default 20, max 200), `tool`, `reason`, `filePath` filters. Returns structured JSON. Complements `get-edit-stats` with per-failure detail. Added to `tool-catalogue.js`.

**Fault log viewer UI (`pulsar-edit-mcp-server.js`):**
- New `showFaultLog()` modal command (**Packages → MCP Server → Show Fault Log...**): reads `failure-log.ndjson`, shows newest-first table with `#`, Time, Tool (cyan), Reason (amber), File, Line, Detail columns. Live filter inputs for tool / reason / file substring. Count badge `X / Y entries` updates with filter. 🗑 Clear Log button with confirm prompt.
- Row click opens a detail overlay (absolutely-positioned inside the modal element — not a second modal panel). Shows all fields in a grid: `bufferPreview` dark-green, `diffVsBuffer` dark-red, `oldStrPreview` dark-amber monospace blocks. Raw JSON pre block at bottom. `← Back to list` button removes the overlay without closing the parent.

**`run-command` pre-flight + post-execution (`mcp-registration.js`):**
- Pre-flight: snapshots all open editor buffers as checkpoints keyed `_run-command-<ts>:<path>`. Saves all modified buffers to disk. Records mtimes of all open files.
- Post-execution: compares mtimes after process close; reloads any externally-modified files into buffers via `setTextViaDiff`. Result includes `preFlightCheckpoint`, `savedBeforeRun[]`, `reloadedAfterRun[]`.

**`logFailure` context improvements (`mcp-registration.js`):**
- `str_replace` noMatch/whitespace: `bufferPreview` ±5 lines around hint row, `oldStrPreview` first 6 lines formatted `[1]: ...\n[2]: ...`.
- `insert` anchorNotFound: `oldStrPreview` = full anchor string, `bufferPreview` = first 15 lines of function scope, `scopeLines` = range description.
- `replace-block` anchorNotFound: `oldStrPreview` = full anchor, `bufferPreview` = 15 lines from `searchStartRow`.
- `replace-function-body` notFound: `oldStrPreview` = fn name, `availableFunctions` = first 20 function names, `closestMatches` = near-miss names.

**Other:**
- `open-file` divergence warning added then removed — the post-execution buffer reload in `run-command` is the correct architectural answer (see refactor plan).
- `replace-across-files` closed-file handling: closed files now opened via `atom.workspace.open(filePath, {activateItem:false})` before `setTextViaDiff`. Full undo history on all affected files; no direct `fs.promises.writeFile` for content edits.
- `str_replace` similarity fix: closest-region and Levenshtein similarity score now always run on noMatch (was previously gated inside `if (fuzzyRow >= 0)` — dead code on single-line failures and pure noMatch cases).

## v0.11.0 — Library extraction refactor (2026-06-10)

`mcp-registration.js` has been refactored from a single ~8007-line monolith into a set of focused shared libraries. All code moves are pure extractions — no behaviour changes.

**Extracted libraries (new files):**
- `lib/edit-stats.js` (~800 lines) — session/lifetime stats, `bump()`, `bumpStyle()`, `flushLifetimeStats()`, `syncToLifetime()`, `summarise()`, `buildReport()`, `buildStyleReport()`. Also holds `process.on` exit hooks.
- `lib/tool-hints.js` (247 lines) — `anchorError()`, `smartSuggestion()`, `successNudge()`, `ambiguityCheck()`, consecutive failure counter objects.
- `lib/buffer-helpers.js` (265 lines) — `walkDir()`, `resolveStructuralAnchor()`, `findAnchor()`, `findFunctionInBuffer()`, `readFileOrBuffer()`, `retargetEditor()`.
- `lib/lint-helpers.js` (74 lines) — `maybeLintSuffix()`, `lintSnapshot()`.
- `lib/tool-catalogue.js` (94 lines) — `TOOL_CATALOGUE` array, `TOGGLEABLE_GROUPS` array.
- `lib/schema.js` (48 lines) — `ANCHOR_SCHEMA`, `STRUCTURAL_ANCHOR_SCHEMA` Zod schemas.

**Result:** `mcp-registration.js` reduced from **8007 → 6693 lines** (−1314 lines, −16%).

- Chat panel tool result handling fix (`chat-functions.js`): `addToolResultToHistory()` was calling `JSON.stringify(toolResult.content)` where `content` is already a `[{type,text}]` array — the model received raw JSON envelope strings instead of plain text and stopped using tools. Fixed to `content.map(c => c.text ?? '').join('\n')`. Added `isError` handling: prefixes `[tool error]` when `toolResult.isError` is true. Error text now also surfaced in chat display via `updateChatHistory`.

**Other changes in v0.11.0:**
- `grep-file` bug fix: no-match path was missing its `return` statement, causing "Tool execution failed" instead of `{ matchCount: 0 }`. Return envelope fix also required (raw objects silently dropped by MCP SDK).
- `ANCHOR_SCHEMA` expanded with full v0.10.29 hint set: `inFunction`, `inSymbol`, `afterFunction`, `beforeFunction`, `afterSymbol`, `beforeSymbol`, `afterString`, `beforeString`, `afterLine`, `beforeLine`, `lineContentHint`. All tools using `...ANCHOR_SCHEMA` spread pick up the new hints automatically.
- Stats UI improvements: `hintsUsed` init block updated with all new hint keys; `buildReport()` now groups tools logically (edit / search / nav / RE / shell); per-tool `pct` (hit%) added to every edit and search tool; group summary objects (`_editGroup`, `_searchGroup`, etc.) added.
- Stats panel renderer (`pulsar-edit-mcp-server.js`) updated: rescue counters (`fuzzyContent`, `autoStripComment`, `autoPartialMatch`, `rescued`) now visible; `get_structural_anchors` moved from Edit to Search group; search group badge correctly shows misses+faults.
- `resetLifetimeStats()` function added and exposed; "Reset Lifetime" button added to stats panel.
- Near-miss rescue counters: `autoPartialMatchCommits` separated from `fuzzyWhitespaceCommits`; `apply_patch.rescuedCommits` now tracked.
- Redundant post-`buildReport` ghidra/run_command injection removed from `getEditStats()` handler (now data-driven inside `buildReport()`).

## Files

- `lib/mcp-registration.js` — **~6693 lines.** Full Pulsar restart + babel cache clear required for registerTool/schema changes. Handler body changes hot-reload on save.
- `lib/edit-stats.js` — Stats counters, `bump()`, `summarise()`, `buildReport()`, `buildStyleReport()`, process exit hooks. Hot-reloads on save.
- `lib/tool-hints.js` — `anchorError()`, `smartSuggestion()`, `successNudge()`, `ambiguityCheck()`, consecutive failure counters. Hot-reloads on save.
- `lib/buffer-helpers.js` — Buffer/file utility functions: `walkDir()`, `resolveStructuralAnchor()`, `findAnchor()`, `findFunctionInBuffer()`, `readFileOrBuffer()`, `retargetEditor()`. Hot-reloads on save.
- `lib/lint-helpers.js` — `maybeLintSuffix()`, `lintSnapshot()`. Hot-reloads on save.
- `lib/tool-catalogue.js` — `TOOL_CATALOGUE` and `TOGGLEABLE_GROUPS` static data. Hot-reloads on save.
- `lib/schema.js` — `ANCHOR_SCHEMA`, `STRUCTURAL_ANCHOR_SCHEMA` Zod schemas. Hot-reloads on save.
- `lib/edit-response.js` — `buildEditResponse()`, `preEditSnapshot()`, `postEditDelta()`. Hot-reloads on save.
- `lib/struct-check.js` — `snapshot()`, `delta()`, `isStructFileType()` for structural integrity checks. Consumed by `str_replace` directly and, since v0.15.5, by `ctx.commit()`'s `features.structCheck` gating in `tool-framework.js`. Hot-reloads on save.
- `lib/recover.js` — (new in v0.15.5) `profileNeedle()`/`profiledMatch()`/`partialMatchRescue()` — combined-transform diagnosis and full-buffer drift rescue, extracted from `str_replace`'s inline implementation. Zero Atom dependencies. Consumed by `match-engine.js`'s `matchContent()`. Hot-reloads on save.
- `lib/style-checker.js` — Kernel C style rules, `applyStyleCheck()`, `isKernelFile()`. Hot-reloads on save.
- `lib/naming-checker.js` — `checkNaming()`, `checkFunctionDocs()`, `buildDocSkeleton()`. Hot-reloads on save.
- `lib/tree-sitter-symbols.js` — Tree-sitter symbol extraction + anchor resolution. Hot-reloads on save.
- `lib/string-utils.js` — Pure utilities: `escapeRegex`, `applyReplacement`, `globToRegex`, `levenshteinDistance`, `calculateSimilarity`. Hot-reloads on save.
- `lib/pulsar-edit-mcp-server.js` — Main UI/activation file. Requires Pulsar reload for most changes.
- `lib/chat-panel.js` — Chat panel UI. Requires Pulsar reload (no hot-reload).
- `styles/pulsar-edit-mcp-server.less` — Stylesheet. Hot-reloads on save.

---

## TODO — Priority Order

| # | Priority | Item | Notes |
|---|---|---|---|
| 1 | 🏗️ LARGE | Tool Framework `lib/tool-framework.js` | Next major item. See full design below. |
| 2 | 📋 LARGE | Tool Framework — per-tool feature plan | Before/during framework build: document each tool's features as a checklist so nothing gets lost in the migration. Tick off as each is ported. See note below. |
| 3 | 📁 MEDIUM | File context staleness warning | Buffer version tracking. See design below. |
| 4 | 🖼️ MEDIUM-HIGH | Visual diff decorations (Cursor-parity) | Inline editor green/red decorations. See design below. |
| 5 | 📊 MEDIUM | Show diff faults in stats like window | Idea: surface diff-fault breakdown in `get-edit-stats` the same way the hint window shows — e.g. per-rule fault counts rendered as a mini table/window. Needs design. |
| 6 | 🔍 MEDIUM | Capture fuzzy trigger detail in edit stats | When a fuzzy auto-retry fires (fuzzyWhitespace, fuzzyContent, autoPartialMatch), capture *what* caused it — the diffVsBuffer or a short "reason token" — so `get-edit-stats` can show "autoFuzzyWhitespace x3: trailing space on line N" rather than just a count. Helps distinguish real encoding mismatches from stale old_str. |
| 7 | 🔤 LOW-MEDIUM | Case-insensitive fuzzy matching in str_replace | When str_replace noMatch, optionally retry with case-folded comparison. Use case: LLM sends wrong capitalisation (e.g. `Const` vs `const`). Would be a 5th auto-retry block after partialMatch. Need to assess false-positive risk — case matters in most languages. |
| 8 | 🖼️ MEDIUM | Inline diff in chat panel | See design below. |
| 9 | ✅ DONE | Pulsar ignore / `.mcp-ignore` | Implemented v0.11.7. `lib/mcp-ignore.js` + 3 integration points. |
| 10 | 🔧 LOW | Named capture groups `$<name>` in `applyReplacement` | Low priority quality-of-life. |
| 11 | 🧪 MEDIUM | Automated testing + script runner (Tier 1/2/3) | See design below. |
| 12 | 💾 LOW | Disk-backed checkpoints | See design below. |
| 13 | 🔀 LOW | Git integration tool | See design below. |
| 14 | 🔍 MEDIUM | grep-project fails on mcp-registration.js | Investigate: grep-project appears to fail or return partial results on `mcp-registration.js` specifically (8007 lines, CRLF, heavy Unicode). May be a line-length or encoding issue in the search backend. Reproduce + root-cause before fixing. |
| 15 | 📝 LOW | Document string anchors for unstructured files | See note below. |

---

### ✅ DONE — Extend `smartSuggestion` + `logFailure` to remaining edit tools

Completed 2026-06-09. `logFailure` and `smartSuggestion` now wired to `replace-block`, `insert` anchorNotFound, and `replace-function-body` notFound. All main edit tools covered.

---

### 📋 Tool Framework — per-tool feature plan

Before starting the framework migration, create a checklist document (or a section here) that lists every tool by name with its features ticked: `dryRun`, `lint`, `styleCheck`, `consecutiveFailureCounter`, `smartSuggestion`, `buildEditResponse`, `logFailure`, `stats keys`. Use this as the migration ledger — each tool gets a row, features get columns, tick off as each is ported to `registerMcpTool()`. This prevents features from silently dropping during the rewrite of an 8000-line file.

**Suggested format:**

| Tool | dryRun | lint | styleCheck | failCounter | smartSugg | logFailure | migrated |
|---|---|---|---|---|---|---|---|
| str_replace | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| insert | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | ❌ |
| ... | | | | | | | |

**Complexity:** Low prep work, high value as a migration safety net.

---

### 📝 LOW — Document string anchors for unstructured files

**Status:** Already implemented — `afterHint` and `betweenHint` accept arbitrary strings and do a text scan, not just symbol names. The gap is LLM awareness.

**Action:** Add a worked example to the `str_replace`/`insert` tool description covering markdown/config use cases, e.g. `afterHint:"## Installation"` to insert after a heading. One-line addition to TOOL_CATALOGUE description strings.

---

### 📁 MEDIUM — File context staleness warning (Pulsar buffer version tracking)

**Problem:** If the user edits a file in Pulsar between two LLM tool calls (e.g. manually fixes a line after a bad edit, or saves from an external tool), the LLM's mental model of the file is stale. The next `str_replace` or `replace-function-body` will use the old context. Currently we give no warning — the edit either silently hits the wrong place or fails with a confusing noMatch.

The thing to note here is that we mostly use hints as anchor points not line numbers so this has limited uses except for calls without hints, but it is still good for context so the LLM is aware of this.

This also could be handy for multiple LLMs working on the same content as it is technically possible to have multiple http mcp clients connected at the same time.

Pulsar's `TextBuffer` exposes `buffer.changeCount` (increments on every change) and `buffer.isModified()`. We already hold a reference to the live buffer in every tool handler.

**Implementation:**
1. Add a `Map<filePath, changeCount>` (`fileReadVersions`) at module scope, cleared on server start.
2. In `read-lines`, `get-document`, `grep-file` commit paths: record `fileReadVersions.set(filePath, buffer.changeCount)`.
3. In `str_replace`, `replace-function-body`, `insert`, `delete-line-range` commit paths: before applying, check if `buffer.changeCount !== fileReadVersions.get(filePath)`. If so, prepend warning: `"⚠️ stale context: file has changed since last read (buffer version +3). Verify your old_str still matches before proceeding."`.
4. Clear the entry when a write tool succeeds — record the post-write changeCount immediately to avoid false positives on our own edits.

---

### 🚫 MEDIUM — Pulsar ignore / file exclusion (`.mcp-ignore`)

**Problem:** `replace-across-files`, `grep-project`, `get-project-files`, `get-repo-map` currently have no file exclusion beyond the `.mcp-baseline/` glob guard in replace-across-files. On large projects with `node_modules`, build output, or generated files, tools return noise and waste tokens.

**Proposed:** A `.mcp-ignore` file at the project root (gitignore syntax). Loaded once at server start, re-loaded on file-save event. Applied as a filter in: `get-project-files`, `grep-project`, `get-repo-map`, `replace-across-files`, `list-project-functions`.

Default exclusions baked in (no `.mcp-ignore` needed): `node_modules/**`, `.mcp-baseline/**`, `*.min.js`, `dist/**`, `build/**`.

**Implementation:** ~50 lines. Use `micromatch` (already a dependency via globToRegex) or a simple gitignore-style line parser. Single `shouldIgnore(filePath)` helper called at each filter point.

---

### 🏗️ LARGE — Tool Framework (`lib/tool-framework.js`) — eliminate per-tool boilerplate

**Status:** Design complete (2026-06-06). Not yet started.

**Problem:** Every tool in `mcp-registration.js` hand-rolls the same bookkeeping scaffold:

- `editStats` / `lifetimeStats` init — declared per-tool at module scope (~L93–300). Adding a fail reason touches 3 places: init, `summarise()`, `buildReport()`.
- Instrumentation call sites inside each handler — `bump()`, `counter.count++/=0`, `smartSuggestion(...)`, `buildEditResponse(...)`, `dryRuns` bump. A cross-cutting change (e.g. the `dryRuns` fix) required touching every handler.
- `summarise()` and `buildReport()` hand-enumerate every tool explicitly — adding a tool means updating them too.

This is the root cause of most stat bugs fixed in v0.10.24 and the bump refactor session.

**Proposed fix:** `lib/tool-framework.js` — a `registerMcpTool()` wrapper. Each tool becomes a declarative config object; the framework handles all cross-cutting concerns automatically.

**Tool config shape:**

```js
registerMcpTool(server, {
  name:     'str_replace',
  group:    'edit',
  category: 'edit',            // 'edit' | 'search' | 'command' | 'nav'
  features: {
    dryRun:                    true,
    lint:                      true,
    consecutiveFailureCounter: true,
    smartSuggestion:           true,
    buildEditResponse:         true,
    styleCheck:                true,
  },
  stats: {
    fails:     ['noMatch', 'whitespace', 'partialMatch', 'ambiguous',
                'outOfScope', 'afterNotFound', 'wrongOccurrence'],
    hintsUsed: ['functionHint', 'afterHint', 'lineNumberHint', 'betweenHint',
                'occurrence', 'fuzzyWhitespace'],
    extras:    ['fuzzyWhitespaceCommits', 'fuzzyContentCommits',
                'regexCommits', 'lineNumberHintFallback', '_oldStrLenSum'],
  },
  inputSchema: { old_str: z.string(), new_str: z.string(), ...ANCHOR_SCHEMA },
  description: [...],
  handler: async (args, ctx) => {
    // ctx provides: editor, buffer, allLines, text, allSymbols
    //               bump(subPath, n)   — pre-namespaced to this tool
    //               fail(reason, msg) — bump + counter++ + smartSuggestion + return error
    //               commit(meta)      — counter=0 + bump hits + buildEditResponse + style/lint
    //               dryRunReturn(p)   — bump dryRuns + return preview
    //               consecutiveFailures — the { count } object
    // Handler contains ONLY the tool-specific logic — no bookkeeping.
  }
});
```

**What `registerMcpTool()` does automatically:**
- Auto-inits `editStats[tool]` and `lifetimeStats[tool]` from `stats` config — no separate declaration
- Creates consecutive-failure counter if `features.consecutiveFailureCounter`
- Injects `ctx` into the handler
- `ctx.fail(reason, msg)` → bumps `fails.reason` + `counter.count++` + appends `smartSuggestion` + returns error object
- `ctx.commit(meta)` → `counter.count=0` + bumps `hits` + calls `buildEditResponse` + appends style/lint/struct warnings
- `ctx.dryRunReturn(preview)` → bumps `dryRuns` + returns preview
- `summarise()` and `buildReport()` become **data-driven** — iterate `Object.keys(editStats)` instead of hand-enumerating

**What stays the same:** `bump()`, `ANCHOR_SCHEMA`, `STRUCTURAL_ANCHOR_SCHEMA`, `buildEditResponse()`, `smartSuggestion()`, `successNudge()`, `bumpStyle()`, `applyStyleCheck()`, `syncToLifetime()`, `flushLifetimeStats()`, all handler logic.

**Migration phases (incremental — introduce alongside existing pattern):**

| Phase | Scope | Risk | Notes |
|---|---|---|---|
| 0 | Make `summarise()` + `buildReport()` data-driven | Low | No handler changes. Immediate win — `Object.keys(editStats)` replaces hand-enumeration. |
| 1 | Write `lib/tool-framework.js` + `registerMcpTool()`. Migrate `replace-all` + `replace-document` as PoC. | Low-Med | Two simple tools with no consecutive counter. Verify stats identical before/after. |
| 2 | Migrate 8 main edit tools (`str_replace`, `insert`, `delete-line-range`, `delete-block`, `replace-function-body`, `replace-block`, `sed`, `apply-patch`). | Med | One tool at a time. Pre-reboot checklist after each. `apply-patch` needs escape hatch for `rescueAvailable` return shape. |
| 3 | Migrate search/nav tools. Leave Ghidra tools as-is. | Low | Ghidra tools have minimal boilerplate and change rarely. |
| 4 | Delete old manual stats declarations + module-scope consecutive-failure counters (now auto-generated). | Low | Final cleanup — only after all tools migrated and verified. |

**Escape hatches needed:**
- `apply-patch` has `rescueAvailable` and `confirm:true` flow — handler needs to return custom shapes; `ctx.commit()` needs a `raw:true` override.
- `namingcheck`, `check-function-docs`, `insert-function-doc` use local `curStats` inline-init — intentional, keep as-is (not migration targets).

**Complexity:** Large overall, but each phase is Low-Medium. Phase 0 alone takes ~30 min with no risk. Full migration: 4–6 sessions.

**This supersedes the old "Split mcp-registration.js" item** — splitting into per-tool files was the previous answer to the same problem. The framework approach is better: tools stay co-located (easier to cross-reference), the common infrastructure is shared, and the result is more maintainable than N separate files each re-importing the same helpers.

---

### 🖼️ MEDIUM-HIGH — Visual diff decorations (Cursor-parity)

Render proposed changes as inline editor decorations — green/red lines in the Pulsar gutter. Claude proposes, user visually reviews in-editor, then accepts or rejects.

- New tool `stage-edit` or `dryRun:true` returns a staged state
- Use `editor.decorateMarker()` with custom CSS classes
- Store staged state in module-level `stagedEdit` object (similar to `patchRescueStore`)
- `commit-staged` / `discard-staged` or reuse `confirm:true` pattern from apply-patch
- `highlight-range` decoration system already exists — build on that

**Complexity:** Medium-high.

---

### 🖼️ MEDIUM — Inline diff in chat panel

Show before/after diff rendered directly in the chat display after each edit — no new tab, no editor clutter.

**How other tools do it (researched 2026-06-04):**
- **Cursor** — renders green/red line decorations inline *in the editor file itself* before accept/reject. Requires deep VS Code fork access to the rendering layer. Not replicable in a Pulsar extension without the visual diff decorations feature below.
- **Cline** — opens a native VS Code side-by-side diff tab per edit. Works but creates tab noise — the exact thing we want to avoid.
- **Claude Code (VS Code ext)** — inconsistent: small edits show a diff block inline in the *chat panel*; full file writes open a side-by-side editor tab. Users are complaining about the inconsistency. The `+12 -1` stats indicator in Claude Desktop is a lighter alternative.
- **Aider** — terminal only. Diffs are opt-in via `/diff` command or `--show-diffs` flag. Retroactive, not pushed.

**Proposed approach** — inline diff block in the chat display after each edit, matching what Claude Code does for small edits (the better half of their inconsistent UX):
- `diff` library already imported
- Collapsible block with `+N -N` summary line (matches Claude Desktop stats indicator) — click to expand full unified diff
- Always visible summary, detail on demand — avoids noise for large edits
- `chat-functions.js` + `chat-panel.js` only, no new tools needed

**Complexity:** Medium.

---

### 🧪 MEDIUM — Automated testing and script runner

**Status:** Design complete. Not yet started. Three tiers — do Tier 1 first, others depend on it.

#### Tier 1 — Script runner: drive the existing HTTP endpoint from a JSON script file

The MCP HTTP server is already running at `localhost:PORT`. A script runner is just a Node.js CLI that reads a `.json` script file and POSTs each step to the existing server — no new server, no new protocol.

**Script format (`scripts/verify-tools.json`):**
```json
{
  "name": "post-edit verification",
  "steps": [
    {
      "tool": "run-command",
      "args": { "command": "node --check lib\\mcp-registration.js" },
      "assert": { "exitCode": 0 }
    },
    {
      "tool": "get-diagnostics",
      "args": { "scope": "project" },
      "assert": { "messageCount": 0 }
    },
    {
      "tool": "str_replace",
      "args": {
        "old_str": "const TEST_ANCHOR = 'hello';",
        "new_str": "const TEST_ANCHOR = 'hello';",
        "dryRun": true
      },
      "assert": { "matched": true }
    }
  ]
}
```

**Runner (`scripts/run-script.js`):**
```js
// node scripts/run-script.js scripts/verify-tools.json
// POSTs each step to localhost:PORT/mcp/v1/tools/call
// Reports pass/fail per step, exits non-zero if any assert fails
```

**Invocation from chat panel or run-command:**
```
run-command: node scripts/run-script.js scripts/verify-tools.json
```

**Key design points:**
- No new server, no new protocol — uses the HTTP endpoint the MCP SDK already exposes
- Script files are version-controlled alongside the package — they accumulate over time as a regression suite
- `assert` block is optional — steps without asserts still run and report output (useful for smoke tests)
- Supported assert keys: `exitCode`, `messageCount`, `matched`, `applied`, `hits`, `contains` (substring in response text), `not_contains`
- On failure: print the actual response + diff vs expected, exit 1

**Files needed:** `scripts/run-script.js` (~80 lines), script `.json` files in `scripts/`

**Complexity:** Low. The HTTP endpoint is already there; this is a thin client.

---

#### Tier 2 — In-process test harness: call tool handlers directly, assert on output

For unit-testing individual tool handlers without the HTTP overhead and without Pulsar running. Useful for CI, for testing edge cases that are hard to reproduce live, and for the tool framework migration (verify each migrated tool produces identical output).

**How:** Export a `callTool(name, args)` function from `mcp-registration.js` that bypasses HTTP and calls the registered handler directly with a mock `editor`/`buffer` context.

```js
// spec/tool-harness.js
const { callTool, mockEditor } = require('../lib/mcp-registration');

const editor = mockEditor({
  text: 'const x = 1;\nconst y = 2;\n',
  filePath: 'test/fake.js'
});

const result = await callTool('str_replace', {
  old_str: 'const x = 1;',
  new_str: 'const x = 99;',
}, editor);

assert(result.matched === true);
assert(editor.getText().includes('const x = 99;'));
```

**Key design points:**
- `mockEditor(options)` returns a minimal object implementing the Pulsar `TextEditor` API surface the tools use (`getText`, `getLines`, `setTextInRange`, `getPath`, etc.) — pure JS, no Pulsar needed
- Test files live in `spec/` alongside existing spec files
- Run with `node --test spec/tool-harness.js` (Node 18+ built-in test runner) or plain `node spec/tool-harness.js`
- The tool framework (item 1 in TODO) makes this much easier — once handlers receive `ctx` injection, `mockEditor` is just a mock `ctx`
- Doubles as the regression suite for the tool framework migration: run before and after each tool migration, assert outputs match

**Files needed:** `spec/tool-harness.js`, `lib/mock-editor.js` (~100 lines)

**Complexity:** Medium. `mockEditor` needs to cover the Pulsar buffer API surface used by tools — about 15 methods. The tool framework makes this significantly easier.

**Dependency:** Benefits greatly from Tool Framework Phase 1 being done first (handlers become testable in isolation). Can be started independently but is much cleaner after the framework exists.

---

#### Tier 3 — Named procedures: reusable tool sequences with conditional logic

A named, version-controlled procedure system — sequences of tool calls with variable substitution, conditionals, and loops. Invokable by name from the chat panel or from Tier 1 scripts.

**Procedure format (`procedures/post-edit-verify.proc.json`):**
```json
{
  "name": "post-edit-verify",
  "description": "Run after any mcp-registration.js edit",
  "vars": { "file": "lib/mcp-registration.js" },
  "steps": [
    { "tool": "run-command",    "args": { "command": "node --check {{file}}" }, "assert": { "exitCode": 0 }, "on_fail": "abort" },
    { "tool": "get-diagnostics","args": { "scope": "project" },                 "assert": { "messageCount": 0 } },
    { "tool": "get-edit-stats", "args": {} }
  ]
}
```

**Invocation from chat:**
```
@// post-edit-verify
```
(via the existing `@//` shortcuts system — procedures are just a richer kind of shortcut)

**Difference from Tier 1:** Tier 1 is a static sequence. Tier 3 adds: variable substitution (`{{file}}`), `on_fail: abort | continue | retry`, conditional steps (`"if": "{{exitCode}} == 0"`), and named procedures invokable from chat shortcuts — closing the gap with Windsurf Cascade workflows.

**Complexity:** Medium. The runner from Tier 1 is the engine; Tier 3 adds a template/conditional layer on top.

**Dependency:** Build on Tier 1. The `@//` shortcuts system already exists as the invocation mechanism.

---

**Relationship to other TODO items:**

- **Tool Framework** — Tier 2 (in-process harness) pairs directly with the framework migration: run the harness before/after each tool migration as a correctness gate.
- **Failure capture** — script runner (Tier 1) can run known-failure scenarios and assert the NDJSON log records the right `reason` and `diffVsBuffer`.
- **Per-step approval (Feature Gap table)** — Tier 3 procedures are a natural place to hook in per-step approval UI: show each step's intent in the chat panel before executing.

**Priority within this item:** Tier 1 first (standalone, no dependencies, immediately useful). Tier 2 after Tool Framework Phase 1. Tier 3 after Tier 1 is working.

---

### 💾 LOW — Disk-backed checkpoints

**Status:** Not started.

**Problem:** In-memory checkpoints are wiped on every `mcp-registration.js` save (Pulsar hot-reload). Any multi-step edit sequence that spans a server reload loses its safety net. The gap table notes Cline uses a shadow git repo for this.

**Proposed:** `checkpoint-to-disk name` / `restore-from-disk name` tool pair. Snapshot = file path + full text written to `.mcp-checkpoints/<name>-<timestamp>.json`. No git required. Survives reloads. The existing `checkpoint` / `restore-checkpoint` tools stay as fast in-memory fallbacks.

**Implementation:** ~40 lines in a new handler. `fs.writeFileSync` on checkpoint, `fs.readFileSync` + `buffer.setText()` on restore. Store in package dir alongside `edit-stats.json`.

---

### 🔀 LOW — Git integration tool

**Status:** Not started. `run-command` can already call git — this is about surfacing it cleanly as a first-class tool.

**Problem:** After a successful editing session there's no easy way to commit the work with a meaningful message. Manually running `run-command` with a git command works but is clunky and not tracked in edit stats.

**Proposed:** A `git-commit` tool: takes a `message` param, runs `git add -p` interactively or `git add <files>` + `git commit -m`. Returns the commit hash. Could also expose `git-status` (cleaner than `run-command git status`) and `git-diff` (show pending changes before committing).

**Implementation:** Thin wrappers around `run-command` internals. Low complexity — the interesting design question is whether to auto-add all modified files or require explicit paths.

---

### Future / lower priority

- **Linting + test loop** — `get-diagnostics` and `get-compiler-diagnostics` exist but no automatic post-edit test runner. A `run-tests` tool that fires after edits and pipes failures back would close that gap.

---

### Post-edit structural integrity checks

**Problem:** The inline linter (`lint:true` param) exists and works but is effectively invisible — it is not mentioned in any tool description string in TOOL_CATALOGUE, only in the Zod schema. As a result it is never passed by the LLM and provides zero value in practice. Separately, a whole class of post-edit failures (brace imbalance, unclosed block comments, `#if`/`#endif` imbalance) produce no feedback at all — the edit succeeds and the damage is silently compounded by subsequent edits.

**Two tiers of fix:**

**Tier 1 — always-on fast structural checks (per-edit, inline)**

A new `lib/struct-check.js` module exporting `structuralIntegrityCheck(text, filePath)` — same call signature as `applyStyleCheck`, appends a warning suffix or empty string. Runs on the full buffer text after commit (not just `new_str` — brace delta is only meaningful at buffer scope). Single tokeniser pass tracking state `(NORMAL | LINE_COMMENT | BLOCK_COMMENT | STRING | CHAR)`. Checks:

- **Brace/bracket/paren balance** — `{ } [ ] ( )` delta. Flag if nonzero after edit.
- **Unclosed block comment** — track `/*`/`*/` pairs; flag with line number of unclosed opener.
- **`#if`/`#endif` balance** — preprocessor nesting depth; flag if nonzero at EOF.

Wire into same 15 commit sites as `buildEditResponse` (which wraps `applyStyleCheck`): `str_replace`, `replace-function-body`, `insert`, `replace-document`, `replace-all`, `sed`, `apply-patch`, `delete-line-range`, `delete-block`, `replace-block`, `replace-across-files`, and all remaining handlers. Add `_structWarnings` counter to stats. Target ~150 lines, <2ms on a 1000-line file.

**Tier 2 — token-stream state machine (per-edit, medium complexity)**

Extend the tokeniser with a depth-tracking register machine (~15 token types, no AST needed):

- **Missing `break` in switch case** — track `SWITCH_BODY` mode; flag `case:` reached without preceding `break`/`return`/`/* fallthrough */`.
- **Keyword not followed by brace** — after `if(...)`/`for(...)`/`while(...)`, next non-whitespace token must be `{`. Flags dangling-body patterns.
- **Unreachable code after `return`** — code following `return` at same brace depth before next `}` or `case`.
- **Duplicate `case` values** — tokenise and deduplicate case labels within a switch.

**Tier 3 — `verify-file` tool (end-of-task, explicit)**

A new `verify-file` tool bundling: full-buffer structural integrity (Tiers 1+2), linter snapshot (whole file), style report, and optionally compiler diagnostics. Tool description: *"Call this before reporting a task complete on any code file."* Addresses the Verification & Termination failure class — makes verification a named step in the protocol, not an ad-hoc memory item.

**Always-on, non-disableable — design principles:**

Remove the `lint` param entirely rather than defaulting it to `true`. No escape hatch at the tool level — the LLM should not be able to suppress its own safety net. Silent when clean means no opt-in is needed anyway.

The key design requirement to make always-on non-annoying is **delta checking** — compare post-edit state against pre-edit baseline captured just before the buffer write:

- **Structural checks (brace/comment/#if balance):** only warn if the imbalance is *worse* than before the edit. Capture pre-edit counts, compare post-edit counts, warn only if `post > pre`. This suppresses false positives during multi-call rewrites — a deliberate two-step rewrite with an intermediate imbalanced state won't false-positive because the delta is zero on the first step.
- **Linter:** capture the set of linter message digests before the edit, compare after. Only surface messages that are *new* — pre-existing errors are not the LLM's fault on this edit and shouldn't appear in this response. This is strictly better than the current opt-in behaviour which either shows everything or nothing.

Implementation: each edit tool captures `preEditSnapshot()` (brace counts + linter message set) before `buffer.setTextInRange(...)`, then calls `postEditDelta(pre, post)` to produce the suffix. Both helpers are stubbed in `lib/edit-response.js`; the tokeniser logic will live in `lib/struct-check.js` and be called from there.

**Complexity:** Tier 1 = Low-Medium (delta snapshot adds state). Tier 2 = Medium. Tier 3 = Low.

---

### Session-notes policy schema (deferred — architecture decision)

**Background:** Reviewed suggestion to restructure session notes from free-text into a structured policy/state-machine schema with fields: `task_class`, `file_class`, `failure_class`, `recommended_tool`, `recommended_hints`, `confidence`, `last_seen`, `success_count`, `failure_count`, `deprecated`, `priority_score`.

**Assessment — do not implement yet.**

The schema solves a problem that doesn't exist in the current architecture. Notes are read once at session start by the LLM; there is no server-side selection layer. Adding structured fields without a selection layer adds maintenance overhead with no runtime benefit — the LLM still reads all notes and interprets them opportunistically regardless of schema.

The schema becomes valuable only if the server intercepts tool calls and injects relevant policy inline at the point of use. The inline nudge pattern (`smartSuggestion`, `[lineNumberHintFallback]` warnings) is already the proven delivery mechanism for this — it lands policy at the exact decision point, not front-loaded in session notes the LLM may have deprioritised 30 tool calls ago.

**What to do instead (low cost, immediate value):**
- Add `[DEPRECATED]` prefix to obsolete session notes so the LLM skips them.
- Add `failure_class:` tag as free text to new notes — enables future grep/categorisation if a selection layer is built.
- If a selection layer is ever built, only two fields are load-bearing: `deprecated`/`superseded_by` and a `priority_score` or `success_count`/`failure_count` pair. Everything else is analytics.

**Revisit if:** session notes exceed ~25 entries and the LLM demonstrably starts missing older ones, or a tool-intercept architecture is built for `verify-file` / per-step approval.

---

## Feature Gap Analysis — vs Other Tools (researched 2026-06-04)

### What we have that others don't
- **Kernel C style checker** — inline, per-edit, rule-level violation reporting. No other tool does language-specific style at this depth.
- **naming-checker** — verb-segment, camelCase, doc skeleton generation. Unique.
- **Ghidra integration** — reverse engineering workflow. Unique.
- **Edit stats + hints system** — tracks hit/fault rates per tool, surfaces smarter suggestions based on failure patterns. Unique.
- **Self-updating project rules + repo map** — `session-notes` acts as a living CLAUDE.md: the LLM writes its own codebase-specific rules, tool preferences, and lessons learned, then reads them back at the start of every session. Combined with `get-repo-map` at session start, the LLM arrives with full structural context and accumulated knowledge of what works on this codebase. Better than a static user-written rules file because it improves automatically.
- **`@//` prompt shortcuts** — named prompt templates in `shortcuts.md`, invokable from the chat input with live filter dropdown. Functionally equivalent to Windsurf Cascade workflows at a fraction of the complexity.
- **apply-patch fuzzy rescue** — fuzzy rescue confirm:true flow implemented but apply-patch itself (0/40 lifetime hits) is effectively deprecated. The fuzzy infrastructure remains in place for future use.
- **Tree-sitter symbol resolution** — all hint/anchor resolution (afterHint, betweenHint, functionHint) backed by tree-sitter live buffer. Regex fallback for unsupported grammars (Ghidra decompiled C). Unique depth for a Pulsar extension.

### What others have that we don't — gap table

| Feature | Cursor | Windsurf | Cline | Claude Code | Us | ★ Unique to us | Notes |
|---|---|---|---|---|---|---|---|
| Plan mode (describe task → plan → approve) | ✅ | ✅ | ✅ | ✅ | ❌ | | High value. LLM proposes step-by-step plan in chat before touching files. User approves/edits plan first. |
| Per-step approval in agentic runs | ✅ | ✅ | ✅ | ✅ | ❌ | | Each tool call shows intent + asks confirm before executing. |
| Inline diff in editor (green/red decorations) | ✅ | ✅ | ❌ | ❌ | ❌ | | Already in plan as visual diff decorations. Cursor-only due to fork. |
| Inline diff in chat panel | ❌ | ❌ | ❌ | ✅ (partial) | ❌ | | Already in plan. |
| Reusable task workflows / recipes | ❌ | ✅ Cascade | ❌ | ❌ | ✅ `@//` | ★ | `@//` shortcuts in `shortcuts.md` — named prompt templates with live filter dropdown. Equivalent to Windsurf Cascade workflows, simpler format. |
| Context window usage indicator | ❌ | ❌ | ✅ | ✅ | ❌ | | Token count + cost per interaction shown in chat. Low-medium value. |
| Auto context compaction / summarisation | ❌ | ❌ | ❌ | ✅ /compact | ❌ | | Summarises old history to free window. Medium value for long sessions. |
| CLAUDE.md / project rules file | ❌ | ❌ | ❌ | ✅ | ✅ | ★ | Covered by session-notes: LLM writes and self-updates its own rules, tool preferences, and lessons. Read back at every session start. Better than a static file — improves automatically with use. |
| Codebase orientation / repo map on startup | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | get-repo-map called at session start gives full structural context. Combined with session-notes, the LLM arrives knowing both the code layout and accumulated lessons for this project. |
| Multi-agent / parallel agents | ✅ (8x) | ✅ Cascade | ✅ Kilo fork | ✅ Agent tool | ❌ | | Complex. Out of scope for single-server architecture. |
| Arena mode (compare model outputs) | ❌ | ✅ | ❌ | ❌ | ❌ | | Run same task on 2+ models, pick winner. Interesting but niche. |
| Auto model selection per task | ✅ Auto | ❌ | ❌ | ❌ | ❌ | | Cursor picks best model automatically. We have manual model combobox with persistence. |
| Browser / web access during task | ❌ | ❌ | ✅ | ✅ | ❌ | | Cline/Claude Code can fetch URLs mid-task. run-command + curl is a workaround. |
| Spend / token limit guard | ❌ | ❌ | ✅ | ❌ | ❌ | | Cline v3.78 added spend limit UI to stop runaway agents. |
| .cursorrules / per-project AI config | ✅ | ❌ | ❌ | ❌ | ❌ | | Per-project rules file that shapes AI behaviour. We cover this via session-notes (see above). |
| Checkpoint / restore mid-task | ❌ | ❌ | ✅ shadow git | ❌ | ✅ buffer + disk | ★ | Buffer checkpoints in place. Disk-backed checkpoints in TODO — survive hot-reload. Git integration also in TODO. |
| Kernel C style checking (inline per-edit) | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | Per-edit violation reporting scoped to changed lines. Rule-level breakdown. checkpatch for full-file audit. |
| Function naming + doc skeleton generation | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | namingcheck, check-function-docs, insert-function-doc. Kernel C only. |
| Ghidra reverse engineering integration | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | Full RE tool suite via Ghidra MCP bridge. |
| Edit stats + smart failure suggestions | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | Per-tool hit/fault/hint tracking. Surfaces tool-switch suggestions on first failure, not third. |
| Persistent cross-session LLM notes | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | session-notes tool. LLM writes lessons learned; reads them back next session. Self-improving — no user maintenance needed. |
| Aider-style repo map (tree-sitter) | ❌ | ❌ | ❌ | ❌ | ✅ | ★ | get-repo-map with PageRank symbol ranking. Integrated natively, no Aider install needed. |
| apply-patch fuzzy rescue | ❌ | ❌ | ❌ | ❌ | ⚠️ | | Fuzzy rescue with confirm:true flow implemented. apply-patch has 0 lifetime hits — effectively deprecated in favour of str_replace. Infrastructure retained. |

### Highest value gaps to consider

1. **Plan mode** — describe task → LLM outputs numbered step plan in chat → user approves/edits → execution begins. Prevents wasted edits on misunderstood tasks. All four major tools have this. Could be a chat panel mode toggle (`/plan` prefix or Plan button). LOW-MEDIUM implementation complexity — it's a prompting/UX pattern, not a new tool.

2. **Per-step approval** — before each tool call in an agentic run, show intent in chat and wait for user confirm. Cline's defining UX. Pairs naturally with plan mode. MEDIUM complexity — requires chat panel to intercept tool dispatch.

3. **Context window indicator** — show token usage in chat panel header. MEDIUM-LOW complexity — needs token counting on the callLLM response (usage field already in API response).

4. **Disk-backed checkpoints** — now in TODO above (💾 LOW). Git integration also in TODO (🔀 LOW).

5. **Reusable workflows** — named prompt+tool recipes stored in a JSON file, invokable by name from chat. Windsurf Cascade's killer workflow feature. MEDIUM complexity. `@//` shortcuts cover the prompt-template use case already — this would add tool sequencing on top.

---

## Edit Strategy (key rules)

- `open-file` before any str_replace — buffer must be active
- `fuzzyWhitespace:true` as default for mcp-registration.js (mixed indentation throughout)
- `afterHint` on unique nearby string is the most reliable scope anchor; `betweenHint` when afterHint is ambiguous
- `dryRun:true` before any str_replace with old_str > 5 lines
- `replace-function-body` first for whole-function rewrites
- `replace-block` for `{}` brace blocks ONLY — never `[]` array literals
- `save-all` after every edit — never batch edits without saving between them
- Saving mcp-registration.js triggers hot-reload — checkpoints wiped, MCP server cache restarts
- **Reload procedure:** close Pulsar → delete `.pulsar/compile-cache/js/babel/` → reopen Pulsar → restart Claude Desktop
- `betweenHint` is the best disambiguator when `afterHint` hits an earlier occurrence
- `$1`/`$2` backreferences in `replace-across-files`/`replace-all`/`sed` replacement strings work correctly (fixed v0.10.27 via `applyReplacement`).
- `replace-across-files` glob must always be `lib/*.js`, never `**/*.js` — the latter hits `.mcp-baseline/` which is a read-only backup and must never be modified. `replace-across-files` has no excludeGlob param so a positive lib/ scope is the only safe option. Same applies to `grep-project` when searching for edit targets.
- `functionHint` never on .md files — use lineNumberHint or afterHint instead
- `grep-file` before str_replace on any file to confirm exact anchor text and line numbers
- chat-panel.js and .less changes require Pulsar package reload — they do NOT hot-reload on save
