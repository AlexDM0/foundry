/**
 * The setup agent panel against fake controls. What matters: each head state a setup reaches; a question above the conversation with
 * "About" and its subject link, "Answer" disabled until a letter is picked; the answered group; the failure with "Start again"; the composer
 * closed before the agent starts and after it ends, and its chip named, removable and sent before the message.
 */
import {
  cleanup,
  fireEvent,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardPipelineSetupDocument, BoardSetupQuestionSubjectDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                                                from '../../../../@types/board/BoardVocabulary.ts';
import {
  clickSettled,
  fakeControls,
  fakeTranscripts,
  SENT_COMMAND_VERSION
} from '../../../testing/FakeControls.ts';
import { onBoard }                                          from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf }                             from '../../../testing/PipelineFixture.ts';
import { SetupAgentPanel }                                  from './SetupAgentPanel.tsx';
import { SetupAgentPanelModel, type SetupAgentJobs }        from './SetupAgentPanelModel.ts';
import { type SetupComposerChip, SetupComposerChipContext } from './SetupComposerChip.ts';

afterEach(cleanup);

const RUNNING_JOBS: SetupAgentJobs = { jobs: [], endedJobs: [] };

function researchSetup(changes: Partial<BoardPipelineSetupDocument['record']> = {}, setupChanges: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  if (setup === null) throw new Error('The fixture A1 has no setup.');
  return { ...setup, ...setupChanges, record: { ...setup.record, ...changes } };
}

interface PanelRendering {
  readonly step?:          BoardSetupStep;
  readonly chip?:          SetupComposerChip | null;
  readonly onOpenSubject?: (subject: BoardSetupQuestionSubjectDocument) => void;
}

function renderPanel(setup: BoardPipelineSetupDocument, { step = 'research', chip = null, onOpenSubject }: PanelRendering = {}) {
  const controls = fakeControls();
  const chipChanges: (SetupComposerChip | null)[] = [];
  controls.render(onBoard(
    <SetupComposerChipContext value={{ chip, setChip: (changed) => chipChanges.push(changed) }}>
      <SetupAgentPanel
        setup={setup}
        step={step}
        boardJobs={RUNNING_JOBS}
        followTranscript={fakeTranscripts().follow}
        todayCalendarDate="2026-11-12"
        {...(onOpenSubject === undefined ? {} : { onOpenSubject })}
      />
    </SetupComposerChipContext>,
  ));
  return { controls, chipChanges, panel: screen.getByRole('complementary', { name: 'Pipeline agent' }) };
}

function messageBox(): HTMLTextAreaElement {
  return screen.getByRole('textbox', { name: 'Message the pipeline agent' }) as HTMLTextAreaElement;
}

describe('the head', () => {
  test('before the agent starts: Not started, the line that it starts on Continue, and the composer closed', () => {
    const { panel } = renderPanel(researchSetup({ agentJobId: null, questions: [] }), { step: 'billing' });
    expect(within(panel).getByText('Not started')).toBeDefined();
    expect(within(panel).getByText('It starts when you continue.')).toBeDefined();
    expect(messageBox().disabled).toBe(true);
    expect(messageBox().placeholder).toBe('Message, or select text to comment');
  });

  test('working, its questions and its proposal each have their words', () => {
    const { panel } = renderPanel(researchSetup());
    expect(within(panel).getByText('1 question for you')).toBeDefined();
    cleanup();
    renderPanel(researchSetup({ questions: [] }));
    expect(screen.getByText('Proposal ready')).toBeDefined();
    cleanup();
    renderPanel(researchSetup({ questions: [], readyToContinue: [] }));
    expect(screen.getByText('Working')).toBeDefined();
    expect(messageBox().disabled).toBe(false);
  });
});

describe('a question', () => {
  test('stands above the conversation with About and its subject link, Answer disabled until a letter is picked', async () => {
    const opened: BoardSetupQuestionSubjectDocument[] = [];
    const { controls, panel } = renderPanel(researchSetup(), { onOpenSubject: (subject) => opened.push(subject) });
    const card = within(panel).getByRole('region', { name: 'Question from the pipeline agent' });
    const conversation = within(panel).getByRole('region', { name: 'Conversation' });
    expect(card.compareDocumentPosition(conversation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(card).getByText('About')).toBeDefined();
    const setup = researchSetup();
    const subjectName = SetupAgentPanelModel.subjectNameOf({ kind: 'finding', reference: 'F4' }, setup.record.findings);
    fireEvent.click(within(card).getByRole('button', { name: subjectName }));
    expect(opened).toEqual([{ kind: 'finding', reference: 'F4' }]);
    const answer = within(card).getByRole('button', { name: 'Answer' }) as HTMLButtonElement;
    expect(answer.disabled).toBe(true);
    expect(within(card).getByText('Recommended')).toBeDefined();
    fireEvent.click(within(card).getByRole('radio', { name: /Yes, in the merge phase/u }));
    expect(answer.disabled).toBe(false);
    await clickSettled(answer);
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'letters', choices: ['a'] }
    }]);
  });

  test('once answered it is a quiet group with the question and User\'s answer', () => {
    const [question] = researchSetup().record.questions;
    if (question === undefined) throw new Error('The fixture A1 has no question.');
    renderPanel(researchSetup({ questions: [{ ...question, answer: { form: 'letters', letters: ['a'], answeredAt: '2026-11-12T09:25:00' } }] }));
    const group = screen.getByRole('region', { name: 'Answered question' });
    expect(within(group).getByText(question.question)).toBeDefined();
    expect(within(group).getByText('a Yes, in the merge phase')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
  });
});

describe('an agent that ended', () => {
  test('stopped: says what happened and what is kept, offers Start again, and closes the composer', async () => {
    const { controls, panel } = renderPanel(researchSetup({ questions: [] }, { agentJobState: null }), { step: 'pipeline' });
    expect(within(panel).getByText('Stopped')).toBeDefined();
    expect(within(panel).getByText('It ended before it finished the proposal.')).toBeDefined();
    expect(within(panel).getByText('What it proposed so far is kept in the draft.')).toBeDefined();
    expect(messageBox().disabled).toBe(true);
    await clickSettled(within(panel).getByRole('button', { name: 'Start again' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-resume', setupId: 'S1' }]);
  });
});

describe('the composer', () => {
  test('names what the message is about in its chip, sends it first, and lets User remove it', async () => {
    const { controls, chipChanges } = renderPanel(researchSetup({ questions: [], readyToContinue: [] }), { chip: { subjectName: 'e2e' } });
    expect(screen.getByText('About e2e')).toBeDefined();
    fireEvent.change(messageBox(), { target: { value: 'It also needs Redis.' } });
    await clickSettled(screen.getByRole('button', { name: 'Send' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'job-message', jobId: 'J4', text: 'About e2e: It also needs Redis.', pictures: [], incidentId: null
    }]);
    expect(chipChanges).toEqual([null]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove About e2e' }));
    expect(chipChanges).toEqual([null, null]);
  });
});
