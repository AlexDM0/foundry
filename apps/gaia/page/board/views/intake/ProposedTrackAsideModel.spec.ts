/**
 * The intake's proposed track: none without a proposal, the one last carried kept once switched off, on only while every draft carries it,
 * the switch moving every placeable draft at once with User's name and kind or back to the main line, Save sending edits while on, a
 * nameless track sending nothing, a main-line draft moving alone, and a proto-track the forge would refuse never chosen for User.
 */
import { describe, expect, test } from 'bun:test';

import { exampleTicketsTicket }        from '../../testing/TicketsBoardFixture.ts';
import { ProposedTrackAsideModelUtil } from './ProposedTrackAsideModel.ts';

const PROPOSAL = {
  epicKey: 'example-search', title: 'Example search', kind: 'normal', reason: null
} as const;

const PLACEABLE = { kinds: ['ticket-track-set'], priorityChoices: [] } as const;

const ON_TRACK = exampleTicketsTicket('41', {
  status: 'draft', title: 'Example index', trackProposal: PROPOSAL, offers: PLACEABLE
});

const ON_MAIN_LINE = exampleTicketsTicket('42', { status: 'draft', title: 'Example results page', offers: PLACEABLE });

const WORDS = { title: 'Example search ', kind: 'proto' } as const;

describe('the proposed track of a session', () => {
  test('is absent while no draft proposes one', () => {
    expect(ProposedTrackAsideModelUtil.asideOf([ON_MAIN_LINE], null, true)).toBeNull();
  });

  test('lists the drafts on it and those on the main line, and stands on only while every draft carries it', () => {
    const model = ProposedTrackAsideModelUtil.asideOf([ON_TRACK, ON_MAIN_LINE], null, true);
    expect([model?.isOnTrack, model?.onTrackDrafts.map((draft) => draft.ticketId), model?.mainLineDrafts.map((draft) => draft.ticketId)]).toEqual([false, ['41'], ['42']]);
    expect(ProposedTrackAsideModelUtil.asideOf([ON_TRACK], null, true)?.isOnTrack).toBe(true);
  });

  test('its switch moves every draft at once, with User\'s name and kind, or back to the main line', () => {
    const model = ProposedTrackAsideModelUtil.asideOf([ON_TRACK, ON_MAIN_LINE], null, true);
    if (model === null) throw new Error('no aside');
    expect(ProposedTrackAsideModelUtil.switchCommandOf(model, true, WORDS)).toEqual({
      boardCommandVersion: 3,
      kind:                'ticket-track-set',
      ticketIds:           ['41', '42'],
      line:                {
        kind: 'new-track', epicKey: 'example-search', title: 'Example search', trackKind: 'proto', reason: null
      },
    });
    expect(ProposedTrackAsideModelUtil.switchCommandOf(model, false, WORDS)).toMatchObject({ ticketIds: ['41', '42'], line: { kind: 'main-line' } });
  });

  test('a track with no name sends nothing; a main-line draft moves alone', () => {
    const model = ProposedTrackAsideModelUtil.asideOf([ON_TRACK, ON_MAIN_LINE], null, true);
    if (model === null) throw new Error('no aside');
    expect(ProposedTrackAsideModelUtil.switchCommandOf(model, true, { title: ' ', kind: 'normal' })).toBeNull();
    expect(ProposedTrackAsideModelUtil.moveToTrackCommandOf(model, '42', WORDS)).toMatchObject({ ticketIds: ['42'] });
  });

  test('switched off, the aside keeps the proposal the drafts last carried, so the switch can turn it on again', () => {
    const switchedOff = exampleTicketsTicket('41', { status: 'draft', title: 'Example index', offers: PLACEABLE });
    const model = ProposedTrackAsideModelUtil.asideOf([switchedOff, ON_MAIN_LINE], PROPOSAL, true);
    expect([model?.proposal, model?.isOnTrack, model?.mainLineDrafts.map((draft) => draft.ticketId)]).toEqual([PROPOSAL, false, ['41', '42']]);
    if (model === null) throw new Error('no aside');
    expect(ProposedTrackAsideModelUtil.switchCommandOf(model, true, WORDS)).toMatchObject({ ticketIds: ['41', '42'], line: { kind: 'new-track', epicKey: 'example-search' } });
    expect(ProposedTrackAsideModelUtil.carriedProposalOf([switchedOff])).toBeNull();
  });

  test('while the switch stands on, Save sends the edited name and kind to every draft, and nothing while unchanged or off', () => {
    const model = ProposedTrackAsideModelUtil.asideOf([ON_TRACK], null, true);
    const offModel = ProposedTrackAsideModelUtil.asideOf([ON_TRACK, ON_MAIN_LINE], null, true);
    if (model === null || offModel === null) throw new Error('no aside');
    expect(ProposedTrackAsideModelUtil.saveCommandOf(model, WORDS)).toMatchObject({ ticketIds: ['41'], line: { kind: 'new-track', title: 'Example search', trackKind: 'proto' } });
    expect(ProposedTrackAsideModelUtil.saveCommandOf(model, { title: 'Example search', kind: 'normal' })).toBeNull();
    expect(ProposedTrackAsideModelUtil.saveCommandOf(offModel, WORDS)).toBeNull();
  });

  test('where the forge runs no proto-track, a proposed proto-track reads as a normal one', () => {
    const protoProposing = exampleTicketsTicket('43', {
      status: 'draft', title: 'Example facets', trackProposal: { ...PROPOSAL, kind: 'proto' }, offers: PLACEABLE
    });
    const notOffered = ProposedTrackAsideModelUtil.asideOf([protoProposing], null, false);
    const offered = ProposedTrackAsideModelUtil.asideOf([protoProposing], null, true);
    if (notOffered === null || offered === null) throw new Error('no aside');
    const kindOf = (model: typeof offered) => ProposedTrackAsideModelUtil.wordsOf(model).kind;
    expect([notOffered.protoIsOffered, kindOf(notOffered), kindOf(offered)]).toEqual([false, 'normal', 'proto']);
  });
});
