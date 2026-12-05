/**
 * The help panel in a happy-dom document: the key "?" opens it on every pipeline screen with its terms, its marks and the keys for moving a
 * hook, and closes it again; "?" typed into a field does neither; its × and Escape close it.
 */
import {
  act,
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

import { clickSettled }                         from '../../../testing/FakeControls.ts';
import { pipelineBoardStateOf, renderViewMode } from '../../../testing/PipelineFixture.ts';

afterEach(cleanup);

function pressKey(key: string, target: Element | Window = window): void {
  act(() => {
    fireEvent.keyDown(target, { key });
  });
}

/** The panel reports itself gone once its slide ends, which happy-dom runs at once. */
async function panelSlidOut(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

describe('the help panel', () => {
  test('"?" opens it with the terms, the marks and the keys for moving a hook', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    expect(screen.queryByRole('complementary', { name: 'Help' })).toBeNull();
    pressKey('?');
    const panel = screen.getByRole('complementary', { name: 'Help' });
    expect(within(panel).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['The pipeline', 'Marks', 'Moving a hook']);
    const terms = within(panel).getByRole('heading', { name: 'The pipeline' }).closest('section');
    expect([...(terms?.querySelectorAll('dt') ?? [])].map((term) => term.textContent)).toEqual([
      'Step', 'Hook', 'Hook point', 'Approval', 'Gate', 'Prepare step', 'Artifact',
    ]);
    expect(within(panel).getByText('A ticket passes it by')).toBeDefined();
    expect(within(panel).getByText('Drag it by its handle, or use these keys on it.')).toBeDefined();
    expect([...panel.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual(['Space', 'Enter', 'Up', 'Down', 'Space', 'Enter', 'Escape']);
  });

  test('"?" again closes it', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    pressKey('?');
    pressKey('?');
    await panelSlidOut();
    expect(screen.queryByRole('complementary', { name: 'Help' })).toBeNull();
  });

  test('"?" typed into a field opens nothing', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    const field = document.createElement('input');
    document.body.append(field);
    pressKey('?', field);
    expect(screen.queryByRole('complementary', { name: 'Help' })).toBeNull();
    field.remove();
  });

  test('"Close the help" and Escape close it', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    pressKey('?');
    await clickSettled(screen.getByRole('button', { name: 'Close the help' }));
    await panelSlidOut();
    expect(screen.queryByRole('complementary', { name: 'Help' })).toBeNull();
    pressKey('?');
    pressKey('Escape');
    await panelSlidOut();
    expect(screen.queryByRole('complementary', { name: 'Help' })).toBeNull();
  });

  test('it opens on an earlier version too', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'), 'version/2');
    pressKey('?');
    expect(screen.getByRole('complementary', { name: 'Help' })).toBeDefined();
  });

  test('it opens in edit mode and in setup', async () => {
    for (const [fixtureName, item] of [['view-mode', 'edit'], ['A0', null], ['A0b-at-billing', null]] as const) {
      await renderViewMode(pipelineBoardStateOf(fixtureName), item);
      expect(document.querySelector('[data-screen]')?.getAttribute('data-screen')).not.toBe('view');
      pressKey('?');
      expect(screen.getByRole('complementary', { name: 'Help' })).toBeDefined();
      cleanup();
    }
  });
});
