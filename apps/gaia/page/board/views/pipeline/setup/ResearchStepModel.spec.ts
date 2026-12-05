/**
 * The research step's model: the findings as layers of rows with their verdicts and needs, the summaries, the corrections that wait on a
 * finding until forge records it again, the panel head, Continue and Stop.
 */
import { describe, expect, test }                                        from 'bun:test';
import type { BoardPipelineSetupDocument, BoardResearchFindingDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { EXAMPLE_NOT_LAUNCHED }                                          from '../../../testing/AgentFixture.ts';
import { pipelineBoardStateOf }                                          from '../../../testing/PipelineFixture.ts';
import { AgentSessionModel }                                             from '../agent-panel/AgentSessionModel.ts';
import { ResearchStepModel }                                             from './ResearchStepModel.ts';

function researchSetup(): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  if (setup === null || setup === undefined) throw new Error('the fixture A1 has no setup');
  return setup;
}

function withRecord(setup: BoardPipelineSetupDocument, changes: Partial<BoardPipelineSetupDocument['record']>): BoardPipelineSetupDocument {
  return { ...setup, record: { ...setup.record, ...changes } };
}

function finding(findingId: string, changes: Partial<BoardResearchFindingDocument> = {}): BoardResearchFindingDocument {
  return {
    findingId, topic: 'stack', label: findingId, value: null, sourcePaths: [], script: null, needsRecheck: false, ...changes,
  };
}

const NO_CORRECTIONS: ReadonlySet<string> = new Set();

describe('the layers', () => {
  test('come in order, every one once the agent is done, each with its count and summary', () => {
    const layers = ResearchStepModel.layersOf(researchSetup().record.findings, NO_CORRECTIONS, false);
    expect(layers.map((layer) => [layer.title, layer.count, layer.summary])).toEqual([
      ['Stack', 1, 'Language'],
      ['Scripts', 2, 'typecheck and browser-tests'],
      ['Conventions', 1, 'Specs'],
      ['Continuous integration', 0, 'None found'],
      ['Notes', 0, 'None found'],
    ]);
  });

  test('only the layers with a finding while the agent still reads', () => {
    const layers = ResearchStepModel.layersOf([finding('F1', { topic: 'note' })], NO_CORRECTIONS, true);
    expect(layers.map((layer) => layer.title)).toEqual(['Notes']);
    expect(ResearchStepModel.layersOf([], NO_CORRECTIONS, true)).toEqual([]);
  });

  test('a summary names three and counts the rest', () => {
    const findings = ['A', 'B', 'C', 'D', 'E'].map((name) => finding(name));
    expect(ResearchStepModel.layersOf(findings, NO_CORRECTIONS, false)[0]?.summary).toBe('A, B, C and 2 more');
  });

  test('a script filed under another topic is a row of the scripts, with its verdict, command, file and needs', () => {
    const script = finding('F9', {
      topic:       'note',
      sourcePaths: ['package.json', 'docker-compose.yml'],
      script:      {
        name: 'e2e', run: 'bun run e2e', meaning: 'Runs the example browser flows.', gateCandidate: 'not-a-gate', needs: ['network', 'Redis'],
      },
    });
    const scripts = ResearchStepModel.layersOf([script], NO_CORRECTIONS, false).find((layer) => layer.topic === 'scripts');
    expect(scripts?.rows).toEqual([{
      findingId:  'F9',
      name:       'e2e',
      meaning:    'Runs the example browser flows.',
      command:    'bun run e2e',
      file:       'package.json',
      verdict:    'Not a gate',
      needs:      ['Needs network', 'Needs Redis'],
      rechecking: false,
    }]);
  });

  test('a finding is rechecked while forge marks it, or while a correction sent about it waits', () => {
    const rowsOf = (corrections: ReadonlySet<string>, findings: readonly BoardResearchFindingDocument[]) => (
      ResearchStepModel.layersOf(findings, corrections, false)[0]?.rows.map((row) => row.rechecking)
    );
    expect(rowsOf(NO_CORRECTIONS, [finding('F1'), finding('F2', { needsRecheck: true })])).toEqual([false, true]);
    expect(rowsOf(new Set(['F1']), [finding('F1'), finding('F2')])).toEqual([true, false]);
  });
});

describe('a correction', () => {
  test('is about its finding, the chip naming it', () => {
    expect(ResearchStepModel.subjectOf({ findingId: 'F4', name: 'e2e' })).toEqual({ findingId: 'F4', name: 'e2e', chipText: 'About e2e' });
  });

  test('waits while its finding is as it was sent, and ends once forge records it again', () => {
    const sent = finding('F1', { value: 'Bun' });
    const sentContents = new Map([['F1', ResearchStepModel.findingContentOf(sent)]]);
    expect([...ResearchStepModel.correctionsStillOpenOf(sentContents, [sent])]).toEqual(['F1']);
    expect([...ResearchStepModel.correctionsStillOpenOf(sentContents, [{ ...sent, value: 'Bun and Redis' }])]).toEqual([]);
    expect([...ResearchStepModel.correctionsStillOpenOf(sentContents, [])]).toEqual([]);
  });
});

describe('the panel and the actions', () => {
  test('the panel head says whether the agent researches, is done or stopped', () => {
    const statusOf = (setup: BoardPipelineSetupDocument) => ResearchStepModel.panelStatusOf(
      ResearchStepModel.researchStateOf(setup, AgentSessionModel.setupSessionStateOf(setup, [])),
    );
    expect(statusOf(withRecord(researchSetup(), { readyToContinue: [] }))).toEqual({ tone: 'working', text: 'Researching' });
    expect(statusOf(researchSetup())).toEqual({ tone: 'ready', text: 'Research done' });
    expect(statusOf({ ...researchSetup(), agentJobState: null })).toEqual({ tone: 'idle', text: 'Stopped' });
  });

  test('a job forge did not launch reads not launched, never researching', () => {
    const setup = withRecord(researchSetup(), { readyToContinue: [] });
    const sessionState = AgentSessionModel.setupSessionStateOf(setup, [{ id: 'J4', notLaunched: EXAMPLE_NOT_LAUNCHED }]);
    expect(sessionState).toBe('not-launched');
    expect(ResearchStepModel.panelStatusOf(ResearchStepModel.researchStateOf(setup, sessionState))).toEqual({ tone: 'failed', text: 'Not launched' });
  });

});

describe('the commands', () => {
  test('Continue is a command while forge holds nothing, with attention only once the agent marked the research ready', () => {
    const researching = withRecord(researchSetup(), { readyToContinue: [] });
    expect(ResearchStepModel.continueCommandOf(researching)).toEqual({
      boardCommandVersion: 5, kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'continue'
    });
    expect(ResearchStepModel.continueCommandOf({ ...researching, continueHold: { kind: 'agent-reading' } })).toBeNull();
    expect(ResearchStepModel.continueHasAttention(researching)).toBe(false);
    expect(ResearchStepModel.continueHasAttention(researchSetup())).toBe(true);
  });

  test('Stop stops the agent job, and has nothing to stop once it stopped', () => {
    expect(ResearchStepModel.stopCommandOf(researchSetup())).toEqual({
      boardCommandVersion: 5, kind: 'job-stop', jobId: 'J4', mode: 'stop'
    });
    expect(ResearchStepModel.stopCommandOf({ ...researchSetup(), agentJobState: null })).toBeNull();
  });
});
