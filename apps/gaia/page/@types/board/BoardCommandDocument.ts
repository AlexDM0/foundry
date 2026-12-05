/**
 * The body of a command a view of a forge's board posts to Gaia (`POST /api/v1/forges/<trackerId>/commands`): each kind under the forge's
 * own kind name, so a view reads as the Bridge's, with Gaia's payload. No view applies a command before the forge answers.
 */
import type { PAGE_CONTRACT_VERSIONS }                                                         from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardPipelineAgentDocument, BoardToolRequestDocument }                           from './BoardAgentDocuments.ts';
import type { BoardBillingDocument, BoardConstitutionSourcesDocument, BoardDraftEditDocument } from './BoardPipelineDocuments.ts';
import type { BoardArtifactReferenceDocument, BoardPipelineRecordCommandDocument }             from './BoardPipelineRecordDocuments.ts';
import type {
  BoardBringUpAbandonConfirm,
  BoardCodeApprovalConfirm,
  BoardDocumentAgentWrites,
  BoardGatePhase,
  BoardJobStopMode,
  BoardProposalMode,
  BoardSetupStep,
  BoardTicketDocumentKind,
  BoardTicketPriority,
  BoardTrackKind,
} from './BoardVocabulary.ts';
import type { BoardCommentAnchorDocument } from './TicketArtifactsDocuments.ts';

/** One file a sign-off names: its name, or `null` for the code, at the version User saw; `null` signs the current one. */
export interface BoardTicketSignOffDocument {
  readonly file:    string | null;
  readonly version: string | null;
}

/** A chart axis: each bound a timestamp, `start`, `now` or a signed offset from now. */
export type BoardChartRangeDocument =
  | { readonly kind: 'automatic' }
  | { readonly kind: 'window'; readonly from: string; readonly to: string; readonly tickMinutes: number | null };

/**
 * The chosen option letters, one entry per question, or free text. A `note` beside the letters is the user's own words on a decision of one
 * question, such as a document agent's question, sent with the chosen option.
 */
export type BoardAnswerFormDocument =
  | { readonly form: 'letters'; readonly choices: readonly string[]; readonly note?: string }
  | { readonly form: 'text'; readonly text: string };

/** A picture uploaded first: its id, the sha256 of its bytes, and the file's name. */
export interface BoardPictureReferenceDocument {
  readonly pictureId: string;
  readonly name:      string;
}

/** One job, one ticket as it is written, or every job that waits for an instruction. */
export type BoardResumeTargetDocument = { readonly jobId: string } | { readonly ticketReference: string } | 'all';

export type BoardTrackerClearScope = 'tasks-and-log' | 'everything';

/** Where User puts a ticket no agent has picked up: the main line, an existing track, or a new track made when the ticket is made ready. */
export type BoardTicketLineChoiceDocument =
  | { readonly kind: 'main-line' }
  | { readonly kind: 'track'; readonly epicKey: string }
  | { readonly kind: 'new-track'; readonly epicKey: string; readonly title: string; readonly trackKind: BoardTrackKind; readonly reason: string | null };

