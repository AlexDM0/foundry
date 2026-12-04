/**
 * A script hook's end as its verdict: the exit status says yes or no, every end that is no exit is "could not run", and a file its Delivers
 * still expect, missing or too large, makes even a yes "could not run". Only an exit hands its folder over.
 */
import { mkdirSync, truncateSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { ChildEnd }                                  from '../../domain/talos/ChildRecord.ts';
import type { DeliversEntry }                             from '../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketRecord }                              from '../../domain/tracker-model/@types/TicketRecord.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { LARGEST_STORED_FILE_BYTES }                      from '../artifact-storage/TicketArtifacts.ts';
import type { ScriptHookFailure }                         from './@types/ScriptHookRun.ts';
import { ScriptHookEnding }                               from './ScriptHookEnding.ts';

const AT = '2026-12-04T10:00:00.000Z';
const HOOK_ROW = 'hook-3';
const NO_SHORTFALL = Object.freeze({ missing: [], tooLarge: [] });
const DELIVERS: readonly DeliversEntry[] = [{ fileName: 'smoke-report.md', expects: { kind: 'exactly-one' } }];

function endOf(overrides: Partial<ChildEnd>): ChildEnd {
  return {
    reason: 'exited', exitCode: 0, signal: null, detail: null, runMilliseconds: 1200, ...overrides
  };
}

function recordDeliveredBy(rowId: string): TicketRecord {
  return {
    formatVersion: 1,
    ticketNumber:  '007',
    entries:       [{
      entry:       'artifact-version',
      fileName:    'smoke-report.md',
      version:     'b'.repeat(64),
      byteCount:   12,
      at:          AT,
      deliveredBy: { kind: 'script', rowId, runIdentity: 'J4' },
    }],
  };
}

describe('the verdict of a script hook\'s end', () => {
  test('exit status 0 is yes and any other exit status is no', () => {
    expect(ScriptHookEnding.verdictOf(endOf({ exitCode: 0 }), NO_SHORTFALL)).toEqual({ verdict: 'yes' });
    expect(ScriptHookEnding.verdictOf(endOf({ exitCode: 3 }), NO_SHORTFALL)).toEqual({ verdict: 'no', exitCode: 3 });
  });

  test('a run its bound stopped could not run, whatever it printed', () => {
    expect(ScriptHookEnding.verdictOf(endOf({ reason: 'time-bound', exitCode: null, runMilliseconds: 60_000 }), NO_SHORTFALL))
      .toEqual({ verdict: 'could-not-run', failure: { cause: 'time-bound', runMilliseconds: 60_000 } });
  });

  test('a launch that never started a program could not run, with the reason Talos recorded', () => {
    expect(ScriptHookEnding.verdictOf(endOf({ reason: 'spawn-failed', exitCode: null, detail: 'ENOENT' }), NO_SHORTFALL))
      .toEqual({ verdict: 'could-not-run', failure: { cause: 'spawn-failed', detail: 'ENOENT' } });
  });

  test('a program stopped by a signal, by the end of Talos\'s lease or by a pause gave no exit status, so it could not run', () => {
    expect(ScriptHookEnding.verdictOf(endOf({ reason: 'signalled', exitCode: null, signal: 'SIGKILL' }), NO_SHORTFALL))
      .toEqual({ verdict: 'could-not-run', failure: { cause: 'stopped', endReason: 'signalled', signal: 'SIGKILL' } });
    expect(ScriptHookEnding.verdictOf(endOf({ reason: 'lease-ended', exitCode: null }), NO_SHORTFALL))
      .toEqual({ verdict: 'could-not-run', failure: { cause: 'stopped', endReason: 'lease-ended', signal: null } });
    expect(ScriptHookEnding.verdictOf(endOf({ exitCode: null, signal: 'SIGTERM' }), NO_SHORTFALL))
      .toEqual({ verdict: 'could-not-run', failure: { cause: 'stopped', endReason: 'signalled', signal: 'SIGTERM' } });
  });

  test('a lost line could not run', () => {
    expect(ScriptHookEnding.verdictOf('lost', NO_SHORTFALL)).toEqual({ verdict: 'could-not-run', failure: { cause: 'line-lost' } });
  });

  test('an expected file missing or too large makes a yes and a no alike "could not run", naming the files', () => {
    const shortfall = { missing: ['smoke-report.md'], tooLarge: ['trace.zip'] };
    const failure: ScriptHookFailure = { cause: 'delivery-short', missing: ['smoke-report.md'], tooLarge: ['trace.zip'] };
    expect(ScriptHookEnding.verdictOf(endOf({ exitCode: 0 }), shortfall)).toEqual({ verdict: 'could-not-run', failure });
    expect(ScriptHookEnding.verdictOf(endOf({ exitCode: 1 }), shortfall)).toEqual({ verdict: 'could-not-run', failure });
  });

  test('only a program that exited by itself hands its folder over', () => {
    expect(ScriptHookEnding.handsOverAt(endOf({ exitCode: 0 }))).toBe(true);
    expect(ScriptHookEnding.handsOverAt(endOf({ exitCode: 2 }))).toBe(true);
    expect(ScriptHookEnding.handsOverAt(endOf({ reason: 'time-bound', exitCode: null }))).toBe(false);
    expect(ScriptHookEnding.handsOverAt('lost')).toBe(false);
  });
});

describe('the shortfall of a script hook\'s folder once handed over', () => {
  let deliveriesFolder = '';

  beforeEach(() => {
    deliveriesFolder = join(createScratchDirectory('script-hook-ending'), 'hand-over');
    mkdirSync(deliveriesFolder);
  });

  afterEach(() => {
    removeScratchDirectory(join(deliveriesFolder, '..'));
  });

  test('is none once the hook\'s own row holds the expected file', () => {
    expect(ScriptHookEnding.shortfallOf(DELIVERS, recordDeliveredBy(HOOK_ROW), HOOK_ROW, deliveriesFolder)).toEqual(NO_SHORTFALL);
  });

  test('names the expected file another row delivered, or nobody did', () => {
    expect(ScriptHookEnding.shortfallOf(DELIVERS, recordDeliveredBy('builder'), HOOK_ROW, deliveriesFolder).missing).toEqual(['smoke-report.md']);
    expect(ScriptHookEnding.shortfallOf(DELIVERS, null, HOOK_ROW, deliveriesFolder).missing).toEqual(['smoke-report.md']);
  });

  test('names an expected file the folder holds larger than forge stores', () => {
    const tooLargePath = join(deliveriesFolder, 'smoke-report.md');
    writeFileSync(tooLargePath, '');
    truncateSync(tooLargePath, LARGEST_STORED_FILE_BYTES + 1);
    expect(ScriptHookEnding.shortfallOf(DELIVERS, null, HOOK_ROW, deliveriesFolder)).toEqual({ missing: ['smoke-report.md'], tooLarge: ['smoke-report.md'] });
  });
});
