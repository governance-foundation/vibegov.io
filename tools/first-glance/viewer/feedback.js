'use strict';

window.renderFeedback = ({ el, link, heading, para, main, data, references, referenceLink,
  modal = false, actions, context: originalContext = null, quote: initialQuote = '', signal }) => {
  const schema = 'first-glance-feedback';
  const storageKey = schema + ':1:' + data.snapshot;
  const decisions = new Map([['comment', 'Comment'], ['approve', 'Approve'], ['needs-changes', 'Needs changes']]);
  const text = (value, max) => typeof value === 'string' && value.length <= max;
  const date = value => text(value, 40) && !Number.isNaN(Date.parse(value));
  const knownKind = kind => Object.hasOwn(references, kind);
  const contextLabel = originalContext ? references[originalContext.kind](originalContext.id) : '';

  const envelope = entries => ({ schema, version: 1, entries });
  function validate(payload) {
    if (payload?.schema !== schema || payload.version !== 1 || !Array.isArray(payload.entries)) {
      throw new Error('Unsupported feedback format.');
    }
    const unique = new Set();
    return payload.entries.map(entry => {
      if (!entry || !text(entry.id, 100) || !entry.id || unique.has(entry.id)
        || !text(entry.snapshot, 100) || !entry.snapshot
        || !text(entry.subject, 300) || !entry.subject.trim() || !text(entry.reviewer, 120)
        || !text(entry.comment, 10000) || !text(entry.quote, 10000)
        || !decisions.has(entry.decision) || (entry.decision !== 'approve' && !entry.comment.trim())
        || !date(entry.createdAt) || !date(entry.updatedAt)
        || (entry.context !== null && (!entry.context || !knownKind(entry.context.kind)
          || !text(entry.context.id, 2000) || !entry.context.id
          || (['page', 'section'].includes(entry.context.kind) &&
            (!text(entry.context.page, 2000) || !entry.context.page
              || (entry.context.kind === 'page' && entry.context.page !== entry.context.id)))))) {
        throw new Error('Invalid feedback entry or duplicate ID.');
      }
      unique.add(entry.id);
      const { id, snapshot, subject, reviewer, decision, comment, quote, createdAt, updatedAt, context } = entry;
      return { id, snapshot, subject, reviewer, decision, comment, quote, createdAt, updatedAt,
        context: context ? { kind: context.kind, id: context.id,
          ...(['page', 'section'].includes(context.kind) ? { page: context.page } : {}) } : null };
    });
  }

  let entries = [];
  let lastSaved = null;
  let storageError;
  let editing = null;
  try {
    lastSaved = localStorage.getItem(storageKey);
    if (lastSaved !== null) {
      try {
        entries = validate(JSON.parse(lastSaved));
      } catch {
        storageError = 'Stored feedback could not be read. Existing storage is preserved. Export new entries before leaving.';
      }
    }
  } catch {
    storageError = 'Browser storage is unavailable. Export before leaving this page.';
  }

  const reviewer = el('input', { maxlength: 120, autocomplete: 'name' });
  const subject = el('input', { maxlength: 300, required: true });
  const decision = el('select', null, [...decisions].map(([value, label]) => el('option', { value }, label)));
  const comment = el('textarea', { rows: 4, maxlength: 10000 });
  const quote = el('textarea', { rows: 3, maxlength: 10000 });
  const message = el('p', { role: 'status' });
  const count = el('p', { role: 'status', class: 'muted' });
  const warning = el('p', { role: 'alert' }, storageError);
  const reference = el('p');
  const rows = el('tbody');
  const table = el('div', { class: 'table-scroll feedback-table', role: 'region',
    'aria-label': 'Saved feedback', tabindex: 0 }, el('table', null, el('thead', null, el('tr', null,
    ['Subject and location', 'Reviewer', 'Decision', 'Comment', 'Quote', 'Action']
      .map(name => el('th', { scope: 'col' }, name)))), rows));
  const empty = para('No saved feedback yet. Use Give Feedback on a page, Section or component in the Canvas.');
  const exportButton = el('button', { type: 'button' }, 'Export feedback JSON');
  const importer = el('input', { type: 'file', accept: '.json,application/json', multiple: true });
  const label = (labelText, control) => el('label', null, labelText, control);
  const cancel = el('button', { type: 'button', hidden: true, onClick: reset }, 'Cancel edit');
  const submit = el('button', { type: 'submit', class: 'primary', form: 'feedback-entry-form' }, 'Save feedback');
  const form = el('form', { id: 'feedback-entry-form', class: modal ? 'feedback-form' : 'panel' },
    modal ? null : heading(2, 'Edit feedback'), reference,
    label('Reviewer (optional)', reviewer), label('Subject', subject), label('Decision', decision),
    label('Comment', comment), label('Quote', quote),
    modal ? null : el('div', { class: 'actions' }, submit, cancel));

  function referenceNode(context, snapshot) {
    if (!context) return 'General review';
    const label = references[context.kind](context.id);
    if (snapshot !== data.snapshot || !label) return 'Unresolved reference · ' + context.id + ' · ' + snapshot;
    return link(referenceLink(context.kind, context.id), label, { 'aria-label': 'Open review item: ' + label });
  }

  function reset() {
    editing = null;
    form.hidden = !modal;
    subject.value = (contextLabel || '').slice(0, 300);
    comment.value = '';
    quote.value = (initialQuote || '').slice(0, 10000);
    decision.value = 'comment';
    cancel.hidden = true;
    reference.replaceChildren(modal ? (originalContext.kind === 'page' ? 'Page · ' : '') + contextLabel : '');
  }

  let inMemory = false;
  function save() {
    try {
      if (storageError) throw new Error(storageError);
      if (localStorage.getItem(storageKey) !== lastSaved) {
        throw new Error('Another tab saved feedback. Export these changes before reloading.');
      }
      const next = JSON.stringify(envelope(entries));
      localStorage.setItem(storageKey, next);
      lastSaved = next;
      inMemory = false;
      warning.textContent = '';
    } catch (error) {
      inMemory = true;
      warning.textContent = error.message + ' This version is in memory.';
    }
  }

  function edit(entry) {
    editing = entry;
    form.hidden = false;
    reviewer.value = entry.reviewer;
    subject.value = entry.subject;
    decision.value = entry.decision;
    comment.value = entry.comment;
    quote.value = entry.quote;
    cancel.hidden = false;
    reference.replaceChildren(referenceNode(entry.context, entry.snapshot));
    subject.focus();
  }

  function render() {
    exportButton.disabled = entries.length === 0;
    if (modal) return;
    count.textContent = entries.length + (entries.length === 1 ? ' saved entry' : ' saved entries');
    table.hidden = !entries.length;
    empty.hidden = !!entries.length;
    const latest = [...entries].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    rows.replaceChildren(...latest.map(entry => el('tr', null,
      el('th', { scope: 'row' }, entry.subject, el('div', { class: 'muted' }, referenceNode(entry.context, entry.snapshot))),
      el('td', null, entry.reviewer || 'Anonymous'), el('td', null, decisions.get(entry.decision)),
      el('td', null, entry.comment), el('td', null, entry.quote),
      el('td', null, el('button', { type: 'button', onClick: () => edit(entry) }, 'Edit')))));
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!editing && !originalContext) return;
    if (!subject.value.trim() || (decision.value !== 'approve' && !comment.value.trim())) {
      warning.textContent = 'Enter a subject and explain comments or requested changes.';
      return;
    }
    const now = new Date().toISOString();
    const id = editing?.id || crypto.randomUUID();
    const next = {
      id, snapshot: editing?.snapshot || data.snapshot, subject: subject.value.trim(), reviewer: reviewer.value.trim(),
      decision: decision.value, comment: comment.value.trim(), quote: quote.value, createdAt: editing?.createdAt || now,
      updatedAt: now, context: editing ? editing.context : originalContext,
    };
    entries = editing ? entries.map(entry => entry.id === id ? next : entry) : [...entries, next];
    save();
    reset();
    if (modal) quote.value = '';
    render();
    message.textContent = inMemory ? 'Feedback recorded for export.' : 'Feedback saved in this browser.';
  });

  exportButton.addEventListener('click', () => {
    const output = JSON.stringify(envelope(entries), null, 2);
    const url = URL.createObjectURL(new Blob([output], { type: 'application/json' }));
    const download = link(url, 'Download feedback', { download: 'first-glance-feedback-' + data.snapshot + '.json' });
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    inMemory = false;
    message.textContent = 'Feedback JSON download requested.';
  });

  importer.addEventListener('change', async () => {
    try {
      const files = [...importer.files];
      if (!files.length) return;
      if (files.some(file => file.size > 10_000_000)) throw new Error('Each feedback file must be under 10 MB.');
      const incoming = (await Promise.all(files.map(async file => validate(JSON.parse(await file.text()))))).flat();
      const combined = new Map(entries.map(entry => [entry.id, entry]));
      for (const entry of incoming) {
        if (combined.has(entry.id) && JSON.stringify(combined.get(entry.id)) !== JSON.stringify(entry)) {
          throw new Error('Conflicting versions of one entry. Existing feedback was preserved.');
        }
        combined.set(entry.id, entry);
      }
      entries = [...combined.values()];
      save();
      render();
      message.textContent = entries.length + ' entries after import.'
        + (incoming.some(entry => entry.snapshot !== data.snapshot) ? ' Some references belong to another snapshot.' : '');
    } catch (error) {
      warning.textContent = 'Import failed: ' + error.message;
    } finally {
      importer.value = '';
    }
  });

  window.addEventListener('beforeunload', event => {
    if (!inMemory) return;
    event.preventDefault();
    event.returnValue = '';
  }, { signal });
  if (modal) {
    main.replaceChildren(message, warning, form);
    actions.replaceChildren(submit, exportButton);
    exportButton.hidden = true;
  } else {
    main.replaceChildren(heading(1, 'Feedback'), para('Feedback is saved in this browser for this review.'),
      warning, message, form, heading(2, 'Saved feedback'), count, empty, table,
      el('div', { class: 'actions feedback-transfer' }, exportButton, label('Import feedback JSON', importer)));
    window.addEventListener('storage', event => {
      if ((event.key !== storageKey && event.key !== null) || editing || inMemory) return;
      try {
        const saved = localStorage.getItem(storageKey);
        entries = saved === null ? [] : validate(JSON.parse(saved));
        lastSaved = saved;
        storageError = undefined;
        warning.textContent = '';
        render();
      } catch {
        storageError = 'Stored feedback could not be read. Existing storage is preserved.';
        warning.textContent = storageError;
      }
    });
  }
  reset();
  render();
  return () => {
    if (!inMemory) return true;
    exportButton.hidden = false;
    exportButton.focus();
    return false;
  };
};
