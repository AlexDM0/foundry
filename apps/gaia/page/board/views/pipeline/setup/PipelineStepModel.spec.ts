/**
 * The Pipeline step's rows a question is about: only an open question of the step about a step or a hook rings a row, a gate's question is
 * found by the gate's id, and a subject goes by the name the pipeline shows.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardSetupQuestionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { exampleRecordDefinition }         from '../../../testing/PipelineFixture.ts';
import { PipelineStepModel }               from './PipelineStepModel.ts';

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

describe('a question\'s subject', () => {
  test('goes by the name the pipeline shows: a hook\'s, a step\'s or a gate\'s, and by none the draft lacks', () => {
    const definition = exampleRecordDefinition();
    expect(PipelineStepModel.subjectNameOf({ kind: 'node', reference: 'hook-2' }, definition)).toBe('Architecture check');
    expect(PipelineStepModel.subjectNameOf({ kind: 'node', reference: 'builder' }, definition)).toBe('Builder');
    expect(PipelineStepModel.subjectNameOf({ kind: 'gate', reference: 'gate-4' }, definition)).toBe('e2e');
    expect(PipelineStepModel.subjectNameOf({ kind: 'gate', reference: 'gate-99' }, definition)).toBeNull();
    expect(PipelineStepModel.subjectNameOf({ kind: 'rule', reference: 'Conventions' }, definition)).toBeNull();
  });
});
