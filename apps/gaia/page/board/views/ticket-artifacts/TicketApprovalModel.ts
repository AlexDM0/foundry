/**
 * A ticket at an approval, or at a hook done by User, as its page shows it, pure: the head's ask, "You must sign off" with each file's state,
 * a pattern's files folded, a withdrawn file kept but not counted, "Also available", what the files were made from, the files' history, and
 * what "Sign off all" and the findings send; every list and name from the pipeline the ticket runs on, not a version applied after it.
 */
import type { BoardTicketSignOffDocument } from '../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardApprovalListsDocument,
  BoardHookPointNameDocument,
  BoardPipelinePhasesDocument,
  BoardShowMeDocument,
  BoardSignOffHookEntryDocument
} from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardApprovalFileDocument, BoardTicketApprovalDocument }                                 from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardArtifactVersionDocument, BoardTicketArtifactDocument, BoardTicketPipelineDocument } from '../../../@types/board/TicketArtifactsDocuments.ts';
import { BoardRouter, type BoardRoute }                                                                from '../../../shared/BoardRouter.ts';
import { ElapsedTimeUtil }                                                                             from '../../utils/ElapsedTimeUtil.ts';
import { HookPointNameUtil }                                                                           from '../../utils/HookPointNameUtil.ts';
import { TimeUtil }                                                                                    from '../../utils/TimeUtil.ts';
import {
  SHOWN_VERSION_DIGITS,
  TicketArtifactsModel,
  type ArtifactShowing,
  type ArtifactStampSurroundings
} from './TicketArtifactsModel.ts';
import { TicketPipelineUtil } from './utils/TicketPipelineUtil.ts';

/** How many hex digits of a commit the code's row shows. */
const SHOWN_COMMIT_DIGITS = 6;

/** The key of the code's row among the files. */
export const THE_CODE_KEY = 'the-code';

/** The approval whose page is the code's own. */
export const APPROVE_THE_CODE = 'approve-the-code';

export interface ApprovalWordPart {
  readonly kind: 'text' | 'mono';
  readonly text: string;
}

/** What changed since the version signed off, read from both versions' bytes. */
export interface ApprovalChangesModel {
  readonly signedVersion:  string;
  readonly currentVersion: string;
  readonly signedDigits:   string;
}

export interface ApprovalFileRowModel {
  /** The file's name, or `the-code`. */
  readonly key:              string;
  /** `null` for the code. */
  readonly fileName:         string | null;
  readonly title:            string;
  /** A filled check once signed off, an open ring while it waits, none for a file only shown or withdrawn. */
  readonly mark:             'signed-off' | 'open' | 'none';
  readonly isWithdrawn:      boolean;
  /** "Version 7d02 · delivered by Test criteria, today 10:27"; `null` for a file signed off at its version. */
  readonly versionLine:      readonly ApprovalWordPart[] | null;
  /** "Signed off by you at 4f1c · today 10:25", or "Signed off at 51ab · changed since". */
  readonly signedLine:       readonly ApprovalWordPart[] | null;
  readonly changes:          ApprovalChangesModel | null;
  readonly withdrawnLine:    readonly ApprovalWordPart[] | null;
  /** How the file unfolds, at `previewVersion`; `null` for the code, which has no preview. */
  readonly showing:          ArtifactShowing | null;
  readonly previewVersion:   string | null;
  readonly open:             BoardRoute | null;
  readonly signOff:          BoardTicketSignOffDocument | null;
  /** The file's version changed while the screen stood open: it is not signed off until User looked at the new one. */
  readonly changedWhileOpen: boolean;
}

export type ApprovalEntryModel =
  | { readonly kind: 'file'; readonly row: ApprovalFileRowModel }
  | { readonly kind: 'pattern'; readonly pattern: string; readonly countText: string; readonly rows: readonly ApprovalFileRowModel[] };

export interface ApprovalHistoryEntryModel {
  readonly key:      string;
  readonly title:    readonly ApprovalWordPart[];
  readonly line:     readonly ApprovalWordPart[];
  readonly whenText: string;
}

export interface ApprovalFindingsModel {
  readonly label:    string;
  /** The file whose maker gets the findings. */
  readonly fileName: string;
}

