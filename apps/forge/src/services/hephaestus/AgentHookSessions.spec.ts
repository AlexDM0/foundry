/**
 * An agent hook's run as Hephaestus runs it, its session's events given as values: its confinement, folder, turns against its bound and
 * verdict through its own Customs column; nothing a read-only hook writes reaches the ticket's worktree, and a hook that may change the
 * code works there instead, but only from the code handed over.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path, { join }               from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { EventLogEntry } from '../../domain/talos/EventLog.ts';
import type { Job }           from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }     from '../../domain/tracker-model/@types/LogRecord.ts';
import {
  agentHookOf,
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  versionWithHooks,
  type HookRunWorld
} from '../../domain/tracker-model/testing/HookRunWorld.ts';
import type { WorkerProfile }                                          from '../../lib/agent-launch/WorkerProfile.ts';
import { branchNamesOf }                                               from '../../shared/BranchNames.ts';
import { WorktreesFolder }                                             from '../../shared/WorktreesFolder.ts';
import { boardFixture, ticketFixture, type BoardFixture }              from '../../testing/BoardFixtures.ts';
import { fakeAgentAdapter, fakeAssistantTurnLine, fakeResultLine }     from '../../testing/FakeAgentAdapter.ts';
import { useRecordedGit }                                              from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }              from '../../testing/ScratchWorkspace.ts';
import { workspacePathsFor }                                           from '../tracker/Workspace.ts';
import { AgentHookSessions, type AgentHookRun, type AgentHookReading } from './AgentHookSessions.ts';
import { jobFolderIn }                                                 from './HephaestusFiles.ts';

const AT = '2026-12-04T10:00:00+01:00';
const TICKET_ID = '001';

/** The start a run's launch records in its job folder, which Customs reads back. */
const HOOK_AGENT_START_FILE = 'hook-agent-start.json';

const NO_CODE_RUN: AgentHookRun = {
  hookId:            'hook-1',
  name:              'Example copy check',
  model:             'sonnet',
  effort:            'medium',
  turnBound:         20,
  context:           ['ticket.md'],
  readsConstitution: false,
  readsCode:         false,
  changesCode:       false,
  delivers:          [],
};

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function scratchRoot(): string {
  const folder = createScratchDirectory('agent-hook-sessions');
  scratchFolders.push(folder);
  return folder;
}

function hookJob(overrides: Partial<Job> = {}): Job {
  return {
    id:                 'J7',
    kind:               'agent-hook',
    role:               'hook-agent',
    ticketIds:          [TICKET_ID],
    parentJobId:        null,
    attempt:            1,
    target:             null,
    state:              'in-customs',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    hookId:             'hook-1',
    ...overrides,
  };
}

/** Ticket `001` waiting after the build, its commit handed over or not, with the given hook runs on the board. */
function worldWith(jobs: Job[], handedOverCommit: string | null = 'a1b2c3d4'): BoardFixture {
  const ticket = ticketFixture({ id: TICKET_ID, status: 'in-progress', task: 1 });
  ticket.frontmatter.hookPoint = {
    hookPoint: 'after-the-build', entry: 'built', pipelineVersion: 1, enteredAt: AT, handedOver: { commit: handedOverCommit, tree: null, target: 'main' }
  };
  const fixture = boardFixture({ tickets: [ticket] });
  fixture.progress.jobs = jobs;
  return fixture;
}

function settle(fixture: BoardFixture, readings: readonly AgentHookReading[], run: AgentHookRun | null = NO_CODE_RUN): void {
  const workspace = workspacePathsFor(scratchRoot());
  AgentHookSessions.settleRuns({ board: fixture.board, at: AT }, {
    context: {
      workspace,
      worktreesRoot: WorktreesFolder.worktreesRootOf(workspace.rootDirectory),
      branchNames:   branchNamesOf(null),
      mainLine:      'main',
      pathStyle:     { pathModule: path, foldsCase: false },
      agentNaming:   fakeAgentAdapter(),
    },
    readings,
    agentHookRunOf: () => run,
  });
}

