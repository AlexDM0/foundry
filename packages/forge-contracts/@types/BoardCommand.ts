/**
 * The board's commands a view may send to `POST /api/v3/commands` from forge 1.21, under `controlVersion` 3, beside the control contract's
 * kinds: each kind with the payload types the contract declares itself. A draft edit is typed, addressed by its target as the forge's
 * draft names it, never as a field string.
 */
import type {
  BoardTrackKindDocument,
  BringUpAbandonConfirm,
  CodeApprovalConfirm,
  GatePhase,
  ProposalMode,
  TicketDocumentKind,
  TicketPriority
} from '../constants/BoardVocabulary.ts';
import type { CommentAnchorDocument }                              from './ArtifactSessionDocuments.ts';
import type { PipelineAgentDocument, PipelineToolRequestDocument } from './BoardAgentDocuments.ts';
import type {
  ConstitutionSourcesDocument,
  PipelineBillingDocument,
  PipelineDraftEditDocument,
  PipelineSetupStep
} from './BoardPipelineDocuments.ts';
import type { ForgeJobStopMode }                                   from './ForgeControlCommand.ts';
import type { BoardDocumentDocument, DocumentAgentWritesDocument } from './PipelineRecordDocuments.ts';

/** `tasks-and-log` keeps the tickets; `everything` also deletes the tickets, the epics and the pictures. */
export type TrackerClearScope = 'tasks-and-log' | 'everything';

/** A chart axis: each bound a timestamp, `start`, `now` or a signed offset from now. */
export type ChartRangeRequest =
  | { readonly kind: 'automatic' }
  | { readonly kind: 'window'; readonly from: string; readonly to: string; readonly tickMinutes: number | null };

/** The chosen option letters, `a` or `ac` per entry, or free text. */
/** From forge 4.4 a `note` beside the letters is the user's own words on a one-question decision, taken with the chosen option. */
export type DecisionAnswerFormDocument =
  | { readonly form: 'letters'; readonly choices: readonly string[]; readonly note?: string }
  | { readonly form: 'text'; readonly text: string };

/** A picture uploaded to `POST /api/pictures` first: its id is the sha256 of its bytes, its name the file's. */
export interface PictureReferenceDocument {
  readonly pictureId: string;
  readonly name:      string;
}

/** One file a `ticket-sign-off` signs: its name, or `null` for the code, and the version the user saw. */
export interface TicketSignOffDocument {
  readonly file:     string | null;
  readonly version?: string;
}

/** The user's approval of a ticket's spec or plan at a version, from forge 4.2; from forge 7.1 it signs off that document's file. */
export type ForgeTicketDocumentCommand =
  { readonly kind: 'ticket-document-approve'; readonly ticketReference: string; readonly document: TicketDocumentKind; readonly version: number };

/**
 * From forge 7.0 the user's moves in the edit session of a ticket's markdown file, by the ticket and the file's name, each refused for a file
 * past its step. Compact and Clear end the file's agent; findings go to the agent that made the file's current version.
 */
export type ForgeArtifactSessionCommand =
  | {
    readonly kind:            'artifact-session-save';
    readonly ticketReference: string;
    readonly fileName:        string;
    readonly baseVersion:     number | null;
    readonly markdown:        string;
  }
  | {
    readonly kind:            'artifact-session-comment';
    readonly ticketReference: string;
    readonly fileName:        string;
    readonly anchor:          CommentAnchorDocument | null;
    readonly text:            string;
  }
  | { readonly kind: 'artifact-session-comment-withdraw'; readonly ticketReference: string; readonly fileName: string; readonly messageId: string }
  | {
    readonly kind:              'artifact-session-proposal-apply';
    readonly ticketReference:   string;
    readonly fileName:          string;
    readonly proposalId:        string;
    readonly replacementLines?: readonly (readonly string[])[];
  }
  | { readonly kind: 'artifact-session-proposal-discard'; readonly ticketReference: string; readonly fileName: string; readonly proposalId: string }
  | { readonly kind: 'artifact-session-mode-set'; readonly ticketReference: string; readonly fileName: string; readonly mode: ProposalMode }
  | { readonly kind: 'artifact-session-turn-stop'; readonly ticketReference: string; readonly fileName: string }
  | { readonly kind: 'artifact-session-compact'; readonly ticketReference: string; readonly fileName: string }
  | { readonly kind: 'artifact-session-clear'; readonly ticketReference: string; readonly fileName: string }
  | { readonly kind: 'artifact-findings-send'; readonly ticketReference: string; readonly fileName: string; readonly text: string };

