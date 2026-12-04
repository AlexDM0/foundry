/**
 * A ticket's list of artifacts, joined from what the pipeline it runs on will deliver, what its record holds and what the storage's checks
 * find: the ticket's own document first, then the files forge keeps, then the rest by row, a file withdrawn or delivered earlier kept.
 */
import type { HookPointName }                                         from '../../domain/tracker-model/@types/HookPoint.ts';
import type { DeliversEntry }                                         from '../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketStatus }                                          from '../../domain/tracker-model/@types/Ticket.ts';
import type { ArtifactStepStandingKind, UnusableTicketRecordReading } from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type {
  ArtifactVersionEntry,
  SignOffEntry,
  TicketNumber,
  TicketRecord
} from '../../domain/tracker-model/@types/TicketRecord.ts';
import { KEPT_BY_FORGE_FILE_NAMES }                                   from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { ArtifactStepUtil, type FlowRowKey, type TicketPipelineView } from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil }                                       from '../../domain/tracker-model/utils/DeliversMatchingUtil.ts';
import type { TicketArtifacts }                                       from './TicketArtifacts.ts';

export type ArtifactListingGroup = 'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';

export type ArtifactListingStanding = 'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';

export interface TicketArtifactListingEntry {
  /** The file's name, or a Delivers entry with `*` while no file matched it. */
  fileName:        string;
  group:           ArtifactListingGroup;
  /** The row whose entry matched; `null` for a file forge keeps. */
  deliveringRowId: FlowRowKey | null;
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

export interface TicketArtifactListingRequest {
  ticketNumber: TicketNumber;
  status:       TicketStatus;
  /** The hook point the ticket waits at; `null` between hook points. */
  hookPoint:    HookPointName | null;
  view:         TicketPipelineView;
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

/** The row the pipeline gives the file, or, for a file no entry names any more, the row its last version names; `null` for forge's own. */
function deliveringRowOf(view: Readonly<TicketPipelineView>, versions: readonly ArtifactVersionEntry[], fileName: string): FlowRowKey | null {
  const span = ArtifactStepUtil.spanOf(view, fileName);
  if (span !== null) return span.deliveringRowId === 'kept-by-forge' ? null : span.deliveringRowId;
  const lastDeliverer = versions.at(-1)?.deliveredBy;
  if (lastDeliverer === undefined || lastDeliverer.kind === 'kept-by-forge') return null;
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
  const deliveredNames = deliveredNamesOf(record);

  const listedFiles: TicketArtifactListingEntry[] = [];
  for (const fileName of deliveredNames) {
    const versions = versionEntriesOf(record, fileName);
    const deliveringRowId = deliveringRowOf(view, versions, fileName);
    const current = ArtifactStepUtil.currentVersionOf(record, fileName);
    const checked = current === null ? null : await ticketArtifacts.readArtifact({ ticketNumber: request.ticketNumber, fileName });
    const standing: ArtifactListingStanding = current === null ? 'withdrawn' : checked?.verdict === 'damaged' ? 'damaged' : 'delivered';
    const rowDelivers = deliveringRowId === null ? [] : ArtifactStepUtil.deliversOfRow(view, deliveringRowId);
    const entryIndex = DeliversMatchingUtil.entryIndexOfFile(rowDelivers, fileName);
    listedFiles.push({
      fileName,
      group:           deliveringRowId === null ? 'ticket' : groupOf(deliveringRowId),
      deliveringRowId,
      deliversEntry:   entryIndex === null ? null : rowDelivers[entryIndex] ?? null,
      standing,
      currentVersion:  current,
      earlierVersions: versions.filter((version) => version !== current),
      signOffs:        signOffsOf(record, fileName),
      stepStanding:    deliveringRowId === null ? null : ArtifactStepUtil.standingOf(view, position, record, fileName).standing,
      keptByForge:     isKeptByForge(versions, fileName),
      lastWrittenAt:   null,
    });
  }

  const notDeliveredYet: TicketArtifactListingEntry[] = rows.flatMap((rowId) => ArtifactStepUtil.deliversOfRow(view, rowId).flatMap((entry) => {
    const matchedFile = deliveredNames.some((fileName) => DeliversMatchingUtil.patternMatches(entry.fileName, fileName));
    if (matchedFile) return [];
    return [{
      fileName:        entry.fileName,
      group:           groupOf(rowId),
      deliveringRowId: rowId,
      deliversEntry:   entry,
      standing:        'not-delivered-yet' as const,
      currentVersion:  null,
      earlierVersions: [],
      signOffs:        [],
      stepStanding:    ArtifactStepUtil.standingOf(view, position, record, entry.fileName).standing,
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
  const rowIndexOf = (entry: TicketArtifactListingEntry): number => (entry.deliveringRowId === null ? -1 : rows.indexOf(entry.deliveringRowId));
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
