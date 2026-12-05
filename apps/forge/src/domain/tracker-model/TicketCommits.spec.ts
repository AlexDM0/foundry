/**
 * The commit entries of a ticket, queued on the Board's records: what matters is that a moment is queued once, so a hold that runs again
 * after a crash adds nothing; that a job that replaces another does not start its round again; that a person's run is closed by its end or
 * a sign-off of the code at its row; that a commit that is no full object name is never written; and that a held ticket refuses it.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import type {
  CommitMaker,
  ReturnedWorkSource,
  TicketRecordEntry,
  TicketRecordReading
} from './@types/TicketRecord.ts';
import { BoardRecords }                            from './BoardRecords.ts';
import { emptyProgressFor }                        from './EmptyProgress.ts';
import { createLogger }                            from './Logger.ts';
import { TicketArtifactMoves }                     from './TicketArtifactMoves.ts';
import { TicketCommits, type CommitRecordRequest } from './TicketCommits.ts';

const TICKET_ID = '003';
const AT = '2026-12-05T10:00:00.000Z';
const FIRST_COMMIT = 'a'.repeat(40);
const SECOND_COMMIT = 'b'.repeat(40);

const BUILDER_ROUND_ONE: RunOrPersonMaker = {
  kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 1, jobId: 'J1'
};
const APPROVAL_OF_THE_CODE: Extract<CommitMaker, { kind: 'person' }> = {
  kind: 'person', rowId: 'approve-the-code', review: 1, userId: 'USER'
};

interface Scene {
  records: BoardRecords;
  commits: TicketCommits;
}

function sceneOf(reading: TicketRecordReading = { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries: [] } }): Scene {
  const progress = emptyProgressFor({ project: 'Example Agency shop', startedAt: AT, trackerId: 'example-tracker' });
  const records = new BoardRecords(progress, [ticketFixture({ id: TICKET_ID, status: 'in-progress' })], [], [], createLogger(() => undefined), [],
    { verdict: 'absent' }, { verdict: 'absent' }, { verdict: 'absent' }, []);
  records.ticketRecordReadings = new Map([[TICKET_ID, reading]]);
  const artifactMoves = new TicketArtifactMoves(records, () => {
    throw new Error('the commit entries read no hook point');
  });
  return { records, commits: new TicketCommits(records, artifactMoves) };
}

function queuedEntriesOf(scene: Scene): readonly TicketRecordEntry[] {
  return scene.records.queuedArtifactWrites().tickets.find((ticket) => ticket.ticketNumber === TICKET_ID)?.entries ?? [];
}

type RunOrPersonMaker = Exclude<CommitMaker, { kind: 'by-hand' }>;

function start(madeBy: RunOrPersonMaker, commit: string | null = FIRST_COMMIT, returnedBy: ReturnedWorkSource | null = null): CommitRecordRequest {
  return {
    ticketId: TICKET_ID, moment: 'start', madeBy, commit, returnedBy
  };
}

function end(madeBy: CommitMaker, commit: string | null = SECOND_COMMIT): CommitRecordRequest {
  return {
    ticketId: TICKET_ID, moment: 'end', madeBy, commit, returnedBy: null
  };
}

describe('a round of a run', () => {
  test('queues its start and its end, in that order, with the maker and the commit', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(start(BUILDER_ROUND_ONE), AT);
    scene.commits.recordCommit(end(BUILDER_ROUND_ONE), AT);
    expect(queuedEntriesOf(scene)).toEqual([
      {
        entry: 'commit-recorded', moment: 'start', madeBy: BUILDER_ROUND_ONE, commit: FIRST_COMMIT, returnedBy: null, at: AT
      },
      {
        entry: 'commit-recorded', moment: 'end', madeBy: BUILDER_ROUND_ONE, commit: SECOND_COMMIT, returnedBy: null, at: AT
      },
    ]);
  });

  test('a moment the record already holds, or this change queued, is not queued again', () => {
    const recorded: TicketRecordEntry = {
      entry: 'commit-recorded', moment: 'start', madeBy: BUILDER_ROUND_ONE, commit: FIRST_COMMIT, returnedBy: null, at: AT
    };
    const scene = sceneOf({ verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries: [recorded] } });
    scene.commits.recordCommit(start(BUILDER_ROUND_ONE), AT);
    scene.commits.recordCommit(end(BUILDER_ROUND_ONE), AT);
    scene.commits.recordCommit(end(BUILDER_ROUND_ONE), AT);
    expect(queuedEntriesOf(scene).map((entry) => (entry.entry === 'commit-recorded' ? entry.moment : entry.entry))).toEqual(['end']);
  });

  test('a job that replaces another carries its round on, so its own start adds nothing', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(start(BUILDER_ROUND_ONE), AT);
    scene.commits.recordCommit(start({ ...BUILDER_ROUND_ONE, jobId: 'J2' }, SECOND_COMMIT), AT);
    expect(queuedEntriesOf(scene)).toHaveLength(1);
  });

  test('the next round, returned by a gate, is a start of its own', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(end(BUILDER_ROUND_ONE), AT);
    scene.commits.recordCommit(start({ ...BUILDER_ROUND_ONE, round: 2 }, SECOND_COMMIT, { kind: 'row', rowId: 'build-gates' }), AT);
    expect(queuedEntriesOf(scene).map((entry) => (entry.entry === 'commit-recorded' ? [entry.moment, entry.returnedBy] : []))).toEqual([
      ['end', null],
      ['start', { kind: 'row', rowId: 'build-gates' }],
    ]);
  });

  test('the parts of one take of the Airlock are told apart by their part', () => {
    const scene = sceneOf();
    const mergeIn: Extract<CommitMaker, { kind: 'airlock' }> = {
      kind: 'airlock', rowId: 'airlock-merge', part: 'merge-main-in', runIdentity: 'run-5', round: 1, jobId: 'J5'
    };
    scene.commits.recordCommit(start(mergeIn), AT);
    scene.commits.recordCommit(start({ ...mergeIn, part: 'landing' }), AT);
    expect(queuedEntriesOf(scene)).toHaveLength(2);
  });

  test('a commit that is no full object name, such as an empty text or a short name, is recorded as none', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(end(BUILDER_ROUND_ONE, ''), AT);
    scene.commits.recordCommit(end({ ...BUILDER_ROUND_ONE, round: 2 }, 'a1b2c3d'), AT);
    expect(queuedEntriesOf(scene).map((entry) => (entry.entry === 'commit-recorded' ? entry.commit : 'other'))).toEqual([null, null]);
  });
});

describe('a person\'s run', () => {
  test('a start is queued once while the run is open, and an end once while it is closed', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(start(APPROVAL_OF_THE_CODE), AT);
    scene.commits.recordCommit(start(APPROVAL_OF_THE_CODE), AT);
    scene.commits.recordCommit(end(APPROVAL_OF_THE_CODE), AT);
    scene.commits.recordCommit(end(APPROVAL_OF_THE_CODE), AT);
    expect(queuedEntriesOf(scene).map((entry) => (entry.entry === 'commit-recorded' ? entry.moment : entry.entry))).toEqual(['start', 'end']);
  });

  test('a sign-off of the code at its row ends it, so the next review starts and no second end is written', () => {
    const signOff: TicketRecordEntry = {
      entry: 'sign-off', subject: { kind: 'code' }, version: FIRST_COMMIT, userId: 'USER', approvalRowId: 'approve-the-code', at: AT
    };
    const opened: TicketRecordEntry = {
      entry: 'commit-recorded', moment: 'start', madeBy: APPROVAL_OF_THE_CODE, commit: FIRST_COMMIT, returnedBy: null, at: AT
    };
    const scene = sceneOf({ verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries: [opened, signOff] } });
    scene.commits.recordCommit(end(APPROVAL_OF_THE_CODE), AT);
    scene.commits.recordCommit(start({ ...APPROVAL_OF_THE_CODE, review: 2 }), AT);
    expect(queuedEntriesOf(scene).map((entry) => (entry.entry === 'commit-recorded' ? entry.moment : entry.entry))).toEqual(['start']);
  });

  test('a hook done by User is a run of its own row, apart from the approval of the code', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(start(APPROVAL_OF_THE_CODE), AT);
    scene.commits.recordCommit(start({
      kind: 'person', rowId: 'after-review/approve', review: null, userId: 'USER'
    }), AT);
    expect(queuedEntriesOf(scene)).toHaveLength(2);
  });
});

describe('a move by hand and a held ticket', () => {
  test('a move by hand records the commit it names, each time', () => {
    const scene = sceneOf();
    const byHand: CommitMaker = { kind: 'by-hand', move: 'delivered-by-hand', userId: 'USER' };
    scene.commits.recordCommit(end(byHand), AT);
    scene.commits.recordCommit(end(byHand), AT);
    expect(queuedEntriesOf(scene)).toHaveLength(2);
  });

  test('a ticket whose record is damaged refuses the entry, and nothing is queued', () => {
    const scene = sceneOf({ verdict: 'damaged', problem: { code: 'seal-differs' } });
    const refusal = refusalDetailOf(() => { scene.commits.recordCommit(start(BUILDER_ROUND_ONE), AT); });
    expect(refusal).toEqual({ reason: 'ticket-record-unusable', ticketId: TICKET_ID, verdict: 'damaged' });
    expect(queuedEntriesOf(scene)).toEqual([]);
  });
});

describe('the end of User\'s runs that close with no sign-off of the code', () => {
  test('ends each open run of User at the commit named, with the review its start carried', () => {
    const scene = sceneOf();
    scene.commits.recordCommit(start(APPROVAL_OF_THE_CODE), AT);
    expect(scene.commits.openPersonRunsOf(TICKET_ID)).toEqual([APPROVAL_OF_THE_CODE]);
    scene.commits.endOpenPersonRuns(TICKET_ID, SECOND_COMMIT, AT);
    expect(queuedEntriesOf(scene).at(-1)).toEqual({
      entry: 'commit-recorded', moment: 'end', madeBy: APPROVAL_OF_THE_CODE, commit: SECOND_COMMIT, returnedBy: null, at: AT
    });
    expect(scene.commits.openPersonRunsOf(TICKET_ID)).toEqual([]);
  });

  test('ends nothing where no run of User is open', () => {
    const scene = sceneOf();
    scene.commits.endOpenPersonRuns(TICKET_ID, SECOND_COMMIT, AT);
    expect(queuedEntriesOf(scene)).toEqual([]);
  });

  test('a held ticket keeps no entry where the move goes on by itself, and refuses nothing', () => {
    const scene = sceneOf({ verdict: 'damaged', problem: { code: 'seal-differs' } });
    scene.commits.recordCommitWhereUsable(start(BUILDER_ROUND_ONE), AT);
    scene.commits.endOpenPersonRuns(TICKET_ID, SECOND_COMMIT, AT);
    expect(queuedEntriesOf(scene)).toEqual([]);
  });
});
