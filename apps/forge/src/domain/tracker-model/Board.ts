/**
 * The tracker's aggregate for one invocation and the one domain class callers use: the compound changes to rows and tickets, the queries
 * over them, and which tickets it changed. It does no I/O, logs through the `Logger` and refuses with a `BoardRefusal`; it changes the
 * records it was handed in place. Each rule lives in the module beside it that the method hands it to.
 */
import type { ArtifactSessionRecord } from './@types/ArtifactSession.ts';
import type { FreshStart }            from './@types/ArtifactSession.ts';
import type {
  AgentChoice,
  AgentStopRecorded,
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
  PipelineApplyChanged,
  PipelineChanged,
  PipelineDraftChanged,
  PipelineSetupChanged,
  PipelineSetupStartedOver,
  PipelineVersionApplied,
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
import type { CodeApprovalStanding, CodeBranchReading, CodeReviewStart } from './@types/CodeApproval.ts';
import type { Concurrency, DispatchCapacity }                            from './@types/Concurrency.ts';
import type { Decision, DecisionAnswerForm, DecisionOpening }            from './@types/Decision.ts';
import type {
  Draft,
  DraftNoteAddition,
  DraftOpening,
  DraftQuestionAsking,
  DraftState,
  DraftSummary
}                                                           from './@types/Draft.ts';
import type { DocumentTextReading, EditedDocuments } from './@types/EditedDocument.ts';
import type { TicketDocumentKind }                   from './@types/EditedDocument.ts';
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
import type { TicketAtHookPoint } from './@types/HookPoint.ts';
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
import type { QuestionOptionNotes } from './@types/OptionConsequences.ts';
import {
  type AppliedPipeline,
  type AppliedThrough,
  type BoardDocumentsCommitReason,
  type BoardSettingsRecord,
  type DeliversEntry,
  type DocumentAgentWrites,
  type Hook,
  type HookId,
  type PipelineAgent,
  type PipelineApproval,
  type PipelineBilling,
  type PipelineDefinition,
  type PipelineDocumentAgent,
  type PipelineDraftRecord,
  type PipelineGate,
  type PipelineStep,
  type PipelineTool,
  type PipelineVersionRecord,
  type StepKey,
  type TicketWritingRoute
} from './@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine, LeftDialogMove, PipelineDraftEditRequest } from './@types/PipelineDraftEdit.ts';
import type { PipelineRecordWrites, StoredPipelineRecords }                          from './@types/PipelineRecordReadings.ts';
import type {
  ApplyFinishing,
  ApplyHolding,
  ApplyMainReading,
  ApplyRefusal,
  ApplyRequesting,
  BillingKeyReadingOf,
  OfferedBillingModesOf,
  PipelineCheckEnding,
  PipelineCheckStart,
  PipelineSetup,
  PipelineSetupOpening,
  PipelineSetupReading,
  PipelineSetupStep,
  ResearchFindingRecording,
  SetupQuestionAsking,
  SetupQuestionReply,
  SetupContinueHold,
  SetupQuestionStep,
  SnapshotRefusal
} from './@types/PipelineSetup.ts';
import type { DecisionDraft, DecisionWording, PlaybookObservations } from './@types/PlaybookStep.ts';
import type { DisplayState, Task, TaskStatus }                       from './@types/Task.ts';
import type {
  ReadinessGap,
  ReadyTicket,
  Ticket,
  TicketPriority,
  TicketSize,
  TicketStatus
}                                                         from './@types/Ticket.ts';
import type { ArtifactStepStandingKind, QueuedArtifactWrites } from './@types/TicketArtifact.ts';
import type { TicketForecast }                                 from './@types/TicketForecast.ts';
import type { TicketRecordReading }                            from './@types/TicketRecord.ts';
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
  type BranchCommitOf,
  type BranchTreeOf,
  type ConstitutionCommitSlotClaim,
  type MergeTargetOf,
  type TicketAwaitingGreen
}                                              from './AirlockClaims.ts';
import { ApprovalMovesByHand, type TicketMoveByHand } from './ApprovalMovesByHand.ts';
import {
  ApprovalSignOffs,
  type ApprovalWait,
  type RequestedSignOff,
  type SignOffWait
} from './ApprovalSignOffs.ts';
import { ArtifactSessions }                      from './ArtifactSessions.ts';
import { BoardRecords, noStoredPipelineRecords } from './BoardRecords.ts';
import { BoardRefusal, type BoardRefusalDetail } from './BoardRefusal.ts';
import {
  CodeApprovalMoves,
  type AbandonedBringUp,
  type CodeApproval,
  type CodeApprovalHandOver,
  type CodeApprovalOfThisPass
} from './CodeApprovalMoves.ts';
import { Decisions }         from './Decisions.ts';
import { DispatchQueries }   from './DispatchQueries.ts';
import { DisplayQueries }    from './DisplayQueries.ts';
import { DraftContents }     from './DraftContents.ts';
import { Drafts }            from './Drafts.ts';
import { Epics }             from './Epics.ts';
import { Findings }          from './Findings.ts';
import { GateProfiles }      from './GateProfiles.ts';
import {
  type HookPointArrival,
  type HookPointClearing,
  type HookPointHooks,
  enteredHookOf,
  HookPointMoves,
  recordedHookPointHooksOf
} from './HookPointMoves.ts';
import {
  HookRuns,
  type HookStandingAtTheWait,
  type HookWait,
  type ReturnedWorkMessageOf
} from './HookRuns.ts';
import { IncidentMoves }                                       from './IncidentMoves.ts';
import type { IncidentEscalation }                             from './Incidents.ts';
import { Incidents }                                           from './Incidents.ts';
import { IntakeCloses }                                        from './IntakeCloses.ts';
import { JobControls }                                         from './JobControls.ts';
import type { JobMoveOptions, LiveFileAgent, SteppedJobState } from './Jobs.ts';
import { Jobs }                                                from './Jobs.ts';
import type { Logger }                                         from './Logger.ts';
import { MergeQueueMarks }                                     from './MergeQueueMarks.ts';
import {
  approvalMovePastIsOffered,
  MoveOffers,
  type CodeApprovalOfferKind,
  type JobOffers,
  type TicketMoveByHandOffer,
  type TicketOffers
} from './MoveOffers.ts';
import {
  type DefinitionProblemOf,
  type DraftApplication,
  type DraftRollback,
  PipelineDraftMoves
} from './PipelineDraftMoves.ts';
import { PipelineSetupApplies }        from './PipelineSetupApplies.ts';
import { PipelineSetupChecks }         from './PipelineSetupChecks.ts';
import { PipelineSetupRecord }         from './PipelineSetupRecord.ts';
import { PipelineSetups }              from './PipelineSetups.ts';
import { PlaybookMoves }               from './PlaybookMoves.ts';
import { ReviewBars }                  from './ReviewBars.ts';
import type { ReviewStatisticsReport } from './ReviewStatistics.ts';
import { ReviewStatistics }            from './ReviewStatistics.ts';
import { TaskRows }                    from './TaskRows.ts';
import {
  type ArtifactEdit,
  type ArtifactHandOver,
  type ArtifactHandOverRecorded,
  type GrantedWaiver,
  TicketArtifactMoves
} from './TicketArtifactMoves.ts';
import { TicketClaims }                            from './TicketClaims.ts';
import { type CommitRecordRequest, TicketCommits } from './TicketCommits.ts';
import { TicketDependencies }                      from './TicketDependencies.ts';
import { FRESH_START_CAUSES, TicketDocuments }     from './TicketDocuments.ts';
import type { TicketEdit, TicketEdited }           from './TicketEdits.ts';
import { TicketEdits }                             from './TicketEdits.ts';
import { TicketForecasts }                         from './TicketForecasts.ts';
import { TicketLinks }                             from './TicketLinks.ts';
import { TicketMoves }                             from './TicketMoves.ts';
import { TicketSettings }                          from './TicketSettings.ts';
import { TokenCredits }                            from './TokenCredits.ts';
import { TrackerChanges }                          from './TrackerChanges.ts';
import { Tracks }                                  from './Tracks.ts';
import { AppliedPipelineUtil }                     from './utils/AppliedPipelineUtil.ts';
import { ApprovalWaitUtil }                        from './utils/ApprovalWaitUtil.ts';
import {
  ArtifactStepUtil,
  type ArtifactStepStanding,
  type FlowPosition,
  type TicketPipelineView
} from './utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil }                        from './utils/DeliversMatchingUtil.ts';
import { DocumentAgentJobUtil }                        from './utils/DocumentAgentJobUtil.ts';
import { ExpectedArtifactsUtil, type RunEndShortfall } from './utils/ExpectedArtifactsUtil.ts';
import { HookPointStateUtil }                          from './utils/HookPointStateUtil.ts';
import { OptionConsequencesUtil }                      from './utils/OptionConsequencesUtil.ts';
import { PipelineDefinitionUtil }                      from './utils/PipelineDefinitionUtil.ts';
import { TicketHookPointViewUtil }                     from './utils/TicketHookPointViewUtil.ts';

