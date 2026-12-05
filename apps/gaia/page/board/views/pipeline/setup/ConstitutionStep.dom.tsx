/**
 * Constitution in the setup's frame against fake controls: its question over the editor the board's shell hands in, told whether the agent
 * still writes the first draft, with no sources and no readers; a selection in the editor becoming the composer's comment on its line;
 * Continue held by forge and moving to the pipeline once nothing holds it; and Back to the research.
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
import { onBoard }                                                         from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, withPipelineFacts } from '../../../testing/PipelineFixture.ts';
import { PipelineView }                                                    from '../PipelineView.tsx';
import type { SetupConstitutionEditorSlot }                                from './ConstitutionStep.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const CONSTITUTION_ROUTE = { tab: 'pipeline', item: 'setup/constitution' } as const;

/** A stand-in for the documents view's editor: what it was told, and a selection of line 9 on a press. */
const EXAMPLE_EDITOR: SetupConstitutionEditorSlot = ({ agentWrites, onSelectText }) => (
  <div>
    <p>{agentWrites ? 'Example editor, the agent writing' : 'Example editor'}</p>
    <button type="button" onClick={() => onSelectText({ line: 9, quote: 'Name every identifier in full words.' })}>Select line 9</button>
  </div>
);

function renderConstitution(board: BoardDocument = pipelineBoardStateOf('A3b')) {
  const controls = fakeControls();
  const transcripts = fakeTranscripts();
  controls.render(onBoard(
    <PipelineView facts={board} route={CONSTITUTION_ROUTE} {...pipelineViewServicesOf(transcripts.follow)} constitutionEditor={EXAMPLE_EDITOR} />,
  ));
  return controls;
}

function withHold(continueHold: NonNullable<BoardDocument['pipeline']['setup']>['continueHold']): BoardDocument {
  const board = pipelineBoardStateOf('A3b');
  const { setup } = board.pipeline;
  if (setup === null) throw new Error('the fixture has no setup');
  return withPipelineFacts(board, { setup: { ...setup, continueHold } });
}

function continueButton(): HTMLButtonElement {
  return screen.getByRole('button', { name: 'Continue to pipeline' }) as HTMLButtonElement;
}

describe('Constitution', () => {
  test('asks whether these are the rules every agent works by, over the editor handed in, with no sources and no readers', () => {
    renderConstitution();
    expect(screen.getByRole('heading', { name: 'Are these the rules every agent works by?' })).toBeDefined();
    expect(screen.getByText('Example editor')).toBeDefined();
    expect(screen.queryByText('Read by')).toBeNull();
    expect(screen.queryByText('Sources')).toBeNull();
  });

  test('tells the editor while the agent still writes the first draft, and Continue says so', () => {
    renderConstitution(withHold({ kind: 'agent-writing' }));
    expect(screen.getByText('Example editor, the agent writing')).toBeDefined();
    expect(continueButton().disabled).toBe(true);
    expect(screen.getByText('The agent is still writing')).toBeDefined();
  });

  test('a selection in the editor is the composer\'s comment on its line, sent as the editor sends a comment', async () => {
    const controls = renderConstitution();
    fireEvent.click(screen.getByRole('button', { name: 'Select line 9' }));
    expect(screen.getByText('Comment on line 9')).toBeDefined();
    fireEvent.change(screen.getByRole('textbox', { name: 'Message the pipeline agent' }), { target: { value: 'Also for files.' } });
    await clickSettled(screen.getByRole('button', { name: 'Send' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION,
      kind:       'job-message',
      jobId:      'J4',
      text:       'Comment on line 9: "Name every identifier in full words."\n\nAlso for files.',
      pictures:   [],
      incidentId: null,
    }]);
  });

  test('Continue moves the step and opens the pipeline once nothing holds it', async () => {
    const controls = renderConstitution(withHold(null));
    await clickSettled(continueButton());
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'constitution', move: 'continue'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/pipeline');
  });

  test('Continue waits while forge holds it, such as on an open question', () => {
    renderConstitution(withHold({ kind: 'questions-open', count: 1 }));
    expect(continueButton().disabled).toBe(true);
    expect(screen.getByText('Answer 1 question to continue')).toBeDefined();
  });

  test('Back leads to the research', async () => {
    const controls = renderConstitution();
    await clickSettled(within(screen.getByRole('region', { name: 'Setup actions' })).getByRole('button', { name: 'Back' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'open'
    }]);
  });
});
