/**
 * The setup agent panel's chat and question cards: Hephaestus's chats as system lines, never User bubbles; the activity line; the question
 * cards and the answers they send, either letters or an Other text as the control contract takes.
 */
import { describe, expect, test }            from 'bun:test';
import type { BoardSetupQuestionDocument }   from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardTranscriptEntryDocument } from '../../../../@types/board/ConversationDocument.ts';
import { pipelineBoardStateOf }              from '../../../testing/PipelineFixture.ts';
import { PipelineAgentPanelModel }           from './PipelineAgentPanelModel.ts';

function entry(sequence: number, changes: Partial<BoardTranscriptEntryDocument> & Pick<BoardTranscriptEntryDocument, 'role'>): BoardTranscriptEntryDocument {
  return {
    cursor:          `1.${sequence}`,
    entryKey:        `1.${sequence}.0`,
    at:              null,
    text:            '',
    toolName:        null,
    parentToolUseId: null,
    toolUseId:       null,
    asksUser:        false,
    model:           null,
    tokens:          null,
    clientAct:       null,
    sentBy:          null,
    chatSequence:    null,
    incidentIds:     [],
    pictures:        [],
    ...changes,
  };
}

function researchRecord() {
  const record = pipelineBoardStateOf('A1').pipeline.setup?.record;
  if (record === undefined) throw new Error('the fixture A1 has no setup record');
  return record;
}

describe('the chat', () => {
  test('Hephaestus\'s step prompt is its system line with the prompt to reveal, and only User\'s own message is a User bubble', () => {
    const stepPrompt = 'User completed the research step. The current step is constitution.';
    const turns = PipelineAgentPanelModel.chatTurnsOf([
      entry(1, {
        role: 'hephaestus', clientAct: 'chat', sentBy: 'hephaestus', text: 'You are the pipeline agent.'
      }),
      entry(2, {
        role: 'hephaestus', clientAct: 'chat', sentBy: 'hephaestus', text: stepPrompt
      }),
      entry(3, {
        role: 'user', clientAct: 'chat', sentBy: 'user', text: 'Keep the lint gate.'
      }),
    ], 'J4', '2026-11-12');
    expect(turns.map((turn) => (turn.kind === 'system' ? [turn.kind, turn.text, turn.revealText] : [turn.kind, turn.kind === 'user' ? turn.text : null, null])))
      .toEqual([
        ['system', 'Hephaestus started J4 for the pipeline setup', 'You are the pipeline agent.'],
        ['system', 'Hephaestus sent a message', stepPrompt],
        ['user', 'Keep the lint gate.', null],
      ]);
  });
});

describe('the activity line', () => {
  test('while a turn runs it is the newest line the agent wrote', () => {
    expect(PipelineAgentPanelModel.activityLineOf([
      entry(1, { role: 'assistant', text: 'Reading package.json.\n\nSorting the scripts into build and merge…' }),
    ])).toBe('Sorting the scripts into build and merge…');
  });

  test('a turn with only tool calls names its last call, and a turn that ended shows nothing', () => {
    expect(PipelineAgentPanelModel.activityLineOf([entry(1, {
      role: 'tool-call', text: 'package.json', toolName: 'Read', toolUseId: 't1'
    })]))
      .toBe('Read running…');
    expect(PipelineAgentPanelModel.activityLineOf([
      entry(1, { role: 'assistant', text: 'Done.' }),
      entry(2, { role: 'turn-end' }),
    ])).toBeNull();
    expect(PipelineAgentPanelModel.activityLineOf([])).toBeNull();
  });
});

