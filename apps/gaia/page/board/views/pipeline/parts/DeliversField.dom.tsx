/**
 * Delivers, in a happy-dom document. What matters: a group named "Delivers" with its "About file names" toggletip; each row's file name,
 * Expects menu, "at most" for the open counts and remove button by their names; a refused name is invalid and described by its alert;
 * "Add an artifact" adds a row whose name takes the focus; "Add it" adds a named file; a listed file the instructions never name says so.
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
        events.push(`change ${String(index)} ${entry.expects} ${String(entry.atMost)}`);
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
