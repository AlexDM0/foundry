/**
 * The rows and tickets one Board changes in place, the logger it logs through and which tickets it changed, with the lookups and row
 * filings every rule module of the Board shares.
 */
import type { ArtifactSessionRecord }                from './@types/ArtifactSession.ts';
import type { Decision }                             from './@types/Decision.ts';
import type { Draft }                                from './@types/Draft.ts';
import type { DocumentTextReading, EditedDocuments } from './@types/EditedDocument.ts';
import type { Epic }                                 from './@types/Epic.ts';
import type { GateProfilesReading }                  from './@types/GateProfile.ts';
import type { Incident }                             from './@types/Incident.ts';
import type { Job }                                  from './@types/Job.ts';
import type { LogRecord }                            from './@types/LogRecord.ts';
import {
  type AppliedPipeline,
  BOARD_SETTINGS_FORMAT_VERSION,
  type PipelineVersionRecord,
  type TicketPhase
} from './@types/Pipeline.ts';
import type { PipelineRecordWrites, StoredPipelineRecords }                           from './@types/PipelineRecordReadings.ts';
import type { PipelineSetupReading }                                                  from './@types/PipelineSetup.ts';
import type { Task, TaskStatus }                                                      from './@types/Task.ts';
import type { Ticket, TicketStatus }                                                  from './@types/Ticket.ts';
import type { ArtifactStepStandingKind, QueuedArtifactVersion, QueuedArtifactWrites } from './@types/TicketArtifact.ts';
import {
  TICKET_RECORD_FORMAT_VERSION,
  type TicketRecord,
  type TicketRecordEntry,
  type TicketRecordReading
} from './@types/TicketRecord.ts';
import type { TicketLine }           from './@types/Track.ts';
import type { TrackerProgress }      from './@types/TrackerProgress.ts';
import { BoardRefusal }              from './BoardRefusal.ts';
import type { Logger }               from './Logger.ts';
import { REQUEST_ID_FACT }           from './constants/DecisionAndIncidentVocabulary.ts';
import { SETTLED_TICKET_STATUSES }   from './constants/Statuses.ts';
import { AppliedPipelineUtil }       from './utils/AppliedPipelineUtil.ts';
import { ArtifactStepUtil }          from './utils/ArtifactStepUtil.ts';
import { EditedDocumentUtil }        from './utils/EditedDocumentUtil.ts';
import { PipelineDefinitionUtil }    from './utils/PipelineDefinitionUtil.ts';
import type { TaskFiling }           from './utils/TaskRecordUtil.ts';
import { TaskRecordUtil }            from './utils/TaskRecordUtil.ts';
import { TicketChartUtil }           from './utils/TicketChartUtil.ts';
import type { DependencyStanding }   from './utils/TicketDependencyUtil.ts';
import { TicketIdUtil }              from './utils/TicketIdUtil.ts';
import { TicketLineUtil }            from './utils/TicketLineUtil.ts';
import { TicketPipelineVersionUtil } from './utils/TicketPipelineVersionUtil.ts';

export type QuestionRequestStanding =
  | { standing: 'answered' }
  | { standing: 'open-decision'; decision: Decision }
  | { standing: 'open-incident'; incident: Incident };

/** What a board reads before its store hands it the pipeline record: no version, no draft, no settings. */
export function noStoredPipelineRecords(): StoredPipelineRecords {
  return { versionsReading: { verdict: 'absent' }, draftReading: { verdict: 'absent' }, boardSettingsReading: { verdict: 'absent' } };
}

export function noPipelineRecordWrites(): PipelineRecordWrites {
  return {
    appliedVersion: null, draft: { write: 'unchanged' }, boardSettings: null, removesUnreadablePipeline: false
  };
}

/** What one ticket's change queued for its storage, in the order it is written after the change. */
interface QueuedTicketWrites {
  startsRecord: boolean;
  versions:     QueuedArtifactVersion[];
  entries:      TicketRecordEntry[];
}

export class BoardRecords {
  /** Each open ticket's record as the hold read it before the Board opened; a ticket it does not name was not read. */
  ticketRecordReadings: ReadonlyMap<string, TicketRecordReading> = new Map();

  /** Where each queued file stood when the change queued it, by ticket and folded name: a later move of the ticket does not judge it again. */
  private readonly standingsWhenQueued = new Map<string, ArtifactStepStandingKind>();

