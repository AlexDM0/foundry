/**
 * Where a ticket's file may change, computed and never stored: from the pipeline the ticket runs on, where the ticket is in the flow and the
 * sign-offs its record holds. A file is at its step while its row runs and, where an approval signs it off, until that approval has signed;
 * before its row it is before its step, and every other time past it. A ticket waiting at a hook point is between the rows around it.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  AgentStep,
  BuildPhase,
  DeliversEntry,
  HookId,
  MergePhase,
  ReviewPhase,
  StepKey,
  TicketPhase,
  TicketRoute
} from '../@types/Pipeline.ts';
import type { TicketStatus }             from '../@types/Ticket.ts';
import type { ArtifactStepStandingKind } from '../@types/TicketArtifact.ts';
import type {
  ArtifactVersionEntry,
  ArtifactWithdrawalEntry,
  SignOffEntry,
  TicketRecord
} from '../@types/TicketRecord.ts';
import { HOOK_POINT_NAMES }         from '../constants/HookPointVocabulary.ts';
import { KEPT_BY_FORGE_FILE_NAMES } from '../constants/PipelineDefaults.ts';
import { DeliversMatchingUtil }     from './DeliversMatchingUtil.ts';
import { PipelineRunOrderUtil }     from './PipelineRunOrderUtil.ts';

/** The hooks of a hook point for one ticket, and the version they are read from; `null` where none was applied or it passed without waiting. */
export interface TicketHookPointList {
  pipelineVersion: number | null;
  hooks:           readonly HookId[];
}

/** The phases of the pipeline a ticket runs on, each from the version it reads it from: the Ticket phase from its own, the rest from the applied. */
export interface TicketPipelinePhases {
  ticketPhase: TicketPhase;
  buildPhase:  BuildPhase;
  reviewPhase: ReviewPhase;
  mergePhase:  MergePhase;
}

/**
 * The pipeline a ticket runs on with its hook points' lists: the one it passed with, empty where it passed without waiting, the one it waits
 * with, or, ahead of it, the one it would read now.
 */
export interface TicketPipelineView extends TicketPipelinePhases {
  hookPoints: Readonly<Record<HookPointName, TicketHookPointList>>;
}

/** A row of the flow in the order a ticket passes it; `done-on-main` is the row after every other. */
export type FlowRowKey = StepKey | 'done-on-main';

/** Where a ticket is in the flow: at a row, or at a hook point between two. */
export type FlowPosition = FlowRowKey | HookPointName;

/** A hook point of the ticket's route it has passed, the one it waits at, or one still ahead of it. */
export type HookPointStanding = 'passed' | 'waiting-here' | 'ahead';

/** The approvals of the Ticket phase and what each must sign off in the pipeline forge proposes, until an approval's own lists are stored. */
const SIGNED_OFF_ROWS_OF_APPROVAL: Readonly<Partial<Record<StepKey, Extract<StepKey, 'spec' | 'plan' | 'ticket'>>>> = Object.freeze({
  'approve-the-spec':                   'spec',
  'approve-the-plan-and-test-criteria': 'plan',
  'approve-the-ticket':                 'ticket',
});

const TICKET_PHASE_ROWS_OF_ROUTE: Readonly<Record<TicketRoute, readonly StepKey[]>> = Object.freeze({
  'single-ticket':  ['ticket', 'approve-the-ticket'],
  'spec-then-plan': ['spec', 'approve-the-spec', 'plan', 'approve-the-plan-and-test-criteria'],
});

const TICKET_ROUTES: readonly TicketRoute[] = ['single-ticket', 'spec-then-plan'];

const LATER_ROWS: readonly FlowRowKey[] = [
  'builder', 'build-gates', 'review-gates', 'reviewer', 're-review', 'approve-the-code', 'airlock-merge', 'done-on-main',
];

export interface ArtifactStepSpan {
  fileName:             string;
  /** The row whose Delivers entry first matches the name; `kept-by-forge` for a file no row delivers but forge keeps. */
  deliveringRowId:      FlowRowKey | 'kept-by-forge';
  /** The first switched-on approval after that row that signs the file off; `null` when none does. */
  closingApprovalRowId: StepKey | null;
}

export interface ArtifactStepStanding {
  fileName:        string;
  standing:        ArtifactStepStandingKind;
  span:            ArtifactStepSpan;
  positionRowId:   FlowPosition;
  /** The sign-off that closed the file, when one did. */
  closingSignOff?: SignOffEntry;
}

