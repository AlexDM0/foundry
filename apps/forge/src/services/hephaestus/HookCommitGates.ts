/**
 * Outside any slot: the commits of a hook with "May change the code" pass the gates of its hook point's phase again, by the same gate run a
 * stale green uses, while the ticket keeps waiting there. A green hands the commits over and ends the run with its verdict; a red goes back
 * to the hook's agent, the last agent that worked on the code, until its red handoffs' resumes are spent and the run could not run.
 */
import type { MergedTreeGate }               from '../../adapters/gate-outcome/@types/MergedTreeGate.ts';
import { HOOK_AGENT_REPORT_SCHEMA }          from '../../adapters/reports/ReportSchemas.ts';
import { reportVerdictOf }                   from '../../adapters/reports/ReportValidation.ts';
import type { GatePhase }                    from '../../domain/tracker-model/@types/GatePhase.ts';
import type { HookPointName }                from '../../domain/tracker-model/@types/HookPoint.ts';
import type { Job }                          from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                        from '../../domain/tracker-model/Board.ts';
import { HANDOFF_RED_INTERRUPTION }          from '../../domain/tracker-model/constants/JobStates.ts';
import { RED_HANDOFF_RESUME_CALL_BUDGET }    from '../../shared/constants/HephaestusLimits.ts';
import { MergeRun }                          from '../lifecycle/MergeRun.ts';
import type { AirlockHold, AirlocksContext } from './@types/Airlocks.ts';
import { AgentHookSessions }                 from './AgentHookSessions.ts';
import { AirlockReadings }                   from './AirlockReadings.ts';
import { gateRanFieldsOf, recordStepRuns }   from './MergedTreeGating.ts';
import { RedHandoff }                        from './RedHandoff.ts';
import { TicketGatePipelines }               from './TicketGatePipelines.ts';
import { HOOK_RUN_CAUSES }                   from './constants/HookRunCauses.ts';

/** The gates a hook's commits pass again: those of its hook point's phase. */
const GATE_PHASE_OF_HOOK_POINT: Readonly<Partial<Record<HookPointName, GatePhase>>> = Object.freeze({
  'after-the-build':  'build',
  'after-the-review': 'review',
});

/** A hook run whose commits wait for their gates, and the phase whose gates they pass; `null` once its ticket waits at no such hook point. */
interface HookCommitsAwaitingGates {
  job:      Readonly<Job>;
  ticketId: string;
  phase:    GatePhase | null;
}

/** What the gating of a hook's commits reads of the Airlocks' context: the holds, the gate run outside a slot, and where a red is written. */
export type HookCommitGatesContext = Pick<
  AirlocksContext, 'hold' | 'mergedTreeGateOf' | 'mergedTreeGateSettled' | 'worktreeOf' | 'jobFolderOf' | 'mergeAgentReadingOf'
>;

export interface HookCommitGates {
  /** Gates the commits of each hook run of the target waiting in `gating`, and settles each run whose gate has ended; answers whether one moved. */
  settleHookCommits: (target: string) => Promise<boolean>;
}

/** The red handoffs the run was resumed for so far, read from the log, which a restart reads the same. */
function redHandoffResumesOf(board: Board, jobId: string): number {
  return board.logRecordsSoFar().filter((record) => record.kind === 'job-interrupted' && record.jobId === jobId && record.fields.cause === HANDOFF_RED_INTERRUPTION).length;
}

