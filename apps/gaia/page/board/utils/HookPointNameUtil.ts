/**
 * The hook points in words, pure: their run order, each one's name and the phase it belongs to, whether a definition leaves it dormant, and
 * a hook of a definition by its id; and the applied definition a board names them by. The pipeline's views and a ticket's views name a hook
 * point alike.
 */
import type { BoardDocument }                                                                        from '../../@types/board/BoardDocument.ts';
import type { BoardHookDocument, BoardHookPointNameDocument, BoardPipelineRecordDefinitionDocument } from '../../@types/board/BoardPipelineRecordDocuments.ts';

/** The seven hook points in the order a ticket passes them. */
export const HOOK_POINTS_IN_RUN_ORDER: readonly BoardHookPointNameDocument[] = [
  'after-the-spec-or-ticket-step',
  'after-the-plan',
  'after-the-ticket',
  'after-the-build',
  'after-the-review',
  'after-approve-the-code',
  'after-the-merge',
];

const HOOK_POINT_NAMES: Readonly<Record<Exclude<BoardHookPointNameDocument, 'after-the-spec-or-ticket-step'>, string>> = {
  'after-the-plan':         'after the plan',
  'after-the-ticket':       'after the ticket',
  'after-the-build':        'after the build',
  'after-the-review':       'after the review',
  'after-approve-the-code': 'after Approve the code',
  'after-the-merge':        'after the merge',
};

/** The phase a hook point belongs to, as a ticket's head names where it stands; what runs after the merge belongs to no phase. */
const PHASE_NAMES: Readonly<Record<BoardHookPointNameDocument, string>> = {
  'after-the-spec-or-ticket-step': 'Ticket phase',
  'after-the-plan':                'Ticket phase',
  'after-the-ticket':              'Ticket phase',
  'after-the-build':               'Build phase',
  'after-the-review':              'Review phase',
  'after-approve-the-code':        'Merge phase',
  'after-the-merge':               'After the merge',
};

/**
 * "after the build"; the first hook point reads "after the spec", or "after the ticket step" on the route Single ticket. With no definition
 * read, the first reads as on the forge's proposed route.
 */
function hookPointNameOf(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument | null): string {
  if (hookPoint !== 'after-the-spec-or-ticket-step') return HOOK_POINT_NAMES[hookPoint];
  return definition?.ticketPhase.route === 'single-ticket' ? 'after the ticket step' : 'after the spec';
}

function phaseNameOf(hookPoint: BoardHookPointNameDocument): string {
  return PHASE_NAMES[hookPoint];
}

/** A hook point whose step or phase is off keeps its hooks, and a ticket passes it by. */
function hookPointIsDormant(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): boolean {
  if (hookPoint === 'after-the-plan') return definition.ticketPhase.route === 'single-ticket';
  if (hookPoint === 'after-the-review') return !definition.reviewPhase.enabled;
  if (hookPoint === 'after-approve-the-code') return definition.mergePhase.codeApprover === 'airlock-only';
  return false;
}

/** The hook with this id, wherever it sits; `null` for an id the definition does not hold. */
function hookOf(hookId: string, definition: BoardPipelineRecordDefinitionDocument): BoardHookDocument | null {
  return HOOK_POINTS_IN_RUN_ORDER.flatMap((hookPoint) => definition.hookPoints[hookPoint]).find((hook) => hook.hookId === hookId) ?? null;
}

/** The applied version's definition, `null` while the board has none it can read. */
function appliedDefinitionOf(board: BoardDocument): BoardPipelineRecordDefinitionDocument | null {
  const { appliedVersion } = board.pipeline.record;
  return appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.definition : null;
}

export const HookPointNameUtil = Object.freeze({
  hookPointNameOf,
  phaseNameOf,
  hookPointIsDormant,
  hookOf,
  appliedDefinitionOf,
});
