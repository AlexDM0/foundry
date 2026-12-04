/**
 * The kept refs of a ticket's commits around a hold, on recorded git: `clear --all` drops the refs of a record that names a commit before
 * the record goes, and a drop git cannot make leaves the write standing, returns its problem and keeps the record, so its refs never
 * outlive it. A hold that removes no record naming a commit runs no git, which every other spec of the pipeline holds.
 */
import { mkdirSync } from 'node:fs';

import { afterEach, beforeEach, expect } from 'bun:test';

import { TicketRecordWriter }                  from '../../adapters/ticket-record/TicketRecordWriter.ts';
import { DEFAULT_TICKET_ARTIFACT_STORAGE_ID }  from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { createInMemoryTicketArtifactStorage } from '../../testing/InMemoryTicketArtifactStorage.ts';
import { LIVE_HOLDERS_LOCK_TAKER }             from '../../testing/LockTakers.ts';
import {
  GIT_CALL_SHAPES,
  type GitCallShape,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStep,
  useRecordedGit
} from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                          from '../../testing/ToolGuard.ts';
import { writeReadableTracker }                           from '../../testing/TrackerFileFixtures.ts';
import type { TicketArtifactStorage }                     from '../artifact-storage/TicketArtifactStorage.ts';
import { KEPT_COMMIT_REFS_ROOT }                          from '../artifact-storage/TicketCommitRefs.ts';
import { localStoreLayoutOf }                             from './LocalStoreLayout.ts';
import { writeTracker }                                   from './TrackerPipeline.ts';
import { requireLocalTracker }                            from './TrackerReader.ts';
import { workspacePathsFor, type Workspace }              from './Workspace.ts';

const CHANGED_AT = '2026-12-05T10:00:00+01:00';
const TICKET = '001';
const FIRST_COMMIT = '1'.repeat(40);
const SECOND_COMMIT = '2'.repeat(40);

const now = (): Date => new Date('2026-12-05T09:00:00Z');

const recordedGit = useRecordedGit();

let workspace: Workspace;

beforeEach(() => {
  workspace = workspacePathsFor(createScratchDirectory('tracker-pipeline-commit-refs'));
  mkdirSync(localStoreLayoutOf(workspace).ticketStateRecordsFolder, { recursive: true });
  writeReadableTracker(workspace);
});

afterEach(() => {
  removeScratchDirectory(workspace.rootDirectory);
});

/** The default storage in memory, holding the fixture ticket's record, whose builder ended on a commit. */
async function storageWithACommitRecorded(): Promise<TicketArtifactStorage> {
  const storage = createInMemoryTicketArtifactStorage({ adapterId: DEFAULT_TICKET_ARTIFACT_STORAGE_ID });
  await storage.writeTicketRecord({
    ticketNumber: TICKET,
    content:      TicketRecordWriter.contentsOf(TICKET, [{
      entry:  'commit-recorded',
      moment: 'end',
      madeBy: {
        kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 1, jobId: 'J1'
      },
      commit:     FIRST_COMMIT,
      returnedBy: null,
      at:         CHANGED_AT,
    }]),
  });
  return storage;
}

function listedAs(answeredAs: GitCallShape): RecordedGitStep {
  const ticketPrefix = `${KEPT_COMMIT_REFS_ROOT}${requireLocalTracker(workspace).contents.progress.trackerId}/${TICKET}`;
  return {
    gitArguments: ['for-each-ref', '--format=%(refname)%00%(objectname)', ticketPrefix],
    answeredAs,
    filledIn:     { [RECORDED_PLACEHOLDERS.REF_PREFIX]: ticketPrefix, [RECORDED_PLACEHOLDERS.FIRST_TIP]: FIRST_COMMIT, [RECORDED_PLACEHOLDERS.SECOND_TIP]: SECOND_COMMIT },
  };
}

async function clearEveryTicket(storage: TicketArtifactStorage): ReturnType<typeof writeTracker<void>> {
  return writeTracker({
    lockTaker:        LIVE_HOLDERS_LOCK_TAKER,
    workspace,
    at:               CHANGED_AT,
    now,
    artifactStorages: [storage],
    mutate:           (change) => { change.deleteAllTicketFilesAfterwards(() => undefined); },
  });
}

testWhenGitIsRecorded('clear --all drops the refs of a record that names a commit, and then the record', async () => {
  const storage = await storageWithACommitRecorded();
  const dropped: RecordedGitStep = { gitArguments: ['update-ref', '--stdin'], answeredAs: GIT_CALL_SHAPES.KEPT_REFS_DROPPED };
  const written = await recordedGit.playStage([listedAs(GIT_CALL_SHAPES.KEPT_REFS_LISTED), dropped], async () => clearEveryTicket(storage));
  expect(written.commitRefProblems).toEqual([]);
  expect((await storage.readStoredTicketRecord(TICKET)).verdict).toBe('absent');
});

testWhenGitIsRecorded('a drop git cannot make leaves the clear standing, returns its problem and keeps the record for the next filing to drop', async () => {
  const storage = await storageWithACommitRecorded();
  const written = await recordedGit.playStage([listedAs(GIT_CALL_SHAPES.KEPT_REFS_LISTED_OUTSIDE)], async () => clearEveryTicket(storage));
  expect(written.commitRefProblems.map((problem) => [problem.action, problem.ticketNumber])).toEqual([['drop', TICKET]]);
  expect((await storage.readStoredTicketRecord(TICKET)).verdict).toBe('read');
});
