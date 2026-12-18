# Evidence Recall privacy notice

Updated 18 December 2026 for the Jira Cloud app shared through Atlassian Forge.

## What the app uses

When you open the Jira issue panel, Forge supplies your account and project context. Evidence Recall uses the account context to check that you are signed in. It uses the current issue key to check Browse Projects and Edit Issues through Jira. It does not read or change issue descriptions.

## What the app saves

When you save a change, the app stores the source title, source type, excerpt, decision, supporting quotes, reason for a change and event time, as applicable. It uses the Jira project ID to separate project histories. The journal does not record the author's account ID or the issue key. Text you enter can still identify people. Use fictional examples for evaluation and leave personal, confidential and sensitive information out of the panel.

## Who can see the records

The app uses Atlassian Forge storage. Anyone with permission to browse the project and access the panel can read its saved records. A user with Edit Issues permission on the current issue can also record changes. The hosted app does not send the journal to an external server, AI service or analytics provider. The separate local preview saves its records in the browser and does not synchronize with Jira.

## Retention and requests

Withdrawing a source or revising or retiring a decision leaves the original text in the project history. There is no in-panel erase action or automatic expiry for a saved event while the app is installed. The hosted app relies on [Atlassian Forge key-value storage](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/).

For access or removal requests, contact your Jira site administrator. For developer support, use the [Evidence Recall issue tracker](https://github.com/crx13827551666-web/evidence-recall/issues). Issues are public. Do not post personal data, project text, site identifiers or credentials. You can request a private follow-up without including the underlying records.
