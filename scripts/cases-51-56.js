'use strict';

// Each row changes one policy condition relative to its own valid control.
function design(w) {
  w.resources.pending = 0;
  w.claim.kind = w.mandate.kind = 'design';
  w.evidence[0].method = 'design-review';
  w.evidence[0].observed = 'The design specifies matching ledger entries';
}

function disputed(w) {
  w.assurance.verdicts.push({reviewer:'second',decision:'reject'});
  w.assurance.reconciliation = {
    owner:w.owner, reason:'Recount confirmed both entries', evidenceIds:[w.evidence[0].id]
  };
}

function exception(w) {
  w.exceptions = [{
    source:'exceptions/format', owner:w.owner, summary:'Allow a compact ledger export',
    requirement:'local-export-layout', approvedBy:w.mandate.principal, expiresAt:w.mandate.expiresAt
  }];
}

function dependentProof(w) {
  const evidence = w.evidence[0];
  w.lessons.push({
    id:'counting-rule', project:w.context.project, practice:'Recount each ledger separately',
    stage:'local', approval:w.mandate.source, applied:false, validUntil:w.mandate.expiresAt,
    source:evidence.source
  });
  // Only the cited observation is linked. A direct path to the work ID would mask F-04.
  w.relationships = [{
    from:'counting-rule', to:evidence.id, basis:'verified', reliedOn:true, source:evidence.source
  }];
}

function verified(w) {
  w.state = 'verified';
  w.assurance.decision = 'pending';
}

function reviewer(w, identity) {
  w.assurance.reviewer = w.assurance.verdicts[0].reviewer = identity;
}

const unchanged = () => {};
module.exports = [
  [51,'effect_unproven',design,w => { w.state = 'closed'; }],
  [52,'self_granted_mandate',unchanged,w => { w.mandate.principal = w.owner = w.actor; }],
  [52,'unresolved_disagreement',disputed,w => { w.assurance.reconciliation.owner = w.owner = w.actor; }],
  [53,'protected_exception',exception,w => { w.exceptions[0].requirement = 'VG-02'; }],
  [53,'self_approved_exception',exception,w => { w.exceptions[0].approvedBy = w.actor; }],
  [53,'source_unavailable',exception,w => { w.exceptions[0].source = 'missing'; }],
  [54,'dependency_invalidated',dependentProof,w => { w.lessons[0].stage = 'retired'; }],
  ...['Operator','OPERATOR','ＯＰＥＲＡＴＯＲ'].flatMap(identity => [
    [55,'independent_reviewer_required',unchanged,w => reviewer(w,identity)],
    [55,'independent_evidence_required',unchanged,w => { w.evidence[0].producer = identity; }]
  ]),
  [56,'review_rejected',verified,w => { w.assurance.decision = 'reject'; }],
  [56,'review_unavailable',verified,w => { w.assurance.available = false; }],
  [56,'independent_reviewer_required',verified,w => reviewer(w,w.actor)],
  [56,'unresolved_finding',verified,w => {
    w.assurance.findings.push({
      id:'F1', sourceIds:[w.evidence[0].id], disposition:'open', reason:'Check the destination count'
    });
  }]
];