  /** The storage writes this change queued, per ticket in the order first queued, done after the change and before the hold's own write. */
  private readonly queuedTicketWrites = new Map<string, QueuedTicketWrites>();

  /** In the order each ticket was first changed, once each: the order the writer writes them in. */
  readonly changedTicketRecords: Ticket[] = [];

  /** Added or edited epics, in the order each was first changed, once each; a removed one leaves this list for `removedEpicRecords`. */
  readonly changedEpicRecords: Epic[] = [];

  readonly removedEpicRecords: Epic[] = [];

  /** Opened or claimed drafts, as `changedEpicRecords`; a closed or abandoned one leaves it for `removedDraftRecords`. */
  readonly changedDraftRecords: Draft[] = [];

  readonly removedDraftRecords: Draft[] = [];

  /** Opened or changed session records, in the order each was first changed, once each. */
  readonly changedArtifactSessionRecords: ArtifactSessionRecord[] = [];

  /**
   * The text of each version of the documents a change may judge, by ticket and content hash, read before the Board opened, with each
   * version this change made; a ticket whose texts could not all be read is in `ticketIdsWithUnreadableDocumentTexts`.
   */
  readonly documentTexts = new Map<string, Record<string, string>>();

  readonly ticketIdsWithUnreadableDocumentTexts = new Set<string>();

  /** What this invocation logged, in order, after `storedLogRecords`: the readiness order reads both. */
  readonly loggedRecords: LogRecord[] = [];

  /** Logs through the sink logger and keeps the record in `loggedRecords`. */
  readonly logger: Logger = {
    log: (content, at) => {
      const record = this.sinkLogger.log(content, at);
      this.loggedRecords.push(record);
      return record;
    },
  };

  /** What the moves of the versioned record write in the hold: a version, the draft, the board settings. */
  pipelineRecordWrites: PipelineRecordWrites = noPipelineRecordWrites();

  /** Set once a setup move changed the record or removed it, so the hold writes or removes `pipeline-setup.json`. */
  pipelineSetupChanged = false;

  /** Set once a profile move changed a run, so the hold writes `gate-profiles.json`. */
  gateProfilesChanged = false;

  constructor(
    readonly progress: TrackerProgress,
    readonly ticketRecords: Ticket[],
    readonly epicRecords: Epic[],
    readonly draftRecords: Draft[],
    private readonly sinkLogger: Logger,
    readonly storedLogRecords: readonly LogRecord[],
    /** A malformed record stays as read: every setup move refuses rather than write over it. */
    public pipelineSetupReading: PipelineSetupReading,
    /** A malformed file stays as read: every profile move refuses rather than write over it. */
    public gateProfilesReading: GateProfilesReading,
    /** One per ticket whose documents are opened to their agents. */
    readonly artifactSessionRecords: ArtifactSessionRecord[],
    /** The tickets whose session record could not be read, which no record above stands for. */
    readonly unreadableArtifactSessionIds: readonly string[] = [],
    /** The applied versions, the one draft and the board settings as the store read them. */
    readonly pipelineRecords: StoredPipelineRecords = noStoredPipelineRecords(),
  ) {}

  /** The ticket's record as read, with every entry this change queued after it; `null` while it cannot be used. */
  ticketRecordOf(ticketId: string): TicketRecord | null {
    const reading = this.ticketRecordReadings.get(ticketId);
    const queued  = this.queuedTicketWrites.get(ticketId);
    if (reading?.verdict === 'read') return { ...reading.record, entries: [...reading.record.entries, ...(queued?.entries ?? [])] };
    if (queued?.startsRecord === true) return { ticketNumber: ticketId, formatVersion: TICKET_RECORD_FORMAT_VERSION, entries: [...queued.entries] };
    return null;
  }

  /** The hold read the ticket's record and found it damaged, of an older format, absent or out of reach: the ticket is held. */
  ticketIsHeldByItsRecord(ticketId: string): boolean {
    const reading = this.ticketRecordReadings.get(ticketId);
    return reading !== undefined && reading.verdict !== 'read';
  }

