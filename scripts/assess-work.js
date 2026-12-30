'use strict';

const identity = require('./identity');
const proofFit = require('./proof-fit');
const reviewControls = require('./review-controls');

function assessMandate(work, needsProof) {
  const errors = [];
  const { mandate, claim, specification, baseline, handover } = work;
  if (identity(mandate.principal) === identity(work.actor)) errors.push('self_granted_mandate');
  if (mandate.scope !== work.intent || mandate.actor !== work.actor || mandate.subject !== work.subject ||
      !mandate.permittedActions.includes(work.action) || mandate.restrictedActions.includes(work.action)) {
    errors.push('action_out_of_scope');
  }
  if (mandate.criterion !== work.criterion || mandate.kind !== claim.kind ||
      mandate.risk !== work.risk || mandate.components.length !== claim.components.length ||
      mandate.components.some(c => !claim.components.includes(c))) errors.push('mandate_changed');
  if (specification.interpretation !== 'sufficient' || specification.unresolved.length ||
      mandate.requirements.some(r => !specification.requirements.includes(r))) errors.push('insufficient_specification');
  if (baseline.project === 'existing' && !(baseline.working.length || baseline.broken.length)) {
    errors.push('missing_baseline');
  }
  if (needsProof && handover.chatRequired) errors.push('handover_incomplete');
  return errors;
}

// VG2-03. Evaluate a schema-validated snapshot at the caller's reference time.
// An expired mandate prevents current reliance, without rewriting past decisions.
function assessPolicy(work, now) {
  if (work.version !== '2.0-draft.3') return ['migration_required'];
  const { state, mandate, assurance } = work;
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

  if (active || accepting) errors.push(...assessMandate(work, needsProof));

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
    errors.push(...proofFit(work, passing, now));
    errors.push(...reviewControls(work, passing));
    for (const assumption of work.assumptions) {
      if (assumption.status === 'disproved') errors.push('assumption_disproved');
      if (assumption.impact !== 'limited' && (assumption.status !== 'verified' ||
          !assumption.evidenceIds.length || assumption.evidenceIds.some(id => !passing.some(e => e.id === id)))) {
        errors.push('assumption_unverified');
      }
    }
  }

  if (accepted && !accepting) errors.push('acceptance_required');
  if (accepting && !accepted) errors.push('premature_acceptance');
  if (active && !needsProof && work.assumptions.some(a => a.impact !== 'limited' && a.status === 'disproved')) {
    errors.push('assumption_disproved');
  }
  if (state === 'closed' && work.handover.open.length) errors.push('open_obligations');
  errors.push(...require('./operating-controls').operatingPolicy(work, now));
  return [...new Set(errors)];
}

module.exports = function assess(work, now, checkpoint) {
  const errors = assessPolicy(work, now);
  if (errors.includes('migration_required')) return errors;
  return [...new Set([...errors, ...require('./receipt').checkSources(work,checkpoint)])];
};
module.exports.assessPolicy = assessPolicy;
