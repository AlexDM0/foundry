/**
 * Research in the setup's frame against fake controls: the layers with their counts and summaries, a finding's verdict and needs, "Not right"
 * handing the finding to the panel's composer, "Rechecking" once that message is sent and until forge records the finding again, a question's
 * subject opening its finding, and the agent still reading, before and after its first finding.
 */
import {
  act,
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
import { useState } from 'react';

import type { BoardDocument }                                            from '../../../../@types/board/BoardDocument.ts';
import type { BoardPipelineSetupDocument, BoardResearchFindingDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  clickSettled,
  fakeControls,
  fakeTranscripts,
  SENT_COMMAND_VERSION
} from '../../../testing/FakeControls.ts';
import { onAddressedBoard }                                                from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, withPipelineFacts } from '../../../testing/PipelineFixture.ts';
import { PipelineView }                                                    from '../PipelineView.tsx';
import { ResearchAnswer, useFindingCorrections }                           from './ResearchAnswer.tsx';
import type { FindingSubject }                                             from './ResearchStepModel.ts';

const RESEARCH_ROUTE = { tab: 'pipeline', item: 'setup/research' } as const;

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function setupOf(board: BoardDocument): BoardPipelineSetupDocument {
  const { setup } = board.pipeline;
  if (setup === null) throw new Error('the fixture has no setup');
  return setup;
}

/** The research fixture's board while the agent still reads: forge holds Continue on it. */
function readingBoard(findings?: readonly BoardResearchFindingDocument[]): BoardDocument {
  const board = pipelineBoardStateOf('A1');
  const setup = setupOf(board);
  const record = { ...setup.record, readyToContinue: [], ...(findings === undefined ? {} : { findings }) };
  return withPipelineFacts(board, { setup: { ...setup, record, continueHold: { kind: 'agent-reading' } } });
}

function renderResearch(board: BoardDocument = pipelineBoardStateOf('A1')) {
  const controls = fakeControls();
  const transcripts = fakeTranscripts();
  controls.render(onAddressedBoard(RESEARCH_ROUTE, (route) => <PipelineView facts={board} route={route} {...pipelineViewServicesOf(transcripts.follow)} />));
  return controls;
}

function layerHeads(): string[] {
  const list = screen.getByRole('region', { name: 'What the agent found' });
  return [...list.querySelectorAll('summary')].map((head) => head.textContent);
}

describe('what the agent found', () => {
  test('asks whether the agent read the repository right, each layer with its count and summary, the scripts open first', () => {
    renderResearch();
    expect(screen.getByRole('heading', { name: 'Did the agent read your repository right?' })).toBeDefined();
    expect(layerHeads()).toEqual([
      'Stack1Language',
      'Scripts2typecheck and browser-tests',
      'Conventions1Specs',
      'Continuous integration0None found',
      'Notes0None found',
    ]);
    const folds = [...screen.getByRole('region', { name: 'What the agent found' }).querySelectorAll('details')];
    expect(folds.map((fold) => fold.open)).toEqual([false, true, false, false, false]);
  });

  test('a script shows its meaning, its command and file in mono, its verdict and what it needs', () => {
    renderResearch();
    const row = screen.getByRole('listitem', { name: 'browser-tests' });
    expect(within(row).getByText('Runs the example browser tests.')).toBeDefined();
    expect(within(row).getByText('bun run test:browser')).toBeDefined();
    expect(within(row).getByText('package.json')).toBeDefined();
    expect(within(row).getByText('Unsure')).toBeDefined();
    expect(within(row).getByText('Needs network')).toBeDefined();
    expect(within(screen.getByRole('listitem', { name: 'typecheck' })).getByText('Can be a gate')).toBeDefined();
  });

  test('no finding offers to run anything', () => {
    renderResearch();
    expect(screen.queryByRole('button', { name: /^Run/u })).toBeNull();
  });

  test('a finding forge marked to recheck shows "Rechecking" in place of "Not right"', () => {
    const board = pipelineBoardStateOf('A1');
    const setup = setupOf(board);
    const findings = setup.record.findings.map((finding) => (finding.findingId === 'F1' ? { ...finding, needsRecheck: true } : finding));
    renderResearch(withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, findings } } }));
    const row = screen.getByRole('listitem', { name: 'Language' });
    expect(within(row).getByText('Rechecking')).toBeDefined();
    expect(within(row).queryByRole('button', { name: 'Tell the agent the Language finding is not right' })).toBeNull();
  });
});