describe('the question cards', () => {
  test('a step\'s questions become cards named by their finding, with the Other letter after the options', () => {
    const record = researchRecord();
    const [card] = PipelineAgentPanelModel.questionCardsOf(record.questions, 'research', record.findings);
    expect(card?.eyebrow).toBe('Question · browser-tests');
    expect(card?.otherLetter).toBe('c');
    expect(card?.answeredText).toBeNull();
    expect(PipelineAgentPanelModel.questionCardsOf(record.questions, 'pipeline', record.findings)).toEqual([]);
  });

  test('an answered question shows its confirmation', () => {
    const record = researchRecord();
    const answer = { form: 'letters', letters: ['b'], answeredAt: '2026-11-12T09:31:00Z' } as const;
    const answered: BoardSetupQuestionDocument[] = record.questions.map((question) => ({ ...question, answer }));
    expect(PipelineAgentPanelModel.questionCardsOf(answered, 'research', record.findings)[0]?.answeredText).toBe('Answered: No, leave them out');
  });

  test('an answer sends the chosen letter or the Other text, and nothing while it is incomplete', () => {
    const record = researchRecord();
    const [card] = PipelineAgentPanelModel.questionCardsOf(record.questions, 'research', record.findings);
    if (card === undefined) throw new Error('no card');
    expect(PipelineAgentPanelModel.answerCommandOf('S1', card, ['a'], '')).toEqual({
      boardCommandVersion: 6, kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'letters', choices: ['a'] }
    });
    expect(PipelineAgentPanelModel.answerCommandOf('S1', card, ['c'], ' Run them nightly ')).toEqual({
      boardCommandVersion: 6, kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'text', text: 'Run them nightly' }
    });
    expect(PipelineAgentPanelModel.answerCommandOf('S1', card, ['c'], '  ')).toBeNull();
    expect(PipelineAgentPanelModel.answerCommandOf('S1', card, [], '')).toBeNull();
  });

  test('a single question keeps the one letter chosen last', () => {
    const record = researchRecord();
    const [card] = PipelineAgentPanelModel.questionCardsOf(record.questions, 'research', record.findings);
    if (card === undefined) throw new Error('no card');
    expect([card.isMultiple, PipelineAgentPanelModel.choiceAfterChoosing(card, ['a'], 'b'), PipelineAgentPanelModel.choiceAfterChoosing(card, ['a'], 'c')])
      .toEqual([false, ['b'], ['c']]);
  });

  test('a multiple question toggles its letters in option order and sends them all', () => {
    const record = researchRecord();
    const multipleQuestions: BoardSetupQuestionDocument[] = record.questions.map((question) => ({ ...question, multiple: true, recommended: ['b', 'a'] }));
    const [card] = PipelineAgentPanelModel.questionCardsOf(multipleQuestions, 'research', record.findings);
    if (card === undefined) throw new Error('no card');
    const withB = PipelineAgentPanelModel.choiceAfterChoosing(card, [], 'b');
    const withAAndB = PipelineAgentPanelModel.choiceAfterChoosing(card, withB, 'a');
    const withoutA = PipelineAgentPanelModel.choiceAfterChoosing(card, withAAndB, 'a');
    const withAAgain = PipelineAgentPanelModel.choiceAfterChoosing(card, withoutA, 'a');
    expect([card.isMultiple, withB, withAAndB, withoutA, withAAgain]).toEqual([true, ['b'], ['a', 'b'], ['b'], ['a', 'b']]);
    expect(PipelineAgentPanelModel.answerCommandOf('S1', card, withAAgain, '')).toEqual({
      boardCommandVersion: 6, kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'letters', choices: ['a', 'b'] }
    });
  });

  test('on a multiple question Other drops the letters, a letter drops Other, and Other chosen again clears it', () => {
    const record = researchRecord();
    const [card] = PipelineAgentPanelModel.questionCardsOf(record.questions.map((question) => ({ ...question, multiple: true })), 'research', record.findings);
    if (card === undefined) throw new Error('no card');
    expect([
      PipelineAgentPanelModel.choiceAfterChoosing(card, ['a', 'b'], 'c'),
      PipelineAgentPanelModel.choiceAfterChoosing(card, ['c'], 'a'),
      PipelineAgentPanelModel.choiceAfterChoosing(card, ['c'], 'c'),
    ]).toEqual([['c'], ['a'], []]);
  });
});
