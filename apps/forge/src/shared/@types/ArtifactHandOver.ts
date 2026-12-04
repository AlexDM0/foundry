/**
 * A worker's hand-over of its job folder: the folder as Hephaestus listed it before the hold, and the answer the worker gets back. The
 * answer is plain JSON, so it travels in the Hatch's reply.
 */
import type { HandedOverArtifact } from '../../domain/tracker-model/TicketArtifactMoves.ts';

export interface FolderFileSize {
  fileName:  string;
  byteCount: number;
}

/** Reads and hashes the named files of the folder; a file that cannot be read, or is a link, is named unreadable. */
export type ReadFolderFiles = (fileNames: readonly string[]) => { files: HandedOverArtifact[]; unreadable: string[] };

/**
 * The job folder listed before the hold, no file read: the hand-over reads only the files that match its row's Delivers, so a working
 * file is never read. A file larger than forge stores is only measured.
 */
export interface HandedOverFolder {
  /** The folder's own regular files that forge can store, with their sizes. */
  listed:          readonly FolderFileSize[];
  tooLarge:        readonly FolderFileSize[];
  /** Entries that could not be listed, and links, which are never followed. */
  unreadable:      readonly string[];
  read:            ReadFolderFiles;
  /** The commit the job's run started from, as its start record holds it; absent where none is recorded. */
  runStartCommit?: string;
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
