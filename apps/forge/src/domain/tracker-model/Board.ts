/**
 * The tracker's aggregate for one invocation and the one domain class callers use: the compound changes to rows and tickets, the queries
 * over them, and which tickets it changed. It does no I/O, logs through the `Logger` and refuses with a `BoardRefusal`; it changes the
 * records it was handed in place. Each rule lives in the module beside it that the method hands it to.
 */
import type {
  AgentChoice,
  AgentStopRecorded,
  EntityAssignment,
  ConcurrencyLimitSet,
  DraftChanged,
  DraftClaimChanged,
  EpicChanged,
  EpicEdited,
  GateProfileChanged,
  DecisionAnswered,
  DecisionClosed,
  DecisionOpened,
  IncidentClosed,
  IncidentEscalated,
  IncidentOpened,
  JobChanged,
  LifecycleAdvanced,
  Logged,
  NeedDeclared,
  PipelineApplyChanged,
  PipelineChanged,
  PipelineSetupChanged,
  PipelineSetupStartedOver,
  ReviewBarRequest,
  ReviewBarStarted,
  ReviewRecorded,
  ReviewRecording,
  TaskAddition,
  TaskAnnotation,
  TaskCorrection,
  TicketChanged,
  TicketClaim,
  TicketDependenciesChanged,
  TicketEpicsChanged,
  TicketMoved,
  TicketMoveRequest,
  TicketRelease,
  TicketsClaimed,
  DraftsSubmitted,
  TicketsReadied,
  TicketsReleased,
  TokenCredit,
  TrackerCleared,
  HephaestusStateSet
}                                                           from './@types/BoardChanges.ts';
import type { Concurrency, DispatchCapacity }                 from './@types/Concurrency.ts';
import type { Decision, DecisionAnswerForm, DecisionOpening } from './@types/Decision.ts';
import type {
  Draft,
  DraftNoteAddition,
  DraftOpening,
  DraftQuestionAsking,
  DraftState,
  DraftSummary
}                                                           from './@types/Draft.ts';
import type {
  Epic,
  EpicAddition,
  EpicEdit,
  EpicRollup
}                                                           from './@types/Epic.ts';
import type { GatePhase, GateRunStamp } from './@types/GatePhase.ts';
import type {
  GateProfileRequest,
  GateProfileRun,
  GateProfileRunEnd,
  GateProfilesReading,
  GateProfiles as StoredGateProfiles,
  GateToProfile
} from './@types/GateProfile.ts';
import type {
  Incident,
  IncidentDefaultCause,
  IncidentDeliveryTurn,
  IncidentMove,
  IncidentOpening
}                                              from './@types/Incident.ts';
import type {
  InterruptionCause,
  Job,
  JobEnding,
  JobEventCursor,
  JobLaunch,
  JobNotLaunched,
  JobOutcome,
  JobStopMode,
  LostLineKind,
  Airlock,
  HephaestusStopReason,
  PictureReference,
  PipelineStepRun,
  LiveDocumentAgent
} from './@types/Job.ts';
import type { LaunchSlots }                          from './@types/LaunchSlots.ts';
import type { LifecycleLimits, LifecycleThresholds } from './@types/LifecycleLimits.ts';
import type {
  AgentUsage,
  HatchAppliedRecord,
  LogRecord,
  LogRecordFieldsOf
} from './@types/LogRecord.ts';
import type { DeclaredNeed, NeedDeclaration } from './@types/Need.ts';
import type { QuestionOptionNotes }           from './@types/OptionConsequences.ts';
import type {
  EntityKey,
  Pipeline,
  PipelineAgent,
  PipelineApproval,
  PipelineBilling,
  PipelineGate,
  PipelineStep,
  PipelineTool,
  TicketWritingRoute
} from './@types/Pipeline.ts';
import type {
  ApplyFinishing,
  ApplyHolding,
  ApplyMainReading,
  ApplyRefusal,
  ApplyRequesting,
  ConstitutionEdit,
  ConstitutionSetting,
  ConstitutionSourcesReading,
  DraftEditRequest,
  EntityChangeRefusalReason,
  TrackChangeRefusalReason,
  OfferedBillingModesOf,
  PipelineCheckEnding,
  PipelineCheckStart,
  PipelineSetup,
  PipelineSetupLevel,
  PipelineSetupLevelAway,
  PipelineSetupOpening,
  PipelineSetupReading,
  PipelineSetupStep,
  ResearchFindingRecording,
  SetupQuestionAsking,
  SetupQuestionReply,
  SetupQuestionStep,
  SnapshotRefusal,
  StoredConstitutionSources
} from './@types/PipelineSetup.ts';
import type { DecisionDraft, DecisionWording, PlaybookObservations } from './@types/PlaybookStep.ts';
import type {
  DisplayState,
  Task,
  TaskStatus,
  TicketStage
} from './@types/Task.ts';
import type {
  ReadinessGap,
  ReadyTicket,
  Ticket,
  TicketPriority,
  TicketSize,
  TicketStatus
}                                                         from './@types/Ticket.ts';
import type { LoadedTicketDocumentRecord } from './@types/TicketDocument.ts';
import type { TicketForecast }             from './@types/TicketForecast.ts';
import type {
  TicketLine,
  TicketLineChoice,
  TrackCommandKind,
  TrackFacts,
  TrackKind,
  TrackMergeKind
}                                                         from './@types/Track.ts';
import type { HephaestusState, TrackerProgress, ViewRange } from './@types/TrackerProgress.ts';
import { AgentQuestions }                                   from './AgentQuestions.ts';
import {
  type MergeCandidate,
  type MergeLanding,
  AirlockClaims,
  type AirlockClaim,
  type BranchTreeOf,
  type ConstitutionCommitSlotClaim,
  type MergeTargetOf,
  type TicketAwaitingGreen
}                                              from './AirlockClaims.ts';
import { BoardRecords }                                  from './BoardRecords.ts';
import { type BoardRefusalDetail }                       from './BoardRefusal.ts';
import { Decisions }                                     from './Decisions.ts';
import { DispatchQueries }                               from './DispatchQueries.ts';
import { DisplayQueries }                                from './DisplayQueries.ts';
import { DraftContents }                                 from './DraftContents.ts';
import { Drafts }                                        from './Drafts.ts';
import { Epics }                                         from './Epics.ts';
import { Findings }                                      from './Findings.ts';
import { GateProfiles }                                  from './GateProfiles.ts';
import { IncidentMoves }                                 from './IncidentMoves.ts';
import type { IncidentEscalation }                       from './Incidents.ts';
import { Incidents }                                     from './Incidents.ts';
import { IntakeCloses }                                  from './IntakeCloses.ts';
import { JobControls }                                   from './JobControls.ts';
import type { JobMoveOptions, SteppedJobState }          from './Jobs.ts';
import { Jobs }                                          from './Jobs.ts';
import type { Logger }                                   from './Logger.ts';
import { MergeQueueMarks }                               from './MergeQueueMarks.ts';
import { MoveOffers, type JobOffers, type TicketOffers } from './MoveOffers.ts';
import { Needs }                                         from './Needs.ts';
import { PipelineSetupApplies }                          from './PipelineSetupApplies.ts';
import { PipelineSetupChecks }                           from './PipelineSetupChecks.ts';
import { PipelineSetupConstitutions }                    from './PipelineSetupConstitutions.ts';
import { PipelineSetupDraftEdits }                       from './PipelineSetupDraftEdits.ts';
import { PipelineSetupRecord }                           from './PipelineSetupRecord.ts';
import { PipelineSetups }                                from './PipelineSetups.ts';
import { PlaybookMoves }                                 from './PlaybookMoves.ts';
import { ReviewBars }                                    from './ReviewBars.ts';
import type { ReviewStatisticsReport }                   from './ReviewStatistics.ts';
import { ReviewStatistics }                              from './ReviewStatistics.ts';
import { TaskRows }                                      from './TaskRows.ts';
import { TicketClaims }                                  from './TicketClaims.ts';
import { TicketDependencies }                            from './TicketDependencies.ts';
import { TicketDocuments }                               from './TicketDocuments.ts';
import type { TicketEdit, TicketEdited }                 from './TicketEdits.ts';
import { TicketEdits }                                   from './TicketEdits.ts';
import { TicketForecasts }                               from './TicketForecasts.ts';
import { TicketLinks }                                   from './TicketLinks.ts';
import { TicketMoves, type WorkFilesOf }                 from './TicketMoves.ts';
import { TicketSettings }                                from './TicketSettings.ts';
import { TicketStageRows }                               from './TicketStageRows.ts';
import { TokenCredits }                                  from './TokenCredits.ts';
import { TrackerChanges }                                from './TrackerChanges.ts';
import { Tracks }                                        from './Tracks.ts';
import { DEFAULT_TICKET_WRITING_ROUTE }                  from './constants/PipelineDefaults.ts';
import type { MergeForecast }                            from './utils/MergeQueueUtil.ts';
import { OptionConsequencesUtil }                        from './utils/OptionConsequencesUtil.ts';
import { PipelineUtil }                                  from './utils/PipelineUtil.ts';

export interface BoardInput {
  progress:                     TrackerProgress;
  tickets:                      Ticket[];
  epics:                        Epic[];
  /** Absent for a caller that reads no drafts, which reads as none. */
  drafts?:                      Draft[];
  logger:                       Logger;
  /** The log as stored, which orders the ready tickets by readiness; absent reads as an empty log. */
  storedLogRecords?:            readonly LogRecord[];
  /** The stored pipeline; absent or `null` when none is stored or it could not be read, which reads as no gates set. */
  pipeline?:                    Pipeline | null;
  /** `pipeline-setup.json` as read; absent reads as no open record. */
  pipelineSetup?:               PipelineSetupReading;
  /** `gate-profiles.json` as read; absent reads as no run. */
  gateProfiles?:                GateProfilesReading;
  /** `constitution-sources.json` as read; absent reads as none stored. */
  constitutionSources?:         ConstitutionSourcesReading;
  /** The tickets' documents records, each with its version texts; absent reads as none. */
  ticketDocumentRecords?:       LoadedTicketDocumentRecord[];
  /** The tickets whose documents record could not be read: held and never ready, as their documents cannot be judged. */
  unreadableTicketDocumentIds?: readonly string[];
}

