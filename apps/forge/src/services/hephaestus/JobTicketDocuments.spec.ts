/**
 * What a build or a review reads of its ticket's documents: the spec and plan its step's Context names, each at its approved head, whoever
 * approved it, and Customs reads the ticket's text, the approved spec and the plan.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }                                            from '../../domain/tracker-model/@types/Job.ts';
import { PipelineUtil }                                        from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { boardWithAppliedVersions }                            from '../../testing/AppliedPipelineBoard.ts';
import { boardFixture, pipelineVersionFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import { ticketDocumentsFixture }                              from '../../testing/TicketDocumentFixtures.ts';
import { JobTicketDocuments }                                  from './JobTicketDocuments.ts';

const SPEC = '## Acceptance\n\nA1. The basket shows.\n';
const PLAN = '## Files\n\nWork belongs in: src/Basket.ts\n';

function jobOf(kind: Job['kind']): Readonly<Job> {
  return {
    id: 'J4', kind, role: kind === 'review' ? 'reviewer' : 'builder', ticketIds: ['004'], attempt: 1
  } as unknown as Readonly<Job>;
}

function boardWithDocuments(planApprover: 'person' | 'pipeline'): ReturnType<typeof boardFixture>['board'] {
  const ticket = ticketFixture({ id: '004', status: 'committed' });
  ticket.request = '## Report\n\nEmpty basket.\n';
  return boardFixture({
    tickets:         [ticket],
    pipeline:        { ...PipelineUtil.minimalPipelineOf(), ticketWriting: 'spec-then-plan', approvals: { plan: planApprover === 'person' } },
    ticketDocuments: [ticketDocumentsFixture('004', [
      { kind: 'spec', texts: [SPEC], approvals: [1] },
      {
        kind: 'plan', texts: [PLAN], approvals: planApprover === 'person' ? [1] : [], readyAtNumber: 1
      },
    ])],
  }).board;
}

describe('the documents a job reads', () => {
  test('a builder and a reviewer read both approved heads, whoever approved the plan', () => {
    const readBy = (kind: Job['kind'], planApprover: 'person' | 'pipeline'): string[] => JobTicketDocuments
      .ticketDocumentReadingsOf(boardWithDocuments(planApprover), jobOf(kind), '004')
      .map((reading) => `${reading.document} ${reading.versionNumber}`);
    expect(readBy('build', 'pipeline')).toEqual(['spec 1', 'plan 1']);
    expect(readBy('review', 'pipeline')).toEqual(['spec 1', 'plan 1']);
    expect(readBy('review', 'person')).toEqual(['spec 1', 'plan 1']);
  });

  test('a builder whose Context names plan.md and not spec.md reads the plan alone', () => {
    const version = pipelineVersionFixture();
    version.definition.ticketPhase.route = 'spec-then-plan';
    version.definition.buildPhase.builder.context = [{ kind: 'delivered-file', fileName: 'plan.md' }, { kind: 'constitution' }];
    const { board } = boardWithAppliedVersions([version], {
      tickets:         [ticketFixture({ id: '004', status: 'committed', pipelineVersion: 1 })],
      ticketDocuments: [ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC], approvals: [1] }, { kind: 'plan', texts: [PLAN], approvals: [1] }])],
    });

    expect(JobTicketDocuments.ticketDocumentReadingsOf(board, jobOf('build'), '004').map((reading) => reading.document)).toEqual(['plan']);
    expect(JobTicketDocuments.ticketDocumentReadingsOf(board, jobOf('review'), '004').map((reading) => reading.document)).toEqual(['spec', 'plan']);
  });

  test('another job, and a ticket without documents, read none', () => {
    expect(JobTicketDocuments.ticketDocumentReadingsOf(boardWithDocuments('person'), jobOf('product-owner'), '004')).toEqual([]);
    const { board } = boardFixture({ tickets: [ticketFixture({ id: '004' })] });
    expect(JobTicketDocuments.ticketDocumentReadingsOf(board, jobOf('build'), '004')).toEqual([]);
  });
});

describe('what Customs compares', () => {
  test('V8 reads the approved spec, and V11 the ticket\'s text, its own spec, then the spec and the plan, never the request', () => {
    const board  = boardWithDocuments('person');
    const ticket = board.ticketByReference('004');
    if (ticket === undefined) throw new Error('The fixture has no ticket 004.');
    const text = JobTicketDocuments.ticketTextOfCustoms(board, ticket);
    expect(text.acceptanceText).toBe(SPEC);
    expect(text.ticketBody).toContain('src/Basket.ts');
    expect(text.ticketBody).not.toContain('Empty basket.');
  });
});
