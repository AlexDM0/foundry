/**
 * The Board artifacts panel's model, pure: the constitution and the instructions of each agent in use, in the order of the pipeline, each
 * with who uses it, where it is stored, its version and what "Open" opens; and an agent step's instructions as its dialog and its Details
 * show them, with the names they deliver set against the step's Delivers.
 */
import type {
  BoardAgentInstructionsDocument,
  BoardArtifactsDocument,
  BoardArtifactsOfADefinitionDocument,
  BoardArtifactStateDocument,
  BoardInstructionsSourceDocument
} from '../../../../../@types/board/BoardArtifactsDocuments.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardHookIdDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardRowReferenceDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardDocumentTarget } from '../../../../shared/routing/BoardDocumentRoute.ts';
import { HookPointNameUtil }        from '../../../../utils/HookPointNameUtil.ts';
import { CONSTITUTION_FILE_NAME }   from '../../constants/ArtifactFileNames.ts';

export type BoardArtifactsMode = 'view' | 'edit';

/** A name in an open row, and the row of the pipeline it stands for. */
export interface BoardArtifactsPanelName {
  readonly name:   string;
  readonly rowKey: string;
}

export interface BoardArtifactsPanelRow {
  readonly id:          string;
  readonly label:       string;
  /** The source tag of instructions; `null` for the constitution, whose closed row reads its "Used by" line. */
  readonly sourceText:  string | null;
  readonly usedBy:      readonly BoardArtifactsPanelName[];
  readonly storedAt:    string;
  /** The version's first digits, `null` where there is no text yet. */
  readonly versionText: string | null;
  /** Who applied that version: "applied by you with version 3", "committed outside a version by Alex Example"; `null` for forge's default. */
  readonly appliedText: string | null;
  /** What "Open" or "Write" opens; `null` where nothing does, as a hook with no instructions in view mode. */
  readonly opens:       BoardDocumentTarget | null;
  /** "Open" or "Write", with the name it carries for assistive technology. */
  readonly openLabel:   string;
  readonly openName:    string;
}

export interface BoardArtifactsPanelGroup {
  readonly heading: string;
  readonly rows:    readonly BoardArtifactsPanelRow[];
}

/** An agent step's instructions as its dialog's row shows them. */
export interface StepInstructions {
  readonly source:         BoardInstructionsSourceDocument;
  readonly sourceText:     string;
  readonly path:           string;
  readonly versionText:    string | null;
  /** The names under "What you deliver"; `null` where the instructions have no such section. */
  readonly deliveredNames: readonly string[] | null;
}

export const SOURCE_WORDS: Readonly<Record<BoardInstructionsSourceDocument, string>> = {
  'forge-default': 'Forge\'s default',
  'board-copy':    'Your copy',
  'hook-own':      'This board\'s',
};

/** A version is shown by its content hash's first four digits. */
const VERSION_DIGITS = 4;

function versionTextOf(contentHash: string | null): string | null {
  return contentHash === null ? null : contentHash.slice(0, VERSION_DIGITS);
}

/** The definition's artifacts the mode reads: the draft's in edit mode, where there is one, else the applied version's. */
function artifactsOfMode(artifacts: BoardArtifactsDocument, mode: BoardArtifactsMode): BoardArtifactsOfADefinitionDocument | null {
  return mode === 'edit' ? artifacts.draft ?? artifacts.applied : artifacts.applied;
}

/** The text a board artifact holds in the mode: the draft's change where it makes one, else the main line's. */
function shownHashOf(state: BoardArtifactStateDocument, mode: BoardArtifactsMode): string | null {
  if (mode === 'edit' && state.inDraft !== null) return state.inDraft.text?.contentHash ?? null;
  return state.onMainLine?.text.contentHash ?? null;
}

/** Who applied the text the mode shows: the version whose update committed it, a commit no version made, or the draft not applied yet. */
function appliedTextOf(state: BoardArtifactStateDocument | null, mode: BoardArtifactsMode): string | null {
  if (state === null) return null;
  if (mode === 'edit' && state.inDraft !== null) return state.inDraft.text === null ? null : 'changed in the draft, not applied yet';
  const applier = state.onMainLine?.applier;
  if (applier === undefined || applier.by === 'none') return null;
  return applier.by === 'version' ? `applied by you with version ${String(applier.versionNumber)}` : `committed outside a version by ${applier.authorName}`;
}

/** The board artifact an agent's instructions are stored in: a step's copy or a hook's own; `null` for forge's default. */
function instructionsStateOf(artifacts: BoardArtifactsDocument, entry: BoardAgentInstructionsDocument): BoardArtifactStateDocument | null {
  const { agent } = entry;
  if (agent.kind === 'hook') return artifacts.hookInstructions.find((candidate) => candidate.hookId === agent.hookId)?.artifact ?? null;
  if (entry.source !== 'board-copy') return null;
  return artifacts.stepInstructions.find((candidate) => candidate.agentStep === agent.stepKey)?.copy ?? null;
}

function rowNameOf(row: BoardRowReferenceDocument, definition: BoardPipelineRecordDefinitionDocument): BoardArtifactsPanelName | null {
  if (row.kind === 'hook') {
    const hook = HookPointNameUtil.hookOf(row.hookId, definition);
    return hook === null ? null : { name: hook.name, rowKey: row.hookId };
  }
  if (row.kind !== 'step') return null;
  const name = stepNameOf(row.stepKey, definition);
  return name === null ? null : { name, rowKey: row.stepKey };
}

