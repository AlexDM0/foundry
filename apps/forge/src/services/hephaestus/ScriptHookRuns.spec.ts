/**
 * A script hook's run as the pass's hold settles it: a hand-over the Board refuses ends the run on what its row holds and never stops the
 * hold, a no carries the tail of the script's output, a run whose ticket's record cannot be used waits, and the line of a run that ended
 * while it still ran is stopped before its files go. A line that ended or paused after the pass looked at it is work the pass did not do,
 * which the settled look must not let the next wake skip.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { ChildEnd }                                        from '../../domain/talos/ChildRecord.ts';
import type { Job }                                             from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                       from '../../domain/tracker-model/@types/LogRecord.ts';
import type { ScriptHook }                                      from '../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketRecord, TicketRecordReading }               from '../../domain/tracker-model/@types/TicketRecord.ts';
import { PipelineDefinitionUtil }                               from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { boardWithAppliedVersions, type AppliedPipelineBoard }  from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture }                from '../../testing/BoardFixtures.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { createScratchDirectory, removeScratchDirectory }       from '../../testing/ScratchWorkspace.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import type { ScriptHookLineState }                             from './@types/ScriptHookRun.ts';
import type { BoardChildren }                                   from './BoardChildren.ts';
import { JobArtifactFolder }                                    from './JobArtifactFolder.ts';
import { ScriptHookLines }                                      from './ScriptHookLines.ts';
import { ScriptHookRuns }                                       from './ScriptHookRuns.ts';

const AT = '2026-12-04T11:00:00+01:00';
const RUN_ID = 'J7';
const REPORT_FILE_NAME = 'report.md';
const DELIVERS_A_REPORT: ScriptHook['delivers'] = [{ fileName: REPORT_FILE_NAME, expects: { kind: 'exactly-one' } }];
const EXITED_WITH_YES: ChildEnd = {
  reason: 'exited', exitCode: 0, signal: null, detail: null, runMilliseconds: 1
};

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

/** The report already delivered by the plan's row, so the hook's hand-over of a file of that name is refused. */
const RECORD_WITH_THE_PLANS_REPORT: TicketRecord = {
  formatVersion: 1,
  ticketNumber:  '001',
  entries:       [{
    entry: 'artifact-version', fileName: REPORT_FILE_NAME, version: '1'.repeat(64), byteCount: 1, at: AT, deliveredBy: { kind: 'kept-by-forge', rowId: 'plan' }
  }],
};

function reportHook(): ScriptHook {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('script', 'Example report check');
  if (fields.workDoneBy !== 'script') throw new Error('a new script hook is done by a script');
  return {
    hookId: 'hook-1', ...fields, command: 'scripts/example-check.sh', delivers: DELIVERS_A_REPORT
  };
}

function scriptHookJob(): Job {
  return {
    id:                 RUN_ID,
    kind:               'script-hook',
    role:               null,
    ticketIds:          ['001'],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'running',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    hookId:             'hook-1',
  };
}

/** Ticket `001` waiting after its build on version 1, whose one hook delivers a report unless given, with the hook's run live and its record as given. */
function worldWith(reading: TicketRecordReading, hook: ScriptHook = reportHook()): AppliedPipelineBoard {
  const version = pipelineVersionFixture({ identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } });
  version.definition.hookPoints['after-the-build'] = [hook];
  const ticket = ticketFixture({ id: '001', status: 'in-progress', pipelineVersion: 1 });
  ticket.frontmatter.hookPoint = {
    hookPoint: 'after-the-build', entry: 'built', pipelineVersion: 1, enteredAt: AT, handedOver: { commit: 'c0ffee01', tree: null, target: 'main' }
  };
  return boardWithAppliedVersions([version], { tickets: [ticket], jobs: [scriptHookJob()], ticketRecordReadings: new Map([['001', reading]]) });
}

function lineContextIn(repositoryRoot: string): Parameters<typeof ScriptHookRuns.settle>[1]['lineContext'] {
  const boardChildren = {
    jobFolderOf:      (jobId: string) => join(repositoryRoot, 'jobs', jobId),
    newestInstanceIn: () => null,
  } as unknown as BoardChildren;
  return { boardChildren, repositoryRoot, trackerDataFolder: join(repositoryRoot, 'tracker') };
}