export interface ApprovalPageModel {
  readonly approvalName:     string;
  readonly phaseName:        string;
  /** "Waiting on you · 2h 0m", or "Going on to Build" once every file is signed off. */
  readonly tagText:          string;
  readonly everyFileSigned:  boolean;
  readonly signedCountText:  string;
  readonly mustSignOff:      readonly ApprovalEntryModel[];
  readonly alsoAvailable:    readonly ApprovalEntryModel[];
  /** "Made from: ticket version 9a20 · main at 3e1b77"; `null` where no file to sign off was made by a run. */
  readonly madeFrom:         readonly ApprovalWordPart[] | null;
  readonly history:          readonly ApprovalHistoryEntryModel[];
  /** Every file still open at the version shown, but one that changed while the screen stood open; `null` when none is left. */
  readonly signOffAll:       readonly BoardTicketSignOffDocument[] | null;
  /** Why "Sign off all" has nothing to send: every file is signed off, or each file still open changed while the screen stood open. */
  readonly signOffAllReason: string | null;
  readonly findings:         ApprovalFindingsModel | null;
  readonly showMe:           BoardShowMeDocument;
}

/** What the page reads beside the approval: the ticket's files, the pipeline it runs on, the clock and the versions first shown. */
export interface ApprovalSurroundings extends ArtifactStampSurroundings {
  readonly ticketId:      string;
  readonly artifacts:     readonly BoardTicketArtifactDocument[];
  readonly pipeline:      BoardTicketPipelineDocument | null;
  /** The ticket's hook point, which names the phase of a hook done by User. */
  readonly hookPoint:     BoardHookPointNameDocument | null;
  readonly shownVersions: Readonly<Record<string, string>>;
}

const FINDINGS_RECEIVERS: Readonly<Record<string, string>> = {
  spec:   'Send findings to the spec writer',
  plan:   'Send findings to the planner',
  ticket: 'Send findings to the ticket writer',
};

const EVERY_FILE_SIGNED_REASON = 'Every file is signed off';

const EACH_OPEN_FILE_CHANGED_REASON = 'Each file still open changed: look at it and sign it off by itself';

const TICKET_PHASE_APPROVALS = ['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-ticket'] as const;

type TicketPhaseApproval = typeof TICKET_PHASE_APPROVALS[number];

function isTicketPhaseApproval(rowId: string): rowId is TicketPhaseApproval {
  return (TICKET_PHASE_APPROVALS as readonly string[]).includes(rowId);
}

function text(value: string): ApprovalWordPart {
  return { kind: 'text', text: value };
}

function mono(value: string): ApprovalWordPart {
  return { kind: 'mono', text: value };
}

function digitsOf(version: string): string {
  return version.slice(0, SHOWN_VERSION_DIGITS);
}

