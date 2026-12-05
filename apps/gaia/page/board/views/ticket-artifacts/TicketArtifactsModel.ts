/**
 * A ticket's artifacts as its page shows them, pure: the files in the pipeline's order grouped by phase, each with what it delivered, its
 * earlier versions, its sign-off and the action that opens it, a markdown file in the editor; the alerts over the list, for a file changed
 * outside forge or a ticket whose record holds it; a file of a hook that could not run as not delivered; and how a file is shown by its name.
 */
import type { BoardDeliversEntryDocument, BoardPipelineRecordDefinitionDocument, BoardStepKeyDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type {
  BoardArtifactDelivererDocument,
  BoardArtifactGroupDocument,
  BoardArtifactVersionDocument,
  BoardHeldTicketRecordDocument,
  BoardTicketArtifactDocument,
  GaiaTicketArtifactsDocument
} from '../../../@types/board/TicketArtifactsDocuments.ts';
import { BoardRouter, type BoardRoute }   from '../../../shared/BoardRouter.ts';
import { HookPointNameUtil }              from '../../utils/HookPointNameUtil.ts';
import { TimeUtil, type TimestampSlices } from '../../utils/TimeUtil.ts';

/** How many hex digits of a version's SHA-256 a view shows. */
export const SHOWN_VERSION_DIGITS = 4;

const MILLISECONDS_PER_DAY = 86_400_000;

const GROUP_TITLES: Readonly<Record<BoardArtifactGroupDocument, string>> = {
  'ticket':          'Ticket',
  'build':           'Build',
  'review':          'Review',
  'merge':           'Merge',
  'after-the-merge': 'After the merge',
};

const GROUP_ORDER: readonly BoardArtifactGroupDocument[] = ['ticket', 'build', 'review', 'merge', 'after-the-merge'];

/** Each step's name in the pipeline forge proposes, for a ticket read before its pipeline's definition is. */
const DEFAULT_STEP_NAMES: Readonly<Record<BoardStepKeyDocument, string>> = {
  'spec':                               'Spec',
  'approve-the-spec':                   'Approve the spec',
  'plan':                               'Plan',
  'approve-the-plan-and-test-criteria': 'Approve the plan and test criteria',
  'ticket':                             'Ticket',
  'approve-the-ticket':                 'Approve the ticket',
  'builder':                            'Builder',
  'build-gates':                        'Build gates',
  'review-gates':                       'Review gates',
  'reviewer':                           'Reviewer',
  're-review':                          'Re-review',
  'approve-the-code':                   'Approve the code',
  'airlock-merge':                      'Airlock merge',
};

const DONE_ON_MAIN_NAME = 'Done on main';

const NOT_DELIVERED_TEXT = 'Not delivered';

type StepNames = Readonly<Record<BoardStepKeyDocument, string>>;

/** The names a row's key reads as: each step's, and each hook's of the definition read. */
interface RowNames {
  readonly steps:                 StepNames;
  readonly definition:            BoardPipelineRecordDefinitionDocument | null;
  /** The files of a hook whose run could not run, by their Delivers names: they read "Not delivered", not "Not delivered yet". */
  readonly notDeliveredFileNames: readonly string[];
}

/** How a file is shown: a markdown document drawn by the page, HTML run in its own frame, or any other file as its text. */
export type ArtifactShowing = 'markdown' | 'html' | 'text';

/** What the Delivered column says: a version with who made it and when, or one line of words. */
export type DeliveredCell =
  | { readonly kind: 'version'; readonly lead: string; readonly versionDigits: string; readonly trail: string }
  | { readonly kind: 'words'; readonly text: string };

export type SignOffCell =
  | { readonly kind: 'signed-off'; readonly versionDigits: string; readonly trail: string }
  | { readonly kind: 'also-available' }
  | { readonly kind: 'damaged' }
  | { readonly kind: 'none' };

export interface ArtifactOpenAction {
  readonly label:          'Open' | 'Preview';
  readonly accessibleName: string;
  readonly route:          BoardRoute;
}

export interface EarlierVersionModel {
  readonly versionDigits: string;
  readonly text:          string;
  readonly route:         BoardRoute;
}

export interface ArtifactRowModel {
  readonly fileName:            string;
  /** A file not delivered yet reads in muted ink. */
  readonly isMuted:             boolean;
  readonly delivered:           DeliveredCell;
  readonly signOff:             SignOffCell;
  /** "2 earlier versions", `null` for a file with none. */
  readonly earlierVersionsText: string | null;
  /** Newest first. */
  readonly earlierVersions:     readonly EarlierVersionModel[];
  readonly open:                ArtifactOpenAction | null;
}

export interface ArtifactGroupModel {
  readonly group: BoardArtifactGroupDocument;
  readonly title: string;
  readonly rows:  readonly ArtifactRowModel[];
}

/** An alert over the list; `fileName`, when set, is shown in mono before the title's words. */
export interface ArtifactsAlertModel {
  readonly fileName:     string | null;
  readonly title:        string;
  readonly body:         string;
  readonly offersFolder: boolean;
}

export interface TicketArtifactsListModel {
  readonly alerts: readonly ArtifactsAlertModel[];
  /** Empty for a held ticket, whose files cannot be judged. */
  readonly groups: readonly ArtifactGroupModel[];
}

/** What a stamp is said against: the viewer's now and the board's slices of a stamp. */
export interface ArtifactStampSurroundings {
  readonly now:    Date;
  readonly slices: TimestampSlices;
}

/** The file a route opens, with the version it shows: the one the route names, else the current one. */
export interface OpenedArtifactModel {
  readonly fileName:      string;
  readonly showing:       ArtifactShowing;
  /** `null` for the current version. */
  readonly version:       string | null;
  readonly versionDigits: string;
  readonly line:          string;
}

function versionDigitsOf(version: string): string {
  return version.slice(0, SHOWN_VERSION_DIGITS);
}

function stepNamesOf(definition: BoardPipelineRecordDefinitionDocument | null): StepNames {
  if (definition === null) return DEFAULT_STEP_NAMES;
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  return {
    'spec':                               ticketPhase.spec.name,
    'approve-the-spec':                   ticketPhase.specApproval.name,
    'plan':                               ticketPhase.plan.name,
    'approve-the-plan-and-test-criteria': ticketPhase.planApproval.name,
    'ticket':                             ticketPhase.ticket.name,
    'approve-the-ticket':                 ticketPhase.ticketApproval.name,
    'builder':                            buildPhase.builder.name,
    'build-gates':                        buildPhase.buildGates.name,
    'review-gates':                       reviewPhase.reviewGates.name,
    'reviewer':                           reviewPhase.reviewer.name,
    're-review':                          reviewPhase.reReview.name,
    'approve-the-code':                   mergePhase.codeApproval.name,
    'airlock-merge':                      mergePhase.airlockMerge.name,
  };
}

function isStepKey(rowId: string): rowId is BoardStepKeyDocument {
  return Object.hasOwn(DEFAULT_STEP_NAMES, rowId);
}

function rowNamesOf(definition: BoardPipelineRecordDefinitionDocument | null, notDeliveredFileNames: readonly string[] = []): RowNames {
  return { steps: stepNamesOf(definition), definition, notDeliveredFileNames };
}

/** A row's name by its key; a row this page knows no name of, such as a hook of another version, by its key itself. */
function rowNameOf(rowId: string, rowNames: RowNames): string {
  if (rowId === 'done-on-main') return DONE_ON_MAIN_NAME;
  if (isStepKey(rowId)) return rowNames.steps[rowId];
  const hook = rowNames.definition === null ? null : HookPointNameUtil.hookOf(rowId, rowNames.definition);
  return hook?.name ?? rowId;
}

function delivererNameOf(deliverer: BoardArtifactDelivererDocument, rowNames: RowNames): string {
  return deliverer.kind === 'person' ? 'You' : rowNameOf(deliverer.rowId, rowNames);
}

/** "today 10:27", "yesterday 15:40", or the stamp's month and day before another day's clock. */
function whenTextOf(stamp: string, surroundings: ArtifactStampSurroundings): string {
  const { now, slices } = surroundings;
  const today = TimeUtil.calendarDateOf(now.getTime());
  const clock = stamp.slice(slices.clockSliceStart, slices.clockSliceEnd);
  if (TimeUtil.stampIsFromDay(stamp, today, slices)) return `today ${clock}`;
  if (TimeUtil.stampIsFromDay(stamp, TimeUtil.calendarDateOf(now.getTime() - MILLISECONDS_PER_DAY), slices)) return `yesterday ${clock}`;
  return TimeUtil.shortStampText(stamp, today, slices);
}

/** ", at least one, at most 5", ", any number", or nothing for "Exactly one". */
function expectationTextOf(entry: BoardDeliversEntryDocument | null): string {
  if (entry === null || entry.expects.kind === 'exactly-one') return '';
  const lead = entry.expects.kind === 'at-least-one' ? 'at least one' : 'any number';
  return entry.expects.atMost === null ? `, ${lead}` : `, ${lead}, at most ${String(entry.expects.atMost)}`;
}

function showingOf(fileName: string): ArtifactShowing {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.md')) return 'markdown';
  if (lowerName.endsWith('.html') || lowerName.endsWith('.htm')) return 'html';
  return 'text';
}

/** "Spec, yesterday 15:40": who made a version and when. */
function madeByTextOf(version: BoardArtifactVersionDocument, rowNames: RowNames, surroundings: ArtifactStampSurroundings): string {
  return `${delivererNameOf(version.deliveredBy, rowNames)}, ${whenTextOf(version.at, surroundings)}`;
}

function deliveredCellOf(artifact: BoardTicketArtifactDocument, rowNames: RowNames, surroundings: ArtifactStampSurroundings): DeliveredCell {
  const { currentVersion } = artifact;
  if (artifact.keptByForge) {
    const writtenAt = artifact.lastWrittenAt ?? currentVersion?.at ?? null;
    return { kind: 'words', text: writtenAt === null ? 'Kept by forge' : `Kept by forge, ${whenTextOf(writtenAt, surroundings)}` };
  }
  if (artifact.standing === 'not-delivered-yet' || currentVersion === null) {
    if (rowNames.notDeliveredFileNames.includes(artifact.deliversEntry?.fileName ?? artifact.fileName)) return { kind: 'words', text: NOT_DELIVERED_TEXT };
    const deliverer = artifact.deliveringRowId === null ? '' : ` · ${rowNameOf(artifact.deliveringRowId, rowNames)}`;
    return { kind: 'words', text: `Not delivered yet${deliverer}${expectationTextOf(artifact.deliversEntry)}` };
  }
  return {
    kind:          'version',
    lead:          artifact.standing === 'withdrawn' ? 'Withdrawn · version ' : 'Version ',
    versionDigits: versionDigitsOf(currentVersion.version),
    trail:         ` · ${madeByTextOf(currentVersion, rowNames, surroundings)}`,
  };
}

function signOffCellOf(artifact: BoardTicketArtifactDocument, surroundings: ArtifactStampSurroundings): SignOffCell {
  if (artifact.standing === 'damaged') return { kind: 'damaged' };
  const lastSignOff = artifact.signOffs.at(-1);
  if (lastSignOff !== undefined) {
    return { kind: 'signed-off', versionDigits: versionDigitsOf(lastSignOff.version), trail: ` · ${whenTextOf(lastSignOff.at, surroundings)}` };
  }
  const nothingSignsItOff = artifact.standing === 'delivered' && !artifact.keptByForge && artifact.stepStanding === 'past-its-step';
  return nothingSignsItOff ? { kind: 'also-available' } : { kind: 'none' };
}

function openActionOf(ticketId: string, artifact: BoardTicketArtifactDocument): ArtifactOpenAction | null {
  const shownVersion = artifact.currentVersion;
  if (shownVersion === null || artifact.standing === 'damaged' || artifact.standing === 'not-delivered-yet') return null;
  const showing = showingOf(artifact.fileName);
  const label = showing === 'html' ? 'Preview' : 'Open';
  const isWithdrawn = artifact.standing === 'withdrawn';
  // The editor opens a file at its current version, so a withdrawn file's last version is read on its own page.
  const route = showing === 'markdown' && !isWithdrawn
    ? BoardRouter.artifactEditorRouteOf(ticketId, artifact.fileName)
    : BoardRouter.artifactsRouteOf(ticketId, { fileName: artifact.fileName, version: isWithdrawn ? shownVersion.version : null });
  return { label, accessibleName: `${label} ${artifact.fileName}`, route };
}

function earlierVersionsOf(ticketId: string, artifact: BoardTicketArtifactDocument, rowNames: RowNames, surroundings: ArtifactStampSurroundings): EarlierVersionModel[] {
  return [...artifact.earlierVersions].reverse().map((version) => ({
    versionDigits: versionDigitsOf(version.version),
    text:          madeByTextOf(version, rowNames, surroundings),
    route:         BoardRouter.artifactsRouteOf(ticketId, { fileName: artifact.fileName, version: version.version }),
  }));
}

function earlierVersionsTextOf(count: number): string | null {
  if (count === 0) return null;
  return count === 1 ? '1 earlier version' : `${String(count)} earlier versions`;
}

function rowOf(ticketId: string, artifact: BoardTicketArtifactDocument, rowNames: RowNames, surroundings: ArtifactStampSurroundings): ArtifactRowModel {
  return {
    fileName:            artifact.fileName,
    isMuted:             artifact.standing === 'not-delivered-yet',
    delivered:           deliveredCellOf(artifact, rowNames, surroundings),
    signOff:             signOffCellOf(artifact, surroundings),
    earlierVersionsText: earlierVersionsTextOf(artifact.earlierVersions.length),
    earlierVersions:     earlierVersionsOf(ticketId, artifact, rowNames, surroundings),
    open:                openActionOf(ticketId, artifact),
  };
}

/** The phases in the pipeline's order, each keeping the order the forge lists its files in; a phase that holds nothing has no group. */
function groupsOf(
  ticketId: string,
  artifacts: readonly BoardTicketArtifactDocument[],
  rowNames: RowNames,
  surroundings: ArtifactStampSurroundings
): ArtifactGroupModel[] {
  return GROUP_ORDER
    .map((group) => ({
      group,
      title: GROUP_TITLES[group],
      rows:  artifacts.filter((artifact) => artifact.group === group).map((artifact) => rowOf(ticketId, artifact, rowNames, surroundings)),
    }))
    .filter((group) => group.rows.length > 0);
}

const UNDO_SENTENCE = 'Undo the change in the ticket\'s folder and forge uses it again.';

function damagedFileAlertOf(artifact: BoardTicketArtifactDocument, offersFolder: boolean): ArtifactsAlertModel {
  const after = artifact.currentVersion === null ? '' : ` after version ${versionDigitsOf(artifact.currentVersion.version)}`;
  return {
    fileName: artifact.fileName,
    title:    'no longer matches its record',
    body:     `Its content was changed outside forge${after}. Forge will not use the file and does not take the change as an edit. ${UNDO_SENTENCE}`,
    offersFolder,
  };
}

function heldAlertOf(record: BoardHeldTicketRecordDocument, offersFolder: boolean): ArtifactsAlertModel {
  switch (record.verdict) {
    case 'damaged':
      return {
        fileName: 'meta.json',
        title:    'no longer matches its record',
        body:     `${record.reason} No run of this ticket starts until the change is undone. ${UNDO_SENTENCE}`,
        offersFolder,
      };
    case 'older-format':
      return {
        fileName:     null,
        title:        'The ticket\'s record is in an older format',
        body:         `Its record is of format ${String(record.formatVersion)}, which this forge does not read. No run of this ticket starts.`,
        offersFolder: false,
      };
    case 'unreachable':
      return {
        fileName:     null,
        title:        'The ticket\'s storage cannot be reached',
        body:         `${record.reason} No run of this ticket starts until the storage can be reached again.`,
        offersFolder: false,
      };
    default:
      return {
        fileName:     null,
        title:        'The ticket\'s storage holds no record of it',
        body:         'No run of this ticket starts until its record is there again.',
        offersFolder: false,
      };
  }
}

function listModelOf(
  document: GaiaTicketArtifactsDocument,
  definition: BoardPipelineRecordDefinitionDocument | null,
  surroundings: ArtifactStampSurroundings,
  notDeliveredFileNames: readonly string[] = []
): TicketArtifactsListModel {
  const offersFolder = document.folder !== null;
  if (document.listing.verdict === 'held') return { alerts: [heldAlertOf(document.listing.record, offersFolder)], groups: [] };
  const { artifacts } = document.listing;
  return {
    alerts: artifacts.filter((artifact) => artifact.standing === 'damaged').map((artifact) => damagedFileAlertOf(artifact, offersFolder)),
    groups: groupsOf(document.ticketId, artifacts, rowNamesOf(definition, notDeliveredFileNames), surroundings),
  };
}

/** `null` for a file the list does not name, or a version it does not hold. */
function openedArtifactOf(
  document: GaiaTicketArtifactsDocument,
  fileName: string,
  version: string | null,
  definition: BoardPipelineRecordDefinitionDocument | null,
  surroundings: ArtifactStampSurroundings
): OpenedArtifactModel | null {
  if (document.listing.verdict !== 'listed') return null;
  const artifact = document.listing.artifacts.find((candidate) => candidate.fileName === fileName);
  if (artifact === undefined) return null;
  const versions = [...artifact.earlierVersions, ...(artifact.currentVersion === null ? [] : [artifact.currentVersion])];
  const shown = version === null ? artifact.currentVersion : versions.find((candidate) => candidate.version === version) ?? null;
  if (shown === null) return null;
  return {
    fileName,
    showing:       showingOf(fileName),
    version:       version === null ? null : shown.version,
    versionDigits: versionDigitsOf(shown.version),
    line:          `${openedVersionLeadOf(artifact, shown)} · ${madeByTextOf(shown, rowNamesOf(definition), surroundings)}`,
  };
}

/** A withdrawn file's last version is its own, not an earlier one: no later version exists. */
function openedVersionLeadOf(artifact: BoardTicketArtifactDocument, shown: BoardArtifactVersionDocument): string {
  if (shown !== artifact.currentVersion) return 'An earlier version';
  return artifact.standing === 'withdrawn' ? 'Withdrawn · the last version' : 'The current version';
}

function rowNameIn(rowId: string, definition: BoardPipelineRecordDefinitionDocument | null): string {
  return rowNameOf(rowId, rowNamesOf(definition));
}

export const TicketArtifactsModel = Object.freeze({
  listModelOf,
  openedArtifactOf,
  showingOf,
  whenTextOf,
  rowNameIn,
});
