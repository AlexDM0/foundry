/**
 * The Pipeline view in a happy-dom document: the screen the facts and the route pick, an open setup's step in its frame by the step its
 * record shows whatever the route, and view mode over a readable applied version, which leaves a setup's route.
 */
import { cleanup, screen } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { renderOnBoard }                                                   from '../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, withPipelineFacts } from '../../testing/PipelineFixture.ts';
import { PipelineView }                                                    from './PipelineView.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the Pipeline view', () => {
  test('a board with no pipeline shows the setup landing and no banner', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A0')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('region', { name: 'Set up the pipeline' }).getAttribute('data-screen')).toBe('setup-landing');
    expect(document.querySelector('.design-system-banner')).toBeNull();
  });

  test('an applied version that cannot be read lands on setup with a banner naming the reason', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A0-unreadable')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('status').textContent).toContain('gates[1] has no run line');
  });

  test('an open setup shows the step its record shows in the setup\'s frame, on the bare route, after a reload and under another step\'s route', () => {
    const board = pipelineBoardStateOf('A1');
    const { setup } = board.pipeline;
    if (setup === null) throw new Error('the fixture A1 has a setup');
    for (const shownStep of ['billing', 'research', 'constitution', 'apply'] as const) {
      for (const item of [null, 'setup/research']) {
        const shown = withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, shownStep } } });
        const { unmount } = renderOnBoard(<PipelineView facts={shown} route={{ tab: 'pipeline', item }} {...pipelineViewServicesOf()} />);
        expect([shownStep, item, document.querySelector('[data-setup-frame-step]')?.getAttribute('data-setup-frame-step')]).toEqual([shownStep, item, shownStep]);
        unmount();
      }
    }
  });

  test('a readable applied version shows view mode, and a setup route is left for #pipeline', () => {
    window.location.hash = '#forge/example-tracker/pipeline/setup/research';
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('view-mode')} route={{ tab: 'pipeline', item: 'setup/research' }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('region', { name: 'Pipeline' }).getAttribute('data-screen')).toBe('view');
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('a record of a retired mode draws nothing of its own: the applied version shows in view mode', () => {
    const { setup } = pipelineBoardStateOf('A1').pipeline;
    if (setup === null) throw new Error('the fixture A1 has a setup');
    const updating = withPipelineFacts(pipelineBoardStateOf('view-mode'), { setup: { ...setup, record: { ...setup.record, mode: 'update' } } });
    renderOnBoard(<PipelineView facts={updating} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('region', { name: 'Pipeline' }).getAttribute('data-screen')).toBe('view');
  });
});
