/**
 * The pipeline record end to end, behind the Talos boundary: a board's pipeline edited as a draft and updated to version 2, a ticket filed
 * under that version and driven from committed to delivered through the review version 2 switched on, and a rollback that applies version 3
 * with version 1's content. Every move is a command User runs; only the sessions are fakes.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join }                                  from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { PipelineDefinition }                           from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                            from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { localStoreLayoutOf }                                from '../../src/services/tracker/LocalStoreLayout.ts';
import { readPipelineVersions }                              from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                  from '../../src/services/tracker/Workspace.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';

const TICKET_ID = '001';

const REVIEW_PHASE_EDITS = [
  { kind: 'set-review-phase', enabled: true },
  {
    kind: 'save-agent-step', stepKey: 'reviewer', name: 'Security pass', model: 'sonnet', effort: 'high'
  },
];

interface ListedVersions {
  versions: { versionNumber: number; application: string; appliedThrough: string; rolledBackTo: number | null }[];
  draft:    { baseVersionNumber: number | null; revision: number; changeCount: number } | null;
}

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

async function listedVersions(): Promise<ListedVersions> {
  return JSON.parse((await run(['pipeline', 'versions', '--json'])).outputText()) as ListedVersions;
}

function definitionOfVersion(versionNumber: number): PipelineDefinition {
  const reading = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
  const version = reading.verdict === 'readable' ? reading.versions.find((candidate) => candidate.versionNumber === versionNumber) : undefined;
  if (version === undefined) throw new Error(`No readable version ${versionNumber} is stored.`);
  return version.definition;
}

function ticketFileText(): string {
  const ticketsFolder = join(requireWorkspace(buildCase.repositoryDirectory).trackerDirectory, 'tickets');
  const fileName = readdirSync(ticketsFolder).find((name) => name.startsWith(`${TICKET_ID}-`));
  if (fileName === undefined) throw new Error(`Ticket #${TICKET_ID} has no file.`);
  return readFileSync(join(ticketsFolder, fileName), 'utf8');
}

function ticketStatus(): string | null {
  return /^status: "([^"]+)"$/m.exec(ticketFileText())?.[1] ?? null;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the pipeline record end to end', () => {
  test('a draft updated to version 2 runs a ticket from committed to delivered, and a rollback makes version 3 with version 1\'s content', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    expect((await listedVersions()).versions.map((version) => version.versionNumber)).toEqual([1]);

    await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(REVIEW_PHASE_EDITS)]);
    expect((await listedVersions()).draft).toEqual({ baseVersionNumber: 1, revision: 1, changeCount: 1 });
    expect(existsSync(localStoreLayoutOf(requireWorkspace(buildCase.repositoryDirectory)).pipelineDraftRecordPath)).toBe(true);
    expect(definitionOfVersion(1).reviewPhase.enabled).toBe(false);

    await run(['pipeline', 'update']);
    const updated = await listedVersions();
    expect(updated.versions.map((version) => [version.versionNumber, version.application])).toEqual([[1, 'update-pipeline'], [2, 'update-pipeline']]);
    expect(updated.draft).toBeNull();
    expect(definitionOfVersion(2).reviewPhase).toMatchObject({ enabled: true, reviewer: { name: 'Security pass', model: 'sonnet', effort: 'high' } });

    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    expect(ticketStatus()).toBe('committed');
    expect(ticketFileText()).toMatch(/^pipelineVersion: 2$/m);

    buildCase.sessionStepsOfReportTitle = { 'reviewer report': drive.reviewerHoldingEveryClaim() };
    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered');
    const launchedKinds = drive.loggedEntries('job-launched')
      .filter((entry) => (entry.fields['ticketIds'] as readonly string[] | undefined)?.includes(TICKET_ID) === true)
      .map((entry) => entry.fields['kind']);
    expect(launchedKinds).toContain('build');
    expect(launchedKinds).toContain('review');

    await run(['pipeline', 'rollback', '1']);
    const rolledBack = await listedVersions();
    expect(rolledBack.versions.at(-1)).toMatchObject({ versionNumber: 3, application: 'rollback', rolledBackTo: 1 });
    expect(PipelineDefinitionUtil.definitionsAreEqual(definitionOfVersion(3), definitionOfVersion(1))).toBe(true);
    expect(PipelineDefinitionUtil.definitionsAreEqual(definitionOfVersion(3), definitionOfVersion(2))).toBe(false);
    expect(ticketFileText()).toMatch(/^pipelineVersion: 2$/m);
  });
});
