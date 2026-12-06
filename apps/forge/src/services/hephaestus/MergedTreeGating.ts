/**
 * The `gating` phase: the gate of a slot's merged tree, which lands it, resumes the ticket's last worker with its red, or parks the merge;
 * and what a merged tree's gate run records.
 */
import type { MergedTreeGate }                                from '../../adapters/gate-outcome/@types/MergedTreeGate.ts';
import type { GateOutcome, GateRunCacheReports, Job }         from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecordFieldsOf }                             from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Board }                                         from '../../domain/tracker-model/Board.ts';
import { PARKED_HOLD_PREFIX }                                 from '../../domain/tracker-model/constants/DecisionAndIncidentVocabulary.ts';
import { AppliedPipelineUtil }                                from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { PipelineDefinitionUtil }                             from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { CodeApprovalReadings }                               from '../lifecycle/CodeApprovalReadings.ts';
import { MergeRun }                                           from '../lifecycle/MergeRun.ts';
import type { AirlockAgents, AirlockSlots, MergedTreeGating } from './@types/AirlockParts.ts';
import type { AirlockHold, AirlocksContext }                  from './@types/Airlocks.ts';
import { AirlockReadings }                                    from './AirlockReadings.ts';
import { TicketGatePipelines }                                from './TicketGatePipelines.ts';
import { MERGE_REFUSED_CAUSES, REQUEUE_CAUSES }               from './constants/AirlockCauses.ts';

/** A merged tree's gate run. */
export function gateRanFieldsOf(tree: string, outcome: GateOutcome, cacheReports: GateRunCacheReports | undefined): LogRecordFieldsOf<'gate-ran'> {
  return {
    tree, outcome, cached: false, ...(cacheReports === undefined ? {} : { cacheReports })
  };
}

/** Each step line of a merged-tree gate that ran, with its run time, in the hold that consumes the gate; a run that ran no line records none. */
export function recordStepRuns(hold: AirlockHold, gate: MergedTreeGate): void {
  if (gate.stepRuns !== undefined) hold.board.recordPipelineStepsRan(gate.stepRuns.steps, gate.stepRuns.phase, hold.at);
}

/** A red gate goes back to the ticket's agent; a gate that could not run and a failed prepare step are the incidents a build job opens too. */
export const MERGE_GATE_INCIDENT_KINDS = { 'cannot-run': 'gate-cannot-run', 'setup-failed': 'setup-failed', 'sandbox-unavailable': 'sandbox-unavailable' } as const;

/** A ticket's merged tree that is its branch tip's own tree: the merge-in changed nothing. */
function mergedTreeIsTheBranchTree(worktree: string, job: Readonly<Job>, treeId: string): boolean {
  const branchTip = job.airlock?.branchTip;
  return job.ticketIds.length > 0 && branchTip !== undefined && AirlockReadings.treeOfCommit(worktree, branchTip) === treeId;
}

/**
 * The merged tree is the branch's own tree, the newest gate run on it passed, and the ticket's row holds it as a green current in the merge
 * phase: the merge changed nothing the gates judged, and the gates that passed it are the merge phase's.
 */
function mergedTreeWasLastPassed(board: Board, job: Readonly<Job>, treeId: string, isTheBranchTree: boolean): boolean {
  const [ticketId] = job.ticketIds;
  if (!isTheBranchTree || ticketId === undefined) return false;
  const newestRunOnTheTree = board.logRecordsSoFar().findLast((record) => record.kind === 'gate-ran' && record.fields.tree === treeId);
  return newestRunOnTheTree?.kind === 'gate-ran' && newestRunOnTheTree.fields.outcome === 'passed'
    && board.greenIsCurrent(ticketId, treeId, 'merge');
}

/** A pass on a track judged by gates its ticket's version does not run: the run read another pipeline than the ticket runs now. */
function gateSetChangedWhileItRan(board: Board, ticketId: string, gate: MergedTreeGate): boolean {
  const pipeline = TicketGatePipelines.pipelineOfTicketOnBoard(board, ticketId);
  if (pipeline === null || gate.stamp === null) return false;
  return gate.stamp.phaseHash !== AppliedPipelineUtil.phaseHashOf(pipeline, 'merge');
}

