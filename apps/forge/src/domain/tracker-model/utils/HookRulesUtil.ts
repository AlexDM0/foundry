/**
 * Where a hook may stand and what it may read and deliver: the refusals of a hook at its hook point, of its Delivers against every other
 * row, of what it reads against the rows that run before it, and of a move past an approval that signs off what it delivers.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  DeliversEntry,
  Hook,
  HookId,
  PipelineDefinition,
  RunOrderRow,
  StepKey,
  TicketRoute
} from '../@types/Pipeline.ts';
import type { PipelineProblem }                                                                                from '../@types/PipelineProblem.ts';
import { HOOK_POINTS_BEFORE_THE_CODE, HOOK_POINTS_WHERE_A_HOOK_MAY_CHANGE_THE_CODE, KEPT_BY_FORGE_FILE_NAMES } from '../constants/PipelineDefaults.ts';
import { DeliveringRowsUtil, KEPT_BY_FORGE_ROW_ID }                                                            from './DeliveringRowsUtil.ts';
import { DeliversMatchingUtil }                                                                                from './DeliversMatchingUtil.ts';
import { type PlacedHook, PipelineDefinitionUtil }                                                             from './PipelineDefinitionUtil.ts';
import { PipelineRunOrderUtil }                                                                                from './PipelineRunOrderUtil.ts';

type PipelinePhaseName = 'ticket' | 'build' | 'review' | 'merge';

/** One row a ticket meets on a route, a step or one hook of a hook point, with what it delivers and whether it may change the code. */
interface RunPosition {
  phase:            PipelinePhaseName;
  rowName:          string;
  hookId:           HookId | null;
  delivers:         readonly DeliversEntry[];
  mayChangeTheCode: boolean;
}

/** Another row's Delivers, which a hook's entries are judged against; `null` names forge's own files. */
interface OtherDeliveringRow {
  rowName:  string | null;
  hookId:   HookId | null;
  delivers: readonly DeliversEntry[];
}

/** An agent step with the path of its Delivers list; one that runs after a hook is where a clash of the two is judged. */
interface DeliveringStep {
  stepKey:  StepKey;
  rowName:  string;
  field:    string;
  delivers: readonly DeliversEntry[];
}

const ROUTES: readonly TicketRoute[] = ['single-ticket', 'spec-then-plan'];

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

/** Until an approval's own lists are stored, each approval of the Ticket phase signs off what its step delivers. */
const SIGNED_OFF_STEP_OF_APPROVAL: Readonly<Partial<Record<StepKey, Extract<StepKey, 'spec' | 'plan' | 'ticket'>>>> = Object.freeze({
  'approve-the-spec':                   'spec',
  'approve-the-plan-and-test-criteria': 'plan',
  'approve-the-ticket':                 'ticket',
});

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

function hookPositionOf(hook: Readonly<Hook>, hookPoint: HookPointName): RunPosition {
  return {
    phase: PHASE_OF_HOOK_POINT[hookPoint], rowName: hook.name, hookId: hook.hookId, delivers: hook.delivers, mayChangeTheCode: hook.codeAccess === 'worktree',
  };
}

