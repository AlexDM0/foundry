/**
 * A ticket's artifacts end to end, behind the Talos boundary: a builder hands its job folder over twice, a file named missing then one withdrawn,
 * and the ticket is delivered with every expected file; a run short of a file fails its pass. The Ticket step's agent proposes on `ticket.md`
 * from its own snapshot, and its edit waits for User. Only the sessions are fakes.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { writeHatchRequest }                                   from '../../src/adapters/hatch/HatchFolder.ts';
import { HatchFormatUtil }                                     from '../../src/adapters/hatch/utils/HatchFormatUtil.ts';
import type { Board }                                          from '../../src/domain/tracker-model/Board.ts';
import { installedArtifactStoragesFor }                        from '../../src/services/artifact-storage/InstalledArtifactStorages.ts';
import { HatchInbox }                                          from '../../src/services/hephaestus/HatchInbox.ts';
import { readingBoardWithTicketsOf }                           from '../../src/services/tracker/DocumentTextReads.ts';
import { ticketArtifactsOfContents }                           from '../../src/services/tracker/TrackerPipeline.ts';
import { requireTracker }                                      from '../../src/services/tracker/TrackerReader.ts';
import { requireWorkspace }                                    from '../../src/services/tracker/Workspace.ts';
import { type FakeAgentStep, fakeResultLine, fakeStartedLine } from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                 from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                      from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                              from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }   from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                           from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive, SPEC_CLOCK }                     from '../testing/BuildJobDrive.ts';
import { postCommand }                                         from '../testing/ClosingWalk.ts';
import { READY_TICKET_BODY_ARGUMENTS }                         from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                                 from '../testing/StoredTicketState.ts';
import {
  artifactFolderOfJob,
  builderDeliversEdits,
  expectTheDeliveredArtifacts,
  HANDED_OVER_TEXTS,
  handOverUnderJob,
  leaveInFolder,
  SCENARIO_TICKET_ID,
  TICKET_DOCUMENT_TEXT
} from '../testing/TicketArtifactsScenario.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'off' });
const { buildCase, run } = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
});

afterEach(() => {
  drive.removeCaseFolders();
});

function ticketStatus(): unknown {
  return storedTicketStateIn(buildCase.repositoryDirectory, SCENARIO_TICKET_ID)['status'];
}

/** The Ticket step's agent proposes on `ticket.md` in its turn, its request written to its Hatch folder. */
const TICKET_AGENT_PROPOSES = 'ticket agent proposes';

const ACCEPTANCE_LINE_NUMBER = 7;

const MESSAGES_A_SESSION_READS = 24;

/** The Ticket step's agent's session: its turn on User's message proposes, and it answers each later line with a result, so it stays idle. */
const TICKET_AGENT_SESSION: readonly FakeAgentStep[] = [
  { kind: 'print', line: fakeStartedLine('fake-ticket-agent') },
  { kind: 'shell', command: TICKET_AGENT_PROPOSES },
  { kind: 'print', line: fakeResultLine(null) },
  { kind: 'await-line' },
  { kind: 'print', line: fakeResultLine(null) },
  ...Array.from({ length: MESSAGES_A_SESSION_READS }, () => ({ kind: 'await-line' as const })),
];

/** The ticket as a Board reads it from its stored record and session through the storage port. */
async function boardHoldingTheTicket(): Promise<Board> {
  const contents = requireTracker(requireWorkspace(buildCase.repositoryDirectory));
  const ticketArtifacts = ticketArtifactsOfContents(installedArtifactStoragesFor(requireWorkspace(buildCase.repositoryDirectory)), contents);
  return await readingBoardWithTicketsOf(contents, ticketArtifacts, [SCENARIO_TICKET_ID]);
}

/** A builder that commits, reads its first message, then waits for one more before it reports, so its hand-overs come first. */
function builderReportingOnMessage(): FakeAgentStep[] {
  const [started, commit, report, waitForInputToClose] = drive.buildingSession();
  if (started === undefined || commit === undefined || report === undefined || waitForInputToClose === undefined) throw new Error('the building session changed its shape');
  return [started, commit, { kind: 'await-line' }, { kind: 'await-line' }, report, waitForInputToClose];
}

/** The board with the builder's Delivers, and the ticket committed with User's `ticket.md` delivered at its Ticket step. */
async function boardWithTheTicketCommitted(): Promise<void> {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await drive.updatePipelineWith(builderDeliversEdits(buildCase.repositoryDirectory));
  await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await run(['artifact', 'edit', SCENARIO_TICKET_ID, 'ticket.md', '--text', TICKET_DOCUMENT_TEXT]);
  await run(['ticket', 'ready', SCENARIO_TICKET_ID]);
}

