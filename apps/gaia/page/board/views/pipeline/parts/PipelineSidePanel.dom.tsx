/**
 * The side panel of the pipeline, in a happy-dom document. What matters: a complementary panel named by its title, with × named by the
 * close label where it can close and none in setup, where a quiet button leads back to the agent; its rows open one at a time.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { PipelineSidePanel } from './PipelineSidePanel.tsx';

afterEach(cleanup);

const GROUPS = [{ heading: 'Delivered by Plan', rows: [{ id: 'plan', label: 'plan.md', details: 'Used by Builder' }] }];

describe('the side panel of the pipeline', () => {
  test('named by its title, closed by ×, its rows opened on a press', () => {
    const events: (string | null)[] = [];
    render(
      <PipelineSidePanel
        title="Artifacts"
        groups={GROUPS}
        openRowId={null}
        onOpenRow={(rowId) => events.push(rowId)}
        isClosing={false}
        onClosed={() => undefined}
        onClose={() => events.push('close')}
        closeLabel="Close the artifacts"
      />,
    );
    expect(screen.getByRole('complementary', { name: 'Artifacts' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Artifacts');
    fireEvent.click(screen.getByRole('button', { name: 'plan.md' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close the artifacts' }));
    expect(events).toEqual(['plan', 'close']);
  });

  test('in setup no × shows, and the quiet button above the head leads back to the agent', () => {
    const events: string[] = [];
    render(
      <PipelineSidePanel
        title="Artifacts"
        groups={GROUPS}
        openRowId="plan"
        onOpenRow={() => undefined}
        isClosing={false}
        onClosed={() => undefined}
        closeLabel="Close the artifacts"
        backAction={{ label: 'Pipeline agent', state: 'Writing the pipeline', onPress: () => events.push('back') }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Close the artifacts' })).toBeNull();
    expect(screen.getByRole('region', { name: 'plan.md' }).textContent).toBe('Used by Builder');
    fireEvent.click(screen.getByRole('button', { name: /^Pipeline agent/ }));
    expect(events).toEqual(['back']);
  });
});
