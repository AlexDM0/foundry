/**
 * The changes to a ticket's artifacts that the Board judges: a row's hand-over, a person's edit (which pins a file a hook made), a granted
 * waiver, and the start and removal of a ticket's record. Each is judged against the ticket's pipeline and record, and queued; the tracker
 * pipeline writes the queue after the change, so a refusal writes nothing.
 */
import type { OfferedVersion } from './@types/ArtifactSession.ts';
import type { EditedDocument } from './@types/EditedDocument.ts';
import type { HookPointName }  from './@types/HookPoint.ts';
import type { LogRecord }      from './@types/LogRecord.ts';
import type {
  DeliversEntry,
  HookId,
  PipelineDefinition,
  StepKey
} from './@types/Pipeline.ts';
import type { ArtifactStepStandingKind, QueuedArtifactVersion } from './@types/TicketArtifact.ts';
import type {
  ApprovalMovedPastEntry,
  ArtifactDeliverer,
  ArtifactVersion,
  ArtifactVersionEntry,
  ArtifactWithdrawalEntry,
  SignOffEntry,
  TicketRecord,
  TicketRecordEntry,
  WaiverEntry
} from './@types/TicketRecord.ts';
import type { BoardRecords }                        from './BoardRecords.ts';
import { BoardRefusal }                             from './BoardRefusal.ts';
import { APPROVE_THE_CODE_STEP_KEY, CodeApprovals } from './CodeApprovals.ts';
import { ApprovalWaitUtil, type SignOffOfThisPass } from './utils/ApprovalWaitUtil.ts';
import {
  ArtifactStepUtil,
  type ArtifactStepStanding,
  type FlowPosition,
  type TicketPipelinePhases,
  type TicketPipelineView
} from './utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil, type HandOverMatching } from './utils/DeliversMatchingUtil.ts';
import { EditedDocumentUtil }                          from './utils/EditedDocumentUtil.ts';
import { ExpectedArtifactsUtil }                       from './utils/ExpectedArtifactsUtil.ts';
import { HookPointStateUtil }                          from './utils/HookPointStateUtil.ts';
import { PipelineDefinitionUtil }                      from './utils/PipelineDefinitionUtil.ts';

/** One file of a hand-over, read and hashed before the change: the Board never reads a file. */
export interface HandedOverArtifact {
  fileName:  string;
  version:   ArtifactVersion;
  byteCount: number;
  content:   Uint8Array;
}

export interface ArtifactHandOver {
  ticketId:         string;
  /** The row whose run hands the files over, a step or a hook; only its own Delivers are matched. */
  rowId:            StepKey | HookId;
  /** A hook's own Delivers, from the version its ticket's wait entered with; a hook's run hands over only while it runs at its hook point. */
  hookDelivers?:    readonly DeliversEntry[];
  deliverer:        Exclude<ArtifactDeliverer, { kind: 'person' | 'kept-by-forge' }>;
  runIdentity:      string;
  files:            readonly HandedOverArtifact[];
  /** A document agent's document, which its edit session writes: the hand-over neither stores nor withdraws a file of that name. */
  sessionFileName?: string;
}

export interface ArtifactHandOverRecorded {
  matching:  HandOverMatching;
  /** The files stored as a new version; a file whose bytes are its current version adds none. */
  stored:    readonly string[];
  withdrawn: readonly string[];
  /** A hook's files a person's version pins, kept as they are; each one the hook made from changed inputs carries its offer. */
  pinned:    readonly { fileName: string; offer: OfferedVersion | null }[];
}

export interface ArtifactEdit {
  ticketId:            string;
  fileName:            string;
  file:                Omit<HandedOverArtifact, 'fileName'>;
  /** The job of the file's agent whose proposal made the edit in the file's session; absent for User's own edit. */
  madeInTheSessionBy?: string;
}

export interface GrantedWaiver {
  ticketId:       string;
  acceptanceItem: number;
  reason:         string;
  reviewRound:    number;
}

function documentIsReadyAtItsCurrentVersion(document: Readonly<EditedDocument>): boolean {
  const current = document.versions.at(-1);
  return current !== undefined && document.session.readyAtNumber === current.number;
}

export class TicketArtifactMoves {
  constructor(
    private readonly records: BoardRecords,
    private readonly hookPointListsOf: (ticketId: string, hookPointsBehind: readonly HookPointName[]) => TicketPipelineView['hookPoints'],
    /** The hook is one of the hooks the ticket's present wait at a hook point entered with; a caller that reads no hook point has none. */
    private readonly hookIsOfTheWait: (ticketId: string, hookId: HookId) => boolean = () => false,
  ) {}

