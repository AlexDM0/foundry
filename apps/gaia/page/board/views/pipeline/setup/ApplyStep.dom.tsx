/**
 * The setup's Apply step in the setup's frame, in a happy-dom document: its facts open with one file and with three, "Change" of Stored in
 * opening the storage dialog over the step, the primary reading "Applying" with "Back" and "Change" disabled while a pipeline is applied,
 * and each refusal above the footer with forge's sentence and "Apply pipeline" enabled again.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';
import { createElement } from 'react';

import type { BoardApplyStateDocument, BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }         from '../../../testing/FakeControls.ts';
import { onBoard }                                                  from '../../../testing/OnBoard.ts';
import {
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineViewServicesOf,
  recordReadsSettled
} from '../../../testing/PipelineFixture.ts';
import { ARTIFACT_STORAGES_FIXTURE }     from '../../../testing/TicketArtifactsFixture.ts';
import { TimeUtil }                      from '../../../utils/TimeUtil.ts';
import { PipelineRecordReaderContext }   from '../PipelineRecordReading.ts';
import { ArtifactStoragesReaderContext } from '../storage/StorageReading.ts';
import { ApplyStep }                     from './ApplyStep.tsx';

afterEach(cleanup);

const SETUP = pipelineBoardStateOf('A2').pipeline.setup as BoardPipelineSetupDocument;

const THREE_FILES = ['forge/constitution.md', 'forge/agents/builder.md', 'forge/agents/reviewer.md'];

function setupAtApply(changes: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  return {
    ...SETUP,
    record: {
      ...SETUP.record, currentStep: 'apply', shownStep: 'apply', questions: []
    },
    continueHold: null,
    apply:        { committedPaths: THREE_FILES, storageAdapterId: 'files', versionNumber: 1 },
    ...changes,
  };
}

function applyStateOf(state: BoardApplyStateDocument['state'], reason: BoardApplyStateDocument['reason'] = null): BoardApplyStateDocument {
  return {
    draftRevision: 7, resumesBoard: true, state, reason, blockingFiles: [], ticketIdHoldingMain: null,
  };
}

async function renderApplyStep(setup: BoardPipelineSetupDocument) {
  const controls = fakeControls();
  const storagesReader = () => ({ readStorages: () => Promise.resolve({ verdict: 'read' as const, reading: ARTIFACT_STORAGES_FIXTURE }) });
  const client = fakePipelineRecordClient({ readingVerdict: 'absent' });
  const frame = { agentDisplayName: 'Example Agent', clock: pipelineViewServicesOf().clock, timestampSlices: TimeUtil.timestampSlicesOf(pipelineBoardStateOf('A2')) };
  const step = createElement(ApplyStep, { setup, frame, ticketCount: 0 });
  controls.render(onBoard(createElement(PipelineRecordReaderContext, { value: () => client }, createElement(ArtifactStoragesReaderContext, { value: storagesReader }, step))));
  await recordReadsSettled();
  return controls;
}

function factOf(label: string): string {
  const term = screen.getByText(label, { selector: 'dt' });
  return term.nextElementSibling?.textContent ?? '';
}

function footer(): HTMLElement {
  return screen.getByRole('region', { name: 'Setup actions' });
}

describe('the Apply step', () => {
  test('asks "Apply this pipeline?" with its facts open: three files as one commit, version 1, where tickets are kept and in which storage', async () => {
    await renderApplyStep(setupAtApply());
    expect(screen.getByRole('heading', { level: 2, name: 'Apply this pipeline?' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'About applying' })).toBeDefined();
    expect(factOf('Commits')).toBe(`3 files, as one commit to main${THREE_FILES.join('')}`);
    expect(factOf('Pipeline')).toBe('Becomes version 1');
    expect(factOf('Tickets')).toBe('On this machine, in .forge/tickets/');
    expect(factOf('Stored in')).toContain('Files');
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
  });

  test('counts one file as one', async () => {
    await renderApplyStep(setupAtApply({ apply: { committedPaths: ['forge/constitution.md'], storageAdapterId: 'files', versionNumber: 1 } }));
    expect(factOf('Commits')).toBe('1 file, as one commit to mainforge/constitution.md');
  });

  test('"Change" of Stored in opens the storage dialog over the step, and its Save puts the storage in the setup\'s draft', async () => {
    const controls = await renderApplyStep(setupAtApply());
    await clickSettled(screen.getByRole('button', { name: 'Change where artifacts are stored' }));
    const dialog = screen.getByRole('dialog', { name: 'Where tickets\' artifacts are stored' });
    await clickSettled(within(dialog).getByRole('radio', { name: /Team database/u }));
    await clickSettled(within(dialog).getByRole('button', { name: 'Save' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: 7, edits: [{ kind: 'set-ticket-artifact-storage', adapterId: 'team-database' }],
    }]);
  });

  test('"Back" opens the Pipeline step, and a refused "Back" says forge\'s sentence', async () => {
    const controls = await renderApplyStep(setupAtApply());
    controls.answerNextWith({ verdict: 'refused', refusal: 'The setup has ended.' });
    await clickSettled(within(footer()).getByRole('button', { name: 'Back' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'open',
    }]);
    expect(within(footer()).getByText('The setup has ended.')).toBeDefined();
  });

  test('"Apply pipeline" sends the setup\'s Apply at its draft revision', async () => {
    const controls = await renderApplyStep(setupAtApply());
    await clickSettled(within(footer()).getByRole('button', { name: 'Apply pipeline' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-apply', setupId: 'S1', draftRevision: 7, resumesBoard: true,
    }]);
  });
});

describe('applying', () => {
  test('mutes the primary, busy and reading "Applying", and disables "Back" and "Change"', async () => {
    await renderApplyStep(setupAtApply({ applyState: applyStateOf('committing') }));
    const applying = within(footer()).getByRole('button', { name: /Applying/u });
    expect([applying.getAttribute('aria-busy'), applying.getAttribute('aria-disabled')]).toEqual(['true', 'true']);
    expect((within(footer()).getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Change where artifacts are stored' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(footer()).queryByRole('button', { name: 'Apply pipeline' })).toBeNull();
  });

  test('a commit the main checkout holds keeps applying and says why', async () => {
    await renderApplyStep(setupAtApply({ applyState: applyStateOf('held', 'not-on-target-branch') }));
    expect(screen.getByText('The main checkout is not on the main branch.')).toBeDefined();
    expect(within(footer()).getByRole('button', { name: /Applying/u })).toBeDefined();
  });
});

describe('a refused Apply', () => {
  test('stands above the footer with forge\'s own sentence, the step as it was and "Apply pipeline" enabled again', async () => {
    const controls = await renderApplyStep(setupAtApply());
    const refusal = 'Pipeline setup S1 was not applied: forge/constitution.md already exists on the main line, and forge did not write it. '
      + 'Move or remove it on the main line, then apply again. Nothing was written.';
    controls.answerNextWith({ verdict: 'refused', refusal });
    await clickSettled(within(footer()).getByRole('button', { name: 'Apply pipeline' }));
    expect(screen.getByRole('alert').textContent).toBe(refusal);
    expect((within(footer()).getByRole('button', { name: 'Apply pipeline' }) as HTMLButtonElement).disabled).toBe(false);
    expect(factOf('Pipeline')).toBe('Becomes version 1');
  });

  test('a commit forge refused reads its reason after "Not applied"', async () => {
    await renderApplyStep(setupAtApply({ applyState: applyStateOf('refused', 'git-failed') }));
    expect(screen.getByRole('alert').textContent).toBe('Not applied: Git failed to commit or land the constitution.');
    expect((within(footer()).getByRole('button', { name: 'Apply pipeline' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
