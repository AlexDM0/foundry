/**
 * The Pipeline step's words: each hold forge serves is worded as the footer says it, the pipeline agent's state puts its open questions
 * before its word that the proposal is ready, and only an open question of the step about a step or a hook rings a row.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineSetupDocument, BoardSetupQuestionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { pipelineBoardStateOf }                                        from '../../../testing/PipelineFixture.ts';
import { PipelineStepModel }                                           from './PipelineStepModel.ts';

const SETUP = pipelineBoardStateOf('A2').pipeline.setup as BoardPipelineSetupDocument;

function question(changes: Partial<BoardSetupQuestionDocument>): BoardSetupQuestionDocument {
  return {
    questionId:  'Q1',
    step:        'pipeline',
    subject:     null,
    question:    'Run it as a merge gate?',
    context:     '',
    options:     [{ letter: 'a', text: 'Yes, at merge only' }, { letter: 'b', text: 'Leave it out' }],
    recommended: ['a'],
    multiple:    false,
    answer:      null,
    ...changes,
  };
}

function setupWith(questions: readonly BoardSetupQuestionDocument[], readyToContinue: BoardPipelineSetupDocument['record']['readyToContinue'] = []) {
  return { record: { ...SETUP.record, questions, readyToContinue } };
}

describe('what holds back "Continue to apply"', () => {
  test('is worded from forge\'s hold, and nothing while none stands', () => {
    expect(PipelineStepModel.holdTextOf(null)).toBeNull();
    expect(PipelineStepModel.holdTextOf({ kind: 'agent-proposing' })).toBe('The agent is still proposing');
    expect(PipelineStepModel.holdTextOf({ kind: 'questions-open', count: 1 })).toBe('Answer 1 question to continue');
    expect(PipelineStepModel.holdTextOf({ kind: 'questions-open', count: 2 })).toBe('Answer 2 questions to continue');
    expect(PipelineStepModel.holdTextOf({ kind: 'agent-stopped' })).toBe('Start the agent again to continue');
    expect(PipelineStepModel.holdTextOf({ kind: 'api-key-not-set', keyVariableName: 'ANTHROPIC_API_KEY' })).toBe('Set the API key to continue');
  });
});

describe('the pipeline agent\'s state', () => {
  test('counts its open questions of the step before its word that the proposal is ready', () => {
    const open = [question({ questionId: 'Q1' }), question({ questionId: 'Q2' }), question({ questionId: 'Q3', step: 'research' })];
    expect(PipelineStepModel.agentStateTextOf(PipelineStepModel.agentStateOf(setupWith(open, ['pipeline']), 'running'))).toBe('2 questions for you');
    expect(PipelineStepModel.agentStateTextOf(PipelineStepModel.agentStateOf(setupWith(open.slice(0, 1)), 'running'))).toBe('1 question for you');
    expect(PipelineStepModel.agentStateTextOf(PipelineStepModel.agentStateOf(setupWith([], ['pipeline']), 'stopped'))).toBe('Proposal ready');
  });

  test('is Working while it proposes, Failed once its session ended or forge could not start it, and Stopped while it stops', () => {
    expect(PipelineStepModel.agentStateOf(setupWith([]), 'running')).toEqual({ kind: 'working' });
    expect(PipelineStepModel.agentStateOf(setupWith([]), 'stopped')).toEqual({ kind: 'failed' });
    expect(PipelineStepModel.agentStateOf(setupWith([]), 'not-launched')).toEqual({ kind: 'failed' });
    expect(PipelineStepModel.agentStateOf(setupWith([]), 'stopping')).toEqual({ kind: 'stopped' });
    expect(PipelineStepModel.agentStateOf({ record: { ...setupWith([]).record, agentJobId: null } }, 'stopped')).toEqual({ kind: 'not-started' });
  });
});

describe('the rows a question is about', () => {
  test('are the steps and hooks open questions of the Pipeline step name, never an answered one, a gate, or another step\'s', () => {
    const questions = [
      question({ questionId: 'Q1', subject: { kind: 'node', reference: 'hook-2' } }),
      question({ questionId: 'Q2', subject: { kind: 'node', reference: 'builder' }, answer: { form: 'letters', letters: ['a'], answeredAt: '2026-11-12T09:20:00Z' } }),
      question({ questionId: 'Q3', subject: { kind: 'gate', reference: 'gate-4' } }),
      question({ questionId: 'Q4', step: 'research', subject: { kind: 'node', reference: 'reviewer' } }),
    ];
    expect([...PipelineStepModel.questionRowKeysOf(questions)]).toEqual(['hook-2']);
    expect(PipelineStepModel.gateQuestionIdOf(questions, 'gate-4')).toBe('Q3');
    expect(PipelineStepModel.gateIdOf('gate-4')).toBe('gate-4');
    expect(PipelineStepModel.gateIdOf('e2e')).toBeNull();
  });
});
