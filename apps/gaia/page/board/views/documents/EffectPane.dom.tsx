/**
 * The effect pane in a happy-dom document. What matters: it says what the reading read, lists the tree with each place's mark and
 * reference, its roots marked, a removed file marked for striking and a folded row with its file count, names the unresolved places,
 * each a card with its reason and hint, no Refresh asks for a reading any more, and × closes it.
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

import { fakeControls }        from '../../testing/FakeControls.ts';
import { onBoard }             from '../../testing/OnBoard.ts';
import { PLAN_EFFECT_READING } from '../../testing/TicketDocumentsFixture.ts';
import { EffectPane }          from './EffectPane.tsx';

afterEach(cleanup);

const PLAN_PLACE = { ticketId: '004', document: 'plan', fileName: 'plan.md' } as const;

describe('the effect pane (artboard 7)', () => {
  test('lists the places with their marks, names the unresolved ones, asks for no reading and closes', async () => {
    const controls = fakeControls();
    let closed = 0;
    controls.render(onBoard(<EffectPane place={PLAN_PLACE} reading={PLAN_EFFECT_READING} headNumber={2} onClose={() => (closed += 1)} />));
    const pane = screen.getByRole('region', { name: 'Effect in repo' });
    expect(within(pane).getByText('From plan v2 and the file tree only. No code read. 1.4s')).toBeTruthy();
    expect(within(pane).getByText('ThemeResolver.ts').closest('[data-change]')?.getAttribute('data-change')).toBe('adds');
    expect(within(pane).getByText('Unresolved · 2')).toBeTruthy();
    expect(within(pane).getAllByText('networkUtil.ts').map((name) => name.closest('[data-change]')?.getAttribute('data-change'))).toEqual(['unresolved', 'unresolved']);
    expect(within(pane).getByText('Could be either of 2 files in the tree.').closest('.board-document-unresolved-item')).toBeTruthy();
    expect(within(pane).getByText('No matching file or folder.').className).toBe('board-document-unresolved-reason');
    expect(within(pane).getByText('Say where it lives, or that it is new.')).toBeTruthy();
    expect(within(pane).queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(controls.sent).toEqual([]);
    fireEvent.click(within(pane).getByRole('button', { name: 'Close the picture' }));
    expect(closed).toBe(1);
  });

  test('draws a top folder\'s folders as roots, a removed file struck and the files one reference changes alike as one counted row', () => {
    fakeControls().render(onBoard(<EffectPane place={PLAN_PLACE} reading={PLAN_EFFECT_READING} headNumber={2} onClose={() => undefined} />));
    const pane = screen.getByRole('region', { name: 'Effect in repo' });
    const roots = [...pane.querySelectorAll('.board-document-tree-row[data-root]')].map((row) => row.textContent);
    expect(roots).toEqual(['apps/storefront/src/', 'packages/contracts/', 'packages/shared/utils/']);
    expect(within(pane).getByText('light-only.css').closest('[data-change]')?.getAttribute('data-change')).toBe('removes');
    expect(within(pane).getByText('7 files').closest('.board-document-tree-name')?.textContent).toBe('every page · 7 files');
  });
});
