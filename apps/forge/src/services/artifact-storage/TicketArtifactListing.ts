/**
 * A ticket's list of artifacts, joined from what the pipeline it runs on will deliver, its hooks' Delivers among it, what its record holds
 * and what the storage's checks find: the ticket's own document first, then the files forge keeps, then the rest by row or hook point, a file
 * withdrawn or delivered earlier kept.
 */
import type { HookPointName }                                         from '../../domain/tracker-model/@types/HookPoint.ts';
import type { DeliversEntry, HookId }                                 from '../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketStatus }                                          from '../../domain/tracker-model/@types/Ticket.ts';
import type { ArtifactStepStandingKind, UnusableTicketRecordReading } from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type {
  ArtifactVersionEntry,
  SignOffEntry,
  TicketNumber,
  TicketRecord
} from '../../domain/tracker-model/@types/TicketRecord.ts';
import { KEPT_BY_FORGE_FILE_NAMES } from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import {
  ArtifactStepUtil,
  type FlowRowKey,
  type HookPointStanding,
  type TicketPipelineView
} from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil } from '../../domain/tracker-model/utils/DeliversMatchingUtil.ts';
import type { TicketArtifacts } from './TicketArtifacts.ts';

export type ArtifactListingGroup = 'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';

export type ArtifactListingStanding = 'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';

export interface TicketArtifactListingEntry {
  /** The file's name, or a Delivers entry with `*` while no file matched it. */
  fileName:        string;
  group:           ArtifactListingGroup;
  /** The row or the hook whose entry matched; `null` for a file forge keeps. */
  deliveringRowId: FlowRowKey | HookId | null;
  deliversEntry:   DeliversEntry | null;
  standing:        ArtifactListingStanding;
  currentVersion:  ArtifactVersionEntry | null;
  earlierVersions: readonly ArtifactVersionEntry[];
  signOffs:        readonly SignOffEntry[];
  stepStanding:    ArtifactStepStandingKind | null;
  keptByForge:     boolean;
  /** For `meta.json`: the time of its last entry. */
  lastWrittenAt:   string | null;
}

export type TicketArtifactListing =
  | { verdict: 'listed'; entries: readonly TicketArtifactListingEntry[] }
  | { verdict: 'held'; reading: UnusableTicketRecordReading };

/** A hook of one of the ticket's hook point lists, with the Delivers of the version that list is read from and where the ticket stands to it. */
export interface ListedHook {
  hookId:            HookId;
  hookPoint:         HookPointName;
  hookPointStanding: HookPointStanding;
  delivers:          readonly DeliversEntry[];
}

export interface TicketArtifactListingRequest {
  ticketNumber: TicketNumber;
  status:       TicketStatus;
  /** The hook point the ticket waits at; `null` between hook points. */
  hookPoint:    HookPointName | null;
  view:         TicketPipelineView;
  /** The hooks of the ticket's hook point lists, in run order; a hook point passed without waiting lists none. */
  hooks:        readonly ListedHook[];
}

const META_FILE_NAME = 'meta.json';

function groupOf(rowId: FlowRowKey): ArtifactListingGroup {
  switch (rowId) {
    case 'spec':
    case 'approve-the-spec':
    case 'plan':
    case 'approve-the-plan-and-test-criteria':
    case 'ticket':
    case 'approve-the-ticket':
      return 'ticket';
    case 'builder':
    case 'build-gates':
      return 'build';
    case 'review-gates':
    case 'reviewer':
    case 're-review':
      return 'review';
    case 'approve-the-code':
    case 'airlock-merge':
      return 'merge';
    case 'done-on-main':
      return 'after-the-merge';
  }
}

/** A hook's file is listed in the phase its hook point follows; the hook points of the Ticket phase list theirs there. */
function groupOfHookPoint(hookPoint: HookPointName): ArtifactListingGroup {
  switch (hookPoint) {
    case 'after-the-spec-or-ticket-step':
    case 'after-the-plan':
    case 'after-the-ticket':
      return 'ticket';
    case 'after-the-build':
      return 'build';
    case 'after-the-review':
      return 'review';
    case 'after-approve-the-code':
      return 'merge';
    case 'after-the-merge':
      return 'after-the-merge';
  }
}