/**
 * With "Run merge gates" off in the ticket's version the merged tree lands ungated: it passes with the stamp of the gates its phase runs,
 * which are none, and no gate run is recorded.
 */
function ungatedMergedTreeOf(board: Board, ticketId: string): MergedTreeGate | null {
  const pipeline = TicketGatePipelines.pipelineOfTicketOnBoard(board, ticketId);
  if (pipeline === null || PipelineDefinitionUtil.gateStepRunsItsGates(pipeline.definition, 'merge')) return null;
  return {
    outcome: 'passed', step: null, output: '', stamp: AppliedPipelineUtil.gateRunStampOf(pipeline, 'merge')
  };
}

/** The parked hold a merged tree leaves when it is still red after the agent's resumes. */
const MERGE_GATE_RED_PARK_CAUSE = 'merge-gate-red';

/** What a merged tree's gate leaves the Airlock to do outside its hold. */
type RedMergedTreeSettlement = 'settled' | 'gate-set-changed' | 'park' | 'asked-again' | 'head-unreadable';

type CodeAskedAgain = Omit<LogRecordFieldsOf<'code-asked-again'>, 'review'>;

/**
 * Where User approved the code in this pass and an agent worked in this slot, the agents' change goes before User again when it is over
 * Approve the code's threshold or git cannot measure it; `null` lands the tree. A ticket moved by hand has no approval and lands. A head
 * git cannot read asks nothing, as no commit can be put before User.
 */
function codeAskedAgainAtTheMergeOf(board: Board, job: Readonly<Job>, worktree: string): CodeAskedAgain | 'head-unreadable' | null {
  const ticketId = AirlockReadings.ticketIdOf(job);
  const signedCommit = board.codeApprovalAppliesTo(ticketId) ? board.codeApprovalsOfThisPassOf(ticketId).at(-1)?.commit : undefined;
  const agentWorkedInTheSlot = board.logRecordsSoFar().some((record) => record.kind === 'job-launched' && record.fields.parentJobId === job.id);
  if (signedCommit === undefined || !agentWorkedInTheSlot) return null;
  const slot = AirlockReadings.slotOf(job);
  const thresholdLines = board.appliedPipeline()?.definition.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines ?? 0;
  const { mergeCommit, changedLines } = CodeApprovalReadings.agentChangeInTheSlotOf(worktree, slot.branchTip, slot.targetTip);
  if (changedLines !== null && changedLines <= thresholdLines) return null;
  const putBeforeUser = MergeRun.headOf(worktree);
  if (putBeforeUser === null) return 'head-unreadable';
  return {
    because: 'agent-change-at-the-merge',
    signedCommit,
    putBeforeUser,
    mergeCommit,
    ...(changedLines === null ? {} : { changedLines }),
    thresholdLines,
    jobId:   job.id,
  };
}