export type BoardCommandDocument = BoardTicketDocumentCommandDocument | { readonly boardCommandVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaBoardCommand } & (
  /** The pipeline's one draft and its versions: an edit, a check of an edit, Update, Discard and a rollback. */
  | BoardPipelineRecordCommandDocument
  | { readonly kind: 'agent-look-again' }
  /** This machine's program of the vendor, for every forge that follows it; kept only once it runs. */
  | { readonly kind: 'machine-agent-program-set'; readonly vendor: string; readonly programPath: string }
  /** A billing sent with the agent is stored with it, as the forge's settings send it when the stored billing is not the agent's. */
  | { readonly kind: 'pipeline-agent-set'; readonly agent: BoardPipelineAgentDocument; readonly billing?: BoardBillingDocument }
  | { readonly kind: 'pipeline-setup-agent'; readonly setupId: string; readonly agent: BoardPipelineAgentDocument }
  /** `null` follows the pipeline's programs again. */
  | { readonly kind: 'pipeline-tools-set'; readonly tools: readonly BoardToolRequestDocument[] | null }
  | { readonly kind: 'hephaestus-pause' }
  | { readonly kind: 'hephaestus-unpause' }
  | { readonly kind: 'hephaestus-stop'; readonly now: boolean }
  | { readonly kind: 'hephaestus-restart'; readonly now: boolean }
  | { readonly kind: 'concurrency-set'; readonly limit: number }
  | { readonly kind: 'interrupted-work-resume'; readonly target: BoardResumeTargetDocument }
  | { readonly kind: 'chart-range-set'; readonly range: BoardChartRangeDocument }
  /**
   * The user's moves at Approve the code: approve the code at the branch's commit with the review's notes as written, `confirmed` naming each
   * fact the user confirmed; bring the branch up to date first, or run a stalled bring-up again; review it as it is; go back from a stall.
   */
  | { readonly kind: 'code-approve'; readonly ticketId: string; readonly notes: string; readonly confirmed: readonly BoardCodeApprovalConfirm[] }
  | { readonly kind: 'code-bring-up'; readonly ticketId: string }
  | { readonly kind: 'code-bring-up-abandon'; readonly ticketId: string; readonly confirmed: readonly BoardBringUpAbandonConfirm[] }
  | { readonly kind: 'code-review-as-it-is'; readonly ticketId: string }
  | { readonly kind: 'decision-answer'; readonly decisionId: string; readonly answer: BoardAnswerFormDocument }
  | {
    readonly kind:     'gate-profile-start';
    readonly setupId:  string | null;
    readonly gateName: string;
    readonly phase:    BoardGatePhase;
  }
  | { readonly kind: 'gate-profile-stop'; readonly profileRunId: string }
  | { readonly kind: 'intake-close'; readonly jobId: string | null; readonly proposedDraftSets: readonly (readonly string[])[] }
  | { readonly kind: 'intake-start'; readonly text: string; readonly pictures: readonly BoardPictureReferenceDocument[] }
  | { readonly kind: 'job-fresh'; readonly jobId: string; readonly incidentId: string | null }
  | {
    readonly kind:       'job-message';
    readonly jobId:      string;
    readonly text:       string;
    readonly pictures:   readonly BoardPictureReferenceDocument[];
    readonly incidentId: string | null;
  }
  | { readonly kind: 'job-stop'; readonly jobId: string; readonly mode: BoardJobStopMode }
  /** No view sends these two any more; the server still relays them as `code-approve` with no notes and `code-bring-up`. */
  | { readonly kind: 'merge-accept'; readonly ticketId: string }
  | { readonly kind: 'merge-update'; readonly ticketId: string }
  | { readonly kind: 'pipeline-agent-advise' }
  | { readonly kind: 'pipeline-apply'; readonly setupId: string; readonly draftRevision: number; readonly resumesBoard: boolean }
  | { readonly kind: 'pipeline-apply-cancel'; readonly setupId: string }
  | { readonly kind: 'pipeline-assistant-set'; readonly on: boolean }
  | { readonly kind: 'pipeline-check'; readonly setupId: string }
  | {
    readonly kind:        'pipeline-constitution-edit';
    readonly setupId:     string;
    readonly revision:    number;
    readonly markdown:    string | null;
    readonly draftedFrom: BoardConstitutionSourcesDocument | null;
  }
  | { readonly kind: 'pipeline-draft-discard'; readonly setupId: string }
  | {
    readonly kind:          'pipeline-draft-edit';
    readonly setupId:       string;
    readonly draftRevision: number;
    readonly edits:         readonly BoardDraftEditDocument[];
  }
  | { readonly kind: 'pipeline-draft-undo'; readonly setupId: string; readonly editId: string }
  | { readonly kind: 'pipeline-setup-answer'; readonly setupId: string; readonly questionId: string; readonly answer: BoardAnswerFormDocument }
  | { readonly kind: 'pipeline-setup-billing'; readonly setupId: string; readonly billing: BoardBillingDocument }
  | { readonly kind: 'pipeline-setup-resume'; readonly setupId: string }
  /** Starts the setup at Billing; with no agent the forge finds the machine's program, or opens the record with none and why. */
  | { readonly kind: 'pipeline-setup-start'; readonly agent?: BoardPipelineAgentDocument; readonly replacesUnreadablePipeline: boolean }
  | { readonly kind: 'pipeline-setup-start-over'; readonly setupId: string }
  /** `continue` finishes the current step; `open` shows a step already reached, as "Back" and a finished step's link do. */
  | { readonly kind: 'pipeline-setup-step'; readonly setupId: string; readonly step: BoardSetupStep; readonly move: 'continue' | 'open' }
  /** The pipeline agent beside one board artifact of the edit draft: started, messaged, its way of writing switched, its held write decided. */
  | { readonly kind: 'pipeline-document-agent-start'; readonly artifact: BoardArtifactReferenceDocument; readonly writes: BoardDocumentAgentWrites }
  | { readonly kind: 'pipeline-document-agent-message'; readonly text: string }
  | { readonly kind: 'pipeline-document-agent-writes'; readonly writes: BoardDocumentAgentWrites }
  | { readonly kind: 'pipeline-document-agent-proposal'; readonly move: 'apply' | 'discard' }
  | { readonly kind: 'pipeline-update-start' }
  /** The user's move by hand past the approval the ticket waits at, Approve the code included, with why. */
  | { readonly kind: 'ticket-approval-move-past'; readonly ticketId: string; readonly reason: string }
  | { readonly kind: 'ticket-deliver-by-hand'; readonly ticketId: string; readonly branch: string | null; readonly commit: string | null }
  | { readonly kind: 'ticket-hold'; readonly ticketId: string; readonly reason: string }
  /** User's run again of a hook the ticket waits on, and User's move of the ticket past one, each with why. */
  | { readonly kind: 'ticket-hook-run-again'; readonly ticketId: string; readonly hookId: string; readonly reason: string }
  /** The user's accept of the red of a hook whose no halts the ticket, with why; a no is passed only this way. */
  | { readonly kind: 'ticket-hook-red-accept'; readonly ticketId: string; readonly hookId: string; readonly reason: string }
  | { readonly kind: 'ticket-hook-move-past'; readonly ticketId: string; readonly hookId: string; readonly reason: string }
  | { readonly kind: 'ticket-network'; readonly ticketId: string; readonly domains: readonly string[] }
  | { readonly kind: 'ticket-park'; readonly ticketId: string; readonly reason: string; readonly incidentId: string | null }
  | { readonly kind: 'ticket-priority'; readonly ticketId: string; readonly priority: BoardTicketPriority }
  | { readonly kind: 'ticket-ready'; readonly ticketIds: readonly string[] }
  /** User's sign-off of files at the approval the ticket waits at: each by its name, `null` for the code; `null` signs every file still open. */
  | { readonly kind: 'ticket-sign-off'; readonly ticketId: string; readonly signOffs: readonly BoardTicketSignOffDocument[] | null }
  | { readonly kind: 'ticket-track-set'; readonly ticketIds: readonly string[]; readonly line: BoardTicketLineChoiceDocument }
  | { readonly kind: 'ticket-unhold'; readonly ticketId: string }
  | { readonly kind: 'track-bring-main-in'; readonly epicKey: string }
  | { readonly kind: 'track-kind-set'; readonly epicKey: string; readonly trackKind: BoardTrackKind; readonly afterTicketId: string | null }
  | { readonly kind: 'track-kind-switch-cancel'; readonly epicKey: string }
  | { readonly kind: 'track-merge-to-main'; readonly epicKey: string }
  | { readonly kind: 'tracker-clear'; readonly scope: BoardTrackerClearScope }
);

