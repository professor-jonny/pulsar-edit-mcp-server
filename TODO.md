# pulsar-edit-mcp-server - TODO and Work Tracking

Last updated: 2026-12-25 (finished items removed and recorded in CHANGELOG.md).

This file tracks **open work only**. Finished work is recorded in [CHANGELOG.md](CHANGELOG.md).
Every item below is **not started** unless marked otherwise. Item IDs (R3h, F1, ...) are stable so they can be referenced in issues and pull requests. The IDs of finished items are not reused: R1, R2a, R2b, R2c, R2d, R2e, R2f, R2g, R2h, all of R3 except R3h, R4e, R4g, R4i, R4j, F1, F2, F3, F4, I1, I2, I3, I4, S1, S5, S7, S8, G8, G10, H7, H10, H11, H14, H15, H16, H18, H19, B12, XW1 to XW5, XW7 to XW14, XW16 to XW20, XW22, XW24 and XW25.

## Current status

- Version: 0.27.0
- Tests: `npm test` (runs `node test/run-all.js`) - 129 test files, 6667 checks, 0 failing (re-run 2026-12-25). `node test/check.js` is the full pre-restart check: it syntax-checks every `lib/*.js` file, loads every module under `test/atom-shim.js` (a stand-in for `require('atom')`, so no Pulsar is needed) and then runs the tests; it proves syntax, imports and wiring, not editor behaviour.
- Rule: edit repository files with the Pulsar edit tools (or a real editor), never with PowerShell `Get-Content`, `Set-Content`, `Out-File`, `Add-Content` or `>`: Windows PowerShell 5.1 corrupts every non-ASCII character in a UTF-8 file (H10, reproduced 2026-10-25).
- `replace` is the edit tool going forward. `str_replace` was **removed on 2026-11-13**: no alias, no redirect and no stats (a call to it is an unknown tool; see CHANGELOG.md). `replace` reached parity on 2026-10-17.
- The shared match engine (`lib/match-engine.js`) is used by `insert`, `delete`, `read`, `replace`, `replace-function-body` and the hunk rescue in `apply-patch`. `replace-all` uses the shared span pathway (`lib/edit-match.js`, `lib/replace-all-plan.js`). `sed` runs `lib/sed-tool.js` (on `lib/sed-parse.js` and `lib/sed-run.js`) and takes its scope from `resolveScope` in `lib/match-engine.js`.
- Built, tests pass, not live yet: repeating a `grep-file` search (R4k).
- Built, tests pass, live check by PJ still to do: the chat panel Cancel button (U3), the LLM server list (U4) and the "files changed by shell commands" line in the stats panel (XW4). To try together with PJ: the prompt of `reload-server` (only tested on a fake page so far).

## Working on this project

- **Restarts:** changed server code goes live with `reload-server` (group `debugging`) or **Packages, MCP Server, Reload Changed Server Code...**, after PJ presses Reload in Pulsar. A full Pulsar restart is still needed for the package file, the panels, `lib/reload-guard.js` and `lib/mcp-ignore.js` (the lists `WINDOW` and `KEPT` in `lib/reload-guard.js`), for `package.json` and for new npm packages. A new MCP connection never loads changed code. A module that holds live data must hand it over: add `takeOver(old)` (and `retire()` if it writes or has hooks) and put it in `HAND_OVER`; checkpoints are copied by `reloadCode`. Tell PJ before you call `reload-server`: he has 45 seconds to answer.
- **Method:** one change at a time. Write the test first (see it fail, then pass), run `node test/check.js` (syntax, module load under `test/atom-shim.js`, then `npm test`), restart Pulsar, then verify live with a real tool call before calling anything done. Prove a change on one tool before widening it to the others.
- **New tool or new stats key:** it must be added in three places or its counts silently vanish: the `editStats` initialiser and the `TOOL_REGISTRY` in `lib/edit-stats.js`, and a key in `GROUP_DEFS` in `lib/pulsar-edit-mcp-server.js`. `bump()` on a key that is not in the schema is a silent no-op.
- **Renaming or consolidating a tool:** grep `lib/*.js` for the old name as a string literal and as a table key. Keyed lookups fail silently.
- **Changelog:** add an entry to the top of CHANGELOG.md for every behaviour change.

### Design rules (settled, do not reopen without a strong reason)

- Engine defaults must be safe for destructive callers. Permissive behaviour is opt-in (for example `delete` opts out of `autoRescue`).
- An ambiguous match with no `occurrence` is refused, never guessed.
- `occurrence` counts matches from 1 and must be a whole number. An out-of-range value is refused, never clamped.
- Part-line editing exists only as `replace` with `fragment:true` (one line or a multi-line span that may start and end mid-line, since 2026-10-17), guarded by `lib/identifier-boundary.js`. The guard refuses (does not just warn); `guardIdentifier:false` is the escape hatch.
- Regex exists only in `sed` and in the search tools (`grep-file`, `grep-project`, `search-functions`); the edit tools take literal text only (R2a, closed 2026-10-30).
- Failure counters are tallied in parallel on purpose: a failure lands in the shared diagnosis key and in the tool's own key. All hints for all tools must be logged, and a match failure records the diff, the buffer text and the proposed text.
- Tools keep distinct, separately described names; only the implementation is shared. Do not collapse the tool surface into mega-tools with a mode parameter, and do not leave aliases for retired tools.

