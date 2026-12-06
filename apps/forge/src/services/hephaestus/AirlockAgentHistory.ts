/** Who the Airlock agents of a merge job are and were, read from the log: the next agent to launch, its scope and how often it resumed. */
import type { Job, JobRole }        from '../../domain/tracker-model/@types/Job.ts';
import type { Board }               from '../../domain/tracker-model/Board.ts';
import { HANDOFF_RED_INTERRUPTION } from '../../domain/tracker-model/constants/JobStates.ts';
import type { AirlockAgentScope }   from './@types/AirlockAgentScope.ts';
import { JobResumption }            from './JobResumption.ts';

/** The Airlock agents launched under one merge job, in launch order, and the newest one's ending. */
export interface AirlockAgentHistory {
  /**
   * The conflict or red handoff launches and the red resumes; a fresh agent in place of one that could not resume adds none, and neither
   * does a conflict re-reviewer, a fresh session of its own.
   */
  resumes:       number;
  freshAgentIds: ReadonlySet<string>;
  newestEnding:  { jobId: string; outcome: string; attempt: number; role: JobRole | null } | null;
}

/** An agent interrupted, or waiting through the gate with its session stopped, holds nothing; any other awaits its spawn, runs or reported. */
export const MERGE_AGENT_STATES_HOLDING_NO_SLOT: ReadonlySet<Job['state']> = new Set<Job['state']>(['interrupted', 'gating']);

/**
 * The ticket's last worker from history, whatever the pipeline says now; with none ended, its reviewer, or its builder with no review
 * step.
 */
function homeWorkerScopeOf(board: Board, ticketId: string): AirlockAgentScope {
  const lastWorker = JobResumption.lastWorkerOf(board.logRecordsSoFar(), ticketId);
  const roleOfTheFlow = board.reviewIsSetFor(ticketId) ? 'reviewer' : 'builder';
  // A conflict re-reviewer kept as the last worker after the code was asked again stands in for the reviewer, or the builder with no review.
  if (lastWorker === null || lastWorker.role === 'conflict-re-reviewer') return { role: roleOfTheFlow };
  return { role: lastWorker.role };
}

/** The conflict re-reviewer a resolution too large to merge unread still needs; `null` once one was launched, or when none is needed. */
function nextConflictReReviewerOf(board: Board, job: Readonly<Job>, resolutionNeedsAReReview: boolean): AirlockAgentScope | null {
  if (!resolutionNeedsAReReview) return null;
  const reReviewerWasLaunched = board.logRecordsSoFar()
    .some((record) => record.kind === 'job-launched' && record.fields.parentJobId === job.id && record.fields.role === 'conflict-re-reviewer');
  return reReviewerWasLaunched ? null : { role: 'conflict-re-reviewer' };
}

function airlockAgentHistoryOf(board: Board, job: Readonly<Job>): AirlockAgentHistory {
  const launchByJobId = new Map<string, { attempt: number; role: JobRole | null }>();
  const freshAgentIds = new Set<string>();
  let resumes = 0;
  let newestEnding: AirlockAgentHistory['newestEnding'] = null;
  for (const record of board.logRecordsSoFar()) {
    if (record.kind === 'job-launched' && record.fields.parentJobId === job.id && record.fields.kind !== 'refresh') {
      launchByJobId.set(record.jobId, { attempt: record.fields.attempt, role: record.fields.role });
      const isFresh = newestEnding?.outcome === 'replaced' || record.fields.role === 'conflict-re-reviewer';
      if (isFresh) freshAgentIds.add(record.jobId);
      else resumes += 1;
    }
    if (record.kind === 'job-resumed' && launchByJobId.has(record.jobId) && record.fields.cause === HANDOFF_RED_INTERRUPTION) resumes += 1;
    const launch = record.kind === 'job-ended' ? launchByJobId.get(record.jobId) : undefined;
    if (record.kind === 'job-ended' && launch !== undefined) newestEnding = { jobId: record.jobId, outcome: record.fields.outcome, ...launch };
  }
  return { resumes, freshAgentIds, newestEnding };
}

/** How often the agent's session was resumed after a red handoff. */
function redResumesOf(board: Board, agent: Readonly<Job>): number {
  return board.logRecordsSoFar().filter((record) => record.kind === 'job-resumed' && record.jobId === agent.id && record.fields.cause === HANDOFF_RED_INTERRUPTION).length;
}

export const AirlockAgentHistory = Object.freeze({
  homeWorkerScopeOf,
  nextConflictReReviewerOf,
  airlockAgentHistoryOf,
  redResumesOf,
});
