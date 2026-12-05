/**
 * A builder's report on the gates it was told as its definition of done changes nothing Hephaestus runs: a gate it names as not run is no
 * missing claim, a gate it claims falsely passes Customs, and Hephaestus runs both itself, the false one red.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { FAKE_HEAD_PLACEHOLDER }               from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                 from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                      from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }              from '../../src/testing/RecordedTalosStages.ts';
import { createBuildJobDrive, RED_TESTS_LINE } from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                     from '../testing/ReadyTicketFiling.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'off' });
const {
  run,
  drivePassPlaying,
  passUntil,
  jobFolderOf,
  firstBuildJobId,
  buildJobEnding,
  builderReport,
  buildingSession,
} = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
});

afterEach(() => {
  drive.removeCaseFolders();
});

test('a gate named as not run and a gate claimed falsely both pass Customs, and Hephaestus runs both, the false one red', async () => {
  await run(['gate', 'add', 'registry', '--network', 'registry.example.com', '--', 'true']);
  await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
  // Filed after the gates, so its own version runs them.
  await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
  const report = builderReport({
    gates:       [{ name: 'tests', commit: FAKE_HEAD_PLACEHOLDER }],
    gatesNotRun: [{ name: 'registry', reason: 'It needs the network, and this session has none.' }],
  });
  const drivePass = await drivePassPlaying(buildingSession('tree changed', report));
  await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

  const jobFolder = jobFolderOf(firstBuildJobId());
  const gateFailureNote = readFileSync(join(jobFolder, 'gate-failure.md'), 'utf8');
  expect(gateFailureNote).not.toContain('V15');
  expect(gateFailureNote).toContain('expected 2, received 3');
  expect(existsSync(join(jobFolder, 'gate-1'))).toBe(true);
  expect(readFileSync(join(jobFolder, 'gate.log'), 'utf8')).toBe('tests\nexpected 2, received 3\n');
});
