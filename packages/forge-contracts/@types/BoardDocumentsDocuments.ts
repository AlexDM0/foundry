/**
 * The board's documents as forge serves them from forge 7.5 (`GET /api/v1/pipeline/board-documents`): the constitution, each step's
 * instructions with forge's default, the copy and its origin, each agent hook's own, and the Board artifacts of the applied version and
 * the draft; a document's versions on the main line (`.../{boardDocument}/versions`) and one version's text (`.../versions/{commit}`).
 */
import type {
  BoardDocumentChangeKindDocument,
  CopyableAgentStepDocument,
  HookIdDocument,
  RowReferenceDocument
} from './PipelineRecordDocuments.ts';

/** A board document as a path names it: `constitution`, a copyable step's key for the step's copy, or a hook's id for its own instructions. */
export type BoardDocumentKeyDocument = 'constitution' | CopyableAgentStepDocument | HookIdDocument;

/** A document's text, and its version: the full SHA-256 of its bytes in hex, whose first four digits a view shows. */
export interface BoardDocumentTextDocument {
  readonly markdown:    string;
  readonly contentHash: string;
}

/** Who made a commit, as git names its author. From forge 7.8. */
export interface CommitAuthorDocument {
  readonly name:  string;
  readonly email: string;
}

/**
 * Who applied a board document as the main line holds it: the version whose "Update pipeline" commit last changed its file, or, for a change
 * no version made (a pull, a merge, a commit by hand), that commit with its author and from forge 7.8 the time it was committed. `none`: the
 * main line never held it. No board document is signed off.
 */
export type BoardDocumentApplierDocument =
  | { readonly by: 'version'; readonly versionNumber: number; readonly appliedBy: 'USER'; readonly appliedAt: string; readonly commit: string }
  | { readonly by: 'commit'; readonly commit: string; readonly author: CommitAuthorDocument; readonly at: string }
  | { readonly by: 'none' };

/** A board document on the main line and in the draft. */
export interface BoardDocumentStateDocument {
  /** The project's path it is stored at, such as `forge/constitution.md` or `forge/agents/hook-3.md`. */
  readonly path:       string;
  /** `null` where the main line's tip holds no such file. */
  readonly onMainLine: { readonly text: BoardDocumentTextDocument; readonly applier: BoardDocumentApplierDocument } | null;
  /** What the draft does to it, with the text it leaves (`null` for a removal); `null` where no draft changes it. */
  readonly inDraft:    { readonly change: BoardDocumentChangeKindDocument; readonly text: BoardDocumentTextDocument | null } | null;
}

/** The default's text a copy was made from: the draft's while the draft makes the copy, else the main line's; `none` with no copy. */
export type CopyOriginDocument =
  | { readonly from: 'draft' | 'main-line'; readonly text: BoardDocumentTextDocument }
  | { readonly from: 'none' };

/** One of the six steps whose instructions a board may copy. */
export interface StepInstructionsDocument {
  readonly agentStep:                 CopyableAgentStepDocument;
  /** Forge's installed default, read only, at its path under the data folder; `null` where the install lacks it. */
  readonly forgeDefault:              { readonly path: string; readonly text: BoardDocumentTextDocument } | null;
  /** The board's copy, `forge/agents/<name>.md`. */
  readonly copy:                      BoardDocumentStateDocument;
  /** The origin the editor shows; the comparison is `forgeDefault`'s text against it. */
  readonly origin:                    CopyOriginDocument;
  /** "Forge's default changed since you copied it": the default's version differs from the origin's; never without an origin. */
  readonly defaultChangedSinceCopied: boolean;
}

/** An agent hook's own instructions, `forge/agents/<hookId>.md`, named for User by the hook's name. */
export interface HookInstructionsDocument {
  readonly hookId:   HookIdDocument;
  readonly document: BoardDocumentStateDocument;
}

/** "Instructions' source": forge's default, the board's copy, or a hook's own. */
export type InstructionsSourceDocument = 'forge-default' | 'board-copy' | 'hook-own';

/** The agent a set of instructions belongs to: a copyable step, or an agent hook. */
export type InstructionsAgentDocument =
  | { readonly kind: 'step'; readonly stepKey: CopyableAgentStepDocument }
  | { readonly kind: 'hook'; readonly hookId: HookIdDocument };

/** The document one agent of a definition reads, as the Board artifacts panel and the step's dialog show it. */
export interface AgentInstructionsDocument {
  readonly agent:          InstructionsAgentDocument;
  /** The step's or hook's name in this definition. */
  readonly name:           string;
  /** `false` for a step or hook the route, a phase's switch or the code's approver leaves out: kept, and listed by no panel. */
  readonly inUse:          boolean;
  readonly source:         InstructionsSourceDocument;
  /** Where the document is stored: `forge/agents/<name>.md`, forge's default under the data folder, or `forge/agents/<hookId>.md`. */
  readonly path:           string;
  /** `null` for a hook that has no instructions yet, or a default the install lacks. */
  readonly contentHash:    string | null;
  /** The file names under the document's "What you deliver", in the order written; `null` where it has no such section. */
  readonly deliveredNames: readonly string[] | null;
}

/** The board artifacts one definition works by: the constitution with who uses it, and each agent's instructions in run order. */
export interface BoardArtifactsDocument {
  /** Each step and hook in use whose Context or Reads hold the constitution, in run order. */
  readonly constitutionUsedBy: readonly RowReferenceDocument[];
  /** The agents of the route taken in run order, each hook in its hook point's order, then the steps of the other route. */
  readonly instructions:       readonly AgentInstructionsDocument[];
}

export interface BoardDocumentsDocument {
  readonly constitution:     BoardDocumentStateDocument;
  /** The six, in the order Spec, Ticket, Plan, Builder, Reviewer, Re-review. */
  readonly stepInstructions: readonly StepInstructionsDocument[];
  /** Each agent hook of the applied version and of the draft, by id; a removed hook's file is listed nowhere. */
  readonly hookInstructions: readonly HookInstructionsDocument[];
  /** As the applied version and the main line have them; `null` with no readable version applied. */
  readonly applied:          BoardArtifactsDocument | null;
  /** As the draft leaves them; `null` with no readable draft open. */
  readonly draft:            BoardArtifactsDocument | null;
}

/** `GET /api/v1/pipeline/board-documents`: the documents, or the path of the first one a main line git cannot read was asked for. */
export type BoardDocumentsReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly documents: BoardDocumentsDocument }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

/** One commit of the main line that changed the document's file. */
export interface BoardDocumentVersionDocument {
  readonly commit:      string;
  /** `null` at a commit that removed the file. */
  readonly contentHash: string | null;
  readonly applier:     Exclude<BoardDocumentApplierDocument, { readonly by: 'none' }>;
}

/** `GET /api/v1/pipeline/board-documents/{boardDocument}/versions`: newest first, none for a file the main line never held. */
export type BoardDocumentVersionsReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly path: string; readonly versions: readonly BoardDocumentVersionDocument[] }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };

/**
 * `GET /api/v1/pipeline/board-documents/{boardDocument}/versions/{commit}`: the document's text at one of its versions, read only; a commit
 * that is none of its versions, or removed it, is 404 `not-found`.
 */
export type BoardDocumentVersionReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly path: string; readonly commit: string; readonly text: BoardDocumentTextDocument }
  | { readonly readingVerdict: 'main-line-unreadable'; readonly path: string };