function flowRowsOf(view: Readonly<TicketPipelinePhases>): FlowRowKey[] {
  return [...TICKET_PHASE_ROWS_OF_ROUTE[view.ticketPhase.route], ...LATER_ROWS];
}

/** The flow's rows with the route's hook points between them, in the run order. */
function positionsOf(view: Readonly<TicketPipelinePhases>): FlowPosition[] {
  const rows: readonly FlowPosition[] = flowRowsOf(view);
  return PipelineRunOrderUtil.runOrderOf(view.ticketPhase.route).flatMap((row): FlowPosition[] => {
    if (row.kind === 'hook-point') return [row.hookPoint];
    if (row.kind === 'fixed-row') return row.fixedRowKey === 'done-on-main' ? ['done-on-main'] : [];
    return rows.includes(row.stepKey) ? [row.stepKey] : [];
  });
}

/** The hook points a ticket at `position` has passed: those before it in the run order, and every one once it is done on main. */
function hookPointsBehindOf(view: Readonly<TicketPipelinePhases>, position: FlowPosition): HookPointName[] {
  const positions = positionsOf(view);
  const behind = position === 'done-on-main' ? positions : positions.slice(0, Math.max(positions.indexOf(position), 0));
  return behind.filter((candidate): candidate is HookPointName => (HOOK_POINT_NAMES as readonly FlowPosition[]).includes(candidate));
}

function hookPointStandingOf(view: Readonly<TicketPipelinePhases>, position: FlowPosition, hookPoint: HookPointName): HookPointStanding {
  if (position === hookPoint) return 'waiting-here';
  return hookPointsBehindOf(view, position).includes(hookPoint) ? 'passed' : 'ahead';
}

/** The route's hook points in the order a ticket passes them. */
function hookPointsOfRouteOf(view: Readonly<TicketPipelinePhases>): HookPointName[] {
  return positionsOf(view).filter((position): position is HookPointName => (HOOK_POINT_NAMES as readonly FlowPosition[]).includes(position));
}

/** A row id of a hook, `hook-<n>`, which delivers by its own Delivers, never by a step's. */
function rowIsAHook(rowId: string): rowId is HookId {
  return /^hook-[1-9][0-9]*$/.test(rowId);
}

function deliversOfRow(view: Readonly<TicketPipelinePhases>, rowKey: FlowRowKey): readonly DeliversEntry[] {
  switch (rowKey) {
    case 'spec':      return view.ticketPhase.spec.delivers;
    case 'plan':      return view.ticketPhase.plan.delivers;
    case 'ticket':    return view.ticketPhase.ticket.delivers;
    case 'builder':   return view.buildPhase.builder.delivers;
    case 'reviewer':  return view.reviewPhase.reviewer.delivers;
    case 're-review': return view.reviewPhase.reReview.delivers;
    default:          return [];
  }
}

function approvalIsOn(view: Readonly<TicketPipelinePhases>, rowKey: StepKey): boolean {
  switch (rowKey) {
    case 'approve-the-spec':                   return view.ticketPhase.specApproval.enabled;
    case 'approve-the-plan-and-test-criteria': return view.ticketPhase.planApproval.enabled;
    case 'approve-the-ticket':                 return view.ticketPhase.ticketApproval.enabled;
    default:                                   return false;
  }
}

/** Where the file may change: the row that delivers it and the approval that closes it. */
function spanOf(view: Readonly<TicketPipelinePhases>, fileName: string): ArtifactStepSpan | null {
  if (KEPT_BY_FORGE_FILE_NAMES.some((keptName) => DeliversMatchingUtil.patternMatches(keptName, fileName))) {
    return { fileName, deliveringRowId: 'kept-by-forge', closingApprovalRowId: null };
  }
  const rows = flowRowsOf(view);
  const deliveringIndex = rows.findIndex((rowKey) => DeliversMatchingUtil.entryIndexOfFile(deliversOfRow(view, rowKey), fileName) !== null);
  const deliveringRow = rows[deliveringIndex];
  if (deliveringRow === undefined) return null;
  const closingApprovalRowId = rows.slice(deliveringIndex + 1).find((rowKey): rowKey is StepKey => {
    if (rowKey === 'done-on-main') return false;
    const signedRow = SIGNED_OFF_ROWS_OF_APPROVAL[rowKey];
    return signedRow === deliveringRow && approvalIsOn(view, rowKey);
  }) ?? null;
  return { fileName, deliveringRowId: deliveringRow, closingApprovalRowId };
}

