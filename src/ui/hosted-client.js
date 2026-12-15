import { RecallError } from '../core/recall.js';

export function createHostedClient({ invoke, view }) {
  return {
    storageNote: 'Forge · Shared with everyone who can browse this Jira project',

    async getIssue() {
      const context = await view.getContext();
      const issueKey = context?.extension?.issue?.key;
      const projectKey = context?.extension?.project?.key;
      if (!issueKey || !projectKey) {
        throw new RecallError(
          'context-missing',
          'Jira did not provide an issue and project. Open this panel from a Jira issue.',
        );
      }
      return { issueKey, projectKey };
    },

    load: () => invoke('recallLoad'),
    apply: (action, expectedVersion) => invoke('recallApply', { action, expectedVersion }),
  };
}
