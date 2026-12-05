/**
 * The setup's Pipeline step in a happy-dom document: edit mode over the setup's draft with the title, the tag "Proposed" and no version
 * tag, a footer of "Back", "Draft saved", the hold and "Continue to apply" with none of edit mode's own buttons, a ring on a row a question
 * is about, a side panel in the agent's place that leads back to it, and the Gates panel reading the setup draft's gates by their id.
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
import { createElement } from 'react';

import type { BoardDocument }                                          from '../../../../@types/board/BoardDocument.ts';
import type { BoardPipelineSetupDocument, BoardSetupQuestionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineDraftReadingDocument }                      from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardClockContext }                                           from '../../../shared/BoardClock.ts';
import { fakeBoardArtifactsClient }                                    from '../../../testing/BoardArtifactsFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }            from '../../../testing/FakeControls.ts';
import { onBoard }                                                     from '../../../testing/OnBoard.ts';
import {
  exampleRecordDefinition,
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineViewServicesOf,
  recordReadsSettled,
  withPipelineFacts
} from '../../../testing/PipelineFixture.ts';
import { ARTIFACT_STORAGES_FIXTURE }                    from '../../../testing/TicketArtifactsFixture.ts';
import { PipelineRecordReaderContext }                  from '../PipelineRecordReading.ts';
import { BoardArtifactsReaderContext }                  from '../panels/board-artifacts/BoardArtifactsReading.ts';
import { ArtifactStoragesReaderContext }                from '../storage/StorageReading.ts';
import { PipelineStep, type PipelineAgentPanelTargets } from './PipelineStep.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const SETUP_DRAFT_REVISION = 7;

const DEFINITION = exampleRecordDefinition();

function question(questionId: string, subject: BoardSetupQuestionDocument['subject']): BoardSetupQuestionDocument {
  return {
    questionId,
    step:        'pipeline',
    subject,
    question:    'Should it run here?',
    context:     '',
    options:     [{ letter: 'a', text: 'Yes' }, { letter: 'b', text: 'No' }],
    recommended: ['a'],
    multiple:    false,
    answer:      null,
  };
}

const OPEN_QUESTIONS = [question('Q4', { kind: 'node', reference: 'hook-2' }), question('Q5', { kind: 'gate', reference: 'gate-4' })];

/** A board at its setup's Pipeline step, the setup's draft the one draft, with the hold and questions given. */
function boardAtThePipelineStep(changes: Partial<BoardPipelineSetupDocument> = {}, questions: readonly BoardSetupQuestionDocument[] = OPEN_QUESTIONS): BoardDocument {
  const board = pipelineBoardStateOf('A2');
  const setup = board.pipeline.setup as BoardPipelineSetupDocument;
  return withPipelineFacts(board, {
    record: {
      ...board.pipeline.record,
      draft: {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'setup', baseVersionNumber: null, revision: SETUP_DRAFT_REVISION, changeCount: 3, differs: true,
        },
      },
      gateStatistics: {
        runsCountedAtMost: 30,
        gates:             DEFINITION.gates.map(({ gateId }) => ({
          gateId, source: gateId === 'gate-1' ? 'benchmark' : 'none', typicalMilliseconds: gateId === 'gate-1' ? 9_000 : null, redCount: 0, runsCounted: 0,
        })),
      },
    },
    setup: {
      ...setup, record: { ...setup.record, questions, draftRevision: SETUP_DRAFT_REVISION }, continueHold: { kind: 'questions-open', count: questions.length }, ...changes,
    },
  });
}

const SETUP_DRAFT_READING: BoardPipelineDraftReadingDocument = {
  readingVerdict: 'readable',
  draft:          {
    purpose:           'setup',
    baseVersionNumber: null,
    revision:          SETUP_DRAFT_REVISION,
    changeCount:       3,
    differs:           true,
    definition:        DEFINITION,
    changes:           [],
    artifactChanges:   [],
    leftDialogs:       [],
    updateRequest:     null,
    artifactAgent:     null,
  },
};

