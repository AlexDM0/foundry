/**
 * "Where it lands". What matters: the line reads from the ticket, its track first, then its proposal as a new track; only an open track is
 * offered to join; a proto-track only beside a readable pipeline without entities; the proposal box names the other tickets proposing the
 * same key; the foreseen branch keeps the board's namespace; and Make ready sends the line before the ready.
 */
import { describe, expect, test } from 'bun:test';

import { exampleEntity, examplePipeline, withPipelineFacts } from '../../testing/PipelineFixture.ts';
import { exampleTicketsBoard, exampleTicketsTicket }         from '../../testing/TicketsBoardFixture.ts';
import { exampleTrack }                                      from '../../testing/TrackBoardFixture.ts';
import { WhereItLandsModelUtil }                             from './WhereItLandsModel.ts';

const PROPOSAL = {
  epicKey: 'example-search', title: 'Example search', kind: 'proto', reason: 'Search lands apart from main.'
} as const;

const PROPOSING = exampleTicketsTicket('31', { status: 'ready-for-review', trackProposal: PROPOSAL, offers: { kinds: ['ticket-track-set', 'ticket-ready'], priorityChoices: [] } });

const BOARD = exampleTicketsBoard({
  tickets: [PROPOSING, exampleTicketsTicket('32', { status: 'draft', trackProposal: PROPOSAL }), exampleTicketsTicket('33', { status: 'draft' })],
  epics:   [
    {
      key: 'example-checkout', title: 'Example checkout track', slot: 3, track: exampleTrack({ branch: 'example/track-example-checkout' })
    },
    {
      key:   'example-billing',
      title: 'Example billing track',
      slot:  4,
      track: exampleTrack({ branch: 'example/track-example-billing', state: 'merging-to-main', mergeTicketId: '40' }),
    },
  ],
});

describe('where a ticket lands', () => {
  const model = WhereItLandsModelUtil.whereItLandsOf(PROPOSING, BOARD);

  test('reads its track first, then its proposal as a new track, else the main line', () => {
    expect(WhereItLandsModelUtil.choiceOf({ track: 'example-checkout', trackProposal: PROPOSAL })).toEqual({ kind: 'track', epicKey: 'example-checkout' });
    expect(model.choice).toEqual({
      kind: 'new-track', epicKey: 'example-search', title: 'Example search', trackKind: 'proto', reason: 'Search lands apart from main.'
    });
    expect(WhereItLandsModelUtil.choiceOf({ track: null, trackProposal: null })).toEqual({ kind: 'main-line' });
  });

  test('offers only an open track to join, and Make ready only while the forge offers the ready', () => {
    expect(model.existingTracks.map((track) => track.epicKey)).toEqual(['example-checkout']);
    expect(model.readies).toBe(true);
  });

  test('the proposal box names the other tickets proposing the same track', () => {
    expect(model.proposal?.siblingTicketIds).toEqual(['32']);
  });

  test('a proto-track is offered only on a readable pipeline without entities', () => {
    const withPipeline = (pipeline: ReturnType<typeof examplePipeline>) => withPipelineFacts(BOARD, {
      applied: {
        readingVerdict:  'readable',
        pipeline,
        contentHash:     'example',
        fileText:        '',
        application:     null,
        entityPipelines: {},
        trackLevels:     [],
      },
    });
    const withEntities = withPipeline(examplePipeline({ entities: { web: exampleEntity('app', ['/apps/web']) } }));
    expect([BOARD.pipeline.applied.readingVerdict, model.protoIsOffered]).toEqual(['absent', false]);
    expect(WhereItLandsModelUtil.whereItLandsOf(PROPOSING, withPipeline(examplePipeline())).protoIsOffered).toBe(true);
    expect(WhereItLandsModelUtil.whereItLandsOf(PROPOSING, withEntities).protoIsOffered).toBe(false);
  });

  test('the branch a new track will get keeps the board\'s namespace', () => {
    expect(WhereItLandsModelUtil.branchNameOf('example-search', model.existingTracks)).toBe('example/track-example-search');
    expect(WhereItLandsModelUtil.branchNameOf('example-search', [])).toBe('track-example-search');
  });
});

describe('the choices', () => {
  const model = WhereItLandsModelUtil.whereItLandsOf(exampleTicketsTicket('33', { status: 'draft' }), BOARD);

  test('Track starts at the first open track, a new track at an empty one, and Main line drops the choice', () => {
    expect(WhereItLandsModelUtil.choiceWithLineKind(model, 'track')).toEqual({ kind: 'track', epicKey: 'example-checkout' });
    expect(WhereItLandsModelUtil.choiceWithTrack(model, 'new-track')).toMatchObject({ kind: 'new-track', epicKey: '', title: '' });
    expect(WhereItLandsModelUtil.choiceWithLineKind({ ...model, choice: { kind: 'track', epicKey: 'example-checkout' } }, 'main-line')).toEqual({ kind: 'main-line' });
  });

  test('a new track needs its key and its name', () => {
    expect(WhereItLandsModelUtil.choiceIsComplete({
      kind: 'new-track', epicKey: 'example-search', title: ' ', trackKind: 'normal', reason: null
    })).toBe(false);
    expect(WhereItLandsModelUtil.choiceIsComplete({ kind: 'main-line' })).toBe(true);
  });

  test('Make ready sends the line, then the ready; Save the line alone, the new track\'s words trimmed', () => {
    const choice = {
      kind: 'new-track', epicKey: ' example-search ', title: 'Example search ', trackKind: 'normal', reason: null
    } as const;
    expect(WhereItLandsModelUtil.commandsOf('33', choice, true).map((command) => command.kind)).toEqual(['ticket-track-set', 'ticket-ready']);
    expect(WhereItLandsModelUtil.commandsOf('33', choice, false)).toEqual([{
      boardCommandVersion: 3,
      kind:                'ticket-track-set',
      ticketIds:           ['33'],
      line:                {
        kind: 'new-track', epicKey: 'example-search', title: 'Example search', trackKind: 'normal', reason: null
      },
    }]);
  });
});