/** The positions of one run order row: a step, the fixed row where the builder fixes a merge, or each hook of a hook point. */
function positionsOfRow(definition: Readonly<PipelineDefinition>, row: Readonly<RunOrderRow>): RunPosition[] {
  switch (row.kind) {
    case 'step':
      return [{
        phase:            PHASE_OF_STEP[row.stepKey],
        rowName:          stepNameOf(definition, row.stepKey),
        hookId:           null,
        delivers:         stepDeliversOf(definition, row.stepKey),
        mayChangeTheCode: STEPS_THAT_MAY_CHANGE_THE_CODE.includes(row.stepKey),
      }];
    case 'fixed-row':
      return row.fixedRowKey === 'builder-fixes-the-merge'
        ? [{
          phase: 'build', rowName: definition.buildPhase.builder.name, hookId: null, delivers: [], mayChangeTheCode: true,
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

/** The positions before the hook on each route that runs its hook point; none for a route that does not. */
function positionsBeforeHookOnEachRoute(definition: Readonly<PipelineDefinition>, hookId: HookId): RunPosition[][] {
  return ROUTES.flatMap((route) => {
    const positions = positionsOfRoute(definition, route);
    const index = positions.findIndex((position) => position.hookId === hookId);
    return index === -1 ? [] : [positions.slice(0, index)];
  });
}

function deliversMatch(delivers: readonly DeliversEntry[], fileName: string): boolean {
  return delivers.some((entry) => DeliversMatchingUtil.patternMatches(entry.fileName, fileName));
}

/** A hook's place: its secret beside the code, the code before it exists, a change of the code or a block where none may stand. */
function placementProblemOf(hook: Readonly<Hook>, hookPoint: HookPointName, field: string): PipelineProblem | null {
  if (hook.workDoneBy === 'script' && hook.secrets.length > 0 && hook.codeAccess !== 'none') return { code: 'secret-beside-code', field: `${field}.secrets` };
  if (hook.codeAccess !== 'none' && HOOK_POINTS_BEFORE_THE_CODE.includes(hookPoint)) return { code: 'reads-the-code-before-it-exists', field: `${field}.codeAccess`, hookPoint };
  if (hook.codeAccess === 'worktree' && !HOOK_POINTS_WHERE_A_HOOK_MAY_CHANGE_THE_CODE.includes(hookPoint)) {
    return { code: 'changes-code-at-this-hook-point', field: `${field}.codeAccess`, hookPoint };
  }
  if (hookPoint === 'after-the-merge' && hook.whenItSaysNo.kind !== 'never-blocks') return { code: 'blocks-after-the-merge', field: `${field}.whenItSaysNo` };
  if (hookPoint === 'after-the-ticket' && hook.whenItSaysNo.kind === 'returns-the-work') return { code: 'returns-the-work-after-the-ticket', field: `${field}.whenItSaysNo` };
  return null;
}

/** Whether the step runs after the hook point on a route that runs both. */
function stepRunsAfterHookPoint(stepKey: StepKey, hookPoint: HookPointName): boolean {
  return ROUTES.some((route) => {
    const order = PipelineRunOrderUtil.runOrderOf(route);
    const hookPointIndex = order.findIndex((row) => row.kind === 'hook-point' && row.hookPoint === hookPoint);
    const stepIndex = order.findIndex((row) => row.kind === 'step' && row.stepKey === stepKey);
    return hookPointIndex !== -1 && stepIndex > hookPointIndex;
  });
}

/** The agent steps of both routes, each once, with the path of its Delivers list. */
function deliveringStepsOf(definition: Readonly<PipelineDefinition>): DeliveringStep[] {
  const steps = ROUTES.flatMap((route) => DeliveringRowsUtil.deliveringRowsOf(definition, route))
    .flatMap((row): DeliveringStep[] => (row.rowId === KEPT_BY_FORGE_ROW_ID ? [] : [{
      stepKey: row.rowId, rowName: stepNameOf(definition, row.rowId), field: row.field, delivers: row.delivers,
    }]));
  return steps.filter((step, index) => steps.findIndex((other) => other.stepKey === step.stepKey) === index);
}

/** Every row that delivers files and is judged at the hook: forge's own, the agent steps not after it and every other hook. */
function otherDeliveringRowsOf(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): OtherDeliveringRow[] {
  const keptByForgeDelivers = KEPT_BY_FORGE_FILE_NAMES.map((fileName): DeliversEntry => ({ fileName, expects: { kind: 'exactly-one' } }));
  const keptByForge: OtherDeliveringRow = { rowName: null, hookId: null, delivers: keptByForgeDelivers };
  const steps = deliveringStepsOf(definition)
    .filter((step) => !stepRunsAfterHookPoint(step.stepKey, placed.hookPoint))
    .map((step): OtherDeliveringRow => ({ rowName: step.rowName, hookId: null, delivers: step.delivers }));
  const hooks = PipelineDefinitionUtil.placedHooksOf(definition)
    .filter((other) => other.hook.hookId !== placed.hook.hookId)
    .map((other): OtherDeliveringRow => ({ rowName: other.hook.name, hookId: other.hook.hookId, delivers: other.hook.delivers }));
  return [keptByForge, ...steps, ...hooks];
}

/** A later entry against an earlier row's entry: a name without `*` the earlier matches is already delivered; two patterns one name fits clash. */
function clashOf(
  later: { fileName: string; field: string },
  earlier: { fileName: string; rowName: string | null },
  options: { wildcardClashes: boolean },
): PipelineProblem | null {
  if (!DeliversMatchingUtil.nameHoldsAWildcard(later.fileName) && DeliversMatchingUtil.patternMatches(earlier.fileName, later.fileName)) {
    return {
      code: 'delivered-by-another-row', field: later.field, fileName: later.fileName, deliveringRowName: earlier.rowName,
    };
  }
  const exampleFileName = options.wildcardClashes ? DeliversMatchingUtil.exampleOfTwoPatterns(earlier.fileName, later.fileName) : null;
  if (exampleFileName === null) return null;
  return {
    code: 'delivered-by-two-rows', field: later.field, fileName: later.fileName, otherFileName: earlier.fileName, otherRowName: earlier.rowName, exampleFileName,
  };
}

/**
 * A hook's Delivers: an entry an earlier one of its list covers, and a name another row already delivers, judged at the later of the two. With
 * `wildcardClashes`, also two entries with `*` that one name could match, which only "Update pipeline" judges.
 */
function deliversProblemOfHook(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>, options: { wildcardClashes: boolean }): PipelineProblem | null {
  const { delivers } = placed.hook;
  for (const [index, entry] of delivers.entries()) {
    const covering = DeliversMatchingUtil.coveringEntryOf(delivers, index);
    if (covering !== null) {
      return {
        code: 'entry-never-matches', field: `${placed.field}.delivers[${index}]`, fileName: entry.fileName, coveringFileName: covering.fileName,
      };
    }
  }
  const placedOrder = PipelineDefinitionUtil.placedHooksOf(definition).map((other) => other.hook.hookId);
  const judgedAtThisHook = (otherHookId: HookId | null): boolean => otherHookId === null || placedOrder.indexOf(otherHookId) < placedOrder.indexOf(placed.hook.hookId);
  for (const [index, entry] of delivers.entries()) {
    const later = { fileName: entry.fileName, field: `${placed.field}.delivers[${index}]` };
    for (const other of otherDeliveringRowsOf(definition, placed).filter((row) => judgedAtThisHook(row.hookId))) {
      for (const otherEntry of other.delivers) {
        const problem = clashOf(later, { fileName: otherEntry.fileName, rowName: other.rowName }, options);
        if (problem !== null) return problem;
      }
    }
  }
  for (const step of deliveringStepsOf(definition).filter((other) => stepRunsAfterHookPoint(other.stepKey, placed.hookPoint))) {
    for (const [index, stepEntry] of step.delivers.entries()) {
      for (const entry of delivers) {
        const problem = clashOf({ fileName: stepEntry.fileName, field: `${step.field}[${index}]` }, { fileName: entry.fileName, rowName: placed.hook.name }, options);
        if (problem !== null) return problem;
      }
    }
  }
  return null;
}

/** What a dialog refuses of the hooks' Delivers, as `DeliveringRowsUtil.deliversProblemOf` does of the steps'. */
function deliversProblemOf(definition: Readonly<PipelineDefinition>): PipelineProblem | null {
  for (const placed of PipelineDefinitionUtil.placedHooksOf(definition)) {
    const problem = deliversProblemOfHook(definition, placed, { wildcardClashes: false });
    if (problem !== null) return problem;
  }
  return null;
}

/**
 * A name a hook reads that no row before it delivers on any route that runs its hook point. A deliverer on the route not taken or a step that
 * is off still counts, so such a name is kept dormant; only a name nothing delivers, or delivers only later, is refused.
 */
function readerProblemOfHook(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): PipelineProblem | null {
  const earlierOnEachRoute = positionsBeforeHookOnEachRoute(definition, placed.hook.hookId);
  const entries = placed.hook.workDoneBy === 'agent' ? placed.hook.context : placed.hook.reads;
  const listName = placed.hook.workDoneBy === 'agent' ? 'context' : 'reads';
  for (const [index, entry] of entries.entries()) {
    if (entry.kind !== 'delivered-file') continue;
    const delivered = earlierOnEachRoute.some((earlier) => earlier.some((position) => deliversMatch(position.delivers, entry.fileName)));
    if (!delivered) {
      return {
        code: 'reads-what-nothing-earlier-delivers', field: `${placed.field}.${listName}[${index}]`, hookName: placed.hook.name, fileName: entry.fileName,
      };
    }
  }
  return null;
}

/** A hook that returns the work and reads nothing the rows of its phase before it deliver; the code counts for every row that may change it. */
function returnsProblemOfHook(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): PipelineProblem | null {
  const { hook } = placed;
  if (hook.whenItSaysNo.kind !== 'returns-the-work') return null;
  const phase = PHASE_OF_HOOK_POINT[placed.hookPoint];
  const entries = hook.workDoneBy === 'agent' ? hook.context : hook.reads;
  const readNames = entries.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : []));
  const phaseCanChangeWhatItReads = positionsBeforeHookOnEachRoute(definition, hook.hookId).some((earlier) => earlier
    .filter((position) => position.phase === phase)
    .some((position) => (hook.codeAccess !== 'none' && position.mayChangeTheCode) || readNames.some((fileName) => deliversMatch(position.delivers, fileName))));
  return phaseCanChangeWhatItReads ? null : { code: 'returns-what-its-phase-cannot-change', field: `${placed.field}.whenItSaysNo`, hookName: hook.name };
}

/** What only shows across the whole pipeline, refused by "Update pipeline" at the hook's row. */
function updateProblemOf(definition: Readonly<PipelineDefinition>): PipelineProblem | null {
  for (const placed of PipelineDefinitionUtil.placedHooksOf(definition)) {
    const problem = deliversProblemOfHook(definition, placed, { wildcardClashes: true })
      ?? readerProblemOfHook(definition, placed)
      ?? returnsProblemOfHook(definition, placed);
    if (problem !== null) return problem;
  }
  return null;
}

/** A hook placed after an approval, on any route that runs its hook point, that signs off a file the hook could deliver; checked at a move. */
function signOffProblemOf(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): PipelineProblem | null {
  for (const route of ROUTES) {
    const order = PipelineRunOrderUtil.runOrderOf(route);
    const hookPointIndex = order.findIndex((row) => row.kind === 'hook-point' && row.hookPoint === placed.hookPoint);
    for (const row of order.slice(0, Math.max(hookPointIndex, 0))) {
      if (row.kind !== 'step') continue;
      const signedStep = SIGNED_OFF_STEP_OF_APPROVAL[row.stepKey];
      if (signedStep === undefined) continue;
      for (const signed of stepDeliversOf(definition, signedStep)) {
        const delivered = placed.hook.delivers.find((entry) => DeliversMatchingUtil.exampleOfTwoPatterns(entry.fileName, signed.fileName) !== null);
        if (delivered !== undefined) {
          return {
            code: 'moved-after-its-sign-off', field: placed.field, hookName: placed.hook.name, fileName: delivered.fileName, approvalName: stepNameOf(definition, row.stepKey),
          };
        }
      }
    }
  }
  return null;
}

export const HookRulesUtil = Object.freeze({
  deliversProblemOf,
  placementProblemOf,
  signOffProblemOf,
  updateProblemOf,
});
