import { createRecallService } from './core/service.js';
import { assertState, emptyState, RecallError } from './core/recall.js';

function scopeFrom(context) {
  return {
    accountId: context?.accountId,
    projectId: context?.extension?.project?.id,
    issueKey: context?.extension?.issue?.key,
  };
}

function projectJournal(kvs) {
  return {
    async get(key) {
      let state = assertState((await kvs.get(key)) ?? emptyState());
      // A late or failed checkpoint can only lag behind immutable entries.
      for (;;) {
        const event = await kvs.get(key + ':' + (state.version + 1));
        if (event == null) return state;
        if (event.seq !== state.version + 1) throw new RecallError('state-unreadable', 'Project history is incomplete.');
        state = { ...state, version: event.seq, events: [...state.events, event] };
      }
    },
    async append(key, next) {
      const slot = key + ':' + next.version;
      try {
        await kvs.set(slot, next.events.at(-1), { keyPolicy: 'FAIL_IF_EXISTS' });
      } catch (error) {
        if (await kvs.get(slot) != null) return false;
        throw error;
      }
      // The event is durable. Losing this cache write only slows the next load.
      try {
        await kvs.set(key, next);
      } catch {
        console.warn('Evidence Recall checkpoint deferred');
      }
      return true;
    },
  };
}

export function createHandlers({ store, authorize, now }) {
  const service = createRecallService({ store: projectJournal(store), authorize, now });
  return {
    recallLoad: ({ context }) => service.load(scopeFrom(context)),
    recallApply: ({ context, payload }) =>
      service.apply(scopeFrom(context), payload?.action, payload?.expectedVersion),
  };
}
