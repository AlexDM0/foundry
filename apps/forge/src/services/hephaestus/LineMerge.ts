/**
 * The line merge of a track-merge ticket's build: before its install and its builder, Hephaestus merges the main line's tip into the fresh
 * worktree, which forked off the track. A clean merge is committed; a conflict is undone and handed to the builder to resolve.
 */
import { mkdirSync } from 'node:fs';
import { join }      from 'node:path';

import { createMergeSidesWriter }                                         from '../../adapters/merge-sides/MergeSidesWriter.ts';
import type { Job }                                                       from '../../domain/tracker-model/@types/Job.ts';
import { GitProcess }                                                     from '../../lib/git/GitProcess.ts';
import { MergeRun }                                                       from '../lifecycle/MergeRun.ts';
import type { LineMergeStep }                                             from './@types/BuildJobObservation.ts';
import type { JobLaunchContext }                                          from './@types/JobLaunchContext.ts';
import { JobLines }                                                       from './JobLines.ts';
import { MergeIntoTree, type MergeIntoTreeFiles, type TargetMergeRecord } from './MergeIntoTree.ts';
import { StoredFileUnreadable }                                           from './StoredFileUnreadable.ts';
import { JOB_FILES, WorktreeJobs }                                        from './WorktreeJobs.ts';

const LINE_MERGE_CHILD_FOLDER = 'line-merge';

/** The build's merge of the main line, in the `line-merge` line folder, its tips in `line-merge` and its end in `line-merge-settlement`. */
const LINE_MERGE: MergeIntoTreeFiles = { childFolder: LINE_MERGE_CHILD_FOLDER, settlementFile: JOB_FILES.lineMergeSettlement };

/** The line merge steps only the end of its merge line moves on. */
const LINE_MERGE_WAITS: ReadonlySet<LineMergeStep['verdict']> = new Set(['merging']);

/** The line merge steps that let the build go on to its install and its builder. */
const LINE_MERGE_SETTLED: ReadonlySet<LineMergeStep['verdict']> = new Set(['merged', 'conflicted']);

/** What the line merge's readings need of the launch context: the job folders and the merge line's end. */
type LineMergeReadingContext = Pick<JobLaunchContext, 'workspace' | 'boardChildren'>;

function recordPathOf(context: Pick<JobLaunchContext, 'workspace'>, job: Readonly<Job>): string {
  return join(WorktreeJobs.jobFolderOf(context.workspace, job), JOB_FILES.lineMerge);
}

/** The tips the line merge was made against: the main tip in `mergedTip`, which Customs then requires the branch to hold. */
function lineMergeRecordOf(context: Pick<JobLaunchContext, 'workspace'>, job: Readonly<Job>): TargetMergeRecord | null | StoredFileUnreadable {
  return MergeIntoTree.mergeSidesOf(context.workspace.trackerDirectory, recordPathOf(context, job));
}

function lineMergeOf(context: LineMergeReadingContext, job: Readonly<Job>): LineMergeStep {
  const record = lineMergeRecordOf(context, job);
  if (record === null) return { verdict: 'not-started' };
  if (StoredFileUnreadable.isUnreadableFile(record)) return record;
  const jobFolder  = WorktreeJobs.jobFolderOf(context.workspace, job);
  const settlement = MergeIntoTree.mergeSettlementOf(context.workspace.trackerDirectory, join(jobFolder, JOB_FILES.lineMergeSettlement));
  if (StoredFileUnreadable.isUnreadableFile(settlement)) return settlement;
  if (settlement === null) {
    const mergeEnd = JobLines.lineEndOf(context.boardChildren, join(jobFolder, LINE_MERGE_CHILD_FOLDER));
    return JobLines.lineIsUnjudged(mergeEnd) ? { verdict: 'merging' } : { verdict: 'merge-ended' };
  }
  if (settlement.verdict === 'failed') return { verdict: 'failed', storedReason: settlement.storedReason };
  if (settlement.verdict === 'conflicted') return { verdict: 'conflicted', mainTip: record.mergedTip, conflictedFiles: settlement.conflictedFiles };
  return { verdict: 'merged', mainTip: record.mergedTip };
}

function lineMergeWaitsOnItsLine(step: LineMergeStep): boolean {
  return !StoredFileUnreadable.isUnreadableFile(step) && LINE_MERGE_WAITS.has(step.verdict);
}

function lineMergeIsSettled(step: LineMergeStep): boolean {
  return !StoredFileUnreadable.isUnreadableFile(step) && LINE_MERGE_SETTLED.has(step.verdict);
}

/**
 * After the hold, for a preparing build of a track-merge ticket whose worktree is made: the main tip is recorded and merged in once. A
 * branch that already holds it settles as merged at once; a tip git cannot read waits for the next pass.
 */
async function mergeMainIntoFreshWorktree(context: JobLaunchContext, job: Readonly<Job>): Promise<void> {
  const step = lineMergeOf(context, job);
  if (StoredFileUnreadable.isUnreadableFile(step)) return;
  const worktree = WorktreeJobs.worktreeOf(context.workspace, job);
  if (step.verdict === 'not-started') {
    const startTip = MergeRun.headOf(worktree);
    const mainTip  = GitProcess.resolvedCommitOf(WorktreeJobs.projectLocationOfContext(context).repositoryRoot, `refs/heads/${context.mainLine}`);
    if (startTip === null || mainTip === null) return;
    const record: TargetMergeRecord = { startTip, mergedTip: mainTip };
    mkdirSync(WorktreeJobs.jobFolderOf(context.workspace, job), { recursive: true });
    createMergeSidesWriter(recordPathOf(context, job)).write(record);
    if (MergeRun.headHoldsCommit(worktree, mainTip) === 'holds') {
      MergeIntoTree.writeMergeSettlement(context, job, LINE_MERGE, { verdict: 'merged', mergeCommit: startTip });
      return;
    }
    await MergeIntoTree.launchMergeIntoTree(context, job, LINE_MERGE, record);
    return;
  }
  const record = lineMergeRecordOf(context, job);
  if (record === null || StoredFileUnreadable.isUnreadableFile(record)) return;
  if (step.verdict === 'merging') await MergeIntoTree.launchMergeIntoTree(context, job, LINE_MERGE, record);
  if (step.verdict === 'merge-ended') MergeIntoTree.writeMergeSettlement(context, job, LINE_MERGE, MergeRun.settleTargetMerge(worktree, record));
}

export const LineMerge = Object.freeze({
  lineMergeOf,
  lineMergeRecordOf,
  lineMergeWaitsOnItsLine,
  lineMergeIsSettled,
  mergeMainIntoFreshWorktree,
});
