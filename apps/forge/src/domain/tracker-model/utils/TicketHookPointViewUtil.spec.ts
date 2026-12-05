/**
 * A ticket's wait at a hook point as a view reads it, on a Board whose hooks really ran: each hook stands as the forecast and wait say, or
 * as the log or the Board's own standings where given; runs carry their outcomes, User's moves keep who and why, the offers are exactly
 * the moves the Board takes, and only the present wait's runs are shown.
 */
import { describe, expect, test } from 'bun:test';

import type { HookPointName } from '../@types/HookPoint.ts';
import type { Hook }          from '../@types/Pipeline.ts';
import {
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  scriptHookOf,
  versionWithHooks,
  type HookRunWorld
} from '../testing/HookRunWorld.ts';
import { TicketHookPointViewUtil } from './TicketHookPointViewUtil.ts';

const HOOK_POINT: HookPointName = 'after-the-build';

const REPORT: Hook['delivers'] = [{ fileName: 'report.md', expects: { kind: 'exactly-one' } }];

function builtWorld(hooks: Hook[]): HookRunWorld {
  const world = hookRunWorldOf({ version: versionWithHooks({ [HOOK_POINT]: hooks }), ticket: { status: 'in-progress', branch: 'forge/001' } });
  world.board.enterHookPoint('001', { hookPoint: HOOK_POINT, entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
  return world;
}

function viewOf(world: HookRunWorld, forecast: 'forecast' | 'no-forecast' | 'board-standings' = 'forecast') {
  const state = world.board.hookPointOfTicket('001');
  if (state === null) throw new Error('the ticket waits at no hook point');
  const hooks = world.board.ticketPipelineViewOf('001').hookPoints[state.hookPoint].hooks
    .flatMap((hookId) => world.board.hookOfRun({ ticketIds: ['001'], hookId }) ?? []);
  return TicketHookPointViewUtil.hookPointViewOf({
    ticketId:      '001',
    state,
    hooks,
    forecastSteps: forecast === 'no-forecast' ? [] : world.board.ticketForecastsOf(null).find((candidate) => candidate.ticketId === '001')?.steps ?? [],
    wait:          world.board.hookWaitsOf()[0] ?? null,
    logRecords:    world.records,
    ...(forecast === 'board-standings' ? { standings: world.board.hookRunStandingsOf('001') } : {}),
  });
}

describe('TicketHookPointViewUtil.hookPointViewOf', () => {
  test('names the hook point and its hooks in run order, each due before anything ran, and a due hook offers only the move past', () => {
    const view = viewOf(builtWorld([scriptHookOf('hook-1'), scriptHookOf('hook-2')]));
    expect([view.hookPoint, view.pipelineVersion, view.enteredAt]).toEqual([HOOK_POINT, 1, HOOK_RUN_AT]);
    expect(view.hooks.map((hook) => [hook.hook.hookId, hook.standing, hook.offers])).toEqual([
      ['hook-1', 'due', ['move-past']],
      ['hook-2', 'due', ['move-past']],
    ]);
  });

  test('a passed hook carries its run with the yes, and the next stands running with no offer', () => {
    const world = builtWorld([scriptHookOf('hook-1'), scriptHookOf('hook-2')]);
    world.follow();
    const firstRun = world.endRun({ outcome: 'said-yes' });
    world.follow();
    const [first, second] = viewOf(world).hooks;
    expect([first?.standing, first?.runs.map((run) => [run.jobId, run.outcome, run.endedAt])]).toEqual(['passed', [[firstRun, 'said-yes', HOOK_RUN_AT]]]);
    expect([second?.standing, second?.runs.map((run) => run.outcome), second?.offers]).toEqual(['running', [null], []]);
  });

  test('a hook that could not run stands with its cause and offers both moves, and User\'s run again is kept with who and why', () => {
    const world = builtWorld([scriptHookOf('hook-1', { delivers: [...REPORT] })]);
    world.follow();
    world.endRun({ outcome: 'could-not-run', cause: 'time-bound' });
    const [couldNotRun] = viewOf(world).hooks;
    expect(couldNotRun).toMatchObject({ standing: 'could-not-run', cause: 'time-bound', offers: ['run-again', 'move-past'] });
    expect(couldNotRun?.runs.map((run) => [run.outcome, run.cause])).toEqual([['could-not-run', 'time-bound']]);

    world.board.askToRunHookAgain('001', 'hook-1', 'The example service is back.', HOOK_RUN_AT);
    const [askedAgain] = viewOf(world).hooks;
    expect([askedAgain?.standing, askedAgain?.movesByHand]).toEqual(['due', [{
      move: 'run-again', by: 'USER', reason: 'The example service is back.', at: HOOK_RUN_AT
    }]]);
  });

  test('a no that halts for User stands said-no with its findings, offering a run again and the accept of its red, never a move past', () => {
    const world = builtWorld([scriptHookOf('hook-1', { whenItSaysNo: { kind: 'halts-for-you' } })]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example check failed'] });
    expect(viewOf(world).hooks.map((hook) => [hook.standing, hook.findings, hook.offers, hook.acceptOffered])).toEqual([
      ['said-no', ['The example check failed'], ['run-again'], true],
    ]);
  });

  test('a no that returns the work by itself offers no accept of its red, as the Board takes none', () => {
    const world = builtWorld([scriptHookOf('hook-1', { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } })]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example check failed'] });
    expect(viewOf(world, 'board-standings').hooks.map((hook) => [hook.standing, hook.acceptOffered])).toEqual([['said-no', false]]);
  });

  test('a hook whose red User accepted stands passed, with the accept naming the run whose no it let through', () => {
    const world = builtWorld([scriptHookOf('hook-1', { whenItSaysNo: { kind: 'halts-for-you' } })]);
    world.follow();
    const redJobId = world.endRun({ outcome: 'said-no', findings: ['The example check failed'] });
    world.board.acceptHookRed('001', 'hook-1', 'The example check is known to fail here.', HOOK_RUN_AT);
    const [accepted] = viewOf(world).hooks;
    expect([accepted?.standing, accepted?.acceptOffered, accepted?.redsAccepted]).toEqual(['passed', false, [{
      jobId: redJobId, by: 'USER', reason: 'The example check is known to fail here.', at: HOOK_RUN_AT
    }]]);
  });

  test('a hook User moved past stands passed, with the move kept', () => {
    const world = builtWorld([scriptHookOf('hook-1', { delivers: [...REPORT] }), scriptHookOf('hook-2')]);
    world.follow();
    world.endRun({ outcome: 'could-not-run', cause: 'time-bound' });
    world.board.moveTicketPastHook('001', 'hook-1', 'The report is not needed.', HOOK_RUN_AT);
    const [movedPast] = viewOf(world).hooks;
    expect([movedPast?.standing, movedPast?.movesByHand.map((move) => move.move)]).toEqual(['passed', ['move-past']]);
  });

  test('the runs of an earlier wait at the same hook point are not shown', () => {
    const world = builtWorld([scriptHookOf('hook-1'), scriptHookOf('hook-2', { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } })]);
    world.follow();
    world.endRun({ outcome: 'said-yes' });
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example is wrong'] });
    world.follow();
    world.board.enterHookPoint('001', { hookPoint: HOOK_POINT, entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
    expect(viewOf(world).hooks.map((hook) => hook.runs.length)).toEqual([0, 0]);
  });

  test('a ticket forecast for none, as one being written, stands each hook as the log says, not as passed', () => {
    const world = builtWorld([scriptHookOf('hook-1'), scriptHookOf('hook-2', { delivers: [...REPORT] }), scriptHookOf('hook-3')]);
    world.follow();
    world.endRun({ outcome: 'said-yes' });
    world.follow();
    expect(viewOf(world, 'no-forecast').hooks.map((hook) => hook.standing)).toEqual(['passed', 'running', 'due']);
    world.endRun({ outcome: 'could-not-run', cause: 'time-bound' });
    expect(viewOf(world, 'no-forecast').hooks.map((hook) => [hook.standing, hook.cause, hook.offers])).toEqual([
      ['passed', null, []],
      ['could-not-run', 'time-bound', ['run-again', 'move-past']],
      ['due', null, ['move-past']],
    ]);
  });

  test('with the Board\'s standings, a hook that passed at an earlier wait on the same version reads passed, as the Board moves it', () => {
    const world = builtWorld([scriptHookOf('hook-1', { codeAccess: 'snapshot' }), scriptHookOf('hook-2', { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } })]);
    world.follow();
    world.endRun({ outcome: 'said-yes' });
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example is wrong'] });
    world.follow();
    world.board.enterHookPoint('001', { hookPoint: HOOK_POINT, entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
    expect(viewOf(world, 'no-forecast').hooks.map((hook) => hook.standing)).toEqual(['due', 'due']);
    expect(viewOf(world, 'board-standings').hooks.map((hook) => hook.standing)).toEqual(['passed', 'due']);
    world.follow();
    expect(world.jobs().map((job) => job.hookId)).toEqual(['hook-2']);
  });
});
