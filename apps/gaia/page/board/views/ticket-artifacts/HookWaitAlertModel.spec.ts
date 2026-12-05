/**
 * The alert of a ticket that waits on User at a hook. What matters: a hook that could not run says why and marks its files not delivered,
 * a no that halts shows its findings, only the moves forge takes now are offered, run again first, the accept of a red among them, and a
 * ticket at no hook point, or whose hooks all pass or run, has no alert.
 */
import { describe, expect, test } from 'bun:test';

import {
  hookWaitTicket,
  STAGING_SMOKE_FINDING,
  STAGING_SMOKE_SAID_NO,
  STAGING_SMOKE_WAIT,
  TEST_CRITERIA_COULD_NOT_RUN,
  TEST_CRITERIA_WAIT
} from '../../testing/HookWaitFixture.ts';
import { artifactsTicket }    from '../../testing/TicketArtifactsFixture.ts';
import { HookRunWordsUtil }   from '../../utils/HookRunWordsUtil.ts';
import { HookWaitAlertModel } from './HookWaitAlertModel.ts';

describe('the alert of a hook the ticket waits on', () => {
  test('names a hook that could not run, why, the head\'s line, its files not delivered and both moves', () => {
    const alert = HookWaitAlertModel.hookWaitAlertOf(hookWaitTicket());
    expect(alert?.title).toBe('Test criteria could not run');
    expect(HookRunWordsUtil.textOfParts(alert?.causeParts ?? [])).toBe('It ended without delivering test-criteria.md.');
    expect(alert?.trail).toBe('Nothing runs it again by itself: the ticket waits here until you run it again or move the ticket past it.');
    expect(alert?.headLine).toBe('Test criteria · Ticket phase');
    expect(alert?.notDeliveredFileNames).toEqual(['test-criteria.md']);
    expect(alert?.moves.map((move) => [move.label, move.confirmLabel])).toEqual([['Run Test criteria again', 'Run again'], ['Move past Test criteria', 'Move past']]);
  });

  test('shows the findings of a no that halts, in the merge phase, with nothing marked not delivered', () => {
    const alert = HookWaitAlertModel.hookWaitAlertOf(hookWaitTicket(STAGING_SMOKE_WAIT));
    expect([alert?.title, alert?.findings, alert?.causeParts, alert?.notDeliveredFileNames, alert?.headLine])
      .toEqual(['Staging smoke said no', [STAGING_SMOKE_FINDING], [], [], 'Staging smoke · Merge phase']);
  });

  test('offers the accept of a red where forge offers it at a no, and says how the ticket goes on', () => {
    const redOffered = { ...STAGING_SMOKE_WAIT, hooks: [{ ...STAGING_SMOKE_SAID_NO, offers: ['ticket-hook-run-again' as const, 'ticket-hook-red-accept' as const] }] };
    const alert = HookWaitAlertModel.hookWaitAlertOf(hookWaitTicket(redOffered));
    expect(alert?.moves.map((move) => [move.label, move.confirmLabel])).toEqual([['Run Staging smoke again', 'Run again'], ['Accept the red', 'Accept the red']]);
    expect(alert?.trail).toBe('The ticket waits here until you run it again or accept its red.');
  });

  test('offers only the moves forge takes now', () => {
    const onlyMovePast = { ...TEST_CRITERIA_WAIT, hooks: [{ ...TEST_CRITERIA_COULD_NOT_RUN, offers: ['ticket-hook-move-past' as const] }] };
    expect(HookWaitAlertModel.hookWaitAlertOf(hookWaitTicket(onlyMovePast))?.moves.map((move) => move.kind)).toEqual(['ticket-hook-move-past']);
  });

  test('is absent at no hook point, and while every hook of the wait runs, passed or is due', () => {
    expect(HookWaitAlertModel.hookWaitAlertOf(artifactsTicket())).toBeNull();
    expect(HookWaitAlertModel.hookWaitAlertOf(null)).toBeNull();
    for (const standing of ['due', 'running', 'passed'] as const) {
      const wait = {
        ...TEST_CRITERIA_WAIT,
        hooks: [{
          ...TEST_CRITERIA_COULD_NOT_RUN, standing, cause: null, offers: []
        }]
      };
      expect([standing, HookWaitAlertModel.hookWaitAlertOf(hookWaitTicket(wait))]).toEqual([standing, null]);
    }
  });
});
