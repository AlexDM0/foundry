/**
 * The run's closing end to end, behind the Talos boundary: an empty board walks the setup's five steps to Apply and version 1 on the route
 * "Spec, then plan"; one ticket's spec agent proposes on User's spec, User approves the spec where a move by hand is offered, the plan agent
 * writes the plan alone, User approves it, the builder is told version 1's Build gates, the gates and the reviewer pass, User approves the
 * code, and the ticket lands on the main line that holds the constitution. Only the sessions and the lines' ends are fakes.
 */
import { randomUUID }               from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { writeHatchRequest }                                   from '../../src/adapters/hatch/HatchFolder.ts';
import { HatchFormatUtil }                                     from '../../src/adapters/hatch/utils/HatchFormatUtil.ts';
import { HatchInbox }                                          from '../../src/services/hephaestus/HatchInbox.ts';
import { JobArtifactFolder }                                   from '../../src/services/hephaestus/JobArtifactFolder.ts';
import { readPipelineVersions }                                from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                    from '../../src/services/tracker/Workspace.ts';
import type { ControlCommand }                                 from '../../src/shared/@types/ControlCommand.ts';
import { type FakeAgentStep, fakeResultLine, fakeStartedLine } from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                 from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                      from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                              from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }   from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive, type LoggedEntry }               from '../testing/BuildJobDrive.ts';
import {
  askTheSpecAgent,
  CLOSING_PIPELINE_EDITS,
  CLOSING_PLAN_PROPOSAL,
  CLOSING_SPEC_PROPOSAL,
  CLOSING_SPEC_TEXT,
  CLOSING_TICKET_ID
} from '../testing/ClosingWalk.ts';
import { createSetupWalk, setupWalkDriveOf } from '../testing/SetupWalk.ts';
import { storedTicketStateIn }               from '../testing/StoredTicketState.ts';

/** The illustration a plan delivers beside `plan.md`, which the plan agent leaves in its folder and hands over. */
const PLAN_ILLUSTRATION = { fileName: 'illustration-1.html', text: '<p>The sheet, one row per role.</p>\n' };

/** The board's two Build gates, as the setup's agent proposed them; each line ends green. */
const BUILD_GATE_LINES = ['bun run typecheck', 'bun test'];

/** The document agent proposes on its document in its turn and calls it ready, each request written to its Hatch folder. */
const DOCUMENT_AGENT_WORKS = 'document agent works';

const MESSAGES_A_SESSION_READS = 24;

/**
 * A document agent's session: its turn proposes and calls its document ready, and it answers the line its message is delivered on again
 * with a second result, so the session is idle and Hephaestus closes it.
 */
const DOCUMENT_AGENT_SESSION: readonly FakeAgentStep[] = [
  { kind: 'print', line: fakeStartedLine('fake-document-session') },
  { kind: 'shell', command: DOCUMENT_AGENT_WORKS },
  { kind: 'print', line: fakeResultLine(null) },
  { kind: 'await-line' },
  { kind: 'print', line: fakeResultLine(null) },
  ...Array.from({ length: MESSAGES_A_SESSION_READS }, () => ({ kind: 'await-line' as const })),
];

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

function documentAgentLaunches(): LoggedEntry[] {
  return drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'document-agent');
}

function writeRequest(hatchDirectory: string, command: ControlCommand): void {
  writeHatchRequest(hatchDirectory, HatchFormatUtil.requestOf(randomUUID(), command));
}

/** The spec's agent edits User's line; the plan's writes the plan whole and hands over its illustration; each then calls its document ready. */
function scriptTheDocumentAgents(): void {
  world.scriptShell(DOCUMENT_AGENT_WORKS, () => {
    const launched = documentAgentLaunches().at(-1);
    const hatchDirectory = HatchInbox.hatchDirectoryOf(buildCase.repositoryDirectory, String(launched?.jobId));
    const writesThePlan = launched?.fields['fileName'] === 'plan.md';
    if (writesThePlan) {
      const artifactFolder = JobArtifactFolder.artifactFolderOf(hatchDirectory);
      mkdirSync(artifactFolder, { recursive: true });
      writeFileSync(join(artifactFolder, PLAN_ILLUSTRATION.fileName), PLAN_ILLUSTRATION.text);
      writeRequest(hatchDirectory, { kind: 'artifact-hand-over' });
    }
    writeRequest(hatchDirectory, { kind: 'ticket-document-agent-propose', ...(writesThePlan ? CLOSING_PLAN_PROPOSAL : CLOSING_SPEC_PROPOSAL) });
    writeRequest(hatchDirectory, { kind: 'ticket-document-agent-ready' });
  });
}

function ticketStatus(): unknown {
  return storedTicketStateIn(buildCase.repositoryDirectory, CLOSING_TICKET_ID)['status'];
}

function loggedFieldsOf(kind: string): Record<string, unknown>[] {
  return drive.loggedEntries(kind).map((entry) => entry.fields);
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the closing end to end', () => {
  test('an empty board set up to version 1 takes one ticket through its spec, its plan, its build, its review and Approve the code to its landing', async () => {
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    expect(readPipelineVersions(workspace).verdict).toBe('absent');
    await walk.startAtBilling();
    await walk.walkResearch();
    await walk.walkConstitution();
    await walk.walkPipeline(CLOSING_PIPELINE_EDITS);
    await walk.applyAndLand();
    expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
    const versions = readPipelineVersions(workspace);
    expect(versions.verdict === 'readable' ? versions.versions.map((version) => version.versionNumber) : []).toEqual([1]);

    await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    await run(['artifact', 'edit', CLOSING_TICKET_ID, 'spec.md', '--text', CLOSING_SPEC_TEXT]);
    scriptTheDocumentAgents();
    buildCase.sessionStepsOfReportTitle = { '': DOCUMENT_AGENT_SESSION };
    await askTheSpecAgent(buildCase.repositoryDirectory);
    const pass = await walk.startPass();
    await drive.passUntil(pass, () => loggedFieldsOf('ticket-document-proposal-settled').length > 0, 'the spec agent\'s proposal applied');
    await drive.passUntil(pass, () => true, 'a pass at Approve the spec');

    expect(documentAgentLaunches().map((entry) => entry.fields['role'])).toEqual(['spec-agent']);
    expect(loggedFieldsOf('ticket-document-proposal-settled')).toEqual([expect.objectContaining({ document: 'spec', state: 'applied' })]);
    expect(loggedFieldsOf('ticket-document-versioned')).toEqual([expect.objectContaining({ document: 'spec', number: 2, author: 'agent' })]);
    const shown = (await run(['ticket', 'show', CLOSING_TICKET_ID])).outputText();
    expect(shown).toContain('moves by hand offered:');
    expect(shown).toContain(`past approve-the-spec: forge ticket move-past-approval ${CLOSING_TICKET_ID} --reason "<why>"`);

    await run(['ticket', 'sign-off', CLOSING_TICKET_ID, 'spec.md']);
    await drive.passUntil(pass, () => loggedFieldsOf('ticket-document-versioned').some((fields) => fields['document'] === 'plan'), 'the plan written');
    await drive.passUntil(pass, () => true, 'a pass at Approve the plan');
    expect(documentAgentLaunches().map((entry) => entry.fields['role'])).toEqual(['spec-agent', 'plan-agent']);
    expect(ticketStatus()).toBe('draft');

    await run(['ticket', 'sign-off', CLOSING_TICKET_ID, 'plan.md']);
    expect(ticketStatus()).toBe('committed');
    for (const line of BUILD_GATE_LINES) world.scriptLine(line, {});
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
