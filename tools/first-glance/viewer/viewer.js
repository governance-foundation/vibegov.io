'use strict';

(() => {
  const data = window.FIRST_GLANCE;
  const main = document.querySelector('main');
  if (!data) {
    main.textContent = 'Review data is unavailable. Regenerate the bundle and keep its files together.';
    return;
  }

  function initThemeToggle() {
    const updateButtons = () => {
      document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
        const isActive = btn.dataset.themeToggle === document.documentElement.getAttribute('data-theme');
        btn.setAttribute('aria-pressed', String(isActive));
      });
    };

    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const theme = btn.dataset.themeToggle;
        document.documentElement.setAttribute('data-theme', theme);
        document.documentElement.style.colorScheme = theme;
        try { localStorage.setItem('first-glance-theme', theme); } catch (e) { /* ignore */ }
        updateButtons();
      });
    });

    updateButtons();
  }

  initThemeToggle();
  document.querySelector('#site-title').textContent = data.site;
  const byId = items => new Map(items.map(item => [item.id, item]));
  const pages = byId(data.pages);
  const targets = byId(data.target);
  const work = byId(data.plan);
  const source = new Map();
  const sections = new Map();
  const children = new Map();
  data.pages.forEach(page => {
    source.set(page.id, { page, name: page.title });
    page.sections.forEach(section => {
      sections.set(section.id, section);
      source.set(section.id, { page, section, name: section.title });
    });
    const instances = byId(page.instances);
    page.instances.forEach(instance => {
      let ancestor = instance.parent;
      while (instances.has(ancestor)) ancestor = instances.get(ancestor).parent;
      source.set(instance.id, { page, section: sections.get(ancestor), instance, name: instance.type });
      if (!children.has(instance.parent)) children.set(instance.parent, []);
      children.get(instance.parent).push(instance);
    });
  });

  function el(tag, attrs, ...content) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (key === 'onClick') node.addEventListener('click', value);
      else if (value !== undefined && value !== null) node.setAttribute(key, String(value));
    });
    content.flat(Infinity).filter(value => value !== undefined && value !== null)
      .forEach(value => node.append(value instanceof Node ? value : document.createTextNode(String(value))));
    return node;
  }

  const link = (href, text, attrs) => el('a', { href, ...attrs }, text);
  const panel = (...contents) => el('section', { class: 'panel' }, contents);
  const heading = (level, text) => el('h' + level, null, text);
  const para = text => el('p', null, text);
  const list = items => el('ul', null, items.map(item => el('li', null, item)));
  const params = () => new URLSearchParams(location.hash.slice(1));
  const route = (file, query) => file + '#' + new URLSearchParams(query);
  const capturePath = (page, viewport) => data.captures[page.id]?.[viewport];
  const status = text => el('span', { class: 'badge' + (text === 'Blocked' ? ' blocked' : '') }, text);
  function detailDialog(name, returnFocus, baseHash = () => '') {
    const title = el('h2', { id: 'detail-title' });
    const body = el('div', { class: 'feedback-body detail-body' });
    const close = el('button', { type: 'button', onClick: () => dialog.close() }, 'Close ' + name);
    const dialog = el('dialog', { class: 'feedback-dialog detail-dialog', 'aria-labelledby': 'detail-title' },
      el('header', null, title, close), body);
    main.after(dialog);
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      history.replaceState(null, '', location.pathname + location.search + baseHash());
      returnFocus()?.focus();
    });
    return {
      hide() { if (dialog.open) dialog.close(); },
      show(name, ...content) {
        const wasOpen = dialog.open;
        const replacedFocus = body.contains(document.activeElement);
        title.textContent = name;
        body.replaceChildren(el('div', null, content));
        if (!wasOpen) dialog.showModal();
        if (!wasOpen || replacedFocus) close.focus();
      },
    };
  }
  const groups = (items, key) => {
    const result = new Map();
    items.forEach(item => {
      const value = key(item);
      if (!result.has(value)) result.set(value, []);
      result.get(value).push(item);
    });
    return result;
  };

  function canvasLink(id) {
    const item = source.get(id);
    const query = { page: item.page.id };
    if (item.section) query.section = item.section.id;
    if (item.instance) query.component = id;
    return route('index.html', query);
  }

  const catalogLink = (kind, id) => kind === 'target' && targets.get(id)?.kind === 'template'
    ? 'design-system.html#target-' + id : route('catalog.html', { [kind]: id });
  const planLink = id => route('build-plan.html', { work: id });
  const referenceLink = (kind, id) => ({
    page: canvasLink, section: canvasLink, source: canvasLink, target: value => catalogLink('target', value),
    family: value => catalogLink('family', value), work: planLink,
  })[kind](id);

  function dashboard() {
    const pagesWithCaptures = data.pages.filter(page => data.viewports.every(viewport => capturePath(page, viewport.id)));
    const all = [...source.values()].filter(item => item.instance);
    const gapCount = Object.values(data.decisions).reduce((sum, decision) => sum + decision.gaps.length, 0);
    const totals = {
      'Source pages': pages.size, 'Fully captured pages': pagesWithCaptures.length,
      'Pages missing a view': pages.size - pagesWithCaptures.length,
      'Captured views': Object.values(data.captures).reduce((sum, views) => sum + Object.keys(views).length, 0),
      'Source component families': new Set(all.map(item => item.instance.type)).size,
      'Source component instances': all.length, 'Mapping gaps': gapCount,
      'Shared changes': data.plan.filter(item => item.kind === 'change').length,
    };
    const card = (title, description, url, action) => el('article', { class: 'card' },
      heading(2, title), para(description), link(url, action, { class: 'button primary' }));
    main.replaceChildren(heading(1, 'Review dashboard'),
      para('Source ' + data.sourceRevision + ' · Target ' + data.targetRevision + ' · Snapshot ' + data.snapshot),
      el('dl', { class: 'metrics', 'aria-label': 'Review counts' },
        Object.entries(totals).map(([label, value]) => el('div', null, el('dt', null, label), el('dd', null, value)))),
      el('div', { class: 'grid dashboard-actions' },
        card('First Glance Canvas', 'Inspect source evidence and composition across viewports.', 'index.html', 'Open Canvas'),
        card('Component Catalog', 'Compare occurrences, target capabilities and recorded gaps.', 'catalog.html', 'Open Catalog'),
        card('Build Plan', 'Inspect shared changes and the page assemblies they enable.', 'build-plan.html', 'Open Build Plan'),
        card('Feedback Console', 'Find saved reviews and jump to their exact locations.', 'feedback.html', 'Open Feedback Console')),
      heading(2, 'Review workflow'),
      el('ol', null, [
        'Check route scope, capture coverage, and representative experiences.',
        'Inspect logical Sections and nested source components in the Canvas.',
        'Compare source variations and target mappings in the Catalog.',
        'Review shared changes and page prerequisites in the Build Plan.',
        'Export reviewed decisions with their snapshot references.',
      ].map(step => el('li', null, step))),
      para('Capture counts describe source evidence. Delivery and visual approval have separate verification.'));
  }

  function decisionDetails(id) {
    const decision = data.decisions[id];
    return [
      status(decision.disposition), para(decision.reason),
      decision.reviewedBy ? para('Reviewed by ' + decision.reviewedBy) : null,
      decision.targets.length ? list(decision.targets.map(ref => link(catalogLink('target', ref.id),
        targets.get(ref.id).name + (ref.variant ? ' · ' + ref.variant : '')))) : para('No target recorded.'),
      decision.gaps.length ? [heading(4, 'Mapping gaps'), list(decision.gaps.map(gap => gap.kind + ' · ' + gap.description))] : null,
      decision.transforms.length ? [heading(4, 'Transformations'), list(decision.transforms.map(t => t.source + ' → ' + t.target + ' · ' + t.rule))] : null,
      decision.changeIds.length ? [heading(4, 'Shared work'), list(decision.changeIds.map(id => {
        const item = work.get('change-' + id);
        return link(planLink(item.id), item.title);
      }))] : null,
    ];
  }

  function sectionGeometry(page, section, capture) {
    const rects = new Map(capture.rectangles.map(rect => [rect.sourceId, rect]));
    if (rects.has(section.id)) {
      const { y, height } = rects.get(section.id);
      return { x: 0, y, width: capture.width, height, partial: false };
    }
    const roots = children.get(section.id) || [];
    const measured = roots.map(item => rects.get(item.id)).filter(Boolean);
    if (!measured.length) return null;
    const y = Math.min(...measured.map(rect => rect.y));
    return { x: 0, y, width: capture.width,
      height: Math.max(...measured.map(rect => rect.y + rect.height)) - y, partial: measured.length < roots.length };
  }

  function orderedSections(page) {
    for (const viewport of data.viewports) {
      const capture = page.captures.find(entry => entry.viewportId === viewport.id);
      if (capture.status !== 'captured') continue;
      const geometry = new Map(page.sections.filter(section => section.zone === 'body')
        .map(section => [section.id, sectionGeometry(page, section, capture)]));
      if (![...geometry.values()].some(Boolean)) continue;
      const coordinate = section => geometry.get(section.id)?.y ?? Infinity;
      return [...page.sections].sort((a, b) => coordinate(a) - coordinate(b));
    }
    return page.sections;
  }

  function feedbackDialog() {
    let canCloseFeedback = () => true;
    const closeFeedback = el('button', {
      type: 'button', onClick: () => { if (canCloseFeedback()) dialog.close(); },
    }, 'Close feedback');
    const feedbackBody = el('div', { class: 'feedback-body' });
    const feedbackActions = el('footer', { class: 'feedback-dialog-actions' });
    const dialog = el('dialog', { class: 'feedback-dialog feedback-with-evidence', 'aria-labelledby': 'feedback-dialog-title' },
      el('header', null, el('h2', { id: 'feedback-dialog-title' }, 'Give Feedback'), closeFeedback), feedbackBody, feedbackActions);
    main.after(dialog);
    let opener;
    let feedbackEvents;
    dialog.addEventListener('cancel', event => { if (!canCloseFeedback()) event.preventDefault(); });
    dialog.addEventListener('close', () => {
      feedbackEvents?.abort();
      opener?.focus();
    });
    return context => {
      let selectedText = '';
      const trigger = el('button', { type: 'button', class: 'primary', onClick: event => {
        opener = trigger;
        feedbackEvents = new AbortController();
        const quote = event.detail ? selectedText : getSelection()?.toString();
        canCloseFeedback = window.renderFeedback(feedbackOptions(feedbackBody, {
          modal: true, actions: feedbackActions, context, quote, signal: feedbackEvents.signal,
        }));
        dialog.showModal();
        feedbackBody.querySelector('textarea')?.focus();
      } }, 'Give Feedback');
      trigger.addEventListener('pointerdown', () => { selectedText = getSelection()?.toString() || ''; });
      return trigger;
    };
  }

  function canvas() {
    main.classList.add('workspace');
    const scroll = el('section', { class: 'viewport-scroll', 'aria-label': 'Responsive evidence', tabindex: 0 });
    const frames = el('div', { class: 'frames' });
    scroll.append(frames);
    const navigation = el('nav', { class: 'page-list', 'aria-label': 'Source pages' });
    const details = el('aside', { class: 'inspector', 'aria-label': 'Inspector' });
    const zoom = el('output', { 'aria-live': 'polite' });
    const button = (text, action, label) => el('button', { type: 'button', onClick: action, 'aria-label': label }, text);
    const giveFeedback = feedbackDialog();
    let current;
    let scale = 0.3;
    function setZoom(value) {
      scale = Math.min(1.5, Math.max(.08, value));
      zoom.textContent = Math.round(scale * 100) + '%';
      frames.style.setProperty('--zoom', scale);
    }
    function fit() {
      const widths = [...frames.children].map(frame => Number(frame.dataset.width));
      const available = scroll.clientWidth - (widths.length - 1) * 12 - 26;
      setZoom(available / widths.reduce((sum, w) => sum + w, 0));
    }
    const toggle = (text, className) => {
      const input = el('input', { type: 'checkbox', checked: true });
      input.addEventListener('change', () => frames.classList.toggle(className, !input.checked));
      return el('label', null, input, ' ', text);
    };
    main.replaceChildren(el('div', { class: 'toolbar' }, heading(1, 'First Glance Canvas'),
      button('−', () => setZoom(scale / 1.25), 'Zoom out'), zoom,
      button('+', () => setZoom(scale * 1.25), 'Zoom in'), button('Fit', fit),
      toggle('Labels', 'hide-labels'), toggle('Shared chrome', 'hide-chrome')),
    el('div', { class: 'canvas-grid' }, navigation, scroll, details));
    let pageNumber = 0;
    groups(data.pages, page => page.cohort || page.publication).forEach((members, label) => {
      const first = pageNumber + 1;
      const rows = members.map(page => {
        pageNumber += 1;
        return el('li', { class: pageNumber % 2 === 0 ? 'page-list-alternate' : undefined },
          link(canvasLink(page.id), [
            el('span', { class: 'page-list-number', 'aria-hidden': 'true' }, pageNumber),
            el('span', { class: 'page-list-label' }, el('span', { class: 'page-list-title' }, page.title),
              el('small', null, page.path)),
          ], { 'data-page': page.id }));
      });
      navigation.append(heading(3, label + ' · ' + members.length), el('ol', { start: first }, rows));
    });

    function update() {
      const query = params();
      const page = pages.get(query.get('page')) || data.pages[0];
      const asked = query.get('component') || query.get('section') || page.id;
      const id = source.get(asked)?.page === page ? asked : page.id;
      const selected = source.get(id);
      const ordered = orderedSections(page);
      const labels = new Map();
      let number = 0;
      ordered.forEach(section => labels.set(section.id, section.zone === 'body' ? 'Section ' + ++number : section.title));
      if (current !== page) {
        current = page;
        const all = data.viewports.map(viewport => {
          const capture = page.captures.find(value => value.viewportId === viewport.id);
          const width = capture.width || viewport.width;
          const frame = el('figure', { class: 'frame', 'data-width': width }, el('figcaption', null, viewport.id + ' · ' + viewport.width + ' × ' + viewport.height));
          frame.style.setProperty('--capture-width', width);
          if (capture.status !== 'captured') {
            frame.append(status(capture.status), para(capture.reason));
            return frame;
          }
          const image = el('img', { src: capturePath(page, viewport.id), width, height: capture.height,
            alt: page.title + ' at ' + viewport.id + ' width' });
          const shot = el('div', { class: 'shot' }, image);
          let measured = 0;
          ordered.forEach(section => {
            const rect = sectionGeometry(page, section, capture);
            if (!rect) return;
            if (section.zone === 'body') measured += 1;
            const label = labels.get(section.id) + (rect.partial ? ' · partial bounds' : '');
            const region = link(canvasLink(section.id), el('span', null, label), {
              class: 'region' + (rect.partial ? ' partial' : '') + (section.zone === 'chrome' ? ' chrome' : ''),
              'data-section': section.id, 'aria-label': section.zone === 'body' ? label + ': ' + section.title : label,
            });
            Object.assign(region.style, { left: 100 * rect.x / width + '%', top: 100 * rect.y / capture.height + '%',
              width: 100 * rect.width / width + '%', height: 100 * rect.height / capture.height + '%' });
            shot.append(region);
          });
          frame.append(shot, el('small', null, measured + '/' + ordered.filter(s => s.zone === 'body').length + ' Sections measured'));
          return frame;
        });
        frames.replaceChildren(...all);
        navigation.querySelectorAll('a').forEach(anchor => {
          if (anchor.dataset.page === page.id) anchor.setAttribute('aria-current', 'page');
          else anchor.removeAttribute('aria-current');
        });
        scroll.scrollTo(0, 0);
        fit();
      }
      frames.querySelectorAll('.region').forEach(region => {
        if (region.dataset.section === selected.section?.id) region.setAttribute('aria-current', 'true');
        else region.removeAttribute('aria-current');
      });
      const tree = sid => el('ul', { class: 'tree' }, (children.get(sid) || []).map(instance => el('li', null,
        link(canvasLink(instance.id), instance.type, { 'aria-current': instance.id === id ? 'true' : undefined }),
        children.has(instance.id) ? tree(instance.id) : null)));
      const evidence = selected.instance?.evidence || page.evidence;
      const section = selected.section;
      const hadFocus = details.contains(document.activeElement);
      const title = el('h2', { tabindex: -1 }, selected.instance ? selected.name
        : section?.zone === 'body' ? labels.get(id) + ' · ' + section.title : section?.title || page.title);
      const global = ordered.filter(s => s.zone === 'chrome');
      const context = selected.instance ? { kind: 'source', id: selected.instance.id }
        : section ? { kind: 'section', id: section.id, page: page.id }
        : { kind: 'page', id: page.id, page: page.id };
      const related = section?.reuseKey ? [...source.values()].filter(item => !item.instance
        && item.section?.id !== section.id && item.section?.reuseKey === section.reuseKey) : [];
      details.replaceChildren(el('div', null,
        el('div', { class: 'inspector-head' }, title, giveFeedback(context)),
        el('p', { class: 'muted' }, link(canvasLink(page.id), 'Page overview'), ' · ', page.publication),
        global.length ? el('nav', { class: 'global-sections', 'aria-label': 'Global Sections' },
          heading(3, 'Global'), list(global.map(s => link(canvasLink(s.id), s.title,
            { 'aria-current': section?.id === s.id ? 'true' : undefined })))) : null,
        selected.instance ? [para(selected.instance.description),
          link(catalogLink('family', selected.instance.type), 'Open in Component Catalog'),
          para(link(canvasLink(section.id), 'Back to ' + labels.get(section.id)))] : null,
        section && !selected.instance ? [heading(3, 'Section components'), tree(section.id)] : null,
        related.length ? [heading(3, 'Other uses of this Section'),
          list(related.map(item => link(canvasLink(item.section.id), item.page.title + ' · ' + item.section.title)))] : null,
        id === page.id ? [heading(3, 'Page Sections'), list(ordered.filter(s => s.zone === 'body')
          .map(s => link(canvasLink(s.id), labels.get(s.id) + ' · ' + s.title)))] : null,
        heading(3, 'Mapping'), decisionDetails(id),
        heading(3, 'Capture evidence'), list(page.captures.map(c => c.viewportId + ' · ' +
          (c.status === 'captured' ? c.capturedFrom + ' · ' + c.finalUrl : c.status + ' · ' + c.reason))),
        list(evidence.map(e => e.kind + ' · ' + e.reference + ' · ' + e.note)),
        page.dependencies.length ? [heading(3, 'Source dependencies'), list(page.dependencies)] : null,
        work.has('page-' + page.id) ? para(link(planLink('page-' + page.id), 'Open page assembly')) : null));
      details.scrollTop = 0;
      if (hadFocus) title.focus({ preventScroll: true });
    }
    addEventListener('hashchange', update);
    update();
  }

  function cropEvidence(item, viewport) {
    const { instance, page } = item;
    const capture = page.captures.find(c => c.viewportId === viewport);
    if (capture.status !== 'captured') return null;
    const rect = capture.rectangles.find(r => r.sourceId === instance.id);
    return rect ? { item, viewport, capture, rect } : null;
  }

  function crop({ item: { instance, page }, viewport, capture, rect }) {
    return captureCrop(page, viewport, capture, rect, instance.type + ' at ' + viewport);
  }

  function captureCrop(page, viewport, capture, rect, alternative) {
    const image = el('img', { src: capturePath(page, viewport), loading: 'lazy', alt: alternative });
    Object.assign(image.style, { width: 100 * capture.width / rect.width + '%', left: -100 * rect.x / rect.width + '%',
      top: -100 * rect.y / rect.height + '%' });
    const view = el('div', { class: 'crop' }, image);
    view.style.setProperty('--crop-ratio', rect.width + ' / ' + rect.height);
    return view;
  }

  function representativeCrop(items) {
    const publicItems = items.filter(item => item.page.publication === 'public');
    const otherItems = items.filter(item => item.page.publication !== 'public');
    for (const candidates of [publicItems, otherItems]) {
      for (const viewport of data.viewports) {
        for (const item of candidates) {
          const evidence = cropEvidence(item, viewport.id);
          if (evidence) return evidence;
        }
      }
    }
    return null;
  }

  function catalogue() {
    const occurrences = [...source.values()].filter(item => item.instance);
    const families = groups(occurrences, item => item.instance.type);
    const matched = groups(occurrences.flatMap(entity => data.decisions[entity.instance.id].targets.map(ref => ({ entity, ref }))), item => item.ref.id);
    const sourceSections = [...source.values()].filter(item => item.section && !item.instance);
    const sectionFamilies = groups(sourceSections, item => item.section.reuseKey
      ? 'shared-' + item.section.reuseKey : 'section-' + item.section.id);
    const targetSections = groups(sourceSections.flatMap(item => data.decisions[item.section.id].targets
      .map(ref => ({ item, id: ref.id }))), match => match.id);
    const viewNames = { components: 'Components', sections: 'Sections', typography: 'Typography', tokens: 'Tokens' };
    const targetViews = { component: 'components', primitive: 'components', slot: 'sections',
      composition: 'sections', typography: 'typography', token: 'tokens' };
    const usedBy = groups(data.target.flatMap(cap => (cap.dependencies || []).map(id => ({ id, cap }))), ref => ref.id);
    const search = el('input', { type: 'search', placeholder: 'Name, route, variant or gap' });
    const select = options => el('select', null, options.map(([value, label]) => el('option', { value }, label)));
    const type = select([['all', 'All components'], ['family', 'Source site only'], ['target', 'Design system only']]);
    const filter = select([['', 'Any mapping'], ...['reuse', 'compose', 'extend', 'new', 'investigate', 'excluded'].map(v => [v, v])]);
    const viewport = select(data.viewports.map(v => [v.id, v.id]));
    const variant = select([['', 'Any variant'], ...[...new Set(occurrences.map(item => item.instance.variant || 'Default'))].sort().map(v => [v, v])]);
    const theme = select([['', 'Any theme'], ...[...new Set(occurrences.map(item => item.instance.theme || 'Default'))].sort().map(v => [v, v])]);
    const evidenceFilters = el('div', { class: 'filters' }, el('label', null, 'Evidence viewport', viewport),
      el('label', null, 'Source variant', variant), el('label', null, 'Source theme', theme));
    const labels = ['Search', 'Show components', 'Disposition'];
    [search, type, filter].forEach((input, i) => input.setAttribute('aria-label', labels[i]));
    const searchLabel = el('label', null, labels[0], search);
    const componentFilters = [el('label', null, labels[1], type), el('label', null, labels[2], filter)];
    const tabs = el('nav', { class: 'catalog-views actions', 'aria-label': 'Catalog views' },
      Object.entries(viewNames).map(([id, name]) => link(route('catalog.html', { view: id }), name, { 'data-view': id })));
    const results = el('div', { class: 'grid catalog-cards' });
    let activeCard;
    let activeView = 'components';
    const searches = new Map();
    const detail = detailDialog('catalog details', () => [...results.querySelectorAll('button')]
      .find(button => button.dataset.card === activeCard) || tabs.querySelector('[aria-current]'),
    () => '#view=' + activeView);
    const count = el('p', { role: 'status' });
    main.replaceChildren(heading(1, 'Component Catalog'),
      tabs, el('form', { class: 'filters' }, searchLabel, componentFilters),
      count, results);
    main.querySelector('form').addEventListener('submit', event => event.preventDefault());

    const cards = [
      ...[...families].map(([name, instances]) => ({ kind: 'family', id: name, name, instances })),
      ...data.target.filter(target => targetViews[target.kind] === 'components')
        .map(target => ({ kind: 'target', id: target.id, name: target.name, target,
        instances: [...new Set((matched.get(target.id) || []).map(entry => entry.entity))] })),
    ];
    const sectionCards = [
      ...[...sectionFamilies].map(([id, items]) => ({ kind: 'section', id, name: items[0].section.title, items })),
      ...data.target.filter(target => targetViews[target.kind] === 'sections').map(target => ({
        kind: 'target', id: target.id, name: target.name, target,
        items: [...new Set([...(targetSections.get(target.id) || []).map(match => match.item),
          ...(matched.get(target.id) || []).map(match => source.get(match.entity.section.id))])],
      })),
    ];
    const styles = Object.fromEntries(['typography', 'tokens'].map(view => [view,
      data.target.filter(target => targetViews[target.kind] === view).map(target => ({
        kind: 'target', id: target.id, name: target.name, target,
      }))]));
    const cardKey = card => card.kind + ':' + card.id;
    const selectedCard = (items, hash) => items.find(card => hash.get(card.kind) === card.id);
    const cardTitle = card => heading(2, el('button', { type: 'button', 'data-card': cardKey(card),
      onClick: () => { location.hash = new URLSearchParams({ view: activeView, [card.kind]: card.id }).toString(); } }, card.name));
    const designLink = target => para(link('design-system.html#target-' + target.id, 'Open in Design System'));
    const capabilities = ids => list(ids.map(id => link(catalogLink('target', id), targets.get(id).name)));

    function sectionContent(card) {
      const components = new Set(card.items.flatMap(item => item.page.instances
        .filter(instance => source.get(instance.id).section.id === item.section.id).map(instance => instance.type)));
      const typeLabel = card.target ? card.target.kind + ' · ' + card.target.availability
        : card.items[0].section.zone === 'chrome' ? 'Global Section' : 'Page Section';
      return [para(typeLabel), card.target ? para(card.target.description) : null,
        card.target?.allows?.length ? [heading(3, 'Allowed components'), capabilities(card.target.allows)] : null,
        components.size ? [heading(3, 'Source components'), list([...components].map(name =>
          link(catalogLink('family', name), name)))] : null,
        card.items.length ? [heading(3, 'Source Sections'), list(card.items.map(item =>
          link(canvasLink(item.section.id), item.page.title + ' · ' + item.section.title)))]
          : para('No mapped source Section.')];
    }

    function styleContent({ target }) {
      const typeStyle = target.typography;
      let preview;
      if (typeStyle) {
        preview = el('p', { class: 'type-specimen' }, typeStyle.sample || 'The quick brown fox jumps over the lazy dog.');
        Object.assign(preview.style, { fontFamily: typeStyle.family, fontSize: typeStyle.size,
          fontWeight: typeStyle.weight, lineHeight: typeStyle.lineHeight });
      } else if (target.value && CSS.supports('color', target.value)) {
        preview = el('div', { class: 'token-swatch', 'aria-hidden': 'true' });
        preview.style.backgroundColor = target.value;
      } else if (target.value && /^\d+(?:\.\d+)?(?:px|rem|em)$/.test(target.value)) {
        preview = el('div', { class: 'token-length', 'aria-hidden': 'true' });
        preview.style.width = target.value;
      }
      const consumers = (usedBy.get(target.id) || []).map(ref => ref.cap.id);
      return [para(target.description), preview,
        typeStyle ? el('dl', { class: 'spec-values' },
          [['Family', typeStyle.family], ['Size', typeStyle.size], ['Weight', typeStyle.weight], ['Line height', typeStyle.lineHeight]]
            .map(([name, value]) => el('div', null, el('dt', null, name), el('dd', null, value)))) : null,
        target.value ? para(el('code', null, target.value)) : null,
        consumers.length ? [heading(3, 'Used by'), capabilities(consumers)] : null];
    }

    function showOtherView(hash, term) {
      const items = activeView === 'sections' ? sectionCards : styles[activeView];
      const content = activeView === 'sections' ? sectionContent : styleContent;
      const selection = selectedCard(items, hash);
      if (selection) {
        activeCard = cardKey(selection);
        detail.show(selection.name, content(selection), selection.target ? designLink(selection.target) : null);
      } else detail.hide();
      const visible = items.filter(card => [card.name, card.target?.description, card.target?.value, card.target?.typography?.family,
        ...(card.items || []).map(item => item.page.title)].join(' ').toLocaleLowerCase().includes(term));
      results.replaceChildren(...visible.map(card => el('article', { class: 'card' }, cardTitle(card), content(card))));
      const noun = { sections: 'section', typography: 'type style', tokens: 'token' }[activeView];
      count.textContent = visible.length ? visible.length + ' ' + noun + (visible.length === 1 ? '' : 's')
        : 'No ' + noun + 's match.';
    }
    function show() {
      let visible = 0;
      const hash = params();
      const kind = targets.get(hash.get('target'))?.kind;
      const view = Object.hasOwn(viewNames, hash.get('view')) ? hash.get('view') : 'components';
      const nextView = targetViews[kind] || (hash.has('section') ? 'sections' : hash.has('family') ? 'components' : view);
      if (nextView !== activeView) {
        searches.set(activeView, search.value);
        activeView = nextView;
        search.value = searches.get(activeView) || '';
      }
      const term = search.value.trim().toLocaleLowerCase();
      tabs.querySelectorAll('a').forEach(tab => {
        if (tab.dataset.view === activeView) tab.setAttribute('aria-current', 'page');
        else tab.removeAttribute('aria-current');
      });
      componentFilters.forEach(label => { label.hidden = activeView !== 'components'; });
      search.placeholder = activeView === 'components' ? 'Name, route, variant or gap' : 'Search ' + viewNames[activeView].toLocaleLowerCase();
      if (activeView !== 'components') { showOtherView(hash, term); return; }
      const selection = selectedCard(cards, hash);
      const hits = (card, entity) => {
        const decision = data.decisions[entity.instance.id];
        const targetNames = decision.targets.map(ref => targets.get(ref.id).name + ' ' + (ref.variant || ''));
        const text = [card.name, entity.page.title, entity.instance.description, entity.instance.variant,
          entity.instance.theme, decision.reason, ...targetNames, ...decision.gaps.map(g => g.description)]
          .join(' ').toLocaleLowerCase();
        return (!filter.value || decision.disposition === filter.value) && text.includes(term);
      };
      if (selection) {
        const cardId = selection.kind + ':' + selection.id;
        if (activeCard !== cardId) {
          variant.value = '';
          theme.value = '';
        }
        activeCard = cardId;
        const focus = document.activeElement;
        const matches = selection.instances.filter(entity => hits(selection, entity)
          && (!variant.value || (entity.instance.variant || 'Default') === variant.value)
          && (!theme.value || (entity.instance.theme || 'Default') === theme.value));
        detail.show(selection.name,
          selection.target ? [para(selection.target.description),
            para(link('design-system.html#target-' + selection.target.id, 'Open in Design System'))] : null,
          evidenceFilters, el('p', { role: 'status' }, matches.length + ' of ' + selection.instances.length + ' source occurrences'),
          matches.length ? el('div', { class: 'grid' }, matches.map(entity => {
            const evidence = cropEvidence(entity, viewport.value);
            return el('article', { class: 'card' }, heading(3, entity.page.title),
              evidence ? crop(evidence) : para('No focused capture for this occurrence at ' + viewport.value + '.'),
              para([entity.instance.variant, entity.instance.theme].filter(Boolean).join(' · ') || 'Default presentation'),
              para(link(canvasLink(entity.instance.id), 'Open exact source occurrence')),
              decisionDetails(entity.instance.id));
          })) : para('No source occurrences match these filters.'));
        if ([viewport, variant, theme].includes(focus)) focus.focus();
      } else detail.hide();
      results.replaceChildren(...cards.flatMap(card => {
        if (type.value !== 'all' && type.value !== card.kind) return [];
        const matching = card.instances.filter(entity => hits(card, entity));
        if (!matching.length && (card.instances.length || filter.value || !card.name.toLocaleLowerCase().includes(term))) return [];
        const evidence = representativeCrop(matching);
        const example = evidence?.item || matching[0];
        const dispositions = [...new Set(matching.map(item => data.decisions[item.instance.id].disposition))];
        visible += 1;
        return [el('article', { class: 'card' }, cardTitle(card),
          para(card.target ? card.target.kind + ' · ' + card.target.availability : 'Source family'),
          dispositions.length ? el('p', { class: 'card-status' }, dispositions.map(status)) : null,
          evidence ? el('figure', { class: 'catalog-example' }, crop(evidence),
            el('figcaption', null, evidence.item.page.title + ' · ' + evidence.viewport + ' · ' + evidence.capture.capturedFrom))
            : para(matching.length ? 'No measured component crop.' : 'No mapped source occurrence.'),
          example ? para(link(canvasLink(example.instance.id), 'Open in Canvas',
            { 'aria-label': 'Open ' + card.name + ' in Canvas on ' + example.page.title })) : null,
          para(matching.length + ' of ' + card.instances.length + ' occurrences'))];
      }));
      count.textContent = visible + (visible === 1 ? ' component' : ' components');
    }
    [search, type, filter, viewport, variant, theme].forEach(input => input.addEventListener(input === search ? 'input' : 'change', show));
    addEventListener('hashchange', show);
    show();
  }

  function buildPlan() {
    main.classList.add('build-plan');
    const query = el('input', { type: 'search', placeholder: 'Work item or blocker' });
    const select = (name, options) => el('select', { 'aria-label': name },
      options.map(([value, label]) => el('option', { value }, label)));
    const kind = select('Work type', [['', 'All work'], ['new', 'New component'], ['extend', 'Extend component'],
      ['change', 'Shared change'], ['assembly', 'Page assembly']]);
    const statusFilter = select('Status', [['', 'All statuses'], ['Proposed', 'Proposed'], ['Blocked', 'Blocked']]);
    const roadmap = el('div', { class: 'gantt-scroll', role: 'region', 'aria-label': 'Build schedule', tabindex: 0 });
    const rows = el('tbody');
    const empty = el('p', { role: 'status' });
    const chartError = el('p', { role: 'alert', hidden: true },
      'The dependency chart could not load. Use the work items table below.');
    let chart;
    let renderedItems;
    let activeWork;
    let opener;
    const position = item => 'Wave ' + (item.wave || 1) + ' · Step ' + item.step;
    const batchKey = item => (item.wave || 1) + '-' + item.step;
    const state = item => item.blockedBy.length ? 'Blocked' : 'Proposed';
    const action = item => {
      if (item.kind === 'assembly') return 'assembly';
      const dispositions = item.sourceIds.map(id => data.decisions[id]?.disposition);
      if (dispositions.includes('new')) return 'new';
      return dispositions.includes('extend') ? 'extend' : 'change';
    };
    const actions = { new: 'New component', extend: 'Extend component', change: 'Shared change', assembly: 'Page assembly' };
    const ordered = [...data.plan].sort((a, b) => (a.wave || 1) - (b.wave || 1) || a.step - b.step);
    const slots = [...groups(ordered, position).values()].map(items => items[0]);
    const slotIndexes = new Map(slots.map((item, index) => [batchKey(item), index]));
    const startDate = Date.UTC(2000, 0, 1);
    const dayMs = 86400000;
    // The chart uses one internal day for each dependency position.
    const chartView = {
      name: 'Build sequence',
      step: '1d',
      padding: '0d',
      date_format: 'YYYY-MM-DD',
      lower_text: date => {
        const index = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - startDate) / dayMs;
        return slots[index] ? position(slots[index]) : '';
      },
      upper_text: () => ' ',
      upper_text_frequency: 100,
    };
    const workLink = (item, surface, label = item.title, options = {}) => link(planLink(item.id), label, {
      'data-work': item.id, 'data-surface': surface,
      onClick: surface ? () => { opener = { id: item.id, surface }; } : undefined,
      ...options,
    });
    const detail = detailDialog('work item', () => {
      const candidates = [...main.querySelectorAll('[data-work]')];
      const match = candidates.find(anchor => anchor.dataset.work === opener?.id && anchor.dataset.surface === opener.surface);
      opener = undefined;
      return match || candidates.find(anchor => anchor.dataset.work === activeWork) || query;
    });
    const giveFeedback = feedbackDialog();
    const dependencies = item => item.dependsOn.length ? list(item.dependsOn.map(id => workLink(work.get(id)))) : para('No prerequisites recorded.');

    function issueDraft(item) {
      const sections = [
        ['Required prerequisites', item.dependsOn.map(id => work.get(id).title)],
        ['Blockers', item.blockedBy],
        ['Acceptance criteria', item.requirements],
        ['Test scenarios', item.scenarios],
        ['Source references', item.sourceIds.map(id => source.get(id).page.path + ' · ' + source.get(id).name)],
      ];
      const text = ['# ' + item.title, item.description, ...sections.filter(([, items]) => items.length)
        .map(([title, items]) => '## ' + title + '\n' + items.map(line => '- ' + line).join('\n'))].join('\n\n');
      const input = el('textarea', { readonly: true, rows: 9, 'aria-label': 'Issue draft text' });
      input.value = text;
      const message = el('p', { role: 'status' });
      const copy = el('button', { type: 'button', onClick: async () => {
        try {
          await navigator.clipboard.writeText(input.value);
          message.textContent = 'Issue draft copied.';
        } catch {
          input.focus();
          input.select();
          message.textContent = 'Draft selected for manual copy.';
        }
      } }, 'Copy issue draft');
      return el('details', { class: 'issue-draft' }, el('summary', null, 'Issue draft'), input, copy, message);
    }

    function schedule(visible, batches) {
      const chartRows = new Map();
      const visibleKeys = new Map();
      for (const item of visible) {
        const slot = batchKey(item);
        const batch = item.kind === 'assembly' && batches.has(slot) ? slot : null;
        const key = batch ? 'batch-' + slot : item.id;
        visibleKeys.set(item.id, key);
        if (chartRows.has(key)) continue;

        const items = batch ? batches.get(slot) : [item];
        const blocked = items.filter(task => state(task) === 'Blocked').length;
        const caption = blocked === items.length ? 'Blocked' : blocked ? blocked + ' blocked' : 'Proposed';
        chartRows.set(key, {
          items, batch, caption, blocked,
          title: batch ? 'Assemble ' + items.length + ' pages' : item.title,
          slotIndex: slotIndexes.get(slot),
        });
      }

      const tasks = Array.from(chartRows, ([id, row]) => {
        const date = new Date(startDate + row.slotIndex * dayMs).toISOString().slice(0, 10);
        const dependencies = new Set(row.items.flatMap(item => item.dependsOn).map(key => visibleKeys.get(key)));
        dependencies.delete(undefined);
        dependencies.delete(id);
        return {
          id, name: '', start: date, end: date, progress: 0,
          custom_class: 'is-' + action(row.items[0]), dependencies: [...dependencies],
        };
      });
      // Keep filtered tasks in their original columns and preserve empty slots at each end.
      chartView.padding = [
        chartRows.values().next().value.slotIndex + 'd',
        slots.length - 1 - chartRows.get(tasks[tasks.length - 1].id).slotIndex + 'd',
      ];
      const scrollLeft = chart?.$container.scrollLeft || 0;
      try {
        // A fresh host keeps delayed hover callbacks attached to their original chart.
        const host = el('div');
        roadmap.replaceChildren(host);
        chart = new window.Gantt(host, tasks, {
          view_modes: [chartView],
          view_mode: chartView.name,
          column_width: 320,
          bar_height: 36,
          upper_header_height: 8,
          lower_header_height: 34,
          container_height: 'auto',
          readonly: true,
          infinite_padding: false,
          move_dependencies: false,
          today_button: false,
          view_mode_select: false,
          scroll_to: 'start',
          holidays: {},
          popup: false,
        });

        chart.$container.scrollLeft = scrollLeft;
        roadmap.querySelectorAll('.bar-wrapper').forEach(bar => {
          const id = bar.dataset.id;
          const row = chartRows.get(id);
          const { title, caption, batch, blocked, items } = row;
          const label = title + ' · ' + caption;
          bar.querySelector('.bar-label').textContent = label;
          bar.setAttribute('role', 'button');
          bar.setAttribute('tabindex', '0');
          bar.setAttribute('aria-label', label);
          bar.dataset.work = id;
          bar.dataset.surface = 'roadmap';
          if (blocked) bar.classList.add(blocked === items.length ? 'is-blocked' : 'has-blocked');
          const open = () => {
            opener = { id, surface: 'roadmap' };
            const href = batch ? route('build-plan.html', { batch }) : planLink(id);
            location.hash = href.slice(href.indexOf('#'));
          };
          bar.addEventListener('click', open);
          bar.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              open();
            }
          });
        });
        chartError.hidden = true;
      } catch {
        chart = undefined;
        roadmap.replaceChildren();
        roadmap.hidden = true;
        chartError.hidden = false;
      }
    }

    main.replaceChildren(heading(1, 'Build Plan'),
      el('div', { class: 'filters' }, el('label', null, 'Search', query), el('label', null, 'Work type', kind),
        el('label', null, 'Status', statusFilter),
        el('button', { type: 'button', onClick: () => {
          query.value = kind.value = statusFilter.value = '';
          update();
          query.focus();
        } }, 'Clear filters'),
        link('build-plan.json', 'Download Build Plan JSON', { download: '' })),
      heading(2, 'Dependency roadmap'),
      para('Waves group rollout work. Steps show prerequisite order. Connectors show required dependencies between visible bars.'),
      el('ul', { class: 'gantt-legend', 'aria-label': 'Chart legend' },
        [...new Set(ordered.map(action))].map(type => el('li', { class: 'gantt-key is-' + type }, actions[type])),
        ordered.some(item => item.blockedBy.length) ? el('li', { class: 'gantt-key is-blocked' }, 'Blocked') : null),
      empty, chartError, roadmap, heading(2, 'Work items'),
      el('div', { class: 'table-scroll', tabindex: 0 }, el('table', null,
        el('thead', null, el('tr', null, ['Work item', 'Status', 'Wave / step', 'Required prerequisites', 'Pages affected']
          .map(label => el('th', { scope: 'col' }, label)))), rows)));

    function update() {
      const selected = params();
      const selection = work.get(selected.get('work'));
      const batch = selected.get('batch');
      const needle = query.value.trim().toLocaleLowerCase();
      const visible = ordered.filter(item => (!kind.value || action(item) === kind.value)
        && (!statusFilter.value || state(item) === statusFilter.value)
        && [item.title, item.description, ...item.blockedBy, ...item.dependsOn.map(id => work.get(id).title)]
          .join(' ').toLocaleLowerCase().includes(needle));
      const batches = groups(visible.filter(item => item.kind === 'assembly'), batchKey);
      for (const [key, items] of batches) {
        if (items.length < 2) batches.delete(key);
      }
      if (!renderedItems || visible.length !== renderedItems.length
        || visible.some((item, index) => item !== renderedItems[index])) {
        renderedItems = visible;
        roadmap.hidden = !visible.length;
        if (visible.length) schedule(visible, batches);
        else chartError.hidden = true;
        empty.hidden = !!visible.length;
        empty.textContent = visible.length ? '' : ordered.length ? 'No work items match these filters.' : 'No work items are planned.';
        rows.replaceChildren(...visible.map(item => el('tr', null, el('th', { scope: 'row' }, workLink(item, 'table')),
          el('td', null, status(state(item)), item.blockedBy.length ? list(item.blockedBy) : null),
          el('td', null, position(item)), el('td', null, dependencies(item)),
          el('td', null, new Set(item.sourceIds.map(id => source.get(id).page.id)).size))));
      }
      const batchItems = batches.get(batch);
      if (!selection && batchItems) {
        activeWork = 'batch-' + batch;
        detail.show('Assemble ' + batchItems.length + ' pages',
          para(position(batchItems[0])),
          list(batchItems.map(item => el('div', null,
            link(route('build-plan.html', { batch, work: item.id }), item.title),
            ' ', status(state(item)), dependencies(item)))));
        return;
      }
      if (!selection) { detail.hide(); return; }
      activeWork = selection.id;
      const enables = ordered.filter(item => item.dependsOn.includes(selection.id));
      detail.show(selection.title,
        batchItems ? para(link(route('build-plan.html', { batch }), 'Back to assembly batch')) : null,
        el('div', { class: 'actions' }, status(state(selection)), giveFeedback({ kind: 'work', id: selection.id })),
        para(selection.description),
        selection.targetId ? para(link(catalogLink('target', selection.targetId), 'Open target in catalog')) : null,
        selection.blockedBy.length ? [heading(3, 'Blockers'), list(selection.blockedBy)] : null,
        heading(3, 'Required prerequisites'), dependencies(selection), heading(3, 'Downstream work'),
        enables.length ? list(enables.map(item => workLink(item))) : para('No downstream work recorded.'),
        selection.recommended?.length ? [heading(3, 'Recommended coordination'),
          list(selection.recommended.map(id => workLink(work.get(id))))] : null,
        heading(3, 'Source occurrences'), list(selection.sourceIds.map(id => link(canvasLink(id), source.get(id).name))),
        heading(3, 'Acceptance criteria'), list(selection.requirements),
        heading(3, 'Test scenarios'), list(selection.scenarios), issueDraft(selection));
    }
    query.addEventListener('input', update);
    kind.addEventListener('change', update);
    statusFilter.addEventListener('change', update);
    addEventListener('hashchange', update);
    update();
  }

  function feedbackEvidence(context) {
    const isWork = context.kind === 'work';
    const item = ['page', 'section', 'source'].includes(context.kind) ? source.get(context.id) : undefined;
    const references = isWork ? work.get(context.id).sourceIds.map(id => source.get(id)) : [item];
    const sourceItems = references.filter(Boolean);
    const candidates = isWork
      ? [...sourceItems.filter(entry => entry.instance), ...sourceItems.filter(entry => !entry.instance)]
      : sourceItems;
    for (const { page, section, instance, name } of candidates) {
      for (const { id: viewport } of data.viewports) {
        const capture = page.captures.find(entry => entry.viewportId === viewport && entry.status === 'captured');
        if (!capture || !capturePath(page, viewport)) continue;
        const rect = instance ? capture.rectangles.find(entry => entry.sourceId === instance.id)
          : section ? sectionGeometry(page, section, capture) : null;
        if ((section || instance) && !rect) continue;
        const image = rect ? captureCrop(page, viewport, capture, rect, name + ' at ' + viewport)
          : el('img', { src: capturePath(page, viewport), alt: page.title + ' at ' + viewport, loading: 'lazy' });
        const caption = [isWork ? 'Related source capture' : 'Source capture', viewport, capture.capturedFrom,
          rect?.partial ? 'Partial section bounds' : null].filter(Boolean).join(' · ');
        return el('figure', null, el('div', { class: 'feedback-image' }, image), el('figcaption', null, caption));
      }
    }
    return para('No focused capture is available for this item.');
  }

  function feedbackOptions(container, options = {}) {
    const sectionName = (page, section) => {
      if (section.zone === 'chrome') return 'Global · ' + section.title;
      const ordered = orderedSections(page).filter(item => item.zone === 'body');
      return 'Section ' + (ordered.indexOf(section) + 1) + ' · ' + section.title;
    };
    return {
      el, link, heading, para, main: container, data, referenceLink, feedbackEvidence, ...options,
      references: {
        page: id => pages.get(id)?.title,
        section: id => {
          const item = source.get(id);
          if (item?.section?.id !== id) return undefined;
          return item.page.title + ' · ' + sectionName(item.page, item.section);
        },
        source: id => {
          const item = source.get(id);
          if (!item?.instance) return item?.name;
          return [item.page.title, sectionName(item.page, item.section), item.name].join(' · ');
        },
        target: id => targets.get(id)?.name,
        family: id => [...source.values()].find(item => item.instance?.type === id)?.name,
        work: id => work.get(id)?.title,
      },
    };
  }
  const views = { 'dashboard.html': dashboard, 'index.html': canvas, 'catalog.html': catalogue, 'build-plan.html': buildPlan,
    'feedback.html': () => window.renderFeedback(feedbackOptions(main)),
  };
  views[document.body.dataset.view]();
})();
