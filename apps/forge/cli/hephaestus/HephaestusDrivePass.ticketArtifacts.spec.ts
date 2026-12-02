/**
 * A ticket's artifacts end to end, behind the Talos boundary: a board whose builder delivers `summary.md` and `risks.md` and any number of
 * `notes-*.md`, User's `ticket.md` at the Ticket step, and a builder that hands its job folder over twice: first with `risks.md` missing,
 * then without `notes-a.md`, which is withdrawn. The run ends with every expected file there and the ticket delivered; a run that ends short
 * of an expected file fails its pass. Every move is a command User or the session runs; only the sessions are fakes.
 */
import { existsSync } from 'node:fs';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { FakeAgentStep }                                from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive, SPEC_CLOCK }                   from '../testing/BuildJobDrive.ts';
import { READY_TICKET_BODY_ARGUMENTS }                       from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                               from '../testing/StoredTicketState.ts';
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

/** A builder that commits, reads its first message, then waits for one more before it reports, so its hand-overs come first. */
function builderReportingOnMessage(): FakeAgentStep[] {
  const [started, commit, report, waitForInputToClose] = drive.buildingSession();
  if (started === undefined || commit === undefined || report === undefined || waitForInputToClose === undefined) throw new Error('the building session changed its shape');
  return [started, commit, { kind: 'await-line' }, { kind: 'await-line' }, report, waitForInputToClose];
}

/** The board with the builder's Delivers, and ticket #001 committed with User's `ticket.md` delivered at its Ticket step. */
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

    leaveInFolder(folder, { 'summary.md': HANDED_OVER_TEXTS.summary, 'notes-a.md': HANDED_OVER_TEXTS.notes, 'scratch.txt': HANDED_OVER_TEXTS.scratch });
    const firstAnswer = await handOverWhilePassing(drivePass, jobId);
    expect(firstAnswer).toContain('Stored: notes-a.md, summary.md.');
    expect(firstAnswer).toContain('Missing: risks.md.');
    expect(firstAnswer).toContain('Ignored, the step delivers no such file: scratch.txt.');

    leaveInFolder(folder, { 'risks.md': HANDED_OVER_TEXTS.risks }, ['notes-a.md']);
    const secondAnswer = await handOverWhilePassing(drivePass, jobId);
    expect(secondAnswer).toContain('Stored: risks.md.');
    expect(secondAnswer).toContain('Unchanged, already stored: summary.md.');
    expect(secondAnswer).toContain('Withdrawn, no longer in the folder: notes-a.md');
    expect(secondAnswer).not.toContain('Missing');

    await run(['job', 'message', jobId, '--', 'Report now.']);
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered');
    await expectTheDeliveredArtifacts(buildCase.repositoryDirectory, SPEC_CLOCK);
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
