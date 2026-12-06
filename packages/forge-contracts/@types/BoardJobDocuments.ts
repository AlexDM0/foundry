/**
 * The board document's jobs: each job on the board with its live facts, the jobs that left it, and what lies ahead of each open ticket.
 * Values only; a view words them.
 */
import type { JobState }                                            from '../constants/BoardVocabulary.ts';
import type { MONITOR_INTERRUPTION_CAUSES }                         from '../constants/MonitorInterruptionCauses.ts';
import type { AgentProgramRefusalCause }                            from './BoardAgentDocuments.ts';
import type { BoardJobOffersDocument, BoardJobStopHoldsDocument }   from './BoardReadingDocuments.ts';
import type { HookDocument, HookIdDocument, HookPointNameDocument } from './PipelineRecordDocuments.ts';


/** Why a job was last interrupted; `lease-ended`, `network-outage`, `forge-stopped` and `forge-crashed` wait for the user's resume. */
export type BoardInterruptionCause = (typeof MONITOR_INTERRUPTION_CAUSES)[number];

/** What the user asked of a live job: `stop` and `wind-down` hold its ticket, `fresh` stops it for a fresh agent on the same worktree. */
export type BoardJobStopRequest = 'stop' | 'wind-down' | 'fresh';

/** Whether a message sent now reaches the session between turns or waits behind the turn under way. */
export type BoardJobTurn = 'between-turns' | 'mid-turn';

export interface BoardLastToolCallDocument {
  readonly toolName:  string;
  /** `null` for a call logged before stamps, which shows no elapsed time. */
  readonly startedAt: string | null;
  /** True until the call's result arrives. */
  readonly running:   boolean;
}

export interface BoardSubagentDocument {
  readonly parentToolUseId: string;
  readonly toolCalls:       number;
  readonly lastToolCall:    BoardLastToolCallDocument | null;
  readonly tokens:          number;
  /** `running` while the parent call that spawned it has no result. */
  readonly state:           'running' | 'ended';
  /** The parent call's description; `null` without one. */
  readonly description:     string | null;
}

/** The newest line the session or the user said. */
export interface BoardSessionLastLineDocument {
  readonly role: 'assistant' | 'user';
  readonly text: string;
  /** `null` for a line logged before stamps. */
  readonly at:   string | null;
}

/** A gate or install line of the job that a crash or a reboot cut short, and which waits for the user's resume. */
export interface BoardLostLineDocument {
  readonly line:  'gate' | 'install';
  readonly cause: BoardInterruptionCause;
}

/** What the forge reads of a job's session as it runs. */
export interface BoardJobLiveFactsDocument {
  /** The session's API turns, the count its bound in turns is held against. */
  readonly calls:                  number;
  /** The job's bound in turns, recorded at its first launch; `null` for a job no bound holds. */
  readonly boundTurns:             number | null;
  readonly tokens:                 number;
  readonly toolCalls:              number;
  readonly lastToolCall:           BoardLastToolCallDocument | null;
  readonly subagents:              readonly BoardSubagentDocument[];
  readonly toolCallsWithSubagents: number;
  /** The passes in a row that found the session silent. */
  readonly silentSweeps:           number;
  /** `null` for a job with no agent session, and before its first line. */
  readonly turn:                   BoardJobTurn | null;
  /** The user's messages its session has not taken yet. */
  readonly messagesWaiting:        number;
  /** For an Assistant, product-owner or pipeline agent job only; `null` for every other job, and before the session said anything. */
  readonly lastLine:               BoardSessionLastLineDocument | null;
}

/** A product-owner job's intake: the user's request and, once the product owner gave one, its short title. */
export interface BoardJobIntakeDocument {
  readonly text:  string;
  readonly title: string | null;
}

/** The phase of the Airlock a merge job holds. */
export interface BoardJobAirlockDocument {
  readonly phase: string;
}

/** Why the job's session did not launch: the cause, the program the forge named, and the forge's sentence. */
export interface BoardJobNotLaunchedDocument {
  readonly cause:       AgentProgramRefusalCause;
  /** `null` when the forge named no program. */
  readonly programPath: string | null;
  readonly sentence:    string;
}

