/**
 * The example ticket on Example Storefront at "Approve the code" in each state its page draws, from behind the main line to asked again,
 * stalled, abandoned and with facts to confirm. Stamps are of the pipeline fixture's day, before its clock. Test-only.
 */
import { PAGE_CONTRACT_VERSIONS } from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardJobDocument }  from '../../@types/board/BoardJobDocuments.ts';
import type {
  BoardCodeChangeDocument,
  BoardCodeSummaryDocument,
  BoardTicketApprovalDocument,
  BoardTicketCodeApprovalDocument,
  BoardTicketDocument
} from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardTicketArtifactDocument, GaiaTicketArtifactsDocument } from '../../@types/board/TicketArtifactsDocuments.ts';
import type { PaintedTicketArtifacts }                                   from '../views/ticket-artifacts/TicketArtifactsReads.ts';
import { exampleAgentJob }                                               from './BoardStateFixture.ts';
import {
  ARTIFACTS_TICKET_FOLDER,
  ARTIFACTS_TICKET_ID,
  artifactsTicket,
  exampleArtifactVersion
} from './TicketArtifactsFixture.ts';
import { exampleTicketPipeline } from './TicketPipelineFixture.ts';

export type CodeApprovalFixtureName = 'behind' | 'bringing-up' | 'notes-written' | 'asked-again' | 'stalled' | 'abandoned' | 'to-confirm';

const BRANCH = 'frg-142-retry-webhooks';

const WAITING_SINCE = '2026-11-12T09:10:00+00:00';

const BRING_UP_JOB_ID = 'J31';

const COMMIT_HEX_LENGTH = 40;

function commitOf(digits: string): string {
  return digits.padEnd(COMMIT_HEX_LENGTH, '0');
}

const BUILT = commitOf('5c2a91');

const GATED = commitOf('3f8e20');

const NOTES_WRITTEN_HEAD = commitOf('7a41c3');

const SIGNED = commitOf('e07b44');

const RESOLVED = commitOf('b6d102');

const BUILDER_CHANGE: BoardCodeChangeDocument = {
  fromCommit: commitOf('a1b2c3'),
  toCommit:   BUILT,
  commits:    [
    { commit: commitOf('9d0e12'), subject: 'Retry a failed delivery with a doubling delay', authorName: 'Builder' },
    { commit: commitOf('4b7f30'), subject: 'Park a delivery after its fifth failed attempt', authorName: 'Builder' },
    { commit: BUILT, subject: 'Log each failed attempt with its endpoint', authorName: 'Reviewer' },
  ],
  files: [
    { path: 'src/webhooks/DeliveryWorker.ts', linesAdded: 48, linesRemoved: 6 },
    { path: 'src/webhooks/RetrySchedule.ts', linesAdded: 61, linesRemoved: 0 },
    { path: 'src/webhooks/DeliveryWorker.spec.ts', linesAdded: 52, linesRemoved: 9 },
    { path: 'docs/webhooks.md', linesAdded: 4, linesRemoved: 0 },
  ],
};

const NOTES_COMMITS = [
  { commit: commitOf('6c2d88'), subject: 'Start the retry delay at 30 seconds', authorName: 'You' },
  { commit: NOTES_WRITTEN_HEAD, subject: 'Test that a fifth failure parks the delivery', authorName: 'You' },
];

const RESOLUTION: BoardCodeChangeDocument = {
  fromCommit: SIGNED,
  toCommit:   RESOLVED,
  commits:    [
    { commit: commitOf('c4e5f6'), subject: 'Merge main into frg-142-retry-webhooks', authorName: 'Reviewer' },
    { commit: RESOLVED, subject: 'Resolve the conflict in the delivery worker', authorName: 'Reviewer' },
  ],
  files: [
    { path: 'src/webhooks/DeliveryWorker.ts', linesAdded: 540, linesRemoved: 160 },
    { path: 'src/webhooks/DeliveryQueue.ts', linesAdded: 72, linesRemoved: 28 },
  ],
};

