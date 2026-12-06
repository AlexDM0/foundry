/**
 * Stage 8's end to end of a setup come back to, behind the Talos boundary: a setup left at its third step, Constitution, with the pipeline
 * agent's question open, survives Hephaestus stopping and starting again; the record still stands at that step with the question open and
 * Continue held back, and once User answers it the setup walks on to an Apply that commits the constitution and stores version 1.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { readPipelineVersions }                              from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                  from '../../src/services/tracker/Workspace.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { createSetupWalk, SETUP_ID, setupWalkDriveOf }       from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase, run } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a setup come back to end to end', () => {
  test('a setup left at Constitution with a question open is found there after Hephaestus starts again, Continue held, and walks on to Apply', async () => {
    await walk.startAtBilling();
    await walk.walkResearch();
    await walk.draftTheConstitution();
    await walk.relayAsTheAgent(['pipeline', 'ask', '--', JSON.stringify({
      step: 'constitution', question: 'Do reviews read the code?', options: ['Yes', 'No'], recommended: ['a']
    })]);

    await walk.stop();
    await walk.startPass();

    const stepStates = { billing: 'done', research: 'done', constitution: 'in-progress' };
    expect(walk.setupRecord()).toMatchObject({ currentStep: 'constitution', shownStep: 'constitution', stepStates });
    expect(walk.setupRecord().questions.map(({ questionId, answer }) => ({ questionId, answer }))).toEqual([{ questionId: 'Q1', answer: null }]);
    const held = await walk.refusalOf(['pipeline', 'continue', SETUP_ID, 'constitution']);
    expect(held.exitCode).not.toBe(0);
    expect(held.errorText).toContain('did not continue the constitution step: answer 1 question of the step first');

    await run(['pipeline', 'answer', SETUP_ID, 'Q1', 'a']);
    await walk.untilTheAgentSessionIsLive();
    await walk.continueStep('constitution');
    await walk.walkPipeline();
    await walk.applyAndLand();

    expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
    const versions = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
    expect(versions.verdict === 'readable' ? versions.versions : []).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline', appliedThrough: 'command-line' }]);
  });
});
