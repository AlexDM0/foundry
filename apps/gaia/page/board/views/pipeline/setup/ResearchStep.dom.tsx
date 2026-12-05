/**
 * The research step against fake controls and a fake transcript: the findings and scripts, answering a question, Continue while the agent researches,
 * Stop, and in monorepo mode each session's row, findings and stop.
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

import type { BoardDocument } from '../../../../@types/board/BoardDocument.ts';
import {
  clickSettled,
  fakeControls,
  fakeTranscripts,
  SENT_COMMAND_VERSION
} from '../../../testing/FakeControls.ts';
import { onAddressedBoard }                                                from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, withPipelineFacts } from '../../../testing/PipelineFixture.ts';
import { exampleTranscriptEntry }                                          from '../../../testing/TranscriptEntryFixture.ts';
import { PipelineView }                                                    from '../PipelineView.tsx';

const RESEARCH_ROUTE = { tab: 'pipeline', item: 'setup/research' } as const;

const hashListenerRemovals: (() => void)[] = [];

afterEach(() => {
  cleanup();
  for (const removal of hashListenerRemovals.splice(0)) removal();
  window.location.hash = '';
});

/** The research fixture's board while the agent still researches: it has not marked the research ready. */
function researchingBoard(): BoardDocument {
  const board = pipelineBoardStateOf('A1');
  const { setup } = board.pipeline;
  if (setup === null || setup === undefined) throw new Error('the fixture A1 has no setup');
  return withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, readyToContinue: [] } } });
}

function renderResearch(board: BoardDocument = researchingBoard()) {
  const controls = fakeControls();
  const transcripts = fakeTranscripts();
  controls.render(onAddressedBoard(RESEARCH_ROUTE, (route) => <PipelineView facts={board} route={route} {...pipelineViewServicesOf(transcripts.follow)} />));
  return { controls, transcripts };
}

function layerHeads(): string[] {
  const layers = screen.getByRole('list', { name: 'Research layers' });
  return [...layers.querySelectorAll('.board-pipeline-research-layer-head')].map((head) => head.textContent);
}

describe('the research layers', () => {
  test('every layer shows in research order, collapsed to its progress, the one of the newest finding read while the agent researches', () => {
    renderResearch();
    expect(screen.getByRole('heading', { name: 'What Example Agency is made of' })).toBeDefined();
    expect(layerHeads()).toEqual([
      'Stack1 found',
      'Scripts2 found · reading',
      'Conventions1 found',
      'Continuous integrationNot reached yet',
      'NotesNot reached yet',
    ]);
    expect(document.querySelectorAll('details[open]')).toHaveLength(0);
  });

  test('once the research is done, no layer is read and a layer without findings says none were found', () => {
    renderResearch(pipelineBoardStateOf('A1'));
    expect(layerHeads()).toEqual(['Stack1 found', 'Scripts2 found', 'Conventions1 found', 'Continuous integrationNone found', 'NotesNone found']);
  });

  test('a layer opens on demand to its lines, its source paths on hover, and the scripts to their table', () => {
    renderResearch();
    const conventions = screen.getByRole('region', { name: 'Conventions' });
    const line = within(conventions).getByText('Specs').closest('li');
    expect(line?.textContent).toBe('Specsbeside their module');
    expect(line?.getAttribute('title')).toBe('CONTRIBUTING.md');
    const fold = conventions.querySelector('details');
    fold?.querySelector('summary')?.click();
    expect(fold?.open).toBe(true);
    const rows = within(screen.getByRole('region', { name: 'Scripts' })).getAllByRole('listitem');
    expect(rows[0]?.textContent).toBe('typecheckbun run typecheckChecks the example types.');
  });

  test('a layer without findings has nothing to open', () => {
    renderResearch();
    expect(screen.getByRole('region', { name: 'Notes' }).querySelector('details')).toBeNull();
  });

  test('a script that needs a network shows the amber dot and its note', () => {
    renderResearch();
    const needs = document.querySelector('.board-pipeline-script-needs');
    expect(needs?.textContent).toBe('Needs network');
    expect(needs?.querySelector('.board-pipeline-script-needs-dot')).not.toBeNull();
  });

  test('no finding offers to run anything', () => {
    renderResearch();
    expect(screen.queryByRole('button', { name: /run/iu })).toBeNull();
  });

  test('a finding to recheck carries the recheck tag', () => {
    const board = researchingBoard();
    const { setup } = board.pipeline;
    if (setup === null || setup === undefined) throw new Error('no setup');
    const findings = setup.record.findings.map((finding) => (finding.findingId === 'F1' ? { ...finding, needsRecheck: true } : finding));
    renderResearch(withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, findings } } }));
    expect(within(screen.getByRole('region', { name: 'Stack' })).getByText('recheck').getAttribute('data-change')).toBe('changed');
  });

  test('before the first finding every layer already shows, none reached yet', () => {
    const board = researchingBoard();
    const { setup } = board.pipeline;
    if (setup === null || setup === undefined) throw new Error('no setup');
    renderResearch(withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, findings: [] } } }));
    expect(layerHeads().every((head) => head.endsWith('Not reached yet'))).toBe(true);
  });
});