function capitalized(words: string): string {
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

function listsOfStep(rowId: TicketPhaseApproval, phases: BoardPipelinePhasesDocument): BoardApprovalListsDocument<BoardSignOffHookEntryDocument> {
  if (rowId === 'approve-the-spec') return phases.ticketPhase.specApproval;
  return rowId === 'approve-the-plan-and-test-criteria' ? phases.ticketPhase.planApproval : phases.ticketPhase.ticketApproval;
}

/** The approval's lists as the ticket's own pipeline holds them; `null` before it is read, or where it names no such row. */
function listsOf(approvalRowId: string, pipeline: BoardTicketPipelineDocument | null): BoardApprovalListsDocument<BoardSignOffHookEntryDocument> | null {
  if (pipeline === null) return null;
  if (isTicketPhaseApproval(approvalRowId)) return listsOfStep(approvalRowId, pipeline);
  if (approvalRowId === APPROVE_THE_CODE) return pipeline.mergePhase.codeApproval;
  const hook = TicketPipelineUtil.hookOf(approvalRowId, pipeline);
  return hook?.workDoneBy === 'you' ? hook : null;
}

/** Where a ticket goes once a hook done by User at this hook point lets it pass. */
function afterHookPointOf(hookPoint: BoardHookPointNameDocument, phases: BoardPipelinePhasesDocument): string | null {
  const { ticketPhase, reviewPhase, mergePhase } = phases;
  switch (hookPoint) {
    case 'after-the-spec-or-ticket-step':
      if (ticketPhase.route === 'single-ticket') return ticketPhase.ticketApproval.enabled ? ticketPhase.ticketApproval.name : 'Build';
      return ticketPhase.specApproval.enabled ? ticketPhase.specApproval.name : ticketPhase.plan.name;
    case 'after-the-plan':
      return ticketPhase.planApproval.enabled ? ticketPhase.planApproval.name : 'Build';
    case 'after-the-ticket':
      return 'Build';
    case 'after-the-build':
      return reviewPhase.enabled ? 'Review' : 'Merge';
    case 'after-the-review':
      return 'Merge';
    case 'after-approve-the-code':
      return mergePhase.airlockMerge.name;
    default:
      return null;
  }
}

function nextStopOf(approvalRowId: string, hookPoint: BoardHookPointNameDocument | null, pipeline: BoardTicketPipelineDocument | null): string | null {
  if (approvalRowId === 'approve-the-spec') return pipeline?.ticketPhase.plan.name ?? 'Plan';
  if (isTicketPhaseApproval(approvalRowId)) return 'Build';
  return hookPoint === null || pipeline === null ? null : afterHookPointOf(hookPoint, pipeline);
}

function phaseNameOf(approvalRowId: string, hookPoint: BoardHookPointNameDocument | null): string {
  if (isTicketPhaseApproval(approvalRowId) || hookPoint === null) return 'Ticket phase';
  return HookPointNameUtil.phaseNameOf(hookPoint);
}

function artifactOf(fileName: string, surroundings: ApprovalSurroundings): BoardTicketArtifactDocument | null {
  return surroundings.artifacts.find((artifact) => artifact.fileName === fileName) ?? null;
}

function versionsOf(artifact: BoardTicketArtifactDocument): BoardArtifactVersionDocument[] {
  return [...artifact.earlierVersions, ...(artifact.currentVersion === null ? [] : [artifact.currentVersion])];
}

function madeByWordsOf(version: BoardArtifactVersionDocument, surroundings: ApprovalSurroundings): string {
  const when = TicketArtifactsModel.whenTextOf(version.at, surroundings);
  const { deliveredBy } = version;
  if (deliveredBy.kind === 'person' || deliveredBy.kind === 'edit-session') return `edited by you, ${when}`;
  return `delivered by ${TicketArtifactsModel.rowNameIn(deliveredBy.rowId, surroundings.pipeline)}, ${when}`;
}

function versionLineOf(artifact: BoardTicketArtifactDocument | null, version: string, surroundings: ApprovalSurroundings): ApprovalWordPart[] {
  const listed = artifact === null ? undefined : versionsOf(artifact).find((candidate) => candidate.version === version);
  return [text('Version '), mono(digitsOf(version)), ...(listed === undefined ? [] : [text(` · ${madeByWordsOf(listed, surroundings)}`)])];
}

function signOffStampOf(artifact: BoardTicketArtifactDocument | null, version: string, approvalRowId: string): string | null {
  const signOffs = artifact?.signOffs.filter((signOff) => signOff.version === version) ?? [];
  return (signOffs.findLast((signOff) => signOff.approvalRowId === approvalRowId) ?? signOffs.at(-1))?.at ?? null;
}

function signedLineOf(
  file: BoardApprovalFileDocument,
  artifact: BoardTicketArtifactDocument | null,
  approvalRowId: string,
  surroundings: ApprovalSurroundings,
): ApprovalWordPart[] | null {
  if (file.signedVersion === null) return null;
  if (file.standing !== 'signed-off') return [text('Signed off at '), mono(digitsOf(file.signedVersion)), text(' · changed since')];
  const stamp = signOffStampOf(artifact, file.signedVersion, approvalRowId);
  const when = stamp === null ? '' : ` · ${TicketArtifactsModel.whenTextOf(stamp, surroundings)}`;
  return [text('Signed off by you at '), mono(digitsOf(file.signedVersion)), text(when)];
}

function codeRowOf(file: BoardApprovalFileDocument): ApprovalFileRowModel {
  const isSigned = file.standing === 'signed-off';
  return {
    key:              THE_CODE_KEY,
    fileName:         null,
    title:            'The code of the ticket',
    mark:             isSigned ? 'signed-off' : 'open',
    isWithdrawn:      false,
    versionLine:      [text('At '), mono(file.currentVersion.slice(0, SHOWN_COMMIT_DIGITS))],
    signedLine:       file.signedVersion === null || isSigned ? null : [text('Signed off at '), mono(file.signedVersion.slice(0, SHOWN_COMMIT_DIGITS)), text(' · changed since')],
    changes:          null,
    withdrawnLine:    null,
    showing:          null,
    previewVersion:   null,
    open:             null,
    signOff:          isSigned ? null : { file: null, version: file.currentVersion },
    changedWhileOpen: false,
  };
}

function fileRowOf(file: BoardApprovalFileDocument, fileName: string, approvalRowId: string, surroundings: ApprovalSurroundings): ApprovalFileRowModel {
  const artifact = artifactOf(fileName, surroundings);
  const isSigned = file.standing === 'signed-off';
  const showing = TicketArtifactsModel.showingOf(fileName);
  const shownFirst = surroundings.shownVersions[fileName];
  return {
    key:         fileName,
    fileName,
    title:       fileName,
    mark:        isSigned ? 'signed-off' : 'open',
    isWithdrawn: false,
    versionLine: isSigned ? null : versionLineOf(artifact, file.currentVersion, surroundings),
    signedLine:  signedLineOf(file, artifact, approvalRowId, surroundings),
    changes:     file.standing === 'asked-again' && file.signedVersion !== null
      ? { signedVersion: file.signedVersion, currentVersion: file.currentVersion, signedDigits: digitsOf(file.signedVersion) }
      : null,
    withdrawnLine:    null,
    showing,
    previewVersion:   file.currentVersion,
    open:             showing === 'markdown' ? BoardRouter.artifactEditorRouteOf(surroundings.ticketId, fileName) : null,
    signOff:          isSigned ? null : { file: fileName, version: file.currentVersion },
    changedWhileOpen: !isSigned && shownFirst !== undefined && shownFirst !== file.currentVersion,
  };
}

/** The earliest delivery by the same row after the withdrawn file's last version, an edit by User aside: the one that no longer holds it. */
function withdrawingStampOf(artifact: BoardTicketArtifactDocument, surroundings: ApprovalSurroundings): string | null {
  const { currentVersion } = artifact;
  if (currentVersion === null) return null;
  const lastAt = TimeUtil.epochMillisecondsOf(currentVersion.at) ?? 0;
  const deliverer = currentVersion.deliveredBy.rowId;
  const isLaterDelivery = (version: BoardArtifactVersionDocument): boolean => (version.deliveredBy.kind === 'agent' || version.deliveredBy.kind === 'script')
    && version.deliveredBy.rowId === deliverer && (TimeUtil.epochMillisecondsOf(version.at) ?? 0) > lastAt;
  const later = surroundings.artifacts
    .filter((candidate) => candidate.fileName !== artifact.fileName)
    .flatMap(versionsOf)
    .filter(isLaterDelivery)
    .sort((a, b) => (TimeUtil.epochMillisecondsOf(a.at) ?? 0) - (TimeUtil.epochMillisecondsOf(b.at) ?? 0));
  return later[0]?.at ?? null;
}

function delivererNameOf(artifact: BoardTicketArtifactDocument, surroundings: ApprovalSurroundings): string {
  const delivererId = artifact.deliveringRowId ?? artifact.deliveringHookId;
  return delivererId === null ? 'Forge' : TicketArtifactsModel.rowNameIn(delivererId, surroundings.pipeline);
}

function withdrawnRowOf(artifact: BoardTicketArtifactDocument, surroundings: ApprovalSurroundings): ApprovalFileRowModel {
  const lastVersion = artifact.currentVersion?.version ?? '';
  const name = delivererNameOf(artifact, surroundings);
  const stamp = withdrawingStampOf(artifact, surroundings);
  const lead = stamp === null ? `A later delivery of ${name}` : `${name}'s delivery of ${TicketArtifactsModel.whenTextOf(stamp, surroundings)}`;
  return {
    key:              artifact.fileName,
    fileName:         artifact.fileName,
    title:            artifact.fileName,
    mark:             'none',
    isWithdrawn:      true,
    versionLine:      null,
    signedLine:       null,
    changes:          null,
    withdrawnLine:    [text(`${lead} no longer holds it · version `), mono(digitsOf(lastVersion)), text(' stays readable')],
    showing:          TicketArtifactsModel.showingOf(artifact.fileName),
    previewVersion:   lastVersion,
    open:             null,
    signOff:          null,
    changedWhileOpen: false,
  };
}

function alsoAvailableRowOf(artifact: BoardTicketArtifactDocument, surroundings: ApprovalSurroundings): ApprovalFileRowModel | null {
  const { currentVersion } = artifact;
  if (currentVersion === null || artifact.standing !== 'delivered') return null;
  const showing = TicketArtifactsModel.showingOf(artifact.fileName);
  return {
    key:              artifact.fileName,
    fileName:         artifact.fileName,
    title:            artifact.fileName,
    mark:             'none',
    isWithdrawn:      false,
    versionLine:      versionLineOf(artifact, currentVersion.version, surroundings),
    signedLine:       null,
    changes:          null,
    withdrawnLine:    null,
    showing,
    previewVersion:   currentVersion.version,
    open:             showing === 'markdown' ? BoardRouter.artifactEditorRouteOf(surroundings.ticketId, artifact.fileName) : null,
    signOff:          null,
    changedWhileOpen: false,
  };
}

function patternOf(fileName: string | null, surroundings: ApprovalSurroundings): string | null {
  if (fileName === null) return null;
  const entryName = artifactOf(fileName, surroundings)?.deliversEntry?.fileName ?? null;
  return entryName !== null && entryName.includes('*') ? entryName : null;
}

function countTextOf(rows: readonly ApprovalFileRowModel[]): string {
  const withdrawnCount = rows.filter((row) => row.isWithdrawn).length;
  const kept = rows.length - withdrawnCount;
  const files = kept === 1 ? '1 file' : `${String(kept)} files`;
  return withdrawnCount === 0 ? files : `${files} · ${String(withdrawnCount)} withdrawn`;
}

/** The rows in their order, the files of one `*` entry folded under it at the place of the first. */
function entriesOf(rows: readonly ApprovalFileRowModel[], surroundings: ApprovalSurroundings): ApprovalEntryModel[] {
  const entries: ApprovalEntryModel[] = [];
  const folded = new Set<string>();
  for (const row of rows) {
    const pattern = patternOf(row.fileName, surroundings);
    if (pattern === null) {
      entries.push({ kind: 'file', row });
      continue;
    }
    if (folded.has(pattern)) continue;
    folded.add(pattern);
    const foldedRows = rows.filter((candidate) => patternOf(candidate.fileName, surroundings) === pattern);
    entries.push({
      kind: 'pattern', pattern, countText: countTextOf(foldedRows), rows: foldedRows
    });
  }
  return entries;
}

function deliveredEntryNamesOf(entries: readonly BoardSignOffHookEntryDocument[]): string[] {
  return entries.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : []));
}

function matchesEntry(artifact: BoardTicketArtifactDocument, entryNames: readonly string[]): boolean {
  return entryNames.includes(artifact.fileName) || (artifact.deliversEntry !== null && entryNames.includes(artifact.deliversEntry.fileName));
}

type ApprovalLists = BoardApprovalListsDocument<BoardSignOffHookEntryDocument>;

function mustSignOffRowsOf(approval: BoardTicketApprovalDocument, lists: ApprovalLists | null, surroundings: ApprovalSurroundings): ApprovalFileRowModel[] {
  const rows = approval.files.map((file) => (file.subject.kind === 'code' ? codeRowOf(file) : fileRowOf(file, file.subject.fileName, approval.approvalRowId, surroundings)));
  const listedNames = new Set(rows.map((row) => row.key));
  const entryNames = [...deliveredEntryNamesOf(lists?.mustSignOff ?? []), ...rows.flatMap((row) => patternOf(row.fileName, surroundings) ?? [])];
  const withdrawn = surroundings.artifacts
    .filter((artifact) => artifact.standing === 'withdrawn' && !listedNames.has(artifact.fileName) && matchesEntry(artifact, entryNames))
    .map((artifact) => withdrawnRowOf(artifact, surroundings));
  return [...rows, ...withdrawn];
}

