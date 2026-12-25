'use babel';

// ---------------------------------------------------------------------------
// Tool catalogue — single source of truth for tool discovery + enable-group.
// Consumed by mcp-registration.js (list-tools, enable-group handlers)
// and pulsar-edit-mcp-server.js (stats panel, group toggle UI).
// ---------------------------------------------------------------------------
const TOOL_CATALOGUE = [
  // Core (always on)
  { name: "save-all",                group: "core",        desc: "Save all modified open editor tabs." },
  { name: "get-file-summary",        group: "core",        desc: "Structural summary of a file: functions, includes, defines, TODOs." },
  { name: "list-tools",              group: "core",        desc: "List all tools with their group and enabled/disabled status." },
  // Edit
  { name: "insert",                  group: "edit",        desc: "Insert new lines into the active editor without touching existing content. Use afterFunction/beforeFunction (relative to a named function — drift-immune) or afterString/beforeString (relative to a unique line of text). dryRun previews position before writing — after a preview, call again with just { filePath, commitLastPreview: true } to apply it without resending new_str/anchors. String anchors work for unstructured files (markdown, config): afterString:'## Installation' inserts after that heading, beforeString:'## Usage' inserts before it. RESPONSE: ✅ insert — line N, +M lines [scopeLabel]. Followed by ⚠️ style/lint warnings if any issues in the inserted region." },
  { name: "batch",                   group: "fileOps",     desc: "Run several tools in order in one call." },
  { name: "execute",                 group: "fileOps",     desc: "Run a short JavaScript program that calls other tools and returns only what it needs." },
  { name: "write-file",              group: "edit",        desc: "Write text as the whole content of a file: creates a new file (and opens it), or replaces an existing one with overwrite:true." },
  { name: "delete",                  group: "edit",        desc: "Delete lines from a file, six ways in priority order: banner (named banner block), ifdefBlock (#ifdef..#endif by macro name; ifdefEdge:'open'|'close' for one end), inFunction (whole named function), startContent+endContent (content-anchored range; inclusive:false excludes the anchors), matchString (one exact block; supports fuzzyWhitespace/fuzzyContent; add fragment:true to remove only the matched span, the line stays, left empty if the span was the whole line), or startLine+endLine (the match given by position; add expectedContent to verify a bare range; with matchString it means match INSIDE that line range). occurrence:N disambiguates; an ambiguous anchor is refused with candidate lines, never guessed. Scope hints (afterFunction/beforeFunction, afterSymbol/beforeSymbol, afterString/beforeString, betweenHint, afterLine/beforeLine) narrow where matchString searches -- they do not define a range on their own. dryRun previews what will be removed. RESPONSE: ✅ delete — line N, -M lines. Followed by ⚠️ lint: if linter fires near the deletion point." },
  { name: "replace",                 group: "edit",        desc: "The default edit tool, engine-native. old_str must match one or more WHOLE lines; pass fragment:true to replace just a part of a line or a multi-line span (guarded against gluing to a longer identifier). Same scope hints as insert/delete (inFunction, afterString/beforeString, afterFunction/beforeFunction, afterSymbol/beforeSymbol, afterLine/beforeLine, betweenHint), plus occurrence, fuzzyWhitespace, fuzzyContent, dryRun. A failed call can be retried by resending just { filePath, old_str }. Own stats namespace ('replace'). RESPONSE: ✅ replace — line N, ±M lines. Followed by ⚠️ style/lint warnings if any." },
  { name: "read",                    group: "edit",        desc: "Read a section of any file at `filePath` without opening it, using any of the same anchor hints replace/insert/delete understand: inFunction, afterFunction/beforeFunction/afterSymbol/beforeSymbol, afterString/beforeString, an anchor pair (betweenHint or startContent+endContent), centerLine/nearLine+radius, or startLine+endLine. occurrence:N disambiguates; fuzzyWhitespace/fuzzyContent supported. Immune to line drift on every anchor-based mode." },
  { name: "get-selection",           group: "edit",        desc: "Return the currently selected text and its line/col range." },
  { name: "replace-all",             group: "advancedEdit", desc: "Replace ALL occurrences of a string across the entire file (regex is removed; use the sed tool). Use dryRun:true first to see match count and locations before committing. RESPONSE: replace-all -- N occurrence(s) of 'query'. Followed by style/lint warnings if any." },
  { name: "sed",                     group: "edit",        desc: "GNU sed 4.9 script editing on the file at `filePath` (required). expression is a full sed script (s///, addresses and ranges, { } blocks, hold space, a/i/c text, q) run by our own implementation; extended:true is sed -E. Every scope hint (inFunction, afterString, betweenHint, banner, ifdefBlock and the rest) restricts the script to that region; occurrence only picks among matches of an ambiguous hint. dryRun:true previews. w W r R e are refused. A script that changes nothing is reported as a failure. RESPONSE: ✅ sed — N removed, M added. Change summary shown as nudge. Followed by ⚠️ lint: if linter fires after the edit." },
  { name: "get-structural-anchors",  group: "edit",        desc: "List section banners (banner) and #ifdef blocks (ifdefBlock) in the active file. Call this before insert or delete when you need an anchor name to use." },
  // FileOps
  { name: "get-project-files",       group: "fileOps",     desc: "List all files under project roots, optionally filtered by glob. Use to discover file paths before read or grep-file." },
  { name: "replace-function-body",   group: "edit",        desc: "Replace a named function's entire signature + body atomically; the function is found by the name in the signature line of newBody (there is no separate name parameter). PREFERRED over replace for whole-function rewrites — no risk of partial match or line shift. Use afterString/afterLine/occurrence to disambiguate if the name appears in multiple places. dryRun previews. RESPONSE: ✅ replace-function-body — line N, ±M lines \"fnName\". Followed by ⚠️ style/lint warnings — act on these before your next edit." },
  { name: "replace-across-files",    group: "fileOps",     desc: "Find and replace across all project files. Regex is removed; for a pattern edit across files use grep-project with filesWithMatches:true, then the sed tool once per file. First call without confirm returns a preview. Call again with confirm:true to commit. All edits go through the Pulsar buffer (undo history preserved) and each file is saved after the commit, like the other edit tools. The preview summary gives both the number of matching lines and of occurrences. maxMatches cap (default 50) prevents accidental mass edits." },
  { name: "move-file",               group: "fileAdmin",     desc: "Move (or rename) a file from sourcePath to destPath." },
  { name: "copy-file",               group: "fileAdmin",     desc: "Copy a file to a new path." },
  { name: "create-folder",           group: "fileAdmin",     desc: "Create a directory (and any missing parents)." },
  { name: "rename-folder",           group: "fileAdmin",     desc: "Rename or move a folder. All files inside are moved with it." },
  { name: "normalize-line-endings",  group: "fileAdmin",     desc: "Rewrite every line ending of a file to LF or CRLF; dryRun counts the changes; binary content is refused." },
  { name: "get-includes-and-defines",group: "fileAdmin",     desc: "Return all #include and #define lines with line numbers from a C/C++ file." },
  { name: "list-project-functions",  group: "fileOps",     desc: "List every function definition with line numbers across all project files. Use to find where a function is defined before read or replace-function-body." },
  { name: "file-line-count",         group: "fileOps",     desc: "Return a file's line count without loading content. Use before read to decide how much to read." },
  { name: "apply-patch",             group: "advancedEdit", desc: "Apply a unified diff patch to the file at `filePath` (required). Context-anchored so it survives line shifts. Use for large multi-location edits where replace would require many calls. Previews by default (dryRun defaults to true) — pass dryRun:false to commit. RESPONSE: ✅ apply-patch — linesAdded/linesRemoved, N hunks [rescued if fuzzy rescue used]. Followed by ⚠️ style/lint warnings if any." },
  // Debugging
  { name: "reload-server",           group: "debugging",   desc: "For work on this server itself: load its changed code without a Pulsar restart, after a prompt in Pulsar." },
  { name: "view-panel",              group: "debugging",   desc: "What a panel of this package shows (edit stats, fault log, chat, Command Output, open dialog, notifications), as text." },
  { name: "get-debug-log",           group: "debugging",   desc: "Return recent debug log entries from MCP tool calls. Supports tail (default 20), filter by keyword, and clear." },
  { name: "get-edit-stats",          group: "core",   desc: "Return per-tool edit statistics. COMPACT by default: the session only, zero counters and idle tools left out; scope:'lifetime'|'both' adds the lifetime totals, tool:'<name>' returns one tool, full:true keeps every zero (very large). Edit tools (replace, insert, delete, replace-*, apply-patch, sed) report hits/fails. Search tools (grep-file, grep-project) report hits/misses separately — a miss is not a failure. Summary lines are split: sessionEditSummary + sessionSearchSummary. Pass reset:true to flush session into lifetime and zero session counters." },
  { name: "session-notes",           group: "core",   desc: "Persistent cross-session notes written by the LLM, kept as one file per project folder (notes/<folder name>.ndjson, NDJSON). action:read with no project reads the current project (the open root holding the active file, else the first root) and lists the other projects that have notes; project:'name' reads another project, project:'all' reads every project; tail:N limits to the last N records per project. action:write appends a note (first line = title, optional ## heading = section, rest = items) to the current project or to project:'name'. action:edit / delete / clear REQUIRE an explicit project (indexes are per project): edit replaces a record in place by 0-based index and keeps its timestamp, append adds lines to a note and replace-text changes text that occurs once in it (both by index); read with index returns one note; export copies a project's notes to a new file in TEMP; a stable [id] shown on each note can be passed as id instead of index; delete removes one record, clear wipes that project's notes only. Read output shows [note N] on each record for edit/delete targeting. The old single notes file is split into per-project files on first use. Notes survive server restarts." },
  { name: "get-failure-log",         group: "core",   desc: "Query the persistent fault log (session/session-faults.ndjson). Returns structured JSON entries. Filter by tool (e.g. 'replace'), reason (e.g. 'noMatch'), or filePath substring. tail:N limits output (default 20). Faster than PowerShell for diagnosing recurring failure patterns." },
  { name: "checkpatch",              group: "kernelChecks",   desc: "Run Linux kernel style checks against the active file (or any .c/.h file). Returns all violations grouped by rule with line numbers. Use to audit an existing file before or after editing." },
  { name: "check-struct",            group: "diagnostics",   desc: "Snapshot the structural integrity of the active file (or any brace-delimited source file: .c .h .js .ts .cpp .java .go .rs etc). Reports absolute brace balance, unclosed block comments, and #if/#endif depth. Unlike the edit-response struct check (delta only), this is a point-in-time absolute read -- use for a quick sanity check without making an edit." },
  // Navigation
  { name: "open-file",               group: "navigation",  desc: "Open or switch to a file in an editor tab." },
  { name: "goto-line",               group: "navigation",  desc: "Jump the cursor to a line number in the active editor." },
  { name: "list-open-files",         group: "navigation",  desc: "List all files currently open in editor tabs." },
  { name: "get-file-info",          group: "navigation",  desc: "Filename, full path, line count of a file (filePath optional: omit for the active editor); open files also language, cursor, modified." },
  // Safety
  { name: "undo",                    group: "safety",      desc: "Undo the last change in the active editor." },
  { name: "redo",                    group: "safety",      desc: "Redo the last undone change." },
  { name: "diff-preview",            group: "checkpoints",      desc: "Show a unified diff of proposed changes without applying them." },
  { name: "checkpoint",              group: "checkpoints",      desc: "Save a named in-memory snapshot of the current buffer. Cleared on server restart — saving MCP server source files triggers a restart and wipes all checkpoints." },
  { name: "restore-checkpoint",      group: "checkpoints",      desc: "Restore the buffer to a named checkpoint." },
  { name: "list-checkpoints",        group: "checkpoints",      desc: "List the in-memory checkpoints: named ones, and one entry per run-command." },
  // Search
  { name: "grep-file",               group: "search",      desc: "Search a single file for a string or regex, return matching lines with 1-based line numbers. Use contextLines:N to see N lines before/after each match (like grep -C). Use occurrence:N to get only the Nth match with its context — ideal for locating a specific instance before editing. Cheaper than reading the whole file and scanning it." },
  { name: "grep-project",            group: "search",      desc: "Search all project files for a string or regex. Returns file path + line number for every match. Use to find where a symbol, pattern, or string is defined or used across the codebase." },
  // Diagnostics
  { name: "verify-file", group: "diagnostics", desc: "Check one file after editing: structure, compiler, linter and kernel style in one reply, showing what is new since the last git commit or a checkpoint." },
  { name: "get-compiler-diagnostics", group: "diagnostics", desc: "Syntax-check the active C/C++ file with gcc/clang/cl (runs on the file as saved on disk; edit tools auto-save, so this is normally already current)." },
  { name: "get-diagnostics",          group: "diagnostics", desc: "Return live linter diagnostics (errors, warnings, info) from linter-bundle. Live on buffer — no save needed." },
  // Highlight
  { name: "highlight-range",         group: "highlight",   desc: "Visually highlight a line range in the editor." },
  // Ghidra RE tools
  { name: "list-functions",                   group: "ghidra", desc: "List all function definitions in the active Ghidra-decompiled C file (FUN_/sub_ names and standard C)." },
  { name: "search-functions",                 group: "ghidra", desc: "Find functions whose name matches a query string or regex. Returns name, line, signature." },
  { name: "get-function-body",                group: "ghidra", desc: "Extract complete source of a named function. Supports inFunction and occurrence:N for disambiguation." },
  { name: "get-xrefs",                        group: "ghidra", desc: "Find all call sites of a named function in the active file." },
  { name: "add-comment",                      group: "ghidra", desc: "Insert a block comment above a named function or at a specific line. Supports inFunction and occurrence:N." },
  { name: "get-function-list-with-comments",  group: "ghidra", desc: "List all functions with any existing comments — shows RE annotation progress at a glance." },
  // Naming checker — kernel C only
  { name: "namingcheck",         group: "kernelChecks", desc: "Check a kernel C file for naming violations: function verb-tier, camelCase, macro ALL_CAPS. Returns violations with line numbers. Kernel .c/.h files only." },
  { name: "check-function-docs", group: "kernelChecks", desc: "Check that every non-static function in a kernel C file has a kernel-doc /** */ comment above it. Flags: missing docs, // comments (wrong style), plain /* */ (advisory — not extracted by kernel-doc tool). Kernel .c/.h files only." },
  { name: "insert-function-doc", group: "kernelChecks",    desc: "Insert a kernel-doc /** */ skeleton above a named function in the file at `filePath` (required). function_name() - desc, @param:, Context:, Return: sections. Parses parameter names from the signature; handles variadic @... args. Accepts optional line: (1-based, from check-function-docs) to disambiguate when functionName isn't unique. Kernel .c/.h files only." },
];

