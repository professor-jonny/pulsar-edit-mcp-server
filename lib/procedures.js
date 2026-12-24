'use strict';
// procedures.js - TODO G8 tier 3 (2026-12-24): named sequences of tool calls with variables and conditions.
// No model is involved. Used by the chat panel (@//name) and by test/live/run.js. Plain Node, no Atom.
//
// A procedure is <first project root>/procedures/<name>.proc.json:
//   { "description": "", "vars": { }, "steps": [ { "tool", "args", "name", "assert", "save", "if", "on_fail" } ] }
//   assert (or expect): matched (bool), exitCode (number), messageCount (content blocks), contains / notContains
//            (text or list), isError (bool, default false).
//   save:    { "name": "regex with one group" } keeps part of the reply text for later steps as {{name}}.
//   vars:    defaults for {{name}}. {{tmp}} is a fresh temporary folder, removed at the end.
//            {{exitCode}} is the exit code of the last reply that had one.
//   if:      run the step only when true: "passed" / "failed" (the last step that ran), "a == b" or "a != b"
//            (compared as text after filling), or { "var": "name", "equals": "value" }.
//   on_fail: "continue" (default), "abort", "retry" (once more, or "retries": n times), or a list of steps to
//            run (clean up, show state). The failure still counts.
// There are no loops.

const fs = require('fs');
const os = require('os');
const path = require('path');

const KNOWN = new Set(['matched', 'exitCode', 'messageCount', 'contains', 'notContains', 'isError']);
const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const INVOCATION = /^\s*@\/\/\s*([\w-]+)((?:\s+\w+=\S*)*)\s*$/;
const SUFFIX = '.proc.json';

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function fill(value, vars, missing) {
  if (typeof value === 'string') {
    return value.replace(PLACEHOLDER, (m, k) => {
      if (has(vars, k)) return vars[k];
      if (missing) missing.add(m);
      return m;
    });
  }
  if (Array.isArray(value)) return value.map(v => fill(v, vars, missing));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, vars, missing)]));
  return value;
}

function check(expect, reply, text) {
  const problems = [];
  for (const k of Object.keys(expect)) if (!KNOWN.has(k)) problems.push(`unknown expectation '${k}'`);
  if (!!reply.isError !== !!expect.isError) problems.push(`isError is ${!!reply.isError}`);
  for (const k of ['matched', 'exitCode']) if (k in expect && reply[k] !== expect[k]) problems.push(`${k} is ${reply[k]}, expected ${expect[k]}`);
  if ('messageCount' in expect && (reply.content || []).length !== expect.messageCount) problems.push(`messageCount is ${(reply.content || []).length}, expected ${expect.messageCount}`);
  for (const s of [].concat(expect.contains || [])) if (!text.includes(s)) problems.push(`does not contain ${JSON.stringify(s)}`);
  for (const s of [].concat(expect.notContains || [])) if (text.includes(s)) problems.push(`should not contain ${JSON.stringify(s)}`);
  return problems;
}

// true / false, or a string saying why the condition cannot be read (that fails the step: never skip silently).
function condition(cond, lastPassed, vars) {
  if (cond === undefined) return true;
  if (cond === 'passed') return lastPassed === true;
  if (cond === 'failed') return lastPassed === false;
  if (typeof cond === 'string') {
    const m = cond.match(/^(.*?)(==|!=)(.*)$/);
    if (m) {
      const missing = new Set();
      const left = String(fill(m[1].trim(), vars, missing));
      const right = String(fill(m[3].trim(), vars, missing));
      if (missing.size) return `no value for ${[...missing].join(', ')} in condition`;
      return (left === right) === (m[2] === '==');
    }
  }
  if (cond && typeof cond === 'object' && typeof cond.var === 'string' && 'equals' in cond) {
    return String(vars[cond.var]) === String(fill(cond.equals, vars));
  }
  return `unknown condition ${JSON.stringify(cond)}`;
}

