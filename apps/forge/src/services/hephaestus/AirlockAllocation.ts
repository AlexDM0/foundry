/**
 * Allocation of a free target's slot: a waiting constitution commit first on the main line, then the first ticket in the Airlock's
 * order, each claimed in a hold that checks the tips did not move.
 */
import type { BranchCommitOf, MergeCandidate }                             from '../../domain/tracker-model/AirlockClaims.ts';
import { MERGE_PRIORITY_RANK }                                             from '../../domain/tracker-model/AirlockClaims.ts';
import { MergeQueueUtil }                                                  from '../../domain/tracker-model/utils/MergeQueueUtil.ts';
import { GitProcess }                                                      from '../../lib/git/GitProcess.ts';
import { predictMerge, predictMerges }                                     from '../../lib/git/MergeTree.ts';
import type { AirlockAllocation, AirlockSlots, ConstitutionCommitAirlock } from './@types/AirlockParts.ts';
import type { AirlocksContext }                                            from './@types/Airlocks.ts';
import { AirlockReadings }                                                 from './AirlockReadings.ts';

export function createAirlockAllocation(
  context: AirlocksContext, slots: AirlockSlots, constitutionCommits: ConstitutionCommitAirlock
): AirlockAllocation {
  const { mainLine } = context;
  const { branchTreeOf, heldTargets, targetOf } = slots;
  const branchCommitOf: BranchCommitOf = (ticketId) => GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${context.branchNames.ticketBranchOf(ticketId)}`);
  const { allocateConstitutionCommit } = constitutionCommits;

  function predictionOf(target: string, candidate: MergeCandidate): { candidate: MergeCandidate; branchTip: string | null; conflictedFiles: string[] | null } {
    const branch    = context.branchNames.ticketBranchOf(candidate.ticketId);
    const branchTip = GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${branch}`);
    const predicted = predictMerge(context.repositoryRoot, { target, branch });
    return { candidate, branchTip, conflictedFiles: predicted.verdict === 'clean' ? [] : predicted.verdict === 'conflicting' ? predicted.conflictedFiles : null };
  }

  /**
   * The Airlock's order: priority, clean first, fewest conflicts caused among the clean, readiness, ticket id. With merge approval
   * on, User's press order alone: readiness is the accept's place in the log, then ticket id.
   */
  function orderedPredictions(target: string, candidates: readonly MergeCandidate[], followsPressOrder: boolean): ReturnType<typeof predictionOf>[] {
    if (followsPressOrder) {
      const [first] = MergeQueueUtil.pressOrderOf(candidates.map((candidate) => ({ ...candidate, queuedLogPosition: candidate.readiness })));
      const prediction = first === undefined ? null : predictionOf(target, first);
      return prediction === null || prediction.branchTip === null ? [] : [prediction];
    }
    const predictions = candidates.map((candidate) => predictionOf(target, candidate)).filter((prediction) => prediction.branchTip !== null);
    const clean       = predictions.filter((prediction) => prediction.conflictedFiles?.length === 0);
    const conflictsCaused = new Map(predictions.map((prediction) => {
      const others = clean.filter((other) => other.candidate.ticketId !== prediction.candidate.ticketId);
      const branch = context.branchNames.ticketBranchOf(prediction.candidate.ticketId);
      const pairs  = others.map((other) => ({ target: context.branchNames.ticketBranchOf(other.candidate.ticketId), branch }));
      return [prediction.candidate.ticketId, predictMerges(context.repositoryRoot, pairs).filter((pair) => pair.verdict !== 'clean').length];
    }));
    const isClean = (prediction: ReturnType<typeof predictionOf>): number => (prediction.conflictedFiles?.length === 0 ? 0 : 1);
    return predictions.sort((a, b) => (
      MERGE_PRIORITY_RANK[a.candidate.priority] - MERGE_PRIORITY_RANK[b.candidate.priority]
      || isClean(a) - isClean(b)
      || (conflictsCaused.get(a.candidate.ticketId) ?? 0) - (conflictsCaused.get(b.candidate.ticketId) ?? 0)
      || a.candidate.readiness - b.candidate.readiness
      || Number(a.candidate.ticketId) - Number(b.candidate.ticketId)
    ));
  }

  async function allocate(target: string): Promise<boolean> {
    if (target === mainLine) {
      const constitutionCommit = await allocateConstitutionCommit();
      if (constitutionCommit !== 'none') return constitutionCommit === 'allocated';
    }
    if (heldTargets.has(target) || context.dispatchIsStopped()) return false;
    const queue = await context.hold((hold) => {
      if (hold.board.airlockHolderOf(target) !== undefined || hold.board.appliedPipeline() === null) return null;
      return {
        candidates:        hold.board.mergeCandidatesOf(target, targetOf, branchTreeOf, branchCommitOf),
        followsPressOrder: hold.board.mergeApprovalAppliesTo(target, mainLine),
      };
    });
    if (queue === null) return false;
    const [first] = orderedPredictions(target, queue.candidates, queue.followsPressOrder);
    if (first?.branchTip === undefined || first.branchTip === null) return false;
    const targetTip = GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${target}`);
    if (targetTip === null) return false;
    const { branchTip } = first;
    return context.hold((hold) => {
      const tipsMoved = GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${target}`) !== targetTip
        || GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${context.branchNames.ticketBranchOf(first.candidate.ticketId)}`) !== branchTip;
      return tipsMoved || AirlockReadings.claimed(() => hold.board.claimAirlock({
        ticketId: first.candidate.ticketId, target, targetTip, branchTip, predictedConflictFiles: first.conflictedFiles ?? [],
      }, targetOf, branchTreeOf, branchCommitOf, hold.at));
    });
  }

  return { allocate };
}
