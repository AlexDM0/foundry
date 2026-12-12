/**
 * A main line that moves under a setup's Apply, behind the Talos boundary. Moved once the snapshot was taken, the Apply commits on the new
 * tip by itself; moved once the Apply's job committed on the old tip, the landing refuses that job, and a fresh one commits on the new tip
 * and lands. Either way User applies once, version 1 records the commit on the new tip, and the setup ends.
 */
import { existsSync } from 'node:fs';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { localStoreLayoutOf }   from '../../src/services/tracker/LocalStoreLayout.ts';
import { readPipelineVersions } from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }     from '../../src/services/tracker/Workspace.ts';
import { nativePlatformPorts }  from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }       from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_CONSTITUTION_COMMIT_JOB_ID,
  RECORDED_FLOW_CONSTITUTION_RECOMMIT_JOB_ID,
  RECORDED_FLOW_PLACEHOLDERS,
  REPLAYED_OBJECT_IDS
} from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { createSetupWalk, setupWalkDriveOf }                 from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);

const { MAIN_TIP, MOVED_MAIN_TIP, MOVED_APPLY_TIP } = RECORDED_FLOW_PLACEHOLDERS;

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

async function walkToApply(): Promise<void> {
  await walk.startAtBilling();
  await walk.walkResearch();
  await walk.walkConstitution();
  await walk.walkPipeline();
}

/** The tip each constitution commit worktree was added on, in order. */
function commitWorktreeTips(): string[] {
  return recordedGit.flowCalls().filter((call) => call[0] === 'worktree' && call[1] === 'add' && (call[4] ?? '').includes('constitution-commits'))
    .map((call) => call.at(-1) ?? '');
}

function fastForwards(): string[] {
  return recordedGit.flowCalls().filter((call) => call[0] === 'merge' && call[1] === '--ff-only').map((call) => call.at(-1) ?? '');
}

function constitutionCommitEndings(): unknown[] {
  const commitJobIds = new Set(drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'constitution-commit').map((entry) => entry.jobId));
  return drive.loggedEntries('job-ended').filter((entry) => commitJobIds.has(entry.jobId)).map((entry) => ({ jobId: entry.jobId, ...entry.fields }));
}

function versionOne(): unknown {
  const versions = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
  return versions.verdict === 'readable' ? versions.versions : versions.verdict;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a main line that moved under a setup\'s Apply', () => {
  test('moved after the snapshot and before Apply, the constitution is committed on the new tip and lands, with no step of User\'s', async () => {
    await walkToApply();
    recordedGit.enterFlowStage('setup main moved', buildCase.repositoryDirectory);

    await walk.applyAndLand();

    expect(commitWorktreeTips()).toEqual([MOVED_MAIN_TIP]);
    expect(fastForwards()).toEqual([MOVED_APPLY_TIP]);
    expect(constitutionCommitEndings()).toEqual([
      expect.objectContaining({ jobId: RECORDED_FLOW_CONSTITUTION_COMMIT_JOB_ID, outcome: 'committed', commit: REPLAYED_OBJECT_IDS[MOVED_APPLY_TIP] }),
    ]);
    expect(versionOne()).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline', boardDocumentsCommit: REPLAYED_OBJECT_IDS[MOVED_APPLY_TIP] }]);
    expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
  });

  test('moved once the Apply\'s job committed on the old tip, that job ends and a fresh one commits on the new tip and lands', async () => {
    await walkToApply();
    recordedGit.enterFlowStage('setup apply before a main line move', buildCase.repositoryDirectory);

    await walk.applyAndLand();

    expect(commitWorktreeTips()).toEqual([MAIN_TIP, MOVED_MAIN_TIP]);
    expect(fastForwards()).toEqual([MOVED_APPLY_TIP]);
    expect(constitutionCommitEndings()).toEqual([
      expect.objectContaining({ jobId: RECORDED_FLOW_CONSTITUTION_COMMIT_JOB_ID, outcome: 'stopped', cause: 'target-moved' }),
      expect.objectContaining({ jobId: RECORDED_FLOW_CONSTITUTION_RECOMMIT_JOB_ID, outcome: 'committed', commit: REPLAYED_OBJECT_IDS[MOVED_APPLY_TIP] }),
    ]);
    expect(versionOne()).toMatchObject([{ versionNumber: 1, boardDocumentsCommit: REPLAYED_OBJECT_IDS[MOVED_APPLY_TIP] }]);
    expect(walk.committedPaths()).toEqual([['forge/constitution.md'], ['forge/constitution.md']]);
    expect(existsSync(localStoreLayoutOf(requireWorkspace(buildCase.repositoryDirectory)).pipelineSetupRecordPath)).toBe(false);
  });
});
