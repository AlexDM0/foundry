/**
 * A document's approvals read from the ticket's record. What matters: a person's sign-off of the document approves it only once every other
 * file its approval must sign off is signed off at its current version, at the entry that completes the approval; with only the document
 * in the list, its sign-off approves it at once, and so does User's move by hand past the approval, whatever else the list names.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketRecord, TicketRecordEntry } from '../@types/TicketRecord.ts';
import { EditedDocumentUtil }                   from './EditedDocumentUtil.ts';
import { PipelineDefinitionUtil }               from './PipelineDefinitionUtil.ts';

const AT = '2026-12-05T10:00:00+01:00';
const SPEC_VERSION = '1'.repeat(64);
const NOTES_VERSION = '2'.repeat(64);

function versionOf(fileName: string, version: string): TicketRecordEntry {
  return {
    entry: 'artifact-version', fileName, version, byteCount: 1, at: AT, deliveredBy: { kind: 'person', rowId: 'spec', userId: 'USER' }
  };
}

function signOffOf(fileName: string, version: string): TicketRecordEntry {
  return {
    entry: 'sign-off', subject: { kind: 'artifact', fileName }, version, userId: 'USER', approvalRowId: 'approve-the-spec', at: AT
  };
}

function movedPastOf(fileName: string, version: string): TicketRecordEntry {
  return {
    entry: 'approval-moved-past', approvalRowId: 'approve-the-spec', fileName, version, reason: 'Read in the meeting', userId: 'USER', at: AT
  };
}

function specApprovalsOf(entries: TicketRecordEntry[], alsoNotes: boolean): number {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.ticketPhase.route = 'spec-then-plan';
  if (alsoNotes) definition.ticketPhase.specApproval.mustSignOff.push({ kind: 'delivered-file', fileName: 'notes.md' });
  const record: TicketRecord = { formatVersion: 1, ticketNumber: '004', entries };
  const documents = EditedDocumentUtil.editedDocumentsOf({
    ticketId:          '004',
    sessionRecord:     { files: {} } as never,
    recordOf:          () => record,
    textOfContentHash: {},
    ticketPhase:       definition.ticketPhase,
    reviewIsOnOf:      () => true,
  });
  return documents?.documents.find((document) => document.kind === 'spec')?.approvals.length ?? -1;
}

describe('the approval of a document', () => {
  test('is its sign-off where the approval names only the document', () => {
    expect(specApprovalsOf([versionOf('spec.md', SPEC_VERSION), signOffOf('spec.md', SPEC_VERSION)], false)).toBe(1);
  });

  test('waits for the sign-off of the approval\'s other file, and is given by it', () => {
    const signedFirst = [versionOf('spec.md', SPEC_VERSION), versionOf('notes.md', NOTES_VERSION), signOffOf('spec.md', SPEC_VERSION)];
    expect(specApprovalsOf(signedFirst, true)).toBe(0);
    expect(specApprovalsOf([...signedFirst, signOffOf('notes.md', NOTES_VERSION)], true)).toBe(1);
  });

  test('waits while the other file changed after its sign-off', () => {
    const entries = [
      versionOf('spec.md', SPEC_VERSION),
      versionOf('notes.md', NOTES_VERSION),
      signOffOf('notes.md', NOTES_VERSION),
      versionOf('notes.md', '3'.repeat(64)),
      signOffOf('spec.md', SPEC_VERSION),
    ];
    expect(specApprovalsOf(entries, true)).toBe(0);
    expect(specApprovalsOf([...entries, signOffOf('notes.md', '3'.repeat(64))], true)).toBe(1);
  });

  test('is User\'s move by hand past the approval, which waits for no other file', () => {
    expect(specApprovalsOf([versionOf('spec.md', SPEC_VERSION), versionOf('notes.md', NOTES_VERSION), movedPastOf('spec.md', SPEC_VERSION)], true)).toBe(1);
  });

  test('is not given by a move past an approval of another version', () => {
    expect(specApprovalsOf([versionOf('spec.md', SPEC_VERSION), movedPastOf('spec.md', NOTES_VERSION)], false)).toBe(0);
  });
});
