/**
 * A ticket's artifacts with each markdown file's edit session, and the storages installed on a forge's machine, in Gaia's model. Line numbers
 * are 1-based, and a range includes both ends.
 */
import type {
  BoardDeliversEntry,
  BoardHook,
  BoardHookId,
  BoardHookPointName,
  BoardPipelinePhases,
  BoardStepKey
} from './BoardPipelineRecord.ts';
import type {
  BoardCommentView,
  BoardDocumentMessageSender,
  BoardDocumentMessageState,
  BoardDocumentProposalState,
  BoardProposalMode
} from './BoardVocabulary.ts';

export interface BoardLineRange {
  readonly from: number;
  readonly to:   number;
}

export interface BoardColumnRange {
  readonly from: number;
  readonly to:   number;
}

export interface BoardDiagramAnchor {
  readonly lines:       BoardLineRange;
  readonly diagramKind: string;
  readonly nodeId:      string;
  readonly nodeLabel:   string;
}

/** Where a comment was made, as sent. */
export interface BoardCommentAnchor {
  readonly view:             BoardCommentView;
  readonly versionNumber:    number;
  readonly lines:            BoardLineRange;
  readonly columns:          BoardColumnRange | null;
  readonly sectionPath:      readonly string[];
  readonly quote:            string | null;
  readonly surroundingLines: BoardLineRange;
  readonly diagram:          BoardDiagramAnchor | null;
}

/** User's answer to the document agent's question in parts: its question, the chosen option's label and User's own words. */
export interface BoardDocumentAnswer {
  readonly question: string;
  /** `null` for an answer of free text alone. */
  readonly choice:   string | null;
  /** The note beside the option, or the free text; `null` with neither. */
  readonly note:     string | null;
}

export interface BoardDocumentMessage {
  readonly messageId:      string;
  readonly commentNumber:  number | null;
  /** The decision this message answers, the document agent's own question, anchored where the question was; `null` on any other. */
  readonly decisionId:     string | null;
  /** The answer in parts, with `decisionId`. */
  readonly answer:         BoardDocumentAnswer | null;
  readonly anchor:         BoardCommentAnchor | null;
  /** The anchor's lines at the head version; `null` when unanchored or orphaned. */
  readonly placement:      BoardLineRange | null;
  readonly orphaned:       boolean;
  readonly text:           string;
  readonly from:           BoardDocumentMessageSender;
  readonly state:          BoardDocumentMessageState;
  readonly queuedAt:       string;
  readonly deliveryNumber: number | null;
  readonly agentTurn:      number | null;
}

export interface BoardLineEdit {
  readonly fromLine:         number;
  readonly toLine:           number;
  readonly originalLines:    readonly string[];
  readonly replacementLines: readonly string[];
}

/** A hook's new version offered in place of User's pinned one, and who made it. */
export interface BoardOfferedVersion {
  readonly version:     string;
  readonly byteCount:   number;
  readonly deliveredBy:
    | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
    | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string };
}

export interface BoardDocumentProposal {
  readonly proposalId:       string;
  readonly jobId:            string;
  readonly baseNumber:       number | null;
  readonly edits:            readonly BoardLineEdit[];
  readonly summary:          string;
  readonly answersMessageId: string | null;
  readonly forSpecNumber:    number | null;
  readonly state:            BoardDocumentProposalState;
  readonly appliedNumber:    number | null;
  /** A hook's offer only; `null` on an agent's edit. */
  readonly offer:            BoardOfferedVersion | null;
  readonly at:               string;
  readonly headLines:        BoardLineRange | null;
}

export type BoardFlowRowKey = BoardStepKey | 'done-on-main';

/** Where a ticket stands in its flow: at a row, or waiting at a hook point between two. */
export type BoardTicketFlowPosition = BoardFlowRowKey | BoardHookPointName;

export type BoardHookPointStanding = 'passed' | 'waiting-here' | 'ahead';

/** One hook point of the ticket's route with the hooks of the version its list is read from; `null` where no version applies. */
export interface BoardTicketHookPointList {
  readonly hookPoint:       BoardHookPointName;
  readonly standing:        BoardHookPointStanding;
  readonly pipelineVersion: number | null;
  readonly hooks:           readonly BoardHook[];
}

/** The pipeline a ticket runs on: the phases its runs read, and its route's hook points in run order. */
export interface BoardTicketPipeline extends BoardPipelinePhases {
  readonly filedUnderVersion: number | null;
  readonly hookPoints:        readonly BoardTicketHookPointList[];
}

