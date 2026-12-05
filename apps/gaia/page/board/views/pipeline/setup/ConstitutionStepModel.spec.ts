/**
 * The constitution step's model: where the agent stands with the draft, whether it writes the first draft from forge's hold, and Continue
 * held by forge, with its attention once the agent says the draft is ready.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { EXAMPLE_NOT_LAUNCHED }            from '../../../testing/AgentFixture.ts';
import { pipelineBoardStateOf }            from '../../../testing/PipelineFixture.ts';
import { AgentSessionModel }               from '../agent-panel/AgentSessionModel.ts';
import { ConstitutionStepModel }           from './ConstitutionStepModel.ts';

function constitutionSetup(): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A3b').pipeline;
  if (setup === null) throw new Error('the fixture A3b has no setup');
  return setup;
}

describe('the agent', () => {
  test('drafts while it runs, is ready once it says so, is not running with no job, and never drafts while forge did not launch it', () => {
    const setup = constitutionSetup();
    const stateOf = (shown: BoardPipelineSetupDocument, jobs: Parameters<typeof AgentSessionModel.setupSessionStateOf>[1] = []) => (
      ConstitutionStepModel.agentStateOf(shown, AgentSessionModel.setupSessionStateOf(shown, jobs))
    );
    expect(stateOf(setup)).toBe('drafting');
    expect(stateOf({ ...setup, record: { ...setup.record, readyToContinue: ['constitution'] } })).toBe('ready');
    expect(stateOf({ ...setup, agentJobState: null })).toBe('not-running');
    expect(stateOf(setup, [{ id: 'J4', notLaunched: EXAMPLE_NOT_LAUNCHED }])).toBe('not-launched');
    expect(ConstitutionStepModel.panelStatusOf('drafting')).toEqual({ tone: 'working', text: 'Drafting' });
  });

  test('writes the first draft while forge holds Continue on its writing', () => {
    expect(ConstitutionStepModel.agentWrites({ continueHold: { kind: 'agent-writing' } })).toBe(true);
    expect(ConstitutionStepModel.agentWrites({ continueHold: { kind: 'questions-open', count: 1 } })).toBe(false);
    expect(ConstitutionStepModel.agentWrites({ continueHold: null })).toBe(false);
  });
});

describe('Continue', () => {
  test('moves the constitution step while forge holds nothing, and none while it holds', () => {
    const setup = constitutionSetup();
    expect(ConstitutionStepModel.continueCommandOf(setup)).toEqual({
      boardCommandVersion: 5, kind: 'pipeline-setup-step', setupId: 'S1', step: 'constitution', move: 'continue'
    });
    expect(ConstitutionStepModel.continueCommandOf({ ...setup, continueHold: { kind: 'questions-open', count: 1 } })).toBeNull();
  });

  test('draws attention once the agent says the draft is ready', () => {
    const setup = constitutionSetup();
    expect(ConstitutionStepModel.continueHasAttention(setup)).toBe(false);
    expect(ConstitutionStepModel.continueHasAttention({ ...setup, record: { ...setup.record, readyToContinue: ['constitution'] } })).toBe(true);
  });
});
