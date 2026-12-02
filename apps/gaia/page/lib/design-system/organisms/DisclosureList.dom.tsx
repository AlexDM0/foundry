/**
 * The disclosure list, in a happy-dom document. What matters: each group is a region named by its heading at the level the caller picks;
 * each row is a button whose `aria-expanded` says whether it is open; the open row shows its details and its action in a region named by
 * the row and hides its end part, a closed row shows its end part and no details; a press asks to open the row, or to close the open one.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { DisclosureList, type DisclosureGroup } from './DisclosureList.tsx';

afterEach(() => {
  cleanup();
});

const GROUPS: readonly DisclosureGroup[] = [
  {
    heading: 'Example group',
    rows:    [
      {
        id: 'first', label: 'first.md', end: 'First end', details: 'First details', action: <button type="button">Open first</button>,
      },
      {
        id: 'second', label: 'second.md', end: 'Second end', details: 'Second details',
      },
    ],
  },
  { heading: 'Another group', rows: [{ id: 'third', label: 'third.md', details: 'Third details' }] },
];

describe('the disclosure list', () => {
  test('each group is named by its heading at the chosen level; the open row shows its details and action in a region named by the row', () => {
    render(<DisclosureList groups={GROUPS} openRowId="first" onOpenRow={() => undefined} headingElement="h4" />);
    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['Example group', 'Another group']);
    const group = screen.getByRole('region', { name: 'Example group' });
    const openRow = within(group).getByRole('button', { name: 'first.md' });
    expect(openRow.getAttribute('aria-expanded')).toBe('true');
    const details = screen.getByRole('region', { name: 'first.md' });
    expect(openRow.getAttribute('aria-controls')).toBe(details.id);
    expect([details.textContent, screen.queryByText('First end')]).toEqual(['First detailsOpen first', null]);
    expect(screen.getByRole('button', { name: 'second.md' }).getAttribute('aria-expanded')).toBe('false');
    expect([screen.getByText('Second end').textContent, screen.queryByText('Second details')]).toEqual(['Second end', null]);
  });

  test('a press on a closed row asks to open it, and a press on the open row asks to close it', () => {
    const asked: (string | null)[] = [];
    render(<DisclosureList groups={GROUPS} openRowId="first" onOpenRow={(rowId) => asked.push(rowId)} />);
    fireEvent.click(screen.getByRole('button', { name: 'third.md' }));
    fireEvent.click(screen.getByRole('button', { name: 'first.md' }));
    expect(asked).toEqual(['third', null]);
  });

  test('with no open row every row is closed and no details show', () => {
    render(<DisclosureList groups={GROUPS} openRowId={null} onOpenRow={() => undefined} />);
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false']);
    expect(screen.queryByText('First details')).toBeNull();
  });
});
