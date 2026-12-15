import { KINDS, LIMITS, deriveView } from '../core/recall.js';

const STATUS = { supported: 'Supported', review: 'Needs review', revised: 'Revised', retired: 'Retired' };
const EVENTS = {
  'source-added': 'Source recorded', 'source-withdrawn': 'Source withdrawn',
  'decision-added': 'Decision recorded', 'decision-revised': 'Decision revised',
  'decision-retired': 'Decision retired',
};
const FORMAT = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter(c => c !== undefined && c !== null && c !== false));
  return node;
}

const div = (cls, ...children) => h('div', { class: cls }, ...children);
const span = (cls, value) => h('span', { class: cls }, value);
const note = text => h('p', { class: 'muted' }, text);
const badge = (id, tone = '') => span('id ' + tone, id);
const button = (label, onclick, cls = '', props = {}) =>
  h('button', { type: 'button', onclick, class: cls, ...props }, label);
const total = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');

export function showStartupError(root, message) {
  root.replaceChildren(h('main', { class: 'page' }, h('h1', null, 'Evidence Recall'),
    h('p', { class: 'error', role: 'alert' }, message)));
}

function diagram() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 260 92');
  svg.setAttribute('aria-hidden', 'true');
  function draw(tag, attrs) {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  for (const [a, b] of [[16, 46], [46, 16], [46, 76], [76, 46]]) {
    draw('path', { d: 'M27 ' + a + ' C92 ' + a + ' 102 ' + b + ' 158 ' + b,
      stroke: a === 16 ? '#fcc368' : '#56d9c1', fill: 'none', 'stroke-width': 1.6 });
  }
  for (const y of [16, 46, 76]) {
    draw('circle', { cx: 27, cy: y, r: 6, fill: '#142e43', stroke: y === 16 ? '#fcc368' : '#56d9c1', 'stroke-width': 2 });
    draw('rect', { x: 157, y: y - 9, rx: 5, width: 78, height: 18, fill: '#26465a', stroke: '#628196' });
    draw('circle', { cx: 167, cy: y, r: 3, fill: y === 46 ? '#fcc368' : '#56d9c1' });
    draw('path', { d: 'M175 ' + y + 'h' + (y === 16 ? 45 : 33), stroke: '#b4c9d5', 'stroke-width': 2 });
  }
  return svg;
}

