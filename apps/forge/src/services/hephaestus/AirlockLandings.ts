/**
 * The `landing` phase of a ticket: the compare-and-swap fast-forward of the target and what the board records of it, a moved or held
 * target, and the cleanup of a track once its Merge to main landed.
 */
import type { DecisionKind }                    from '../../domain/tracker-model/@types/Decision.ts';
import type { Job }                             from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                           from '../../domain/tracker-model/Board.ts';
import { PARKED_HOLD_PREFIX }                   from '../../domain/tracker-model/constants/DecisionAndIncidentVocabulary.ts';
import { AppliedPipelineUtil }                  from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { GitProcess }                           from '../../lib/git/GitProcess.ts';
import { LANDING_OUTCOME_OF_REFUSAL, Landing }  from '../lifecycle/Landing.ts';
import { MergeRun }                             from '../lifecycle/MergeRun.ts';
import type { AirlockLandings, AirlockSlots }   from './@types/AirlockParts.ts';
import type { AirlockHold, AirlocksContext }    from './@types/Airlocks.ts';
import { AirlockReadings }                      from './AirlockReadings.ts';
import { RunCommitEntries }                     from './RunCommitEntries.ts';
import { TrackWorktrees }                       from './TrackWorktrees.ts';
import { MERGE_REFUSED_CAUSES, REQUEUE_CAUSES } from './constants/AirlockCauses.ts';

const LANDING_REFUSED_DECISION: DecisionKind = 'landing-refused';

/** The ticket's trailing run of merge jobs ended by an unrecorded target move: what parks it after TARGET_MOVED_MERGES_BEFORE_PARKING. */
function targetMovesInARowOf(board: Board, ticketId: string): number {
  const mergeJobIds = new Set<string>();
  let movesInARow = 0;
  for (const record of board.logRecordsSoFar()) {
    if (record.kind === 'job-launched' && record.fields.kind === 'merge' && record.fields.ticketIds.includes(ticketId)) mergeJobIds.add(record.jobId);
    if (record.kind !== 'job-ended' || !mergeJobIds.has(record.jobId)) continue;
    movesInARow = record.fields.cause === REQUEUE_CAUSES.targetMoved ? movesInARow + 1 : 0;
  }
  return movesInARow;
}