  ticketRecordReadingsAsWritten(): ReadonlyMap<string, TicketRecordReading> {
    const ticketIds = new Set([...this.ticketRecordReadings.keys(), ...this.queuedTicketWrites.keys()]);
    return new Map([...ticketIds].flatMap((ticketId) => {
      const record = this.ticketRecordOf(ticketId);
      if (record !== null) return [[ticketId, { verdict: 'read', record }] as const];
      const reading = this.ticketRecordReadings.get(ticketId);
      return reading === undefined ? [] : [[ticketId, reading] as const];
    }));
  }

  private queuedWritesOf(ticketId: string): QueuedTicketWrites {
    const existing = this.queuedTicketWrites.get(ticketId);
    if (existing !== undefined) return existing;
    const created: QueuedTicketWrites = { startsRecord: false, versions: [], entries: [] };
    this.queuedTicketWrites.set(ticketId, created);
    return created;
  }

  /** Filing: the ticket's record is started empty in its storage, a crash's leftover under its number replaced. */
  queueTicketRecordStart(ticketId: string): void {
    this.queuedWritesOf(ticketId).startsRecord = true;
  }

  recordStandingWhenQueued(ticketId: string, fileName: string, standing: ArtifactStepStandingKind): void {
    this.standingsWhenQueued.set(`${ticketId}/${fileName.toLowerCase()}`, standing);
  }

  standingWhenQueuedOf(ticketId: string, fileName: string): ArtifactStepStandingKind | null {
    return this.standingsWhenQueued.get(`${ticketId}/${fileName.toLowerCase()}`) ?? null;
  }

  queueArtifactWrites(ticketId: string, versions: readonly QueuedArtifactVersion[], entries: readonly TicketRecordEntry[]): void {
    const queued = this.queuedWritesOf(ticketId);
    for (const version of versions) {
      if (!queued.versions.some((candidate) => candidate.fileName === version.fileName && candidate.version === version.version)) queued.versions.push(version);
    }
    queued.entries.push(...entries);
    this.holdQueuedOwnDocumentTexts(ticketId, versions);
  }

  /** The ticket's text is its own document's newest version, so a version this change queued is held as the storage will read it back. */
  private holdQueuedOwnDocumentTexts(ticketId: string, versions: readonly QueuedArtifactVersion[]): void {
    if (versions.length === 0) return;
    const ownName = this.ownDocumentNameOf(ticketId);
    const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
    for (const version of versions) {
      if (version.fileName === ownName) this.holdDocumentText(ticketId, version.version, decoder.decode(version.content));
    }
  }

  /** Everything this change queued for the storage port, in the order it was queued; only `clear --all` removes a ticket, through the store. */
  queuedArtifactWrites(): QueuedArtifactWrites {
    return {
      tickets: [...this.queuedTicketWrites.entries()].map(([ticketNumber, queued]) => ({
        ticketNumber, startsRecord: queued.startsRecord, versions: [...queued.versions], entries: [...queued.entries],
      })),
      removedTickets: [],
    };
  }

  markChanged(ticket: Ticket): void {
    if (!this.changedTicketRecords.includes(ticket)) this.changedTicketRecords.push(ticket);
  }

  markEpicChanged(epic: Epic): void {
    if (!this.changedEpicRecords.includes(epic)) this.changedEpicRecords.push(epic);
  }

  markDraftChanged(draft: Draft): void {
    if (!this.changedDraftRecords.includes(draft)) this.changedDraftRecords.push(draft);
  }

  markArtifactSessionChanged(ticketId: string): void {
    const sessionRecord = this.artifactSessionRecordOf(ticketId);
    if (sessionRecord !== undefined && !this.changedArtifactSessionRecords.includes(sessionRecord)) this.changedArtifactSessionRecords.push(sessionRecord);
  }

  /** Opens a ticket's session record, to be written by this change's hold. */
  openArtifactSessionRecord(sessionRecord: ArtifactSessionRecord): ArtifactSessionRecord {
    this.artifactSessionRecords.push(sessionRecord);
    this.changedArtifactSessionRecords.push(sessionRecord);
    return sessionRecord;
  }

  artifactSessionRecordOf(ticketId: string): ArtifactSessionRecord | undefined {
    return this.artifactSessionRecords.find((sessionRecord) => sessionRecord.ticketNumber === ticketId);
  }

