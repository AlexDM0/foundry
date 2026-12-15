/**
 * The setup agent panel's model. What matters: each head state comes from forge's facts in order (no job, a refused launch or a failed
 * end, open questions, the agent's word, else working or stopped) with its words; the composer is open while the agent works or waits; an
 * answer reads as its letters; a message carries its chip's words first, or as a comment on a line; Flint's strip cues the step's work.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineSetupDocument, BoardSetupQuestionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { SENT_COMMAND_VERSION }                                        from '../../../testing/FakeControls.ts';
import { pipelineBoardStateOf }                                        from '../../../testing/PipelineFixture.ts';
import { SetupAgentPanelModel, type SetupAgentJobs }                   from './SetupAgentPanelModel.ts';

const RUNNING_JOBS: SetupAgentJobs = { jobs: [{ id: 'J4', notLaunched: null }], endedJobs: [] };

function researchSetup(changes: Partial<BoardPipelineSetupDocument['record']> = {}, setupChanges: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  if (setup === null) throw new Error('The fixture A1 has no setup.');
  return { ...setup, ...setupChanges, record: { ...setup.record, ...changes } };
}

const QUESTION: BoardSetupQuestionDocument = {
  questionId:  'Q9',
  step:        'pipeline',
  subject:     { kind: 'gate', reference: 'e2e' },
  question:    'Run e2e as a merge gate?',
  context:     '',
  options:     [{ letter: 'a', text: 'Yes, at merge only' }, { letter: 'b', text: 'Leave it out' }],
  recommended: ['a'],
  multiple:    false,
  answer:      null,
};

describe('the head', () => {
  test('reads not started, failed, stopped, its questions, proposal ready and working from forge\'s facts', () => {
    const wordsOf = (setup: BoardPipelineSetupDocument, jobs: SetupAgentJobs = RUNNING_JOBS): string => (
      SetupAgentPanelModel.headWordsOf(SetupAgentPanelModel.headStateOf(setup, 'research', jobs))
    );
    expect(wordsOf(researchSetup({ agentJobId: null }))).toBe('Not started');
    const notLaunched = pipelineBoardStateOf('A1-not-launched');
    const notLaunchedSetup = notLaunched.pipeline.setup;
    if (notLaunchedSetup === null) throw new Error('The fixture A1-not-launched has no setup.');
    expect(wordsOf(notLaunchedSetup, { jobs: notLaunched.jobs, endedJobs: [] })).toBe('Failed');
    const leftWithItsWorkUndone = researchSetup({ questions: [], readyToContinue: [] }, { agentJobState: null });
    expect(wordsOf(leftWithItsWorkUndone)).toBe('Stopped');
    expect(wordsOf(leftWithItsWorkUndone, { jobs: [], endedJobs: [{ id: 'J4', outcome: 'closed' }] })).toBe('Stopped');
    expect(wordsOf(leftWithItsWorkUndone, { jobs: [], endedJobs: [{ id: 'J4', outcome: 'stopped' }] })).toBe('Stopped');
    expect(wordsOf(researchSetup({}, { agentJobState: null }), { jobs: [], endedJobs: [{ id: 'J4', outcome: 'failed' }] })).toBe('Failed');
    expect(wordsOf(researchSetup())).toBe('1 question for you');
    expect(wordsOf(researchSetup({ questions: [{ ...QUESTION, step: 'research' }, { ...QUESTION, questionId: 'Q10', step: 'research' }] }))).toBe('2 questions for you');
    expect(wordsOf(researchSetup({ questions: [] }))).toBe('Proposal ready');
    expect(wordsOf(researchSetup({ questions: [], readyToContinue: [] }))).toBe('Working');
  });

  test('an agent forge closed while it waited reads its questions or its proposal, not a failure, and takes a message', () => {
    const closedJobs: SetupAgentJobs = { jobs: [], endedJobs: [{ id: 'J4', outcome: 'closed' }] };
    const headOf = (setup: BoardPipelineSetupDocument) => SetupAgentPanelModel.headStateOf(setup, 'research', closedJobs);
    expect(headOf(researchSetup({}, { agentJobState: null }))).toEqual({ kind: 'questions', count: 1 });
    const proposalReady = headOf(researchSetup({ questions: [] }, { agentJobState: null }));
    expect(proposalReady).toEqual({ kind: 'proposal-ready' });
    expect(SetupAgentPanelModel.composerIsOpen(proposalReady)).toBe(true);
  });

  test('on a finished step shown before the walk\'s step the head reads the walk\'s step, where the agent works', () => {
    const closedJobs: SetupAgentJobs = { jobs: [], endedJobs: [{ id: 'J4', outcome: 'closed' }] };
    const backAtBilling = researchSetup({ shownStep: 'billing' }, { agentJobState: null });
    expect(SetupAgentPanelModel.headStateOf(backAtBilling, 'billing', closedJobs)).toEqual({ kind: 'questions', count: 1 });
    const runningAtResearch = researchSetup({ shownStep: 'billing', questions: [], readyToContinue: [] });
    expect(SetupAgentPanelModel.headStateOf(runningAtResearch, 'billing', RUNNING_JOBS)).toEqual({ kind: 'working' });
    expect(SetupAgentPanelModel.failureWordsOf(SetupAgentPanelModel.workStepOf(backAtBilling.record, 'billing')).happened)
      .toBe('It ended before it finished the research.');
  });

  test('at Billing reopened as the walk\'s step the agent still owes its steps, so it reads working or stopped, never its proposal ready', () => {
    const billingReopened = researchSetup({
      currentStep: 'billing', shownStep: 'billing', questions: [], readyToContinue: []
    });
    expect(SetupAgentPanelModel.headStateOf(billingReopened, 'billing', RUNNING_JOBS)).toEqual({ kind: 'working' });
    const closedJobs: SetupAgentJobs = { jobs: [], endedJobs: [{ id: 'J4', outcome: 'closed' }] };
    expect(SetupAgentPanelModel.headStateOf({ ...billingReopened, agentJobState: null }, 'billing', closedJobs)).toEqual({ kind: 'stopped' });
  });

  test('the composer is open only while the agent works', () => {
    const kinds = ['not-started', 'working', 'proposal-ready', 'stopped', 'failed'] as const;
    expect(kinds.map((kind) => SetupAgentPanelModel.composerIsOpen({ kind }))).toEqual([false, true, true, false, false]);
    expect(SetupAgentPanelModel.composerIsOpen({ kind: 'questions', count: 1 })).toBe(true);
  });
});

describe('Flint\'s strip', () => {
  test('says and cues the work of the step: reading at research, writing at the constitution and the pipeline', () => {
    const working = researchSetup({ questions: [], readyToContinue: [] });
    const stripAt = (step: 'research' | 'constitution' | 'pipeline') => {
      const setup = { ...working, record: { ...working.record, currentStep: step } };
      return SetupAgentPanelModel.stripOf(setup.record, step, SetupAgentPanelModel.headStateOf(setup, step, RUNNING_JOBS));
    };
    expect([stripAt('research'), stripAt('constitution'), stripAt('pipeline')]).toEqual([
      { status: 'Reading the repository', cue: 'agent-reads' },
      { status: 'Writing the constitution', cue: 'agent-writes' },
      { status: 'Designing the pipeline', cue: 'agent-writes' },
    ]);
  });

  test('waits on User for a question, is done with a ready step, and idles before it starts and once it ended', () => {
    const stripOf = (setup: BoardPipelineSetupDocument, jobs: SetupAgentJobs = RUNNING_JOBS) => (
      SetupAgentPanelModel.stripOf(setup.record, 'research', SetupAgentPanelModel.headStateOf(setup, 'research', jobs))
    );
    expect(stripOf(researchSetup())).toEqual({ status: 'Waiting on your answer', cue: 'agent-waits-on-user' });
    expect(stripOf(researchSetup({ questions: [] }))).toEqual({ status: 'The research is ready', cue: 'agent-is-done' });
    expect(stripOf(researchSetup({ agentJobId: null }))).toEqual({ status: 'It starts when you continue.', cue: 'agent-is-idle' });
    const stopped = researchSetup({ questions: [], readyToContinue: [] }, { agentJobState: null });
    expect(stripOf(stopped)).toEqual({ status: 'Start again to go on', cue: 'agent-is-idle' });
    const failed = researchSetup({}, { agentJobState: null });
    expect(stripOf(failed, { jobs: [], endedJobs: [{ id: 'J4', outcome: 'failed' }] })).toEqual({ status: 'Start again to go on', cue: 'agent-is-idle' });
  });
});

describe('a question', () => {
  test('names its subject, a finding by its label', () => {
    const findings = pipelineBoardStateOf('A1').pipeline.setup?.record.findings ?? [];
    const finding = findings[0];
    if (finding === undefined) throw new Error('The fixture A1 has no finding.');
    expect(SetupAgentPanelModel.subjectNameOf({ kind: 'finding', reference: finding.findingId }, findings)).toBe(finding.label);
    expect(SetupAgentPanelModel.subjectNameOf({ kind: 'gate', reference: 'e2e' }, findings)).toBe('e2e');
  });

  test('reads its answer as each letter with its option, or the words given', () => {
    expect(SetupAgentPanelModel.answerTextOf(QUESTION)).toBeNull();
    expect(SetupAgentPanelModel.answerTextOf({ ...QUESTION, answer: { form: 'letters', letters: ['a'], answeredAt: '' } })).toBe('a Yes, at merge only');
    expect(SetupAgentPanelModel.answerTextOf({ ...QUESTION, answer: { form: 'text', text: 'Only on Fridays', answeredAt: '' } })).toBe('Only on Fridays');
  });
});

describe('the composer', () => {
  test('a message carries its chip\'s words first, and blanks send nothing', () => {
    expect(SetupAgentPanelModel.messageCommandOf('J4', { kind: 'subject', subjectName: 'e2e', findingId: 'F3' }, ' It also needs Redis. ')).toEqual({
      ...SENT_COMMAND_VERSION, kind: 'job-message', jobId: 'J4', text: 'About e2e: It also needs Redis.', pictures: [], incidentId: null
    });
    expect(SetupAgentPanelModel.messageCommandOf('J4', null, '  ')).toBeNull();
    expect(SetupAgentPanelModel.messageCommandOf(null, null, 'Hello')).toBeNull();
  });

  test('a comment chip sends the message as the editor sends a comment on its line, and names that line', () => {
    const chip = { kind: 'comment', line: 9, quote: 'Name every identifier in full words.' } as const;
    expect(SetupAgentPanelModel.chipTextOf(chip)).toBe('Comment on line 9');
    expect(SetupAgentPanelModel.messageCommandOf('J4', chip, 'Also for files.')).toEqual({
      ...SENT_COMMAND_VERSION,
      kind:       'job-message',
      jobId:      'J4',
      text:       'Comment on line 9: "Name every identifier in full words."\n\nAlso for files.',
      pictures:   [],
      incidentId: null,
    });
  });
});
