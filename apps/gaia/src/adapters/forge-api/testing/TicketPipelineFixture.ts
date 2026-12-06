/** The pipeline a ticket runs on as a forge serves it with its artifacts: the forge's proposed phases, and the scan after the build ahead. */
import type { TicketPipelineDocument } from 'forge-contracts/TicketArtifactsDocuments';

export const TICKET_PIPELINE_DOCUMENT: TicketPipelineDocument = {
  filedUnderVersion: 1,
  ticketPhase:       {
    route: 'single-ticket',
    spec:  {
      name:    'Spec',
      model:   'sonnet',
      effort:  'medium',
      context: [
        { kind: 'constitution' },
      ],
      delivers: [
        {
          fileName: 'spec.md',
          expects:  { kind: 'exactly-one' },
        },
      ],
      turnsUntilFirstDelivery: 75,
    },
    specApproval: {
      name:        'Approve the spec',
      mustSignOff: [
        {
          kind:     'delivered-file',
          fileName: 'spec.md',
        },
      ],
      alsoSee: [],
      showMe:  'what-changed-since-signed-off',
      enabled: true,
    },
    plan: {
      name:    'Plan',
      model:   'opus',
      effort:  'high',
      context: [
        {
          kind:     'delivered-file',
          fileName: 'spec.md',
        },
        { kind: 'constitution' },
      ],
      delivers: [
        {
          fileName: 'plan.md',
          expects:  { kind: 'exactly-one' },
        },
      ],
      turnsUntilFirstDelivery: 75,
      howThePlanIsMade:        'in-a-conversation-with-you',
    },
    planApproval: {
      name:        'Approve the plan and test criteria',
      mustSignOff: [
        {
          kind:     'delivered-file',
          fileName: 'plan.md',
        },
      ],
      alsoSee: [],
      showMe:  'what-changed-since-signed-off',
      enabled: true,
    },
    ticket: {
      name:    'Ticket',
      model:   'opus',
      effort:  'medium',
      context: [
        { kind: 'constitution' },
      ],
      delivers: [
        {
          fileName: 'ticket.md',
          expects:  { kind: 'exactly-one' },
        },
      ],
      turnsUntilFirstDelivery: 75,
    },
    ticketApproval: {
      name:        'Approve the ticket',
      mustSignOff: [
        {
          kind:     'delivered-file',
          fileName: 'ticket.md',
        },
      ],
      alsoSee: [],
      showMe:  'what-changed-since-signed-off',
      enabled: true,
    },
  },
  buildPhase: {
    builder: {
      name:    'Builder',
      model:   'opus',
      effort:  'medium',
      context: [
        {
          kind:     'delivered-file',
          fileName: 'ticket.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'spec.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'plan.md',
        },
        { kind: 'constitution' },
      ],
      delivers:   [],
      boundTurns: 150,
    },
    buildGates: {
      name:           'Build gates',
      placedGateIds:  [],
      whenAGateFails: {
        kind:        'returns-the-work',
        atMostTimes: 2,
      },
      enabled: true,
    },
  },
  reviewPhase: {
    enabled:     false,
    reviewGates: {
      name:           'Review gates',
      placedGateIds:  [],
      whenAGateFails: {
        kind:        'returns-the-work',
        atMostTimes: 2,
      },
      enabled: true,
    },
    reviewer: {
      name:    'Reviewer',
      model:   'opus',
      effort:  'medium',
      context: [
        {
          kind:     'delivered-file',
          fileName: 'ticket.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'spec.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'plan.md',
        },
        { kind: 'constitution' },
      ],
      delivers:     [],
      boundTurns:   75,
      readsTheCode: true,
    },
    reReview: {
      name:    'Re-review',
      model:   'opus',
      effort:  'medium',
      context: [
        {
          kind:     'delivered-file',
          fileName: 'ticket.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'spec.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'plan.md',
        },
        { kind: 'constitution' },
      ],
      delivers:       [],
      boundTurns:     75,
      readsTheCode:   true,
      thresholdLines: 750,
    },
  },
  mergePhase: {
    codeApprover: 'airlock-only',
    codeApproval: {
      name:        'Approve the code',
      mustSignOff: [],
      alsoSee:     [
        {
          kind:     'delivered-file',
          fileName: 'spec.md',
        },
        {
          kind:     'delivered-file',
          fileName: 'ticket.md',
        },
      ],
      showMe:                             'what-changed-since-signed-off',
      askedAgainAfterMergeThresholdLines: 750,
    },
    airlockMerge: {
      name:           'Airlock merge',
      placedGateIds:  [],
      whenAGateFails: {
        kind:        'returns-the-work',
        atMostTimes: 2,
      },
      runMergeGates:                       true,
      reReviewAfterConflictThresholdLines: 750,
    },
  },
  hookPoints: [
    {
      hookPoint:       'after-the-ticket',
      standing:        'passed',
      pipelineVersion: null,
      hooks:           [],
    },
    {
      hookPoint:       'after-the-build',
      standing:        'ahead',
      pipelineVersion: 1,
      hooks:           [
        {
          hookId:     'hook-1',
          name:       'Example scan',
          workDoneBy: 'agent',
          model:      'sonnet',
          effort:     'medium',
          context:    [],
          codeAccess: 'snapshot',
          delivers:   [
            {
              fileName: 'scan.md',
              expects:  { kind: 'exactly-one' },
            },
          ],
          network:      { kind: 'does-not-reach' },
          boundTurns:   20,
          whenItSaysNo: { kind: 'never-blocks' },
        },
      ],
    },
  ],
};
