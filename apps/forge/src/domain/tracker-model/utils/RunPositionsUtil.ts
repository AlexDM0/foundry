/**
 * The rows a ticket meets on each route in run order, each step and each hook of a hook point, with what it delivers, whether it may change
 * the code and what it signs off: what the refusals of a hook and of an approval read of the rows before them.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import {
  type ApprovalEntry,
  type ApprovalStep,
  type DeliversEntry,
  type HookAtAHookPoint,
  type HookId,
  type PipelineDefinition,
  type RunOrderRow,
  type StepKey,
  TICKET_ROUTES,
  type TicketRoute
} from '../@types/Pipeline.ts';
import type { ApprovalStepKey } from '../@types/PipelineDraftEdit.ts';
import { DeliversMatchingUtil } from './DeliversMatchingUtil.ts';
import { PipelineRunOrderUtil } from './PipelineRunOrderUtil.ts';

export type PipelinePhaseName = 'ticket' | 'build' | 'review' | 'merge';

/** One row a ticket meets on a route: a step, or one hook of a hook point. */
export interface RunPosition {
  phase:            PipelinePhaseName;
  rowName:          string;
  stepKey:          StepKey | null;
  hookId:           HookId | null;
  delivers:         readonly DeliversEntry[];
  mayChangeTheCode: boolean;
  /** What an approval or a hook done by User asks the person to sign off; Approve the code's fixed row, the code, among them. */
  signsOff:         readonly ApprovalEntry[];
}

const PHASE_OF_STEP: Readonly<Record<StepKey, PipelinePhaseName>> = Object.freeze({
  'spec':                               'ticket',
  'approve-the-spec':                   'ticket',
  'plan':                               'ticket',
  'approve-the-plan-and-test-criteria': 'ticket',
  'ticket':                             'ticket',
  'approve-the-ticket':                 'ticket',
  'builder':                            'build',
  'build-gates':                        'build',
  'review-gates':                       'review',
  'reviewer':                           'review',
  're-review':                          'review',
  'approve-the-code':                   'merge',
  'airlock-merge':                      'merge',
});

const PHASE_OF_HOOK_POINT: Readonly<Record<HookPointName, PipelinePhaseName>> = Object.freeze({
  'after-the-spec-or-ticket-step': 'ticket',
  'after-the-plan':                'ticket',
  'after-the-ticket':              'ticket',
  'after-the-build':               'build',
  'after-the-review':              'review',
  'after-approve-the-code':        'merge',
  'after-the-merge':               'merge',
});

/** The steps that may change the code, as the code counts as delivered by each of them. */
const STEPS_THAT_MAY_CHANGE_THE_CODE: readonly StepKey[] = ['builder', 'reviewer', 're-review', 'approve-the-code'];

const APPROVAL_STEP_KEYS: readonly ApprovalStepKey[] = ['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-ticket', 'approve-the-code'];

const THE_CODE: ApprovalEntry = Object.freeze({ kind: 'the-code' });

function stepNameOf(definition: Readonly<PipelineDefinition>, stepKey: StepKey): string {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  switch (stepKey) {
    case 'spec':                               return ticketPhase.spec.name;
    case 'approve-the-spec':                   return ticketPhase.specApproval.name;
    case 'plan':                               return ticketPhase.plan.name;
    case 'approve-the-plan-and-test-criteria': return ticketPhase.planApproval.name;
    case 'ticket':                             return ticketPhase.ticket.name;
    case 'approve-the-ticket':                 return ticketPhase.ticketApproval.name;
    case 'builder':                            return buildPhase.builder.name;
    case 'build-gates':                        return buildPhase.buildGates.name;
    case 'review-gates':                       return reviewPhase.reviewGates.name;
    case 'reviewer':                           return reviewPhase.reviewer.name;
    case 're-review':                          return reviewPhase.reReview.name;
    case 'approve-the-code':                   return mergePhase.codeApproval.name;
    case 'airlock-merge':                      return mergePhase.airlockMerge.name;
  }
}

function stepDeliversOf(definition: Readonly<PipelineDefinition>, stepKey: StepKey): readonly DeliversEntry[] {
  switch (stepKey) {
    case 'spec':      return definition.ticketPhase.spec.delivers;
    case 'plan':      return definition.ticketPhase.plan.delivers;
    case 'ticket':    return definition.ticketPhase.ticket.delivers;
    case 'builder':   return definition.buildPhase.builder.delivers;
    case 'reviewer':  return definition.reviewPhase.reviewer.delivers;
    case 're-review': return definition.reviewPhase.reReview.delivers;
    default:          return [];
  }
}

function approvalStepOf(definition: Readonly<PipelineDefinition>, stepKey: ApprovalStepKey): Readonly<ApprovalStep> {
  switch (stepKey) {
    case 'approve-the-spec':                   return definition.ticketPhase.specApproval;
    case 'approve-the-plan-and-test-criteria': return definition.ticketPhase.planApproval;
    case 'approve-the-ticket':                 return definition.ticketPhase.ticketApproval;
    case 'approve-the-code':                   return definition.mergePhase.codeApproval;
  }
}

