/**
 * A ticket's artifacts read from a store as Hephaestus serves them. What matters: the edit session a markdown file carries names the live
 * agent of that file, whichever file it is; the ticket's current step and the pipeline it runs on are served with each hook point's list
 * from its version; a hook's file not delivered yet is listed under its hook; and a run's version carries what the run made it from.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { TicketArtifactDocument }                    from 'forge-contracts/TicketArtifactsDocuments';
import type { AgentHook }                                 from '../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                         from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { ArtifactVersionUtil }                            from '../../shared/utils/ArtifactVersionUtil.ts';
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

const SCAN_HOOK: AgentHook = {
  hookId:       'hook-1',
  name:         'Example scan',
  workDoneBy:   'agent',
  model:        'sonnet',
  effort:       'medium',
  context:      [],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'scan.md', expects: { kind: 'exactly-one' } }],
  network:      { kind: 'does-not-reach' },
  boundTurns:   20,
  whenItSaysNo: { kind: 'never-blocks' },
};

/** A board in the route "Single ticket" whose version places the scan after the build, with one draft filed under it. */
async function storeWithAFiledTicketAndAHook(): Promise<{ store: BoardStore; ticketId: string }> {
  const workspace = workspacePathsFor(repositoryDirectory);
  const store = createLocalFilesBoardStore({ workspace, now: () => FROZEN_NOW, lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  await store.initialise({ project: 'Example Agency', startedAt: STARTED_AT, trackerId: 'example-tracker' });
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.hookPoints['after-the-build'] = [SCAN_HOOK];
  writePipelineVersion(workspace, pipelineVersionFixture({ definition, identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } }));
  await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (change) => ControlService.apply({
      kind: 'ticket-add', title: 'Example basket total', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    }, change, ECHOED_CONTROL_CONTEXT),
  });
  return { store, ticketId: store.reads.listTickets().tickets[0]?.frontmatter.id ?? '' };
}

test('serves the draft\'s current step and the pipeline it runs on, each hook point ahead with its version\'s hooks, and the scan under its hook', async () => {
  const { store, ticketId } = await storeWithAFiledTicketAndAHook();
  const document = await TicketArtifactsAssembly.ticketArtifactsOf(store.reads, ticketId);
  expect(document?.currentStep).toBe('ticket');
  expect(document?.pipeline.filedUnderVersion).toBe(1);
  const afterTheBuild = document?.pipeline.hookPoints.find((list) => list.hookPoint === 'after-the-build');
  expect([afterTheBuild?.standing, afterTheBuild?.pipelineVersion, afterTheBuild?.hooks.map((hook) => hook.hookId)]).toEqual(['ahead', 1, ['hook-1']]);
  const scan = document?.listing.verdict === 'listed' ? document.listing.artifacts.find((artifact) => artifact.fileName === 'scan.md') : undefined;
  expect([scan?.deliveringRowId, scan?.group, scan?.standing, scan?.stepStanding]).toEqual(['hook-1', 'build', 'not-delivered-yet', 'before-its-step']);
});

test('a run\'s version carries what its hand-over logged it was made from', async () => {
  const { store, ticketId } = await storeWithAFiledTicketAndAHook();
  const text = 'Example notes.';
  const version = ArtifactVersionUtil.versionOfText(text);
  const madeFrom = { files: [{ fileName: 'ticket.md', version: 'a'.repeat(64) }], mainCommit: '3'.repeat(40) };
  await store.reads.ticketArtifacts().performArtifactWrites({
    tickets: [{
      ticketNumber: ticketId,
      startsRecord: false,
      versions:     [{ fileName: 'notes.md', version, content: new TextEncoder().encode(text) }],
      entries:      [{
        entry:       'artifact-version',
        fileName:    'notes.md',
        version,
        byteCount:   text.length,
        at:          CHANGED_AT,
        deliveredBy: {
          kind: 'agent', rowId: 'ticket', runIdentity: 'J4/1', jobId: 'J4'
        },
      }],
    }],
    removedTickets: [],
  }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });
  await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (change) => change.board.logArtifactHandOver(ticketId, {
      jobId: 'J4', runIdentity: 'J4/1', rowId: 'ticket', stored: ['notes.md'], withdrawn: [], madeFrom
    }, change.at),
  });
  const document = await TicketArtifactsAssembly.ticketArtifactsOf(store.reads, ticketId);
  const notes = document?.listing.verdict === 'listed' ? document.listing.artifacts.find((artifact) => artifact.fileName === 'notes.md') : undefined;
  expect(notes?.currentVersion?.madeFrom).toEqual(madeFrom);
});
