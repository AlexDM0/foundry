/**
 * A crash between the hold that entered a hook point with a list and the hold that leaves it: the state is stored, so a fresh Board from
 * the stored files derives `leave-hook-point` again, and the exit's move is made once, by the hold that wrote the leave. A leave lost to a
 * crash before its write is derived again; a leave written is never derived twice. The state's own stored format is held by
 * `TicketStateFile.spec.ts`; here a hold's writes are copies of what it changed.
 */
import { describe, expect, test } from 'bun:test';

import { ticketFixture }  from '../../testing/BoardFixtures.ts';
import type { LogRecord } from './@types/LogRecord.ts';
import type { Task }      from './@types/Task.ts';
import type { Ticket }    from './@types/Ticket.ts';
import {
  followPlaybookOnce,
  hookPointWorldOf,
  HOOK_POINT_AT,
  NO_BODY_GAPS,
  type HookPointWorld
} from './testing/HookPointWorld.ts';

const AT = HOOK_POINT_AT;

/** What a hold wrote: the ticket's state, the rows, and the log so far. */
interface StoredFiles {
  ticket: Ticket;
  tasks:  Task[];
  log:    readonly LogRecord[];
}

function storedFilesOf(world: HookPointWorld, logBefore: readonly LogRecord[]): StoredFiles {
  const [ticket] = world.tickets;
  if (ticket === undefined) throw new Error('the world holds ticket 001');
  return {
    ticket: structuredClone(ticket),
    tasks:  structuredClone(world.progress.tasks),
    log:    [...logBefore, ...world.records],
  };
}

/** A fresh Board from the stored files, every hook of the list passed, as Hephaestus starts again after the crash. */
function worldFrom(files: StoredFiles): HookPointWorld {
  const world = hookPointWorldOf({
    tickets:          [structuredClone(files.ticket)],
    tasks:            structuredClone(files.tasks),
    storedLogRecords: files.log,
    ticketReviewIsOn: false,
    lists:            { 'after-the-spec-or-ticket-step': ['hook-1'] },
  });
  world.passed.add('hook-1');
  return world;
}

function committedRecordsIn(log: readonly LogRecord[]): number {
  return log.filter((record) => record.kind === 'ticket-committed').length;
}

describe('a crash between the entry\'s hold and the leave', () => {
  function enteredFiles(): StoredFiles {
    const entering = hookPointWorldOf({
      tickets:          [ticketFixture({ id: '001', status: 'draft' })],
      ticketReviewIsOn: false,
      lists:            { 'after-the-spec-or-ticket-step': ['hook-1'] },
    });
    entering.board.submitDraftTickets(['001'], NO_BODY_GAPS, AT);
    return storedFilesOf(entering, []);
  }

  test('stores the wait, so a fresh Board reads the ticket at its hook point and derives the leave', () => {
    const files = enteredFiles();
    const restarted = worldFrom(files);
    expect(restarted.board.hookPointOfTicket('001')).toMatchObject({ hookPoint: 'after-the-spec-or-ticket-step', entry: 'submitted', pipelineVersion: 1 });
    expect(followPlaybookOnce(restarted.board).map((step) => step.kind)).toContain('leave-hook-point');
  });

  test('derives the leave again when the hold that left crashed before its write, and the exit commits the ticket once', () => {
    const files = enteredFiles();
    followPlaybookOnce(worldFrom(files).board);

    const again = worldFrom(files);
    expect(followPlaybookOnce(again.board).filter((step) => step.kind === 'leave-hook-point')).toEqual([{ kind: 'leave-hook-point', ticketId: '001', how: 'passed' }]);
    expect(again.tickets[0]?.frontmatter.status).toBe('committed');
    expect(committedRecordsIn(again.records)).toBe(1);

    const afterTheLeave = worldFrom(storedFilesOf(again, files.log));
    expect(afterTheLeave.board.hookPointOfTicket('001')).toBeNull();
    expect(followPlaybookOnce(afterTheLeave.board).map((step) => step.kind)).not.toContain('leave-hook-point');
    expect(committedRecordsIn([...files.log, ...again.records, ...afterTheLeave.records])).toBe(1);
  });

  test('applies a leave derived twice in one hold once, since the second finds the ticket at no hook point', () => {
    const world = worldFrom(enteredFiles());
    expect(world.board.leaveHookPoint('001', AT).logged.map((record) => record.kind)).toEqual(['hook-point-left', 'ticket-committed']);
    expect(world.board.leaveHookPoint('001', AT).logged).toEqual([]);
  });
});