describe('"Not right"', () => {
  test('puts the chip about the finding in the panel, and Remove takes it off', async () => {
    renderResearch();
    await clickSettled(screen.getByRole('button', { name: 'Tell the agent the browser-tests finding is not right' }));
    expect(screen.getByText('About browser-tests')).toBeDefined();
    await clickSettled(screen.getByRole('button', { name: 'Remove About browser-tests' }));
    expect(screen.queryByText('About browser-tests')).toBeNull();
  });

  test('the message sent with its chip names the finding, and the finding shows "Rechecking" from then on', async () => {
    const controls = renderResearch();
    await clickSettled(screen.getByRole('button', { name: 'Tell the agent the browser-tests finding is not right' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Message the pipeline agent' }), { target: { value: 'It also needs Redis.' } });
    await clickSettled(screen.getByRole('button', { name: 'Send' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'job-message', jobId: 'J4', text: 'About browser-tests: It also needs Redis.', pictures: [], incidentId: null
    }]);
    expect(screen.queryByText('About browser-tests')).toBeNull();
    expect(within(screen.getByRole('listitem', { name: 'browser-tests' })).getByText('Rechecking')).toBeDefined();
  });

  test('a correction sent shows "Rechecking" until forge records the finding again', () => {
    const findingsOf = (board: BoardDocument) => setupOf(board).record.findings;
    const firstBoard = pipelineBoardStateOf('A1');
    const seen: { markSent: (findingId: string) => void; subject: FindingSubject | null } = { markSent: () => undefined, subject: null };

    function Harness({ board }: { readonly board: BoardDocument }) {
      const corrections = useFindingCorrections(findingsOf(board));
      const [, setSubject] = useState<FindingSubject | null>(null);
      seen.markSent = corrections.markCorrectionSent;
      return (
        <ResearchAnswer
          setup={setupOf(board)}
          recheckingFindingIds={corrections.recheckingFindingIds}
          onNotRight={(subject) => {
            seen.subject = subject;
            setSubject(subject);
          }}
        />
      );
    }
    const view = render(<Harness board={firstBoard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tell the agent the browser-tests finding is not right' }));
    expect(seen.subject).toEqual({ findingId: 'F4', name: 'browser-tests', chipText: 'About browser-tests' });
    act(() => seen.markSent('F4'));
    expect(within(screen.getByRole('listitem', { name: 'browser-tests' })).getByText('Rechecking')).toBeDefined();
    const setup = setupOf(firstBoard);
    const corrected = findingsOf(firstBoard).map((finding) => (
      finding.script === null || finding.findingId !== 'F4' ? finding : { ...finding, script: { ...finding.script, needs: ['network', 'Redis'] } }
    ));
    view.rerender(<Harness board={withPipelineFacts(firstBoard, { setup: { ...setup, record: { ...setup.record, findings: corrected } } })} />);
    const row = screen.getByRole('listitem', { name: 'browser-tests' });
    expect(within(row).queryByText('Rechecking')).toBeNull();
    expect(within(row).getByText('Needs Redis')).toBeDefined();
  });
});

describe('a question about a finding', () => {
  test('names the finding, and its link opens the finding\'s layer with the row ringed', async () => {
    const board = pipelineBoardStateOf('A1');
    const setup = setupOf(board);
    const [question] = setup.record.questions;
    if (question === undefined) throw new Error('the fixture A1 has a question');
    const aboutSpecs = { ...question, subject: { kind: 'finding', reference: 'F2' } } as const;
    renderResearch(withPipelineFacts(board, { setup: { ...setup, record: { ...setup.record, questions: [aboutSpecs] } } }));
    const conventions = screen.getByRole('region', { name: 'What the agent found' }).querySelector<HTMLDetailsElement>('details[data-topic="conventions"]');
    expect(conventions?.open).toBe(false);
    await clickSettled(screen.getByRole('button', { name: 'Specs' }));
    expect(conventions?.open).toBe(true);
    expect(screen.getByRole('listitem', { name: 'Specs' }).getAttribute('data-ring')).toBe('selected');
  });
});

describe('while the agent still reads', () => {
  test('shows the layers found so far, then "Still reading", and Continue waits', () => {
    renderResearch(readingBoard());
    expect(layerHeads().map((head) => head.replace(/\d.*$/u, ''))).toEqual(['Stack', 'Scripts', 'Conventions']);
    expect(screen.getByText('Still reading')).toBeDefined();
    expect(screen.getByRole('progressbar', { name: 'The agent is reading' })).toBeDefined();
    expect((screen.getByRole('button', { name: 'Continue to constitution' }) as HTMLButtonElement).disabled).toBe(true);
  });

  test('before the first finding the list holds only "Still reading"', () => {
    renderResearch(readingBoard([]));
    expect(layerHeads()).toEqual([]);
    expect(screen.getByText('Still reading')).toBeDefined();
  });
});

describe('the actions', () => {
  test('Continue continues once nothing holds it, and opens the constitution', async () => {
    const controls = renderResearch();
    await clickSettled(screen.getByRole('button', { name: 'Continue to constitution' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'continue'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/constitution');
  });

  test('the footer leads Back to billing, telling forge the step shown', async () => {
    const controls = renderResearch();
    const footer = screen.getByRole('region', { name: 'Setup actions' });
    await clickSettled(within(footer).getByRole('button', { name: 'Back' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'billing', move: 'open'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/billing');
  });
});
