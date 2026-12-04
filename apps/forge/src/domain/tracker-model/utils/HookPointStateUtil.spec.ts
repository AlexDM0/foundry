/**
 * The rules of a ticket at a hook point against their own contract: the Ticket phase's hook points read the ticket's own version and the
 * rest the applied one, a hook point with no version or of a route not taken is dormant, a wait ends only once every hook entered with
 * passed, and each path's exit is the move today's code makes at that boundary.
 */
import { describe, expect, test } from 'bun:test';

import { pipelineVersionFixture } from '../../../testing/BoardFixtures.ts';
import type { HookPointName }     from '../@types/HookPoint.ts';
import type { LogRecord }         from '../@types/LogRecord.ts';
import { HOOK_POINT_ENTRIES }     from '../constants/HookPointVocabulary.ts';
import { HookPointStateUtil }     from './HookPointStateUtil.ts';
import { PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';

const AT = '2026-12-04T10:00:00+01:00';

function versionOfRoute(versionNumber: number, route: 'single-ticket' | 'spec-then-plan') {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.ticketPhase.route = route;
  return pipelineVersionFixture({ versionNumber, definition });
}

function enteredRecord(ticketId: string, hookPoint: HookPointName, pipelineVersion?: number): LogRecord {
  return {
    at: AT, kind: 'hook-point-entered', ticketId, fields: { hookPoint, entry: 'built', ...(pipelineVersion === undefined ? {} : { pipelineVersion }) }
  };
}

describe('the version a hook point reads', () => {
  test('is the ticket\'s own in its Ticket phase and the applied one after it', () => {
    const own = versionOfRoute(1, 'spec-then-plan');
    const applied = versionOfRoute(2, 'single-ticket');
    expect(HookPointStateUtil.versionAtHookPoint('after-the-plan', own, applied)).toBe(own);
    expect(HookPointStateUtil.versionAtHookPoint('after-the-spec-or-ticket-step', own, applied)).toBe(own);
    expect(HookPointStateUtil.versionAtHookPoint('after-the-ticket', own, applied)).toBe(applied);
    expect(HookPointStateUtil.versionAtHookPoint('after-the-merge', own, applied)).toBe(applied);
  });

  test('so a ticket filed on "Spec, then plan" passes after the plan by its own route, whatever route is applied now', () => {
    const own = versionOfRoute(1, 'spec-then-plan');
    expect(HookPointStateUtil.hookPointIsDormantIn(HookPointStateUtil.versionAtHookPoint('after-the-plan', own, versionOfRoute(2, 'single-ticket')), 'after-the-plan'))
      .toBe(false);
    expect(HookPointStateUtil.hookPointIsDormantIn(versionOfRoute(2, 'single-ticket'), 'after-the-plan')).toBe(true);
  });

  test('is dormant where no version was applied, as there is no list to run', () => {
    expect(HookPointStateUtil.hookPointIsDormantIn(null, 'after-the-build')).toBe(true);
    expect(HookPointStateUtil.hooksAtHookPointOf(null, 'after-the-build')).toEqual([]);
  });
});

describe('a wait at a hook point', () => {
  test('ends once every hook it entered with passed, whatever else passed', () => {
    expect(HookPointStateUtil.hooksHavePassed(['hook-1', 'hook-2'], ['hook-2'])).toBe(false);
    expect(HookPointStateUtil.hooksHavePassed(['hook-1', 'hook-2'], ['hook-2', 'hook-1', 'hook-3'])).toBe(true);
    expect(HookPointStateUtil.hooksHavePassed([], [])).toBe(true);
  });

  test('reads the version of the newest entry of that hook point, and never where the ticket never waited there', () => {
    const records = [enteredRecord('001', 'after-the-build', 1), enteredRecord('002', 'after-the-build', 3), enteredRecord('001', 'after-the-build')];
    expect(HookPointStateUtil.newestEnteredVersionOf(records, '001', 'after-the-build')).toBeNull();
    expect(HookPointStateUtil.newestEnteredVersionOf(records.slice(0, 2), '001', 'after-the-build')).toBe(1);
    expect(HookPointStateUtil.newestEnteredVersionOf(records, '001', 'after-the-review')).toBe('never');
  });
});

describe('the exit of each path', () => {
  test('is today\'s move at that boundary', () => {
    expect(Object.fromEntries(HOOK_POINT_ENTRIES.map((entry) => [entry, HookPointStateUtil.exitOf(entry)]))).toEqual({
      'submitted':         'commit-or-before-review',
      'readied-by-user':   'commit',
      'finder-abandoned':  'before-review',
      'document-ready':    'approve-document-head',
      'committed':         'none',
      'reopened':          'none',
      'track-merge-filed': 'none',
      'built':             'into-review-then-queue',
      'reviewed':          'queue',
      'regated':           'queue',
      'requeued':          'queue',
      'accepted':          'none',
      'track-queued':      'none',
      'released':          'none',
      'delivered-by-hand': 'none',
    });
  });

  test('of the queue leaves the hook point after the review, or after the build while the review phase is off', () => {
    expect(HookPointStateUtil.hookPointBeforeApproveTheCode(true)).toBe('after-the-review');
    expect(HookPointStateUtil.hookPointBeforeApproveTheCode(false)).toBe('after-the-build');
  });

  test('of a document leaves the spec\'s hook point or the plan\'s, and back', () => {
    expect(HookPointStateUtil.hookPointOfDocument('spec')).toBe('after-the-spec-or-ticket-step');
    expect(HookPointStateUtil.hookPointOfDocument('plan')).toBe('after-the-plan');
    expect(HookPointStateUtil.documentAtHookPoint('after-the-plan')).toBe('plan');
    expect(HookPointStateUtil.documentAtHookPoint('after-the-spec-or-ticket-step')).toBe('spec');
  });

  test('reads the Ticket phase\'s hook points as the ticket\'s own, and a value for every hook point in run order', () => {
    expect(HookPointStateUtil.readsTheTicketsOwnVersion('after-the-plan')).toBe(true);
    expect(HookPointStateUtil.readsTheTicketsOwnVersion('after-the-ticket')).toBe(false);
    expect(Object.keys(HookPointStateUtil.byHookPoint((hookPoint) => hookPoint))).toEqual([
      'after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket', 'after-the-build', 'after-the-review', 'after-approve-the-code', 'after-the-merge',
    ]);
  });
});

describe('the hooks a version lists at a hook point', () => {
  function versionWithHooks(versionNumber: number, hookIds: readonly ('hook-1' | 'hook-2')[]) {
    const version = versionOfRoute(versionNumber, 'single-ticket');
    for (const hookId of hookIds) version.definition.hookPoints['after-the-build'].push({ hookId, ...PipelineDefinitionUtil.newHookFieldsOf('agent', hookId) } as never);
    return version;
  }

  test('are the version\'s list in its order, read from the version given, an older one too', () => {
    const older = versionWithHooks(1, ['hook-1']);
    const applied = versionWithHooks(2, ['hook-1', 'hook-2']);
    expect(HookPointStateUtil.hooksAtHookPointOf(applied, 'after-the-build')).toEqual(['hook-1', 'hook-2']);
    expect(HookPointStateUtil.hooksAtHookPointOf(older, 'after-the-build')).toEqual(['hook-1']);
  });

  test('are none at a dormant hook point, whose list the version keeps', () => {
    const version = versionWithHooks(1, []);
    version.definition.hookPoints['after-the-review'].push({ hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Review notes') } as never);
    expect(version.definition.reviewPhase.enabled).toBe(false);
    expect(HookPointStateUtil.hooksAtHookPointOf(version, 'after-the-review')).toEqual([]);
    expect(version.definition.hookPoints['after-the-review']).toHaveLength(1);
  });
});
