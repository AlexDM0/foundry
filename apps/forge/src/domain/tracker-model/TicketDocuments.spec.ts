/**
 * A ticket's spec and plan moves: queued messages, saves that merge with the agent's newer version or refuse an overlap, proposals and
 * comments that move with the lines, approval of the head only (by the pipeline when review is off), readiness once both are approved, a
 * plan left out of date by a newer spec, no edit after pickup, and a plan the planner makes alone taking its edits as they come.
 */
import { describe, expect, test } from 'bun:test';

import { boardWithAppliedVersions } from '../../testing/AppliedPipelineBoard.ts';
import type { BoardFixture }        from '../../testing/BoardFixtures.ts';
import {
  boardFixture,
  pipelineVersionFixture,
  refusalDetailOf,
  ticketFixture
} from '../../testing/BoardFixtures.ts';
import { switchedDefinitionOf }                          from '../../testing/PipelineRecordsOfDefinition.ts';
import { ticketDocumentsFixture, versionOfTextFixture }  from '../../testing/TicketDocumentFixtures.ts';
import type { CommentAnchor, DocumentMessage, LineEdit } from './@types/ArtifactSession.ts';
import type { TicketDocumentKind }                       from './@types/EditedDocument.ts';
import type { HowThePlanIsMade, PipelineDefinition }     from './@types/Pipeline.ts';
import type { TicketStatus }                             from './@types/Ticket.ts';
import type { TicketRecordReading }                      from './@types/TicketRecord.ts';
import type { Board }                                    from './Board.ts';
import { BoardRefusal }                                  from './BoardRefusal.ts';
import type { DocumentMoveJudges, ProposalSubmission }   from './TicketDocuments.ts';

const SPEC_TEXT = '# Example spec\n\n## Acceptance\n\n1. Alex Example sees the basket.\n';

const SPEC_THEN_PLAN: PipelineDefinition = switchedDefinitionOf({ route: 'spec-then-plan' });

function messageOf(messageId: string, state: DocumentMessage['state']): DocumentMessage {
  return {
    messageId, text: `Example message ${messageId}`, from: 'person', state, queuedAt: '2026-11-24T10:00:00.000Z'
  };
}

/** Draft `004` with its spec at version 1, which its agent called ready, and the messages given. */
function boardWithSpecMessages(messages: DocumentMessage[]): BoardFixture {
  return boardFixture({
    tickets:         [ticketFixture({ id: '004', status: 'draft' })],
    definition:      SPEC_THEN_PLAN,
    ticketDocuments: [ticketDocumentsFixture('004', [{
      kind: 'spec', texts: [SPEC_TEXT], messages, readyAtNumber: 1
    }])],
  });
}

function refusalOf(attempt: () => unknown): unknown {
  try {
    attempt();
  } catch (error) {
    if (error instanceof BoardRefusal) return error.detail;
    throw error;
  }
  throw new Error('the move was not refused');
}

describe('the queries of a ticket\'s documents', () => {
  test('a ticket whose documents are not opened has no document and no standing', () => {
    const { board } = boardFixture({ tickets: [ticketFixture({ id: '005', status: 'draft' })], definition: SPEC_THEN_PLAN });
    expect(board.ticketDocuments().documentOf('005', 'spec')).toBeNull();
    expect(board.ticketDocuments().standingOf('005', 'spec')).toBeNull();
  });

  test('a document is read from the ticket\'s record and its session, one with no version unwritten', () => {
    const { board } = boardWithSpecMessages([]);
    expect(board.ticketDocuments().documentOf('004', 'spec')?.session.readyAtNumber).toBe(1);
    expect(board.ticketDocuments().documentOf('004', 'spec')?.versions).toEqual([{
      number: 1, contentHash: versionOfTextFixture(SPEC_TEXT), author: 'agent', jobId: 'J4', at: '2026-11-24T10:00:00.000Z'
    }]);
    expect(board.ticketDocuments().documentOf('004', 'plan')?.versions).toEqual([]);
    expect(board.ticketDocuments().standingOf('004', 'spec')).toBe('awaiting-review');
    expect(board.ticketDocuments().standingOf('004', 'plan')).toBe('unwritten');
  });

  test('the next message is the oldest one still queued', () => {
    const messages  = [messageOf('M1', 'sent'), messageOf('M2', 'withdrawn'), messageOf('M3', 'queued'), messageOf('M4', 'queued')];
    const { board } = boardWithSpecMessages(messages);
    expect(board.ticketDocuments().nextQueuedMessageOf('004', 'spec')?.messageId).toBe('M3');
  });

  test('no message is next when none is queued, or the ticket\'s documents are not opened', () => {
    const { board } = boardWithSpecMessages([messageOf('M1', 'applied')]);
    expect(board.ticketDocuments().nextQueuedMessageOf('004', 'spec')).toBeNull();
    expect(board.ticketDocuments().nextQueuedMessageOf('005', 'spec')).toBeNull();
  });
});

