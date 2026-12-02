/**
 * The phase area, in a happy-dom document. What matters: it is a region named by the phase, its phase on `data-phase`, the name a heading
 * at the level the caller picks, its head end and its rows inside it.
 */
import { cleanup, render, screen } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { PhaseArea } from './PhaseArea.tsx';

afterEach(cleanup);

describe('the phase area', () => {
  test('a region named by its phase, marked with it, its name a heading, its head end and rows inside', () => {
    render(
      <PhaseArea phase="review" name="Review" nameElement="h3" headEnd={<button type="button">Example switch</button>}>
        <p>Example row</p>
      </PhaseArea>,
    );
    const area = screen.getByRole('region', { name: 'Review' });
    expect(area.getAttribute('data-phase')).toBe('review');
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Review');
    expect([area.contains(screen.getByRole('button', { name: 'Example switch' })), area.contains(screen.getByText('Example row'))]).toEqual([true, true]);
  });
});
