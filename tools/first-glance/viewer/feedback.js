'use strict';

window.renderFeedback = ({ el, link, heading, para, main, data, references, referenceLink, feedbackEvidence,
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
  const search = el('input', { type: 'search', placeholder: 'Subject, reviewer or comment' });
  const searchLabel = el('label', null, 'Search feedback', search);
  const scopes = new Map([['page', 'Page'], ['section', 'Section'], ['source', 'Component'],
    ['target', 'Design system'], ['family', 'Component family'], ['work', 'Work item']]);
  let selectedDecision = '';
  const decisionViews = [['', 'All feedback'], ['comment', 'Comments'], ['approve', 'Approvals'],
    ['needs-changes', 'Needs changes']].map(([value, name]) => {
    const total = el('strong');
    const control = el('button', { type: 'button', onClick: () => {
      selectedDecision = value;
      render();
    } }, total, el('span', null, name));
    return { control, total, value };
  });
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const warning = el('p', { role: 'alert' }, storageError);
  const reference = el('p');
  const evidenceVisual = el('div');
  const evidence = el('aside', { class: 'feedback-evidence', 'aria-label': 'Review evidence' },
    reference, evidenceVisual);
  const rows = el('tbody');
  const table = el('div', { class: 'table-scroll feedback-table', role: 'region',
    'aria-label': 'Saved feedback', tabindex: 0 }, el('table', null, el('thead', null, el('tr', null,
    ['Subject and location', 'Decision', 'Feedback', 'Reviewer', 'Updated', 'Action']
      .map(name => el('th', { scope: 'col' }, name)))), rows));
  const exportButton = el('button', { type: 'button' }, 'Export feedback JSON');
  const importer = el('input', { type: 'file', accept: '.json,application/json', multiple: true });
  const label = (labelText, control) => el('label', null, labelText, control);
  const cancel = el('button', { type: 'button', onClick: () => editor.close() }, 'Cancel edit');
  const submit = el('button', { type: 'submit', class: 'primary', form: 'feedback-entry-form' }, 'Save feedback');
  const form = el('form', { id: 'feedback-entry-form', class: 'feedback-form' },
    label('Reviewer (optional)', reviewer), label('Subject', subject), label('Decision', decision),
    label('Comment', comment), label('Quote', quote));
  const editorMessage = el('p', { role: 'alert' });
  const editor = modal ? null : el('dialog', { class: 'feedback-dialog feedback-with-evidence', 'aria-labelledby': 'feedback-editor-title' },
    el('header', null, el('h2', { id: 'feedback-editor-title' }, 'Edit feedback')),
    el('div', { class: 'feedback-body' }, el('div', { class: 'feedback-layout' },
      evidence, el('div', { class: 'feedback-fields' }, editorMessage, form))),
    el('footer', { class: 'feedback-dialog-actions' }, submit, cancel));
  let editedId;

  function referenceNode(context, snapshot) {
    if (!context) return 'General review';
    const label = references[context.kind](context.id);
    if (snapshot !== data.snapshot || !label) return 'Unresolved reference · ' + context.id + ' · ' + snapshot;
    return link(referenceLink(context.kind, context.id), label, { 'aria-label': 'Open review item: ' + label });
  }

  function reset() {
    editing = null;
    subject.value = (contextLabel || '').slice(0, 300);
    comment.value = '';
    quote.value = (initialQuote || '').slice(0, 10000);
    decision.value = 'comment';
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
    editedId = entry.id;
    editorMessage.textContent = '';
    reviewer.value = entry.reviewer;
    subject.value = entry.subject;
    decision.value = entry.decision;
    comment.value = entry.comment;
    quote.value = entry.quote;
    reference.replaceChildren(referenceNode(entry.context, entry.snapshot));
    evidenceVisual.replaceChildren(entry.context && entry.snapshot === data.snapshot
      && references[entry.context.kind](entry.context.id) ? feedbackEvidence(entry.context)
      : para('No capture is available for this review reference.'));
    editor.showModal();
    subject.focus();
  }

  function subjectCell(entry) {
    const location = referenceNode(entry.context, entry.snapshot);
    return el('th', { scope: 'row' }, el('small', { class: 'feedback-scope' }, scopes.get(entry.context?.kind) || 'General review'),
      location.textContent === entry.subject ? location
        : [entry.subject, el('div', { class: 'feedback-location' }, location)]);
  }

  function editButton(entry) {
    const namespace = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(namespace, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', 'm15 5 4 4M4 20l4.5-1L20 7.5a2.8 2.8 0 0 0-4-4L4.5 15 4 20Z');
    icon.append(path);
    return el('button', { type: 'button', class: 'feedback-edit', title: 'Edit feedback',
      'data-feedback-edit': entry.id, 'aria-label': 'Edit feedback: ' + entry.subject,
      onClick: () => edit(entry) }, icon);
  }

  function render() {
    exportButton.disabled = entries.length === 0;
    if (modal) return;
    for (const { control, total, value } of decisionViews) {
      total.textContent = value ? entries.filter(entry => entry.decision === value).length : entries.length;
      control.setAttribute('aria-pressed', String(value === selectedDecision));
    }
    const term = search.value.trim().toLocaleLowerCase();
    const visible = entries.filter(entry => {
      const location = entry.context ? references[entry.context.kind](entry.context.id) : '';
      return (!selectedDecision || entry.decision === selectedDecision)
        && [entry.subject, location, entry.reviewer, entry.comment, entry.quote]
          .some(value => value?.toLocaleLowerCase().includes(term));
    }).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    count.textContent = visible.length === entries.length
      ? entries.length + (entries.length === 1 ? ' saved entry' : ' saved entries')
      : visible.length + ' of ' + entries.length + ' saved entries';
    const emptyText = entries.length ? 'No feedback matches these filters.' : 'No saved feedback yet.';
    rows.replaceChildren(...(visible.length ? visible.map(entry => el('tr', null,
      subjectCell(entry),
      el('td', null, el('span', { class: 'feedback-decision ' + entry.decision }, decisions.get(entry.decision))),
      el('td', { class: 'feedback-content' }, entry.comment || '—', entry.quote ? el('blockquote', null, entry.quote) : null),
      el('td', null, entry.reviewer || 'Anonymous'),
      el('td', null, el('time', { datetime: entry.updatedAt }, dateFormat.format(new Date(entry.updatedAt)))),
      el('td', null, editButton(entry))))
      : [el('tr', null, el('td', { colspan: 6, class: 'feedback-empty' }, emptyText,
        entries.length ? null : el('div', null, link('index.html', 'Open Canvas to give feedback'))))]));
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!editing && !originalContext) return;
    if (!subject.value.trim() || (decision.value !== 'approve' && !comment.value.trim())) {
      (modal ? warning : editorMessage).textContent = 'Enter a subject and explain comments or requested changes.';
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
    if (editor) editor.close();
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
    evidenceVisual.replaceChildren(feedbackEvidence(originalContext));
    main.replaceChildren(el('div', { class: 'feedback-layout' },
      evidence, el('div', { class: 'feedback-fields' }, message, warning, form)));
    actions.replaceChildren(submit, exportButton);
    exportButton.hidden = true;
  } else {
    const transfer = el('details', { class: 'feedback-transfer' }, el('summary', null, 'Import / export'),
      el('div', { class: 'actions' }, label('Import feedback JSON', importer), exportButton));
    main.classList.add('feedback-console');
    main.replaceChildren(el('header', { class: 'console-header' }, el('div', null,
      heading(1, 'Feedback Console'), para('Reviews saved in this browser.')), transfer),
      el('div', { class: 'console-decisions', role: 'group', 'aria-label': 'Filter by decision' },
        decisionViews.map(view => view.control)), warning, message,
      el('section', { class: 'console-workspace', 'aria-labelledby': 'feedback-workspace-title' },
        el('div', { class: 'console-toolbar' }, el('div', null,
          el('h2', { id: 'feedback-workspace-title' }, 'Saved feedback'), count), searchLabel), table), editor);
    search.addEventListener('input', render);
    editor.addEventListener('close', () => {
      reset();
      const trigger = [...rows.querySelectorAll('[data-feedback-edit]')].find(button => button.dataset.feedbackEdit === editedId);
      (trigger || search).focus();
    });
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
