/**
 * A ticket's artifacts at the routes: a file's bytes pass unchanged; a file not delivered and a version that is none are 404; a ticket whose
 * record was changed by hand is held; an unknown ticket is 404 worded; a markdown file carries its session, and one past its step says so.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join }                        from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';
import type { ForgeArtifactStoragesDocument, ForgeTicketArtifactsDocument, TicketArtifactDocument } from 'forge-contracts/TicketArtifactsDocuments';

import { PipelineUtil }                            from '../../../src/domain/tracker-model/utils/PipelineUtil.ts';
import { installedArtifactStoragesFor }            from '../../../src/services/artifact-storage/InstalledArtifactStorages.ts';
import { createTicketArtifacts }                   from '../../../src/services/artifact-storage/TicketArtifacts.ts';
import type { HephaestusRoutes }                   from '../../../src/services/hephaestus/HephaestusServer.ts';
import { createUnreadableBoardFiles }              from '../../../src/services/hephaestus/UnreadableBoardFiles.ts';
import type { BoardStore }                         from '../../../src/services/store/BoardStore.ts';
import { requireWorkspace }                        from '../../../src/services/tracker/Workspace.ts';
import { ArtifactVersionUtil }                     from '../../../src/shared/utils/ArtifactVersionUtil.ts';
import { pipelineVersionFixture }                  from '../../../src/testing/BoardFixtures.ts';
import { useRecordedGit }                          from '../../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                  from '../../../src/testing/ScratchWorkspace.ts';
import { pipelineVersionOf, writePipelineVersion } from '../../../src/testing/StoredPipelineRecords.ts';
import { talosChildReadingsWith }                  from '../../../src/testing/TalosChildReadings.ts';
import { describeWhenGitIsRecorded }               from '../../../src/testing/ToolGuard.ts';
import { boardStoreIn }                            from '../../BoardStoreOf.ts';
import { createArgumentParser }                    from '../../arguments/ArgumentParser.ts';
import { createCapturedCommandContext }            from '../../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }  from '../../testing/InitializedScratchRepository.ts';
import { hephaestusRoutesOf }                      from './HephaestusRoutes.ts';

const FROZEN_NOW = new Date('2026-12-02T10:00:00+01:00');

/** Bytes no text decoding keeps, so a spec sees they pass as they are. */
const SUMMARY_BYTES = Uint8Array.from([0x23, 0x20, 0x53, 0x00, 0xff, 0xfe, 0x0a]);

const recordedGit = useRecordedGit();
let repositoryDirectory = '';

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('ticket-artifacts-route', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

function routesOf(): { routes: HephaestusRoutes; boardStore: BoardStore } {
  const context    = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const workspace  = requireWorkspace(repositoryDirectory);
  const boardStore = boardStoreIn(context, workspace);
  const routes = hephaestusRoutesOf({
    commandArguments:     createArgumentParser([]),
    context,
    workspace,
    boardStore,
    boardChildren:        talosChildReadingsWith(context.platformPorts),
    token:                () => null,
    started:              () => true,
    broker:               () => null,
    monitorStream:        () => null,
    monitorFacts:         () => null,
    log:                  () => undefined,
    unreadableBoardFiles: createUnreadableBoardFiles(() => undefined),
    wake:                 () => undefined,
    launchesHeld:         () => false,
    onRuntimeCommand:     () => Promise.resolve('done'),
    notices:              () => [],
    hephaestus:           () => ({
      state: 'serving', url: null, generation: 3, codeVersion: 'code-example', installVersion: 1, restartWarning: null, unreadableFiles: []
    }),
  });
  return { routes, boardStore };
}

/** Files the first ticket through the command route and answers its id. */
async function filedTicket(routes: HephaestusRoutes, boardStore: BoardStore): Promise<string> {
  const filed = await routes.command({
    kind: 'ticket-add', title: 'Example ticket', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
  });
  expect(filed.status).toBe(200);
  return boardStore.reads.listTickets().tickets[0]?.frontmatter.id ?? '';
}

/** The builder's hand-over of `summary.md`, stored as the port stores one; answers the version. */
async function deliveredSummary(ticketNumber: string): Promise<string> {
  const version = ArtifactVersionUtil.versionOf(SUMMARY_BYTES);
  const artifacts = createTicketArtifacts({ storages: installedArtifactStoragesFor(requireWorkspace(repositoryDirectory)), storageIdOfTicket: () => 'files' });
  const outcome = await artifacts.performArtifactWrites({
    tickets: [{
      ticketNumber,
      startsRecord: false,
      versions:     [{ fileName: 'summary.md', version, content: SUMMARY_BYTES }],
      entries:      [{
        entry:       'artifact-version',
        fileName:    'summary.md',
        version,
        byteCount:   SUMMARY_BYTES.byteLength,
        at:          FROZEN_NOW.toISOString(),
        deliveredBy: {
          kind: 'agent', rowId: 'builder', runIdentity: 'run-1', jobId: 'J1'
        },
      }],
    }],
    removedTickets: [],
  }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });
  expect(outcome).toEqual({ verdict: 'written' });
  return version;
}

