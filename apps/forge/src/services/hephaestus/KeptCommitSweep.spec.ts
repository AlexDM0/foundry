/**
 * The sweep of the kept refs, on recorded git: its first call keeps each commit a record names, a later call sweeps again
 * only once the board logged a commit not kept, and a board whose records name no commit asks git nothing.
 */
import { mkdirSync } from 'node:fs';

import { afterEach, beforeEach, expect } from 'bun:test';

import { TicketRecordWriter }                             from '../../adapters/ticket-record/TicketRecordWriter.ts';
import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import { DEFAULT_TICKET_ARTIFACT_STORAGE_ID }             from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { createInMemoryTicketArtifactStorage }            from '../../testing/InMemoryTicketArtifactStorage.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                        from '../../testing/LockTakers.ts';
import { GIT_CALL_SHAPES, useRecordedGit }                from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                          from '../../testing/ToolGuard.ts';
import { writeReadableTracker }                           from '../../testing/TrackerFileFixtures.ts';
import type { TicketArtifactStorage }                     from '../artifact-storage/TicketArtifactStorage.ts';
import { createLocalFilesBoardStore }                     from '../store/LocalFilesBoardStore.ts';
import { localStoreLayoutOf }                             from '../tracker/LocalStoreLayout.ts';
import { workspacePathsFor, type Workspace }              from '../tracker/Workspace.ts';
import { createKeptCommitSweep }                          from './KeptCommitSweep.ts';

const AT = '2026-12-05T10:00:00+01:00';
const TICKET = '001';
const RECORDED_COMMIT = '1'.repeat(40);

const recordedGit = useRecordedGit();

let workspace: Workspace;

beforeEach(() => {
  workspace = workspacePathsFor(createScratchDirectory('kept-commit-sweep'));
  mkdirSync(localStoreLayoutOf(workspace).ticketStateRecordsFolder, { recursive: true });
  writeReadableTracker(workspace);
});

afterEach(() => {
  removeScratchDirectory(workspace.rootDirectory);
});

async function storageRecording(commit: string | null): Promise<TicketArtifactStorage> {
  const storage = createInMemoryTicketArtifactStorage({ adapterId: DEFAULT_TICKET_ARTIFACT_STORAGE_ID });
  await storage.writeTicketRecord({
    ticketNumber: TICKET,
    content:      TicketRecordWriter.contentsOf(TICKET, commit === null ? [] : [{
      entry:  'commit-recorded',
      moment: 'end',
      madeBy: {
        kind: 'step', rowId: 'builder', runIdentity: 'J1', round: 1, jobId: 'J1'
      },
      commit,
      returnedBy: null,
      at:         AT,
    }]),
  });
  return storage;
}

function sweepOver(storage: TicketArtifactStorage): ReturnType<typeof createKeptCommitSweep> {
  const store = createLocalFilesBoardStore({
    workspace, now: () => new Date(AT), lockTaker: LIVE_HOLDERS_LOCK_TAKER, artifactStorages: [storage]
  });
  return createKeptCommitSweep(store, workspace);
}

function boardLogging(records: readonly LogRecord[]): { logRecordsSoFar: () => readonly LogRecord[] } {
  return { logRecordsSoFar: () => records };
}

const NOT_KEPT: LogRecord = {
  at: AT, kind: 'recorded-commit-not-kept', ticketId: TICKET, fields: { commit: RECORDED_COMMIT, gitMessage: 'fatal: example refusal' }
};

testWhenGitIsRecorded('keeps every recorded commit at the first call, and sweeps again only after a commit not kept', async () => {
  const sweep = sweepOver(await storageRecording(RECORDED_COMMIT));
  const kept = { gitArguments: ['update-ref', '--stdin'], answeredAs: GIT_CALL_SHAPES.KEPT_REFS_MADE };
  await recordedGit.playStage([kept], () => sweep.sweepWhenDue(boardLogging([])));
  await recordedGit.playStage([], () => sweep.sweepWhenDue(boardLogging([])));
  await recordedGit.playStage([kept], () => sweep.sweepWhenDue(boardLogging([NOT_KEPT])));
  expect(recordedGit.takeUnansweredCalls()).toEqual([]);
});

testWhenGitIsRecorded('a board whose records name no commit asks git nothing', async () => {
  const sweep = sweepOver(await storageRecording(null));
  await recordedGit.playStage([], () => sweep.sweepWhenDue(boardLogging([])));
  expect(recordedGit.takeUnansweredCalls()).toEqual([]);
});
