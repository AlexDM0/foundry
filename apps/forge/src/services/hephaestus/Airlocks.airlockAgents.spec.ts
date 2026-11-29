/**
 * The ticket's last worker in its Airlock: a merge-in conflict or a red merged tree goes to it as a `merge-agent` job of its role; a red gate resumes
 * that session until its resumes are spent and the ticket parks.
 * Git answers from `src/services/hephaestus/testing/AirlockAnswerSets.ts`.
 */
import { afterEach, expect, test } from 'bun:test';

import { useRecordedGit }            from '../../testing/RecordedGit.ts';
import { describeWhenGitIsRecorded } from '../../testing/ToolGuard.ts';

import { AirlockAnswerSets } from './testing/AirlockAnswerSets.ts';
import {
  createRecordedAirlocksHarness,
  finishMergeAgent,
  HARNESS_AT,
  type AirlocksHarness
} from './testing/AirlocksHarness.ts';
import { keptRedHandoffOf } from './testing/KeptRedHandoff.ts';

const recordedGit = useRecordedGit();

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

function redHarness(): AirlocksHarness {
  const current = createRecordedAirlocksHarness([{ id: '001' }]);
  current.settings.gateOutcome = 'failed';
  recordedGit.answerFrom(AirlockAnswerSets.branchHoldingTheMainLine('001'));
  return current;
}

function launchedRoles(current: AirlocksHarness): unknown[] {
  return current.board.logRecordsSoFar().flatMap((record) => (record.kind === 'job-launched' && record.fields.kind === 'merge-agent' ? [record.fields.role] : []));
}

/** Every fast-forward the Airlocks asked, the one call that moves a target's tip. */
function fastForwardCalls(): (readonly string[])[] {
  return recordedGit.flowCalls().filter((gitArguments) => gitArguments[0] === 'merge' && gitArguments.includes('--ff-only'));
}

describeWhenGitIsRecorded('a merge-in conflict', () => {
  test('goes to the ticket\'s reviewer in the Airlock worktree, with the conflicted files kept for its handover', async () => {
    harness = createRecordedAirlocksHarness([{ id: '001' }]);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));

    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({
      kind: 'merge-agent', role: 'reviewer', attempt: 1, ticketIds: ['001']
    });
    expect(harness.keptAirlockFacts.get(harness.mergeJob()?.id ?? '')).toEqual({ conflictedFiles: ['shared.txt'], leavesTheMergeOpen: false, filesResolvedBefore: [] });
    expect(harness.mergeJob()?.airlock?.phase).toBe('resolving');

    recordedGit.answerFrom(AirlockAnswerSets.resolvedAndMerged());
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
    expect(launchedRoles(harness)).toEqual(['reviewer']);
  });

  test.each([
    ['review', 'reviewer', false],
    ['review', 're-reviewer', true],
    ['build', 'builder', true],
  ] as const)('goes to the last worker from history, a %s job\'s %s, whatever the pipeline\'s review step', async (kind, role, hasReviewPhase) => {
    harness = createRecordedAirlocksHarness([{ id: '001' }], {}, hasReviewPhase);
    const worker = harness.board.launchJob({
      kind, role, ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, HARNESS_AT);
    harness.board.endJob(worker.job.id, { outcome: kind === 'build' ? 'built' : 'reviewed' }, HARNESS_AT);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));

    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({ kind: 'merge-agent', role });
  });

  test('settles no resolution on kept facts that cannot be read: system-file-unreadable opens once on the merge job, which waits', async () => {
    harness = createRecordedAirlocksHarness([{ id: '001' }]);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));
    await harness.slots.sweep();
    const mergeJobId = harness.mergeJob()?.id ?? '';
    harness.settings.airlockFactsUnreadable = true;

    recordedGit.answerFrom(AirlockAnswerSets.resolvedAndMerged());
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    await harness.slots.sweep();

    expect(harness.board.incidents().map((incident) => [incident.kind, incident.jobId, incident.facts['file']])).toEqual([
      ['system-file-unreadable', mergeJobId, `jobs/${mergeJobId}/airlock-facts.json`],
    ]);
    expect(harness.board.tickets()[0]?.frontmatter.status).not.toBe('delivered');
    expect(harness.mergeJob()?.airlock?.phase).toBe('resolving');
  });

  test('goes to the builder when no worker ended and the pipeline has no review phase', async () => {
    harness = createRecordedAirlocksHarness([{ id: '001' }], {}, false);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));

    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({ kind: 'merge-agent', role: 'builder' });
  });
});

describeWhenGitIsRecorded('a red merged tree', () => {
  test('resumes the reviewer with the red handoff, and resumes the same session again while resumes are left', async () => {
    harness = redHarness();
    await harness.slots.sweep();
    const agent = harness.mergeAgent();
    expect(agent).toMatchObject({ role: 'reviewer' });
    expect(harness.mergeJob()?.airlock?.phase).toBe('fixing');
    const mergeJobFolder = `${harness.repository}/.example-tracker/jobs/${harness.mergeJob()?.id ?? ''}`;
    expect(keptRedHandoffOf(mergeJobFolder)).toMatchObject({ name: 'tests', resume: 1, resumesAllowed: 2 });

    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: [], notes: '', reportKind: null
    });
    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({ id: agent?.id, state: 'interrupted', interruption: 'handoff-red' });
    expect(launchedRoles(harness)).toEqual(['reviewer']);
  });

  test('past the resumes ends the agent failed, aborts the merge, frees the slot and parks the ticket', async () => {
    harness = redHarness();
    await harness.slots.sweep();
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: [], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: [], notes: '', reportKind: null
    });
    await harness.slots.sweep();

    expect(harness.board.airlockHolderOf('main')).toBeUndefined();
    expect(harness.board.tickets()[0]?.frontmatter.hold).toBe('parked:merge-gate-red');
    expect(harness.board.decisions().map((decision) => decision.kind)).toEqual(['parked']);
    expect(recordedGit.flowCalls()).toContainEqual(['reset', '--hard', '--quiet', harness.tipOf('ticket-001')]);
    expect(fastForwardCalls()).toEqual([]);
  });
});

describeWhenGitIsRecorded('an agent whose session could not be resumed', () => {
  test('is replaced by a fresh agent of the same role and attempt, which spends no resume', async () => {
    harness = redHarness();
    await harness.slots.sweep();
    const replaced = harness.mergeAgent();
    harness.board.endJob(replaced?.id ?? '', { outcome: 'replaced', cause: 'resume-failed' }, HARNESS_AT);

    await harness.slots.sweep();

    const fresh = harness.mergeAgent();
    expect(fresh).toMatchObject({ role: 'reviewer', attempt: replaced?.attempt });
    expect(fresh?.id).not.toBe(replaced?.id);
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: [], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    expect(harness.mergeAgent()).toMatchObject({ id: fresh?.id, interruption: 'handoff-red' });
  });
});