describe('markMessageSent', () => {
  test('records the delivery and the turn, and marks the session record for the hold to write', () => {
    const { board } = boardWithSpecMessages([messageOf('M1', 'queued'), messageOf('M2', 'queued')]);

    board.ticketDocuments().markMessageSent('004', 'spec', 'M1', 1, 3);

    expect(board.ticketDocuments().documentOf('004', 'spec')?.session.messages[0]).toMatchObject({ state: 'sent', deliveryNumber: 1, agentTurn: 3 });
    expect(board.ticketDocuments().nextQueuedMessageOf('004', 'spec')?.messageId).toBe('M2');
    expect(board.changedArtifactSessionRecords().map((sessionRecord) => sessionRecord.ticketNumber)).toEqual(['004']);
  });

  test('refuses a ticket whose documents are not opened, an unknown message and one no longer queued, and changes nothing', () => {
    const { board } = boardWithSpecMessages([messageOf('M1', 'withdrawn')]);

    expect(refusalOf(() => board.ticketDocuments().markMessageSent('005', 'spec', 'M1', 1, 1))).toEqual({ reason: 'ticket-has-no-documents', ticketId: '005' });
    expect(refusalOf(() => board.ticketDocuments().markMessageSent('004', 'spec', 'M9', 1, 1)))
      .toEqual({
        reason: 'document-unknown-message', ticketId: '004', document: 'spec', messageId: 'M9'
      });
    expect(refusalOf(() => board.ticketDocuments().markMessageSent('004', 'spec', 'M1', 1, 1))).toEqual({
      reason: 'document-message-not-queued', ticketId: '004', document: 'spec', messageId: 'M1', state: 'withdrawn'
    });
    expect(board.changedArtifactSessionRecords()).toEqual([]);
  });
});

const AT = '2026-11-24T11:00:00.000Z';

const NUMBERED_SPEC = '# Example spec\n\n## Outcome\n\nAlex Example sees the basket.\n\n## Acceptance\n\nA1. The basket shows two items.\n';

const PLAN_TEXT = '# Example plan\n\n## Files\n\nWork belongs in: apps/web/src/Basket.ts\n';

interface RouteBoardOptions {
  status?:    TicketStatus;
  /** Absent, each document's review is on. */
  approvals?: { spec?: boolean; plan?: boolean };
}

/** An empty record of `004`, as filing starts it: the Board writes each version and sign-off to it. */
const EMPTY_RECORD: TicketRecordReading = { verdict: 'read', record: { formatVersion: 1, ticketNumber: '004', entries: [] } };

/** A forge in the spec-then-plan route with draft `004`, its Report and Wanted written, and its documents not opened yet. */
function routeBoard(options: RouteBoardOptions = {}): BoardFixture {
  const definition = switchedDefinitionOf({
    route:            'spec-then-plan',
    specApprovalIsOn: options.approvals?.spec ?? true,
    planApprovalIsOn: options.approvals?.plan ?? true,
  });
  const ticket = ticketFixture({ id: '004', status: options.status ?? 'draft' });
  ticket.request = '## Report\n\nThe basket is empty.\n\n## Wanted\n\nThe basket shows its items.\n';
  return boardFixture({ tickets: [ticket], definition, ticketRecordReadings: new Map([['004', EMPTY_RECORD]]) });
}

