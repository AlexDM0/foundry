/**
 * The Artifacts panel's model, pure: the two files forge keeps, then a group per step or hook that delivers, in run order. A hook uses what
 * its Context or Reads names, and a file is signed off at, or available at, each approval and hook done by User whose lists name it; until
 * steps have Context lists, a step's file is also used by every later agent step.
 */
import type {
  BoardContextEntryDocument,
  BoardKeptByForgeFileDocument,
  BoardSignOffHookEntryDocument,
  BoardDeliversEntryDocument,
  BoardHookPointNameDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardStepKeyDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { HookPointNameUtil } from '../../../utils/HookPointNameUtil.ts';

/** A step or hook the panel names, by its row in the pipeline, which a name's link shows. */
export interface ArtifactsPanelName {
  readonly name:   string;
  /** A step's key, or a hook's id. */
  readonly rowKey: string;
}

export interface ArtifactsPanelRow {
  readonly id:              string;
  readonly fileName:        string;
  /** "At least one, at most 5", "Any number", or "Exactly one". */
  readonly expectsText:     string;
  /** The closed row's one line: "Used by Plan, Builder · signed off at Approve the spec". */
  readonly line:            string;
  readonly usedBy:          readonly ArtifactsPanelName[];
  readonly signedOffAt:     readonly ArtifactsPanelName[];
  readonly alsoAvailableAt: readonly ArtifactsPanelName[];
}

export interface ArtifactsPanelGroup {
  readonly heading: string;
  readonly rows:    readonly ArtifactsPanelRow[];
}

/** One row of the run order the panel reads: an agent step, an approval that is on, or a hook at a hook point that is not dormant. */
type OrderedRow =
  | {
    readonly kind:     'agent';
    readonly rowKey:   BoardStepKeyDocument;
    readonly name:     string;
    readonly delivers: readonly BoardDeliversEntryDocument[];
  }
  /** An approval that is on, or a hook done by User: what it signs off and what it shows, Approve the code with its notes always. */
  | {
    readonly kind:          'approval';
    readonly rowKey:        string;
    readonly name:          string;
    readonly mustSignOff:   readonly BoardSignOffHookEntryDocument[];
    readonly alsoSee:       readonly BoardSignOffHookEntryDocument[];
    readonly showsTheNotes: boolean;
  }
  | {
    readonly kind:     'hook';
    readonly rowKey:   string;
    readonly name:     string;
    readonly delivers: readonly BoardDeliversEntryDocument[];
    readonly reads:    readonly BoardContextEntryDocument[];
  };

const USED_BY_NOBODY_YET = 'Used by nobody yet';

const KEPT_BY_FORGE_FILE_NAMES: Readonly<Record<BoardKeptByForgeFileDocument, string>> = {
  'meta.json':           'meta.json',
  'code-approval-notes': 'code-approval-notes-*.md',
};

function agent(rowKey: BoardStepKeyDocument, step: { readonly name: string; readonly delivers: readonly BoardDeliversEntryDocument[] }): OrderedRow {
  return {
    kind: 'agent', rowKey, name: step.name, delivers: step.delivers,
  };
}

interface ApprovalLists {
  readonly name:        string;
  readonly enabled?:    boolean;
  readonly mustSignOff: readonly BoardSignOffHookEntryDocument[];
  readonly alsoSee:     readonly BoardSignOffHookEntryDocument[];
}

function approval(rowKey: string, step: ApprovalLists, showsTheNotes = false): readonly OrderedRow[] {
  return step.enabled === false ? [] : [{
    kind: 'approval', rowKey, name: step.name, mustSignOff: step.mustSignOff, alsoSee: step.alsoSee, showsTheNotes,
  }];
}

function hooksAt(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): readonly OrderedRow[] {
  if (HookPointNameUtil.hookPointIsDormant(hookPoint, definition)) return [];
  return definition.hookPoints[hookPoint].flatMap((hook): readonly OrderedRow[] => {
    if (hook.workDoneBy === 'you') return approval(hook.hookId, hook);
    return [{
      kind: 'hook', rowKey: hook.hookId, name: hook.name, delivers: hook.delivers, reads: hook.workDoneBy === 'agent' ? hook.context : hook.reads,
    }];
  });
}

/** The rows a ticket passes, in order, that deliver a file, read one or sign one off. */
function runOrderOf(definition: BoardPipelineRecordDefinitionDocument): readonly OrderedRow[] {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  const ticketRows = ticketPhase.route === 'single-ticket'
    ? [agent('ticket', ticketPhase.ticket), ...hooksAt('after-the-spec-or-ticket-step', definition), ...approval('approve-the-ticket', ticketPhase.ticketApproval)]
    : [
      agent('spec', ticketPhase.spec),
      ...hooksAt('after-the-spec-or-ticket-step', definition),
      ...approval('approve-the-spec', ticketPhase.specApproval),
      agent('plan', ticketPhase.plan),
      ...hooksAt('after-the-plan', definition),
      ...approval('approve-the-plan-and-test-criteria', ticketPhase.planApproval),
    ];
  const reviewRows = reviewPhase.enabled
    ? [agent('reviewer', reviewPhase.reviewer), agent('re-review', reviewPhase.reReview), ...hooksAt('after-the-review', definition)]
    : [];
  const codeApprovalRows = mergePhase.codeApprover === 'you-approve-the-code' ? approval('approve-the-code', mergePhase.codeApproval, true) : [];
  return [
    ...ticketRows,
    ...hooksAt('after-the-ticket', definition),
    agent('builder', buildPhase.builder),
    ...hooksAt('after-the-build', definition),
    ...reviewRows,
    ...codeApprovalRows,
    ...hooksAt('after-approve-the-code', definition),
    ...hooksAt('after-the-merge', definition),
  ];
}

function expectsTextOf(entry: BoardDeliversEntryDocument): string {
  const { expects } = entry;
  if (expects.kind === 'exactly-one') return 'Exactly one';
  const lead = expects.kind === 'at-least-one' ? 'At least one' : 'Any number';
  return expects.atMost === null ? lead : `${lead}, at most ${String(expects.atMost)}`;
}

function namesText(names: readonly ArtifactsPanelName[]): string {
  return names.map((name) => name.name).join(', ');
}

function lineOf(usedBy: readonly ArtifactsPanelName[], signedOffAt: readonly ArtifactsPanelName[], alsoAvailableAt: readonly ArtifactsPanelName[]): string {
  const parts = [
    usedBy.length === 0 ? null : `Used by ${namesText(usedBy)}`,
    signedOffAt.length === 0 ? null : `signed off at ${namesText(signedOffAt)}`,
    alsoAvailableAt.length === 0 ? null : `also available at ${namesText(alsoAvailableAt)}`,
  ].filter((part) => part !== null);
  if (parts.length === 0) return USED_BY_NOBODY_YET;
  const [first = '', ...rest] = parts;
  return [`${first.charAt(0).toUpperCase()}${first.slice(1)}`, ...rest].join(' · ');
}

function nameOf(row: OrderedRow): ArtifactsPanelName {
  return { name: row.name, rowKey: row.rowKey };
}

function hookReads(row: OrderedRow, fileName: string): boolean {
  return row.kind === 'hook' && row.reads.some((entry) => entry.kind === 'delivered-file' && entry.fileName === fileName);
}

function namesFile(entries: readonly BoardSignOffHookEntryDocument[], fileName: string): boolean {
  return entries.some((entry) => entry.kind === 'delivered-file' && entry.fileName === fileName);
}

/** Who gets a file: a hook whose list names it; for a step's file also every later agent step, until steps have Context lists. */
function usersOf(later: readonly OrderedRow[], fileName: string, deliveredByAStep: boolean): ArtifactsPanelName[] {
  return later.filter((row) => hookReads(row, fileName) || (deliveredByAStep && row.kind === 'agent')).map(nameOf);
}

function signersOf(later: readonly OrderedRow[], fileName: string, list: 'mustSignOff' | 'alsoSee'): ArtifactsPanelName[] {
  return later.filter((row) => row.kind === 'approval' && namesFile(row[list], fileName)).map(nameOf);
}

function rowsOfDeliverer(order: readonly OrderedRow[], position: number): ArtifactsPanelRow[] {
  const deliverer = order[position];
  if (deliverer === undefined || deliverer.kind === 'approval') return [];
  const later = order.slice(position + 1);
  return deliverer.delivers.map((entry) => {
    const usedBy = usersOf(later, entry.fileName, deliverer.kind === 'agent');
    const signedOffAt = signersOf(later, entry.fileName, 'mustSignOff');
    const alsoAvailableAt = signersOf(later, entry.fileName, 'alsoSee');
    return {
      id:          `${deliverer.rowKey}:${entry.fileName}`,
      fileName:    entry.fileName,
      expectsText: expectsTextOf(entry),
      line:        lineOf(usedBy, signedOffAt, alsoAvailableAt),
      usedBy,
      signedOffAt,
      alsoAvailableAt,
    };
  });
}

/** A file the forge keeps is used by each hook that names it, and the notes are always shown at Approve the code. */
function keptByForgeRow(file: BoardKeptByForgeFileDocument, order: readonly OrderedRow[]): ArtifactsPanelRow {
  const fileName = KEPT_BY_FORGE_FILE_NAMES[file];
  const usedBy = order.filter((row) => row.kind === 'hook' && row.reads.some((entry) => entry.kind === 'kept-by-forge' && entry.file === file)).map(nameOf);
  const alsoAvailableAt = file === 'code-approval-notes' ? order.filter((row) => row.kind === 'approval' && row.showsTheNotes).map(nameOf) : [];
  return {
    id: `kept:${fileName}`, fileName, expectsText: 'Kept by forge', line: lineOf(usedBy, [], alsoAvailableAt), usedBy, signedOffAt: [], alsoAvailableAt,
  };
}

function groupsOf(definition: BoardPipelineRecordDefinitionDocument): ArtifactsPanelGroup[] {
  const order = runOrderOf(definition);
  const codeIsApproved = definition.mergePhase.codeApprover === 'you-approve-the-code';
  const withTheTicket: ArtifactsPanelGroup = {
    heading: 'With the ticket',
    rows:    [keptByForgeRow('meta.json', order), ...(codeIsApproved ? [keptByForgeRow('code-approval-notes', order)] : [])],
  };
  const delivered = order.flatMap((row, position) => {
    const rows = rowsOfDeliverer(order, position);
    return rows.length === 0 ? [] : [{ heading: `Delivered by ${row.name}`, rows }];
  });
  return [withTheTicket, ...delivered];
}

function rowOfId(groups: readonly ArtifactsPanelGroup[], rowId: string | null): ArtifactsPanelRow | null {
  return groups.flatMap((group) => group.rows).find((row) => row.id === rowId) ?? null;
}

export const ArtifactsPanelModel = Object.freeze({
  groupsOf,
  rowOfId,
  expectsTextOf,
});
