/** One line of Gaia's log per relay entry. What matters: each line names the forge, what was dropped or refused and why, on one line. */
import { describe, expect, test } from 'bun:test';

import { BoardRelayLogUtil } from './BoardRelayLogUtil.ts';

describe('a relay log line', () => {
  test('names the forge, the stream and the keys of an event it dropped', () => {
    expect(BoardRelayLogUtil.lineOf({
      kind: 'event-dropped', trackerId: 'example-storefront-7c41', stream: '/api/v1/profiles/P1/stream', eventName: 'line', invalidKeys: ['text'],
    })).toBe('Gaia dropped a line event of example-storefront-7c41\'s /api/v1/profiles/P1/stream it could not read: text.\n');
  });

  test('names both versions of a handshake that differs, and the keys of a board it could not read', () => {
    expect(BoardRelayLogUtil.lineOf({
      kind: 'handshake-version-differs', trackerId: 'example', stream: '/api/v4/events', versionWatchRead: { major: 1, minor: 23 }, versionHandshakeNamed: null,
    })).toBe('Gaia closed example\'s /api/v4/events: its handshake named version none, and the watch read 1.23.\n');
    expect(BoardRelayLogUtil.lineOf({ kind: 'board-unreadable', trackerId: 'example', invalidKeys: ['hephaestus', 'jobs[0].id'] }))
      .toBe('Gaia could not read example\'s board: hephaestus, jobs[0].id.\n');
  });

  test('names the keys of a presence it could not read the waiting work of', () => {
    expect(BoardRelayLogUtil.lineOf({ kind: 'presence-unreadable', trackerId: 'example', invalidKeys: ['interruptedWork'] }))
      .toBe('Gaia could not read what example\'s waiting work waits for: interruptedWork.\n');
  });

  test('names the part of the pipeline\'s record it could not read, and its keys', () => {
    expect(BoardRelayLogUtil.lineOf({
      kind: 'pipeline-record-unreadable', trackerId: 'example', part: 'draft', invalidKeys: ['readingVerdict']
    }))
      .toBe('Gaia could not read the pipeline draft of example: readingVerdict.\n');
  });
});
