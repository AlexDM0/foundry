/**
 * A ticket's hook points on its form. What matters: each hook point with hooks is placed by where the ticket stands (a queued ticket past
 * the hook point after the review, an accepted one also past Approve the code's), the one it waits at shows each hook's standing, its runs
 * with how each ended and why, and User's moves by hand, a dormant or empty hook point is left out, and a closed-off ticket shows none.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }                   from '../../../@types/board/BoardDocument.ts';
import type { BoardTicketDocument }             from '../../../@types/board/BoardTicketDocuments.ts';
import { EXAMPLE_DETAIL_FORMAT }                from '../../testing/DetailBoardFixture.ts';
import { hookWaitTicket, STAGING_SMOKE_WAIT }   from '../../testing/HookWaitFixture.ts';
import { pipelineBoardStateOf }                 from '../../testing/PipelineFixture.ts';
import { artifactsTicket, withArtifactsTicket } from '../../testing/TicketArtifactsFixture.ts';
import { TicketHooksModel }                     from './TicketHooksModel.ts';

function boardWith(ticket: BoardTicketDocument, queuedTicketIds: readonly string[] = []): BoardDocument {
  const board = withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'), ticket);
  return { ...board, mergeQueue: { ...board.mergeQueue, queuedTicketIds } };
}

function placesOf(ticket: BoardTicketDocument, queuedTicketIds: readonly string[] = []): string[] {
  return TicketHooksModel.hookPointGroupsOf(ticket, boardWith(ticket, queuedTicketIds), EXAMPLE_DETAIL_FORMAT)
    .map((group) => `${group.title} · ${group.placeText}: ${group.hooks.map((hook) => hook.name).join(', ')}`);
}

describe('a ticket\'s hook points', () => {
  test('waiting after the plan: the wait\'s hooks here, every later hook point with hooks ahead', () => {
    expect(placesOf(hookWaitTicket())).toEqual([
      'After the plan · Waiting here: Test criteria',
      'After the build · Ahead: Architecture check, Post to #storefront',
      'After Approve the code · Ahead: Staging smoke',
      'After the merge · Ahead: Changelog note',
    ]);
  });

  test('the hook it waits on shows its standing, each run with how it ended and why, and User\'s moves with why', () => {
    const [waitingHere] = TicketHooksModel.hookPointGroupsOf(hookWaitTicket(STAGING_SMOKE_WAIT), boardWith(hookWaitTicket(STAGING_SMOKE_WAIT)), EXAMPLE_DETAIL_FORMAT)
      .filter((group) => group.place === 'waiting-here');
    const [stagingSmoke] = waitingHere?.hooks ?? [];
    expect(stagingSmoke?.standingText).toBe('Said no');
    expect(stagingSmoke?.runs.map((run) => [run.jobId, run.outcomeText, run.causeText, run.findings])).toEqual([
      ['J40', 'Could not run', 'It ran past its bound of 10 minutes.', []],
      ['J42', 'Said no', null, ['The checkout page answered 502 on staging.']],
    ]);
    expect(stagingSmoke?.moves.map((move) => [move.text, move.reason])).toEqual([['Run again by User', 'Staging was down for a deploy.']]);
  });

  test('a draft whose plan is called ready passed the plan\'s hook point though User has not approved it, and one ready for review too', () => {
    const readyPlan = artifactsTicket({
      status:    'draft',
      documents: {
        spec:      { standing: 'approved', headNumber: 2, approvedNumber: 2 },
        plan:      { standing: 'awaiting-review', headNumber: 1, approvedNumber: null },
        buildHeld: false,
      },
    });
    expect(placesOf(readyPlan).at(0)).toBe('After the plan · Passed: Test criteria');
    expect(placesOf(artifactsTicket({ status: 'ready-for-review' })).at(0)).toBe('After the plan · Passed: Test criteria');
  });

  test('a ticket in review passed the hook points through the build', () => {
    expect(placesOf(artifactsTicket({ status: 'in-review' }))).toEqual([
      'After the plan · Passed: Test criteria',
      'After the build · Passed: Architecture check, Post to #storefront',
      'After Approve the code · Ahead: Staging smoke',
      'After the merge · Ahead: Changelog note',
    ]);
  });

  test('a queued ticket is still before Approve the code\'s hook point, an accepted one past it', () => {
    expect(placesOf(artifactsTicket({ status: 'reviewed' })).at(2)).toBe('After Approve the code · Ahead: Staging smoke');
    expect(placesOf(artifactsTicket({ status: 'reviewed' }), ['142']).at(2)).toBe('After Approve the code · Passed: Staging smoke');
  });

  test('a delivered ticket passed every hook point, and an abandoned one shows none', () => {
    expect(placesOf(artifactsTicket({ status: 'delivered' })).every((line) => line.includes('· Passed:'))).toBe(true);
    expect(placesOf(artifactsTicket({ status: 'abandoned' }))).toEqual([]);
  });
});