export interface BoardInput {
  progress:                      TrackerProgress;
  tickets:                       Ticket[];
  epics:                         Epic[];
  /** Absent for a caller that reads no drafts, which reads as none. */
  drafts?:                       Draft[];
  logger:                        Logger;
  /** The log as stored, which orders the ready tickets by readiness; absent reads as an empty log. */
  storedLogRecords?:             readonly LogRecord[];
  /** `pipeline-setup.json` as read; absent reads as no open record. */
  pipelineSetup?:                PipelineSetupReading;
  /** `gate-profiles.json` as read; absent reads as no run. */
  gateProfiles?:                 GateProfilesReading;
  /** The main checkout holds the board's constitution at the tracker's folder; absent reads as not. */
  constitutionInCheckout?:       boolean;
  /** The tickets' session records, one for each ticket whose documents are opened; absent reads as none. */
  artifactSessionRecords?:       ArtifactSessionRecord[];
  /** The tickets whose session record could not be read: held and never ready, as their documents cannot be judged. */
  unreadableArtifactSessionIds?: readonly string[];
  /** The applied versions, the one draft and the board settings as the store read them; absent reads as none of them. */
  pipelineRecords?:              StoredPipelineRecords;
  /** Each open ticket's record as the hold read it through the storage port; absent reads as none read. */
  ticketRecordReadings?:         ReadonlyMap<string, TicketRecordReading>;
  /** Where the hooks of each hook point and the passed ones are read; absent reads them from the record and the log. */
  hookPointHooks?:               HookPointHooks;
}

/** A track's merge ticket is filed committed, so it enters the hook point after the ticket as every commit does. */
const TRACK_MERGE_FILED_ARRIVAL: HookPointArrival = Object.freeze({ hookPoint: 'after-the-ticket', entry: 'track-merge-filed', handedOver: null });

export class Board {
  private readonly records: BoardRecords;

  private readonly constitutionInCheckout: boolean;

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


  private readonly setupChecks: PipelineSetupChecks;

  private readonly setupApplies: PipelineSetupApplies;

  private readonly pipelineDraftMoves: PipelineDraftMoves;

  private readonly gateProfiles: GateProfiles;

  private readonly jobRules: Jobs;

  private readonly mergeQueueMarks: MergeQueueMarks;

  private readonly airlockClaims: AirlockClaims;

  private readonly decisionRules: Decisions;

  private readonly incidentRules: Incidents;

  private readonly agentQuestions: AgentQuestions;

  private readonly jobControls: JobControls;

  private readonly incidentMoves: IncidentMoves;

  private readonly ticketDocumentRules:  TicketDocuments;
  private readonly artifactSessionRules: ArtifactSessions;

  private readonly findings: Findings;

  private readonly ticketForecasts: TicketForecasts;

  private readonly moveOffers: MoveOffers;

  private readonly intakeCloses: IntakeCloses;

  private readonly playbookMoves: PlaybookMoves;

  private readonly ticketArtifactMoves: TicketArtifactMoves;

  private readonly ticketCommits: TicketCommits;

  private readonly hookPointMoves: HookPointMoves;

  private readonly hookRuns: HookRuns;

  private readonly approvalSignOffs: ApprovalSignOffs;

  private readonly codeApprovalMoves: CodeApprovalMoves;

  private readonly approvalMovesByHand: ApprovalMovesByHand;