function endedFieldsOf(fixture: BoardFixture): Record<string, unknown> | null {
  const ended = fixture.records.find((record): record is Extract<LogRecord, { kind: 'job-ended' }> => record.kind === 'job-ended' && record.jobId === 'J7');
  return ended === undefined ? null : { ...ended.fields };
}

describe('the profile of a hook\'s agent', () => {
  const sessionProfile = {
    writableRoots:          ['/example/repository/.claude/worktrees/sessions/J7'],
    deniedWritableRoots:    ['/example/repository/.forge'],
    deniedReadableRoots:    ['/home/example/.ssh'],
    shellNetworkDomains:    ['example.com'],
    webNetworkDomains:      'any',
    extraWritableDirectory: '/example/repository/.claude/worktrees/hatch/J7',
    askUser:                true,
    skills:                 true,
    instructionsRoot:       '/example/repository',
    networkDomainGuard:     null,
  } as unknown as WorkerProfile;
  const facts = {
    hatchDirectory: '/example/repository/.claude/worktrees/hatch/J7',
    repositoryRoot: '/example/repository',
    sessionFolder:  '/example/repository/.claude/worktrees/sessions/J7',
    ticketWorktree: '/example/repository/.claude/worktrees/001',
  };

  test('writes only its Hatch folder: its own folder, which holds its snapshot and which an agent writes by default, is denied', () => {
    const profile = AgentHookSessions.hookAgentProfileOf(sessionProfile, facts);
    expect(profile.writableRoots).toEqual([facts.hatchDirectory]);
    expect(profile.deniedWritableRoots).toEqual(['/example/repository/.forge', facts.sessionFolder, facts.ticketWorktree]);
  });

  test('neither writes nor reads the ticket\'s worktree', () => {
    const profile = AgentHookSessions.hookAgentProfileOf(sessionProfile, facts);
    expect(profile.deniedWritableRoots).toContain(facts.ticketWorktree);
    expect(profile.deniedReadableRoots).toEqual(['/home/example/.ssh', facts.ticketWorktree]);
  });

  test('has no network, asks nothing, loads no skill, and keeps every instruction file from its folder up to the root away and every one of its snapshot', () => {
    expect(AgentHookSessions.hookAgentProfileOf(sessionProfile, facts)).toMatchObject({
      shellNetworkDomains:     [],
      webNetworkDomains:       'none',
      askUser:                 false,
      skills:                  false,
      instructionsRoot:        facts.sessionFolder,
      nestedCheckoutAncestors: [
        facts.sessionFolder,
        '/example/repository/.claude/worktrees/sessions',
        '/example/repository/.claude/worktrees',
        '/example/repository/.claude',
        '/example/repository',
        join(facts.sessionFolder, 'code', '**'),
      ],
    });
  });
});

describe('where a hook\'s agent works', () => {
  test('a hook that reads no code works in a folder of its own and gets no checkout', () => {
    const workspace = workspacePathsFor(scratchRoot());
    const { board } = worldWith([hookJob({ state: 'launching' })]);
    const place = AgentHookSessions.placeOf(workspace, board, hookJob({ state: 'launching' }), NO_CODE_RUN);
    const sessionFolder = AgentHookSessions.sessionFolderOf(WorktreesFolder.worktreesRootOf(workspace.rootDirectory), 'J7');
    expect(place).toEqual({
      verdict: 'ready',
      place:   {
        checkout: sessionFolder, workingDirectory: sessionFolder, holdsRepository: false, projectFolderFromStart: ''
      },
      code: null
    });
  });

  test('a hook that reads code cannot start where no commit was handed over', () => {
    const workspace = workspacePathsFor(scratchRoot());
    const { board } = worldWith([hookJob({ state: 'launching' })], null);
    expect(AgentHookSessions.placeOf(workspace, board, hookJob({ state: 'launching' }), { readsCode: true })).toEqual({ verdict: 'no-code-handed-over' });
  });

  test('keeps its code in the code folder of its own', () => {
    expect(AgentHookSessions.codeSnapshotOf('/example/repository/.claude/worktrees', 'J7')).toBe(join('/example/repository/.claude/worktrees', 'sessions', 'J7', 'code'));
  });
});

