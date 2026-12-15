export const LIMITS = { title: 100, text: 1600, quote: 500, reason: 400, statement: 280, citations: 8 };
export const KINDS = ['Interview', 'Survey', 'Pilot', 'Metric', 'Document', 'Other'];

export class RecallError extends Error {
  constructor(code, message, state) {
    super(message);
    this.code = code;
    this.state = state;
  }
}

function required(value, label, limit) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new RecallError('invalid', label + ' is required.');
  if (text.length > limit) throw new RecallError('invalid', label + ' exceeds ' + limit + ' characters.');
  return text;
}

export function emptyState() {
  return { schema: 2, version: 0, events: [] };
}

export function assertState(raw) {
  if (raw?.schema !== 2 || !Array.isArray(raw.events) || raw.version !== raw.events.length) {
    throw new RecallError('state-unreadable', 'The saved record is unreadable. No changes have been made.');
  }
  try {
    deriveView(raw);
  } catch {
    throw new RecallError('state-unreadable', 'The saved history is incomplete. No changes have been made.');
  }
  return raw;
}

function citationsFor(sources, citations) {
  if (!Array.isArray(citations) || !citations.length || citations.length > LIMITS.citations) {
    throw new RecallError('invalid', 'Cite 1 to ' + LIMITS.citations + ' active sources.');
  }
  const seen = new Set();
  return citations.map((entry) => {
    const source = sources.find(({ id }) => id === entry?.sourceId);
    if (!source || source.withdrawal) throw new RecallError('invalid', 'Choose a current source.');
    if (seen.has(source.id)) throw new RecallError('invalid', 'Cite each source only once.');
    seen.add(source.id);
    const quote = required(entry.quote, 'Quote', LIMITS.quote);
    if (!source.text.includes(quote)) {
      throw new RecallError('quote-mismatch', 'Use an exact passage from ' + source.id + '.');
    }
    return { sourceId: source.id, quote };
  });
}

function makeChange({ sources, decisions }, action) {
  switch (action?.type) {
    case 'add-source': {
      if (!KINDS.includes(action.kind)) throw new RecallError('invalid', 'Select a source type.');
      const title = required(action.title, 'Title', LIMITS.title);
      if (sources.some((s) => !s.withdrawal && s.title.toLowerCase() === title.toLowerCase())) {
        throw new RecallError('invalid', 'An active source already has this title.');
      }
      return {
        type: 'source-added', sourceId: 'S' + (sources.length + 1), title,
        kind: action.kind, text: required(action.text, 'Source excerpt', LIMITS.text),
      };
    }
    case 'add-decision':
      return {
        type: 'decision-added', decisionId: 'D' + (decisions.length + 1),
        statement: required(action.statement, 'Decision', LIMITS.statement),
        citations: citationsFor(sources, action.citations),
      };
    case 'withdraw-source': {
      const source = sources.find(({ id }) => id === action.sourceId);
      if (!source || source.withdrawal) throw new RecallError('invalid', 'Source missing or already withdrawn.');
      return {
        type: 'source-withdrawn', sourceId: source.id,
        reason: required(action.reason, 'Withdrawal reason', LIMITS.reason),
        flagged: source.links.map((link) => link.decisionId),
      };
    }
    case 'revise-decision':
    case 'retire-decision': {
      const decision = decisions.find(({ id }) => id === action.decisionId);
      if (!decision || decision.status === 'retired') throw new RecallError('invalid', 'Choose an open decision.');
      const revision = {
        decisionId: decision.id, previousStatement: decision.statement,
        reason: required(action.reason, 'Review reason', LIMITS.reason), resolved: decision.pending,
      };
      if (action.type === 'retire-decision') return { type: 'decision-retired', ...revision };
      const statement = required(action.statement, 'Decision', LIMITS.statement);
      const citations = citationsFor(sources, action.citations);
      if (statement === decision.statement && citations.length === decision.citations.length &&
          citations.every(({ sourceId, quote }) => decision.citations.some((c) => c.sourceId === sourceId && c.quote === quote))) {
        throw new RecallError('invalid', 'Change the wording or the evidence before saving.');
      }
      return { type: 'decision-revised', ...revision, statement, citations };
    }
    default:
      throw new RecallError('invalid', 'Unknown action.');
  }
}

export function applyAction(state, action, { at }) {
  const change = makeChange(deriveView(state), action);
  const version = state.version + 1;
  const next = { schema: 2, version, events: [...state.events, { seq: version, ...change, at }] };
  if (new TextEncoder().encode(JSON.stringify(next)).length > 180 * 1024) {
    throw new RecallError('limit', 'Project history has reached its 180 KiB limit. Existing records are still available.');
  }
  return next;
}

export function deriveView(state) {
  const sources = new Map();
  const decisions = new Map();
  state.events.forEach((event, i) => {
    if (event.seq !== i + 1 || !Number.isFinite(Date.parse(event.at))) throw new Error('Invalid history.');
    const { sourceId, decisionId, type } = event;
    switch (type) {
      case 'source-added':
        sources.set(sourceId, {
          id: sourceId, title: event.title, text: event.text, kind: event.kind, withdrawal: null, links: [],
        });
        break;
      case 'source-withdrawn':
        sources.get(sourceId).withdrawal = event;
        break;
      case 'decision-added':
      case 'decision-revised':
        decisions.set(decisionId, {
          id: decisionId, statement: event.statement, citations: event.citations,
          lastRevision: type === 'decision-revised' ? event : null, retired: null,
        });
        break;
      case 'decision-retired':
        decisions.get(decisionId).retired = event;
        break;
      default:
        throw new Error('Unknown event.');
    }
  });
  for (const decision of decisions.values()) {
    decision.pending = [];
    decision.citations = decision.citations.map(({ sourceId, quote }) => {
      const source = sources.get(sourceId);
      const start = source.text.indexOf(quote);
      if (start < 0) throw new Error('Invalid citation.');
      if (!decision.retired) {
        source.links.push({ decisionId: decision.id, start, end: start + quote.length });
        if (source.withdrawal) decision.pending.push(sourceId);
      }
      return { sourceId, quote, title: source.title, lost: !!source.withdrawal };
    });
    decision.status = decision.retired ? 'retired' : decision.pending.length ? 'review'
      : decision.lastRevision ? 'revised' : 'supported';
  }
  return { sources: [...sources.values()], decisions: [...decisions.values()], events: state.events };
}
