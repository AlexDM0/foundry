/**
 * User's own commit at the approval of the code end to end: `code approve` signs it with no confirm, as it descends from the review's start,
 * and the Airlock lands it with no agent called, its tree gated there and nowhere before. The ticket's record reads the builder's end before
 * User's start, which one hold settles. Only the lines' ends and the sessions are fakes.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedRecordedCommitsIn }                           from '../testing/StoredTicketRecord.ts';
import { storedTicketStateIn }                               from '../testing/StoredTicketState.ts';

const PERSON_TIP = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.PERSON_TIP];
const TICKET_TIP = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP];
const PERSON_TREE = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.PERSON_TREE];
const TICKET_TREE = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.TICKET_TREE];
const PASSES_AT_THE_APPROVAL = 3;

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

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'User\'s own commit at the approval of the code end to end', () => {
  test('is signed by code approve with no confirm, gated at the merge and landed with no agent called', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => drive.loggedEntries('code-review-started').length === 1, 'the review of the code started');

    recordedGit.enterFlowStage('person committed in review', buildCase.repositoryDirectory);
    for (let i = 0; i < PASSES_AT_THE_APPROVAL; i += 1) await drive.passUntil(drivePass, () => true, 'a pass at the approval on User\'s commit');
    expect(drive.loggedEntries('gate-ran').map((entry) => entry.fields['tree'])).toEqual([TICKET_TREE]);
    await run(['code', 'approve', '001']);
    await drive.passUntil(drivePass, () => storedTicketStateIn(buildCase.repositoryDirectory, '001')['status'] === 'delivered', 'the ticket delivered');

    expect(drive.loggedEntries('sign-off').map((entry) => entry.fields)).toContainEqual(expect.objectContaining({ approval: 'approve-the-code', file: null, version: PERSON_TIP }));
    expect(drive.loggedEntries('merge-landed').map((entry) => entry.fields['commit'])).toEqual([PERSON_TIP]);
    const agentRoles = drive.loggedEntries('job-launched').map((entry) => entry.fields['role']).filter((role) => role !== null && role !== undefined);
    expect(agentRoles).toEqual(['builder']);
    expect(drive.loggedEntries('gate-ran').map((entry) => entry.fields['tree'])).toEqual([TICKET_TREE, PERSON_TREE]);
  });

  test('records the builder\'s end before User\'s start at Approve the code, which one hold settles', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => drive.loggedEntries('code-review-started').length === 1, 'the review of the code started');

    expect(storedRecordedCommitsIn(buildCase.repositoryDirectory, '001').slice(1)).toEqual([
      { moment: 'end', rowId: 'builder', commit: TICKET_TIP },
      { moment: 'start', rowId: 'approve-the-code', commit: TICKET_TIP },
    ]);
  });
});
