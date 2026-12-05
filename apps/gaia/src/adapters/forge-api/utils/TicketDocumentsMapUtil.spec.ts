/**
 * A ticket's spec and plan read from its artifacts. What matters: each document is the first named file its step delivers; a file past or
 * before its step is read only; User's sign-offs are its approvals, which set its standing with the version its agent called ready; a held
 * ticket and a file with no version read as unwritten; only a file with a current version has its text read.
 */
import { describe, expect, test } from 'bun:test';

import type {
  BoardArtifactSession,
  BoardArtifactVersion,
  BoardTicketArtifact,
  BoardTicketArtifacts
} from '../../../shared/@types/board/TicketArtifacts.ts';
import type { BoardTicketDocument } from '../../../shared/@types/board/TicketDocuments.ts';
import { TICKET_PIPELINE_DOCUMENT } from '../testing/TicketPipelineFixture.ts';
import { TicketArtifactsMapUtil }   from './TicketArtifactsMapUtil.ts';
import { TicketDocumentsMapUtil }   from './TicketDocumentsMapUtil.ts';

const FIRST_HASH = 'a'.repeat(64);
const SECOND_HASH = 'b'.repeat(64);
const SPEC_TEXT = '# Example spec\n';
const EXAMPLE_BYTE_COUNT = 12;
const SIGNED_AT = '2026-12-03T10:00:00+01:00';

const EMPTY_SESSION: BoardArtifactSession = {
  proposalMode: 'ask-first', readyAtNumber: null, freshStart: null, agentJobId: null, messages: [], proposals: []
};

function versionOf(number: number, version: string): BoardArtifactVersion {
  return {
    number, version, byteCount: EXAMPLE_BYTE_COUNT, at: `2026-12-0${number}T10:00:00+01:00`, deliveredBy: { kind: 'person', rowId: 'spec' }, madeFrom: null
  };
}

function specFileOf(fields: Partial<BoardTicketArtifact> = {}): BoardTicketArtifact {
  return {
    fileName:         'spec.md',
    group:            'ticket',
    deliveringRowId:  'spec',
    deliveringHookId: null,
    deliversEntry:    null,
    standing:         'delivered',
    currentVersion:   versionOf(2, SECOND_HASH),
    earlierVersions:  [versionOf(1, FIRST_HASH)],
    signOffs:         [],
    stepStanding:     'at-its-step',
    keptByForge:      false,
    lastWrittenAt:    null,
    session:          EMPTY_SESSION,
    ...fields,
  };
}

function listedArtifactsOf(artifacts: readonly BoardTicketArtifact[]): BoardTicketArtifacts {
  return {
    ticketId:         '004',
    storageAdapterId: 'files',
    folder:           null,
    currentStep:      'spec',
    pipeline:         TicketArtifactsMapUtil.ticketArtifactsOf({
      ticketId: '004', storageAdapterId: 'files', folder: null, currentStep: 'spec', pipeline: TICKET_PIPELINE_DOCUMENT, listing: { verdict: 'listed', artifacts: [] },
    }).pipeline,
    listing: { verdict: 'listed', artifacts },
  };
}

function documentsOf(artifacts: readonly BoardTicketArtifact[]): readonly BoardTicketDocument[] {
  return TicketDocumentsMapUtil.ticketDocumentsOf(listedArtifactsOf(artifacts), () => SPEC_TEXT).documents;
}

function specOf(artifacts: readonly BoardTicketArtifact[]): BoardTicketDocument {
  const [spec] = documentsOf(artifacts);
  if (spec === undefined) throw new Error('no spec was read');
  return spec;
}

describe('ticketDocumentsOf', () => {
  test('reads the spec from the file its step delivers, with its versions in order and its current text, editable at its step', () => {
    const spec = specOf([specFileOf()]);
    expect(spec).toMatchObject({
      document: 'spec', fileName: 'spec.md', standing: 'drafting', editable: true, markdown: SPEC_TEXT, head: { number: 2, contentHash: SECOND_HASH },
    });
    expect(spec.versions.map((version) => version.number)).toEqual([1, 2]);
  });

  test('serves a file past its step, and one before it, read only', () => {
    expect(specOf([specFileOf({ stepStanding: 'past-its-step' })]).editable).toBe(false);
    expect(specOf([specFileOf({ stepStanding: 'before-its-step' })]).editable).toBe(false);
  });

  test('takes a sign-off as User\'s approval of the version it signed: approved at the head, changed since an older one', () => {
    const signedHead = specOf([specFileOf({ signOffs: [{ version: SECOND_HASH, approvalRowId: 'approve-spec', at: SIGNED_AT }] })]);
    expect([signedHead.standing, signedHead.approvals]).toEqual(['approved', [{
      number: 2, contentHash: SECOND_HASH, by: 'person', at: SIGNED_AT, onSpecNumber: null, onSpecContentHash: null
    }]]);
    const signedOlder = specOf([specFileOf({ signOffs: [{ version: FIRST_HASH, approvalRowId: 'approve-spec', at: SIGNED_AT }] })]);
    expect([signedOlder.standing, signedOlder.approvals.map((approval) => approval.number)]).toEqual(['changed-since-approval', [1]]);
  });

  test('awaits review at the version its agent called ready, and drafts again past it', () => {
    expect(specOf([specFileOf({ session: { ...EMPTY_SESSION, readyAtNumber: 2 } })]).standing).toBe('awaiting-review');
    expect(specOf([specFileOf({ session: { ...EMPTY_SESSION, readyAtNumber: 1 } })]).standing).toBe('drafting');
  });

  test('passes over a Delivers entry with a wildcard, and reads a file with no current version, and a missing plan, as unwritten', () => {
    const pattern = specFileOf({
      fileName: 'spec-*.md', currentVersion: null, earlierVersions: [], session: null
    });
    expect(specOf([pattern, specFileOf()]).fileName).toBe('spec.md');
    expect(specOf([specFileOf({ currentVersion: null, standing: 'withdrawn' })])).toMatchObject({ standing: 'unwritten', head: null, markdown: '' });
    const [, plan] = documentsOf([specFileOf()]);
    expect(plan).toMatchObject({
      document: 'plan', standing: 'unwritten', editable: false, fileName: ''
    });
  });

  test('reads a held ticket\'s documents as unwritten, and reads none of their text', () => {
    const held: BoardTicketArtifacts = { ...listedArtifactsOf([]), listing: { verdict: 'held', record: { verdict: 'absent' } } };
    expect(TicketDocumentsMapUtil.ticketDocumentsOf(held, () => SPEC_TEXT).documents.map((document) => document.standing)).toEqual(['unwritten', 'unwritten']);
    expect(TicketDocumentsMapUtil.documentFileNamesOf(held)).toEqual([]);
  });

  test('names the text to read only of a document with a current version', () => {
    const planFile = specFileOf({ fileName: 'plan.md', deliveringRowId: 'plan', currentVersion: null });
    expect(TicketDocumentsMapUtil.documentFileNamesOf(listedArtifactsOf([specFileOf(), planFile]))).toEqual(['spec.md']);
  });
});
