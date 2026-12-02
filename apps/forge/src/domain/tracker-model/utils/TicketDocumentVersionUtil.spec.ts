/**
 * The versions of a ticket document. What matters: the head is the newest version; a version is found by its number; and an approval stands
 * at the head by the text it approved, so text brought back to an approved version reads approved again, while a newer text leaves no
 * approval at the head.
 */
import { describe, expect, test } from 'bun:test';

import type { DocumentApproval, DocumentVersion, EditedDocument } from '../@types/EditedDocument.ts';
import { TicketDocumentVersionUtil }                              from './TicketDocumentVersionUtil.ts';

const {
  approvalAtHeadOf, approvedHeadHashOf, headOf, versionOfNumber
} = TicketDocumentVersionUtil;

/** The model compares versions as strings, so a stand-in names each text. */
function contentHashOf(text: string): string {
  return `version of ${text}`;
}

function versionOf(versionNumber: number, text: string): DocumentVersion {
  return {
    number: versionNumber, contentHash: contentHashOf(text), author: 'person', at: '2026-11-24T10:00:00.000Z'
  };
}

function approvalOf(version: Readonly<DocumentVersion>): DocumentApproval {
  return {
    number: version.number, contentHash: version.contentHash, by: 'person', at: '2026-11-24T11:00:00.000Z'
  };
}

function specWith(versions: DocumentVersion[], approvals: DocumentApproval[] = []): EditedDocument {
  return {
    kind:       'spec',
    fileName:   'spec.md',
    reviewIsOn: true,
    versions,
    approvals,
    session:    {
      messages: [], proposals: [], proposalMode: 'ask-first', nextMessageNumber: 1, nextCommentNumber: 1, nextProposalNumber: 1
    },
  };
}

const FIRST  = versionOf(1, '# Example spec\n');
const SECOND = versionOf(2, '# Example spec\n\nAlex Example opens the basket.\n');

describe('the versions of a ticket document', () => {
  test('a document with no version has no head', () => {
    expect(headOf(specWith([]))).toBeNull();
  });

  test('the head is the newest version, and a version is found by its number', () => {
    const spec = specWith([FIRST, SECOND]);
    expect(headOf(spec)).toEqual(SECOND);
    expect(versionOfNumber(spec, 1)).toEqual(FIRST);
    expect(versionOfNumber(spec, 7)).toBeNull();
  });

  test('an approval of the head\'s text stands at the head', () => {
    const spec = specWith([FIRST, SECOND], [approvalOf(SECOND)]);
    expect(approvalAtHeadOf(spec)).toEqual(approvalOf(SECOND));
    expect(approvedHeadHashOf(spec)).toBe(SECOND.contentHash);
  });

  test('a newer version leaves no approval at the head', () => {
    const spec = specWith([FIRST, SECOND], [approvalOf(FIRST)]);
    expect(approvalAtHeadOf(spec)).toBeNull();
    expect(approvedHeadHashOf(spec)).toBeNull();
  });

  test('text brought back to an approved version reads approved again, by its hash', () => {
    const third = versionOf(3, '# Example spec\n');
    const spec  = specWith([FIRST, SECOND, third], [approvalOf(FIRST)]);
    expect(approvalAtHeadOf(spec)).toEqual(approvalOf(FIRST));
  });
});
