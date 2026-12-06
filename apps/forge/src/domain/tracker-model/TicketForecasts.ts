/**
 * The forecast of each open ticket: its lifecycle steps from the one under way, or the next one, to its landing, and the tickets that wait
 * on it. A forecast, never a decision: the Playbook decides; this reads the same facts and the Playbook's own counts, and
 * `src/domain/tracker-model/Playbook.forecast.spec.ts` holds its first step to the step the Playbook takes.
 */
import type { Job, JobState }                                       from './@types/Job.ts';
import type { AppliedPipeline }                                     from './@types/Pipeline.ts';
import type { TicketFrontmatter, TicketStatus }                     from './@types/Ticket.ts';
import type { TicketDependent, TicketForecast, TicketForecastStep } from './@types/TicketForecast.ts';
import type { TicketLine }                                          from './@types/Track.ts';
import type { MergeTargetOf }                                       from './AirlockClaims.ts';
import type { BoardRecords }                                        from './BoardRecords.ts';
import type { CodeApprovalMoves }                                   from './CodeApprovalMoves.ts';
import type { HookPointMoves }                                      from './HookPointMoves.ts';
import type { Jobs }                                                from './Jobs.ts';
import type { NextLaunchNumbers }                                   from './Playbook.ts';
import { Playbook }                                                 from './Playbook.ts';
import { AppliedPipelineUtil }                                      from './utils/AppliedPipelineUtil.ts';
import type { DependencyStanding }                                  from './utils/TicketDependencyUtil.ts';
import { TicketDependencyUtil }                                     from './utils/TicketDependencyUtil.ts';
import { TicketLineUtil }                                           from './utils/TicketLineUtil.ts';

/** The statuses whose work still lies ahead under Hephaestus: every other ticket is unready, landed or closed, but a track's `reviewed`. */
const FORECAST_TICKET_STATUSES: readonly TicketStatus[] = ['committed', 'in-progress', 'in-review'];

/** A filed ticket no builder can take yet, which can neither start nor be said to wait. */
const UNREADY_TICKET_STATUSES: readonly TicketStatus[] = ['draft', 'ready-for-review'];

/** The states in which a build job's handoff is in Customs or its gates run. */
const CUSTOMS_JOB_STATES: readonly JobState[] = ['in-customs', 'gating'];

/** The round of a review after a build still to come: finishing the ticket again starts its rounds over. */
const FIRST_REVIEW_ROUND = 1;

interface ForecastSteps {
  steps:            TicketForecastStep[];
  currentStepIndex: number | null;
}

/** What every ticket's forecast reads alike: the pipeline, the merge targets and the Playbook's launch numbers. */
interface ForecastReading {
  pipeline:      Readonly<AppliedPipeline>;
  targetOf:      MergeTargetOf | null;
  launchNumbers: ReadonlyMap<string, NextLaunchNumbers>;
}

export class TicketForecasts {
  constructor(
    private readonly records: BoardRecords,
    private readonly jobRules: Jobs,
    private readonly codeApprovalMoves: CodeApprovalMoves,
    private readonly hookPointMoves: HookPointMoves,
  ) {}

  /**
   * In board order, one per committed, in-progress or in-review ticket and per ticket landed on its track; none while no pipeline is set,
   * since nothing launches then.
   */
  ticketForecastsOf(targetOf: MergeTargetOf | null): TicketForecast[] {
    const pipeline = this.records.appliedPipeline();
    if (pipeline === null) return [];
    const trackEpicKeys   = this.records.trackEpicKeys();
    const tickets         = this.records.ticketRecords.map((ticket) => ({ ...ticket.frontmatter, line: TicketLineUtil.lineOfTicket(ticket.frontmatter, trackEpicKeys) }));
    const forecastTickets = tickets.filter((ticket) => FORECAST_TICKET_STATUSES.includes(ticket.status) || (ticket.status === 'reviewed' && ticket.line.kind === 'track'));
    const logRecords      = [...this.records.storedLogRecords, ...this.records.loggedRecords];
    const reading: ForecastReading = { pipeline, targetOf, launchNumbers: Playbook.nextLaunchNumbersOf(forecastTickets, logRecords) };
    const standingById    = this.records.dependencyStandingById();
    return forecastTickets.map((ticket) => ({
      ticketId:   ticket.id,
      ...this.stepsAtAHookPointOf(ticket, this.stepsOf(ticket, ticket.line, reading)),
      dependents: dependentsOf(ticket.id, tickets, standingById),
    }));
  }

  /**
   * A waiting ticket's first step is its hook point, then each of its hooks still to pass in the order they run: the Playbook's first step
   * for it is that wait's, a hook's run or its leave, whatever follows.
   */
  private stepsAtAHookPointOf(ticket: Readonly<TicketFrontmatter>, forecast: ForecastSteps): ForecastSteps {
    if (ticket.hookPoint === undefined) return forecast;
    const { hookPoint } = ticket.hookPoint;
    const hookSteps = this.hookPointMoves.pendingHooksOf(ticket.id).map((hookId): TicketForecastStep => ({
      kind: 'hook-run', hookPoint, hookId, jobId: this.jobRules.jobs().find((job) => job.hookId === hookId && job.ticketIds.includes(ticket.id))?.id ?? null,
    }));
    return { steps: [{ kind: 'at-hook-point', hookPoint }, ...hookSteps, ...forecast.steps], currentStepIndex: null };
  }