/** A hook's file is at its step while the ticket waits at the hook's hook point, past it once passed, and before it ahead of it. */
function hookFileStandingOf(hookPointStanding: HookPointStanding): ArtifactStepStandingKind {
  switch (hookPointStanding) {
    case 'waiting-here': return 'at-its-step';
    case 'passed':       return 'past-its-step';
    case 'ahead':        return 'before-its-step';
  }
}

function versionEntriesOf(record: Readonly<TicketRecord>, fileName: string): ArtifactVersionEntry[] {
  return record.entries.filter((entry): entry is ArtifactVersionEntry => entry.entry === 'artifact-version' && DeliversMatchingUtil.namesAreOne(entry.fileName, fileName));
}

function signOffsOf(record: Readonly<TicketRecord>, fileName: string): SignOffEntry[] {
  return record.entries.filter((entry): entry is SignOffEntry => (
    entry.entry === 'sign-off' && entry.subject.kind === 'artifact' && DeliversMatchingUtil.namesAreOne(entry.subject.fileName, fileName)
  ));
}

/** Each delivered file once, letter case folded, under the spelling of its first version. */
function deliveredNamesOf(record: Readonly<TicketRecord>): string[] {
  const names: string[] = [];
  for (const entry of record.entries) {
    if (entry.entry === 'artifact-version' && !names.some((name) => DeliversMatchingUtil.namesAreOne(name, entry.fileName))) names.push(entry.fileName);
  }
  return names;
}

function isKeptByForge(versions: readonly ArtifactVersionEntry[], fileName: string): boolean {
  return KEPT_BY_FORGE_FILE_NAMES.some((keptName) => DeliversMatchingUtil.patternMatches(keptName, fileName)) || versions.at(-1)?.deliveredBy.kind === 'kept-by-forge';
}

/**
 * The row the pipeline gives the file, or, for a file no entry names any more, the row or hook its last version names; `null` for forge's
 * own and for a row the ticket's flow does not hold.
 */
function deliveringRowOf(view: Readonly<TicketPipelineView>, versions: readonly ArtifactVersionEntry[], fileName: string): FlowRowKey | HookId | null {
  const span = ArtifactStepUtil.spanOf(view, fileName);
  if (span !== null) return span.deliveringRowId === 'kept-by-forge' ? null : span.deliveringRowId;
  const lastDeliverer = versions.at(-1)?.deliveredBy;
  if (lastDeliverer === undefined || lastDeliverer.kind === 'kept-by-forge') return null;
  if (ArtifactStepUtil.rowIsAHook(lastDeliverer.rowId)) return lastDeliverer.rowId;
  const flowRows: readonly string[] = ArtifactStepUtil.flowRowsOf(view);
  return flowRows.includes(lastDeliverer.rowId) ? lastDeliverer.rowId as FlowRowKey : null;
}