function alsoAvailableRowsOf(lists: ApprovalLists | null, mustKeys: ReadonlySet<string>, surroundings: ApprovalSurroundings): ApprovalFileRowModel[] {
  const entryNames = deliveredEntryNamesOf(lists?.alsoSee ?? []);
  return surroundings.artifacts
    .filter((artifact) => !artifact.keptByForge && !mustKeys.has(artifact.fileName) && matchesEntry(artifact, entryNames))
    .flatMap((artifact) => alsoAvailableRowOf(artifact, surroundings) ?? []);
}

/** A history entry with the stamp it is ordered by. */
export interface StampedHistoryEntry {
  readonly at:    string;
  readonly entry: Omit<ApprovalHistoryEntryModel, 'whenText'>;
}

function versionEntriesOf(artifact: BoardTicketArtifactDocument, surroundings: ApprovalSurroundings): StampedHistoryEntry[] {
  const versions = versionsOf(artifact);
  return versions.slice(1).map((version, index) => {
    const earlier = versions.slice(0, index + 1).map((candidate) => candidate.version);
    const { deliveredBy } = version;
    const key = `version:${artifact.fileName}:${version.version}`;
    if (deliveredBy.kind === 'person' || deliveredBy.kind === 'edit-session') {
      return { at: version.at, entry: { key, title: [text('You edited '), mono(artifact.fileName)], line: [text('New version '), mono(digitsOf(version.version))] } };
    }
    const askedAgain = artifact.signOffs.some((signOff) => earlier.includes(signOff.version));
    return {
      at:    version.at,
      entry: {
        key,
        title: [text(`${TicketArtifactsModel.rowNameIn(deliveredBy.rowId, surroundings.pipeline)} ran again`)],
        line:  [text('New version '), mono(digitsOf(version.version)), text(' of '), mono(artifact.fileName), text(askedAgain ? '; asked again' : '')],
      },
    };
  });
}

