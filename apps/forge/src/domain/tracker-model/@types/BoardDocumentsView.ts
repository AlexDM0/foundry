/**
 * The board's documents as a client is shown them: each document on the main line and in the draft with who applied it, a step's copy with
 * forge's default and the origin, the instructions each agent of a definition reads, and a document's versions on the main line.
 */
import type {
  BoardDocumentChangeOfTextKind,
  CopyableAgentStep,
  HookId,
  DefinitionRowReference,
  UserId
} from './Pipeline.ts';

/** A commit's author as git records it; no person's identity beyond what the commit holds. */
export interface CommitAuthor {
  name:  string;
  email: string;
}

/**
 * Who applied a board document as the main line holds it: the version whose "Update pipeline" commit last changed its file, or, for a
 * change no version made (a pull, a merge, a commit by hand), that commit with its author and the time it was committed. `none`: never held.
 */
export type BoardDocumentApplier =
  | { by: 'version'; versionNumber: number; appliedBy: UserId; appliedAt: string; commit: string }
  | { by: 'commit'; commit: string; author: CommitAuthor; at: string }
  | { by: 'none' };

export interface DocumentText {
  markdown:    string;
  contentHash: string;
}

export interface BoardDocumentState {
  path:       string;
  onMainLine: { text: DocumentText; applier: BoardDocumentApplier } | null;
  inDraft:    { change: BoardDocumentChangeOfTextKind; text: DocumentText | null } | null;
}

export type ServedCopyOrigin = { from: 'draft' | 'main-line'; text: DocumentText } | { from: 'none' };

/** Forge's default has its path in the install even where the install lacks its text (`null`). */
export interface StepInstructionsState {
  agentStep:                 CopyableAgentStep;
  forgeDefault:              { path: string; text: DocumentText | null };
  copy:                      BoardDocumentState;
  origin:                    ServedCopyOrigin;
  defaultChangedSinceCopied: boolean;
}

export interface HookInstructionsState {
  hookId:   HookId;
  document: BoardDocumentState;
}

export type InstructionsSourceOfAgent = 'forge-default' | 'board-copy' | 'hook-own';

export type InstructionsAgentRow = { kind: 'step'; stepKey: CopyableAgentStep } | { kind: 'hook'; hookId: HookId };

export interface AgentInstructions {
  agent:          InstructionsAgentRow;
  name:           string;
  inUse:          boolean;
  source:         InstructionsSourceOfAgent;
  path:           string;
  contentHash:    string | null;
  deliveredNames: string[] | null;
}

export interface BoardArtifacts {
  constitutionUsedBy: DefinitionRowReference[];
  instructions:       AgentInstructions[];
}

export interface BoardDocuments {
  constitution:     BoardDocumentState;
  stepInstructions: StepInstructionsState[];
  hookInstructions: HookInstructionsState[];
  applied:          BoardArtifacts | null;
  draft:            BoardArtifacts | null;
}

export type BoardDocumentsServed = { verdict: 'read'; documents: BoardDocuments } | { verdict: 'main-line-unreadable'; path: string };

export interface BoardDocumentVersion {
  commit:      string;
  contentHash: string | null;
  applier:     Exclude<BoardDocumentApplier, { by: 'none' }>;
}

export type BoardDocumentVersionsServed = { verdict: 'read'; path: string; versions: BoardDocumentVersion[] } | { verdict: 'main-line-unreadable'; path: string };

export type BoardDocumentVersionServed =
  | { verdict: 'read'; path: string; commit: string; text: DocumentText }
  | { verdict: 'not-a-version' }
  | { verdict: 'main-line-unreadable'; path: string };
