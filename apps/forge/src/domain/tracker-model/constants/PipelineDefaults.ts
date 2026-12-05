/**
 * What a pipeline means where it says nothing: each role's instruction list, the ticket documents the builder and the reviewer read, the
 * approvals that are on, the route a ticket is written by, and the step of a re-review threshold in lines; and what a new board's
 * definition holds before any version is applied.
 */
import type { TicketDocumentKind } from '../@types/EditedDocument.ts';
import type { HookPointName }      from '../@types/HookPoint.ts';
import type {
  CodeApprover,
  DeliversEntry,
  DocumentReadingRule,
  GateFailureAction,
  HowThePlanIsMade,
  InstructionEntry,
  IssuedIdentifiers,
  KeptByForgeFile,
  PipelineAgentRole,
  PipelineApproval,
  ShowMe,
  StepContextEntry,
  StepKey,
  TicketRoute,
  TicketWritingRoute
} from '../@types/Pipeline.ts';
import type { AgentPair } from '../@types/Ticket.ts';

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
  reviewer: Object.freeze({ spec: 'always', plan: 'always' }),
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

/** Today's launch defaults of each step's agent, so a new board launches as before; the Ticket step starts on the product owner's. */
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

/** The re-review threshold, the re-review after a conflict and Approve the code's threshold for asking again after the merge all start here. */
export const DEFAULT_RE_REVIEW_THRESHOLD_LINES = 750;

/** The lowest threshold, bound or count a definition may store. */
export const LOWEST_COUNT = 1;

/** A board's storage before it chooses one, and the storage of a ticket filed under no version. */
export const DEFAULT_TICKET_ARTIFACT_STORAGE_ID = 'files';

/** The ticket's own document on each route: the first Delivers entry of the route's first step. */
export const DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE: Readonly<Record<TicketRoute, string>> = Object.freeze({
  'single-ticket':  'ticket.md',
  'spec-then-plan': 'spec.md',
});

/** The plan's file and the test criteria a hook of the plan delivers, as the pipeline forge proposes names them. */
export const DEFAULT_PLAN_FILE_NAME = 'plan.md';

/** The planner's pages that show the change: at least one, and no more than a reader takes in beside the plan. */
export const DEFAULT_PLAN_ILLUSTRATIONS_AT_MOST = 5;
export const DEFAULT_TEST_CRITERIA_FILE_NAME = 'test-criteria.md';

