/**
 * A forge's board artifacts as Gaia reads them: the constitution, each step's instructions with the forge's default, the board's copy and
 * the default it was copied from, each agent hook's own instructions, who applied each, the Board artifacts of the applied version and of
 * the draft with who uses each, a board artifact's versions on the main line, and its text at one of them.
 */
import type {
  BoardArtifactChangeKind,
  BoardCopyableAgentStep,
  BoardHookId,
  BoardRowReference
} from './BoardPipelineRecord.ts';

/** A board artifact's text, and its version: the full SHA-256 of its bytes, whose first four digits a view shows. */
export interface BoardArtifactText {
  readonly markdown:    string;
  readonly contentHash: string;
}

/**
 * The version whose "Update pipeline" commit last changed the file, else that commit, as a pull brings one, with its author's name and email
 * and when it was committed; `none`: never on the main line.
 */
export type BoardArtifactApplier =
  | { readonly by: 'version'; readonly versionNumber: number; readonly appliedAt: string; readonly commit: string }
  | { readonly by: 'commit'; readonly commit: string; readonly authorName: string; readonly authorEmail: string; readonly committedAt: string }
  | { readonly by: 'none' };

/** A board artifact on the main line and in the draft. */
export interface BoardArtifactState {
  /** The project's path it is stored at, such as `forge/constitution.md`. */
  readonly path:       string;
  readonly onMainLine: { readonly text: BoardArtifactText; readonly applier: BoardArtifactApplier } | null;
  /** What the draft does to it, with the text it leaves (`null` for a removal); `null` where no draft changes it. */
  readonly inDraft:    { readonly change: BoardArtifactChangeKind; readonly text: BoardArtifactText | null } | null;
}

/** The default's text a copy was made from: the draft's while the draft makes the copy, else the main line's; `none` with no copy. */
export type BoardCopyOrigin = { readonly from: 'draft' | 'main-line'; readonly text: BoardArtifactText } | { readonly from: 'none' };

export interface BoardStepInstructions {
  readonly agentStep:                 BoardCopyableAgentStep;
  /** The forge's installed default, read only; `null` where the install lacks it. */
  readonly forgeDefault:              { readonly path: string; readonly text: BoardArtifactText } | null;
  readonly copy:                      BoardArtifactState;
  readonly origin:                    BoardCopyOrigin;
  /** "Forge's default changed since you copied it." */
  readonly defaultChangedSinceCopied: boolean;
}

export interface BoardHookInstructions {
  readonly hookId:   BoardHookId;
  readonly artifact: BoardArtifactState;
}

/** "Instructions' source". */
export type BoardInstructionsSource = 'forge-default' | 'board-copy' | 'hook-own';

export type BoardInstructionsAgent =
  | { readonly kind: 'step'; readonly stepKey: BoardCopyableAgentStep }
  | { readonly kind: 'hook'; readonly hookId: BoardHookId };

/** The document one agent of a definition reads. */
export interface BoardAgentInstructions {
  readonly agent:          BoardInstructionsAgent;
  readonly name:           string;
  /** `false` for a step or hook the route, a phase's switch or the code's approver leaves out. */
  readonly inUse:          boolean;
  readonly source:         BoardInstructionsSource;
  readonly path:           string;
  /** `null` for a hook with no instructions yet, or a default the install lacks. */
  readonly contentHash:    string | null;
  /** The names under its "What you deliver"; `null` where it has no such section. */
  readonly deliveredNames: readonly string[] | null;
}

export interface BoardArtifactsOfADefinition {
  readonly constitutionUsedBy: readonly BoardRowReference[];
  readonly instructions:       readonly BoardAgentInstructions[];
}

export interface BoardArtifacts {
  readonly constitution:     BoardArtifactState;
  readonly stepInstructions: readonly BoardStepInstructions[];
  readonly hookInstructions: readonly BoardHookInstructions[];
  readonly applied:          BoardArtifactsOfADefinition | null;
  readonly draft:            BoardArtifactsOfADefinition | null;
}

export type BoardArtifactsReading =
  | { readonly readingVerdict: 'readable'; readonly artifacts: BoardArtifacts }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

export interface BoardArtifactVersion {
  readonly commit:      string;
  /** `null` at a commit that removed the file. */
  readonly contentHash: string | null;
  readonly applier:     Exclude<BoardArtifactApplier, { readonly by: 'none' }>;
}

export type BoardArtifactVersionsReading =
  | { readonly readingVerdict: 'readable'; readonly path: string; readonly versions: readonly BoardArtifactVersion[] }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

export type BoardArtifactVersionReading =
  | { readonly readingVerdict: 'readable'; readonly path: string; readonly commit: string; readonly text: BoardArtifactText }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };
