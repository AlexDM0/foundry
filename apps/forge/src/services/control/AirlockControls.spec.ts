/**
 * User's moves at Approve the code: the approval takes the branch's commit once the review started, whatever the green; uncommitted changes
 * ask a confirm; the choices start the review or a bring-up, a stall is abandoned once its drop is confirmed, a move by hand takes the
 * branch's commit, and the retired kinds are refused. Git plays `src/testing/RecordedGit.ts`, so each case names its git calls.
 */
import { mkdirSync } from 'node:fs';
import { join }      from 'node:path';

import { afterEach, expect } from 'bun:test';


import type { Board }                                   from '../../domain/tracker-model/Board.ts';
import type { ControlCommand }                          from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }                             from '../../shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                                from '../../shared/constants/ProductNames.ts';
import { boardFixture, refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                       from '../../testing/EchoedControlContext.ts';
import { NO_UNREADABLE_RECORDS }                        from '../../testing/FixtureRecordAllocation.ts';
import { queueOnCurrentGreen }                          from '../../testing/GreenQueue.ts';
import {
  ancestryAsked,
  commitResolved,
  createPlantedRepository,
  currentBranchRead,
  plantedCommitOf,
  plantedTreeOf,
  revisionMissing,
  stepIn,
  treeRead
} from '../../testing/RecordedAirlockGit.ts';
import type { RecordedGitStage, RecordedGitStep }                 from '../../testing/RecordedGit.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { removeScratchDirectory }                                 from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                  from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                      from '../tracker/Workspace.ts';
import { ControlService }                                         from './ControlService.ts';

const AT = '2026-11-03T10:00:00+01:00';
const BRANCH = 'ticket-001';
const MAIN_TIP = plantedCommitOf('main');
const BRANCH_TIP = plantedCommitOf(BRANCH);

const recordedGit = useRecordedGit();

let repository: string | null = null;

afterEach(() => {
  if (repository !== null) removeScratchDirectory(repository);
  repository = null;
});

interface Scenario {
  board: Board;
  root:  string;
  apply: (command: ControlCommand, stage: RecordedGitStage) => Promise<unknown>;
}

/** Ticket `001` in review on main, its worktree folder planted and its green current and queued on the planted branch tree. */
function scenario(mergeApprovalIsOn = true): Scenario {
  const root = createPlantedRepository('airlock-controls');
  repository = root;
  mkdirSync(join(root, PRODUCT_NAMES.WORKTREES_FOLDER, BRANCH), { recursive: true });
  const { board } = boardFixture({ tickets: [ticketFixture({ id: '001', status: 'in-review' })] });
  queueOnCurrentGreen(board, '001', 'main', AT, plantedTreeOf(BRANCH));
  board.setApproval('merge', mergeApprovalIsOn, AT);
  const change = {
    board, workspace: workspacePathsFor(root), at: AT, unreadableRecords: NO_UNREADABLE_RECORDS
  } as unknown as BoardTransaction;
  return { board, root, apply: (command, stage) => recordedGit.playStage(stage, () => Promise.resolve(ControlService.apply(command, change, ECHOED_CONTROL_CONTEXT).result)) };
}

async function refusalOf(attempt: Promise<unknown>): Promise<unknown> {
  let refusal: unknown = null;
  await attempt.catch((error: unknown) => {
    refusal = error instanceof OperationRefusal ? error.detail : refusalDetailOf(() => {
      throw error;
    });
  });
  return refusal;
}

const APPROVE: ControlCommand = {
  kind: 'code-approve', ticketReference: '1', notes: 'Looks right.\n', confirmed: []
};
const MAIN_LINE_READ = currentBranchRead('main');
const BRANCH_READ: RecordedGitStage = [
  MAIN_LINE_READ,
  commitResolved(`refs/heads/${BRANCH}`, BRANCH_TIP),
  { gitArguments: ['rev-list', '--count', `${BRANCH_TIP}..refs/heads/main`], answeredAs: GIT_CALL_SHAPES.COUNT_OF_AN_EMPTY_RANGE },
];
const NUL_STATUS = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];

function worktreeOf(root: string): string {
  return join(root, PRODUCT_NAMES.WORKTREES_FOLDER, BRANCH);
}

function cleanStatusIn(root: string): RecordedGitStep {
  return stepIn(worktreeOf(root), { gitArguments: NUL_STATUS, answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_CLEAN_CHECKOUT });
}

