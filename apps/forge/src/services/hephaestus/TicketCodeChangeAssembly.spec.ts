/**
 * A ticket's code change read from a store as Hephaestus serves it, with planted git. What matters: each commit is named by the run the
 * ticket's record says made it and a commit no run made by none, a bring-up's merge commit of the main line by the bring-up, the diff passes
 * as git wrote it, a branch git does not hold reads as none, and a reference that names no ticket is no document.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { CodeChangeWithDiffReading, TicketCodeChangeGitReads } from '../../adapters/@types/CodeApprovalParts.ts';
import type { TicketRecordEntry }                                   from '../../domain/tracker-model/@types/TicketRecord.ts';
import { pipelineVersionFixture }                                   from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                                   from '../../testing/EchoedControlContext.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                                  from '../../testing/LockTakers.ts';
import { createScratchDirectory, removeScratchDirectory }           from '../../testing/ScratchWorkspace.ts';
import { writePipelineVersion }                                     from '../../testing/StoredPipelineRecords.ts';
import { ControlService }                                           from '../control/ControlService.ts';
import type { BoardStore }                                          from '../store/BoardStore.ts';
import { createLocalFilesBoardStore }                               from '../store/LocalFilesBoardStore.ts';
import { workspacePathsFor }                                        from '../tracker/Workspace.ts';
import { TicketCodeChangeAssembly }                                 from './TicketCodeChangeAssembly.ts';

const STARTED_AT = '2026-12-05T09:00:00+01:00';
const CHANGED_AT = '2026-12-05T10:00:00+01:00';
const FROZEN_NOW = new Date('2026-12-05T11:00:00+01:00');
const FORK_POINT = '0'.repeat(40);
const BUILDER_COMMIT = '1'.repeat(40);
const PERSON_COMMIT = '2'.repeat(40);
const MERGE_COMMIT = '3'.repeat(40);
const DIFF_TEXT = 'diff --git a/basket.ts b/basket.ts\n+export const total = 1;\n';

let repositoryDirectory = '';

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('ticket-code-change');
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

/** A board with one filed ticket whose record holds the builder's run from the fork point to its commit, and any later entries given. */
async function storeWithABuiltTicket(laterEntries: readonly TicketRecordEntry[] = []): Promise<{ store: BoardStore; ticketId: string }> {
  const workspace = workspacePathsFor(repositoryDirectory);
  const store = createLocalFilesBoardStore({ workspace, now: () => FROZEN_NOW, lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  await store.initialise({ project: 'Example Agency', startedAt: STARTED_AT, trackerId: 'example-tracker' });
  writePipelineVersion(workspace, pipelineVersionFixture());
  await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (change) => ControlService.apply({
      kind: 'ticket-add', title: 'Example basket total', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    }, change, ECHOED_CONTROL_CONTEXT),
  });
  const ticketId = store.reads.listTickets().tickets[0]?.frontmatter.id ?? '';
  const builder = {
    kind: 'step', rowId: 'builder', runIdentity: 'J1/1', round: 1, jobId: 'J1'
  } as const;
  const recorded = (moment: 'start' | 'end', commit: string): TicketRecordEntry => ({
    entry: 'commit-recorded', moment, madeBy: builder, commit, returnedBy: null, at: CHANGED_AT
  });
  await store.reads.ticketArtifacts().performArtifactWrites({
    tickets: [{
      ticketNumber: ticketId, startsRecord: false, versions: [], entries: [recorded('start', FORK_POINT), recorded('end', BUILDER_COMMIT), ...laterEntries]
    }],
    removedTickets: [],
  }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });
  return { store, ticketId };
}

function plantedGitReads(reading: CodeChangeWithDiffReading): TicketCodeChangeGitReads {
  return { branchOf: (ticketId) => `ticket-${ticketId}`, targetOf: () => 'main', changeWithDiffOf: () => reading };
}

