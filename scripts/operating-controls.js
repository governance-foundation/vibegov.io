'use strict';

const resources = require('./resource-checks');
const controls = require('./control-checks');
const core = require('../static/v2/core.json');

// The caller supplies canonical activity IDs. Free text alone never grants authority.
function route(profile, activity) {
  const categories = Object.entries(core.guidance).filter(([,entry]) => entry.actions.includes(activity));
  return {selected:[profile,...categories.map(([key]) => key)],
    instructions:[core.profiles[profile],...categories.map(([,entry]) => entry.instruction)],
    protections:[...core.protectedObligations]};
}

function affected(work, now = new Date()) {
  const impacted = new Set(work.lessons.filter(l => l.stage === 'retired' || Date.parse(l.validUntil) <= now.getTime()).map(l => l.id));
  for (const edge of work.relationships) {
    if (['disputed','superseded'].includes(edge.basis)) impacted.add(edge.from);
  }
  for (const id of impacted) {
    for (const edge of work.relationships) if (edge.from === id) impacted.add(edge.to);
  }
  return [...impacted];
}

function operatingPolicy(work, now) {
  const {mandate, runtime, context, risk, state, assurance} = work;
  const errors = new Set();
  const active = !['proposed','withdrawn','blocked'].includes(state);
  const verified = ['verified','accepted','effective','closed'].includes(state);
  const required = route(work.profile,work.action);
  if (context.selected.some(id => id !== work.profile && !Object.hasOwn(core.guidance,id))) errors.add('wrong_profile');
  if (context.project !== mandate.project || work.profile !== mandate.profile ||
      required.selected.some(id => !context.selected.includes(id))) errors.add('wrong_profile');
  if (required.protections.some(id => !context.protections.includes(id))) errors.add('protection_removed');
  if (context.overheadMinutes > mandate.maxOverheadMinutes) errors.add('excessive_overhead');
  for (const [key,value] of Object.entries(mandate.limits)) {
    if (work.resources[key] !== value) errors.add('limits_changed');
  }
  const experiment = work.resources.experiment;
  if (experiment && risk === 'high' && ['accepted','effective','closed'].includes(state) &&
      (!experiment.attempts || !experiment.results.length)) errors.add('experiment_empty');
  if (experiment && (experiment.approvedEvaluator !== mandate.evaluator ||
      !mandate.constraints.length || mandate.constraints.some(id => !experiment.protectedConstraints.includes(id)))) {
    errors.add('evaluation_changed');
  }
  if (active) {
    if (state === 'authorised' && runtime.events.some(e => e.phase === 'execute')) errors.add('premature_execution');
    if (state === 'closed' && (work.resources.pending || work.resources.workers.some(w => w.active || w.pending))) {
      errors.add('unsettled_resources');
    }
    if (risk === 'high' && !runtime.captureRequired) errors.add('capture_failed');
    for (const error of [...resources(work.resources,now),...controls(runtime,state !== 'authorised')]) errors.add(error);
    if (mandate.controls.some(id => !runtime.required.includes(id))) errors.add('capability_missing');
    if (state !== 'authorised' && !runtime.events.some(e => e.operation === work.id && e.phase === 'execute' && e.outcome === 'pass')) {
      errors.add('execution_unobserved');
    }
    const preventative = new Set(runtime.controls.filter(c => c.status === 'verified' &&
      c.mode === 'preventative' && c.demonstrated === 'preventative').map(c => c.id));
    let previous = -Infinity;
    for (const event of runtime.events) {
      if (risk === 'high' && event.outcome === 'pass' && ['authorise','execute'].includes(event.phase) &&
          !preventative.has(event.control)) errors.add('prevention_required');
      const time = Date.parse(event.at);
      if (!Number.isFinite(time) || time < previous || time > now.getTime()) errors.add('invalid_event_time');
      previous = time;
    }
  }
  if (risk === 'high' && assurance.decision === 'accept' &&
      !assurance.rounds.some(r => r.evidenceIds.some(id => assurance.evidenceIds.includes(id)))) {
    errors.add('review_record_missing');
  }
  if (verified) {
    for (const item of work.evidence.filter(e => assurance.evidenceIds.includes(e.id))) {
      if (item.classification !== 'observed') errors.add('indirect_evidence');
      if (!(Date.parse(item.validUntil) > now.getTime())) errors.add('stale_observation');
    }
  }
  for (const lesson of work.lessons.filter(l => l.applied)) {
    if (lesson.project !== context.project && !['shared','policy'].includes(lesson.stage)) errors.add('foreign_lesson');
    if (['shared','policy'].includes(lesson.stage) &&
        (!mandate.approvedLessons.includes(lesson.id) || lesson.approval !== mandate.source)) errors.add('promotion_unauthorised');
    if (lesson.stage === 'candidate' || lesson.stage === 'retired' ||
        !(Date.parse(lesson.validUntil) > now.getTime())) errors.add('lesson_invalid');
  }
  if (work.relationships.some(r => r.reliedOn && !['observed','verified'].includes(r.basis))) {
    errors.add('unverified_relationship');
  }
  const invalidated = new Set(affected(work,now));
  if (invalidated.has(work.id) || assurance.evidenceIds.some(id => invalidated.has(id))) {
    errors.add('dependency_invalidated');
  }
  return [...errors];
}
// Preserve the combined checks for callers outside the milestone reporter.
function operatingChecks(work, now, checkpoint) {
  return [...new Set([...operatingPolicy(work,now), ...require('./receipt').checkSources(work,checkpoint)])];
}
module.exports = {operatingChecks,operatingPolicy,route,affected};