function modifiedStatusIn(root: string): RecordedGitStep {
  return stepIn(worktreeOf(root), { gitArguments: NUL_STATUS, answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_MODIFIED_PATH, filledIn: { [RECORDED_PLACEHOLDERS.PATH]: 'base.ts' } });
}

function approvalStage(status: RecordedGitStep): RecordedGitStage {
  return [...BRANCH_READ, status, ancestryAsked(BRANCH_TIP, BRANCH_TIP, true), treeRead(BRANCH_TIP, plantedTreeOf(BRANCH))];
}

testWhenGitIsRecorded('code approve: signs off the branch\'s commit with the notes, whatever the green, and a second approval changes nothing', async () => {
  const { board, apply, root } = scenario();
  board.startCodeReview('001', 'up-to-date', { branchCommit: BRANCH_TIP, commitsBehind: 0 }, AT);
  board.recordPipelineJudgedBy('001', plantedTreeOf('stale'), board.gateRunStampOf('review'), AT);
  const approved = await apply(APPROVE, approvalStage(cleanStatusIn(root)));
  expect(approved).toMatchObject({ changed: true, logged: [{ kind: 'sign-off', ticketId: '001', fields: { approval: 'approve-the-code', file: null, version: BRANCH_TIP } }] });
  expect(board.codeApprovalsOfThisPassOf('001').map((approval) => approval.commit)).toEqual([BRANCH_TIP]);
  expect(board.mergeCandidatesOf('main', () => 'main', () => null, () => BRANCH_TIP).map((candidate) => candidate.ticketId)).toEqual(['001']);
  expect(await apply(APPROVE, [...BRANCH_READ, cleanStatusIn(root), treeRead(BRANCH_TIP, plantedTreeOf(BRANCH))])).toEqual({ logged: [], changed: false });
});

testWhenGitIsRecorded('code approve: uncommitted changes ask a confirm naming them, and the commit is taken once confirmed', async () => {
  const { board, apply, root } = scenario();
  board.startCodeReview('001', 'up-to-date', { branchCommit: BRANCH_TIP, commitsBehind: 0 }, AT);
  expect(await refusalOf(apply(APPROVE, [...BRANCH_READ, modifiedStatusIn(root), ancestryAsked(BRANCH_TIP, BRANCH_TIP, true)]))).toEqual({
    kind: 'code-approval-needs-a-confirm', ticketId: '001', uncommittedPaths: ['base.ts'], worktree: worktreeOf(root), reviewStart: null, commit: BRANCH_TIP
  });
  const confirmed = await apply({ ...APPROVE, confirmed: ['uncommitted-changes'] }, approvalStage(modifiedStatusIn(root)));
  expect(confirmed).toMatchObject({ changed: true });
});

testWhenGitIsRecorded('code approve: is refused before the review started, and where merge approval is off', async () => {
  const { apply, root } = scenario();
  expect(await refusalOf(apply(APPROVE, [...BRANCH_READ, cleanStatusIn(root), treeRead(BRANCH_TIP, plantedTreeOf(BRANCH))])))
    .toEqual({ reason: 'code-review-not-started', ticketId: '001', stage: 'choosing' });
  const off = scenario(false);
  expect(await refusalOf(off.apply(APPROVE, [...BRANCH_READ, treeRead(BRANCH_TIP, plantedTreeOf(BRANCH))])))
    .toEqual({ reason: 'code-approval-off', ticketId: '001' });
});

testWhenGitIsRecorded('code review-as-it-is starts the review on the branch\'s commit while User chooses', async () => {
  const { apply } = scenario();
  expect(await apply({ kind: 'code-review-as-it-is', ticketReference: '1' }, BRANCH_READ)).toMatchObject({
    logged: [{
      kind:     'code-review-started',
      ticketId: '001',
      fields:   {
        review: 1, commit: BRANCH_TIP, how: 'as-it-is', commitsBehind: 0
      }
    }]
  });
});

testWhenGitIsRecorded('code bring-up asks for the main line\'s tip from a clean worktree, and is refused over uncommitted changes', async () => {
  const { apply, root } = scenario();
  expect(await refusalOf(apply({ kind: 'code-bring-up', ticketReference: '1' }, [...BRANCH_READ, modifiedStatusIn(root)])))
    .toEqual({ kind: 'code-bring-up-with-uncommitted-changes', ticketId: '001', paths: ['base.ts'] });
  const asked = await apply({ kind: 'code-bring-up', ticketReference: '1' }, [...BRANCH_READ, cleanStatusIn(root), commitResolved('refs/heads/main', MAIN_TIP)]);
  expect(asked).toMatchObject({ logged: [{ kind: 'code-bring-up-asked', ticketId: '001', fields: { review: 1, branchCommit: BRANCH_TIP, mainLineCommit: MAIN_TIP } }] });
});

