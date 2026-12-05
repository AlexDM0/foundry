/**
 * Airlock merge's gate step in the merge train and a stale green's re-gate: "Run merge gates" off lands the merged tree with no gate run,
 * a red returns the work at most the gate step's count, a step that halts for User parks the ticket at its first red with no agent, and
 * "Re-review after a conflict" is off while the Review phase is off. Git answers from `testing/AirlockAnswerSets.ts`.
 */
import { join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { DraftEdit, SaveGateStepEdit }     from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { ancestryAsked }                        from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }                       from '../../testing/RecordedGit.ts';
import { AirlockAnswerSets, MOVED_AIRLOCK_IDS } from './testing/AirlockAnswerSets.ts';
import {
  createRecordedAirlocksHarness,
  finishMergeAgent,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness
} from './testing/AirlocksHarness.ts';
import { keptRedHandoffOf } from './testing/KeptRedHandoff.ts';

const recordedGit = useRecordedGit();

const { MOVED_BRANCH_TIP, MOVED_BRANCH_TREE } = MOVED_AIRLOCK_IDS;
const { MERGED_TIP } = RECORDED_AIRLOCK_IDS;

const EXAMPLE_THRESHOLD_LINES = 800;

const RESOLVED_REPORT = {
  outcome: 'resolved', resolvedFiles: [], notes: '', reportKind: null
};

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

/** The edits applied as the next version, as "Update pipeline" applies a draft. */
function applyEdits(current: AirlocksHarness, edits: readonly DraftEdit[]): void {
  current.board.editPipelineDraft({
    by: 'user', through: 'api', revision: null, edits: [...edits]
  }, () => null, HARNESS_AT);
  current.board.updatePipeline({ through: 'api', appliesUnchangedFirstDraft: false }, HARNESS_AT);
}

function gateStepFailing(stepKey: SaveGateStepEdit['stepKey'], name: string, whenAGateFails: NonNullable<SaveGateStepEdit['whenAGateFails']>): DraftEdit {
  return {
    kind: 'save-gate-step', stepKey, name, placedGateIds: [], whenAGateFails
  };
}

/** Airlock merge's dialog sends its re-review threshold too, kept as the applied version holds it. */
function airlockMergeFailing(current: AirlocksHarness, whenAGateFails: NonNullable<SaveGateStepEdit['whenAGateFails']>): DraftEdit {
  const thresholdLines = current.board.appliedPipeline()?.definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines ?? 0;
  return { ...gateStepFailing('airlock-merge', 'Airlock merge', whenAGateFails), reReviewAfterConflictThresholdLines: thresholdLines } as DraftEdit;
}

/** Ticket `001` filed under version 2, the version the edit applies, since a ticket's gates and their counts are its own version's. */
function redMergedTreeHarness(whenAGateFails: NonNullable<SaveGateStepEdit['whenAGateFails']>): AirlocksHarness {
  const current = createRecordedAirlocksHarness([{ id: '001', pipelineVersion: 2 }]);
  applyEdits(current, [airlockMergeFailing(current, whenAGateFails)]);
  current.settings.gateOutcome = 'failed';
  recordedGit.answerFrom(AirlockAnswerSets.branchHoldingTheMainLine('001'));
  return current;
}

function kindsLogged(current: AirlocksHarness, kind: string): { jobId?: string; fields?: Record<string, unknown> }[] {
  return current.board.logRecordsSoFar().filter((record) => record.kind === kind) as { jobId?: string; fields?: Record<string, unknown> }[];
}

function mergeJobFolderOf(current: AirlocksHarness): string {
  return join(current.repository, '.example-tracker', 'jobs', current.mergeJob()?.id ?? '');
}

describe('Airlock merge with "Run merge gates" off', () => {
  test('lands the merged tree with no gate run, though a gate would have gone red', async () => {
    harness = createRecordedAirlocksHarness([{ id: '001', pipelineVersion: 2 }]);
    applyEdits(harness, [{ kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false }]);
    harness.settings.gateOutcome = 'failed';
    recordedGit.answerFrom(AirlockAnswerSets.mainLineAnswersOf({ ticketId: '001', repository: harness.repository, worktree: harness.worktreeOf('001') }).beforeTheMergeIn);

    await harness.slots.sweep();

    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
    expect(harness.gatedTrees).toEqual([]);
    expect(harness.settledGateTrees).toEqual([]);
    expect(kindsLogged(harness, 'gate-ran')).toEqual([]);
  });
});

