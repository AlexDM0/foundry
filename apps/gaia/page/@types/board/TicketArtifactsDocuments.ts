/**
 * A ticket's artifacts and the storages installed on a forge's machine as the page reads them: each file in the pipeline's order with its
 * versions, who delivers it, what each version was made from and its edit session, or the hold on a ticket whose record cannot be used; the
 * pipeline the ticket runs on with where it stands; and what "Stored in" offers. A file's bytes come from their own route, unchanged.
 */
import type { PAGE_CONTRACT_VERSIONS } from '../../../src/shared/constants/PageContractVersions.ts';
import type {
  BoardDeliversEntryDocument,
  BoardHookDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardPipelinePhasesDocument,
  BoardStepKeyDocument
} from './BoardPipelineRecordDocuments.ts';
import type {
  BoardCommentView,
  BoardDocumentMessageSender,
  BoardDocumentMessageState,
  BoardDocumentProposalState,
  BoardProposalMode
} from './BoardVocabulary.ts';

export interface BoardLineRangeDocument {
  readonly from: number;
  readonly to:   number;
}

export interface BoardColumnRangeDocument {
  readonly from: number;
  readonly to:   number;
}

export interface BoardDiagramAnchorDocument {
  readonly lines:       BoardLineRangeDocument;
  readonly diagramKind: string;
  readonly nodeId:      string;
  readonly nodeLabel:   string;
}

/** Where a comment was made, as sent. */
export interface BoardCommentAnchorDocument {
  readonly view:             BoardCommentView;
  readonly versionNumber:    number;
  readonly lines:            BoardLineRangeDocument;
  readonly columns:          BoardColumnRangeDocument | null;
  readonly sectionPath:      readonly string[];
  readonly quote:            string | null;
  readonly surroundingLines: BoardLineRangeDocument;
  readonly diagram:          BoardDiagramAnchorDocument | null;
}

/** User's answer to the document agent's question in parts: its question, the chosen option's label and User's own words. */
export interface BoardDocumentAnswerDocument {
  readonly question: string;
  /** `null` for an answer of free text alone. */
  readonly choice:   string | null;
  /** The note beside the option, or the free text; `null` with neither. */
  readonly note:     string | null;
}

export interface BoardDocumentMessageDocument {
  readonly messageId:      string;
  readonly commentNumber:  number | null;
  /** The decision this message answers, the document agent's own question, anchored where the question was; `null` on any other. */
  readonly decisionId:     string | null;
  /** The answer in parts, with `decisionId`. */
  readonly answer:         BoardDocumentAnswerDocument | null;
  readonly anchor:         BoardCommentAnchorDocument | null;
  /** The anchor's lines at the head version; `null` when unanchored or orphaned. */
  readonly placement:      BoardLineRangeDocument | null;
  readonly orphaned:       boolean;
  readonly text:           string;
  readonly from:           BoardDocumentMessageSender;
  readonly state:          BoardDocumentMessageState;
  readonly queuedAt:       string;
  readonly deliveryNumber: number | null;
  readonly agentTurn:      number | null;
}

export interface BoardLineEditDocument {
  readonly fromLine:         number;
  readonly toLine:           number;
  readonly originalLines:    readonly string[];
  readonly replacementLines: readonly string[];
}

export interface BoardDocumentProposalDocument {
  readonly proposalId:       string;
  readonly jobId:            string;
  readonly baseNumber:       number | null;
  readonly edits:            readonly BoardLineEditDocument[];
  readonly summary:          string;
  readonly answersMessageId: string | null;
  readonly forSpecNumber:    number | null;
  readonly state:            BoardDocumentProposalState;
  readonly appliedNumber:    number | null;
  readonly at:               string;
  readonly headLines:        BoardLineRangeDocument | null;
}

export type BoardFlowRowKeyDocument = BoardStepKeyDocument | 'done-on-main';

/** Where a ticket stands in its flow: at a row, or waiting at a hook point between two. */
export type BoardTicketFlowPositionDocument = BoardFlowRowKeyDocument | BoardHookPointNameDocument;

/** One hook point of the ticket's route, passed, waited at or ahead, with the hooks of the version its list is read from. */
export interface BoardTicketHookPointListDocument {
  readonly hookPoint:       BoardHookPointNameDocument;
  readonly standing:        'passed' | 'waiting-here' | 'ahead';
  /** `null` where no version applies, as for a hook point passed without waiting. */
  readonly pipelineVersion: number | null;
  readonly hooks:           readonly BoardHookDocument[];
}

/** The pipeline a ticket runs on: the phases its runs read, the Ticket phase from the version it was filed under, and its hook points in run order. */
export interface BoardTicketPipelineDocument extends BoardPipelinePhasesDocument {
  /** `null` for a ticket filed while no version was applied. */
  readonly filedUnderVersion: number | null;
  readonly hookPoints:        readonly BoardTicketHookPointListDocument[];
}

/** What the run that made a version read: each of the ticket's files at its version, and the main line's commit it started from. */
export interface BoardArtifactMadeFromDocument {
  readonly files:      readonly { readonly fileName: string; readonly version: string }[];
  readonly mainCommit: string | null;
}

/** The phase a file is listed under; a group that holds nothing is not shown. */
export type BoardArtifactGroupDocument = 'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';

export type BoardArtifactStandingDocument = 'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';

