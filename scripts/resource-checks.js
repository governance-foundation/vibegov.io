'use strict';

// D3-03. The parent's counters exclude delegated use. Finished workers can
// still have outstanding charges, so only ownership checks filter by activity.
module.exports = function check(resources, now) {
  const errors = new Set();
  const workerIds = new Set();
  const operations = new Set();
  const targets = new Set();
  let active = 0;
  let spent = resources.spent;
  let pending = resources.pending;

  for (const worker of resources.workers) {
    if (workerIds.has(worker.id)) errors.add('duplicate_worker_id');
    workerIds.add(worker.id);
    spent += worker.spent;
    pending += worker.pending;
    if (!worker.active) continue;

    active++;
    if (!worker.connected || !(Date.parse(worker.leaseUntil) > now.getTime())) {
      errors.add('worker_unavailable');
    }
    if (operations.has(worker.operation)) errors.add('ownership_conflict');
    if (targets.has(worker.resource)) errors.add('resource_conflict');
    operations.add(worker.operation);
    targets.add(worker.resource);
  }
  if (active > resources.concurrency) errors.add('concurrency_exceeded');
  if (spent > resources.limit) errors.add('budget_exceeded');
  else if (spent + pending > resources.limit) errors.add('commitments_exceeded');

  const { experiment, maxMinutes, elapsedMinutes, maxAttempts } = resources;
  if (elapsedMinutes > maxMinutes ||
      (experiment && (!maxMinutes || !maxAttempts || experiment.attempts > maxAttempts))) {
    errors.add('unbounded_experiment');
  }
  if (experiment) {
    const { attempts, results, approvedEvaluator } = experiment;
    const resultIds = new Set();
    for (const result of results) {
      resultIds.add(result.id);
      if (result.status === 'keep' && !result.constraintsMet) errors.add('objective_regressed');
      if (result.evaluator !== approvedEvaluator) errors.add('evaluation_changed');
    }
    if (results.length !== attempts || resultIds.size !== attempts) errors.add('incomplete_history');
  }
  return [...errors];
};
