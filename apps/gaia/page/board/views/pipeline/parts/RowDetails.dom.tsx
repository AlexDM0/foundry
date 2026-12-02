/**
 * The row's Details, in a happy-dom document. What matters: the fold button is named "Details of <row>" and says whether it is open and
 * what it controls; while open a region of that name shows each setting, label over value, in the caller's order; closed, none; a press
 * asks to toggle.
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

import { RowDetails } from './RowDetails.tsx';

afterEach(cleanup);

const ENTRIES = [
  { label: 'Work done by', value: 'Agent · Sonnet · medium' },
  { label: 'Delivers', value: 'plan.md' },
];

describe('the row\'s Details', () => {
  test('open, the fold button controls a region of its name that lists each setting in order', () => {
    render(<RowDetails rowName="Merge main into the tree, Build" isOpen onToggle={() => undefined} entries={ENTRIES} />);
    const fold = screen.getByRole('button', { name: 'Details of Merge main into the tree, Build' });
    const region = screen.getByRole('region', { name: 'Details of Merge main into the tree, Build' });
    expect([fold.getAttribute('aria-expanded'), fold.getAttribute('aria-controls')]).toEqual(['true', region.id]);
    expect(region.textContent).toBe('Work done byAgent · Sonnet · mediumDeliversplan.md');
  });

  test('closed, no region shows, and a press asks to toggle', () => {
    const toggles: string[] = [];
    render(<RowDetails rowName="Plan" isOpen={false} onToggle={() => toggles.push('toggle')} entries={ENTRIES} />);
    const fold = screen.getByRole('button', { name: 'Details of Plan' });
    expect([fold.getAttribute('aria-expanded'), screen.queryByRole('region')]).toEqual(['false', null]);
    fireEvent.click(fold);
    expect(toggles).toEqual(['toggle']);
  });
});
