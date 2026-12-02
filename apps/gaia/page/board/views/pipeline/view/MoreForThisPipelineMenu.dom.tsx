/**
 * "More for this pipeline" in a happy-dom document: it reads the versions and lists every earlier one, newest first, each with when it was
 * applied, under "Earlier versions"; an item opens that version; with no earlier version it says so, and a read that fails says why.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { clickSettled } from '../../../testing/FakeControls.ts';
import {
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  recordReadsSettled,
  renderViewMode
} from '../../../testing/PipelineFixture.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

async function openMenu(): Promise<HTMLElement> {
  await recordReadsSettled();
  await clickSettled(screen.getByRole('button', { name: 'More for this pipeline' }));
  return screen.getByRole('dialog', { name: 'More for this pipeline' });
}

describe('More for this pipeline', () => {
  test('lists the earlier versions under their heading, newest first, each over when it was applied', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    const menu = await openMenu();
    const group = within(menu).getByRole('group', { name: 'Earlier versions' });
    expect(within(group).getAllByRole('button').map((item) => item.textContent)).toEqual([
      'Version 2Applied 10 November, 11:40', 'Version 1Applied at setup, 3 November',
    ]);
  });

  test('an item opens that version', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    const menu = await openMenu();
    await clickSettled(within(menu).getByRole('button', { name: 'Version 2' }));
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/version/2');
  });

  test('with no earlier version the menu says so', async () => {
    const onlyOne = fakePipelineRecordClient({
      readingVerdict:       'readable',
      appliedVersionNumber: 1,
      versions:             [{
        versionNumber: 1, appliedAt: '2026-11-03T14:05:00+00:00', application: 'apply-pipeline', appliedThrough: 'api', rolledBackTo: null,
      }],
    });
    await renderViewMode(pipelineBoardStateOf('view-mode'), null, onlyOne);
    const menu = await openMenu();
    expect(within(menu).getByText('No earlier version')).toBeDefined();
    expect(within(menu).queryAllByRole('button')).toEqual([]);
  });

  test('a read Gaia could not answer says so in the menu', async () => {
    const unreachable = { ...fakePipelineRecordClient(), readVersions: () => Promise.resolve({ verdict: 'unreachable' } as const) };
    await renderViewMode(pipelineBoardStateOf('view-mode'), null, unreachable);
    const menu = await openMenu();
    expect(within(menu).getByText('Gaia could not be reached. The versions are read again once it answers.')).toBeDefined();
  });
});
