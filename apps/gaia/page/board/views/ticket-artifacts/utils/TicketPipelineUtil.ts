/**
 * The pipeline one ticket runs on, read as its pages name it, pure: each step's name and phase, a hook of any of its hook points' lists by
 * its id and where it stands, the ticket's own document, and where the ticket stands now in words. A version the board applied later never
 * renames what this ticket runs.
 */
import type { BoardHookDocument, BoardHookPointNameDocument, BoardStepKeyDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketFlowPositionDocument, BoardTicketPipelineDocument }        from '../../../../@types/board/TicketArtifactsDocuments.ts';
import { HookPointNameUtil }                                                        from '../../../utils/HookPointNameUtil.ts';

/** Each step's name in the pipeline forge proposes, for a page read before the ticket's own pipeline is. */
const DEFAULT_STEP_NAMES: Readonly<Record<BoardStepKeyDocument, string>> = {
  'spec':                               'Spec',
  'approve-the-spec':                   'Approve the spec',
  'plan':                               'Plan',
  'approve-the-plan-and-test-criteria': 'Approve the plan and test criteria',
  'ticket':                             'Ticket',
  'approve-the-ticket':                 'Approve the ticket',
  'builder':                            'Builder',
  'build-gates':                        'Build gates',
  'review-gates':                       'Review gates',
  'reviewer':                           'Reviewer',
  're-review':                          'Re-review',
  'approve-the-code':                   'Approve the code',
  'airlock-merge':                      'Airlock merge',
};

const STEP_PHASE_NAMES: Readonly<Record<BoardStepKeyDocument, string>> = {
  'spec':                               'Ticket phase',
  'approve-the-spec':                   'Ticket phase',
  'plan':                               'Ticket phase',
  'approve-the-plan-and-test-criteria': 'Ticket phase',
  'ticket':                             'Ticket phase',
  'approve-the-ticket':                 'Ticket phase',
  'builder':                            'Build phase',
  'build-gates':                        'Build phase',
  'review-gates':                       'Review phase',
  'reviewer':                           'Review phase',
  're-review':                          'Review phase',
  'approve-the-code':                   'Merge phase',
  'airlock-merge':                      'Merge phase',
};

const DONE_ON_MAIN_NAME = 'Done on main';

/** A hook point the ticket stands at while its hooks run reads as its hooks' names; one with none as this. */
const HOOKS_WITHOUT_NAMES = 'Hooks';

export type StepNames = Readonly<Record<BoardStepKeyDocument, string>>;

/** Where the ticket stands, as its page's head names it: the step, or the hooks it runs, over the phase they belong to. */
export interface TicketPlaceWords {
  readonly stepName:  string;
  /** `null` once the ticket is done on the main line, which belongs to no phase. */
  readonly phaseName: string | null;
}

function stepNamesOf(pipeline: BoardTicketPipelineDocument | null): StepNames {
  if (pipeline === null) return DEFAULT_STEP_NAMES;
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = pipeline;
  return {
    'spec':                               ticketPhase.spec.name,
    'approve-the-spec':                   ticketPhase.specApproval.name,
    'plan':                               ticketPhase.plan.name,
    'approve-the-plan-and-test-criteria': ticketPhase.planApproval.name,
    'ticket':                             ticketPhase.ticket.name,
    'approve-the-ticket':                 ticketPhase.ticketApproval.name,
    'builder':                            buildPhase.builder.name,
    'build-gates':                        buildPhase.buildGates.name,
    'review-gates':                       reviewPhase.reviewGates.name,
    'reviewer':                           reviewPhase.reviewer.name,
    're-review':                          reviewPhase.reReview.name,
    'approve-the-code':                   mergePhase.codeApproval.name,
    'airlock-merge':                      mergePhase.airlockMerge.name,
  };
}

function isStepKey(rowId: string): rowId is BoardStepKeyDocument {
  return Object.hasOwn(DEFAULT_STEP_NAMES, rowId);
}

/** The hook with this id in any of the ticket's hook points' lists, passed, waited at or ahead; `null` for one no list holds. */
function hookOf(hookId: string, pipeline: BoardTicketPipelineDocument | null): BoardHookDocument | null {
  return pipeline?.hookPoints.flatMap((list) => list.hooks).find((hook) => hook.hookId === hookId) ?? null;
}

function hookPointOfHook(hookId: string, pipeline: BoardTicketPipelineDocument | null): BoardHookPointNameDocument | null {
  return pipeline?.hookPoints.find((list) => list.hooks.some((hook) => hook.hookId === hookId))?.hookPoint ?? null;
}

/** A row's name by its key, a hook's by the ticket's own lists; a row no list of the ticket names, by its key itself. */
function rowNameOf(rowId: string, pipeline: BoardTicketPipelineDocument | null): string {
  if (rowId === 'done-on-main') return DONE_ON_MAIN_NAME;
  if (isStepKey(rowId)) return stepNamesOf(pipeline)[rowId];
  return hookOf(rowId, pipeline)?.name ?? rowId;
}

/** The first Delivers entry of the route's first step, as forge names the ticket's own document; `null` before the pipeline is read. */
function ownDocumentNameOf(pipeline: BoardTicketPipelineDocument | null): string | null {
  if (pipeline === null) return null;
  const { ticketPhase } = pipeline;
  const firstStep = ticketPhase.route === 'single-ticket' ? ticketPhase.ticket : ticketPhase.spec;
  return firstStep.delivers[0]?.fileName ?? null;
}

function hookPointWordsOf(hookPoint: BoardHookPointNameDocument, pipeline: BoardTicketPipelineDocument | null): TicketPlaceWords {
  const hooks = pipeline?.hookPoints.find((list) => list.hookPoint === hookPoint)?.hooks ?? [];
  return { stepName: hooks.length === 0 ? HOOKS_WITHOUT_NAMES : hooks.map((hook) => hook.name).join(', '), phaseName: HookPointNameUtil.phaseNameOf(hookPoint) };
}

function placeWordsOf(currentStep: BoardTicketFlowPositionDocument, pipeline: BoardTicketPipelineDocument | null): TicketPlaceWords {
  if (currentStep === 'done-on-main') return { stepName: DONE_ON_MAIN_NAME, phaseName: null };
  if (isStepKey(currentStep)) return { stepName: stepNamesOf(pipeline)[currentStep], phaseName: STEP_PHASE_NAMES[currentStep] };
  return hookPointWordsOf(currentStep, pipeline);
}

export const TicketPipelineUtil = Object.freeze({
  stepNamesOf,
  isStepKey,
  hookOf,
  hookPointOfHook,
  rowNameOf,
  ownDocumentNameOf,
  placeWordsOf,
});
