/**
 * Outside any slot: a queued ticket whose green went stale is gated again beside the pass, and its red goes back to the agent that made
 * it; a current green that is not queued is queued. A hook's commits are gated again by the same run while its ticket waits at its hook
 * point (`HookCommitGates.ts`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import type { MergedTreeGate }                                        from '../../adapters/gate-outcome/@types/MergedTreeGate.ts';
import type { GatePhase }                                             from '../../domain/tracker-model/@types/GatePhase.ts';
import type { Board }                                                 from '../../domain/tracker-model/Board.ts';
import { PARKED_HOLD_PREFIX }                                         from '../../domain/tracker-model/constants/DecisionAndIncidentVocabulary.ts';
import { HookPointStateUtil }                                         from '../../domain/tracker-model/utils/HookPointStateUtil.ts';
import { GitProcess }                                                 from '../../lib/git/GitProcess.ts';
import { MergeRun }                                                   from '../lifecycle/MergeRun.ts';
import type { AirlockSlots, StaleGreenRed, StaleGreenRegates }        from './@types/AirlockParts.ts';
import type { AirlockHold, AirlocksContext }                          from './@types/Airlocks.ts';
import { AirlockReadings }                                            from './AirlockReadings.ts';
import { createHookCommitGates }                                      from './HookCommitGates.ts';
import { gateRanFieldsOf, MERGE_GATE_INCIDENT_KINDS, recordStepRuns } from './MergedTreeGating.ts';
import { RED_HANDOFF_FILES, RedHandoff }                              from './RedHandoff.ts';
import { TicketGatePipelines }                                        from './TicketGatePipelines.ts';
import { GATE_HALTS_FOR_YOU_CAUSE, RED_RESUMES_SPENT_CAUSE }          from './constants/AirlockCauses.ts';

const STALE_GREEN_LOG_FILE = 'gate.log';

/**
 * The phase a stale green is gated again in: the one it was taken in, or, on a row that names none, the phase whose green queues the
 * ticket (review with a review phase, build without one).
 */
function regatePhaseOf(board: Board, ticketId: string): GatePhase {
  return board.greenPhaseOf(ticketId) ?? (board.reviewIsSetFor(ticketId) ? 'review' : 'build');
}