export class Board {
  private readonly records: BoardRecords;

  private readonly trackerChanges: TrackerChanges;

  private readonly taskRows: TaskRows;

  private readonly tokenCredits: TokenCredits;

  private readonly ticketMoves: TicketMoves;

  private readonly ticketDependencies: TicketDependencies;

  private readonly ticketLinks: TicketLinks;

  private readonly ticketSettings: TicketSettings;

  private readonly ticketClaims: TicketClaims;

  private readonly ticketEdits: TicketEdits;

  private readonly tracks: Tracks;

  private readonly reviewBars: ReviewBars;

  private readonly dispatchQueries: DispatchQueries;

  private readonly displayQueries: DisplayQueries;

  private readonly reviewStatistics: ReviewStatistics;

  private readonly epicRules: Epics;

  private readonly draftRules: Drafts;

  private readonly draftContents: DraftContents;

  private readonly setupRecord: PipelineSetupRecord;

  private readonly pipelineSetups: PipelineSetups;

  private readonly setupConstitutions: PipelineSetupConstitutions;

  private readonly setupDraftEdits: PipelineSetupDraftEdits;

  private readonly setupChecks: PipelineSetupChecks;

  private readonly setupApplies: PipelineSetupApplies;

  private readonly gateProfiles: GateProfiles;

  private readonly jobRules: Jobs;

  private readonly mergeQueueMarks: MergeQueueMarks;

  private readonly ticketStageRows: TicketStageRows;

  private readonly airlockClaims: AirlockClaims;

  private readonly decisionRules: Decisions;

  private readonly incidentRules: Incidents;

  private readonly agentQuestions: AgentQuestions;

  private readonly jobControls: JobControls;

  private readonly needRules: Needs;

  private readonly incidentMoves: IncidentMoves;

  private readonly ticketDocumentRules: TicketDocuments;

  private readonly findings: Findings;

  private readonly ticketForecasts: TicketForecasts;

  private readonly moveOffers: MoveOffers;

  private readonly intakeCloses: IntakeCloses;

  private readonly playbookMoves: PlaybookMoves;

  constructor(input: BoardInput) {
    this.records            = new BoardRecords(input.progress, input.tickets, input.epics, input.drafts ?? [], input.logger, input.storedLogRecords ?? [], input.pipeline ?? null,
      input.pipelineSetup ?? { verdict: 'absent' }, input.gateProfiles ?? { verdict: 'absent' }, input.constitutionSources ?? { verdict: 'absent' },
      input.ticketDocumentRecords ?? [], input.unreadableTicketDocumentIds ?? []);
    this.reviewBars         = new ReviewBars(this.records);
    this.tracks             = new Tracks(this.records, {
      addEpic:        (addition, at) => this.epicRules.addEpic(addition, at),
      fileTicket:     (ticket, at) => this.ticketMoves.fileTicket(ticket, at),
      moveTicket:     (ticketId, targetStatus, request, at) => this.ticketMoves.moveTicket(ticketId, targetStatus, request, at),
      releaseTickets: (ticketIds, release, at) => this.ticketMoves.releaseTickets(ticketIds, release, at),
    });
    this.dispatchQueries    = new DispatchQueries(this.records);
    this.displayQueries     = new DisplayQueries(this.records, this.reviewBars);
    this.reviewStatistics   = new ReviewStatistics(this.records, this.reviewBars);
    this.ticketDependencies = new TicketDependencies(this.records);
    this.ticketLinks        = new TicketLinks(this.records);
    this.ticketMoves        = new TicketMoves(this.records, this.reviewBars, this.ticketDependencies, this.tracks);
    this.ticketDocumentRules = new TicketDocuments(this.records, (ticketId, judges, at) => this.ticketMoves.readyDraftTickets(
      [ticketId], judges.bodyGapsOf, at, ['draft'], judges.workFilesOf
    ).logged);
    this.ticketClaims       = new TicketClaims(this.records, this.ticketMoves, this.reviewBars, this.dispatchQueries);
    this.ticketSettings     = new TicketSettings(this.records);
    this.ticketEdits        = new TicketEdits(this.records);
    this.taskRows           = new TaskRows(this.records);
    this.tokenCredits       = new TokenCredits(this.records, this.reviewBars);
    this.trackerChanges     = new TrackerChanges(this.records, this.dispatchQueries);
    this.epicRules          = new Epics(this.records, this.displayQueries, this.tracks);
    this.draftRules         = new Drafts(this.records);
    this.draftContents      = new DraftContents(this.records, this.draftRules);
    this.setupRecord        = new PipelineSetupRecord(this.records);
    this.gateProfiles       = new GateProfiles(this.records, this.setupRecord);
    this.jobRules           = new Jobs(this.records, this.ticketDocumentRules);
    this.mergeQueueMarks    = new MergeQueueMarks(this.records, (ticketId) => this.tracks.protoTrackKeyOf(ticketId));
    this.decisionRules      = new Decisions(this.records);
    this.ticketStageRows    = new TicketStageRows(this.records, this.reviewBars, this.decisionRules);
    this.airlockClaims    = new AirlockClaims(this.records, this.jobRules, this.mergeQueueMarks);
    this.pipelineSetups     = new PipelineSetups(this.records, this.setupRecord, this.trackerChanges, this.jobRules);
    this.setupConstitutions = new PipelineSetupConstitutions(this.records, this.setupRecord);
    this.setupDraftEdits    = new PipelineSetupDraftEdits(this.records, this.setupRecord);
    this.setupChecks        = new PipelineSetupChecks(this.records, this.setupRecord);
    this.incidentRules      = new Incidents(this.records, this.decisionRules);
    this.agentQuestions     = new AgentQuestions(this.records, this.jobRules, this.decisionRules, this.ticketSettings, this.ticketEdits, this.ticketDocumentRules);
    this.jobControls        = new JobControls(this.records, this.jobRules, this.decisionRules, this.ticketSettings, this.agentQuestions);
    this.setupApplies       = new PipelineSetupApplies(this.records, this.setupRecord, this.trackerChanges, this.decisionRules, this.jobRules, this.jobControls);
    this.needRules          = new Needs(this.records, this.jobRules);
    this.findings           = new Findings(this.records, this.jobRules, this.ticketDependencies, this.ticketMoves);
    this.ticketForecasts    = new TicketForecasts(this.records, this.jobRules, this.mergeQueueMarks);
    this.moveOffers         = new MoveOffers(this.records, this.ticketMoves, this.jobRules, this.mergeQueueMarks);
    this.incidentMoves      = new IncidentMoves({
      records:        this.records,
      incidentRules:  this.incidentRules,
      decisionRules:  this.decisionRules,
      agentQuestions: this.agentQuestions,
      ticketSettings: this.ticketSettings,
      jobRules:       this.jobRules,
      endJob:         (jobId, ending, at) => this.endJob(jobId, ending, at),
      requestFresh:   (jobId, at) => this.jobControls.requestJobStop(jobId, 'fresh', at),
      stopParkedJob:  (jobId, parkedEnding, at) => this.jobControls.stopParkedJob(jobId, parkedEnding, at),
    });
    this.intakeCloses       = new IntakeCloses(this.records, this.jobRules, this.jobControls, this.ticketMoves, this.ticketDocumentRules);
    this.playbookMoves      = new PlaybookMoves({
      records:            this.records,
      jobRules:           this.jobRules,
      jobControls:        this.jobControls,
      decisionRules:      this.decisionRules,
      incidentRules:      this.incidentRules,
      incidentMoves:      this.incidentMoves,
      dispatchQueries:    this.dispatchQueries,
      mergeQueueMarks:    this.mergeQueueMarks,
      ticketSettings:     this.ticketSettings,
      ticketDependencies: this.ticketDependencies,
      trackerChanges:     this.trackerChanges,
      endJob:             (jobId, ending, at) => this.endJob(jobId, ending, at),
    });
  }

  /** Refuses `unknown-incident` or `incident-closed`. */
  requireOpenIncident(incidentId: string): Readonly<Incident> {
    return this.incidentRules.requireOpenIncident(incidentId);
  }

  /** Records a finding under an open incident, which stays open. */
  noteIncident(incidentId: string, text: string, at: string): Logged {
    return this.incidentMoves.noteIncident(incidentId, text, at);
  }

  /** Answers a `system-question` or `malformed-ticket`: its waiting job takes the answer, and a malformed ticket's goes under `## Questions`. */
  answerIncident(incidentId: string, text: string, at: string): Logged {
    return this.incidentMoves.answerIncident(incidentId, text, at);
  }

  /**
   * Holds `parked:<kind>`, stops the incident's waiting job, or the build or review job of an unreadable file, and opens a `parked` decision
   * to User, carrying the agent's questions.
   */
  parkTicket(ticketId: string, reason: string, incidentId: string | null, at: string): Logged {
    return this.incidentMoves.parkTicket(ticketId, reason, incidentId, at);
  }

  /** User's stop, wind-down or fresh agent; `stop` and `wind-down` hold the job's ticket in this hold. */
  requestJobStop(jobId: string, mode: JobStopMode, at: string): JobChanged {
    return this.jobControls.requestJobStop(jobId, mode, at);
  }

  /** Asks every Assistant not yet asked to stop to wind down, as the switch going off does. */
  windDownAssistants(at: string): Logged {
    return this.jobControls.windDownAssistants(at);
  }

