/**
 * The `merge-in` phase: the one merge of the recorded target tip into the slot's worktree, which goes on to the gate, launches the agent of
 * a conflict's first part, or refuses the merge.
 */
import type { Job }                                         from '../../domain/tracker-model/@types/Job.ts';
import { GitProcess }                                       from '../../lib/git/GitProcess.ts';
import { MergeRun }                                         from '../lifecycle/MergeRun.ts';
import type { AirlockAgents, AirlockMergeIn, AirlockSlots } from './@types/AirlockParts.ts';
import type { AirlocksContext }                             from './@types/Airlocks.ts';
import { AirlockAgentHistory }                              from './AirlockAgentHistory.ts';
import { AirlockReadings }                                  from './AirlockReadings.ts';
import { RunCommitEntries }                                 from './RunCommitEntries.ts';
import { MERGE_REFUSED_CAUSES, REQUEUE_CAUSES }             from './constants/AirlockCauses.ts';

export function createAirlockMergeIn(context: AirlocksContext, slots: AirlockSlots, agents: AirlockAgents): AirlockMergeIn {
  const { mainLine, branchNames } = context;
  const {
    freeSlot, refuseMerge, setPhase, slotWorktreeOf
  } = slots;
  const { launchAirlockAgent } = agents;

  /** A merge-to-main ticket carries the track's whole tip to the main line; one forked before a later landing would deliver work main lacks. */
  async function trackGapOf(job: Readonly<Job>): Promise<string | null> {
    if (AirlockReadings.slotOf(job).target !== mainLine) return null;
    const ticketId = AirlockReadings.ticketIdOf(job);
    const line = await context.hold((hold) => hold.board.ticketLineOf(ticketId));
    if (line.kind !== 'track' || line.merge !== 'merge-to-main') return null;
    const trackBranch = branchNames.trackBranchOf(line.epicKey);
    const trackTip    = GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${trackBranch}`);
    if (trackTip === null) return null;
    const descends = GitProcess.run(context.repositoryRoot, ['merge-base', '--is-ancestor', trackTip, AirlockReadings.slotOf(job).branchTip]);
    return GitProcess.succeeded(descends) ? null : `The merge branch of #${ticketId} does not hold ${trackBranch}'s tip ${trackTip}.`;
  }

  async function runMergeIn(job: Readonly<Job>): Promise<boolean> {
    const worktree = slotWorktreeOf(job);
    const slot     = AirlockReadings.slotOf(job);
    if (MergeRun.mergeIsInProgress(worktree)) {
      // A live holder keeps its slot; only a merge-in left behind by nobody is aborted and requeued.
      if (context.childIsLive(job)) return false;
      await freeSlot(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.orphaned });
      return true;
    }
    const trackGap = await trackGapOf(job);
    if (trackGap !== null) {
      await refuseMerge(job, MERGE_REFUSED_CAUSES.mergeBehindTrack, trackGap);
      return true;
    }
    const merge = MergeRun.mergeInOnce(worktree, MergeRun.sidesOf(slot));
    if (merge.verdict === 'merged' || merge.verdict === 'already-descends') {
      const mergedHead = merge.verdict === 'merged' ? merge.mergeCommit : merge.headCommit;
      await context.hold((hold) => {
        RunCommitEntries.recordAirlockPart(hold.board, job, 'merge-main-in', { start: slot.branchTip, end: mergedHead }, hold.at);
        setPhase(hold, job, 'gating');
      });
      return true;
    }
    if (merge.verdict === 'conflicted') {
      await context.hold((hold) => {
        RunCommitEntries.recordAirlockPart(hold.board, job, 'merge-main-in', { start: slot.branchTip, end: null }, hold.at);
        context.keepAirlockFacts(job, { conflictedFiles: merge.conflictedFiles });
        launchAirlockAgent(hold, job, 1, AirlockAgentHistory.homeWorkerScopeOf(hold.board, AirlockReadings.ticketIdOf(job)));
        setPhase(hold, job, 'resolving');
      });
      return true;
    }
    await refuseMerge(job, MERGE_REFUSED_CAUSES.gitFailed, merge.verdict === 'git-failed' ? context.mergeDecisionSentenceOf(merge.problem) : 'unknown commit');
    return true;
  }

  return { runMergeIn };
}