/** What the run that made a version read: each of the ticket's files at its version, and the main line's commit it started from. */
export interface BoardArtifactMadeFrom {
  readonly files:      readonly { readonly fileName: string; readonly version: string }[];
  readonly mainCommit: string | null;
}

export type BoardArtifactGroup = 'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';

export type BoardArtifactStanding = 'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';

export type BoardArtifactStepStanding = 'before-its-step' | 'at-its-step' | 'past-its-step';

/** How the file's next agent starts after User's Compact or Clear. */
export type BoardFreshStart = 'compact' | 'clear';

/** A markdown file's edit session: the messages to its agent, the agent's proposals and a hook's offer, the mode and the live agent. */
export interface BoardArtifactSession {
  readonly proposalMode:  BoardProposalMode;
  readonly readyAtNumber: number | null;
  readonly freshStart:    BoardFreshStart | null;
  readonly agentJobId:    string | null;
  readonly messages:      readonly BoardDocumentMessage[];
  readonly proposals:     readonly BoardDocumentProposal[];
}

export type BoardArtifactDeliverer =
  | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
  | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string }
  | { readonly kind: 'person'; readonly rowId: string }
  | { readonly kind: 'edit-session'; readonly rowId: string; readonly jobId: string }
  | { readonly kind: 'kept-by-forge'; readonly rowId: string };

/** One version of a file: its place among the file's versions, and the hex SHA-256 of its bytes. */
export interface BoardArtifactVersion {
  readonly number:      number;
  readonly version:     string;
  readonly byteCount:   number;
  readonly at:          string;
  readonly deliveredBy: BoardArtifactDeliverer;
  /** `null` for a version a person or forge made. */
  readonly madeFrom:    BoardArtifactMadeFrom | null;
}

export interface BoardArtifactSignOff {
  readonly version:       string;
  readonly approvalRowId: string;
  readonly at:            string;
}

export interface BoardTicketArtifact {
  readonly fileName:         string;
  readonly group:            BoardArtifactGroup;
  /** `null` for a file forge keeps and for one a hook delivers. */
  readonly deliveringRowId:  BoardFlowRowKey | null;
  /** The hook that delivers the file; `null` for a file of a row or one forge keeps. */
  readonly deliveringHookId: BoardHookId | null;
  readonly deliversEntry:    BoardDeliversEntry | null;
  readonly standing:         BoardArtifactStanding;
  readonly currentVersion:   BoardArtifactVersion | null;
  readonly earlierVersions:  readonly BoardArtifactVersion[];
  readonly signOffs:         readonly BoardArtifactSignOff[];
  readonly stepStanding:     BoardArtifactStepStanding | null;
  readonly keptByForge:      boolean;
  readonly lastWrittenAt:    string | null;
  /** A markdown file's edit session; `null` for any other file and for a Delivers entry no file matched yet. */
  readonly session:          BoardArtifactSession | null;
}

/** Why a held ticket's record cannot be used; `reason` is the forge's own sentence. */
export type BoardHeldTicketRecord =
  | { readonly verdict: 'absent' }
  | { readonly verdict: 'damaged'; readonly reason: string }
  | { readonly verdict: 'older-format'; readonly formatVersion: number }
  | { readonly verdict: 'unreachable'; readonly reason: string };

export interface BoardTicketArtifacts {
  readonly ticketId:         string;
  readonly storageAdapterId: string;
  /** Where a person finds the ticket's stored files; `null` for a storage that offers no folder. */
  readonly folder:           string | null;
  readonly currentStep:      BoardTicketFlowPosition;
  readonly pipeline:         BoardTicketPipeline;
  readonly listing:
    | { readonly verdict: 'listed'; readonly artifacts: readonly BoardTicketArtifact[] }
    | { readonly verdict: 'held'; readonly record: BoardHeldTicketRecord };
}

export type BoardStorageReachability = { readonly verdict: 'reachable' } | { readonly verdict: 'unreachable'; readonly reason: string };

export interface BoardInstalledStorage {
  readonly adapterId:    string;
  readonly adapterName:  string;
  readonly description:  string;
  readonly reachability: BoardStorageReachability;
}

export interface BoardArtifactStorages {
  readonly storages:    readonly BoardInstalledStorage[];
  /** The storage the applied version names; `null` while none is applied. */
  readonly boardChoice: { readonly adapterId: string } | null;
}
