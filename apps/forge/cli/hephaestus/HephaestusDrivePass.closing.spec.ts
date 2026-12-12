/**
 * The run's closing end to end, behind the Talos boundary: an empty board set up to version 1 on "Spec, then plan", one ticket's spec and
 * plan agents with User's approvals, the builder told version 1's Build gates, the review and Approve the code, to the landing.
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
import { CLOSING_TICKET_ID }                                 from '../testing/ClosingWalk.ts';
import { createClosingWalkToTheBuild }                       from '../testing/ClosingWalkToTheBuild.ts';
import { createSetupWalk, setupWalkDriveOf }                 from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase, run } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);
const closingWalk = createClosingWalkToTheBuild(drive, world, walk);
const { documentAgentLaunches, loggedFieldsOf, ticketStatus } = closingWalk;

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the closing end to end', () => {
  test('an empty board set up to version 1 takes one ticket through its spec, its plan, its build, its review and Approve the code to its landing', async () => {
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    expect(readPipelineVersions(workspace).verdict).toBe('absent');
    await closingWalk.applyVersionOne();
    expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
    const versions = readPipelineVersions(workspace);
    expect(versions.verdict === 'readable' ? versions.versions.map((version) => version.versionNumber) : []).toEqual([1]);

    const pass = await closingWalk.fileTheTicketAndAskItsSpec();
    await closingWalk.untilTheSpecIsApplied(pass);

    expect(documentAgentLaunches().map((entry) => entry.fields['role'])).toEqual(['spec-agent']);
    expect(loggedFieldsOf('ticket-document-proposal-settled')).toEqual([expect.objectContaining({ document: 'spec', state: 'applied' })]);
    expect(loggedFieldsOf('ticket-document-versioned')).toEqual([expect.objectContaining({ document: 'spec', number: 2, author: 'agent' })]);
    const shown = (await run(['ticket', 'show', CLOSING_TICKET_ID])).outputText();
    expect(shown).toContain('moves by hand offered:');
    expect(shown).toContain(`past approve-the-spec: forge ticket move-past-approval ${CLOSING_TICKET_ID} --reason "<why>"`);

    await closingWalk.signOffTheSpecUntilThePlan(pass);
    expect(documentAgentLaunches().map((entry) => entry.fields['role'])).toEqual(['spec-agent', 'plan-agent']);
    expect(ticketStatus()).toBe('draft');

    await closingWalk.signOffThePlan();
    expect(ticketStatus()).toBe('committed');
    buildCase.sessionStepsOfReportTitle = {
      ...buildCase.sessionStepsOfReportTitle,
      'builder report':  drive.buildingSession('constitution tree changed'),
      'reviewer report': drive.reviewerHoldingEveryClaim(),
    };
    await drive.passUntil(pass, () => drive.loggedEntries('code-review-started').length > 0, 'the review of the code at Approve the code');
    const [builderLaunch] = buildCase.launchRequests.filter((request) => (request.reportSchema as { title?: string } | null)?.title === 'builder report');
    expect(builderLaunch?.firstMessage).toContain('1. `types`: `bun run typecheck` (in `apps`)\n   Network: none.');
    expect(builderLaunch?.firstMessage).toContain('2. `tests`: `bun test`\n   Network: `registry.npmjs.org`.');
    expect(loggedFieldsOf('pipeline-step-ran').filter((fields) => fields['stepKind'] === 'gate').map((fields) => [fields['stepName'], fields['gateId']]))
      .toEqual([['types', 'gate-1'], ['tests', 'gate-2']]);

    await run(['code', 'approve', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => ticketStatus() === 'delivered', 'the landing');
    expect(drive.loggedEntries('job-ended').map((entry) => entry.fields['outcome'])).toEqual(['committed', 'closed', 'closed', 'closed', 'built', 'reviewed', 'landed']);
    expect(loggedFieldsOf('sign-off').map((fields) => fields['approval'])).toEqual(['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-code']);
  });
});
