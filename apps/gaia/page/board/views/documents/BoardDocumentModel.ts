/**
 * The editor of a board document, pure: which text a route opens (the constitution, a step's copy, a hook's own instructions or forge's
 * default, in the draft or on the main line), whether it can change, its bar, its notice, the comparison of forge's defaults, the
 * breadcrumb and where the foot leads, the command a save sends, and an earlier version's items and strip.
 */
import { PAGE_CONTRACT_VERSIONS }                                                                from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardArtifactsDocument, BoardArtifactStateDocument, BoardArtifactVersionDocument } from '../../../@types/board/BoardArtifactsDocuments.ts';
import type { BoardCommandDocument }                                                             from '../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardArtifactReferenceDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardRoute }                                   from '../../../shared/BoardRouter.ts';
import { BoardDocumentRoute, type BoardDocumentRouteTarget } from '../../shared/routing/BoardDocumentRoute.ts';
import { HookPointNameUtil }                                 from '../../utils/HookPointNameUtil.ts';
import { LineChangesUtil, type LineChange }                  from '../../utils/LineChangesUtil.ts';
import { TimeUtil, type TimestampSlices }                    from '../../utils/TimeUtil.ts';

/** The document as the editor opens it. */
export interface OpenedBoardDocument {
  /** What the bar names: the stored path, or a hook's name for its own instructions. */
  readonly fileText:       string;
  readonly fileIsPath:     boolean;
  /** "Your copy", "Forge's default", "This board's"; `null` for the constitution. */
  readonly tag:            string | null;
  readonly markdown:       string;
  /** The first four digits of its version, `null` for a document with no text yet. */
  readonly versionDigits:  string | null;
  readonly canChange:      boolean;
  /** The draft holds a text of it already: "Draft saved". */
  readonly savedInDraft:   boolean;
  /** The board artifact a save writes and whose earlier versions the bar lists; `null` for forge's default. */
  readonly reference:      BoardArtifactReferenceDocument | null;
  /** "Forge's default changed since you copied it." on a copy that can change. */
  readonly defaultChanged: boolean;
  /** Forge's default against the one the copy was made from, the version of the latter; `null` where there is no comparison. */
  readonly comparison:     { readonly sinceDigits: string; readonly changes: readonly LineChange[] } | null;
}

export type OpenedBoardDocumentReading =
  | { readonly verdict: 'opened'; readonly document: OpenedBoardDocument }
  | { readonly verdict: 'missing'; readonly sentence: string };

/** "Pipeline / Builder / Instructions": each crumb with where it leads, the last with none. */
export interface BoardDocumentCrumb {
  readonly label: string;
  readonly route: BoardRoute | null;
}

/** An earlier version in the bar's menu. */
export interface EarlierBoardDocumentItem {
  readonly commit: string;
  readonly label:  string;
}

/** A version is shown by its content hash's first four digits. */
const VERSION_DIGITS = 4;

const STEP_NAMES: Readonly<Record<BoardAgentStepKeyDocument, string>> = {
  'spec':      'Spec',
  'ticket':    'Ticket',
  'plan':      'Plan',
  'builder':   'Builder',
  'reviewer':  'Reviewer',
  're-review': 'Re-review',
};

function digitsOf(contentHash: string): string {
  return contentHash.slice(0, VERSION_DIGITS);
}

/** The text a board artifact holds where the editor reads it: the draft's change first in edit mode, else the main line's. */
function textOfState(state: BoardArtifactStateDocument, mode: 'edit' | 'view'): { readonly markdown: string; readonly contentHash: string } | null {
  if (mode === 'edit' && state.inDraft !== null) return state.inDraft.text;
  return state.onMainLine?.text ?? null;
}

/** The agents the mode reads: the draft's in edit mode, so a step renamed or a hook added in the draft is named so, else the applied version's. */
function agentsOfMode(artifacts: BoardArtifactsDocument | null, mode: 'edit' | 'view'): BoardArtifactsDocument['applied'] {
  if (artifacts === null) return null;
  return mode === 'edit' ? artifacts.draft ?? artifacts.applied : artifacts.applied;
}

