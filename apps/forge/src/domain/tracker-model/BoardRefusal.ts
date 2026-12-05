/** Why the Board refused a change: a reason code and the facts, never a sentence. The caller words it. */
import type { DocumentMessageState, DocumentProposalState } from './@types/ArtifactSession.ts';
import type { CodeApprovalStage }                           from './@types/CodeApproval.ts';
import type { TicketDocumentKind }                          from './@types/EditedDocument.ts';
import type { GatePhase }                                   from './@types/GatePhase.ts';
import type { GateProfilesProblem }                         from './@types/GateProfilesProblem.ts';
import type { HookPointName }                               from './@types/HookPoint.ts';
import type {
  JobKind,
  JobMoveTarget,
  JobState,
  RetiredJobKind
} from './@types/Job.ts';
import type {
  BoardDocument,
  CopyableAgentStep,
  HookId,
  PipelineUpdateRequestState,
  StepKey
} from './@types/Pipeline.ts';
import type { PipelineProblem }                      from './@types/PipelineProblem.ts';
import type { PipelineSetupStep, SetupContinueHold } from './@types/PipelineSetup.ts';
import type { PipelineSetupProblem }                 from './@types/PipelineSetupProblem.ts';
import type { TaskStatus }                           from './@types/Task.ts';
import type {
  IncompleteTicket,
  AgentPair,
  TicketPriority,
  TicketSize,
  TicketStatus,
  TicketType,
  RowedTicketStatus
} from './@types/Ticket.ts';
import type { TrackKind }          from './@types/Track.ts';
import type { OptionNotesProblem } from './utils/OptionConsequencesUtil.ts';

/** What a choke point refused for a ticket waiting at its hook point; the move its exit makes once the hooks have passed. */
export type HookPointGuardedMove =
  | 'launch-job'
  | 'run-job'
  | 'queue-for-merge'
  | 'move-status'
  | 'approve-document'
  | 'claim'
  | 'enter-hook-point';

/** User's two moves on a hook a ticket waits on: run it again, or move the ticket past it. */
export type HookMoveByHand = 'run-again' | 'move-past';

/** Every move User makes on a hook a ticket waits on: the two moves by hand and the accept of the red of a hook that halts for User. */
export type HookMoveOfUser = HookMoveByHand | 'accept-red';

