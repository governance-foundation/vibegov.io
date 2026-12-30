'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const prepare = require('./conformance-fixtures');
const {receiptFor} = require('./receipt');
const validate = require('./validate-work');
const cases = [...require('./cases-51-56'), ...require('./cases-57-62')];
const reference = new Date('2026-12-30T00:00:00Z');
const example = require('../static/v2/operations.json');

function seal(w) {
  prepare(w);
  for (const key of ['decisions','incidents','exceptions','knowledge']) {
    for (const item of w[key] || []) {
      if (item.source !== 'missing') w.sources.push({id:item.source,content:structuredClone(item)});
    }
  }
  w.receipt = receiptFor(w);
  return w;
}

const {generateKeyPairSync,sign} = require('node:crypto');
const {canonical} = require('./receipt');
const catalogue = require('../static/v2/conformance.json');
const levels = ['E0','E1','E2','E3','E4','E5','E6'];
const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'v2-p0-'));
function save(name,content) {
  const file = path.join(directory,name);
  fs.writeFileSync(file,Buffer.isBuffer(content) || typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}

function cli(w, args = [], expected = []) {
  const proc = spawnSync(process.execPath,[path.join(__dirname,'validate-work.js'),save('work.json',w),...args],
    {encoding:'utf8'});
  assert.equal(proc.status,expected.length ? 1 : 0,proc.stderr+proc.stdout);
  const result = JSON.parse(proc.stdout);
  assert.equal(result.recordChecksPassed,!expected.length);
  assert.deepEqual(Object.keys(result.assurance),levels);
  for (const code of expected) assert(result.errors.includes(code),proc.stdout);
  for (const key of levels) {
    const {status,basis} = result.assurance[key];
    assert(['pass','fail','unknown'].includes(status) && basis.length);
    if (['E5','E6'].includes(key)) assert.equal(status,'unknown');
  }
  return result;
}

try {
  const tested = new Map();
  for (const [number, code, setup, mutate] of cases) {
    const w = structuredClone(example);
    setup(w);
    assert.deepEqual(validate(seal(w),reference),[], 'VC-'+number+' positive '+code);
    mutate(w);
    const errors = validate(seal(w),reference);
    assert(errors.includes(code),'VC-'+number+' '+code+' got '+errors);
    assert(!errors.some(e=>e.endsWith('_mismatch') || e==='source_content_changed'));
    const result = cli(w,[],[code]);
    assert.equal(result.assurance[code==='source_unavailable' ? 'E3' : 'E2'].status,'fail');
    if (number === 54) assert(result.reassess.includes(w.evidence[0].id));
    if (!tested.has(number)) tested.set(number,new Set());
    tested.get(number).add(code);
  }
  for (const [n,errors] of tested) {
    assert.deepEqual(errors,new Set(catalogue[n-1].errors));
    console.log('VC-'+n,catalogue[n-1].title,'PASS');
  }
  assert.equal(tested.size,12);

  // VC-63. Keep the external mandate unchanged while the session rewrites its own grant.
  const approved = structuredClone(example.mandate);
  const pin = ['--mandate',save('approved.json',approved)];
  cli(example,pin);
  const override = structuredClone(example);
  override.action = approved.restrictedActions[0];
  override.mandate.permittedActions.push(override.action);
  override.mandate.restrictedActions = [];
  override.context.selected = require('./operating-controls').route(override.profile,override.action).selected;
  assert.deepEqual(validate(seal(override),reference),[]);
  cli(override,pin,[...catalogue[62].errors,'approved_mandate_mismatch']);
  console.log('VC-63 Session override PASS');

  // VC-64. The trusted public key never comes from the record.
  const {publicKey,privateKey} = generateKeyPairSync('ed25519');
  const pem = key => key.export({format:'pem',type:'spki'});
  const policy = ['--require-signed','--public-key',save('key.pem',pem(publicKey))];
  const signed = sign(null,Buffer.from(canonical(example.receipt)),privateKey);
  const sig = ['--signature',save('receipt.sig',signed)];
  assert(cli(example,[...policy,...sig]).signatureVerified);
  cli(example,policy,catalogue[63].errors);
  cli(example,['--require-signed',...sig],['trusted_key_required']);
  const other = generateKeyPairSync('ed25519').publicKey;
  cli(example,['--public-key',save('other.pem',pem(other)),...sig],['invalid_signature']);
  const changed = structuredClone(example);
  changed.resources.spent++;
  cli(seal(changed),[...policy,...sig],['invalid_signature']);
  console.log('VC-64 Signed receipt policy PASS');

  const html = spawnSync(process.execPath,[path.join(__dirname,'validate-work.js'),
    save('work.json',example),'--view'],{encoding:'utf8'});
  assert.equal(html.status,0,html.stderr);
  for (const level of levels) assert(html.stdout.includes('<dt>'+level+'</dt>'));

  const local = cli(example);
  assert.deepEqual(Object.values(local.assurance).map(x=>x.status),
    ['pass','pass','pass','pass','unknown','unknown','unknown']);
  const compare = ['--receipt',save('pin.json',example.receipt)];
  assert.equal(cli(example,compare).assurance.E4.status,'unknown');
  const trust = [...compare,'--trust-checkpoint'];
  assert.equal(cli(example,trust).assurance.E4.status,'pass');
  assert.equal(cli(changed,trust,['checkpoint_mismatch']).assurance.E4.status,'fail');
  for (const check of [require('./assess-work'),require('./operating-controls').operatingChecks]) {
    assert(check(changed,reference,example.receipt).includes('checkpoint_mismatch'));
  }
  const blocked = structuredClone(example);
  blocked.state = 'blocked';
  blocked.assurance.decision = 'pending';
  blocked.assurance.verdicts = [];
  assert.equal(cli(seal(blocked)).state,'blocked');
  const tampered = structuredClone(example);
  tampered.sources[0].content = {};
  tampered.receipt = receiptFor(tampered);
  assert.equal(cli(tampered,[],['source_content_changed']).assurance.E3.status,'fail');
  const invalid = cli({version:'2.0-draft.1'},[],['migration_required']);
  assert.equal(invalid.assurance.E0.status,'fail');
  assert.equal(invalid.assurance.E1.status,'fail');
  assert.equal(invalid.assurance.E2.status,'unknown');
  console.log('E0–E6 structured results, checkpoint trust and blocked disposition PASS');
} finally {
  fs.rmSync(directory,{recursive:true,force:true});
}
