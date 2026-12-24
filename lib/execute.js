'use strict';
// XW22 step 4 (2026-12-24): run a short JavaScript program that calls this server's tools and returns only what is needed.
// The program runs in QuickJS (WebAssembly): no require, process, files or network. Its only way out is call()/tryCall(),
// which go through the same wrapped handler as a direct call (ignore rules, destructive-command approval, stats).

const fs = require('fs');
const path = require('path');
const { callOne, failed, textOf } = require('./batch');

const DEFAULT_TIMEOUT_MS = 50000; // MCP clients commonly give up at 60 s
const MAX_TIMEOUT_MS = 600000;
const DEFAULT_MAX_CALLS = 50;
const MAX_CALLS = 200;
const DEFAULT_MAX_OUTPUT = 20000;
const MAX_OUTPUT = 100000;
const MEMORY_LIMIT = 64 * 1024 * 1024;

const PRELUDE = `
const __send = async (name, args) => JSON.parse(await __call(String(name), JSON.stringify(args === undefined ? {} : args)));
const tryCall = (name, args) => __send(name, args);
const call = async (name, args) => {
  const r = await __send(name, args);
  if (!r.ok) throw new Error(name + ' failed: ' + r.text);
  return r;
};
const __show = (v) => typeof v === 'string' ? v : JSON.stringify(v);
const log = (...a) => __log(a.map(__show).join(' '));
const console = { log, warn: log, error: log };
`;

let modulePromise = null;

// The package's own loader uses import() with a bare specifier, which Pulsar's renderer cannot resolve: load by require().
function loadQuickJS() {
  if (!modulePromise) {
    modulePromise = (async () => {
      const { newQuickJSWASMModuleFromVariant, newVariant } = require('quickjs-emscripten-core');
      const mod = require('@jitl/quickjs-wasmfile-release-sync');
      const base = mod.default || mod;
      const loaderPath = require.resolve('@jitl/quickjs-wasmfile-release-sync/emscripten-module');
      const loader = require(loaderPath);
      const variant = newVariant(
        { ...base, importModuleLoader: async () => loader.default || loader },
        { wasmBinary: fs.readFileSync(path.join(path.dirname(loaderPath), 'emscripten-module.wasm')) },
      );
      return newQuickJSWASMModuleFromVariant(variant);
    })();
    modulePromise.catch(() => { modulePromise = null; });
  }
  return modulePromise;
}

const clamp = (v, dflt, max) => Math.min(Math.max(1, Number.isFinite(v) ? Math.floor(v) : dflt), max);