describe('the status', () => {
  test('the step\'s place in the steps heads the page, and the line under the title names the agent, the snapshot and the time since its launch', () => {
    renderResearch();
    expect(screen.getByText('Step 2 of 5')).toBeDefined();
    expect(document.querySelector('.board-pipeline-research-status')?.textContent)
      .toBe('Pipeline agent J4 · researching · snapshot of main at 1111111 · 2m 40s');
  });

  test('the panel head says the agent researches, and with a research question open Flint waits on User in the one slot of the page', () => {
    renderResearch();
    const panel = screen.getByRole('complementary', { name: 'Pipeline agent' });
    expect(within(panel).getByText('Researching')).toBeDefined();
    const flint = within(panel).getByRole('img', { name: 'Flint, the pipeline agent' });
    expect([flint.dataset['size'], flint.dataset['ground']]).toEqual(['60x50', 'page']);
    expect(within(panel).getByText('Waiting for your answer', { selector: '.board-pipeline-agent-strip *' })).toBeDefined();
    expect(document.querySelectorAll('.design-system-flint-slot')).toHaveLength(1);
  });
});

describe('the question card', () => {
  test('Answer sends the chosen letter, and the card turns into the answered pill', async () => {
    const { controls } = renderResearch();
    const card = screen.getByRole('group', { name: /Question · browser-tests/u });
    fireEvent.click(within(card).getByRole('radio', { name: 'b. No, leave them out' }));
    await clickSettled(within(card).getByRole('button', { name: 'Answer' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'letters', choices: ['b'] }
    }]);
    expect(card.getAttribute('data-state')).toBe('answered');
    expect(within(card).getByRole('status').textContent).toBe('Answered: No, leave them out');
  });

  test('the Other answer sends its text', async () => {
    const { controls } = renderResearch();
    const card = screen.getByRole('group', { name: /Question · browser-tests/u });
    fireEvent.click(within(card).getByRole('radio', { name: /^c\. Other$/u }));
    fireEvent.change(within(card).getByRole('textbox', { name: 'Other answer' }), { target: { value: 'Run them each night' } });
    await clickSettled(within(card).getByRole('button', { name: 'Answer' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'text', text: 'Run them each night' }
    }]);
  });

  test('a refusal shows verbatim and the card stays open', async () => {
    const { controls } = renderResearch();
    controls.answerNextWith({ verdict: 'refused', refusal: 'Example refusal: no setup is open.' });
    const card = screen.getByRole('group', { name: /Question · browser-tests/u });
    fireEvent.click(within(card).getByRole('radio', { name: /^a\. /u }));
    await clickSettled(within(card).getByRole('button', { name: 'Answer' }));
    expect(screen.getByText('Example refusal: no setup is open.')).toBeDefined();
    expect(card.getAttribute('data-state')).toBe('asking');
  });
});

