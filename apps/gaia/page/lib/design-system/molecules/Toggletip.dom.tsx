/**
 * The toggletip, in a happy-dom document. What matters: the "?" is a button named by its label that says it opens a dialog and whether
 * it is open; a press opens the explanation as a dialog of that name and a second press closes it; Esc closes it and hands the focus back
 * to the button; a press outside closes it.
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

import { Toggletip } from './Toggletip.tsx';

afterEach(() => {
  cleanup();
});

function renderedToggletip(): HTMLElement {
  render(
    <div>
      <p>Outside</p>
      <Toggletip label="About example names">An example name is lower case.</Toggletip>
    </div>,
  );
  return screen.getByRole('button', { name: 'About example names' });
}

describe('the toggletip', () => {
  test('the button names its dialog and whether it is open; a press opens the explanation and a second closes it', () => {
    const button = renderedToggletip();
    expect([button.getAttribute('aria-haspopup'), button.getAttribute('aria-expanded'), screen.queryByRole('dialog')]).toEqual(['dialog', 'false', null]);
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'About example names' }).textContent).toBe('An example name is lower case.');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  test('Esc closes it and hands the focus back to the button', () => {
    const button = renderedToggletip();
    fireEvent.click(button);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  test('a press outside closes it', () => {
    const button = renderedToggletip();
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByText('Outside'));
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});