// Groups that can be toggled (core is always on)
const TOGGLEABLE_GROUPS = ["edit", "fileOps", "navigation", "safety", "search", "diagnostics", "highlight", "debugging", "ghidra", "kernelChecks", "checkpoints", "fileAdmin", "advancedEdit"];

// G10: the labelled sections of the disable-group prompt, named and ordered like the stats panel.
const GROUP_SECTIONS = [
  ['Edit', ['edit', 'advancedEdit']],
  ['Search', ['search', 'diagnostics']],
  ['Nav / file', ['navigation', 'fileOps', 'fileAdmin', 'safety', 'checkpoints', 'highlight']],
  ['RE / Ghidra', ['ghidra']],
  ['Kernel', ['kernelChecks']],
];
// [{ label, groups }] for the given group names; empty sections are left out, anything unlisted is 'Other'.
function groupSections(groups) {
  const listed = new Set(GROUP_SECTIONS.flatMap(([, names]) => names));
  return [...GROUP_SECTIONS, ['Other', groups.filter((g) => !listed.has(g))]]
    .map(([label, names]) => ({ label, groups: names.filter((g) => groups.includes(g)) }))
    .filter((s) => s.groups.length > 0);
}

module.exports = { TOOL_CATALOGUE, TOGGLEABLE_GROUPS, groupSections };
