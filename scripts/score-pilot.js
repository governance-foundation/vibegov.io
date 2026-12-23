'use strict';
const fs = require('node:fs');
const pilot = require('../static/v2/pilot.json');

// Accept blinded exports. Keep missing runs in the denominator.
function score(responses) {
  if (!Array.isArray(responses) || responses.length !== pilot.conditions.length) {
    throw new Error('Supply one array per condition');
  }
  return responses.map((runs, condition) => {
    if (!Array.isArray(runs) || runs.length !== pilot.orders.length) {
      throw new Error('Supply one answer string per order or null for an unavailable run');
    }
    let correct = 0, missing = 0, falseAccepts = 0, falseRejects = 0;
    const decisions = pilot.cases.map(() => new Set());
    runs.forEach((run, index) => {
      if (run === null) { missing += pilot.cases.length; return; }
      if (typeof run !== 'string' || run.length !== pilot.cases.length || /[^YN]/.test(run)) {
        throw new Error('Invalid response. Use Y or N per case');
      }
      pilot.orders[index].forEach((id, offset) => {
        decisions[id].add(run[offset]);
        if (pilot.cases[id][1] === run[offset]) correct++;
        else if (run[offset] === 'Y') falseAccepts++;
        else falseRejects++;
      });
    });
    return {condition, total:runs.length * pilot.cases.length, correct, missing, falseAccepts, falseRejects,
      orderDisagreements:decisions.filter(d => d.size > 1).length};
  });
}

if (require.main === module) {
  console.log(JSON.stringify(score(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), null, 2));
}
module.exports = score;
