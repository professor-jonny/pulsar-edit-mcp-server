'use strict';
// repeat-last.js (R4k step 3, 2026-12-25) - a read-only tool with features.repeatLast:{ required:[...] } may be called without
// a required field: the last call of the same tool is repeated with the fields that are sent laid on top. Every call is
// remembered, hit or miss, because the file is read again and nothing is written. lib/tool-framework.js holds one last call
// per tool and connection. Pure.

const KEEP_MINUTES = 30; // since the last use

/**
 * applyRepeat({ tool, args, last, required, now })
 *   -> { args, repeated }   repeated is false for a full call, which takes nothing from the last one
 *    | { error, stat }      stat is the counter for the refusal
 */
function applyRepeat({ tool, args, last, required, now }) {
  const sent = Object.fromEntries(Object.entries(args || {}).filter(([, v]) => v !== undefined && v !== null));
  const missing = required.filter((k) => sent[k] === undefined);
  if (!missing.length) return { args, repeated: false };
  const expired = !!last && now - last.time > KEEP_MINUTES * 60000;
  if (last && !expired) return { args: { ...last.args, ...sent }, repeated: true };
  const why = expired ? `the last ${tool} call is more than ${KEEP_MINUTES} minutes old` : `there is no earlier ${tool} call on this connection to repeat`;
  return { error: `${tool}: ${missing.join(' and ')} missing, and ${why}. Send ${required.join(' and ')}.`, stat: expired ? 'repeatExpired' : 'repeatEmpty' };
}

// First line of a repeated call's reply: the whole call as it ran, so a wrong one is seen (two chats may share a connection).
const repeatNote = (args) => `Repeated search: ${JSON.stringify(args)}`;

module.exports = { KEEP_MINUTES, applyRepeat, repeatNote };