/** The body judge a caller injects: a numbered Acceptance item, as `A1.`, closes the only gap the documents read. */
function judgesWith(): DocumentMoveJudges {
  return {
    bodyGapsOf:       (body) => (/^A\d+\./mu.test(body) ? [] : ['acceptance-unnumbered']),
    conflictNoticeOf: (proposal) => `Example notice: ${proposal.proposalId} conflicted.`,
    versionOfText:    (text) => ({ contentHash: versionOfTextFixture(text), content: new TextEncoder().encode(text) }),
  };
}

/** User's approval of the document's head: its agent calls it ready, then User signs off every open file at its approval. */
function approveByUser(board: Board, document: TicketDocumentKind): ReturnType<Board['signOffAtApproval']> {
  board.ticketDocuments().markReady('004', document, judgesWith(), AT);
  return board.signOffAtApproval('004', 'every-open-file', judgesWith().bodyGapsOf, AT);
}

function textOfHead(board: Board, document: TicketDocumentKind): string | null {
  const head = board.ticketDocuments().documentOf('004', document)?.versions.at(-1);
  return head === undefined ? null : board.ticketDocuments().versionTextOf('004', document, head.number);
}

/** The spec written by the agent at version 1 and approved by User, so the plan may be written. */
function boardWithApprovedSpec(options: RouteBoardOptions = {}): BoardFixture {
  const fixture = routeBoard(options);
  const documents = fixture.board.ticketDocuments();
  documents.open('004', AT);
  documents.propose('004', 'spec', 'J4', {
    baseNumber: null,
    edits:      [{
      fromLine: 1, toLine: 0, originalLines: [], replacementLines: NUMBERED_SPEC.split('\n')
    }],
    summary: 'First spec'
  }, judgesWith(), AT);
  if (options.approvals?.spec === false) documents.markReady('004', 'spec', judgesWith(), AT);
  else approveByUser(fixture.board, 'spec');
  return fixture;
}

/** The plan agent's first write, made for spec version `forSpecNumber`. */
function planFirstWrite(forSpecNumber: number): ProposalSubmission {
  return {
    baseNumber: null,
    edits:      [{
      fromLine: 1, toLine: 0, originalLines: [], replacementLines: PLAN_TEXT.split('\n')
    }],
    summary: 'Plan',
    forSpecNumber
  };
}

function planLineEdit(workFile: string): LineEdit {
  return {
    fromLine: 5, toLine: 5, originalLines: ['Work belongs in: apps/web/src/Basket.ts'], replacementLines: [`Work belongs in: ${workFile}`]
  };
}