function signOffEntriesOf(artifact: BoardTicketArtifactDocument, approvalRowId: string, surroundings: ApprovalSurroundings): StampedHistoryEntry[] {
  return artifact.signOffs.map((signOff) => ({
    at:    signOff.at,
    entry: {
      key:   `sign-off:${artifact.fileName}:${signOff.version}:${signOff.at}`,
      title: [text('You signed off '), mono(artifact.fileName)],
      line:  [
        text('At version '),
        mono(digitsOf(signOff.version)),
        ...(signOff.approvalRowId === approvalRowId ? [] : [text(` · ${TicketArtifactsModel.rowNameIn(signOff.approvalRowId, surroundings.pipeline)}`)]),
      ],
    },
  }));
}

function withdrawalEntriesOf(artifact: BoardTicketArtifactDocument, surroundings: ApprovalSurroundings): StampedHistoryEntry[] {
  if (artifact.standing !== 'withdrawn' || artifact.currentVersion === null) return [];
  return [{
    at:    withdrawingStampOf(artifact, surroundings) ?? artifact.currentVersion.at,
    entry: {
      key:   `withdrawn:${artifact.fileName}`,
      title: [text(`${delivererNameOf(artifact, surroundings)} delivered again`)],
      line:  [mono(artifact.fileName), text(' withdrawn; version '), mono(digitsOf(artifact.currentVersion.version)), text(' kept')],
    },
  }];
}

/** Entries oldest first by their shown stamp, each with its stamp in words. */
function historyInOrderOf(entries: readonly StampedHistoryEntry[], surroundings: ApprovalSurroundings): ApprovalHistoryEntryModel[] {
  return [...entries]
    .sort((a, b) => (TimeUtil.epochMillisecondsOf(a.at) ?? 0) - (TimeUtil.epochMillisecondsOf(b.at) ?? 0))
    .map(({ at, entry }) => ({ ...entry, whenText: capitalized(TicketArtifactsModel.whenTextOf(at, surroundings)) }));
}

