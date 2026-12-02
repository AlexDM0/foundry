/**
 * The ingestion of a ticket's artifacts and the installed storages, on Example Atelier's recorded answers. What matters: a listed ticket,
 * a held one and the storages read into Gaia's model and out to the page key for key; an unknown ticket keeps the forge's refusal; any
 * other status, or a body that does not fit, is unreadable and names its keys.
 */
import { describe, expect, test } from 'bun:test';

import { recordedTicketArtifactsAnswersOf, type TicketArtifactsSituation } from '../../testing/RecordedAnswers.ts';
import { TicketArtifactsDocumentMapUtil }                                  from '../page-api/TicketArtifactsDocumentMapUtil.ts';
import { TicketArtifactsIngestion }                                        from './TicketArtifactsIngestion.ts';

function recordedOf(situation: TicketArtifactsSituation): { readonly status: number; readonly body: unknown } {
  const [recorded] = recordedTicketArtifactsAnswersOf(situation);
  if (recorded?.answer.verdict !== 'answered') throw new Error(`The ${situation} situation holds no answer.`);
  const bodyText = recorded.answer.bodyBytes === null ? recorded.answer.bodyText : Buffer.from(recorded.answer.bodyBytes, 'base64').toString('utf8');
  return { status: recorded.answer.status, body: JSON.parse(bodyText) as unknown };
}

const ingestion = new TicketArtifactsIngestion();

describe('a ticket\'s artifacts', () => {
  test('a listed ticket reads with its own document not delivered yet and the record forge keeps, and reaches the page key for key', () => {
    const { status, body } = recordedOf('ticket-artifacts-listed');
    const reading = ingestion.ticketArtifactsOf(status, body);
    if (reading.verdict !== 'read') throw new Error('the recorded list does not ingest');
    expect(reading.reading.listing).toMatchObject({
      verdict:   'listed',
      artifacts: [
        {
          fileName: 'ticket.md', standing: 'not-delivered-yet', deliveringRowId: 'ticket', deliversEntry: { expects: { kind: 'exactly-one' } }
        },
        { fileName: 'meta.json', keptByForge: true, deliveringRowId: null },
      ],
    });
    const { ticketArtifactsVersion, ...pageDocument } = TicketArtifactsDocumentMapUtil.ticketArtifactsDocumentOf(reading.reading);
    expect(ticketArtifactsVersion).toBe(1);
    expect<unknown>(pageDocument).toEqual(body);
  });

  test('a delivered own document reads with its versions and deliverer, and reaches the page key for key without the person\'s user id', () => {
    const { status, body } = recordedOf('ticket-artifacts-delivered');
    const reading = ingestion.ticketArtifactsOf(status, body);
    if (reading.verdict !== 'read') throw new Error('the recorded delivered list does not ingest');
    expect(reading.reading.listing).toMatchObject({
      verdict:   'listed',
      artifacts: [
        {
          fileName: 'ticket.md', standing: 'delivered', currentVersion: { deliveredBy: { kind: 'person', rowId: 'ticket' } }, earlierVersions: [{ byteCount: 71 }]
        },
        { fileName: 'meta.json', keptByForge: true },
      ],
    });
    const { ticketArtifactsVersion, ...pageDocument } = TicketArtifactsDocumentMapUtil.ticketArtifactsDocumentOf(reading.reading);
    expect(ticketArtifactsVersion).toBe(1);
    expect<unknown>(pageDocument).toEqual(JSON.parse(JSON.stringify(body).replaceAll(',"userId":"USER"', '')));
  });

  test('a held ticket reads with the forge\'s sentence', () => {
    const { status, body } = recordedOf('ticket-artifacts-held');
    expect(ingestion.ticketArtifactsOf(status, body)).toMatchObject({ verdict: 'read', reading: { listing: { verdict: 'held', record: { verdict: 'damaged' } } } });
  });

  test('an unknown ticket keeps the forge\'s refusal, and another status or a body that does not fit is unreadable', () => {
    const { status, body } = recordedOf('ticket-artifacts-unknown-ticket');
    expect(ingestion.ticketArtifactsOf(status, body)).toMatchObject({ verdict: 'refused', refusal: { code: 'no-readable-ticket', fields: { reference: '999' } } });
    expect(ingestion.ticketArtifactsOf(500, body)).toEqual({ verdict: 'unreadable', invalidKeys: ['status'] });
    expect(ingestion.ticketArtifactsOf(200, { ticketId: '001' })).toEqual({ verdict: 'unreadable', invalidKeys: ['storageAdapterId', 'folder', 'listing'] });
  });
});

describe('the installed storages', () => {
  test('read Files, reachable, with the board\'s choice, and reach the page key for key', () => {
    for (const situation of ['artifact-storages-before-apply', 'artifact-storages-applied'] as const) {
      const { status, body } = recordedOf(situation);
      const reading = ingestion.artifactStoragesOf(status, body);
      if (reading.verdict !== 'read') throw new Error(`the recorded storages of ${situation} do not ingest`);
      const { ticketArtifactsVersion, ...pageDocument } = TicketArtifactsDocumentMapUtil.artifactStoragesDocumentOf(reading.reading);
      expect<unknown>([situation, ticketArtifactsVersion, pageDocument]).toEqual([situation, 1, body]);
    }
  });
});
