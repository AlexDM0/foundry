/**
 * A ticket's code change, checked against its shape, mapped into Gaia's model and out to the page key for key: each kind of maker, a commit
 * no run made, the files and the diff, a branch git does not hold; and a maker this Gaia does not know does not fit the shape.
 */
import { describe, expect, test }             from 'bun:test';
import type { ForgeTicketCodeChangeDocument } from 'forge-contracts/TicketCodeChangeDocuments';

import { DocumentShapeUtil }               from '../../../lib/json-value/DocumentShapeUtil.ts';
import { TicketCodeChangeDocumentMapUtil } from '../../page-api/TicketCodeChangeDocumentMapUtil.ts';
import { TICKET_CODE_CHANGE_SHAPE }        from '../constants/TicketCodeChangeShapes.ts';
import { TicketCodeChangeMapUtil }         from './TicketCodeChangeMapUtil.ts';

const commitOf = (digit: string): string => digit.repeat(40);

const READ: ForgeTicketCodeChangeDocument = {
  ticketId: '004',
  branch:   'ticket-004',
  target:   'main',
  reading:  {
    verdict:    'read',
    fromCommit: commitOf('0'),
    toCommit:   commitOf('6'),
    commits:    [
      {
        commit: commitOf('1'), subject: 'Add the basket total', authorName: 'Example Builder', madeBy: { kind: 'step', step: 'builder', jobId: 'J1' }
      },
      {
        commit: commitOf('2'), subject: 'Scan the basket', authorName: 'Example Scan', madeBy: { kind: 'hook', hookId: 'hook-2', jobId: 'J2' }
      },
      {
        commit: commitOf('3'), subject: 'Merge main into ticket-004', authorName: 'Example Reviewer', madeBy: { kind: 'bring-up', jobId: 'J3' }
      },
      {
        commit: commitOf('4'), subject: 'Resolve the conflict', authorName: 'Example Reviewer', madeBy: { kind: 'airlock', part: 'agent-change', jobId: 'J4' }
      },
      {
        commit: commitOf('5'), subject: 'Shorten the total', authorName: 'Alex Example', madeBy: { kind: 'person', review: 1, userId: 'USER' }
      },
      {
        commit: commitOf('6'), subject: 'Rename the basket', authorName: 'Alex Example', madeBy: null
      },
    ],
    files:    [{ path: 'basket.ts', linesAdded: 3, linesRemoved: 1 }, { path: 'logo.png', linesAdded: null, linesRemoved: null }],
    diffText: 'diff --git a/basket.ts b/basket.ts\n+export const total = 1;\n',
  },
};

function pageDocumentOf(document: ForgeTicketCodeChangeDocument): unknown {
  const { ticketCodeChangeVersion, ...pageDocument } = TicketCodeChangeDocumentMapUtil.ticketCodeChangeDocumentOf(TicketCodeChangeMapUtil.ticketCodeChangeOf(document));
  expect(ticketCodeChangeVersion).toBe(1);
  return pageDocument;
}

describe('a ticket\'s code change', () => {
  test('with every kind of maker and a commit no run made fits its shape and reaches the page key for key, less the person\'s user id', () => {
    expect(DocumentShapeUtil.invalidKeysOf(READ, TICKET_CODE_CHANGE_SHAPE)).toEqual([]);
    expect(pageDocumentOf(READ)).toEqual(JSON.parse(JSON.stringify(READ).replace(',"userId":"USER"', '')));
  });

  test('of a branch git does not hold fits its shape and reaches the page as forge sent it', () => {
    const noBranch: ForgeTicketCodeChangeDocument = { ...READ, reading: { verdict: 'no-branch' } };
    expect(DocumentShapeUtil.invalidKeysOf(noBranch, TICKET_CODE_CHANGE_SHAPE)).toEqual([]);
    expect(pageDocumentOf(noBranch)).toEqual(noBranch);
  });

  test('a maker or a step this Gaia does not know does not fit the shape', () => {
    const unknownMaker = JSON.parse(JSON.stringify(READ).replace('"kind":"bring-up"', '"kind":"robot"')) as unknown;
    expect(DocumentShapeUtil.invalidKeysOf(unknownMaker, TICKET_CODE_CHANGE_SHAPE)).not.toEqual([]);
    const unknownStep = JSON.parse(JSON.stringify(READ).replace('"step":"builder"', '"step":"tester"')) as unknown;
    expect(DocumentShapeUtil.invalidKeysOf(unknownStep, TICKET_CODE_CHANGE_SHAPE)).not.toEqual([]);
  });
});