export type BoardCommandDocumentKind = BoardCommandDocument['kind'];

/**
 * User's approval of a ticket's spec or plan, and User's moves in the edit session of a ticket's markdown file, known by its file name,
 * each under the forge's own kind name: Compact and Clear end the file's agent, and findings go to the agent that made the file.
 */
export type BoardTicketDocumentCommandDocument = { readonly boardCommandVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaBoardCommand } & (
  | { readonly kind: 'ticket-document-approve'; readonly ticketId: string; readonly document: BoardTicketDocumentKind; readonly version: number }
  | {
    readonly kind:        'artifact-session-save';
    readonly ticketId:    string;
    readonly fileName:    string;
    readonly baseVersion: number | null;
    readonly markdown:    string;
  }
  | {
    readonly kind:     'artifact-session-comment';
    readonly ticketId: string;
    readonly fileName: string;
    readonly anchor:   BoardCommentAnchorDocument | null;
    readonly text:     string;
  }
  | { readonly kind: 'artifact-session-comment-withdraw'; readonly ticketId: string; readonly fileName: string; readonly messageId: string }
  | {
    readonly kind:             'artifact-session-proposal-apply';
    readonly ticketId:         string;
    readonly fileName:         string;
    readonly proposalId:       string;
    /** User's own replacement lines, one list per edit; `null` applies the agent's. */
    readonly replacementLines: readonly (readonly string[])[] | null;
  }
  | { readonly kind: 'artifact-session-proposal-discard'; readonly ticketId: string; readonly fileName: string; readonly proposalId: string }
  | { readonly kind: 'artifact-session-mode-set'; readonly ticketId: string; readonly fileName: string; readonly mode: BoardProposalMode }
  | { readonly kind: 'artifact-session-turn-stop'; readonly ticketId: string; readonly fileName: string }
  | { readonly kind: 'artifact-session-compact'; readonly ticketId: string; readonly fileName: string }
  | { readonly kind: 'artifact-session-clear'; readonly ticketId: string; readonly fileName: string }
  | { readonly kind: 'artifact-findings-send'; readonly ticketId: string; readonly fileName: string; readonly text: string }
);
