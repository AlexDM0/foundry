/**
 * Stage 8's end to end behind the Talos boundary: an empty board walks Billing, Research, Constitution and Pipeline to "Apply pipeline",
 * which commits exactly the draft's listed files and stores version 1 with its channel; the first builder gets version 1's Build gates.
 * The pipeline agent a pass launches gets its first message through unforced wakes alone, as a running Hephaestus's sweep makes them.
 */
import { existsSync } from 'node:fs';
import { join }       from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { jobFolderIn }                                       from '../../src/services/hephaestus/HephaestusFiles.ts';
import { localStoreLayoutOf }                                from '../../src/services/tracker/LocalStoreLayout.ts';
import { readBoardSettings, readPipelineVersions }           from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                  from '../../src/services/tracker/Workspace.ts';
import { type FakeAgentStep, fakeStartedLine }               from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                         from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { createSetupWalk, setupWalkDriveOf }                 from '../testing/SetupWalk.ts';
import { storedProgressOf }                                  from '../testing/StoredProgress.ts';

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

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a board set up end to end', () => {
  test('an empty board walks the five steps to Apply, which commits exactly its listed files and stores version 1, and the first builder runs on it', async () => {
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    expect([readPipelineVersions(workspace).verdict, existsSync(localStoreLayoutOf(workspace).pipelineSetupRecordPath)]).toEqual(['absent', false]);

    await walk.startAtBilling();
    await walk.walkResearch();
    await walk.walkConstitution();
    await walk.walkPipeline();
    const listed = walk.setupDraft().boardDocumentChanges.map(({ document }) => document);
    expect(listed).toEqual([{ kind: 'constitution' }]);

    await walk.applyAndLand();

    expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
    expect(walk.commitSubjects()).toEqual(['Add the repository constitution']);
    expect(recordedGit.flowCalls()).toContainEqual(['rev-parse', '--verify', '--quiet', '--end-of-options', '<main tip>:forge/constitution.md']);
    const versions = readPipelineVersions(workspace);
    expect(versions.verdict === 'readable' ? versions.versions : []).toMatchObject([{
      versionNumber: 1, application: 'apply-pipeline', appliedThrough: 'command-line', boardDocumentsCommit: 'd'.repeat(40)
    }]);
    const boardSettings = { billing: { mode: 'subscription' }, agent: { program: { pinned: process.execPath } } };
    expect(readBoardSettings(workspace)).toMatchObject({ verdict: 'readable', boardSettings });
    expect(existsSync(localStoreLayoutOf(workspace).pipelineSetupRecordPath)).toBe(false);
    expect(existsSync(localStoreLayoutOf(workspace).pipelineDraftRecordPath)).toBe(false);
    expect(storedProgressOf(buildCase.repositoryDirectory).hephaestusState).toBe('running');

    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    await walk.untilTheFirstBuilderLaunches();

    const [builderLaunch] = buildCase.launchRequests.filter((request) => (request.reportSchema as { title?: string } | null)?.title === 'builder report');
    expect(builderLaunch?.firstMessage).toContain('Build gates runs next on your commits. Its gates are your definition of done');
    expect(builderLaunch?.firstMessage).toContain('1. `types`: `bun run typecheck` (in `apps`)\n   Network: none.');
    expect(builderLaunch?.firstMessage).toContain('2. `tests`: `bun test`\n   Network: `registry.npmjs.org`.');
  });
});

// A session that reads stream input prints nothing before its first message, so no event of its child moves the board's fingerprint.
const SESSION_SILENT_UNTIL_ITS_FIRST_MESSAGE: readonly FakeAgentStep[] = [{ kind: 'await-line' }, { kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }];

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the pipeline agent\'s first message', () => {
  test('reaches a silent session a pass launched through unforced wakes alone, though the launch came after that pass\'s deliveries', async () => {
    await run(['pipeline', 'setup', '--agent', process.execPath, '--billing', 'subscription']);
    const agentJobId = String(walk.setupRecord().agentJobId);
    const marker = join(jobFolderIn(requireWorkspace(buildCase.repositoryDirectory).trackerDirectory, agentJobId), 'first-message-1.sent');
    const drivePass = await drive.drivePassPlaying(SESSION_SILENT_UNTIL_ITS_FIRST_MESSAGE);
    try {
      await waitUntil(async () => {
        drivePass.wake();
        await drivePass.idle();
        return existsSync(marker);
      }, 'the first message taken by the pipeline agent\'s Talos');
    } finally {
      await drivePass.stop();
    }
  });
});