/** What each agent step delivers in the pipeline forge proposes: the Ticket phase its documents, the builder and reviewers nothing. */
export const DEFAULT_DELIVERS_OF_STEP: Readonly<Record<AgentStepKey, readonly DeliversEntry[]>> = Object.freeze({
  'spec': Object.freeze<DeliversEntry[]>([{ fileName: DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['spec-then-plan'], expects: { kind: 'exactly-one' } }]),
  'plan': Object.freeze<DeliversEntry[]>([
    { fileName: DEFAULT_PLAN_FILE_NAME, expects: { kind: 'exactly-one' } },
    { fileName: 'illustration-*.html', expects: { kind: 'at-least-one', atMost: DEFAULT_PLAN_ILLUSTRATIONS_AT_MOST } },
    { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
  ]),
  'ticket':    Object.freeze<DeliversEntry[]>([{ fileName: DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['single-ticket'], expects: { kind: 'exactly-one' } }]),
  'builder':   Object.freeze<DeliversEntry[]>([]),
  'reviewer':  Object.freeze<DeliversEntry[]>([]),
  're-review': Object.freeze<DeliversEntry[]>([]),
});

/** The steps whose agent is bound in turns only until its first delivery, and those bound over their whole session. */
export type DocumentAgentStepKey = Extract<AgentStepKey, 'spec' | 'plan' | 'ticket'>;
export type BoundAgentStepKey = Extract<AgentStepKey, 'builder' | 'reviewer' | 're-review'>;

/** Spec, Ticket and Plan start here: the turns their agent may take before it delivers a first version. */
export const DEFAULT_TURNS_UNTIL_FIRST_DELIVERY = 75;

export const DEFAULT_BOUND_TURNS_OF_STEP: Readonly<Record<BoundAgentStepKey, number>> = Object.freeze({
  'builder':   150,
  'reviewer':  75,
  're-review': 75,
});

export const DEFAULT_HOW_THE_PLAN_IS_MADE: HowThePlanIsMade = 'in-a-conversation-with-you';

/** How often a red gate returns the work before its ticket is parked, until the person sets the gate step's own count. */
export const DEFAULT_GATE_RETURN_COUNT = 2;

export const DEFAULT_WHEN_A_GATE_FAILS: Readonly<GateFailureAction> = Object.freeze({ kind: 'returns-the-work', atMostTimes: DEFAULT_GATE_RETURN_COUNT });

const CONSTITUTION_ENTRY: StepContextEntry = Object.freeze({ kind: 'constitution' });

function deliveredFileEntryOf(fileName: string): StepContextEntry {
  return Object.freeze({ kind: 'delivered-file', fileName });
}

function codeReaderContextOf(): StepContextEntry[] {
  return [
    deliveredFileEntryOf(DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['single-ticket']),
    deliveredFileEntryOf(DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['spec-then-plan']),
    deliveredFileEntryOf(DEFAULT_PLAN_FILE_NAME),
    CONSTITUTION_ENTRY,
  ];
}

/**
 * What each agent step reads in the pipeline forge proposes: the constitution, the spec for Plan, and for the builder and the reviewers the
 * ticket's own document of both routes and the plan, the one a route does not deliver left dormant.
 */
export const DEFAULT_CONTEXT_OF_STEP: Readonly<Record<AgentStepKey, readonly StepContextEntry[]>> = Object.freeze({
  'spec':      Object.freeze([CONSTITUTION_ENTRY]),
  'plan':      Object.freeze([deliveredFileEntryOf(DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['spec-then-plan']), CONSTITUTION_ENTRY]),
  'ticket':    Object.freeze([CONSTITUTION_ENTRY]),
  'builder':   Object.freeze(codeReaderContextOf()),
  'reviewer':  Object.freeze(codeReaderContextOf()),
  're-review': Object.freeze(codeReaderContextOf()),
});

/** The name of each file forge keeps itself; `*` stands for the number of the review of the code whose notes it holds. */
export const FILE_NAME_OF_KEPT_BY_FORGE_FILE: Readonly<Record<KeptByForgeFile, string>> = Object.freeze({
  'meta.json':           'meta.json',
  'code-approval-notes': 'code-approval-notes-*.md',
});

/** The files forge keeps itself, which no Delivers entry names and which count as delivered by forge when two rows are compared. */
export const KEPT_BY_FORGE_FILE_NAMES: readonly string[] = Object.freeze(Object.values(FILE_NAME_OF_KEPT_BY_FORGE_FILE));

/** The notes of the reviews of the code exist only once the code was approved, so only a hook at these hook points may read them. */
export const HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES: readonly HookPointName[] = Object.freeze(['after-approve-the-code', 'after-the-merge']);

/** What an approval shows of a file asked again until the person chooses: the change since the version they signed off. */
export const DEFAULT_SHOW_ME: ShowMe = 'what-changed-since-signed-off';

export const NO_IDENTIFIERS_ISSUED: Readonly<IssuedIdentifiers> = Object.freeze({ hooks: 0, gates: 0, prepareSteps: 0 });

/** A new agent hook's pair, as its dialog starts it. */
export const NEW_AGENT_HOOK_PAIR: Readonly<AgentPair> = Object.freeze({ model: 'sonnet', effort: 'medium' });

export const NEW_AGENT_HOOK_BOUND_TURNS = 20;

export const NEW_SCRIPT_HOOK_BOUND_MINUTES = 1;

/** How often a hook that returns the work does so before its ticket is parked, until the person sets its own count. */
export const DEFAULT_HOOK_RETURN_COUNT = 2;

/** The only hook points whose hooks may change the code: after them the gates still run, and no person has signed the code off yet. */
export const HOOK_POINTS_WHERE_A_HOOK_MAY_CHANGE_THE_CODE: readonly HookPointName[] = Object.freeze(['after-the-build', 'after-the-review']);

/** Before them no code exists, so a hook there cannot read it. */
export const HOOK_POINTS_BEFORE_THE_CODE: readonly HookPointName[] = Object.freeze(['after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket']);
