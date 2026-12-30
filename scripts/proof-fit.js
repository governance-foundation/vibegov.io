'use strict';

const identity = require('./identity');

const methods = new Map([
  ['design', 'design-review'],
  ['source', 'source-inspection'],
  ['build', 'component-build'],
  ['behaviour', 'behaviour-test'],
  ['persistence', 'fresh-read'],
  ['deployment', 'deployment-inspection'],
  ['runtime', 'runtime-observation'],
  ['replication', 'independent-reproduction'],
  ['reconciliation', 'ledger-reconciliation'],
]);

function validObservation(value, now) {
  // Date.parse alone accepts dates such as February 30 by rolling them forward.
  if (!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.test(value)) return false;
  const day = value.slice(0, 10);
  const midnight = new Date(day + 'T00:00:00Z');
  return Number.isFinite(midnight.getTime()) && midnight.toISOString().startsWith(day)
    && Date.parse(value) <= now.getTime();
}

// The caller has already matched subject, criterion, citation and passing result.
module.exports = function proofFit(work, passing, now) {
  const { kind, components } = work.claim;
  const method = methods.get(kind);
  const errors = new Set();
  const covered = new Set();
  const independent = new Set();
  if (['effective', 'closed'].includes(work.state) && !['runtime', 'replication', 'reconciliation'].includes(kind)) {
    errors.add('effect_unproven');
  }
  let latestExecution = -Infinity;
  for (const event of work.runtime.events) {
    if (event.operation === work.id && event.phase === 'execute' && event.outcome === 'pass') {
      latestExecution = Math.max(latestExecution, Date.parse(event.at));
    }
  }
  for (const item of passing) {
    if (!validObservation(item.observedAt, now)) {
      errors.add('invalid_observation_time');
      continue;
    }
    if (Date.parse(item.observedAt) < latestExecution) {
      errors.add('evidence_predates_execution');
      continue;
    }
    if (!method || item.method !== method) continue;
    const independentProducer = identity(item.producer) !== identity(work.actor);
    for (const component of item.components) {
      covered.add(component);
      if (independentProducer) independent.add(component);
    }
  }
  if (!covered.size) errors.add('unsuitable_method');
  if (components.some(id => !covered.has(id))) errors.add('incomplete_coverage');
  if (work.risk === 'high' && (work.state === 'verified' || work.assurance.decision === 'accept')
      && components.some(id => !independent.has(id))) {
    errors.add('independent_evidence_required');
  }
  return [...errors];
};