function approvalStepKeyOf(stepKey: StepKey): ApprovalStepKey | null {
  return APPROVAL_STEP_KEYS.find((approvalStepKey) => approvalStepKey === stepKey) ?? null;
}

/** What an approval step signs off: its own list, after the fixed row of the code on Approve the code. */
function stepSignsOffOf(definition: Readonly<PipelineDefinition>, stepKey: StepKey): readonly ApprovalEntry[] {
  const approvalStepKey = approvalStepKeyOf(stepKey);
  if (approvalStepKey === null) return [];
  const own = approvalStepOf(definition, approvalStepKey).mustSignOff;
  return approvalStepKey === 'approve-the-code' ? [THE_CODE, ...own] : own;
}

function hookPositionOf(hook: Readonly<HookAtAHookPoint>, hookPoint: HookPointName): RunPosition {
  const position = {
    phase: PHASE_OF_HOOK_POINT[hookPoint], rowName: hook.name, stepKey: null, hookId: hook.hookId,
  };
  if (hook.workDoneBy === 'you') {
    return {
      ...position, delivers: [], mayChangeTheCode: false, signsOff: hook.mustSignOff,
    };
  }
  return {
    ...position, delivers: hook.delivers, mayChangeTheCode: hook.codeAccess === 'worktree', signsOff: [],
  };
}

/** The positions of one run order row: a step, the fixed row where the builder fixes a merge, or each hook of a hook point. */
function positionsOfRow(definition: Readonly<PipelineDefinition>, row: Readonly<RunOrderRow>): RunPosition[] {
  switch (row.kind) {
    case 'step':
      return [{
        phase:            PHASE_OF_STEP[row.stepKey],
        rowName:          stepNameOf(definition, row.stepKey),
        stepKey:          row.stepKey,
        hookId:           null,
        delivers:         stepDeliversOf(definition, row.stepKey),
        mayChangeTheCode: STEPS_THAT_MAY_CHANGE_THE_CODE.includes(row.stepKey),
        signsOff:         stepSignsOffOf(definition, row.stepKey),
      }];
    case 'fixed-row':
      return row.fixedRowKey === 'builder-fixes-the-merge'
        ? [{
          phase: 'build', rowName: definition.buildPhase.builder.name, stepKey: null, hookId: null, delivers: [], mayChangeTheCode: true, signsOff: [],
        }]
        : [];
    case 'hook-point':
      return definition.hookPoints[row.hookPoint].map((hook) => hookPositionOf(hook, row.hookPoint));
  }
}

/** Every position a ticket on the route meets, in run order; a dormant row is kept, as a switch may wake it. */
function positionsOfRoute(definition: Readonly<PipelineDefinition>, route: TicketRoute): RunPosition[] {
  return PipelineRunOrderUtil.runOrderOf(route).flatMap((row) => positionsOfRow(definition, row));
}

/** The positions before the row on each route that runs it; none for a route that does not. */
function positionsBeforeOnEachRoute(definition: Readonly<PipelineDefinition>, isTheRow: (position: Readonly<RunPosition>) => boolean): RunPosition[][] {
  return TICKET_ROUTES.flatMap((route) => {
    const positions = positionsOfRoute(definition, route);
    const index = positions.findIndex(isTheRow);
    return index === -1 ? [] : [positions.slice(0, index)];
  });
}

function positionsBeforeHookOnEachRoute(definition: Readonly<PipelineDefinition>, hookId: HookId): RunPosition[][] {
  return positionsBeforeOnEachRoute(definition, (position) => position.hookId === hookId);
}

function phaseOfHookPoint(hookPoint: HookPointName): PipelinePhaseName {
  return PHASE_OF_HOOK_POINT[hookPoint];
}

function positionsBeforeStepOnEachRoute(definition: Readonly<PipelineDefinition>, stepKey: StepKey): RunPosition[][] {
  return positionsBeforeOnEachRoute(definition, (position) => position.stepKey === stepKey);
}

/**
 * Whether a row before the reader delivers the name, on any route that runs the reader. A deliverer on the route not taken or a step that is
 * off still counts, so such a name is kept dormant; only a name nothing delivers, or delivers only later, is not delivered.
 */
function deliveredBefore(earlierOnEachRoute: readonly (readonly RunPosition[])[], fileName: string): boolean {
  return earlierOnEachRoute.some((earlier) => earlier.some((position) => position.delivers.some((entry) => DeliversMatchingUtil.patternMatches(entry.fileName, fileName))));
}

export const RunPositionsUtil = Object.freeze({
  approvalStepOf,
  deliveredBefore,
  phaseOfHookPoint,
  positionsBeforeHookOnEachRoute,
  positionsBeforeStepOnEachRoute,
  positionsOfRoute,
  stepNameOf,
});