  /**
   * The pipeline a ticket runs on: its Ticket phase from the version it was filed under, every later phase from the applied version, or
   * from its own where the applied version's route is another; the pipeline forge proposes while none is applied.
   */
  ticketPipelineViewOf(ticketId: string): TicketPipelineView {
    const phases = this.pipelinePhasesOf(ticketId);
    const hookPointsBehind = [...ArtifactStepUtil.hookPointsBehindOf(phases, this.positionOfTicket(ticketId, phases)), ...this.hookPointsOfReadyDocumentsOf(ticketId)];
    return { ...phases, hookPoints: this.hookPointListsOf(ticketId, hookPointsBehind) };
  }

  /** The row of its flow the ticket stands at, as its files' standings are judged from it. */
  flowPositionOf(ticketId: string): FlowPosition {
    return this.positionOfTicket(ticketId, this.pipelinePhasesOf(ticketId));
  }

  /**
   * Where one file of the ticket stands against its step, read from the ticket's place in the flow and its record. A file a hook made is at
   * its step while the ticket waits at that hook's hook point, and until an approval that must sign it off signed its current version, as a
   * step's file is; past it after.
   */
  standingOfFile(ticketId: string, fileName: string): ArtifactStepStanding {
    const phases = this.pipelinePhasesOf(ticketId);
    const position = this.positionOfTicket(ticketId, phases);
    const record = this.records.ticketRecordOf(ticketId);
    const hookId = this.makingHookOf(record, fileName);
    if (hookId === null) return ArtifactStepUtil.standingOf(phases, position, record, fileName);
    const signingApprovalRowId = this.approvalStillToSignOf(ticketId, phases, position, record, fileName);
    return {
      fileName,
      standing:      this.hookIsOfTheWait(ticketId, hookId) || signingApprovalRowId !== null ? 'at-its-step' : 'past-its-step',
      span:          { fileName, deliveringRowId: 'kept-by-forge', closingApprovalRowId: signingApprovalRowId },
      positionRowId: position,
    };
  }

  /**
   * The switched-on approval the ticket has not passed whose "You must sign off" names the file and has not signed its current version: one of
   * the Ticket phase, or Approve the code where it holds the ticket's landing, which counts only the sign-offs of its current pass.
   */
  private approvalStillToSignOf(
    ticketId: string, phases: Readonly<TicketPipelinePhases>, position: FlowPosition, record: Readonly<TicketRecord> | null, fileName: string,
  ): StepKey | null {
    const { ticketPhase, mergePhase } = phases;
    const codeApprovalApplies = CodeApprovals.approvalAppliesToLine(this.records.mergeApprovalIsOn(), this.records.lineOfTicket(this.records.requireTicket(ticketId)));
    const approvals = [
      { rowKey: 'approve-the-spec', approval: ticketPhase.specApproval },
      { rowKey: 'approve-the-plan-and-test-criteria', approval: ticketPhase.planApproval },
      { rowKey: 'approve-the-ticket', approval: ticketPhase.ticketApproval },
      { rowKey: APPROVE_THE_CODE_STEP_KEY, approval: { enabled: codeApprovalApplies, mustSignOff: mergePhase.codeApproval.mustSignOff } },
    ] as const;
    const positions = ArtifactStepUtil.positionsOf(phases);
    const positionIndex = positions.indexOf(position);
    const currentVersion = record === null ? null : ArtifactStepUtil.currentVersionOf(record, fileName)?.version ?? null;
    const signOffsAt = (rowKey: StepKey): SignOffOfThisPass[] => (rowKey === APPROVE_THE_CODE_STEP_KEY
      ? ApprovalWaitUtil.signOffsOfThisMergePassOf([...this.records.storedLogRecords, ...this.records.loggedRecords], ticketId, rowKey)
      : (record?.entries ?? []).flatMap((entry) => (entry.entry === 'sign-off' && entry.approvalRowId === rowKey ? [{ subject: entry.subject, version: entry.version }] : [])));
    const approvalSignedTheCurrentVersion = (rowKey: StepKey): boolean => signOffsAt(rowKey).some(({ subject, version }) => (
      subject.kind === 'artifact' && DeliversMatchingUtil.namesAreOne(subject.fileName, fileName) && version === currentVersion
    ));
    // User's move by hand past the approval passes it for every file of its list while the moved document stands at the version moved.
    const approvalWasMovedPast = (rowKey: StepKey): boolean => record !== null && record.entries.some((entry) => entry.entry === 'approval-moved-past'
      && entry.approvalRowId === rowKey && ArtifactStepUtil.currentVersionOf(record, entry.fileName)?.version === entry.version);
    const signing = approvals.find(({ rowKey, approval }) => {
      if (approvalWasMovedPast(rowKey)) return false;
      const approvalIndex = positions.indexOf(rowKey);
      const mustSignItOff = approval.mustSignOff.some((entry) => entry.kind === 'delivered-file' && DeliversMatchingUtil.patternMatches(entry.fileName, fileName));
      return approval.enabled && approvalIndex !== -1 && positionIndex !== -1 && positionIndex <= approvalIndex && mustSignItOff && !approvalSignedTheCurrentVersion(rowKey);
    });
    return signing?.rowKey ?? null;
  }