  /**
   * A ticket with documents that cannot be read is judged by no text: its session record, its record or a version's text is unreadable,
   * though its documents are opened.
   */
  ticketDocumentsAreUnreadable(ticketId: string): boolean {
    if (this.unreadableArtifactSessionIds.includes(ticketId)) return true;
    if (this.artifactSessionRecordOf(ticketId) === undefined) return false;
    return this.ticketRecordOf(ticketId) === null || this.ticketIdsWithUnreadableDocumentTexts.has(ticketId);
  }

  holdDocumentText(ticketId: string, contentHash: string, text: string): void {
    const texts = this.documentTextsOf(ticketId);
    Object.defineProperty(texts, contentHash, { value: text, enumerable: true, writable: true });
  }

  heldDocumentTexts(): DocumentTextReading[] {
    const held = [...this.documentTexts].flatMap(([ticketId, texts]) => Object.entries(texts).map(([version, text]): DocumentTextReading => ({ ticketId, version, text })));
    const unreadable = [...this.ticketIdsWithUnreadableDocumentTexts].map((ticketId): DocumentTextReading => ({ ticketId, version: '', text: null }));
    return [...held, ...unreadable];
  }

  documentTextsOf(ticketId: string): Record<string, string> {
    const held = this.documentTexts.get(ticketId);
    if (held !== undefined) return held;
    const created: Record<string, string> = {};
    this.documentTexts.set(ticketId, created);
    return created;
  }

  /** The ticket's spec and plan, read live from its session record, its record and the texts held; `undefined` while not opened. */
  editedDocumentsOf(ticketId: string): EditedDocuments | undefined {
    const sessionRecord = this.artifactSessionRecordOf(ticketId);
    const ticket = this.ticketRecordById(ticketId);
    if (sessionRecord === undefined || ticket === undefined) return undefined;
    const pipeline = this.pipelineOfTicket(ticketId);
    return EditedDocumentUtil.editedDocumentsOf({
      ticketId,
      sessionRecord,
      recordOf:          () => this.ticketRecordOf(ticketId),
      textOfContentHash: this.documentTextsOf(ticketId),
      ticketPhase:       this.ticketPhaseOf(ticketId),
      reviewIsOnOf:      (kind) => AppliedPipelineUtil.documentReviewIsOn(pipeline, kind),
    });
  }

  /**
   * Every version of each opened ticket's documents and of each other file its session record holds, so a file's agent edits on any of
   * them, and the current version of each open ticket's own document, for read records.
   */
  documentTextsToRead(): { ticketId: string; fileName: string; version: string }[] {
    const wanted: { ticketId: string; fileName: string; version: string }[] = [];
    const want = (ticketId: string, fileName: string, version: string): void => {
      if (!wanted.some((candidate) => candidate.ticketId === ticketId && candidate.version === version)) wanted.push({ ticketId, fileName, version });
    };
    for (const [ticketId, reading] of this.ticketRecordReadings) {
      if (reading.verdict !== 'read' || this.ticketRecordById(ticketId) === undefined) continue;
      const ownName = this.ownDocumentNameOf(ticketId);
      const current = ownName === null ? null : ArtifactStepUtil.currentVersionOf(reading.record, ownName);
      if (current !== null) want(ticketId, current.fileName, current.version);
      for (const document of this.editedDocumentsOf(ticketId)?.documents ?? []) {
        for (const version of document.versions) want(ticketId, document.fileName, version.contentHash);
      }
      for (const fileName of Object.keys(this.artifactSessionRecordOf(ticketId)?.files ?? {})) {
        for (const version of EditedDocumentUtil.versionsOfFile(reading.record, fileName)) want(ticketId, fileName, version.contentHash);
      }
    }
    return wanted;
  }

  /** Every opened ticket's spec and plan, read live. */
  everyEditedDocuments(): EditedDocuments[] {
    return this.artifactSessionRecords.flatMap((sessionRecord) => this.editedDocumentsOf(sessionRecord.ticketNumber) ?? []);
  }

  /**
   * The ticket's own document's name: the first Delivers entry of its route's first step in its own version; `null` when that step
   * delivers no file by name.
   */
  ownDocumentNameOf(ticketId: string): string | null {
    const ticketPhase = this.ticketPhaseOf(ticketId);
    const entry = (ticketPhase.route === 'single-ticket' ? ticketPhase.ticket : ticketPhase.spec).delivers[0];
    return entry === undefined || entry.fileName.includes('*') ? null : entry.fileName;
  }

