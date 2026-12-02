/**
 * A ticket's artifacts, a file's bytes and the installed storages relayed over Example Atelier's recorded forge. What matters: each document
 * reaches the page at its version, uncached, with no token; a forge refusal reaches the page unchanged; a file's bytes pass unchanged,
 * sandboxed and never sniffed; an unserved file or a version that is none is `not-found`; a body that does not ingest is logged and refused.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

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
/** Bytes no text decoding keeps, as an HTML or a picture artifact holds them. */
const FILE_BYTES = Uint8Array.from([0x3c, 0x70, 0x3e, 0x00, 0xff, 0xfe, 0x80, 0x0a]);
const FILE_VERSION = 'c'.repeat(64);
const FILE_CALL_SHAPE = `GET /api/v1/tickets/001/artifacts/summary.html?version=${FILE_VERSION} with bearer`;

let scratchFolder = '';
let tokenPath = '';
const loggedEntries: BoardRelayLogEntry[] = [];

beforeEach(() => {
  scratchFolder = createScratchDirectory('ticket-artifacts-routes');
  tokenPath     = exampleTokenFileIn(scratchFolder);
  loggedEntries.splice(0);
});

afterEach(() => {
  removeScratchPath(scratchFolder);
});

function routesOver(answers: readonly RecordedHephaestusAnswer[]): TicketArtifactsRoutes {
  const sources = relaySourcesOver(exampleRelayForgeOf(scratchFolder, tokenPath), recordedHephaestusFetch(answers));
  return createTicketArtifactsRoutes(sources, (entry) => loggedEntries.push(entry));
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
    const served: RecordedHephaestusAnswer = {
      callShape: FILE_CALL_SHAPE,
      answer:    {
        verdict: 'answered', status: 200, contentType: 'application/octet-stream', bodyText: '', bodyBytes: Buffer.from(FILE_BYTES).toString('base64')
      },
    };
    const answer = await routesOver([served]).fileAnswerFor(STOREFRONT_TRACKER_ID, '001', 'summary.html', FILE_VERSION);
    expect(answer.status).toBe(200);
    expect(new Uint8Array(await answer.arrayBuffer())).toEqual(FILE_BYTES);
    expect(['content-type', 'x-content-type-options', 'content-security-policy', 'cache-control'].map((name) => answer.headers.get(name)))
      .toEqual(['application/octet-stream', 'nosniff', 'sandbox', 'no-store']);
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
