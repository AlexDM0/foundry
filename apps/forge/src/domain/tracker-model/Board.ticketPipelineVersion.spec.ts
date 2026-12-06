/**
 * A ticket runs its Ticket phase under the version it was filed under: its route and its switches stay when a later version changes them,
 * while a ticket filed under the later version reads the later one. Its review switch and its gate run's stamp are its own version's too,
 * and a ticket the board does not hold reads the applied version.
 */
import { describe, expect, test } from 'bun:test';

import { boardWithAppliedVersions }                               from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import { emptyRecordReadingsOf, versionOfTextFixture }            from '../../testing/TicketDocumentFixtures.ts';
import type { PipelineVersionRecord }                             from './@types/Pipeline.ts';
import type { Ticket }                                            from './@types/Ticket.ts';
import type { DocumentMoveJudges }                                from './TicketDocuments.ts';
import { AppliedPipelineUtil }                                    from './utils/AppliedPipelineUtil.ts';
import { PipelineDefinitionUtil }                                 from './utils/PipelineDefinitionUtil.ts';

const AT = '2026-12-02T10:00:00.000Z';

const JUDGES: DocumentMoveJudges = {
  bodyGapsOf:       () => [],
  conflictNoticeOf: () => 'Example notice.',
  versionOfText:    (text) => ({ contentHash: versionOfTextFixture(text), content: new TextEncoder().encode(text) }),
};

/** Version 1 writes a spec and a plan and reviews each ticket; version 2 writes one ticket and commits it unreviewed. */
function versionsWithChangedRoute(): PipelineVersionRecord[] {
  const first = pipelineVersionFixture();
  first.definition.ticketPhase.route = 'spec-then-plan';
  first.definition.ticketPhase.ticketApproval.enabled = true;
  const second = pipelineVersionFixture({ versionNumber: 2 });
  second.definition.ticketPhase.route = 'single-ticket';
  second.definition.ticketPhase.ticketApproval.enabled = false;
  return [first, second];
}

function draftFiledUnder(id: string, pipelineVersion: number): Ticket {
  const ticket = ticketFixture({ id, status: 'draft', pipelineVersion });
  ticket.request = '## Report\n\nThe basket is empty.\n\n## Wanted\n\nThe basket shows its items.\n';
  return ticket;
}

function boardWithDraftsOfBothVersions() {
  return boardWithAppliedVersions(versionsWithChangedRoute(), {
    tickets:              [draftFiledUnder('001', 1), draftFiledUnder('002', 2)],
    ticketRecordReadings: emptyRecordReadingsOf('001', '002'),
  }).board;
}

describe('a ticket\'s own pipeline version', () => {
  test('a draft filed under version 1 keeps its route and its ticket review after version 2 changes both', () => {
    const board = boardWithDraftsOfBothVersions();

    expect(AppliedPipelineUtil.ticketWritingRouteOf(board.appliedPipeline())).toBe('one-ticket');
    expect(AppliedPipelineUtil.ticketWritingRouteOf(board.pipelineOfTicket('001'))).toBe('spec-then-plan');
    expect(AppliedPipelineUtil.ticketWritingRouteOf(board.pipelineOfTicket('002'))).toBe('one-ticket');

    const submitted = board.submitDraftTickets(['001', '002'], () => [], AT);
    expect(submitted.tickets.map(({ frontmatter }) => [frontmatter.id, frontmatter.status])).toEqual([['002', 'committed'], ['001', 'ready-for-review']]);
  });

  test('User\'s first save opens the documents of a draft of version 1, and is refused on a draft of version 2', () => {
    const board = boardWithDraftsOfBothVersions();

    expect(board.ticketDocuments().save('001', 'spec', null, '# Example spec\n', JUDGES, AT).changed).toBe(true);
    expect(refusalDetailOf(() => board.ticketDocuments().save('002', 'spec', null, '# Example spec\n', JUDGES, AT)))
      .toEqual({ reason: 'ticket-has-no-documents', ticketId: '002' });
  });
});

/** Version 1 reviews each build and places a gate in its Review gates; version 2 reviews none and places no Review gate. */
function versionsWithReviewTurnedOff(): [PipelineVersionRecord, PipelineVersionRecord] {
  const first = pipelineVersionFixture();
  first.definition.reviewPhase.enabled = true;
  const second = pipelineVersionFixture({ versionNumber: 2 });
  second.definition.reviewPhase.reviewGates.placedGateIds = [];
  return [first, second];
}

function boardWithCommittedTicketsOfBothVersions() {
  return boardWithAppliedVersions(versionsWithReviewTurnedOff(), {
    tickets:              [ticketFixture({ id: '001', status: 'committed', pipelineVersion: 1 }), ticketFixture({ id: '002', status: 'committed', pipelineVersion: 2 })],
    ticketRecordReadings: emptyRecordReadingsOf('001', '002'),
  }).board;
}

describe('a ticket\'s review and gate stamp by its own version', () => {
  test('a ticket of version 1 goes on to a review after version 2 turns the review phase off, and one of version 2 does not', () => {
    const board = boardWithCommittedTicketsOfBothVersions();

    expect([board.reviewIsSetFor('001'), board.reviewIsSetFor('002')]).toEqual([true, false]);
  });

  test('a ticket the board does not hold reads the applied version, and asking about it throws nothing', () => {
    const first = pipelineVersionFixture();
    const second = pipelineVersionFixture({ versionNumber: 2 });
    second.definition.reviewPhase.enabled = true;
    const { board } = boardWithAppliedVersions([first, second], {
      tickets:              [ticketFixture({ id: '001', status: 'committed', pipelineVersion: 1 })],
      ticketRecordReadings: emptyRecordReadingsOf('001'),
    });

    expect([board.reviewIsSetFor('001'), board.reviewIsSetFor('099')]).toEqual([false, true]);
  });

  test('a gate run of the review phase is stamped with the hash of the ticket\'s own version', () => {
    const [first, second] = versionsWithReviewTurnedOff();
    const firstStamp = PipelineDefinitionUtil.gateRunStampOf(first.definition, 'review');
    const secondStamp = PipelineDefinitionUtil.gateRunStampOf(second.definition, 'review');
    const board = boardWithCommittedTicketsOfBothVersions();

    expect(firstStamp).not.toEqual(secondStamp);
    expect([board.gateRunStampOf('001', 'review'), board.gateRunStampOf('002', 'review')]).toEqual([firstStamp, secondStamp]);
  });
});
