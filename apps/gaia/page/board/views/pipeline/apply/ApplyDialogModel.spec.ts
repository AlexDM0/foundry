/**
 * The first Apply's model: the "Resume the board" line, the constitution note, the command as given and the served refusal unchanged.
 */
import { describe, expect, test }         from 'bun:test';
import type { BoardForgeRefusalDocument } from '../../../../@types/board/BoardRelayDocuments.ts';
import { pipelineBoardStateOf }           from '../../../testing/PipelineFixture.ts';
import { ApplyDialogModel }               from './ApplyDialogModel.ts';

function record() {
  const { setup } = pipelineBoardStateOf('A4').pipeline;
  if (setup === null) throw new Error('the fixture A4 has no setup');
  return setup.record;
}

describe('Resume the board', () => {
  test('counts the committed tickets and names the limit when the facts carry one', () => {
    expect(ApplyDialogModel.resumeTextOf(3, 2)).toBe('The 3 committed tickets start building, 2 at a time.');
    expect(ApplyDialogModel.resumeTextOf(1, 2)).toBe('The committed ticket starts building, 2 at a time.');
    expect(ApplyDialogModel.resumeTextOf(0, null)).toBe('No ticket is committed yet. New tickets start building.');
  });
});

describe('the constitution note and the command', () => {
  test('the note shows only while the draft holds a constitution', () => {
    expect(ApplyDialogModel.constitutionNoteOf(record())).toBe('Apply commits forge/constitution.md to main, then stores the pipeline.');
    expect(ApplyDialogModel.constitutionNoteOf({ ...record(), constitution: null })).toBeNull();
  });

  test('the command carries the record, its draft revision and resumesBoard as given', () => {
    expect(ApplyDialogModel.applyCommandOf(record(), false)).toEqual({
      boardCommandVersion: 4, kind: 'pipeline-apply', setupId: 'S1', draftRevision: 7, resumesBoard: false,
    });
  });
});

/** A refusal whose facts name tickets, as the forge serves one: the page reads only its sentence and its ticket ids. */
const SERVED_REFUSAL_NAMING_TICKETS: BoardForgeRefusalDocument = {
  refusedBy: 'forge',
  code:      'example-refusal',
  fields:    { setupId: 'S2', ticketIds: ['14', '15'] },
  text:      'Example: tickets #14, #15 hold this Apply. Apply once they land.',
};

describe('the Apply refusal the forge serves', () => {
  test('shows the served refusal in its sentence unchanged, with a link to each ticket its facts name', () => {
    expect(ApplyDialogModel.applyRefusalOf(SERVED_REFUSAL_NAMING_TICKETS)).toEqual({
      title:       'Apply is refused',
      text:        SERVED_REFUSAL_NAMING_TICKETS.text,
      ticketLinks: [
        { ticketId: '14', text: 'Open 14', route: { tab: 'tickets', item: 'ticket/14' } },
        { ticketId: '15', text: 'Open 15', route: { tab: 'tickets', item: 'ticket/15' } },
      ],
      disabledReason: SERVED_REFUSAL_NAMING_TICKETS.text,
    });
  });

  test('a refusal whose facts name no ticket shows its sentence with no link', () => {
    const standing: BoardForgeRefusalDocument = {
      refusedBy: 'forge', code: 'setup-question-open', fields: { setupId: 'S1' }, text: 'Example: the setup still asks a question.',
    };
    expect(ApplyDialogModel.applyRefusalOf(standing)?.ticketLinks).toEqual([]);
  });

});
