/**
 * The jobs of a forge's board as the page reads them: each live job with its facts, the stop holds and the offers the forge serves for it, the
 * jobs that left the board, each open ticket's forecast, a ticket's wait at a hook point with its hooks' runs, and the merge queue.
 */
import type { BoardJobNotLaunchedDocument }                                        from './BoardAgentDocuments.ts';
import type { BoardHookDocument, BoardHookIdDocument, BoardHookPointNameDocument } from './BoardPipelineRecordDocuments.ts';
import type {
  BoardHookMoveKind,
  BoardHookRunOutcome,
  BoardHookStanding,
  BoardInterruptionCause,
  BoardJobState,
  BoardJobStopMode,
  BoardJobStopRequest,
  BoardJobTurn,
  BoardLostLineKind,
  BoardMergePrediction,
  BoardResumeWait,
  BoardSessionLineRole,
  BoardSubagentState,
  BoardTicketPriority,
} from './BoardVocabulary.ts';

export interface BoardLastToolCallDocument {
  readonly toolName:  string;
  readonly startedAt: string | null;
  readonly running:   boolean;
}

export interface BoardSubagentDocument {
  readonly parentToolUseId: string;
  readonly toolCalls:       number;
  readonly lastToolCall:    BoardLastToolCallDocument | null;
  readonly tokens:          number;
  readonly state:           BoardSubagentState;
  readonly description:     string | null;
}

export interface BoardSessionLastLineDocument {
  readonly role: BoardSessionLineRole;
  readonly text: string;
  readonly at:   string | null;
}

/** A gate or install line a crash or a reboot cut short, which waits for the user's resume. */
export interface BoardLostLineDocument {
  readonly line:  BoardLostLineKind;
  readonly cause: BoardInterruptionCause;
}

export interface BoardJobLiveFactsDocument {
  readonly calls:                  number;
  readonly callBudget:             number | null;
  readonly tokens:                 number;
  readonly toolCalls:              number;
  readonly lastToolCall:           BoardLastToolCallDocument | null;
  readonly subagents:              readonly BoardSubagentDocument[];
  readonly toolCallsWithSubagents: number;
  readonly silentSweeps:           number;
  readonly turn:                   BoardJobTurn | null;
  readonly messagesWaiting:        number;
  readonly lastLine:               BoardSessionLastLineDocument | null;
}

export interface BoardJobIntakeDocument {
  readonly text:  string;
  readonly title: string | null;
}

/** What the job accepts now. */
export interface BoardJobOffersDocument {
  readonly stopModes:    readonly BoardJobStopMode[];
  readonly takesFresh:   boolean;
  readonly takesMessage: boolean;
}

/** The hold each stop mode leaves on the job's tickets, as the forge words it. */
export interface BoardJobStopHoldsDocument {
  readonly stop:     string;
  readonly windDown: string;
}

export interface BoardJobDocument {
  readonly id:            string;
  readonly kind:          string;
  readonly role:          string | null;
  readonly ticketIds:     readonly string[];
  readonly state:         BoardJobState;
  readonly attempt:       number;
  readonly childInstance: number;
  readonly crashResumes:  number;
  readonly launchedAt:    string | null;
  /** The Airlock phase the job holds; `null` unless it holds its target's Airlock. */
  readonly airlockPhase:  string | null;
  readonly interruption:  BoardInterruptionCause | null;
  readonly lostLine:      BoardLostLineDocument | null;
  /** What the job follows while it waits for a resume, as the forge serves it; `null` for a job that waits for none. */
  readonly waitsFor:      BoardResumeWait | null;
  readonly stopRequest:   BoardJobStopRequest | null;
  readonly intake:        BoardJobIntakeDocument | null;
  /** Set while the job's launch stands refused for its agent's program: the forge does not try it again until that changes. */
  readonly notLaunched:   BoardJobNotLaunchedDocument | null;
  readonly live:          BoardJobLiveFactsDocument;
  readonly stopHolds:     BoardJobStopHoldsDocument;
  readonly offers:        BoardJobOffersDocument;
}

export interface BoardEndedJobDocument {
  readonly id:        string;
  readonly kind:      string;
  readonly role:      string | null;
  readonly ticketIds: readonly string[];
  readonly attempt:   number;
  readonly outcome:   string;
  readonly cause:     string | null;
  readonly endedAt:   string;
}