  constructor(input: BoardInput) {
    this.records            = new BoardRecords(input.progress, input.tickets, input.epics, input.drafts ?? [], input.logger, input.storedLogRecords ?? [],
      input.pipelineSetup ?? { verdict: 'absent' }, input.gateProfiles ?? { verdict: 'absent' },
      input.artifactSessionRecords ?? [], input.unreadableArtifactSessionIds ?? [], input.pipelineRecords ?? noStoredPipelineRecords());
    this.records.ticketRecordReadings = input.ticketRecordReadings ?? new Map();
    this.constitutionInCheckout = input.constitutionInCheckout ?? false;
    this.hookPointMoves     = new HookPointMoves(this.records, input.hookPointHooks ?? recordedHookPointHooksOf(this.records), {
      commit:              (ticketId, bodyGapsOf, at) => this.ticketMoves.readyDraftTickets([ticketId], bodyGapsOf, at).logged,
      putBeforeReview:     (ticketId, at) => [this.ticketMoves.putBeforeReview(this.records.requireTicket(ticketId), at)],
      approveDocumentHead: (ticketId, document, bodyGapsOf, at) => this.ticketDocumentRules.approveHeadByThePipeline(ticketId, document, bodyGapsOf, at),
      moveIntoReview:      (ticketId, _commit, at) => this.moveIntoReviewAtItsExit(ticketId, at),
      queueWhileGreen:     (ticketId, target, tree, at) => this.mergeQueueMarks.queueWhileGreen(ticketId, target, tree, at),
    });
    this.ticketArtifactMoves = new TicketArtifactMoves(
      this.records,
      (ticketId, hookPointsBehind) => this.hookPointMoves.hookPointListsOf(ticketId, hookPointsBehind),
      (ticketId, hookId) => {
        const state = this.hookPointMoves.hookPointOfTicket(ticketId);
        return state !== null && enteredHookOf(this.records, state, hookId) !== null;
      },
    );
    this.approvalSignOffs   = new ApprovalSignOffs(this.records, this.hookPointMoves, this.ticketArtifactMoves);
    this.ticketCommits      = new TicketCommits(this.records, this.ticketArtifactMoves);
    this.pipelineDraftMoves = new PipelineDraftMoves(this.records);
    this.reviewBars         = new ReviewBars(this.records);
    this.tracks             = new Tracks(this.records, {
      addEpic:        (addition, at) => this.epicRules.addEpic(addition, at),
      fileTicket:     (ticket, at) => this.ticketMoves.fileTicket(this.stampedWithThePipelineVersion(ticket), at),
      moveTicket:     (ticketId, targetStatus, request, at) => this.ticketMoves.moveTicket(ticketId, targetStatus, request, at),
      releaseTickets: (ticketIds, release, at) => this.ticketMoves.releaseTickets(ticketIds, release, at),

      enterTheHookPointAfterTheTicket: (ticketId, at) => this.hookPointMoves.enterHookPoint(ticketId, TRACK_MERGE_FILED_ARRIVAL, at),
    });
    this.dispatchQueries    = new DispatchQueries(this.records);
    this.displayQueries     = new DisplayQueries(this.records, this.reviewBars);
    this.reviewStatistics   = new ReviewStatistics(this.records, this.reviewBars);
    this.ticketDependencies = new TicketDependencies(this.records);
    this.ticketLinks        = new TicketLinks(this.records);
    this.ticketMoves        = new TicketMoves(this.records, this.reviewBars, this.ticketDependencies, this.tracks, this.hookPointMoves);
    this.ticketDocumentRules = new TicketDocuments(this.records, this.ticketArtifactMoves, (ticketId, bodyGapsOf, at) => this.ticketMoves.readyDraftTickets(
      [ticketId], bodyGapsOf, at, ['draft']
    ).logged, this.hookPointMoves);
    this.artifactSessionRules = new ArtifactSessions(this.records, this.ticketArtifactMoves, this.ticketDocumentRules, (edit, at) => this.editTicketArtifact(edit, at));
    this.ticketClaims       = new TicketClaims(this.records, this.ticketMoves, this.reviewBars, this.dispatchQueries, this.hookPointMoves);
    this.ticketSettings     = new TicketSettings(this.records);
    this.ticketEdits        = new TicketEdits(this.records);
    this.taskRows           = new TaskRows(this.records);
    this.tokenCredits       = new TokenCredits(this.records, this.reviewBars);
    this.trackerChanges     = new TrackerChanges(this.records, this.dispatchQueries, this.pipelineDraftMoves);
    this.epicRules          = new Epics(this.records, this.displayQueries, this.tracks);
    this.draftRules         = new Drafts(this.records);
    this.draftContents      = new DraftContents(this.records, this.draftRules);
    this.setupRecord        = new PipelineSetupRecord(this.records);
    this.gateProfiles       = new GateProfiles(this.records, this.pipelineDraftMoves);
    this.jobRules           = new Jobs(this.records, this.ticketDocumentRules, this.hookPointMoves);
    this.mergeQueueMarks    = new MergeQueueMarks(this.records, this.hookPointMoves);
    this.decisionRules      = new Decisions(this.records);
    this.codeApprovalMoves  = new CodeApprovalMoves(this.records, this.jobRules, this.hookPointMoves, this.approvalSignOffs, this.ticketCommits);
    this.airlockClaims      = new AirlockClaims(this.records, this.jobRules, this.mergeQueueMarks, this.codeApprovalMoves);
    this.pipelineSetups     = new PipelineSetups(this.records, this.setupRecord, this.trackerChanges, this.jobRules, this.pipelineDraftMoves);
    this.setupChecks        = new PipelineSetupChecks(this.records, this.setupRecord, this.pipelineDraftMoves);
    this.incidentRules      = new Incidents(this.records, this.decisionRules);
    this.agentQuestions     = new AgentQuestions(this.records, this.jobRules, this.decisionRules, this.ticketSettings, this.ticketDocumentRules, this.artifactSessionRules);
    this.jobControls        = new JobControls(this.records, this.jobRules, this.decisionRules, this.ticketSettings, this.agentQuestions);
    this.setupApplies       = new PipelineSetupApplies(
      this.records, this.setupRecord, this.pipelineDraftMoves, this.trackerChanges, this.decisionRules, this.jobRules, this.jobControls,
    );
    this.findings           = new Findings(this.records, this.jobRules, this.ticketDependencies, this.ticketMoves, this.hookPointMoves);
    this.ticketForecasts    = new TicketForecasts(this.records, this.jobRules, this.codeApprovalMoves, this.hookPointMoves);
    this.moveOffers         = new MoveOffers(this.records, this.ticketMoves, this.jobRules, this.hookPointMoves);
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
    this.hookRuns           = new HookRuns(this.records, this.hookPointMoves, this.jobRules, {
      leaveTheQueue: (ticketId, at) => {
        this.mergeQueueMarks.setTicketMergeQueued(ticketId, false, at);
        return [];
      },
      moveBackToTheBuilder:   (ticketId, at) => this.ticketMoves.moveTicket(ticketId, 'in-progress', { checksLegality: true }, at).logged,
      documentFileNameBefore: (ticketId, hookPoint) => (hookPoint === 'after-the-plan'
        ? this.ticketDocumentRules.documentOf(ticketId, 'plan')?.fileName ?? null
        : this.ticketArtifactMoves.ownDocumentNameOf(ticketId)),
      returnToTheDocumentAgent: (ticketId, fileName, text, at) => {
        const kind = this.artifactSessionRules.documentKindOf(ticketId, fileName);
        if (kind === null) return this.artifactSessionRules.queueBoardMessage(ticketId, fileName, text, at).logged;
        return this.ticketDocumentRules.returnTheWork(ticketId, kind, text, at).logged;
      },
      reviewIsSetFor: (ticketId) => this.reviewIsSetFor(ticketId),
    });
    this.approvalMovesByHand = new ApprovalMovesByHand(
      this.records, this.approvalSignOffs, this.hookRuns, this.codeApprovalMoves, this.ticketMoves, this.ticketDocumentRules, this.ticketArtifactMoves,
    );
    this.intakeCloses       = new IntakeCloses(this.records, this.jobRules, this.jobControls, this.ticketMoves, this.ticketDocumentRules);
    this.playbookMoves      = new PlaybookMoves({
      records:           this.records,
      artifactSessions:  this.artifactSessionRules,
      jobRules:          this.jobRules,
      jobControls:       this.jobControls,
      decisionRules:     this.decisionRules,
      incidentRules:     this.incidentRules,
      incidentMoves:     this.incidentMoves,
      dispatchQueries:   this.dispatchQueries,
      mergeQueueMarks:   this.mergeQueueMarks,
      codeApprovalMoves: this.codeApprovalMoves,
      ticketSettings:    this.ticketSettings,
      trackerChanges:    this.trackerChanges,
      hookPointMoves:    this.hookPointMoves,
      hookRuns:          this.hookRuns,
      endJob:            (jobId, ending, at) => this.endJob(jobId, ending, at),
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

  /** Answers a `system-question` or `malformed-ticket`: its waiting job takes the answer, and the log keeps it for the next agent of the ticket. */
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
    readinessGapsOfRoute: (route: TicketWritingRoute) => (body: string) => readonly ReadinessGap[],
    at: string,
  ): JobChanged {
    return this.intakeCloses.closeIntake(jobId, proposedDraftSets, readinessGapsOfRoute, at);
  }

  /** The product owner's short title for its intake, kept on the job and logged `intake-titled`. */
  titleIntake(jobId: string, title: string, at: string): JobChanged {
    return this.jobControls.titleIntake(jobId, title, at);
  }

  /** An agent's notes for the options of a question it is about to ask, kept on its job until the question opens a decision. */
  noteQuestionOptions(jobId: string, notes: unknown): JobChanged {
    return this.jobControls.noteQuestionOptions(jobId, notes);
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

  startPipelineAgent(at: string): JobChanged {
    return this.jobControls.startPipelineAgent(at);
  }

  launchJob(launch: JobLaunch, at: string): JobChanged {
    return this.jobRules.launchJob(launch, at);
  }

  /** A line launched as a later instance than its job holds, as a paused script hook's line is, is that job's instance from now on. */
  recordLaunchedInstance(jobId: string, instance: number): void {
    const job = this.records.progress.jobs?.find((candidate) => candidate.id === jobId);
    if (job !== undefined && instance > job.childInstance) job.childInstance = instance;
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

  greenIsCurrent(ticketId: string, headTree: string | null, phase: GatePhase | null): boolean {
    return this.mergeQueueMarks.greenIsCurrent(ticketId, headTree, phase);
  }

  greenPhaseOf(ticketId: string): GatePhase | null {
    return this.mergeQueueMarks.greenPhaseOf(ticketId);
  }

  /** Whether the ticket's build goes on to a review: always for a track-merge ticket, else as its own version's review phase says. */
  reviewIsSetFor(ticketId: string): boolean {
    return this.records.reviewIsSetFor(ticketId);
  }

  ticketLineOf(ticketId: string): TicketLine {
    return this.tracks.ticketLineOf(ticketId);
  }

  trackOfTicket(ticketId: string): string | null {
    return this.tracks.trackOfTicket(ticketId);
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

  /** Approve the code holds the ticket's landing: merge approval is on and it lands on the main line. */
  codeApprovalAppliesTo(ticketId: string): boolean {
    return this.codeApprovalMoves.appliesTo(ticketId);
  }

  /** The ticket is queued under Approve the code and waits at no hook point. */
  ticketIsAtApproveTheCode(ticketId: string): boolean {
    return this.codeApprovalMoves.ticketIsAtApproveTheCode(ticketId);
  }

  /** Where the ticket stands at Approve the code, from the log of this pass and the branch's readings handed in. */
  codeApprovalStandingOf(ticketId: string, branchReading: CodeBranchReading): CodeApprovalStanding {
    return this.codeApprovalMoves.standingOf(ticketId, branchReading);
  }

  /** The approvals of the code since the ticket last reached Approve the code, oldest first, each with its place in the log. */
  codeApprovalsOfThisPassOf(ticketId: string): CodeApprovalOfThisPass[] {
    return this.codeApprovalMoves.approvalsOfThisPassOf(ticketId);
  }

  /** User approves the code at the branch's commit with the review's notes; the ticket enters the hook point after Approve the code. */
  approveTheCode(ticketId: string, approval: CodeApproval, at: string): Logged & { changed: boolean } {
    return this.codeApprovalMoves.approve(ticketId, approval, at);
  }

  startCodeReview(ticketId: string, how: CodeReviewStart, branchReading: CodeBranchReading, at: string): Logged {
    return this.codeApprovalMoves.startReview(ticketId, how, branchReading, at);
  }

  reviewCodeAsItIs(ticketId: string, branchReading: CodeBranchReading, at: string): Logged {
    return this.codeApprovalMoves.reviewAsItIs(ticketId, branchReading, at);
  }

  askCodeBringUp(ticketId: string, branchReading: CodeBranchReading, mainLineCommit: string, at: string): Logged {
    return this.codeApprovalMoves.askBringUp(ticketId, branchReading, mainLineCommit, at);
  }

  abandonStalledBringUp(ticketId: string, branchReading: CodeBranchReading, abandoned: Omit<AbandonedBringUp, 'jobId' | 'because'>, at: string): Logged {
    return this.codeApprovalMoves.abandonStalledBringUp(ticketId, branchReading, abandoned, at);
  }

  bringUpStartOf(ticketId: string): string | null {
    return this.codeApprovalMoves.bringUpStartOf(ticketId);
  }

  recordBringUpAbandoned(ticketId: string, abandoned: AbandonedBringUp, at: string): Logged {
    return this.codeApprovalMoves.recordBringUpAbandoned(ticketId, abandoned, at);
  }

  /** User's moves of a ticket at Approve the code by where it stands; none for a ticket not there, or held by its record. */
  codeApprovalOffersOf(ticketId: string, standing: Readonly<CodeApprovalStanding> | null): CodeApprovalOfferKind[] {
    return this.moveOffers.codeApprovalOffersOf(ticketId, standing);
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

  /** User's moves the ticket accepts now. */
  ticketOffersOf(ticketId: string): TicketOffers {
    return this.moveOffers.ticketOffersOf(ticketId);
  }

  jobOffersOf(jobId: string): JobOffers {
    return this.moveOffers.jobOffersOf(jobId);
  }

  /**
   * The moves by hand the Board takes on the ticket now: past the approval it waits at, Approve the code's at the stage `branchReading`
   * gives, and each hook's run again, move past and accept of its red, as the view of its wait offers them.
   */
  movesByHandOfferedOf(ticketId: string, branchReading: CodeBranchReading): TicketMoveByHandOffer[] {
    const wait = this.approvalWaitOf(ticketId);
    const codeStage = this.ticketIsAtApproveTheCode(ticketId) ? this.codeApprovalStandingOf(ticketId, branchReading).stage : null;
    const pastTheApproval: TicketMoveByHandOffer[] = wait !== null && approvalMovePastIsOffered(wait.approvalRowId, codeStage)
      ? [{ move: 'move-past-approval', approval: wait.approvalRowId }] : [];
    const state = this.hookPointOfTicket(ticketId);
    if (state === null) return pastTheApproval;
    const enteredVersion = this.pipelineVersions().find((version) => version.versionNumber === state.pipelineVersion) ?? null;
    const view = TicketHookPointViewUtil.hookPointViewOf({
      ticketId,
      state,
      hooks:      HookPointStateUtil.hooksAtHookPointOf(enteredVersion, state.hookPoint).flatMap((hookId) => this.hookOfRun({ ticketIds: [ticketId], hookId }) ?? []),
      wait:       this.hookWaitsOf().find((hookWait) => hookWait.ticketId === ticketId) ?? null,
      logRecords: this.logRecordsSoFar(),
      standings:  this.hookRunStandingsOf(ticketId),
    });
    const atTheHooks = view.hooks.flatMap(({ hook, offers, acceptOffered }): TicketMoveByHandOffer[] => [
      ...offers.map((offer) => ({ move: offer === 'run-again' ? 'run-hook-again' as const : 'move-past-hook' as const, hookId: hook.hookId })),
      ...(acceptOffered ? [{ move: 'accept-red' as const, hookId: hook.hookId }] : []),
    ]);
    return [...pastTheApproval, ...atTheHooks];
  }

  airlockHolderOf(target: string): Readonly<Job> | undefined {
    return this.airlockClaims.slotHolderOf(target);
  }

  mergeCandidatesOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, branchCommitOf: BranchCommitOf): MergeCandidate[] {
    return this.airlockClaims.mergeCandidatesOf(target, targetOf, branchTreeOf, branchCommitOf);
  }

  /** The queued tickets waiting at Approve the code, not candidates yet. */
  ticketsAtApproveTheCodeOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, branchCommitOf: BranchCommitOf): MergeCandidate[] {
    return this.airlockClaims.ticketsAtApproveTheCodeOf(target, targetOf, branchTreeOf, branchCommitOf);
  }

  ticketsAwaitingGreenOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf): TicketAwaitingGreen[] {
    return this.airlockClaims.ticketsAwaitingGreenOf(target, targetOf, branchTreeOf);
  }

  claimAirlock(claim: AirlockClaim, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, branchCommitOf: BranchCommitOf, at: string): JobChanged {
    return this.airlockClaims.claimAirlock(claim, targetOf, branchTreeOf, branchCommitOf, at);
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

  followPlaybook(
    limits: LifecycleLimits,
    observations: PlaybookObservations,
    decisionWordingOf: (draft: DecisionDraft) => DecisionWording,
    returnedWorkMessageOf?: ReturnedWorkMessageOf,
  ): LifecycleAdvanced {
    return this.playbookMoves.followPlaybook(limits, observations, decisionWordingOf, returnedWorkMessageOf);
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

  /** Each `gate` verb edits the one draft and applies it as the next version; `problemOf` is the store's check of the edited definition. */
  setPrepareStep(step: PipelineStep, at: string, problemOf?: DefinitionProblemOf): PipelineChanged {
    return this.trackerChanges.setPrepareStep(step, at, problemOf);
  }

  setReach(paths: readonly string[], at: string): PipelineChanged {
    return this.trackerChanges.setReach(paths, at);
  }

  addGate(gate: PipelineGate, at: string, phases: readonly GatePhase[] | null = null, problemOf?: DefinitionProblemOf): PipelineChanged {
    return this.trackerChanges.addGate(gate, at, phases, problemOf);
  }

  orderPhaseGates(phase: GatePhase, names: readonly string[], at: string, problemOf?: DefinitionProblemOf): PipelineChanged {
    return this.trackerChanges.orderPhaseGates(phase, names, at, problemOf);
  }

  setNoGates(at: string, problemOf?: DefinitionProblemOf): PipelineChanged {
    return this.trackerChanges.setNoGates(at, problemOf);
  }

  removeGate(name: string, at: string, problemOf?: DefinitionProblemOf): PipelineChanged {
    return this.trackerChanges.removeGate(name, at, problemOf);
  }

  setApproval(approval: PipelineApproval, on: boolean, at: string, problemOf?: DefinitionProblemOf): PipelineChanged {
    return this.trackerChanges.setApproval(approval, on, at, problemOf);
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

  /** The tools whose folders an agent's search path holds; `null` follows the pipeline's programs again. */
  setTools(tools: readonly PipelineTool[] | null, at: string): PipelineChanged {
    return this.trackerChanges.setTools(tools, at);
  }

  /** The agent named in the board settings, else in the open setup record; `null` when neither names one. */
  agentOfForge(): PipelineAgent | null {
    return this.pipelineDraftMoves.boardSettings()?.agent ?? this.pipelineSetup()?.agent ?? null;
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
    return this.ticketMoves.fileTicket(this.stampedWithThePipelineVersion(ticket), at);
  }

  /** A ticket keeps the version it was filed under, `null` while none is applied, written once and never again. */
  private stampedWithThePipelineVersion(ticket: Ticket): Ticket {
    ticket.frontmatter.pipelineVersion = this.pipelineDraftMoves.appliedVersion()?.versionNumber ?? null;
    return ticket;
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

  /** Refuses `setup-in-progress` beside an open record, and `pipeline-draft-open` beside an edit draft with changes. */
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

  /** Refused `setup-continue-held` while the step's hold stands; `billingKeyReadingOf` reads the billing's API key, which the Board cannot. */
  continueSetupStep(setupId: string, step: PipelineSetupStep, billingKeyReadingOf: BillingKeyReadingOf, at: string): PipelineSetupChanged {
    return this.pipelineSetups.continueSetupStep(setupId, step, billingKeyReadingOf, at);
  }

  /** What holds back the step's Continue now, `null` when nothing does: what a client shows before a press. */
  setupContinueHoldOf(setup: Readonly<PipelineSetup>, step: PipelineSetupStep, billingKeyReadingOf: BillingKeyReadingOf): SetupContinueHold | null {
    return this.pipelineSetups.continueHoldOf(setup, step, billingKeyReadingOf);
  }

  /** "Back" or a finished step's link: the step shown from now on, on any client. */
  openSetupStep(setupId: string, step: PipelineSetupStep, at: string): PipelineSetupChanged {
    return this.pipelineSetups.openSetupStep(setupId, step, at);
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

  attachSetupAgent(setupId: string, agentJobId: string, snapshotCommit: string | null): PipelineSetupChanged {
    return this.pipelineSetups.attachSetupAgent(setupId, agentJobId, snapshotCommit);
  }

  recordSetupSnapshotTouched(setupId: string, refusal: SnapshotRefusal, at: string): PipelineSetupChanged {
    return this.pipelineSetups.recordSetupSnapshotTouched(setupId, refusal, at);
  }

  setupSnapshotIsTouched(setupId: string): boolean {
    return this.setupRecord.setupSnapshotIsTouched(setupId);
  }

  recordFinding(setupId: string, recording: ResearchFindingRecording, at: string): PipelineSetupChanged {
    return this.pipelineSetups.recordFinding(setupId, recording, at);
  }

  askSetupQuestion(setupId: string, asking: SetupQuestionAsking, at: string): PipelineSetupChanged {
    return this.pipelineSetups.askSetupQuestion(setupId, asking, at);
  }

  answerSetupQuestion(setupId: string, questionId: string, reply: SetupQuestionReply, at: string): PipelineSetupChanged {
    return this.pipelineSetups.answerSetupQuestion(setupId, questionId, reply, at);
  }

  startOverSetup(setupId: string, at: string): PipelineSetupStartedOver {
    return this.pipelineSetups.startOverSetup(setupId, at);
  }

  discardUnreadableSetup(at: string): PipelineSetupStartedOver | null {
    return this.pipelineSetups.discardUnreadableSetup(at);
  }

  /** Refuses `no-gate-to-check` and `pipeline-check-running`; Hephaestus runs the check. */
  requestPipelineCheck(setupId: string, at: string): PipelineSetupChanged {
    return this.setupChecks.requestCheck(setupId, at);
  }

  /** Whether the record's check waits for Hephaestus. */
  pipelineCheckIsQueued(): boolean {
    return this.setupChecks.checkIsQueued();
  }

  startPipelineCheck(setupId: string): PipelineCheckStart | null {
    return this.setupChecks.startCheck(setupId);
  }

  endPipelineCheck(setupId: string, ending: PipelineCheckEnding): PipelineSetupChanged | null {
    return this.setupChecks.endCheck(setupId, ending);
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

  /**
   * Stage 1 of an Apply: it refuses, the draft's checks by `problemOf` among its refusals, waits for the commit of the draft's board documents,
   * or runs stage 2 at once when main already holds every text.
   */
  requestApply(setupId: string, requesting: ApplyRequesting, problemOf: DefinitionProblemOf, at: string): PipelineApplyChanged {
    return this.setupApplies.withTheAppliedSetupAgentStopped(this.setupApplies.requestApply(setupId, requesting, problemOf, at), at);
  }

  /**
   * Stage 2 of an Apply: the pipeline, the constitution's sources, the board's settings and the log, and last the record's close. The
   * record's pipeline agent is stopped in the same hold.
   */
  finishApply(setupId: string, finishing: ApplyFinishing, at: string): PipelineApplyChanged {
    return this.setupApplies.withTheAppliedSetupAgentStopped(this.setupApplies.finishApply(setupId, finishing, at), at);
  }

  /** At Hephaestus's start: an open record whose draft is already the stored pipeline finishes its Apply; `null` when there is none. */
  finishHalfAppliedSetup(reading: ApplyMainReading, at: string): PipelineApplyChanged | null {
    const finished = this.setupApplies.finishHalfAppliedSetup(reading, at);
    return finished === null ? null : this.setupApplies.withTheAppliedSetupAgentStopped(finished, at);
  }

  holdApply(setupId: string, holding: ApplyHolding, at: string): PipelineSetupChanged {
    return this.setupApplies.holdApply(setupId, holding, at);
  }

  refuseApply(setupId: string, refusal: ApplyRefusal, at: string): PipelineSetupChanged {
    return this.setupApplies.refuseApply(setupId, refusal, at);
  }

  /** Whether stage 2 would refuse `pipeline-moved`: a version stands that is not this setup's own Apply of its draft. */
  storedPipelineMovedSince(setupId: string): boolean {
    return this.setupApplies.storedPipelineMovedSince(setupId);
  }

  /** Clears the record's Apply request, which leaves it editable at the Pipeline step; refused `no-apply-pending` with none. */
  cancelApply(setupId: string, at: string): PipelineSetupChanged {
    return this.setupApplies.cancelApply(setupId, at);
  }

  /**
   * Whether the board may have its own constitution: an Apply committed one, or the main checkout shows one, as a pull or a clone brings it.
   * A launch then reads it from the main line, and the installed default only where the main line holds none.
   */
  constitutionIsTracked(): boolean {
    const appliedOne = [...this.records.storedLogRecords, ...this.records.loggedRecords].some((record) => record.kind === 'pipeline-applied');
    return appliedOne || this.constitutionInCheckout;
  }

  /** Abandoning a ticket hands its unstarted findings to User's review in the same hold. */
  moveTicket(ticketId: string, targetStatus: TicketStatus, request: TicketMoveRequest, at: string): TicketMoved {
    const moved = this.ticketMoves.moveTicket(ticketId, targetStatus, request, at);
    if (targetStatus !== 'abandoned') return moved;
    return { ...moved, logged: [...moved.logged, ...this.findings.releaseFindingsOfAbandoned(ticketId, at)] };
  }

  /**
   * The exit of a build's hook point: the ticket moves into review on the branch its build worked. The built head is the builder's end in
   * the ticket's record, so the move writes no commit of its own to the state.
   */
  private moveIntoReviewAtItsExit(ticketId: string, at: string): readonly LogRecord[] {
    const { branch } = this.records.requireTicket(ticketId).frontmatter;
    return this.ticketMoves.moveTicket(ticketId, 'in-review', {
      checksLegality: true,
      ...(branch === undefined ? {} : { branch }),
    }, at).logged;
  }

  /**
   * User's own `ticket ready`: a draft of the single ticket route enters the hook point after its ticket step, any other ticket commits. At
   * ticket review it signs off the ticket's own document, a held ticket is refused, and a ticket whose review still asks for another file
   * waits for its sign-off.
   */
  readyTicketsOfUser(ticketIds: readonly string[], readinessGapsOf: (body: string) => readonly ReadinessGap[], at: string): TicketsReadied {
    const signedOff: LogRecord[] = [];
    const waiting = ticketIds.filter((ticketId) => {
      if (this.approvalSignOffs.approvalOfTicket(ticketId) !== 'approve-the-ticket') return false;
      const reading = this.records.ticketRecordReadings.get(ticketId);
      if (reading !== undefined && reading.verdict !== 'read') throw new BoardRefusal({ reason: 'ticket-record-unusable', ticketId, verdict: reading.verdict });
      const ownName = this.ticketArtifactMoves.ownDocumentNameOf(ticketId);
      const { files } = this.approvalSignOffs.waitOf(ticketId, 'approve-the-ticket');
      const own = ownName === null ? undefined : files.find((file) => ApprovalWaitUtil.subjectsAreOne(file.subject, { kind: 'artifact', fileName: ownName }));
      if (own !== undefined) signedOff.push(...this.approvalSignOffs.signOffAt(ticketId, 'approve-the-ticket', [{ subject: own.subject, version: null }], at).logged);
      return !this.approvalSignOffs.approvalHasPassed(ticketId, 'approve-the-ticket');
    });
    const readied = this.ticketMoves.readyTicketsOfUser(ticketIds.filter((ticketId) => !waiting.includes(ticketId)), readinessGapsOf, at);
    return { ...readied, logged: [...signedOff, ...readied.logged] };
  }

  /** The approval or hook done by User the ticket waits at for a sign-off, with each file it asks for; `null` where it waits at none. */
  approvalWaitOf(ticketId: string): ApprovalWait | null {
    const approvalRowId = this.approvalSignOffs.approvalOfTicket(ticketId);
    return approvalRowId === null ? null : this.approvalSignOffs.waitOf(ticketId, approvalRowId);
  }

  /**
   * User's sign-off of files at the approval the ticket waits at. The sign-off that passes the approval makes its move: a document of the
   * Ticket phase is approved, ticket review readies the ticket; a hook done by User and Approve the code are left by the flow. At the approval
   * of a spec or a plan it is refused where the document cannot be approved.
   */
  signOffAtApproval(
    ticketId: string, requested: readonly RequestedSignOff[] | 'every-open-file', bodyGapsOf: (body: string) => readonly ReadinessGap[], at: string,
  ): Logged & { changed: boolean } {
    const waitingAt = this.approvalSignOffs.approvalOfTicket(ticketId);
    if (waitingAt !== null) this.ticketDocumentRules.refuseASignOffAtTheApprovalOfADocument(ticketId, waitingAt, bodyGapsOf);
    const signed = this.approvalSignOffs.signOff(ticketId, requested, at);
    const changed = signed.logged.length > 0;
    if (!signed.passed) return { logged: signed.logged, changed };
    switch (signed.approvalRowId) {
      case 'approve-the-spec':
        return { logged: [...signed.logged, ...this.ticketDocumentRules.approveOnceTheApprovalPassed(ticketId, 'spec', bodyGapsOf, at)], changed };
      case 'approve-the-plan-and-test-criteria':
        return { logged: [...signed.logged, ...this.ticketDocumentRules.approveOnceTheApprovalPassed(ticketId, 'plan', bodyGapsOf, at)], changed };
      case 'approve-the-ticket':
        return { logged: [...signed.logged, ...this.ticketMoves.readyTicketsOfUser([ticketId], bodyGapsOf, at).logged], changed };
      default:
        // A hook done by User passed on files alone: User's run there ends at the code it worked on.
        if (ArtifactStepUtil.rowIsAHook(signed.approvalRowId)) this.ticketCommits.endOpenPersonRuns(ticketId, this.handedOverCommitOf(ticketId), at);
        return { logged: signed.logged, changed };
    }
  }

  /** Where the step before a hook point ends: the ticket waits there while its list has hooks, else leaves at once by its exit. */
  enterHookPoint(ticketId: string, arrival: HookPointArrival, at: string): Logged {
    return this.hookPointMoves.enterHookPoint(ticketId, arrival, at);
  }

  /** The Playbook's leave of a waiting ticket whose hooks have passed, with its exit's move; a ticket at no hook point is left as it is. */
  leaveHookPoint(ticketId: string, at: string): Logged {
    return this.hookPointMoves.leaveHookPoint(ticketId, at);
  }

  /** A move by hand back out of the flow clears the hook point first, with its record. */
  clearHookPoint(ticketId: string, clearing: HookPointClearing, at: string): Logged {
    return this.hookPointMoves.clearHookPoint(ticketId, clearing, at);
  }

  /** Each ticket that waits on User at a hook of its hook point: a run that could not run, or a no that halts for User. */
  hookWaitsOf(): HookWait[] {
    return this.hookRuns.hookWaitsOf();
  }

  /** Each ticket halted at a hook done by User, waiting for User's sign-off. */
  signOffWaitsOf(): SignOffWait[] {
    return this.approvalSignOffs.signOffWaitsOf();
  }

  /**
   * A hook run's commits that passed its hook point's gates again: the ticket hands them over from now on, and the run ends with its verdict
   * and that commit, which its standing reads as the version it handed over.
   */
  handOverHookCommits(jobId: string, code: { commit: string; tree: string }, ending: JobEnding, at: string): JobChanged {
    const ticketId = this.jobById(jobId)?.ticketIds[0];
    if (ticketId !== undefined) this.hookPointMoves.handOverHookCommits(ticketId, code);
    return this.endJob(jobId, { ...ending, commit: code.commit }, at);
  }

  waitMayChangeTheCode(ticketId: string): boolean {
    return this.hookPointMoves.waitMayChangeTheCode(ticketId);
  }

  /** The hook a hook's job runs, from the version its ticket's wait entered with; `null` once no wait names it. */
  hookOfRun(job: Readonly<Pick<Job, 'ticketIds' | 'hookId'>>): Readonly<Hook> | null {
    return this.hookRuns.hookOfRun(job);
  }

  /** User's ask that a hook the ticket waits on runs again, with why. Refuses `hook-not-waiting` or `hook-move-without-reason`. */
  askToRunHookAgain(ticketId: string, hookId: HookId, reason: string, at: string): Logged {
    return this.hookRuns.askToRunAgain(ticketId, hookId, reason, at);
  }

  /** User's move of the ticket past a hook it waits on, with why. Refuses `hook-not-waiting` or `hook-move-without-reason`. */
  moveTicketPastHook(ticketId: string, hookId: HookId, reason: string, at: string): Logged {
    const handedOverCommit = this.handedOverCommitOf(ticketId);
    const moved = this.hookRuns.moveTicketPast(ticketId, hookId, reason, at);
    this.ticketCommits.endOpenPersonRuns(ticketId, handedOverCommit, at);
    return moved;
  }

  /** The commit the ticket's hook point holds as handed over: the branch's code a hook done by User works on. */
  private handedOverCommitOf(ticketId: string): string | null {
    return this.hookPointMoves.hookPointOfTicket(ticketId)?.handedOver?.commit ?? null;
  }

  /**
   * Each ticket halted at a hook done by User starts User's run there, at the code its hook point holds; a run already started is a no-op,
   * and a held ticket keeps no entry. A hook point that holds no handed-over code, or the one after the merge, starts none: User's run
   * there works on no branch of the ticket. A regate hands the code over by its tree alone, so that run starts at no commit.
   */
  startPersonRunsAtSignOffHooks(at: string): void {
    for (const wait of this.approvalSignOffs.signOffWaitsOf()) {
      const state = this.hookPointMoves.hookPointOfTicket(wait.ticketId);
      const handedOver = state?.handedOver ?? null;
      if (handedOver === null || state?.hookPoint === 'after-the-merge') continue;
      this.ticketCommits.recordCommitWhereUsable({
        ticketId: wait.ticketId,
        moment:   'start',
        madeBy:   {
          kind: 'person', rowId: wait.hookId, review: null, userId: 'USER'
        },
        commit:     handedOver.commit,
        returnedBy: null,
      }, at);
    }
  }

  /** The person runs of the ticket that are open: started, with neither an end nor a sign-off of the code at their row. */
  openPersonRunsOf(ticketId: string): readonly { rowId: string; review: number | null }[] {
    return this.ticketCommits.openPersonRunsOf(ticketId);
  }

  /** User's runs of the ticket left without a sign-off of the code, at an abandon, end at the branch's commit the caller read. */
  endOpenPersonRuns(ticketId: string, branchCommit: string | null, at: string): void {
    this.ticketCommits.endOpenPersonRuns(ticketId, branchCommit, at);
  }

  /**
   * User's move by hand past the approval the ticket waits at, with why, Approve the code taking the branch's commit the caller read. Refuses
   * `no-approval-waits`, `approval-move-without-reason`, `approval-move-not-offered`, `code-branch-unreadable` or `code-bring-up-running`.
   */
  moveTicketPastApproval(
    ticketId: string, reason: string, codeHandOver: CodeApprovalHandOver | null, bodyGapsOf: (body: string) => readonly ReadinessGap[], at: string,
  ): Logged {
    const handedOverCommit = codeHandOver?.commit ?? this.handedOverCommitOf(ticketId);
    const moved = this.approvalMovesByHand.movePastApproval(ticketId, reason, codeHandOver, bodyGapsOf, at);
    this.ticketCommits.endOpenPersonRuns(ticketId, handedOverCommit, at);
    return moved;
  }

  /** Every move User made by hand on the ticket, oldest first: past a hook, a hook's red accepted, past an approval. */
  movesByHandOf(ticketId: string): TicketMoveByHand[] {
    return this.approvalMovesByHand.movesByHandOf(ticketId);
  }

  /** Each hook of the ticket's wait whose work runs, standing as the Board's moves read it, so a view reads one rule for every ticket. */
  hookRunStandingsOf(ticketId: string): HookStandingAtTheWait[] {
    return this.hookRuns.hookRunStandingsOf(ticketId);
  }

  /** User's accept of the red of a hook the ticket waits on, with why. Refuses `hook-not-waiting` or `hook-move-without-reason`. */
  acceptHookRed(ticketId: string, hookId: HookId, reason: string, at: string): Logged {
    return this.hookRuns.acceptRed(ticketId, hookId, reason, at);
  }

  hookPointOfTicket(ticketId: string): Readonly<TicketAtHookPoint> | null {
    return this.hookPointMoves.hookPointOfTicket(ticketId);
  }

  ticketIsAtAHookPoint(ticketId: string): boolean {
    return this.hookPointMoves.ticketIsAtAHookPoint(ticketId);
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
  ): TicketsReadied {
    return this.ticketMoves.readyDraftTickets(ticketIds, readinessGapsOf, at, readiableStatuses);
  }

  /** The filer's close of its drafts, each judged by the ticket review switch of its own version. */
  submitDraftTickets(
    ticketIds: readonly string[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    at: string,
  ): DraftsSubmitted {
    return this.ticketMoves.submitDraftTickets(ticketIds, readinessGapsOf, at);
  }

  /** The Ticket phase's pipeline of a ticket: its own version's definition with the board settings; `null` while none is applied. */
  pipelineOfTicket(ticketId: string): Readonly<AppliedPipeline> | null {
    return this.records.pipelineOfTicket(ticketId);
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

  /**
   * The pipeline the board runs now, as stored or as this hold applied it, with the board settings; `null` while none is applied or the
   * versions or the settings cannot be read: either way no gate is set.
   */
  appliedPipeline(): Readonly<AppliedPipeline> | null {
    return this.records.appliedPipeline();
  }

  /** What the moves of this hold write of the pipeline record: a version, the draft, the board settings. */
  pipelineRecordWrites(): Readonly<PipelineRecordWrites> {
    return this.records.pipelineRecordWrites;
  }

  /** Every applied version, lowest number first; none while no version is applied or the stored versions cannot be read. */
  pipelineVersions(): readonly PipelineVersionRecord[] {
    return this.pipelineDraftMoves.versions();
  }

  /** The applied version, the highest number; `null` while none is applied or the stored versions cannot be read. */
  appliedPipelineVersion(): PipelineVersionRecord | null {
    return this.pipelineDraftMoves.appliedVersion();
  }

  /** The applied definition, `null` while no version is applied: never forge's default in its place. */
  appliedPipelineDefinition(): Readonly<PipelineDefinition> | null {
    return this.pipelineDraftMoves.appliedVersion()?.definition ?? null;
  }

  /**
   * The version a ticket runs its Ticket phase under and reads its rows' lists from: the one it was filed under, else the lowest that exists;
   * `null` while none is applied.
   */
  pipelineVersionOfTicket(ticketId: string): PipelineVersionRecord | null {
    return this.records.pipelineVersionOfTicket(ticketId);
  }

  /** The board settings as stored or as this hold set them; `null` while none are stored or they cannot be read. */
  boardSettings(): BoardSettingsRecord | null {
    return this.pipelineDraftMoves.boardSettings();
  }

  /** The pipeline's one draft; `null` while none is open. A draft that cannot be read is refused `pipeline-draft-unreadable`. */
  pipelineDraft(): PipelineDraftRecord | null {
    return this.pipelineDraftMoves.draft();
  }

  /** Whether the draft differs from the version it was made on: only then can it be applied or discarded on screen. */
  pipelineDraftDiffers(draft: Readonly<PipelineDraftRecord>): boolean {
    return this.pipelineDraftMoves.draftDiffers(draft);
  }

  /** The draft the edits would leave, refused as `editPipelineDraft` refuses them; nothing is stored. */
  pipelineDraftAfterEdits(request: PipelineDraftEditRequest, problemOf: DefinitionProblemOf, at: string): PipelineDraftRecord {
    return this.pipelineDraftMoves.draftAfterEdits(request, problemOf, at);
  }

  /**
   * Opens the draft on the applied version when none is open; refuses a stale revision, an unknown row and a definition forge cannot run.
   * During a setup it edits the setup's draft: User's change of the constitution or the pipeline is a change of that step, and the agent's
   * takes back its word on it.
   */
  editPipelineDraft(request: PipelineDraftEditRequest, problemOf: DefinitionProblemOf, at: string): PipelineDraftChanged {
    const changed = this.pipelineDraftMoves.editDraft(request, problemOf, at);
    if (changed.draft?.purpose !== 'setup' || request.edits.length === 0) return changed;
    const writesTheConstitutionOnly = request.edits.every((edit) => edit.kind === 'write-board-document' && edit.document.kind === 'constitution');
    const step = writesTheConstitutionOnly ? 'constitution' : 'pipeline';
    return { ...changed, logged: [...changed.logged, ...this.pipelineSetups.recordSetupDraftChange(request.by, step, at)] };
  }

  /** Drops the draft and its changes; refuses `no-pipeline-draft` while none is open. */
  discardPipelineDraft(at: string): PipelineDraftChanged {
    return this.pipelineDraftMoves.discardDraft(at);
  }

  /** "Update pipeline" of a draft whose board documents the main line lacks: the update waits for the Airlock's commit of them. */
  askPipelineUpdate(through: AppliedThrough, problemOf: DefinitionProblemOf): PipelineDraftChanged {
    return this.pipelineDraftMoves.askUpdate(through, problemOf);
  }

  /** The main checkout stops the landing of the update's commit; an update that no longer waits is left as it is. */
  holdPipelineUpdate(reason: BoardDocumentsCommitReason, blockingFiles: readonly string[]): PipelineDraftChanged {
    return this.pipelineDraftMoves.holdUpdate(reason, blockingFiles);
  }

  /** The update's commit cannot be made; an update that no longer waits is left as it is. */
  refusePipelineUpdate(reason: BoardDocumentsCommitReason, gitFailure: string | null): PipelineDraftChanged {
    return this.pipelineDraftMoves.refuseUpdate(reason, gitFailure);
  }

  /** A dialog left for another keeps its unsaved values in the draft, or a left dialog is dropped from it; neither is a change. */
  moveLeftDraftDialog(move: LeftDialogMove): PipelineDraftChanged {
    return this.pipelineDraftMoves.moveLeftDialog(move);
  }

  /** Where one of the ticket's files stands against the step that delivers it. */
  standingOfTicketFile(ticketId: string, fileName: string): ArtifactStepStanding {
    return this.ticketArtifactMoves.standingOfFile(ticketId, fileName);
  }

  /** The row of its flow the ticket stands at: the hook point it waits at, or the row its status and record place it at. */
  flowPositionOfTicket(ticketId: string): FlowPosition {
    return this.ticketArtifactMoves.flowPositionOf(ticketId);
  }

  ticketPipelineViewOf(ticketId: string): TicketPipelineView {
    return this.ticketArtifactMoves.ticketPipelineViewOf(ticketId);
  }

  /** The pipeline the job's ticket runs on, which its step's agent launches on; `null` for a job of no ticket the board holds. */
  ticketPipelineViewOfJob(job: Readonly<Pick<Job, 'ticketIds'>>): TicketPipelineView | null {
    const [ticketId] = job.ticketIds;
    if (ticketId === undefined || !this.tickets().some((ticket) => ticket.frontmatter.id === ticketId)) return null;
    return this.ticketArtifactMoves.ticketPipelineViewOf(ticketId);
  }

  /**
   * The times a red of the ticket's gate step in `phase` returns the work before the ticket waits for User, read from the version the ticket
   * was filed under, as its gates are: none where the step halts for you.
   */
  redResumesAllowedOf(ticketId: string, phase: GatePhase): number {
    const definition = this.records.pipelineOfTicket(ticketId)?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf();
    return PipelineDefinitionUtil.redResumesAllowedOf(PipelineDefinitionUtil.gateStepOfPhase(definition, phase).whenAGateFails);
  }

  /** The name of the ticket's own document in the version it was filed under; `null` when its first step delivers nothing. */
  ownDocumentNameOf(ticketId: string): string | null {
    return this.ticketArtifactMoves.ownDocumentNameOf(ticketId);
  }

  /** Stores a row's hand-over of its matched files, after the change; refuses a name another row delivered and a file not at its step. */
  recordArtifactHandOver(handOver: ArtifactHandOver, at: string): ArtifactHandOverRecorded {
    return this.ticketArtifactMoves.recordHandOver(handOver, at);
  }

  /** User's edit of one file; one of the ticket's text while the ticket waits at a hook point returns it there and enters again. */
  editTicketArtifact(edit: ArtifactEdit, at: string): { stored: boolean; logged: readonly LogRecord[] } {
    const { stored } = this.ticketArtifactMoves.editArtifact(edit, at);
    const ownDocumentName = this.ticketArtifactMoves.ownDocumentNameOf(edit.ticketId);
    const isTheTicketsText = ownDocumentName !== null && DeliversMatchingUtil.namesAreOne(ownDocumentName, edit.fileName);
    if (!stored || !isTheTicketsText) return { stored, logged: [] };
    return { stored, logged: this.hookPointMoves.enterAgainAfterAnEdit(edit.ticketId, at).logged };
  }

  /** What a run of the row still owes when it ends, from the ticket's record and the folder's files too large to store. */
  runEndShortfallOf(ticketId: string, rowId: StepKey, tooLargeFileNames: readonly string[]): RunEndShortfall {
    const delivers = ArtifactStepUtil.deliversOfRow(this.ticketArtifactMoves.ticketPipelineViewOf(ticketId), rowId);
    return ExpectedArtifactsUtil.shortfallAtRunEndOf(delivers, this.records.ticketRecordOf(ticketId), rowId, tooLargeFileNames);
  }

  /** What a hook's run still owes when it ends: the hook's own Delivers, judged against the files its row holds in the ticket's record. */
  hookRunShortfallOf(ticketId: string, hookId: HookId, delivers: readonly DeliversEntry[], tooLargeFileNames: readonly string[]): RunEndShortfall {
    return ExpectedArtifactsUtil.shortfallAtRunEndOf(delivers, this.records.ticketRecordOf(ticketId), hookId, tooLargeFileNames);
  }

  /** The file names a run of the row reads from the ticket's record, by the ticket's own pipeline. */
  namesReadByRowOf(ticketId: string, rowId: StepKey): string[] {
    return ArtifactStepUtil.namesReadByRowOf(this.ticketArtifactMoves.ticketPipelineViewOf(ticketId), rowId);
  }

  /**
   * Each current file a run of the row reads, with its version: every file it reads lies before its row and is past its step, so the
   * versions at its hand-over are those it was given at its launch.
   */
  filesReadByRowOf(ticketId: string, rowId: StepKey): { fileName: string; version: string }[] {
    return this.currentFilesNamedOf(ticketId, this.namesReadByRowOf(ticketId, rowId));
  }

  /** Each current file a hook's run reads, by its Context or Reads, with its version, as its hand-over records what it was made from. */
  filesReadByHookOf(ticketId: string, hook: Readonly<Hook>): { fileName: string; version: string }[] {
    const entries = hook.workDoneBy === 'agent' ? hook.context : hook.reads;
    return this.currentFilesNamedOf(ticketId, entries.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : [])));
  }

  private currentFilesNamedOf(ticketId: string, names: readonly string[]): { fileName: string; version: string }[] {
    const record = this.records.ticketRecordOf(ticketId);
    if (record === null) return [];
    const current = [...new Set(record.entries.flatMap((entry) => (entry.entry === 'artifact-version' ? [entry.fileName] : [])))]
      .flatMap((fileName) => {
        const version = ArtifactStepUtil.currentVersionOf(record, fileName);
        return version === null ? [] : [{ fileName: version.fileName, version: version.version }];
      });
    return current.filter((file) => names.some((name) => DeliversMatchingUtil.patternMatches(name, file.fileName)));
  }

  /** A run's hand-over of its row's files, logged with what the run made them from; the ticket's record holds the versions themselves. */
  logArtifactHandOver(ticketId: string, fields: Extract<LogRecord, { kind: 'artifact-handed-over' }>['fields'], at: string): LogRecord {
    return this.records.logger.log({ kind: 'artifact-handed-over', ticketId, fields }, at);
  }

  /** A granted waiver is an entry of the ticket's record: nothing is written into the ticket. */
  grantTicketWaiver(waiver: GrantedWaiver, at: string): void {
    this.ticketArtifactMoves.grantWaiver(waiver, at);
  }

  /** Each record the change read, with the entries it queued: what the storage holds once the write is done. */
  ticketRecordReadingsAsWritten(): ReadonlyMap<string, TicketRecordReading> {
    return this.records.ticketRecordReadingsAsWritten();
  }

  waiversOfTicket(ticketId: string): ReadonlyMap<number, string> {
    return this.ticketArtifactMoves.waiversOf(ticketId);
  }

  /**
   * Queues one start or end of a round of a run that can change the code; a moment the record holds already is a no-op. A held ticket
   * refuses it `ticket-record-unusable`, as every write to its files.
   */
  recordCommit(request: CommitRecordRequest, at: string): void {
    this.ticketCommits.recordCommit(request, at);
  }

  /** The code asked again as the next review, its place in the queue kept; nothing is asked of a ticket with no approval of the code in this pass. */
  askTheCodeAgain(ticketId: string, asked: Omit<LogRecordFieldsOf<'code-asked-again'>, 'review'>, at: string): Logged {
    return this.codeApprovalMoves.askAgain(ticketId, asked, at);
  }

  /** As `recordCommit`, for a move made on its own: a held ticket keeps no entry, and the move goes on. */
  recordCommitWhereUsable(request: CommitRecordRequest, at: string): void {
    this.ticketCommits.recordCommitWhereUsable(request, at);
  }

  /** A recorded commit whose kept ref git did not make, or a ticket's refs git did not drop (`commit` null); the next sweep keeps what is left. */
  logRecordedCommitNotKept(ticketId: string, commit: string | null, gitMessage: string, at: string): Logged {
    return { logged: [this.records.logger.log({ kind: 'recorded-commit-not-kept', ticketId, fields: { commit, gitMessage } }, at)] };
  }

  /** The tickets whose record cannot be used: no run of them starts and no command writes to their files. */
  ticketIdsWithAnUnusableRecord(): string[] {
    return this.ticketArtifactMoves.heldTicketIds();
  }

  /** Where a queued file stood when the change queued it, which the storage checks again; a later move of the ticket does not change it. */
  standingOfQueuedTicketFile(ticketId: string, fileName: string): ArtifactStepStandingKind {
    return this.ticketArtifactMoves.standingWhenQueuedOf(ticketId, fileName);
  }

  /** What this change queued for the tickets' storage, written after it and before the hold's own write. */
  queuedArtifactWrites(): QueuedArtifactWrites {
    return this.records.queuedArtifactWrites();
  }

  /** Applies the draft as the next version and removes it; refuses a draft made on an earlier version and one that changes nothing. */
  updatePipeline(application: DraftApplication, at: string): PipelineVersionApplied {
    return this.pipelineDraftMoves.updatePipeline(application, at);
  }

  /** Applies an earlier version's definition as the next version; a draft with changes is dropped only when warned of. No board document changes. */
  rollBackPipeline(versionNumber: number, rollback: DraftRollback, at: string): PipelineVersionApplied {
    return this.pipelineDraftMoves.rollBack(versionNumber, rollback, at);
  }

  /** The open setup record; `null` when none is open or the stored one could not be read. */
  pipelineSetup(): Readonly<PipelineSetup> | null {
    return this.setupRecord.openSetupRecord();
  }

  /**
   * User's start of the pipeline agent beside one board document of the edit draft, launched in this hold like a setup's; it serves no setup
   * record, and the draft keeps which job works beside which document and how its writes land.
   */
  startPipelineAgentBesideADocument(onMainLine: Readonly<BoardDocumentOnTheMainLine>, writes: DocumentAgentWrites, at: string): JobChanged {
    const draft = this.pipelineDraftMoves.draftBesideADocument(onMainLine, (jobId) => this.jobById(jobId) !== undefined);
    const launched = this.startPipelineAgent(at);
    this.pipelineDraftMoves.storeDocumentAgent(draft, {
      jobId: launched.job.id, document: { ...onMainLine.document }, writes, proposedEdit: null
    });
    return launched;
  }

  /** The pipeline agent beside a board document of the edit draft; refused `no-pipeline-agent-beside-a-document` where there is none. */
  pipelineDocumentAgent(): Readonly<PipelineDocumentAgent> {
    return this.pipelineDraftMoves.documentAgent();
  }

  /** The pipeline agent beside a document when `jobId` is its job; null otherwise, and for a draft that cannot be read. */
  pipelineDocumentAgentOf(jobId: string): Readonly<PipelineDocumentAgent> | null {
    try {
      const documentAgent = this.pipelineDraftMoves.documentAgent();
      return documentAgent.jobId === jobId ? documentAgent : null;
    } catch (refusal) {
      if (refusal instanceof BoardRefusal) return null;
      throw refusal;
    }
  }

  setPipelineDocumentAgentWrites(writes: DocumentAgentWrites): Readonly<PipelineDocumentAgent> {
    return this.pipelineDraftMoves.setDocumentAgentWrites(writes);
  }

  holdProposedDocumentEdit(markdown: string, at: string): Logged {
    return this.pipelineDraftMoves.holdProposedDocumentEdit(markdown, at);
  }

  discardProposedDocumentEdit(at: string): Logged {
    return this.pipelineDraftMoves.discardProposedDocumentEdit(at);
  }

  takeProposedDocumentEdit(): { documentAgent: Readonly<PipelineDocumentAgent>; markdown: string } {
    return this.pipelineDraftMoves.takeProposedDocumentEdit();
  }

  /** The setup's draft, the one draft of purpose `setup`; `null` while none is open or the draft cannot be read. */
  pipelineSetupDraft(): Readonly<PipelineDraftRecord> | null {
    try {
      return this.pipelineDraftMoves.setupDraft();
    } catch (refusal) {
      if (refusal instanceof BoardRefusal) return null;
      throw refusal;
    }
  }

  openSetupOf(setupId: string): Readonly<PipelineSetup> {
    return this.setupRecord.openSetupOf(setupId);
  }

  requireResumableSetup(setupId: string): Readonly<PipelineSetup> {
    return this.pipelineSetups.requireResumableSetup(setupId);
  }

  gateToProfileOf(fromDraft: boolean, gateName: string): GateToProfile {
    return this.gateProfiles.gateToProfileOf(fromDraft, gateName);
  }

  pipelineSetupWrite(): { write: 'record'; setup: PipelineSetup } | { write: 'removed' } | { write: 'unchanged' } {
    return this.setupRecord.pipelineSetupWrite();
  }

  /** What a gate run of the ticket's `phase` that starts now records on its row: that phase's hash in its own version; `null` with no pipeline stored. */
  gateRunStampOf(ticketId: string, phase: GatePhase): GateRunStamp | null {
    const pipeline = this.records.pipelineOfTicket(ticketId);
    return pipeline === null ? null : AppliedPipelineUtil.gateRunStampOf(pipeline, phase);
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
    return this.ticketForecasts.ticketForecastsOf(targetOf);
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

  /** The edit session of any markdown file of a ticket, by the ticket and the file name. */
  artifactSessions(): ArtifactSessions {
    return this.artifactSessionRules;
  }

  /**
   * User's Compact or Clear of a document's agent: a running one stops at once and ends `replaced` when its session ended, a waiting one ends
   * here, and the document's next turn starts a fresh agent with the document at its current version. No live agent has nothing to end.
   */
  startDocumentAgentAfresh(
    ticketId: string, document: TicketDocumentKind, freshStart: FreshStart, at: string,
  ): { changed: boolean; jobId: string | null; logged: readonly LogRecord[] } {
    this.ticketDocumentRules.requireHeldDocument(ticketId, document);
    const agent = DocumentAgentJobUtil.liveAgentOf(this.jobs(), ticketId, document);
    return this.startAgentAfresh(agent, freshStart, () => this.ticketDocumentRules.markFreshStart(ticketId, document, freshStart), at);
  }

  /**
   * User's Compact or Clear of the agent of any file's session, as `startDocumentAgentAfresh` does for the spec's and the plan's. A spec or a
   * plan whose documents are not opened has no agent, so it changes nothing.
   */
  startAgentOfFileAfresh(
    ticketId: string, fileName: string, freshStart: FreshStart, at: string,
  ): { changed: boolean; jobId: string | null; logged: readonly LogRecord[] } {
    const document = this.artifactSessionRules.documentKindOf(ticketId, fileName);
    const agent = DocumentAgentJobUtil.liveAgentOfFile(this.jobs(), ticketId, fileName, document);
    return this.startAgentAfresh(agent, freshStart, () => this.artifactSessionRules.markFreshStart(ticketId, fileName, freshStart), at);
  }

  private startAgentAfresh(
    agent: Readonly<Job> | null, freshStart: FreshStart, markFreshStart: () => void, at: string,
  ): { changed: boolean; jobId: string | null; logged: readonly LogRecord[] } {
    if (agent === null) return { changed: false, jobId: null, logged: [] };
    if (agent.state === 'running' || agent.state === 'stopping') {
      markFreshStart();
      const moved = agent.state === 'running' ? this.jobRules.moveJob(agent.id, 'stopping', at).logged : [];
      return { changed: true, jobId: agent.id, logged: moved };
    }
    return { changed: true, jobId: agent.id, logged: this.endJob(agent.id, { outcome: 'replaced', cause: FRESH_START_CAUSES[freshStart] }, at).logged };
  }

  liveDocumentAgentOf(jobId: string | undefined): LiveDocumentAgent {
    return this.jobRules.liveDocumentAgentOf(jobId);
  }

  liveFileAgentOf(jobId: string | undefined): LiveFileAgent {
    return this.jobRules.liveFileAgentOf(jobId);
  }

  /** The ticket's spec and plan with the texts held of their versions; `null` for a ticket whose documents are not opened. */
  editedDocumentsOf(ticketId: string): Readonly<EditedDocuments> | null {
    return this.records.editedDocumentsOf(ticketId) ?? null;
  }

  /** Every opened ticket's spec and plan. */
  everyEditedDocuments(): readonly Readonly<EditedDocuments>[] {
    return this.records.everyEditedDocuments();
  }

  changedArtifactSessionRecords(): readonly ArtifactSessionRecord[] {
    return this.records.changedArtifactSessionRecords;
  }

  /** Every session record the Board holds, opened ones included. */
  artifactSessionRecords(): readonly Readonly<ArtifactSessionRecord>[] {
    return this.records.artifactSessionRecords;
  }

  /** The ticket's text: the current version of its own document once one is delivered, its request until then. */
  ticketTextOf(ticketId: string): string {
    return this.records.ticketTextOf(ticketId);
  }

  /**
   * The versions whose texts the Board's document moves and readiness read: every version of each opened ticket's documents and the
   * current version of each open ticket's own document, for the tickets whose record was read.
   */
  documentTextsToRead(): readonly { ticketId: string; fileName: string; version: string }[] {
    return this.records.documentTextsToRead();
  }

  /** The texts read before a change, each by ticket and version; `null` for one that could not be read, which makes the documents unreadable. */
  holdDocumentTexts(readings: readonly DocumentTextReading[]): void {
    for (const reading of readings) {
      if (reading.text === null) this.records.ticketIdsWithUnreadableDocumentTexts.add(reading.ticketId);
      else this.records.holdDocumentText(reading.ticketId, reading.version, reading.text);
    }
  }

  /** Every text this Board holds, the versions its change made among them, as `holdDocumentTexts` takes them for a Board that only reads. */
  heldDocumentTexts(): DocumentTextReading[] {
    return this.records.heldDocumentTexts();
  }

  removedDrafts(): readonly Draft[] {
    return this.records.removedDraftRecords;
  }
}
