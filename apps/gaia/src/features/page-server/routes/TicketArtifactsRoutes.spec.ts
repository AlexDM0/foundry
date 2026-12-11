/**
 * A ticket's artifacts, a file's bytes, its code change and the installed storages relayed over Example Atelier's recorded forge: each
 * document reaches the page at its version, uncached, with no token; a forge refusal unchanged; a file's bytes unchanged, sandboxed, never
 * sniffed; an unserved file or a version that is none is `not-found`; a body that does not ingest is logged and refused; and a ticket's folder
 * is opened only at the path the forge names for it, a folder that is gone or no plain folder being `not-found`.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { FolderOpeningVerdict } from '../../../adapters/folder-opener/FolderOpener.ts';
import {
  recordedHephaestusFetch,
  recordedTicketArtifactsAnswersOf,
  type RecordedHephaestusAnswer,
  type TicketArtifactsSituation,
} from '../../../testing/RecordedAnswers.ts';
import { createScratchDirectory, removeScratchPath } from '../../../testing/ScratchRoot.ts';
import type { BoardRelayLogEntry }                   from '../@types/BoardRelayLogEntry.ts';
import {
  EXAMPLE_FORGE_TOKEN,
  STOREFRONT_TRACKER_ID,
  exampleRelayForgeOf,
  exampleTokenFileIn,
  relaySourcesOver,
} from '../testing/ExampleRelayForge.ts';
import { createTicketArtifactsRoutes, type TicketArtifactsRoutes } from './TicketArtifactsRoutes.ts';

const UNREADABLE_REFUSAL = { refusedBy: 'gaia', code: 'forge-document-unreadable', text: 'This forge answered with something Gaia cannot read.' };
/** The recorded own document's current bytes, which no text decoding keeps, as an HTML or a picture artifact holds them. */
const SERVED_FILE_BYTES = Uint8Array.from([0x23, 0x20, 0x46, 0x69, 0x74, 0x0d, 0x0a, 0x00, 0xff, 0xfe, 0x80, 0x0a]);
const EARLIER_FILE_VERSION = 'd1d6d5fef553f524af12749d7eb00c8481f1c69cfa24aa3a9e66a8854e787c0a';
/** The folder Example Atelier's recorded forge names for ticket 001. */
const RECORDED_TICKET_FOLDER = '/Users/alexexample/development/example-atelier/.forge/tickets/001';

let scratchFolder = '';
let tokenPath = '';
const loggedEntries: BoardRelayLogEntry[] = [];
const foldersOpened: string[] = [];
let nextFolderOpeningVerdict: FolderOpeningVerdict = 'opened';

beforeEach(() => {
  scratchFolder = createScratchDirectory('ticket-artifacts-routes');
  tokenPath     = exampleTokenFileIn(scratchFolder);
  loggedEntries.splice(0);
  foldersOpened.splice(0);
  nextFolderOpeningVerdict = 'opened';
});

afterEach(() => {
  removeScratchPath(scratchFolder);
});

function routesOver(answers: readonly RecordedHephaestusAnswer[]): TicketArtifactsRoutes {
  const sources = relaySourcesOver(exampleRelayForgeOf(scratchFolder, tokenPath), recordedHephaestusFetch(answers));
  return createTicketArtifactsRoutes(sources, (entry) => loggedEntries.push(entry), (folder) => {
    foldersOpened.push(folder);
    return Promise.resolve(nextFolderOpeningVerdict);
  });
}

function routesOverSituation(situation: TicketArtifactsSituation): TicketArtifactsRoutes {
  return routesOver(recordedTicketArtifactsAnswersOf(situation));
}

