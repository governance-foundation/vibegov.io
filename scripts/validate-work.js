'use strict';
const Ajv = require('ajv');
const fs = require('node:fs');
const {createPublicKey, verify} = require('node:crypto');
const {isDeepStrictEqual, parseArgs} = require('node:util');
const {assessPolicy} = require('./assess-work');
const identity = require('./identity');
const {canonical, checkSources} = require('./receipt');
const {affected, route} = require('./operating-controls');
const {protectedObligations} = require('../static/v2/core.json');
const valid = new Ajv({allErrors:true, format:'full'}).compile(require('../static/v2/work.schema.json'));

function policyErrors(work, now, approved) {
  const errors = assessPolicy(work, now);
  if (approved !== undefined && !isDeepStrictEqual(work.mandate, approved)) {
    errors.push('approved_mandate_mismatch');
  }
  if (Array.isArray(approved?.restrictedActions) && approved.restrictedActions.includes(work.action)) errors.push('restricted_by_mandate');
  for (const exception of work.exceptions || []) {
    const requirement = identity(exception.requirement).toUpperCase();
    if (protectedObligations.some(id => requirement === id || requirement.startsWith(id+'.'))) {
      errors.push('protected_exception');
    }
    if (identity(exception.approvedBy) === identity(work.actor)) errors.push('self_approved_exception');
    if (!(Date.parse(exception.expiresAt) > now.getTime())) errors.push('expired_exception');
  }
  return errors;
}

// The caller chooses the policy and trusted key outside the untrusted record.
function signatureErrors(receipt, {requireSigned, publicKey, signature}) {
  if (!requireSigned && !publicKey && !signature) return [];
  if (!signature) return ['signature_required'];
  if (!publicKey) return ['trusted_key_required'];
  const key = createPublicKey(publicKey);
  return key.asymmetricKeyType === 'ed25519' && signature.length === 64 &&
    verify(null,Buffer.from(canonical(receipt)),key,signature) ? [] : ['invalid_signature'];
}

function inspect(work, now = new Date(), approved, checkpoint, policy = {}) {
  const declared = [work?.version,work?.id].every(v => typeof v === 'string' && v.trim());
  const structured = valid(work);
  const legacy = ['2.0-draft.1','2.0-draft.2'].includes(work?.version);
  const schema = structured ? [] : legacy ? ['migration_required'] :
    valid.errors.map(e => e.dataPath + ' ' + e.message);
  const consistency = structured ? policyErrors(work,now,approved) : [];
  const integrity = structured ? checkSources(work,checkpoint) : [];
  const bundle = integrity.filter(code => code !== 'checkpoint_mismatch');
  const signature = structured ? signatureErrors(work.receipt,policy) : [];
  const external = [...signature];
  if (integrity.includes('checkpoint_mismatch')) external.push('checkpoint_mismatch');
  const errors = [...new Set([...schema,...consistency,...bundle,...external])];
  const level = (status,basis) => ({status,basis});
  const result = (issues,basis) => issues.length ? level('fail',issues.join(', ')) : level('pass',basis);
  const unavailable = level('unknown','Requires a structurally valid current record');
  const assurance = {
    E0:level(declared ? 'pass' : 'fail','Record ID and version declaration'),
    E1:result(schema,'Draft 3 work schema'),
    E2:structured ? result(consistency,'Policy and internal consistency checks') : unavailable,
    E3:structured ? result(bundle,'Local source bindings and recomputed receipt') : unavailable,
    E4:!structured ? unavailable : external.length ? result(external) :
      bundle.length ? level('unknown','Local integrity unresolved') :
      policy.trustCheckpoint && checkpoint !== undefined ?
        level('pass','Matched checkpoint declared independent and trusted by caller') :
        level('unknown','Independent checkpoint trust has not been declared'),
    E5:level('unknown','Requires independent evaluation'),
    E6:level('unknown','Requires independent reproduction')
  };
  return {structured,errors,assurance,signatureVerified:structured && !!policy.signature && !signature.length};
}

function validate(work, now = new Date(), approvedMandate, checkpoint, policy) {
  return inspect(work,now,approvedMandate,checkpoint,policy).errors;
}

if (require.main === module) {
  try {
    const file = {type:'string'};
    const flag = {type:'boolean'};
    const {values,positionals} = parseArgs({allowPositionals:true,options:{
      mandate:file,receipt:file,view:flag,'trust-checkpoint':flag,
      'require-signed':flag,'public-key':file,signature:file
    }});
    if (positionals.length !== 1) throw new Error('Usage: node scripts/validate-work.js work.json [--mandate approved.json] [--receipt checkpoint.json [--trust-checkpoint]] [--require-signed --public-key key.pem --signature receipt.sig] [--view]');
    if (values['trust-checkpoint'] && !values.receipt) throw new Error('--trust-checkpoint requires --receipt');
    const load = path => JSON.parse(fs.readFileSync(path,'utf8'));
    const work = load(positionals[0]);
    const approved = values.mandate === undefined ? undefined : load(values.mandate);
    const checkpoint = values.receipt === undefined ? undefined : load(values.receipt);
    const policy = {
      trustCheckpoint:values['trust-checkpoint'], requireSigned:values['require-signed'],
      publicKey:values['public-key'] === undefined ? undefined : fs.readFileSync(values['public-key']),
      signature:values.signature === undefined ? undefined : fs.readFileSync(values.signature)
    };
    const now = new Date();
    const {structured,errors,assurance,signatureVerified} = inspect(work,now,approved,checkpoint,policy);
    const reassess = structured ? [...affected(work,now),...work.assumptions
      .filter(a => a.status === 'disproved').flatMap(a => a.dependents)] : [];
    if (values.view && structured) console.log(require('./assurance-view')(work,errors,assurance));
    else console.log(JSON.stringify({
      recordChecksPassed: !errors.length, state:structured ? work.state : null, assurance,
      comparedMandate: structured && approved !== undefined,
      comparedReceipt: structured && checkpoint !== undefined,
      signatureVerified,
      errors, reassess:[...new Set(reassess)],
      guidance: structured ? route(work.profile,work.action) : null,
      receipt: !errors.length ? work.receipt : null
    }));
    if (errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
module.exports = validate;
module.exports.inspect = inspect;