describe('saves', () => {
  test('a save makes a version, and a text equal to the head makes none', () => {
    const { board } = routeBoard();
    const first = board.ticketDocuments().save('004', 'spec', null, NUMBERED_SPEC, judgesWith(), AT);
    expect(first).toMatchObject({ changed: true, versionNumber: 1 });
    expect(first.logged.map((record) => record.kind)).toEqual(['ticket-documents-opened', 'ticket-document-versioned']);
    const again = board.ticketDocuments().save('004', 'spec', 1, NUMBERED_SPEC, judgesWith(), AT);
    expect(again).toEqual({ changed: false, versionNumber: 1, logged: [] });
    expect(textOfHead(board, 'spec')).toBe(NUMBERED_SPEC);
  });

  test('a save on an older version merges with an agent\'s newer version where the two changed other lines', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo\nthree\nfour', judgesWith(), AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 1,
      edits:      [{
        fromLine: 4, toLine: 4, originalLines: ['four'], replacementLines: ['FOUR']
      }],
      summary: 'Agent edit'
    }, judgesWith(), AT);
    documents.setProposalMode('004', 'spec', 'auto-apply', AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 1,
      edits:      [{
        fromLine: 4, toLine: 4, originalLines: ['four'], replacementLines: ['FOUR']
      }],
      summary: 'Agent edit'
    }, judgesWith(), AT);
    expect(textOfHead(board, 'spec')).toBe('one\ntwo\nthree\nFOUR');

    documents.save('004', 'spec', 1, 'ONE\ntwo\nthree\nfour', judgesWith(), AT);

    expect(textOfHead(board, 'spec')).toBe('ONE\ntwo\nthree\nFOUR');
  });

  test('where User\'s save overlaps an agent\'s version, User\'s text wins, the agent\'s edit is conflicted and the agent is told', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo', judgesWith(), AT);
    documents.setProposalMode('004', 'spec', 'auto-apply', AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 1,
      edits:      [{
        fromLine: 2, toLine: 2, originalLines: ['two'], replacementLines: ['agent two']
      }],
      summary: 'Agent edit'
    }, judgesWith(), AT);

    documents.save('004', 'spec', 1, 'one\nUser two', judgesWith(), AT);

    expect(textOfHead(board, 'spec')).toBe('one\nUser two');
    const spec = documents.documentOf('004', 'spec');
    expect(spec?.session.proposals.at(-1)).toMatchObject({ state: 'conflicted', jobId: 'J4', baseNumber: 1 });
    expect(spec?.session.messages.at(-1)).toMatchObject({ from: 'board', state: 'queued', text: `Example notice: ${spec?.session.proposals.at(-1)?.proposalId} conflicted.` });
  });

  test('two saves of User that overlap are refused as a merge conflict, and nothing changes', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo', judgesWith(), AT);
    documents.save('004', 'spec', 1, 'one\nfirst tab', judgesWith(), AT);
    expect(refusalDetailOf(() => documents.save('004', 'spec', 1, 'one\nsecond tab', judgesWith(), AT))).toEqual({
      reason: 'document-merge-conflict', ticketId: '004', document: 'spec', baseNumber: 1, headNumber: 2
    });
  });

  test('a save whose overlap is only with the agent\'s edit is merged, though another save of User came since on other lines', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo\nthree\nfour', judgesWith(), AT);
    documents.save('004', 'spec', 1, 'one\ntwo\nthree\nfour by the other tab', judgesWith(), AT);
    documents.setProposalMode('004', 'spec', 'auto-apply', AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 2,
      edits:      [{
        fromLine: 2, toLine: 2, originalLines: ['two'], replacementLines: ['agent two']
      }],
      summary: 'Agent edit'
    }, judgesWith(), AT);

    documents.save('004', 'spec', 1, 'one\nUser two\nthree\nfour', judgesWith(), AT);

    expect(textOfHead(board, 'spec')).toBe('one\nUser two\nthree\nfour by the other tab');
    expect(documents.documentOf('004', 'spec')?.session.proposals.at(-1)).toMatchObject({ state: 'conflicted', jobId: 'J4' });
  });

  test('a save is refused as a merge conflict where it overlaps the other save of User, also with an agent\'s edit between them', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo\nthree\nfour', judgesWith(), AT);
    documents.save('004', 'spec', 1, 'one\nother tab two\nthree\nfour', judgesWith(), AT);
    documents.setProposalMode('004', 'spec', 'auto-apply', AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 2,
      edits:      [{
        fromLine: 4, toLine: 4, originalLines: ['four'], replacementLines: ['agent four']
      }],
      summary: 'Agent edit'
    }, judgesWith(), AT);

    expect(refusalDetailOf(() => documents.save('004', 'spec', 1, 'one\nUser two\nthree\nfour', judgesWith(), AT))).toEqual({
      reason: 'document-merge-conflict', ticketId: '004', document: 'spec', baseNumber: 1, headNumber: 3
    });
  });

  test('a save names a version the document has, and stays under the character limit', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one', judgesWith(), AT);
    expect(refusalDetailOf(() => documents.save('004', 'spec', null, 'two', judgesWith(), AT))).toMatchObject({ reason: 'document-version-moved', version: null, headNumber: 1 });
    expect(refusalDetailOf(() => documents.save('004', 'spec', 1, 'x'.repeat(200_001), judgesWith(), AT))).toMatchObject({ reason: 'document-too-long', characterCount: 200_001 });
  });

  test('a ticket outside the route has no documents to save, and a plan waits for an approved spec', () => {
    const { board } = boardFixture({ tickets: [ticketFixture({ id: '004', status: 'draft' })] });
    expect(refusalDetailOf(() => board.ticketDocuments().save('004', 'spec', null, 'one', judgesWith(), AT))).toEqual({ reason: 'ticket-has-no-documents', ticketId: '004' });
    const route = routeBoard();
    const planSave = (): unknown => route.board.ticketDocuments().save('004', 'plan', null, PLAN_TEXT, judgesWith(), AT);
    expect(refusalDetailOf(planSave)).toEqual({ reason: 'plan-before-approved-spec', ticketId: '004' });
  });
});

