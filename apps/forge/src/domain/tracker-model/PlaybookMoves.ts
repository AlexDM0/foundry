/** The steps the Playbook derives from the board, applied in order, each through the part of the board that owns its move. */
import type { LifecycleAdvanced, Logged } from './@types/BoardChanges.ts';
import type { JobEnding }                 from './@types/Job.ts';
import type { LifecycleLimits }           from './@types/LifecycleLimits.ts';
import type { LogRecord }                 from './@types/LogRecord.ts';
import type {
  DecisionDraft,
  DecisionWording,
  PlaybookObservations,
  PlaybookStep
} from './@types/PlaybookStep.ts';
import type { Ticket }                                                     from './@types/Ticket.ts';
import type { ArtifactSessions }                                           from './ArtifactSessions.ts';
import type { BoardRecords }                                               from './BoardRecords.ts';
import type { CodeApprovalMoves }                                          from './CodeApprovalMoves.ts';
import type { Decisions }                                                  from './Decisions.ts';
import { DOCUMENTS_HOLD_REASON, RECORD_HOLD_REASON, type DispatchQueries } from './DispatchQueries.ts';
import type { HookPointMoves }                                             from './HookPointMoves.ts';
import type { HookRuns, ReturnedWorkMessageOf }                            from './HookRuns.ts';
import type { IncidentMoves }                                              from './IncidentMoves.ts';
import type { Incidents }                                                  from './Incidents.ts';
import type { JobControls }                                                from './JobControls.ts';
import type { Jobs }                                                       from './Jobs.ts';
import type { MergeQueueMarks }                                            from './MergeQueueMarks.ts';
import {
  Playbook,
  type PlaybookCodeApproval,
  type PlaybookFacts,
  type PlaybookTicket
} from './Playbook.ts';
import type { TicketSettings }                         from './TicketSettings.ts';
import type { TrackerChanges }                         from './TrackerChanges.ts';
import { PARKED_HOLD_PREFIX, RETIRED_DECISION_REASON } from './constants/DecisionAndIncidentVocabulary.ts';
import { AppliedPipelineUtil }                         from './utils/AppliedPipelineUtil.ts';

export interface PlaybookMovesInput {
  records:           BoardRecords;
  artifactSessions:  ArtifactSessions;
  jobRules:          Jobs;
  jobControls:       JobControls;
  decisionRules:     Decisions;
  incidentRules:     Incidents;
  incidentMoves:     IncidentMoves;
  dispatchQueries:   DispatchQueries;
  mergeQueueMarks:   MergeQueueMarks;
  codeApprovalMoves: CodeApprovalMoves;
  ticketSettings:    TicketSettings;
  trackerChanges:    TrackerChanges;
  hookPointMoves:    HookPointMoves;
  hookRuns:          HookRuns;
  /** The Board's end of a job, which also rebinds the job's open questions to its ticket. */
  endJob:            (jobId: string, ending: JobEnding, at: string) => Logged;
}

/** The words a pass gives the steps it applies, since the Board words nothing. */
interface PlaybookWording {
  decisionWordingOf:     (draft: DecisionDraft) => DecisionWording;
  returnedWorkMessageOf: ReturnedWorkMessageOf;
}

/** A caller that words no returned work, a spec of other steps, queues the planner no message. */
const NO_RETURNED_WORK_MESSAGE: ReturnedWorkMessageOf = () => '';

export class PlaybookMoves {
  constructor(private readonly input: PlaybookMovesInput) {}

  /**
   * Applies every step the Playbook derives from this board, in order, each record stamped `limits.now`. A decision the policy
   * opens is worded by `decisionWordingOf`, since the policy holds no words.
   */
  followPlaybook(
    limits: LifecycleLimits,
    observations: PlaybookObservations,
    decisionWordingOf: (draft: DecisionDraft) => DecisionWording,
    returnedWorkMessageOf: ReturnedWorkMessageOf = NO_RETURNED_WORK_MESSAGE,
  ): LifecycleAdvanced {
    const recordHolds = this.logRecordHoldChanges(limits.now);
    const steps = Playbook.nextStepsOf(this.playbookFactsOf(observations), limits);
    const logged = steps.flatMap((step) => this.applyPlaybookStep(step, { decisionWordingOf, returnedWorkMessageOf }, limits.now));
    return { steps, logged: [...recordHolds, ...logged] };
  }

