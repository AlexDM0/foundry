/**
 * The restart's dialog hands the design system's Dialog the model's words and its Hide, and holds the running bar only while the restart is
 * under way, over the steps.
 */
import { describe, expect, test } from 'bun:test';

import { ReactElementTree }        from '../../testing/ReactElementTree.ts';
import { HephaestusRestartDialog } from './HephaestusRestartDialog.tsx';
import { HephaestusRestartModel }  from './HephaestusRestartModel.ts';

const tree = ReactElementTree;

function dialogOf(phase: 'checking' | 'serving') {
  const hidden: string[] = [];
  const unfolded = tree.unfolded(
    <HephaestusRestartDialog content={HephaestusRestartModel.contentOf('Example Agency', phase)} isOpen onHide={() => hidden.push('hidden')} />
  );
  return { dialog: tree.onlyHostElementIn(unfolded, (element) => element.tag === 'Dialog'), unfolded, hidden };
}

describe('the restart\'s dialog', () => {
  test('is the Dialog titled for the restart under the forge\'s name, and Hide asks the view to put it away', () => {
    const { dialog, hidden } = dialogOf('checking');
    expect(dialog.props['title']).toBe('Restarting Hephaestus');
    expect(dialog.props['kicker']).toBe('Example Agency');
    expect(dialog.props['closeLabel']).toBe('Hide; the restart goes on');
    (dialog.props['onDismiss'] as () => void)();
    expect(hidden).toEqual(['hidden']);
  });

  test('runs its bar over the steps while the restart is under way, and drops it once Hephaestus serves', () => {
    const tags = (phase: 'checking' | 'serving') => tree.hostElementsIn(dialogOf(phase).unfolded, (element) => element.tag === 'BusyIndicator' || element.tag === 'Stepper')
      .map((element) => element.tag);
    expect(tags('checking')).toEqual(['BusyIndicator', 'Stepper']);
    expect(tags('serving')).toEqual(['Stepper']);
  });
});