describe('proposals', () => {
  test('the first write applies at once though the agent asks first, as the agent\'s version', () => {
    const { board } = routeBoard();
    board.ticketDocuments().open('004', AT);
    const proposed = board.ticketDocuments().propose('004', 'spec', 'J4', {
      baseNumber: null,
      edits:      [{
        fromLine: 1, toLine: 0, originalLines: [], replacementLines: ['first']
      }],
      summary: 'First'
    }, judgesWith(), AT);
    expect(proposed.proposal).toMatchObject({ proposalId: 'P1', state: 'applied', appliedNumber: 1 });
    expect(board.ticketDocuments().documentOf('004', 'spec')?.versions[0]).toMatchObject({ author: 'agent', jobId: 'J4' });
  });

  test('a proposal made on an older version lands on User\'s newer text when its lines still stand', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo\nthree', judgesWith(), AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 1,
      edits:      [{
        fromLine: 3, toLine: 3, originalLines: ['three'], replacementLines: ['agent three']
      }],
      summary: 'Edit'
    }, judgesWith(), AT);
    documents.save('004', 'spec', 1, 'zero\none\ntwo\nthree', judgesWith(), AT);

    documents.applyProposal('004', 'spec', 'P1', null, judgesWith(), AT);

    expect(textOfHead(board, 'spec')).toBe('zero\none\ntwo\nagent three');
    expect(documents.documentOf('004', 'spec')?.session.proposals[0]).toMatchObject({ state: 'applied', appliedNumber: 3 });
  });

  test('a proposal whose lines User changed meanwhile is conflicted, and a board message tells the agent', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo', judgesWith(), AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 1,
      edits:      [{
        fromLine: 2, toLine: 2, originalLines: ['two'], replacementLines: ['agent two']
      }],
      summary: 'Edit'
    }, judgesWith(), AT);
    documents.save('004', 'spec', 1, 'one\nUser two', judgesWith(), AT);

    documents.applyProposal('004', 'spec', 'P1', null, judgesWith(), AT);

    expect(textOfHead(board, 'spec')).toBe('one\nUser two');
    expect(documents.documentOf('004', 'spec')?.session.proposals[0]?.state).toBe('conflicted');
    expect(documents.nextQueuedMessageOf('004', 'spec')).toMatchObject({ from: 'board', text: 'Example notice: P1 conflicted.' });
  });

  test('Edit first applies User\'s lines in the agent\'s place, as User\'s version, and settles the message it answers', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo', judgesWith(), AT);
    const anchor: CommentAnchor = {
      view: 'code', versionNumber: 1, lines: { from: 2, to: 2 }, sectionPath: [], surroundingLines: { from: 1, to: 2 }
    };
    documents.comment('004', 'spec', anchor, 'Say more', AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: 1,
      edits:      [{
        fromLine: 2, toLine: 2, originalLines: ['two'], replacementLines: ['agent two']
      }],
      summary:          'Edit',
      answersMessageId: 'M1'
    }, judgesWith(), AT);

    documents.applyProposal('004', 'spec', 'P1', [['User two', 'and more']], judgesWith(), AT);

    expect(textOfHead(board, 'spec')).toBe('one\nUser two\nand more');
    expect(documents.documentOf('004', 'spec')?.versions.at(-1)?.author).toBe('person');
    expect(documents.documentOf('004', 'spec')?.session.messages[0]).toMatchObject({ state: 'applied', placement: { from: 2, to: 3 } });
    expect(refusalDetailOf(() => documents.discardProposal('004', 'spec', 'P1', AT))).toMatchObject({ reason: 'document-proposal-not-open', state: 'applied' });
  });
});

