import { RecallError, applyAction, assertState, emptyState } from './recall.js';

async function report(run) {
  try {
    return { ok: true, ...await run() };
  } catch (error) {
    if (!(error instanceof RecallError)) throw error;
    const { code, message, state } = error;
    return state ? { ok: false, code, message, state } : { ok: false, code, message };
  }
}

export function createRecallService({ store, authorize, now = () => new Date().toISOString() }) {
  async function access(scope) {
    if (!scope?.accountId || !scope.issueKey || !/^[a-zA-Z0-9_]{1,64}$/.test(String(scope.projectId ?? ''))) {
      throw new RecallError('context-missing', 'Open this panel from a Jira issue in a project.');
    }
    const rights = await authorize(scope);
    if (rights?.read !== true) throw new RecallError('forbidden', 'You need Browse Projects permission to view this project.');
    return { key: 'recall:v2:' + scope.projectId, canEdit: rights.write === true };
  }

  async function read(key) {
    const raw = await store.get(key);
    return raw == null ? emptyState() : assertState(raw);
  }

  return {
    load: (scope) => report(async () => {
      const { key, canEdit } = await access(scope);
      return { state: await read(key), canEdit };
    }),
    apply: (scope, action, expectedVersion) => report(async () => {
      const { key, canEdit } = await access(scope);
      if (!canEdit) throw new RecallError('forbidden', 'You need Edit Issues permission to change this project.');
      const state = await read(key);
      if (state.version === expectedVersion) {
        const next = applyAction(state, action, { at: now() });
        if (await store.append(key, next)) return { state: next, canEdit };
      }
      throw new RecallError('conflict', 'A teammate changed this project. Review the latest version before saving again.', await read(key));
    }),
  };
}
