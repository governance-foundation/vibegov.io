'use strict';

const identity = require('./identity');

// Verification and acceptance both require a usable, independent review.
module.exports = function reviewControls(work, passing) {
  const review = work.assurance;
  const errors = new Set();
  const evidence = new Set(work.evidence.map(item => item.id));
  const current = new Set(passing.map(item => item.id));

  if (review.decision === 'reject') errors.add('review_rejected');
  if (work.risk !== 'limited') {
    if (identity(review.reviewer) === identity(work.actor)) errors.add('independent_reviewer_required');
    if (!review.available) errors.add('review_unavailable');
    if (!['contract', 'artifact', 'originals'].every(input => review.inputs.includes(input))) {
      errors.add('review_inputs_incomplete');
    }
    if (!review.canReject || review.executorCanOverride) errors.add('review_not_independent');
    if (review.decision === 'accept' &&
        !review.verdicts.some(v => identity(v.reviewer) === identity(review.reviewer) && v.decision === 'accept')) {
      errors.add('missing_verdict');
    }
  }
  if (work.risk === 'high' && (review.context !== 'isolated' ||
      review.inputs.includes('author-verdict') || review.inputs.includes('summary'))) {
    errors.add('biased_context');
  }

  const voters = new Set(review.verdicts.map(v => identity(v.reviewer)));
  if (voters.size !== review.verdicts.length) errors.add('duplicate_reviewer');
  if (review.verdicts.some(v => v.decision === 'reject')) {
    const resolution = review.reconciliation;
    if (!resolution || identity(resolution.owner) !== identity(work.owner) ||
        identity(resolution.owner) === identity(work.actor) || !resolution.evidenceIds.length ||
        !resolution.evidenceIds.every(id => current.has(id))) {
      errors.add('unresolved_disagreement');
    }
  }

  const findings = new Set();
  for (const finding of review.findings) {
    if (findings.has(finding.id)) errors.add('duplicate_finding_id');
    findings.add(finding.id);
    if (!finding.sourceIds.length || !finding.sourceIds.every(id => evidence.has(id))) {
      errors.add('unsupported_finding');
    }
    if (finding.disposition === 'open') errors.add('unresolved_finding');
  }

  const seen = new Set();
  for (const round of review.rounds) {
    if (!round.evidenceIds.every(id => evidence.has(id))) errors.add('missing_round_evidence');
    const signature = JSON.stringify([round.hypothesis.trim(), [...new Set(round.evidenceIds)].sort()]);
    if (seen.has(signature)) errors.add('review_stalled');
    seen.add(signature);
  }
  return [...errors];
};