/**
 * A Ticket phase row is behind the ticket once its switched-on approval signed it off, or, with that approval off, once it delivered a file
 * and its file's edit session, if it has one, called that file's current version ready.
 */
function ticketPhaseRowIsClosed(
  view: Readonly<TicketPipelinePhases>, rowKey: StepKey, record: Readonly<TicketRecord> | null, rowsInAnOpenSession: ReadonlySet<StepKey>,
): boolean {
  const entries = record?.entries ?? [];
  const closing = TICKET_PHASE_ROWS_OF_ROUTE[view.ticketPhase.route].find((approval) => SIGNED_OFF_ROWS_OF_APPROVAL[approval] === rowKey);
  if (closing !== undefined && approvalIsOn(view, closing)) {
    return entries.some((entry) => entry.entry === 'sign-off' && entry.approvalRowId === closing);
  }
  return !rowsInAnOpenSession.has(rowKey) && entries.some((entry) => entry.entry === 'artifact-version' && entry.deliveredBy.rowId === rowKey);
}

/**
 * The hook point a ticket waits at, or the row its status places it at; a draft is at the earliest Ticket phase row still open, and a
 * ticket in review at the re-review while its review is one.
 */
function positionOf(
  view: Readonly<TicketPipelinePhases>, status: TicketStatus, record: Readonly<TicketRecord> | null, inReReview = false,
  rowsInAnOpenSession: ReadonlySet<StepKey> = new Set(), hookPoint: HookPointName | null = null,
): FlowPosition {
  if (hookPoint !== null) return hookPoint;
  switch (status) {
    case 'draft': {
      const ticketPhaseRows = TICKET_PHASE_ROWS_OF_ROUTE[view.ticketPhase.route];
      const open = ticketPhaseRows.find((rowKey) => deliversOfRow(view, rowKey).length > 0 && !ticketPhaseRowIsClosed(view, rowKey, record, rowsInAnOpenSession));
      return open ?? ticketPhaseRows[0] ?? 'builder';
    }
    case 'ready-for-review':
      return TICKET_PHASE_ROWS_OF_ROUTE[view.ticketPhase.route].at(-1) ?? 'builder';
    case 'committed':
    case 'in-progress':
      return 'builder';
    case 'in-review':
      return inReReview ? 're-review' : 'reviewer';
    case 'reviewed':
      return 'airlock-merge';
    case 'delivered':
    case 'abandoned':
      return 'done-on-main';
  }
}

/** The last version and withdrawal entry of the file: what the record says the file is now. */
function currentEntryOf(record: Readonly<TicketRecord>, fileName: string): ArtifactVersionEntry | ArtifactWithdrawalEntry | null {
  const entries = record.entries.filter((entry): entry is ArtifactVersionEntry | ArtifactWithdrawalEntry => (
    (entry.entry === 'artifact-version' || entry.entry === 'artifact-withdrawn') && DeliversMatchingUtil.namesAreOne(entry.fileName, fileName)
  ));
  return entries.at(-1) ?? null;
}

function currentVersionOf(record: Readonly<TicketRecord>, fileName: string): ArtifactVersionEntry | null {
  const current = currentEntryOf(record, fileName);
  return current?.entry === 'artifact-version' ? current : null;
}

/** The sign-off of the closing approval at the file's current version, which closes it. */
function closingSignOffOf(record: Readonly<TicketRecord> | null, span: ArtifactStepSpan): SignOffEntry | undefined {
  if (record === null || span.closingApprovalRowId === null) return undefined;
  const current = currentVersionOf(record, span.fileName);
  if (current === null) return undefined;
  return record.entries.find((entry): entry is SignOffEntry => (
    entry.entry === 'sign-off' && entry.approvalRowId === span.closingApprovalRowId && entry.subject.kind === 'artifact'
    && DeliversMatchingUtil.namesAreOne(entry.subject.fileName, span.fileName) && entry.version === current.version
  ));
}

/**
 * Where the file stands against the step that makes it. A file no row of the ticket's route delivers, and a file forge keeps, is past its
 * step: no command changes it.
 */
