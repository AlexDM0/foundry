/**
 * Where a hook may stand and what it may read and deliver: the refusals of a hook at its hook point, of its Delivers against every other
 * row, of what it reads against the rows that run before it, and of a move past an approval or a hook done by User that signs off what it
 * delivers or the code it changes.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import {
  type ApprovalEntry,
  type ContextEntry,
  type DeliversEntry,
  type HookAtAHookPoint,
  type HookId,
  type PipelineDefinition,
  type StepKey,
  TICKET_ROUTES
} from '../@types/Pipeline.ts';
import type { PipelineProblem } from '../@types/PipelineProblem.ts';
import {
  FILE_NAME_OF_KEPT_BY_FORGE_FILE,
  HOOK_POINTS_BEFORE_THE_CODE,
  HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES,
  HOOK_POINTS_WHERE_A_HOOK_MAY_CHANGE_THE_CODE,
  KEPT_BY_FORGE_FILE_NAMES
} from '../constants/PipelineDefaults.ts';
import { DeliveringRowsUtil, KEPT_BY_FORGE_ROW_ID } from './DeliveringRowsUtil.ts';
import { DeliversMatchingUtil }                     from './DeliversMatchingUtil.ts';
import { type PlacedHook, PipelineDefinitionUtil }  from './PipelineDefinitionUtil.ts';
import { PipelineRunOrderUtil }                     from './PipelineRunOrderUtil.ts';
import { RunPositionsUtil }                         from './RunPositionsUtil.ts';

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

function hookDeliversOf(hook: Readonly<HookAtAHookPoint>): readonly DeliversEntry[] {
  return hook.workDoneBy === 'you' ? [] : hook.delivers;
}

/** The code a hook done by User names where it does not exist yet. */
function signOffPlacementProblemOf(entries: readonly ApprovalEntry[], hookPoint: HookPointName, field: string): PipelineProblem | null {
  if (!HOOK_POINTS_BEFORE_THE_CODE.includes(hookPoint)) return null;
  const index = entries.findIndex((entry) => entry.kind === 'the-code');
  return index === -1 ? null : { code: 'reads-the-code-before-it-exists', field: `${field}[${index}]`, hookPoint };
}

/** A hook's place: its secret beside the code, the code before it exists, a change of the code or a block where none may stand. */
function placementProblemOf(hook: Readonly<HookAtAHookPoint>, hookPoint: HookPointName, field: string): PipelineProblem | null {
  if (hook.workDoneBy === 'you') {
    // A hook done by User halts the ticket until it is signed off, and after the merge no hook may hold a ticket already on main.
    if (hookPoint === 'after-the-merge') return { code: 'blocks-after-the-merge', field: `${field}.workDoneBy` };
    return signOffPlacementProblemOf(hook.mustSignOff, hookPoint, `${field}.mustSignOff`) ?? signOffPlacementProblemOf(hook.alsoSee, hookPoint, `${field}.alsoSee`);
  }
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
  return TICKET_ROUTES.some((route) => {
    const order = PipelineRunOrderUtil.runOrderOf(route);
    const hookPointIndex = order.findIndex((row) => row.kind === 'hook-point' && row.hookPoint === hookPoint);
    const stepIndex = order.findIndex((row) => row.kind === 'step' && row.stepKey === stepKey);
    return hookPointIndex !== -1 && stepIndex > hookPointIndex;
  });
}