function summaryOf(changes: Partial<BoardCodeSummaryDocument>): BoardCodeSummaryDocument {
  return {
    branch:                  BRANCH,
    target:                  'main',
    branchCommit:            BUILT,
    commitsBehind:           3,
    change:                  BUILDER_CHANGE,
    uncommittedPaths:        [],
    descendsFromReviewStart: null,
    ...changes,
  };
}

function codeApprovalOf(changes: Partial<BoardTicketCodeApprovalDocument>): BoardTicketCodeApprovalDocument {
  return {
    stage:            'choosing',
    review:           1,
    bringUpJobId:     null,
    stall:            null,
    bringUpGates:     null,
    reviewStart:      null,
    askedAgain:       null,
    abandonedBringUp: null,
    signedCommit:     null,
    movedByHandAt:    null,
    gates:            { greenPhase: 'review', greenIsCurrent: true },
    summary:          summaryOf({}),
    earlierNotes:     [],
    offers:           ['code-review-as-it-is', 'code-bring-up', 'ticket-approval-move-past'],
    ...changes,
  };
}

const IN_REVIEW_OFFERS: BoardTicketCodeApprovalDocument['offers'] = ['code-approve', 'ticket-approval-move-past'];

const UP_TO_DATE_SUMMARY = summaryOf({
  branchCommit:            NOTES_WRITTEN_HEAD,
  commitsBehind:           0,
  change:                  { ...BUILDER_CHANGE, toCommit: NOTES_WRITTEN_HEAD, commits: [...BUILDER_CHANGE.commits, ...NOTES_COMMITS] },
  descendsFromReviewStart: 'descends',
});

function codeApprovalNamed(name: CodeApprovalFixtureName): BoardTicketCodeApprovalDocument {
  switch (name) {
    case 'bringing-up':
      return codeApprovalOf({ stage: 'bringing-up', bringUpJobId: BRING_UP_JOB_ID, offers: [] });
    case 'notes-written':
      return codeApprovalOf({
        stage:       'in-review',
        reviewStart: { how: 'brought-up-to-date', commit: GATED, startedAt: '2026-11-12T08:50:00+00:00' },
        gates:       { greenPhase: 'review', greenIsCurrent: false },
        summary:     UP_TO_DATE_SUMMARY,
        offers:      IN_REVIEW_OFFERS,
      });
    case 'asked-again':
      return codeApprovalOf({
        review:      2,
        stage:       'in-review',
        reviewStart: { how: 'up-to-date', commit: RESOLVED, startedAt: '2026-11-12T09:04:00+00:00' },
        askedAgain:  {
          because:        'agent-change-at-the-merge',
          signedCommit:   SIGNED,
          putBeforeUser:  RESOLVED,
          mergeCommit:    commitOf('c4e5f6'),
          changedLines:   800,
          thresholdLines: 300,
          resolution:     RESOLUTION,
        },
        gates:   { greenPhase: 'merge', greenIsCurrent: true },
        summary: summaryOf({
          branchCommit:            RESOLVED,
          commitsBehind:           0,
          change:                  { ...BUILDER_CHANGE, toCommit: RESOLVED, commits: [...BUILDER_CHANGE.commits, ...RESOLUTION.commits] },
          descendsFromReviewStart: 'descends',
        }),
        earlierNotes: [{
          review: 1, fileName: 'code-approval-notes-1.md', signedCommit: SIGNED, signedAt: '2026-11-12T08:50:00+00:00'
        }],
        offers: IN_REVIEW_OFFERS,
      });
    case 'stalled':
      return codeApprovalOf({
        stage:        'bring-up-stalled',
        bringUpJobId: BRING_UP_JOB_ID,
        stall:        { jobId: BRING_UP_JOB_ID, outcome: 'no-result', cause: 'model-unreachable' },
        offers:       ['code-bring-up', 'code-bring-up-abandon', 'ticket-approval-move-past'],
      });
    case 'abandoned':
      return codeApprovalOf({
        stage:            'in-review',
        reviewStart:      { how: 'bring-up-abandoned', commit: BUILT, startedAt: '2026-11-12T09:05:00+00:00' },
        abandonedBringUp: {
          because: 'red-past-its-count', resetTo: BUILT, leftAt: commitOf('d9a7b2'), commitsTakenOff: 2, droppedPaths: ['src/webhooks/DeliveryQueue.ts'],
        },
        summary: summaryOf({ descendsFromReviewStart: 'descends' }),
        offers:  IN_REVIEW_OFFERS,
      });
    case 'to-confirm':
      return codeApprovalOf({
        stage:       'in-review',
        reviewStart: { how: 'as-it-is', commit: GATED, startedAt: '2026-11-12T09:05:00+00:00' },
        summary:     summaryOf({ uncommittedPaths: ['src/webhooks/RetrySchedule.ts'], descendsFromReviewStart: 'does-not-descend' }),
        offers:      IN_REVIEW_OFFERS,
      });
    default:
      return codeApprovalOf({});
  }
}

