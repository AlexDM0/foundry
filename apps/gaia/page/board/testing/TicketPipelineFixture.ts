/**
 * The pipeline a ticket runs on as the page reads it with the ticket's artifacts: the example record's phases, with no hook point's list, or
 * with each hook point of the route placed against where the ticket stands, its hooks those of version 3 or of the lists handed. Test-only.
 */
import type { BoardHookPointListsDocument, BoardHookPointNameDocument }                                        from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketFlowPositionDocument, BoardTicketHookPointListDocument, BoardTicketPipelineDocument } from '../../@types/board/TicketArtifactsDocuments.ts';
import { EXAMPLE_HOOK_POINTS }                                                                                 from './ExampleHooksFixture.ts';
import { exampleRecordDefinition }                                                                             from './PipelineFixture.ts';

export function exampleTicketPipeline(changes: Partial<BoardTicketPipelineDocument> = {}): BoardTicketPipelineDocument {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = exampleRecordDefinition();
  return {
    filedUnderVersion: 1, ticketPhase, buildPhase, reviewPhase, mergePhase, hookPoints: [], ...changes
  };
}

/** The flow in run order on the route spec-then-plan, each hook point between the steps it follows and leads to. */
const FLOW_IN_RUN_ORDER: readonly BoardTicketFlowPositionDocument[] = [
  'spec',
  'after-the-spec-or-ticket-step',
  'approve-the-spec',
  'plan',
  'after-the-plan',
  'approve-the-plan-and-test-criteria',
  'after-the-ticket',
  'builder',
  'build-gates',
  'after-the-build',
  'review-gates',
  'reviewer',
  're-review',
  'after-the-review',
  'approve-the-code',
  'after-approve-the-code',
  'airlock-merge',
  'after-the-merge',
  'done-on-main',
];

const HOOK_POINTS_OF_THE_ROUTE: readonly BoardHookPointNameDocument[] = [
  'after-the-spec-or-ticket-step',
  'after-the-plan',
  'after-the-ticket',
  'after-the-build',
  'after-the-review',
  'after-approve-the-code',
  'after-the-merge',
];

/** The version whose lists the example board applied today. */
const APPLIED_VERSION = 3;

/** A hook point passed with no hooks was never entered, so forge lists none for it, as it does for one passed without waiting. */
function listOf(
  hookPoint: BoardHookPointNameDocument,
  currentStep: BoardTicketFlowPositionDocument,
  lists: BoardHookPointListsDocument,
  version: number,
): BoardTicketHookPointListDocument {
  const placeOfPoint = FLOW_IN_RUN_ORDER.indexOf(hookPoint);
  const placeOfTicket = FLOW_IN_RUN_ORDER.indexOf(currentStep);
  if (hookPoint === currentStep) return {
    hookPoint, standing: 'waiting-here', pipelineVersion: version, hooks: lists[hookPoint]
  };
  if (placeOfPoint > placeOfTicket) return {
    hookPoint, standing: 'ahead', pipelineVersion: APPLIED_VERSION, hooks: EXAMPLE_HOOK_POINTS[hookPoint]
  };
  const hooks = lists[hookPoint];
  return hooks.length === 0 ? {
    hookPoint, standing: 'passed', pipelineVersion: null, hooks: []
  } : {
    hookPoint, standing: 'passed', pipelineVersion: version, hooks
  };
}

/**
 * The example pipeline of a ticket standing at `currentStep`: a hook point passed or waited at lists the hooks of `lists`, read from
 * `version`, and one ahead the applied version's.
 */
export function exampleTicketPipelineAt(
  currentStep: BoardTicketFlowPositionDocument,
  lists: BoardHookPointListsDocument = EXAMPLE_HOOK_POINTS,
  version = APPLIED_VERSION,
): BoardTicketPipelineDocument {
  return exampleTicketPipeline({
    filedUnderVersion: version,
    hookPoints:        HOOK_POINTS_OF_THE_ROUTE.map((hookPoint) => listOf(hookPoint, currentStep, lists, version)),
  });
}