  /** The hook whose run delivered the file's first version, which makes it; `null` for a file a step makes or none has made. */
  private makingHookOf(record: Readonly<TicketRecord> | null, fileName: string): HookId | null {
    const first = record?.entries.find((entry): entry is ArtifactVersionEntry => entry.entry === 'artifact-version' && DeliversMatchingUtil.namesAreOne(entry.fileName, fileName));
    return first !== undefined && ArtifactStepUtil.rowIsAHook(first.deliveredBy.rowId) ? first.deliveredBy.rowId : null;
  }

  /** The file's current version, a person's or one its edit session made at the hook's own row: the hook's later hand-over keeps it. */
  private pinOf(record: Readonly<TicketRecord>, fileName: string, hookId: HookId): ArtifactVersionEntry | null {
    const current = ArtifactStepUtil.currentVersionOf(record, fileName);
    const madeOutsideTheHook = current?.deliveredBy.kind === 'person' || current?.deliveredBy.kind === 'edit-session';
    return madeOutsideTheHook && current?.deliveredBy.rowId === hookId ? current : null;
  }

  /**
   * Whether the run that hands over read other versions than the hook's run whose file the person edited: the `readsVersion` each run's
   * launch logged. A run with no launch record, or one before the pin with none, reads as changed, so the person is asked.
   */
  private inputsChangedSincePin(record: Readonly<TicketRecord>, fileName: string, pin: Readonly<ArtifactVersionEntry>, runIdentity: string): boolean {
    const entries = record.entries.filter((entry): entry is ArtifactVersionEntry => (
      entry.entry === 'artifact-version' && DeliversMatchingUtil.namesAreOne(entry.fileName, fileName)
    ));
    const madeBeforePin = entries.slice(0, entries.indexOf(pin)).findLast((entry) => entry.deliveredBy.kind === 'agent' || entry.deliveredBy.kind === 'script');
    const pinnedRun = madeBeforePin?.deliveredBy.kind === 'agent' || madeBeforePin?.deliveredBy.kind === 'script' ? madeBeforePin.deliveredBy.runIdentity : null;
    const readsVersionOf = (identity: string | null): string | null => {
      if (identity === null) return null;
      const jobId = identity.split('/')[0] ?? identity;
      const launch = [...this.records.storedLogRecords, ...this.records.loggedRecords].findLast((logged) => logged.kind === 'job-launched' && logged.jobId === jobId);
      return launch?.kind === 'job-launched' ? launch.fields.readsVersion ?? null : null;
    };
    const before = readsVersionOf(pinnedRun);
    return before === null || before !== readsVersionOf(runIdentity);
  }

  private pipelinePhasesOf(ticketId: string): TicketPipelinePhases {
    const applied = this.records.appliedPipeline()?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf();
    const own: PipelineDefinition = this.records.pipelineVersionOfTicket(ticketId)?.definition ?? applied;
    const laterPhases = own.ticketPhase.route === applied.ticketPhase.route ? applied : own;
    return {
      ticketPhase: own.ticketPhase,
      buildPhase:  laterPhases.buildPhase,
      reviewPhase: laterPhases.reviewPhase,
      mergePhase:  laterPhases.mergePhase,
    };
  }

