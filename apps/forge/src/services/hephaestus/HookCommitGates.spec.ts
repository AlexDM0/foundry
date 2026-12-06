/**
 * A hook's commits at each hook point that takes "May change the code": a green hands them over so the hook passes on them, a red returns
 * them to the hook's agent until its resumes are spent, and a Hephaestus dying before the green's hold gates once more and hands over once.
 * Git answers from recorded answers; the gate run is the spec's.
 */
import { mkdirSync } from 'node:fs';
import { join }      from 'node:path';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { MergedTreeGate }      from '../../adapters/gate-outcome/@types/MergedTreeGate.ts';
import type { GatePhase }           from '../../domain/tracker-model/@types/GatePhase.ts';
import type { HookPointName }       from '../../domain/tracker-model/@types/HookPoint.ts';
import { HANDOFF_RED_INTERRUPTION } from '../../domain/tracker-model/constants/JobStates.ts';
import {
  agentHookOf,
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  LATER_COMMIT,
  versionWithHooks,
  type HookRunWorld
} from '../../domain/tracker-model/testing/HookRunWorld.ts';
import { AppliedPipelineUtil }                                from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { commitResolved, stepIn, treeRead }                   from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }                                     from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }     from '../../testing/ScratchWorkspace.ts';
import { createHookCommitGates, type HookCommitGatesContext } from './HookCommitGates.ts';
import { RED_HANDOFF_FILES }                                  from './RedHandoff.ts';

const recordedGit = useRecordedGit();

const HOOK_TREE = 'f'.repeat(40);

/** The count of a gate step that returns the work, as the pipeline forge proposes sets it. */
const RESUMES_ALLOWED = 2;

const YES_REPORT = { verdict: 'yes', findings: [] };

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

/** Where the ticket waits and the status it entered with there. */
const HOOK_POINTS: { hookPoint: HookPointName; status: 'in-progress' | 'in-review'; entry: 'built' | 'reviewed'; phase: GatePhase }[] = [
  {
    hookPoint: 'after-the-build', status: 'in-progress', entry: 'built', phase: 'build'
  },
  {
    hookPoint: 'after-the-review', status: 'in-review', entry: 'reviewed', phase: 'review'
  },
];

interface GatedHook {
  world:           HookRunWorld;
  jobId:           string;
  gates:           { phase: GatePhase; ownerJobId: string | null }[];
  settled:         string[];
  jobFolder:       string;
  gateOutcome:     { outcome: MergedTreeGate['outcome'] };
  /** The holds Hephaestus still takes before it dies; it never dies unless set. */
  holdsLeft:       { count: number };
  hookCommitGates: ReturnType<typeof createHookCommitGates>;
}

/** The ticket waits at the hook point with one hook that may change the code, whose run reported and committed `LATER_COMMIT`. */
function gatedHookAt(hookPoint: typeof HOOK_POINTS[number], world = waitingWorldAt(hookPoint)): GatedHook {
  const scratch = createScratchDirectory('hook-commit-gates');
  scratchFolders.push(scratch);
  const worktree = join(scratch, 'ticket-001');
  const jobFolder = join(scratch, 'jobs');
  mkdirSync(worktree, { recursive: true });
  recordedGit.answerFrom([stepIn(worktree, commitResolved('HEAD', LATER_COMMIT)), stepIn(worktree, treeRead('HEAD', HOOK_TREE))]);
  const job = world.board.jobs().find((candidate) => candidate.kind === 'agent-hook');
  if (job === undefined) throw new Error('the hook\'s run did not launch');
  if (job.state === 'launching') {
    world.board.moveJob(job.id, 'running', HOOK_RUN_AT);
    world.board.moveJob(job.id, 'in-customs', HOOK_RUN_AT);
    world.board.moveJob(job.id, 'gating', HOOK_RUN_AT);
  }
  const gates: GatedHook['gates'] = [];
  const settled: string[] = [];
  const gateOutcome: GatedHook['gateOutcome'] = { outcome: 'passed' };
  const holdsLeft = { count: Number.POSITIVE_INFINITY };
  const context: HookCommitGatesContext = {
    hold: (mutate) => {
      if (holdsLeft.count === 0) return Promise.reject(new Error('Hephaestus died'));
      holdsLeft.count -= 1;
      return Promise.resolve(mutate({ board: world.board, at: HOOK_RUN_AT }));
    },
    mergedTreeGateOf: (_worktreePath, _treeId, phase, ownerJobId) => {
      gates.push({ phase, ownerJobId });
      const pipeline = world.board.appliedPipeline();
      const stamp = pipeline === null ? null : AppliedPipelineUtil.gateRunStampOf(pipeline, phase);
      return {
        outcome: gateOutcome.outcome, step: gateOutcome.outcome === 'passed' ? null : 'tests', output: 'Example gate output', stamp
      };
    },
    mergedTreeGateSettled: (_worktreePath, treeId) => settled.push(treeId),
    worktreeOf:            () => worktree,
    jobFolderOf:           (run) => join(jobFolder, run.id),
    mergeAgentReadingOf:   () => ({ calls: 1, report: YES_REPORT }),
  };
  return {
    world, jobId: job.id, gates, settled, jobFolder: join(jobFolder, job.id), gateOutcome, holdsLeft, hookCommitGates: createHookCommitGates(context),
  };
}