  private stepsOf(ticket: Readonly<TicketFrontmatter>, line: TicketLine, reading: ForecastReading): ForecastSteps {
    if (line.kind === 'track' && ticket.status === 'reviewed') return { steps: [{ kind: 'await-merge-with-main', track: line.epicKey }], currentStepIndex: null };
    const launchNumbers = reading.launchNumbers.get(ticket.id) ?? { buildAttempt: 1, reviewRound: FIRST_REVIEW_ROUND };
    const ticketPipeline = this.records.pipelineOfTicket(ticket.id) ?? reading.pipeline;
    const gateNames     = AppliedPipelineUtil.gatesOfPhase(ticketPipeline, 'build').map((gate) => gate.name);
    const reviewIsSet   = AppliedPipelineUtil.ticketReviewOf(ticketPipeline, ticket.trackMerge) !== null;
    const target        = reading.targetOf === null ? null : reading.targetOf(line);
    const landsOnMain   = line.kind === 'main-line' || line.merge === 'merge-to-main';
    const codeIsApproved = this.codeApprovalMoves.approvalsOfThisPassOf(ticket.id).length > 0 || this.codeApprovalMoves.moveByHandOfThisPassOf(ticket.id) !== null;
    const approvalSteps: TicketForecastStep[] = landsOnMain && AppliedPipelineUtil.approvalIsOn(reading.pipeline, 'merge') && !codeIsApproved
      ? [{ kind: 'merge-approval', target }]
      : [];
    const landingSteps    = [...approvalSteps, ...landingStepsOf(line, target)];
    const reviewStepsOf   = (round: number): TicketForecastStep[] => (reviewIsSet ? [{ kind: 'review', round, jobId: null }] : []);
    const afterBuildSteps = [...reviewStepsOf(FIRST_REVIEW_ROUND), ...landingSteps];
    const liveJob         = this.liveJobOf(ticket.id);
    switch (liveJob?.kind) {
      case 'build':
        if (CUSTOMS_JOB_STATES.includes(liveJob.state)) return { steps: [{ kind: 'customs-and-gates', gateNames, jobId: liveJob.id }, ...afterBuildSteps], currentStepIndex: 0 };
        return {
          steps:            [{ kind: 'build', attempt: liveJob.attempt, jobId: liveJob.id }, { kind: 'customs-and-gates', gateNames, jobId: null }, ...afterBuildSteps],
          currentStepIndex: 0,
        };
      case 'review':
        return { steps: [{ kind: 'review', round: liveJob.attempt, jobId: liveJob.id }, ...landingSteps], currentStepIndex: 0 };
      case 'merge':
      case 'merge-agent':
        return { steps: landingStepsOf(line, target), currentStepIndex: 0 };
      default:
        break;
    }
    if (ticket.status !== 'in-review') {
      return {
        steps:            [{ kind: 'build', attempt: launchNumbers.buildAttempt, jobId: null }, { kind: 'customs-and-gates', gateNames, jobId: null }, ...afterBuildSteps],
        currentStepIndex: null,
      };
    }
    // A passed review queued the ticket to land: it waits for its Airlock, never for another review.
    const record = this.records.ticketRecordById(ticket.id);
    const queued = record !== undefined && this.records.linkedTaskRecordOf(record)?.mergeQueued === true;
    const reviewSteps = queued ? [] : reviewStepsOf(launchNumbers.reviewRound);
    return { steps: [...reviewSteps, ...landingSteps], currentStepIndex: null };
  }

  /** The build, review or Airlock job working on the ticket: the Playbook keeps at most one on a ticket. */
  private liveJobOf(ticketId: string): Readonly<Job> | undefined {
    return this.jobRules.jobs().find((job) => job.ticketIds.includes(ticketId));
  }
}

/** A track's ticket integrates into the track's branch and waits for the track's merge to main; the merge-to-main ticket lands on main. */
function landingStepsOf(line: TicketLine, target: string | null): TicketForecastStep[] {
  if (line.kind === 'main-line' || line.merge === 'merge-to-main') return [{ kind: 'land', target }];
  return [{ kind: 'integrate', target, track: line.epicKey }, { kind: 'await-merge-with-main', track: line.epicKey }];
}

/** Every ticket a builder can take or has taken whose unsettled dependencies name the ticket, in board order. */
function dependentsOf(
  ticketId:     string,
  tickets:      readonly Readonly<TicketFrontmatter & { line: TicketLine }>[],
  standingById: ReadonlyMap<string, DependencyStanding>,
): TicketDependent[] {
  return tickets
    .filter((candidate) => !UNREADY_TICKET_STATUSES.includes(candidate.status))
    .flatMap((candidate) => {
      const waitingOn = TicketDependencyUtil.waitingOnOf(candidate, standingById, candidate.line);
      if (!waitingOn.includes(ticketId)) return [];
      return [{ ticketId: candidate.id, stillWaitingOnTicketIds: waitingOn.filter((dependencyId) => dependencyId !== ticketId) }];
    });
}
