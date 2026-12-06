/**
 * A ticket's state read and written: a round trip in the writer's fixed key order, an optional key kept only when held, a retired key read
 * past and never written again, the hook point a waiting ticket carries in its own key order, and each problem.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketAtHookPoint } from '../../domain/tracker-model/@types/HookPoint.ts';
import type { Ticket }            from '../../domain/tracker-model/@types/Ticket.ts';
import { ticketFixture }          from '../../testing/BoardFixtures.ts';
import { TicketStateFile }        from './TicketStateFile.ts';
import { TICKET_STATE_FORMAT }    from './constants/TicketStateFormat.ts';

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

function storedTicket(): Ticket {
  return { ...ticketFixture({ id: '007', hold: 'Waits on the example design', pipelineVersion: 2 }), request: 'Alex Example asks for a basket.\n' };
}

function storedDocument(): Record<string, unknown> {
  return JSON.parse(TicketStateFile.contentsOf(storedTicket())) as Record<string, unknown>;
}

function problemOf(document: unknown, numberInFileName = '007'): unknown {
  const reading = TicketStateFile.readingOfBytes(bytesOf(typeof document === 'string' ? document : JSON.stringify(document)), numberInFileName);
  return reading.verdict === 'unreadable' ? reading.problem : null;
}

describe('a ticket\'s state', () => {
  test('reads back as the ticket written, its request among it', () => {
    expect(TicketStateFile.readingOfBytes(bytesOf(TicketStateFile.contentsOf(storedTicket())), '007')).toEqual({ verdict: 'read', ticket: storedTicket() });
  });

  test('is written in the fixed key order, an optional key only when the ticket holds it', () => {
    const keys = Object.keys(storedDocument());
    expect(keys).toEqual([...TICKET_STATE_FORMAT.REQUIRED_KEYS, 'hold']);
    const withoutHold = { ...storedTicket(), frontmatter: { ...storedTicket().frontmatter } };
    delete withoutHold.frontmatter.hold;
    expect(Object.keys(JSON.parse(TicketStateFile.contentsOf(withoutHold)) as object)).toEqual([...TICKET_STATE_FORMAT.REQUIRED_KEYS]);
  });

  test('a stored commit an earlier build wrote is read past, and the next write leaves it out', () => {
    const reading = TicketStateFile.readingOfBytes(bytesOf(JSON.stringify({ ...storedDocument(), commit: 'b'.repeat(40) })), '007');
    expect(reading).toEqual({ verdict: 'read', ticket: storedTicket() });
    if (reading.verdict === 'read') expect(Object.keys(JSON.parse(TicketStateFile.contentsOf(reading.ticket)) as object)).not.toContain('commit');
  });
});

const WAITING_STATE: TicketAtHookPoint = {
  hookPoint:       'after-the-build',
  entry:           'built',
  pipelineVersion: 2,
  enteredAt:       '2026-12-02T09:00:00+01:00',
  handedOver:      { commit: 'a'.repeat(40), tree: null, target: 'main' },
};

describe('a ticket\'s state at a hook point', () => {
  test('reads back as written, the hook point last and in its own key order', () => {
    const waiting = { ...storedTicket(), frontmatter: { ...storedTicket().frontmatter, hookPoint: { ...WAITING_STATE, handedOver: null } } };
    const document = JSON.parse(TicketStateFile.contentsOf(waiting)) as Record<string, unknown>;
    expect(Object.keys(document).at(-1)).toBe('hookPoint');
    expect(Object.keys(document['hookPoint'] as object)).toEqual([...TICKET_STATE_FORMAT.HOOK_POINT_KEYS]);
    expect(TicketStateFile.readingOfBytes(bytesOf(TicketStateFile.contentsOf(waiting)), '007')).toEqual({ verdict: 'read', ticket: waiting });
  });

  test('keeps the code handed over, a commit or tree the hold did not read stored as null', () => {
    const waiting = { ...storedTicket(), frontmatter: { ...storedTicket().frontmatter, hookPoint: WAITING_STATE } };
    expect(TicketStateFile.readingOfBytes(bytesOf(TicketStateFile.contentsOf(waiting)), '007')).toEqual({ verdict: 'read', ticket: waiting });
  });

  test('refuses a stored hook point it does not know, or whose code handed over names no target', () => {
    expect(problemOf({ ...storedDocument(), hookPoint: { ...WAITING_STATE, hookPoint: 'after-the-lunch' } }))
      .toMatchObject({ code: 'not-a-word-of', field: 'hookPoint.hookPoint' });
    expect(problemOf({ ...storedDocument(), hookPoint: { ...WAITING_STATE, handedOver: { commit: null, tree: null } } }))
      .toEqual({ code: 'missing', field: 'hookPoint.handedOver.target' });
  });
});

describe('a ticket\'s state that cannot be read', () => {
  test('names a key the format does not know', () => {
    expect(problemOf({ ...storedDocument(), body: 'A body.' })).toMatchObject({ code: 'not-a-key-of', field: 'ticket', key: 'body' });
  });

  test('names a missing key', () => {
    const { request: _request, ...document } = storedDocument();
    expect(problemOf(document)).toEqual({ code: 'missing', field: 'request' });
  });

  test('names a number another file is named for', () => {
    expect(problemOf(storedDocument(), '008')).toEqual({
      code: 'names-another-ticket', field: 'ticketNumber', numberInFileName: '008', storedTicketNumber: '007'
    });
  });

  test('refuses an older format and a format it does not read', () => {
    expect(problemOf({ ...storedDocument(), formatVersion: 0 })).toEqual({ code: 'older-format', field: 'formatVersion', storedVersion: 0 });
    expect(problemOf({ ...storedDocument(), formatVersion: 'one' })).toMatchObject({ code: 'format-version-not-read', field: 'formatVersion', storedValue: 'one' });
  });

  test('refuses a type the format does not know', () => {
    expect(problemOf({ ...storedDocument(), type: 'feature' })).toMatchObject({ code: 'not-a-word-of', field: 'type', storedValue: 'feature' });
  });

  test('refuses text that is not JSON', () => {
    expect(problemOf('not json')).toMatchObject({ code: expect.any(String) });
  });
});
