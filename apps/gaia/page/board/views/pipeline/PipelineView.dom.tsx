/**
 * The Pipeline view in a happy-dom document: the screen the facts and the route pick, the Focus layout with its footers and dialogs (one
 * modal at a time) and the gates' cache marks.
 */
import {
  act,
  cleanup,
  fireEvent,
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

import type { BoardDocument }                                              from '../../../@types/board/BoardDocument.ts';
import type { BoardRoute }                                                 from '../../../shared/BoardRouter.ts';
import { ProfileStreamClient, type ProfileOutputLine }                     from '../../api/ProfileStreamClient.ts';
import { FIXTURE_TRACKER_ID }                                              from '../../testing/BoardStateFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }                from '../../testing/FakeControls.ts';
import { fakeRelayStreams }                                                from '../../testing/FakeRelay.ts';
import { onBoard, renderOnBoard }                                          from '../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, withPipelineFacts } from '../../testing/PipelineFixture.ts';
import { EXAMPLE_TIMESTAMP_SLICES }                                        from '../../testing/TimestampSlicesFixture.ts';
import { PipelineView }                                                    from './PipelineView.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the Pipeline view', () => {
  test('a board with no pipeline shows the setup landing and no banner', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A0')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('region', { name: 'Set up the pipeline' }).getAttribute('data-screen')).toBe('setup-landing');
    expect(document.querySelector('.design-system-banner')).toBeNull();
  });

  test('an unreadable pipeline.json lands on setup with a banner naming the reason', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A0-unreadable')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('status').textContent).toContain('gates[1] has no run line');
  });

  test('a routed setup step shows that step, and a readable pipeline the live flow', () => {
    const { unmount } = renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A1')} route={{ tab: 'pipeline', item: 'setup/research' }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('region', { name: 'Research' }).getAttribute('data-screen')).toBe('setup-step');
    unmount();
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A5')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('region', { name: 'Pipeline' }).getAttribute('data-screen')).toBe('flow');
  });

  test('the smallest pipeline being edited shows its aside and a footer naming the removed steps, Discard and Apply changes', async () => {
    const controls = fakeControls();
    controls.render(onBoard(<PipelineView facts={pipelineBoardStateOf('A7')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />));
    expect(screen.getByRole('heading', { level: 2, name: 'Update your pipeline' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Phase 2: Build' }).getAttribute('data-stage')).toBe('editing');
    expect(screen.getByRole('complementary', { name: 'About this pipeline' })).toBeDefined();
    const footer = screen.getByRole('region', { name: 'Pipeline changes' });
    expect(within(footer).getByText('Review and the merge train re-review removed')).toBeDefined();
    expect(within(footer).getByRole('button', { name: 'Apply changes' })).toBeDefined();
    await clickSettled(within(footer).getByRole('button', { name: 'Discard' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-draft-discard', setupId: 'S2' }]);
  });

  test('a live flow with a review step has the activity aside and the applied footer, and no note and no changes footer', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A5')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Your pipeline' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Phase 2: Build' }).getAttribute('data-stage')).toBe('live');
    expect(screen.getByRole('complementary', { name: 'Activity' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Applied pipeline' })).toBeDefined();
    expect(screen.queryByRole('complementary', { name: 'About this pipeline' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Pipeline changes' })).toBeNull();
  });

  test('the live footer cuts the applied time by the page\'s stamp slices', () => {
    const facts = pipelineBoardStateOf('A5');
    const withSlices = { ...facts, limits: { ...facts.limits, ...EXAMPLE_TIMESTAMP_SLICES } };
    renderOnBoard(<PipelineView facts={withSlices} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(within(screen.getByRole('region', { name: 'Applied pipeline' })).getByText(/^Version 2 · applied .*10:30 by User$/)).toBeDefined();
  });

  test('an advise session opens on the pipeline agent\'s tab, an update on the Changes tab', () => {
    const update = pipelineBoardStateOf('A6');
    const { unmount } = fakeControls().render(onBoard(<PipelineView facts={update} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />));
    const asideTabs = screen.getByRole('tablist', { name: 'Changes and the pipeline agent' });
    expect(within(asideTabs).getByRole('tab', { selected: true }).textContent).toContain('Changes');
    unmount();
    const { setup } = update.pipeline;
    if (setup === null || setup === undefined) throw new Error('A6 has no setup');
    const advise = withPipelineFacts(update, { setup: { ...setup, record: { ...setup.record, mode: 'advise' as const } } });
    fakeControls().render(onBoard(<PipelineView facts={advise} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />));
    const adviseTabs = screen.getByRole('tablist', { name: 'Changes and the pipeline agent' });
    expect(within(adviseTabs).getByRole('tab', { selected: true }).textContent).toBe('Pipeline agent');
  });

  test('the Build phase opens first; a phase tab opens its phase, and Enter on a Gates step opens that phase\'s gates', async () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A5')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    const phases = screen.getByRole('group', { name: 'Pipeline phases' });
    expect(within(phases).getAllByRole('button').map((tab) => [tab.getAttribute('data-phase'), tab.getAttribute('aria-pressed')])).toEqual([
      ['ticket', 'false'], ['build', 'true'], ['review', 'false'], ['merge', 'false'],
    ]);
    expect(screen.getByRole('region', { name: 'Build gates' })).toBeDefined();
    await clickSettled(within(phases).getByRole('button', { name: /^Merge/ }));
    const mergeGatesStep = document.querySelector<HTMLElement>('[data-step-node-id="gates-merge"]');
    if (mergeGatesStep === null) throw new Error('no merge gates step');
    fireEvent.keyDown(mergeGatesStep, { key: 'Enter' });
    expect(screen.getByRole('region', { name: 'Phase 4: Merge' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Merge gates' })).toBeDefined();
  });

  test('a double-click on a step opens its dialog with the step selected, and Esc closes it', () => {
    fakeControls().render(onBoard(<PipelineView facts={pipelineBoardStateOf('A6')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />));
    const builderStep = document.querySelector<HTMLElement>('[data-step-node-id="builder"]');
    const builderCard = builderStep?.querySelector('.design-system-card') ?? null;
    if (builderStep === null || builderCard === null) throw new Error('no Builder step');
    fireEvent.doubleClick(builderStep);
    expect(screen.getByRole('dialog', { name: 'Builder' })).toBeDefined();
    expect(builderCard.hasAttribute('data-selected')).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Builder' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Builder' })).toBeNull();
    expect(builderCard.hasAttribute('data-selected')).toBe(false);
  });

  test('Enter on a gate row opens the Gate dialog of that row: a prepare row its prepare variant, a gate its place in the tab\'s phase', () => {
    fakeControls().render(onBoard(<PipelineView facts={pipelineBoardStateOf('A5')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />));
    const rows = [...document.querySelectorAll<HTMLElement>('.board-pipeline-gate-row[aria-haspopup="dialog"]')];
    const kickerAfterEnterOn = (row: HTMLElement | undefined): string | null => {
      if (row === undefined) throw new Error('no gate row that opens a dialog');
      fireEvent.keyDown(row, { key: 'Enter' });
      const kicker = screen.getByRole('dialog').querySelector('.design-system-dialog-kicker')?.textContent ?? null;
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      return kicker;
    };
    expect([kickerAfterEnterOn(rows[0]), kickerAfterEnterOn(rows[1])]).toEqual(['Prepare step', 'Build gate 1']);
  });
});

/** The view over facts a spec can replace, as the shell's next board event does. */
function renderHost(initial: BoardDocument, route: BoardRoute) {
  const controls = fakeControls();
  let showBoard: (next: BoardDocument) => void = () => undefined;

  function Host() {
    const [shown, setShown] = useState(initial);
    showBoard = setShown;
    return <PipelineView facts={shown} route={route} {...pipelineViewServicesOf()} />;
  }
  controls.render(onBoard(<Host />));
  return { controls, show: (next: BoardDocument) => act(() => showBoard(next)) };
}

function appliedAt(revision: number): BoardDocument {
  const board = pipelineBoardStateOf('A5');
  const { applied } = board.pipeline;
  if (applied.readingVerdict !== 'readable' || applied.application === null) throw new Error('A5 has no applied pipeline');
  return withPipelineFacts(board, { applied: { ...applied, application: { ...applied.application, appliedRevision: revision } } });
}

describe('the gates\' cache marks', () => {
  function pillTextsOf(nodeId: string): string[] {
    const step = document.querySelector<HTMLElement>(`[data-step-node-id="${nodeId}"]`);
    if (step === null) throw new Error(`no step ${nodeId}`);
    return ['typecheck', 'lint', 'unit-tests', 'browser-tests'].flatMap((gateName) => within(step).queryAllByText(new RegExp(`^${gateName}( · .+)?$`)))
      .map((pill) => pill.textContent ?? '');
  }

  test('a Gates step marks a hit and a partial hit, and no miss, no gate that reported nothing and no mark of another phase', async () => {
    const facts = withPipelineFacts(pipelineBoardStateOf('A5'), {
      gateCacheMarks: [
        { gateName: 'typecheck', phase: 'build', cacheReport: 'hit' },
        { gateName: 'lint', phase: 'build', cacheReport: 'partial' },
        { gateName: 'unit-tests', phase: 'build', cacheReport: 'miss' },
        { gateName: 'browser-tests', phase: 'review', cacheReport: 'hit' },
      ],
    });
    renderOnBoard(<PipelineView facts={facts} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);

    expect(pillTextsOf('gates-build')).toEqual(['typecheck · cached', 'lint · partly cached', 'unit-tests']);

    await clickSettled(within(screen.getByRole('group', { name: 'Pipeline phases' })).getByRole('button', { name: /^Merge/ }));
    expect(pillTextsOf('gates-merge')).toEqual(['typecheck', 'unit-tests', 'browser-tests']);
  });

  test('a board that serves no cache marks marks no gate', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A5')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);

    expect(pillTextsOf('gates-build')).toEqual(['typecheck', 'lint', 'unit-tests']);
  });
});

describe('one modal dialog at a time', () => {
  function nextUpdate(): BoardDocument {
    const board = pipelineBoardStateOf('A6b');
    const setup = board.pipeline.setup ?? null;
    if (setup === null) throw new Error('the fixture A6b has no setup');
    return withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, setupId: 'S3' } } });
  }

  function dialogName(dialog: HTMLElement): string | null {
    return document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.textContent ?? null;
  }

  function builderStep(): HTMLElement {
    const step = document.querySelector<HTMLElement>('[data-step-node-id="builder"]');
    if (step === null) throw new Error('no Builder step');
    return step;
  }

  test('an Apply sent in one update does not open again in the next update', async () => {
    const { show } = renderHost(pipelineBoardStateOf('A6b'), { tab: 'pipeline', item: null });
    await clickSettled(within(screen.getByRole('region', { name: 'Pipeline changes' })).getByRole('button', { name: 'Apply 4 changes' }));
    await clickSettled(within(screen.getByRole('dialog', { name: 'Apply 4 changes?' })).getByRole('button', { name: 'Apply 4 changes' }));
    show(appliedAt(3));
    show(nextUpdate());
    expect(screen.getByRole('region', { name: 'Phase 2: Build' }).getAttribute('data-stage')).toBe('editing');
    expect(screen.queryAllByRole('dialog')).toEqual([]);
    fireEvent.doubleClick(builderStep());
    expect(screen.getAllByRole('dialog').map(dialogName)).toEqual(['Builder']);
  });

  test('a step dialog closes the Apply dialog, and Apply closes the step dialog', async () => {
    renderHost(pipelineBoardStateOf('A6b'), { tab: 'pipeline', item: null });
    const footer = screen.getByRole('region', { name: 'Pipeline changes' });
    await clickSettled(within(footer).getByRole('button', { name: 'Apply 4 changes' }));
    fireEvent.doubleClick(builderStep());
    expect(screen.getAllByRole('dialog').map(dialogName)).toEqual(['Builder']);
    await clickSettled(within(footer).getByRole('button', { name: 'Apply 4 changes' }));
    expect(screen.getAllByRole('dialog').map(dialogName)).toEqual(['Apply 4 changes?']);
  });
});

describe('the toast after an Apply', () => {
  async function applyFirstPipeline(resumesBoard: boolean) {
    const host = renderHost(pipelineBoardStateOf('A4'), { tab: 'pipeline', item: 'setup/pipeline' });
    await clickSettled(within(screen.getByRole('region', { name: 'Pipeline design actions' })).getByRole('button', { name: 'Apply pipeline' }));
    const dialog = screen.getByRole('dialog', { name: 'Apply the pipeline?' });
    if (!resumesBoard) fireEvent.click(within(dialog).getByRole('checkbox'));
    await clickSettled(within(dialog).getByRole('button', { name: 'Apply' }));
    return host;
  }

  test('says "Board resumed" when the first Apply resumed the board, once the facts show it applied', async () => {
    const { show } = await applyFirstPipeline(true);
    expect(document.querySelector('.design-system-toast')).toBeNull();
    show(pipelineBoardStateOf('A5'));
    expect(document.querySelector('.design-system-toast')?.textContent).toBe('Pipeline appliedBoard resumed · Version 2 is live.');
  });

  test('says nothing of the board when the Apply left it as it was, and leaves when its bar ran down', async () => {
    const { show } = await applyFirstPipeline(false);
    show(pipelineBoardStateOf('A5'));
    expect(document.querySelector('.design-system-toast')?.textContent).toBe('Pipeline appliedVersion 2 is live.');
    const timer = document.querySelector('.design-system-toast-timer');
    if (timer === null) throw new Error('no toast timer');
    act(() => {
      timer.dispatchEvent(new Event('animationend', { bubbles: true }));
    });
    expect(document.querySelector('.design-system-toast')).toBeNull();
  });

  test('Apply N changes never resumes the board: its toast names the new version only', async () => {
    const { show } = renderHost(pipelineBoardStateOf('A6b'), { tab: 'pipeline', item: null });
    await clickSettled(within(screen.getByRole('region', { name: 'Pipeline changes' })).getByRole('button', { name: 'Apply 4 changes' }));
    await clickSettled(within(screen.getByRole('dialog', { name: 'Apply 4 changes?' })).getByRole('button', { name: 'Apply 4 changes' }));
    show(appliedAt(2));
    expect(document.querySelector('.design-system-toast')).toBeNull();
    show(appliedAt(3));
    expect(document.querySelector('.design-system-toast')?.textContent).toBe('Pipeline appliedVersion 3 is live.');
  });

  test('a live board that no Apply of this view reached shows no toast', () => {
    const { show } = renderHost(pipelineBoardStateOf('A5'), { tab: 'pipeline', item: null });
    show(appliedAt(3));
    expect(document.querySelector('.design-system-toast')).toBeNull();
  });
});

describe('the profile log', () => {
  test('a gate dialog opened from a gates table follows the running profile through the view\'s follower and shows its lines', async () => {
    const followed: string[] = [];
    let deliver: (lines: readonly ProfileOutputLine[]) => void = () => undefined;
    const services = {
      ...pipelineViewServicesOf(),
      followProfileLog: (profileRunId: string, onLines: (lines: readonly ProfileOutputLine[]) => void) => {
        followed.push(profileRunId);
        deliver = onLines;
        return () => undefined;
      },
    };
    fakeControls().render(onBoard(<PipelineView facts={pipelineBoardStateOf('profile-running')} route={{ tab: 'pipeline', item: 'setup/pipeline' }} {...services} />));
    await clickSettled(within(screen.getByRole('group', { name: 'Pipeline phases' })).getByRole('button', { name: /^Merge/ }));
    fireEvent.doubleClick(screen.getByRole('group', { name: /^Open the browser-tests / }));
    expect(followed).toEqual(['P1']);
    act(() => deliver([{ lineNumber: 1, text: 'Running 12 tests' }]));
    const tail = within(screen.getByRole('dialog')).getByRole('list', { name: 'Profile output' });
    expect([...tail.children].map((line) => line.textContent)).toEqual(['Running 12 tests']);
  });
  test('the profile log follows the relay\'s profile stream and, after the stream reopens, goes on from its cursor with no line twice', async () => {
    const relay = fakeRelayStreams();
    const services = {
      ...pipelineViewServicesOf(),
      followProfileLog: (profileRunId: string, onLines: (lines: readonly ProfileOutputLine[]) => void) => (
        ProfileStreamClient.follow(FIXTURE_TRACKER_ID, profileRunId, { onLines }, relay.surroundings).close
      ),
    };
    fakeControls().render(onBoard(<PipelineView facts={pipelineBoardStateOf('profile-running')} route={{ tab: 'pipeline', item: 'setup/pipeline' }} {...services} />));
    await clickSettled(within(screen.getByRole('group', { name: 'Pipeline phases' })).getByRole('button', { name: /^Merge/ }));
    fireEvent.doubleClick(screen.getByRole('group', { name: /^Open the browser-tests / }));
    const profileLineOf = (text: string): unknown => ({ boardVersion: 5, kind: 'line', line: { text } });
    act(() => {
      relay.sources[0]?.fire('line', profileLineOf('Running 12 tests'), '1');
      relay.sources[0]?.fire('line', profileLineOf('6 passed'), '2');
      relay.sources[0]?.giveUp();
      relay.fireWaits();
      relay.sources[1]?.fire('line', profileLineOf('6 passed'), '2');
      relay.sources[1]?.fire('line', profileLineOf('12 passed'), '3');
    });
    expect(relay.sources.map(({ path }) => path.slice(path.indexOf('/profiles/')))).toEqual(['/profiles/P1/stream', '/profiles/P1/stream?after=2']);
    const tail = within(screen.getByRole('dialog')).getByRole('list', { name: 'Profile output' });
    expect([...tail.children].map((line) => line.textContent)).toEqual(['Running 12 tests', '6 passed', '12 passed']);
  });
});
