/**
 * The constitution step against fake controls: its question over the editor the board's shell hands in, no sources and no readers, Continue
 * held by forge and moving to the pipeline once nothing holds it, and Back to the research.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocument }                                          from '../../../../@types/board/BoardDocument.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }            from '../../../testing/FakeControls.ts';
import { onBoard }                                                     from '../../../testing/OnBoard.ts';
import { movingClockOf, pipelineBoardStateOf, pipelineViewServicesOf } from '../../../testing/PipelineFixture.ts';
import { ConstitutionStep }                                            from './ConstitutionStep.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function renderConstitution(board: BoardDocument = pipelineBoardStateOf('A3b')) {
  const { setup } = board.pipeline;
  if (setup === null) throw new Error('the fixture has no setup');
  const controls = fakeControls();
  const { followTranscript } = pipelineViewServicesOf();
  controls.render(onBoard(
    <ConstitutionStep facts={board} setup={setup} followTranscript={followTranscript} clock={movingClockOf().clock} editor={<p>Example editor</p>} />,
  ));
  return controls;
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

  test('Continue moves the step and opens the pipeline once nothing holds it', async () => {
    const controls = renderConstitution();
    await clickSettled(continueButton());
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'constitution', move: 'continue'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/pipeline');
  });

  test('Continue waits while forge holds it, such as on an open question', () => {
    const board = pipelineBoardStateOf('A3b');
    const { setup } = board.pipeline;
    if (setup === null) throw new Error('the fixture has no setup');
    renderConstitution({ ...board, pipeline: { ...board.pipeline, setup: { ...setup, continueHold: { kind: 'questions-open', count: 1 } } } });
    expect(continueButton().disabled).toBe(true);
  });

  test('Back leads to the research', () => {
    renderConstitution();
    const footer = screen.getByRole('region', { name: 'Constitution actions' });
    expect(within(footer).getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('#forge/example-tracker/pipeline/setup/research');
  });
});
