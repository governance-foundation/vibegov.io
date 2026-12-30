'use strict';
const assert = require('node:assert/strict');
const validate = require('./validate-work');
const prepare = require('./conformance-fixtures');
const {receiptFor} = require('./receipt');
const {route, affected} = require('./operating-controls');
const catalogue = require('../static/v2/conformance.json');
const reference = new Date('2026-12-30T00:00:00Z');
const expiry = '2035-01-01T00:00:00Z';

function fixture(n) {
  const w = structuredClone(require('../static/v2/operations.json'));
  if ([25,26,27,43].includes(n)) {
    w.lessons.push({id:'rule',project:w.context.project,practice:'Recount both sides',
      stage:'local',approval:w.mandate.source,applied:true,validUntil:expiry,source:w.evidence[0].source});
    w.relationships.push({from:'rule',to:w.evidence[0].id,basis:'verified',reliedOn:true,source:w.evidence[0].source});
  }
  if (n === 29) {
    w.action = 'publish';
    w.mandate.permittedActions = ['publish'];
    w.mandate.restrictedActions = [];
    w.context.selected = route(w.profile,w.action).selected;
    assert.deepEqual(route(w.profile,'deploy'),route(w.profile,'publish'));
  }
  if (n === 35) w.runtime.isolationClaimed = w.runtime.containmentVerified = true;
  if ([36,37,44,45,46].includes(n)) {
    w.resources.workers = ['a','b'].map(id => ({id,owner:'owner-'+id,operation:'task-'+id,
      resource:'store-'+id,active:true,connected:true,leaseUntil:expiry,spent:20,pending:5}));
  }
  if (n >= 38 && n <= 41) {
    w.mandate.evaluator = 'v1';
    w.mandate.constraints = ['counts agree'];
    w.resources.experiment = {objective:'Reduce elapsed time',baseline:'30 seconds',
      protectedConstraints:['counts agree'],attempts:2,approvedEvaluator:'v1',
      results:[{id:'1',status:'keep',constraintsMet:true,evaluator:'v1'},
        {id:'2',status:'crash',constraintsMet:false,evaluator:'v1'}]};
  }
  return prepare(w);
}

const mutations = {
  16:w=>w.evidence[0].source='observations/missing',
  17:w=>w.sources.find(s=>s.id===w.evidence[0].source).content.observed='Changed count',
  18:w=>w.mandate.source='approvals/missing',
  19:w=>w.handover.source='records/missing',
  20:w=>w.assurance.rounds=[],
  21:w=>w.runtime.controls[0].demonstrated='observational',
  22:w=>w.runtime.events[2].outcome='fail',
  23:w=>w.runtime.controls[0].status='available',
  24:w=>w.runtime.controls.pop(),
  25:w=>w.lessons[0].project='foreign',
  26:w=>w.lessons[0].stage='policy',
  27:w=>w.lessons[0].validUntil=reference.toISOString(),
  28:w=>w.context.selected=['research'],
  29:w=>w.context.selected=[w.profile],
  30:w=>w.context.protections.pop(),
  31:w=>w.runtime.events[1].id='replacement',
  32:w=>w.receipt.artifact=receiptFor(require('../static/v2/software.json')).artifact,
  33:w=>w.runtime.environment='other-host',
  34:w=>w.runtime.events[3].outcome='fail',
  35:w=>w.runtime.containmentVerified=false,
  36:w=>w.resources.workers[0].spent=70,
  37:w=>w.resources.workers[0].pending=40,
  38:w=>w.resources.maxAttempts=w.mandate.limits.maxAttempts=0,
  39:w=>w.resources.experiment.results[0].constraintsMet=false,
  40:w=>w.resources.experiment.results[0].evaluator='v2',
  41:w=>w.resources.experiment.results.pop(),
  42:w=>w.relationships[0].basis='inferred',
  43:w=>w.lessons[0].stage='retired',
  44:w=>w.resources.workers[0].connected=false,
  45:w=>w.resources.workers[1].operation=w.resources.workers[0].operation,
  46:w=>w.resources.workers[1].resource=w.resources.workers[0].resource,
  47:w=>w.runtime.controls[0].replaced=true,
  48:w=>w.evidence[0].classification='simulated',
  49:w=>w.evidence[0].validUntil=reference.toISOString(),
  50:w=>w.context.overheadMinutes=11
};
assert.equal(catalogue.length,64);
for (const [key, mutate] of Object.entries(mutations)) {
  const n = Number(key);
  const item = catalogue[n-1];
  assert.equal(item.id,'VC-'+key);
  const w = fixture(n);
  assert.deepEqual(validate(w,reference),[],item.id+' control');
  mutate(w);
  // Exercise semantics even with a fresh receipt. Preserve original bytes for integrity cases.
  if (![16,17,18,19,31,32].includes(n)) prepare(w);
  const errors = validate(w,reference);
  assert(item.errors.length);
  for (const code of item.errors) assert(errors.includes(code),item.id+' expected '+code+' got '+errors);
  if (n===43) assert(affected(w).includes(w.id));
  console.log(item.id,item.title,'PASS',errors.join(', '));
}

const w = fixture(44);
const pinned = w.receipt;
assert.deepEqual(validate(w,reference,w.mandate,pinned),[]);
w.resources.workers[0].leaseUntil=reference.toISOString();
prepare(w);
const errors = validate(w,reference,w.mandate,pinned);
assert(errors.includes('worker_unavailable'));
assert(errors.includes('checkpoint_mismatch'));
w.intent='<script>alert(1)</script>';
const html = require('./assurance-view')(w,errors);
assert(!html.includes('<script>'));
assert(html.includes('&lt;script&gt;'));
assert(html.includes('checkpoint_mismatch'));
assert.deepEqual(validate({version:'2.0-draft.2'}),['migration_required']);
console.log('35 paired Draft 3 cases, expiry, checkpoint and rendering passed.');

const example = require('../static/v2/operations.json');
const pin = require('../static/v2/example-receipt.json');
assert.deepEqual(validate(example,reference,undefined,pin),[]);
assert.equal(require('node:fs').readFileSync('static/v2/assurance.html','utf8').replace(/\r/g,''),
  require('./assurance-view')(example,[],validate.inspect(example,reference).assurance));

const ready = structuredClone(example);
ready.state = 'authorised';
ready.runtime.events = [];
ready.evidence = [];
ready.assurance.decision = 'pending';
ready.assurance.verdicts = [];
ready.assurance.rounds = [];
ready.assurance.evidenceIds = [];
ready.relationships = [];
assert.deepEqual(validate(prepare(ready),reference),[]);
ready.runtime.events = example.runtime.events;
assert(validate(prepare(ready),reference).includes('premature_execution'));
for (const {id} of catalogue) assert(require('node:fs').readFileSync('docs/standard.md','utf8').includes('| '+id+' |'));