  /** Pauses the board, then stops or winds down every live build, review and product-owner job. */
  stopAllJobs(mode: Exclude<JobStopMode, 'fresh'>, at: string): Logged {
    const pause = (): readonly LogRecord[] => (this.hephaestusState() === 'paused' ? [] : this.setHephaestusState('paused', at).logged);
    return this.jobControls.stopAllJobs(mode, pause, at);
  }

  messageJob(jobId: string, text: string, pictures: readonly PictureReference[], at: string): JobChanged {
    return this.jobControls.messageJob(jobId, { text, pictures, sender: 'user' }, at);
  }

  refuseAChatTurnUnderAnIncident(jobId: string): void {
    this.jobControls.refuseAChatTurnUnderAnIncident(jobId);
  }

  /** Hephaestus's wording of User's setup move for the pipeline agent: delivered like User's message, never read as User's words. */
  messageJobAsHephaestus(jobId: string, text: string, at: string): JobChanged {
    return this.jobControls.messageJob(jobId, { text, pictures: [], sender: 'hephaestus' }, at);
  }

  startIntake(text: string, pictures: readonly PictureReference[], at: string): JobChanged {
    return this.jobControls.startIntake(text, pictures, at);
  }

  closeIntake(
    jobId: string,
    proposedDraftSets: readonly (readonly string[])[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    at: string,
    workFilesOf?: WorkFilesOf,
    route: TicketWritingRoute = DEFAULT_TICKET_WRITING_ROUTE,
  ): JobChanged {
    return this.intakeCloses.closeIntake(jobId, proposedDraftSets, readinessGapsOf, at, workFilesOf, route);
  }

  /** The product owner's short title for its intake, kept on the job and logged `intake-titled`. */
  titleIntake(jobId: string, title: string, at: string): JobChanged {
    return this.jobControls.titleIntake(jobId, title, at);
  }

  /** An agent's notes for the options of a question it is about to ask, kept on its job until the question opens a decision. */
  noteQuestionOptions(jobId: string, notes: unknown): JobChanged {
    return this.jobControls.noteQuestionOptions(jobId, notes);
  }

  /**
   * A build job's need for another entity, kept for Hephaestus to file as that entity's ticket. `readinessGapsOf` reads the body as
   * `ticket ready` does.
   */
  declareNeed(jobId: string, declaration: NeedDeclaration, readinessGapsOf: (body: string) => readonly ReadinessGap[]): NeedDeclared {
    return this.needRules.declareNeed(jobId, declaration, readinessGapsOf);
  }

  /** The needs build jobs declared, in declaring order. */
  needs(): readonly Readonly<DeclaredNeed>[] {
    return this.needRules.needs();
  }

  /** The job's needs, taken off the board for Hephaestus to file. */
  takeNeedsOf(jobId: string): DeclaredNeed[] {
    return this.needRules.takeNeedsOf(jobId);
  }

  /** Removes and gives back the job's notes for the questions of one request, matched by each question's text. */
  takeQuestionOptionNotes(jobId: string, questionTexts: readonly string[]): QuestionOptionNotes[] {
    return this.jobRules.takeQuestionOptionNotes(jobId, (notes) => questionTexts.some((text) => OptionConsequencesUtil.notesAreForQuestion(notes, text)));
  }

  draftsFiledByIntakeOf(jobId: string): readonly Readonly<Ticket>[] {
    return this.intakeCloses.draftsFiledByIntakeOf(jobId);
  }

  /** Hephaestus's end of a closed intake: the job ends `closed`. */
  endIntakeJob(jobId: string, at: string): Logged {
    return { logged: this.endJob(jobId, { outcome: 'closed' }, at).logged };
  }

  /** A track level's agent carries no entity: its record's `openedAtTrack` scopes it. */
  startPipelineAgent(at: string, level?: PipelineSetupLevelAway): JobChanged {
    return this.jobControls.startPipelineAgent(at, level?.kind === 'entity' ? level.entityKey : undefined);
  }

  launchJob(launch: JobLaunch, at: string): JobChanged {
    return this.jobRules.launchJob(launch, at);
  }

  moveJob(jobId: string, targetState: SteppedJobState, at: string, options: JobMoveOptions = {}): JobChanged {
    return this.jobRules.moveJob(jobId, targetState, at, options);
  }

  interruptJob(jobId: string, cause: InterruptionCause, at: string): JobChanged {
    return this.jobRules.interruptJob(jobId, cause, at);
  }

  /** A ticket job ended `replaced` or `stopped` leaves its open questions on its ticket, held until User answers them. */
  endJob(jobId: string, ending: JobEnding, at: string): JobChanged {
    const ended = this.jobRules.endJob(jobId, ending, at);
    return { job: ended.job, logged: [...ended.logged, ...this.agentQuestions.rebindQuestionsOfEndedJob(ended.job, at)] };
  }

  setJobEventCursor(jobId: string, cursor: JobEventCursor): Readonly<Job> {
    return this.jobRules.setJobEventCursor(jobId, cursor);
  }

  addAnsweredRequestId(jobId: string, requestId: string): Readonly<Job> {
    return this.jobRules.addAnsweredRequestId(jobId, requestId);
  }

  setJobSlot(jobId: string, slot: Airlock | null): Readonly<Job> {
    return this.jobRules.setJobSlot(jobId, slot);
  }

  recordHephaestusStarted(versions: { codeVersion: string; installVersion: number }, at: string): Logged {
    return this.jobRules.recordHephaestusStarted(versions, at);
  }

  recordHephaestusStopped(reason: HephaestusStopReason, at: string): Logged {
    return this.jobRules.recordHephaestusStopped(reason, at);
  }

  recordStartClassified(start: LogRecordFieldsOf<'start-classified'>, at: string): Logged {
    return this.jobRules.recordStartClassified(start, at);
  }

  /**
   * User's resume of an interrupted job, or of one whose lost line waits, logged at its current child instance; refused `job-not-interrupted`
   * for any other. The move is the Playbook's next pass, under every hold a resume obeys, or the launch's, which runs the lost line again.
   */
  instructResume(jobId: string, at: string): Logged {
    return this.jobRules.recordJobResumeInstructed(jobId, at);
  }

  instructResumeOfEveryWaitingJob(limits: LifecycleThresholds, at: string): Logged {
    return this.jobControls.instructResumeOfEveryWaitingJob(limits, at);
  }

  /** A start found the job's install or gate line lost: the job keeps its state, and the line waits for User's resume. */
  recordLineLost(jobId: string, line: LostLineKind, cause: InterruptionCause, at: string): Logged {
    return this.jobRules.recordLineLost(jobId, line, cause, at);
  }

  lostLineAwaitsResume(job: Readonly<Job>): boolean {
    return this.jobControls.lostLineAwaitsResume(job);
  }

  instructResumeOfEveryNetworkOutageJob(at: string): Logged {
    return this.jobControls.instructResumeOfEveryNetworkOutageJob(at);
  }

  recordRestartFailed(failure: { successorCodeVersion: string; step: string; error: string }, at: string): Logged {
    return this.jobRules.recordRestartFailed(failure, at);
  }

  recordUsageLimitHit(jobId: string, limit: { window: string; resetsAt: string }, at: string): Logged {
    return this.jobRules.recordUsageLimitHit(jobId, limit, at);
  }

  recordDocumentSnapshotTouched(ticketId: string, touched: LogRecordFieldsOf<'ticket-document-snapshot-touched'>, at: string): Logged {
    return this.jobRules.recordDocumentSnapshotTouched(ticketId, touched, at);
  }

  recordHatchApplied(jobId: string, applied: LogRecordFieldsOf<'hatch-applied'>, at: string): Logged {
    return this.jobRules.recordHatchApplied(jobId, applied, at);
  }

  recordNeedDeclared(ticketId: string, need: LogRecordFieldsOf<'need-declared'>, at: string): Logged {
    return this.jobRules.recordNeedDeclared(ticketId, need, at);
  }

  hatchAppliedRecordOf(requestId: string): HatchAppliedRecord | null {
    return this.jobRules.hatchAppliedRecordOf(requestId);
  }

  setTicketMergeQueued(ticketId: string, queued: boolean, at: string): Readonly<Task> | null {
    return this.mergeQueueMarks.setTicketMergeQueued(ticketId, queued, at);
  }

  queueTicketForMerge(ticketId: string, target: string, headTree: string | null, at: string): Logged {
    return this.mergeQueueMarks.queueTicketForMerge(ticketId, target, headTree, at);
  }

  ticketIsMergeQueued(ticketId: string): boolean {
    return this.mergeQueueMarks.ticketIsMergeQueued(ticketId);
  }

  ticketStageOf(ticketId: string): TicketStage | null {
    return this.ticketStageRows.ticketStageOf(ticketId);
  }

  ticketSealsOf(ticketId: string): Readonly<Record<string, string>> {
    return this.ticketStageRows.ticketSealsOf(ticketId);
  }

  moveTicketStage(ticketId: string, stage: TicketStage, at: string): Logged {
    return this.ticketStageRows.moveTicketStage(ticketId, stage, at);
  }

  /** A crossing ticket's package change dropped or turned into a need: the package's seal is lifted, the ticket goes back to build. */
  moveTicketBackToBuild(ticketId: string, homeEntity: string, packageEntity: string, at: string): Logged {
    return this.ticketStageRows.moveTicketBackToBuild(ticketId, homeEntity, packageEntity, at);
  }

  /** The ticket no longer crosses into a package: its row's stage and seals go. */
  clearTicketStage(ticketId: string): void {
    this.ticketStageRows.clearTicketStage(ticketId);
  }

  returnTicketToThePackage(ticketId: string, packageEntity: string, decisionWordingOf: (draft: DecisionDraft) => DecisionWording, at: string): Logged {
    return this.ticketStageRows.returnTicketToThePackage(ticketId, packageEntity, decisionWordingOf, at);
  }

  /** Whether `returnTicketToThePackage` would open `second-return` rather than move the ticket into the package's build. */
  returnToThePackageIsASecondReturn(ticketId: string, packageEntity: string): boolean {
    return this.ticketStageRows.stageMoveIsASecondPackageReturn(ticketId, { name: 'package-build', entity: packageEntity });
  }

  sealTicketPackage(ticketId: string, packageEntity: string, seal: string, at: string): Logged {
    return this.ticketStageRows.sealTicketPackage(ticketId, packageEntity, seal, at);
  }

  ticketPackageReturnsOf(ticketId: string): number {
    return this.ticketStageRows.ticketPackageReturnsOf(ticketId);
  }

  closeStageReviewBars(ticketId: string, at: string): Logged {
    return this.ticketStageRows.closeStageReviewBars(ticketId, at);
  }

  greenIsCurrent(ticketId: string, headTree: string | null, phase: GatePhase | null, entitiesItMustName: readonly EntityKey[] = []): boolean {
    return this.mergeQueueMarks.greenIsCurrent(ticketId, headTree, phase, entitiesItMustName);
  }

  greenPhaseOf(ticketId: string): GatePhase | null {
    return this.mergeQueueMarks.greenPhaseOf(ticketId);
  }

  /** The pipeline a ticket's own work reads (`PipelineUtil.ticketPipelineOf`), its proto-track's set in place; `null` with none stored. */
  ticketPipelineOf(ticketId: string): Readonly<Pipeline> | null {
    const { pipeline } = this.records;
    return pipeline === null ? null : PipelineUtil.ticketPipelineOf(pipeline, this.records.ticketRecordById(ticketId)?.frontmatter.entity, this.protoTrackKeyOf(ticketId));
  }

  /** Whether the ticket's build goes on to a review: always for a track-merge ticket, else its entity's review or the pipeline's own. */
  reviewIsSetFor(ticketId: string): boolean {
    const frontmatter = this.records.ticketRecordById(ticketId)?.frontmatter;
    return PipelineUtil.ticketReviewOf(this.records.pipeline, frontmatter?.entity, frontmatter?.trackMerge) !== null;
  }

  ticketLineOf(ticketId: string): TicketLine {
    return this.tracks.ticketLineOf(ticketId);
  }

  trackOfTicket(ticketId: string): string | null {
    return this.tracks.trackOfTicket(ticketId);
  }

  /** The proto-track whose gate set the ticket runs; null runs the board's (main line, normal track, merge-to-main ticket). */
  protoTrackKeyOf(ticketId: string): string | null {
    return this.tracks.protoTrackKeyOf(ticketId);
  }

  trackEpics(): readonly Readonly<Epic>[] {
    return this.tracks.trackEpics();
  }

  trackFactsOf(epicKey: string): TrackFacts | null {
    return this.tracks.trackFactsOf(epicKey);
  }

  trackIsFrozen(epicKey: string): boolean {
    return this.tracks.trackIsFrozen(epicKey);
  }

  /** Epics with `mergedToMainAt` and no open ticket or job left on their former branch, for the cleanup after a start. */
  mergedTrackKeysAwaitingCleanup(): readonly string[] {
    return this.tracks.mergedTrackKeysAwaitingCleanup(this.jobs());
  }

  /** The stored pipeline with the ticket's proto-track set in place of the board's gates and phases; the board's for every other ticket. */
  lineGatePipelineOf(ticketId: string): Readonly<Pipeline> | null {
    return this.tracks.lineGatePipelineOf(ticketId);
  }

  /** The refusal a track command would meet now, without applying it; null when it would proceed. */
  trackCommandRefusalOf(epicKey: string, kind: TrackCommandKind): BoardRefusalDetail | null {
    return this.tracks.trackCommandRefusalOf(epicKey, kind, this.jobs());
  }

  setTicketLine(ticketIds: readonly string[], choice: TicketLineChoice, at: string): Logged {
    return this.tracks.setTicketLine(ticketIds, choice, at);
  }

  /** `ticket` is the fresh draft the caller allocated, titled and bodied by the track-merge wording; the Board files it committed. */
  fileTrackMergeTicket(epicKey: string, merge: TrackMergeKind, ticket: Ticket, at: string): Logged & { ticketId: string } {
    return this.tracks.fileTrackMergeTicket(epicKey, merge, ticket, at);
  }

  setTrackKind(epicKey: string, kind: TrackKind, afterTicketId: string | null, at: string): Logged {
    return this.tracks.setTrackKind(epicKey, kind, afterTicketId, this.jobs(), at);
  }

  cancelPendingTrackKindSwitch(epicKey: string, at: string): Logged {
    return this.tracks.cancelPendingTrackKindSwitch(epicKey, at);
  }

  landTicketOnTrack(ticketId: string, at: string): Logged {
    return this.tracks.landTicketOnTrack(ticketId, at);
  }

  deliverTrack(epicKey: string, mergeTicketId: string, landing: { branch: string; commit: string }, at: string): Logged {
    return this.tracks.deliverTrack(epicKey, mergeTicketId, landing, at);
  }

  /** A started crossing ticket on no track goes on a new normal track; Hephaestus's own path, refused for User. */
  putStartedTicketOnNewTrack(ticketId: string, epicKey: string, title: string, at: string): Logged {
    return this.tracks.putStartedTicketOnNewTrack(ticketId, epicKey, title, at);
  }

  setTicketMergeAccepted(ticketId: string, accepted: boolean, at: string): Logged & { changed?: false } {
    return this.mergeQueueMarks.setTicketMergeAccepted(ticketId, accepted, at);
  }

  ticketIsMergeAccepted(ticketId: string): boolean {
    return this.mergeQueueMarks.ticketIsMergeAccepted(ticketId);
  }

  recordMergeUpdated(ticketId: string, target: string, outcome: 'merged' | 'conflicted', at: string): Logged {
    return this.mergeQueueMarks.recordMergeUpdated(ticketId, target, outcome, at);
  }

  mergeApprovalIsOn(): boolean {
    return this.records.mergeApprovalIsOn();
  }

  /** Merge approval holds landings on the main line only, read with a job's landing target. */
  mergeApprovalAppliesTo(target: string, mainLine: string): boolean {
    return this.records.mergeApprovalAppliesTo(target, mainLine);
  }

  /** The live job working on the ticket, which a delivery by hand is refused for. */
  liveJobOfTicket(ticketId: string): Readonly<Job> | undefined {
    return this.moveOffers.liveJobOfTicket(ticketId);
  }

  mergeUpdateIsOpenTo(ticketId: string): boolean {
    return this.moveOffers.mergeUpdateIsOpenTo(ticketId);
  }

  refuseAMergeMoveWithApprovalOff(ticketId: string): void {
    this.mergeQueueMarks.refuseAMergeMoveWithApprovalOff(ticketId);
  }

  refuseAMergeAcceptOfATicketNotWaiting(ticketId: string, target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf): void {
    this.airlockClaims.refuseAMergeAcceptOfATicketNotWaiting(ticketId, target, targetOf, branchTreeOf);
  }

  refuseAMergeUpdateOfATicketNotWaiting(ticketId: string): void {
    this.moveOffers.refuseAMergeUpdateOfATicketNotWaiting(ticketId);
  }

  /** User's moves the ticket accepts now; `mergeWait` is git's prediction while it waits for merge, as the merge queue read it. */
  ticketOffersOf(ticketId: string, mergeWait: MergeForecast | null): TicketOffers {
    return this.moveOffers.ticketOffersOf(ticketId, mergeWait);
  }

  jobOffersOf(jobId: string): JobOffers {
    return this.moveOffers.jobOffersOf(jobId);
  }

  airlockHolderOf(target: string): Readonly<Job> | undefined {
    return this.airlockClaims.slotHolderOf(target);
  }

  mergeCandidatesOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf): MergeCandidate[] {
    return this.airlockClaims.mergeCandidatesOf(target, targetOf, branchTreeOf);
  }

  ticketsWaitingForMergeOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf): MergeCandidate[] {
    return this.airlockClaims.ticketsWaitingForMergeOf(target, targetOf, branchTreeOf);
  }

  ticketsAwaitingGreenOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf): TicketAwaitingGreen[] {
    return this.airlockClaims.ticketsAwaitingGreenOf(target, targetOf, branchTreeOf);
  }

  claimAirlock(claim: AirlockClaim, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, at: string): JobChanged {
    return this.airlockClaims.claimAirlock(claim, targetOf, branchTreeOf, at);
  }

  /**
   * Launches the constitution commit job of the record's waiting Apply request, holding the main line's slot, and the request is
   * committing under it. Refuses `no-setup-open` or `no-apply-pending` without a waiting request, and `airlock-held` while a job holds the slot.
   */
  claimConstitutionCommitSlot(claim: ConstitutionCommitSlotClaim, at: string): JobChanged {
    this.setupApplies.requirePendingApply(claim.setupId);
    const claimed = this.airlockClaims.claimConstitutionCommitSlot(claim, at);
    this.setupApplies.attachApplyCommitJob(claim.setupId, claimed.job.id);
    return claimed;
  }

  /** Ends a constitution commit job; a request it was committing waits for the next job, unless the same hold holds or refuses it. */
  endConstitutionCommitJob(jobId: string, ending: JobEnding, at: string): JobChanged {
    const ended = this.endJob(jobId, ending, at);
    this.setupApplies.detachApplyCommitJob(jobId);
    return ended;
  }

  recordMergeLanded(jobId: string, landing: MergeLanding, at: string): Logged {
    return this.airlockClaims.recordMergeLanded(jobId, landing, at);
  }

  recordedLandingsOn(target: string): string[] {
    return this.airlockClaims.recordedLandingsOn(target);
  }

  /** The unsettled jobs, in launch order. */
  jobs(): readonly Readonly<Job>[] {
    return this.jobRules.jobs();
  }

  jobById(jobId: string): Readonly<Job> | undefined {
    return this.jobRules.jobById(jobId);
  }

  /** A job's kind and how it ended, read from the log; `undefined` while it is on the board, or for a job never launched. */
  endedJobOutcomeOf(jobId: string): { kind: Job['kind']; outcome: JobOutcome } | undefined {
    return this.jobRules.endedJobOutcomeOf(jobId);
  }

  openDecision(opening: DecisionOpening, at: string): DecisionOpened {
    return this.decisionRules.openDecision(opening, at);
  }

  answerDecision(decisionId: string, answers: readonly string[], at: string): DecisionAnswered {
    return this.agentQuestions.answerDecision(decisionId, answers, at);
  }

  /** `decide`'s forms: option letters per question, multi-select letters joined, or one free text for a one-question decision. */
  answerDecisionInForm(decisionId: string, form: DecisionAnswerForm, at: string): DecisionAnswered {
    return this.answerDecision(decisionId, this.agentQuestions.answersOf(decisionId, form), at);
  }

  escalateQuestionIncident(incidentId: string, at: string): IncidentEscalated {
    return this.incidentMoves.escalateQuestionIncident(incidentId, at);
  }

  /** Hephaestus's first start puts the v16 low `committed` tickets in `ready-for-review`, whatever the ticket review switch says. */
  submitFirstRunLeftovers(at: string): Logged {
    return this.findings.submitFirstRunLeftovers(at);
  }

  withdrawDecision(decisionId: string, reason: string, at: string): DecisionClosed {
    return this.decisionRules.withdrawDecision(decisionId, reason, at);
  }

  /** The open decisions for the user, in opening order. */
  decisions(): readonly Readonly<Decision>[] {
    return this.decisionRules.decisions();
  }

  decisionById(decisionId: string): Readonly<Decision> | undefined {
    return this.decisionRules.decisionById(decisionId);
  }

  openIncident(opening: IncidentOpening, at: string): IncidentOpened {
    return this.incidentRules.openIncident(opening, at);
  }

  markIncidentDelivered(incidentId: string, turn: IncidentDeliveryTurn): Readonly<Incident> {
    return this.incidentRules.markIncidentDelivered(incidentId, turn);
  }

  withdrawIncidentDelivery(incidentId: string): Readonly<Incident> {
    return this.incidentRules.withdrawIncidentDelivery(incidentId);
  }

  handleIncident(incidentId: string, move: IncidentMove, at: string): IncidentClosed {
    return this.incidentRules.handleIncident(incidentId, move, at);
  }

  defaultIncident(incidentId: string, cause: IncidentDefaultCause, at: string): IncidentClosed {
    return this.incidentRules.defaultIncident(incidentId, cause, at);
  }

  escalateIncident(incidentId: string, escalation: IncidentEscalation, at: string): IncidentEscalated {
    return this.incidentRules.escalateIncident(incidentId, escalation, at);
  }

  /** The open incidents for the Assistant, in opening order. */
  incidents(): readonly Readonly<Incident>[] {
    return this.incidentRules.incidents();
  }

  followPlaybook(limits: LifecycleLimits, observations: PlaybookObservations, decisionWordingOf: (draft: DecisionDraft) => DecisionWording): LifecycleAdvanced {
    return this.playbookMoves.followPlaybook(limits, observations, decisionWordingOf);
  }

  incidentById(incidentId: string): Readonly<Incident> | undefined {
    return this.incidentRules.incidentById(incidentId);
  }

  setChartRange(view: ViewRange, at: string): Logged {
    return this.trackerChanges.setChartRange(view, at);
  }

  setConcurrencyLimit(limit: number, at: string): ConcurrencyLimitSet {
    return this.trackerChanges.setConcurrencyLimit(limit, at);
  }

  setHephaestusState(state: HephaestusState, at: string): HephaestusStateSet {
    return this.trackerChanges.setHephaestusState(state, at);
  }

  setBranchNamespace(branchNamespace: string, at: string): Logged {
    return this.trackerChanges.setBranchNamespace(branchNamespace, at);
  }

  setPrepareStep(step: PipelineStep, at: string): PipelineChanged {
    return this.trackerChanges.setPrepareStep(step, at);
  }

  setReach(paths: readonly string[], at: string): PipelineChanged {
    return this.trackerChanges.setReach(paths, at);
  }

  addGate(gate: PipelineGate, at: string, phases: readonly GatePhase[] | null = null): PipelineChanged {
    return this.trackerChanges.addGate(gate, at, phases);
  }

  orderPhaseGates(phase: GatePhase, names: readonly string[], at: string): PipelineChanged {
    return this.trackerChanges.orderPhaseGates(phase, names, at);
  }

  setNoGates(at: string): PipelineChanged {
    return this.trackerChanges.setNoGates(at);
  }

  removeGate(name: string, at: string): PipelineChanged {
    return this.trackerChanges.removeGate(name, at);
  }

  setApproval(approval: PipelineApproval, on: boolean, at: string): PipelineChanged {
    return this.trackerChanges.setApproval(approval, on, at);
  }

  /** The board's switch for the Assistant: a pass boots one only while it is on. */
  setAssistant(on: boolean, at: string): PipelineChanged {
    return this.trackerChanges.setAssistant(on, at);
  }

  assistantIsOn(): boolean {
    return this.records.assistantIsOn();
  }

  setAgent(agent: PipelineAgent, billing: PipelineBilling | undefined, offeredBillingModesOf: OfferedBillingModesOf, at: string): Logged {
    return this.pipelineSetups.setAgent(agent, billing, offeredBillingModesOf, at);
  }

  /** The tools whose folders an agent's search path holds, in an open update's draft too; `null` follows the pipeline's programs again. */
  setTools(tools: readonly PipelineTool[] | null, at: string): PipelineChanged {
    const changed = this.trackerChanges.setTools(tools, at);
    this.pipelineSetups.followToolsChange(tools);
    return changed;
  }

  /** The agent named in the stored pipeline, else in the open setup record; `null` when neither names one. */
  agentOfForge(): PipelineAgent | null {
    return this.records.pipeline?.agent ?? this.pipelineSetup()?.agent ?? null;
  }

  recordNotLaunched(jobId: string, notLaunched: JobNotLaunched, at: string): JobChanged {
    return this.jobRules.recordNotLaunched(jobId, notLaunched, at);
  }

  /** User's look again, or a program that changed since the refusal: each refused launch, or each `isDue` picks, is tried again. */
  retryNotLaunched(at: string, isDue?: (job: Readonly<Job>) => boolean): Logged {
    return this.jobRules.retryNotLaunched(at, isDue);
  }

  recordPipelineJudgedBy(ticketId: string, greenTree: string | null, stamp: GateRunStamp | null, at: string): void {
    this.trackerChanges.recordPipelineJudgedBy(ticketId, greenTree, stamp, at);
  }

  recordWorktreeRepaired(ticketId: string, fields: LogRecordFieldsOf<'worktree-repaired'>, at: string): Logged {
    return this.trackerChanges.recordWorktreeRepaired(ticketId, fields, at);
  }

  refuseARepairOfAWorktreeInUse(ticketId: string): void {
    this.jobRules.refuseARepairOfAWorktreeInUse(ticketId);
  }

  recordGateRan(fields: LogRecordFieldsOf<'gate-ran'>, at: string): Logged {
    return this.trackerChanges.recordGateRan(fields, at);
  }

  recordPipelineStepsRan(stepRuns: readonly PipelineStepRun[], phase: GatePhase | null, at: string): Logged {
    return this.trackerChanges.recordPipelineStepsRan(stepRuns, phase, at);
  }

  recordNote(text: string, at: string): Logged {
    return this.trackerChanges.recordNote(text, at);
  }

  addTask(addition: TaskAddition, at: string): Readonly<Task> {
    return this.taskRows.addTask(addition, at);
  }

  moveTask(taskId: number, status: TaskStatus, request: { movesAnyway: boolean }, at: string): Readonly<Task> {
    return this.taskRows.moveTask(taskId, status, request, at);
  }

  correctTask(taskId: number, correction: TaskCorrection, request: { movesAnyway: boolean }): Readonly<Task> {
    return this.taskRows.correctTask(taskId, correction, request);
  }

  annotateTask(taskId: number, annotation: TaskAnnotation): Readonly<Task> {
    return this.taskRows.annotateTask(taskId, annotation);
  }

  removeTask(taskId: number): Readonly<Task> {
    return this.taskRows.removeTask(taskId);
  }

  recordAgentStop(usage: AgentUsage, credits: readonly TokenCredit[], at: string): AgentStopRecorded {
    return this.tokenCredits.recordAgentStop(usage, credits, at);
  }

  /** `track`, when given, is the existing track the ticket joins: it must be one, open, and goes first in the ticket's `epics`. */
  fileTicket(ticket: Ticket, at: string, track?: string): TicketChanged {
    this.tracks.refuseAFiling(ticket, track);
    this.tracks.placeOnRequestedTrack(ticket, track);
    this.epicRules.refuseUnknownEpicKeys(ticket.frontmatter.epics ?? []);
    this.ticketLinks.refuseUnworkableLinksOfAFiledTicket(ticket.frontmatter);
    return this.ticketMoves.fileTicket(ticket, at);
  }

  recordDependentFixFiled(ticketId: string, fix: LogRecordFieldsOf<'dependent-fix-filed'>, at: string): Logged {
    return this.trackerChanges.recordDependentFixFiled(ticketId, fix, at);
  }

  /** A `null` cause clears the link. */
  setTicketIntroducedBy(ticketId: string, causeTicketId: string | null, at: string): TicketChanged {
    return this.ticketLinks.setIntroducedBy(ticketId, causeTicketId, at);
  }

  addEpic(addition: EpicAddition, at: string): EpicChanged {
    return this.epicRules.addEpic(addition, at);
  }

  editEpic(epicKey: string, edit: EpicEdit, at: string): EpicEdited {
    return this.epicRules.editEpic(epicKey, edit, at);
  }

  removeEpic(epicKey: string, at: string): EpicChanged {
    return this.epicRules.removeEpic(epicKey, at);
  }

  setTicketEpics(ticketId: string, epicKeys: readonly string[], at: string): TicketEpicsChanged {
    return this.epicRules.setTicketEpics(ticketId, epicKeys, at);
  }

  addTicketEpics(ticketId: string, addedEpicKeys: readonly string[], at: string): TicketEpicsChanged {
    return this.epicRules.addTicketEpics(ticketId, addedEpicKeys, at);
  }

  removeTicketEpics(ticketId: string, removedEpicKeys: readonly string[], at: string): TicketEpicsChanged {
    return this.epicRules.removeTicketEpics(ticketId, removedEpicKeys, at);
  }

  openDraft(opening: DraftOpening, at: string): DraftChanged {
    return this.draftRules.openDraft(opening, at);
  }

  claimDraft(draftId: string, request: { owner: string; forces: boolean }, at: string): DraftClaimChanged {
    return this.draftRules.claimDraft(draftId, request, at);
  }

  releaseDraft(draftId: string, at: string): DraftClaimChanged {
    return this.draftRules.releaseDraft(draftId, at);
  }

  closeDraft(draftId: string, ticketReferences: readonly string[], at: string): DraftChanged {
    return this.draftRules.closeDraft(draftId, ticketReferences, at);
  }

  abandonDraft(draftId: string, reason: string, at: string): DraftChanged {
    return this.draftRules.abandonDraft(draftId, reason, at);
  }

  addDraftNote(draftId: string, addition: DraftNoteAddition, at: string): DraftChanged {
    return this.draftContents.addDraftNote(draftId, addition, at);
  }

  askDraftQuestion(draftId: string, asking: DraftQuestionAsking, at: string): DraftChanged {
    return this.draftContents.askDraftQuestion(draftId, asking, at);
  }

  answerDraftQuestion(draftId: string, questionId: string, answerText: string, at: string): DraftChanged {
    return this.draftContents.answerDraftQuestion(draftId, questionId, answerText, at);
  }

  dropDraftItem(draftId: string, itemId: string, at: string): DraftChanged {
    return this.draftContents.dropDraftItem(draftId, itemId, at);
  }

  /** Refuses `setup-in-progress` beside an open record, and `no-pipeline-to-update` for an update or advise with no stored pipeline. */
  openSetup(opening: PipelineSetupOpening, at: string): PipelineSetupChanged {
    return this.pipelineSetups.openSetup(opening, at);
  }

  setSetupBilling(setupId: string, billing: PipelineBilling, offeredBillingModesOf: OfferedBillingModesOf, at: string): PipelineSetupChanged {
    return this.pipelineSetups.setSetupBilling(setupId, billing, offeredBillingModesOf, at);
  }

  /** The record's agent; every launch its earlier program refused is tried again. */
  setSetupAgent(setupId: string, agent: PipelineAgent, offeredBillingModesOf: OfferedBillingModesOf, at: string): PipelineSetupChanged {
    return this.pipelineSetups.setSetupAgent(setupId, agent, offeredBillingModesOf, at);
  }

  continueSetupStep(setupId: string, step: PipelineSetupStep, at: string): PipelineSetupChanged {
    return this.pipelineSetups.continueSetupStep(setupId, step, at);
  }

  suggestSetupStepReady(setupId: string, step: SetupQuestionStep, at: string): PipelineSetupChanged {
    return this.pipelineSetups.suggestSetupStepReady(setupId, step, at);
  }

  reopenSetupStep(setupId: string, step: PipelineSetupStep, at: string): PipelineSetupChanged {
    return this.pipelineSetups.reopenSetupStep(setupId, step, at);
  }

  resumeSetup(setupId: string, snapshotCommit: string, changedPaths: readonly string[], at: string): PipelineSetupChanged {
    return this.pipelineSetups.resumeSetup(setupId, snapshotCommit, changedPaths, at);
  }

  attachSetupAgent(setupId: string, agentJobId: string, snapshotCommit: string | null, entityKey?: EntityKey): PipelineSetupChanged {
    return this.pipelineSetups.attachSetupAgent(setupId, agentJobId, snapshotCommit, entityKey);
  }

  openSetupAtLevel(setupId: string, level: PipelineSetupLevelAway): PipelineSetupChanged {
    return this.pipelineSetups.openAtLevel(setupId, level);
  }

  recordSetupSnapshotTouched(setupId: string, refusal: SnapshotRefusal, at: string): PipelineSetupChanged {
    return this.pipelineSetups.recordSetupSnapshotTouched(setupId, refusal, at);
  }

  setupSnapshotIsTouched(setupId: string): boolean {
    return this.setupRecord.setupSnapshotIsTouched(setupId);
  }

  recordFinding(setupId: string, recording: ResearchFindingRecording, at: string, entityKey?: EntityKey): PipelineSetupChanged {
    return this.pipelineSetups.recordFinding(setupId, recording, at, entityKey);
  }

  /** A first setup walks the `entities` step once the forge's research found several stand-alone codebases; else nothing changes. */
  walkEntitiesStepAfterLayout(setupId: string, at: string): PipelineSetupChanged {
    return this.pipelineSetups.walkEntitiesStepAfterLayout(setupId, at);
  }

  askSetupQuestion(setupId: string, asking: SetupQuestionAsking, at: string, entityKey?: EntityKey): PipelineSetupChanged {
    return this.pipelineSetups.askSetupQuestion(setupId, asking, at, entityKey);
  }

  answerSetupQuestion(setupId: string, questionId: string, reply: SetupQuestionReply, at: string): PipelineSetupChanged {
    return this.pipelineSetups.answerSetupQuestion(setupId, questionId, reply, at);
  }

  setConstitution(setupId: string, setting: ConstitutionSetting, at: string, entityKey?: EntityKey): PipelineSetupChanged {
    return this.setupConstitutions.setConstitution(setupId, setting, at, entityKey);
  }

  editConstitution(setupId: string, edit: ConstitutionEdit, at: string, entityKey?: EntityKey): PipelineSetupChanged {
    return this.setupConstitutions.editConstitution(setupId, edit, at, entityKey);
  }

  /** The draft the edits would leave, with nothing stored; refused as `editDraft` refuses them. */
  draftAfterEdits(setupId: string, request: DraftEditRequest): Pipeline {
    return this.setupDraftEdits.draftAfterEdits(setupId, request);
  }

  editDraft(setupId: string, request: DraftEditRequest, at: string): PipelineSetupChanged {
    return this.setupDraftEdits.editDraft(setupId, request, at);
  }

  /** The draft the Undo would leave, with nothing stored; refused as `undoDraftEdit` refuses it. */
  draftAfterUndo(setupId: string, editId: string): Pipeline {
    return this.setupDraftEdits.draftAfterUndo(setupId, editId);
  }

  undoDraftEdit(setupId: string, editId: string, at: string): PipelineSetupChanged {
    return this.setupDraftEdits.undoDraftEdit(setupId, editId, at);
  }

  /** The draft the set's Undo would leave, with nothing stored; refused as `undoDraftBatch` refuses it. */
  draftAfterBatchUndo(setupId: string, editId: string): Pipeline {
    return this.setupDraftEdits.draftAfterBatchUndo(setupId, editId);
  }

  undoDraftBatch(setupId: string, editId: string, at: string): PipelineSetupChanged {
    return this.setupDraftEdits.undoDraftBatch(setupId, editId, at);
  }

  discardDraft(setupId: string, at: string): PipelineSetupChanged {
    return this.setupDraftEdits.discardDraft(setupId, at);
  }

  startOverSetup(setupId: string, at: string): PipelineSetupStartedOver {
    return this.pipelineSetups.startOverSetup(setupId, at);
  }

  discardUnreadableSetup(at: string): PipelineSetupStartedOver | null {
    return this.pipelineSetups.discardUnreadableSetup(at);
  }

  /** Refuses `no-gate-to-check` and `pipeline-check-running`; Hephaestus runs the check, one per entity the draft touched. */
  requestPipelineCheck(setupId: string, at: string): PipelineSetupChanged {
    return this.setupChecks.requestCheck(setupId, at);
  }

  /** The record's queued checks, each at its level: the board, an entity or a proto-track. */
  queuedPipelineCheckLevels(): PipelineSetupLevel[] {
    return this.setupChecks.queuedCheckLevels();
  }

  startPipelineCheck(setupId: string, level: PipelineSetupLevel): PipelineCheckStart | null {
    return this.setupChecks.startCheck(setupId, level);
  }

  endPipelineCheck(setupId: string, ending: PipelineCheckEnding, level: PipelineSetupLevel): PipelineSetupChanged | null {
    return this.setupChecks.endCheck(setupId, ending, level);
  }

  stopRunningPipelineCheck(): PipelineSetupChanged | null {
    return this.setupChecks.stopRunningCheck();
  }

  /** Refuses `gate-profile-running` while the gate and phase have a run queued or running. */
  queueGateProfile(request: GateProfileRequest, at: string): GateProfileChanged {
    return this.gateProfiles.queueGateProfile(request, at);
  }

  markGateProfileRunning(profileRunId: string): GateProfileChanged & { changed?: false } {
    return this.gateProfiles.markGateProfileRunning(profileRunId);
  }

  endGateProfile(profileRunId: string, end: GateProfileRunEnd, at: string): GateProfileChanged & { changed?: false } {
    return this.gateProfiles.endGateProfile(profileRunId, end, at);
  }

  /** Refuses `unknown-profile-run`. */
  stopGateProfile(profileRunId: string, at: string): GateProfileChanged & { changed?: false } {
    return this.gateProfiles.stopGateProfile(profileRunId, at);
  }

  stopGateProfilesLeftRunning(at: string): GateProfileChanged[] {
    return this.gateProfiles.stopRunsLeftRunning(at);
  }

  gateProfileRuns(): readonly Readonly<GateProfileRun>[] {
    return this.gateProfiles.runs();
  }

  gateProfilesWrite(): { write: 'profiles'; profiles: StoredGateProfiles } | { write: 'unchanged' } {
    return this.gateProfiles.gateProfilesWrite();
  }

  /** The refusal `requestApply` would give the open record's current draft now against main's texts as read; `null` when it would proceed. */
  applyRefusalOf(setupId: string, reading: ApplyMainReading): BoardRefusalDetail | null {
    return this.setupApplies.applyRefusalOf(setupId, reading);
  }

  /** Stage 1 of an Apply: it refuses, waits for the constitution commit, or runs stage 2 at once when main already holds the text. */
  requestApply(setupId: string, requesting: ApplyRequesting, at: string): PipelineApplyChanged {
    return this.setupApplies.withTheAppliedSetupAgentStopped(this.setupApplies.requestApply(setupId, requesting, at), requesting, at);
  }

  /**
   * Stage 2 of an Apply: the pipeline, the constitution's sources, the board's settings and the log, and last the record's close. The
   * record's pipeline agent is stopped in the same hold.
   */
  finishApply(setupId: string, finishing: ApplyFinishing, at: string): PipelineApplyChanged {
    return this.setupApplies.withTheAppliedSetupAgentStopped(this.setupApplies.finishApply(setupId, finishing, at), finishing, at);
  }

  /** At Hephaestus's start: an open record whose draft is already the stored pipeline finishes its Apply; `null` when there is none. */
  finishHalfAppliedSetup(reading: ApplyMainReading, at: string): PipelineApplyChanged | null {
    const finished = this.setupApplies.finishHalfAppliedSetup(reading, at);
    return finished === null ? null : this.setupApplies.withTheAppliedSetupAgentStopped(finished, reading, at);
  }

  holdApply(setupId: string, holding: ApplyHolding, at: string): PipelineSetupChanged {
    return this.setupApplies.holdApply(setupId, holding, at);
  }

  refuseApply(setupId: string, refusal: ApplyRefusal, at: string): PipelineSetupChanged {
    return this.setupApplies.refuseApply(setupId, refusal, at);
  }

  /** Whether stage 2 would refuse `pipeline-moved`: the stored pipeline is neither the record's base nor its draft as applied. */
  storedPipelineMovedSince(setupId: string, reading: ApplyMainReading): boolean {
    return this.setupApplies.storedPipelineMovedSince(setupId, reading);
  }

  /** The entity refusal stage 2 of an Apply would give: a ticket started, or took an entity the draft removes, while the request waited. */
  entityChangeRefusalOf(setupId: string): EntityChangeRefusalReason | null {
    return this.setupApplies.entityChangeRefusalOf(setupId);
  }

  trackChangeRefusalOf(setupId: string): TrackChangeRefusalReason | null {
    return this.setupApplies.trackChangeRefusalOf(setupId);
  }

  /** Clears the record's Apply request, which leaves it editable at the design step; refused `no-apply-pending` with none. */
  cancelApply(setupId: string, at: string): PipelineSetupChanged {
    return this.setupApplies.cancelApply(setupId, at);
  }

  storedConstitutionSources(): Readonly<StoredConstitutionSources> | null {
    return this.setupApplies.storedConstitutionSources();
  }

  constitutionSourcesWrite(): { write: 'sources'; sources: StoredConstitutionSources } | { write: 'unchanged' } {
    return this.setupApplies.constitutionSourcesWrite();
  }

  /** Abandoning a ticket hands its unstarted findings to User's review in the same hold. */
  moveTicket(ticketId: string, targetStatus: TicketStatus, request: TicketMoveRequest, at: string): TicketMoved {
    const moved = this.ticketMoves.moveTicket(ticketId, targetStatus, request, at);
    if (targetStatus !== 'abandoned') return moved;
    return { ...moved, logged: [...moved.logged, ...this.findings.releaseFindingsOfAbandoned(ticketId, at)] };
  }

  rereviewTicket(ticketId: string, at: string): TicketChanged {
    return this.ticketMoves.rereviewTicket(ticketId, at);
  }

  /** Refused while the board holds any job of the ticket: a build job launches while its ticket is still committed. */
  unreadyTicket(ticketId: string, at: string): TicketChanged {
    return this.ticketMoves.unreadyTicket(ticketId, this.jobs(), at);
  }

  /** The caller reads each body for its gaps, since what a complete ticket holds is its document's format, not a Board rule. */
  readyDraftTickets(
    ticketIds: readonly string[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    at: string,
    readiableStatuses?: readonly TicketStatus[],
    workFilesOf?: WorkFilesOf,
  ): TicketsReadied {
    return this.ticketMoves.readyDraftTickets(ticketIds, readinessGapsOf, at, readiableStatuses, workFilesOf);
  }

  /** The filer's close of its drafts, judged by the board's ticket review switch; `workFilesOf` refuses work outside an entity. */
  submitDraftTickets(
    ticketIds: readonly string[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    at: string,
    workFilesOf?: WorkFilesOf,
  ): DraftsSubmitted {
    return this.ticketMoves.submitDraftTickets(ticketIds, this.ticketReviewIsOn(), readinessGapsOf, at, workFilesOf);
  }

  /** Refuses work outside an entity for the complete tickets a submit would move, before anything moves; an unfiled ticket may be judged. */
  refuseWorkOutsideTheEntity(
    tickets: readonly Readonly<Ticket>[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    workFilesOf: WorkFilesOf,
  ): void {
    this.ticketMoves.refuseWorkOutsideTheEntityOfCompleteTickets(tickets, readinessGapsOf, workFilesOf);
  }

  /** Refuses `ticket-without-entity` for the complete tickets a submit with ticket review off would make `committed`, judged before anything moves. */
  refuseASubmitWithoutAnEntity(tickets: readonly Readonly<Ticket>[], readinessGapsOf: (body: string) => readonly ReadinessGap[]): void {
    this.ticketMoves.refuseASubmitWithoutAnEntity(tickets, this.ticketReviewIsOn(), readinessGapsOf);
  }

  ticketReviewIsOn(): boolean {
    return this.records.ticketReviewIsOn();
  }

  startReviewBar(ticketId: string, request: ReviewBarRequest, at: string): ReviewBarStarted {
    return this.reviewBars.startReviewBar(ticketId, request, at);
  }

  recordReview(ticketId: string, recording: ReviewRecording, at: string, bundleBarTaskId: number | null = null): ReviewRecorded {
    return this.reviewBars.recordReview(ticketId, recording, at, bundleBarTaskId);
  }

  setTicketDependencies(ticketId: string, dependsOn: readonly string[], at: string): TicketDependenciesChanged {
    return this.ticketDependencies.setTicketDependencies(ticketId, dependsOn, at);
  }

  addTicketDependencies(ticketId: string, addedTicketIds: readonly string[], at: string): TicketDependenciesChanged {
    return this.ticketDependencies.addTicketDependencies(ticketId, addedTicketIds, at);
  }

  removeTicketDependencies(ticketId: string, removedTicketIds: readonly string[], at: string): TicketDependenciesChanged {
    return this.ticketDependencies.removeTicketDependencies(ticketId, removedTicketIds, at);
  }

  claimTickets(ticketIds: readonly string[], claim: TicketClaim, at: string): TicketsClaimed {
    return this.ticketClaims.claimTickets(ticketIds, claim, at);
  }

  releaseTickets(ticketIds: readonly string[], release: TicketRelease, at: string): TicketsReleased {
    return this.ticketMoves.releaseTickets(ticketIds, release, at);
  }

  linkTicketToTask(ticketId: string, taskId: number, request: { movesTheLink: boolean }): Readonly<Ticket> {
    return this.taskRows.linkTicketToTask(ticketId, taskId, request);
  }

  setTicketPriority(ticketId: string, priority: TicketPriority, at: string): TicketChanged {
    return this.ticketSettings.setTicketPriority(ticketId, priority, at);
  }

  setTicketSize(ticketId: string, size: TicketSize, at: string): TicketChanged {
    return this.ticketSettings.setTicketSize(ticketId, size, at);
  }

  setTicketAgents(ticketId: string, agents: AgentChoice, at: string): TicketChanged {
    return this.ticketSettings.setTicketAgents(ticketId, agents, at);
  }

  setTicketNetwork(ticketId: string, domains: readonly string[], at: string): TicketChanged {
    return this.ticketSettings.setTicketNetwork(ticketId, domains, at);
  }

  refuseANetworkAFilingCannotSet(ticketId: string, domains: readonly string[]): void {
    this.ticketSettings.refuseANetworkAFilingCannotSet(ticketId, domains);
  }

  /** Judged before a filing names the entity, since the Board keeps no undo of the filing. */
  refuseAnUnknownEntity(ticketId: string, entity: string): void {
    this.ticketSettings.refuseAnUnknownEntity(ticketId, entity);
  }

  setTicketEntity(ticketId: string, assignment: EntityAssignment, at: string, options: { allowsPastCommitted?: boolean } = {}): TicketChanged {
    return this.ticketSettings.setTicketEntity(ticketId, assignment, at, options);
  }

  holdTicket(ticketId: string, reason: string, at: string): TicketChanged {
    return this.ticketSettings.holdTicket(ticketId, reason, at);
  }

  unholdTicket(ticketId: string, at: string): TicketChanged {
    return this.ticketSettings.unholdTicket(ticketId, at);
  }

  liftInterruptedHold(ticketId: string, at: string): TicketChanged {
    return this.ticketSettings.liftInterruptedHold(ticketId, at);
  }

  resumeInterruptedTicket(ticketId: string, at: string): Logged {
    return this.jobControls.resumeInterruptedTicket(ticketId, at);
  }

  liftInterruptedApply(at: string): Logged {
    return this.setupApplies.liftInterruptedApply(at);
  }

  editTicket(ticketId: string, edit: TicketEdit, at: string): TicketEdited {
    return this.ticketEdits.editTicket(ticketId, edit, at);
  }

  restoreKeptTicketContent(ticketId: string, at: string): Logged {
    return this.ticketEdits.restoreKeptContent(ticketId, at);
  }

  clearTracker(request: { ticketsSurvive: boolean }, at: string): TrackerCleared {
    return this.trackerChanges.clearTracker(request, at);
  }

  tasks(): readonly Readonly<Task>[] {
    return this.records.progress.tasks;
  }

  tickets(): readonly Readonly<Ticket>[] {
    return this.records.ticketRecords;
  }

  /** Ordered by key. */
  epics(): readonly Readonly<Epic>[] {
    return this.records.epicRecords;
  }

  epicByKey(epicKey: string): Readonly<Epic> | undefined {
    return this.records.epicRecordByKey(epicKey);
  }

  /** Ordered by id number. */
  drafts(): readonly Readonly<Draft>[] {
    return this.draftRules.draftsInIdOrder();
  }

  /** Every open draft, ordered by id number, as `status --json` and the page's `boardFacts` list them. */
  openDraftSummaries(): DraftSummary[] {
    return this.draftRules.openDraftSummaries();
  }

  /** `waiting` while a question is open, else `researching` while claimed and `resumable` while not. */
  draftStateOf(draft: Readonly<Draft>): DraftState {
    return this.draftRules.draftStateOf(draft);
  }

  /** One per epic, ordered by key. */
  epicRollups(): EpicRollup[] {
    return this.records.epicRecords.map((epic) => this.epicRules.epicRollupOf(epic));
  }

  epicRollupOf(epic: Readonly<Epic>): EpicRollup {
    return this.epicRules.epicRollupOf(epic);
  }

  /** Reads `3`, `#3` and `003` alike, as a typed reference may be any of them. */
  ticketByReference(reference: string): Readonly<Ticket> | undefined {
    return this.records.ticketRecordByReference(reference);
  }

  concurrency(): Concurrency {
    return this.dispatchQueries.concurrency();
  }

  launchSlots(): LaunchSlots {
    return this.dispatchQueries.launchSlots();
  }

  hephaestusState(): HephaestusState {
    return this.dispatchQueries.hephaestusState();
  }

  /** `null` on a board whose branches have bare names. */
  branchNamespace(): string | null {
    return this.records.progress.branchNamespace ?? null;
  }

  /** `null` when none is stored, or the stored one could not be read: either way no gate is set. */
  pipeline(): Readonly<Pipeline> | null {
    return this.records.pipeline;
  }

  /** Whether the hold has a changed pipeline to write. */
  pipelineChanged(): boolean {
    return this.records.pipelineChanged;
  }

  /** The open setup record; `null` when none is open or the stored one could not be read. */
  pipelineSetup(): Readonly<PipelineSetup> | null {
    return this.setupRecord.openSetupRecord();
  }

  openSetupOf(setupId: string): Readonly<PipelineSetup> {
    return this.setupRecord.openSetupOf(setupId);
  }

  refuseASetupLevelThePipelineLacks(pipeline: Readonly<Pipeline> | null, level: PipelineSetupLevel): void {
    this.pipelineSetups.refuseASetupLevelThePipelineLacks(pipeline, level);
  }

  requireResumableSetup(setupId: string): Readonly<PipelineSetup> {
    return this.pipelineSetups.requireResumableSetup(setupId);
  }

  gateToProfileOf(setupId: string | null, level: PipelineSetupLevel, gateName: string): GateToProfile {
    return this.gateProfiles.gateToProfileOf(setupId, level, gateName);
  }

  pipelineSetupWrite(): { write: 'record'; setup: PipelineSetup } | { write: 'removed' } | { write: 'unchanged' } {
    return this.setupRecord.pipelineSetupWrite();
  }

  /**
   * What a gate run of `phase` that starts now records on a row: the hash of that phase in the set the ticket's line runs, the board's for
   * a `null` ticket; `null` with no pipeline stored.
   */
  gateRunStampOf(phase: GatePhase, ticketId: string | null): GateRunStamp | null {
    const { pipeline } = this.records;
    if (pipeline === null) return null;
    return PipelineUtil.gateRunStampOf(PipelineUtil.trackPipelineOf(pipeline, ticketId === null ? null : this.protoTrackKeyOf(ticketId)), phase);
  }

  gateWritablePaths(): readonly string[] {
    return this.records.pipeline === null ? [] : PipelineUtil.writablePathsOf(this.records.pipeline);
  }

  readyTickets(): readonly Readonly<Ticket>[] {
    return this.dispatchQueries.readyTickets();
  }

  readyTicketEntries(): ReadyTicket[] {
    return this.dispatchQueries.readyTicketEntries();
  }

  heldTicketIds(): string[] {
    return this.dispatchQueries.heldTicketIds();
  }

  dispatchCapacity(): DispatchCapacity {
    return this.dispatchQueries.dispatchCapacity();
  }

  unsettledDependenciesOf(ticketId: string): string[] {
    return this.dispatchQueries.unsettledDependenciesOf(ticketId);
  }

  waitingOnOf(ticket: Readonly<Ticket>): string[] {
    return this.dispatchQueries.waitingOnOf(ticket);
  }

  pausedBuildRowOf(ticketId: string): Readonly<Task> | null {
    return this.dispatchQueries.pausedBuildRowOf(ticketId);
  }

  pausedBuildTickets(): readonly Readonly<Ticket>[] {
    return this.dispatchQueries.pausedBuildTickets();
  }

  inProgressTicketIds(): string[] {
    return this.dispatchQueries.inProgressTicketIds();
  }

  inProgressReviewOfIds(): string[] {
    return this.dispatchQueries.inProgressReviewOfIds();
  }

  reviewRowsOf(ticketId: string): readonly Readonly<Task>[] {
    return this.displayQueries.reviewRowsOf(ticketId);
  }

  /** The log the Board was opened with, then every record logged since, as the Playbook reads it. */
  logRecordsSoFar(): readonly LogRecord[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords];
  }

  /** The log is the caller's to hand in, since the Board holds no log records. */
  reviewStatisticsOf(logRecords: readonly LogRecord[]): ReviewStatisticsReport {
    return this.reviewStatistics.reviewStatisticsOf(logRecords);
  }

  reviewWaitingTickets(): readonly Readonly<Ticket>[] {
    return this.dispatchQueries.reviewWaitingTickets();
  }

  linkedRowOf(ticketId: string): Readonly<Task> | null {
    return this.displayQueries.linkedRowOf(ticketId);
  }

  taskIsTicketWork(task: Readonly<Task>): boolean {
    return this.displayQueries.taskIsTicketWork(task);
  }

  taskIsSettled(task: Readonly<Task>): boolean {
    return this.displayQueries.taskIsSettled(task);
  }

  ticketIsSettled(ticket: Readonly<Ticket>): boolean {
    return this.displayQueries.ticketIsSettled(ticket);
  }

  /** Over every ticket, settled ones included. */
  ticketCountByStatus(): Record<TicketStatus, number> {
    return this.displayQueries.ticketCountByStatusOf(this.records.ticketRecords);
  }

  reviewBarsOf(ticketId: string): readonly Readonly<Task>[] {
    return this.displayQueries.reviewBarsOf(ticketId);
  }

  ownRowOf(ticketId: string): Readonly<Task> | null {
    return this.displayQueries.ownRowOf(ticketId);
  }

  rowDisplayStateOf(task: Readonly<Task>): DisplayState {
    return this.displayQueries.rowDisplayStateOf(task);
  }

  ticketDisplayStateOf(ticket: Readonly<Ticket>): DisplayState {
    return this.displayQueries.ticketDisplayStateOf(ticket);
  }

  deliveredRowCountsAsReviewed(task: Readonly<Task>): boolean {
    return this.displayQueries.deliveredRowCountsAsReviewed(task);
  }

  /** `targetOf` `null` leaves every target `null`, as a reading without a repository to name them does. */
  ticketForecastsOf(targetOf: MergeTargetOf | null): TicketForecast[] {
    return this.ticketForecasts.ticketForecastsOf(targetOf, (ticketId) => this.protoTrackKeyOf(ticketId));
  }

  changedTickets(): readonly Ticket[] {
    return this.records.changedTicketRecords;
  }

  changedEpics(): readonly Epic[] {
    return this.records.changedEpicRecords;
  }

  removedEpics(): readonly Epic[] {
    return this.records.removedEpicRecords;
  }

  changedDrafts(): readonly Draft[] {
    return this.records.changedDraftRecords;
  }

  /** The spec and plan moves of the tickets in the spec-then-plan route. */
  ticketDocuments(): TicketDocuments {
    return this.ticketDocumentRules;
  }

  liveDocumentAgentOf(jobId: string | undefined): LiveDocumentAgent {
    return this.jobRules.liveDocumentAgentOf(jobId);
  }

  /** The ticket's documents record with its version texts; `null` for a ticket outside the spec-then-plan route. */
  ticketDocumentRecordOf(ticketId: string): Readonly<LoadedTicketDocumentRecord> | null {
    return this.records.ticketDocumentRecordOf(ticketId) ?? null;
  }

  changedTicketDocumentRecords(): readonly LoadedTicketDocumentRecord[] {
    return this.records.changedTicketDocumentRecords;
  }

  /** Every ticket's documents record, each with the text of every version it names. */
  ticketDocumentRecords(): readonly Readonly<LoadedTicketDocumentRecord>[] {
    return this.records.ticketDocumentRecords;
  }

  removedDrafts(): readonly Draft[] {
    return this.records.removedDraftRecords;
  }
}