function parseJson(text) {
  if (!/^\s*[[{]/.test(text)) return undefined;
  try { return JSON.parse(text); } catch (_) { return undefined; }
}

function describeError(dumped) {
  if (dumped && typeof dumped === 'object') return `${dumped.name || 'Error'}: ${dumped.message || JSON.stringify(dumped)}`;
  return String(dumped);
}

const CANCELLED = '\u274C execute cancelled.';

async function runExecute({ code = '', timeoutMs, maxToolCalls, maxOutputChars } = {}, tools, { signal } = {}) {
  const aborted = () => !!(signal && signal.aborted);
  if (aborted()) {
    return { content: [{ type: 'text', text: CANCELLED + '\nexecute: 0 tool call(s), 0 failed.' }], calls: 0, failed: 0, isError: true, cancelled: true };
  }
  const limit = clamp(timeoutMs, DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS);
  const callLimit = clamp(maxToolCalls, DEFAULT_MAX_CALLS, MAX_CALLS);
  const outputLimit = clamp(maxOutputChars, DEFAULT_MAX_OUTPUT, MAX_OUTPUT);
  const QuickJS = await loadQuickJS();

  const deadline = Date.now() + limit;
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit(MEMORY_LIMIT);
  runtime.setMaxStackSize(512 * 1024);
  runtime.setInterruptHandler(() => Date.now() > deadline || aborted());
  const vm = runtime.newContext();

  const logs = [], made = [], deferreds = [], failures = [];
  let logged = 0, bad = 0, inFlight = null, closed = false, queue = Promise.resolve();

  let abort;
  const broken = new Promise((resolve) => { abort = (message) => resolve({ broken: message }); });
  const pump = () => {
    if (closed) return;
    const r = runtime.executePendingJobs();
    if (r.error) r.error.dispose();
  };

  const addFunction = (name, fn) => { const h = vm.newFunction(name, fn); vm.setProp(vm.global, name, h); h.dispose(); };

  addFunction('__log', (h) => {
    if (logged > outputLimit) return;
    const s = vm.getString(h);
    logs.push(s.slice(0, outputLimit + 1));
    logged += s.length + 1;
  });

  addFunction('__call', (nameHandle, argsHandle) => {
    const name = vm.getString(nameHandle);
    const argsJson = vm.getString(argsHandle);
    const deferred = vm.newPromise();
    deferreds.push(deferred);
    // one call at a time: two edits to the same buffer must not interleave
    queue = queue.then(async () => {
      // a macrotask between calls, so that a cancel from the client can arrive
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (closed || aborted()) return;
      let out;
      if (made.length >= callLimit) {
        out = { ok: false, text: `execute: the limit of ${callLimit} tool calls was reached.` };
      } else {
        made.push(name);
        inFlight = name;
        try {
          const result = await callOne(tools, name, JSON.parse(argsJson), 'execute', signal ? { signal, nested: true } : undefined);
          const text = textOf(result);
          out = { ok: !failed(result), text, json: parseJson(text) };
          if (result && typeof result.exitCode === 'number') out.exitCode = result.exitCode;
        } catch (e) {
          out = { ok: false, text: `${name}: internal error: ${e && e.message || e}` };
        }
        inFlight = null;
        if (!out.ok) {
          bad++;
          failures.push({ name, why: String(out.text).split('\n')[0].slice(0, 200) });
        }
      }
      if (closed) return;
      const h = vm.newString(JSON.stringify(out));
      deferred.resolve(h);
      h.dispose();
      pump();
    }).catch((e) => abort('internal error: ' + (e && e.message || e))); // report it, do not wait for the timeout
    return deferred.handle;
  });

  let value, error = null, timedOut = false, cancelled = false, timer = null, onAbort = null;
  const cancel = new Promise((resolve) => {
    if (!signal) return;
    onAbort = () => resolve('cancel');
    signal.addEventListener('abort', onAbort, { once: true });
  });
  const expired = new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), limit); });
  try {
    const source = `${PRELUDE}\n(async () => {\n${code}\n})().then((v) => JSON.stringify(v === undefined ? null : v));`;
    const evaluated = vm.evalCode(source, 'execute.js');
    if (evaluated.error) {
      error = describeError(vm.dump(evaluated.error));
      evaluated.error.dispose();
    } else {
      const settled = vm.resolvePromise(evaluated.value);
      evaluated.value.dispose();
      pump();
      const first = await Promise.race([settled, expired, broken, cancel]);
      if (first === 'cancel') {
        cancelled = true;
      } else if (first === 'timeout') {
        timedOut = true;
      } else if (first.broken) {
        error = first.broken;
      } else if (first.error) {
        error = describeError(vm.dump(first.error));
        first.error.dispose();
      } else {
        value = vm.getString(first.value);
        first.value.dispose();
        // calls the script started but did not await still finish before the reply
        const end = await Promise.race([queue, expired, cancel]);
        if (end === 'timeout') timedOut = true;
        if (end === 'cancel') cancelled = true;
      }
    }
  } catch (e) {
    error = String(e && e.message || e);
  } finally {
    closed = true;
    clearTimeout(timer);
    if (onAbort) signal.removeEventListener('abort', onAbort);
    try {
      for (const d of deferreds) if (d.alive) d.dispose();
      vm.dispose();
      runtime.dispose();
    } catch (_) {
      modulePromise = null; // a failed dispose leaves the WebAssembly module unusable: load a fresh one next time
    }
  }
  if (Date.now() > deadline && (timedOut || /interrupted/.test(error || ''))) timedOut = true;
  if (aborted()) cancelled = true;
  const stopped = cancelled || timedOut || !!error;

  const parts = [];
  const running = inFlight ? ` '${inFlight}' is still running and will finish.` : '';
  if (cancelled) {
    // a command started here is ended by the cancel; every other tool runs to its end
    parts.push(CANCELLED + (inFlight === 'run-command' ? " The running 'run-command' was stopped." : running));
  } else if (timedOut) {
    parts.push(`\u274C execute timed out after ${limit} ms.` + running);
  } else if (error) {
    parts.push('\u274C execute: ' + error);
  }
  if (logs.length) parts.push(logs.join('\n'));
  if (!stopped && value !== undefined && value !== 'null') parts.push(value);
  let body = parts.join('\n');
  if (body.length > outputLimit) body = body.slice(0, outputLimit) + `\n... truncated at ${outputLimit} characters; return less.`;
  const summary = `execute: ${made.length} tool call(s)${made.length ? ' (' + made.join(', ') + ')' : ''}, ${bad} failed.` +
    (stopped && made.length ? ' Calls already made stay applied.' : '');
  // a failure the script did not pass on (a call nobody awaited, or a tryCall it ignored) must not be only a number
  const unseen = failures.filter((f) => !body.includes(f.why)).slice(0, 5).map((f) => `\n  ${f.name}: ${f.why}`).join('');

  const tail = summary + (unseen ? '\nFailed calls:' + unseen : '');
  const out = { content: [{ type: 'text', text: body ? body + '\n' + tail : tail }], calls: made.length, failed: bad };
  if (stopped) out.isError = true;
  if (cancelled) out.cancelled = true;
  return out;
}

module.exports = { runExecute, DEFAULT_TIMEOUT_MS, MAX_CALLS };
