/**
 * Which version of each document a builder or reviewer reads: `always` the approved head, `if-person-approved` the newest a person approved
 * (none for a plan written for an older spec), `never` nothing; and the plan as the Brief puts every line under one `## Brief`.
 */
import { describe, expect, test } from 'bun:test';

import { type DocumentFixture, editedDocumentsFixture } from '../../../testing/TicketDocumentFixtures.ts';
import type { DocumentProposal }                        from '../@types/ArtifactSession.ts';
import type { EditedDocuments }                         from '../@types/EditedDocument.ts';
import { TicketDocumentReadingUtil }                    from './TicketDocumentReadingUtil.ts';

const SPEC_V1 = '## Acceptance\n\nA1. The basket shows.\n';
const SPEC_V2 = '## Acceptance\n\nA1. The basket shows.\nA2. The total shows.\n';
const PLAN_V1 = '## Files\n\nWork belongs in: apps/web/src/Basket.ts\n';
const PLAN_V2 = '## Files\n\nWork belongs in: apps/web/src/Basket.ts apps/web/src/Total.ts\n';

const APPROVED_SPEC: DocumentFixture = { kind: 'spec', texts: [SPEC_V1], approvals: [1] };

/** The plan agent's first write, made for spec version `forSpecNumber`. */
function planMadeFor(forSpecNumber: number): DocumentProposal {
  return {
    proposalId: 'P1', jobId: 'J4', baseNumber: null, edits: [], summary: 'Plan', forSpecNumber, state: 'applied', appliedNumber: 1, at: '2026-11-24T10:00:00.000Z'
  };
}

/** A plan its agent called ready at version 1, the pipeline approving it. */
function planThePipelineApproved(): EditedDocuments {
  return editedDocumentsFixture('004', [APPROVED_SPEC, { kind: 'plan', texts: [PLAN_V1], readyAtNumber: 1 }], ['plan']);
}

function versionsReadBy(role: 'builder' | 'reviewer', record: EditedDocuments): string[] {
  return TicketDocumentReadingUtil.readingsForRoleOf(record, role).map((reading) => `${reading.document} ${reading.versionNumber} ${reading.approvedBy}`);
}

describe('readingsForRoleOf', () => {
  test('always gives each approved head: the builder reads both', () => {
    expect(versionsReadBy('builder', planThePipelineApproved())).toEqual(['spec 1 person', 'plan 1 pipeline']);
  });

  test('if-person-approved gives no plan only the pipeline approved', () => {
    expect(versionsReadBy('reviewer', planThePipelineApproved())).toEqual(['spec 1 person']);
  });

  test('if-person-approved gives the version a person approved when the plan changed since', () => {
    const record = editedDocumentsFixture('004', [APPROVED_SPEC, { kind: 'plan', texts: [PLAN_V1, PLAN_V2], approvals: [1] }]);
    const [, plan] = TicketDocumentReadingUtil.readingsForRoleOf(record, 'reviewer');
    expect(plan).toMatchObject({ document: 'plan', versionNumber: 1, text: PLAN_V1 });
  });

  test('if-person-approved gives no plan written for an older spec than the approved one', () => {
    const record = editedDocumentsFixture('004', [
      { kind: 'spec', texts: [SPEC_V1, SPEC_V2], approvals: [1, 2] },
      {
        kind: 'plan', texts: [PLAN_V1], approvals: [1], proposals: [planMadeFor(1)]
      },
    ]);
    expect(versionsReadBy('reviewer', record)).toEqual(['spec 2 person']);
  });

  test('never gives nothing', () => {
    const record = editedDocumentsFixture('004', [APPROVED_SPEC, { kind: 'plan', texts: [PLAN_V1], approvals: [1] }]);
    expect(TicketDocumentReadingUtil.readingByRuleOf(record, 'plan', 'never')).toBeNull();
  });
});

describe('the plan as the Brief', () => {
  test('gives the plan\'s approved head, and none before an approval stands there', () => {
    expect(TicketDocumentReadingUtil.briefTextOf(editedDocumentsFixture('004', [APPROVED_SPEC, { kind: 'plan', texts: [PLAN_V1] }]))).toBeNull();
    const record = editedDocumentsFixture('004', [APPROVED_SPEC, { kind: 'plan', texts: [PLAN_V1], approvals: [1] }]);
    expect(TicketDocumentReadingUtil.briefTextOf(record)).toBe(PLAN_V1);
  });

  test('puts every plan line under one `## Brief`, its own headings read as plain lines', () => {
    expect(TicketDocumentReadingUtil.bodyWithPlanAsBriefOf(PLAN_V1)).toBe('## Brief\n\nFiles\n\nWork belongs in: apps/web/src/Basket.ts\n');
  });
});
