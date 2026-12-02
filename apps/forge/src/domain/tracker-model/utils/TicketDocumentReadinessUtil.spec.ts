/**
 * The readiness of a ticket by its documents. What matters: a ticket whose documents are not opened is judged by its text alone; with them,
 * the spec's head is read for a numbered Acceptance while the Brief is not judged, a spec without a version lacks its Acceptance, and each
 * document not approved at its head is a gap, a plan written for an older spec `plan-out-of-date`; the hold judges the plan only when asked.
 */
import { describe, expect, test } from 'bun:test';

import { editedDocumentsFixture }      from '../../../testing/TicketDocumentFixtures.ts';
import type { DocumentProposal }       from '../@types/ArtifactSession.ts';
import type { ReadinessGap }           from '../@types/Ticket.ts';
import { TicketDocumentReadinessUtil } from './TicketDocumentReadinessUtil.ts';

const SPEC_V1 = '## Acceptance\n\nA1. The basket shows.\n';
const SPEC_V2 = '## Acceptance\n\nA1. The basket shows.\nA2. The total shows.\n';
const PLAN    = '## Files\n\nWork belongs in: apps/web/src/Basket.ts\n';

function bodyGapsOf(body: string): ReadinessGap[] {
  return [...(/^A\d+\./mu.test(body) ? [] : ['acceptance-unnumbered' as const]), ...(body.includes('## Brief') ? [] : ['brief-missing' as const])];
}

const TICKET_TEXT = '## Report\n\nThe basket is empty.\n';

/** The plan agent's first write, made for spec version `forSpecNumber`, which applied as version 1. */
function planMadeFor(forSpecNumber: number): DocumentProposal {
  return {
    proposalId: 'P1', jobId: 'J4', baseNumber: null, edits: [], summary: 'Plan', forSpecNumber, state: 'applied', appliedNumber: 1, at: '2026-11-24T10:00:00.000Z'
  };
}

describe('readinessGapsOf', () => {
  test('judges a ticket whose documents are not opened by its text', () => {
    expect(TicketDocumentReadinessUtil.readinessGapsOf(TICKET_TEXT, undefined, bodyGapsOf)).toEqual(['acceptance-unnumbered', 'brief-missing']);
  });

  test('reads a spec without a version as lacking its Acceptance, and both documents as unapproved', () => {
    const documents = editedDocumentsFixture('004', [{ kind: 'spec' }, { kind: 'plan' }]);
    expect(TicketDocumentReadinessUtil.readinessGapsOf(TICKET_TEXT, documents, bodyGapsOf)).toEqual(['acceptance-unnumbered', 'spec-unapproved', 'plan-unapproved']);
  });

  test('finds no gap once both are approved at their heads, the plan on the spec\'s, and never judges the Brief', () => {
    const documents = editedDocumentsFixture('004', [
      { kind: 'spec', texts: [SPEC_V1], approvals: [1] },
      {
        kind: 'plan', texts: [PLAN], approvals: [1], proposals: [planMadeFor(1)]
      },
    ]);
    expect(TicketDocumentReadinessUtil.readinessGapsOf(TICKET_TEXT, documents, bodyGapsOf)).toEqual([]);
  });

  test('reads a plan written for an older spec as out of date', () => {
    const documents = editedDocumentsFixture('004', [
      { kind: 'spec', texts: [SPEC_V1, SPEC_V2], approvals: [1, 2] },
      {
        kind: 'plan', texts: [PLAN], approvals: [1], proposals: [planMadeFor(1)]
      },
    ]);
    expect(TicketDocumentReadinessUtil.readinessGapsOf(TICKET_TEXT, documents, bodyGapsOf)).toEqual(['plan-out-of-date']);
  });
});

describe('documentGapsOf', () => {
  test('judges the plan only when asked, as the hold of a builder that never reads it', () => {
    const documents = editedDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_V1], approvals: [1] }, { kind: 'plan', texts: [PLAN] }]);
    expect(TicketDocumentReadinessUtil.documentGapsOf(documents, true)).toEqual(['plan-unapproved']);
    expect(TicketDocumentReadinessUtil.documentGapsOf(documents, false)).toEqual([]);
  });
});
