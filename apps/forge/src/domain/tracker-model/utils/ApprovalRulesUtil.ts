/**
 * What an approval and a hook done by User may hold in their two lists: a file to sign off, never the constitution there, no entry in both
 * lists, and only files a row before them delivers; and an edit that would take away the one deliverer of a file they name.
 */
import type { ApprovalEntry, ApprovalLists, PipelineDefinition } from '../@types/Pipeline.ts';
import type { ApprovalStepKey }                                  from '../@types/PipelineDraftEdit.ts';
import type { PipelineProblem }                                  from '../@types/PipelineProblem.ts';
import { PipelineDefinitionUtil }                                from './PipelineDefinitionUtil.ts';
import { type RunPosition, RunPositionsUtil }                    from './RunPositionsUtil.ts';

/** A reader of files that an approval's lists make: its row's name, the path of its lists and the rows before it on each route. */
interface ApprovalReader {
  /** The step's key or the hook's id, which an edit never changes, unlike the path of a hook's place. */
  readerKey:          string;
  readerName:         string;
  field:              string;
  lists:              Readonly<ApprovalLists<ApprovalEntry>>;
  earlierOnEachRoute: RunPosition[][];
}

/** Each approval step with the path of its record in a stored definition. */
const APPROVAL_STEP_PATHS: readonly (readonly [ApprovalStepKey, string])[] = Object.freeze([
  ['approve-the-spec', 'ticketPhase.specApproval'],
  ['approve-the-plan-and-test-criteria', 'ticketPhase.planApproval'],
  ['approve-the-ticket', 'ticketPhase.ticketApproval'],
  ['approve-the-code', 'mergePhase.codeApproval'],
]);

function entriesAreTheSame(first: Readonly<ApprovalEntry>, second: Readonly<ApprovalEntry>): boolean {
  if (first.kind === 'delivered-file' && second.kind === 'delivered-file') return first.fileName === second.fileName;
  return first.kind === second.kind;
}

function listHolds(entries: readonly ApprovalEntry[], entry: Readonly<ApprovalEntry>): boolean {
  return entries.some((held) => entriesAreTheSame(held, entry));
}

/**
 * The lists themselves: the constitution is never signed off, no entry stands in both, and something is to be signed off unless a fixed row
 * of the code is.
 */
function listsProblemOf(lists: Readonly<ApprovalLists<ApprovalEntry>>, field: string, options: { signsOffAFixedRow: boolean }): PipelineProblem | null {
  const constitutionIndex = lists.mustSignOff.findIndex((entry) => entry.kind === 'constitution');
  if (constitutionIndex !== -1) return { code: 'constitution-to-sign-off', field: `${field}.mustSignOff[${constitutionIndex}]` };
  const inBothIndex = lists.alsoSee.findIndex((entry) => listHolds(lists.mustSignOff, entry));
  const inBoth = lists.alsoSee[inBothIndex];
  if (inBoth !== undefined) return { code: 'in-both-lists', field: `${field}.alsoSee[${inBothIndex}]`, entry: inBoth };
  if (lists.mustSignOff.length === 0 && !options.signsOffAFixedRow) return { code: 'nothing-to-sign-off', field: `${field}.mustSignOff` };
  return null;
}

/** Every approval step with the rows that run before it; a step a route does not run is judged on the other. */
function stepReadersOf(definition: Readonly<PipelineDefinition>): ApprovalReader[] {
  return APPROVAL_STEP_PATHS.map(([stepKey, stepPath]): ApprovalReader => ({
    readerKey:          stepKey,
    readerName:         RunPositionsUtil.stepNameOf(definition, stepKey),
    field:              `definition.${stepPath}`,
    lists:              RunPositionsUtil.approvalStepOf(definition, stepKey),
    earlierOnEachRoute: RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, stepKey),
  }));
}

/** Every approval step and every hook done by User, with the rows that run before it. */
function readersOf(definition: Readonly<PipelineDefinition>): ApprovalReader[] {
  const hooks = PipelineDefinitionUtil.placedHooksOf(definition).flatMap((placed): ApprovalReader[] => (placed.hook.workDoneBy === 'you'
    ? [{
      readerKey:          placed.hook.hookId,
      readerName:         placed.hook.name,
      field:              placed.field,
      lists:              placed.hook,
      earlierOnEachRoute: RunPositionsUtil.positionsBeforeHookOnEachRoute(definition, placed.hook.hookId),
    }]
    : []));
  return [...stepReadersOf(definition), ...hooks];
}

/** The first file of a reader's lists that no row before it delivers, with the path of its entry. */
function undeliveredEntryOf(reader: Readonly<ApprovalReader>): { field: string; fileName: string } | null {
  for (const listName of ['mustSignOff', 'alsoSee'] as const) {
    for (const [index, entry] of reader.lists[listName].entries()) {
      if (entry.kind !== 'delivered-file' || RunPositionsUtil.deliveredBefore(reader.earlierOnEachRoute, entry.fileName)) continue;
      return { field: `${reader.field}.${listName}[${index}]`, fileName: entry.fileName };
    }
  }
  return null;
}

/** An approval's file that no row before it delivers, refused by "Update pipeline" at the approval's row; a hook done by User's is the hooks'. */
function updateProblemOf(definition: Readonly<PipelineDefinition>): PipelineProblem | null {
  for (const reader of stepReadersOf(definition)) {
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
 * An edit that leaves a file an approval or a hook done by User names with no deliverer before it, where one delivered it before the edit:
 * a Delivers entry an approval names cannot be removed. Readers whose file was already undelivered are left to "Update pipeline".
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

/**
 * The lists a saved dialog sends, read against the stored ones: an entry picked into one list that the other stored list held leaves that
 * list, so picking a file of the other list moves it. An entry new to both lists is left for the lists' own check to refuse.
 */
function movedListsOf<Entry extends ApprovalEntry>(
  stored: Readonly<ApprovalLists<Entry>>,
  sent: { mustSignOff: Entry[]; alsoSee: Entry[] },
): { mustSignOff: Entry[]; alsoSee: Entry[] } {
  const pickedIntoMustSignOff = (entry: Entry): boolean => listHolds(stored.alsoSee, entry) && !listHolds(stored.mustSignOff, entry);
  const pickedIntoAlsoSee = (entry: Entry): boolean => listHolds(stored.mustSignOff, entry) && !listHolds(stored.alsoSee, entry);
  return {
    mustSignOff: sent.mustSignOff.filter((entry) => !(listHolds(sent.alsoSee, entry) && pickedIntoAlsoSee(entry))),
    alsoSee:     sent.alsoSee.filter((entry) => !(listHolds(sent.mustSignOff, entry) && pickedIntoMustSignOff(entry))),
  };
}

export const ApprovalRulesUtil = Object.freeze({
  deliveryStillReadProblemOf,
  listsProblemOf,
  movedListsOf,
  updateProblemOf,
});