export type BoardRefusalDetail =
  | { reason: 'unknown-task'; taskId: number }
  | { reason: 'ticket-owned-row'; taskId: number; ticketId: string; targetStatus: Exclude<TaskStatus, 'paused'> }
  | { reason: 'ticket-already-has-row'; ticketId: string; taskId: number; taskName: string }
  | { reason: 'ticket-id-already-filed'; ticketId: string }
  | { reason: 'task-belongs-to-another-ticket'; taskId: number; owningTicketId: string; ticketId: string }
  | { reason: 'ticket-already-in-status'; ticketId: string; status: TicketStatus }
  | { reason: 'illegal-ticket-move'; ticketId: string; status: TicketStatus; targetStatus: RowedTicketStatus }
  | { reason: 'move-to-draft'; ticketId: string; status: TicketStatus }
  | { reason: 'unready-of-a-ticket-not-committed'; ticketId: string; status: TicketStatus }
  /** A build job is `launching` while its ticket is still committed, so a job of the ticket keeps it committed. */
  | { reason: 'unready-of-a-ticket-with-a-job'; ticketId: string; jobId: string }
  | { reason: 'move-of-a-draft'; ticketId: string; targetStatus: RowedTicketStatus }
  | { reason: 'move-to-ready-for-review'; ticketId: string; status: TicketStatus }
  | { reason: 'move-of-a-ticket-ready-for-review'; ticketId: string; targetStatus: RowedTicketStatus }
  | { reason: 'ready-of-a-ticket-not-in-draft'; ticketId: string; status: TicketStatus }
  | { reason: 'incomplete-tickets'; incompleteTickets: readonly IncompleteTicket[] }
  | { reason: 'abandon-without-reason'; ticketId: string }
  | { reason: 'tokens-without-a-row'; ticketId: string }
  | { reason: 'rereview-outside-review'; ticketId: string; status: TicketStatus }
  | { reason: 'review-record-without-a-review-bar'; ticketId: string }
  | { reason: 'review-bar-without-a-round'; ticketId: string; taskId: number }
  | { reason: 'review-record-on-a-row-that-is-not-a-review-bar'; ticketId: string; taskId: number }
  | { reason: 'review-record-on-a-bar-outside-the-bundle'; ticketId: string; taskId: number; reviewOf: string }
  | { reason: 'unclaimable-status'; ticketId: string; status: TicketStatus }
  | { reason: 'claim-waits-on-dependencies'; ticketId: string; unsettledTicketIds: readonly string[] }
  | { reason: 'claim-of-a-held-ticket'; ticketId: string }
  | { reason: 'claim-under-review'; ticketId: string; reviewBarTaskId: number }
  | { reason: 'claim-after-a-ticket-not-in-review'; ticketId: string; afterTicketId: string; status: TicketStatus }
  | { reason: 'claim-after-a-ticket-off-its-track'; ticketId: string; afterTicketId: string }
  | { reason: 'claim-after-a-ticket-it-does-not-wait-on'; ticketId: string; afterTicketId: string }
  | { reason: 'concurrency-limit-reached'; ticketIds: readonly string[]; agentsInFlight: number; inProgressRowCount: number; limit: number }
  | { reason: 'unknown-dependency'; missingTicketIds: readonly string[] }
  | { reason: 'dependency-loop'; loopTicketIds: readonly string[] }
  | { reason: 'unknown-linked-ticket'; missingTicketId: string }
  | { reason: 'introduced-by-on-a-non-bug'; ticketId: string; type: TicketType }
  | { reason: 'introduced-by-itself'; ticketId: string }
  | { reason: 'introduced-by-an-undelivered-ticket'; ticketId: string; causeTicketId: string; status: TicketStatus }
  | { reason: 'priority-unchanged'; ticketId: string; status: TicketStatus; priority: TicketPriority }
  | { reason: 'size-unchanged'; ticketId: string; status: TicketStatus; size: TicketSize }
  | { reason: 'lowering-a-ticket-that-is-not-committed'; ticketId: string; status: TicketStatus }
  | { reason: 'content-of-a-committed-ticket'; ticketId: string; status: TicketStatus }
  | { reason: 'artifact-not-at-its-step'; ticketId: string; fileName: string; standing: 'before-its-step' | 'past-its-step' }
  | { reason: 'artifact-delivered-by-another-row'; ticketId: string; fileName: string; deliveringRowId: string }
  /** The edit session holds markdown files only. */
  | { reason: 'artifact-not-markdown'; ticketId: string; fileName: string }
  /** `version` is what the command named, `currentNumber` the file's current version; either is `null` for no version. */
  | { reason: 'artifact-version-moved'; ticketId: string; fileName: string; version: number | null; currentNumber: number | null }
  | { reason: 'artifact-session-unknown-message'; ticketId: string; fileName: string; messageId: string }
  | { reason: 'artifact-session-message-not-queued'; ticketId: string; fileName: string; messageId: string; state: DocumentMessageState }
  | { reason: 'artifact-session-unknown-proposal'; ticketId: string; fileName: string; proposalId: string }
  | { reason: 'artifact-session-proposal-not-open'; ticketId: string; fileName: string; proposalId: string; state: DocumentProposalState }
  /** Findings go only to the agent of a ticket's document: `madeBy` names who makes the file instead, forge, a hook or a step's worker. */
  | { reason: 'findings-without-their-agent'; ticketId: string; fileName: string; madeBy: string }
  | { reason: 'ticket-record-unusable'; ticketId: string; verdict: 'absent' | 'damaged' | 'older-format' | 'unreachable' }
  | { reason: 'network-of-a-ticket-past-committed'; ticketId: string; status: TicketStatus }
  | { reason: 'network-domain-not-public'; ticketId: string; domains: readonly string[] }
  | { reason: 'network-unchanged'; ticketId: string; domains: readonly string[] }
  | { reason: 'agents-of-a-settled-ticket'; ticketId: string; status: TicketStatus }
  | { reason: 'agents-unchanged'; ticketId: string; status: TicketStatus; agents: AgentPair }
  | { reason: 'hold-of-a-settled-ticket'; ticketId: string; status: TicketStatus; action: 'hold' | 'unhold' }
  | { reason: 'ticket-already-held'; ticketId: string }
  | { reason: 'ticket-not-held'; ticketId: string }
  | { reason: 'ticket-not-interrupted'; ticketId: string }
  | { reason: 'malformed-epic-key'; epicKey: string }
  | { reason: 'ticket-on-two-tracks'; ticketId: string; epicKeys: readonly string[] }
  | { reason: 'track-of-a-started-ticket'; ticketId: string; status: TicketStatus }
  | { reason: 'not-a-track'; epicKey: string }
  | { reason: 'track-is-merging-to-main'; epicKey: string; mergeTicketId: string }
  | { reason: 'track-has-unsettled-tickets'; epicKey: string; ticketIds: readonly string[] }
  | { reason: 'track-has-nothing-landed'; epicKey: string }
  | { reason: 'bring-main-in-already-open'; epicKey: string; ticketId: string }
  | { reason: 'track-already-of-that-kind'; epicKey: string; trackKind: TrackKind }
  | { reason: 'proto-track-without-a-pipeline'; epicKey: string }
  | { reason: 'switch-after-a-ticket-off-the-track'; epicKey: string; ticketId: string }
  | { reason: 'switch-after-a-settled-ticket'; epicKey: string; ticketId: string; status: TicketStatus }
  | { reason: 'no-pending-track-kind-switch'; epicKey: string }
  | { reason: 'track-proposal-names-a-track'; ticketId: string; epicKey: string }
  | { reason: 'track-proposal-of-a-former-track'; epicKey: string; mergedToMainAt: string }
  | { reason: 'track-mark-over-open-tickets'; epicKey: string; ticketIds: readonly string[] }
  | { reason: 'track-merge-ticket-line-fixed'; ticketId: string }
  | { reason: 'epic-is-a-track'; epicKey: string }
  | { reason: 'track-is-landing'; epicKey: string; ticketId: string }
  | { reason: 'track-merge-ticket-closed'; ticketId: string; status: TicketStatus }
  | { reason: 'track-ticket-awaits-its-merge'; ticketId: string; epicKey: string }
  | { reason: 'track-merge-ticket-by-hand'; ticketId: string }
  | { reason: 'epic-already-exists'; epicKey: string }
  | { reason: 'unknown-epic'; missingEpicKeys: readonly string[] }
  | { reason: 'epic-still-named'; epicKey: string; ticketIds: readonly string[] }
  | { reason: 'unknown-gate'; gateName: string; gateNames: readonly string[] }
  | { reason: 'gate-without-phase'; gateName: string }
  | { reason: 'unknown-gate-phase'; phase: string; phases: readonly GatePhase[] }
  | { reason: 'phase-order-not-a-reorder'; phase: GatePhase; names: readonly string[]; phaseGateNames: readonly string[] }
  | { reason: 'approval-without-pipeline'; approval: string }
  | { reason: 'assistant-without-pipeline' }
  | { reason: 'agent-without-pipeline' }
  | { reason: 'tools-without-pipeline' }
  | { reason: 'reach-without-pipeline' }
  | { reason: 'setup-in-progress'; setupId: string }
  | { reason: 'no-setup-open'; setupId: string }
  | { reason: 'pipeline-setup-unreadable'; problem: PipelineSetupProblem }
  | { reason: 'pipeline-apply-pending'; setupId: string }
  | { reason: 'no-apply-pending'; setupId: string }
  | { reason: 'pipeline-check-running'; setupId: string }
  | { reason: 'no-gate-to-check'; setupId: string }
  | { reason: 'setup-question-open'; setupId: string; questionIds: readonly string[] }
  | { reason: 'setup-step-needs-recheck'; setupId: string; steps: readonly PipelineSetupStep[] }
  | { reason: 'setup-snapshot-touched'; setupId: string }
  | { reason: 'pipeline-moved'; setupId: string; appliedVersionNumber: number }
  | { reason: 'constitution-moved'; setupId: string; baseBlob: string | null; mainBlob: string | null }
  /** A board document Apply would write that main holds as another file than the setup's draft started from, or no longer holds. */
  | { reason: 'board-document-on-main'; setupId: string; document: BoardDocument; baseBlob: string | null; mainBlob: string | null }
  | { reason: 'billing-cap-not-positive'; maxBudgetUsd: number }
  | { reason: 'setup-resume-before-billing'; setupId: string }
  /** Billing is one of the agent's ways to bill, so a record that names no agent takes none. */
  | { reason: 'setup-billing-before-agent'; setupId: string }
  /** `setupId` is `null` for the stored pipeline's billing, which a change of the forge's agent judges. */
  | { reason: 'billing-not-offered'; setupId: string | null; vendor: string; mode: 'subscription' | 'api' }
  | { reason: 'setup-step-not-current'; setupId: string; step: PipelineSetupStep; currentStep: PipelineSetupStep }
  | { reason: 'setup-step-not-reached'; setupId: string; step: PipelineSetupStep }
  | { reason: 'setup-step-not-continued'; setupId: string; step: PipelineSetupStep }
  /** What holds back the step's Continue: the agent has not finished its work there, a question of it is open, or Billing lacks a part. */
  | { reason: 'setup-continue-held'; setupId: string; step: PipelineSetupStep; hold: SetupContinueHold }
  | { reason: 'pipeline-agent-already-beside-a-document'; jobId: string; document: BoardDocument }
  | { reason: 'no-pipeline-agent-beside-a-document' }
  | { reason: 'no-proposed-document-edit'; jobId: string }
  | { reason: 'unknown-setup-question'; setupId: string; questionId: string }
  | { reason: 'empty-setup-answer'; setupId: string; questionId: string }
  | { reason: 'setup-question-option-count'; optionCount: number; minimum: number; maximum: number }
  | { reason: 'setup-question-without-recommendation' }
  | { reason: 'unknown-setup-option-letters'; unknownLetters: readonly string[]; optionLetters: readonly string[] }
  | { reason: 'several-letters-on-single-select-setup-question'; letters: readonly string[] }
  | { reason: 'constitution-empty' }
  | { reason: 'constitution-too-long'; characterCount: number; limit: number }
  | { reason: 'pipeline-draft-stale'; setupId: string; revision: number; currentRevision: number }
  | { reason: 'draft-edit-field-not-of-its-step'; stepKey: StepKey; field: string }
  | { reason: 'unknown-gate-identifier'; gateId: string; gateIds: readonly string[] }
  | { reason: 'unknown-prepare-step-identifier'; prepareStepId: string; prepareStepIds: readonly string[] }
  | { reason: 'prepare-step-order-not-a-reorder'; prepareStepIds: readonly string[]; storedPrepareStepIds: readonly string[] }
  | { reason: 'pipeline-draft-revision-stale'; revision: number; currentRevision: number }
  | { reason: 'no-pipeline-draft' }
  | { reason: 'pipeline-draft-unreadable'; location: string }
  /** The versions are of an earlier format or damaged: nothing is built on them, and a setup again replaces them. */
  | { reason: 'pipeline-versions-unreadable'; location: string }
  /** The draft is a setup's: only that setup's Apply applies it. */
  | { reason: 'pipeline-draft-of-a-setup' }
  /** A setup record opens beside no other draft: there is one draft. */
  | { reason: 'pipeline-draft-open'; changeCount: number }
  | { reason: 'pipeline-draft-unchanged' }
  | { reason: 'pipeline-draft-base-stale'; baseVersionNumber: number | null; appliedVersionNumber: number | null }
  | { reason: 'pipeline-draft-refused'; problem: PipelineProblem }
  /** Forge's default is read only: its copy is written only once the draft holds one. */
  | { reason: 'instructions-of-forge-default'; agentStep: CopyableAgentStep }
  /** "Copy and change" of a step the draft or the main line holds a copy of already: a second copy would drop the board's text. */
  | { reason: 'instructions-already-copied'; agentStep: CopyableAgentStep }
  /** The caller read no installed default of a step an edit copies, so the copy would have no text and no origin. */
  | { reason: 'default-instructions-unread'; agentStep: CopyableAgentStep }
  | { reason: 'board-document-of-no-agent-hook'; hookId: HookId }
  /** The caller read no main line text of a document an edit writes, so its first save would have no base. */
  | { reason: 'board-document-unread-on-the-main-line'; document: BoardDocument }
  /** "Update pipeline" waits for the board documents' commit: the draft takes no edit, no other update and no `gate` verb meanwhile. */
  | { reason: 'pipeline-update-waiting'; state: PipelineUpdateRequestState }
  /** The draft's board documents reach the main line only through "Update pipeline", which a `gate` verb is not. */
  | { reason: 'pipeline-draft-holds-board-documents'; documentCount: number }
  | { reason: 'no-pipeline-update-waiting' }
  /** An added or left "Add a hook" named an id no left "Add a hook" was given, or that a hook holds already. */
  | { reason: 'hook-identifier-not-reserved'; hookId: HookId }
  | { reason: 'unknown-pipeline-version'; versionNumber: number; versionNumbers: readonly number[] }
  /** A board document's text asked at a commit that is none of its versions on the main line. */
  | { reason: 'unknown-board-document-version'; path: string; commit: string }
  | { reason: 'rollback-to-the-applied-version'; versionNumber: number }
  | { reason: 'names-more-than-one-gate'; name: string; gateIds: readonly string[] }
  | { reason: 'names-more-than-one-prepare-step'; name: string; prepareStepIds: readonly string[] }
  | { reason: 'gate-profiles-unreadable'; problem: GateProfilesProblem }
  | { reason: 'gate-profile-running'; gateName: string; phase: GatePhase; profileRunId: string }
  | { reason: 'unknown-profile-run'; profileRunId: string }
  | { reason: 'unknown-draft'; draftId: string }
  | { reason: 'draft-claimed-by-another-owner'; draftId: string; owner: string }
  | { reason: 'draft-closed-into-unknown-tickets'; draftId: string; missingTicketReferences: readonly string[] }
  | { reason: 'draft-has-open-questions'; draftId: string; openQuestionIds: readonly string[] }
  | { reason: 'unknown-draft-question'; draftId: string; questionId: string }
  | { reason: 'unknown-draft-item'; draftId: string; itemId: string }
  | { reason: 'draft-question-option-count'; draftId: string; optionCount: number; minimum: number; maximum: number }
  | { reason: 'draft-question-without-recommendation'; draftId: string }
  | { reason: 'unknown-draft-option-letters'; draftId: string; unknownLetters: readonly string[]; optionLetters: readonly string[] }
  | { reason: 'several-letters-on-single-select-question'; draftId: string; letters: readonly string[] }
  | { reason: 'unknown-job'; jobId: string }
  | { reason: 'job-finished'; jobId: string }
  | { reason: 'job-not-interrupted'; jobId: string }
  | { reason: 'job-has-no-ticket'; jobId: string }
  | { reason: 'job-not-intake'; jobId: string; kind: JobKind }
  | { reason: 'intake-title-empty'; jobId: string }
  | { reason: 'question-options-malformed'; jobId: string; field: string; problem: OptionNotesProblem }
  | { reason: 'intake-empty' }
  | { reason: 'pictures-not-taken'; jobId: string; kind: JobKind }
  | { reason: 'job-move-illegal'; jobId: string; state: JobState; targetState: JobMoveTarget }
  | { reason: 'merge-queue-of-a-ticket-not-in-review'; ticketId: string; status: TicketStatus }
  | { reason: 'merge-queue-without-a-current-green'; ticketId: string; headTree: string | null }
  /** A move of Approve the code where merge approval does not hold the ticket, or the ticket is not at Approve the code. */
  | { reason: 'code-approval-off'; ticketId: string }
  /** User approves the code only once its review started; `stage` is where the ticket stands. */
  | { reason: 'code-review-not-started'; ticketId: string; stage: CodeApprovalStage }
  /** The code is signed off last: the files of Approve the code's list must be signed off first. */
  | { reason: 'code-approval-files-not-signed-off'; ticketId: string; fileNames: readonly string[] }
  /** A choice of the approval of the code offered at another stage only. */
  | { reason: 'code-bring-up-not-offered'; ticketId: string; move: 'bring-up' | 'review-as-it-is' | 'bring-up-abandon'; stage: CodeApprovalStage }
  /** Git cannot read the commit of the ticket's branch. */
  | { reason: 'code-branch-unreadable'; ticketId: string }
  /** Never a wait User sees: a path that reaches a choke point while the ticket waits has missed its check. */
  | { reason: 'ticket-at-a-hook-point'; ticketId: string; hookPoint: HookPointName; move: HookPointGuardedMove }
  /** User's run again or move past names a hook the ticket does not wait on: not of its wait, passed, running, or with no run to repeat. */
  | { reason: 'hook-not-waiting'; ticketId: string; hookId: string; move: HookMoveOfUser; hookPoint: HookPointName | null }
  | { reason: 'hook-move-without-reason'; ticketId: string; hookId: string; move: HookMoveOfUser }
  | { reason: 'airlock-held'; target: string; jobId: string }
  | { reason: 'merge-candidate-not-queued'; ticketId: string; target: string }
  | { reason: 'higher-priority-queued'; ticketId: string; queuedTicketIds: readonly string[] }
  | { reason: 'job-of-a-retired-kind'; jobId: string; kind: RetiredJobKind }
  | { reason: 'unknown-decision'; decisionId: string }
  | { reason: 'decision-already-answered'; decisionId: string }
  | { reason: 'decision-answer-count'; decisionId: string; answerCount: number; questionCount: number }
  | { reason: 'decision-without-questions' }
  | { reason: 'decision-questions-repeat'; question: string }
  | { reason: 'decision-has-several-questions'; decisionId: string; questionCount: number }
  | { reason: 'decision-option-unknown'; decisionId: string; questionNumber: number; choice: string; optionCount: number }
  | { reason: 'decision-single-choice'; decisionId: string; questionNumber: number; choice: string }
  | { reason: 'unknown-incident'; incidentId: string }
  | { reason: 'incident-closed'; incidentId: string }
  | { reason: 'incident-not-a-question'; incidentId: string; kind: string }
  | { reason: 'job-awaits-user-answer'; jobId: string }
  | { reason: 'job-is-product-owner'; jobId: string }
  | { reason: 'job-is-document-agent'; jobId: string; ticketId: string; document: TicketDocumentKind }
  /** The agent of a ticket's file that is no spec or plan takes its messages and its stop through that file's session alone. */
  | { reason: 'job-is-file-agent'; jobId: string; ticketId: string; fileName: string }
  | { reason: 'worktree-in-use'; ticketId: string; jobIds: readonly string[] }
  | { reason: 'ticket-has-no-documents'; ticketId: string }
  /** A sign-off of a ticket that waits at no approval and at no hook done by User. */
  | { reason: 'no-approval-waits'; ticketId: string }
  /** A move by hand past an approval is logged with why, so one without a reason moves nothing. */
  | { reason: 'approval-move-without-reason'; ticketId: string; approval: string }
  /** An approval no move by hand passes: a document with no version to move past. */
  | { reason: 'approval-move-not-offered'; ticketId: string; approval: string }
  /** A bring-up's agent works on the branch, so the ticket is not moved past Approve the code under it. */
  | { reason: 'code-bring-up-running'; ticketId: string }
  /** `file` is `null` for the code. */
  | { reason: 'not-a-file-to-sign-off'; ticketId: string; approval: string; file: string | null }
  | { reason: 'sign-off-of-an-older-version'; ticketId: string; approval: string; file: string | null; version: string; currentVersion: string }
  /** An agent picked the ticket up, or the document's review is off, which leaves it to its agent. */
  | { reason: 'document-not-editable'; ticketId: string; document: TicketDocumentKind; status: TicketStatus }
  /** `version` is what the command named, `headNumber` the head now; either is `null` for a document with no version. */
  | { reason: 'document-version-moved'; ticketId: string; document: TicketDocumentKind; version: number | null; headNumber: number | null }
  | { reason: 'document-merge-conflict'; ticketId: string; document: TicketDocumentKind; baseNumber: number; headNumber: number }
  | { reason: 'document-too-long'; ticketId: string; document: TicketDocumentKind; characterCount: number; characterLimit: number }
  | { reason: 'document-unknown-message'; ticketId: string; document: TicketDocumentKind; messageId: string }
  | { reason: 'document-message-not-queued'; ticketId: string; document: TicketDocumentKind; messageId: string; state: DocumentMessageState }
  | { reason: 'document-answer-not-withdrawn'; ticketId: string; document: TicketDocumentKind; messageId: string; decisionId: string }
  | { reason: 'document-unknown-proposal'; ticketId: string; document: TicketDocumentKind; proposalId: string }
  | { reason: 'document-proposal-not-open'; ticketId: string; document: TicketDocumentKind; proposalId: string; state: DocumentProposalState }
  | { reason: 'document-review-is-off'; ticketId: string; document: TicketDocumentKind }
  | { reason: 'plan-before-approved-spec'; ticketId: string }
  | { reason: 'spec-acceptance-unnumbered'; ticketId: string }
  /** The open decisions of the document agent's questions on that document, in opening order. */
  | { reason: 'document-has-open-questions'; ticketId: string; document: TicketDocumentKind; decisionIds: readonly string[] }
  | { reason: 'document-agent-not-live'; ticketId: string; document: TicketDocumentKind; jobId: string }
  | { reason: 'document-snapshot-touched'; ticketId: string; document: TicketDocumentKind; jobId: string; checks: readonly string[] }
  | { reason: 'file-agent-not-live'; ticketId: string; fileName: string; jobId: string }
  | { reason: 'file-snapshot-touched'; ticketId: string; fileName: string; jobId: string; checks: readonly string[] }
  | { reason: 'document-run-short-of-files'; ticketId: string; document: TicketDocumentKind; jobId: string; fileNames: readonly string[] };

export class BoardRefusal extends Error {
  readonly detail: BoardRefusalDetail;

  constructor(detail: BoardRefusalDetail) {
    super(detail.reason);
    // Extending a built-in leaves `name` as `Error`, and the name is what an unhandled stack trace shows.
    this.name = 'BoardRefusal';
    this.detail = detail;
  }
}

export function refusalIsBoardRefusal(error: unknown): error is BoardRefusal {
  return error instanceof BoardRefusal;
}
