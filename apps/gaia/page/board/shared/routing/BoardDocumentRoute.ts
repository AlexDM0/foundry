/**
 * The routes between the pipeline and the editor of a board document. The editor is `documents/board/<mode>/<from>/<document>` with
 * `/changes` for the comparison of forge's defaults and `/version/<commit>` for an earlier version; the pipeline is reached back at
 * `pipeline/edit[/board-artifacts | /step/<step> | /hook/<hookId>]` or `pipeline/board-artifacts`, where the editor was opened from.
 */
import type { BoardAgentStepKeyDocument, BoardHookIdDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardRoute }                                     from '../../../shared/BoardRouter.ts';

/** A board document the editor opens: the constitution, a step's copy, a hook's own instructions, or forge's default of a step. */
export type BoardDocumentTarget =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'instructions-copy'; readonly agentStep: BoardAgentStepKeyDocument }
  | { readonly kind: 'hook-instructions'; readonly hookId: BoardHookIdDocument }
  | { readonly kind: 'forge-default'; readonly agentStep: BoardAgentStepKeyDocument };

/** Where the editor was opened from, which its breadcrumb and its foot lead back to. */
export type BoardDocumentOrigin =
  | { readonly kind: 'board-artifacts' }
  | { readonly kind: 'step'; readonly stepKey: BoardAgentStepKeyDocument }
  | { readonly kind: 'hook'; readonly hookId: BoardHookIdDocument };

export interface BoardDocumentRouteTarget {
  readonly document:            BoardDocumentTarget;
  /** Edit mode's editor changes the draft; view mode's reads the main line only. */
  readonly mode:                'edit' | 'view';
  readonly origin:              BoardDocumentOrigin;
  /** Forge's default against the one the copy was made from. */
  readonly comparesTheDefaults: boolean;
  /** An earlier version on the main line, read only; `null` for the current one. */
  readonly earlierCommit:       string | null;
}

/** What the pipeline opens as it is reached back from the editor. */
export interface PipelineReturn {
  readonly boardArtifactsPanelIsOpen: boolean;
  /** The dialog reopened as it was left. */
  readonly dialog:                    BoardDocumentOrigin | null;
}

const BOARD_FORM = 'board';
const SEPARATOR = '/';
const CHANGES_SEGMENT = 'changes';
const VERSION_SEGMENT = 'version';
const BOARD_ARTIFACTS_SEGMENT = 'board-artifacts';
const EDIT_ITEM = 'edit';

const AGENT_STEP_KEYS: readonly BoardAgentStepKeyDocument[] = ['spec', 'ticket', 'plan', 'builder', 'reviewer', 're-review'];

const HOOK_ID_PATTERN = /^hook-[1-9][0-9]*$/u;

function agentStepOf(segment: string | undefined): BoardAgentStepKeyDocument | null {
  return AGENT_STEP_KEYS.find((stepKey) => stepKey === segment) ?? null;
}

function hookIdOf(segment: string | undefined): BoardHookIdDocument | null {
  return segment !== undefined && HOOK_ID_PATTERN.test(segment) ? segment as BoardHookIdDocument : null;
}

function originSegmentsOf(origin: BoardDocumentOrigin): string[] {
  if (origin.kind === 'board-artifacts') return [BOARD_ARTIFACTS_SEGMENT];
  return origin.kind === 'step' ? ['step', origin.stepKey] : ['hook', origin.hookId];
}

/** The origin the segments start with, and how many segments it took; `null` for none. */
function originOfSegments(segments: readonly string[]): { readonly origin: BoardDocumentOrigin; readonly length: number } | null {
  const [first, second] = segments;
  if (first === BOARD_ARTIFACTS_SEGMENT) return { origin: { kind: 'board-artifacts' }, length: 1 };
  const stepKey = first === 'step' ? agentStepOf(second) : null;
  if (stepKey !== null) return { origin: { kind: 'step', stepKey }, length: 2 };
  const hookId = first === 'hook' ? hookIdOf(second) : null;
  return hookId === null ? null : { origin: { kind: 'hook', hookId }, length: 2 };
}