export function codeApprovalApprovalOf(): BoardTicketApprovalDocument {
  return {
    approvalRowId:   'approve-the-code',
    waitingSince:    WAITING_SINCE,
    movePastOffered: false,
    files:           [{
      subject: { kind: 'code' }, currentVersion: BUILT, signedVersion: null, standing: 'to-sign-off'
    }],
  };
}

/** The example ticket as the board holds it while it waits at Approve the code. */
export function codeApprovalTicketOf(name: CodeApprovalFixtureName, changes: Partial<BoardTicketDocument> = {}): BoardTicketDocument {
  return artifactsTicket({
    status: 'in-review', branch: BRANCH, approval: codeApprovalApprovalOf(), codeApproval: codeApprovalNamed(name), ...changes,
  });
}

/** The Reviewer merging the main line into the branch, while it is brought up to date. */
export const BRING_UP_JOB: BoardJobDocument = exampleAgentJob({
  id: BRING_UP_JOB_ID, kind: 'bring-up', role: 'reviewer', ticketIds: [ARTIFACTS_TICKET_ID],
});

const SPEC = exampleArtifactVersion('2b7e', '2026-11-11T15:42:00+00:00', 'spec');

const NOTES_ONE = exampleArtifactVersion('8c3d', '2026-11-12T08:50:00+00:00', 'approve-the-code', 'person');

function delivered(fileName: string, version: typeof SPEC, deliveringRowId: BoardTicketArtifactDocument['deliveringRowId'], keptByForge: boolean): BoardTicketArtifactDocument {
  return {
    fileName,
    group:            'ticket',
    deliveringRowId,
    deliveringHookId: null,
    deliversEntry:    keptByForge ? null : { fileName, expects: { kind: 'exactly-one' } },
    standing:         'delivered',
    currentVersion:   version,
    earlierVersions:  [],
    signOffs:         [],
    stepStanding:     'past-its-step',
    keptByForge,
    lastWrittenAt:    null,
    session:          null,
  };
}

export function codeApprovalArtifactsOf(name: CodeApprovalFixtureName): GaiaTicketArtifactsDocument {
  const notes = name === 'asked-again' ? [delivered('code-approval-notes-1.md', NOTES_ONE, null, true)] : [];
  return {
    ticketArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts,
    ticketId:               ARTIFACTS_TICKET_ID,
    storageAdapterId:       'files',
    folder:                 ARTIFACTS_TICKET_FOLDER,
    currentStep:            'approve-the-code',
    pipeline:               exampleTicketPipeline(),
    listing:                { verdict: 'listed', artifacts: [delivered('spec.md', SPEC, 'spec', false), ...notes] },
  };
}

export const CODE_APPROVAL_NOTES_TEXT = 'I shortened the first retry delay from 1 minute to 30 seconds; most endpoints recover within that. '
  + 'I added a test that a delivery is parked after its fifth failed attempt, which the tests did not cover yet.';

/** What each painted screen shows read: the notes field written at the first review with notes. */
export function paintedCodeApprovalOf(name: CodeApprovalFixtureName): PaintedTicketArtifacts {
  return {
    artifacts: codeApprovalArtifactsOf(name),
    fileTexts: {},
    ...(name === 'notes-written' ? { codeApprovalNotes: CODE_APPROVAL_NOTES_TEXT } : {}),
  };
}

export const CODE_APPROVAL_COMMITS = Object.freeze({
  built: BUILT, gated: GATED, resolved: RESOLVED, signed: SIGNED
});