// callTool(name, args) resolves to an MCP tool result.
async function runProcedure(script, { callTool, log = () => {}, vars: given = {} }) {
  if (!script || !Array.isArray(script.steps)) throw new Error('a procedure needs a "steps" list');
  // realpath.native: Windows may give the short 8.3 form of the temp path (NAME~1), which the editor does not match
  const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-proc-')));
  const vars = { tmp };
  for (const [k, v] of Object.entries(script.vars || {})) vars[k] = fill(v, Object.assign({}, vars, given));
  Object.assign(vars, given);
  const counts = { passed: 0, failed: 0, skipped: 0 };
  let lastPassed; // undefined until a step has run
  let aborted = false;

  async function attempt(step) {
    let problems, text = '';
    try {
      const missing = new Set();
      const args = fill(step.args || {}, vars, missing);
      if (missing.size) throw new Error(`no value for ${[...missing].join(', ')}`); // never send a placeholder to a tool
      const reply = await callTool(step.tool, args);
      text = (reply.content || []).map(c => c.text || '').join('\n');
      problems = check(fill(step.assert || step.expect || {}, vars), reply, text);
      if (typeof reply.exitCode === 'number') vars.exitCode = reply.exitCode;
      for (const [name, pattern] of Object.entries(step.save || {})) {
        const m = text.match(new RegExp(pattern));
        if (m) vars[name] = m[1]; else problems.push(`nothing to save as '${name}'`);
      }
    } catch (e) { problems = [e.message]; }
    return { problems, text };
  }

  // label is "3", or "3.1" for the first on_fail step of step 3
  async function runStep(step, label) {
    const title = () => `${label} ${step.tool}${step.name ? ' - ' + fill(step.name, vars) : ''}`;
    const run = condition(step.if, lastPassed, vars);
    if (run === false) { counts.skipped++; log(`skip ${title()}`); return; }
    const onFail = step.on_fail;
    let { problems, text } = run === true ? await attempt(step) : { problems: [run], text: '' };
    if (run === true && onFail === 'retry') {
      for (let n = 0; n < (step.retries || 1) && problems.length; n++) {
        log(`retry ${title()}: ${problems.join('; ')}`);
        ({ problems, text } = await attempt(step));
      }
    }
    const passed = problems.length === 0;
    lastPassed = passed;
    if (passed) { counts.passed++; log(`ok   ${title()}`); return; }
    counts.failed++;
    log(`FAIL ${title()}: ${problems.join('; ')}`);
    if (text) log('       ' + text.slice(0, 300).replace(/\n/g, '\n       '));
    if (Array.isArray(onFail)) {
      for (let j = 0; j < onFail.length && !aborted; j++) await runStep(onFail[j], `${label}.${j + 1}`);
      lastPassed = false; // the next step's if: looks at this step, not at its clean-up
    } else if (onFail === 'abort') {
      aborted = true;
    } else if (onFail !== undefined && onFail !== 'continue' && onFail !== 'retry') {
      log(`       unknown on_fail ${JSON.stringify(onFail)}`);
    }
  }

  try {
    for (let i = 0; i < script.steps.length && !aborted; i++) await runStep(script.steps[i], String(i + 1));
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
  }
  log(`${counts.passed} passed, ${counts.failed} failed${counts.skipped ? `, ${counts.skipped} skipped` : ''}${aborted ? ', aborted' : ''}`);
  return aborted ? Object.assign(counts, { aborted }) : counts;
}

// "@//name var=value" and nothing else, otherwise null.
function parseInvocation(text) {
  const m = String(text || '').match(INVOCATION);
  if (!m) return null;
  const vars = {};
  for (const pair of m[2].trim().split(/\s+/).filter(Boolean)) {
    const eq = pair.indexOf('=');
    vars[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return { name: m[1], vars };
}

const procedurePath = (root, name) => path.join(root, 'procedures', name + SUFFIX);

function listProcedures(root) {
  let files;
  try { files = fs.readdirSync(path.join(root, 'procedures')); } catch (_) { return []; }
  return files.filter(f => f.endsWith(SUFFIX)).sort().map((f) => {
    const name = f.slice(0, -SUFFIX.length);
    let description = '';
    try { description = JSON.parse(fs.readFileSync(procedurePath(root, name), 'utf8')).description || ''; } catch (_) {}
    return { name, description };
  });
}

// The chat panel's entry point. Returns null when the text is not an invocation (it goes to the model as usual),
// otherwise a promise that settles when the procedure has run and everything has been shown in the panel.
function runFromChat(panel, text, root) {
  const call = parseInvocation(text);
  if (!call) return null;
  const run = async () => {
    const file = root && procedurePath(root, call.name);
    if (!file || !fs.existsSync(file)) return panel.showError(`No procedure named '${call.name}' (procedures/${call.name}${SUFFIX} in the first project folder).`);
    if (!panel.mcpClient) return panel.showError('The MCP server is not connected, so the procedure cannot run.');
    if (panel.procedureRunning) return panel.showError('A procedure is already running.');
    panel.procedureRunning = true;
    try {
      const script = JSON.parse(fs.readFileSync(file, 'utf8'));
      panel.appendOutput(`Procedure ${call.name}`, 'info');
      // The long timeout covers the wait for a destructive command's approval and then the command itself.
      const callTool = (name, args) => panel.mcpClient.callTool({ name, arguments: args }, undefined, { timeout: 180000 });
      await runProcedure(script, { callTool, vars: call.vars, log: (line) => panel.appendOutput(line, line.startsWith('FAIL') ? 'stderr' : 'info') });
    } catch (e) {
      panel.showError(`Procedure ${call.name}: ${e.message}`);
    } finally {
      panel.procedureRunning = false;
    }
  };
  return run();
}

module.exports = { runProcedure, parseInvocation, listProcedures, procedurePath, runFromChat };
