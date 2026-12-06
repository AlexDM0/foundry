/**
 * A forge's board artifacts as the page reads them: the constitution, each step's instructions with the forge's default, the board's copy and
 * the default it was copied from, each agent hook's own instructions, who applied each, the Board artifacts of the applied version and of
 * the draft with who uses each, a board artifact's versions on the main line, and its text at one of them.
 */
import type { PAGE_CONTRACT_VERSIONS } from '../../../src/shared/constants/PageContractVersions.ts';
import type {
  BoardArtifactChangeKindDocument,
  BoardCopyableAgentStepDocument,
  BoardHookIdDocument,
  BoardRowReferenceDocument
} from './BoardPipelineRecordDocuments.ts';

/** A board artifact's text, and its version: the full SHA-256 of its bytes, whose first four digits a view shows. */
export interface BoardArtifactTextDocument {
  readonly markdown:    string;
  readonly contentHash: string;
}

/**
 * The version whose "Update pipeline" commit last changed the file, else that commit, as a pull brings one, with its author's name and email
 * and when it was committed; `none`: never on the main line.
 */
export type BoardArtifactApplierDocument =
  | { readonly by: 'version'; readonly versionNumber: number; readonly appliedAt: string; readonly commit: string }
  | { readonly by: 'commit'; readonly commit: string; readonly authorName: string; readonly authorEmail: string; readonly committedAt: string }
  | { readonly by: 'none' };

/** A board artifact on the main line and in the draft. */
export interface BoardArtifactStateDocument {
  /** The project's path it is stored at, such as `forge/constitution.md`. */
  readonly path:       string;
  readonly onMainLine: { readonly text: BoardArtifactTextDocument; readonly applier: BoardArtifactApplierDocument } | null;
  /** What the draft does to it, with the text it leaves (`null` for a removal); `null` where no draft changes it. */
  readonly inDraft:    { readonly change: BoardArtifactChangeKindDocument; readonly text: BoardArtifactTextDocument | null } | null;
}

/** The default's text a copy was made from: the draft's while the draft makes the copy, else the main line's; `none` with no copy. */
export type BoardCopyOriginDocument = { readonly from: 'draft' | 'main-line'; readonly text: BoardArtifactTextDocument } | { readonly from: 'none' };

export interface BoardStepInstructionsDocument {
  readonly agentStep:                 BoardCopyableAgentStepDocument;
  /** The forge's installed default, read only; `null` where the install lacks it. */
  readonly forgeDefault:              { readonly path: string; readonly text: BoardArtifactTextDocument } | null;
  readonly copy:                      BoardArtifactStateDocument;
  readonly origin:                    BoardCopyOriginDocument;
  /** "Forge's default changed since you copied it." */
  readonly defaultChangedSinceCopied: boolean;
}

export interface BoardHookInstructionsDocument {
  readonly hookId:   BoardHookIdDocument;
  readonly artifact: BoardArtifactStateDocument;
}

/** "Instructions' source". */
export type BoardInstructionsSourceDocument = 'forge-default' | 'board-copy' | 'hook-own';

export type BoardInstructionsAgentDocument =
  | { readonly kind: 'step'; readonly stepKey: BoardCopyableAgentStepDocument }
  | { readonly kind: 'hook'; readonly hookId: BoardHookIdDocument };

/** The document one agent of a definition reads. */
export interface BoardAgentInstructionsDocument {
  readonly agent:          BoardInstructionsAgentDocument;
  readonly name:           string;
  /** `false` for a step or hook the route, a phase's switch or the code's approver leaves out. */
  readonly inUse:          boolean;
  readonly source:         BoardInstructionsSourceDocument;
  readonly path:           string;
  /** `null` for a hook with no instructions yet, or a default the install lacks. */
  readonly contentHash:    string | null;
  /** The names under its "What you deliver"; `null` where it has no such section. */
  readonly deliveredNames: readonly string[] | null;
}

export interface BoardArtifactsOfADefinitionDocument {
  readonly constitutionUsedBy: readonly BoardRowReferenceDocument[];
  readonly instructions:       readonly BoardAgentInstructionsDocument[];
}

export interface BoardArtifactsDocument {
  readonly constitution:     BoardArtifactStateDocument;
  readonly stepInstructions: readonly BoardStepInstructionsDocument[];
  readonly hookInstructions: readonly BoardHookInstructionsDocument[];
  readonly applied:          BoardArtifactsOfADefinitionDocument | null;
  readonly draft:            BoardArtifactsOfADefinitionDocument | null;
}

export type BoardArtifactsReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly artifacts: BoardArtifactsDocument }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

export interface BoardArtifactVersionDocument {
  readonly commit:      string;
  /** `null` at a commit that removed the file. */
  readonly contentHash: string | null;
  readonly applier:     Exclude<BoardArtifactApplierDocument, { readonly by: 'none' }>;
}

export type BoardArtifactVersionsReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly path: string; readonly versions: readonly BoardArtifactVersionDocument[] }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

export type BoardArtifactVersionReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly path: string; readonly commit: string; readonly text: BoardArtifactTextDocument }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

type BoardArtifactsVersionKey = { readonly boardArtifactsVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaBoardArtifacts };

/** `GET /api/v1/forges/<trackerId>/pipeline/board-documents`. */
export type BoardArtifactsAnswerDocument = BoardArtifactsVersionKey & { readonly artifacts: BoardArtifactsReadingDocument };

/** `GET /api/v1/forges/<trackerId>/pipeline/board-documents/<boardDocument>/versions`. */
export type BoardArtifactVersionsAnswerDocument = BoardArtifactsVersionKey & { readonly versions: BoardArtifactVersionsReadingDocument };

/** `GET /api/v1/forges/<trackerId>/pipeline/board-documents/<boardDocument>/versions/<commit>`. */
export type BoardArtifactVersionAnswerDocument = BoardArtifactsVersionKey & { readonly version: BoardArtifactVersionReadingDocument };