export function createHookCommitGates(context: HookCommitGatesContext): HookCommitGates {
  /**
   * The run's red goes back to its agent as a red handoff while the resumes of its phase's gate step last; past them, or at once where the
   * step halts for User, its run could not run.
   */
  function returnTheRed(hold: AirlockHold, waiting: HookCommitsAwaitingGates, job: Readonly<Job>, gate: MergedTreeGate, headCommit: string): void {
    const resumes = redHandoffResumesOf(hold.board, job.id);
    const resumesAllowed = hold.board.redResumesAllowedOf(waiting.ticketId, gate.stamp?.phase ?? waiting.phase ?? 'build');
    if (resumes >= resumesAllowed) {
      hold.board.endJob(job.id, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.gatesRed }, hold.at);
      return;
    }
    const jobFolder = context.jobFolderOf(job);
    const pipelineGate = AirlockReadings.redGateOf(TicketGatePipelines.pipelineOfTicketOnBoard(hold.board, waiting.ticketId), gate.step ?? '');
    RedHandoff.writeRedHandoff(jobFolder, {
      kind:                'gate',
      name:                gate.step ?? '',
      command:             pipelineGate?.run ?? null,
      fixCommand:          pipelineGate?.fix ?? null,
      commit:              headCommit,
      exitCode:            null,
      gateFailureNotePath: RedHandoff.gateFailureNotePathOf(jobFolder),
      fullLogPath:         null,
      resume:              resumes + 1,
      resumesAllowed,
      callBudget:          RED_HANDOFF_RESUME_CALL_BUDGET,
      interruptedInstance: job.childInstance,
    }, gate.output);
    hold.board.interruptJob(job.id, HANDOFF_RED_INTERRUPTION, hold.at);
  }

  /**
   * In the hold after the gate ended, for the run still gated: a stop or an end in between leaves the outcome to nobody. A green whose report
   * can no longer be read hands nothing over: the run could not run, and the worktree is put back at the code handed over.
   */
  function settleGate(hold: AirlockHold, waiting: HookCommitsAwaitingGates, code: { commit: string; tree: string }, gate: MergedTreeGate): void {
    const job = hold.board.jobById(waiting.job.id);
    if (job?.state !== 'gating') return;
    recordStepRuns(hold, gate);
    if (gate.outcome !== 'setup-failed' && gate.outcome !== 'sandbox-unavailable') hold.board.recordGateRan(gateRanFieldsOf(code.tree, gate.outcome, gate.cacheReports), hold.at);
    if (gate.outcome === 'failed') {
      returnTheRed(hold, waiting, job, gate, code.commit);
      return;
    }
    if (gate.outcome !== 'passed') {
      hold.board.endJob(job.id, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.gatesCouldNotRun }, hold.at);
      return;
    }
    const { report } = context.mergeAgentReadingOf(job);
    if (reportVerdictOf(HOOK_AGENT_REPORT_SCHEMA, report).verdict === 'invalid') {
      hold.board.endJob(job.id, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.noVerdict }, hold.at);
      return;
    }
    hold.board.recordPipelineJudgedBy(waiting.ticketId, code.tree, gate.stamp, hold.at);
    hold.board.handOverHookCommits(job.id, code, AgentHookSessions.verdictEndingOf(report), hold.at);
  }

  /** A run whose ticket left its hook point has no gates to pass; one whose worktree git cannot read has nothing to gate. */
  function endUngatable(hold: AirlockHold, jobId: string, cause: string): void {
    if (hold.board.jobById(jobId)?.state === 'gating') hold.board.endJob(jobId, { outcome: 'could-not-run', cause }, hold.at);
  }

  async function settleHookCommits(target: string): Promise<boolean> {
    const awaiting = await context.hold((hold) => hold.board.jobs()
      .filter((job) => AgentHookSessions.isAgentHookJob(job) && job.state === 'gating' && job.target === target)
      .map((job): HookCommitsAwaitingGates => {
        const ticketId = job.ticketIds[0] ?? '';
        const hookPoint = hold.board.hookPointOfTicket(ticketId)?.hookPoint;
        return { job, ticketId, phase: hookPoint === undefined ? null : GATE_PHASE_OF_HOOK_POINT[hookPoint] ?? null };
      }));
    let moved = false;
    for (const waiting of awaiting) {
      const worktree = context.worktreeOf(waiting.ticketId);
      const commit = MergeRun.headOf(worktree);
      const tree = MergeRun.treeOf(worktree);
      const { phase } = waiting;
      if (commit === null || tree === null || phase === null) {
        const cause = phase === null ? HOOK_RUN_CAUSES.ticketLeftTheWait : HOOK_RUN_CAUSES.worktreeUnreadable;
        await context.hold((hold) => endUngatable(hold, waiting.job.id, cause));
        moved = true;
        continue;
      }
      const gate = context.mergedTreeGateOf(worktree, tree, phase, waiting.job.id, waiting.ticketId);
      // The run ends beside the pass and wakes the pass whose sweep settles it.
      if (gate === 'running') continue;
      await context.hold((hold) => settleGate(hold, waiting, { commit, tree }, gate));
      context.mergedTreeGateSettled(worktree, tree, phase, gate);
      moved = true;
    }
    return moved;
  }

  return { settleHookCommits };
}
