/**
 * The edit session a ticket's markdown file carries names the live agent of that file, whichever file it is: the Ticket step's agent of
 * ticket.md, read from a store as Hephaestus serves it, and none while no agent of the file is on the board.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { TicketArtifactDocument }                    from 'forge-contracts/TicketArtifactsDocuments';
import { pipelineVersionFixture }                         from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                         from '../../testing/EchoedControlContext.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                        from '../../testing/LockTakers.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { writePipelineVersion }                           from '../../testing/StoredPipelineRecords.ts';
import { ControlService }                                 from '../control/ControlService.ts';
import type { BoardStore }                                from '../store/BoardStore.ts';
import { createLocalFilesBoardStore }                     from '../store/LocalFilesBoardStore.ts';
import { workspacePathsFor }                              from '../tracker/Workspace.ts';
import { TicketArtifactsAssembly }                        from './TicketArtifactsAssembly.ts';

const STARTED_AT = '2026-12-05T09:00:00+01:00';
const CHANGED_AT = '2026-12-05T10:00:00+01:00';
const FROZEN_NOW = new Date('2026-12-05T11:00:00+01:00');

let repositoryDirectory = '';

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('ticket-artifacts-assembly');
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

/** A board in the route "Single ticket" with one draft, whose ticket.md session holds User's message. */
async function storeWithAMessageOnTheTicketFile(): Promise<{ store: BoardStore; ticketId: string }> {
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
  await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (change) => ControlService.apply({
      kind: 'artifact-session-comment', ticketReference: ticketId, fileName: 'ticket.md', anchor: null, text: 'Add the total.'
    }, change, ECHOED_CONTROL_CONTEXT),
  });
  return { store, ticketId };
}

async function ticketFileOf(store: BoardStore, ticketId: string): Promise<TicketArtifactDocument | undefined> {
  const document = await TicketArtifactsAssembly.ticketArtifactsOf(store.reads, ticketId);
  return document?.listing.verdict === 'listed' ? document.listing.artifacts.find((artifact) => artifact.fileName === 'ticket.md') : undefined;
}

test('ticket.md\'s session names no agent while none is on the board, and the Ticket step\'s agent once it is', async () => {
  const { store, ticketId } = await storeWithAMessageOnTheTicketFile();
  expect((await ticketFileOf(store, ticketId))?.session?.agentJobId).toBeNull();

  const launched = await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (change) => change.board.launchJob({
      kind: 'document-agent', role: 'ticket-writer', ticketIds: [ticketId], parentJobId: null, attempt: 1, target: null, fileName: 'ticket.md'
    }, change.at).job.id,
  });

  expect((await ticketFileOf(store, ticketId))?.session?.agentJobId).toBe(launched.result);
});
