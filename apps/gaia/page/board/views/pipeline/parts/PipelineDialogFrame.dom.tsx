/**
 * The dialog frame, in a happy-dom document. What matters: a dialog named by its title and described by its subtitle; Close and Cancel
 * dismiss it; the remove action and the primary call theirs; a disabled primary gives its reason, which describes it, and calls nothing.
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

import { PipelineDialogFrame } from './PipelineDialogFrame.tsx';

afterEach(cleanup);

describe('the dialog frame', () => {
  test('a dialog named by its title; Close and Cancel dismiss it; remove and the primary call theirs', () => {
    const presses: string[] = [];
    render(
      <PipelineDialogFrame
        title="Edit hook"
        subtitle="Runs after the build, before review"
        isOpen
        onDismiss={() => presses.push('dismiss')}
        removeAction={{ label: 'Remove hook', onPress: () => presses.push('remove') }}
        primary={{ label: 'Save', onPress: () => presses.push('save') }}
      >
        <p>Example field</p>
      </PipelineDialogFrame>,
    );
    expect(screen.getByRole('dialog', { name: 'Edit hook' }).textContent).toContain('Runs after the build, before review');
    for (const name of ['Close', 'Cancel', 'Remove hook', 'Save']) fireEvent.click(screen.getByRole('button', { name }));
    expect(presses).toEqual(['dismiss', 'dismiss', 'remove', 'save']);
  });

  test('a disabled primary gives its reason, is described by it and calls nothing', () => {
    const presses: string[] = [];
    render(
      <PipelineDialogFrame
        title="Add a hook"
        subtitle="Runs after the plan"
        isOpen
        onDismiss={() => undefined}
        primary={{ label: 'Add hook', onPress: () => presses.push('add'), disabledReason: 'Give it a name' }}
      >
        <p>Example field</p>
      </PipelineDialogFrame>,
    );
    const primary = screen.getByRole('button', { name: 'Add hook' }) as HTMLButtonElement;
    expect([primary.disabled, document.getElementById(primary.getAttribute('aria-describedby') ?? '')?.textContent]).toEqual([true, 'Give it a name']);
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    fireEvent.click(primary);
    expect(presses).toEqual([]);
  });
});
