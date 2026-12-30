'use strict';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = value => String(value).replace(/[&<>"']/g, ch => entities[ch]);
const fields = entries => '<dl>' + Object.entries(entries).map(([key, value]) =>
  `<dt>${escape(key)}</dt><dd>${escape(value)}</dd>`).join('') + '</dl>';
const list = (items, renderItem) => items.length
  ? '<ul>' + items.map(item => `<li>${renderItem(item)}</li>`).join('') + '</ul>'
  : '<p>None recorded</p>';

// D3-05. The caller supplies a schema-validated snapshot and its assessment.
module.exports = function render(work, errors, milestones) {
  const { resources, runtime, mandate, assurance, receipt } = work;
  const total = key => resources.workers.reduce((sum, worker) => sum + worker[key], resources[key]);
  const spent = total('spent');
  const pending = total('pending');
  const amount = value => `${value} ${resources.unit}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>VibeGov assurance · ${escape(work.id)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f1f6f6;color:#183347;font:1rem/1.55 system-ui,sans-serif}
main{max-width:76rem;margin:auto;padding:clamp(1rem,4vw,3rem);overflow-wrap:anywhere}
h1,h2,p,ul,dl{margin:0}h1{line-height:1.2;margin:.5rem 0 1rem}h2{font-size:1.2rem}
header,section{padding:1.25rem;border-radius:.65rem;background:white;border:1px solid #ccdbdf}
header{border-left:.4rem solid currentColor;margin-bottom:1rem}
header p{color:#183347;margin-top:.5rem}.ok{color:#046456}.fail{color:#972e24}
article{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,25rem),1fr))}
dt{font-size:.85rem;color:#405e70;font-weight:600;margin-top:.6rem}dd{margin:0}
ul{padding-left:1.2rem}li{margin-top:.65rem}li+li{border-top:1px solid #ccdbdf;padding-top:.65rem}
li dl{display:grid;grid-template-columns:6rem 1fr;gap:.25rem}li dt{margin:0}
code{font-size:.9rem}section:last-child{grid-column:1/-1}
@media print{body{background:white}article{display:block}section,li{break-inside:avoid}}
</style>
</head>
<body>
<main>
<strong>VibeGov · ${escape(work.version)}</strong>
<h1>Assurance record · ${escape(work.id)}</h1>
<header class="${errors.length ? 'fail' : 'ok'}">
<h2>Record checks ${errors.length ? 'failed' : 'passed'}</h2>
${errors.length ? list(errors, error => `<code>${escape(error)}</code>`) : ''}
<p>Verify source identity, actual permissions and observed effects independently. The verdict below comes from the supplied record.</p>
</header>
${milestones ? '<section><h2>Assurance milestones</h2>' + fields(Object.fromEntries(
  Object.entries(milestones).map(([key,value]) => [key,value.status+' · '+value.basis])
)) + '</section>' : ''}
<article aria-label="Work and verification">
<section><h2>1. Intent</h2>
${fields({Objective:work.intent, Subject:work.subject, Criterion:work.criterion, Risk:work.risk})}</section>
<section><h2>2. Authority</h2>
${fields({Principal:mandate.principal, Owner:work.owner, Actor:work.actor, Action:work.action, Source:mandate.source})}</section>
<section><h2>3. Evidence</h2>
${list(work.evidence, e => fields({ID:e.id, Method:e.method, Class:e.classification, Source:e.source, Result:e.result}))}</section>
<section><h2>4. Recorded verdict</h2>
${fields({Reviewer:assurance.reviewer, Decision:assurance.decision, State:work.state})}</section>
<section><h2>Resource use</h2>
<p>Includes parent and worker commitments.</p>
${fields({Spent:amount(spent), Pending:amount(pending), Total:amount(spent+pending), Limit:amount(resources.limit)})}</section>
<section><h2>Controls</h2>
<p>${escape(runtime.environment)}</p>
${list(runtime.controls, c => fields({ID:c.id, Mode:c.mode, Status:c.status, Source:c.source}))}</section>
<section><h2>Relationship map</h2>
${list(work.relationships, r => fields({From:r.from, To:r.to, Basis:r.basis, Source:r.source}))}</section>
<section><h2>Receipt</h2>
${fields({Artifact:receipt.artifact, Journal:receipt.journal})}</section>
</article>
</main>
</body>
</html>\n`;
};
