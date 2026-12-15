export const SOURCES = [
  {
    id: 'S1',
    kind: 'Survey',
    title: 'Support team survey',
    text:
      'Autonomous AI replies ranked first and cited answers ranked third. ' +
      'The survey included only customer-support teams. ' +
      'Respondents said most of their queue is repeat questions about order status.',
  },
  {
    id: 'S2',
    kind: 'Pilot',
    title: 'Two-week reply pilot',
    text:
      'The pilot ran on the order-status and refund queues. ' +
      'Reviewers accepted most order-status drafts without edits. ' +
      'Drafts about refunds were often corrected before sending.',
  },
  {
    id: 'S3',
    kind: 'Interview',
    title: 'Support lead interviews',
    text:
      'Four support leads were interviewed. ' +
      'Leads said waiting for manual approval is the slowest part of a routine reply. ' +
      'Leads want a person to approve any reply that promises money back.',
  },
];

export const DECISIONS = [
  {
    id: 'A',
    statement: 'Prioritize autonomous AI replies ahead of cited answers.',
    scope: 'Customer-support teams',
    unknown: 'Whether other teams share that priority.',
    citations: [
      {
        sourceId: 'S1',
        role: 'Sets the scope',
        quote: 'The survey included only customer-support teams.',
      },
      {
        sourceId: 'S3',
        role: 'Supports',
        quote: 'Leads said waiting for manual approval is the slowest part of a routine reply.',
      },
    ],
  },
  {
    id: 'B',
    statement: 'Start the rollout with the order-status queue.',
    scope: 'Order-status questions',
    unknown: 'Whether other queues repeat as often.',
    citations: [
      {
        sourceId: 'S1',
        role: 'Supports',
        quote: 'Respondents said most of their queue is repeat questions about order status.',
      },
      {
        sourceId: 'S2',
        role: 'Supports',
        quote: 'Reviewers accepted most order-status drafts without edits.',
      },
    ],
  },
  {
    id: 'C',
    statement: 'Keep human approval for refund replies.',
    scope: 'Replies that offer a refund',
    unknown: 'Whether small refunds need the same check.',
    citations: [
      {
        sourceId: 'S2',
        role: 'Supports',
        quote: 'Drafts about refunds were often corrected before sending.',
      },
      {
        sourceId: 'S3',
        role: 'Supports',
        quote: 'Leads want a person to approve any reply that promises money back.',
      },
    ],
  },
];

export const setup = [
  ...SOURCES.map(source => ({ ...source, type: 'add-source' })),
  ...DECISIONS.map(decision => ({ ...decision, type: 'add-decision' })),
];
export const withdraw = { type: 'withdraw-source', sourceId: 'S1', reason: 'The sample was too small.' };
export const revise = {
  type: 'revise-decision', decisionId: 'D1', statement: 'Pilot autonomous replies with support teams.',
  reason: 'The survey no longer counts.', citations: [DECISIONS[0].citations[1]],
};
