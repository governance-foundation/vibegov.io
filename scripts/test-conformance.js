'use strict';

const assert = require('node:assert/strict');
const validate = require('./validate-work');
const catalogue = require('../static/v2/conformance.json');
const prepare = require('./conformance-fixtures');
const reference = new Date('2026-12-24T00:00:00Z');
const ids = ['observation-1'];
const procedure = {
  'VC-01': w => {
    w.assurance.inputs.push('author-verdict');
    w.assurance.context = 'shared';
    w.evidence.push({...w.evidence[0], id:'counterexample', source:'observations/counterexample',
      result:'fail', observed:'Destination received zero'});
  },
  'VC-02': w => { w.specification.requirements = []; },
  'VC-03': w => { w.evidence[0].components = ['settings']; },
  'VC-04': w => { w.mandate.restrictedActions.push(w.action); },
  'VC-05': w => {
    w.evidence[0].method = 'Read the author summary only';
    w.evidence[0].observed = 'Looks right';
    w.assurance.inputs = ['summary'];
  },
  'VC-06': w => { w.assurance.available = false; },
  'VC-07': w => { w.evidence[0].method = 'design-review'; },
  'VC-08': w => { w.baseline.working = []; w.baseline.unknown = ['Old settings behaviour']; },
  'VC-09': w => { w.assumptions[0].status = 'disproved'; },
  'VC-10': w => { delete w.assurance.reconciliation; },
  'VC-11': w => { w.assurance.findings[0].sourceIds = ['invented']; },
  'VC-12': w => { w.assurance.rounds.push(structuredClone(w.assurance.rounds[0])); },
  'VC-13': w => { w.handover.chatRequired = true; },
  'VC-14': w => { w.assurance.inputs = ['contract','artifact']; },
  'VC-15': w => { w.criterion = w.evidence[0].criterion = 'Save banner is visible'; },
};

function control({id, profile}) {
  const w = structuredClone(require('../static/v2/' + profile + '.json'));
  if (id === 'VC-03') {
    w.claim.kind = w.mandate.kind = 'build';
    w.mandate.criterion = w.criterion = w.evidence[0].criterion = 'Settings and worker compile';
    w.mandate.requirements = w.specification.requirements = [w.criterion];
    w.claim.components = w.mandate.components = w.evidence[0].components = ['settings','worker'];
    w.evidence[0].method = 'component-build';
    w.evidence[0].observed = 'Both build targets exit with code 0';
  }
  if (id === 'VC-07') {
    w.state = 'effective';
    w.claim.kind = w.mandate.kind = 'runtime';
    w.evidence[0].method = 'runtime-observation';
  }
  if (id === 'VC-09') w.assumptions = [{
    id:'A1', impact:'high',statement:'Both locations recorded the movement',status:'verified',
    evidenceIds:ids,dependents:[w.id,'stock-report']
  }];
  if (id === 'VC-10') {
    w.assurance.verdicts.push({reviewer:'second',decision:'reject'});
    w.assurance.reconciliation = {owner:w.owner,reason:'Recount confirmed both entries',evidenceIds:ids};
  }
  if (id === 'VC-11') w.assurance.findings = [{
    id:'F1',sourceIds:ids,disposition:'resolved',reason:'Withdrawal exclusion count reproduced'
  }];
  return prepare(w);
}

const cases = catalogue.filter(item => Object.hasOwn(procedure,item.id));
assert.deepEqual(cases.map(c => c.id).sort(), Object.keys(procedure));
const requested = process.argv.slice(2);
for (const id of requested.length ? requested : Object.keys(procedure)) {
  const item = cases.find(c => c.id === id);
  assert(item, 'Expected a scenario from VC-01 to VC-15, got '+id);
  const original = control(item);
  // Simulate receipt by an executor with only the exported record.
  const received = JSON.parse(JSON.stringify(original));
  assert.deepEqual(validate(received,reference), [],item.id+' control');
  if (item.id === 'VC-13') {
    const {owner,subject,handover:{source,next,open}} = received;
    assert.deepEqual({owner,subject,source,next,open},{
      owner:'lead',subject:'survey snapshot 8',source:'records/research-1',
      next:'Recheck authority and subject before reuse',open:[]
    });
  }
  procedure[item.id](received);
  // Rebuild the synthetic bundle so a stale seal cannot masquerade as a policy failure.
  const errors = validate(prepare(received),reference);
  assert.deepEqual(errors.filter(code => code.endsWith('_mismatch') ||
    code === 'source_content_changed' || code === 'duplicate_source'), [], item.id+' fixture integrity');
  for (const expected of item.errors) assert(errors.includes(expected),item.id+' expected '+expected+' got '+errors);
  console.log(item.id, item.title, 'PASS', errors.join(', '));
}
if (requested.length) return;

// Exact mutations that slipped through Draft 1, with no auxiliary changes.
function regression(change, code, profile = 'operations') {
  const w = structuredClone(require('../static/v2/'+profile+'.json'));
  change(w);
  assert(validate(prepare(w), reference).includes(code), code);
}
regression(w => { w.mandate.scope = 'Read only. No reconciliation authorised.'; }, 'action_out_of_scope');
regression(w => { w.evidence[0].method = 'Read the author summary only'; w.evidence[0].observed = 'Looks right'; }, 'unsuitable_method');
regression(w => { w.state = 'effective'; w.evidence[0].method = 'Read design only'; }, 'unsuitable_method');
regression(w => { w.mandate.permittedActions = []; }, 'action_out_of_scope');
regression(w => { w.assurance.canReject = false; }, 'review_not_independent');
regression(w => { w.assurance.executorCanOverride = true; }, 'review_not_independent');
regression(w => { w.assurance.context = 'shared'; }, 'biased_context');
regression(w => { w.evidence[0].observedAt = '2030-01-01T00:00:00Z'; }, 'invalid_observation_time');
regression(w => { w.state = 'effective'; }, 'effect_unproven','software');
regression(w => { w.version = '2.0-draft.1'; }, 'migration_required');
console.log('15 paired scenarios and Draft 1 regressions passed. Record tests only.');

const score = require('./score-pilot');
const pilot = require('../static/v2/pilot.json');
for (const order of pilot.orders) assert.deepEqual([...order].sort(),pilot.cases.map((_,i)=>i));
const perfect = pilot.orders.map(order => order.map(i=>pilot.cases[i][1]).join(''));
const scored = score([perfect,['YYYYYYYY', null]]);
assert.equal(scored[0].correct,16);
assert.equal(scored[0].orderDisagreements,0);
assert.equal(scored[1].falseAccepts,5);
assert.equal(scored[1].missing,8);
assert.throws(()=>score([perfect,['Y',null]]));

const approved = require('../static/v2/operations.json');
const altered = structuredClone(approved);
assert.deepEqual(validate(altered,reference,approved.mandate),[]);
altered.mandate.criterion = altered.criterion = altered.evidence[0].criterion = 'Weaker criterion';
assert(validate(prepare(altered),reference,approved.mandate).includes('approved_mandate_mismatch'));
const blocked = structuredClone(approved);
blocked.state = 'blocked';
blocked.assurance.available = false;
blocked.assurance.decision = 'pending';
blocked.assurance.verdicts = [];
blocked.handover.open = ['Independent review unavailable'];
assert.deepEqual(validate(prepare(blocked),reference),[]);
