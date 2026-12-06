/**
 * "Update pipeline" over board documents through the main line's Airlock. What matters: the draft's documents are one job's one commit,
 * landed ungated, and the next version records it in the landing's hold; a dirty main checkout holds the update and a moved constitution
 * refuses it, neither writing a version. A copy commits its origin beside it, a later write leaves that origin, and its return removes both.
 */
import { existsSync } from 'node:fs';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocument }                    from '../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { useRecordedGit, type RecordedGitStage } from '../../testing/RecordedGit.ts';
import {
  createRecordedAirlocksHarness,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness
} from './testing/AirlocksHarness.ts';
import {
  commitWorktreeOf,
  CONSTITUTION_COMMIT_IDS,
  ConstitutionCommitAnswers,
  PLANTED_MERGE_GATE,
  SEVERAL_FILES_SUBJECT,
  type ConstitutionCommitWalk
} from './testing/ConstitutionCommitAnswers.ts';

const recordedGit = useRecordedGit();

const { MAIN_TIP } = RECORDED_AIRLOCK_IDS;
const { COMMITTED_TIP, OTHER_BLOB } = CONSTITUTION_COMMIT_IDS;

const CONSTITUTION: BoardDocument = { kind: 'constitution' };

const HOOK_INSTRUCTIONS: BoardDocument = { kind: 'hook-instructions', hookId: 'hook-1' };

const BOTH_PATHS = ['forge/constitution.md', 'forge/agents/hook-1.md'];

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

/** A pipeline applied, then a draft that adds an agent hook and writes its instructions and the constitution, neither on main, and the update asked. */
function harnessWithAWaitingUpdate(): AirlocksHarness {
  const current = createRecordedAirlocksHarness([]);
  harness = current;
  const { board } = current;
  board.addGate({ name: PLANTED_MERGE_GATE, run: 'bun test' }, HARNESS_AT, ['merge']);
  board.editPipelineDraft({
    by:       'user',
    through:  'api',
    revision: null,
    edits:    [
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check') },
      { kind: 'write-board-document', document: CONSTITUTION, markdown: '# Example Agency\n' },
      { kind: 'write-board-document', document: HOOK_INSTRUCTIONS, markdown: '# Architecture check\n' },
    ],
    boardDocumentsOnTheMainLine: [{ document: CONSTITUTION, onMainLine: null }, { document: HOOK_INSTRUCTIONS, onMainLine: null }],
  }, () => null, HARNESS_AT);
  board.askPipelineUpdate('api', () => null);
  return current;
}

function walkOf(current: AirlocksHarness, changes: Partial<ConstitutionCommitWalk> = {}): RecordedGitStage {
  return ConstitutionCommitAnswers.constitutionCommitAnswersOf({
    repository: current.repository, jobId: 'J1', mainTip: MAIN_TIP, committedTip: COMMITTED_TIP, mainBlob: null, constitutionPaths: BOTH_PATHS, ...changes
  });
}

function fieldsOf(current: AirlocksHarness, kind: string): unknown[] {
  return current.board.logRecordsSoFar().filter((record) => record.kind === kind).map((record) => ('fields' in record ? record.fields : null));
}

describe('an update whose board documents main lacks', () => {
  test('commits them in one constitution-commit job, lands it ungated and writes the next version with that commit', async () => {
    const current = harnessWithAWaitingUpdate();
    current.settings.gateOutcome = 'failed';
    const baseVersionNumber = current.board.appliedPipelineVersion()?.versionNumber ?? 0;
    recordedGit.answerFrom(walkOf(current));

    expect(await current.slots.sweep()).toEqual([]);

    expect(current.phases).toEqual(['committing', 'landing']);
    expect(current.gatedTrees).toEqual([]);
    expect(recordedGit.flowCalls().filter((asked) => asked.includes('commit'))).toEqual([['commit', '--no-verify', '-q', '-m', SEVERAL_FILES_SUBJECT]]);
    expect(fieldsOf(current, 'job-ended')).toEqual([expect.objectContaining({ outcome: 'committed', commit: COMMITTED_TIP })]);
    expect(current.board.pipelineRecordWrites().appliedVersion).toMatchObject({
      versionNumber: baseVersionNumber + 1, application: 'update-pipeline', appliedThrough: 'api', boardDocumentsCommit: COMMITTED_TIP,
    });
    expect(current.board.pipelineRecordWrites().appliedVersion?.definition.hookPoints['after-the-build']).toHaveLength(1);
    expect(current.board.pipelineDraft()).toBeNull();
    expect(current.board.jobs()).toEqual([]);
    expect(existsSync(commitWorktreeOf(current.repository, 'J1'))).toBe(false);
  });
});