/** The step on `board`, the agent's panel a stand-in that shows a question's subject and says which question it brings into view. */
async function renderPipelineStep(board: BoardDocument) {
  const controls = fakeControls();
  const setup = board.pipeline.setup as BoardPipelineSetupDocument;
  const agentPanel = (targets: PipelineAgentPanelTargets) => createElement(
    'aside',
    { 'aria-label': 'Pipeline agent' },
    createElement('p', null, `Brought into view: ${targets.focusedQuestionId ?? 'none'}`),
    createElement('button', { type: 'button', onClick: () => targets.showSubject({ kind: 'node', reference: 'hook-2' }) }, 'About Architecture check'),
    createElement('button', { type: 'button', onClick: () => targets.showSubject({ kind: 'gate', reference: 'gate-4' }) }, 'About e2e'),
  );
  const { clock, followTranscript } = pipelineViewServicesOf();
  const step = createElement(PipelineStep, {
    facts: board, setup, followTranscript, clock, pipelineReturn: null, agentPanel,
  });
  const storagesReader = () => ({ readStorages: () => Promise.resolve({ verdict: 'read' as const, reading: ARTIFACT_STORAGES_FIXTURE }) });
  const client = fakePipelineRecordClient(undefined, SETUP_DRAFT_READING);
  const withReaders = createElement(
    PipelineRecordReaderContext,
    { value: () => client },
    createElement(BoardArtifactsReaderContext, { value: () => fakeBoardArtifactsClient() }, createElement(ArtifactStoragesReaderContext, { value: storagesReader }, step)),
  );
  controls.render(onBoard(createElement(BoardClockContext, { value: clock }, withReaders)));
  await recordReadsSettled();
  return controls;
}

function footer(): HTMLElement {
  return screen.getByRole('region', { name: 'The setup\'s step' });
}