  /** Logs each open ticket whose record became unusable since the log last said so, and each that became usable again, so no hold is silent. */
  private logRecordHoldChanges(at: string): readonly LogRecord[] {
    const heldByTheLog = new Set<string>();
    for (const record of [...this.input.records.storedLogRecords, ...this.input.records.loggedRecords]) {
      if (record.kind === 'ticket-record-held') heldByTheLog.add(record.ticketId);
      if (record.kind === 'ticket-record-released') heldByTheLog.delete(record.ticketId);
      if (record.kind === 'tracker-cleared') heldByTheLog.clear();
    }
    return [...this.input.records.ticketRecordReadings.entries()].flatMap(([ticketId, reading]) => {
      const isHeld = reading.verdict !== 'read';
      if (isHeld === heldByTheLog.has(ticketId)) return [];
      return [isHeld
        ? this.input.records.logger.log({ kind: 'ticket-record-held', ticketId, fields: { verdict: reading.verdict } }, at)
        : this.input.records.logger.log({ kind: 'ticket-record-released', ticketId, fields: {} }, at)];
    });
  }

  private playbookFactsOf(observations: PlaybookObservations): PlaybookFacts {
    return {
      tickets:                     this.input.records.ticketRecords.map((ticket) => this.playbookTicketOf(ticket, observations)),
      jobs:                        this.input.jobRules.jobs(),
      decisions:                   this.input.decisionRules.decisions(),
      incidents:                   this.input.incidentRules.incidents(),
      logRecords:                  [...this.input.records.storedLogRecords, ...this.input.records.loggedRecords],
      readinessPositionByTicketId: this.input.dispatchQueries.readinessPositionByTicketId(),
      concurrencyLimit:            this.input.dispatchQueries.concurrency().limit,
      hephaestusState:             this.input.dispatchQueries.hephaestusState(),
      pipelineIsSet:               this.input.records.appliedPipeline() !== null,
      assistantIsOn:               this.input.records.assistantIsOn(),
      reviewIsSet:                 AppliedPipelineUtil.reviewOf(this.input.records.appliedPipeline()) !== null,
      ticketDocuments:             Playbook.ticketDocumentFactsOf(this.input.records.everyEditedDocuments()),
      fileAgentMessages:           this.input.artifactSessions.fileAgentsWithAQueuedMessage(),
      recordHeldTicketIds:         this.input.records.ticketRecords
        .map((ticket) => ticket.frontmatter.id)
        .filter((ticketId) => this.input.dispatchQueries.ticketIsHeldByItsRecord(ticketId)),
      observations,
    };
  }

  /** A hold the ticket's record or documents put on it, which the ticket's own `hold` never stores. */
  private derivedHoldOf(ticket: Readonly<Ticket>): { hold?: string } {
    if (this.input.dispatchQueries.ticketIsHeldByItsRecord(ticket.frontmatter.id)) return { hold: RECORD_HOLD_REASON };
    if (this.input.dispatchQueries.ticketIsHeldByItsDocuments(ticket)) return { hold: DOCUMENTS_HOLD_REASON };
    return {};
  }

  /** The ticket as the Playbook reads it: its frontmatter, whether it is queued to land, and the hook point it waits at. */
  private playbookTicketOf(ticket: Readonly<Ticket>, observations: PlaybookObservations): PlaybookTicket {
    const derivedHold = ticket.frontmatter.hold === undefined ? this.derivedHoldOf(ticket) : {};
    const { hookPoint, ...frontmatter } = ticket.frontmatter;
    const nextHook = hookPoint === undefined ? null : this.input.hookRuns.nextHookOf(frontmatter.id);
    const waitsAt = hookPoint === undefined ? {} : {
      waitsAt: {
        hookPoint:       hookPoint.hookPoint,
        hooksHavePassed: this.input.hookPointMoves.hooksHavePassed(frontmatter.id),
        ...(nextHook === null ? {} : { nextHook }),
      },
    };
    return {
      ...frontmatter,
      line:        this.input.records.lineOfTicket(ticket),
      ...derivedHold,
      mergeQueued: this.input.mergeQueueMarks.ticketIsMergeQueued(frontmatter.id),
      ...waitsAt,
      ...this.codeApprovalFactsOf(frontmatter.id, observations),
    };
  }