---

## 1. Edit tools and match engine

### R2 - Other `replace` work

- [ ] **R2i** (LOW) Disproportionate-match guard for fuzzy matches, borrowed from opencode (read from `C:\Users\j.brophy.CORKILLSYSTEMS\.pulsar\reference-sources\opencode-dev\packages\opencode\src\tool\edit.ts` on 2026-10-27; the reference copies of opencode, aider and cline were moved out of the package on 2026-11-17: `isDisproportionateMatch`, defined near line 731 and called from `replace()` near line 709). After a fuzzy matcher returns a span, opencode refuses the edit when the matched text is much larger than what the caller sent, i.e. when `matched.trim().length` is greater than the larger of `old.trim().length + 500` and `old.trim().length * 4`, with a message telling the caller to re-read the file and send the full exact text. Its chain tries nine matchers in order (simple, line-trimmed, block-anchor, whitespace-normalized, indentation-flexible, escape-normalized, trimmed-boundary, context-aware, multi-occurrence), and the loose ones (block-anchor matches by first and last line) are what make the guard necessary. Pulsar's current tolerances (`fuzzyWhitespace`, `fuzzyContent`) look unable to grow the span because they keep the line count, which is why this is LOW; UNVERIFIED whether any path can match more than was sent (for example the `autoPartialMatch` commits the removed `str_replace` showed, 97 lifetime). Becomes MEDIUM the moment a looser matcher is added (block-anchor, similarity, `...` elision as in aider). Open: count characters, lines or both; refuse or warn in a dry run; whether an escape flag is wanted. Tests first: a fuzzy match whose span is 5 times larger than `old_str` must be refused with a message that names both lengths.

### R3 - Other tool gaps

- [ ] **R3h** (LOW, design notes only) `fuzzyContent` with `fragment:true` is refused today. `normUnicode` (`lib/string-utils.js` lines 111 to 120) maps curly quotes, en and em dashes and NBSP one character to one, but deletes zero-width characters and emoji, so positions in the normalised text do not line up with the original. A position map built while normalising (one record per kept character) would allow it for `fuzzyContent` only; `fuzzyWhitespace` is harder (collapsed runs, reindent of multi-line spans) and not planned. Do not build until `get-failure-log` shows the refusal is common. Also check that the other copy of the normaliser (`lib/recover.js` line 41) matches `normUnicode`; only one line of it was read (the copy that sat inside the old `str_replace` went with it on 2026-11-13).

### R4 - `sed` as a JS implementation of GNU sed (decided by PJ 2026-10-18; the tool is done and live; R4k is MEDIUM, the other open items are LOW)
Goal: the `sed` tool behaves exactly like GNU sed 4.9: the same script syntax, POSIX BRE/ERE regex with leftmost-longest matching, replacement with `\1` and `&` (a literal `$` stays literal), and the same commands and addresses. Status: R4a to R4d are done and the tool has run real sed scripts since 2026-10-24 (see CHANGELOG.md); the old JS-regex subset (`lib/sed-plan.js`) was deleted on 2026-10-25. `sed` is the part-line regex tool, so the fragment-mode regex of R2a is not built (R2a keeps only its guard).

