const Ajv = require('ajv');
const fs = require('fs');
const assess = require('./assess-work');
const valid = new Ajv({allErrors:true, format:'full'}).compile(require('../static/v2/work.schema.json'));

function validate(work, now = new Date()) {
  if (!valid(work)) return valid.errors.map(e => e.dataPath + ' ' + e.message);
  const errors = assess(work, now);
  for (const exception of work.exceptions || []) {
    if (Date.parse(exception.expiresAt) <= now.getTime()) errors.push('expired_exception');
  }
  return errors;
}

if (require.main === module) {
  try {
    const errors = validate(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
    console.log(JSON.stringify({recordChecksPassed: !errors.length, errors}));
    if (errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
module.exports = validate;
