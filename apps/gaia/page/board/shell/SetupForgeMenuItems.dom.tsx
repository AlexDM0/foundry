/**
 * The setup's items in "More for this forge" against fake controls. What matters: "Stop the setup" stops the pipeline agent's job and is
 * disabled once it ended; "Start over" asks in the danger strip first and sends nothing until its confirm, and Cancel puts the item back.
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

import type { BoardPipelineSetupDocument }                  from '../../@types/board/BoardPipelineDocuments.ts';
import { Menu }                                             from '../../lib/design-system/DesignSystemInterface.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION } from '../testing/FakeControls.ts';
import { onBoard }                                          from '../testing/OnBoard.ts';
import { pipelineBoardStateOf }                             from '../testing/PipelineFixture.ts';
import { SetupForgeMenuItems }                              from './SetupForgeMenuItems.tsx';

afterEach(cleanup);

function setupOf(changes: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  if (setup === null) throw new Error('The fixture A1 has no setup.');
  return { ...setup, ...changes };
}

function renderItems(setup: BoardPipelineSetupDocument) {
  const controls = fakeControls();
  controls.render(onBoard(
    <Menu label="More for this forge" trigger="button" triggerContent="More" align="end" isOpen onOpenChange={() => undefined}>
      <SetupForgeMenuItems setup={setup} />
    </Menu>,
  ));
  return controls;
}

describe('Stop the setup', () => {
  test('stops the pipeline agent\'s job', async () => {
    const controls = renderItems(setupOf());
    await clickSettled(screen.getByRole('button', { name: 'Stop the setup' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'job-stop', jobId: 'J4', mode: 'stop'
    }]);
  });

  test('is disabled once the agent ended', () => {
    renderItems(setupOf({ agentJobState: null }));
    expect((screen.getByRole('button', { name: 'Stop the setup' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Start over', () => {
  test('asks in the danger strip and sends only on its confirm', async () => {
    const controls = renderItems(setupOf());
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
    const strip = screen.getByRole('group', { name: 'Confirm starting over' });
    expect(controls.sent).toEqual([]);
    await clickSettled(within(strip).getByRole('button', { name: 'Start over' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-start-over', setupId: 'S1' }]);
  });

  test('Cancel puts the item back and sends nothing', () => {
    const controls = renderItems(setupOf());
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Confirm starting over' })).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Start over' })).toBeDefined();
    expect(controls.sent).toEqual([]);
  });
});
