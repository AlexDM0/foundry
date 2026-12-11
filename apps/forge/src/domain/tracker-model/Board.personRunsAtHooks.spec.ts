/**
 * User's run at a hook done by User starts only where the hook point holds the ticket's code: after the build, the review and Approve the
 * code, a regate's tree included. A hook point of the Ticket phase holds no code, and the one after the merge holds no branch of the
 * ticket, so neither starts one.
 */
import { describe, expect, test } from 'bun:test';

import type { HandedOverCode, HookPointEntry, HookPointName } from './@types/HookPoint.ts';
import type { SignOffHook }                                   from './@types/Pipeline.ts';
import type { ArtifactVersionEntry }                          from './@types/TicketRecord.ts';
import {
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  versionWithHooks,
  type HookRunWorld
} from './testing/HookRunWorld.ts';

const AT = HOOK_RUN_AT;

const SIGN_OFF_HOOK: SignOffHook = {
  hookId:      'hook-1',
  name:        'Look at the report',
  workDoneBy:  'you',
  mustSignOff: [{ kind: 'delivered-file', fileName: 'report.md' }],
  alsoSee:     [],
  showMe:      'what-changed-since-signed-off',
};

const REPORT_ENTRY: ArtifactVersionEntry = {
  entry: 'artifact-version', fileName: 'report.md', version: 'a'.repeat(64), byteCount: 12, at: AT, deliveredBy: { kind: 'script', rowId: 'hook-0', runIdentity: 'J1/1' },
};

/** Ticket `001` halted at a hook done by User at `hookPoint`, entered as `entry` with `handedOver`. */
function haltedAt(hookPoint: HookPointName, entry: HookPointEntry, handedOver: HandedOverCode | null): HookRunWorld {
  const world = hookRunWorldOf({
    version:              versionWithHooks({ [hookPoint]: [SIGN_OFF_HOOK] }),
    ticket:               { status: 'in-review', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [REPORT_ENTRY] } }]]),
  });
  world.board.enterHookPoint('001', { hookPoint, entry, handedOver }, AT);
  return world;
}

describe('User\'s run at a hook done by User', () => {
  test('starts at the code its hook point holds, after the build', () => {
    const world = haltedAt('after-the-build', 'built', handedOverAt(HANDED_OVER_COMMIT));
    world.board.startPersonRunsAtSignOffHooks(AT);
    expect(world.board.openPersonRunsOf('001')).toMatchObject([{ rowId: 'hook-1', review: null }]);
  });

  test('starts at no commit where a regate handed the code over by its tree alone', () => {
    const world = haltedAt('after-the-build', 'regated', { commit: null, tree: 'e'.repeat(40), target: 'main' });
    world.board.startPersonRunsAtSignOffHooks(AT);
    expect(world.board.openPersonRunsOf('001')).toMatchObject([{ rowId: 'hook-1', review: null }]);
  });

  test('starts none at a hook point that holds no handed-over code', () => {
    const world = haltedAt('after-the-ticket', 'submitted', null);
    expect(world.board.signOffWaitsOf().map((wait) => wait.hookId)).toEqual(['hook-1']);
    world.board.startPersonRunsAtSignOffHooks(AT);
    expect(world.board.openPersonRunsOf('001')).toEqual([]);
  });

  test('starts none after the merge, where the code handed over is no branch of the ticket', () => {
    const world = haltedAt('after-the-merge', 'released', handedOverAt(HANDED_OVER_COMMIT));
    expect(world.board.signOffWaitsOf().map((wait) => wait.hookId)).toEqual(['hook-1']);
    world.board.startPersonRunsAtSignOffHooks(AT);
    expect(world.board.openPersonRunsOf('001')).toEqual([]);
  });
});