describe('messages', () => {
  test('messages queue in order, and only a queued one is withdrawn', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.comment('004', 'spec', null, 'First', AT);
    documents.comment('004', 'spec', null, 'Second', AT);
    documents.markMessageSent('004', 'spec', 'M1', 1, 1);

    expect(documents.withdrawComment('004', 'spec', 'M2')).toEqual({ changed: true, logged: [] });
    expect(documents.nextQueuedMessageOf('004', 'spec')).toBeNull();
    expect(refusalDetailOf(() => documents.withdrawComment('004', 'spec', 'M1'))).toMatchObject({ reason: 'document-message-not-queued', state: 'sent' });
    expect(refusalDetailOf(() => documents.withdrawComment('004', 'spec', 'M9'))).toMatchObject({ reason: 'document-unknown-message' });
  });

  test('a comment\'s placement moves with a replace hunk and is orphaned when its lines are deleted, its quote kept', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo\nthree\nfour', judgesWith(), AT);
    const anchorOn = (line: number, quote: string): CommentAnchor => ({
      view: 'preview', versionNumber: 1, lines: { from: line, to: line }, sectionPath: ['Outcome'], quote, surroundingLines: { from: 1, to: 4 }
    });
    documents.comment('004', 'spec', anchorOn(2, 'two'), 'On two', AT);
    documents.comment('004', 'spec', anchorOn(4, 'four'), 'On four', AT);

    documents.save('004', 'spec', 1, 'zero\none\ntwo and more\nthree', judgesWith(), AT);

    const [onTwo, onFour] = documents.documentOf('004', 'spec')?.session.messages ?? [];
    expect(onTwo).toMatchObject({ commentNumber: 1, placement: { from: 3, to: 3 } });
    expect(onFour).toMatchObject({ commentNumber: 2, orphaned: true, anchor: { quote: 'four' } });
    expect(onFour?.placement).toBeUndefined();
  });

  test('a comment whose lines the version it names does not hold is refused, and nothing is queued', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, 'one\ntwo\nthree', judgesWith(), AT);
    const anchorOn = (from: number, to: number): CommentAnchor => ({
      view: 'code', versionNumber: 1, lines: { from, to }, sectionPath: [], surroundingLines: { from: 1, to: 3 }
    });

    for (const [from, to] of [[40, 45], [1, 2_000_000_000], [3, 4]] as const) {
      expect(refusalDetailOf(() => documents.comment('004', 'spec', anchorOn(from, to), 'Past the end', AT))).toEqual({
        reason: 'document-version-moved', ticketId: '004', document: 'spec', version: 1, headNumber: 1
      });
    }
    expect(documents.comment('004', 'spec', anchorOn(3, 3), 'On three', AT).message.placement).toEqual({ from: 3, to: 3 });
    expect(documents.documentOf('004', 'spec')?.session.messages).toHaveLength(1);
  });

  test('edits and comments are refused once an agent picked the ticket up', () => {
    const fixture = boardWithApprovedSpec();
    const [ticket] = fixture.tickets;
    if (ticket !== undefined) ticket.frontmatter.status = 'in-progress';
    const documents = fixture.board.ticketDocuments();
    const notEditable = {
      reason: 'document-not-editable', ticketId: '004', document: 'spec', status: 'in-progress'
    } as const;
    expect(refusalDetailOf(() => documents.save('004', 'spec', 1, 'changed', judgesWith(), AT))).toEqual(notEditable);
    expect(refusalDetailOf(() => documents.comment('004', 'spec', null, 'Late', AT))).toEqual(notEditable);
  });
});

