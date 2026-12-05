/**
 * What the Playbook derives from the board and Hephaestus's observations: each step a change `PlaybookMoves.followPlaybook` applies in
 * the hold, so a step lost to a crash is derived again on the next pass.
 */
import type { CodeBranchReading, CodeReviewStart }                          from './CodeApproval.ts';
import type { DecisionKind, DecisionQuestion }                              from './Decision.ts';
import type { TicketDocumentKind }                                          from './EditedDocument.ts';
import type { IncidentDefaultCause, IncidentDeliveryTurn, IncidentOpening } from './Incident.ts';
import type { DocumentAgentFile }                                           from './Job.ts';
import type { HookId }                                                      from './Pipeline.ts';

/**
 * `hook-returns-spent`: a hook's no past its count; the ticket is parked at its hook point and keeps it. `gate-halts-for-you`: the first red
 * of a gate step set to halt for User.
 */
export type ParkCause = 'failed-passes' | 'red-resumes-spent' | 'gate-halts-for-you' | 'hook-returns-spent';

/** A decision code opens from the facts; its questions are worded by the caller, never by the policy. */
export interface DecisionDraft {
  kind:      DecisionKind;
  ticketIds: readonly string[];
  jobId:     string | null;
}

export interface DecisionWording {
  questions: readonly Readonly<DecisionQuestion>[];
  context:   string;
}

export type PlaybookStep =
  // `base` is where a fresh worktree forks off, `target` where the ticket lands: they differ only for a merge-to-main ticket.
  | { kind: 'launch-build'; ticketId: string; attempt: number; base: string; target: string }
  | { kind: 'launch-review'; ticketId: string; round: number; target: string }
  // `instructed`: User's resume, or an answer to the job's question, came after its newest interruption; it sets `crashResumes` back to 0.
  | { kind: 'resume-job'; jobId: string; instructed: boolean }
  // Only an Assistant that went down: ended `replaced`, and a fresh one boots.
  | { kind: 'replace-job'; jobId: string }
  // A product owner past the crash bound while its question is open waits for the answer with no process.
  | { kind: 'await-answer'; jobId: string }
  // A product owner past the bound whose questions are answered: a fresh session takes its drafts and the answers, never a resume.
  | { kind: 'refresh-intake'; jobId: string }
  // A review waiting `awaiting-answer` whose `waiver` decision User answered: Hephaestus acts on the answers, as it needs the job folder.
  | { kind: 'act-on-waiver-answer'; jobId: string; answers: readonly string[] }
  | { kind: 'boot-assistant' }
  // An open decision of a kind that retired: the one-shot pipeline proposal.
  | { kind: 'withdraw-retired-decision'; decisionId: string }
  // `jobId` names a job interrupted on a red handoff with its resumes spent, which ends `failed` as its ticket parks.
  | { kind: 'park'; ticketId: string; cause: ParkCause; jobId?: string }
  | { kind: 'open-decision'; decision: DecisionDraft }
  | { kind: 'open-incident'; incident: IncidentOpening }
  | { kind: 'default-incident'; incidentId: string; cause: IncidentDefaultCause }
  | { kind: 'pause-hephaestus'; cause: 'outage' }
  // A ticket a board slot would launch now, which waits because no machine-wide agent slot is free; it changes nothing.
  | { kind: 'await-machine-slot'; ticketId: string }
  // A ticket in the spec-then-plan route whose document needs its agent: a first write or a queued message.
  | { kind: 'launch-document-agent'; ticketId: string; document: TicketDocumentKind }
  // A message queued in the session of a ticket's file that is no spec or plan, which starts a turn of the file's agent.
  | { kind: 'launch-document-agent'; ticketId: string; document: null; agent: DocumentAgentFile }
  // A ticket whose hooks at its hook point have passed leaves it, its exit's move made in the same change; it launches at the next pass.
  | { kind: 'leave-hook-point'; ticketId: string; how: 'passed' }
  // The next hook of a waiting ticket is due: its run launches, a job whose id is the run's identity.
  | { kind: 'launch-hook-run'; ticketId: string; hookId: HookId }
  // The next hook said no and returns the work within its count: the ticket leaves its hook point back to the step before it.
  | { kind: 'return-hook-work'; ticketId: string; hookId: HookId }
  // A ticket at Approve the code whose review starts now: its branch not behind, or a bring-up ended; `commit` is the branch's commit.
  | { kind: 'start-code-review'; ticketId: string; how: CodeReviewStart; commit: string; commitsBehind: number | null }
  // User asked for the branch to be brought up to date: Hephaestus launches the bring-up in the same hold, as it needs the last worker.
  | { kind: 'launch-bring-up'; ticketId: string };

/** What Hephaestus saw outside the board, passed in as values so the policy reaches no git, process or file. */
export interface PlaybookObservations {
  mainLine:                     string;
  /** A track ticket's work goes to this prefix followed by its track's epic key. */
  trackBranchPrefix:            string;
  installVersionChanged:        boolean;
  /** The tickets whose branch changed agent configuration. */
  ticketIdsTouchingAgentConfig: readonly string[];
  /** The Assistant turns that closed, an incident delivered in one of them taking its default. */
  closedDeliveryTurns:          readonly IncidentDeliveryTurn[];
  /** The Assistant turns still open that reached their call budget: an incident delivered in one takes its default, cause `turn-budget`. */
  budgetSpentDeliveryTurns:     readonly IncidentDeliveryTurn[];
  /** The live Assistant's session has reached a `result`, which ends a run of failed boots. */
  assistantHasAnswered:         boolean;
  /** A sweep asks for one more boot past the failed-boot bound; never set in the pass a boot failed. */
  assistantBootRetryDue:        boolean;
  /** The machine-wide agent slots this Hephaestus reserved for the pass; absent where no machine limit applies. */
  machineAgentSlotsFree?:       number;
  /** The branch of each ticket at Approve the code as git reads it; a ticket with none starts no review and launches no bring-up. */
  codeBranchReadings?:          ReadonlyMap<string, CodeBranchReading>;
  /** The resumes each job's red handoff allows, as its hold wrote them; a job with none written reads the lifecycle's own. */
  redResumesAllowedByJobId?:    ReadonlyMap<string, number>;
}
