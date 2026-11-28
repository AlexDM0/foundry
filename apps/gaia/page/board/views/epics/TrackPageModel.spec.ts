/**
 * A track's page: no page for a key that names no track; the switch names the other kind and the tickets it regates, and a switch after
 * a ticket lands stays offered while the track lands one; each ticket's gate set worded by the track's kind; a delivered dependency the
 * track lacks named; the gates the track's own for a proto-track alone.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }                              from '../../../@types/board/BoardDocument.ts';
import type { BoardAppliedPipelineDocument }               from '../../../@types/board/BoardPipelineDocuments.ts';
import { exampleGate, examplePipeline, withPipelineFacts } from '../../testing/PipelineFixture.ts';
import { exampleTicketsBoard, exampleTicketsTicket }       from '../../testing/TicketsBoardFixture.ts';
import { EXAMPLE_PAGE_LIMITS }                             from '../../testing/TimestampSlicesFixture.ts';
import { exampleTrack, exampleTrackOffers }                from '../../testing/TrackBoardFixture.ts';
import { TrackPageModelUtil }                              from './TrackPageModel.ts';

const MOMENT = { nowEpochMilliseconds: new Date('2026-10-28T12:00:00').getTime(), slices: EXAMPLE_PAGE_LIMITS };

const TICKETS = [
  exampleTicketsTicket('226', { status: 'in-progress', epics: ['example-checkout'], track: 'example-checkout' }),
  exampleTicketsTicket('227', { status: 'reviewed', epics: ['example-checkout'], track: 'example-checkout' }),
  exampleTicketsTicket('228', {
    status: 'committed', epics: ['example-checkout'], track: 'example-checkout', dependsOn: ['219']
  }),
  exampleTicketsTicket('240', {
    status: 'in-review', epics: ['example-checkout'], track: 'example-checkout', trackMerge: 'merge-to-main'
  }),
];

const PIPELINE = examplePipeline({
  gates:  [exampleGate('typecheck', 'bun run typecheck'), exampleGate('unit-tests', 'bun test')],
  phases: { build: ['typecheck'], review: ['typecheck'], merge: ['typecheck', 'unit-tests'] },
});

function appliedWith(trackLevels: Extract<BoardAppliedPipelineDocument, { readingVerdict: 'readable' }>['trackLevels']): BoardAppliedPipelineDocument {
  return {
    readingVerdict: 'readable', pipeline: PIPELINE, contentHash: 'example-hash', fileText: '', application: null, entityPipelines: {}, trackLevels
  };
}

function boardOf(kind: 'normal' | 'proto'): BoardDocument {
  const board = exampleTicketsBoard({
    tickets: TICKETS,
    epics:   [{
      key:   'example-checkout',
      title: 'Example checkout track',
      slot:  3,
      track: exampleTrack({
        kind,
        state:                    'merging-to-main',
        mergeTicketId:            '240',
        unsettledTicketIds:       ['226', '228', '240'],
        ticketGateSets:           [{ ticketId: '226', gateSet: 'current' }, { ticketId: '227', gateSet: 'an-earlier-set' }],
        dependenciesNotBroughtIn: [{ ticketId: '228', dependencyTicketId: '219' }],
      }),
    }],
  });
  const trackLevels = kind === 'proto'
    ? [{
      epicKey: 'example-checkout', title: 'Example checkout track', gates: { gates: [], phases: { build: [], review: [], merge: ['unit-tests'] } }, inFlightTicketIds: ['226']
    }]
    : [];
  return withPipelineFacts(board, { applied: appliedWith(trackLevels) });
}

const pageOf = (kind: 'normal' | 'proto', queuedTicketIds: readonly string[] = []) => TrackPageModelUtil
  .trackPageModelOf(boardOf(kind), queuedTicketIds, 'example-checkout', MOMENT);

describe('the track page', () => {
  test('a key that names no track has no page', () => {
    expect(TrackPageModelUtil.trackPageModelOf(boardOf('normal'), [], 'billing', MOMENT)).toBeNull();
  });

  test('each ticket says whether it ran the set the track runs now, worded by the track\'s kind, and the merge ticket what it merges', () => {
    expect(pageOf('normal')?.tickets.map((line) => [line.ticketId, line.gateSetText, line.mergeText])).toEqual([
      ['226', 'the board\'s gates', null],
      ['227', 'an earlier gate set: regates', null],
      ['228', 'not gated yet', null],
      ['240', 'not gated yet', 'merges the track to main'],
    ]);
    expect(pageOf('proto')?.tickets[0]?.gateSetText).toBe('the track\'s gates');
  });

  test('the kind switch offers the other kind after any unsettled ticket of the track, and lists the tickets it regates', () => {
    const normal = pageOf('normal', ['228'])?.kindSwitch;
    expect([normal?.switchLabel, normal?.afterTicketIds, normal?.inFlightTicketIds]).toEqual(['Switch to a proto-track', ['226', '228'], ['226', '228', '240']]);
    expect(pageOf('proto')?.kindSwitch.inFlightTicketIds).toEqual(['226']);
  });

  test('while the track lands a ticket, only the switch now stays refused, and a switch after a ticket lands is offered', () => {
    const board = boardOf('normal');
    const landingSentence = 'Track example-checkout is landing #227 now.';
    const epics = board.page.facts.epics.map((epic) => (epic.track === null
      ? epic
      : { ...epic, track: { ...epic.track, offers: exampleTrackOffers({ 'track-kind-set': landingSentence }) } }));
    const landingTarget = {
      target:                 'track-example-checkout',
      holder:                 { jobId: 'J9', ticketIds: ['227'], phase: 'landing' },
      order:                  [],
      waitingForMerge:        [],
      pairwiseConflicts:      [],
      targetMovedDecisionIds: [],
    };
    const withOffers = { ...board, page: { ...board.page, facts: { ...board.page.facts, epics } } };
    const kindSwitchOf = (targets: BoardDocument['mergeQueue']['targets']) => TrackPageModelUtil
      .trackPageModelOf({ ...withOffers, mergeQueue: { ...board.mergeQueue, targets } }, [], 'example-checkout', MOMENT)?.kindSwitch;
    const landing = kindSwitchOf([landingTarget]);
    expect([landing?.switchOffer.refusalText, landing?.afterTicketOffer.offered]).toEqual([landingSentence, true]);
    expect(kindSwitchOf([{ ...landingTarget, holder: { ...landingTarget.holder, phase: 'gating' } }])?.afterTicketOffer.offered).toBe(false);
  });

  test('a dependency delivered to main after main last came in is named, with what brings it in', () => {
    expect(pageOf('normal')?.dependencyNotes).toEqual(['#228 waits on #219, delivered to main after main last came into this track: Bring main in to build with it.']);
  });

  test('the Merge to main steps stand where the merge ticket is', () => {
    expect(pageOf('normal')?.mergeSteps.map((step) => step.status)).toEqual(['done', 'current', 'upcoming']);
  });

  test('a proto-track shows its own gates and edits them at its level; a normal track shows the board\'s', () => {
    expect(pageOf('proto')?.gates).toMatchObject({
      phases:    [{ phase: 'build', gateNames: [] }, { phase: 'review', gateNames: [] }, { phase: 'merge', gateNames: ['unit-tests'] }],
      editRoute: { tab: 'pipeline', item: 'track/example-checkout' },
    });
    expect(pageOf('normal')?.gates).toMatchObject({
      text:   'Runs the board\'s gates.',
      phases: [{ phase: 'build', gateNames: ['typecheck'] }, { phase: 'review', gateNames: ['typecheck'] }, { phase: 'merge', gateNames: ['typecheck', 'unit-tests'] }],
    });
  });
});