describe('the turns of a hook\'s agent', () => {
  test('counts the top-level turns of every instance and takes the report of its last result', () => {
    const adapter = fakeAgentAdapter();
    const entriesOf = (instance: number): EventLogEntry[] => (instance === 1
      ? [{ sequence: 1, origin: 'agent', line: fakeAssistantTurnLine('m1') }, { sequence: 2, origin: 'agent', line: fakeAssistantTurnLine('m2') }]
      : [{ sequence: 1, origin: 'agent', line: fakeAssistantTurnLine('m3') }, { sequence: 2, origin: 'agent', line: fakeResultLine({ verdict: 'yes', findings: [] }) }]);
    const children = { jobFolderOf: (jobId: string) => `/example/jobs/${jobId}`, eventsAfter: (_folder: string, instance: number) => entriesOf(instance) };
    const jobs = [hookJob({ state: 'running', childInstance: 2 }), hookJob({ id: 'J8', kind: 'build', role: 'builder' })];
    expect(AgentHookSessions.readingsOf(children, adapter, jobs)).toEqual([
      { jobId: 'J7', turns: 3, report: { verdict: 'yes', findings: [] } },
    ]);
  });
});

describe('the verdict of a hook\'s agent', () => {
  test('a verified yes passes the hook', () => {
    const fixture = worldWith([hookJob()]);
    settle(fixture, [{ jobId: 'J7', turns: 4, report: { verdict: 'yes', findings: [] } }]);
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'said-yes', deniedPermissions: [] });
  });

  test('a verified no ends with its findings', () => {
    const fixture = worldWith([hookJob()]);
    settle(fixture, [{ jobId: 'J7', turns: 4, report: { verdict: 'no', findings: ['The page has no title.'] } }]);
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'said-no', deniedPermissions: [], findings: ['The page has no title.'] });
  });

  test('a run with no verdict, or one its schema refuses, could not run', () => {
    for (const report of [undefined, { verdict: 'no', findings: [] }, { verdict: 'maybe', findings: [] }]) {
      const fixture = worldWith([hookJob()]);
      settle(fixture, [{ jobId: 'J7', turns: 4, report }]);
      expect(endedFieldsOf(fixture), JSON.stringify(report)).toEqual({ outcome: 'could-not-run', cause: 'report-invalid', deniedPermissions: [] });
    }
  });

  test('a run short of a file its hook delivers could not run', () => {
    const fixture = worldWith([hookJob()]);
    const deliveringRun: AgentHookRun = { ...NO_CODE_RUN, delivers: [{ fileName: 'copy-report.md', expects: { kind: 'exactly-one' } }] };
    settle(fixture, [{ jobId: 'J7', turns: 4, report: { verdict: 'yes', findings: [] } }], deliveringRun);
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'expected-artifact-missing', deniedPermissions: [] });
  });

  test('a run whose hook no version names could not run', () => {
    const fixture = worldWith([hookJob({ state: 'launching' })]);
    settle(fixture, [], null);
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'hook-unknown', deniedPermissions: [] });
  });

  test('a running run whose hook no version names keeps its job until its session ends, so no child runs with no job', () => {
    const fixture = worldWith([hookJob({ state: 'running' })]);
    settle(fixture, [], null);
    expect(fixture.board.jobById('J7')?.state).toBe('running');
    expect(endedFieldsOf(fixture)).toBeNull();
  });

  test('a run of a hook that reads code could not run where the code handed over names no commit, before it launched, and says so', () => {
    const fixture = worldWith([hookJob({ state: 'launching' })], null);
    settle(fixture, [], { ...NO_CODE_RUN, readsCode: true });
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'handed-over-code-has-no-commit', deniedPermissions: [] });
  });

  test('a run of a hook that reads code could not run where its wait handed no code over at all', () => {
    const fixture = worldWith([hookJob({ state: 'launching' })]);
    const ticket = fixture.board.tickets()[0];
    if (ticket?.frontmatter.hookPoint !== undefined) ticket.frontmatter.hookPoint = { ...ticket.frontmatter.hookPoint, handedOver: null };
    settle(fixture, [], { ...NO_CODE_RUN, readsCode: true });
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'no-code-handed-over', deniedPermissions: [] });
  });

  test('a run whose snapshot git could not make could not run, so the ticket waits for User and nothing tries it again by itself', () => {
    const fixture = worldWith([hookJob({ state: 'launching' })]);
    AgentHookSessions.endRunsWithUnmadeSnapshots({ board: fixture.board, at: AT }, [{ jobId: 'J7', childInstance: 1 }]);
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'code-snapshot-unmade', deniedPermissions: [] });
  });

  test('a resumed run whose new instance found no snapshot could not run either, so no pass tries it again unseen', () => {
    const fixture = worldWith([hookJob({ state: 'running', childInstance: 2 })]);
    AgentHookSessions.endRunsWithUnmadeSnapshots({ board: fixture.board, at: AT }, [{ jobId: 'J7', childInstance: 2 }]);
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'code-snapshot-unmade', deniedPermissions: [] });
  });

  test('a run whose instance moved on since its snapshot was refused is left to that instance', () => {
    const fixture = worldWith([hookJob({ state: 'running', childInstance: 2 })]);
    AgentHookSessions.endRunsWithUnmadeSnapshots({ board: fixture.board, at: AT }, [{ jobId: 'J7', childInstance: 1 }]);
    expect(fixture.board.jobById('J7')?.state).toBe('running');
    expect(endedFieldsOf(fixture)).toBeNull();
  });
});