function waitingWorldAt(hookPoint: typeof HOOK_POINTS[number]): HookRunWorld {
  const hook = agentHookOf('hook-1', { codeAccess: 'worktree' });
  const world = hookRunWorldOf({
    version: versionWithHooks({ [hookPoint.hookPoint]: [hook] }, hookPoint.phase === 'review'),
    ticket:  { status: hookPoint.status },
  });
  world.board.enterHookPoint('001', { hookPoint: hookPoint.hookPoint, entry: hookPoint.entry, handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
  world.follow();
  return world;
}

describe.each(HOOK_POINTS)('the commits of a hook that may change the code $hookPoint', (hookPoint) => {
  test('pass the gates of the hook point\'s phase again, owned by the hook\'s run, while the ticket keeps waiting there', async () => {
    const gated = gatedHookAt(hookPoint);

    await gated.hookCommitGates.settleHookCommits('main');

    expect(gated.gates).toEqual([{ phase: hookPoint.phase, ownerJobId: gated.jobId }]);
    expect(gated.settled).toEqual([HOOK_TREE]);
    expect(gated.world.board.hookPointOfTicket('001')?.hookPoint).toBe(hookPoint.hookPoint);
  });

  test('a run still gating after its ticket left the hook point could not run, and says that the ticket left', async () => {
    const gated = gatedHookAt(hookPoint);
    gated.world.board.clearHookPoint('001', { how: 'set-by-hand', status: hookPoint.status, reason: 'Example reason' }, HOOK_RUN_AT);

    await gated.hookCommitGates.settleHookCommits('main');

    expect(gated.gates).toEqual([]);
    expect(gated.world.records.filter((record) => record.kind === 'job-ended')).toEqual([
      expect.objectContaining({ jobId: gated.jobId, fields: expect.objectContaining({ outcome: 'could-not-run', cause: 'ticket-left-the-hook-point' }) }),
    ]);
  });

  test('a green hands the commits over and ends the run with its verdict, so the hook passes on its own commits', async () => {
    const gated = gatedHookAt(hookPoint);

    await gated.hookCommitGates.settleHookCommits('main');

    const { board, records } = gated.world;
    expect(board.hookPointOfTicket('001')?.handedOver).toEqual({ commit: LATER_COMMIT, tree: HOOK_TREE, target: 'main' });
    expect(records.filter((record) => record.kind === 'job-ended')).toEqual([
      expect.objectContaining({ jobId: gated.jobId, fields: expect.objectContaining({ outcome: 'said-yes', commit: LATER_COMMIT }) }),
    ]);
    expect(board.greenIsCurrent('001', HOOK_TREE, hookPoint.phase)).toBe(true);
    expect(gated.world.follow()).toContainEqual({ kind: 'leave-hook-point', ticketId: '001', how: 'passed' });
  });

  test('a red goes back to the hook\'s agent as a red handoff, and the code handed over stays as it was', async () => {
    const gated = gatedHookAt(hookPoint);
    gated.gateOutcome.outcome = 'failed';

    await gated.hookCommitGates.settleHookCommits('main');

    const { board } = gated.world;
    expect(board.jobById(gated.jobId)).toMatchObject({ state: 'interrupted', interruption: HANDOFF_RED_INTERRUPTION });
    expect(Bun.file(join(gated.jobFolder, RED_HANDOFF_FILES.facts)).size).toBeGreaterThan(0);
    expect(board.hookPointOfTicket('001')?.handedOver?.commit).toBe(HANDED_OVER_COMMIT);
  });
});

describe('a hook whose commits stay red', () => {
  test('could not run once its red handoffs\' resumes are spent, so the ticket waits for User', async () => {
    const gated = gatedHookAt(HOOK_POINTS[0] ?? {
      hookPoint: 'after-the-build', status: 'in-progress', entry: 'built', phase: 'build'
    });
    gated.gateOutcome.outcome = 'failed';
    for (let resume = 0; resume < RESUMES_ALLOWED; resume += 1) {
      await gated.hookCommitGates.settleHookCommits('main');
      gated.world.board.moveJob(gated.jobId, 'running', HOOK_RUN_AT);
      gated.world.board.moveJob(gated.jobId, 'in-customs', HOOK_RUN_AT);
      gated.world.board.moveJob(gated.jobId, 'gating', HOOK_RUN_AT);
    }

    await gated.hookCommitGates.settleHookCommits('main');

    expect(gated.world.records.findLast((record) => record.kind === 'job-ended')).toMatchObject({ fields: { outcome: 'could-not-run', cause: 'gates-red' } });
    expect(gated.world.board.hookPointOfTicket('001')?.handedOver?.commit).toBe(HANDED_OVER_COMMIT);
  });
});

describe('a Hephaestus that dies between the green and the hold that hands the commits over', () => {
  test('gates once more after its restart and hands the commits over once', async () => {
    const atTheBuild = HOOK_POINTS[0] ?? {
      hookPoint: 'after-the-build', status: 'in-progress', entry: 'built', phase: 'build'
    };
    const before = gatedHookAt(atTheBuild);
    before.holdsLeft.count = 1;
    await expect(before.hookCommitGates.settleHookCommits('main')).rejects.toThrow('Hephaestus died');
    expect(before.gates).toHaveLength(1);
    expect(before.world.board.hookPointOfTicket('001')?.handedOver?.commit).toBe(HANDED_OVER_COMMIT);

    const after = gatedHookAt(atTheBuild, before.world.restart());
    await after.hookCommitGates.settleHookCommits('main');
    await after.hookCommitGates.settleHookCommits('main');

    expect(after.gates).toHaveLength(1);
    expect(after.world.records.filter((record) => record.kind === 'job-ended' && record.jobId === after.jobId)).toHaveLength(1);
    expect(after.world.board.hookPointOfTicket('001')?.handedOver?.commit).toBe(LATER_COMMIT);
  });
});