  private codeApprovalFactsOf(ticketId: string, observations: PlaybookObservations): { codeApproval?: PlaybookCodeApproval } {
    const reading = observations.codeBranchReadings?.get(ticketId);
    if (reading === undefined || !this.input.codeApprovalMoves.ticketIsAtApproveTheCode(ticketId)) return {};
    return { codeApproval: this.input.codeApprovalMoves.playbookFactsOf(ticketId, reading) };
  }

  private applyPlaybookStep(step: PlaybookStep, wording: PlaybookWording, at: string): readonly LogRecord[] {
    const { decisionWordingOf } = wording;
    const openDecision = (draft: DecisionDraft): readonly LogRecord[] => this.input.decisionRules.openDecision({
      ...draft, askedBy: 'hephaestus', requestId: null, ...decisionWordingOf(draft)
    }, at).logged;
    switch (step.kind) {
      case 'launch-build':
        return this.input.jobRules.launchJob({
          kind: 'build', role: 'builder', ticketIds: [step.ticketId], parentJobId: null, attempt: step.attempt, target: step.target
        }, at).logged;
      case 'launch-review':
        return this.input.jobRules.launchJob({
          kind:        'review',
          role:        step.round > 1 ? 're-reviewer' : 'reviewer',
          ticketIds:   [step.ticketId],
          parentJobId: null,
          attempt:     step.round,
          target:      step.target,
        }, at).logged;
      case 'boot-assistant':
        return this.input.jobRules.launchJob({
          kind: 'assistant', role: 'assistant', ticketIds: [], parentJobId: null, attempt: 1, target: null
        }, at).logged;
      case 'withdraw-retired-decision':
        return this.input.decisionRules.withdrawDecision(step.decisionId, RETIRED_DECISION_REASON, at).logged;
      case 'resume-job':
        return this.input.jobRules.moveJob(step.jobId, 'running', at, { instructed: step.instructed }).logged;
      case 'replace-job':
        return this.input.endJob(step.jobId, { outcome: 'replaced' }, at).logged;
      case 'await-answer':
        return this.input.jobRules.moveJob(step.jobId, 'awaiting-answer', at).logged;
      case 'refresh-intake':
        return this.input.jobControls.refreshIntake(step.jobId, at).logged;
      case 'park':
        return [
          ...step.jobId === undefined ? [] : this.input.endJob(step.jobId, { outcome: 'failed', cause: step.cause }, at).logged,
          ...this.input.ticketSettings.holdTicket(step.ticketId, `${PARKED_HOLD_PREFIX}${step.cause}`, at).logged,
          ...openDecision({ kind: 'parked', ticketIds: [step.ticketId], jobId: null }),
        ];
      case 'open-decision':
        return openDecision(step.decision);
      case 'open-incident':
        return this.input.incidentRules.openIncident(step.incident, at).logged;
      case 'default-incident':
        return this.input.incidentMoves.defaultIncident(step.incidentId, step.cause, decisionWordingOf, at);
      case 'pause-hephaestus':
        return this.input.trackerChanges.setHephaestusState('paused', at).logged;
      case 'await-machine-slot':
        return [];
      case 'launch-document-agent':
        if (step.document === null) return this.input.jobRules.launchOrResumeAgentOfFile(step.ticketId, step.agent, at).logged;
        return this.input.jobRules.launchOrResumeDocumentAgent(step.ticketId, step.document, at).logged;
      case 'leave-hook-point':
        return this.input.hookPointMoves.leaveHookPoint(step.ticketId, at).logged;
      case 'launch-hook-run':
        return this.input.hookRuns.launchHookRun(step.ticketId, step.hookId, at).logged;
      case 'return-hook-work':
        return this.input.hookRuns.returnTheWork(step.ticketId, step.hookId, wording.returnedWorkMessageOf, at).logged;
      // Hephaestus acts on it in the same hold: the stored proposals and the worktree's tree are outside the board.
      case 'act-on-waiver-answer':
        return [];
      case 'start-code-review':
        return this.input.codeApprovalMoves.startReview(step.ticketId, step.how, { branchCommit: step.commit, commitsBehind: step.commitsBehind }, at).logged;
      // Hephaestus launches it in the same hold: the bring-up resumes the ticket's last worker, which the board's jobs alone do not name.
      case 'launch-bring-up':
        return [];
    }
  }
}
