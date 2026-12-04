/** Which run a job's agent makes on the code, read from its kind and its merge job's state, and the next gate step after that run. */
import type { Job }                                                  from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                                                from '../../domain/tracker-model/Board.ts';
import { type CodeChangingRun, type NextGateStep, NextGateStepUtil } from '../../domain/tracker-model/utils/NextGateStepUtil.ts';
import { REVIEW_JOB_KIND }                                           from './WorktreeJobs.ts';

export type NextGateStepBoard = Pick<Board, 'appliedPipeline' | 'jobs' | 'reviewIsSetFor'>;

const MERGING_MAIN_STATE = 'merging-main';

/**
 * `null` for a job whose agent changes no code. `fixesAMerge` is a worker sent back to resolve a merge of the main line into its tree; a
 * conflict re-reviewer under a job in `merging-main` fixes that merge in its job's phase, and every other Airlock agent works at the merge.
 */
function codeChangingRunOf(board: Pick<Board, 'jobs'>, job: Readonly<Job>, fixesAMerge = false): CodeChangingRun | null {
  if (job.kind === 'build') return fixesAMerge ? 'builder-fixes-the-merge' : 'builder';
  if (job.kind === REVIEW_JOB_KIND) return fixesAMerge ? 'merge-main-into-the-tree-in-review' : 'reviewer';
  if (job.kind !== 'merge-agent') return null;
  const parent = board.jobs().find((candidate) => candidate.id === job.parentJobId);
  if (parent?.state !== MERGING_MAIN_STATE) return 'conflict-at-the-merge';
  return parent.kind === REVIEW_JOB_KIND ? 'merge-main-into-the-tree-in-review' : 'builder-fixes-the-merge';
}

/** `null` for a job whose agent changes no code, or while no pipeline is applied. */
function nextGateStepOfJob(board: NextGateStepBoard, job: Readonly<Job>, fixesAMerge = false): NextGateStep | null {
  const run = codeChangingRunOf(board, job, fixesAMerge);
  const applied = board.appliedPipeline();
  if (run === null || applied === null) return null;
  return NextGateStepUtil.nextGateStepOf(applied.definition, run, board.reviewIsSetFor(job.ticketIds[0] ?? ''));
}

export const JobNextGateSteps = Object.freeze({
  codeChangingRunOf,
  nextGateStepOfJob,
});