describe('the agent panel', () => {
  test('while a turn runs the typing line says what the agent does, politely live; between turns it is gone', () => {
    const { transcripts } = renderResearch();
    expect(transcripts.followedJobs()).toEqual(['J4']);
    expect(document.querySelector('.design-system-typing')).toBeNull();
    transcripts.feed('J4', [exampleTranscriptEntry({ cursor: '1.1', role: 'assistant', text: 'Sorting the scripts into build and merge…' })]);
    const typing = document.querySelector('.design-system-typing');
    expect(typing?.getAttribute('aria-live')).toBe('polite');
    expect(typing?.textContent).toBe('Sorting the scripts into build and merge…');
    transcripts.feed('J4', [exampleTranscriptEntry({ cursor: '1.2', role: 'turn-end', text: '' })]);
    expect(document.querySelector('.design-system-typing')).toBeNull();
    expect(screen.getByRole('list', { name: 'Conversation of J4' }).textContent).toContain('Sorting the scripts into build and merge…');
  });

  test('a step prompt Hephaestus sent is its line, shown on User\'s ask, and only User\'s own message is a User bubble', () => {
    const { transcripts } = renderResearch();
    const stepPrompt = 'User completed the research step. The current step is constitution.\n\n### Constitution';
    transcripts.feed('J4', [
      exampleTranscriptEntry({
        cursor: '1.1', role: 'hephaestus', clientAct: 'chat', sentBy: 'hephaestus', text: 'You are the pipeline agent.'
      }),
      exampleTranscriptEntry({
        cursor: '1.2', role: 'hephaestus', clientAct: 'chat', sentBy: 'hephaestus', text: stepPrompt
      }),
      exampleTranscriptEntry({
        cursor: '1.3', role: 'user', clientAct: 'chat', sentBy: 'user', text: 'Keep the lint gate.'
      }),
    ]);
    const conversation = screen.getByRole('list', { name: 'Conversation of J4' });
    expect([...conversation.querySelectorAll('.board-chat-bubble')].map((bubble) => bubble.textContent)).toEqual(['Keep the lint gate.']);
    expect(conversation.textContent).not.toContain('User completed the research step');
    expect([...conversation.querySelectorAll('.board-chat-system')].map((line) => line.textContent)).toEqual([
      'Hephaestus started J4 for the pipeline setupShow prompt',
      'Hephaestus sent a messageShow prompt',
    ]);
    const [, stepPromptButton] = within(conversation).getAllByRole('button', { name: 'Show prompt' });
    if (stepPromptButton === undefined) throw new Error('the step prompt line offers no Show prompt');
    fireEvent.click(stepPromptButton);
    expect(conversation.querySelector('.board-chat-system-text')?.textContent).toBe(stepPrompt);
  });

  test('the composer messages the agent\'s job', async () => {
    const { controls } = renderResearch();
    fireEvent.change(screen.getByRole('textbox', { name: 'Message the pipeline agent' }), { target: { value: 'The tests also need Redis.' } });
    await clickSettled(screen.getByRole('button', { name: 'Send' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'job-message', jobId: 'J4', text: 'The tests also need Redis.', pictures: [], incidentId: null
    }]);
  });
});

describe('the actions', () => {
  test('Continue is enabled while the agent still researches, and opens the constitution once applied', async () => {
    const { controls } = renderResearch();
    const continueButton = screen.getByRole('button', { name: 'Continue to constitution' }) as HTMLButtonElement;
    expect(continueButton.disabled).toBe(false);
    expect(continueButton.hasAttribute('data-attention')).toBe(false);
    await clickSettled(continueButton);
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'continue'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/constitution');
  });

  test('Continue draws attention once the agent marked the research ready', () => {
    renderResearch(pipelineBoardStateOf('A1'));
    expect(screen.getByRole('button', { name: 'Continue to constitution' }).hasAttribute('data-attention')).toBe(true);
  });

  test('Stop stops the agent\'s job and returns to the resume summary', async () => {
    const { controls } = renderResearch();
    window.location.hash = '#forge/example-tracker/pipeline/setup/research';
    await clickSettled(screen.getByRole('button', { name: 'Stop the pipeline agent' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'job-stop', jobId: 'J4', mode: 'stop'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('the footer says the step is saved, leads Back to billing and keeps Stop in the agent\'s panel', () => {
    renderResearch();
    const footer = screen.getByRole('region', { name: 'Research actions' });
    expect(within(footer).getByText('Saved as you go · the agent keeps working if you leave')).toBeDefined();
    expect(within(footer).getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('#forge/example-tracker/pipeline/setup/billing');
    expect(within(footer).queryByRole('button', { name: 'Stop the pipeline agent' })).toBeNull();
  });
});
