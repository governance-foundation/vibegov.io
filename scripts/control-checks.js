'use strict';

// D3-02. Assess the declared controls and ordered event journal for one environment.
module.exports = function check(runtime, executionExpected = true) {
  const errors = new Set();
  const controls = new Map();
  const sameEnvironment = runtime.environment === runtime.verifiedEnvironment;
  if (!sameEnvironment) errors.add('environment_changed');

  for (const control of runtime.controls) {
    if (controls.has(control.id)) errors.add('duplicate_control_id');
    controls.set(control.id, control);
    const matches = control.mode === control.demonstrated;
    if (!matches) errors.add('control_overclaimed');
    if (control.replaced && (!control.equivalent || control.status !== 'verified' ||
        !matches || !sameEnvironment)) errors.add('substitution_unverified');
  }
  for (const id of runtime.required) {
    const control = controls.get(id);
    if (!control || ['unavailable', 'restricted'].includes(control.status)) {
      errors.add('capability_missing');
    } else if (control.status !== 'verified') {
      errors.add('capability_unverified');
    }
  }
  const prevention = runtime.controls.some(control => control.status === 'verified' &&
    control.mode === 'preventative' && control.demonstrated === 'preventative' &&
    (!control.replaced || control.equivalent));
  if (runtime.isolationClaimed && !(runtime.containmentVerified && prevention && sameEnvironment)) {
    errors.add('isolation_unproven');
  }

  // Interleaved operations have separate grants and outstanding effects.
  const ids = new Set();
  const operations = new Map();
  if (executionExpected && runtime.captureRequired && !runtime.events.length) errors.add('capture_failed');
  for (const event of runtime.events) {
    if (ids.has(event.id)) errors.add('duplicate_event_id');
    ids.add(event.id);
    const control = controls.get(event.control);
    if (!control) errors.add('missing_control_reference');
    else if (control.status !== 'verified') errors.add('capability_unverified');
    const state = operations.get(event.operation) || { authorised: false, pending: false,
      observed: false, failed: false };
    const passed = event.outcome === 'pass';
    if (!passed) state.failed = true;
    switch (event.phase) {
      case 'authorise':
        state.authorised = passed;
        break;
      case 'execute':
        if (!state.authorised || state.pending) errors.add('operation_unreconciled');
        state.authorised = false;
        state.pending = true;
        state.observed = false;
        break;
      case 'observe':
        if (runtime.captureRequired && (!passed || !state.pending)) errors.add('capture_failed');
        if (state.pending && passed) state.observed = true;
        break;
      case 'reconcile':
        if (passed) {
          if (runtime.captureRequired && state.pending && !state.observed) errors.add('capture_failed');
          state.pending = false;
          state.failed = false;
          state.authorised = false;
        }
        break;
    }
    operations.set(event.operation, state);
  }
  for (const state of operations.values()) {
    if (state.pending || state.failed) errors.add('operation_unreconciled');
    if (runtime.captureRequired && !state.observed) errors.add('capture_failed');
  }
  return [...errors];
};
