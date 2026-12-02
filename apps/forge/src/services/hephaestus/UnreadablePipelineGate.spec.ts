/**
 * The gate run on a merged tree when `pipeline.json` cannot be read: an older or malformed file ends the run `cannot-run` and holds the merge,
 * never passing as a pipeline with no gates; a readable file, or none, is gated as before, read through the store's judged reading.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import { UNREADABLE_PIPELINE_STEP, unreadablePipelineGateOf } from '../../adapters/gate-outcome/UnreadablePipelineGate.ts';
import { PipelineDefinitionUtil }                             from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                            from '../../testing/LockTakers.ts';
import { createScratchDirectory, removeScratchDirectory }     from '../../testing/ScratchWorkspace.ts';
import { createLocalFilesBoardStore }                         from '../store/LocalFilesBoardStore.ts';
import { workspacePathsFor }                                  from '../tracker/Workspace.ts';

const STARTED_AT = '2026-11-17T09:00:00+01:00';
const CHANGED_AT = '2026-11-17T10:00:00+01:00';

describe('a merged-tree gate run on a stored pipeline it cannot read', () => {
  test('the step names the stored pipeline, never the file it is kept in', () => {
    expect(UNREADABLE_PIPELINE_STEP).toBe('stored-pipeline');
  });

  test('an older file ends the run cannot-run at the stored pipeline\'s step, with no stamp', () => {
    expect(unreadablePipelineGateOf({ verdict: 'older', location: 'pipeline-versions/1.json' })).toEqual({
      outcome: 'cannot-run', step: UNREADABLE_PIPELINE_STEP, output: 'older', stamp: null
    });
  });

  test('a malformed file ends the run cannot-run with the reason it is malformed', () => {
    expect(unreadablePipelineGateOf({ verdict: 'malformed', location: 'pipeline-versions/1.json', problem: { code: 'not-a-list', field: 'gates' } }))
      .toEqual({
        outcome: 'cannot-run', step: UNREADABLE_PIPELINE_STEP, output: 'gates is not a list', stamp: null
      });
  });

  test('a readable file, or no file, runs its gates as before', () => {
    expect(unreadablePipelineGateOf({ verdict: 'absent' })).toBeNull();
    const appliedPipeline = { definition: PipelineDefinitionUtil.defaultDefinitionOf(), boardSettings: { formatVersion: 1 as const } };
    expect(unreadablePipelineGateOf({ verdict: 'readable', appliedPipeline })).toBeNull();
  });
});

describe('the merged-tree gate of a tracker whose stored pipeline holds entities', () => {
  let repositoryRoot = '';

  beforeEach(() => {
    repositoryRoot = createScratchDirectory('unreadable-pipeline-gate');
    // Finding the project's prefix runs no git, so the repository is its planted `.git` folder.
    mkdirSync(join(repositoryRoot, '.git'));
  });

  afterEach(() => {
    removeScratchDirectory(repositoryRoot);
  });

  test('answers the stored pipeline\'s step, as the pass\'s own write reads that pipeline as older', async () => {
    const workspace = workspacePathsFor(repositoryRoot);
    mkdirSync(workspace.trackerDirectory, { recursive: true });
    const store = createLocalFilesBoardStore({ workspace, now: () => new Date(Date.parse(CHANGED_AT)), lockTaker: LIVE_HOLDERS_LOCK_TAKER });
    await store.initialise({ project: 'Example Agency', startedAt: STARTED_AT, trackerId: 'example-tracker-root' });
    const pipelineWithEntities = {
      version:  5,
      prepare:  [],
      gates:    [],
      phases:   { build: [], review: [], merge: [] },
      entities: {
        web: {
          kind: 'app', home: ['/apps/web'], prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
        }
      },
    };
    writeFileSync(store.reads.locationOf({ record: 'pipeline' }), `${JSON.stringify(pipelineWithEntities, null, 2)}\n`);

    const gate = unreadablePipelineGateOf(store.reads.readAppliedPipeline());
    const openedOn = await store.transactions.transact({ at: CHANGED_AT, mutate: (transaction) => transaction.unreadablePipeline });

    expect(gate).toEqual({
      outcome: 'cannot-run', step: UNREADABLE_PIPELINE_STEP, output: 'older', stamp: null
    });
    expect(openedOn.result).toMatchObject({ verdict: 'older' });
  });
});
