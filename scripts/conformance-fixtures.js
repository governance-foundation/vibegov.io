'use strict';

// Synthetic test data only. Never regenerate an external custodian's evidence during verification.
const {receiptFor} = require('./receipt');
function prepareFixture(work) {
  const sources = [work.mandate,work.handover,work.baseline,...work.evidence]
    .map(record => ({id:record.source,content:structuredClone(record)}));
  for (const control of work.runtime.controls) sources.push({id:control.source,
    content:{environment:work.runtime.environment,control:structuredClone(control)}});
  work.sources = sources;
  work.receipt = receiptFor(work);
  return work;
}
module.exports = prepareFixture;