- Decisions: our own implementation in pure modules, no sed binary needed at runtime: `lib/posix-regex.js` (BRE and ERE with the GNU extensions, own matcher), `lib/sed-parse.js` (script parser), `lib/sed-run.js` (interpreter over a lines array). The test oracle is real GNU sed 4.9: Linux sed in the assistant's sandbox generates golden outputs, which the tests in `test/` embed and run in plain node; PJ's Windows sed 4.9 (`test/sed-oracle/sed.exe`, not part of the package) runs the differential checks (`test/sed-oracle/run-diff.js`).
- Never implemented: `e` (shell exec). Off by default behind a future capability gate: `w`, `W`, `r`, `R` (file I/O).
- Known tail risk, stated up front: POSIX submatch rules for highly ambiguous patterns. Differential tests measure it and every remaining deviation is listed in the CHANGELOG.
- Decided (2026-10-21 to 2026-10-24): exact GNU sed 4.9 semantics with no extra guards (a `sed -n -i` style script may empty the file, as real sed does); `dryRun` stays as the tool's own preview; the old engine was replaced outright, with no fallback; `occurrence` is only the picker for an ambiguous scope hint (`s///N` stays in the script); `w W r R e` are refused by the parser sandbox.
- [ ] **R4a-dev** (LOW) Known deviations of the finished `lib/posix-regex.js` (R4a, CHANGELOG 2026-10-18) from GNU sed, both inside rare patterns (about 0.5 percent of random ones): (1) assertions (`\<` `\>` `\b` `\B`, a mid-pattern `^` or `$`) inside repeated groups, where glibc itself misbehaves (`(^[Ab](b)){0,2}` on `abab` finds no match, `(\w\>a){,2}a` matches `ba`); (2) capture assignment for three-level nested optional groups that match empty (`((.{0,2}){0,1}){2}`). Not asserted in `test/posix-regex.test.js`. Revisit only if a real script hits one. The random differential harness (`harness.js`, `fuzz.js`, `curated.js`) lives only in the assistant's sandbox, not in the repo; copy it to `test/golden/` if it should be kept.
- [ ] **R4b-dev** (LOW) Known deviations of the finished `lib/sed-parse.js` (R4b, CHANGELOG 2026-10-18) from GNU sed: `L` is rejected as an unknown command (sed 4.9 accepts it and fails at run time); sed opens `w` files while parsing so a failed open hides later syntax errors, which a pure parser cannot model. "no previous regular expression" is a run-time error that the runner (R4c) reports. The design and the verification record are in `CHANGELOG.md` and `test/sed-oracle/README.md` (how to rebuild the verification tooling); the handoff document `SED-R4-HANDOFF.md` is no longer kept.
- [ ] **R4f** (LOW, future) `-z` (null-separated records): needs a separator option in `lib/sed-run.js` and differential tests against real `sed -z`. Not part of R4d.
- [ ] **R4h** (LOW, possible future) `sed-across-files`: a separate tool that runs a `sed` script over several files, like `grep -rl pattern | xargs sed -i`. NOT NEEDED YET: the two-step way already works (`grep-project` with `filesWithMatches:true`, then `sed` once per file), which is what R2a (finished, see CHANGELOG.md) recommends for `replace-across-files` once its regex is removed, and `replace-across-files` has had only 4 lifetime hits. IF BUILT: run the existing `sed` runner once per file with `-i` semantics (line numbers and `$` restart per file); parameters `expression`, `extended`, `dryRun` and a REQUIRED `glob` or file list (no whole-project default, because it writes files; a missing glob is an error); scope hints such as `inFunction` do not apply; the dry run gives a per-file summary of what would change; files are handled independently, as in real `sed -i`, with a report of which succeeded and which failed; exact GNU semantics means `sed -n -i` with no `p` empties every matched file, so decide whether a project-wide guard is wanted (a larger blast radius than one file). Open: whether it reads live buffers or disk (`grep-project` reads open buffers; not checked for `replace-across-files`). NAME: `sed-across-files` (it sits beside `replace-across-files`, and "across" signals a deliberate scope; `sed-project` would suggest the harmless whole-project default of `grep-project`). ALTERNATIVE considered (PJ, 2026-10-27): give `replace` a `glob` for multi-file support instead of a separate tool; not done for now because it complicates the nudging system (the retry shortcut, the failure stash and the shared hint counters are all built around one file and one scope), and a single-file tool that can silently become a project-wide rewrite has a larger blast radius; the same reasoning applies to a multi-file mode for `sed` itself. No precedent in aider, Cline or opencode, which edit file by file.
- [ ] **R4k** (MEDIUM) Repeat the last search by sending only what changes. Built for `grep-file` on 2026-12-25 (`features.repeatLast`, `lib/repeat-last.js`, see CHANGELOG.md). Still to do, after it has proved itself there: `grep-project` and `search-functions`. For each: the `repeatLast` feature with its required fields, those fields optional in the schema, the three counters in `lib/edit-stats.js`, the short repeat in the zero-match case hint, and one line in the description.

---

## 2. Failure handling and retry

**Why:** failures are frequent and each one makes the caller resend the whole call to fix one field. The commonest case is an ambiguous anchor, where the failure already lists the candidate lines and the fix is a single integer (`occurrence:N`).

**What exists:** a failed call that one field can fix is kept, and the reply says how to resend only that field. `replace`: `old_str`, any scope hint, `startContent`, `endContent`. `insert` and `replace-function-body`: the anchor. All of these and `delete`: `occurrence:N` after an ambiguous match. The rules and the wording are in `lib/retry-field.js`; a result names its field with `retryable:{ kind:'field', field }` and a tool opts in with `features.retryAnchors`. `delete` takes no other short retry on purpose: `{ filePath, inFunction }` or `{ filePath, matchString }` alone is a complete delete there, and it has no long text to save.

**Known inconsistencies:**
- Tools signal failure with five different flags (`matched:false`, `inserted:false`, `deleted:false`, `found:false`, `applied:false`), and some `deleted:false` / `applied:false` results are dry-run previews rather than failures. The framework keeps a call only when the result says `matched:false`.

**Principles:** prove on one tool, restart, verify live, then widen. Unadvertised capability goes unused, so the failure text itself must say how to retry cheaply. Only retryable failures stash (a bad path or missing argument must not). Keep `matched:false` working alongside any new signal.

**Decisions already made:**
- A: a retry may supply any single anchor key and it replaces whichever anchor the original call used. A retry supplying two anchor keys is rejected.
- B: the new `retryable` signal is additive. The framework stashes on `retryable` or on the legacy `matched:false` path; `retryable` wins if both are present.
- C: occurrence retry is one-shot and only valid right after an ambiguity failure on the same file. With nothing pending, `{filePath, occurrence}` falls through to the normal ambiguity refusal.

