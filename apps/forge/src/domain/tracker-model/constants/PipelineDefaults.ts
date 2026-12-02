/**
 * What a pipeline means where it says nothing: each role's instruction list, the ticket documents the builder and the reviewer read, the
 * approvals that are on, the route a ticket is written by, and the step of a re-review threshold in lines; and what a new board's
 * definition holds before any version is applied.
 */
import type {
  CodeApprover,
  DocumentReadingRule,
  InstructionEntry,
  IssuedIdentifiers,
  PipelineAgentRole,
  PipelineApproval,
  StepKey,
  TicketRoute,
  TicketWritingRoute
} from '../@types/Pipeline.ts';
import type { AgentPair }          from '../@types/Ticket.ts';
import type { TicketDocumentKind } from '../@types/TicketDocument.ts';

/** Also the lowest threshold a pipeline may store. */
export const RE_REVIEW_THRESHOLD_STEP_LINES = 50;

/** The list a role reads when its `instructions` are absent: an explicit list, even an empty one, replaces it. */
export const DEFAULT_INSTRUCTIONS_OF_ROLE: Readonly<Record<PipelineAgentRole, readonly InstructionEntry[]>> = Object.freeze({
  productOwner:       [{ kind: 'default-brief', role: 'productOwner' }],
  specAgent:          [{ kind: 'constitution' }, { kind: 'default-brief', role: 'specAgent' }],
  planAgent:          [{ kind: 'constitution' }, { kind: 'default-brief', role: 'planAgent' }],
  builder:            [{ kind: 'constitution' }, { kind: 'default-brief', role: 'builder' }],
  reviewer:           [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }],
  reReviewer:         [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'reReviewer' }],
  conflictReReviewer: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'conflictReReviewer' }],
  pipelineAgent:      [{ kind: 'constitution' }, { kind: 'default-brief', role: 'pipelineAgent' }],
  assistant:          [{ kind: 'default-brief', role: 'assistant' }],
});

/** The roles that read a ticket's documents; a re-reviewer and a conflict re-reviewer read the reviewer's rule. */
export type DocumentReadingRole = 'builder' | 'reviewer';

/** What each reading role reads where its `documents` are absent; the reviewer always reads the spec. */
export const DEFAULT_DOCUMENTS_OF_ROLE: Readonly<Record<DocumentReadingRole, Readonly<Record<TicketDocumentKind, DocumentReadingRule>>>> = Object.freeze({
  builder:  Object.freeze({ spec: 'always', plan: 'always' }),
  reviewer: Object.freeze({ spec: 'always', plan: 'if-person-approved' }),
});

/** The documents a role reads at its default rule whatever its pipeline stores: the reviewer checks the change against the spec's Acceptance. */
export const FIXED_DOCUMENTS_OF_ROLE: Readonly<Record<DocumentReadingRole, readonly TicketDocumentKind[]>> = Object.freeze({
  builder:  Object.freeze<TicketDocumentKind[]>([]),
  reviewer: Object.freeze<TicketDocumentKind[]>(['spec']),
});

/** An absent `tickets`, `spec` or `plan` approval is on; an absent `merge` approval is off. */
export const DEFAULT_APPROVALS: Readonly<Record<PipelineApproval, boolean>> = Object.freeze({
  tickets: true, merge: false, spec: true, plan: true
});

/** Absent, and with no pipeline, a ticket is written as one ticket. */
export const DEFAULT_TICKET_WRITING_ROUTE: TicketWritingRoute = 'one-ticket';

/** The steps an agent does; each holds a model and an effort. */
export type AgentStepKey = Extract<StepKey, 'spec' | 'plan' | 'ticket' | 'builder' | 'reviewer' | 're-review'>;

export const DEFAULT_STEP_NAME_OF_STEP: Readonly<Record<StepKey, string>> = Object.freeze({
  'spec':                               'Spec',
  'approve-the-spec':                   'Approve the spec',
  'plan':                               'Plan',
  'approve-the-plan-and-test-criteria': 'Approve the plan and test criteria',
  'ticket':                             'Ticket',
  'approve-the-ticket':                 'Approve the ticket',
  'builder':                            'Builder',
  'build-gates':                        'Build gates',
  'review-gates':                       'Review gates',
  'reviewer':                           'Reviewer',
  're-review':                          'Re-review',
  'approve-the-code':                   'Approve the code',
  'airlock-merge':                      'Airlock merge',
});

/** Today's launch defaults of the agent each step starts, so a new board launches as before; the ticket step's is the product owner's. */
export const DEFAULT_AGENT_PAIR_OF_STEP: Readonly<Record<AgentStepKey, Readonly<AgentPair>>> = Object.freeze({
  'spec':      Object.freeze({ model: 'sonnet', effort: 'medium' }),
  'plan':      Object.freeze({ model: 'opus', effort: 'high' }),
  'ticket':    Object.freeze({ model: 'opus', effort: 'medium' }),
  'builder':   Object.freeze({ model: 'opus', effort: 'medium' }),
  'reviewer':  Object.freeze({ model: 'opus', effort: 'medium' }),
  're-review': Object.freeze({ model: 'opus', effort: 'medium' }),
});

export const DEFAULT_TICKET_ROUTE: TicketRoute = 'single-ticket';

export const DEFAULT_CODE_APPROVER: CodeApprover = 'airlock-only';

/** The re-review threshold and the re-review after a conflict both start here. */
export const DEFAULT_RE_REVIEW_THRESHOLD_LINES = 750;

/** The lowest threshold, bound or count a definition may store. */
export const LOWEST_COUNT = 1;

export const NO_IDENTIFIERS_ISSUED: Readonly<IssuedIdentifiers> = Object.freeze({ hooks: 0, gates: 0, prepareSteps: 0 });