describe('the Pipeline step', () => {
  test('is edit mode over the setup\'s draft, titled as a question with the tag "Proposed" and no version tag', async () => {
    await renderPipelineStep(boardAtThePipelineStep());
    expect(screen.getByRole('heading', { level: 2, name: 'Is this how every ticket should travel?' })).toBeDefined();
    expect(screen.getByText('Proposed')).toBeDefined();
    expect(screen.queryByText(/^Draft · from version/u)).toBeNull();
    expect(screen.getByRole('button', { name: 'About the pipeline' })).toBeDefined();
    expect(['Artifacts', 'Board artifacts', 'Gates'].map((name) => screen.getByRole('button', { name }).getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false']);
    expect(screen.getByRole('button', { name: 'Edit Architecture check' })).toBeDefined();
  });

  test('its footer holds "Back", "Draft saved", the hold and "Continue to apply", and none of edit mode\'s own buttons', async () => {
    await renderPipelineStep(boardAtThePipelineStep());
    expect(within(footer()).getByRole('button', { name: 'Back' })).toBeDefined();
    expect(within(footer()).getByText('Draft saved')).toBeDefined();
    expect(within(footer()).getByText('Answer 2 questions to continue')).toBeDefined();
    expect((within(footer()).getByRole('button', { name: 'Continue to apply' }) as HTMLButtonElement).disabled).toBe(true);
    for (const name of ['Update pipeline', 'Discard changes', 'More for this pipeline']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  test('"Continue to apply" is enabled once nothing holds it back, and sends the step\'s Continue; "Back" opens Constitution', async () => {
    const controls = await renderPipelineStep(boardAtThePipelineStep({ continueHold: null }, []));
    const proceed = within(footer()).getByRole('button', { name: 'Continue to apply' }) as HTMLButtonElement;
    expect(proceed.disabled).toBe(false);
    await clickSettled(proceed);
    await clickSettled(within(footer()).getByRole('button', { name: 'Back' }));
    expect(controls.sent).toEqual([
      {
        ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'continue',
      },
      {
        ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'constitution', move: 'open',
      },
    ]);
  });

  test('a change refused where no dialog draws it says forge\'s sentence in the footer', async () => {
    const controls = await renderPipelineStep(boardAtThePipelineStep());
    controls.answerNextWith({ verdict: 'refused', refusal: 'The draft moved on to revision 8.' });
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(within(footer()).getByText('Not changed: The draft moved on to revision 8.')).toBeDefined();
  });

  test('offers no side panel while the agent has not proposed a pipeline yet', async () => {
    const board = boardAtThePipelineStep({ continueHold: { kind: 'agent-proposing' } }, []);
    await renderPipelineStep(withPipelineFacts(board, { record: { ...board.pipeline.record, draft: { readingVerdict: 'absent' } } }));
    expect(screen.getByText('The agent is still proposing', { selector: 'p' })).toBeDefined();
    for (const name of ['Artifacts', 'Board artifacts', 'Gates']) expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true);
  });

  test('says the agent is still proposing while it is', async () => {
    await renderPipelineStep(boardAtThePipelineStep({ continueHold: { kind: 'agent-proposing' } }, []));
    expect(within(footer()).getByText('The agent is still proposing')).toBeDefined();
  });

  test('a row an open question is about carries the ring, and the question\'s subject shows that row with its Details open', async () => {
    await renderPipelineStep(boardAtThePipelineStep());
    const ringed = [...document.querySelectorAll('.board-pipeline-row[data-ring]')].map((row) => row.querySelector('.board-pipeline-row-name')?.textContent);
    expect(ringed).toEqual(['Architecture check']);
    await clickSettled(screen.getByRole('button', { name: 'About Architecture check' }));
    expect(screen.getByRole('button', { name: 'Details of Architecture check' }).getAttribute('aria-expanded')).toBe('true');
  });

  test('a change in the draft is one edit at the setup draft\'s revision', async () => {
    const controls = await renderPipelineStep(boardAtThePipelineStep());
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: SETUP_DRAFT_REVISION, edits: [{ kind: 'set-review-phase', enabled: false }],
    }]);
  });
});

describe('a side panel in setup', () => {
  test('takes the agent\'s place with no ×, and "Pipeline agent" with its state brings the agent back', async () => {
    await renderPipelineStep(boardAtThePipelineStep());
    await clickSettled(screen.getByRole('button', { name: 'Artifacts' }));
    const panel = screen.getByRole('complementary', { name: 'Artifacts' });
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Close the artifacts' })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Change' })).toBeNull();
    const back = within(panel).getByRole('button', { name: /Pipeline agent/u });
    expect(back.textContent).toContain('2 questions for you');
    await act(async () => {
      fireEvent.click(back);
      fireEvent.animationEnd(panel);
      await Promise.resolve();
    });
    expect(screen.getByRole('complementary', { name: 'Pipeline agent' })).toBeDefined();
  });

  test('the Gates panel reads the setup draft\'s gates by their id, and a gate question\'s subject opens it at that gate', async () => {
    await renderPipelineStep(boardAtThePipelineStep());
    await clickSettled(screen.getByRole('button', { name: 'About e2e' }));
    const gates = screen.getByRole('complementary', { name: 'Gates' });
    expect(within(gates).getAllByText('Build, benchmark: 9 s').length).toBeGreaterThan(0);
    expect(within(gates).getByText('No runs yet', { selector: 'p' })).toBeDefined();
    expect(within(gates).getByRole('region', { name: 'e2e' })).toBeDefined();
  });

  test('"see the question" of a benchmark the limit stopped brings the agent back at its question about that gate', async () => {
    const stoppedBenchmark = {
      profileRunId: 'P1', gateId: 'gate-4', gateName: 'e2e', phase: 'merge', state: 'timed-out', elapsedMilliseconds: 120_000, cacheReport: null,
    } as const;
    await renderPipelineStep(withPipelineFacts(boardAtThePipelineStep(), { profileRuns: [stoppedBenchmark] }));
    await clickSettled(screen.getByRole('button', { name: 'About e2e' }));
    const gates = screen.getByRole('complementary', { name: 'Gates' });
    await act(async () => {
      fireEvent.click(within(gates).getByRole('button', { name: 'see the question' }));
      fireEvent.animationEnd(gates);
      await Promise.resolve();
    });
    expect(screen.getByText('Brought into view: Q5')).toBeDefined();
  });
});