  /** The hook point the ticket waits at, or the row its status, record and edit sessions place it at. */
  private positionOfTicket(ticketId: string, phases: Readonly<TicketPipelinePhases>): FlowPosition {
    const { status, hookPoint } = this.records.requireTicket(ticketId).frontmatter;
    const inReReview = status === 'in-review' && this.latestReviewIsAReReview(ticketId);
    return ArtifactStepUtil.positionOf(phases, status, this.records.ticketRecordOf(ticketId), inReReview, this.rowsInAnOpenSessionOf(ticketId), hookPoint?.hookPoint ?? null);
  }

  /** The Ticket phase rows whose file's edit session has not called its current version ready: a row whose approval is off stays open. */
  private rowsInAnOpenSessionOf(ticketId: string): ReadonlySet<StepKey> {
    const documents = this.records.editedDocumentsOf(ticketId)?.documents ?? [];
    const openRows = documents.filter((document) => !documentIsReadyAtItsCurrentVersion(document)).map((document) => EditedDocumentUtil.ROW_OF_DOCUMENT[document.kind]);
    return new Set(openRows);
  }

  /** A document called ready has passed its hook point, while its row stays open until User approves it. */
  private hookPointsOfReadyDocumentsOf(ticketId: string): HookPointName[] {
    const documents = this.records.editedDocumentsOf(ticketId)?.documents ?? [];
    return documents.filter(documentIsReadyAtItsCurrentVersion).map((document) => HookPointStateUtil.hookPointOfDocument(document.kind));
  }

  /** The newest review job launched on the ticket is a re-reviewer's. */
  private latestReviewIsAReReview(ticketId: string): boolean {
    const reviewLaunches = [...this.records.storedLogRecords, ...this.records.loggedRecords].filter((record) => (
      record.kind === 'job-launched' && record.fields.kind === 'review' && record.fields.ticketIds.includes(ticketId)
    ));
    const latest = reviewLaunches.at(-1);
    return latest?.kind === 'job-launched' && latest.fields.role === 're-reviewer';
  }

  /** The ticket's own document's name: the first Delivers entry of its route's first step, in the version it was filed under. */
  ownDocumentNameOf(ticketId: string): string | null {
    const { ticketPhase } = this.pipelinePhasesOf(ticketId);
    const firstStep = ticketPhase.route === 'single-ticket' ? ticketPhase.ticket : ticketPhase.spec;
    return firstStep.delivers[0]?.fileName ?? null;
  }

  /** The record of a ticket that is not held; a damaged, older, absent or unreachable record refuses every change to its files. */
  requireUsableRecord(ticketId: string): TicketRecord {
    const record = this.records.ticketRecordOf(ticketId);
    if (record !== null) return record;
    const reading = this.records.ticketRecordReadings.get(ticketId);
    throw new BoardRefusal({ reason: 'ticket-record-unusable', ticketId, verdict: reading === undefined || reading.verdict === 'read' ? 'absent' : reading.verdict });
  }

  private requireAtItsStep(ticketId: string, fileName: string): ArtifactStepStanding {
    const standing = this.standingOfFile(ticketId, fileName);
    if (standing.standing !== 'at-its-step') throw new BoardRefusal({
      reason: 'artifact-not-at-its-step', ticketId, fileName, standing: standing.standing
    });
    this.records.recordStandingWhenQueued(ticketId, fileName, standing.standing);
    return standing;
  }

