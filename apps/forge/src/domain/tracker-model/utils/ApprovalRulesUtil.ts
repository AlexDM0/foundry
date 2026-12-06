/**
 * What an approval and a hook done by User may hold in their two lists: a file to sign off, never the constitution there, no entry in both
 * lists, and only files a row before them delivers.
 */
import type { ApprovalEntry, ApprovalLists, PipelineDefinition } from '../@types/Pipeline.ts';
import type { ApprovalStepKey }                                  from '../@types/PipelineDraftEdit.ts';
import type { PipelineProblem }                                  from '../@types/PipelineProblem.ts';
import { type RunPosition, RunPositionsUtil }                    from './RunPositionsUtil.ts';

/** A reader of files that an approval's lists make: its row's name, the path of its lists and the rows before it on each route. */
interface ApprovalReader {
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
    readerName:         RunPositionsUtil.stepNameOf(definition, stepKey),
    field:              `definition.${stepPath}`,
    lists:              RunPositionsUtil.approvalStepOf(definition, stepKey),
    earlierOnEachRoute: RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, stepKey),
  }));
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
  listsProblemOf,
  movedListsOf,
  updateProblemOf,
});
