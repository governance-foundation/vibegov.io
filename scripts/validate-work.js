'use strict';
const Ajv = require('ajv');
const fs = require('node:fs');
const {isDeepStrictEqual} = require('node:util');
const assess = require('./assess-work');
const {affected, route} = require('./operating-controls');
const valid = new Ajv({allErrors:true, format:'full'}).compile(require('../static/v2/work.schema.json'));

function validate(work, now = new Date(), approvedMandate, checkpoint) {
  if (['2.0-draft.1','2.0-draft.2'].includes(work?.version)) return ['migration_required'];
  if (!valid(work)) return valid.errors.map(e => e.dataPath + ' ' + e.message);
  const errors = assess(work, now, checkpoint);
  if (approvedMandate !== undefined && !isDeepStrictEqual(work.mandate, approvedMandate)) {
    errors.push('approved_mandate_mismatch');
  }
  for (const exception of work.exceptions || []) {
    if (Date.parse(exception.expiresAt) <= now.getTime()) errors.push('expired_exception');
  }
  return [...new Set(errors)];
}

if (require.main === module) {
  try {
    const {values,positionals} = require('node:util').parseArgs({
      allowPositionals:true,options:{mandate:{type:'string'},receipt:{type:'string'},view:{type:'boolean'}}
    });
    if (positionals.length !== 1) throw new Error('Usage: node scripts/validate-work.js work.json [--mandate approved.json] [--receipt checkpoint.json] [--view]');
    const load = path => JSON.parse(fs.readFileSync(path,'utf8'));
    const work = load(positionals[0]);
    const approved = values.mandate === undefined ? undefined : load(values.mandate);
    const checkpoint = values.receipt === undefined ? undefined : load(values.receipt);
    const errors = validate(work,new Date(),approved,checkpoint);
    const structured = valid(work);
    const reassess = structured ? [...affected(work),...work.assumptions
      .filter(a => a.status === 'disproved').flatMap(a => a.dependents)] : [];
    if (values.view && structured) console.log(require('./assurance-view')(work,errors));
    else console.log(JSON.stringify({
      recordChecksPassed: !errors.length, comparedMandate: approved !== undefined,
      comparedReceipt: checkpoint !== undefined, errors, reassess:[...new Set(reassess)],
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
