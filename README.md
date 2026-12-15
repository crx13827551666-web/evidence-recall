# Evidence Recall for Jira

When a source is withdrawn, find every open decision that still cites it. A project starts empty. The team adds excerpts, links decisions to exact passages, and reviews only the decisions affected by a withdrawal. Each action preserves the prior wording and its supporting quotes.

## Use the panel

Open a Jira issue and select **Evidence Recall** under Apps. The project name and current issue appear at the top. Everyone with access through a browsable issue in this project shares the same board. Enter only excerpt text that can be shared with that whole audience. Avoid restricted issue content, sensitive information and secrets.

1. Select **Add source**. Give it a traceable title, select the type and paste an excerpt. Save the source.
2. Select **Add decision**. Describe the decision. Select one or more sources and shorten the suggested quotes if needed. The panel checks each quote against its source.
3. Open a source's decision count to filter the board. Clear the filter to return. Expand a citation to read its original wording.
4. If evidence becomes unreliable, select **Withdraw** on its card. Check which decisions will enter review. Add the reason and confirm. Withdrawal is permanent.
5. In **Review**, replace a decision's withdrawn citations with current evidence. Give a reason for the revision. If the decision no longer applies, retire it instead. Retirement is permanent.
6. Open **History** to inspect the original claims, revisions, withdrawal reasons and timestamps. Use **Refresh** for changes from other people.

### Example for an isolated test project

Use a fresh Jira project with two test issues. In the first issue record two sources.

| Source title | Excerpt |
| --- | --- |
| Queue survey | Respondents preferred automatic replies. |
| Follow-up interviews | Representatives want approval before refunds. |

Add a decision to automate replies citing the survey, then a decision to require refund approval citing the interviews. Withdraw the survey because it covered only one support queue. Only the automation decision should enter review. Revise it to exclude refunds, cite the interviews and explain the change. Open a second issue in the same project and check **History**. A different project should have no trace of this work.

## Run on a development site

Use an authorized Atlassian developer account and a Jira Cloud test site where you can install apps. Install the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/) and sign in with `forge login`. Install Node.js 24.22.1 or later in the 24 line. The bundled interface was verified with Node.js 24.24.0 on macOS.

```sh
npm ci
npm test
npm run build
```

[Register](https://developer.atlassian.com/platform/forge/cli-reference/register/) once if the manifest has no app ID. Keep the assigned ID for subsequent deployments.

```sh
forge register --personal "Evidence Recall"
forge lint
forge deploy -e development
forge install -e development --site YOUR-TEST-SITE.atlassian.net --product Jira
```

Run the example above on the installed app. Use a second account with Browse Projects but without Edit Issues. It should see the ledger but have no editing controls. Test a stale edit in two sessions. The second save should ask you to load the latest version.

For judging, follow [Forge sharing instructions](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app) after verifying the development deployment. Include the resulting installation link and a public YouTube video recorded in Jira, under five minutes. An installation, sharing link and live verification require the registered owner's account.

## Run the independent local workspace

With Node.js installed, run `node scripts/serve.mjs preview`. Open [TEAM-12](http://127.0.0.1:4173/?issue=TEAM-12) in a browser that supports Web Locks. Open [TEAM-13](http://127.0.0.1:4173/?issue=TEAM-13) in another tab to see the same local project. Change the letters before the hyphen to start another project. Data stays in this browser and origin. There is no sync to Jira. The packaged preview needs no dependency install.

## Access and storage

- The [Jira issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/) supplies the invocation context. The resolver derives the project ID from that context. Every request queries [Jira permissions](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/) as the current user for the issue. The resolver requires Browse Projects to read and Edit Issues on that issue to write. Permission checks use `read:permission:jira`. The app does not copy or modify issue bodies.
- [Forge key-value storage](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/) uses `storage:app`. Each accepted change occupies an immutable numbered slot in its project's journal. `FAIL_IF_EXISTS` rejects a second writer to the same slot. A recoverable checkpoint accelerates reads. Older checkpoints replay missing journal entries on load. A stale editor must reload and reapply changes.
- The journal stores text, quoted excerpts, reasons and timestamps. It does not copy account identifiers or issue keys into the history. There is no erase function in the panel. The current storage design limits each project's serialized history to 180 KiB. Existing records remain readable at that limit.
- The local workspace uses the same validation rules and browser storage. The hosted build uses the Forge bridge exclusively and never falls back to local records. Prior synthetic records are isolated in the legacy namespace. Automated tests use a storage substitute and cannot establish a live Jira installation.
