/**
 * The closing end to end on the real Talos, git playing recorded flow stages: an empty board set up to version 1 on the route "Spec, then
 * plan", and the spec's agent of its first ticket a live child in its snapshot of the main line that holds the constitution. The fake
 * session runs no forge verb under its job, so its proposal, the approvals and the landing are the drive pass spec of the same name's.
 */
import { existsSync } from 'node:fs';
import { join }       from 'node:path';

import { expect, test } from 'bun:test';

import { jobFolderIn }            from '../../src/services/hephaestus/HephaestusFiles.ts';
import { readPipelineVersions }   from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }       from '../../src/services/tracker/Workspace.ts';
import { PRODUCT_NAMES }          from '../../src/shared/constants/ProductNames.ts';
import { useRecordedGit }         from '../../src/testing/RecordedGit.ts';
import { talosChildReadingsWith } from '../../src/testing/TalosChildReadings.ts';
import {
  askTheSpecAgent,
  CLOSING_PIPELINE_EDITS,
  CLOSING_SPEC_TEXT,
  CLOSING_TICKET_ID
} from '../testing/ClosingWalk.ts';
import { useRealTalosSetupDrive } from '../testing/RealTalosSetupDrive.ts';
import { createSetupWalk }        from '../testing/SetupWalk.ts';
import { storedLogTextOf }        from '../testing/StoredLogText.ts';

const END_TO_END_BOUND_MILLISECONDS = 180_000;

const recordedGit = useRecordedGit();
const drive = useRealTalosSetupDrive(recordedGit, () => walk.stop());
const walk = createSetupWalk(drive, recordedGit);

function specAgentJobId(): string | null {
  const launched = storedLogTextOf(drive.repositoryDirectory()).split('\n').filter((line) => line !== '')
    .map((line) => JSON.parse(line) as { kind: string; jobId?: string; fields: Record<string, unknown> })
    .find((entry) => entry.kind === 'job-launched' && entry.fields['kind'] === 'document-agent');
  return launched?.jobId ?? null;
}

test('an empty board set up to version 1 on the route "Spec, then plan" launches its ticket\'s spec agent in a snapshot of the landed constitution', async () => {
  await walk.startAtBilling();
  await walk.walkResearch();
  await walk.walkConstitution();
  await walk.walkPipeline(CLOSING_PIPELINE_EDITS);
  await walk.applyAndLand();
  const workspace = requireWorkspace(drive.repositoryDirectory());
  const versions = readPipelineVersions(workspace);
  expect(versions.verdict === 'readable' ? versions.versions.map((version) => version.versionNumber) : []).toEqual([1]);

  await drive.run(['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
  await drive.run(['artifact', 'edit', CLOSING_TICKET_ID, 'spec.md', '--text', CLOSING_SPEC_TEXT]);
  await askTheSpecAgent(drive.repositoryDirectory());
  const isLive = (): boolean => {
    const jobId = specAgentJobId();
    return jobId !== null && talosChildReadingsWith(drive.ports(), workspace.trackerDirectory).livenessOf(jobFolderIn(workspace.trackerDirectory, jobId), 1).verdict === 'live';
  };
  await drive.passUntil(await walk.startPass(), isLive, 'the spec agent\'s session live');

  expect(existsSync(join(drive.repositoryDirectory(), PRODUCT_NAMES.WORKTREES_FOLDER, 'document-agent', `${CLOSING_TICKET_ID}-spec`))).toBe(true);
}, END_TO_END_BOUND_MILLISECONDS);