/** Where a ticket no agent has picked up is to land: the main line, an existing track, or a new track proposed for it. */
export type BoardTicketLineChoiceDocument =
  | { readonly kind: 'main-line' }
  | { readonly kind: 'track'; readonly epicKey: string }
  | {
    readonly kind:      'new-track';
    readonly epicKey:   string;
    readonly title:     string;
    readonly trackKind: BoardTrackKindDocument;
    readonly reason?:   string;
  };

export type ForgeBoardCommand =
  /** The forge runs its agent's program once again and launches every job that stood not launched. From forge 4.1. */
  | { readonly kind: 'agent-look-again' }
  | { readonly kind: 'chart-range-set'; readonly range: ChartRangeRequest }
  /**
   * From forge 7.2, the user's moves at Approve the code: approve the code at the branch's commit with the review's notes as written,
   * `confirmed` naming each fact the user confirmed; bring the branch up to date first, or run a stalled bring-up again; review it as it is;
   * and go back from a stalled bring-up, the branch as it was before.
   */
  | { readonly kind: 'code-approve'; readonly ticketReference: string; readonly notes: string; readonly confirmed: readonly CodeApprovalConfirm[] }
  | { readonly kind: 'code-bring-up'; readonly ticketReference: string }
  | { readonly kind: 'code-bring-up-abandon'; readonly ticketReference: string; readonly confirmed: readonly BringUpAbandonConfirm[] }
  | { readonly kind: 'code-review-as-it-is'; readonly ticketReference: string }
  | { readonly kind: 'decision-answer'; readonly decisionId: string; readonly answer: DecisionAnswerFormDocument }
  | { readonly kind: 'gate-profile-start'; readonly setupId: string | null; readonly gateName: string; readonly phase: GatePhase }
  | { readonly kind: 'gate-profile-stop'; readonly profileRunId: string }
  | { readonly kind: 'intake-close'; readonly jobId?: string; readonly proposedDraftSets: readonly (readonly string[])[] }
  | { readonly kind: 'intake-start'; readonly text: string; readonly pictures?: readonly PictureReferenceDocument[] }
  | { readonly kind: 'job-fresh'; readonly jobId: string; readonly incidentId?: string }
  | {
    readonly kind:        'job-message';
    readonly jobId:       string;
    readonly text:        string;
    readonly pictures?:   readonly PictureReferenceDocument[];
    readonly incidentId?: string;
  }
  | { readonly kind: 'job-stop'; readonly jobId: string; readonly mode: ForgeJobStopMode }
  /** Refused `setup-mode-retired` from forge 7.7, as are `pipeline-update-start`, `pipeline-constitution-edit` and the setup draft's own kinds. */
  | { readonly kind: 'pipeline-agent-advise' }
  /**
   * The forge's agent, kept only once its program runs; the open setup record follows it. From forge 4.1. `billing`, from forge 4.3, is
   * stored with it; without one, a stored billing the new vendor does not bill by is refused `billing-not-offered`.
   */
  | { readonly kind: 'pipeline-agent-set'; readonly agent: PipelineAgentDocument; readonly billing?: PipelineBillingDocument }
  | { readonly kind: 'pipeline-apply'; readonly setupId: string; readonly draftRevision: number; readonly resumesBoard: boolean }
  | { readonly kind: 'pipeline-apply-cancel'; readonly setupId: string }
  /** The board's switch for the Assistant; off also winds a live Assistant down at the end of its turn. */
  | { readonly kind: 'pipeline-assistant-set'; readonly on: boolean }
  | { readonly kind: 'pipeline-check'; readonly setupId: string }
  | {
    readonly kind:         'pipeline-constitution-edit';
    readonly setupId:      string;
    readonly revision:     number;
    readonly markdown?:    string;
    readonly draftedFrom?: ConstitutionSourcesDocument;
  }
  | { readonly kind: 'pipeline-draft-discard'; readonly setupId: string }
  | {
    readonly kind:          'pipeline-draft-edit';
    readonly setupId:       string;
    readonly draftRevision: number;
    readonly edits:         readonly PipelineDraftEditDocument[];
  }
  | { readonly kind: 'pipeline-draft-undo'; readonly setupId: string; readonly editId: string }
  | { readonly kind: 'pipeline-setup-answer'; readonly setupId: string; readonly questionId: string; readonly answer: DecisionAnswerFormDocument }
  /** The record's agent, kept only once its program runs. From forge 4.1. */
  | { readonly kind: 'pipeline-setup-agent'; readonly setupId: string; readonly agent: PipelineAgentDocument }
  /** One of the ways the record's agent bills, refused before the record names an agent. */
  | { readonly kind: 'pipeline-setup-billing'; readonly setupId: string; readonly billing: PipelineBillingDocument }
  | { readonly kind: 'pipeline-setup-resume'; readonly setupId: string }
  /**
   * Starts the setup: the record opens at Billing, or with `billing` past it with its pipeline agent launched while Billing holds nothing.
   * `agent` from forge 4.1, required and `billing` optional from forge 4.3; from forge 7.7 `agent` is optional, and without one forge finds
   * the machine's program or opens the record with none and why (`agentNotFound`).
   */
  | {
    readonly kind:                       'pipeline-setup-start';
    readonly agent?:                     PipelineAgentDocument;
    readonly billing?:                   PipelineBillingDocument;
    readonly replacesUnreadablePipeline: boolean;
  }
  | { readonly kind: 'pipeline-setup-start-over'; readonly setupId: string }
  /** `continue` finishes the current step; from forge 7.7 `open` shows a step already reached, as "Back" and a finished step's link do. */
  | { readonly kind: 'pipeline-setup-step'; readonly setupId: string; readonly step: PipelineSetupStep; readonly move: 'continue' | 'open' }
  /**
   * From forge 7.7, the pipeline agent beside one board document of the edit draft: started with how it writes, refused beside a document
   * that cannot change such as forge's default; a message to it; how it writes; and the user's word on the write it holds under "Ask first".
   */
  | { readonly kind: 'pipeline-document-agent-start'; readonly document: BoardDocumentDocument; readonly writes: DocumentAgentWritesDocument }
  | { readonly kind: 'pipeline-document-agent-message'; readonly text: string }
  | { readonly kind: 'pipeline-document-agent-writes'; readonly writes: DocumentAgentWritesDocument }
  | { readonly kind: 'pipeline-document-agent-proposal'; readonly move: 'apply' | 'discard' }
  /** The stored pipeline's tools, a tool named alone found by forge; `null` follows the pipeline's programs again. From forge 4.1. */
  | { readonly kind: 'pipeline-tools-set'; readonly tools: readonly PipelineToolRequestDocument[] | null }
  | { readonly kind: 'pipeline-update-start' }
  /** From forge 7.2, the user's move by hand past the approval the ticket waits at, Approve the code included, with why. */
  | { readonly kind: 'ticket-approval-move-past'; readonly ticketReference: string; readonly reason: string }
  | { readonly kind: 'ticket-deliver-by-hand'; readonly ticketReference: string; readonly branch?: string; readonly commit?: string }
  | { readonly kind: 'ticket-hold'; readonly ticketReference: string; readonly reason: string }
  /** The user's run again of a hook the ticket waits on, whose run ended with no yes, and move past one, each with why. From forge 6.3. */
  | { readonly kind: 'ticket-hook-move-past'; readonly ticketReference: string; readonly hookId: string; readonly reason: string }
  | { readonly kind: 'ticket-hook-run-again'; readonly ticketReference: string; readonly hookId: string; readonly reason: string }
  /** From forge 7.2, the user's accept of the red of a hook whose no halts the ticket, with why; a no is passed only this way. */
  | { readonly kind: 'ticket-hook-red-accept'; readonly ticketReference: string; readonly hookId: string; readonly reason: string }
  | { readonly kind: 'ticket-network'; readonly ticketReference: string; readonly domains: readonly string[] }
  | { readonly kind: 'ticket-park'; readonly ticketReference: string; readonly reason: string; readonly incidentId?: string }
  | { readonly kind: 'ticket-priority'; readonly ticketReference: string; readonly priority: TicketPriority }
  | { readonly kind: 'ticket-ready'; readonly ticketReferences: readonly string[] }
  /**
   * The user's sign-off of files at the approval, or the hook done by User, the ticket waits at, from forge 7.1: each file by its name, `null`
   * for the code, at the version the user saw, or the current one where none is named; `every-open-file` signs each file not signed off.
   */
  | { readonly kind: 'ticket-sign-off'; readonly ticketReference: string; readonly signOffs: readonly TicketSignOffDocument[] | 'every-open-file' }
  | { readonly kind: 'ticket-track-set'; readonly ticketReferences: readonly string[]; readonly line: BoardTicketLineChoiceDocument }
  | { readonly kind: 'ticket-unhold'; readonly ticketReference: string }
  | { readonly kind: 'track-bring-main-in'; readonly epicKey: string }
  | { readonly kind: 'track-kind-set'; readonly epicKey: string; readonly trackKind: BoardTrackKindDocument; readonly afterTicketReference: string | null }
  | { readonly kind: 'track-kind-switch-cancel'; readonly epicKey: string }
  | { readonly kind: 'track-merge-to-main'; readonly epicKey: string }
  | { readonly kind: 'tracker-clear'; readonly scope: TrackerClearScope };
