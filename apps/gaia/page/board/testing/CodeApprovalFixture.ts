/**
 * The example ticket on Example Storefront at "Approve the code" in each state its page draws, from behind the main line through its
 * bring-up and its gates to asked again, stalled, abandoned and with facts to confirm; with its change as the code change route reads it,
 * who made each commit and the diff. Stamps are of the pipeline fixture's day, before its clock. Test-only.
 */
import { PAGE_CONTRACT_VERSIONS }                       from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardEndedJobDocument, BoardJobDocument } from '../../@types/board/BoardJobDocuments.ts';
import type {
  BoardCodeChangeDocument,
  BoardCodeSummaryDocument,
  BoardTicketApprovalDocument,
  BoardTicketCodeApprovalDocument,
  BoardTicketDocument
} from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardBringUpGateStanding }                                 from '../../@types/board/BoardVocabulary.ts';
import type { BoardTicketArtifactDocument, GaiaTicketArtifactsDocument } from '../../@types/board/TicketArtifactsDocuments.ts';
import type { BoardCommitMakerDocument, GaiaTicketCodeChangeDocument }   from '../../@types/board/TicketCodeChangeDocuments.ts';
import type { PaintedTicketArtifacts }                                   from '../views/ticket-artifacts/TicketArtifactsReads.ts';
import { exampleAgentJob }                                               from './BoardStateFixture.ts';
import {
  ARTIFACTS_TICKET_FOLDER,
  ARTIFACTS_TICKET_ID,
  artifactsTicket,
  exampleArtifactVersion
} from './TicketArtifactsFixture.ts';
import { exampleTicketPipelineAt } from './TicketPipelineFixture.ts';

export type CodeApprovalFixtureName = 'behind' | 'bringing-up' | 'bringing-up-gating' | 'notes-written' | 'asked-again' | 'stalled' | 'abandoned' | 'to-confirm';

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

/** The review gates a bring-up runs again, typecheck then test. */
function bringUpGatesOf(typecheck: BoardBringUpGateStanding, test: BoardBringUpGateStanding): BoardTicketCodeApprovalDocument['bringUpGates'] {
  return { phase: 'review', gates: [{ name: 'typecheck', standing: typecheck }, { name: 'test', standing: test }] };
}

function codeApprovalNamed(name: CodeApprovalFixtureName): BoardTicketCodeApprovalDocument {
  switch (name) {
    case 'bringing-up':
      return codeApprovalOf({
        stage: 'bringing-up', bringUpJobId: BRING_UP_JOB_ID, bringUpGates: bringUpGatesOf('waiting', 'waiting'), offers: [],
      });
    case 'bringing-up-gating':
      return codeApprovalOf({
        stage: 'bringing-up', bringUpJobId: BRING_UP_JOB_ID, bringUpGates: bringUpGatesOf('passed', 'running'), offers: [],
      });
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
        bringUpGates: bringUpGatesOf('waiting', 'waiting'),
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

const AIRLOCK_FIX_JOB_ID = 'J33';

/** The Reviewer that resolved the conflict at the Airlock's merge after User signed the code off at the first review, ended since. */
export const AIRLOCK_FIX_ENDED_JOB: BoardEndedJobDocument = {
  id:        AIRLOCK_FIX_JOB_ID,
  kind:      'merge-fix',
  role:      'reviewer',
  ticketIds: [ARTIFACTS_TICKET_ID],
  attempt:   1,
  outcome:   'delivered',
  cause:     null,
  endedAt:   '2026-11-12T11:24:00+00:00',
};

/** The Reviewer merging the main line into the branch, while it is brought up to date. */
export const BRING_UP_JOB: BoardJobDocument = exampleAgentJob({
  id: BRING_UP_JOB_ID, kind: 'bring-up', role: 'reviewer', ticketIds: [ARTIFACTS_TICKET_ID],
});

const SPEC = exampleArtifactVersion('2b7e', '2026-11-11T15:42:00+00:00', 'spec');

const NOTES_ONE = exampleArtifactVersion('8c3d', '2026-11-12T08:50:00+00:00', 'approve-the-code', 'person');

const SPEC_SIGNED_OFF = { version: SPEC.version, approvalRowId: 'approve-the-spec', at: '2026-11-11T16:10:00+00:00' } as const;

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
    signOffs:         fileName === 'spec.md' ? [SPEC_SIGNED_OFF] : [],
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
    pipeline:               exampleTicketPipelineAt('approve-the-code'),
    listing:                { verdict: 'listed', artifacts: [delivered('spec.md', SPEC, 'spec', false), ...notes] },
  };
}

