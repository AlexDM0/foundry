/** A ticket's artifacts with each markdown file's edit session, and the storages installed on a forge's machine, in Gaia's model. */
import type { BoardDeliversEntry, BoardStepKey }            from './BoardPipelineRecord.ts';
import type { BoardProposalMode }                           from './BoardVocabulary.ts';
import type { BoardDocumentMessage, BoardDocumentProposal } from './TicketDocuments.ts';

export type BoardFlowRowKey = BoardStepKey | 'done-on-main';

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
}

export interface BoardArtifactSignOff {
  readonly version:       string;
  readonly approvalRowId: string;
  readonly at:            string;
}

export interface BoardTicketArtifact {
  readonly fileName:        string;
  readonly group:           BoardArtifactGroup;
  readonly deliveringRowId: BoardFlowRowKey | null;
  readonly deliversEntry:   BoardDeliversEntry | null;
  readonly standing:        BoardArtifactStanding;
  readonly currentVersion:  BoardArtifactVersion | null;
  readonly earlierVersions: readonly BoardArtifactVersion[];
  readonly signOffs:        readonly BoardArtifactSignOff[];
  readonly stepStanding:    BoardArtifactStepStanding | null;
  readonly keptByForge:     boolean;
  readonly lastWrittenAt:   string | null;
  /** A markdown file's edit session; `null` for any other file and for a Delivers entry no file matched yet. */
  readonly session:         BoardArtifactSession | null;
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
