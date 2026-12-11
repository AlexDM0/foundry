/**
 * Approved code at the Airlock: an agent's change at the merge over Approve the code's threshold is asked again, one under it lands; asked
 * again and signed off anew, it lands with no gate run while the main line did not move; a merged or landing head git cannot read is refused
 * `git-failed`, nothing put before User. Git answers from `src/services/hephaestus/testing/AirlockAnswerSets.ts`.
 */
import { afterEach, expect, test } from 'bun:test';

import type { DraftEdit }               from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { approveTheCodeOf }             from '../../testing/CodeApprovalQueue.ts';
import { hardResetTo, revisionMissing } from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }               from '../../testing/RecordedGit.ts';
import { describeWhenGitIsRecorded }    from '../../testing/ToolGuard.ts';
import { AirlockAnswerSets }            from './testing/AirlockAnswerSets.ts';
import {
  createRecordedAirlocksHarness,
  finishMergeAgent,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness
} from './testing/AirlocksHarness.ts';

const recordedGit = useRecordedGit();

const { TICKET_TIP, MERGED_TIP, MERGED_TREE } = RECORDED_AIRLOCK_IDS;
const MEASURED_CHANGE_LINES = 3;

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

function applyEdits(current: AirlocksHarness, edits: readonly DraftEdit[]): void {
  current.board.editPipelineDraft({
    by: 'user', through: 'api', revision: null, edits: [...edits]
  }, () => null, HARNESS_AT);
  current.board.updatePipeline({ through: 'api', appliesUnchangedFirstDraft: false }, HARNESS_AT);
}

/** Merge approval on, Approve the code asking again past `thresholdLines`, and ticket `001` reviewed and approved at its branch tip. */
function approvedHarness(thresholdLines: number): AirlocksHarness {
  const current = createRecordedAirlocksHarness([{ id: '001' }]);
  current.board.setApproval('merge', true, HARNESS_AT);
  const codeApproval = current.board.appliedPipeline()?.definition.mergePhase.codeApproval;
  applyEdits(current, [{
    kind: 'save-approval-step', stepKey: 'approve-the-code', name: codeApproval?.name ?? 'Approve the code', askedAgainAfterMergeThresholdLines: thresholdLines,
  }]);
  const review = current.board.launchJob({
    kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
  }, HARNESS_AT);
  current.board.endJob(review.job.id, { outcome: 'reviewed' }, HARNESS_AT);
  approveTheCodeOf(current.board, '001', HARNESS_AT, TICKET_TIP);
  return current;
}

/** The conflict at the merge-in goes to the reviewer, who resolves it as `MERGED_TIP`; the merged tree's gate passes. */
async function resolvedAtTheMerge(current: AirlocksHarness): Promise<void> {
  recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));
  await current.slots.sweep();
  recordedGit.answerFrom([...AirlockAnswerSets.resolvedAndMerged(), ...AirlockAnswerSets.agentChangeOfThreeLines]);
  finishMergeAgent(current, {
    outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
  });
  await current.slots.sweep();
}

function askedAgainRecords(current: AirlocksHarness): unknown[] {
  return current.board.logRecordsSoFar().filter((record) => record.kind === 'code-asked-again').map((record) => record.fields);
}

describeWhenGitIsRecorded('an agent\'s change at the merge of approved code', () => {
  test('over Approve the code\'s threshold is asked again, measured, its merged tree kept on the branch', async () => {
    harness = approvedHarness(MEASURED_CHANGE_LINES - 1);
    await resolvedAtTheMerge(harness);

    expect(askedAgainRecords(harness)).toEqual([expect.objectContaining({
      because: 'agent-change-at-the-merge', changedLines: MEASURED_CHANGE_LINES, thresholdLines: MEASURED_CHANGE_LINES - 1, mergeCommit: MERGED_TIP,
    })]);
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('in-review');
    expect(harness.mergeJob()).toBeUndefined();
  });

  test('under or at the threshold lands, nothing asked again', async () => {
    harness = approvedHarness(MEASURED_CHANGE_LINES);
    await resolvedAtTheMerge(harness);

    expect(askedAgainRecords(harness)).toEqual([]);
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
  });

  test('asked again and signed off anew at the merged commit lands with no gate run, the main line not moved', async () => {
    harness = approvedHarness(MEASURED_CHANGE_LINES - 1);
    await resolvedAtTheMerge(harness);
    const gatedBefore = harness.gatedTrees.length;

    approveTheCodeOf(harness.board, '001', HARNESS_AT, MERGED_TIP);
    recordedGit.answerFrom(AirlockAnswerSets.mainLineAnswersOf({
      ticketId: '001', repository: harness.repository, worktree: harness.worktreeOf('001'), branchTip: MERGED_TIP, branchTree: MERGED_TREE
    }).beforeTheMergeIn);
    await harness.slots.sweep();

    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
    expect(harness.gatedTrees).toHaveLength(gatedBefore);
  });

  test('whose merged head git cannot read once its gate passed is refused git-failed, nothing asked again', async () => {
    harness = approvedHarness(MEASURED_CHANGE_LINES - 1);
    const current = harness;
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));
    await current.slots.sweep();
    recordedGit.answerFrom(AirlockAnswerSets.resolvedAndMerged());
    current.settings.beforeGate = () => recordedGit.answerFrom([
      revisionMissing('HEAD'), revisionMissing('MERGE_HEAD'), ...hardResetTo(TICKET_TIP), ...AirlockAnswerSets.resolvedAndMerged(), ...AirlockAnswerSets.agentChangeOfThreeLines,
    ]);
    finishMergeAgent(current, {
      outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
    });
    await current.slots.sweep();

    expect(askedAgainRecords(current)).toEqual([]);
    expect(current.board.logRecordsSoFar().filter((record) => record.kind === 'job-ended').map((record) => record.fields))
      .toContainEqual(expect.objectContaining({ cause: 'git-failed' }));
    expect(current.board.tickets()[0]?.frontmatter.status).toBe('in-review');
  });
});

describeWhenGitIsRecorded('the landing of approved code', () => {
  test('whose head\'s tree git cannot read once the slot\'s gate judged it is refused git-failed, landing nothing', async () => {
    harness = approvedHarness(MEASURED_CHANGE_LINES);
    const current = harness;
    const answersOf = (headTree: string | null): ReturnType<typeof AirlockAnswerSets.mainLineAnswersOf> => AirlockAnswerSets.mainLineAnswersOf({
      ticketId: '001', repository: current.repository, worktree: current.worktreeOf('001'), headTree
    });
    recordedGit.answerFrom(answersOf(RECORDED_AIRLOCK_IDS.TICKET_TREE).beforeTheMergeIn);
    current.settings.beforeGate = () => recordedGit.answerFrom(answersOf(null).beforeTheMergeIn);

    await current.slots.sweep();

    expect(current.board.tickets()[0]?.frontmatter.status).toBe('in-review');
    expect(current.board.logRecordsSoFar().filter((record) => record.kind === 'job-ended').map((record) => record.fields))
      .toContainEqual(expect.objectContaining({ cause: 'git-failed' }));
    expect(recordedGit.flowCalls().filter((asked) => asked[0] === 'merge' && asked[1] === '--ff-only')).toEqual([]);
  });
});