describe('a red merged tree of an Airlock merge with its own count', () => {
  test('returns the work once with a count of 1, and parks the ticket at the second red', async () => {
    harness = redMergedTreeHarness({ kind: 'returns-the-work', atMostTimes: 1 });
    await harness.slots.sweep();
    expect(harness.mergeJob()?.airlock?.phase).toBe('fixing');
    expect(keptRedHandoffOf(mergeJobFolderOf(harness))).toMatchObject({ resume: 1, resumesAllowed: 1 });

    finishMergeAgent(harness, RESOLVED_REPORT);
    await harness.slots.sweep();

    expect(harness.board.airlockHolderOf('main')).toBeUndefined();
    expect(harness.board.tickets()[0]?.frontmatter.hold).toBe('parked:merge-gate-red');
  });

  test('parks the ticket at the first red where the step halts for User, launching no agent and returning no work', async () => {
    harness = redMergedTreeHarness({ kind: 'halts-for-you' });

    await harness.slots.sweep();

    expect(kindsLogged(harness, 'job-launched').filter((record) => record.fields?.['kind'] === 'merge-agent')).toEqual([]);
    expect(harness.board.airlockHolderOf('main')).toBeUndefined();
    expect(harness.board.tickets()[0]?.frontmatter.hold).toBe('parked:merge-gate-red');
    expect(harness.board.decisions().map((decision) => decision.kind)).toEqual(['parked']);
  });
});

describe('a stale green\'s re-gate that goes red', () => {
  /**
   * Ticket `001`, filed under version 2, queued with a branch that moved since its green, its last review ended unless absent, and Review
   * gates as `edits` leave them.
   */
  function staleGreenHarness(edits: readonly DraftEdit[], review: 'ended' | 'absent' = 'ended'): { current: AirlocksHarness; reviewJobId: string } {
    const current = createRecordedAirlocksHarness([{ id: '001', pipelineVersion: 2 }]);
    applyEdits(current, edits);
    recordedGit.answerFrom(AirlockAnswerSets.mainLineAnswersOf({
      ticketId: '001', repository: current.repository, worktree: current.worktreeOf('001'), branchTip: MOVED_BRANCH_TIP, branchTree: MOVED_BRANCH_TREE
    }).beforeTheMergeIn);
    current.settings.gateOutcome = 'failed';
    if (review === 'absent') return { current, reviewJobId: '' };
    const launched = current.board.launchJob({
      kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, HARNESS_AT);
    current.board.endJob(launched.job.id, { outcome: 'reviewed' }, HARNESS_AT);
    return { current, reviewJobId: launched.job.id };
  }

  test('parks the ticket at once where Review gates halt for User', async () => {
    const { current } = staleGreenHarness([gateStepFailing('review-gates', 'Review gates', { kind: 'halts-for-you' })]);
    harness = current;

    await harness.slots.sweep();

    expect(harness.board.tickets()[0]?.frontmatter.hold).toBe('parked:gate-halts-for-you');
    expect(harness.board.decisions().map((decision) => decision.kind)).toEqual(['parked']);
  });

  test('parks the ticket at once where Review gates halt for User, though no reviewer of the ticket ended to take the red', async () => {
    const { current } = staleGreenHarness([gateStepFailing('review-gates', 'Review gates', { kind: 'halts-for-you' })], 'absent');
    harness = current;

    await harness.slots.sweep();

    expect(harness.board.tickets()[0]?.frontmatter.hold).toBe('parked:gate-halts-for-you');
    expect(harness.board.decisions().map((decision) => decision.kind)).toEqual(['parked']);
  });

  test('writes the red handoff with Review gates\' count for the next reviewer', async () => {
    const { current, reviewJobId } = staleGreenHarness([gateStepFailing('review-gates', 'Review gates', { kind: 'returns-the-work', atMostTimes: 3 })]);
    harness = current;

    await harness.slots.sweep();

    expect(harness.board.tickets()[0]?.frontmatter.hold).toBeUndefined();
    expect(keptRedHandoffOf(join(harness.repository, '.example-tracker', 'jobs', reviewJobId, 'stale-green'))).toMatchObject({ resume: 1, resumesAllowed: 3 });
  });
});

describe('"Re-review after a conflict" with the Review phase off', () => {
  test('runs no conflict re-reviewer for a resolution above its threshold: the merged tree goes straight to the gates and lands', async () => {
    harness = createRecordedAirlocksHarness([{ id: '001' }], {}, false, { reReview: { thresholdLines: EXAMPLE_THRESHOLD_LINES } });
    const build = harness.board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, HARNESS_AT);
    harness.board.endJob(build.job.id, { outcome: 'built' }, HARNESS_AT);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));
    await harness.slots.sweep();
    harness.settings.resolutionLines = EXAMPLE_THRESHOLD_LINES + 1;
    recordedGit.answerFrom([...AirlockAnswerSets.resolvedAndMerged(), ancestryAsked(MERGED_TIP, 'HEAD', true)]);

    finishMergeAgent(harness, { ...RESOLVED_REPORT, resolvedFiles: ['shared.txt'] });
    await harness.slots.sweep();

    const launchedRoles = kindsLogged(harness, 'job-launched').filter((record) => record.fields?.['kind'] === 'merge-agent').map((record) => record.fields?.['role']);
    expect(launchedRoles).toEqual(['builder']);
    expect(harness.gatedPhases).toEqual(['merge']);
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
  });
});