export function createMergedTreeGating(context: AirlocksContext, slots: AirlockSlots, agents: AirlockAgents): MergedTreeGating {
  const { mainLine } = context;
  const {
    freeSlot, openDecision, refuseMerge, releaseSlotKeepingTheBranch, setPhase, slotWorktreeOf
  } = slots;
  const { resumeOrSpendTheAgent } = agents;

  async function runGate(job: Readonly<Job>, hasOpenIncident: boolean): Promise<boolean> {
    if (hasOpenIncident) return false;
    const worktree = slotWorktreeOf(job);
    const treeId   = MergeRun.treeOf(worktree);
    if (treeId === null) {
      await refuseMerge(job, MERGE_REFUSED_CAUSES.gitFailed, 'The merged tree cannot be read.');
      return true;
    }
    const isTheBranchTree = mergedTreeIsTheBranchTree(worktree, job, treeId);
    const ticketId = AirlockReadings.ticketIdOf(job);
    const landsOnTheMainLine = AirlockReadings.slotOf(job).target === mainLine;
    const { landsUngated, ungatedMergedTree } = await context.hold((hold) => {
      if (!mergedTreeWasLastPassed(hold.board, job, treeId, isTheBranchTree)) return { landsUngated: false, ungatedMergedTree: ungatedMergedTreeOf(hold.board, ticketId) };
      setPhase(hold, job, 'landing');
      return { landsUngated: true, ungatedMergedTree: null };
    });
    if (landsUngated) return true;
    // The agents' change at the merge is measured all the same, as the passing gate below measures it.
    const gate = ungatedMergedTree ?? context.mergedTreeGateOf(worktree, treeId, 'merge', job.id, ticketId);
    // The job stays in `gating` and the sweep goes on with the next target; the run's end wakes the pass that settles it.
    if (gate === 'running') return false;
    const {
      outcome, step, output, stamp, cacheReports
    } = gate;
    const settled = await context.hold((hold): RedMergedTreeSettlement => {
      recordStepRuns(hold, gate);
      const gateRan = ungatedMergedTree === null && outcome !== 'setup-failed' && outcome !== 'sandbox-unavailable';
      if (gateRan) hold.board.recordGateRan(gateRanFieldsOf(treeId, outcome, cacheReports), hold.at);
      const agent = AirlockReadings.mergeAgentOf(hold.board, job);
      if (outcome === 'passed' && !landsOnTheMainLine && gateSetChangedWhileItRan(hold.board, ticketId, gate)) return 'gate-set-changed';
      const askedAgain = outcome === 'passed' && landsOnTheMainLine ? codeAskedAgainAtTheMergeOf(hold.board, job, worktree) : null;
      if (askedAgain === 'head-unreadable') return 'head-unreadable';
      if (askedAgain !== null) {
        // The merged tree stays on the branch, so its green is the row's, and the next take of the slot lands it with no gate run.
        hold.board.recordPipelineJudgedBy(AirlockReadings.ticketIdOf(job), treeId, stamp, hold.at);
        hold.board.askTheCodeAgain(AirlockReadings.ticketIdOf(job), askedAgain, hold.at);
        return 'asked-again';
      }
      if (outcome === 'passed') {
        // Only the branch's own tree is the row's: a merged tree with a merge commit goes back to the branch tip when the slot frees.
        if (isTheBranchTree) hold.board.recordPipelineJudgedBy(AirlockReadings.ticketIdOf(job), treeId, stamp, hold.at);
        // A tree's name has a commit's form, so a head git cannot read leaves the commit out rather than naming the tree.
        const head = agent === undefined ? null : MergeRun.headOf(worktree);
        if (agent !== undefined) hold.board.endJob(agent.id, { outcome: 'resolved', ...(head === null ? {} : { commit: head }) }, hold.at);
        setPhase(hold, job, 'landing');
        return 'settled';
      }
      if (outcome === 'failed') {
        const resumesSpent = resumeOrSpendTheAgent(hold, job, agent, { step: step ?? '', output, worktree });
        return resumesSpent ? 'park' : 'settled';
      }
      hold.board.openIncident({
        kind:        MERGE_GATE_INCIDENT_KINDS[outcome],
        ticketIds:   job.ticketIds,
        jobId:       job.id,
        facts:       { tree: treeId, gate: step ?? '' },
        defaultMove: 'gate-retry',
      }, hold.at);
      return 'settled';
    });
    if (ungatedMergedTree === null) context.mergedTreeGateSettled(worktree, treeId, 'merge', gate);
    if (settled === 'asked-again') await releaseSlotKeepingTheBranch(job, () => undefined);
    if (settled === 'head-unreadable') await refuseMerge(job, MERGE_REFUSED_CAUSES.gitFailed, 'The merged commit cannot be read.');
    if (settled === 'gate-set-changed') await freeSlot(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.gateSetChanged });
    if (settled === 'park') await abortAndPark(job, AirlockReadings.tailOf(output, context.limits.CHECK_OUTPUT_TAIL_LINES));
    return true;
  }

  /** The merge aborts, the slot frees and the ticket is held `parked:merge-gate-red` with a `parked` decision. */
  async function abortAndPark(job: Readonly<Job>, notes: string): Promise<boolean> {
    const cause = MERGE_GATE_RED_PARK_CAUSE;
    const ticketId = AirlockReadings.ticketIdOf(job);
    await freeSlot(job, { outcome: 'failed', cause }, (hold) => {
      hold.board.setTicketMergeQueued(ticketId, false, hold.at);
      hold.board.holdTicket(ticketId, `${PARKED_HOLD_PREFIX}${cause}`, hold.at);
      openDecision(hold, 'parked', [ticketId], notes);
    });
    return true;
  }

  return { runGate };
}
