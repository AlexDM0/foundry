/** Which run a job's agent makes on the code, read from its kind, and the next gate step after that run. */
import type { HookPointName }                                        from '../../domain/tracker-model/@types/HookPoint.ts';
import type { Job }                                                  from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline }                                      from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                                                from '../../domain/tracker-model/Board.ts';
import { JobAgentStepUtil }                                          from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import { type CodeChangingRun, type NextGateStep, NextGateStepUtil } from '../../domain/tracker-model/utils/NextGateStepUtil.ts';
import { type TicketGatePipelineBoard, TicketGatePipelines }         from './TicketGatePipelines.ts';
import { REVIEW_JOB_KIND }                                           from './WorktreeJobs.ts';

/** The ticket's version is read where the board answers it; a board that does not reads the applied version, as before. */
export type NextGateStepBoard = Pick<Board, 'appliedPipeline' | 'jobs' | 'reviewIsSetFor' | 'hookOfRun' | 'hookPointOfTicket' | 'ticketPipelineViewOfJob'>
  & Partial<Pick<Board, 'pipelineOfTicket' | 'ticketByReference'>>;

function boardReadsTicketVersions(board: NextGateStepBoard): board is NextGateStepBoard & TicketGatePipelineBoard {
  return board.pipelineOfTicket !== undefined && board.ticketByReference !== undefined;
}

function gatePipelineOfJob(board: NextGateStepBoard, job: Readonly<Job>): Readonly<AppliedPipeline> | null {
  return boardReadsTicketVersions(board) ? TicketGatePipelines.pipelineOfJobOnBoard(board, job) : board.appliedPipeline();
}

/** The hook points where a hook may change the code, each with the run its commits make. */
const HOOK_RUN_OF_HOOK_POINT: Readonly<Partial<Record<HookPointName, CodeChangingRun>>> = Object.freeze({
  'after-the-build':  'hook-after-the-build',
  'after-the-review': 'hook-after-the-review',
});

/** A hook's run changes the code only with "May change the code" on, at the hook point its ticket waits at. */
function hookRunOf(board: Pick<Board, 'hookOfRun' | 'hookPointOfTicket'>, job: Readonly<Job>): CodeChangingRun | null {
  const hook = board.hookOfRun(job);
  const hookPoint = board.hookPointOfTicket(job.ticketIds[0] ?? '')?.hookPoint;
  if (hook?.workDoneBy !== 'agent' || hook.codeAccess !== 'worktree' || hookPoint === undefined) return null;
  return HOOK_RUN_OF_HOOK_POINT[hookPoint] ?? null;
}

/**
 * `null` for a job whose agent changes no code, a reviewer without a snapshot of the code among them. `fixesAMerge` is a worker sent back
 * to resolve a merge of the main line into its tree; every Airlock agent works at the merge.
 */
function codeChangingRunOf(
  board: Pick<Board, 'hookOfRun' | 'hookPointOfTicket' | 'ticketPipelineViewOfJob'>, job: Readonly<Job>, fixesAMerge = false
): CodeChangingRun | null {
  if (job.kind === 'build') return fixesAMerge ? 'builder-fixes-the-merge' : 'builder';
  if (job.kind === REVIEW_JOB_KIND && JobAgentStepUtil.reviewIsWithoutTheCode(board.ticketPipelineViewOfJob(job), job)) return null;
  if (job.kind === REVIEW_JOB_KIND) return fixesAMerge ? 'merge-main-into-the-tree-in-review' : 'reviewer';
  if (job.kind === 'agent-hook') return hookRunOf(board, job);
  if (job.kind === 'bring-up') return 'bring-up';
  return job.kind === 'merge-agent' ? 'conflict-at-the-merge' : null;
}

/**
 * From the version the job's ticket was filed under, as its gates will run: a later version's gates are not its definition of done. `null`
 * for a job whose agent changes no code, or while no pipeline is applied.
 */
function nextGateStepOfJob(board: NextGateStepBoard, job: Readonly<Job>, fixesAMerge = false): NextGateStep | null {
  const run = codeChangingRunOf(board, job, fixesAMerge);
  const pipeline = gatePipelineOfJob(board, job);
  if (run === null || pipeline === null) return null;
  return NextGateStepUtil.nextGateStepOf(pipeline.definition, run, board.reviewIsSetFor(job.ticketIds[0] ?? ''));
}

export const JobNextGateSteps = Object.freeze({
  codeChangingRunOf,
  nextGateStepOfJob,
});