export type BoardForecastStepDocument =
  | { readonly kind: 'at-hook-point'; readonly hookPoint: BoardHookPointNameDocument }
  /** A hook of that wait still to pass, in run order; `jobId` names its live run. */
  | { readonly kind: 'hook-run'; readonly hookPoint: BoardHookPointNameDocument; readonly hookId: BoardHookIdDocument; readonly jobId: string | null }
  | { readonly kind: 'build'; readonly attempt: number; readonly jobId: string | null }
  | { readonly kind: 'customs-and-gates'; readonly gateNames: readonly string[]; readonly jobId: string | null }
  | { readonly kind: 'review'; readonly round: number; readonly jobId: string | null }
  | { readonly kind: 'merge-approval'; readonly target: string | null }
  | { readonly kind: 'land'; readonly target: string | null }
  | { readonly kind: 'integrate'; readonly target: string | null; readonly track: string }
  /** A ticket landed on its track: it is delivered when the track merges to main. */
  | { readonly kind: 'await-merge-with-main'; readonly track: string };

export interface BoardTicketDependentDocument {
  readonly ticketId:                string;
  readonly stillWaitingOnTicketIds: readonly string[];
}

export interface BoardTicketForecastDocument {
  readonly ticketId:         string;
  readonly steps:            readonly BoardForecastStepDocument[];
  readonly currentStepIndex: number | null;
  readonly dependents:       readonly BoardTicketDependentDocument[];
}

export interface BoardMergeCandidateDocument {
  readonly ticketId:        string;
  readonly priority:        BoardTicketPriority;
  readonly againstTarget:   BoardMergePrediction;
  /** `null` when the prediction failed. */
  readonly conflictedFiles: readonly string[] | null;
}

export interface BoardMergeQueueEntryDocument extends BoardMergeCandidateDocument {
  readonly conflictsCaused: number;
}

export interface BoardAirlockHolderDocument {
  readonly jobId:     string;
  readonly ticketIds: readonly string[];
  readonly phase:     string;
}

export interface BoardMergeTargetDocument {
  readonly target:                 string;
  readonly holder:                 BoardAirlockHolderDocument | null;
  readonly order:                  readonly BoardMergeQueueEntryDocument[];
  readonly waitingForMerge:        readonly BoardMergeCandidateDocument[];
  readonly pairwiseConflicts:      readonly (readonly [string, string])[];
  readonly targetMovedDecisionIds: readonly string[];
}

export interface BoardMergeQueueDocument {
  readonly queuedTicketIds: readonly string[];
  readonly targets:         readonly BoardMergeTargetDocument[];
}

/** One run of a hook, a job of its own whose id is the run's identity; `outcome` and `endedAt` are `null` while it goes on. */
export interface BoardHookRunDocument {
  readonly jobId:      string;
  readonly launchedAt: string;
  readonly outcome:    BoardHookRunOutcome | null;
  readonly cause:      string | null;
  readonly findings:   readonly string[];
  readonly endedAt:    string | null;
}

/** User's run again or move past of a hook, with who and why. */
export interface BoardHookMoveByHandDocument {
  readonly kind:   BoardHookMoveKind;
  readonly by:     string;
  readonly reason: string;
  readonly at:     string;
}

/** The user's accept of a hook's red: the run whose no was let through, by whom and why; `at` is only ever shown. */
export interface BoardHookRedAcceptDocument {
  readonly jobId:  string;
  readonly by:     string;
  readonly reason: string;
  readonly at:     string;
}

/** A hook of a ticket's wait as its version holds it, where it stands, its runs and User's moves at this wait, and the moves forge takes now. */
export interface BoardTicketHookDocument {
  readonly hook:          BoardHookDocument;
  readonly standing:      BoardHookStanding;
  /** Set with `could-not-run`. */
  readonly cause:         string | null;
  /** Set with `said-no`. */
  readonly findings:      readonly string[];
  readonly runs:          readonly BoardHookRunDocument[];
  readonly movesByHand:   readonly BoardHookMoveByHandDocument[];
  readonly offers:        readonly BoardHookMoveKind[];
  /** The reds the user accepted at this wait, oldest first. */
  readonly redsAccepted?: readonly BoardHookRedAcceptDocument[];
}

/** A ticket waiting at a hook point, with the hooks of the list it entered with in run order. */
export interface BoardTicketHookPointDocument {
  readonly hookPoint:       BoardHookPointNameDocument;
  readonly enteredAt:       string;
  /** `null` while no version was applied. */
  readonly pipelineVersion: number | null;
  readonly hooks:           readonly BoardTicketHookDocument[];
}
