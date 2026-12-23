'use strict';

// D2-03. Called at acceptance with schema-validated records and current passing citations.
module.exports = function reviewControls(work, passing) {
  const review = work.assurance;
  const errors = new Set();
  const evidence = new Set(work.evidence.map(item => item.id));
  const current = new Set(passing.map(item => item.id));

  if (work.risk !== 'limited') {
    if (!review.available) errors.add('review_unavailable');
    if (!['contract', 'artifact', 'originals'].every(input => review.inputs.includes(input))) {
      errors.add('review_inputs_incomplete');
    }
    if (!review.canReject || review.executorCanOverride) errors.add('review_not_independent');
    if (!review.verdicts.some(v => v.reviewer === review.reviewer && v.decision === 'accept')) {
      errors.add('missing_verdict');
    }
  }
  if (work.risk === 'high' && (review.context !== 'isolated' ||
      review.inputs.includes('author-verdict') || review.inputs.includes('summary'))) {
    errors.add('biased_context');
  }

  const voters = new Set(review.verdicts.map(v => v.reviewer));
  if (voters.size !== review.verdicts.length) errors.add('duplicate_reviewer');
  if (review.verdicts.some(v => v.decision === 'reject')) {
    const resolution = review.reconciliation;
    if (!resolution || resolution.owner !== work.owner || !resolution.evidenceIds.length ||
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

  let previous;
  for (const round of review.rounds) {
    if (!round.evidenceIds.every(id => evidence.has(id))) errors.add('missing_round_evidence');
    const signature = JSON.stringify([round.hypothesis.trim(), [...new Set(round.evidenceIds)].sort()]);
    if (signature === previous) errors.add('review_stalled');
    previous = signature;
  }
  return [...errors];
};
