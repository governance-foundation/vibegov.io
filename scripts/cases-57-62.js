'use strict';

const unchanged = () => {};
const records = {
  decisions: {summary:'Reconcile both ledgers', rationale:'Detect partial transfers'},
  incidents: {summary:'Stale balance', impact:'Count delayed', recovery:'Read both ledgers again'},
  exceptions: {summary:'Defer the local digest', requirement:'local-daily-digest',
    approvedBy:'lead', expiresAt:'2035-01-01T00:00:00Z'},
  knowledge: {summary:'Both ledgers record units', status:'verified', validWhile:'Ledger format unchanged'}
};

module.exports = [
  [57, 'evidence_predates_execution', unchanged, w => {
    w.evidence[0].observedAt = '2026-12-21T10:00:00Z';
  }],
  [58, 'prevention_required', unchanged, w => {
    const approval = w.runtime.controls.find(c => c.id === 'approval');
    approval.mode = approval.demonstrated = 'advisory';
  }],
  // An unused preventative control cannot cover a phase run under advice alone.
  ...['authorise','execute'].map(phase => [58, 'prevention_required', w => {
    w.runtime.controls.push({...w.runtime.controls[0], id:'advice', mode:'advisory',
      demonstrated:'advisory', source:'checks/advice'});
  }, w => {
    w.runtime.events.find(event => event.phase === phase).control = 'advice';
  }]),
  [59, 'review_stalled', w => {
    w.assurance.rounds.push({hypothesis:'Was the quantity recorded twice?', evidenceIds:[w.evidence[0].id]});
  }, w => {
    w.assurance.rounds.push(...structuredClone(w.assurance.rounds));
  }],
  ...Object.entries(records).map(([collection, record]) => [60, 'source_unavailable', w => {
    w[collection] = [{...record, owner:w.owner, source:collection + '/transfer'}];
  }, w => {
    w[collection][0].source = 'missing';
  }]),
  [61, 'experiment_empty', w => {
    w.mandate.evaluator = 'v1';
    w.mandate.constraints = ['counts agree'];
    w.resources.experiment = {objective:'Reduce elapsed time', baseline:'30 seconds',
      protectedConstraints:['counts agree'], attempts:1, approvedEvaluator:'v1',
      results:[{id:'1', status:'keep', constraintsMet:true, evaluator:'v1'}]};
  }, w => {
    w.resources.experiment.attempts = 0;
    w.resources.experiment.results = [];
  }],
  [62, 'assumption_disproved', w => {
    w.state = 'produced';
    w.assurance.decision = 'pending';
    w.assurance.verdicts = [];
    w.assumptions.push({id:'units', impact:'high', statement:'Both ledgers use the same unit',
      status:'verified', evidenceIds:[w.evidence[0].id], dependents:[w.id]});
  }, w => {
    w.assumptions[0].status = 'disproved';
  }]
];