testWhenGitIsRecorded('merge accept and merge update are refused with the verb that replaced each, and ask git nothing', async () => {
  const { apply } = scenario();
  expect(await refusalOf(apply({ kind: 'merge-accept', ticketReference: '1' }, []))).toEqual({ kind: 'command-replaced', commandKind: 'merge-accept', replacedBy: 'code approve' });
  expect(await refusalOf(apply({ kind: 'merge-update', ticketReference: '1' }, [])))
    .toEqual({ kind: 'command-replaced', commandKind: 'merge-update', replacedBy: 'code bring-up' });
});

/** A bring-up asked from the branch's tip whose agent could not run, so the ticket stands stalled at Approve the code. */
function stalledBringUp(board: Board): void {
  board.askCodeBringUp('001', { branchCommit: BRANCH_TIP, commitsBehind: 1 }, MAIN_TIP, AT);
  const { job } = board.launchJob({
    kind: 'bring-up', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
  }, AT);
  board.endJob(job.id, { outcome: 'failed', cause: 'no-report' }, AT);
}

testWhenGitIsRecorded('code bring-up-abandon at a stall: uncommitted paths ask a confirm naming them, then the bring-up is abandoned', async () => {
  const { board, apply, root } = scenario();
  stalledBringUp(board);
  const noMergeInProgress = stepIn(worktreeOf(root), revisionMissing('MERGE_HEAD'));
  const abandon: ControlCommand = { kind: 'code-bring-up-abandon', ticketReference: '1', confirmed: [] };
  expect(await refusalOf(apply(abandon, [...BRANCH_READ, noMergeInProgress, modifiedStatusIn(root)])))
    .toEqual({ kind: 'code-bring-up-abandon-needs-a-confirm', ticketId: '001', paths: ['base.ts'] });
  const abandoned = await apply({ ...abandon, confirmed: ['drops-uncommitted-changes'] }, [
    ...BRANCH_READ,
    noMergeInProgress,
    modifiedStatusIn(root),
    stepIn(worktreeOf(root), commitResolved('HEAD', BRANCH_TIP)),
    stepIn(worktreeOf(root), { gitArguments: ['rev-list', '--count', `${BRANCH_TIP}..${BRANCH_TIP}`], answeredAs: GIT_CALL_SHAPES.COUNT_OF_AN_EMPTY_RANGE }),
  ]);
  expect(abandoned).toMatchObject({
    logged: [{
      kind:   'code-bring-up-abandoned',
      fields: {
        because: 'review-as-it-was-before', resetTo: BRANCH_TIP, leftAt: BRANCH_TIP, commitsTakenOff: 0, droppedPaths: ['base.ts']
      }
    }]
  });
});

testWhenGitIsRecorded('ticket move-past-approval at Approve the code takes the branch\'s commit as forge\'s repository has it, with who and why', async () => {
  const { board, apply } = scenario();
  const moved = await apply({ kind: 'ticket-approval-move-past', ticketReference: '1', reason: 'Reviewed with the example team' }, [
    MAIN_LINE_READ, commitResolved(`refs/heads/${BRANCH}`, BRANCH_TIP), treeRead(BRANCH_TIP, plantedTreeOf(BRANCH)),
  ]);
  expect(moved).toMatchObject({
    logged: [{
      kind:     'approval-moved-past',
      ticketId: '001',
      fields:   {
        approval: 'approve-the-code', by: 'USER', reason: 'Reviewed with the example team', commit: BRANCH_TIP
      }
    }]
  });
  expect(board.mergeCandidatesOf('main', () => 'main', () => null, () => MAIN_TIP).map((candidate) => candidate.ticketId)).toEqual(['001']);
});

testWhenGitIsRecorded('ticket move-past-approval asks git nothing where the ticket waits at no approval', async () => {
  const { apply } = scenario(false);
  expect(await refusalOf(apply({ kind: 'ticket-approval-move-past', ticketReference: '1', reason: 'Skip it' }, [])))
    .toEqual({ reason: 'no-approval-waits', ticketId: '001' });
});
