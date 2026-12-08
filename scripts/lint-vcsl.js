'use strict';
const fs = require('fs');
const fields = ['Actor', 'Condition', 'Requirement', 'Outcome', 'Verification'];
function lint(text, file, seen = new Set()) {
  const findings = [];
  const report = (line, message) => findings.push({file, line, message});
  let active = false, fence = null, record = null;
  const finish = () => {
    if (!record) return;
    for (const field of fields) if (!record.fields.has(field)) report(record.line, `Missing ${field}`);
    record = null;
  };
  text.split(/\r?\n/).forEach((line, index) => {
    const n = index + 1;
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
      return;
    }
    if (fence || /^\s*>/.test(line)) return;
    if (line.trim() === '<!-- vcsl:begin -->') { if (active) report(n, 'Nested block'); finish(); active = true; return; }
    if (line.trim() === '<!-- vcsl:end -->') { if (!active) report(n, 'Unexpected end'); finish(); active = false; return; }
    if (!active || !line.trim()) return;
    if (/^## /.test(line)) {
      finish();
      const id = line.slice(3).trim();
      if (!/^REQ-[A-Z0-9]+(?:-[A-Z0-9]+)*-\d{3,}$/.test(id)) report(n, 'Malformed requirement ID');
      if (seen.has(id)) report(n, `Duplicate ID ${id}`);
      seen.add(id); record = {line:n, fields:new Set()}; return;
    }
    const match = line.match(/^([A-Za-z]+):\s*(.+)$/);
    if (!record || !match || !fields.includes(match[1])) { report(n, 'Unexpected record content'); return; }
    const [, field, value] = match;
    if (record.fields.has(field)) report(n, `Duplicate ${field}`);
    record.fields.add(field);
    if (field === 'Requirement') {
      const keywords = value.match(/\b(?:MUST NOT|SHOULD NOT|MUST|SHOULD|MAY)\b/g) || [];
      if (keywords.length !== 1) report(n, 'Expected exactly one uppercase normative keyword');
      if (value.trim().split(/\s+/).length > 20) report(n, 'Requirement exceeds advisory 20-word target');
    }
  });
  finish();
  if (active) report(text.split(/\r?\n/).length, 'Unclosed block');
  return findings;
}
if (require.main === module) {
  const seen = new Set();
  const files = process.argv.slice(2);
  if (!files.length) { console.error('Usage: node scripts/lint-vcsl.js FILE ...'); process.exitCode = 2; }
  else {
    try {
      const findings = files.flatMap(file => lint(fs.readFileSync(file, 'utf8'), file, seen));
      for (const f of findings) console.log(`${f.file}:${f.line}: ${f.message}`);
      console.log(`${findings.length} advisory VCSL finding(s)`);
    } catch (error) { console.error(error.message); process.exitCode = 2; }
  }
}
module.exports = {lint};
