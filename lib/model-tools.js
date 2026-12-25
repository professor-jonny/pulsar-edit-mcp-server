'use strict';
// model-tools.js (U2, 2026-12-25) - can a model of an LLM server use tools? Without them it can chat but not read or edit
// files. Reads one entry of GET /v1/models. true / false when the entry says so, null when it does not: most local servers
// say nothing, and that must not look like "no". Pure.

const NAMES = ['tools', 'tool_use', 'tool_calls', 'function_calling'];

function canUseTools(model) {
  if (!model || typeof model !== 'object') return null;
  const params = model.supported_parameters; // OpenRouter: the full list, so a missing name means no
  if (Array.isArray(params) && params.length) return params.includes('tools');
  const caps = model.capabilities;
  if (Array.isArray(caps)) return caps.some((c) => NAMES.includes(c)) ? true : null; // lists differ per server: only a yes counts
  if (caps && typeof caps === 'object') for (const n of NAMES) if (typeof caps[n] === 'boolean') return caps[n]; // Mistral
  return null;
}

module.exports = { canUseTools };
