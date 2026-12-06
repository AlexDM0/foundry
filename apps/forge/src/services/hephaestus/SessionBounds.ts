/**
 * A step's agent session is bound in turns by its step in the pipeline its ticket runs on: the builder and the reviewers over the session,
 * Spec, Ticket and Plan only until their first delivery. The job's first launch keeps the bound in its folder, so a pipeline edit never
 * changes a running session.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join }                  from 'node:path';

import { SessionBoundIngestion }    from '../../adapters/session-bound/SessionBoundIngestion.ts';
import { createSessionBoundWriter } from '../../adapters/session-bound/SessionBoundWriter.ts';
import type { Job }                 from '../../domain/tracker-model/@types/Job.ts';
import type { Board }               from '../../domain/tracker-model/Board.ts';
import { JobAgentStepUtil }         from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';

const SESSION_BOUND_FILE = 'session-bound.json';

/** The bound of the job's step now; `null` for a job no agent step runs, such as a hook's agent, whose hook bounds it, or a fixed agent. */
function stepBoundTurnsOf(board: Board, job: Readonly<Job>): number | null {
  const stepKey = JobAgentStepUtil.agentStepKeyOfRole(job.role);
  const phases = board.ticketPipelineViewOfJob(job);
  return stepKey === null || phases === null ? null : JobAgentStepUtil.boundTurnsOf(phases, stepKey);
}

/** Written once, at the job's first launch: every later instance keeps it. */
function recordSessionBound(jobFolder: string, boundTurns: number): void {
  const boundPath = join(jobFolder, SESSION_BOUND_FILE);
  if (existsSync(boundPath)) return;
  mkdirSync(jobFolder, { recursive: true });
  createSessionBoundWriter(boundPath).write(boundTurns);
}

/**
 * The bound the job's first launch recorded; `null` before one was recorded, and for a record that cannot be read, so the session still
 * winds down at its step's default bound.
 */
function recordedBoundTurnsOf(jobFolder: string): number | null {
  const reading = new SessionBoundIngestion(join(jobFolder, SESSION_BOUND_FILE)).read();
  return reading.verdict === 'readable' ? reading.boundTurns : null;
}

export const SessionBounds = Object.freeze({ stepBoundTurnsOf, recordSessionBound, recordedBoundTurnsOf });
