import { writeOnce } from './serialize.js';
import { RecallError } from '../core/recall.js';
import { createRecallService } from '../core/service.js';

export function createLocalClient({ storage, issueKey, now }) {
  const projectKey = /^([A-Z][A-Z0-9_]{0,63})-\d+$/.exec(issueKey)?.[1];
  const scope = { accountId: 'local-user', projectId: projectKey, issueKey };
  const service = createRecallService({
    store: {
      async get(key) {
        const text = storage.getItem(key);
        if (text === null) return undefined;
        try {
          return JSON.parse(text);
        } catch {
          throw new RecallError('state-unreadable', 'The saved record cannot be read. No changes were made.');
        }
      },
      async append(key, value) {
        storage.setItem(key, JSON.stringify(value));
        return true;
      },
    },
    authorize: async () => ({ read: true, write: true }),
    now,
  });
  return {
    storageNote: 'Local workspace · Saved only in this browser',
    async getIssue() {
      if (!projectKey) throw new RecallError('context-missing', 'Use an issue key such as TEAM-12.');
      return { issueKey, projectKey };
    },
    load: () => service.load(scope),
    apply: (action, expectedVersion) => writeOnce(() => service.apply(scope, action, expectedVersion)),
  };
}
