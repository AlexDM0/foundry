/**
 * A worker's hand-over of its job folder: what Hephaestus read from the folder before the hold, and the answer the worker gets back. The
 * answer is plain JSON, so it travels in the Hatch's reply.
 */
import type { HandedOverArtifact } from '../../domain/tracker-model/TicketArtifactMoves.ts';

export interface FolderFileSize {
  fileName:  string;
  byteCount: number;
}

/** The job folder's files, each read and hashed; a file larger than forge stores is only measured. */
export interface HandedOverFolder {
  files:      readonly HandedOverArtifact[];
  tooLarge:   readonly FolderFileSize[];
  /** Files the folder lists that could not be read. */
  unreadable: readonly string[];
}

/** What a hand-over did, by file name: what the worker can still repair is `missing`, `empty`, `tooLarge` and `tooMany`. */
export interface HandOverAnswer {
  /** Files stored as a new version. */
  stored:     string[];
  /** Files whose bytes are already their current version. */
  unchanged:  string[];
  /** Files the row delivered before that this hand-over no longer holds; their versions stay readable. */
  withdrawn:  string[];
  /** Files that match none of the row's Delivers entries: working files, not stored. */
  ignored:    string[];
  /** Stored files that hold no byte. */
  empty:      string[];
  /** Delivers entries that hold fewer files than they expect. */
  missing:    string[];
  /** Delivers entries that hold more files than they take. */
  tooMany:    string[];
  /** Files that match an entry and are larger than forge stores. */
  tooLarge:   FolderFileSize[];
  unreadable: string[];
}