function stepNameOf(stepKey: string, definition: BoardPipelineRecordDefinitionDocument): string | null {
  const { ticketPhase, buildPhase, reviewPhase } = definition;
  switch (stepKey) {
    case 'spec':      return ticketPhase.spec.name;
    case 'ticket':    return ticketPhase.ticket.name;
    case 'plan':      return ticketPhase.plan.name;
    case 'builder':   return buildPhase.builder.name;
    case 'reviewer':  return reviewPhase.reviewer.name;
    case 're-review': return reviewPhase.reReview.name;
    default:          return null;
  }
}

function instructionsTargetOf(entry: BoardAgentInstructionsDocument): BoardDocumentTarget | null {
  if (entry.agent.kind === 'hook') return { kind: 'hook-instructions', hookId: entry.agent.hookId };
  return entry.source === 'board-copy'
    ? { kind: 'instructions-copy', agentStep: entry.agent.stepKey }
    : { kind: 'forge-default', agentStep: entry.agent.stepKey };
}

function instructionsRowOf(artifacts: BoardArtifactsDocument, entry: BoardAgentInstructionsDocument, mode: BoardArtifactsMode): BoardArtifactsPanelRow {
  const rowKey = entry.agent.kind === 'step' ? entry.agent.stepKey : entry.agent.hookId;
  const writes = entry.agent.kind === 'hook' && entry.contentHash === null;
  return {
    id:          `instructions:${rowKey}`,
    label:       entry.name,
    sourceText:  SOURCE_WORDS[entry.source],
    usedBy:      [{ name: entry.name, rowKey }],
    storedAt:    entry.path,
    versionText: versionTextOf(entry.contentHash),
    appliedText: entry.contentHash === null ? null : appliedTextOf(instructionsStateOf(artifacts, entry), mode),
    opens:       writes && mode === 'view' ? null : instructionsTargetOf(entry),
    openLabel:   writes ? 'Write' : 'Open',
    openName:    writes ? `Write the instructions of ${entry.name}` : `Open the instructions of ${entry.name}`,
  };
}

function groupsOf(artifacts: BoardArtifactsDocument, definition: BoardPipelineRecordDefinitionDocument, mode: BoardArtifactsMode): BoardArtifactsPanelGroup[] {
  const ofMode = artifactsOfMode(artifacts, mode);
  const usedBy = (ofMode?.constitutionUsedBy ?? []).flatMap((row) => {
    const name = rowNameOf(row, definition);
    return name === null ? [] : [name];
  });
  const constitution: BoardArtifactsPanelRow = {
    id:          'constitution',
    label:       CONSTITUTION_FILE_NAME,
    sourceText:  null,
    usedBy,
    storedAt:    artifacts.constitution.path,
    versionText: versionTextOf(shownHashOf(artifacts.constitution, mode)),
    appliedText: appliedTextOf(artifacts.constitution, mode),
    opens:       { kind: 'constitution' },
    openLabel:   'Open',
    openName:    `Open ${CONSTITUTION_FILE_NAME}`,
  };
  const instructions = (ofMode?.instructions ?? []).filter((entry) => entry.inUse).map((entry) => instructionsRowOf(artifacts, entry, mode));
  return [
    { heading: 'Constitution', rows: [constitution] },
    ...(instructions.length === 0 ? [] : [{ heading: 'Instructions', rows: instructions }]),
  ];
}

/** "Used by Spec, Plan, Builder": the closed constitution row's line. */
function usedByLineOf(names: readonly BoardArtifactsPanelName[]): string {
  return names.length === 0 ? 'Used by nobody yet' : `Used by ${names.map((name) => name.name).join(', ')}`;
}

function stepInstructionsOf(artifacts: BoardArtifactsDocument, mode: BoardArtifactsMode, stepKey: BoardAgentStepKeyDocument): StepInstructions | null {
  const entry = artifactsOfMode(artifacts, mode)?.instructions.find((candidate) => candidate.agent.kind === 'step' && candidate.agent.stepKey === stepKey);
  return entry === undefined
    ? null
    : {
      source: entry.source, sourceText: SOURCE_WORDS[entry.source], path: entry.path, versionText: versionTextOf(entry.contentHash), deliveredNames: entry.deliveredNames,
    };
}

function hookInstructionsOf(artifacts: BoardArtifactsDocument, mode: BoardArtifactsMode, hookId: BoardHookIdDocument): BoardAgentInstructionsDocument | null {
  return artifactsOfMode(artifacts, mode)?.instructions.find((candidate) => candidate.agent.kind === 'hook' && candidate.agent.hookId === hookId) ?? null;
}

/** The names the instructions deliver that Delivers lacks, and the Delivers entries they never name; neither without such a section. */
function deliveryLinesOf(deliveredNames: readonly string[] | null, deliversNames: readonly string[]): { namedButMissing: string[]; listedButUnnamed: string[] } {
  if (deliveredNames === null) return { namedButMissing: [], listedButUnnamed: [] };
  const listed = deliversNames.filter((fileName) => fileName.trim() !== '');
  return {
    namedButMissing:  deliveredNames.filter((fileName) => !listed.includes(fileName)),
    listedButUnnamed: listed.filter((fileName) => !deliveredNames.includes(fileName)),
  };
}

export const BoardArtifactsPanelModel = Object.freeze({
  groupsOf,
  usedByLineOf,
  stepInstructionsOf,
  hookInstructionsOf,
  deliveryLinesOf,
});
