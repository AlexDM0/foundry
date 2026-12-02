/**
 * Delivers, in a happy-dom document. What matters: a named group with its toggletip; each row's file name, Expects menu, "at most" for
 * the open counts and remove button by their names; a refused name or "at most" is invalid, described by its alert, the typed text kept;
 * "Add an artifact" focuses its new row; "Add it" adds a named file; a listed file the instructions never name says so.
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
import { useState } from 'react';

import { DeliversField, type DeliveredFile } from './DeliversField.tsx';

afterEach(cleanup);

function EditedDelivers({ events }: { readonly events: string[] }) {
  const [entries, setEntries] = useState<readonly DeliveredFile[]>([
    { fileName: 'plan.md', expects: 'exactly-one' },
    {
      fileName: 'Notes.md', expects: 'at-least-one', atMost: 3, refusal: 'A file name is lower case.'
    },
  ]);
  return (
    <DeliversField
      entries={entries}
      onChange={(index, entry) => {
        events.push(`change ${String(index)} ${entry.expects} ${String(entry.atMost)}${entry.refusedAtMostText === undefined ? '' : ` refused ${entry.refusedAtMostText}`}`);
        setEntries(entries.map((kept, keptIndex) => (keptIndex === index ? entry : kept)));
      }}
      onAdd={() => setEntries([...entries, { fileName: '', expects: 'exactly-one' }])}
      onAddNamed={(fileName) => events.push(`add ${fileName}`)}
      onRemove={(index) => events.push(`remove ${String(index)}`)}
      namedButMissing={['risks.md']}
      listedButUnnamed={['plan.md']}
      aboutFileNames="An example of how file names are written."
    />
  );
}

describe('Delivers', () => {
  test('a named group of rows, each with its file name, Expects, at most for an open count and its remove button', () => {
    const events: string[] = [];
    render(<EditedDelivers events={events} />);
    const group = screen.getByRole('group', { name: 'Delivers' });
    expect(within(group).getByRole('button', { name: 'About file names' })).toBeDefined();
    expect(within(group).getAllByRole('textbox', { name: 'File name' }).map((field) => (field as HTMLInputElement).value)).toEqual(['plan.md', 'Notes.md']);
    expect(within(group).getAllByRole('textbox', { name: 'at most' }).map((field) => (field as HTMLInputElement).value)).toEqual(['3']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Notes.md' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exactly one' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Expects, plan.md' })).getByRole('button', { name: 'Any number' }));
    expect(events).toEqual(['remove 1', 'change 0 any-number undefined']);
  });

  test('"at most" takes a whole number of at least one or empty, and refuses anything else as typed, handing the refusal up beside the last limit', () => {
    const events: string[] = [];
    render(<EditedDelivers events={events} />);
    const atMostField = screen.getByRole('textbox', { name: 'at most' }) as HTMLInputElement;
    const looksAfterTyping = (typed: string) => {
      fireEvent.change(atMostField, { target: { value: typed } });
      const refusal = screen.queryByText('At most is a whole number of at least one, or empty for no limit.');
      return [atMostField.value, atMostField.getAttribute('aria-invalid') === 'true', refusal?.getAttribute('role') ?? null];
    };
    expect(looksAfterTyping('0')).toEqual(['0', true, 'alert']);
    expect(looksAfterTyping('2x')).toEqual(['2x', true, 'alert']);
    expect(looksAfterTyping('3.5')).toEqual(['3.5', true, 'alert']);
    expect(looksAfterTyping('5')).toEqual(['5', false, null]);
    expect(looksAfterTyping('')).toEqual(['', false, null]);
    expect(events).toEqual([
      'change 1 at-least-one 3 refused 0',
      'change 1 at-least-one 3 refused 2x',
      'change 1 at-least-one 3 refused 3.5',
      'change 1 at-least-one 5',
      'change 1 at-least-one undefined'
    ]);
  });

  test('a refused file name is invalid and described by its alert', () => {
    render(<EditedDelivers events={[]} />);
    const refused = screen.getAllByRole('textbox', { name: 'File name' })[1];
    const alert = screen.getByRole('alert');
    expect([refused?.getAttribute('aria-invalid'), refused?.getAttribute('aria-describedby'), alert.textContent]).toEqual(['true', alert.id, 'A file name is lower case.']);
  });

  test('"Add an artifact" adds a row whose name takes the focus, "Add it" adds the named file, and an unnamed listed file says so', () => {
    const events: string[] = [];
    render(<EditedDelivers events={events} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add an artifact' }));
    const fields = screen.getAllByRole('textbox', { name: 'File name' });
    expect(fields).toHaveLength(3);
    expect(document.activeElement).toBe(fields[2] ?? null);
    expect(screen.getByText(/The instructions also name/).textContent).toBe('The instructions also name risks.md. Add it');
    fireEvent.click(screen.getByRole('button', { name: 'Add it' }));
    expect(events).toEqual(['add risks.md']);
    expect(screen.getByText(/The instructions do not name/).textContent).toBe('The instructions do not name plan.md.');
  });
});