/** Where a file stands against the step that makes it, as the edit session's moves judge it; only a file at its step may change. */
export type BoardArtifactStepStandingDocument = 'before-its-step' | 'at-its-step' | 'past-its-step';

/** A hook's new version offered in place of User's pinned one, and who made it; its Apply makes it current. */
export interface BoardOfferedVersionDocument {
  readonly version:     string;
  readonly byteCount:   number;
  readonly deliveredBy:
    | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
    | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string };
}

/** An agent's proposed edit of the file, or a hook's offer, which has no edits. */
export interface BoardArtifactProposalDocument extends BoardDocumentProposalDocument {
  readonly offer: BoardOfferedVersionDocument | null;
}

/** A markdown file's edit session: the messages to its agent, its proposals, the mode, the version its agent called ready and its agent. */
export interface BoardArtifactSessionDocument {
  readonly proposalMode:  BoardProposalMode;
  readonly readyAtNumber: number | null;
  /** How the file's next agent starts after User's Compact or Clear; `null` once it started. */
  readonly freshStart:    'compact' | 'clear' | null;
  readonly agentJobId:    string | null;
  readonly messages:      readonly BoardDocumentMessageDocument[];
  readonly proposals:     readonly BoardArtifactProposalDocument[];
}

/** Who made a version, and at which row's step. */
export type BoardArtifactDelivererDocument =
  | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
  | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string }
  | { readonly kind: 'person'; readonly rowId: string }
  | { readonly kind: 'edit-session'; readonly rowId: string; readonly jobId: string }
  | { readonly kind: 'kept-by-forge'; readonly rowId: string };

/** One version of a file: the hex SHA-256 of its bytes, of which a view shows the first four digits. */
export interface BoardArtifactVersionDocument {
  /** Its place among the file's versions, oldest first from 1, which a session's anchors and proposals name. */
  readonly number:      number;
  readonly version:     string;
  readonly byteCount:   number;
  readonly at:          string;
  readonly deliveredBy: BoardArtifactDelivererDocument;
  /** `null` for a version a person or forge made. */
  readonly madeFrom:    BoardArtifactMadeFromDocument | null;
}

export interface BoardArtifactSignOffDocument {
  readonly version:       string;
  readonly approvalRowId: string;
  readonly at:            string;
}

export interface BoardTicketArtifactDocument {
  /** The file's name, or a Delivers entry with `*` while no file matched it. */
  readonly fileName:         string;
  readonly group:            BoardArtifactGroupDocument;
  /** `null` for a file forge keeps and for one a hook delivers. */
  readonly deliveringRowId:  BoardFlowRowKeyDocument | null;
  /** The hook that delivers the file; `null` for a file of a row or one forge keeps. */
  readonly deliveringHookId: BoardHookIdDocument | null;
  readonly deliversEntry:    BoardDeliversEntryDocument | null;
  readonly standing:         BoardArtifactStandingDocument;
  readonly currentVersion:   BoardArtifactVersionDocument | null;
  /** Oldest first; a withdrawn file's versions stay readable. */
  readonly earlierVersions:  readonly BoardArtifactVersionDocument[];
  readonly signOffs:         readonly BoardArtifactSignOffDocument[];
  readonly stepStanding:     BoardArtifactStepStandingDocument | null;
  readonly keptByForge:      boolean;
  /** For `meta.json` only: the time of its last entry. */
  readonly lastWrittenAt:    string | null;
  /** A markdown file's edit session; `null` for any other file and for a Delivers entry no file matched yet. */
  readonly session:          BoardArtifactSessionDocument | null;
}

/** Why a held ticket's record cannot be used; `reason` is the forge's own sentence, shown as it is. */
export type BoardHeldTicketRecordDocument =
  | { readonly verdict: 'absent' }
  | { readonly verdict: 'damaged'; readonly reason: string }
  | { readonly verdict: 'older-format'; readonly formatVersion: number }
  | { readonly verdict: 'unreachable'; readonly reason: string };

/** `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/artifacts`. */
export interface GaiaTicketArtifactsDocument {
  readonly ticketArtifactsVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts;
  readonly ticketId:               string;
  readonly storageAdapterId:       string;
  /** Where a person finds the ticket's stored files; `null` offers no "Open the ticket's folder". */
  readonly folder:                 string | null;
  readonly currentStep:            BoardTicketFlowPositionDocument;
  readonly pipeline:               BoardTicketPipelineDocument;
  readonly listing:
    | { readonly verdict: 'listed'; readonly artifacts: readonly BoardTicketArtifactDocument[] }
    | { readonly verdict: 'held'; readonly record: BoardHeldTicketRecordDocument };
}

export type BoardStorageReachabilityDocument = { readonly verdict: 'reachable' } | { readonly verdict: 'unreachable'; readonly reason: string };

export interface BoardInstalledStorageDocument {
  readonly adapterId:    string;
  readonly adapterName:  string;
  readonly description:  string;
  readonly reachability: BoardStorageReachabilityDocument;
}

/** `GET /api/v1/forges/<trackerId>/artifact-storages`: what "Stored in" offers, and the applied version's choice, `null` before an Apply. */
export interface GaiaArtifactStoragesDocument {
  readonly ticketArtifactsVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts;
  readonly storages:               readonly BoardInstalledStorageDocument[];
  readonly boardChoice:            { readonly adapterId: string } | null;
}