  /**
   * A row's hand-over: each file goes to the first entry of the row's Delivers it matches, a file that matches none is ignored, a name
   * another row of the ticket delivers is refused, and a file the row delivered before that this hand-over no longer holds is
   * withdrawn, its versions kept.
   */
  recordHandOver(handOver: ArtifactHandOver, at: string): ArtifactHandOverRecorded {
    const { ticketId, rowId } = handOver;
    const record = this.requireUsableRecord(ticketId);
    const view = this.pipelinePhasesOf(ticketId);
    const { sessionFileName } = handOver;
    const keptBySession = (fileName: string): boolean => sessionFileName !== undefined && DeliversMatchingUtil.namesAreOne(fileName, sessionFileName);
    const rowDelivers = handOver.hookDelivers ?? (ArtifactStepUtil.rowIsAHook(rowId) ? [] : ArtifactStepUtil.deliversOfRow(view, rowId));
    const delivers = rowDelivers.filter((entry) => !keptBySession(entry.fileName));
    const matching = DeliversMatchingUtil.handOverMatchingOf(delivers, handOver.files.filter((file) => !keptBySession(file.fileName)));
    const versions: QueuedArtifactVersion[] = [];
    const entries: TicketRecordEntry[] = [];
    const pinned: { fileName: string; offer: OfferedVersion | null }[] = [];
    const pinOfFile = (fileName: string): ArtifactVersionEntry | null => (ArtifactStepUtil.rowIsAHook(rowId) ? this.pinOf(record, fileName, rowId) : null);
    for (const matched of matching.matched) {
      const file = handOver.files.find((candidate) => candidate.fileName === matched.fileName);
      if (file === undefined) continue;
      const pin = pinOfFile(file.fileName);
      if (pin !== null) {
        const { deliverer } = handOver;
        const offeredBy = deliverer.kind === 'agent' || deliverer.kind === 'script' ? deliverer : null;
        const offersAnew = offeredBy !== null && pin.version !== file.version && this.inputsChangedSincePin(record, file.fileName, pin, handOver.runIdentity);
        if (offersAnew) versions.push({ fileName: file.fileName, version: file.version, content: file.content });
        pinned.push({ fileName: file.fileName, offer: offersAnew ? { version: file.version, byteCount: file.byteCount, deliveredBy: offeredBy } : null });
        continue;
      }
      const deliveredBefore = record.entries.find((entry): entry is ArtifactVersionEntry => (
        entry.entry === 'artifact-version' && DeliversMatchingUtil.namesAreOne(entry.fileName, file.fileName) && entry.deliveredBy.rowId !== rowId
      ));
      if (deliveredBefore !== undefined) {
        throw new BoardRefusal({
          reason: 'artifact-delivered-by-another-row', ticketId, fileName: file.fileName, deliveringRowId: deliveredBefore.deliveredBy.rowId
        });
      }
      if (handOver.hookDelivers === undefined) this.requireAtItsStep(ticketId, file.fileName);
      if (ArtifactStepUtil.currentVersionOf(record, file.fileName)?.version === file.version) continue;
      versions.push({ fileName: file.fileName, version: file.version, content: file.content });
      entries.push({
        entry: 'artifact-version', fileName: file.fileName, version: file.version, byteCount: file.byteCount, at, deliveredBy: handOver.deliverer,
      });
    }
    const handedOverNames = matching.matched.map((file) => file.fileName);
    const handsOver = (fileName: string): boolean => handedOverNames.some((name) => DeliversMatchingUtil.namesAreOne(name, fileName));
    const withdrawn = ExpectedArtifactsUtil.currentFilesOfRow(record, rowId).filter((fileName) => !handsOver(fileName) && !keptBySession(fileName) && pinOfFile(fileName) === null);
    for (const fileName of withdrawn) {
      this.records.recordStandingWhenQueued(ticketId, fileName, this.standingOfFile(ticketId, fileName).standing);
      const withdrawal: ArtifactWithdrawalEntry = {
        entry: 'artifact-withdrawn', fileName, rowId, runIdentity: handOver.runIdentity, at,
      };
      entries.push(withdrawal);
    }
    this.records.queueArtifactWrites(ticketId, versions, entries);
    const offeredNames = pinned.map((file) => file.fileName);
    return {
      matching, stored: versions.map((version) => version.fileName).filter((fileName) => !offeredNames.includes(fileName)), withdrawn, pinned
    };
  }

  /** The person's Apply of a hook's offer: the version the hook made becomes current, stamped by the hook's run, at the file's step only. */
  recordOfferedVersion(ticketId: string, fileName: string, offer: Readonly<OfferedVersion>, at: string): void {
    this.requireUsableRecord(ticketId);
    this.requireAtItsStep(ticketId, fileName);
    this.records.queueArtifactWrites(ticketId, [], [{
      entry: 'artifact-version', fileName, version: offer.version, byteCount: offer.byteCount, at, deliveredBy: { ...offer.deliveredBy },
    }]);
  }

  /**
   * An edit of one file, at its step only: a new version stamped by the person, or by the edit session of the agent whose proposal made it,
   * at the file's delivering row, or at the hook's own row for a file a hook made, which pins it.
   */
  editArtifact(edit: ArtifactEdit, at: string): { stored: boolean } {
    const record = this.requireUsableRecord(edit.ticketId);
    const standing = this.requireAtItsStep(edit.ticketId, edit.fileName);
    if (ArtifactStepUtil.currentVersionOf(record, edit.fileName)?.version === edit.file.version) return { stored: false };
    const deliveringRowId = this.makingHookOf(record, edit.fileName) ?? standing.span.deliveringRowId;
    this.records.queueArtifactWrites(edit.ticketId, [{ fileName: edit.fileName, version: edit.file.version, content: edit.file.content }], [{
      entry:       'artifact-version',
      fileName:    edit.fileName,
      version:     edit.file.version,
      byteCount:   edit.file.byteCount,
      at,
      deliveredBy: edit.madeInTheSessionBy === undefined
        ? { kind: 'person', rowId: deliveringRowId, userId: 'USER' }
        : { kind: 'edit-session', rowId: deliveringRowId, jobId: edit.madeInTheSessionBy },
    }]);
    return { stored: true };
  }

