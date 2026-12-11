/**
 * A ticket's artifacts, code change and the installed storages ingested from recorded answers: listed, held and run-made lists, code changes
 * and storages read in and out to the page key for key, a hook's report with what it was made from, a builder's commit with its maker; an
 * unknown ticket keeps the forge's refusal; any other status, or a body that does not fit, is unreadable and names its keys.
 */
import { describe, expect, test } from 'bun:test';

import { recordedTicketArtifactsAnswersOf, type TicketArtifactsSituation } from '../../testing/RecordedAnswers.ts';
import { TicketArtifactsDocumentMapUtil }                                  from '../page-api/TicketArtifactsDocumentMapUtil.ts';
import { TicketArtifactsIngestion }                                        from './TicketArtifactsIngestion.ts';

/** The page names a hook that delivers a file beside a row's key; Example Atelier's files are a row's or forge's, so none names a hook. */
function withNoHookDeliverer(body: unknown): unknown {
  return JSON.parse(JSON.stringify(body).replaceAll('"deliveringRowId":', '"deliveringHookId":null,"deliveringRowId":'));
}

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
    expect<unknown>(pageDocument).toEqual(withNoHookDeliverer(body));
    expect(reading.reading.currentStep).toBe('ticket');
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
    expect<unknown>(pageDocument).toEqual(withNoHookDeliverer(JSON.parse(JSON.stringify(body).replaceAll(',"userId":"USER"', ''))));
  });

  test('a hook\'s report a run handed over reads with the file version it was made from, and reaches the page with the hook as its deliverer', () => {
    const { status, body } = recordedOf('ticket-artifacts-made-by-a-run');
    const reading = ingestion.ticketArtifactsOf(status, body);
    if (reading.verdict !== 'read' || reading.reading.listing.verdict !== 'listed') throw new Error('the recorded run\'s list does not ingest');
    const report = reading.reading.listing.artifacts.find((artifact) => artifact.fileName === 'fitting-report.md');
    const ownDocument = reading.reading.listing.artifacts.find((artifact) => artifact.fileName === 'ticket.md');
    expect(report).toMatchObject({
      deliveringRowId:  null,
      deliveringHookId: 'hook-1',
      currentVersion:   {
        deliveredBy: { kind: 'script', rowId: 'hook-1' },
        madeFrom:    { files: [{ fileName: 'ticket.md', version: ownDocument?.currentVersion?.version }], mainCommit: null },
      },
    });
    const pageArtifacts = TicketArtifactsDocumentMapUtil.ticketArtifactsDocumentOf(reading.reading).listing;
    const pageReport = pageArtifacts.verdict === 'listed' ? pageArtifacts.artifacts.find((artifact) => artifact.fileName === 'fitting-report.md') : undefined;
    expect(pageReport?.currentVersion?.madeFrom).toEqual(report?.currentVersion?.madeFrom ?? null);
  });

  test('a held ticket reads with the forge\'s sentence', () => {
    const { status, body } = recordedOf('ticket-artifacts-held');
    expect(ingestion.ticketArtifactsOf(status, body)).toMatchObject({ verdict: 'read', reading: { listing: { verdict: 'held', record: { verdict: 'damaged' } } } });
  });

  test('an unknown ticket keeps the forge\'s refusal, and another status or a body that does not fit is unreadable', () => {
    const { status, body } = recordedOf('ticket-artifacts-unknown-ticket');
    expect(ingestion.ticketArtifactsOf(status, body)).toMatchObject({ verdict: 'refused', refusal: { code: 'no-readable-ticket', fields: { reference: '999' } } });
    expect(ingestion.ticketArtifactsOf(500, body)).toEqual({ verdict: 'unreadable', invalidKeys: ['status'] });
    const missingKeys = ['storageAdapterId', 'folder', 'currentStep', 'pipeline', 'listing'];
    expect(ingestion.ticketArtifactsOf(200, { ticketId: '001' })).toEqual({ verdict: 'unreadable', invalidKeys: missingKeys });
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

describe('a ticket\'s code change', () => {
  test('with its commit and diff, its builder\'s commit with its maker, and of a branch git does not hold, reads into Gaia\'s model; an unknown '
    + 'ticket keeps the forge\'s refusal', () => {
    const read = recordedOf('ticket-code-change-read');
    const commits = [{ subject: 'Add the fitting rooms', madeBy: null }];
    expect(ingestion.ticketCodeChangeOf(read.status, read.body)).toMatchObject({ verdict: 'read', reading: { reading: { verdict: 'read', commits } } });
    const noBranch = recordedOf('ticket-code-change-no-branch');
    expect(ingestion.ticketCodeChangeOf(noBranch.status, noBranch.body)).toMatchObject({ verdict: 'read', reading: { reading: { verdict: 'no-branch' } } });
    const madeByARun = recordedOf('ticket-code-change-made-by-a-run');
    const builderCommits = [{ madeBy: { kind: 'step', step: 'builder', jobId: 'J1' } }];
    expect(ingestion.ticketCodeChangeOf(madeByARun.status, madeByARun.body)).toMatchObject({ verdict: 'read', reading: { reading: { verdict: 'read', commits: builderCommits } } });
    const unknown = recordedOf('ticket-code-change-unknown-ticket');
    expect(ingestion.ticketCodeChangeOf(unknown.status, unknown.body)).toMatchObject({ verdict: 'refused', refusal: { code: 'no-readable-ticket' } });
  });
});
