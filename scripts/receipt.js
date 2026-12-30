'use strict';

const {createHash} = require('node:crypto');
const {isDeepStrictEqual} = require('node:util');

// Stable JSON value encoding for this profile. Never interpret source IDs as paths or URLs.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}
function digest(value) {
  return createHash('sha256').update(canonical(value)).digest('hex');
}

function receiptFor(work) {
  const {receipt, ...snapshot} = work;
  return {
    artifact:digest({subject:work.subject, claim:work.claim, evidence:work.evidence}),
    journal:digest(work.runtime.events),
    sources:digest(work.sources),
    snapshot:digest(snapshot)
  };
}

function checkSources(work, checkpoint) {
  const errors = new Set();
  const sources = new Map(work.sources.map(s => [s.id,s.content]));
  if (sources.size !== work.sources.length) errors.add('duplicate_source');
  function resolve(id, expected, code) {
    if (!sources.has(id)) errors.add(code);
    else if (!isDeepStrictEqual(expected,sources.get(id))) errors.add('source_content_changed');
  }
  resolve(work.mandate.source,work.mandate,'authority_unavailable');
  resolve(work.handover.source,work.handover,'handover_unavailable');
  resolve(work.baseline.source,work.baseline,'baseline_unavailable');
  for (const e of work.evidence) resolve(e.source,e,'evidence_unavailable');
  for (const c of work.runtime.controls) {
    if (c.status === 'verified') resolve(c.source,{environment:work.runtime.environment,control:c},'capability_unverified');
  }
  for (const item of [...work.lessons,...work.relationships]) {
    if (!sources.has(item.source)) errors.add('knowledge_source_missing');
  }
  for (const key of ['decisions','incidents','exceptions','knowledge']) {
    for (const item of work[key] || []) resolve(item.source,item,'source_unavailable');
  }
  const expected = receiptFor(work);
  for (const key of Object.keys(expected)) {
    if (expected[key] !== work.receipt[key]) errors.add(key + '_mismatch');
  }
  if (checkpoint !== undefined && !isDeepStrictEqual(checkpoint,expected)) errors.add('checkpoint_mismatch');
  return [...errors];
}
module.exports = {receiptFor, checkSources, canonical};

if (require.main === module) {
  const input = JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
  if (Object.hasOwn(input,'receipt')) throw new Error('Preserve the existing receipt. Only issue checkpoints for new, unsealed records.');
  const receipt = receiptFor(input);
  const errors = require('./validate-work')({...input,receipt});
  if (errors.length) {
    console.error(JSON.stringify({errors}));
    process.exitCode = 1;
  } else console.log(JSON.stringify(receipt,null,2));
}
