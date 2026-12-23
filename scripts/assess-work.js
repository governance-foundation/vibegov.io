'use strict';

// VG2-03. Evaluate a schema-validated snapshot at the caller's reference time.
// An expired mandate prevents current reliance, without rewriting past decisions.
function assess(work, now) {
  const { state, mandate, assurance, risk, actor } = work;
  const errors = [];
  const active = !['proposed', 'blocked', 'withdrawn'].includes(state);
  const accepted = ['accepted', 'effective', 'closed'].includes(state);
  const accepting = assurance.decision === 'accept';
  const needsProof = state === 'verified' || accepted || accepting;

  // Date.parse can silently roll impossible calendar dates into the next month.
  const expiry = Date.parse(mandate.expiresAt);
  const day = mandate.expiresAt.slice(0, 10);
  const midnight = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(expiry) || !Number.isFinite(midnight.getTime()) ||
      midnight.toISOString().slice(0, 10) !== day || !Number.isFinite(now.getTime())) {
    errors.push('invalid_time');
  } else if (active && expiry <= now.getTime()) {
    errors.push('mandate_expired');
  }
  if (active && mandate.revoked) errors.push('mandate_revoked');

  const current = item => item.subject === work.subject && item.criterion === work.criterion;
  const byId = new Map(work.evidence.map(item => [item.id, item]));
  if (byId.size !== work.evidence.length) errors.push('duplicate_evidence_id');
  const cited = assurance.evidenceIds.map(id => byId.get(id));
  if (cited.some(item => !item)) errors.push('missing_evidence_reference');
  if (needsProof) {
    const passing = cited.filter(item => item && current(item) && item.result === 'pass');
    if (!passing.length) errors.push('missing_current_proof');
    if (cited.some(item => item && !current(item))) errors.push('stale_evidence_reference');
    if (work.evidence.some(item => current(item) && item.result === 'fail')) {
      errors.push('conflicting_failure');
    }
    if (accepting && risk === 'high' && !passing.some(item => item.producer !== actor)) {
      errors.push('independent_evidence_required');
    }
  }

  if (accepted && !accepting) errors.push('acceptance_required');
  if (accepting && !accepted) errors.push('premature_acceptance');
  if (accepting && risk !== 'limited' && assurance.reviewer === actor) {
    errors.push('independent_reviewer_required');
  }
  if (state === 'closed' && work.handover.open.length) errors.push('open_obligations');
  return errors;
}

module.exports = assess;