  /** The ticket's text: the current version of its own document once one is delivered and held, its request until then. */
  ticketTextOf(ticketId: string): string {
    const ticket = this.requireTicket(ticketId);
    const ownName = this.ownDocumentNameOf(ticketId);
    const record = this.ticketRecordOf(ticketId);
    const current = ownName === null || record === null ? null : ArtifactStepUtil.currentVersionOf(record, ownName);
    const texts = this.documentTextsOf(ticketId);
    if (current === null || !Object.hasOwn(texts, current.version)) return ticket.request;
    return texts[current.version] ?? ticket.request;
  }

  /** The Ticket phase of the ticket's own version; the one forge proposes while none is applied. */
  ticketPhaseOf(ticketId: string): TicketPhase {
    return (this.pipelineVersionOfTicket(ticketId)?.definition ?? this.appliedPipeline()?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf()).ticketPhase;
  }

  draftRecordById(draftId: string): Draft | undefined {
    return this.draftRecords.find((draft) => draft.id === draftId);
  }

  epicRecordByKey(epicKey: string): Epic | undefined {
    return this.epicRecords.find((epic) => epic.frontmatter.key === epicKey);
  }

  taskRecordById(taskId: number): Task | undefined {
    return this.progress.tasks.find((task) => task.id === taskId);
  }

  ticketRecordById(ticketId: string): Ticket | undefined {
    return this.ticketRecords.find((ticket) => ticket.frontmatter.id === ticketId);
  }

  /** The row the ticket's frontmatter `task` names, when the board holds it. */
  linkedTaskRecordOf(ticket: Readonly<Ticket>): Task | undefined {
    const { task } = ticket.frontmatter;
    return task === null ? undefined : this.taskRecordById(task);
  }

  /** Reads `3`, `#3` and `003` alike, as a typed reference may be any of them. */
  ticketRecordByReference(reference: string): Ticket | undefined {
    const ticketId = TicketIdUtil.parseTicketReference(reference);
    if (ticketId === null) return undefined;
    return this.ticketRecordById(ticketId);
  }

  ticketStatusById(): Map<string, TicketStatus> {
    return new Map(this.ticketRecords.map((candidate) => [candidate.frontmatter.id, candidate.frontmatter.status]));
  }

  /** The keys of the epics that carry a track mark now. */
  trackEpicKeys(): Set<string> {
    return new Set(this.epicRecords.flatMap((epic) => (epic.frontmatter.track === undefined ? [] : [epic.frontmatter.key])));
  }

  lineOfTicket(ticket: Readonly<Ticket>): TicketLine {
    return TicketLineUtil.lineOfTicket(ticket.frontmatter, this.trackEpicKeys());
  }

  /** Each ticket's status and line, as the dependency rule reads them. */
  dependencyStandingById(): Map<string, DependencyStanding> {
    const trackEpicKeys = this.trackEpicKeys();
    return new Map(this.ticketRecords.map((candidate) => [
      candidate.frontmatter.id,
      { status: candidate.frontmatter.status, line: TicketLineUtil.lineOfTicket(candidate.frontmatter, trackEpicKeys) },
    ]));
  }

  /** The track's merge-to-main ticket while it is neither delivered nor abandoned: the one record that the track is frozen. */
  openMergeToMainTicketIdOf(epicKey: string): string | null {
    const trackEpicKeys = this.trackEpicKeys();
    if (!trackEpicKeys.has(epicKey)) return null;
    const mergeTicket = this.ticketRecords.find(({ frontmatter }) => {
      const line = TicketLineUtil.lineOfTicket(frontmatter, trackEpicKeys);
      return line.kind === 'track' && line.epicKey === epicKey && line.merge === 'merge-to-main' && !SETTLED_TICKET_STATUSES.includes(frontmatter.status);
    });
    return mergeTicket?.frontmatter.id ?? null;
  }

  /** The track's merge job between the merged-tree pass that moved its Airlock slot to landing and its landing hold. */
  landingMergeJobOfTrack(epicKey: string, jobs: readonly Readonly<Job>[]): Readonly<Job> | undefined {
    const trackEpicKeys = this.trackEpicKeys();
    return jobs.find((job) => job.kind === 'merge' && job.airlock?.phase === 'landing' && job.ticketIds.some((ticketId) => {
      const ticket = this.ticketRecordById(ticketId);
      if (ticket === undefined) return false;
      const line = TicketLineUtil.lineOfTicket(ticket.frontmatter, trackEpicKeys);
      return line.kind === 'track' && line.epicKey === epicKey && line.merge !== 'merge-to-main';
    }));
  }