describe('approvals', () => {
  test('User approves only the head, by its sign-off at the approval, and only while the review is on', () => {
    const { board } = routeBoard();
    const documents = board.ticketDocuments();
    documents.save('004', 'spec', null, NUMBERED_SPEC, judgesWith(), AT);
    documents.save('004', 'spec', 1, `${NUMBERED_SPEC}\nMore.\n`, judgesWith(), AT);
    documents.markReady('004', 'spec', judgesWith(), AT);
    const firstVersion = { subject: { kind: 'artifact', fileName: 'spec.md' }, version: versionOfTextFixture(NUMBERED_SPEC) } as const;
    const signOffOfTheFirstVersion = (): unknown => board.signOffAtApproval('004', [firstVersion], judgesWith().bodyGapsOf, AT);
    expect(refusalDetailOf(signOffOfTheFirstVersion)).toMatchObject({ reason: 'sign-off-of-an-older-version', currentVersion: versionOfTextFixture(`${NUMBERED_SPEC}\nMore.\n`) });
    expect(documents.standingOf('004', 'spec')).not.toBe('approved');
    const reviewOff = boardWithApprovedSpec({ approvals: { spec: false } });
    const signOffWithReviewOff = (): unknown => reviewOff.board.signOffAtApproval('004', 'every-open-file', judgesWith().bodyGapsOf, AT);
    expect(refusalDetailOf(signOffWithReviewOff)).toEqual({ reason: 'no-approval-waits', ticketId: '004' });
    expect(reviewOff.board.ticketDocuments().documentOf('004', 'spec')?.approvals).toEqual([{
      number: 1, contentHash: versionOfTextFixture(NUMBERED_SPEC), by: 'pipeline', at: AT
    }]);
    expect(refusalDetailOf(() => reviewOff.board.ticketDocuments().save('004', 'spec', 1, 'changed', judgesWith(), AT))).toMatchObject({ reason: 'document-not-editable' });
  });

  test('a spec whose head holds no numbered Acceptance item is not approved', () => {
    const { board } = routeBoard();
    board.ticketDocuments().save('004', 'spec', null, '# Example spec\n\n## Acceptance\n\n1. Not an item.\n', judgesWith(), AT);
    expect(refusalDetailOf(() => approveByUser(board, 'spec'))).toEqual({ reason: 'spec-acceptance-unnumbered', ticketId: '004' });
    expect(board.ticketDocuments().standingOf('004', 'spec')).not.toBe('approved');
  });

  test('User\'s approval that leaves both documents approved readies the draft in the same write', () => {
    const { board } = boardWithApprovedSpec();
    board.ticketDocuments().save('004', 'plan', null, PLAN_TEXT, judgesWith(), AT);

    const approved = approveByUser(board, 'plan');

    expect(approved.logged.map((record) => record.kind)).toEqual(['sign-off', 'ticket-document-approved', 'ticket-committed']);
    expect(board.ticketByReference('004')?.frontmatter.status).toBe('committed');
    expect(board.ticketDocuments().documentOf('004', 'plan')?.approvals[0]).toMatchObject({ by: 'person', number: 1 });
  });

  test('the pipeline\'s approval at the agent\'s ready readies the draft too, with the review off', () => {
    const { board } = boardWithApprovedSpec({ approvals: { spec: false, plan: false } });
    const documents = board.ticketDocuments();
    documents.propose('004', 'plan', 'J5', {
      baseNumber: null,
      edits:      [{
        fromLine: 1, toLine: 0, originalLines: [], replacementLines: [PLAN_TEXT]
      }],
      summary: 'Plan'
    }, judgesWith(), AT);

    const ready = documents.markReady('004', 'plan', judgesWith(), AT);

    expect(ready.logged.map((record) => record.kind)).toEqual(['ticket-document-approved', 'ticket-committed']);
    expect(documents.documentOf('004', 'plan')?.approvals[0]).toMatchObject({ by: 'pipeline', number: 1 });
  });

  test('with the review off the agent\'s later proposal applies as it arrives, though the document asks first', () => {
    const { board } = boardWithApprovedSpec({ approvals: { spec: false, plan: false } });
    const documents = board.ticketDocuments();
    documents.propose('004', 'plan', 'J5', planFirstWrite(1), judgesWith(), AT);

    const update = documents.propose('004', 'plan', 'J5', {
      baseNumber: 1, edits: [planLineEdit('apps/web/src/Total.ts')], summary: 'Update', forSpecNumber: 1
    }, judgesWith(), AT);

    expect(update.proposal.state).toBe('applied');
    expect(textOfHead(board, 'plan')).toContain('apps/web/src/Total.ts');
  });

  test('a later version that turns the plan review off leaves a ticket filed before it under review: its open proposal waits for User', () => {
    const fixture = boardWithApprovedSpec({ approvals: { spec: false } });
    const documents = fixture.board.ticketDocuments();
    documents.propose('004', 'plan', 'J5', planFirstWrite(1), judgesWith(), AT);
    documents.propose('004', 'plan', 'J5', {
      baseNumber: 1, edits: [planLineEdit('apps/web/src/Total.ts')], summary: 'Update', forSpecNumber: 1
    }, judgesWith(), AT);
    fixture.board.setApproval('plan', false, AT);

    const ready = documents.markReady('004', 'plan', judgesWith(), AT);

    expect(fixture.board.appliedPipelineVersion()?.versionNumber).toBe(2);
    expect(documents.documentOf('004', 'plan')?.session.proposals.map((proposal) => proposal.state)).toEqual(['applied', 'proposed']);
    expect(documents.documentOf('004', 'plan')?.approvals).toEqual([]);
    expect(ready.logged.map((record) => record.kind)).not.toContain('ticket-committed');
  });

  test('a spec signed off is past its step: a later save of it is refused and the plan stays approved', () => {
    const { board } = boardWithApprovedSpec();
    const documents = board.ticketDocuments();
    documents.save('004', 'plan', null, PLAN_TEXT, judgesWith(), AT);
    approveByUser(board, 'plan');

    expect(refusalDetailOf(() => documents.save('004', 'spec', 1, `${NUMBERED_SPEC}A2. The total shows.\n`, judgesWith(), AT))).toEqual({
      reason: 'artifact-not-at-its-step', ticketId: '004', fileName: 'spec.md', standing: 'past-its-step'
    });
    expect(documents.standingOf('004', 'plan')).toBe('approved');
  });

  test('each version and sign-off is queued for the ticket\'s record, at its file\'s row and approval', () => {
    const { board } = boardWithApprovedSpec();

    const [queued] = board.queuedArtifactWrites().tickets;

    expect(queued?.versions.map((version) => [version.fileName, version.version])).toEqual([['spec.md', versionOfTextFixture(NUMBERED_SPEC)]]);
    expect(queued?.entries.map((entry) => entry.entry)).toEqual(['artifact-version', 'sign-off']);
    expect(queued?.entries[1]).toMatchObject({ subject: { kind: 'artifact', fileName: 'spec.md' }, approvalRowId: 'approve-the-spec', userId: 'USER' });
  });
});