/** A job on the board. */
export interface BoardJobDocument {
  readonly id:            string;
  readonly kind:          string;
  /** `null` for a merge or constitution commit job, which runs no agent of its own. */
  readonly role:          string | null;
  readonly ticketIds:     readonly string[];
  readonly state:         JobState;
  /** From 1; a fresh agent after a failed pass is a new job one attempt on. */
  readonly attempt:       number;
  /** The newest child instance spawned or to spawn, from 1. */
  readonly childInstance: number;
  /** The resumes after a crash so far; two are automatic, and the user's resume gives them back. */
  readonly crashResumes:  number;
  /** The stamp of the job's newest launch, only ever shown; `null` while launching or when the log lost it. */
  readonly launchedAt:    string | null;
  /** `null` unless the job holds its target's Airlock. */
  readonly airlock:       BoardJobAirlockDocument | null;
  /** The cause of the job's last interruption, which stays once the job resumes; `null` on a job never interrupted. */
  readonly interruption:  BoardInterruptionCause | null;
  /** `null` unless a lost line of the job waits for the user's resume. */
  readonly lostLine:      BoardLostLineDocument | null;
  /** Set once the user asked the job to stop, wind down or make way for a fresh agent: the job is stopping. */
  readonly stopRequest:   BoardJobStopRequest | null;
  /** On a product-owner job only. */
  readonly intake:        BoardJobIntakeDocument | null;
  /** Set while the job's launch stands refused for its agent's program: the forge does not try it again until that changes. From forge 4.1. */
  readonly notLaunched:   BoardJobNotLaunchedDocument | null;
  readonly live:          BoardJobLiveFactsDocument;
  readonly stopHolds:     BoardJobStopHoldsDocument;
  readonly offers:        BoardJobOffersDocument;
}

/** A job that left the board, and how it ended. */
export interface BoardEndedJobDocument {
  readonly id:        string;
  readonly kind:      string;
  readonly role:      string | null;
  readonly ticketIds: readonly string[];
  readonly attempt:   number;
  readonly outcome:   string;
  /** What ended it, worded by the forge; `null` when the outcome says it all. */
  readonly cause:     string | null;
  readonly endedAt:   string;
}

/**
 * A step of a ticket's journey. A `jobId` names the live job doing the step, `null` while none is. A `target` is `null` when the forge
 * reads no merge targets.
 */
export type BoardTicketForecastStepDocument =
  /** A ticket waiting at a hook point: nothing else starts on it until it leaves. From forge 6.3. */
  | { readonly kind: 'at-hook-point'; readonly hookPoint: HookPointNameDocument }
  /** A hook of that wait still to pass, in the order the hooks run; `jobId` names its live run. From forge 6.3. */
  | { readonly kind: 'hook-run'; readonly hookPoint: HookPointNameDocument; readonly hookId: HookIdDocument; readonly jobId: string | null }
  | { readonly kind: 'build'; readonly attempt: number; readonly jobId: string | null }
  /** `gateNames`: the build phase's gates in run order, which judge a build. */
  | { readonly kind: 'customs-and-gates'; readonly gateNames: readonly string[]; readonly jobId: string | null }
  | { readonly kind: 'review'; readonly round: number; readonly jobId: string | null }
  | { readonly kind: 'merge-approval'; readonly target: string | null }
  | { readonly kind: 'land'; readonly target: string | null }
  | { readonly kind: 'integrate'; readonly target: string | null; readonly track: string }
  /** A ticket landed on its track: it is delivered when the track merges to main. */
  | { readonly kind: 'await-merge-with-main'; readonly track: string };

/**
 * Where a hook of a ticket's wait stands: due to run, its run going on, passed (a yes, a no or a run that could not run that does not stop
 * the ticket, or the user's move past), or stopped on a no that halts for the user or a run that could not run. From forge 6.3.
 */
export type BoardHookStandingDocument = 'due' | 'running' | 'passed' | 'said-no' | 'could-not-run';