export const CODE_APPROVAL_NOTES_TEXT = 'I shortened the first retry delay from 1 minute to 30 seconds; most endpoints recover within that. '
  + 'I added a test that a delivery is parked after its fifth failed attempt, which the tests did not cover yet.';

/** Who in the ticket's runs made each commit of the example change, by its subject; a commit not named here no run made. */
const MAKERS_BY_SUBJECT: Readonly<Record<string, BoardCommitMakerDocument>> = {
  'Retry a failed delivery with a doubling delay':  { kind: 'step', step: 'builder', jobId: 'J12' },
  'Park a delivery after its fifth failed attempt': { kind: 'step', step: 'builder', jobId: 'J12' },
  'Log each failed attempt with its endpoint':      { kind: 'step', step: 'reviewer', jobId: 'J20' },
  'Start the retry delay at 30 seconds':            { kind: 'person', review: 1 },
  'Test that a fifth failure parks the delivery':   { kind: 'person', review: 1 },
  'Merge main into frg-142-retry-webhooks':         { kind: 'airlock', part: 'merge-main-in', jobId: AIRLOCK_FIX_JOB_ID },
  'Resolve the conflict in the delivery worker':    { kind: 'airlock', part: 'agent-change', jobId: AIRLOCK_FIX_JOB_ID },
};

/** Git's diff of the example change, cut short to two of its files. */
export const CODE_CHANGE_DIFF_TEXT = [
  'diff --git a/src/webhooks/RetrySchedule.ts b/src/webhooks/RetrySchedule.ts',
  'new file mode 100644',
  'index 0000000..3f2a1b4',
  '--- /dev/null',
  '+++ b/src/webhooks/RetrySchedule.ts',
  '@@ -0,0 +1,3 @@',
  '+export function retryDelayOf(attempt: number): number {',
  '+  return Math.min(30_000 * 2 ** attempt, 600_000);',
  '+}',
  'diff --git a/src/webhooks/DeliveryWorker.ts b/src/webhooks/DeliveryWorker.ts',
  'index 7c1d2e3..9a8b7c6 100644',
  '--- a/src/webhooks/DeliveryWorker.ts',
  '+++ b/src/webhooks/DeliveryWorker.ts',
  '@@ -12,3 +12,3 @@ export class DeliveryWorker {',
  '   async deliver(delivery: Delivery): Promise<void> {',
  '-    await this.send(delivery);',
  '+    await this.sendWithRetries(delivery);',
  '   }',
  '',
].join('\n');

/** The ticket's change as the code change route reads it for each state: the summary's commits with their makers, and the diff. */
export function codeChangeOf(name: CodeApprovalFixtureName): GaiaTicketCodeChangeDocument {
  const change = codeApprovalNamed(name).summary?.change ?? BUILDER_CHANGE;
  return {
    ticketCodeChangeVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketCodeChange,
    ticketId:                ARTIFACTS_TICKET_ID,
    branch:                  BRANCH,
    target:                  'main',
    reading:                 {
      verdict:    'read',
      fromCommit: change.fromCommit,
      toCommit:   change.toCommit,
      commits:    change.commits.map((commit) => ({ ...commit, madeBy: Object.hasOwn(MAKERS_BY_SUBJECT, commit.subject) ? MAKERS_BY_SUBJECT[commit.subject] ?? null : null })),
      files:      change.files,
      diffText:   CODE_CHANGE_DIFF_TEXT,
    },
  };
}

/** What each painted screen shows read: the change, the notes field written at the first review with notes, and the diff when shown open. */
export function paintedCodeApprovalOf(name: CodeApprovalFixtureName, diffIsOpen = false): PaintedTicketArtifacts {
  return {
    artifacts:  codeApprovalArtifactsOf(name),
    fileTexts:  {},
    codeChange: codeChangeOf(name),
    diffIsOpen,
    ...(name === 'notes-written' ? { codeApprovalNotes: CODE_APPROVAL_NOTES_TEXT } : {}),
  };
}

export const CODE_APPROVAL_COMMITS = Object.freeze({
  built: BUILT, gated: GATED, resolved: RESOLVED, signed: SIGNED
});
