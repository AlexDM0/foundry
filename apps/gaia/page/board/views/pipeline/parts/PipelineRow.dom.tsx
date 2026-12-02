/**
 * The row of the pipeline, in a happy-dom document. What matters: who does the work is read as words; an optional step's switch says its
 * state, with "Off" before it while off; "Edit <name>" opens the dialog, and a step that is off has none; a hook's handle is "Move <name>",
 * a drag handle; the ring and the lift are marked; a row with no kind is "Done on main" with no control.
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

import { PipelineRow } from './PipelineRow.tsx';

afterEach(cleanup);

describe('the row of the pipeline', () => {
  test('who does the work is read as words, one per kind', () => {
    render(
      <>
        <PipelineRow name="Plan" kind="agent" />
        <PipelineRow name="Build gates" kind="hephaestus" />
        <PipelineRow name="Approve the code" kind="person" />
        <PipelineRow name="Staging smoke" kind="script" />
      </>,
    );
    for (const words of ['Run by Agent', 'Run by Hephaestus', 'Run by User', 'Run by Script']) expect(screen.getByText(words)).toBeDefined();
    expect(screen.queryAllByRole('img')).toEqual([]);
  });

  test('an optional step\'s switch says its state, "Off" stands before it while off, and a step that is off has no pencil', () => {
    const presses: string[] = [];
    const { rerender } = render(
      <PipelineRow name="Re-review" kind="agent" switchState={{ isOn: true, onToggle: () => presses.push('toggle') }} onEdit={() => presses.push('edit')} />,
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Re-review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Re-review' }));
    expect([screen.getByRole('switch').getAttribute('aria-checked'), screen.queryByText('Off'), presses]).toEqual(['true', null, ['toggle', 'edit']]);
    rerender(<PipelineRow name="Re-review" kind="agent" isOff switchState={{ isOn: false, onToggle: () => undefined }} onEdit={() => undefined} />);
    expect([screen.getByRole('switch').getAttribute('aria-checked'), screen.getByText('Off').textContent]).toEqual(['false', 'Off']);
    expect(screen.queryByRole('button', { name: 'Edit Re-review' })).toBeNull();
  });

  test('a hook\'s drag handle is named and described as a drag handle, and its ring and lift are marked on the row', () => {
    const { container } = render(
      <PipelineRow name="Staging smoke" kind="script" tag="Never blocks" dragHandle={{ onPointerDown: () => undefined, onKeyDown: () => undefined }} ring="returned" lifted />,
    );
    const handle = screen.getByRole('button', { name: 'Move Staging smoke' });
    expect(handle.getAttribute('aria-roledescription')).toBe('drag handle');
    expect(screen.getByText('Never blocks')).toBeDefined();
    const row = container.firstElementChild;
    expect([row?.getAttribute('data-ring'), row?.hasAttribute('data-lifted')]).toEqual(['returned', true]);
  });

  test('a row with no kind is "Done on main": no words of a kind and no control, and a control handed to it does not compile', () => {
    const controls = {
      switchState: { isOn: true, onToggle: () => undefined },
      onEdit:      () => undefined,
      dragHandle:  { onPointerDown: () => undefined, onKeyDown: () => undefined },
    };
    // @ts-expect-error a row with no kind takes no switch, pencil or drag handle
    render(<PipelineRow name="Done on main" {...controls} />);
    expect([screen.getByText('Done on main').textContent, screen.queryByText(/Run by/), screen.queryAllByRole('button'), screen.queryAllByRole('switch')])
      .toEqual(['Done on main', null, [], []]);
  });
});
