/**
 * A ticket's hook points on its form. What matters: each is placed by where the ticket stands (queued for merge past the review's, accepted
 * or reviewed also past Approve the code's), the one it waits at shows each hook's standing, runs, why and User's moves, a dormant or empty
 * one and a closed-off ticket's show none, and the ticket's own pipeline, once read, stands in place of the applied version's.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }                                       from '../../../@types/board/BoardDocument.ts';
import type { BoardTicketDocument }                                 from '../../../@types/board/BoardTicketDocuments.ts';
import { EXAMPLE_DETAIL_FORMAT }                                    from '../../testing/DetailBoardFixture.ts';
import { EXAMPLE_HOOK_POINTS }                                      from '../../testing/ExampleHooksFixture.ts';
import { hookWaitTicket, STAGING_SMOKE_WAIT }                       from '../../testing/HookWaitFixture.ts';
import { pipelineBoardStateOf }                                     from '../../testing/PipelineFixture.ts';
import { artifactsTicket, SECURITY_SCAN_HOOK, withArtifactsTicket } from '../../testing/TicketArtifactsFixture.ts';
import { exampleTicketPipelineAt }                                  from '../../testing/TicketPipelineFixture.ts';
import { TicketHooksModel }                                         from './TicketHooksModel.ts';

/** Where the ticket sits in the merge queue: queued and waiting for User's accept, or accepted into its target's merge order. */
type MergeQueuePlace = 'none' | 'queued' | 'accepted';

function boardWith(ticket: BoardTicketDocument, mergeQueuePlace: MergeQueuePlace = 'none'): BoardDocument {
  const board = withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'), ticket);
  if (mergeQueuePlace === 'none') return board;
  const candidate = {
    ticketId: ticket.id, priority: 'normal' as const, againstTarget: 'clean' as const, conflictedFiles: [],
  };
  const target = {
    target:                 'main',
    holder:                 null,
    order:                  mergeQueuePlace === 'accepted' ? [{ ...candidate, conflictsCaused: 0 }] : [],
    waitingForMerge:        mergeQueuePlace === 'queued' ? [candidate] : [],
    pairwiseConflicts:      [],
    targetMovedDecisionIds: [],
  };
  return { ...board, mergeQueue: { queuedTicketIds: [ticket.id], targets: [target] } };
}

function placesOf(ticket: BoardTicketDocument, mergeQueuePlace: MergeQueuePlace = 'none'): string[] {
  return TicketHooksModel.hookPointGroupsOf(ticket, boardWith(ticket, mergeQueuePlace), EXAMPLE_DETAIL_FORMAT)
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

  test('a ticket in review queued for merge passed the review\'s hook point, one accepted also Approve the code\'s, and a reviewed one both', () => {
    const inReview = artifactsTicket({ status: 'in-review' });
    expect(placesOf(inReview, 'queued').at(2)).toBe('After Approve the code · Ahead: Staging smoke');
    expect(placesOf(inReview, 'accepted').slice(2)).toEqual(['After Approve the code · Passed: Staging smoke', 'After the merge · Ahead: Changelog note']);
    expect(placesOf(artifactsTicket({ status: 'reviewed' })).slice(2)).toEqual(['After Approve the code · Passed: Staging smoke', 'After the merge · Ahead: Changelog note']);
  });

  test('a delivered ticket passed every hook point, and an abandoned one shows none', () => {
    expect(placesOf(artifactsTicket({ status: 'delivered' })).every((line) => line.includes('· Passed:'))).toBe(true);
    expect(placesOf(artifactsTicket({ status: 'abandoned' }))).toEqual([]);
  });
});

describe('a ticket\'s hook points from its own pipeline', () => {
  const filedUnderVersionTwo = exampleTicketPipelineAt('reviewer', { ...EXAMPLE_HOOK_POINTS, 'after-the-build': [SECURITY_SCAN_HOOK] }, 2);

  test('lists the hooks of the version it was filed under, each hook point placed as forge places it', () => {
    const ticket = artifactsTicket({ status: 'in-review' });
    expect(TicketHooksModel.hookPointGroupsOf(ticket, boardWith(ticket), EXAMPLE_DETAIL_FORMAT, filedUnderVersionTwo)
      .map((group) => `${group.title} · ${group.placeText}: ${group.hooks.map((hook) => hook.name).join(', ')}`)).toEqual([
      'After the plan · Passed: Test criteria',
      `After the build · Passed: ${SECURITY_SCAN_HOOK.name}`,
      'After Approve the code · Ahead: Staging smoke',
      'After the merge · Ahead: Changelog note',
    ]);
  });

  test('a closed-off ticket shows none, as before its pipeline is read', () => {
    const ticket = artifactsTicket({ status: 'abandoned' });
    expect(TicketHooksModel.hookPointGroupsOf(ticket, boardWith(ticket), EXAMPLE_DETAIL_FORMAT, filedUnderVersionTwo)).toEqual([]);
  });

  test('the hook point it waits at shows the wait\'s hooks with their runs', () => {
    const ticket = hookWaitTicket(STAGING_SMOKE_WAIT);
    const groups = TicketHooksModel.hookPointGroupsOf(ticket, boardWith(ticket), EXAMPLE_DETAIL_FORMAT, exampleTicketPipelineAt('after-approve-the-code'));
    const waitingHere = groups.find((group) => group.place === 'waiting-here');
    expect([waitingHere?.title, waitingHere?.hooks.map((hook) => hook.standingText)]).toEqual(['After Approve the code', ['Said no']]);
  });
});
