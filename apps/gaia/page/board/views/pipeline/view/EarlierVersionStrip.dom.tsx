/**
 * An earlier version in a happy-dom document: it opens read only as the whole pipeline under its neutral strip, with the footer holding only
 * the menu; "Back to the current version" leads to the applied one; "Roll back to this version" asks in place, the danger strip warning
 * that a draft's changes go, and "Roll back" applies the version as the next one, then opens view mode; Cancel returns to the strip.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { clickSettled, SENT_COMMAND_VERSION } from '../../../testing/FakeControls.ts';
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

describe('an earlier version', () => {
  test('opens read only under its strip, with that version\'s pipeline, and a footer with only the menu', async () => {
    const { client } = await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'), 'version/2');
    expect(client.readVersionNumbers).toEqual([2]);
    const strip = screen.getByRole('status');
    expect(within(strip).getByText('Version 2, applied 10 November. Read only.')).toBeDefined();
    expect(within(strip).getByRole('link', { name: 'Back to the current version' }).getAttribute('href')).toBe('#forge/example-tracker/pipeline');
    const airlock = await screen.findByRole('button', { name: 'Details of Airlock merge' });
    await clickSettled(airlock);
    const details = screen.getByRole('region', { name: 'Details of Airlock merge' });
    expect([...details.querySelectorAll('code')].map((chip) => chip.textContent)).toEqual(['typecheck', 'test']);
    const footer = screen.getByRole('region', { name: 'An earlier version' });
    expect(within(footer).getAllByRole('button').map((button) => button.textContent)).toEqual(['More for this pipeline']);
    expect(screen.queryByText(/^Version 3 · applied/)).toBeNull();
  });

  test('while it is read the strip says so, and a version with no file says the forge\'s reason with no rollback', async () => {
    let answerRead = (): void => undefined;
    const client = fakePipelineRecordClient();
    const heldClient = {
      ...client,
      readVersion: (versionNumber: number) => new Promise<Awaited<ReturnType<typeof client.readVersion>>>((resolve) => {
        answerRead = () => resolve(client.readVersion(versionNumber));
      }),
    };
    await renderViewMode(pipelineBoardStateOf('view-mode'), 'version/9', heldClient);
    expect(screen.getByRole('status').textContent).toContain('Reading version 9…');
    answerRead();
    await recordReadsSettled();
    expect(screen.getByRole('status').textContent).toContain('There is no pipeline version 9: the versions are 1, 2, 3. Nothing was written.');
    expect(screen.queryByRole('button', { name: 'Roll back to this version' })).toBeNull();
  });

  test('a version whose file cannot be read says its reason with no rollback', async () => {
    const client = fakePipelineRecordClient();
    const malformedClient = {
      ...client,
      readVersion: () => Promise.resolve({ verdict: 'read', reading: { readingVerdict: 'malformed', reason: 'versions/2.json: gates[1] has no command' } } as const),
    };
    await renderViewMode(pipelineBoardStateOf('view-mode'), 'version/2', malformedClient);
    expect(screen.getByRole('status').textContent).toContain('versions/2.json: gates[1] has no command');
    expect(screen.queryByRole('button', { name: 'Roll back to this version' })).toBeNull();
  });

  test('the applied version\'s own number is view mode as it is', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'), 'version/3');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('region', { name: 'The applied version' })).toBeDefined();
  });
});

describe('rolling back', () => {
  test('with a draft, asks in the danger strip naming the version it becomes and the changes it discards', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'), 'version/2');
    await clickSettled(screen.getByRole('button', { name: 'Roll back to this version' }));
    const question = screen.getByRole('alertdialog', { name: 'Roll back to version 2? It is applied as version 4.' });
    expect(question.getAttribute('data-tone')).toBe('danger');
    expect(within(question).getByText('The 4 changes of your draft are discarded.')).toBeDefined();
    expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Cancel' }));
    expect(within(question).getByRole('button', { name: 'Roll back' }).hasAttribute('data-danger')).toBe(true);
  });

  test('Roll back applies the version as the next one, discarding the draft it warned of, and opens view mode', async () => {
    const { controls } = await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'), 'version/2');
    await clickSettled(screen.getByRole('button', { name: 'Roll back to this version' }));
    await clickSettled(screen.getByRole('button', { name: 'Roll back' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: true,
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('without a draft the question stays neutral, Roll back is the primary, and no draft is discarded', async () => {
    const { controls } = await renderViewMode(pipelineBoardStateOf('view-mode'), 'version/1');
    await clickSettled(screen.getByRole('button', { name: 'Roll back to this version' }));
    const question = screen.getByRole('alertdialog', { name: 'Roll back to version 1? It is applied as version 4.' });
    expect(question.getAttribute('data-tone')).toBe('neutral');
    expect(question.textContent).not.toContain('discarded');
    expect(within(question).getByRole('button', { name: 'Roll back' }).hasAttribute('data-primary')).toBe(true);
    await clickSettled(within(question).getByRole('button', { name: 'Roll back' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-rollback', versionNumber: 1, discardsDraft: false,
    }]);
  });

  test('Cancel returns to the strip and sends nothing', async () => {
    const { controls } = await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'), 'version/2');
    await clickSettled(screen.getByRole('button', { name: 'Roll back to this version' }));
    await clickSettled(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Roll back to this version' })).toBeDefined();
    expect(controls.sent).toEqual([]);
  });

  test('a refused rollback shows the forge\'s sentence beside Roll back and stays on the version', async () => {
    const { controls } = await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'), 'version/2');
    controls.answerNextWith({ verdict: 'refused', refusal: 'The pipeline has a draft with 4 changes.' });
    await clickSettled(screen.getByRole('button', { name: 'Roll back to this version' }));
    await clickSettled(screen.getByRole('button', { name: 'Roll back' }));
    expect(screen.getByRole('alertdialog').textContent).toContain('The pipeline has a draft with 4 changes.');
    expect(window.location.hash).toBe('');
  });
});
