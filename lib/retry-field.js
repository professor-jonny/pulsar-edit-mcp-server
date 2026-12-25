'use strict';
// retry-field.js (F1/F3, 2026-12-25) - a failed edit may name the one field that was wrong: retryable:{ kind:'field', field }.
// lib/tool-framework.js then keeps the call and offers { filePath, <field> } as the whole retry. The rules and the wording
// live here. A tool opts in with features.retryAnchors (the anchors it takes). Pure.

const SCOPE_ANCHORS = ['inFunction', 'afterFunction', 'beforeFunction', 'afterSymbol', 'beforeSymbol', 'afterString', 'beforeString',
  'afterLine', 'beforeLine', 'banner', 'ifdefBlock', 'betweenHint'];
// insert: inFunction only narrows afterContent / beforeContent, so it cannot take the place of an anchor.
const INSERT_ANCHORS = SCOPE_ANCHORS.filter((k) => k !== 'inFunction').concat('afterContent', 'beforeContent');
// Fields that can be corrected, but only by themselves: nothing else takes their place.
const OWN_ONLY = ['inFunction', 'startContent', 'endContent'];
const PAYLOAD = ['new_str', 'newBody'];

const given = (v) => !(v === undefined || v === null || v === '' || v === false);

// The field to correct for this failed result, or null when a short retry cannot fix it.
function retryFieldOf(result, features) {
  if (!result || result.matched !== false) return null;
  const r = result.retryable;
  if (features.retryAnchors && r && r.kind === 'field' && (features.retryAnchors.includes(r.field) || OWN_ONLY.includes(r.field))) return r.field;
  return features.retryOnFail && result.retryStash !== false ? features.retryOnFail.field : null;
}

// The stashed call with the corrected field, or null when args is not such a retry. Any single anchor may replace a wrong one.
function mergeRetry(pending, args, features) {
  const keys = Object.keys(args).filter((k) => k !== 'filePath' && given(args[k]));
  if (keys.length !== 1) return null;
  const anchors = features.retryAnchors || [];
  if (keys[0] !== pending.field && !(anchors.includes(keys[0]) && anchors.includes(pending.field))) return null;
  const merged = { ...pending.args };
  delete merged[pending.field];
  merged[keys[0]] = args[keys[0]];
  return merged;
}

function retryText(tool, field, args) {
  const value = field === 'betweenHint' ? '{ start, end }' : /Line$/.test(field) ? 'N' : "'<corrected>'";
  const kept = PAYLOAD.filter((k) => args[k] !== undefined);
  return `Retry: ${tool}({ filePath, ${field}:${value} }) is enough; the rest of this call${kept.length ? ` (${kept.join(', ')})` : ''} is kept.`;
}

module.exports = { SCOPE_ANCHORS, INSERT_ANCHORS, retryFieldOf, mergeRetry, retryText };
