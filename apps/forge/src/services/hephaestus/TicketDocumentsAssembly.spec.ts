/**
 * The summary of a ticket's documents and their fingerprint: the build held on an unapproved spec or plan, and what moves the fingerprint,
 * which tells the event stream which tickets' documents moved.
 */
import { describe, expect, test } from 'bun:test';

import type { EditedDocuments }                                           from '../../domain/tracker-model/@types/EditedDocument.ts';
import { PipelineUtil }                                                   from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { ticketFixture }                                                  from '../../testing/BoardFixtures.ts';
import { appliedPipelineOf }                                              from '../../testing/PipelineRecordsOfPipeline.ts';
import { documentAgentJobFixture, editedDocumentsFixture }                from '../../testing/TicketDocumentFixtures.ts';
import { TicketDocumentsAssembly, type TicketDocumentsFingerprintSource } from './TicketDocumentsAssembly.ts';

const AT = '2026-11-24T10:00:00.000Z';
const SPEC_TEXT = '# Example spec\n\n## Acceptance\n\n1. Alex Example sees the basket.\n';

const LOADED_RECORD: EditedDocuments = editedDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT], approvals: [1] }]);

describe('TicketDocumentsAssembly.documentsSummaryOf', () => {
  const committed = ticketFixture({ id: '004', status: 'committed' });

  test('a committed ticket whose plan its builder reads is not approved is held', () => {
    expect(TicketDocumentsAssembly.documentsSummaryOf(committed.frontmatter, LOADED_RECORD)?.buildHeld).toBe(true);
  });

  test('carries each document\'s standing, its head\'s number and its newest approved number; a document with no version has null numbers', () => {
    expect(TicketDocumentsAssembly.documentsSummaryOf(committed.frontmatter, LOADED_RECORD)).toEqual({
      spec:      { standing: 'approved', headNumber: 1, approvedNumber: 1 },
      plan:      { standing: 'unwritten', headNumber: null, approvedNumber: null },
      buildHeld: true,
    });
  });

  test('a ticket that is not committed is never held, and a ticket whose documents are not opened has no summary', () => {
    expect(TicketDocumentsAssembly.documentsSummaryOf(ticketFixture({ id: '004', status: 'draft' }).frontmatter, LOADED_RECORD)).toEqual({
      spec:      { standing: 'approved', headNumber: 1, approvedNumber: 1 },
      plan:      { standing: 'unwritten', headNumber: null, approvedNumber: null },
      buildHeld: false,
    });
    expect(TicketDocumentsAssembly.documentsSummaryOf(committed.frontmatter, null)).toBeNull();
  });
});

describe('TicketDocumentsAssembly.fingerprintsOf', () => {
  const sourceOf = (overrides: Partial<TicketDocumentsFingerprintSource> = {}): TicketDocumentsFingerprintSource => ({
    everyEditedDocuments: [LOADED_RECORD], tickets: [ticketFixture({ id: '004', status: 'committed' })], pipeline: null, jobs: [], ...overrides
  });

  test('moves when what is served moves outside the record: the ticket picked up, a review switched off, an agent launched', () => {
    const before = TicketDocumentsAssembly.fingerprintsOf(sourceOf()).get('004');
    const pickedUp = TicketDocumentsAssembly.fingerprintsOf(sourceOf({ tickets: [ticketFixture({ id: '004', status: 'in-progress' })] })).get('004');
    const specReviewOff = appliedPipelineOf({ ...PipelineUtil.minimalPipelineOf(), approvals: { spec: false } });
    const reviewOff = TicketDocumentsAssembly.fingerprintsOf(sourceOf({ pipeline: specReviewOff })).get('004');
    const withAgent = TicketDocumentsAssembly.fingerprintsOf(sourceOf({ jobs: [documentAgentJobFixture('004', 'spec')] })).get('004');
    expect(new Set([before, pickedUp, reviewOff, withAgent]).size).toBe(4);
    expect(TicketDocumentsAssembly.fingerprintsOf(sourceOf()).get('004')).toBe(before);
  });

  test('keys each ticket\'s documents by the ticket, and its fingerprint moves with their session', () => {
    const before = TicketDocumentsAssembly.fingerprintsOf(sourceOf());
    const withMessage = editedDocumentsFixture('004', [{
      kind:      'spec',
      texts:     [SPEC_TEXT],
      approvals: [1],
      messages:  [{
        messageId: 'M1', text: 'Name the total.', from: 'person', state: 'queued', queuedAt: AT
      }],
    }]);
    const after = TicketDocumentsAssembly.fingerprintsOf(sourceOf({ everyEditedDocuments: [withMessage] }));
    expect([...before.keys()]).toEqual(['004']);
    expect(after.get('004')).not.toBe(before.get('004'));
  });
});
