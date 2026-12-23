const Ajv = require('ajv');
const fs = require('fs');
const {isDeepStrictEqual} = require('node:util');
const assess = require('./assess-work');
const valid = new Ajv({allErrors:true, format:'full'}).compile(require('../static/v2/work.schema.json'));

function validate(work, now = new Date(), approvedMandate) {
  if (work?.version === '2.0-draft.1') return ['migration_required'];
  if (!valid(work)) return valid.errors.map(e => e.dataPath + ' ' + e.message);
  const errors = assess(work, now);
  if (approvedMandate !== undefined && !isDeepStrictEqual(work.mandate, approvedMandate)) {
    errors.push('approved_mandate_mismatch');
  }
  for (const exception of work.exceptions || []) {
    if (Date.parse(exception.expiresAt) <= now.getTime()) errors.push('expired_exception');
  }
  return errors;
}

if (require.main === module) {
  try {
    const [file, flag, source, ...extra] = process.argv.slice(2);
    if (!file || (flag !== undefined && (flag !== '--mandate' || !source)) || extra.length) {
      throw new Error('Usage: npm run assess -- work.json [--mandate approved.json]');
    }
    const load = path => JSON.parse(fs.readFileSync(path, 'utf8'));
    const work = load(file);
    const errors = validate(work, new Date(), source ? load(source) : undefined);
    const reassess = Array.isArray(work?.assumptions)
      ? work.assumptions.filter(a => a?.status === 'disproved').flatMap(a => a.dependents || []) : [];
    console.log(JSON.stringify({recordChecksPassed: !errors.length, comparedMandate: !!source,
      errors, reassess: [...new Set(reassess)]}));
    if (errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
module.exports = validate;
