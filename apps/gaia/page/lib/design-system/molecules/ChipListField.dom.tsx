/**
 * The chip list field, in a happy-dom document. What matters: it is a group named by its label; each value is a chip with a remove button
 * named by `removeLabel`; the add button turns into a named text field that has the focus; Enter adds the trimmed value and keeps an empty
 * field, an empty Enter adds nothing; Esc drops the field and hands the focus back to the add button.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { ChipListField } from './ChipListField.tsx';

afterEach(() => {
  cleanup();
});

function renderedField(events: string[]): void {
  render(
    <ChipListField
      label="Example hosts"
      values={['example.com', 'example.org']}
      onAdd={(value) => events.push(`add ${value}`)}
      onRemove={(value) => events.push(`remove ${value}`)}
      addLabel="Add a host"
      removeLabel={(value) => `Remove ${value}`}
      fieldLabel="New host"
      describedBy="example-refusal"
    />,
  );
}

describe('the chip list field', () => {
  test('a group named by its label and described by its line, a chip per value, each removed by its own button', () => {
    const events: string[] = [];
    renderedField(events);
    const group = screen.getByRole('group', { name: 'Example hosts' });
    expect(group.getAttribute('aria-describedby')).toBe('example-refusal');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['example.com×', 'example.org×', '+Add a host']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove example.org' }));
    expect(events).toEqual(['remove example.org']);
  });

  test('the add button turns into a focused field; Enter adds the trimmed value and keeps an empty field; an empty Enter adds nothing', () => {
    const events: string[] = [];
    renderedField(events);
    fireEvent.click(screen.getByRole('button', { name: 'Add a host' }));
    const field = screen.getByRole('textbox', { name: 'New host' });
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: '  example.net ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'New host' }), { key: 'Enter' });
    expect(events).toEqual(['add example.net']);
    expect((screen.getByRole('textbox', { name: 'New host' }) as HTMLInputElement).value).toBe('');
  });

  test('Esc drops the field and hands the focus back to the add button', async () => {
    renderedField([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add a host' }));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'New host' }), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add a host' })));
  });
});
