/**
 * "When it says no", in a happy-dom document. What matters: a hook's group of three radios and a gate step's of two, named by their
 * title; the count field is enabled only while "Returns the work" is picked; unavailable choices are disabled and the group is described
 * by the line saying why; a refused count is an alert.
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

import { WhenItSaysNo } from './WhenItSaysNo.tsx';

afterEach(cleanup);

describe('when it says no', () => {
  test('a hook\'s group of three choices, the count enabled only while the work is returned, a pick handed on', () => {
    const events: string[] = [];
    render(
      <WhenItSaysNo
        variant="hook"
        choice="never-blocks"
        returnCount={2}
        onChoose={(choice) => events.push(choice)}
        onReturnCount={() => undefined}
        aboutSayingNo="An example of what a no does."
      />,
    );
    const group = screen.getByRole('group', { name: 'When it says no' });
    expect(screen.getAllByRole('radio').map((radio) => [radio.getAttribute('aria-label'), (radio as HTMLInputElement).checked]))
      .toEqual([['Never blocks', true], ['Returns the work', false], ['Halts for you', false]]);
    expect([group.contains(screen.getByRole('button', { name: 'About when it says no' })), (screen.getByRole('button', { name: 'More times' }) as HTMLButtonElement).disabled])
      .toEqual([true, true]);
    fireEvent.click(screen.getByRole('radio', { name: 'Halts for you' }));
    expect(events).toEqual(['halts-for-you']);
  });

  test('a gate step\'s group of two, its count enabled while the work is returned', () => {
    render(<WhenItSaysNo variant="gate-step" choice="returns-the-work" returnCount={3} onChoose={() => undefined} onReturnCount={() => undefined} />);
    expect(screen.getByRole('group', { name: 'When a gate fails' })).toBeDefined();
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual(['Returns the work', 'Halts for you']);
    expect((screen.getByRole('button', { name: 'More times' }) as HTMLButtonElement).disabled).toBe(false);
  });

  test('unavailable choices are disabled and the group is described by the line; a refused count is an alert', () => {
    render(
      <WhenItSaysNo
        variant="hook"
        choice="never-blocks"
        returnCount={1}
        onChoose={() => undefined}
        onReturnCount={() => undefined}
        unavailableChoices={{ choices: ['returns-the-work', 'halts-for-you'], line: 'The ticket is on main; nothing after the merge holds it.' }}
        returnCountRefusal="Example refusal of the count."
      />,
    );
    expect(screen.getAllByRole('radio').map((radio) => (radio as HTMLInputElement).disabled)).toEqual([false, true, true]);
    const describedBy = (screen.getByRole('group', { name: 'When it says no' }).getAttribute('aria-describedby') ?? '').split(' ');
    expect(describedBy.map((elementId) => document.getElementById(elementId)?.textContent))
      .toEqual(['The ticket is on main; nothing after the merge holds it.', 'Example refusal of the count.']);
    expect(screen.getByRole('alert').textContent).toBe('Example refusal of the count.');
  });
});
