/**
 * "Update pipeline" over board documents through the main line's Airlock. What matters: the documents the draft changes are one
 * `constitution-commit` job's one commit, landed with no gate, and the next version is written in the hold that lands it, recording that
 * commit; a dirty main checkout holds the update, a constitution moved on main refuses it, and neither writes a version.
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
  board.editPipelineDraft({
    by: 'user', through: 'api', revision: null, edits: [], updateWait: { kind: 'ask' }
  }, () => null, HARNESS_AT);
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