/** Each sign-off, edit, new version and withdrawal of the ticket's files, unordered. */
function fileHistoryEntriesOf(approvalRowId: string, surroundings: ApprovalSurroundings): StampedHistoryEntry[] {
  return surroundings.artifacts
    .filter((artifact) => !artifact.keptByForge)
    .flatMap((artifact) => [
      ...versionEntriesOf(artifact, surroundings),
      ...signOffEntriesOf(artifact, approvalRowId, surroundings),
      ...withdrawalEntriesOf(artifact, surroundings),
    ]);
}

function historyOf(approvalRowId: string, surroundings: ApprovalSurroundings): ApprovalHistoryEntryModel[] {
  return historyInOrderOf(fileHistoryEntriesOf(approvalRowId, surroundings), surroundings);
}

function findingsOf(approval: BoardTicketApprovalDocument, surroundings: ApprovalSurroundings): ApprovalFindingsModel | null {
  for (const file of approval.files) {
    if (file.subject.kind !== 'artifact') continue;
    const deliverer = artifactOf(file.subject.fileName, surroundings)?.deliveringRowId ?? null;
    if (deliverer !== null && Object.hasOwn(FINDINGS_RECEIVERS, deliverer)) return { label: FINDINGS_RECEIVERS[deliverer] ?? '', fileName: file.subject.fileName };
  }
  return null;
}

/** The files the approval of the code asks for beside the code, what it also shows, and the sign-off of every file still open. */
export interface CodeApprovalFilesModel {
  readonly mustSignOff:     readonly ApprovalEntryModel[];
  readonly alsoAvailable:   readonly ApprovalFileRowModel[];
  readonly signedCountText: string | null;
  readonly signOffAll:      readonly BoardTicketSignOffDocument[] | null;
  readonly showMe:          BoardShowMeDocument;
}

/** The files of the approval of the code but the code, whose row is the page's own; `notesLines` holds each earlier review's notes with its line. */
function codeApprovalFilesOf(
  approval: BoardTicketApprovalDocument | null,
  notesLines: Readonly<Record<string, readonly ApprovalWordPart[]>>,
  surroundings: ApprovalSurroundings,
): CodeApprovalFilesModel {
  const lists = listsOf(APPROVE_THE_CODE, surroundings.pipeline);
  const artifactFiles = approval?.files.filter((file) => file.subject.kind === 'artifact') ?? [];
  const mustRows = mustSignOffRowsOf({
    approvalRowId: APPROVE_THE_CODE, waitingSince: '', files: artifactFiles, movePastOffered: false,
  }, lists, surroundings);
  const mustKeys = new Set(mustRows.map((row) => row.key));
  const notesRows = Object.entries(notesLines).flatMap(([fileName, line]) => {
    const artifact = artifactOf(fileName, surroundings);
    const row = artifact === null ? null : alsoAvailableRowOf(artifact, surroundings);
    return row === null ? [] : [{ ...row, versionLine: line }];
  });
  const signedCount = artifactFiles.filter((file) => file.standing === 'signed-off').length;
  const openSignOffs = mustRows.flatMap((row) => (row.changedWhileOpen ? [] : row.signOff ?? []));
  return {
    mustSignOff:     entriesOf(mustRows, surroundings),
    alsoAvailable:   [...alsoAvailableRowsOf(lists, mustKeys, surroundings), ...notesRows],
    signedCountText: artifactFiles.length === 0 ? null : `${String(signedCount)} of ${String(artifactFiles.length)} files signed off`,
    signOffAll:      openSignOffs.length === 0 ? null : openSignOffs,
    showMe:          lists?.showMe ?? 'what-changed-since-signed-off',
  };
}

/** "ticket version 9a20" for the ticket's own document, the name and version of any other file the run read. */
function madeFromFileParts(file: { readonly fileName: string; readonly version: string }, ownDocumentName: string | null): ApprovalWordPart[] {
  if (file.fileName === ownDocumentName) return [text('ticket version '), mono(digitsOf(file.version))];
  return [mono(file.fileName), text(' version '), mono(digitsOf(file.version))];
}

