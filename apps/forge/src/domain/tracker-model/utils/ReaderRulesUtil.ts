/**
 * Every row that reads delivered files, in run order: an agent step's Context, an approval's two lists, and a hook's Context, Reads or
 * lists. What an agent step's Context may name, and an edit that takes away the one deliverer of a file any of them names.
 */
import type {
  ApprovalEntry,
  ContextEntry,
  HookAtAHookPoint,
  PipelineDefinition,
  StepContextEntry
} from '../@types/Pipeline.ts';
import type { ApprovalStepKey }               from '../@types/PipelineDraftEdit.ts';
import type { PipelineProblem }               from '../@types/PipelineProblem.ts';
import type { AgentStepKey }                  from '../constants/PipelineDefaults.ts';
import { PipelineDefinitionUtil }             from './PipelineDefinitionUtil.ts';
import { type RunPosition, RunPositionsUtil } from './RunPositionsUtil.ts';

type ReadEntry = ContextEntry | ApprovalEntry | StepContextEntry;

/** A row's list of read entries, by the name of its field. */
interface ReadList {
  listName: string;
  entries:  readonly ReadEntry[];
}

/** A reader of files: its row's name, the path of its record and the rows before it on each route that runs it. */
interface FileReader {
  /** The step's key or the hook's id, which an edit never changes, unlike the path of a hook's place. */
  readerKey:          string;
  readerName:         string;
  field:              string;
  lists:              readonly ReadList[];
  earlierOnEachRoute: RunPosition[][];
}

type ReadingStepKey = AgentStepKey | ApprovalStepKey;

/** The agent steps and the approvals, in run order, each with the path of its record in a stored definition. */
const READING_STEP_PATHS: readonly (readonly [ReadingStepKey, string])[] = Object.freeze([
  ['spec', 'ticketPhase.spec'],
  ['approve-the-spec', 'ticketPhase.specApproval'],
  ['plan', 'ticketPhase.plan'],
  ['approve-the-plan-and-test-criteria', 'ticketPhase.planApproval'],
  ['ticket', 'ticketPhase.ticket'],
  ['approve-the-ticket', 'ticketPhase.ticketApproval'],
  ['builder', 'buildPhase.builder'],
  ['reviewer', 'reviewPhase.reviewer'],
  ['re-review', 'reviewPhase.reReview'],
  ['approve-the-code', 'mergePhase.codeApproval'],
]);

const AGENT_STEP_KEYS: readonly AgentStepKey[] = Object.freeze(['spec', 'plan', 'ticket', 'builder', 'reviewer', 're-review']);

function stepListsOf(definition: Readonly<PipelineDefinition>, stepKey: ReadingStepKey): ReadList[] {
  const contextOf = (context: readonly StepContextEntry[]): ReadList[] => [{ listName: 'context', entries: context }];
  switch (stepKey) {
    case 'spec':      return contextOf(definition.ticketPhase.spec.context);
    case 'plan':      return contextOf(definition.ticketPhase.plan.context);
    case 'ticket':    return contextOf(definition.ticketPhase.ticket.context);
    case 'builder':   return contextOf(definition.buildPhase.builder.context);
    case 'reviewer':  return contextOf(definition.reviewPhase.reviewer.context);
    case 're-review': return contextOf(definition.reviewPhase.reReview.context);
    default: {
      const approval = RunPositionsUtil.approvalStepOf(definition, stepKey);
      return [{ listName: 'mustSignOff', entries: approval.mustSignOff }, { listName: 'alsoSee', entries: approval.alsoSee }];
    }
  }
}

function hookListsOf(hook: Readonly<HookAtAHookPoint>): ReadList[] {
  switch (hook.workDoneBy) {
    case 'agent':  return [{ listName: 'context', entries: hook.context }];
    case 'script': return [{ listName: 'reads', entries: hook.reads }];
    case 'you':    return [{ listName: 'mustSignOff', entries: hook.mustSignOff }, { listName: 'alsoSee', entries: hook.alsoSee }];
  }
}

function stepReadersOf(definition: Readonly<PipelineDefinition>, stepKeys: readonly ReadingStepKey[]): FileReader[] {
  return READING_STEP_PATHS.filter(([stepKey]) => stepKeys.includes(stepKey)).map(([stepKey, stepPath]): FileReader => ({
    readerKey:          stepKey,
    readerName:         RunPositionsUtil.stepNameOf(definition, stepKey),
    field:              `definition.${stepPath}`,
    lists:              stepListsOf(definition, stepKey),
    earlierOnEachRoute: RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, stepKey),
  }));
}

/** Every step and every hook that reads files, the steps first in run order, then the hooks. */
function readersOf(definition: Readonly<PipelineDefinition>): FileReader[] {
  const hooks = PipelineDefinitionUtil.placedHooksOf(definition).map((placed): FileReader => ({
    readerKey:          placed.hook.hookId,
    readerName:         placed.hook.name,
    field:              placed.field,
    lists:              hookListsOf(placed.hook),
    earlierOnEachRoute: RunPositionsUtil.positionsBeforeHookOnEachRoute(definition, placed.hook.hookId),
  }));
  return [...stepReadersOf(definition, READING_STEP_PATHS.map(([stepKey]) => stepKey)), ...hooks];
}

/** The first file of a reader's lists that no row before it delivers, with the path of its entry; a file forge keeps is no delivered file. */
function undeliveredEntryOf(reader: Readonly<FileReader>): { field: string; fileName: string } | null {
  for (const { listName, entries } of reader.lists) {
    for (const [index, entry] of entries.entries()) {
      if (entry.kind !== 'delivered-file' || RunPositionsUtil.deliveredBefore(reader.earlierOnEachRoute, entry.fileName)) continue;
      return { field: `${reader.field}.${listName}[${index}]`, fileName: entry.fileName };
    }
  }
  return null;
}

/**
 * An agent step's Context entry that no row before it delivers on any route that runs it, refused by "Update pipeline" at the step's row. A
 * deliverer that is off or on the route not taken still counts, so its entry is kept, dormant.
 */
function updateProblemOf(definition: Readonly<PipelineDefinition>): PipelineProblem | null {
  for (const reader of stepReadersOf(definition, AGENT_STEP_KEYS)) {
    const undelivered = undeliveredEntryOf(reader);
    if (undelivered !== null) {
      return {
        code: 'reads-what-nothing-earlier-delivers', field: undelivered.field, readerName: reader.readerName, fileName: undelivered.fileName,
      };
    }
  }
  return null;
}

/**
 * An edit that leaves a file a step, an approval or a hook names with no deliverer before it, where one delivered it before the edit: a
 * Delivers entry a later row reads cannot be removed. Readers whose file was already undelivered are left to "Update pipeline".
 */
function deliveryStillReadProblemOf(before: Readonly<PipelineDefinition>, after: Readonly<PipelineDefinition>): PipelineProblem | null {
  const readersBefore = readersOf(before);
  for (const reader of readersOf(after)) {
    const undelivered = undeliveredEntryOf(reader);
    if (undelivered === null) continue;
    const earlier = readersBefore.find((candidate) => candidate.readerKey === reader.readerKey);
    if (earlier === undefined || !RunPositionsUtil.deliveredBefore(earlier.earlierOnEachRoute, undelivered.fileName)) continue;
    return {
      code: 'delivery-still-read', field: undelivered.field, fileName: undelivered.fileName, readerName: reader.readerName,
    };
  }
  return null;
}

export const ReaderRulesUtil = Object.freeze({
  deliveryStillReadProblemOf,
  updateProblemOf,
});