function standingOf(
  view: Readonly<TicketPipelinePhases>, positionRowId: FlowPosition, record: Readonly<TicketRecord> | null, fileName: string,
): ArtifactStepStanding {
  const span = spanOf(view, fileName) ?? { fileName, deliveringRowId: 'kept-by-forge', closingApprovalRowId: null };
  if (span.deliveringRowId === 'kept-by-forge') return {
    fileName, standing: 'past-its-step', span, positionRowId
  };
  const rows = positionsOf(view);
  const positionIndex   = rows.indexOf(positionRowId);
  const deliveringIndex = rows.indexOf(span.deliveringRowId);
  if (positionIndex < deliveringIndex) return {
    fileName, standing: 'before-its-step', span, positionRowId
  };
  if (positionIndex === deliveringIndex) return {
    fileName, standing: 'at-its-step', span, positionRowId
  };
  const closingIndex = span.closingApprovalRowId === null ? -1 : rows.indexOf(span.closingApprovalRowId);
  const closingSignOff = closingSignOffOf(record, span);
  const beforeItsClose = positionIndex <= closingIndex && closingSignOff === undefined;
  return {
    fileName, standing: beforeItsClose ? 'at-its-step' : 'past-its-step', span, positionRowId, ...(closingSignOff === undefined ? {} : { closingSignOff }),
  };
}

/** The agent step a row runs; `null` for a row no agent step runs. */
function agentStepOfRow(view: Readonly<TicketPipelinePhases>, rowKey: FlowRowKey): Readonly<AgentStep> | null {
  switch (rowKey) {
    case 'spec':      return view.ticketPhase.spec;
    case 'plan':      return view.ticketPhase.plan;
    case 'ticket':    return view.ticketPhase.ticket;
    case 'builder':   return view.buildPhase.builder;
    case 'reviewer':  return view.reviewPhase.reviewer;
    case 're-review': return view.reviewPhase.reReview;
    default:          return null;
  }
}

function deliveredNamesOf(view: Readonly<TicketPipelinePhases>, rows: readonly FlowRowKey[]): Set<string> {
  return new Set(rows.flatMap((rowKey) => deliversOfRow(view, rowKey).map((entry) => entry.fileName)));
}

/**
 * The file names a run of the row reads: the delivered files its step's Context names, `*` kept as a pattern. An entry delivered only by the
 * rows of the route the ticket did not take is dormant, and the run reads nothing from it; a Ticket phase row reads on its own route.
 */
function namesReadByRowOf(view: Readonly<TicketPipelinePhases>, rowId: FlowRowKey): string[] {
  const step = agentStepOfRow(view, rowId);
  if (step === null) return [];
  const routeOfTheRow = TICKET_ROUTES.find((route) => TICKET_PHASE_ROWS_OF_ROUTE[route].includes(rowId as StepKey)) ?? view.ticketPhase.route;
  const rows = [...TICKET_PHASE_ROWS_OF_ROUTE[routeOfTheRow], ...LATER_ROWS];
  const rowIndex = rows.indexOf(rowId);
  const deliveredBefore = deliveredNamesOf(view, rows.slice(0, Math.max(rowIndex, 0)));
  const routeNotTaken: TicketRoute = routeOfTheRow === 'single-ticket' ? 'spec-then-plan' : 'single-ticket';
  const deliveredOnTheRouteNotTaken = deliveredNamesOf(view, TICKET_PHASE_ROWS_OF_ROUTE[routeNotTaken]);
  const named = step.context.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : []));
  return [...new Set(named.filter((fileName) => deliveredBefore.has(fileName) || !deliveredOnTheRouteNotTaken.has(fileName)))];
}

/** Whether the row's step names the constitution in its Context; no row but an agent step's reads it. */
function rowReadsTheConstitution(view: Readonly<TicketPipelinePhases>, rowId: FlowRowKey): boolean {
  return agentStepOfRow(view, rowId)?.context.some((entry) => entry.kind === 'constitution') ?? false;
}

export const ArtifactStepUtil = Object.freeze({
  rowIsAHook,
  namesReadByRowOf,
  rowReadsTheConstitution,
  currentEntryOf,
  currentVersionOf,
  deliversOfRow,
  flowRowsOf,
  hookPointsBehindOf,
  hookPointStandingOf,
  hookPointsOfRouteOf,
  positionOf,
  positionsOf,
  spanOf,
  standingOf,
});