/** A hook's name as the mode reads it, else as the definition names it, else its id. */
function hookNameOf(
  hookId: string,
  artifacts: BoardArtifactsDocument | null,
  mode: 'edit' | 'view',
  definition: BoardPipelineRecordDefinitionDocument | null,
): string {
  const agent = agentsOfMode(artifacts, mode)?.instructions.find((entry) => entry.agent.kind === 'hook' && entry.agent.hookId === hookId);
  return agent?.name ?? (definition === null ? null : HookPointNameUtil.hookOf(hookId, definition)?.name) ?? hookId;
}

/** A step's name as the mode reads it, as its dialog and the Board artifacts panel name it; forge's word for the step where none is read. */
function stepNameOf(stepKey: BoardAgentStepKeyDocument, artifacts: BoardArtifactsDocument | null, mode: 'edit' | 'view'): string {
  const agent = agentsOfMode(artifacts, mode)?.instructions.find((entry) => entry.agent.kind === 'step' && entry.agent.stepKey === stepKey);
  return agent?.name ?? STEP_NAMES[stepKey];
}

function openedDocumentOf(
  artifacts: BoardArtifactsDocument,
  target: BoardDocumentRouteTarget,
  definition: BoardPipelineRecordDefinitionDocument | null,
): OpenedBoardDocumentReading {
  const { document, mode } = target;
  const canChangeInMode = mode === 'edit';
  switch (document.kind) {
    case 'constitution': {
      const text = textOfState(artifacts.constitution, mode);
      return {
        verdict:  'opened',
        document: {
          fileText:       artifacts.constitution.path,
          fileIsPath:     true,
          tag:            null,
          markdown:       text?.markdown ?? '',
          versionDigits:  text === null ? null : digitsOf(text.contentHash),
          canChange:      canChangeInMode,
          savedInDraft:   canChangeInMode && artifacts.constitution.inDraft !== null,
          reference:      { kind: 'constitution' },
          defaultChanged: false,
          comparison:     null,
        },
      };
    }
    case 'instructions-copy': {
      const step = artifacts.stepInstructions.find((candidate) => candidate.agentStep === document.agentStep);
      const text = step === undefined ? null : textOfState(step.copy, mode);
      if (step === undefined || text === null) {
        return { verdict: 'missing', sentence: `This board has no copy of the ${stepNameOf(document.agentStep, artifacts, mode)} instructions.` };
      }
      return {
        verdict:  'opened',
        document: {
          fileText:       step.copy.path,
          fileIsPath:     true,
          tag:            'Your copy',
          markdown:       text.markdown,
          versionDigits:  digitsOf(text.contentHash),
          canChange:      canChangeInMode,
          savedInDraft:   canChangeInMode && step.copy.inDraft !== null,
          reference:      { kind: 'instructions-copy', agentStep: document.agentStep },
          defaultChanged: canChangeInMode && step.defaultChangedSinceCopied,
          comparison:     null,
        },
      };
    }
    case 'hook-instructions': {
      const hook = artifacts.hookInstructions.find((candidate) => candidate.hookId === document.hookId);
      const text = hook === undefined ? null : textOfState(hook.artifact, mode);
      if (text === null && !canChangeInMode) return { verdict: 'missing', sentence: `${hookNameOf(document.hookId, artifacts, mode, definition)} has no instructions yet.` };
      return {
        verdict:  'opened',
        document: {
          fileText:       `${hookNameOf(document.hookId, artifacts, mode, definition)} instructions`,
          fileIsPath:     false,
          tag:            'This board\'s',
          markdown:       text?.markdown ?? '',
          versionDigits:  text === null ? null : digitsOf(text.contentHash),
          canChange:      canChangeInMode,
          savedInDraft:   canChangeInMode && hook !== undefined && hook.artifact.inDraft !== null,
          reference:      { kind: 'hook-instructions', hookId: document.hookId },
          defaultChanged: false,
          comparison:     null,
        },
      };
    }
    case 'forge-default': {
      const step = artifacts.stepInstructions.find((candidate) => candidate.agentStep === document.agentStep);
      const forgeDefault = step?.forgeDefault ?? null;
      if (step === undefined || forgeDefault === null) {
        return { verdict: 'missing', sentence: `Forge's default of the ${stepNameOf(document.agentStep, artifacts, mode)} instructions is not installed.` };
      }
      const comparison = target.comparesTheDefaults && step.origin.from !== 'none'
        ? { sinceDigits: digitsOf(step.origin.text.contentHash), changes: LineChangesUtil.changesOf(step.origin.text.markdown, forgeDefault.text.markdown) }
        : null;
      return {
        verdict:  'opened',
        document: {
          fileText:       forgeDefault.path,
          fileIsPath:     true,
          tag:            'Forge\'s default',
          markdown:       forgeDefault.text.markdown,
          versionDigits:  digitsOf(forgeDefault.text.contentHash),
          canChange:      false,
          savedInDraft:   false,
          reference:      null,
          defaultChanged: false,
          comparison,
        },
      };
    }
  }
}

