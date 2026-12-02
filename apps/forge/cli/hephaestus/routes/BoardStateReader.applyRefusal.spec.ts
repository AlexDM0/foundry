/**
 * The Apply refusal of the board document Hephaestus serves, read from a store holding an open setup. What matters: the served
 * `applyRefusal` is the verdict `requestApply` gives on the same store, so an open question is served as `setup-question-open` and the
 * refusal is `null` once User answers it.
 */
import { writeFileSync } from 'node:fs';

import { afterAll, expect, test } from 'bun:test';

import { PipelineFile }                                   from '../../../src/adapters/pipeline/PipelineFile.ts';
import type { Pipeline }                                  from '../../../src/domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetupOpening }                      from '../../../src/domain/tracker-model/@types/PipelineSetup.ts';
import { BoardDocumentAssembly }                          from '../../../src/services/hephaestus/BoardDocumentAssembly.ts';
import type { BoardStore }                                from '../../../src/services/store/BoardStore.ts';
import { createLocalFilesBoardStore }                     from '../../../src/services/store/LocalFilesBoardStore.ts';
import { localStoreLayoutOf }                             from '../../../src/services/tracker/LocalStoreLayout.ts';
import { workspacePathsFor }                              from '../../../src/services/tracker/Workspace.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                        from '../../../src/testing/LockTakers.ts';
import { nativePlatformPorts }                            from '../../../src/testing/NativePlatformPorts.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../../src/testing/ScratchWorkspace.ts';
import { talosChildReadingsWith }                         from '../../../src/testing/TalosChildReadings.ts';
import { createCapturedCommandContext }                   from '../../testing/CapturedCommandContext.ts';
import { readBoardState }                                 from './BoardStateReader.ts';

const STARTED_AT = '2026-11-21T09:00:00+01:00';
const CHANGED_AT = '2026-11-21T10:00:00+01:00';
const FROZEN_NOW = new Date('2026-11-21T11:00:00+01:00');

const STORED_PIPELINE: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [{ name: 'test', run: 'bun test' }],
  phases:  { build: ['test'], review: [], merge: ['test'] },
};

const UPDATE_OPENING: PipelineSetupOpening = {
  mode: 'update', billing: { mode: 'subscription' }, agent: null, replacesUnreadablePipeline: false, mainConstitution: null, storedAnnotations: []
};

const repositoryDirectory = createScratchDirectory('board-state-apply-refusal');
afterAll(() => removeScratchDirectory(repositoryDirectory));

const workspace = workspacePathsFor(repositoryDirectory);

async function storeWithAnOpenUpdate(): Promise<{ store: BoardStore; setupId: string }> {
  const store = createLocalFilesBoardStore({ workspace, now: () => FROZEN_NOW, lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  await store.initialise({ project: 'Example Agency', startedAt: STARTED_AT, trackerId: 'example-tracker' });
  writeFileSync(localStoreLayoutOf(workspace).pipelineRecordPath, PipelineFile.contentsOf(STORED_PIPELINE));
  const opened = await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (transaction) => transaction.board.openSetup(UPDATE_OPENING, transaction.at).setup.setupId,
  });
  return { store, setupId: opened.result };
}

async function askAQuestion(store: BoardStore, setupId: string): Promise<string> {
  const asked = await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (transaction) => transaction.board.askSetupQuestion(setupId, {
      step: 'design', subject: null, question: 'Run the tests on merge?', context: '', optionTexts: ['Yes', 'No'], recommendedLetters: ['a'], multiple: false
    }, transaction.at).setup.questions.at(-1)?.questionId ?? '',
  });
  return asked.result;
}

async function answer(store: BoardStore, setupId: string, questionId: string): Promise<void> {
  await store.transactions.transact({
    at:     CHANGED_AT,
    mutate: (transaction) => {
      transaction.board.answerSetupQuestion(setupId, questionId, { letters: ['a'] }, transaction.at);
    },
  });
}

function servedPipelineSetupOf(store: BoardStore) {
  const read = readBoardState({
    context:       createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW }),
    workspace,
    boardReads:    store.reads,
    boardChildren: talosChildReadingsWith(nativePlatformPorts(), workspace.trackerDirectory),
    notices:       () => [],
    hephaestus:    () => ({
      state: 'serving', url: null, generation: null, codeVersion: 'code-example', installVersion: 1, restartWarning: null, unreadableFiles: []
    }),
  });
  return BoardDocumentAssembly.boardDocumentOf({ ...read, now: FROZEN_NOW }).pipelineSetup;
}

test('an open question is served as the Apply refusal setup-question-open, and none once User answers it', async () => {
  const { store, setupId } = await storeWithAnOpenUpdate();

  const questionId = await askAQuestion(store, setupId);
  const refused = servedPipelineSetupOf(store);

  expect(refused?.applyRefusal?.code).toBe('setup-question-open');
  expect(refused?.applyRefusal?.fields).toEqual({ setupId, questionIds: [questionId] });

  await answer(store, setupId, questionId);

  expect(servedPipelineSetupOf(store)?.applyRefusal).toBeNull();
});