export function createStaleGreenRegates(context: AirlocksContext, slots: AirlockSlots): StaleGreenRegates {
  const { branchTreeOf, openDecision, targetOf } = slots;
  const { settleHookCommits } = createHookCommitGates(context);

  /**
   * The newest ended job of the kind the policy launches next for a stale green outside the Airlock: its reviewer, or its builder with no
   * review step. Unlike the Airlock's last worker, this follows the pipeline, since that next session is the one taking the handoff over.
   */
  function newestAgentJobIdOf(board: Board, ticketId: string): string | null {
    const kind = board.reviewIsSetFor(ticketId) ? 'review' : 'build';
    const agentJobIds = new Set<string>();
    let newest: string | null = null;
    for (const record of board.logRecordsSoFar()) {
      if (record.kind === 'job-launched' && record.fields.kind === kind && record.fields.ticketIds.includes(ticketId)) agentJobIds.add(record.jobId);
      if (record.kind === 'job-ended' && agentJobIds.has(record.jobId)) newest = record.jobId;
    }
    return newest;
  }

  /**
   * The red handoff the next session of that agent's kind takes over, kept in the ended job's folder. It is one more resume of that job's own
   * ladder; past the resumes allowed, or on a ladder whose facts cannot be read, nothing is written, and the answer is false.
   */
  function writeStaleGreenHandoff(board: Board, ticketId: string, red: StaleGreenRed, resumesAllowed: number): boolean {
    const jobId = newestAgentJobIdOf(board, ticketId);
    if (jobId === null) return true;
    const ended = RedHandoff.redHandoffReadingOf(context.jobFolderOfId(jobId));
    // No live job holds the facts, so no incident can: a ladder that cannot be counted fails closed as one spent, and the ticket parks.
    if (ended.verdict === 'unreadable') return false;
    const resume = (ended.verdict === 'readable' ? ended.facts.resume : 0) + 1;
    if (resume > resumesAllowed) return false;
    const folder = join(context.jobFolderOfId(jobId), RED_HANDOFF_FILES.staleGreenFolder);
    const pipelineGate = AirlockReadings.redGateOf(TicketGatePipelines.pipelineOfTicketOnBoard(board, ticketId), red.step);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, STALE_GREEN_LOG_FILE), `${red.step}\n${red.output}`);
    RedHandoff.writeRedHandoff(folder, {
      kind:                'gate',
      name:                red.step,
      command:             pipelineGate?.run ?? null,
      fixCommand:          pipelineGate?.fix ?? null,
      commit:              red.commit,
      exitCode:            null,
      gateFailureNotePath: RedHandoff.gateFailureNotePathOf(folder),
      fullLogPath:         join(folder, STALE_GREEN_LOG_FILE),
      resume,
      resumesAllowed,
      interruptedInstance: 0,
    }, red.output);
    return true;
  }

  /**
   * A stale green that turned red goes back to the agent that made it while its ladder has the resumes of the phase's gate step left; past
   * them, or at once where the step halts for User, the ticket parks.
   */
  function returnStaleGreenRed(hold: AirlockHold, ticketId: string, red: StaleGreenRed, phase: GatePhase): void {
    const resumesAllowed = hold.board.redResumesAllowedOf(ticketId, phase);
    if (resumesAllowed === 0 || !writeStaleGreenHandoff(hold.board, ticketId, red, resumesAllowed)) {
      const cause = resumesAllowed === 0 ? GATE_HALTS_FOR_YOU_CAUSE : RED_RESUMES_SPENT_CAUSE;
      hold.board.holdTicket(ticketId, `${PARKED_HOLD_PREFIX}${cause}`, hold.at);
      openDecision(hold, 'parked', [ticketId], AirlockReadings.tailOf(red.output, context.limits.CHECK_OUTPUT_TAIL_LINES));
      return;
    }
    // Without a review phase the branch's own green would queue it again at once, with no agent to fix it: its builder takes it back.
    if (!hold.board.reviewIsSetFor(ticketId)) hold.board.moveTicket(ticketId, 'in-progress', { checksLegality: true }, hold.at);
  }

  /** In the hold after a gate run outside the Airlock: green queues the ticket again, red returns it to its agent, else an incident holds it. */
  function settleRegate(hold: AirlockHold, ticketId: string, target: string, treeId: string, gate: MergedTreeGate): void {
    const ticket = hold.board.tickets().find((candidate) => candidate.frontmatter.id === ticketId);
    const stillWaits = ticket?.frontmatter.status === 'in-review' && ticket.frontmatter.hold === undefined
      && !hold.board.jobs().some((job) => job.ticketIds.includes(ticketId)) && branchTreeOf(ticketId) === treeId
      && !hold.board.ticketIsAtAHookPoint(ticketId);
    if (!stillWaits) return;
    recordStepRuns(hold, gate);
    if (gate.outcome !== 'setup-failed' && gate.outcome !== 'sandbox-unavailable') {
      hold.board.recordGateRan(gateRanFieldsOf(treeId, gate.outcome, gate.cacheReports), hold.at);
    }
    hold.board.recordPipelineJudgedBy(ticketId, gate.outcome === 'passed' ? treeId : null, gate.stamp, hold.at);
    if (gate.outcome === 'passed') {
      // It passes the hook point before Approve the code again, whose exit queues it. A pipeline changed while the gates ran leaves this
      // green not current: the ticket waits unqueued, and the next sweep gates it again.
      const hookPoint = HookPointStateUtil.hookPointBeforeApproveTheCode(hold.board.reviewIsSetFor(ticketId));
      hold.board.enterHookPoint(ticketId, { hookPoint, entry: 'regated', handedOver: { commit: null, tree: treeId, target } }, hold.at);
      return;
    }
    if (gate.outcome === 'failed') {
      // With a review phase the ticket waits in review, unqueued, for its next reviewer; without one its builder takes the red handoff.
      const branchRef = `refs/heads/${context.branchNames.ticketBranchOf(ticketId)}`;
      const red: StaleGreenRed = {
        treeId,
        step:   gate.step ?? '',
        output: gate.output,
        commit: GitProcess.resolvedCommitOf(context.repositoryRoot, branchRef) ?? '',
      };
      returnStaleGreenRed(hold, ticketId, red, gate.stamp?.phase ?? regatePhaseOf(hold.board, ticketId));
      return;
    }
    hold.board.openIncident({
      kind:        MERGE_GATE_INCIDENT_KINDS[gate.outcome],
      ticketIds:   [ticketId],
      jobId:       null,
      facts:       { tree: treeId, gate: gate.step ?? '' },
      defaultMove: gate.outcome === 'setup-failed' ? 'worktree-repair' : 'gate-retry',
    }, hold.at);
  }

  /**
   * Each queued ticket of the target whose code User approved in this pass, no slot and no unusable record holding it, with the commit
   * approved last. A ticket held by its record is checked again on the first pass after its release.
   */
  function signedTicketsOf(board: Board, target: string): { ticketId: string; signedCommit: string }[] {
    const heldBySlot = board.airlockHolderOf(target)?.ticketIds ?? [];
    const heldByTheirRecord = board.ticketIdsWithAnUnusableRecord();
    return board.tickets().flatMap(({ frontmatter }) => {
      const ticketId = frontmatter.id;
      if (frontmatter.status !== 'in-review' || heldBySlot.includes(ticketId) || heldByTheirRecord.includes(ticketId)) return [];
      if (!board.ticketIsMergeQueued(ticketId) || !board.codeApprovalAppliesTo(ticketId)) return [];
      if (targetOf(board.ticketLineOf(ticketId)) !== target) return [];
      const signedCommit = board.codeApprovalsOfThisPassOf(ticketId).at(-1)?.commit;
      return signedCommit === undefined ? [] : [{ ticketId, signedCommit }];
    });
  }

  /**
   * Nobody is called back: a ticket whose code User approved is never gated again here. Where its branch no longer holds the commit
   * approved, the code is asked again, its place kept; a branch git cannot read is left for the next sweep.
   */
  async function askAgainWhereTheBranchMoved(target: string): Promise<boolean> {
    const signed = await context.hold((hold) => (hold.board.appliedPipeline() === null ? [] : signedTicketsOf(hold.board, target)));
    let asked = false;
    for (const { ticketId, signedCommit } of signed) {
      const branchCommit = GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${context.branchNames.ticketBranchOf(ticketId)}`);
      if (branchCommit === null || branchCommit === signedCommit) continue;
      const logged = await context.hold((hold) => {
        // Git was read outside any hold: a ticket held, taken or signed again since the listing is not asked.
        const stillSigned = signedTicketsOf(hold.board, target).some((listed) => listed.ticketId === ticketId && listed.signedCommit === signedCommit);
        if (!stillSigned) return [];
        return hold.board.askTheCodeAgain(ticketId, {
          because: 'changed-after-the-sign-off', signedCommit, putBeforeUser: branchCommit, mergeCommit: null, jobId: null
        }, hold.at).logged;
      });
      asked = asked || logged.length > 0;
    }
    return asked;
  }

  /**
   * Outside any slot: a queued ticket whose green went stale loses its mark and its worktree is gated again; a ticket whose green is current
   * but which is not queued (no review phase) is queued. While the re-gate runs beside the pass the ticket keeps its mark: a stale green
   * is no merge candidate, and the mark keeps the policy from launching a reviewer and the next sweep listing the ticket for its outcome.
   */
  async function settleTicketsAwaitingGreen(target: string): Promise<boolean> {
    // A hook's run finishes its own work while dispatch is stopped, as a slot already open does.
    const hookCommitsMoved = await settleHookCommits(target);
    if (context.dispatchIsStopped()) return hookCommitsMoved;
    const askedAgain = await askAgainWhereTheBranchMoved(target);
    // With no stored pipeline only a constitution commit uses the Airlock: no ticket is gated or queued.
    const awaiting = await context.hold((hold) => (hold.board.appliedPipeline() === null ? [] : hold.board.ticketsAwaitingGreenOf(target, targetOf, branchTreeOf)));
    let moved = false;
    for (const { ticketId } of awaiting) {
      const settled = await context.hold((hold) => {
        const branchTree = branchTreeOf(ticketId);
        const phase      = regatePhaseOf(hold.board, ticketId);
        // A ticket that entered a hook point since the listing hold waits there: neither gated nor queued until it leaves.
        if (hold.board.ticketIsAtAHookPoint(ticketId)) return { greenIsCurrent: true, changed: false, phase };
        if (!hold.board.greenIsCurrent(ticketId, branchTree, hold.board.greenPhaseOf(ticketId))) return { greenIsCurrent: false, changed: false, phase };
        if (hold.board.ticketIsMergeQueued(ticketId)) return { greenIsCurrent: true, changed: false, phase };
        const hookPoint = HookPointStateUtil.hookPointBeforeApproveTheCode(hold.board.reviewIsSetFor(ticketId));
        hold.board.enterHookPoint(ticketId, { hookPoint, entry: 'requeued', handedOver: { commit: null, tree: branchTree, target } }, hold.at);
        return { greenIsCurrent: true, changed: true, phase };
      });
      moved = moved || settled.changed;
      if (settled.greenIsCurrent) continue;
      // Only a worktree whose HEAD is the branch's tree is gated. An ungated ticket waits unqueued: with a review phase the policy launches
      // its next reviewer, without one the next sweep lists it again.
      const worktree = context.worktreeOf(ticketId);
      const treeId   = MergeRun.treeOf(worktree);
      const gate     = treeId === null || treeId !== branchTreeOf(ticketId)
        ? null
        : context.mergedTreeGateOf(worktree, treeId, settled.phase, null, ticketId);
      if (gate === 'running') continue;
      const unqueued = await context.hold((hold) => {
        const wasQueued = hold.board.ticketIsMergeQueued(ticketId);
        if (wasQueued) hold.board.setTicketMergeQueued(ticketId, false, hold.at);
        if (gate !== null && treeId !== null) settleRegate(hold, ticketId, target, treeId, gate);
        return wasQueued;
      });
      moved = moved || unqueued || gate !== null;
      if (gate !== null && treeId !== null) context.mergedTreeGateSettled(worktree, treeId, settled.phase, gate);
    }
    return moved || hookCommitsMoved || askedAgain;
  }

  return { settleTicketsAwaitingGreen };
}
