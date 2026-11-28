/**
 * The Playbook's launches of a track's tickets: each forks off and lands on the track branch, and a merge-to-main ticket forks off its
 * track and lands on main. A track-merge ticket has no entity, so on a pipeline with entities it is still a build candidate and is
 * always reviewed, or its track would stay frozen.
 */
import { describe, expect, test } from 'bun:test';

import type { PlaybookStep }                   from './@types/PlaybookStep.ts';
import type { TicketLine }                     from './@types/Track.ts';
import { Playbook }                            from './Playbook.ts';
import { FIXTURE_LIMITS, factsWith, ticketOf } from './testing/LifecycleFixtures.ts';

const TRACK_LINE: TicketLine          = { kind: 'track', epicKey: 'example-shop' };
const MERGE_TO_MAIN_LINE: TicketLine  = { ...TRACK_LINE, merge: 'merge-to-main' };
const BRING_MAIN_IN_LINE: TicketLine  = { ...TRACK_LINE, merge: 'bring-main-in' };

function launchesOf(steps: readonly PlaybookStep[]): PlaybookStep[] {
  return steps.filter((step) => step.kind === 'launch-build' || step.kind === 'launch-review');
}

describe('the fork point and landing target of a track\'s launches', () => {
  test('a track ticket\'s build forks off and lands on the track branch', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'committed', { line: TRACK_LINE })] }), FIXTURE_LIMITS);
    expect(launchesOf(steps)).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'track-example-shop', target: 'track-example-shop'
    }]);
  });

  test('a merge-to-main ticket\'s build forks off its track and lands on main, and so does its review', () => {
    const building  = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'committed', { line: MERGE_TO_MAIN_LINE, trackMerge: 'merge-to-main' })] }), FIXTURE_LIMITS);
    const reviewing = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-review', { line: MERGE_TO_MAIN_LINE, trackMerge: 'merge-to-main' })] }), FIXTURE_LIMITS);
    expect(launchesOf(building)).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'track-example-shop', target: 'main'
    }]);
    expect(launchesOf(reviewing)).toEqual([{
      kind: 'launch-review', ticketId: '001', round: 1, target: 'main'
    }]);
  });

  test('a bring-main-in ticket forks off and lands on its track', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'committed', { line: BRING_MAIN_IN_LINE, trackMerge: 'bring-main-in' })] }), FIXTURE_LIMITS);
    expect(launchesOf(steps)).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'track-example-shop', target: 'track-example-shop'
    }]);
  });
});

describe('a track-merge ticket on a pipeline with entities', () => {
  test('an entity-less track-merge ticket is a build candidate, where an entity-less ticket of any other kind is not', () => {
    const steps = Playbook.nextStepsOf(factsWith({
      pipelineHasEntities: true,
      tickets:             [ticketOf('001', 'committed', { line: MERGE_TO_MAIN_LINE, trackMerge: 'merge-to-main' }), ticketOf('002', 'committed', { line: TRACK_LINE })],
    }), FIXTURE_LIMITS);
    expect(launchesOf(steps).map((step) => ('ticketId' in step ? step.ticketId : null))).toEqual(['001']);
  });

  test('it is reviewed though the top level has no review', () => {
    const steps = Playbook.nextStepsOf(factsWith({
      pipelineHasEntities: true,
      reviewIsSet:         false,
      tickets:             [ticketOf('001', 'in-review', { line: BRING_MAIN_IN_LINE, trackMerge: 'bring-main-in' })],
    }), FIXTURE_LIMITS);
    expect(launchesOf(steps)).toEqual([{
      kind: 'launch-review', ticketId: '001', round: 1, target: 'track-example-shop'
    }]);
  });

  test('a ticket of no track-merge kind and no review set in review launches nothing', () => {
    const steps = Playbook.nextStepsOf(factsWith({ reviewIsSet: false, tickets: [ticketOf('001', 'in-review', { line: TRACK_LINE })] }), FIXTURE_LIMITS);
    expect(launchesOf(steps)).toEqual([]);
  });
});
