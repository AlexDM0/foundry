/**
 * Where a ticket document stands: each of the five standings is reached by its facts alone, judged on content hashes, and no plan is judged
 * out of date, whatever spec version its head was written for, since an approved spec is past its step.
 */
import { describe, expect, test } from 'bun:test';

import type { DocumentProposal } from '../@types/ArtifactSession.ts';
import type {
  DocumentApproval,
  DocumentVersion,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from '../@types/EditedDocument.ts';
import { TicketDocumentStandingUtil } from './TicketDocumentStandingUtil.ts';

const { standingOf, standingsOf } = TicketDocumentStandingUtil;

/** The model compares versions as strings, so a stand-in names each text. */
function versionOf(versionNumber: number, text: string): DocumentVersion {
  return {
    number: versionNumber, contentHash: `version of ${text}`, author: 'agent', jobId: 'J4', at: '2026-11-24T10:00:00.000Z'
  };
}

function approvalOf(version: Readonly<DocumentVersion>): DocumentApproval {
  return {
    number: version.number, contentHash: version.contentHash, by: 'person', at: '2026-11-24T11:00:00.000Z'
  };
}

function documentOf(
  kind: TicketDocumentKind, versions: DocumentVersion[], approvals: DocumentApproval[] = [], readyAtNumber?: number, proposals: DocumentProposal[] = [],
): EditedDocument {
  return {
    kind,
    fileName:   `${kind}.md`,
    reviewIsOn: true,
    versions,
    approvals,
    session:    {
      messages:           [],
      proposals,
      proposalMode:       'ask-first',
      ...(readyAtNumber === undefined ? {} : { readyAtNumber }),
      nextMessageNumber:  1,
      nextCommentNumber:  1,
      nextProposalNumber: 1,
    },
  };
}

function documentsOf(documents: EditedDocument[]): EditedDocuments {
  return { ticketId: '004', documents, textOfContentHash: {} };
}

const SPEC_FIVE = versionOf(5, '# Spec\n\nVersion five.\n');
const SPEC_SIX  = versionOf(6, '# Spec\n\nVersion six.\n');
const PLAN_TWO  = versionOf(2, '# Plan\n\nVersion two.\n');
const SPEC_APPROVED_AT_SIX = documentOf('spec', [SPEC_FIVE, SPEC_SIX], [approvalOf(SPEC_FIVE), approvalOf(SPEC_SIX)]);

/** A plan whose head version 2 the agent's proposal `P1`, written for spec `forSpecNumber`, made; its agent called it ready. */
function planWrittenFor(forSpecNumber: number, approvals: DocumentApproval[] = []): EditedDocument {
  return documentOf('plan', [PLAN_TWO], approvals, 2, [{
    proposalId: 'P1', jobId: 'J4', baseNumber: 1, edits: [], summary: 'The plan.', forSpecNumber, state: 'applied', appliedNumber: 2, at: '2026-11-24T10:00:00.000Z'
  }]);
}

describe('standingOf', () => {
  test('a document with no version is unwritten', () => {
    expect(standingOf(documentOf('spec', []))).toBe('unwritten');
  });

  test('a document its agent has not called ready at the head is drafting', () => {
    expect(standingOf(documentOf('spec', [SPEC_FIVE], [], 4))).toBe('drafting');
  });

  test('a document its agent called ready at the head awaits review', () => {
    expect(standingOf(documentOf('spec', [SPEC_FIVE], [], 5))).toBe('awaiting-review');
  });

  test('a document approved at its head is approved', () => {
    expect(standingOf(documentOf('spec', [SPEC_FIVE], [approvalOf(SPEC_FIVE)]))).toBe('approved');
  });

  test('a document changed after its approval reads changed since approval, even when its agent called the new head ready', () => {
    expect(standingOf(documentOf('spec', [SPEC_FIVE, SPEC_SIX], [approvalOf(SPEC_FIVE)], 6))).toBe('changed-since-approval');
  });

  test('a plan approved at its head is approved, whatever spec version its head was written for', () => {
    expect(standingOf(planWrittenFor(6, [approvalOf(PLAN_TWO)]))).toBe('approved');
    expect(standingOf(planWrittenFor(5, [approvalOf(PLAN_TWO)]))).toBe('approved');
  });

  test('a plan not yet approved whose agent called its head ready awaits review, whatever spec version it was written for', () => {
    expect(standingOf(planWrittenFor(5))).toBe('awaiting-review');
  });
});

describe('standingsOf', () => {
  test('never judges the plan out of date against the spec of the same ticket', () => {
    expect(standingsOf(documentsOf([SPEC_APPROVED_AT_SIX, planWrittenFor(5, [approvalOf(PLAN_TWO)])]))).toEqual({ spec: 'approved', plan: 'approved' });
  });

  test('reads a document the ticket\'s steps name no file for as unwritten', () => {
    expect(standingsOf(documentsOf([documentOf('spec', [SPEC_FIVE], [], 5)]))).toEqual({ spec: 'awaiting-review', plan: 'unwritten' });
  });
});