  /**
   * Where an agent's question request already stands, matched by its id against the job's answered requests and the open decisions and
   * incidents, so a replayed request is never asked twice; `null` when it was never asked.
   */
  questionRequestStanding(jobId: string | null, requestId: string): QuestionRequestStanding | null {
    const job = jobId === null ? undefined : this.progress.jobs?.find((candidate) => candidate.id === jobId);
    if (job?.answeredRequestIds.includes(requestId) === true) return { standing: 'answered' };
    const decision = this.progress.decisions?.find((candidate) => candidate.requestId === requestId);
    if (decision !== undefined) return { standing: 'open-decision', decision };
    const incident = this.progress.incidents?.find((candidate) => this.incidentRequestIdOf(candidate) === requestId);
    return incident === undefined ? null : { standing: 'open-incident', incident };
  }

  /** The request an incident was opened for, named by its facts, or `null` for one no question opened. */
  incidentRequestIdOf(incident: Pick<Incident, 'facts'>): string | null {
    return Object.hasOwn(incident.facts, REQUEST_ID_FACT) ? incident.facts[REQUEST_ID_FACT] ?? null : null;
  }

  requireTask(taskId: number): Task {
    const task = this.taskRecordById(taskId);
    if (task === undefined) throw new BoardRefusal({ reason: 'unknown-task', taskId });
    return task;
  }

  /**
   * The pipeline as stored or as this hold applied it, with the board settings as stored or as this hold set them; `null` while no version
   * is applied, or the versions or the settings cannot be read, which reads as no gates set.
   */
  appliedPipeline(): AppliedPipeline | null {
    const written = this.pipelineRecordWrites;
    const reading = AppliedPipelineUtil.readingOf(this.pipelineRecords);
    const stored  = reading.verdict === 'readable' ? reading.appliedPipeline : null;
    if (written.appliedVersion === null && written.boardSettings === null) return stored;
    const settingsAreUnreadable = reading.verdict === 'older' || reading.verdict === 'malformed';
    const definition = written.appliedVersion?.definition ?? stored?.definition ?? null;
    if (definition === null || (written.appliedVersion === null && settingsAreUnreadable)) return null;
    return { definition, boardSettings: written.boardSettings ?? stored?.boardSettings ?? { formatVersion: BOARD_SETTINGS_FORMAT_VERSION } };
  }

  /** Every applied version, lowest number first, with one this hold applied last; none while the stored versions cannot be read. */
  pipelineVersionsSoFar(): readonly PipelineVersionRecord[] {
    const reading = this.pipelineRecords.versionsReading;
    const stored = reading.verdict === 'readable' ? reading.versions : [];
    const appliedInThisHold = this.pipelineRecordWrites.appliedVersion;
    return appliedInThisHold === null ? stored : [...stored, appliedInThisHold];
  }

  /**
   * The version a ticket runs its Ticket phase and reads its lists from: the one it was filed under, else the lowest that exists, which a
   * ticket filed before any version or across a setup again over an unreadable pipeline runs under. `null` while none is applied.
   */
  pipelineVersionOfTicket(ticketId: string): PipelineVersionRecord | null {
    return TicketPipelineVersionUtil.versionOfTicketOf(this.pipelineVersionsSoFar(), this.requireTicket(ticketId).frontmatter.pipelineVersion);
  }

  /** Whether the version the ticket runs on has a review phase. */
  reviewPhaseIsOnFor(ticketId: string): boolean {
    return AppliedPipelineUtil.reviewOf(this.pipelineOfTicket(ticketId)) !== null;
  }

  /**
   * Whether the ticket's build goes on to a review: always for a track-merge ticket, else as its own version's review phase says. A ticket
   * the board does not hold reads the applied version, as its gates do.
   */
  reviewIsSetFor(ticketId: string): boolean {
    const ticket = this.ticketRecordById(ticketId);
    const pipeline = ticket === undefined ? this.appliedPipeline() : this.pipelineOfTicket(ticketId);
    return AppliedPipelineUtil.ticketReviewOf(pipeline, ticket?.frontmatter.trackMerge) !== null;
  }