  /** A version of a document its edit session made, at the document's step only, stamped by who made it. */
  queueDocumentVersion(ticketId: string, fileName: string, file: Omit<HandedOverArtifact, 'fileName'>, deliverer: ArtifactDeliverer, at: string): void {
    this.requireUsableRecord(ticketId);
    this.requireAtItsStep(ticketId, fileName);
    this.records.queueArtifactWrites(ticketId, [{ fileName, version: file.version, content: file.content }], [{
      entry: 'artifact-version', fileName, version: file.version, byteCount: file.byteCount, at, deliveredBy: deliverer,
    }]);
  }

  /** User's sign-off of a document's version at its approval: the record's entry and the log's record, written together. */
  queueDocumentSignOff(ticketId: string, fileName: string, version: ArtifactVersion, approvalRowId: StepKey, at: string): LogRecord {
    this.requireUsableRecord(ticketId);
    const entry: SignOffEntry = {
      entry: 'sign-off', subject: { kind: 'artifact', fileName }, version, userId: 'USER', approvalRowId, at,
    };
    this.records.queueArtifactWrites(ticketId, [], [entry]);
    return this.records.logger.log({ kind: 'sign-off', ticketId, fields: { approval: approvalRowId, file: fileName, version } }, at);
  }

  /** User's move by hand past the approval of a spec or a plan, an entry of the ticket's record that stands for that approval. */
  queueApprovalMovedPast(ticketId: string, move: Pick<ApprovalMovedPastEntry, 'approvalRowId' | 'fileName' | 'version' | 'reason'>, at: string): void {
    this.requireUsableRecord(ticketId);
    const entry: ApprovalMovedPastEntry = {
      entry: 'approval-moved-past', approvalRowId: move.approvalRowId, fileName: move.fileName, version: move.version, reason: move.reason, userId: 'USER', at,
    };
    this.records.queueArtifactWrites(ticketId, [], [entry]);
  }

  /** User signed off the file at this version at the approval, whether or not the approval as a whole has passed. */
  fileIsSignedOffAt(ticketId: string, fileName: string, version: ArtifactVersion, approvalRowId: StepKey): boolean {
    return (this.records.ticketRecordOf(ticketId)?.entries ?? []).some((entry) => entry.entry === 'sign-off' && entry.approvalRowId === approvalRowId
      && entry.subject.kind === 'artifact' && DeliversMatchingUtil.namesAreOne(entry.subject.fileName, fileName) && entry.version === version);
  }

  /** A granted waiver is an entry of the ticket's record: nothing is written into the ticket's text. */
  grantWaiver(waiver: GrantedWaiver, at: string): void {
    this.requireUsableRecord(waiver.ticketId);
    const entry: WaiverEntry = {
      entry: 'waiver-granted', acceptanceItem: waiver.acceptanceItem, reason: waiver.reason, userId: 'USER', reviewRound: waiver.reviewRound, at,
    };
    this.records.queueArtifactWrites(waiver.ticketId, [], [entry]);
  }

  /** Where the file stood when this change queued it; the standing now for a file it did not queue. */
  standingWhenQueuedOf(ticketId: string, fileName: string): ArtifactStepStandingKind {
    return this.records.standingWhenQueuedOf(ticketId, fileName) ?? this.standingOfFile(ticketId, fileName).standing;
  }

  /** The waived Acceptance items of the ticket, by number, each with its reason, as the record holds them. */
  waiversOf(ticketId: string): ReadonlyMap<number, string> {
    const entries = this.records.ticketRecordOf(ticketId)?.entries ?? [];
    return new Map(entries.flatMap((entry) => (entry.entry === 'waiver-granted' ? [[entry.acceptanceItem, entry.reason] as const] : [])));
  }

  /** The tickets whose record cannot be used: dispatch holds them and no command writes to their files. */
  heldTicketIds(): string[] {
    return [...this.records.ticketRecordReadings.entries()].flatMap(([ticketId, reading]) => (reading.verdict === 'read' ? [] : [ticketId]));
  }
}
