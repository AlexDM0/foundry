/**
 * The approval of the code's page model against its own contract. What matters: no approval bar before the review starts; how far the branch
 * is behind and the gates it passed read in the drawn words; each stage heads with its tag; the confirms come from the board's summary or
 * from forge's refusal, never guessed; and an ask again folds the agent's change with the whole change beside it.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineRecordDefinitionDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  codeApprovalArtifactsOf,
  codeApprovalTicketOf,
  BRING_UP_JOB,
  type CodeApprovalFixtureName
} from '../../testing/CodeApprovalFixture.ts';
import { exampleRecordDefinition, pipelineBoardStateOf, pipelineViewServicesOf } from '../../testing/PipelineFixture.ts';
import { TimeUtil }                                                              from '../../utils/TimeUtil.ts';
import { CodeApprovalModel, type CodeApprovalPageModel }                         from './CodeApprovalModel.ts';
import type { ApprovalWordPart }                                                 from './TicketApprovalModel.ts';

function pageOf(name: CodeApprovalFixtureName, definition: BoardPipelineRecordDefinitionDocument | null = null, bringUpJob = BRING_UP_JOB): CodeApprovalPageModel {
  const ticket = codeApprovalTicketOf(name);
  if (ticket.codeApproval === undefined) throw new Error('The fixture ticket waits at Approve the code.');
  const { listing } = codeApprovalArtifactsOf(name);
  return CodeApprovalModel.pageModelOf(ticket.codeApproval, {
    now:           pipelineViewServicesOf().clock.now(),
    slices:        TimeUtil.timestampSlicesOf(pipelineBoardStateOf('view-mode-with-draft')),
    ticketId:      ticket.id,
    artifacts:     listing.verdict === 'listed' ? listing.artifacts : [],
    definition,
    hookPoint:     null,
    shownVersions: {},
    approval:      ticket.approval ?? null,
    jobs:          [bringUpJob],
  });
}

function wordsOf(parts: readonly ApprovalWordPart[] | null | undefined): string {
  return (parts ?? []).map((part) => part.text).join('');
}

describe('the approval of the code', () => {
  test('marks the code signed off only where User signed it off, never after a move by hand past the approval', () => {
    const ticket = codeApprovalTicketOf('notes-written');
    if (ticket.codeApproval === undefined) throw new Error('The fixture ticket waits at Approve the code.');
    const surroundings = {
      now:           pipelineViewServicesOf().clock.now(),
      slices:        TimeUtil.timestampSlicesOf(pipelineBoardStateOf('view-mode-with-draft')),
      ticketId:      ticket.id,
      artifacts:     [],
      definition:    null,
      hookPoint:     null,
      shownVersions: {},
      approval:      ticket.approval ?? null,
      jobs:          [],
    };
    const pageAt = (stage: 'signed-off' | 'moved-by-hand' | 'in-review') => (ticket.codeApproval === undefined
      ? null
      : CodeApprovalModel.pageModelOf({ ...ticket.codeApproval, stage }, surroundings));
    expect([pageAt('signed-off'), pageAt('moved-by-hand'), pageAt('in-review')].map((page) => [page?.codeIsSignedOff, page?.tagTone])).toEqual([
      [true, 'success'], [false, 'success'], [false, 'accent'],
    ]);
  });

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

  test('names the gates a bring-up runs again: the review\'s, the build\'s for a builder or where the Review phase is off, and none where none are placed', () => {
    const reviewOff = exampleRecordDefinition({ reviewPhase: { ...exampleRecordDefinition().reviewPhase, enabled: false } });
    const { reviewPhase } = exampleRecordDefinition();
    const noReviewGates = exampleRecordDefinition({ reviewPhase: { ...reviewPhase, reviewGates: { ...reviewPhase.reviewGates, placedGateIds: [] } } });
    const bringUpLineOf = (definition: BoardPipelineRecordDefinitionDocument) => {
      const { block } = pageOf('behind', definition);
      return block?.kind === 'choosing' ? block.bringUpLine : null;
    };
    expect([bringUpLineOf(exampleRecordDefinition()), bringUpLineOf(reviewOff), bringUpLineOf(noReviewGates)]).toEqual([
      'The Reviewer merges main into this branch and the review gates run again. Your review starts after that.',
      'The Builder merges main into this branch and the build gates run again. Your review starts after that.',
      'The Reviewer merges main into this branch. Your review starts after that.',
    ]);
    const bringingUpOf = (definition: BoardPipelineRecordDefinitionDocument, bringUpJob = BRING_UP_JOB) => {
      const page = pageOf('bringing-up', definition, bringUpJob);
      return [page.block?.kind === 'bringing-up' ? page.block.gatesLine : null, page.codeRow.gateLines.map(wordsOf)];
    };
    const builderBringUp = { ...BRING_UP_JOB, role: 'builder' };
    expect([bringingUpOf(exampleRecordDefinition()), bringingUpOf(reviewOff, builderBringUp), bringingUpOf(reviewOff)]).toEqual([
      ['Then the review gates run again.', ['Build gates passed']],
      ['Then the build gates run again.', []],
      ['Then the review gates run again.', ['Build gates passed']],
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