export function mountApp(root, client) {
  const page = h('main', { class: 'page' });
  const announcement = h('span', { class: 'sr', role: 'status' });
  root.replaceChildren(page, announcement);
  let issue, data, canEdit, version;
  let tab = 'Board', focusedSource = '', form = null, busy = false, notice = '';

  async function load() {
    if (busy) return;
    busy = true;
    page.replaceChildren(note('Loading project records…'));
    try {
      issue = await client.getIssue();
      const result = await client.load();
      if (!result.ok) throw new Error(result.message);
      accept(result);
      notice = '';
      render();
    } catch (error) {
      page.replaceChildren(h('h1', null, 'Evidence Recall'),
        h('p', { role: 'alert', class: 'error' }, error.message || 'Could not load the project.'),
        button('Retry', load));
    } finally {
      busy = false;
    }
  }

  function accept(result) {
    data = deriveView(result.state);
    canEdit = result.canEdit;
    version = result.state.version;
  }

  function showTab(name, source = '') {
    if (busy) return;
    tab = name;
    form = null;
    focusedSource = source;
    notice = '';
    render();
  }

  function edit(type, item = null) {
    form = { type, item };
    notice = '';
    render();
    page.querySelector('input, textarea, [name=reason]')?.focus();
  }

  function render() {
    const active = data.sources.filter(s => !s.withdrawal);
    const reviewCount = data.decisions.filter(d => d.status === 'review').length;
    const heading = h('header', { class: 'hero' },
      div('intro', div('crumb', span('pin', '◆'), issue.projectKey, ' / ', issue.issueKey),
        h('h1', null, 'Evidence Recall'), h('p', null, 'See which decisions need a second look when evidence changes.')),
      diagram());
    const toolbar = div('toolbar',
      note(client.storageNote + ' · v' + version + (canEdit ? '' : ' · Read only')),
      !form && button('Refresh', load, 'text'));
    if (form) {
      page.replaceChildren(heading, toolbar, editor(active));
      return;
    }
    const tabs = h('nav', { 'aria-label': 'Project records' },
      ...['Board', 'Review', 'History'].map(t => button(
        [t, t === 'Review' && span(reviewCount ? 'count alert' : 'count', reviewCount)],
        () => showTab(t), tab === t ? 'selected' : '', { 'aria-pressed': String(tab === t) })));
    const actions = canEdit && data.sources.length ? div('actions',
      button('Add source', () => edit('add-source')),
      button('Add decision', () => edit('add-decision'), 'primary', { disabled: !active.length })) : null;
    const body = tab === 'History' ? historyList() : !data.sources.length
      ? div('empty start', span('eyebrow', 'NEW PROJECT'), h('h2', null, 'What informed your decision?'),
        note(canEdit ? 'Start with a short passage from a survey, interview or report. Then connect it to a decision.'
          : 'A teammate with Edit Issues permission can record the first source.'),
        canEdit && button('Add source', () => edit('add-source'), 'primary'))
      : board();
    page.replaceChildren(heading, toolbar, div('controls', tabs, actions),
      ...(notice ? [div('notice', notice)] : []), body);
  }

  function board() {
    const items = data.decisions.filter(d =>
      (tab !== 'Review' || d.status === 'review') &&
      (!focusedSource || d.citations.some(c => c.sourceId === focusedSource)));
    items.sort((a, b) => Number(b.status === 'review') - Number(a.status === 'review'));
    const sources = h('section', { class: 'sources' },
      div('section-title', h('h2', null, 'Sources'), span('count', data.sources.length)),
      data.sources.map(s => h('article', { class: 'source' + (focusedSource === s.id ? ' chosen' : '') },
        div('identity', badge(s.id, s.withdrawal ? 'lost' : ''), span('muted', s.kind),
          s.withdrawal && span('status retired', 'Withdrawn')),
        h('h3', null, s.title),
        h('details', null, h('summary', null, 'Read excerpt'), h('p', { class: 'excerpt' }, s.text)),
        s.withdrawal && h('p', { class: 'reason' }, s.withdrawal.reason),
        div('row', button(total(s.links.length, 'decision'), () => showTab('Board', s.id), 'text', {
          disabled: !s.links.length, 'aria-label': 'Filter decisions by ' + s.id,
        }), canEdit && !s.withdrawal && button('Withdraw ' + s.id, () => edit('withdraw-source', s), 'text danger')))));
    const decisions = h('section', { class: 'decisions' },
      div('section-title', h('h2', null, tab === 'Review' ? 'Review queue' : 'Decisions'), span('count', items.length),
        focusedSource && button('Clear ' + focusedSource + ' filter', () => showTab(tab), 'text')),
      items.length ? items.map(decisionCard)
        : div('empty', h('h3', null, tab === 'Review' ? 'No reviews waiting' : 'No linked decisions yet'),
          note(tab === 'Review' ? 'Withdrawing a cited source puts the affected decisions here.'
            : 'Select Add decision and cite an active source.')));
    return div('board', sources, decisions);
  }

  function decisionCard(d) {
    const revision = d.retired || d.lastRevision;
    return h('article', { class: 'decision ' + d.status },
      div('identity', badge(d.id, 'decision-id'), span('status ' + d.status, STATUS[d.status])),
      h('h3', null, d.statement),
      d.pending.length > 0 && h('p', { class: 'warning' }, 'Evidence withdrawn · ' + d.pending.join(', ')),
      d.citations.map(c => h('details', { class: 'quote' + (c.lost ? ' withdrawn' : '') },
        h('summary', null, badge(c.sourceId, c.lost ? 'lost' : ''), c.title, c.lost && ' · withdrawn'),
        h('blockquote', null, c.quote))),
      revision && h('p', { class: 'reason' }, revision.reason),
      !d.retired && canEdit && div('row right',
        button('Retire ' + d.id, () => edit('retire-decision', d), 'text'),
        button('Revise ' + d.id, () => edit('revise-decision', d), d.pending.length ? 'primary' : '')));
  }

  function historyList() {
    if (!version) return div('empty', h('h3', null, 'No changes yet'), note('New records and edits will appear here.'));
    return h('ol', { class: 'history' }, data.events.toReversed().map(event =>
      h('li', null,
        div('identity', badge(event.decisionId || event.sourceId), h('h3', null, EVENTS[event.type]),
          span('muted', 'v' + event.seq + ' · ' + FORMAT.format(new Date(event.at)))),
        event.previousStatement && h('del', null, event.previousStatement),
        (event.statement || event.title) && h('p', null, event.statement || event.title),
        event.text && h('details', null, h('summary', null, 'Read excerpt'), h('p', { class: 'excerpt' }, event.text)),
        event.citations?.map(c => h('blockquote', null, c.sourceId + ' · ' + c.quote)),
        event.reason && h('p', { class: 'reason' }, event.reason),
        event.flagged?.length > 0 && note('Flagged ' + event.flagged.join(', ')),
        event.resolved?.length > 0 && note('Reviewed ' + event.resolved.join(', ')))));
  }

  function field(name, label, initial = '') {
    const attrs = { name, required: true, maxlength: LIMITS[name] };
    const control = name === 'title' ? h('input', { ...attrs, value: initial })
      : h('textarea', { ...attrs, rows: name === 'text' ? 4 : 2 }, initial);
    return h('label', { class: 'field' }, label, control);
  }

  function citationChoice(source, previous) {
    const quote = h('textarea', { name: 'quote-' + source.id, rows: 2, maxlength: LIMITS.quote,
      'aria-label': 'Exact quote from ' + source.id, required: !!previous, disabled: !previous },
      previous?.quote ?? source.text.slice(0, LIMITS.quote));
    const details = div('citation-input', h('p', { class: 'excerpt' }, source.text),
      note('Exact quote · Shorten the passage if needed.'), quote);
    details.hidden = !previous;
    const checkbox = h('input', { type: 'checkbox', name: 'citation', value: source.id, checked: !!previous,
      onchange: () => { details.hidden = !checkbox.checked; quote.disabled = !checkbox.checked; quote.required = checkbox.checked; } });
    return div('option', h('label', { class: 'pick' }, checkbox, badge(source.id), source.title), details);
  }

  function editor(active) {
    const { type, item } = form;
    const [title, saveLabel] = {
      'add-source': ['Add a source', 'Save source'],
      'add-decision': ['Add a decision', 'Save decision'],
      'withdraw-source': ['Withdraw ' + item?.id, 'Confirm withdrawal'],
      'revise-decision': ['Revise ' + item?.id, 'Save revision'],
      'retire-decision': ['Retire ' + item?.id, 'Confirm retirement'],
    }[type];
    const withdrawing = type === 'withdraw-source';
    const retiring = type === 'retire-decision';
    const controls = [];
    if (type === 'add-source') {
      controls.push(field('title', 'Source title'),
        h('label', { class: 'field' }, 'Type', h('select', { name: 'kind' }, KINDS.map(k => h('option', null, k)))),
        field('text', 'Source excerpt'),
        note('Use project-safe text only. The original will remain in the history after withdrawal.'));
    } else if (withdrawing) {
      controls.push(h('h3', null, item.title), h('p', { class: 'excerpt' }, item.text),
        div('warning', item.links.length ? 'Needs review after withdrawal · ' + item.links.map(l => l.decisionId).join(', ')
          : 'No open decisions cite this source.', ' This action is permanent.'));
    } else if (retiring) {
      controls.push(h('h3', null, item.statement), note('The decision will leave the review queue and stay in the history. This action is permanent.'));
    } else {
      controls.push(field('statement', 'Decision', item?.statement),
        h('h3', null, 'Cite evidence'), note('Choose up to ' + LIMITS.citations + ' active sources.'),
        ...active.map(s => citationChoice(s, item?.citations.find(c => c.sourceId === s.id))));
      if (!active.length) controls.push(div('warning', 'Add a replacement source before revising, or retire the decision.'));
    }
    if (item) controls.push(field('reason', 'Reason for this change'));
    const message = h('p', { role: 'alert', class: 'error', tabindex: -1, hidden: true });
    const submit = h('button', { type: 'submit', class: withdrawing || retiring ? 'destructive' : 'primary',
      disabled: type === 'revise-decision' && !active.length }, saveLabel);
    let reloadNeeded = false;
    const cancel = button('Cancel', () => {
      if (!reloadNeeded) return showTab(tab, focusedSource);
      form = null;
      load();
    });
    const fields = h('fieldset', null, ...controls, message, div('actions', submit, cancel));
    const editorForm = h('form', { class: 'editor' }, h('h2', null, title), fields);
    editorForm.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (busy || !canEdit || submit.disabled) return;
      const values = new FormData(editorForm);
      const action = { type, ...Object.fromEntries(values) };
      if (withdrawing) action.sourceId = item.id;
      else if (item) action.decisionId = item.id;
      if (values.has('statement')) action.citations = values.getAll('citation').map(sourceId =>
        ({ sourceId, quote: values.get('quote-' + sourceId) }));
      busy = true;
      fields.disabled = true;
      message.hidden = true;
      submit.textContent = 'Saving…';
      try {
        const result = await client.apply(action, version);
        if (result.ok) {
          accept(result);
          tab = 'Board';
          focusedSource = '';
          form = null;
          const event = data.events.at(-1);
          notice = EVENTS[event.type] + ' · ' + (event.decisionId || event.sourceId) +
            (event.flagged?.length ? ' · Review ' + event.flagged.join(', ') : '');
          announcement.textContent = notice;
          render();
          return;
        }
        if (result.code === 'conflict' || result.code === 'forbidden') {
          reloadNeeded = true;
          submit.disabled = true;
          cancel.textContent = 'Load latest';
        }
        message.textContent = result.message;
      } catch {
        message.textContent = 'Save not confirmed. Refresh the board before trying again.';
      } finally {
        busy = false;
        fields.disabled = false;
        submit.textContent = saveLabel;
      }
      message.hidden = false;
      message.focus();
    });
    return editorForm;
  }

  load();
}