/** The middle crumb: the step or the hook the editor was opened from, by its name as the mode reads it, or the Board artifacts panel. */
function originLabelOf(target: BoardDocumentRouteTarget, artifacts: BoardArtifactsDocument | null, definition: BoardPipelineRecordDefinitionDocument | null): string {
  const { origin, mode } = target;
  if (origin.kind === 'board-artifacts') return 'Board artifacts';
  return origin.kind === 'step' ? stepNameOf(origin.stepKey, artifacts, mode) : hookNameOf(origin.hookId, artifacts, mode, definition);
}

function crumbsOf(
  target: BoardDocumentRouteTarget,
  artifacts: BoardArtifactsDocument | null,
  definition: BoardPipelineRecordDefinitionDocument | null,
): BoardDocumentCrumb[] {
  return [
    { label: 'Pipeline', route: BoardDocumentRoute.pipelineReturnRouteOf(target.mode, null) },
    { label: originLabelOf(target, artifacts, definition), route: originRouteOf(target) },
    { label: target.document.kind === 'constitution' ? 'Constitution' : 'Instructions', route: null },
  ];
}

/** Where "Done", "Back" and the middle crumb lead: the dialog as it was left, or the pipeline with the Board artifacts panel open. */
function originRouteOf(target: BoardDocumentRouteTarget): BoardRoute {
  return BoardDocumentRoute.pipelineReturnRouteOf(target.mode, target.origin);
}

/** The same document in another form: forge's default, the comparison of the defaults, the copy, or an earlier version. */
function routeOf(target: BoardDocumentRouteTarget, changes: Partial<BoardDocumentRouteTarget>): BoardRoute {
  return BoardDocumentRoute.editorRouteOf({
    ...target, comparesTheDefaults: false, earlierCommit: null, ...changes
  });
}

/** One edit of the draft as its own command, such as "Copy and change". */
function editCommandOf(revision: number, edit: BoardPipelineDraftEditDocument): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-edit', revision, edits: [edit],
  };
}

/** Each save sends the whole text as one edit of the draft. */
function saveCommandOf(revision: number, reference: BoardArtifactReferenceDocument, markdown: string): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand,
    kind:                'pipeline-edit',
    revision,
    edits:               [{ kind: 'write-board-document', document: reference, markdown }],
  };
}

/**
 * "`a71f` · applied 2026-11-03 09:00", or "committed outside a version by Alex Example, 2026-11-03 09:00" for a commit no version made;
 * a commit that removed it carries none.
 */
function earlierItemsOf(versions: readonly BoardArtifactVersionDocument[], slices: TimestampSlices): EarlierBoardDocumentItem[] {
  return versions.flatMap((version) => {
    if (version.contentHash === null) return [];
    const digits = digitsOf(version.contentHash);
    const label = version.applier.by === 'version'
      ? `${digits} · applied ${TimeUtil.fullStampText(version.applier.appliedAt, slices)}`
      : `${digits} · committed outside a version by ${version.applier.authorName}, ${TimeUtil.fullStampText(version.applier.committedAt, slices)}`;
    return [{ commit: version.commit, label }];
  });
}

/** The strip over an earlier version: "Version `a71f` of `forge/constitution.md`. Read only." */
function earlierStripOf(contentHash: string, path: string): string {
  return `Version ${digitsOf(contentHash)} of ${path}. Read only.`;
}

/** "Forge's default changed since you copied it." with the counts, "+1, ~1". */
function comparisonNoticeOf(changes: readonly LineChange[]): string {
  const counts = LineChangesUtil.countsTextOf(LineChangesUtil.countsOf(changes));
  return counts === '' ? 'Forge\'s default changed since you copied it.' : `Forge's default changed since you copied it. ${counts}`;
}

export const BoardDocumentModel = Object.freeze({
  digitsOf,
  openedDocumentOf,
  crumbsOf,
  originRouteOf,
  routeOf,
  saveCommandOf,
  editCommandOf,
  earlierItemsOf,
  earlierStripOf,
  comparisonNoticeOf,
});
