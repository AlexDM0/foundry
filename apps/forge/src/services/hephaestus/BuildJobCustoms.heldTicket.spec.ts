/**
 * What a builder's run still owes at its end when its ticket was held: nothing is judged while the record cannot be used, so the job waits
 * in Customs; once the record is usable again, the pass hands over what the job folder holds before the run is judged.
 */
import { writeFileSync }           from 'node:fs';
import { join }                    from 'node:path';
import { afterEach, expect, test } from 'bun:test';

import type { Job }                                       from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import type { TicketRecordReading }                       from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }                                     from '../../domain/tracker-model/Board.ts';
import { boardWithAppliedVersions }                       from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture }          from '../../testing/BoardFixtures.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { HoldContext }                               from './@types/HoldContext.ts';
import { BuildJobCustoms }                                from './BuildJobCustoms.ts';
import { HatchInbox }                                     from './HatchInbox.ts';
import { JobArtifactFolder }                              from './JobArtifactFolder.ts';

const AT = '2026-12-02T10:00:00.000Z';
const TICKET_ID = '001';
const JOB_ID = 'J1';
const READ_EMPTY: TicketRecordReading = { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries: [] } };
const DAMAGED: TicketRecordReading = { verdict: 'damaged', problem: { code: 'seal-differs' } };

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

const BUILDER_JOB: Job = {
  id:                 JOB_ID,
  kind:               'build',
  role:               'builder',
  ticketIds:          [TICKET_ID],
  parentJobId:        null,
  attempt:            1,
  target:             'main',
  state:              'in-customs',
  childInstance:      1,
  eventCursor:        { instance: 1, sequence: 0 },
  answeredRequestIds: [],
  crashResumes:       0,
};

const LAUNCHED: LogRecord = {
  at:     AT,
  kind:   'job-launched',
  jobId:  JOB_ID,
  fields: {
    kind: 'build', role: 'builder', ticketIds: [TICKET_ID], attempt: 1, target: 'main', parentJobId: null
  }
};
const HELD: LogRecord = {
  at: AT, kind: 'ticket-record-held', ticketId: TICKET_ID, fields: { verdict: 'damaged' }
};

/** A builder in Customs whose step delivers `summary.md`, with the job folder holding it, and the hold over that board. */
function holdOf(reading: TicketRecordReading, storedLogRecords: LogRecord[]): { hold: HoldContext; board: Board } {
  const rootDirectory = createScratchDirectory('held-ticket-customs');
  folders.push(rootDirectory);
  const folder = JobArtifactFolder.makeArtifactFolder(HatchInbox.hatchDirectoryOf(rootDirectory, JOB_ID));
  writeFileSync(join(folder, 'summary.md'), 'Done.\n');
  const version = pipelineVersionFixture();
  version.definition.buildPhase.builder.delivers = [{ fileName: 'summary.md', expects: { kind: 'exactly-one' } }];
  const { board } = boardWithAppliedVersions([version], {
    tickets:              [ticketFixture({ id: TICKET_ID, status: 'in-progress', pipelineVersion: 1 })],
    ticketRecordReadings: new Map([[TICKET_ID, reading]]),
    jobs:                 [BUILDER_JOB],
    storedLogRecords,
  });
  const hold = {
    change: { board, at: AT }, context: { workspace: { rootDirectory } }, pipelineStored: false, logged: []
  } as unknown as HoldContext;
  return { hold, board };
}

test('while the ticket is held the run is not judged, so the job waits in Customs', () => {
  const { hold } = holdOf(DAMAGED, [LAUNCHED, HELD]);
  expect(BuildJobCustoms.artifactShortfallOf(hold, BUILDER_JOB, TICKET_ID)).toBe('ticket-held');
});

test('once the record is usable again, the pass hands the folder over and the run owes nothing', () => {
  const { hold, board } = holdOf(READ_EMPTY, [LAUNCHED, HELD]);
  expect(BuildJobCustoms.artifactShortfallOf(hold, BUILDER_JOB, TICKET_ID)).toEqual({ artifactShortfall: { missing: [], tooLarge: [] } });
  expect(board.queuedArtifactWrites().tickets[0]?.entries[0]).toMatchObject({ entry: 'artifact-version', fileName: 'summary.md', deliveredBy: { jobId: JOB_ID } });
});

test('a run that was never held is judged on what it handed over, and the pass hands nothing over for it', () => {
  const { hold, board } = holdOf(READ_EMPTY, [LAUNCHED]);
  expect(BuildJobCustoms.artifactShortfallOf(hold, BUILDER_JOB, TICKET_ID)).toEqual({ artifactShortfall: { missing: ['summary.md'], tooLarge: [] } });
  expect(board.queuedArtifactWrites().tickets).toEqual([]);
});

test('a job waiting in Customs on a held ticket asks the sweep for a pass, and one on a usable record does not', () => {
  expect(BuildJobCustoms.someJobWaitsOnAHeldTicket(holdOf(DAMAGED, [LAUNCHED, HELD]).board)).toBe(true);
  expect(BuildJobCustoms.someJobWaitsOnAHeldTicket(holdOf(READ_EMPTY, [LAUNCHED, HELD]).board)).toBe(false);
});