function scratchRoot(): string {
  const folder = createScratchDirectory('script-hook-runs');
  scratchFolders.push(folder);
  return folder;
}

function transactionOf(world: AppliedPipelineBoard, repositoryRoot: string): BoardTransaction {
  return {
    board:                          world.board,
    workspace:                      workspacePathsFor(repositoryRoot),
    at:                             AT,
    records:                        createFixtureRecordAllocation(world.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline:             null,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function endedFieldsOf(world: AppliedPipelineBoard, runId: string): Record<string, unknown> | null {
  const ended = world.records.find((record): record is Extract<LogRecord, { kind: 'job-ended' }> => record.kind === 'job-ended' && record.jobId === runId);
  return ended === undefined ? null : { ...ended.fields };
}

describe('the end of a script hook\'s run in the hold', () => {
  test('a hand-over the Board refuses ends the run on what its row holds, and the hold goes on', () => {
    const repositoryRoot = scratchRoot();
    const world = worldWith({ verdict: 'read', record: RECORD_WITH_THE_PLANS_REPORT });
    const runId = RUN_ID;
    const lineContext = lineContextIn(repositoryRoot);
    const { deliveriesFolder } = ScriptHookLines.foldersOf(lineContext, runId);
    mkdirSync(deliveriesFolder, { recursive: true });
    writeFileSync(join(deliveriesFolder, REPORT_FILE_NAME), 'Example report\n');
    expect(JobArtifactFolder.handedOverFolderOf(deliveriesFolder).listed.map((file) => file.fileName)).toEqual([REPORT_FILE_NAME]);

    const lines = new Map<string, ScriptHookLineState>([[runId, { state: 'ended', end: EXITED_WITH_YES, output: '' }]]);
    const ended = ScriptHookRuns.settle(transactionOf(world, repositoryRoot), { lineContext }, lines);
    expect(ended.map((job) => job.id)).toEqual([runId]);
    expect(endedFieldsOf(world, runId)).toMatchObject({ outcome: 'could-not-run', cause: 'delivery-short' });
  });

  test('a no carries the last lines the script printed as its findings, so the hook that halts for User shows its output', () => {
    const repositoryRoot = scratchRoot();
    const world = worldWith({ verdict: 'read', record: RECORD_WITH_THE_PLANS_REPORT }, { ...reportHook(), delivers: [], whenItSaysNo: { kind: 'halts-for-you' } });
    const printed = [...Array.from({ length: 25 }, (_unused, i) => `Example check line ${i + 1}`), '', 'Example check failed'].join('\n');
    const exitedWithNo: ChildEnd = { ...EXITED_WITH_YES, exitCode: 1 };
    const lines = new Map<string, ScriptHookLineState>([[RUN_ID, { state: 'ended', end: exitedWithNo, output: `${printed}\n` }]]);
    ScriptHookRuns.settle(transactionOf(world, repositoryRoot), { lineContext: lineContextIn(repositoryRoot) }, lines);
    expect(endedFieldsOf(world, RUN_ID)).toMatchObject({ outcome: 'said-no', cause: 'exit-status-1' });
    expect(endedFieldsOf(world, RUN_ID)?.['findings']).toEqual([...Array.from({ length: 19 }, (_unused, i) => `Example check line ${i + 7}`), 'Example check failed']);
  });

  test('a run whose ticket\'s record cannot be used waits with its line ended: nothing judges it while the record is held', () => {
    const repositoryRoot = scratchRoot();
    const heldWorld = worldWith({ verdict: 'unreachable', reason: 'Example storage is offline' });
    const runId = RUN_ID;
    const lines = new Map<string, ScriptHookLineState>([[runId, { state: 'ended', end: EXITED_WITH_YES, output: '' }]]);
    expect(ScriptHookRuns.settle(transactionOf(heldWorld, repositoryRoot), { lineContext: lineContextIn(repositoryRoot) }, lines)).toEqual([]);
    expect(heldWorld.board.jobById(runId)?.kind).toBe('script-hook');
  });

  test('a run that waits on its ticket\'s record asks for the sweep, since the record\'s repair wakes no pass; a live line asks for nothing', () => {
    const heldWorld = worldWith({ verdict: 'unreachable', reason: 'Example storage is offline' });
    const readWorld = worldWith({ verdict: 'read', record: RECORD_WITH_THE_PLANS_REPORT });
    const endedLine = new Map<string, ScriptHookLineState>([[RUN_ID, { state: 'ended', end: EXITED_WITH_YES, output: '' }]]);
    expect(ScriptHookRuns.someEndedRunWaitsOnAHeldTicket(heldWorld.board, endedLine)).toBe(true);
    expect(ScriptHookRuns.someEndedRunWaitsOnAHeldTicket(heldWorld.board, new Map([[RUN_ID, { state: 'running' }]]))).toBe(false);
    expect(ScriptHookRuns.someEndedRunWaitsOnAHeldTicket(readWorld.board, endedLine)).toBe(false);
  });
});

describe('the files of a run that ended', () => {
  test('stop the line of a run that ended while its line still ran before they go, and leave an ended line alone', async () => {
    const repositoryRoot = scratchRoot();
    const lineContext = lineContextIn(repositoryRoot);
    const world = worldWith({ verdict: 'read', record: RECORD_WITH_THE_PLANS_REPORT });
    const runId = RUN_ID;
    const run = world.board.jobById(runId);
    if (run === undefined) throw new Error('the run is live');
    const stoppedFolders: string[] = [];
    const stopLiveLinesUnder = async (folder: string): Promise<void> => {
      stoppedFolders.push(folder);
    };
    await ScriptHookRuns.stopAndClearEndedRuns({ lineContext }, [run], new Map([[runId, { state: 'running' }]]), stopLiveLinesUnder);
    await ScriptHookRuns.stopAndClearEndedRuns({ lineContext }, [run], new Map([[runId, { state: 'ended', end: 'lost', output: '' }]]), stopLiveLinesUnder);
    expect(stoppedFolders).toEqual([ScriptHookLines.foldersOf(lineContext, runId).childFolder]);
  });
});

describe('a paused line launched again', () => {
  test('records its new instance on its job, so that instance\'s read copies are its own; an older instance changes nothing', () => {
    const world = worldWith({ verdict: 'read', record: RECORD_WITH_THE_PLANS_REPORT });
    const launchedAs = (instance: number) => ({
      jobId:   RUN_ID,
      outcome: {
        verdict: 'launched', instance, damaged: [], unmatched: []
      }
    } as const);
    ScriptHookRuns.recordLaunches({ board: world.board, at: AT }, [launchedAs(2)]);
    expect(world.board.jobById(RUN_ID)?.childInstance).toBe(2);
    ScriptHookRuns.recordLaunches({ board: world.board, at: AT }, [launchedAs(1)]);
    expect(world.board.jobById(RUN_ID)?.childInstance).toBe(2);
  });
});

describe('a line whose state moved after the pass looked at it', () => {
  const ENDED_LINE: ScriptHookLineState = { state: 'ended', end: EXITED_WITH_YES, output: '' };
  const linesOf = (entries: readonly (readonly [string, ScriptHookLineState])[]): ReadonlyMap<string, ScriptHookLineState> => new Map(entries);

  test.each([
    ['launched by the pass and ended at once', linesOf([]), ENDED_LINE],
    ['running when the pass looked and ended since', linesOf([[RUN_ID, { state: 'running' }]]), ENDED_LINE],
    ['running when the pass looked and paused since', linesOf([[RUN_ID, { state: 'running' }]]), { state: 'due-again' } as const],
  ])('is work the pass left undone: %s', (_claim, seenByThePass, settled) => {
    expect(ScriptHookRuns.someLineMovedUnjudged(seenByThePass, linesOf([[RUN_ID, settled]]))).toBe(true);
  });

  test.each([
    ['still running', linesOf([]), { state: 'running' } as const],
    ['ended when the pass looked, its run waiting on its ticket\'s record', linesOf([[RUN_ID, ENDED_LINE]]), ENDED_LINE],
  ])('is no work left undone: %s', (_claim, seenByThePass, settled) => {
    expect(ScriptHookRuns.someLineMovedUnjudged(seenByThePass, linesOf([[RUN_ID, settled]]))).toBe(false);
  });
});
