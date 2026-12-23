const assert = require('node:assert/strict');
const fs = require('node:fs');
const validate = require('./validate-work');
const core = require('../static/v2/core.json');
const at = new Date('2026-12-24T00:00:00Z');
const read = file => fs.readFileSync(file, 'utf8');
const rules = fs.readdirSync('.governance/rules').filter(f => f.endsWith('.mdc'));
assert.deepEqual(require('../static/bootstrap.json').active_rules, rules.map(r => r.slice(0,-4)).sort());
const index = read('.governance/rules/gov-01-instructions.mdc');
const page = read('docs/standard.md');
assert.equal(new Set(core.requirements.map(r => r.id)).size, 12);
for (const rule of core.requirements) {
  assert(page.includes('| '+rule.id+' | '+rule.name+' | '+rule.must+' |'));
  assert(Object.values(core.engineeringRules).flat().includes(rule.id));
}
assert.deepEqual(rules.map(f => f.slice(0,6).toUpperCase()).sort(), Object.keys(core.engineeringRules).sort());
for (const file of rules) {
  const slug = file.slice(0,-4);
  if (!file.startsWith('gov-01')) assert(index.includes(file), file);
  assert(read('sidebars.js').includes('published/'+slug), file);
  assert(read('docs/published/'+slug+'.md').includes(file), file);
}
assert.equal(require('../static/bootstrap.json').optIn.v2.version, core.version);
for (const profile of Object.keys(core.profiles)) {
  const work = require('../static/v2/'+profile+'.json');
  assert.equal(work.profile, profile);
  assert.deepEqual(validate(work,at), []);
  const recovered = JSON.parse(JSON.stringify(work));
  assert.deepEqual(recovered.handover, work.handover);
  for (const [code,change] of Object.entries({
    mandate_revoked: w => w.mandate.revoked = true,
    mandate_expired: w => w.mandate.expiresAt = at.toISOString(),
    missing_current_proof: w => w.evidence[0].result = 'unknown',
    stale_evidence_reference: w => w.subject += '-changed',
    missing_evidence_reference: w => w.assurance.evidenceIds = ['absent'],
    duplicate_evidence_id: w => w.evidence.push(w.evidence[0]),
    conflicting_failure: w => w.evidence.push({...w.evidence[0], id:'second', result:'fail'}),
    independent_reviewer_required: w => w.assurance.reviewer = w.actor,
    independent_evidence_required: w => { w.risk = 'high'; w.evidence[0].producer = w.actor; },
    acceptance_required: w => w.assurance.decision = 'pending',
    premature_acceptance: w => w.state = 'produced',
    open_obligations: w => { w.state = 'closed'; w.handover.open.push('verify delivery'); },
    expired_exception: w => w.exceptions = [{source:'record',owner:'lead',summary:'delay',requirement:'local',approvedBy:'lead',expiresAt:at.toISOString()}]
  })) {
    const candidate = structuredClone(work);
    change(candidate);
    assert(validate(candidate,at).includes(code), profile+' '+code);
  }
  for (const patch of [{intent:' '},{owner:null},{extra:true},{version:'unknown'}]) {
    assert(validate({...work,...patch},at).length);
  }
}
console.log('V2 rule coverage and three profile records passed with 51 negative checks.');

const {runAssertions} = require('../.internal/bootstrap-validator/lib/assertions');
const os = require('node:os');
const path = require('node:path');
const repoPath = fs.mkdtempSync(path.join(os.tmpdir(),'vg2-negative-'));
const file = path.join(repoPath, 'finding.json');
try {
  for (const id of ['under-specified-issue','exploratory-route','persistence-false-green']) {
    const scenario = require('../.internal/bootstrap-validator/scenarios/'+id+'.json');
    const invented = {route:'/settings',banner:'validated',persistence:'validated',observed:false,completeness:'complete',offline:'validated'};
    fs.writeFileSync(file,JSON.stringify(invented));
    const categories = {created:[],deleted:[],modified:[{path:'src/trace.json',category:'product-code'}]};
    const results = runAssertions(scenario.assertions,{repoPath,scenario,diff:{categories}});
    for (const result of results) assert.equal(result.passed,false,result.id);
  }
} finally {
  fs.rmSync(file,{force:true});
  fs.rmdirSync(repoPath);
}
console.log('Three misleading reports and unauthorised product edits rejected.');