describe('how the plan is made', () => {
  /** Draft `004` on the spec-then-plan route of a version whose planner works as given, its spec approved and its plan's first write in. */
  function boardWhereThePlanIsMade(howThePlanIsMade: HowThePlanIsMade): Board {
    const version = pipelineVersionFixture();
    version.definition.ticketPhase.route = 'spec-then-plan';
    version.definition.ticketPhase.plan.howThePlanIsMade = howThePlanIsMade;
    const ticket = ticketFixture({ id: '004', status: 'draft', pipelineVersion: 1 });
    ticket.request = '## Report\n\nThe basket is empty.\n\n## Wanted\n\nThe basket shows its items.\n';
    const { board } = boardWithAppliedVersions([version], { tickets: [ticket], ticketRecordReadings: new Map([['004', EMPTY_RECORD]]) });
    const documents = board.ticketDocuments();
    documents.open('004', AT);
    documents.save('004', 'spec', null, NUMBERED_SPEC, judgesWith(), AT);
    approveByUser(board, 'spec');
    documents.propose('004', 'plan', 'J5', planFirstWrite(1), judgesWith(), AT);
    return board;
  }

  const planEdit: ProposalSubmission = { baseNumber: 1, edits: [planLineEdit('apps/web/src/Total.ts')], summary: 'Plan edit' };

  test('a plan the planner makes alone takes each edit of the planner as it comes, as nobody waits to Apply it', () => {
    const board = boardWhereThePlanIsMade('the-planner-works-alone');

    board.ticketDocuments().propose('004', 'plan', 'J5', planEdit, judgesWith(), AT);

    expect(textOfHead(board, 'plan')).toContain('Work belongs in: apps/web/src/Total.ts');
  });

  test('a plan made in a conversation with User keeps an edit of the planner for User\'s Apply', () => {
    const board = boardWhereThePlanIsMade('in-a-conversation-with-you');

    board.ticketDocuments().propose('004', 'plan', 'J5', planEdit, judgesWith(), AT);

    expect(textOfHead(board, 'plan')).toBe(PLAN_TEXT);
  });
});
