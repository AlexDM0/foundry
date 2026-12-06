/**
 * Stage 8's end to end on the real Talos, git playing recorded flow stages: an empty board set up to "Apply pipeline", which commits exactly
 * the draft's listed files and stores version 1; the first builder gets version 1's Build gates. The drive pass spec of the same name plays it
 * behind recorded Talos stages.
 */
import { existsSync } from 'node:fs';

import { expect, test } from 'bun:test';

import { localStoreLayoutOf }          from '../../src/services/tracker/LocalStoreLayout.ts';
import { readPipelineVersions }        from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }            from '../../src/services/tracker/Workspace.ts';
import { useRecordedGit }              from '../../src/testing/RecordedGit.ts';
import { READY_TICKET_BODY_ARGUMENTS } from '../testing/ReadyTicketFiling.ts';
import { useRealTalosSetupDrive }      from '../testing/RealTalosSetupDrive.ts';
import { createSetupWalk }             from '../testing/SetupWalk.ts';

const END_TO_END_BOUND_MILLISECONDS = 180_000;

const recordedGit = useRecordedGit();
const drive = useRealTalosSetupDrive(recordedGit, () => walk.stop());
const walk = createSetupWalk(drive, recordedGit);

test('an empty board walks the five steps to Apply, which commits exactly its listed files and stores version 1, and the first builder runs on it', async () => {
  await walk.startAtBilling();
  await walk.walkResearch();
  await walk.walkConstitution();
  await walk.walkPipeline();
  await walk.applyAndLand();

  const workspace = requireWorkspace(drive.repositoryDirectory());
  expect(walk.committedPaths()).toEqual([['forge/constitution.md']]);
  const versions = readPipelineVersions(workspace);
  expect(versions.verdict === 'readable' ? versions.versions : []).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline', appliedThrough: 'command-line' }]);
  expect(existsSync(localStoreLayoutOf(workspace).pipelineSetupRecordPath)).toBe(false);

  await drive.run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await drive.run(['ticket', 'ready', '001']);
  await walk.untilTheFirstBuilderLaunches();

  const [builderLaunch] = drive.launchRequests().filter((request) => (request.reportSchema as { title?: string } | null)?.title === 'builder report');
  expect(builderLaunch?.firstMessage).toContain('1. `types`: `bun run typecheck` (in `apps`)\n   Network: none.');
  expect(builderLaunch?.firstMessage).toContain('2. `tests`: `bun test`\n   Network: `registry.npmjs.org`.');
}, END_TO_END_BOUND_MILLISECONDS);
