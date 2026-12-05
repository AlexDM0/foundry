import type { SystemVersion } from 'system-versions/VersionsDocument';

/**
 * What Gaia's relay of a forge's board logs: an event of a forge's stream dropped, never forwarded raw; a stream whose handshake named
 * another system version than the watch read; and a board, presence, crash log, ticket's documents, pipeline record, ticket's artifacts or
 * installed storages read that did not ingest. No entry holds a token.
 */
export type BoardRelayLogEntry =
  | {
    readonly kind:        'event-dropped';
    readonly trackerId:   string;
    readonly stream:      string;
    readonly eventName:   string;
    readonly invalidKeys: readonly string[];
  }
  | {
    readonly kind:                  'handshake-version-differs';
    readonly trackerId:             string;
    readonly stream:                string;
    readonly versionWatchRead:      SystemVersion;
    readonly versionHandshakeNamed: SystemVersion | null;
  }
  | { readonly kind: 'board-unreadable'; readonly trackerId: string; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'presence-unreadable'; readonly trackerId: string; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'crash-log-unreadable'; readonly trackerId: string; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'ticket-documents-unreadable'; readonly trackerId: string; readonly ticketId: string; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'pipeline-record-unreadable'; readonly trackerId: string; readonly part: PipelineRecordPart; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'ticket-artifacts-unreadable'; readonly trackerId: string; readonly ticketId: string; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'ticket-code-change-unreadable'; readonly trackerId: string; readonly ticketId: string; readonly invalidKeys: readonly string[] }
  | { readonly kind: 'artifact-storages-unreadable'; readonly trackerId: string; readonly invalidKeys: readonly string[] };

/** Which read of the pipeline's record: the list of versions, one version, or the draft. */
export type PipelineRecordPart = 'versions' | 'version' | 'draft' | 'board-documents' | 'board-document-versions' | 'board-document-version';

export type BoardRelayLog = (entry: BoardRelayLogEntry) => void;