**Proposed 2026-11-06, from PJ: one shared last-call stash for all tools.** Read-only part decided and built for `grep-file` on 2026-12-25 (R4k); the rest is design only. Today retry is built per tool (`retryOnFail` on `replace`, `commitLastPreview` on `insert`, `confirm` on `apply-patch` and `replace-across-files`) and R4k step 3 would add a fourth, `again:true`, for the searches. Instead the framework would keep one stash per MCP session and tool, and any tool could be re-run by resending only the fields that change.
- P1 (policy by class): read-only tools (`grep-file`, `grep-project`, `find-text`, `search-functions`, and probably `read` and the `get-*` tools) stash EVERY call, hit or miss, because a replay is harmless and the file is read fresh. Write tools (`replace`, `insert`, `delete`, `replace-block`, `replace-function-body`, `sed`) stash FAILED calls only: a failed call wrote nothing, so a corrected resend cannot apply an edit twice, and a successful write is never stashed. This is what `retryOnFail` already does for writes, so the change is mainly to extend the stash to read-only tools.
- P2 (same session, same LLM): key each entry by MCP session ID and tool name, so two chats cannot replay each other's calls. The session ID identifies a connection, not the model (a model switch inside one chat keeps the stash), which is accepted; record the client name from the `initialize` handshake as a sanity check.
- P3 (timeout): every entry has a time to live. Proposed starting values, to be decided: a few minutes for write tools (a corrected retry follows the failure at once), about 30 minutes for read-only tools.
- P4 (invalidation): a write-tool entry is cleared by any edit to the same file, by this server or by PJ in the editor (compare the buffer's changed state or mtime with the value stored at stash time), because hints such as candidate line numbers go stale. An edit to a different file does not clear it. Read-only entries need no invalidation (session and TTL only).
- P5 (replay shape): the caller resends only the changed fields, for example `{filePath, caseSensitive:false}` or `{filePath, occurrence:2}`; decision A (one anchor key replaces the original anchor, two are rejected) still applies. Every replayed reply echoes the effective arguments so a wrong slot is visible. An empty or expired slot gives a clear error, and a replay that would leave a required field unset falls through to the normal validation error.
- P6 (schema, decided 2026-12-25): required fields are optional in the schema and checked before the handler runs, as `insert` does for `commitLastPreview`. No separate `replay` tool and no `again` parameter: a missing required field is the signal.
- P7 (decided 2026-12-25 for searches): 30 minutes since the last use, per connection. Two chats that share one connection share the slot, so every repeated reply starts with the call as it ran. The time for write tools is still open.
- P8 (stats, PJ 2026-11-06): count the retry in the stats from the first build, not afterwards. This is R3i widened to the shared stash. Per tool: `retryStashed` (a call went into the stash), `retryReplays` (a bare or `again` resend merged into a stash), `retryHits` and `retryFails` (the replayed call succeeded or failed again), `retryExpired` (a resend found a slot past its TTL), `retryInvalidated` (a stash cleared by an edit to the same file), `retryEmpty` (a resend arrived with nothing stashed). Take-up rate = `retryReplays` divided by `retryStashed` for the same tool, compared with the failure count of first attempts. Read-only replays are counted under their own key (`againReplays`) so a search replay does not inflate the take-up rate of edit retries. Add `viaRetry:true` to the fault-log record of a replayed call that fails again, so `get-failure-log` separates retries from first attempts, and show the counters in the stats panel and in `get-edit-stats` next to `fragmentCommits`. The keys must be added to the schemas in `lib/edit-stats.js` first (the three places in "Working on this project"), because `bump()` ignores a key that is not already a number in the schema and says nothing.
- Effect on what exists: the `retryable` field stays the way a write tool says "keep this failure", the present short retries become users of the shared stash, and R4k step 3 is built on it (read-only class, `again:true` or a bare resend) instead of its own one-slot memory. Prove it on `grep-file` first, then widen. It changes the framework, so it needs tests first and live probes.

**Out of scope for this plan:** extending retry to `sed`, `apply-patch` or `read`; moving `apply-patch`'s `confirm` + `patchRescueStore` onto `resendlessCommit`; the hint-naming cleanup (see "Canonical parameter names" in section 7).

---

## 3. Investigations (understand before building)

- [ ] **I5** Some `insert` commits (and, before it was removed, `str_replace` commits) carry an `autoPartialMatch` tag although the dry run matched exactly. The edit was correct each time; cause unknown.
- [ ] **I6** Known limits of the `bodyEndRow` masker: strings and regex literals end at the end of the line; regex-versus-division is a heuristic; `braceEndRow` and the no-body fallback still count every brace. Fix or accept.

---

## 4. Stats and logging

- [ ] **S2** Check the three `replace` rows (`regex`, `fragmentCommits`, `fragmentFails`) in a live panel (never recorded); the `dryRuns` count did not match the probes; fault-log reason names differ from stats keys.
- [ ] **S4** Optional catch-all "Other" group in the panel. Any tool that never calls `bump()` is invisible.
- [ ] **S6** Uncounted failures:
  - `delete` Mode 4 `occurrenceOutOfRange` path is not audited for fault logging; the `endAmbiguous` reason there is probably unreachable.
  - `replace-function-body` counts a scope error under `fails.ambiguousHint` (a misnomer; renaming it is a schema change).
  - The runtime fault log contains 52 malformed entries with no `tool` field.

---

## 5. Features

### G1 - Git integration (HIGH)
Checkpoint refs before `run-command` are DONE and live-verified (2026-12-23, see CHANGELOG.md). They replace the two `git add -A` items below; only the session-end commit is open.

- [ ] Optional session-end commit (`mcp: session [N] end [timestamp]`) behind an `autoCommitOnFinish` config toggle, default false. The trigger point is undecided (it was first proposed on `get-edit-stats reset:true`).

**If G1 lands, these are probably redundant:** G3 (session edit highlights), G4 (inline diff in chat) and G5 (disk-backed checkpoints). Do G1 first and then re-assess.

### G2 - UI snapshot tool (MEDIUM for text mode, LOW for image mode)
Let the LLM see what the Pulsar panels show (stats, fault log, chat, Command Output) so it can verify UI changes itself after a restart.

- [ ] **Stage 1, text mode (build first).** Inputs: CSS `selector`, optional `maxChars`, a `list` mode returning open panels and pane items, and an optional Atom `command` + `delayMs` to open a panel and read it in one call. Returns the visible text and basic structure. Cheap, works on every client, and exposes only what the panel already shows.
- [ ] **Stage 2, image mode (only if a visual bug needs it).** `capturePage` of the window or a selector's rectangle, downscaled to about 1280 px wide, JPEG by default. Untested here: whether `capturePage` works from inside this package, whether the tool framework assumes `content[0].text`, and whether the chat panel and other clients render image blocks.

Decide first: (1) privacy - any connected MCP client could read whatever the editor shows, and whether the `/mcp` endpoint requires authentication is unchecked; put the tool in its own tool group and keep image mode off by default; (2) client support for image blocks, keeping text mode as the fallback; (3) a new small group in `lib/tool-catalogue.js`; (4) the three stats places (see "Working on this project"), plus the README tool table and CHANGELOG; (5) verification: restart, call the tool on the stats panel, compare with the screen once, and confirm it is counted.
Not proposed: capturing outside the editor window, screen recording, or driving the UI with clicks and keystrokes.

### G3 - Session edit highlights (gutter) (was HIGH; likely redundant after G1)
Persistent per-session gutter decorations showing what the LLM changed, surviving buffer reloads: soft green (added/changed, permanent), soft red (removed positions, permanent), amber (edit in progress, transient). Needs a module-level range store, an `onDidAddTextEditor` repaint hook, and a toggle in the chat bar backed by the `sessionHighlights` config key. Today only a transient 8-second highlight exists (`decorateEditedLines()`).

### G4 - Inline diff in chat panel (MEDIUM; likely redundant after G1)
Collapsible `+N -N` block after each edit. The `diff` library is already imported. Touches `chat-functions.js` and `chat-panel.js`; needs a Pulsar reload.

### G5 - Disk-backed checkpoints (LOW; likely redundant after G1)
`checkpoint-to-disk` / `restore-from-disk`: snapshot = file path + text stored in `.mcp-checkpoints/<name>-<timestamp>.json`. In-memory checkpoints stay as the fast fallback.

### G6 - Show edit diffs in the Command Output panel (MEDIUM)
Diffs are already computed at edit time (`diffLines`), but only two things consume them: `decorateEditedLines()` (a transient gutter highlight) and `apply-patch`'s dry-run snippet. `CommandTerminalPanel.appendOutput(text, type)` already takes a line type, so diff lines could reuse it, but the stylesheet needs new `.command-terminal-diff-*` rules. Decide first: which edits emit a diff (every commit or only dry-runs), which panel gets it (Command Output, chat, or both), and whether to hook `ctx.commit()` so every framework tool gets it for free. Overlaps with G4 and G12.

### G7 - Post-edit structural integrity checks
- [ ] **Tier 2:** token-stream state machine (about 15 token types, no AST): missing `break` in a switch, keyword not followed by a brace, unreachable code after `return`, duplicate `case` values. Not started (`struct-check.js` has no such checks).

### Smaller features

- [ ] **G9** (LOW-MEDIUM) Case-insensitive fuzzy matching as a further auto-retry after `partialMatch`. Originally proposed for `str_replace`; would now apply to `replace`. Assess the false-positive risk first.
- [ ] **G11** (LOW) Auto-close files that MCP opened and that were not open before the session started.
- [ ] **G12** (LOW-MEDIUM) Better diff tool: side-by-side, syntax-highlighted or collapsible hunks, in the chat panel or a dedicated pane. Overlaps with G4 and G6.

---

## 6. Chat panel

- [ ] **U1** (DEFERRED 2026-12-24 by PJ) Button or toggle to allow destructive edits without manual confirmation.
- [ ] **U2** (LOW-MEDIUM) Show whether the selected model supports tool use.
- [ ] **U3** (BUILT 2026-12-24, only the live check is left) Cancel button. See CHANGELOG.md.
- [ ] **U4** (BUILT 2026-12-24, only the live check is left) LLM server list. See CHANGELOG.md.

All chat panel changes need a Pulsar package reload.

---

## 7. Ideas and design questions (not designed)

- **Stacking anchors.** `resolveScope()` is a strict if/else-if ladder: the first hint present wins and the rest are silently ignored, so `{inFunction:'hal_init', afterString:'g_hal ='}` applies only `inFunction`. Proposal: resolve a primary scope, then apply a secondary content hint inside that window (two-stage `resolveScope()`). Open: which hint pairs may stack, every tool or opt-in per tool, and how failures distinguish "found outside the narrowed sub-scope but inside the outer one" from "not found at all".
- **`lineOffset` for `insert`.** An optional modifier that resolves a content anchor the normal way, then shifts N lines before inserting, so a blank or low-content target line a fixed distance from a unique anchor can be reached without raw line numbers. Open: interaction with `betweenHint`/scoped anchors, and whether negative offsets are allowed.
- **Per-tool `SUPPORTED_HINTS` declaration.** Every tool's schema currently accepts every hint in `ANCHOR_SCHEMA` / `STRUCTURAL_ANCHOR_SCHEMA` whether or not its handler understands it. Declare supported hints per tool, reject or warn on unsupported ones, and show only supported hints in each tool description. Low urgency; a later consolidation pass.
- **Per-tool capability tickboxes.** `features:{...}` today gates only cross-cutting concerns (dryRun, lint, ...). Open: the shape of a config that also gates which primitive operations a tool exposes.
- **Canonical parameter names.** The "string(s) to match" concept currently has five names across tools: `old_str`/`new_str` (match and replace), `afterContent`/`beforeContent` (match then position), `expectedContent` (verify only), `startContent`/`endContent` (a pair = a range), `matchString` (match then delete). Open: should match-and-replace share a name with match-only cases, is the start/end pair the same concept, and how to migrate without breaking callers. Needs its own design pass; related to the typed-anchor hint redesign (the "string" versus "content" hint names).
- **Gaps versus other AI code editors (no work planned):** plan mode, per-step approval, context-window indicator, automatic context compaction, parallel agents, browser access.

---

## 8. Housekeeping and docs

- [ ] **H1** README screenshot `assets/stats.jpg` is stale; needs a fresh capture. (Checked 2026-11-06: the file is dated 2026-06-11, before the later stats panel changes in CHANGELOG.md; `fault_log.jpg`, `fault_log_entry.jpg` and `shortcut_use.jpg` carry the same date and may be stale too.)
- [ ] **H2** (LOW, optional) `LLM-FAILURE-MODES.md` was reviewed on 2026-10-25: its status note now says the document is partly out of date (it is written around the removed `str_replace` and uses June 2026 and 2026-09-24 numbers), and the "known bug, fix pending" stats paragraph at the end now records the 2026-09-24 fix. Left, if wanted: rewrite the failure modes with `replace` as the primary tool, re-measure the hint success rates (read them from `get-edit-stats`), refresh the `apply-patch` evidence in Failure Mode 11, and check the Failure Mode 17 note "hardening (recommended, not yet applied)" against the code.
- [ ] **H5** Optional: merge test files that cover the same module (candidates: `tree-sitter-symbols` 3 files, `fail-diagnostics` comment/comment-led/no-row 3, `match-engine` match-content/scope 2, `replace-fragment` pieces/plan 2). Method: record baseline totals, merge, confirm identical totals, then re-run the mutation harnesses.
- [ ] **H8** Optional major dependency upgrades, deliberately held back on 2026-10-16 (all three worked on 2026-10-16; for the current audit state see H15): `diff` 8 to 9 (patch parse/format changes, possible `createPatch` header change; used by `apply-patch` and the diff previews), `marked` 11 to 18 (higher risk: from release notes, v16 dropped the CommonJS build, so `require('marked')` in `lib/chat-panel.js` may fail under Pulsar's Node 20; unverified), `zod` 3 to 4 (the SDK 1.32 accepts both; schemas in `lib/schema.js` and `lib/mcp-registration.js` would need review). Try each on its own with a backup, the full suite, a restart and a live probe.
- [ ] **H9** Dependency and patch status (2026-10-16): `npm audit fix` brought audit to 0 vulnerabilities (SDK 1.32.1, `dompurify` 3.4.17, `body-parser` 2.3.0). Stale `sdk`, `body-parser` and `express` patches were retired because the server runs without them; the last two (`merge-descriptors`, `router`) and `patch-package` itself went on 2026-12-25 (H7), so there are no patches left. Re-run `npm audit` and `npm outdated` from time to time (last run 2026-12-24, see H15).
- [ ] **H17** (LOW, left over from H11) Use PowerShell 7 (`pwsh`) for `run-command` when it is installed: it writes UTF-8 without a BOM by default, so files are not damaged. Not installed on the main machine (checked 2026-12-25), and some 5.1 scripts behave differently in it, so it needs a setting.
- [ ] **H12** (LOW to MEDIUM, proposed 2026-11-07 by PJ; design only, nothing changed) Look at removing special (non-ASCII) characters from the code, to simplify it and limit edit corruption. Reasons: the model reads the words, not the symbols, so a symbol adds nothing to a tool result; every such character is a multi-byte sequence that tools and shells can damage (H10: PowerShell 5.1 turned an em dash, bytes e2 80 94, into c3 a2 e2 82 ac e2 80 9d); it forces the special cases in `normUnicode` (curly quotes, dashes, NBSP, zero-width characters, emoji; see R3h); it makes exact-match edits fail on look-alike characters; and the backslash-quote slips seen on 2026-11-06 are the same kind of trouble. COUNT on 2026-11-07, lines in `lib/*.js` holding the character (grep-project, one character at a time): em dash 723, right arrow 85, warning sign 45, cross mark 36, light bulb 16, high voltage 4, white heavy check mark in 3 files (`edit-response.js`, `mcp-registration.js`, `tool-catalogue.js`). A line with two kinds counts under both, and en dash, curly quotes, ellipsis, bullets and others were not counted. SCOPE TO DECIDE: (1) tool RESULT text first (summaries, hints, nudges, failure text), because that is what the LLM reads: use plain words and keep a leading word such as NOT SAVED (the R3l wording is the first example); (2) comments and strings in `lib/*.js` (most of the 723 em dashes are probably comments): use a hyphen with spaces, a comma or a colon; (3) chat panel text may keep symbols if they render well, a separate decision; (4) tests, README, CHANGELOG and this file are low priority, and CHANGELOG was repaired once already, so leave it. RULES: never change a string that a test or a caller matches against without changing both; run the full suite after each file; add a test (or lint rule) that fails on non-ASCII in `lib/*.js` with a short allow-list (`normUnicode` test data, the chat panel, anything deliberate) so the characters do not creep back. ORDER: one read-only scratch script that counts and lists every non-ASCII character per file, decide the allow-list, convert result text and the R3l wording as the first batch, then the rest file by file with the suite after each, then a full Pulsar restart and a live probe. Related, found 2026-11-07: a `grep-project` call with `regex:true` and a bracket expression listing several non-ASCII characters including emoji returned 0 matches, while single-character searches and a bracket with one dash found hundreds, so test the regex engine with emoji (characters outside the Basic Multilingual Plane) inside a bracket expression and note it as a bug if it is one.
- [ ] **H13** (LOW, design first; measured 2026-11-09) `lib/mcp-registration.js` is about 6,580 lines (7,400 before the `str_replace` handler was removed on 2026-11-13) with roughly 70 handlers: decide whether and how to split the handlers out. Sizes below are the distance to the next handler, so they are upper bounds (they include code between handlers): `delete` ~527, `insert` ~412, `apply-patch` ~392, `replace` ~285, `get-repo-map` ~259, `run-command` ~251, `get-selection` ~243, `replace-function-body` ~206, `replace-across-files` ~203, `replace-block` ~169, `grep-project` ~153, `session-notes` ~131; every other handler is below about 120. **`delete` is abnormally large**: 527 lines, more than `insert` (~412) and `replace` (~285), for a tool that only removes lines. Investigated 2026-11-10: the `delete` registration is 547 lines (lines 1720 to 2267 of the file as it was then; the 527 above included about 11 lines of the next tool's header): header 38, Mode 1/2 (banner, `ifdefBlock`) 60, Mode 3 (`inFunction`) 55, Mode 4 (`startContent` + `endContent`) 183, Mode 5 (`matchString`) 88, Mode 6 (`startLine`/`endLine`) 123; 87 lines (16%) are comments, much of it dated fix history. Causes: (1) six modes merged from separate tools (the comments say Modes 4 and 6 were 'ported from delete-block' and 'ported from delete-line-range'); (2) a hand-written commit tail repeated five times, about 26 lines each, about 130 lines, a quarter of the handler: checked with a line diff, the tails of Modes 1/2, 3, 4 and 5 are the same logic and differ only in the dry-run message text, renamed variables (`newLineCount2`, `_lintSuffix2`) and comments, while Mode 6's tail really differs (it works from `startLine`/`endLine` and builds a positional drift nudge and an 'unverified' nudge by hand); (3) Mode 4 is hand-written matching for two anchors, a third of the handler; (4) the comments. The framework already has the tail: `ctx.commit` does the lint, style, nudge and structure checks, the diff-based decoration, the `onCommit` staleness guard, the tab focus, the hit bump with the failure-counter reset, and `buildEditResponse` with the save; `delete` calls none of `ctx.commit`, `ctx.fail` or `ctx.dryRunReturn` (only `ctx.consec`) and declares only `dryRun`, `lint` and `consecutiveFailureCounter`, where `insert` declares `styleCheck`, `successNudge`, `structCheck` and more. Only 6 handlers use `ctx.commit` (`insert`, `replace`, `replace-function-body`, `replace-document`, `create-file`, `replace-all`); `replace-block`, `apply-patch`, `run-command`, `replace-across-files` and `sed` used none. (Update 2026-11-14: `delete` has used `ctx.commit` in all six modes since 2026-11-12, and `str_replace`, which used none, was removed on 2026-11-13.) What a move onto `ctx.commit` would change for `delete`, all user-visible: it would also focus the edited tab (setting `focusEditedFile`; whether `delete` focuses it today was not checked) and call `onCommit`, which only records the file for the package menu command 'Show Last Edited File' (`lastEditedFilePath` is assigned only by `onCommit`, and only `ctx.commit` calls `onCommit`, so a `delete` never updates it today: a small gap). The staleness guard for other tools' stashed previews is NOT affected: it is universal, runs after every tool result with `dryRun:false` (`tool-framework.js` lines 671 to 701), and was tested live on 2026-11-10: an `insert` dry-run preview was invalidated by a real `delete` on the same file, after a control run showed the same preview commits normally; `decorateLine` (one row, moves the cursor there with autoscroll, ends only on its timer, not tracked in `activeHighlightSets`) is replaced by the diff-based `decorateEditedLines` (same `mcp-diff-removed` class on the same row, no cursor jump, cleared on the next buffer change); each mode must call `ctx.snapshotOriginal()` before `deleteRows`. Plan (not started; see R3a): tests first, then move `delete` onto `ctx.commit`, `ctx.dryRunReturn` and `ctx.fail` one mode at a time, with a live probe after a restart for each (delete on a scratch file, then restore it); the expected size effect is about 130 lines of tail down to about 30. Mode 4 (hand-written matching whose comments record deliberate behaviour: the end match pinned to occurrence 1, the start occurrence forwarded) is a separate, riskier step. This makes `delete` a candidate to move first, ahead of the three handlers named in the plan below. The edit family (`delete`, `insert`, `replace`, `replace-block`) was about 2,300 lines, a third of the file, when it also held `str_replace` (about 890 of those lines; the handler and its three helper modules were removed on 2026-11-13, so the family is smaller now: re-measure), and probably duplicates logic. Why split: handler wiring cannot be tested outside Pulsar (R3l, R3n and R3p were tested through helpers plus source-text checks, and each needed a restart and a live probe), and line numbers drift. Risks: handlers close over shared module state (`checkpoints`, the debug log, `bump`, the stored fuzzy-patch hunks, `getCommandTerminalPanel`, helpers in the first ~340 lines), and there are no handler-level tests, so every moved handler needs a live probe. Plan: no big-bang split; extract a handler when it next needs a change (no behaviour change in the move, with a mock-based handler test), starting with `apply-patch`, `run-command` and `replace-across-files`. First step, read-only: map their shared dependencies and which of them already use the Tool Framework, to design a deps object. The README says the Tool Framework layer is complete and the main file is already split into libraries; this item is about the handlers themselves. A refactor plan file mentioned in some `lib` headers was not found in the repo. Nothing has been moved yet.

---

## 9. Field feedback from the XboxWirelessAdapter test (2026-11-18)

Source: a long session on the XboxWirelessAdapter project (C sources on Windows, about 84 edit operations, 238 `run-command` calls, 45 searches; edit stats 98 percent hits). Written down by Claude at PJ's request for him to review later. The finished ones are in CHANGELOG.md. IDs use the prefix XW so they do not clash with the R, H, G and S items above. Where an item overlaps an existing one the overlap is named.

### Statistics that undercount

- [ ] **XW6** (LOW) The style summary was 122 violations on 20 edits (101 of them `wrong_indentation`), all noise for a project that does not follow kernel style. Let a project profile (an `.editorconfig` or a setting) choose the rule set, or turn the inline style check off per project, so the clean-edit count means something. Without a profile the numbers cannot be used.

### Editor tools

- [ ] **XW15** (LOW; checked 2026-12-24: the first half is done, a map covers the active file's project by default since 2026-11-18; LEFT: thin symbol coverage, needs a design choice) `get-repo-map`: the `glob` is not limited to the active project, so a map for one project also lists files from another open project (the Ghidra test files filled most of the output). Add a `projectRoot` parameter or default to the active project. Symbol coverage is also thin at the default budget (about 4 symbols per file; `xpp_win_main.c` showed 4 of several hundred functions). Consider a per-file mode or a minimum number of symbols per file.

### Tool loading and naming

- [ ] **XW21** (LOW) Tool names and loading changed between chats: the tools were sometimes deferred under a `mcp__remote-devices__pulsar-edit-mcp-server__` prefix and needed a search before they could be called, and `replace` often needed its own search call. Keep the names stable, and make one `select:` call load a documented core set (`run-command`, `create-file`, `read-file`, `grep-file`, `replace`, `session-notes`).

### Token cost of the tool definitions

- [ ] **XW23** (LOW, remainder) Keep the tool definitions small. Done: 50,021 characters (44 default tools) to 36,850 (42), see CHANGELOG.md. About 5,000 of that is fixed wrapping (`$schema`, titles) that the model does not see; measure with `node test/live/tool-sizes.js`, the limit is in `test/tool-sizes.test.js`. Left, none decided:
  - Make the `group:` labels in `lib/mcp-registration.js` (`fileOps`, `kernelC`) match the catalogue. No token cost: the gate uses the catalogue group.
  - `get-compiler-diagnostics` `scope:'project'` and `get-includes-and-defines` read every open project and walk without a deadline.

---

## Explicitly out of scope

- Merging the fragment and whole-line modes of `replace` into one code path.
- Changing `replace-all` behaviour or defaults (the one accepted change: an empty query or substitution pattern is refused).
- One pure module per tool (the design is one module per concern).
- Removing a tool just because its usage stats are low. Tools other than the old `str_replace` were under-invested, not redundant; improve first, then measure.