export function createAirlockLandings(context: AirlocksContext, slots: AirlockSlots): AirlockLandings {
  const { mainLine, branchNames } = context;
  const {
    freeSlot, holdTarget, openDecision, refuseMerge, releaseSlotKeepingTheBranch, sharedLanding, slotWorktreeOf
  } = slots;
  let trackCleanupsWereRedone = false;

  /** Main lands in the main checkout; a track branch in its own worktree, made from the main line's tip when the track has none yet. */
  function targetDirectoryOf(target: string): string | null {
    if (target === mainLine) return context.repositoryRoot;
    const prepared = TrackWorktrees.prepareTrackWorktree(context.repositoryRoot, context.worktreesRoot, target, mainLine);
    return prepared.verdict === 'ready' ? prepared.path : null;
  }

  /**
   * What the landing does on the board once git moved the target: a ticket landed on its track awaits its merge with main, a merge-to-main
   * ticket delivers its whole track, and any other ticket is delivered. Returns the epic key of a track that merged to main.
   */
  function landOnTheBoard(hold: AirlockHold, job: Readonly<Job>, commit: string): string | null {
    const slot     = AirlockReadings.slotOf(job);
    const ticketId = AirlockReadings.ticketIdOf(job);
    if (slot.target !== mainLine) {
      hold.board.landTicketOnTrack(ticketId, hold.at);
      hold.board.recordMergeLanded(job.id, { target: slot.target, commit, kind: 'integrated' }, hold.at);
      hold.board.endJob(job.id, { outcome: 'integrated', commit }, hold.at);
      return null;
    }
    const line    = hold.board.ticketLineOf(ticketId);
    const landing = { branch: branchNames.ticketBranchOf(ticketId), commit };
    const mergedTrack = line.kind === 'track' && line.merge === 'merge-to-main' ? line.epicKey : null;
    if (mergedTrack === null) hold.board.releaseTickets([ticketId], landing, hold.at);
    else hold.board.deliverTrack(mergedTrack, ticketId, landing, hold.at);
    hold.board.recordMergeLanded(job.id, { target: mainLine, commit, kind: 'landed' }, hold.at);
    hold.board.endJob(job.id, { outcome: 'landed', commit }, hold.at);
    return mergedTrack;
  }

  function removeMergedTrack(trackBranch: string): void {
    const problem = TrackWorktrees.removeTrack(context.repositoryRoot, context.worktreesRoot, trackBranch);
    if (problem !== null) context.reportDeclinedCleanup({ cleanup: 'track-merged', trackBranch, problem });
  }

  /** The branches of the tracks that merged to main and that no open ticket or job targets any more. */
  function mergedTracksAwaitingCleanupOf(board: Board): string[] {
    return board.mergedTrackKeysAwaitingCleanup().map((epicKey) => branchNames.trackBranchOf(epicKey));
  }

  /**
   * A stop after a Merge to main's landing hold and before its cleanup leaves the track's worktree and branch, which no job runs again: the
   * first sweep after any start removes them once more. A track whose branch is already gone is passed over.
   */
  async function redoTrackCleanupsOnce(): Promise<void> {
    if (trackCleanupsWereRedone) return;
    trackCleanupsWereRedone = true;
    for (const trackBranch of await context.hold((hold) => mergedTracksAwaitingCleanupOf(hold.board))) {
      if (GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${trackBranch}`) !== null) removeMergedTrack(trackBranch);
    }
  }

  /**
   * The landing of code User approved in this pass lands only the tree the slot's gates judged: a head whose tree no passing run of this
   * slot judged, nor the row's current green in the merge phase, came in while the slot held it, and the code is asked again with the branch
   * kept. A ticket with no approval of the code lands its head, as it always did; a head git cannot read refuses the merge.
   */
  async function headWasNotJudged(job: Readonly<Job>): Promise<boolean> {
    const ticketId = AirlockReadings.ticketIdOf(job);
    const worktree = slotWorktreeOf(job);
    const signedCommit = await context.hold((hold) => (hold.board.codeApprovalAppliesTo(ticketId) ? hold.board.codeApprovalsOfThisPassOf(ticketId).at(-1)?.commit : undefined));
    if (signedCommit === undefined) return false;
    const headTree = MergeRun.treeOf(worktree);
    const judging = headTree === null ? 'tree-unreadable' : await context.hold((hold) => {
      const records = hold.board.logRecordsSoFar();
      const slotStart = records.findIndex((record) => record.kind === 'job-launched' && record.jobId === job.id);
      const judgedInTheSlot = records.slice(Math.max(slotStart, 0))
        .some((record) => record.kind === 'gate-ran' && record.fields.tree === headTree && record.fields.outcome === 'passed');
      if (judgedInTheSlot || hold.board.greenIsCurrent(ticketId, headTree, 'merge')) return 'judged';
      const putBeforeUser = MergeRun.headOf(worktree);
      if (putBeforeUser === null) return 'head-unreadable';
      hold.board.askTheCodeAgain(ticketId, {
        because: 'changed-after-the-sign-off', signedCommit, putBeforeUser, mergeCommit: null, jobId: job.id
      }, hold.at);
      return 'asked-again';
    });
    if (judging === 'tree-unreadable') await refuseMerge(job, MERGE_REFUSED_CAUSES.gitFailed, 'The merged tree cannot be read.');
    if (judging === 'head-unreadable') await refuseMerge(job, MERGE_REFUSED_CAUSES.gitFailed, 'The merged commit cannot be read.');
    if (judging === 'asked-again') await releaseSlotKeepingTheBranch(job, () => undefined);
    return judging !== 'judged';
  }

  async function runLanding(job: Readonly<Job>): Promise<boolean> {
    if (await headWasNotJudged(job)) return true;
    const ticketId     = AirlockReadings.ticketIdOf(job);
    const slot         = AirlockReadings.slotOf(job);
    const mergedCommit = MergeRun.headOf(slotWorktreeOf(job));
    const directory    = targetDirectoryOf(slot.target);
    if (mergedCommit === null || directory === null) {
      await refuseMerge(job, MERGE_REFUSED_CAUSES.gitFailed, mergedCommit === null ? 'The merged commit cannot be read.' : `The ${slot.target} worktree cannot be prepared.`);
      return true;
    }
    let mergedTrack: string | null = null;
    const landed = await context.hold((hold) => {
      const ticket = hold.board.tickets().find((candidate) => candidate.frontmatter.id === ticketId);
      // Only a review accounts for the Acceptance: a pipeline without a review phase lands on its gates alone.
      const pipeline = hold.board.appliedPipeline();
      const acceptanceIsReviewed = pipeline === null || AppliedPipelineUtil.ticketReviewOf(pipeline, ticket?.frontmatter.trackMerge) !== null;
      const ticketRefusal = ticket === undefined || !acceptanceIsReviewed ? null : Landing.ticketRefusalOf([ticket], hold.board);
      if (ticketRefusal !== null) return ticketRefusal;
      const verdict = Landing.landOnTarget({
        target:            { branch: slot.target, directory },
        mergedCommit,
        expectedTargetTip: slot.targetTip,
        recordedLandings:  hold.board.recordedLandingsOn(slot.target),
        hookPolicy:        'hooks-off',
        ...sharedLanding,
      });
      if (verdict.verdict === 'refused') return verdict;
      RunCommitEntries.recordAirlockPart(hold.board, job, 'landing', { start: mergedCommit, end: verdict.commit }, hold.at);
      mergedTrack = landOnTheBoard(hold, job, verdict.commit);
      return verdict;
    });
    if (landed.verdict !== 'refused') {
      if (mergedTrack !== null) removeMergedTrack(branchNames.trackBranchOf(mergedTrack));
      return true;
    }
    switch (LANDING_OUTCOME_OF_REFUSAL[landed.reason]) {
      case 'wait-for-the-landing-lock':
        return false;
      case 'requeue-from-branch-tip':
        await freeSlot(job, { outcome: 'stopped', cause: 'target-moved-by-a-recorded-landing' });
        return true;
      case 'open-target-moved':
        return settleMovedTarget(job, landed.facts.targetTip ?? '');
      case 'hold-target':
        holdTarget({
          target: slot.target, branch: AirlockReadings.currentBranchIn(directory), blockingFiles: landed.facts.blockingFiles ?? [], heldFiles: landed.facts.heldFiles ?? []
        }, mergedCommit);
        await freeSlot(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.targetHeld });
        return true;
      case 'hold-ticket':
        await freeSlot(job, { outcome: 'failed', cause: landed.reason }, (hold) => {
          hold.board.setTicketMergeQueued(ticketId, false, hold.at);
          hold.board.holdTicket(ticketId, `${LANDING_REFUSED_DECISION}:${landed.reason}`, hold.at);
          openDecision(hold, LANDING_REFUSED_DECISION, [ticketId], landed.reason);
        });
        return true;
      case 'finish-board-side':
        return true;
    }
  }

  /** Requeued silently while the ref denies hold, parked after TARGET_MOVED_MERGES_BEFORE_PARKING moves in a row; else one decision per tip. */
  async function settleMovedTarget(job: Readonly<Job>, newTip: string): Promise<boolean> {
    const ticketId = AirlockReadings.ticketIdOf(job);
    if (!context.refDeniesHold) {
      return context.hold((hold) => {
        if (hold.board.decisions().some((decision) => decision.kind === 'target-moved' && decision.context === newTip)) return false;
        openDecision(hold, 'target-moved', [], newTip);
        return true;
      });
    }
    await freeSlot(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.targetMoved }, (hold) => {
      if (targetMovesInARowOf(hold.board, ticketId) < context.limits.TARGET_MOVED_MERGES_BEFORE_PARKING) return;
      hold.board.holdTicket(ticketId, `${PARKED_HOLD_PREFIX}target-moved`, hold.at);
      openDecision(hold, 'parked', [ticketId], REQUEUE_CAUSES.targetMoved);
    });
    return true;
  }

  return { runLanding, redoTrackCleanupsOnce };
}