/** What the run that made the first file to sign off read: the ticket's version first, each other file at its version, and the main line's commit. */
function madeFromOf(approval: BoardTicketApprovalDocument, surroundings: ApprovalSurroundings): ApprovalWordPart[] | null {
  const madeFrom = approval.files.flatMap((file) => {
    if (file.subject.kind !== 'artifact') return [];
    const artifact = artifactOf(file.subject.fileName, surroundings);
    const version = artifact === null ? undefined : versionsOf(artifact).find((candidate) => candidate.version === file.currentVersion);
    return version?.madeFrom ?? [];
  })[0];
  if (madeFrom === undefined) return null;
  const ownDocumentName = TicketPipelineUtil.ownDocumentNameOf(surroundings.pipeline);
  const ticketVersionFirst = [...madeFrom.files].sort((a, b) => Number(b.fileName === ownDocumentName) - Number(a.fileName === ownDocumentName));
  const pieces = [
    ...ticketVersionFirst.map((file) => madeFromFileParts(file, ownDocumentName)),
    ...(madeFrom.mainCommit === null ? [] : [[text('main at '), mono(madeFrom.mainCommit.slice(0, SHOWN_COMMIT_DIGITS))]]),
  ];
  if (pieces.length === 0) return null;
  return [text('Made from: '), ...pieces.flatMap((piece, index) => (index === 0 ? piece : [text(' · '), ...piece]))];
}

function signOffAllReasonOf(everyFileSigned: boolean, openSignOffCount: number): string | null {
  if (everyFileSigned) return EVERY_FILE_SIGNED_REASON;
  return openSignOffCount === 0 ? EACH_OPEN_FILE_CHANGED_REASON : null;
}

/** `null` at Approve the code, whose page is the code's own. */
function approvalModelOf(approval: BoardTicketApprovalDocument, surroundings: ApprovalSurroundings): ApprovalPageModel | null {
  const { approvalRowId } = approval;
  if (approvalRowId === APPROVE_THE_CODE) return null;
  const { pipeline } = surroundings;
  const lists = listsOf(approvalRowId, pipeline);
  const hookPoint = isTicketPhaseApproval(approvalRowId) ? null : surroundings.hookPoint ?? TicketPipelineUtil.hookPointOfHook(approvalRowId, pipeline);
  const mustRows = mustSignOffRowsOf(approval, lists, surroundings);
  const signedCount = approval.files.filter((file) => file.standing === 'signed-off').length;
  const everyFileSigned = signedCount === approval.files.length;
  const nextStop = nextStopOf(approvalRowId, hookPoint, pipeline);
  const age = ElapsedTimeUtil.ageSinceText(approval.waitingSince, surroundings.now);
  // A file that changed while the screen stood open waits for its own "Sign off", once User looked at the new version.
  const openSignOffs = mustRows.flatMap((row) => (row.changedWhileOpen ? [] : row.signOff ?? []));
  return {
    approvalName:     TicketArtifactsModel.rowNameIn(approvalRowId, pipeline),
    phaseName:        phaseNameOf(approvalRowId, hookPoint),
    tagText:          everyFileSigned ? `Going on${nextStop === null ? '' : ` to ${nextStop}`}` : `Waiting on you${age === null ? '' : ` · ${age}`}`,
    everyFileSigned,
    signedCountText:  `${String(signedCount)} of ${String(approval.files.length)} signed off`,
    mustSignOff:      entriesOf(mustRows, surroundings),
    alsoAvailable:    entriesOf(alsoAvailableRowsOf(lists, new Set(mustRows.map((row) => row.key)), surroundings), surroundings),
    madeFrom:         madeFromOf(approval, surroundings),
    history:          historyOf(approvalRowId, surroundings),
    signOffAll:       openSignOffs.length === 0 ? null : openSignOffs,
    signOffAllReason: signOffAllReasonOf(everyFileSigned, openSignOffs.length),
    findings:         findingsOf(approval, surroundings),
    showMe:           lists?.showMe ?? 'what-changed-since-signed-off',
  };
}

export const TicketApprovalModel = Object.freeze({
  approvalModelOf,
  codeApprovalFilesOf,
  fileHistoryEntriesOf,
  historyInOrderOf,
});