/** Every delivered file and every Delivers entry of the ticket's route, each listed once, in the pipeline's order. */
export async function listTicketArtifacts(ticketArtifacts: TicketArtifacts, request: TicketArtifactListingRequest): Promise<TicketArtifactListing> {
  const reading = await ticketArtifacts.readTicketRecord(request.ticketNumber);
  if (reading.verdict !== 'read') return { verdict: 'held', reading };
  const { record } = reading;
  const { view } = request;
  const position = ArtifactStepUtil.positionOf(view, request.status, record, false, new Set(), request.hookPoint);
  const rows = ArtifactStepUtil.flowRowsOf(view);
  const positions = ArtifactStepUtil.positionsOf(view);
  const deliveredNames = deliveredNamesOf(record);
  const hookOf = (hookId: HookId): ListedHook | null => request.hooks.find((hook) => hook.hookId === hookId) ?? null;
  const deliversOf = (deliveringRowId: FlowRowKey | HookId): readonly DeliversEntry[] => (ArtifactStepUtil.rowIsAHook(deliveringRowId)
    ? hookOf(deliveringRowId)?.delivers ?? []
    : ArtifactStepUtil.deliversOfRow(view, deliveringRowId));
  const groupOfDeliverer = (deliveringRowId: FlowRowKey | HookId | null): ArtifactListingGroup => {
    if (deliveringRowId === null) return 'ticket';
    if (!ArtifactStepUtil.rowIsAHook(deliveringRowId)) return groupOf(deliveringRowId);
    const hook = hookOf(deliveringRowId);
    return hook === null ? 'ticket' : groupOfHookPoint(hook.hookPoint);
  };
  const stepStandingOf = (deliveringRowId: FlowRowKey | HookId | null, fileName: string): ArtifactStepStandingKind | null => {
    if (deliveringRowId === null) return null;
    if (!ArtifactStepUtil.rowIsAHook(deliveringRowId)) return ArtifactStepUtil.standingOf(view, position, record, fileName).standing;
    const hook = hookOf(deliveringRowId);
    return hook === null ? 'past-its-step' : hookFileStandingOf(hook.hookPointStanding);
  };

  const listedFiles: TicketArtifactListingEntry[] = [];
  for (const fileName of deliveredNames) {
    const versions = versionEntriesOf(record, fileName);
    const deliveringRowId = deliveringRowOf(view, versions, fileName);
    const current = ArtifactStepUtil.currentVersionOf(record, fileName);
    const checked = current === null ? null : await ticketArtifacts.readArtifact({ ticketNumber: request.ticketNumber, fileName });
    const standing: ArtifactListingStanding = current === null ? 'withdrawn' : checked?.verdict === 'damaged' ? 'damaged' : 'delivered';
    const rowDelivers = deliveringRowId === null ? [] : deliversOf(deliveringRowId);
    const entryIndex = DeliversMatchingUtil.entryIndexOfFile(rowDelivers, fileName);
    listedFiles.push({
      fileName,
      group:           groupOfDeliverer(deliveringRowId),
      deliveringRowId,
      deliversEntry:   entryIndex === null ? null : rowDelivers[entryIndex] ?? null,
      standing,
      currentVersion:  current,
      earlierVersions: versions.filter((version) => version !== current),
      signOffs:        signOffsOf(record, fileName),
      stepStanding:    stepStandingOf(deliveringRowId, fileName),
      keptByForge:     isKeptByForge(versions, fileName),
      lastWrittenAt:   null,
    });
  }

  const deliverers: (FlowRowKey | HookId)[] = [...rows, ...request.hooks.map((hook) => hook.hookId)];
  const notDeliveredYet: TicketArtifactListingEntry[] = deliverers.flatMap((deliveringRowId) => deliversOf(deliveringRowId).flatMap((entry) => {
    const matchedFile = deliveredNames.some((fileName) => DeliversMatchingUtil.patternMatches(entry.fileName, fileName));
    if (matchedFile) return [];
    return [{
      fileName:        entry.fileName,
      group:           groupOfDeliverer(deliveringRowId),
      deliveringRowId,
      deliversEntry:   entry,
      standing:        'not-delivered-yet' as const,
      currentVersion:  null,
      earlierVersions: [],
      signOffs:        [],
      stepStanding:    stepStandingOf(deliveringRowId, entry.fileName),
      keptByForge:     false,
      lastWrittenAt:   null,
    }];
  }));

  const meta: TicketArtifactListingEntry = {
    fileName:        META_FILE_NAME,
    group:           'ticket',
    deliveringRowId: null,
    deliversEntry:   null,
    standing:        'delivered',
    currentVersion:  null,
    earlierVersions: [],
    signOffs:        [],
    stepStanding:    null,
    keptByForge:     true,
    lastWrittenAt:   record.entries.at(-1)?.at ?? null,
  };

  const ownDocumentName = (view.ticketPhase.route === 'single-ticket' ? view.ticketPhase.ticket : view.ticketPhase.spec).delivers[0]?.fileName ?? null;
  const rowIndexOf = (entry: TicketArtifactListingEntry): number => {
    const { deliveringRowId } = entry;
    if (deliveringRowId === null) return -1;
    if (!ArtifactStepUtil.rowIsAHook(deliveringRowId)) return positions.indexOf(deliveringRowId);
    const hook = hookOf(deliveringRowId);
    return hook === null ? -1 : positions.indexOf(hook.hookPoint);
  };
  const byRow = [...listedFiles.filter((entry) => !entry.keptByForge), ...notDeliveredYet].sort((first, second) => rowIndexOf(first) - rowIndexOf(second));
  const isOwnDocument = (entry: TicketArtifactListingEntry): boolean => ownDocumentName !== null && DeliversMatchingUtil.namesAreOne(entry.fileName, ownDocumentName);
  return {
    verdict: 'listed',
    entries: [
      ...byRow.filter(isOwnDocument),
      meta,
      ...listedFiles.filter((entry) => entry.keptByForge),
      ...byRow.filter((entry) => !isOwnDocument(entry)),
    ],
  };
}