/** The agent steps of both routes, each once, with the path of its Delivers list. */
function deliveringStepsOf(definition: Readonly<PipelineDefinition>): DeliveringStep[] {
  const steps = TICKET_ROUTES.flatMap((route) => DeliveringRowsUtil.deliveringRowsOf(definition, route))
    .flatMap((row): DeliveringStep[] => (row.rowId === KEPT_BY_FORGE_ROW_ID ? [] : [{
      stepKey: row.rowId, rowName: RunPositionsUtil.stepNameOf(definition, row.rowId), field: row.field, delivers: row.delivers,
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
    .map((other): OtherDeliveringRow => ({ rowName: other.hook.name, hookId: other.hook.hookId, delivers: hookDeliversOf(other.hook) }));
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
  const delivers = hookDeliversOf(placed.hook);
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

/** The entries a hook reads, by the path of their list: an agent's Context, a script's Reads, both lists of a hook done by User. */
function readListsOf(hook: Readonly<HookAtAHookPoint>): { listName: string; entries: readonly (ContextEntry | ApprovalEntry)[] }[] {
  switch (hook.workDoneBy) {
    case 'agent':  return [{ listName: 'context', entries: hook.context }];
    case 'script': return [{ listName: 'reads', entries: hook.reads }];
    case 'you':    return [{ listName: 'mustSignOff', entries: hook.mustSignOff }, { listName: 'alsoSee', entries: hook.alsoSee }];
  }
}

/**
 * A name a hook reads that no row before it delivers on any route that runs its hook point; a deliverer on the route not taken or a step
 * that is off still counts. Of forge's own files, `meta.json` is there at every hook point, and the notes of the reviews of the code only
 * once the code was approved.
 */
function readerProblemOfHook(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): PipelineProblem | null {
  const earlierOnEachRoute = RunPositionsUtil.positionsBeforeHookOnEachRoute(definition, placed.hook.hookId);
  for (const { listName, entries } of readListsOf(placed.hook)) {
    for (const [index, entry] of entries.entries()) {
      const field = `${placed.field}.${listName}[${index}]`;
      if (entry.kind === 'kept-by-forge') {
        if (entry.file === 'meta.json' || HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES.includes(placed.hookPoint)) continue;
        return {
          code: 'reads-what-nothing-earlier-delivers', field, readerName: placed.hook.name, fileName: FILE_NAME_OF_KEPT_BY_FORGE_FILE[entry.file],
        };
      }
      if (entry.kind !== 'delivered-file' || RunPositionsUtil.deliveredBefore(earlierOnEachRoute, entry.fileName)) continue;
      return {
        code: 'reads-what-nothing-earlier-delivers', field, readerName: placed.hook.name, fileName: entry.fileName,
      };
    }
  }
  return null;
}

/** A hook that returns the work and reads nothing the rows of its phase before it deliver; the code counts for every row that may change it. */
function returnsProblemOfHook(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): PipelineProblem | null {
  const { hook } = placed;
  if (hook.workDoneBy === 'you' || hook.whenItSaysNo.kind !== 'returns-the-work') return null;
  const phase = RunPositionsUtil.phaseOfHookPoint(placed.hookPoint);
  const entries = hook.workDoneBy === 'agent' ? hook.context : hook.reads;
  const readNames = entries.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : []));
  const phaseCanChangeWhatItReads = RunPositionsUtil.positionsBeforeHookOnEachRoute(definition, hook.hookId).some((earlier) => earlier
    .filter((position) => position.phase === phase)
    .some((position) => (hook.codeAccess !== 'none' && position.mayChangeTheCode) || readNames.some((fileName) => RunPositionsUtil.deliveredBefore([[position]], fileName))));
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

/** What a hook may deliver or change of what an entry signs off: its Delivers entry that could name the file, or the code it changes. */
function changedEntryOf(hook: Readonly<HookAtAHookPoint>, signed: Readonly<ApprovalEntry>): ApprovalEntry | null {
  if (hook.workDoneBy === 'you') return null;
  if (signed.kind === 'the-code') return hook.codeAccess === 'worktree' ? signed : null;
  if (signed.kind !== 'delivered-file') return null;
  const delivered = hook.delivers.find((entry) => DeliversMatchingUtil.exampleOfTwoPatterns(entry.fileName, signed.fileName) !== null);
  return delivered === undefined ? null : { kind: 'delivered-file', fileName: delivered.fileName };
}

/**
 * A hook placed after an approval or a hook done by User, on any route that runs its hook point, that signs off a file the hook could deliver
 * or the code it changes; checked at a move.
 */
function signOffProblemOf(definition: Readonly<PipelineDefinition>, placed: Readonly<PlacedHook>): PipelineProblem | null {
  for (const earlier of RunPositionsUtil.positionsBeforeHookOnEachRoute(definition, placed.hook.hookId)) {
    for (const position of earlier) {
      for (const signed of position.signsOff) {
        const changedEntry = changedEntryOf(placed.hook, signed);
        if (changedEntry !== null) {
          return {
            code: 'moved-after-its-sign-off', field: placed.field, hookName: placed.hook.name, changedEntry, approvalName: position.rowName,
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
