/**
 * A ticket's documents answered to the page from the recorded forge's artifacts and hand-built reads: documents map to the page's contract
 * uncached with the spec's text, a forge's refusal keeps its sentence byte for byte, Gaia's refusals carry its code and sentence, the reader is
 * asked for the route's forge and ticket, and no answer carries the token.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { GaiaTicketDocumentsDocument }                     from '../../../../page/@types/board/TicketDocumentsDocument.ts';
import { TicketArtifactsIngestion }                             from '../../../adapters/forge-api/TicketArtifactsIngestion.ts';
import { RECORDED_TICKET_IDS, recordedTicketArtifactsAnswerOf } from '../../../adapters/forge-api/testing/TicketDocumentsRecordings.ts';
import { TicketDocumentsMapUtil }                               from '../../../adapters/forge-api/utils/TicketDocumentsMapUtil.ts';
import { TicketDocumentsDocumentMapUtil }                       from '../../../adapters/page-api/TicketDocumentsDocumentMapUtil.ts';
import { EXAMPLE_TICKET_DOCUMENTS }                             from '../../../adapters/page-api/testing/ExampleTicketDocuments.ts';
import {
  recordedHephaestusFetch,
  recordedTicketDocumentsAnswersOf,
  type RecordedHephaestusAnswer,
  type TicketDocumentsSituation,
} from '../../../testing/RecordedAnswers.ts';
import { createScratchDirectory, removeScratchPath } from '../../../testing/ScratchRoot.ts';
import type { BoardRelayLogEntry }                   from '../@types/BoardRelayLogEntry.ts';
import {
  EXAMPLE_FORGE_TOKEN,
  STOREFRONT_TRACKER_ID,
  exampleRelayForgeOf,
  exampleTokenFileIn,
  relaySourcesOver,
  stoppedForgeAnswering,
} from '../testing/ExampleRelayForge.ts';
import {
  ticketDocumentsAnswerFor,
  ticketDocumentsReaderOf,
  type TicketDocumentsRead,
  type TicketDocumentsReader,
} from './TicketDocumentsRoute.ts';

const NO_DOCUMENTS_SENTENCE = 'Ticket 007 has no documents. Run `forge pipeline` to see how this board writes tickets.';

function readerAnswering(read: TicketDocumentsRead, askedFor: string[] = []) {
  return (trackerId: string, ticketId: string): Promise<TicketDocumentsRead> => {
    askedFor.push(`${trackerId} ${ticketId}`);
    return Promise.resolve(read);
  };
}

describe('ticketDocumentsAnswerFor', () => {
  test('answers the documents read as the page\'s contract, never cached, after asking for the forge and ticket named', async () => {
    const askedFor: string[] = [];
    const answer = await ticketDocumentsAnswerFor('example-storefront-7c41', '004', readerAnswering({ verdict: 'read', ticketDocuments: EXAMPLE_TICKET_DOCUMENTS }, askedFor));
    expect([answer.status, answer.headers.get('content-type'), answer.headers.get('cache-control')]).toEqual([200, 'application/json;charset=utf-8', 'no-store']);
    expect((await answer.json()) as GaiaTicketDocumentsDocument).toEqual(TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(EXAMPLE_TICKET_DOCUMENTS));
    expect(askedFor).toEqual(['example-storefront-7c41 004']);
  });

  test('answers a forge\'s refusal with its code, fields and sentence unchanged, even one that names a command', async () => {
    const refusal = { code: 'ticket-has-no-documents', fields: { ticketReference: '007' }, sentence: NO_DOCUMENTS_SENTENCE };
    const answer = await ticketDocumentsAnswerFor('example-storefront-7c41', '007', readerAnswering({ verdict: 'refused-by-forge', refusal }));
    expect([answer.status, answer.headers.get('cache-control')]).toEqual([409, 'no-store']);
    expect(await answer.json()).toEqual({
      refusedBy: 'forge', code: 'ticket-has-no-documents', fields: { ticketReference: '007' }, text: NO_DOCUMENTS_SENTENCE,
    });
  });

  test('answers a refusal of Gaia\'s under its own status', async () => {
    const unreachable = await ticketDocumentsAnswerFor('example-storefront-7c41', '004', readerAnswering({ verdict: 'refused-by-gaia', refusal: 'forge-unreachable' }));
    expect([unreachable.status, await unreachable.json()]).toEqual([502, { refusedBy: 'gaia', code: 'forge-unreachable', text: 'This forge does not answer.' }]);
    const unregistered = await ticketDocumentsAnswerFor('example-absent', '004', readerAnswering({ verdict: 'refused-by-gaia', refusal: 'forge-not-registered' }));
    expect(unregistered.status).toBe(404);
  });
});

let scratchFolder = '';
let tokenPath = '';
const loggedEntries: BoardRelayLogEntry[] = [];

beforeEach(() => {
  scratchFolder = createScratchDirectory('ticket-documents-route');
  tokenPath     = exampleTokenFileIn(scratchFolder);
  loggedEntries.splice(0);
});

afterEach(() => {
  removeScratchPath(scratchFolder);
});

const ARTIFACTS_CALL_SHAPE = /^GET \/api\/v1\/tickets\/[^/]+\/artifacts(\/[^/ ]+)? with bearer$/;

const RECORDED_SPEC_TEXT_START = '# Search by author';

function artifactsAnswersOf(situation: TicketDocumentsSituation): readonly RecordedHephaestusAnswer[] {
  return recordedTicketDocumentsAnswersOf(situation).filter(({ callShape }) => ARTIFACTS_CALL_SHAPE.test(callShape));
}

function recordedReaderOf(answers: readonly RecordedHephaestusAnswer[]): TicketDocumentsReader {
  const sources = relaySourcesOver(exampleRelayForgeOf(scratchFolder, tokenPath), recordedHephaestusFetch(answers));
  return ticketDocumentsReaderOf(sources, (entry) => loggedEntries.push(entry));
}

describe('ticketDocumentsAnswerFor, over the recorded forge', () => {
  test('answers the recorded spec read from the ticket\'s artifacts and its file, as the page reads it, with no token in the answer', async () => {
    const answer = await ticketDocumentsAnswerFor(STOREFRONT_TRACKER_ID, RECORDED_TICKET_IDS.withDocuments, recordedReaderOf(artifactsAnswersOf('ticket-documents-saved')));
    const answerText = await answer.text();
    const document = JSON.parse(answerText) as GaiaTicketDocumentsDocument;
    const [spec, plan] = document.documents;
    expect(answer.status).toBe(200);
    expect(spec).toMatchObject({
      document: 'spec', fileName: 'spec.md', standing: 'drafting', editable: true, head: { number: 1, author: 'person' }, messages: []
    });
    expect(spec?.markdown.startsWith(RECORDED_SPEC_TEXT_START)).toBe(true);
    expect(plan).toMatchObject({ document: 'plan', standing: 'unwritten', head: null });
    expect([document.effectReadings, spec?.outOfDate]).toEqual([[], null]);
    expect(answerText).not.toContain(EXAMPLE_FORGE_TOKEN);
  });

  test('maps the recorded artifacts as the reader does, the spec of a ticket with no documents unwritten', async () => {
    const { status, body } = await recordedTicketArtifactsAnswerOf('ticket-documents-absent');
    const reading = new TicketArtifactsIngestion().ticketArtifactsOf(status, body);
    if (reading.verdict !== 'read') throw new Error('the recorded artifacts do not ingest');
    const expected = TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(TicketDocumentsMapUtil.ticketDocumentsOf(reading.reading, () => null));
    const answer = await ticketDocumentsAnswerFor(STOREFRONT_TRACKER_ID, RECORDED_TICKET_IDS.withoutDocuments, recordedReaderOf(artifactsAnswersOf('ticket-documents-absent')));
    expect([answer.status, await answer.json()]).toEqual([200, expected]);
    expect(expected.documents.map((document) => document.standing)).toEqual(['unwritten', 'unwritten']);
  });

  test('answers the forge\'s refusal of a reference that names no ticket with its sentence unchanged', async () => {
    const answer = await ticketDocumentsAnswerFor(STOREFRONT_TRACKER_ID, RECORDED_TICKET_IDS.unknown, recordedReaderOf(artifactsAnswersOf('ticket-documents-unknown-ticket')));
    const { body } = await recordedTicketArtifactsAnswerOf('ticket-documents-unknown-ticket');
    expect([answer.status, await answer.json()]).toEqual([409, {
      refusedBy: 'forge', code: 'no-readable-ticket', fields: { reference: RECORDED_TICKET_IDS.unknown }, text: (body as { text: string }).text,
    }]);
  });

  test('refuses a forge that does not answer, and a body that does not ingest, which it logs with its keys', async () => {
    const [artifactsAnswer] = artifactsAnswersOf('ticket-documents-saved');
    if (artifactsAnswer === undefined) throw new Error('the recording holds no artifacts answer');
    const stopped = await ticketDocumentsAnswerFor(STOREFRONT_TRACKER_ID, RECORDED_TICKET_IDS.withDocuments, ticketDocumentsReaderOf(
      relaySourcesOver(exampleRelayForgeOf(scratchFolder, tokenPath), stoppedForgeAnswering([artifactsAnswer.callShape])),
      () => undefined,
    ));
    expect([stopped.status, await stopped.json()]).toEqual([502, { refusedBy: 'gaia', code: 'forge-unreachable', text: 'This forge does not answer.' }]);
    const unreadable = { ...artifactsAnswer, answer: { ...artifactsAnswer.answer, bodyText: JSON.stringify({ ticketId: RECORDED_TICKET_IDS.withDocuments }) } };
    const answer = await ticketDocumentsAnswerFor(STOREFRONT_TRACKER_ID, RECORDED_TICKET_IDS.withDocuments, recordedReaderOf([unreadable]));
    const unreadableRefusal = { refusedBy: 'gaia', code: 'forge-document-unreadable', text: 'This forge answered with something Gaia cannot read.' };
    expect([answer.status, await answer.json()]).toEqual([502, unreadableRefusal]);
    expect(loggedEntries).toEqual([{
      kind: 'ticket-documents-unreadable', trackerId: STOREFRONT_TRACKER_ID, ticketId: RECORDED_TICKET_IDS.withDocuments, invalidKeys: expect.any(Array),
    }]);
  });
});
