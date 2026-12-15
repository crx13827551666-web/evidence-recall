# Evidence Recall

**Category** · Apps for Software Teams

A survey pushed automated replies to the top of the backlog. Then the team found that only one support queue had answered it. Which decisions still depend on that survey?

Evidence Recall keeps source excerpts and the decisions they support in a Jira project. A team member can cite an exact passage from a survey, interview, pilot or report. The panel verifies the quote before saving. When someone withdraws a source, the review queue shows the decisions that still cite it. A teammate can revise a decision with new evidence or retire it. The history preserves the original wording, affected decisions, reasons and replacement quotes.

## How the integration works

The Forge Custom UI runs in a Jira issue panel. A resolver reads the project and issue from the Forge invocation, checks Jira permissions as the current user and saves the shared project journal in Forge storage. A numbered, conditional write protects concurrent reviewers from overwriting each other. Setup requires no external service.

## Judge instructions

Install on a Jira Cloud test site using the supplied Forge sharing link. Open a test issue and select Evidence Recall under Apps. Follow the two-source example in the README. Check another issue in the same project for the shared history, then open a different project to verify isolation. Use an account with Browse Projects and Edit Issues for editing.

## Before submitting

Verify the installed app on a test site. Supply the real Forge installation link, a publicly visible YouTube recording under five minutes and the registration details requested by the form. The separate local workspace is for offline use only.