/** How a hook's run ended; any end that reached no verdict is `could-not-run`. From forge 6.3. */
export type BoardHookRunOutcomeDocument = 'said-yes' | 'said-no' | 'could-not-run';

/**
 * The user's moves on a hook a ticket waits on, each a command of its own: run again and move past from forge 6.3, and from forge 7.2 the
 * accept of a red, the one way past a no.
 */
export type BoardHookMoveKindDocument = 'ticket-hook-run-again' | 'ticket-hook-move-past' | 'ticket-hook-red-accept';

/** One run of a hook, a job of its own whose id is the run's identity. From forge 6.3. */
export interface BoardHookRunDocument {
  readonly jobId:      string;
  /** Only ever shown. */
  readonly launchedAt: string;
  /** `null` while the run goes on. */
  readonly outcome:    BoardHookRunOutcomeDocument | null;
  /** Why it could not run, as its end named it; `null` for a verdict, and for an end that named none. */
  readonly cause:      string | null;
  /** What a hook's agent found with its no; empty otherwise. */
  readonly findings:   readonly string[];
  /** `null` while the run goes on; only ever shown. */
  readonly endedAt:    string | null;
}

/** The user's run again or move past of the hook, with who and why, as the log keeps it. From forge 6.3. */
export interface BoardHookMoveByHandDocument {
  readonly kind:   BoardHookMoveKindDocument;
  readonly by:     string;
  readonly reason: string;
  /** Only ever shown. */
  readonly at:     string;
}

/** The user's accept of a hook's red at this wait: the run whose no was let through, by whom and why, as the log keeps it. From forge 7.2. */
export interface BoardHookRedAcceptDocument {
  readonly jobId:  string;
  readonly by:     string;
  readonly reason: string;
  /** Only ever shown. */
  readonly at:     string;
}

/** A hook of a ticket's wait, as the version the ticket entered with holds it, with where it stands and what happened to it at this wait. */
export interface BoardTicketHookDocument {
  readonly hook:         HookDocument;
  readonly standing:     BoardHookStandingDocument;
  /** Set with `could-not-run`: why, as the run's end named it; `null` otherwise, and for an end that named none. */
  readonly cause:        string | null;
  /** Set with `said-no`: the findings of the no that halts for the user, from forge 7.2 a script's last lines of output; empty otherwise. */
  readonly findings:     readonly string[];
  /** Its runs at this wait, oldest first. */
  readonly runs:         readonly BoardHookRunDocument[];
  /** The user's moves on it at this wait, oldest first. */
  readonly movesByHand:  readonly BoardHookMoveByHandDocument[];
  /**
   * The user's moves forge takes on it now: running a hook whose run ended with no yes again, moving the ticket past one that is due or could
   * not run, and from forge 7.2 accepting the red of one whose no halts the ticket.
   */
  readonly offers:       readonly BoardHookMoveKindDocument[];
  /** From forge 7.2, the reds the user accepted at this wait, oldest first. */
  readonly redsAccepted: readonly BoardHookRedAcceptDocument[];
}

/** A ticket waiting at a hook point: which, since when, the version whose hooks it entered with, and those hooks in run order. From forge 6.3. */
export interface BoardTicketHookPointDocument {
  readonly hookPoint:       HookPointNameDocument;
  /** Only ever shown. */
  readonly enteredAt:       string;
  /** `null` while no version was applied. */
  readonly pipelineVersion: number | null;
  readonly hooks:           readonly BoardTicketHookDocument[];
}

/** An open ticket that waits on the forecast's ticket, with the other tickets it still waits on. */
export interface BoardTicketDependentDocument {
  readonly ticketId:                string;
  readonly stillWaitingOnTicketIds: readonly string[];
}

/** An open ticket's steps to its landing and the tickets waiting on it. */
export interface BoardTicketForecastDocument {
  readonly ticketId:         string;
  /** From the step under way, or the next one, to the landing. */
  readonly steps:            readonly BoardTicketForecastStepDocument[];
  /** `0` while the first step is under way; `null` while nothing runs on the ticket. */
  readonly currentStepIndex: number | null;
  readonly dependents:       readonly BoardTicketDependentDocument[];
}