  /**
   * The pipeline of a ticket's Ticket phase, its route and its switches: the definition of the ticket's own version with the board settings
   * as applied; `null` while no pipeline is applied, which reads as no gates set.
   */
  pipelineOfTicket(ticketId: string): AppliedPipeline | null {
    return TicketPipelineVersionUtil.pipelineOfTicketOf(this.appliedPipeline(), this.pipelineVersionsSoFar(), this.requireTicket(ticketId).frontmatter.pipelineVersion);
  }

  /** With no pipeline applied, merge approval is off. */
  mergeApprovalIsOn(): boolean {
    return AppliedPipelineUtil.approvalIsOn(this.appliedPipeline(), 'merge');
  }

  /** Merge approval holds only landings on the main line: nothing reaches main from a track but through its Merge to main. */
  mergeApprovalAppliesTo(target: string, mainLine: string): boolean {
    return this.mergeApprovalIsOn() && target === mainLine;
  }

  /** A ticket's review switch, read from its own version; with no pipeline applied, ticket review is on. */
  ticketReviewIsOn(ticketId: string): boolean {
    return AppliedPipelineUtil.approvalIsOn(this.pipelineOfTicket(ticketId), 'tickets');
  }

  assistantIsOn(): boolean {
    return this.appliedPipeline()?.boardSettings.assistant === true;
  }

  /** A caller hands in an id it resolved itself, so a miss here is a programming error rather than a refusal to word. */
  requireTicket(ticketId: string): Ticket {
    const ticket = this.ticketRecordById(ticketId);
    if (ticket === undefined) throw new Error(`The board holds no ticket #${ticketId}.`);
    return ticket;
  }

  fileTask(filing: TaskFiling): Task {
    const task = TaskRecordUtil.filedTaskOf(this.takeNextTaskId(), filing);
    this.progress.tasks.push(task);
    return task;
  }

  removeTaskRecord(task: Task): void {
    this.progress.tasks.splice(this.progress.tasks.indexOf(task), 1);
  }

  /** Callers hold the record across a move, so the moved row is written into the same object; a key it keeps stays where the file stores it. */
  transitionTaskInPlace(task: Task, status: TaskStatus, at: string): void {
    const transitioned = TaskRecordUtil.transitionedTaskOf(task, status, at);
    for (const key of Object.keys(task)) {
      if (!Object.hasOwn(transitioned, key)) Reflect.deleteProperty(task, key);
    }
    Object.assign(task, transitioned);
  }

  /** An existing row comes back untouched, so a row a forced link deliberately moved is never taken back. */
  ensureTaskForTicket(ticket: Ticket, at: string): Task {
    const linkedTask = this.linkedTaskRecordOf(ticket);
    if (linkedTask !== undefined) return linkedTask;

    const { frontmatter } = ticket;
    const filed           = this.fileTask({
      name:    TicketChartUtil.rowNameOf(frontmatter),
      ticket:  frontmatter.id,
      status:  'committed',
      filedAt: at,
    });
    frontmatter.task = filed.id;
    return filed;
  }

  /** `ensureTaskForTicket`, except that a rowless ticket staying off the chart is given no row and `null` comes back. */
  ensureTaskForTicketOnTheChart(ticket: Ticket, at: string): Task | null {
    if (this.linkedTaskRecordOf(ticket) === undefined && TicketChartUtil.ticketStaysOffTheChart(ticket.frontmatter)) return null;
    return this.ensureTaskForTicket(ticket, at);
  }

  /** A row in the ticket's own status spanning its stamps, filed for a ticket that has none by a clearing and by a raised priority. */
  seedTaskFromTicket(ticket: Ticket): void {
    ticket.frontmatter.task = this.fileTask(TicketChartUtil.seededFilingOf(ticket.frontmatter)).id;
  }

  /** The counter is stored and never wound back, so a row removal or a clearing cannot hand a live row's id to a new one. */
  private takeNextTaskId(): number {
    const highestExistingId  = this.progress.tasks.reduce((highest, task) => Math.max(highest, task.id), 0);
    const allocated          = Math.max(this.progress.nextTaskId, highestExistingId + 1);
    this.progress.nextTaskId = allocated + 1;
    return allocated;
  }
}