const READ_CHANGE: CodeChangeWithDiffReading = {
  verdict: 'read',
  change:  {
    fromCommit: FORK_POINT,
    toCommit:   PERSON_COMMIT,
    commits:    [
      { commit: BUILDER_COMMIT, subject: 'Add the basket total', authorName: 'Example Builder' },
      { commit: PERSON_COMMIT, subject: 'Shorten the total', authorName: 'Alex Example' },
    ],
    files: [{ path: 'basket.ts', linesAdded: 1, linesRemoved: 0 }],
  },
  diffText: DIFF_TEXT,
};

test('names the builder\'s commit by its run, leaves a commit no run made to git\'s author, and passes the diff as git wrote it', async () => {
  const { store, ticketId } = await storeWithABuiltTicket();
  const document = await TicketCodeChangeAssembly.ticketCodeChangeOf(store.reads, ticketId, plantedGitReads(READ_CHANGE));
  expect(document).toEqual({
    ticketId,
    branch:  `ticket-${ticketId}`,
    target:  'main',
    reading: {
      verdict:    'read',
      fromCommit: FORK_POINT,
      toCommit:   PERSON_COMMIT,
      commits:    [
        {
          commit: BUILDER_COMMIT, subject: 'Add the basket total', authorName: 'Example Builder', madeBy: { kind: 'step', step: 'builder', jobId: 'J1' }
        },
        {
          commit: PERSON_COMMIT, subject: 'Shorten the total', authorName: 'Alex Example', madeBy: null
        },
      ],
      files:    [{ path: 'basket.ts', linesAdded: 1, linesRemoved: 0 }],
      diffText: DIFF_TEXT,
    },
  });
});

test('a branch git does not hold reads as none, and a reference that names no ticket is no document', async () => {
  const { store, ticketId } = await storeWithABuiltTicket();
  expect((await TicketCodeChangeAssembly.ticketCodeChangeOf(store.reads, ticketId, plantedGitReads({ verdict: 'no-branch' })))?.reading).toEqual({ verdict: 'no-branch' });
  expect(await TicketCodeChangeAssembly.ticketCodeChangeOf(store.reads, '999', plantedGitReads(READ_CHANGE))).toBeNull();
});

test('names a bring-up\'s merge commit of the main line by the bring-up, and passes the diff of the branch as git wrote it', async () => {
  const bringUp = {
    kind: 'bring-up', rowId: 'approve-the-code', runIdentity: 'J2/1', round: 1, jobId: 'J2'
  } as const;
  const bringUpRecorded = (moment: 'start' | 'end', commit: string): TicketRecordEntry => ({
    entry: 'commit-recorded', moment, madeBy: bringUp, commit, returnedBy: null, at: CHANGED_AT
  });
  const { store, ticketId } = await storeWithABuiltTicket([bringUpRecorded('start', BUILDER_COMMIT), bringUpRecorded('end', MERGE_COMMIT)]);
  const withAMergeCommit: CodeChangeWithDiffReading = {
    verdict: 'read',
    change:  {
      fromCommit: FORK_POINT,
      toCommit:   MERGE_COMMIT,
      commits:    [
        { commit: BUILDER_COMMIT, subject: 'Add the basket total', authorName: 'Example Builder' },
        { commit: MERGE_COMMIT, subject: 'Merge main into the branch', authorName: 'Example Builder' },
      ],
      files: [{ path: 'basket.ts', linesAdded: 1, linesRemoved: 0 }],
    },
    diffText: DIFF_TEXT,
  };
  const document = await TicketCodeChangeAssembly.ticketCodeChangeOf(store.reads, ticketId, plantedGitReads(withAMergeCommit));
  if (document?.reading.verdict !== 'read') throw new Error('expected a read change');
  expect(document.reading.commits.map((commit) => commit.madeBy)).toEqual([{ kind: 'step', step: 'builder', jobId: 'J1' }, { kind: 'bring-up', jobId: 'J2' }]);
  expect(document.reading.diffText).toBe(DIFF_TEXT);
});
