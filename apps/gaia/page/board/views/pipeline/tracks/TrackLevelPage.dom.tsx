/**
 * A proto-track's pipeline level against fake controls: the level switch leads the board's page and the track's, the phase tables mark
 * each gate against the board's, the strip says the merge to main runs the board's merge gates, Edit gates opens an update at the track,
 * a live board's agent panel asks about the track, and the gate dialog's edits go inside the track.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { clickSettled, fakeControls, SENT_COMMAND_VERSION }                      from '../../../testing/FakeControls.ts';
import { onBoard, renderOnBoard }                                                from '../../../testing/OnBoard.ts';
import { PROTO_TRACK_FIXTURE_KEY, pipelineBoardStateOf, pipelineViewServicesOf } from '../../../testing/PipelineFixture.ts';
import { PipelineView }                                                          from '../PipelineView.tsx';

const TRACK_ROUTE = { tab: 'pipeline', item: `track/${PROTO_TRACK_FIXTURE_KEY}` } as const;

afterEach(cleanup);

function levelLinks(): string[] {
  const links = within(screen.getByRole('navigation', { name: 'Pipeline level' })).getAllByRole('link');
  return links.map((link) => `${link.textContent ?? ''}${link.getAttribute('aria-current') === 'page' ? ' (current)' : ''}`);
}

describe('the level switch', () => {
  test('leads the board\'s page beside a proto-track, the board current', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('proto-track-live')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(levelLinks()).toEqual(['Board (current)', 'Example search trackProto']);
  });

  test('is absent on a board with no proto-track', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('A5')} route={{ tab: 'pipeline', item: null }} {...pipelineViewServicesOf()} />);
    expect(screen.queryByRole('navigation', { name: 'Pipeline level' })).toBeNull();
  });
});

describe('a proto-track\'s level', () => {
  test('marks each gate against the board\'s and says the merge to main runs the board\'s merge gates', () => {
    renderOnBoard(<PipelineView facts={pipelineBoardStateOf('proto-track-live')} route={TRACK_ROUTE} {...pipelineViewServicesOf()} />);
    expect(levelLinks()).toEqual(['Board', 'Example search trackProto (current)']);
    expect(screen.getByRole('note').textContent).toBe('The merge to main runs the board\'s merge gates.');
    const merge = [...document.querySelectorAll<HTMLElement>('.board-pipeline-track-table')].at(-1);
    expect([...merge?.querySelectorAll('tr') ?? []].map((row) => row.dataset['mark'])).toEqual([
      'changed-from-the-board', 'same-as-the-board', 'only-on-this-track', 'off-on-this-track',
    ]);
  });

  test('Edit gates opens an update at the track', async () => {
    const controls = fakeControls();
    controls.render(onBoard(<PipelineView facts={pipelineBoardStateOf('proto-track-live')} route={TRACK_ROUTE} {...pipelineViewServicesOf()} />));
    await clickSettled(screen.getByRole('button', { name: 'Edit gates' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-update-start', entity: null, track: PROTO_TRACK_FIXTURE_KEY
    }]);
  });

  test('on a live board the pipeline agent panel stands beside it, and its Ask sends the advise scoped to the track', async () => {
    const controls = fakeControls();
    controls.render(onBoard(<PipelineView facts={pipelineBoardStateOf('proto-track-live')} route={TRACK_ROUTE} {...pipelineViewServicesOf()} />));
    await clickSettled(screen.getByRole('button', { name: `Ask the pipeline agent about the ${PROTO_TRACK_FIXTURE_KEY} level` }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-agent-advise', entity: null, track: PROTO_TRACK_FIXTURE_KEY
    }]);
  });

  test('a drafted gate is marked so, and Turn off on this track sends a phase order inside the track', async () => {
    const controls = fakeControls();
    controls.render(onBoard(<PipelineView facts={pipelineBoardStateOf('proto-track-editing')} route={TRACK_ROUTE} {...pipelineViewServicesOf()} />));
    const [build] = document.querySelectorAll<HTMLElement>('.board-pipeline-track-table');
    expect([...build?.querySelectorAll('tr') ?? []].map((row) => row.dataset['mark'])).toEqual(['changed-from-the-board', 'same-as-the-board', 'drafted']);
    await clickSettled(within(build ?? document.body).getByRole('button', { name: 'unit-tests' }));
    await clickSettled(screen.getByRole('button', { name: 'Turn off on this track' }));
    expect(controls.sent).toEqual([expect.objectContaining({
      kind:  'pipeline-draft-edit',
      edits: [{ target: 'within-track', epicKey: PROTO_TRACK_FIXTURE_KEY, edit: { target: 'phase-order', phase: 'build', names: ['typecheck'] } }],
    })]);
  });
});