/** Runs the verb as the session does while Hephaestus passes, until the verb has its answer. */
async function handOverWhilePassing(drivePass: Awaited<ReturnType<typeof drive.drivePassPlaying>>, jobId: string): Promise<string> {
  let answered = false;
  const handingOver = handOverUnderJob(buildCase.repositoryDirectory, jobId, buildCase.ports, SPEC_CLOCK).finally(() => {
    answered = true;
  });
  await drive.passUntil(drivePass, () => answered, 'the hand-over answered');
  return (await handingOver).outputText();
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a ticket\'s artifacts end to end', () => {
  test('two files handed over and a third named missing, a later hand-over that withdraws one, and the ticket delivered with its files', async () => {
    await boardWithTheTicketCommitted();
    const drivePass = await drive.drivePassPlaying(builderReportingOnMessage());
    await drive.passUntil(drivePass, () => drive.firstBuildJobId() !== 'undefined', 'the build job launched');
    const jobId = drive.firstBuildJobId();
    const folder = artifactFolderOfJob(buildCase.repositoryDirectory, jobId);
    await drive.passUntil(drivePass, () => existsSync(folder), 'the job folder made at launch');

    leaveInFolder(folder, { 'summary.md': HANDED_OVER_TEXTS.summary, 'build-notes-a.md': HANDED_OVER_TEXTS.notes, 'scratch.txt': HANDED_OVER_TEXTS.scratch });
    const firstAnswer = await handOverWhilePassing(drivePass, jobId);
    expect(firstAnswer).toContain('Stored: build-notes-a.md, summary.md.');
    expect(firstAnswer).toContain('Missing: risks.md.');
    expect(firstAnswer).toContain('Ignored, the step delivers no such file: scratch.txt.');

    leaveInFolder(folder, { 'risks.md': HANDED_OVER_TEXTS.risks }, ['build-notes-a.md']);
    const secondAnswer = await handOverWhilePassing(drivePass, jobId);
    expect(secondAnswer).toContain('Stored: risks.md.');
    expect(secondAnswer).toContain('Unchanged, already stored: summary.md.');
    expect(secondAnswer).toContain('Withdrawn, no longer in the folder: build-notes-a.md');
    expect(secondAnswer).not.toContain('Missing');

    await run(['job', 'message', jobId, '--', 'Report now.']);
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered');
    await expectTheDeliveredArtifacts(buildCase.repositoryDirectory, SPEC_CLOCK);
  });

  test('the Ticket step\'s agent proposes on ticket.md in its own snapshot, and its edit waits until User applies it as the agent\'s version', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    await run(['artifact', 'edit', SCENARIO_TICKET_ID, 'ticket.md', '--text', TICKET_DOCUMENT_TEXT]);
    const acceptanceLine = TICKET_DOCUMENT_TEXT.split('\n')[ACCEPTANCE_LINE_NUMBER - 1] ?? '';
    world.scriptShell(TICKET_AGENT_PROPOSES, () => {
      const launched = drive.loggedEntries('job-launched').find((entry) => entry.fields['kind'] === 'document-agent');
      writeHatchRequest(HatchInbox.hatchDirectoryOf(buildCase.repositoryDirectory, String(launched?.jobId)), HatchFormatUtil.requestOf(randomUUID(), {
        kind:        'ticket-document-agent-propose',
        baseVersion: 1,
        edits:       [{
          fromLine: ACCEPTANCE_LINE_NUMBER, toLine: ACCEPTANCE_LINE_NUMBER, originalLines: [acceptanceLine], replacementLines: ['A1. The sheet holds a row for each role, named.']
        }],
        summary: 'Name the rows',
      }));
    });
    await postCommand(buildCase.repositoryDirectory, {
      kind: 'artifact-session-comment', ticketReference: SCENARIO_TICKET_ID, fileName: 'ticket.md', anchor: null, text: 'Name the rows.'
    });
    const drivePass = await drive.drivePassPlaying(TICKET_AGENT_SESSION);
    const proposalsOf = async (): Promise<string[]> => ((await boardHoldingTheTicket()).artifactSessions().sessionOf(SCENARIO_TICKET_ID, 'ticket.md')?.proposals ?? [])
      .map((proposal) => `${proposal.proposalId} ${proposal.state}`);
    await waitUntil(async () => {
      drivePass.wake(true);
      await drivePass.idle();
      return (await proposalsOf()).length > 0;
    }, () => `the agent's proposal held to its turn end: ${buildCase.hephaestusLog.join('\n')}`);

    const [launched] = drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'document-agent');
    expect(launched?.fields).toMatchObject({ role: 'ticket-writer', fileName: 'ticket.md' });
    expect(buildCase.launchRequests.map((request) => request.workingDirectory)).toEqual([expect.stringMatching(/\/document-agent\/001-ticket\.md$/u)]);
    expect(await proposalsOf()).toEqual(['P1 proposed']);
    expect((await boardHoldingTheTicket()).artifactSessions().versionsOf(SCENARIO_TICKET_ID, 'ticket.md').map((version) => version.author)).toEqual(['person']);

    await postCommand(buildCase.repositoryDirectory, {
      kind: 'artifact-session-proposal-apply', ticketReference: SCENARIO_TICKET_ID, fileName: 'ticket.md', proposalId: 'P1'
    });
    const versions = (await boardHoldingTheTicket()).artifactSessions().versionsOf(SCENARIO_TICKET_ID, 'ticket.md');
    expect(versions.map((version) => [version.number, version.author, version.jobId])).toEqual([[1, 'person', undefined], [2, 'agent', launched?.jobId]]);
  });

  test('a run that ends with an expected file missing fails its pass at Customs, naming the file', async () => {
    await boardWithTheTicketCommitted();
    const drivePass = await drive.drivePassPlaying(builderReportingOnMessage());
    await drive.passUntil(drivePass, () => drive.firstBuildJobId() !== 'undefined', 'the build job launched');
    const jobId = drive.firstBuildJobId();
    const folder = artifactFolderOfJob(buildCase.repositoryDirectory, jobId);
    await drive.passUntil(drivePass, () => existsSync(folder), 'the job folder made at launch');
    leaveInFolder(folder, { 'summary.md': HANDED_OVER_TEXTS.summary });
    expect(await handOverWhilePassing(drivePass, jobId)).toContain('Missing: risks.md.');

    await run(['job', 'message', jobId, '--', 'Report now.']);
    await drive.passUntil(drivePass, () => drive.buildJobEnding() !== undefined, 'the build job ended');
    expect(drive.buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'expected-artifact-missing' });
  });
});
