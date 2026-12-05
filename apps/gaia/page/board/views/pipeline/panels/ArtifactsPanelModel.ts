/**
 * The Artifacts panel's model, pure: the two files forge keeps, then a group per step or hook that delivers, in run order. A hook uses what
 * its Context or Reads names; until steps have Context lists and sign-offs, a step's file is also used by every later agent step and signed
 * off at the approval after it in the Ticket phase, and the ticket's own document is also available at Approve the code.
 */
import type {
  BoardContextEntryDocument,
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
    readonly kind:          'agent';
    readonly rowKey:        BoardStepKeyDocument;
    readonly name:          string;
    readonly delivers:      readonly BoardDeliversEntryDocument[];
    readonly inTicketPhase: boolean;
  }
  | { readonly kind: 'approval'; readonly rowKey: BoardStepKeyDocument; readonly name: string; readonly inTicketPhase: boolean }
  | {
    readonly kind:          'hook';
    readonly rowKey:        string;
    readonly name:          string;
    readonly delivers:      readonly BoardDeliversEntryDocument[];
    readonly reads:         readonly BoardContextEntryDocument[];
    readonly inTicketPhase: boolean;
  };

const USED_BY_NOBODY_YET = 'Used by nobody yet';

const OWN_DOCUMENT_STEP_KEYS: ReadonlySet<string> = new Set(['spec', 'ticket']);

const TICKET_PHASE_HOOK_POINTS: ReadonlySet<BoardHookPointNameDocument> = new Set(['after-the-spec-or-ticket-step', 'after-the-plan']);

function agent(rowKey: BoardStepKeyDocument, step: { readonly name: string; readonly delivers: readonly BoardDeliversEntryDocument[] }, inTicketPhase: boolean): OrderedRow {
  return {
    kind: 'agent', rowKey, name: step.name, delivers: step.delivers, inTicketPhase,
  };
}

function approval(rowKey: BoardStepKeyDocument, step: { readonly name: string; readonly enabled?: boolean }, inTicketPhase: boolean): readonly OrderedRow[] {
  return step.enabled === false ? [] : [{
    kind: 'approval', rowKey, name: step.name, inTicketPhase,
  }];
}

function hooksAt(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): readonly OrderedRow[] {
  if (HookPointNameUtil.hookPointIsDormant(hookPoint, definition)) return [];
  const inTicketPhase = TICKET_PHASE_HOOK_POINTS.has(hookPoint);
  return definition.hookPoints[hookPoint].flatMap((hook): OrderedRow[] => (hook.workDoneBy === 'you' ? [] : [{
    kind: 'hook', rowKey: hook.hookId, name: hook.name, delivers: hook.delivers, reads: hook.workDoneBy === 'agent' ? hook.context : hook.reads, inTicketPhase,
  }]));
}

/** The rows a ticket passes, in order, that deliver a file, read one or sign one off. */
function runOrderOf(definition: BoardPipelineRecordDefinitionDocument): readonly OrderedRow[] {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  const ticketRows = ticketPhase.route === 'single-ticket'
    ? [agent('ticket', ticketPhase.ticket, true), ...hooksAt('after-the-spec-or-ticket-step', definition), ...approval('approve-the-ticket', ticketPhase.ticketApproval, true)]
    : [
      agent('spec', ticketPhase.spec, true),
      ...hooksAt('after-the-spec-or-ticket-step', definition),
      ...approval('approve-the-spec', ticketPhase.specApproval, true),
      agent('plan', ticketPhase.plan, true),
      ...hooksAt('after-the-plan', definition),
      ...approval('approve-the-plan-and-test-criteria', ticketPhase.planApproval, true),
    ];
  const reviewRows = reviewPhase.enabled
    ? [agent('reviewer', reviewPhase.reviewer, false), agent('re-review', reviewPhase.reReview, false), ...hooksAt('after-the-review', definition)]
    : [];
  const codeApprovalRows = mergePhase.codeApprover === 'you-approve-the-code' ? approval('approve-the-code', mergePhase.codeApproval, false) : [];
  return [
    ...ticketRows,
    ...hooksAt('after-the-ticket', definition),
    agent('builder', buildPhase.builder, false),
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

/** Who gets a file: a hook whose list names it; for a step's file also every later agent step, until steps have Context lists. */
function usersOf(later: readonly OrderedRow[], fileName: string, deliveredByAStep: boolean): ArtifactsPanelName[] {
  return later.filter((row) => hookReads(row, fileName) || (deliveredByAStep && row.kind === 'agent')).map(nameOf);
}

function rowsOfDeliverer(order: readonly OrderedRow[], position: number): ArtifactsPanelRow[] {
  const deliverer = order[position];
  if (deliverer === undefined || deliverer.kind === 'approval') return [];
  const later = order.slice(position + 1);
  // The approval that follows a step, with only hooks between them, signs off what the step and those hooks deliver.
  const nextStep = later.find((row) => row.kind !== 'hook');
  const signedOffAt = deliverer.inTicketPhase && nextStep?.kind === 'approval' && nextStep.inTicketPhase ? [nameOf(nextStep)] : [];
  const codeApproval = later.find((row) => row.rowKey === 'approve-the-code');
  return deliverer.delivers.map((entry, entryIndex) => {
    const usedBy = usersOf(later, entry.fileName, deliverer.kind === 'agent');
    const isOwnDocument = OWN_DOCUMENT_STEP_KEYS.has(deliverer.rowKey) && entryIndex === 0;
    const alsoAvailableAt = isOwnDocument && codeApproval !== undefined ? [nameOf(codeApproval)] : [];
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

function keptByForgeRow(fileName: string, order: readonly OrderedRow[]): ArtifactsPanelRow {
  const usedBy = usersOf(order, fileName, false);
  return {
    id: `kept:${fileName}`, fileName, expectsText: 'Kept by forge', line: lineOf(usedBy, [], []), usedBy, signedOffAt: [], alsoAvailableAt: [],
  };
}

function groupsOf(definition: BoardPipelineRecordDefinitionDocument): ArtifactsPanelGroup[] {
  const order = runOrderOf(definition);
  const codeIsApproved = definition.mergePhase.codeApprover === 'you-approve-the-code';
  const withTheTicket: ArtifactsPanelGroup = {
    heading: 'With the ticket',
    rows:    [keptByForgeRow('meta.json', order), ...(codeIsApproved ? [keptByForgeRow('code-approval-notes-*.md', order)] : [])],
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