describe('the bound in turns of a hook\'s agent', () => {
  test('stops a running agent once it starts a turn past its bound, and leaves one on its last turn running', () => {
    const pastTheBound = worldWith([hookJob({ state: 'running' })]);
    settle(pastTheBound, [{ jobId: 'J7', turns: 21, report: undefined }]);
    expect(pastTheBound.board.jobById('J7')?.state).toBe('stopping');

    const onItsLastTurn = worldWith([hookJob({ state: 'running' })]);
    settle(onItsLastTurn, [{ jobId: 'J7', turns: 20, report: undefined }]);
    expect(onItsLastTurn.board.jobById('J7')?.state).toBe('running');
  });

  test('a stopped run could not run: past its bound, or stopped by User', () => {
    expect(AgentHookSessions.stoppedRunEndingOf(hookJob({ state: 'stopping' }))).toEqual({ outcome: 'could-not-run', cause: 'turn-bound-reached' });
    expect(AgentHookSessions.stoppedRunEndingOf(hookJob({ state: 'stopping', stopRequest: 'stop' }))).toEqual({ outcome: 'could-not-run', cause: 'stopped' });
  });
});

describe('a hook that may change the code', () => {
  const IN_THE_WORKTREE: AgentHookRun = { ...NO_CODE_RUN, readsCode: true, changesCode: true };

  /** Ticket `001` waits after the build at a version whose one hook may change the code, its run launched. */
  function worktreeHookWorld(): HookRunWorld {
    const world = hookRunWorldOf({ version: versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { codeAccess: 'worktree' })] }), ticket: { status: 'in-progress' } });
    world.board.enterHookPoint(TICKET_ID, { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
    world.follow();
    return world;
  }

  test('a resumed run carries on in the ticket\'s worktree with the commits it made, which no start of its own puts back', () => {
    const workspace = workspacePathsFor(scratchRoot());
    const { board } = worldWith([hookJob({ state: 'running', childInstance: 2 })], HANDED_OVER_COMMIT);
    const worktree = WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, TICKET_ID);
    mkdirSync(worktree, { recursive: true });
    expect(AgentHookSessions.placeOf(workspace, board, hookJob({ state: 'running', childInstance: 2 }), IN_THE_WORKTREE)).toEqual({
      verdict: 'ready',
      place:   {
        checkout: worktree, workingDirectory: worktree, holdsRepository: true, projectFolderFromStart: ''
      },
      code: { commit: HANDED_OVER_COMMIT, folder: worktree, changesCode: true },
    });
  });

  test('cannot start where the ticket has no worktree to change', () => {
    const workspace = workspacePathsFor(scratchRoot());
    const { board } = worldWith([hookJob({ state: 'running', childInstance: 2 })], HANDED_OVER_COMMIT);
    expect(AgentHookSessions.placeOf(workspace, board, hookJob({ state: 'running', childInstance: 2 }), IN_THE_WORKTREE)).toEqual({ verdict: 'code-snapshot-unmade' });
  });

  test('cannot start where no commit was handed over', () => {
    const workspace = workspacePathsFor(scratchRoot());
    const { board } = worldWith([hookJob({ state: 'launching' })], null);
    expect(AgentHookSessions.placeOf(workspace, board, hookJob({ state: 'launching' }), IN_THE_WORKTREE)).toEqual({ verdict: 'no-code-handed-over' });
  });

  test('could not run when its worktree did not stand at the code handed over, so the ticket waits for User', () => {
    const world = worktreeHookWorld();
    const run = world.board.jobs().find((job) => job.kind === 'agent-hook');
    AgentHookSessions.endRunsWithUnmadeSnapshots({ board: world.board, at: HOOK_RUN_AT }, [{ jobId: run?.id ?? '', childInstance: 1 }]);
    const ended = world.records.findLast((record) => record.kind === 'job-ended');
    expect(ended).toMatchObject({ fields: { outcome: 'could-not-run', cause: 'worktree-not-at-handed-over-code' } });
  });

  test('ends with its report\'s verdict and findings once its commits passed their gates', () => {
    expect(AgentHookSessions.verdictEndingOf({ verdict: 'yes', findings: [] })).toEqual({ outcome: 'said-yes' });
    expect(AgentHookSessions.verdictEndingOf({ verdict: 'no', findings: ['The page has no title.'] })).toEqual({ outcome: 'said-no', findings: ['The page has no title.'] });
  });

  test('is a run of its wait that changes the code, which a hook that only reads it is not', () => {
    expect(worktreeHookWorld().board.waitMayChangeTheCode(TICKET_ID)).toBe(true);
    const snapshotHook = agentHookOf('hook-1', { codeAccess: 'snapshot' });
    const onASnapshot = hookRunWorldOf({ version: versionWithHooks({ 'after-the-build': [snapshotHook] }), ticket: { status: 'in-progress' } });
    onASnapshot.board.enterHookPoint(TICKET_ID, { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
    expect(onASnapshot.board.waitMayChangeTheCode(TICKET_ID)).toBe(false);
  });
});

describe('the worktree of a hook that may change the code, after a pass', () => {
  useRecordedGit();

  test('is left alone once the first launch recorded its start, though its start event has not moved the run out of launching yet', () => {
    const world = hookRunWorldOf({ version: versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { codeAccess: 'worktree' })] }), ticket: { status: 'in-progress' } });
    world.board.enterHookPoint(TICKET_ID, { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
    world.follow();
    const run = world.board.jobs().find((job) => job.kind === 'agent-hook');
    expect(run).toMatchObject({ state: 'launching', childInstance: 1 });
    const workspace = workspacePathsFor(scratchRoot());
    mkdirSync(WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, TICKET_ID), { recursive: true });
    const jobFolder = jobFolderIn(workspace.trackerDirectory, run?.id ?? '');
    mkdirSync(jobFolder, { recursive: true });
    writeFileSync(join(jobFolder, HOOK_AGENT_START_FILE), '{}');

    // Any git call has no recorded answer and fails the case: the worktree is neither read nor put back.
    AgentHookSessions.restoreWorktreesAtHandedOverCode(world.board, workspace);
  });
});
