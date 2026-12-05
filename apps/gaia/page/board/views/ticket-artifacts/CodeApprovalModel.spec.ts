/**
 * The approval of the code's page model against its own contract. What matters: no approval bar before the review starts; how far the branch
 * is behind and the gates it passed read in the drawn words; each stage heads with its tag; the confirms come from the board's summary or
 * from forge's refusal, never guessed; and an ask again folds the agent's change with the whole change beside it.
 */
import { describe, expect, test } from 'bun:test';

import {
  codeApprovalArtifactsOf,
  codeApprovalTicketOf,
  BRING_UP_JOB,
  type CodeApprovalFixtureName
} from '../../testing/CodeApprovalFixture.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf }  from '../../testing/PipelineFixture.ts';
import { TimeUtil }                                      from '../../utils/TimeUtil.ts';
import { CodeApprovalModel, type CodeApprovalPageModel } from './CodeApprovalModel.ts';
import type { ApprovalWordPart }                         from './TicketApprovalModel.ts';

function pageOf(name: CodeApprovalFixtureName): CodeApprovalPageModel {
  const ticket = codeApprovalTicketOf(name);
  if (ticket.codeApproval === undefined) throw new Error('The fixture ticket waits at Approve the code.');
  const { listing } = codeApprovalArtifactsOf(name);
  return CodeApprovalModel.pageModelOf(ticket.codeApproval, {
    now:           pipelineViewServicesOf().clock.now(),
    slices:        TimeUtil.timestampSlicesOf(pipelineBoardStateOf('view-mode-with-draft')),
    ticketId:      ticket.id,
    artifacts:     listing.verdict === 'listed' ? listing.artifacts : [],
    definition:    null,
    hookPoint:     null,
    shownVersions: {},
    approval:      ticket.approval ?? null,
    jobs:          [BRING_UP_JOB],
  });
}

function wordsOf(parts: readonly ApprovalWordPart[] | null | undefined): string {
  return (parts ?? []).map((part) => part.text).join('');
}

describe('the approval of the code', () => {
  test('shows no approval bar before the review starts, nor while the branch is brought up to date or stalled', () => {
    expect((['behind', 'bringing-up', 'stalled'] as const).map((name) => pageOf(name).approvalBar)).toEqual([null, null, null]);
    expect(pageOf('notes-written').approvalBar?.notesFileName).toBe('code-approval-notes-1.md');
    expect(pageOf('asked-again').approvalBar?.notesFileName).toBe('code-approval-notes-2.md');
  });

  test('says how far a branch behind is, and offers how to begin only as forge offers it', () => {
    const { block } = pageOf('behind');
    expect(block?.kind === 'choosing' ? [wordsOf(block.behindLine), block.offersBringUp, block.offersAsItIs] : null).toEqual([
      'This branch is 3 commits behind main.', true, true,
    ]);
  });

  test('heads each stage with its tag, and numbers the review from the second on', () => {
    expect((['behind', 'bringing-up', 'stalled'] as const).map((name) => [pageOf(name).tagText, pageOf(name).tagTone])).toEqual([
      ['Waiting on you · 20m', 'accent'],
      ['Being brought up to date', 'accent'],
      ['Could not bring up to date', 'error'],
    ]);
    expect([pageOf('behind').reviewTag, pageOf('asked-again').reviewTag]).toEqual([null, 'Review 2']);
  });

  test('words the gates each on its line while behind, and in one line with the main line once up to date', () => {
    expect(pageOf('behind').codeRow.gateLines.map(wordsOf)).toEqual(['Build gates passed', 'Review gates passed']);
    expect(pageOf('bringing-up').codeRow.gateLines.map(wordsOf)).toEqual(['Build gates passed']);
    expect(pageOf('notes-written').codeRow.gateLines.map(wordsOf)).toEqual(['Up to date with main · review gates passed at 3f8e20']);
    expect(pageOf('asked-again').codeRow.gateLines.map(wordsOf)).toEqual(['Up to date with main · merge gates passed']);
  });

  test('takes the confirms from the board\'s summary, and from forge\'s refusal only the facts it names', () => {
    expect(pageOf('to-confirm').approvalBar?.confirmFacts.map((fact) => fact.confirm)).toEqual(['uncommitted-changes', 'not-descending-from-the-review-start']);
    expect(pageOf('notes-written').approvalBar?.confirmFacts).toEqual([]);
    expect(CodeApprovalModel.refusedFactsOf({ uncommittedPaths: [], reviewStart: 'abc123', commit: 'def456' }).map((fact) => fact.confirm))
      .toEqual(['not-descending-from-the-review-start']);
    expect(CodeApprovalModel.refusedFactsOf({ uncommittedPaths: 'README.md', reviewStart: null })).toEqual([]);
    expect(CodeApprovalModel.refusedPathsOf({ paths: ['README.md', 7] })).toEqual(['README.md']);
  });

  test('folds the agent\'s change since the sign-off, with the whole change beside it', () => {
    const { codeRow } = pageOf('asked-again');
    expect([codeRow.resolution?.foldLabel, codeRow.resolution?.change.filesTitle, codeRow.resolution?.wholeChangeLabel]).toEqual([
      '2 commits, 2 files', '2 files changed by the agent +612 −188', 'Show the whole change: 5 commits, 4 files',
    ]);
    expect(wordsOf(codeRow.signedLine)).toBe('Signed off at e07b44 in review 1 · changed since');
  });

  test('lists the notes of each earlier review under Also available, and its approval and the ask again in the history', () => {
    const page = pageOf('asked-again');
    expect(page.alsoAvailable.map((row) => [row.fileName, wordsOf(row.versionLine)])).toEqual([
      ['code-approval-notes-1.md', 'Version 8c3d · written by you at review 1, today 08:50'],
    ]);
    expect(page.history.map((entry) => wordsOf(entry.title))).toEqual(['You approved the code', 'Asked again']);
  });

  test('says why a bring-up was abandoned, the commits taken off and the paths dropped', () => {
    const { abandoned } = pageOf('abandoned');
    expect([abandoned?.title, abandoned?.lines.map(wordsOf), abandoned?.droppedPaths]).toEqual([
      'Could not bring up to date: its gates stayed red past their count.',
      ['The branch went back to 5c2a91, as it was before.', '2 commits it made stay at d9a7b2, off the branch.'],
      ['src/webhooks/DeliveryQueue.ts'],
    ]);
  });
});