describe('a main line that stops the update\'s commit', () => {
  test('a dirty main checkout holds the update with its files, and writes no version', async () => {
    const current = harnessWithAWaitingUpdate();
    const baseVersionNumber = current.board.appliedPipelineVersion()?.versionNumber ?? 0;
    recordedGit.answerFrom(walkOf(current, { mainCheckout: 'constitution-modified', constitutionPath: 'forge/constitution.md' }));

    await current.slots.sweep();

    expect(current.board.pipelineDraft()?.updateRequest).toEqual({
      through: 'api', state: 'held', reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'], gitFailure: null
    });
    expect(current.board.appliedPipelineVersion()?.versionNumber).toBe(baseVersionNumber);
  });

  test('a document changed on main since the draft started refuses the update, and the draft keeps its changes', async () => {
    const current = harnessWithAWaitingUpdate();
    recordedGit.answerFrom(walkOf(current, { mainBlob: OTHER_BLOB }));

    await current.slots.sweep();

    expect(fieldsOf(current, 'job-ended')).toEqual([expect.objectContaining({ outcome: 'failed', cause: 'constitution-moved' })]);
    expect(current.board.pipelineDraft()?.updateRequest).toMatchObject({ state: 'refused', reason: 'constitution-moved' });
    expect(current.board.pipelineDraft()?.boardDocumentChanges).toHaveLength(2);
  });
});

describe('an update of a step\'s copy', () => {
  const BUILDER_COPY: BoardDocument = { kind: 'instructions-copy', agentStep: 'builder' };
  const COPY_PATHS = ['forge/agents/builder.md', 'forge/agents/copied-from/builder.md'];
  const DEFAULT_TEXT = '# Builder\n\n- Compose before you add a part.\n';
  const BOARD_TEXT = `${DEFAULT_TEXT}- Name things in full.\n`;

  function harnessWithACopy(mainHoldsTheCopy: boolean, edits: Parameters<AirlocksHarness['board']['editPipelineDraft']>[0]['edits']): AirlocksHarness {
    const current = createRecordedAirlocksHarness([]);
    harness = current;
    current.board.addGate({ name: PLANTED_MERGE_GATE, run: 'bun test' }, HARNESS_AT, ['merge']);
    const onMainLine = mainHoldsTheCopy ? { markdown: BOARD_TEXT, blob: CONSTITUTION_COMMIT_IDS.MAIN_BLOB } : null;
    current.board.editPipelineDraft({
      by:                          'user',
      through:                     'api',
      revision:                    null,
      edits,
      boardDocumentsOnTheMainLine: [{ document: BUILDER_COPY, onMainLine }],
      defaultInstructions:         [{ agentStep: 'builder', markdown: DEFAULT_TEXT, contentHash: 'c4d9'.repeat(16) }],
    }, () => null, HARNESS_AT);
    current.board.askPipelineUpdate('api', () => null);
    return current;
  }

  test('commits the copy and its origin in the one commit', async () => {
    const current = harnessWithACopy(false, [
      { kind: 'copy-instructions', agentStep: 'builder' },
      { kind: 'write-board-document', document: BUILDER_COPY, markdown: BOARD_TEXT },
    ]);
    recordedGit.answerFrom(walkOf(current, { constitutionPaths: COPY_PATHS }));

    await current.slots.sweep();

    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', ...COPY_PATHS]);
    expect(current.board.pipelineRecordWrites().appliedVersion).toMatchObject({ boardDocumentsCommit: COMMITTED_TIP });
  });

  test('taken back to the default removes the copy and its origin in the one commit', async () => {
    const current = harnessWithACopy(true, [{ kind: 'return-instructions-to-default', agentStep: 'builder' }]);
    current.settings.mainConstitution = { verdict: 'read', constitution: { path: COPY_PATHS[0] ?? '', markdown: BOARD_TEXT, blob: CONSTITUTION_COMMIT_IDS.MAIN_BLOB } };
    recordedGit.answerFrom(walkOf(current, { constitutionPaths: COPY_PATHS, mainBlob: CONSTITUTION_COMMIT_IDS.MAIN_BLOB, removedPaths: COPY_PATHS }));

    await current.slots.sweep();

    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', ...COPY_PATHS]);
    expect(fieldsOf(current, 'job-ended')).toEqual([expect.objectContaining({ outcome: 'committed', commit: COMMITTED_TIP })]);
    expect(current.board.pipelineRecordWrites().appliedVersion).toMatchObject({ boardDocumentsCommit: COMMITTED_TIP });
  });

  test('written again once the main line holds it commits the copy alone, and its origin stays as the earlier update committed it', async () => {
    const [copyPath = '', originPath = ''] = COPY_PATHS;
    const current = harnessWithACopy(true, [{ kind: 'write-board-document', document: BUILDER_COPY, markdown: `${BOARD_TEXT}- Keep each file small.\n` }]);
    current.settings.mainConstitution = { verdict: 'read', constitution: { path: copyPath, markdown: BOARD_TEXT, blob: CONSTITUTION_COMMIT_IDS.MAIN_BLOB } };
    recordedGit.answerFrom(walkOf(current, { constitutionPaths: [copyPath], mainBlob: CONSTITUTION_COMMIT_IDS.MAIN_BLOB }));

    await current.slots.sweep();

    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', copyPath]);
    expect(recordedGit.flowCalls().flat().some((argument) => argument.includes(originPath))).toBe(false);
    expect(current.board.pipelineRecordWrites().appliedVersion).toMatchObject({ boardDocumentsCommit: COMMITTED_TIP });
  });
});
