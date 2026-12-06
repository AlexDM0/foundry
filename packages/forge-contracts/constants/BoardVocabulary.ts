/**
 * The values of the unions the board document carries that a view iterates or compares, each as a list in forge's own order and its
 * type, and the unions no view iterates as types only. The status lists name `committed` for the state in which an agent may pick a
 * ticket up at any moment.
 */

export const TICKET_STATUSES = ['draft', 'ready-for-review', 'committed', 'in-progress', 'in-review', 'reviewed', 'delivered', 'abandoned'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ['low', 'normal', 'high'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_TYPES = ['ticket', 'bug', 'research'] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

/** The expected change in code lines, comments and docs not counted: XS ≤ 20, S ≤ 100, M ≤ 300, L ≤ 750, XL ≤ 1500, XXL beyond. */
export const TICKET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export type TicketSize = (typeof TICKET_SIZES)[number];

/** A task row's status; `paused` and `re-review` are reached only by a row, never by a ticket. */
export const TASK_STATUSES = ['committed', 'in-progress', 'paused', 'in-review', 're-review', 'reviewed', 'delivered', 'abandoned'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/**
 * What a row, or a ticket through its row, shows: its status, except that an in-review row of an in-review ticket is `reviewing`. A draft
 * ticket has no row and shows `draft`, and a ticket ready for review shows `ready-for-review`.
 */
export const DISPLAY_STATES = [
  'draft',
  'ready-for-review',
  'committed',
  'in-progress',
  'paused',
  'in-review',
  'reviewing',
  're-review',
  'reviewed',
  'delivered',
  'abandoned',
] as const;
export type DisplayState = (typeof DISPLAY_STATES)[number];

/** `waiting` while any question is open, `researching` when none is and the draft is claimed, `resumable` when nobody holds it. */
export const DRAFT_STATES = ['waiting', 'researching', 'resumable'] as const;
export type DraftState = (typeof DRAFT_STATES)[number];

export const JOB_STATES = [
  'launching',
  'preparing',
  'running',
  'waiting-for-answer',
  'interrupted',
  'awaiting-answer',
  'in-customs',
  'gating',
  'merging',
  'landing',
  'stopping',
] as const;
export type JobState = (typeof JOB_STATES)[number];

/** Build is what a builder passes to be reviewed, review what a reviewer keeps green, merge what runs after main is merged in. */
export const GATE_PHASES = ['build', 'review', 'merge'] as const;
export type GatePhase = (typeof GATE_PHASES)[number];

/** The roles a pipeline sets, in the order the flow draws their steps. */
export const PIPELINE_AGENT_ROLES = [
  'productOwner',
  'specAgent',
  'planAgent',
  'builder',
  'reviewer',
  'reReviewer',
  'conflictReReviewer',
  'pipelineAgent',
  'assistant',
] as const;
export type PipelineAgentRole = (typeof PIPELINE_AGENT_ROLES)[number];

/** The efforts an agent runs at, lowest first; an effort's meter level is its position plus one. */
export const AGENT_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type AgentEffort = (typeof AGENT_EFFORTS)[number];

/** The model tiers an agent runs on, in the order a step offers them. */
export const AGENT_MODELS = ['haiku', 'sonnet', 'opus', 'fable'] as const;
export type AgentModel = (typeof AGENT_MODELS)[number];

/** How a ticket is written: `one-ticket` is the product owner's ticket body; `spec-then-plan` adds a spec and a plan, each with its agent. */
export const TICKET_WRITING_ROUTES = ['one-ticket', 'spec-then-plan'] as const;
export type TicketWritingRoute = (typeof TICKET_WRITING_ROUTES)[number];

/** The documents of a ticket in the spec-then-plan route, in pipeline order: where two disagree, the later one wins. */
export const TICKET_DOCUMENT_KINDS = ['spec', 'plan'] as const;
export type TicketDocumentKind = (typeof TICKET_DOCUMENT_KINDS)[number];

/** Which version of a document a builder or reviewer reads: the approved head, the version a person approved, or none. */
export const DOCUMENT_READING_RULES = ['always', 'if-person-approved', 'never'] as const;
export type DocumentReadingRule = (typeof DOCUMENT_READING_RULES)[number];

/** Whether a document agent's edit waits for the user's Apply or applies on arrival. */
export const PROPOSAL_MODES = ['ask-first', 'auto-apply'] as const;
export type ProposalMode = (typeof PROPOSAL_MODES)[number];

/**
 * Where a ticket being written stands, from forge 4.4: the spec-then-plan route's stages, then a ticket that waits for its review on either
 * route.
 */
export const DRAFT_STAGES = ['spec', 'spec-review', 'plan', 'plan-review', 'ticket-review'] as const;
export type DraftStage = (typeof DRAFT_STAGES)[number];

/** What of a draft's stage waits on the user, from forge 4.4: an agent's question, an agent's edit that waits for Apply, or the approval. */
export const DRAFT_WAITS = ['answer', 'proposal', 'approval'] as const;
export type DraftWait = (typeof DRAFT_WAITS)[number];

/** Where a document stands: `out-of-date` is a plan approved on a spec version that is no longer the spec's approved head. */
export const DOCUMENT_STANDINGS = ['unwritten', 'drafting', 'awaiting-review', 'approved', 'changed-since-approval', 'out-of-date'] as const;
export type DocumentStanding = (typeof DOCUMENT_STANDINGS)[number];

/** A message to a document agent: `queued` until Hephaestus writes it to the session; only a queued one can be withdrawn. */
export const DOCUMENT_MESSAGE_STATES = ['queued', 'sent', 'applied', 'withdrawn'] as const;
export type DocumentMessageState = (typeof DOCUMENT_MESSAGE_STATES)[number];

/** An agent's proposed edit: `conflicted` when its original lines no longer stand at the head. */
export const DOCUMENT_PROPOSAL_STATES = ['proposed', 'applied', 'discarded', 'conflicted'] as const;
export type DocumentProposalState = (typeof DOCUMENT_PROPOSAL_STATES)[number];

/** Both kinds run the board's gates. */
export type BoardTrackKindDocument        = 'normal' | 'proto';
/** The two tickets a track's own commands file. */
export type BoardTrackMergeKindDocument   = 'merge-to-main' | 'bring-main-in';
/** `merging-to-main`: an open merge-to-main ticket freezes the track. */
export type BoardTrackStateDocument       = 'open' | 'merging-to-main';
/** Whether a ticket's newest green was judged by the gate set its track runs now. */
export type BoardTicketGateSetDocument    = 'current' | 'an-earlier-set' | 'none-yet';
export type BoardTrackCommandKindDocument = 'track-merge-to-main' | 'track-bring-main-in' | 'track-kind-set' | 'track-kind-switch-cancel';

/** From forge 7.2, where a ticket at Approve the code stands: the choice before the review, the bring-up, a stalled one, the review, its end. */
export const CODE_APPROVAL_STAGES = ['choosing', 'bringing-up', 'bring-up-stalled', 'in-review', 'signed-off', 'moved-by-hand'] as const;
export type CodeApprovalStage = (typeof CODE_APPROVAL_STAGES)[number];

/** From forge 7.2, how a review of the code started: at once, as it is, after its bring-up, or after an abandoned one. */
export const CODE_REVIEW_STARTS = ['up-to-date', 'as-it-is', 'brought-up-to-date', 'bring-up-abandoned'] as const;
export type CodeReviewStart = (typeof CODE_REVIEW_STARTS)[number];

/** From forge 7.2, why a bring-up was abandoned. */
export const BRING_UP_ABANDON_CAUSES = ['red-past-its-count', 'cannot-resolve', 'review-as-it-was-before', 'stopped-by-user'] as const;
export type BringUpAbandonCause = (typeof BRING_UP_ABANDON_CAUSES)[number];

/** From forge 7.2, why the code is put before the user again: an agent's change at the merge, or a commit after the sign-off. */
export const CODE_ASKED_AGAIN_CAUSES = ['agent-change-at-the-merge', 'changed-after-the-sign-off'] as const;
export type CodeAskedAgainCause = (typeof CODE_ASKED_AGAIN_CAUSES)[number];

/** From forge 7.2, each fact the approval of the code asks the user to confirm before the commit is taken. */
export const CODE_APPROVAL_CONFIRMS = ['uncommitted-changes', 'not-descending-from-the-review-start'] as const;
export type CodeApprovalConfirm = (typeof CODE_APPROVAL_CONFIRMS)[number];

/** From forge 7.2, the one fact going back from a stalled bring-up asks to confirm: the worktree's uncommitted changes are dropped. */
export const BRING_UP_ABANDON_CONFIRMS = ['drops-uncommitted-changes'] as const;
export type BringUpAbandonConfirm = (typeof BRING_UP_ABANDON_CONFIRMS)[number];

/** From forge 7.6, where one gate of a bring-up's run stands; a gate after a red one never runs and stays `waiting`. */
export const BRING_UP_GATE_STANDINGS = ['waiting', 'running', 'passed', 'failed', 'cannot-run'] as const;
export type BringUpGateStanding = (typeof BRING_UP_GATE_STANDINGS)[number];

/** From forge 7.2, whether one commit holds another in its history; `unknown` where git cannot tell. */
export type CommitDescentDocument = 'descends' | 'does-not-descend' | 'unknown';