function documentSegmentsOf(document: BoardDocumentTarget): string[] {
  switch (document.kind) {
    case 'constitution':      return ['constitution'];
    case 'instructions-copy': return ['copy', document.agentStep];
    case 'hook-instructions': return ['hook', document.hookId];
    case 'forge-default':     return ['default', document.agentStep];
  }
}

function documentOfSegments(segments: readonly string[]): { readonly document: BoardDocumentTarget; readonly length: number } | null {
  const [first, second] = segments;
  if (first === 'constitution') return { document: { kind: 'constitution' }, length: 1 };
  const agentStep = agentStepOf(second);
  if (first === 'copy' && agentStep !== null) return { document: { kind: 'instructions-copy', agentStep }, length: 2 };
  if (first === 'default' && agentStep !== null) return { document: { kind: 'forge-default', agentStep }, length: 2 };
  const hookId = first === 'hook' ? hookIdOf(second) : null;
  return hookId === null ? null : { document: { kind: 'hook-instructions', hookId }, length: 2 };
}

function editorRouteOf(target: BoardDocumentRouteTarget): BoardRoute {
  const segments = [
    BOARD_FORM,
    target.mode,
    ...originSegmentsOf(target.origin),
    ...documentSegmentsOf(target.document),
    ...(target.comparesTheDefaults ? [CHANGES_SEGMENT] : []),
    ...(target.earlierCommit === null ? [] : [VERSION_SEGMENT, target.earlierCommit]),
  ];
  return { tab: 'documents', item: segments.join(SEPARATOR) };
}

/** The board document a documents route names, `null` for an item of another form. */
function editorTargetOf(route: BoardRoute): BoardDocumentRouteTarget | null {
  if (route.tab !== 'documents' || route.item === null) return null;
  const [form, mode, ...rest] = route.item.split(SEPARATOR);
  if (form !== BOARD_FORM || (mode !== 'edit' && mode !== 'view')) return null;
  const origin = originOfSegments(rest);
  if (origin === null) return null;
  const documentPart = documentOfSegments(rest.slice(origin.length));
  if (documentPart === null) return null;
  let after = rest.slice(origin.length + documentPart.length);
  const comparesTheDefaults = after[0] === CHANGES_SEGMENT;
  if (comparesTheDefaults) after = after.slice(1);
  let earlierCommit: string | null = null;
  if (after[0] === VERSION_SEGMENT && after[1] !== undefined && after[1] !== '') {
    earlierCommit = after[1];
    after = after.slice(2);
  }
  if (after.length > 0) return null;
  return {
    document: documentPart.document, mode, origin: origin.origin, comparesTheDefaults, earlierCommit,
  };
}

/** The pipeline as the editor leads back to it: edit mode with the panel or the dialog, or view mode with the panel open. */
function pipelineReturnRouteOf(mode: 'edit' | 'view', origin: BoardDocumentOrigin | null): BoardRoute {
  if (mode === 'view') return { tab: 'pipeline', item: BOARD_ARTIFACTS_SEGMENT };
  return { tab: 'pipeline', item: [EDIT_ITEM, ...(origin === null ? [] : originSegmentsOf(origin))].join(SEPARATOR) };
}

/** What a pipeline route opens as it is reached back from the editor; `null` for a route that names nothing of it. */
function pipelineReturnOf(item: string | null): PipelineReturn | null {
  if (item === null) return null;
  const [first, ...rest] = item.split(SEPARATOR);
  if (first === BOARD_ARTIFACTS_SEGMENT && rest.length === 0) return { boardArtifactsPanelIsOpen: true, dialog: null };
  if (first !== EDIT_ITEM) return null;
  if (rest.length === 0) return { boardArtifactsPanelIsOpen: false, dialog: null };
  const origin = originOfSegments(rest);
  if (origin === null || origin.length !== rest.length) return null;
  return origin.origin.kind === 'board-artifacts'
    ? { boardArtifactsPanelIsOpen: true, dialog: null }
    : { boardArtifactsPanelIsOpen: false, dialog: origin.origin };
}

export const BoardDocumentRoute = Object.freeze({
  editorRouteOf,
  editorTargetOf,
  pipelineReturnRouteOf,
  pipelineReturnOf,
});
