'use strict';
// XW22 step 2 (2026-12-23): run several tool calls in order. No interpreter: each step is one registered tool,
// reached through the same wrapped handler as a direct call (ignore rules, destructive-command approval, stats).

const { z } = require('zod');

const MAX_CALLS = 25;
const NOT_ALLOWED = new Set(['batch', 'execute', 'enable-group', 'reload-server']);

const textOf = (r) => (r && Array.isArray(r.content) ? r.content : []).filter(c => c.type === 'text').map(c => c.text).join('\n');

function failed(r) {
  if (!r) return true;
  if (r.isError) return true;
  if (r.dryRun === true && r.matched !== false) return false;
  if (r.matched === false || r.found === false || r.inserted === false || r.deleted === false) return true;
  if (typeof r.exitCode === 'number' && r.exitCode !== 0) return true;
  return textOf(r).startsWith('\u274C');
}

const reply = (text) => ({ content: [{ type: 'text', text }], isError: true });

// The SDK validates arguments before a handler runs, so a nested call has to do the same here.
async function callOne(tools, name, args, caller = 'batch', extra = undefined) {
  if (caller && NOT_ALLOWED.has(name)) return reply(`'${name}' cannot be run inside ${caller}.`);
  if (!Object.prototype.hasOwnProperty.call(tools, name)) return reply(`No enabled tool named '${name}'.`);
  const { inputSchema, run } = tools[name];
  const schema = inputSchema && typeof inputSchema.safeParse === 'function' ? inputSchema : z.object(inputSchema || {});
  const parsed = schema.safeParse(args || {});
  if (!parsed.success) return reply(`Invalid arguments for ${name}: ` + parsed.error.issues.map(i => `${i.path.join('.') || '(args)'}: ${i.message}`).join('; '));
  try { return await run(parsed.data, extra); }
  catch (e) { return reply(`${name} threw: ${e && e.message || e}`); }
}

async function runBatch({ calls = [], stopOnError = true }, tools, { signal } = {}) {
  const aborted = () => !!(signal && signal.aborted);
  const list = calls.slice(0, MAX_CALLS);
  const content = [];
  let ran = 0, bad = 0;
  for (const call of list) {
    // a macrotask between steps, so that a cancel from the client can arrive
    if (signal) await new Promise((resolve) => setTimeout(resolve, 0));
    if (aborted()) break;
    const result = await callOne(tools, call.tool, call.args, 'batch', signal ? { signal, nested: true } : undefined);
    ran++;
    const isBad = failed(result);
    if (isBad) bad++;
    content.push({ type: 'text', text: `--- step ${ran}: ${call.tool} ${isBad ? 'FAILED' : 'ok'} ---` }, ...((result && result.content) || []));
    if (isBad && stopOnError) break;
  }
  const notRun = calls.length - ran;
  content.push({ type: 'text', text: `batch: ${ran} run, ${bad} failed${notRun ? `, ${notRun} not run` : ''}.${aborted() ? ' Cancelled by the client.' : ''}` });
  return { content, ran, failed: bad };
}

module.exports = { runBatch, callOne, failed, textOf, MAX_CALLS };
