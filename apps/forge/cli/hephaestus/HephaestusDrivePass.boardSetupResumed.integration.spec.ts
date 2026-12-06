/**
 * Stage 8's end to end of a setup come back to, on the real Talos, git playing recorded flow stages: a setup left at Constitution with a
 * question open is found there after Hephaestus starts again, Continue held, and walks on to Apply. The drive pass spec of the same name
 * plays it behind recorded Talos stages.
 */
import { expect, test } from 'bun:test';

import { readPipelineVersions }      from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }          from '../../src/services/tracker/Workspace.ts';
import { useRecordedGit }            from '../../src/testing/RecordedGit.ts';
import { useRealTalosSetupDrive }    from '../testing/RealTalosSetupDrive.ts';
import { createSetupWalk, SETUP_ID } from '../testing/SetupWalk.ts';

const END_TO_END_BOUND_MILLISECONDS = 180_000;

const recordedGit = useRecordedGit();
const drive = useRealTalosSetupDrive(recordedGit, () => walk.stop());
const walk = createSetupWalk(drive, recordedGit);

test('a setup left at Constitution with a question open is found there after Hephaestus starts again, Continue held, and walks on to Apply', async () => {
  await walk.startAtBilling();
  await walk.walkResearch();
  await walk.draftTheConstitution();
  await walk.relayAsTheAgent(['pipeline', 'ask', '--', JSON.stringify({
    step: 'constitution', question: 'Do reviews read the code?', options: ['Yes', 'No'], recommended: ['a']
  })]);

  await walk.stop();
  await walk.startPass();

  expect(walk.setupRecord()).toMatchObject({ currentStep: 'constitution', shownStep: 'constitution' });
  expect(walk.setupRecord().questions.map(({ answer }) => answer)).toEqual([null]);
  const held = await walk.refusalOf(['pipeline', 'continue', SETUP_ID, 'constitution']);
  expect(held.errorText).toContain('did not continue the constitution step: answer 1 question of the step first');

  await drive.run(['pipeline', 'answer', SETUP_ID, 'Q1', 'a']);
  await walk.untilTheAgentSessionIsLive();
  await walk.continueStep('constitution');
  await walk.walkPipeline();
  await walk.applyAndLand();

  expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
  const versions = readPipelineVersions(requireWorkspace(drive.repositoryDirectory()));
  expect(versions.verdict === 'readable' ? versions.versions : []).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline' }]);
}, END_TO_END_BOUND_MILLISECONDS);
