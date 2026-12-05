/** A ticket's artifacts with each markdown file's edit session, and the storages installed on a forge's machine, in Gaia's model. */
import type {
  BoardDeliversEntry,
  BoardHook,
  BoardHookId,
  BoardHookPointName,
  BoardPipelinePhases,
  BoardStepKey
} from './BoardPipelineRecord.ts';
import type { BoardProposalMode }                           from './BoardVocabulary.ts';
import type { BoardDocumentMessage, BoardDocumentProposal } from './TicketDocuments.ts';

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
