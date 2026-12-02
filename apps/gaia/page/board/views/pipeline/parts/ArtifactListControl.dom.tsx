/**
 * The list control, in a happy-dom document. What matters: a group named by its label, each entry with who delivers it and its remove
 * button; the menu's first group offers the earlier files, one already added disabled and one in the other list marked to move here; the
 * later files are held back by their group, described by its heading; with nothing earlier the first group shows its one line.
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

import { ArtifactListControl, type ArtifactListControlProps } from './ArtifactListControl.tsx';

afterEach(cleanup);

function renderedControl(events: string[], overrides: Partial<ArtifactListControlProps> = {}): void {
  render(
    <ArtifactListControl
      label="You must sign off"
      entries={[{ fileName: 'plan.md', deliveredBy: 'Plan', signOffNote: ' · at least one' }]}
      onRemove={(fileName) => events.push(`remove ${fileName}`)}
      menuLabel="Choose an artifact"
      before={[
        { fileName: 'plan.md', source: 'Plan', state: 'added' },
        { fileName: 'spec.md', source: 'Spec', state: 'add' },
        { fileName: 'notes.md', source: 'Notes', state: { movesFrom: 'You also see' } },
      ]}
      after={[{ fileName: 'architecture-report.md', source: 'Architecture check' }]}
      onPick={(fileName) => events.push(`pick ${fileName}`)}
      emptyLine="Nothing earlier left to add"
      {...overrides}
    />,
  );
}

describe('the list control', () => {
  test('each entry says who delivers it and is removed by its own button', () => {
    const events: string[] = [];
    renderedControl(events);
    const group = screen.getByRole('group', { name: 'You must sign off' });
    expect(within(group).getByText('Delivered by Plan · at least one')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Remove plan.md' }));
    expect(events).toEqual(['remove plan.md']);
  });

  test('the menu offers earlier files, disables one already added, moves one from the other list, and holds the later ones back', () => {
    const events: string[] = [];
    renderedControl(events);
    fireEvent.click(screen.getByRole('button', { name: 'Choose an artifact' }));
    const earlier = screen.getByRole('group', { name: 'Delivered before this step' });
    expect((within(earlier).getByRole('button', { name: 'plan.md Added' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(earlier).getByRole('button', { name: 'notes.md In You also see' }).textContent).toContain('Moves it here');
    const later = screen.getByRole('group', { name: 'Delivered after this step' });
    const held = within(later).getByRole('button', { name: 'architecture-report.md Architecture check' });
    expect([held.getAttribute('aria-disabled'), document.getElementById(held.getAttribute('aria-describedby') ?? '')?.textContent])
      .toEqual(['true', 'Delivered after this step']);
    fireEvent.click(held);
    fireEvent.click(within(earlier).getByRole('button', { name: 'spec.md Spec' }));
    expect(events).toEqual(['pick spec.md']);
  });

  test('with nothing earlier the first group shows its one line, and no later group shows when nothing comes after', () => {
    renderedControl([], { before: [], after: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Choose an artifact' }));
    expect(within(screen.getByRole('group', { name: 'Delivered before this step' })).getByText('Nothing earlier left to add')).toBeDefined();
    expect(screen.queryByRole('group', { name: 'Delivered after this step' })).toBeNull();
  });
});
