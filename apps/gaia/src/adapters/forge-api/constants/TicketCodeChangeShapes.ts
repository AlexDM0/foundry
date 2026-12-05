/**
 * The shape Gaia checks a forge's code change of a ticket (`GET /api/v1/tickets/{ticketId}/code-change`) with, typed against the forge's
 * contract, so a key the contract adds or drops is a compile error here.
 */
import type {
  CommitMakerDocument,
  ForgeTicketCodeChangeDocument,
  TicketCodeChangeReadingDocument,
  TicketCodeCommitDocument
} from 'forge-contracts/TicketCodeChangeDocuments';

import type { FieldRule, ShapeOf }                                      from '../../../lib/json-value/DocumentShapeUtil.ts';
import { TicketCodeChangeMapUtil, type TicketCodeChangeVocabularyName } from '../utils/TicketCodeChangeMapUtil.ts';

function vocabularyRule(name: TicketCodeChangeVocabularyName): FieldRule {
  return { oneOf: TicketCodeChangeMapUtil.forgeValuesOf(name) };
}

type MakerOf<Kind extends CommitMakerDocument['kind']> = Extract<CommitMakerDocument, { kind: Kind }>;

const COMMIT_MAKER_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['step'] }, step: vocabularyRule('codeChangingStep'), jobId: 'text' } as const satisfies ShapeOf<MakerOf<'step'>>,
    { kind: { oneOf: ['hook'] }, hookId: 'text', jobId: 'text' } as const satisfies ShapeOf<MakerOf<'hook'>>,
    { kind: { oneOf: ['bring-up'] }, jobId: 'text' } as const satisfies ShapeOf<MakerOf<'bring-up'>>,
    { kind: { oneOf: ['airlock'] }, part: vocabularyRule('airlockMergePart'), jobId: 'text' } as const satisfies ShapeOf<MakerOf<'airlock'>>,
    { kind: { oneOf: ['person'] }, review: { nullable: 'whole-number' }, userId: 'passed-over' } as const satisfies ShapeOf<MakerOf<'person'>>,
  ],
};

const COMMIT_SHAPE = {
  commit: 'text', subject: 'text', authorName: 'text', madeBy: { nullable: COMMIT_MAKER_RULE }
} as const satisfies ShapeOf<TicketCodeCommitDocument>;

const FILE_CHANGE_SHAPE = { path: 'text', linesAdded: { nullable: 'whole-number' }, linesRemoved: { nullable: 'whole-number' } } as const;

type ReadingOf<Verdict extends TicketCodeChangeReadingDocument['verdict']> = Extract<TicketCodeChangeReadingDocument, { verdict: Verdict }>;

/** `GET /api/v1/tickets/{ticketId}/code-change`. */
export const TICKET_CODE_CHANGE_SHAPE = {
  ticketId: 'text',
  branch:   'text',
  target:   'text',
  reading:  {
    anyShapeOf: [
      {
        verdict:    { oneOf: ['read'] },
        fromCommit: 'text',
        toCommit:   'text',
        commits:    { listOf: COMMIT_SHAPE },
        files:      { listOf: FILE_CHANGE_SHAPE },
        diffText:   'text',
      } as const satisfies ShapeOf<ReadingOf<'read'>>,
      { verdict: { oneOf: ['no-branch'] } } as const satisfies ShapeOf<ReadingOf<'no-branch'>>,
      { verdict: { oneOf: ['unreadable'] } } as const satisfies ShapeOf<ReadingOf<'unreadable'>>,
    ],
  },
} as const satisfies ShapeOf<ForgeTicketCodeChangeDocument>;