/** The listed file of that name; throws for a held ticket or a file not listed. */
async function listedArtifactOf(routes: HephaestusRoutes, ticketReference: string, fileName: string): Promise<TicketArtifactDocument> {
  const document = (await routes.ticketArtifacts(ticketReference)).body as ForgeTicketArtifactsDocument;
  const artifact = document.listing.verdict === 'listed' ? document.listing.artifacts.find((candidate) => candidate.fileName === fileName) : undefined;
  if (artifact === undefined) throw new Error(`${fileName} is not listed`);
  return artifact;
}

async function bytesOf(routes: HephaestusRoutes, ticketReference: string, fileName: string, version: string | null): Promise<Uint8Array | unknown> {
  const answer = await routes.ticketArtifactFile(ticketReference, fileName, version);
  return answer.verdict === 'read' ? answer.content : answer.answer;
}

describeWhenGitIsRecorded('a ticket\'s artifacts at the routes', () => {
  test('a reference that names no ticket answers 404 no-readable-ticket, at the list and at a file', async () => {
    const { routes } = routesOf();
    const noTicket = { status: 404, body: { refusal: 'no-readable-ticket', fields: { reference: '42' }, text: expect.any(String) } };

    expect(await routes.ticketArtifacts('42')).toEqual(noTicket);
    expect(await bytesOf(routes, '42', 'summary.md', null)).toEqual(noTicket);
  });

  test('a filed ticket lists its files, the record forge keeps among them, with its storage and its folder', async () => {
    const { routes, boardStore } = routesOf();
    const ticketId = await filedTicket(routes, boardStore);
    await deliveredSummary(ticketId);

    const answer = await routes.ticketArtifacts(ticketId);

    expect(answer.status).toBe(200);
    const document = answer.body as ForgeTicketArtifactsDocument;
    expect(document).toMatchObject({ ticketId, storageAdapterId: 'files', folder: expect.stringContaining(ticketId) });
    if (document.listing.verdict !== 'listed') throw new Error('the filed ticket is held');
    const fileNames = document.listing.artifacts.map((artifact) => artifact.fileName);
    expect(fileNames).toContain('meta.json');
    expect(document.listing.artifacts.find((artifact) => artifact.fileName === 'summary.md')).toMatchObject({
      standing:       'delivered',
      currentVersion: { byteCount: SUMMARY_BYTES.byteLength, deliveredBy: { kind: 'agent', rowId: 'builder', jobId: 'J1' } },
    });
  });

  test('a file\'s bytes pass unchanged, at its current version and at that version asked; a file not delivered and a version that is none are 404', async () => {
    const { routes, boardStore } = routesOf();
    const ticketId = await filedTicket(routes, boardStore);
    const version = await deliveredSummary(ticketId);

    expect(await bytesOf(routes, ticketId, 'summary.md', null)).toEqual(SUMMARY_BYTES);
    expect(await bytesOf(routes, '1', 'summary.md', version)).toEqual(SUMMARY_BYTES);
    expect(await bytesOf(routes, ticketId, 'risks.md', null)).toEqual({ status: 404, body: { refusal: 'artifact-not-served', verdict: 'not-delivered' } });
    expect(await bytesOf(routes, ticketId, 'summary.md', 'first')).toEqual({ status: 404, body: { refusal: 'not-found' } });
  });

  test('the record forge keeps is served as stored, at no version, and at a version asked never', async () => {
    const { routes, boardStore } = routesOf();
    const ticketId = await filedTicket(routes, boardStore);
    const version = await deliveredSummary(ticketId);
    const folder = boardStore.reads.ticketArtifacts().locationOf(ticketId) ?? '';

    expect(await bytesOf(routes, ticketId, 'meta.json', null)).toEqual(new Uint8Array(readFileSync(join(folder, 'meta.json'))));
    expect(await bytesOf(routes, ticketId, 'meta.json', version)).toEqual({ status: 404, body: { refusal: 'artifact-not-served', verdict: 'not-delivered' } });
  });

  test('a ticket whose record was changed by hand is held, with forge\'s sentence, and serves no file', async () => {
    const { routes, boardStore } = routesOf();
    const ticketId = await filedTicket(routes, boardStore);
    await deliveredSummary(ticketId);
    const folder = boardStore.reads.ticketArtifacts().locationOf(ticketId) ?? '';
    writeFileSync(join(folder, 'meta.json'), '{"formatVersion": 1}\n');

    const answer = await routes.ticketArtifacts(ticketId);

    expect((answer.body as ForgeTicketArtifactsDocument).listing).toEqual({ verdict: 'held', record: { verdict: 'damaged', reason: expect.any(String) } });
    expect(await bytesOf(routes, ticketId, 'summary.md', null)).toEqual({ status: 404, body: { refusal: 'artifact-not-served', verdict: 'record-unusable' } });
    expect(await bytesOf(routes, ticketId, 'meta.json', null)).toEqual({ status: 404, body: { refusal: 'artifact-not-served', verdict: 'record-unusable' } });
  });

  test('the installed storages are Files, reachable, and the board\'s choice is the applied version\'s, none before an Apply', async () => {
    const { routes } = routesOf();
    const before = (await routes.artifactStorages()).body as ForgeArtifactStoragesDocument;
    expect(before.boardChoice).toBeNull();
    expect(before.storages).toEqual([{
      adapterId: 'files', adapterName: 'Files', description: expect.any(String), reachability: { verdict: 'reachable' }
    }]);

    writePipelineVersion(requireWorkspace(repositoryDirectory), pipelineVersionFixture());

    expect(((await routes.artifactStorages()).body as ForgeArtifactStoragesDocument).boardChoice).toEqual({ adapterId: 'files' });
  });

  test('a markdown file carries its edit session and its numbered versions, and a file that is no markdown none', async () => {
    writePipelineVersion(requireWorkspace(repositoryDirectory), pipelineVersionOf({ ...PipelineUtil.minimalPipelineOf(), ticketWriting: 'spec-then-plan' }));
    const { routes, boardStore } = routesOf();
    const ticketId = await filedTicket(routes, boardStore);
    const save = await routes.command({
      kind: 'artifact-session-save', ticketReference: ticketId, fileName: 'spec.md', baseVersion: null, markdown: '# Example spec\n\n## Outcome\n'
    });
    expect(save.status).toBe(200);
    const comment = await routes.command({
      kind: 'artifact-session-comment', ticketReference: ticketId, fileName: 'spec.md', anchor: null, text: 'Name the page.'
    });
    expect(comment.status).toBe(200);

    const spec = await listedArtifactOf(routes, ticketId, 'spec.md');

    expect(spec).toMatchObject({ stepStanding: 'at-its-step', currentVersion: { number: 1, deliveredBy: { kind: 'person' } } });
    expect(spec.session).toEqual({
      proposalMode:  'ask-first',
      readyAtNumber: null,
      freshStart:    null,
      agentJobId:    null,
      messages:      [{
        messageId:      'M1',
        commentNumber:  null,
        decisionId:     null,
        answer:         null,
        anchor:         null,
        placement:      null,
        orphaned:       false,
        text:           'Name the page.',
        from:           'person',
        state:          'queued',
        queuedAt:       expect.any(String),
        deliveryNumber: null,
        agentTurn:      null,
      }],
      proposals: [],
    });
    expect((await listedArtifactOf(routes, ticketId, 'meta.json')).session).toBeNull();
  });

  test('a file past its step is served so, and its session refuses a save', async () => {
    const { routes, boardStore } = routesOf();
    const ticketId = await filedTicket(routes, boardStore);
    await deliveredSummary(ticketId);

    const summary = await listedArtifactOf(routes, ticketId, 'summary.md');
    const save = await routes.command({
      kind: 'artifact-session-save', ticketReference: ticketId, fileName: 'summary.md', baseVersion: 1, markdown: '# Summary\n'
    });

    expect([summary.stepStanding, summary.session?.messages]).toEqual(['past-its-step', []]);
    expect(save).toMatchObject({ status: 409, body: { refusal: 'artifact-not-at-its-step', fields: { fileName: 'summary.md' } } });
  });
});
