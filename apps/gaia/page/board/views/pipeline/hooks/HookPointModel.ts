/**
 * The hook points of a definition, pure: each one's name in words, whether it is dormant or not drawn at all, the subtitle of a hook dialog
 * there, what a new hook there may choose, and where a placed hook may land when it is moved.
 */
import type {
  BoardHookDocument,
  BoardHookFieldsDocument,
  BoardHookPointNameDocument,
  BoardHookPointOffersDocument,
  BoardHookRulesDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';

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

/** Why "Returns the work" or "Halts for you" is not offered at a hook point. */
const SAYS_NO_LINES: Readonly<Partial<Record<BoardHookPointNameDocument, string>>> = {
  'after-the-ticket': 'After the ticket, a no can only halt for you.',
  'after-the-merge':  'The ticket is on main; nothing after the merge holds it.',
};

const SAYS_NO_LINE_ELSEWHERE = 'Not offered at this hook point.';

/** "after the build"; the first hook point reads "after the spec", or "after the ticket step" on the route Single ticket. */
function hookPointNameOf(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): string {
  if (hookPoint !== 'after-the-spec-or-ticket-step') return HOOK_POINT_NAMES[hookPoint];
  return definition.ticketPhase.route === 'single-ticket' ? 'after the ticket step' : 'after the spec';
}

/** A hook point whose step or phase is off keeps its hooks, and a ticket passes it by. */
function hookPointIsDormant(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): boolean {
  if (hookPoint === 'after-the-plan') return definition.ticketPhase.route === 'single-ticket';
  if (hookPoint === 'after-the-review') return !definition.reviewPhase.enabled;
  if (hookPoint === 'after-approve-the-code') return definition.mergePhase.codeApprover === 'airlock-only';
  return false;
}

/** A Review phase that is off is drawn as its one line with nothing inside it, the hook point after it neither. */
function hookPointIsHidden(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): boolean {
  return hookPoint === 'after-the-review' && !definition.reviewPhase.enabled;
}

/** A hook point is drawn while it is live, or dormant with hooks kept; a hidden one never. */
function hookPointIsDrawn(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): boolean {
  if (hookPointIsHidden(hookPoint, definition)) return false;
  return !hookPointIsDormant(hookPoint, definition) || definition.hookPoints[hookPoint].length > 0;
}

function beforeTheApprovalOr(approvalIsOn: boolean, otherwise: string): string {
  return approvalIsOn ? 'before your approval' : otherwise;
}

/** Where a hook there runs, as a dialog's subtitle: "Runs after the build, before review". */
function subtitleOf(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): string {
  const { ticketPhase, reviewPhase, mergePhase } = definition;
  const codeIsApproved = mergePhase.codeApprover === 'you-approve-the-code';
  switch (hookPoint) {
    case 'after-the-spec-or-ticket-step':
      return ticketPhase.route === 'single-ticket'
        ? `Runs after the ticket step, ${beforeTheApprovalOr(ticketPhase.ticketApproval.enabled, 'before the build')}`
        : `Runs after the spec, ${beforeTheApprovalOr(ticketPhase.specApproval.enabled, 'before the plan')}`;
    case 'after-the-plan':
      return `Runs after the plan, ${beforeTheApprovalOr(ticketPhase.planApproval.enabled, 'before the build')}`;
    case 'after-the-ticket':
      return 'Runs after the ticket, before the build';
    case 'after-the-build':
      return reviewPhase.enabled ? 'Runs after the build, before review' : 'Runs after the build, before the merge';
    case 'after-the-review':
      return `Runs after the review, ${beforeTheApprovalOr(codeIsApproved, 'before the merge')}`;
    case 'after-approve-the-code':
      return 'Runs after Approve the code, before the merge';
    default:
      return 'Runs after the merge, once the ticket is on main';
  }
}

function offersAt(hookPoint: BoardHookPointNameDocument, rules: BoardHookRulesDocument): BoardHookPointOffersDocument {
  return rules.offersAtHookPoint[hookPoint];
}

function saysNoLineOf(hookPoint: BoardHookPointNameDocument): string {
  return SAYS_NO_LINES[hookPoint] ?? SAYS_NO_LINE_ELSEWHERE;
}

/** Whether every choice of a hook is offered at a hook point, by the forge's rules of a new hook there. */
function hookFitsOffers(hook: BoardHookFieldsDocument, offers: BoardHookPointOffersDocument): boolean {
  if (hook.codeAccess !== 'none' && !offers.readsTheCode) return false;
  if (hook.codeAccess === 'worktree' && !offers.changesTheCode) return false;
  if (hook.whenItSaysNo.kind === 'returns-the-work' && !offers.returnsTheWork) return false;
  return hook.whenItSaysNo.kind !== 'halts-for-you' || offers.haltsForYou;
}

/** The hook point a hook sits at, `null` for an id the definition does not hold. */
function hookPointOfHook(hookId: string, definition: BoardPipelineRecordDefinitionDocument): BoardHookPointNameDocument | null {
  return HOOK_POINTS_IN_RUN_ORDER.find((hookPoint) => definition.hookPoints[hookPoint].some((hook) => hook.hookId === hookId)) ?? null;
}

/** The hook with this id, wherever it sits; `null` for an id the definition does not hold. */
function hookOf(hookId: string, definition: BoardPipelineRecordDefinitionDocument): BoardHookDocument | null {
  return HOOK_POINTS_IN_RUN_ORDER.flatMap((hookPoint) => definition.hookPoints[hookPoint]).find((hook) => hook.hookId === hookId) ?? null;
}

/**
 * The drawn hook points, in run order, where a hook may land: where it is, and every other whose rules offer what it chose. A sign-off of
 * what it delivers is judged by the forge on the drop.
 */
function landingHookPointsOf(hook: BoardHookDocument, definition: BoardPipelineRecordDefinitionDocument, rules: BoardHookRulesDocument): BoardHookPointNameDocument[] {
  const from = hookPointOfHook(hook.hookId, definition);
  return HOOK_POINTS_IN_RUN_ORDER.filter((hookPoint) => {
    if (hookPoint === from) return true;
    return hookPointIsDrawn(hookPoint, definition) && hookFitsOffers(hook, offersAt(hookPoint, rules));
  });
}

export const HookPointModel = Object.freeze({
  hookPointNameOf,
  hookPointIsDormant,
  hookPointIsHidden,
  hookPointIsDrawn,
  subtitleOf,
  offersAt,
  saysNoLineOf,
  hookPointOfHook,
  hookOf,
  landingHookPointsOf,
});
