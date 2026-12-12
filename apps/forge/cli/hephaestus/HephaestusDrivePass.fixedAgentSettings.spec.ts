/**
 * Forge's fixed agents behind the Talos boundary: a proposal of a model for the product owner, the pipeline agent or the Assistant, or of a
 * pair for the Ticket step, is refused; beside a version whose agent steps a board sets run on another pair, a product owner and the Assistant
 * launch on forge's own, as the setup's pipeline agent did before any version. The Ticket step keeps its stored pair, the product owner's own.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { DraftEdit }                                    from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { DEFAULT_AGENT_PAIR_OF_STEP }                        from '../../src/domain/tracker-model/constants/PipelineDefaults.ts';
import { HatchInbox }                                        from '../../src/services/hephaestus/HatchInbox.ts';
import { readPipelineVersions }                              from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                  from '../../src/services/tracker/Workspace.ts';
import { DEFAULT_AGENT_PAIR_OF_ROLE }                        from '../../src/shared/constants/HephaestusLimits.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { runCommandLine }                                    from '../Main.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { createCapturedCommandContext }                      from '../testing/CapturedCommandContext.ts';
import { createSetupWalk, setupWalkDriveOf }                 from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase, run } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);

/** The pair every agent step of the setup's version runs on, which none of forge's fixed agents does. */
const STEP_PAIR = { model: 'haiku', effort: 'low' } as const;

const RE_REVIEW_THRESHOLD_LINES = 40;

/** Every agent step that holds a pair, the Ticket step keeping its stored one. */
const STEP_AGENTS_ON_THE_STEP_PAIR: readonly DraftEdit[] = [
  {
    kind: 'save-agent-step', stepKey: 'spec', name: 'Spec', ...STEP_PAIR
  },
  {
    kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', ...STEP_PAIR
  },
  {
    kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', ...STEP_PAIR
  },
  {
    kind: 'save-agent-step', stepKey: 'reviewer', name: 'Reviewer', ...STEP_PAIR
  },
  {
    kind: 'save-agent-step', stepKey: 're-review', name: 'Re-review', thresholdLines: RE_REVIEW_THRESHOLD_LINES, ...STEP_PAIR,
  },
];

/** Each fixed agent, named as a step of the draft would be. */
const FIXED_AGENT_STEP_KEYS = ['product-owner', 'pipeline-agent', 'assistant'] as const;

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

/** The pipeline agent's `pipeline propose` under its job, as its session runs it. */
async function proposalAsTheAgent(edits: readonly unknown[]): Promise<{ exitCode: number; errorText: string }> {
  const jobId = walk.setupRecord().agentJobId ?? '';
  const context = {
    ...createCapturedCommandContext({ currentDirectory: buildCase.repositoryDirectory, platformPorts: buildCase.ports }),
    job: {
      jobId, hatchDirectory: HatchInbox.hatchDirectoryOf(buildCase.repositoryDirectory, jobId), replyTries: 1, replyIntervalMilliseconds: 10
    },
  };
  const exitCode = await runCommandLine(['pipeline', 'propose', '--', JSON.stringify({ edits })], context);
  return { exitCode, errorText: context.errorText() };
}

function refusedProposals(): unknown[] {
  return drive.loggedEntries('hatch-applied').filter((entry) => entry.fields['commandKind'] === 'pipeline-draft-propose' && entry.fields['outcome'] === 'refused')
    .map((entry) => entry.fields['detail']);
}

function launchedJobIdOfKind(kind: string): string | undefined {
  return drive.loggedEntries('job-launched').find((entry) => entry.fields['kind'] === kind)?.jobId;
}

function launchPairOfKind(kind: string): { model: string; effort: string } | undefined {
  const jobId = launchedJobIdOfKind(kind);
  const launch = jobId === undefined ? undefined : buildCase.launchRequests.find((request) => request.launchFilesDirectory === drive.jobFolderOf(jobId));
  return launch === undefined ? undefined : { model: launch.model, effort: launch.effort };
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the agents forge runs on its fixed model and effort', () => {
  test('the pipeline agent\'s proposal of a model for a fixed agent is refused, so is one for the Ticket step, and the draft keeps none', async () => {
    await walk.startAtBilling();
    await walk.walkResearch();
    await walk.walkConstitution();
    const draftBefore = walk.setupDraft();

    const commandLineRefusals: { exitCode: number; errorText: string }[] = [];
    for (const stepKey of FIXED_AGENT_STEP_KEYS) {
      commandLineRefusals.push(await proposalAsTheAgent([{
        kind: 'save-agent-step', stepKey, name: 'Example fixed agent', ...STEP_PAIR
      }]));
    }
    await walk.relayAsTheAgent(['pipeline', 'propose', '--', JSON.stringify({
      edits: [{
        kind: 'save-agent-step', stepKey: 'ticket', name: 'Ticket', ...STEP_PAIR
      }]
    })]);

    expect(commandLineRefusals.every(({ exitCode }) => exitCode !== 0)).toBe(true);
    for (const { errorText } of commandLineRefusals) expect(errorText).toContain('edits[0].stepKey is missing or is not of its shape');
    expect(refusedProposals()).toEqual([{ kind: 'board-refusal', boardRefusal: { reason: 'draft-edit-field-not-of-its-step', stepKey: 'ticket', field: 'model' }, }]);
    expect(walk.setupDraft()).toEqual(draftBefore);
  });

  test('with every agent step a board sets on another pair, a product owner and the Assistant launch on forge\'s own, as the setup\'s pipeline agent did', async () => {
    await walk.startAtBilling();
    await walk.walkResearch();
    await walk.walkConstitution();
    await walk.walkPipeline(STEP_AGENTS_ON_THE_STEP_PAIR);
    await walk.applyAndLand();
    const versions = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
    const [{ definition } = { definition: null }] = versions.verdict === 'readable' ? versions.versions : [];
    expect(refusedProposals()).toEqual([]);
    expect(definition).toMatchObject({
      ticketPhase: { spec: STEP_PAIR, plan: STEP_PAIR, ticket: DEFAULT_AGENT_PAIR_OF_STEP.ticket },
      buildPhase:  { builder: STEP_PAIR },
      reviewPhase: { reviewer: STEP_PAIR, reReview: STEP_PAIR },
    });

    await run(['gate', 'assistant', 'on']);
    await run(['intake', '--', 'File a ticket to export the example roles']);
    const pass = await walk.startPass();
    const bothLaunched = (): boolean => launchPairOfKind('product-owner') !== undefined && launchPairOfKind('assistant') !== undefined;
    await drive.passUntil(pass, bothLaunched, 'the product owner\'s and the Assistant\'s launches');

    expect({
      pipelineAgent: launchPairOfKind('pipeline-agent'),
      productOwner:  launchPairOfKind('product-owner'),
      assistant:     launchPairOfKind('assistant'),
    }).toEqual({
      pipelineAgent: DEFAULT_AGENT_PAIR_OF_ROLE.pipelineAgent,
      productOwner:  DEFAULT_AGENT_PAIR_OF_ROLE.productOwner,
      assistant:     DEFAULT_AGENT_PAIR_OF_ROLE.assistant,
    });
  });
});
