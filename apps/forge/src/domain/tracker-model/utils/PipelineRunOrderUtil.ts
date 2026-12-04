/**
 * The order a ticket meets the pipeline's rows on its route, which "earlier" reads, and which steps and hook points are dormant: kept, and
 * passed by, while the route, the review phase's switch, an approval's switch or the code's approver leaves them out.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  PipelineDefinition,
  RunOrderRow,
  StepKey,
  TicketRoute
} from '../@types/Pipeline.ts';

function stepRowOf(stepKey: StepKey): RunOrderRow {
  return { kind: 'step', stepKey };
}

function hookPointRowOf(name: HookPointName): RunOrderRow {
  return { kind: 'hook-point', hookPoint: name };
}

const TICKET_PHASE_ROWS_OF_ROUTE: Readonly<Record<TicketRoute, readonly RunOrderRow[]>> = Object.freeze({
  'spec-then-plan': Object.freeze([
    stepRowOf('spec'),
    hookPointRowOf('after-the-spec-or-ticket-step'),
    stepRowOf('approve-the-spec'),
    stepRowOf('plan'),
    hookPointRowOf('after-the-plan'),
    stepRowOf('approve-the-plan-and-test-criteria'),
  ]),
  'single-ticket': Object.freeze([stepRowOf('ticket'), hookPointRowOf('after-the-spec-or-ticket-step'), stepRowOf('approve-the-ticket')]),
});

const ROWS_AFTER_THE_TICKET_PHASE: readonly RunOrderRow[] = Object.freeze([
  hookPointRowOf('after-the-ticket'),
  stepRowOf('builder'),
  { kind: 'fixed-row', fixedRowKey: 'merge-main-into-the-tree-in-build' },
  { kind: 'fixed-row', fixedRowKey: 'builder-fixes-the-merge' },
  stepRowOf('build-gates'),
  hookPointRowOf('after-the-build'),
  { kind: 'fixed-row', fixedRowKey: 'merge-main-into-the-tree-in-review' },
  stepRowOf('review-gates'),
  stepRowOf('reviewer'),
  stepRowOf('re-review'),
  hookPointRowOf('after-the-review'),
  stepRowOf('approve-the-code'),
  hookPointRowOf('after-approve-the-code'),
  stepRowOf('airlock-merge'),
  { kind: 'fixed-row', fixedRowKey: 'done-on-main' },
  hookPointRowOf('after-the-merge'),
]);

const REVIEW_PHASE_STEPS: readonly StepKey[] = Object.freeze(['review-gates', 'reviewer', 're-review']);

function rowsAreTheSame(first: Readonly<RunOrderRow>, second: Readonly<RunOrderRow>): boolean {
  if (first.kind === 'step' && second.kind === 'step') return first.stepKey === second.stepKey;
  if (first.kind === 'fixed-row' && second.kind === 'fixed-row') return first.fixedRowKey === second.fixedRowKey;
  return first.kind === 'hook-point' && second.kind === 'hook-point' && first.hookPoint === second.hookPoint;
}

/** Every row of the route in run order; the rows of the other route are not in it. Within a hook point, hooks run in their list's order. */
function runOrderOf(route: TicketRoute): RunOrderRow[] {
  return [...TICKET_PHASE_ROWS_OF_ROUTE[route], ...ROWS_AFTER_THE_TICKET_PHASE];
}

/** The rows a ticket on the route meets before the row; none for a row the route does not have. */
function rowsBefore(route: TicketRoute, row: Readonly<RunOrderRow>): RunOrderRow[] {
  const order = runOrderOf(route);
  const position = order.findIndex((orderRow) => rowsAreTheSame(orderRow, row));
  return position === -1 ? [] : order.slice(0, position);
}

/** A step of the route not taken, a switched-off approval, a step of a review phase that is off, or Approve the code under the Airlock alone. */
function stepIsDormant(definition: Readonly<PipelineDefinition>, stepKey: StepKey): boolean {
  const { ticketPhase, reviewPhase, mergePhase } = definition;
  if (!runOrderOf(ticketPhase.route).some((row) => row.kind === 'step' && row.stepKey === stepKey)) return true;
  if (REVIEW_PHASE_STEPS.includes(stepKey)) return !reviewPhase.enabled;
  switch (stepKey) {
    case 'approve-the-spec':                   return !ticketPhase.specApproval.enabled;
    case 'approve-the-plan-and-test-criteria': return !ticketPhase.planApproval.enabled;
    case 'approve-the-ticket':                 return !ticketPhase.ticketApproval.enabled;
    case 'approve-the-code':                   return mergePhase.codeApprover === 'airlock-only';
    default:                                   return false;
  }
}

/**
 * A hook point is dormant only by the route, the review phase or the code's approver: no switchable step is alone before a hook point, so a
 * step's own switch makes none dormant.
 */
function hookPointIsDormant(definition: Readonly<PipelineDefinition>, name: HookPointName): boolean {
  switch (name) {
    case 'after-the-plan':         return definition.ticketPhase.route === 'single-ticket';
    case 'after-the-review':       return !definition.reviewPhase.enabled;
    case 'after-approve-the-code': return definition.mergePhase.codeApprover === 'airlock-only';
    default:                       return false;
  }
}

export const PipelineRunOrderUtil = Object.freeze({
  hookPointIsDormant,
  rowsBefore,
  runOrderOf,
  stepIsDormant,
});