describe('a ticket\'s artifacts and the installed storages, over the recorded forge', () => {
  test('reach the page at their version, uncached and with no token in the answer', async () => {
    const listed = await routesOverSituation('ticket-artifacts-listed').artifactsAnswerFor(STOREFRONT_TRACKER_ID, '001');
    const listedText = await listed.text();
    expect([listed.status, listed.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(JSON.parse(listedText)).toMatchObject({
      ticketArtifactsVersion: 1, ticketId: '001', storageAdapterId: 'files', listing: { verdict: 'listed' }
    });
    expect(listedText).not.toContain(EXAMPLE_FORGE_TOKEN);
    const storages = await routesOverSituation('artifact-storages-applied').storagesAnswerFor(STOREFRONT_TRACKER_ID);
    const appliedStorages = { ticketArtifactsVersion: 1, storages: [{ adapterId: 'files', reachability: { verdict: 'reachable' } }], boardChoice: { adapterId: 'files' } };
    expect([storages.status, await storages.json()]).toMatchObject([200, appliedStorages]);
  });

  test('a held ticket reaches the page with the forge\'s sentence, and an unknown ticket with the forge\'s refusal unchanged', async () => {
    const held = await routesOverSituation('ticket-artifacts-held').artifactsAnswerFor(STOREFRONT_TRACKER_ID, '001');
    expect(await held.json()).toMatchObject({ listing: { verdict: 'held', record: { verdict: 'damaged', reason: expect.any(String) } } });
    const unknown = await routesOverSituation('ticket-artifacts-unknown-ticket').artifactsAnswerFor(STOREFRONT_TRACKER_ID, '999');
    expect([unknown.status, await unknown.json()]).toMatchObject([409, { refusedBy: 'forge', code: 'no-readable-ticket', fields: { reference: '999' } }]);
  });

  test('a ticket\'s code change reaches the page with its commit and diff, none before its branch exists, and an unknown ticket\'s refusal', async () => {
    const noBranch = await routesOverSituation('ticket-code-change-no-branch').codeChangeAnswerFor(STOREFRONT_TRACKER_ID, '001');
    const noBranchDocument = { ticketCodeChangeVersion: 1, ticketId: '001', reading: { verdict: 'no-branch' } };
    expect([noBranch.status, await noBranch.json()]).toMatchObject([200, noBranchDocument]);
    const read = await routesOverSituation('ticket-code-change-read').codeChangeAnswerFor(STOREFRONT_TRACKER_ID, '001');
    const readText = await read.text();
    const commits = [{ subject: 'Add the fitting rooms', madeBy: null }];
    expect(JSON.parse(readText)).toMatchObject({ reading: { verdict: 'read', commits, diffText: expect.stringContaining('fittingRooms') } });
    expect(readText).not.toContain(EXAMPLE_FORGE_TOKEN);
    const unknown = await routesOverSituation('ticket-code-change-unknown-ticket').codeChangeAnswerFor(STOREFRONT_TRACKER_ID, '999');
    expect([unknown.status, await unknown.json()]).toMatchObject([409, { refusedBy: 'forge', code: 'no-readable-ticket' }]);
  });

  test('a body that does not ingest is logged with its keys and refused', async () => {
    const [recorded] = recordedTicketArtifactsAnswersOf('artifact-storages-before-apply');
    if (recorded === undefined || recorded.answer.verdict !== 'answered') throw new Error('the recording holds no storages answer');
    const unreadable = { ...recorded, answer: { ...recorded.answer, bodyText: JSON.stringify({ storages: 'files' }) } };
    const answer = await routesOver([unreadable]).storagesAnswerFor(STOREFRONT_TRACKER_ID);
    expect([answer.status, await answer.json()]).toEqual([502, UNREADABLE_REFUSAL]);
    expect(loggedEntries).toEqual([{ kind: 'artifact-storages-unreadable', trackerId: STOREFRONT_TRACKER_ID, invalidKeys: ['storages', 'boardChoice'] }]);
  });
});

describe('a ticket\'s file', () => {
  test('passes as the forge served its bytes, unchanged, sandboxed, never sniffed and never stored', async () => {
    const answer = await routesOverSituation('ticket-artifact-file-served').fileAnswerFor(STOREFRONT_TRACKER_ID, '001', 'ticket.md', null);
    expect(answer.status).toBe(200);
    expect(new Uint8Array(await answer.arrayBuffer())).toEqual(SERVED_FILE_BYTES);
    expect(['content-type', 'x-content-type-options', 'content-security-policy', 'cache-control'].map((name) => answer.headers.get(name)))
      .toEqual(['application/octet-stream', 'nosniff', 'sandbox', 'no-store']);
  });

  test('a file at an earlier version passes as the forge served it', async () => {
    const answer = await routesOverSituation('ticket-artifact-file-at-version').fileAnswerFor(STOREFRONT_TRACKER_ID, '001', 'ticket.md', EARLIER_FILE_VERSION);
    expect([answer.status, await answer.text()]).toEqual([200, '# Example fitting room\r\n\r\nA fitting room with a mirror of caf\u00e9 glass.\n']);
  });

  test('a file the forge does not serve is not found, and a version that is none is not found without asking the forge', async () => {
    const notDelivered = await routesOverSituation('ticket-artifact-file-not-delivered').fileAnswerFor(STOREFRONT_TRACKER_ID, '001', 'ticket.md', null);
    expect(notDelivered.status).toBe(404);
    const routes = routesOver([]);
    for (const version of ['first', 'C'.repeat(64), 'c'.repeat(63)]) {
      const answer = await routes.fileAnswerFor(STOREFRONT_TRACKER_ID, '001', 'ticket.md', version);
      expect([version, answer.status]).toEqual([version, 404]);
    }
  });
});

describe('opening a ticket\'s folder', () => {
  test('opens the folder the forge names for the ticket now, and answers with no content', async () => {
    const answer = await routesOverSituation('ticket-artifacts-listed').folderOpeningAnswerFor(STOREFRONT_TRACKER_ID, '001');
    expect([answer.status, answer.headers.get('cache-control'), await answer.text()]).toEqual([204, 'no-store', '']);
    expect(foldersOpened).toEqual([RECORDED_TICKET_FOLDER]);
  });

  test('is not-found for a folder that is gone or no plain folder, and fails where the Finder did not open it', async () => {
    const statuses: [FolderOpeningVerdict, number][] = [];
    for (const verdict of ['folder-gone', 'not-a-plain-folder', 'failed'] as const) {
      nextFolderOpeningVerdict = verdict;
      statuses.push([verdict, (await routesOverSituation('ticket-artifacts-listed').folderOpeningAnswerFor(STOREFRONT_TRACKER_ID, '001')).status]);
    }
    expect(statuses).toEqual([['folder-gone', 404], ['not-a-plain-folder', 404], ['failed', 500]]);
  });

  test('opens nothing for a ticket the forge refuses, and passes the forge\'s refusal on', async () => {
    const unknown = await routesOverSituation('ticket-artifacts-unknown-ticket').folderOpeningAnswerFor(STOREFRONT_TRACKER_ID, '999');
    expect([unknown.status, await unknown.json()]).toMatchObject([409, { refusedBy: 'forge', code: 'no-readable-ticket' }]);
    expect(foldersOpened).toEqual([]);
  });

  test('opens nothing for a ticket whose storage names no folder', async () => {
    const [recorded] = recordedTicketArtifactsAnswersOf('ticket-artifacts-listed');
    if (recorded === undefined || recorded.answer.verdict !== 'answered') throw new Error('the recording holds no artifacts answer');
    const withoutFolder = { ...recorded, answer: { ...recorded.answer, bodyText: recorded.answer.bodyText.replace(`"folder":"${RECORDED_TICKET_FOLDER}"`, '"folder":null') } };
    const answer = await routesOver([withoutFolder]).folderOpeningAnswerFor(STOREFRONT_TRACKER_ID, '001');
    expect([answer.status, foldersOpened]).toEqual([404, []]);
  });
});
