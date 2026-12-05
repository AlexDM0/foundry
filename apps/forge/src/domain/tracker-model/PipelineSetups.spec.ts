/**
 * The setup record's walk on the Board: five steps; a step's Continue held until the agent finished its work there and none of its questions
 * is open, Billing's until it has an agent, a billing, a valid cap and its key; the step shown moved by "Back" and a link; a change of an
 * earlier step sending later done steps to `needs-recheck`; and the setup's draft, the one draft of purpose `setup`, beside it.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, refusalDetailOf }                      from '../../testing/BoardFixtures.ts';
import { EVERY_BILLING_MODE_OFFERED, EXAMPLE_PIPELINE_AGENT } from '../../testing/ExamplePipelineAgent.ts';
import type {
  BillingKeyReadingOf,
  PipelineSetup,
  PipelineSetupOpening,
  PipelineSetupReading,
  SetupContinueHold
} from './@types/PipelineSetup.ts';
import type { Board }              from './Board.ts';
import type { BoardRefusalDetail } from './BoardRefusal.ts';

const AT = '2026-11-12T10:00:00+01:00';

const LATER = '2026-11-13T09:30:00+01:00';

const FIRST_SETUP: PipelineSetupOpening = {
  agent:                      EXAMPLE_PIPELINE_AGENT,
  agentNotFound:              null,
  billing:                    { mode: 'subscription' },
  offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
  replacesUnreadablePipeline: false,
};

/** Every key reads as set. */
const KEYS_SET: BillingKeyReadingOf = () => null;

const KEY_NOT_SET: BillingKeyReadingOf = (_agent, billing) => (billing.mode === 'api' ? { keyVariableName: 'EXAMPLE_AGENT_KEY', isSet: false } : null);

function openedBoard(opening: PipelineSetupOpening = FIRST_SETUP): { board: Board; setupId: string } {
  const { board } = boardFixture();
  return { board, setupId: board.openSetup(opening, AT).setup.setupId };
}

function openSetupOf(board: Board): Readonly<PipelineSetup> {
  const setup = board.pipelineSetup();
  if (setup === null) throw new Error('no setup is open');
  return setup;
}

/** The record's pipeline agent launched and attached, as a start with a billing launches it. */
function withAnAgent(board: Board, setupId: string): string {
  const { job } = board.startPipelineAgent(AT);
  board.attachSetupAgent(setupId, job.id, null);
  return job.id;
}

/** The agent's word on a step, then User's Continue of it. */
function finished(board: Board, setupId: string, step: 'research' | 'constitution' | 'pipeline'): void {
  board.suggestSetupStepReady(setupId, step, AT);
  board.continueSetupStep(setupId, step, KEYS_SET, AT);
}

describe('opening a record', () => {
  test('a setup started with its agent and billing opens at the research, shown, with its draft of purpose setup on forge\'s default', () => {
    const { board, setupId } = openedBoard();

    expect(openSetupOf(board)).toMatchObject({
      formatVersion: 6,
      setupId,
      stepStates:    {
        billing: 'done', research: 'in-progress', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started'
      },
      currentStep:   'research',
      shownStep:     'research',
      leftAt:        AT,
      agentNotFound: null,
    });
    expect(board.pipelineDraft()).toMatchObject({
      purpose: 'setup', baseVersionNumber: null, revision: 0, changes: [], boardDocumentChanges: []
    });
    expect(board.logRecordsSoFar().map((record) => [record.kind, record.fields])).toEqual([
      ['pipeline-setup-opened', { mode: 'setup', replacesUnreadablePipeline: false }],
    ]);
  });

  test('with no agent found it opens at Billing with no agent and why, and a billing sent with it is refused before an id is taken', () => {
    const agentNotFound = { cause: 'not-there', programPath: '/opt/example/bin/agent' };
    const { board } = openedBoard({
      ...FIRST_SETUP, agent: null, agentNotFound, billing: null
    });

    expect(openSetupOf(board)).toMatchObject({
      currentStep: 'billing', shownStep: 'billing', agent: null, agentNotFound
    });

    const fresh = boardFixture().board;
    expect(refusalDetailOf(() => fresh.openSetup({ ...FIRST_SETUP, agent: null }, AT))).toEqual({ reason: 'setup-billing-before-agent', setupId: 'S1' });
    expect(fresh.openSetup({ ...FIRST_SETUP, agent: null, billing: null }, AT).setup.setupId).toBe('S1');
  });

  test('an agent chosen behind Billing takes the place of the one not found', () => {
    const { board, setupId } = openedBoard({
      ...FIRST_SETUP, agent: null, agentNotFound: { cause: 'not-there', programPath: null }, billing: null
    });

    board.setSetupAgent(setupId, EXAMPLE_PIPELINE_AGENT, EVERY_BILLING_MODE_OFFERED, AT);

    expect(openSetupOf(board)).toMatchObject({ agent: EXAMPLE_PIPELINE_AGENT, agentNotFound: null });
  });

  test('a second start beside an open record refuses setup-in-progress, and one beside an edit draft with changes pipeline-draft-open', () => {
    const { board } = openedBoard();
    expect(refusalDetailOf(() => board.openSetup(FIRST_SETUP, AT))).toEqual({ reason: 'setup-in-progress', setupId: 'S1' });

    const edited = boardFixture().board;
    edited.editPipelineDraft({
      by: 'user', through: 'command-line', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }]
    }, () => null, AT);
    expect(refusalDetailOf(() => edited.openSetup(FIRST_SETUP, AT))).toEqual({ reason: 'pipeline-draft-open', changeCount: 1 });
  });
});

describe('a record no move but a start over can change', () => {
  const UNREADABLE: PipelineSetupReading = { verdict: 'malformed', problem: { code: 'missing', field: 'setupId' } };

  test.each<[string, (board: Board) => unknown]>([
    ['openSetup', (board) => board.openSetup(FIRST_SETUP, AT)],
    ['setSetupBilling', (board) => board.setSetupBilling('S1', { mode: 'subscription' }, EVERY_BILLING_MODE_OFFERED, AT)],
    ['continueSetupStep', (board) => board.continueSetupStep('S1', 'billing', KEYS_SET, AT)],
    ['openSetupStep', (board) => board.openSetupStep('S1', 'billing', AT)],
  ])('an unreadable record refuses %s and is never written over', (_move, move) => {
    const { board, records } = boardFixture({ pipelineSetup: UNREADABLE });

    expect(refusalDetailOf(() => move(board))).toEqual({ reason: 'pipeline-setup-unreadable', problem: { code: 'missing', field: 'setupId' } });
    expect(board.pipelineSetupWrite()).toEqual({ write: 'unchanged' });
    expect(records).toEqual([]);
  });

  test('a start over removes an unreadable record whatever id it names, the one way out of it, and logs the discard', () => {
    const { board } = boardFixture({ pipelineSetup: UNREADABLE });

    expect(board.startOverSetup('S7', AT).setup).toBeNull();
    expect(board.pipelineSetupWrite()).toEqual({ write: 'removed' });
    expect(board.logRecordsSoFar()).toMatchObject([{ kind: 'pipeline-setup-discarded', setupId: 'S7' }]);
  });

  test('a move naming a record that is not the open one refuses no-setup-open', () => {
    const { board } = openedBoard();

    expect(refusalDetailOf(() => board.openSetupStep('S7', 'research', AT))).toEqual({ reason: 'no-setup-open', setupId: 'S7' });
  });

  test.each(['committing', 'held'] as const)('while an Apply is %s, every move refuses pipeline-apply-pending', (state) => {
    const { board } = openedBoard();
    const setup = openSetupOf(board) as PipelineSetup;
    setup.applyRequest = {
      draftRevision: 0, resumesBoard: false, through: 'command-line', commitJobId: null, state, reason: null
    };

    for (const move of [
      () => board.setSetupBilling('S1', { mode: 'subscription' }, EVERY_BILLING_MODE_OFFERED, AT),
      () => board.continueSetupStep('S1', 'research', KEYS_SET, AT),
      () => board.openSetupStep('S1', 'billing', AT),
      () => board.answerSetupQuestion('S1', 'Q1', { text: 'Yes' }, AT),
      () => board.startOverSetup('S1', AT),
    ]) expect(refusalDetailOf(move)).toEqual({ reason: 'pipeline-apply-pending', setupId: 'S1' });
  });

  test('a start over removes the record and its draft', () => {
    const { board, setupId } = openedBoard();

    board.startOverSetup(setupId, AT);

    expect([board.pipelineSetup(), board.pipelineDraft()]).toEqual([null, null]);
  });
});

describe('Continue and its hold', () => {
  test('the walk passes billing, research, constitution and pipeline to apply, each step shown as it opens', () => {
    const { board, setupId } = openedBoard({ ...FIRST_SETUP, billing: null });
    board.setSetupBilling(setupId, { mode: 'subscription' }, EVERY_BILLING_MODE_OFFERED, AT);
    board.continueSetupStep(setupId, 'billing', KEYS_SET, AT);
    withAnAgent(board, setupId);
    for (const step of ['research', 'constitution', 'pipeline'] as const) finished(board, setupId, step);

    expect(openSetupOf(board)).toMatchObject({
      stepStates: {
        billing: 'done', research: 'done', constitution: 'done', pipeline: 'done', apply: 'in-progress'
      },
      currentStep: 'apply',
      shownStep:   'apply',
    });
    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'apply', KEYS_SET, AT))).toEqual({ reason: 'setup-step-not-continued', setupId, step: 'apply' });
  });

  test.each<[string, PipelineSetupOpening, BillingKeyReadingOf, SetupContinueHold]>([
    ['no agent', { ...FIRST_SETUP, agent: null, billing: null }, KEYS_SET, { kind: 'no-agent-program' }],
    ['no billing', { ...FIRST_SETUP, billing: null }, KEYS_SET, { kind: 'billing-not-chosen' }],
  ])('Billing with %s holds its Continue with that hold', (_case, opening, keys, hold) => {
    const { board, setupId } = openedBoard(opening);

    expect(board.setupContinueHoldOf(openSetupOf(board), 'billing', keys)).toEqual(hold);
    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'billing', keys, AT))).toEqual({
      reason: 'setup-continue-held', setupId, step: 'billing', hold
    });
  });

  test('Billing by API key holds its Continue while the key is not set, and lets it pass once it is', () => {
    const { board, setupId } = openedBoard({ ...FIRST_SETUP, billing: null });
    board.setSetupBilling(setupId, { mode: 'api', maxBudgetUsd: 5 }, EVERY_BILLING_MODE_OFFERED, AT);

    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'billing', KEY_NOT_SET, AT))).toEqual({
      reason: 'setup-continue-held', setupId, step: 'billing', hold: { kind: 'api-key-not-set', keyVariableName: 'EXAMPLE_AGENT_KEY' }
    });
    board.continueSetupStep(setupId, 'billing', KEYS_SET, AT);
    expect(openSetupOf(board).currentStep).toBe('research');
  });

  test('a cap that is not above zero refuses billing-cap-not-positive, and a stored one that is not holds Billing with cap-invalid', () => {
    const { board, setupId } = openedBoard({ ...FIRST_SETUP, billing: null });
    expect(refusalDetailOf(() => board.setSetupBilling(setupId, { mode: 'api', maxBudgetUsd: 0 }, EVERY_BILLING_MODE_OFFERED, AT)))
      .toEqual({ reason: 'billing-cap-not-positive', maxBudgetUsd: 0 });

    const setup = openSetupOf(board) as PipelineSetup;
    setup.billing = { mode: 'api', maxBudgetUsd: -1 };
    expect(board.setupContinueHoldOf(setup, 'billing', KEYS_SET)).toEqual({ kind: 'cap-invalid' });
  });

  test('a step of the agent\'s is held while no agent started, while it works, and once it stopped, each by its step\'s work', () => {
    const { board, setupId } = openedBoard();
    const holdOf = (step: 'research' | 'constitution' | 'pipeline'): unknown => board.setupContinueHoldOf(openSetupOf(board), step, KEYS_SET);

    expect(holdOf('research')).toEqual({ kind: 'agent-not-started' });
    const agentJobId = withAnAgent(board, setupId);
    expect([holdOf('research'), holdOf('constitution'), holdOf('pipeline')]).toEqual([
      { kind: 'agent-reading' }, { kind: 'agent-writing' }, { kind: 'agent-proposing' },
    ]);
    board.endJob(agentJobId, { outcome: 'stopped' }, AT);
    expect(holdOf('research')).toEqual({ kind: 'agent-stopped' });
  });

  test('an open question of the step holds its Continue with their count, and the agent\'s word lets it pass once every one is answered', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    for (const question of ['Is the type check a gate?', 'Is the lint a gate?']) {
      board.askSetupQuestion(setupId, {
        step: 'research', subject: null, question, context: '', optionTexts: ['Yes', 'No'], recommendedLetters: ['a'], multiple: false
      }, AT);
    }
    board.suggestSetupStepReady(setupId, 'research', AT);

    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'research', KEYS_SET, AT))).toEqual({
      reason: 'setup-continue-held', setupId, step: 'research', hold: { kind: 'questions-open', count: 2 }
    });
    board.answerSetupQuestion(setupId, 'Q1', { letters: ['a'] }, AT);
    board.answerSetupQuestion(setupId, 'Q2', { letters: ['b'] }, AT);
    board.continueSetupStep(setupId, 'research', KEYS_SET, AT);
    expect(openSetupOf(board).currentStep).toBe('constitution');
  });

  test('a later finding, question or change by the agent takes the agent\'s word on its step back', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    board.suggestSetupStepReady(setupId, 'research', AT);
    board.recordFinding(setupId, {
      topic: 'scripts', label: 'Tests', value: 'bun test', sourcePaths: ['package.json'], script: null
    }, AT);
    expect(board.setupContinueHoldOf(openSetupOf(board), 'research', KEYS_SET)).toEqual({ kind: 'agent-reading' });

    board.suggestSetupStepReady(setupId, 'research', AT);
    board.continueSetupStep(setupId, 'research', KEYS_SET, AT);
    board.suggestSetupStepReady(setupId, 'constitution', AT);
    board.editPipelineDraft({
      by:                          'pipeline-agent',
      through:                     'command-line',
      revision:                    null,
      edits:                       [{ kind: 'write-board-document', document: { kind: 'constitution' }, markdown: '# Example Agency\n' }],
      boardDocumentsOnTheMainLine: [{ document: { kind: 'constitution' }, onMainLine: null }],
    }, () => null, AT);
    expect(openSetupOf(board).readyToContinue).toEqual([]);
  });

  test('Continue of a step that is not current refuses setup-step-not-current', () => {
    const { board, setupId } = openedBoard();

    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'constitution', KEYS_SET, AT))).toEqual({
      reason: 'setup-step-not-current', setupId, step: 'constitution', currentStep: 'research'
    });
  });
});

describe('the step shown', () => {
  test('Back and a finished step\'s link show a step already reached, as it was left, and change no step\'s state', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    finished(board, setupId, 'research');
    const statesBefore = structuredClone(openSetupOf(board).stepStates);

    const { logged } = board.openSetupStep(setupId, 'billing', LATER);

    expect(openSetupOf(board)).toMatchObject({
      shownStep: 'billing', leftAt: LATER, currentStep: 'constitution', stepStates: statesBefore
    });
    expect(logged.map((record) => [record.kind, record.fields])).toEqual([['pipeline-setup-step-opened', { step: 'billing' }]]);
    expect(refusalDetailOf(() => board.openSetupStep(setupId, 'pipeline', AT))).toEqual({ reason: 'setup-step-not-reached', setupId, step: 'pipeline' });
  });

  test('Continue of a finished step shown before the current one shows the next, with no hold and no state moved', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    finished(board, setupId, 'research');
    board.openSetupStep(setupId, 'research', AT);

    board.continueSetupStep(setupId, 'research', KEYS_SET, LATER);

    expect(openSetupOf(board)).toMatchObject({ shownStep: 'constitution', currentStep: 'constitution', leftAt: LATER });
  });

  test('User\'s answer on an earlier step reopens it: it is shown, later done steps need a recheck, and their drafts are kept', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    board.askSetupQuestion(setupId, {
      step: 'research', subject: null, question: 'Is the type check a gate?', context: '', optionTexts: ['Yes', 'No'], recommendedLetters: ['a'], multiple: false
    }, AT);
    board.answerSetupQuestion(setupId, 'Q1', { letters: ['a'] }, AT);
    finished(board, setupId, 'research');
    finished(board, setupId, 'constitution');

    const { logged } = board.answerSetupQuestion(setupId, 'Q1', { letters: ['b'] }, LATER);

    expect(openSetupOf(board)).toMatchObject({
      currentStep: 'research',
      shownStep:   'research',
      stepStates:  {
        research: 'in-progress', constitution: 'needs-recheck', pipeline: 'in-progress', apply: 'not-started'
      },
    });
    expect(logged.map((record) => record.kind)).toEqual(['pipeline-setup-step-moved', 'pipeline-question-answered']);
  });

  test('User\'s change of the setup\'s draft at Apply reopens the Pipeline step, to which the change belongs', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    for (const step of ['research', 'constitution', 'pipeline'] as const) finished(board, setupId, step);

    board.editPipelineDraft({
      by: 'user', through: 'api', revision: null, edits: [{ kind: 'set-review-phase', enabled: true }]
    }, () => null, AT);

    expect(openSetupOf(board)).toMatchObject({ currentStep: 'pipeline', shownStep: 'pipeline', stepStates: { constitution: 'done', pipeline: 'in-progress' } });
  });

  test('a resume moves the snapshot and asks for a recheck of research and of each finding naming a changed path', () => {
    const { board, setupId } = openedBoard();
    withAnAgent(board, setupId);
    board.recordFinding(setupId, {
      topic: 'scripts', label: 'Tests', value: 'bun test', sourcePaths: ['package.json'], script: null
    }, AT);
    board.recordFinding(setupId, {
      topic: 'continuous-integration', label: 'CI', value: null, sourcePaths: ['.github/workflows/ci.yml'], script: null
    }, AT);
    finished(board, setupId, 'research');

    const { setup } = board.resumeSetup(setupId, 'f0e1d2c3', ['package.json'], AT);

    expect(setup.snapshotCommit).toBe('f0e1d2c3');
    expect(setup.stepStates.research).toBe('needs-recheck');
    expect(setup.findings.map((finding) => [finding.findingId, finding.needsRecheck])).toEqual([['F1', true], ['F2', false]]);
  });
});

describe('the setup\'s draft beside the record', () => {
  test('a gate verb during a setup edits the setup\'s draft and applies no version', () => {
    const { board } = openedBoard();

    board.addGate({ name: 'tests', run: 'bun test' }, AT, ['build']);

    expect(board.pipelineVersions()).toEqual([]);
    expect(board.pipelineDraft()).toMatchObject({ purpose: 'setup', changes: [{ by: 'user', through: 'command-line', editKinds: ['define-gate', 'save-gate-step'] }] });
  });

  test('an update, a discard and a rollback are refused while the setup is open', () => {
    const { board } = openedBoard();

    expect(refusalDetailOf(() => board.discardPipelineDraft(AT))).toEqual({ reason: 'setup-in-progress', setupId: 'S1' });
    expect(refusalDetailOf(() => board.updatePipeline({ through: 'api', appliesUnchangedFirstDraft: false }, AT))).toEqual({ reason: 'setup-in-progress', setupId: 'S1' });
    expect(refusalDetailOf(() => board.rollBackPipeline(1, { through: 'api', discardsDraft: true }, AT))).toEqual({ reason: 'setup-in-progress', setupId: 'S1' });
  });

});

describe('questions', () => {
  const ASKING = {
    step: 'pipeline', subject: { kind: 'gate', reference: 'test' }, question: 'Run the tests on merge?', context: 'Example', multiple: false
  } as const;

  test.each<[readonly string[], readonly string[], boolean, BoardRefusalDetail]>([
    [['Only'], ['a'], false, {
      reason: 'setup-question-option-count', optionCount: 1, minimum: 2, maximum: 4
    }],
    [['a', 'b', 'c', 'd', 'e'], ['a'], false, {
      reason: 'setup-question-option-count', optionCount: 5, minimum: 2, maximum: 4
    }],
    [['Yes', 'No'], [], false, { reason: 'setup-question-without-recommendation' }],
    [['Yes', 'No'], ['c'], false, { reason: 'unknown-setup-option-letters', unknownLetters: ['c'], optionLetters: ['a', 'b'] }],
    [['Yes', 'No'], ['a', 'b'], false, { reason: 'several-letters-on-single-select-setup-question', letters: ['a', 'b'] }],
  ])('options %o recommending %o refuse with their reason', (optionTexts, recommendedLetters, multiple, refusal) => {
    const { board, setupId } = openedBoard();

    expect(refusalDetailOf(() => board.askSetupQuestion(setupId, {
      ...ASKING, optionTexts, recommendedLetters, multiple
    }, AT))).toEqual(refusal);
  });

  test('an answer is kept as letters or as free text, and answering again replaces it', () => {
    const { board, setupId } = openedBoard();
    board.askSetupQuestion(setupId, { ...ASKING, optionTexts: ['Yes', 'No'], recommendedLetters: ['a'] }, AT);

    board.answerSetupQuestion(setupId, 'Q1', { letters: ['b'] }, AT);
    expect(openSetupOf(board).questions[0]?.answer).toEqual({ letters: ['b'], answeredAt: AT });
    const { logged } = board.answerSetupQuestion(setupId, 'Q1', { text: 'Only on the merge phase' }, AT);

    expect(openSetupOf(board).questions[0]?.answer).toEqual({ text: 'Only on the merge phase', answeredAt: AT });
    expect(logged.map((record) => record.fields)).toEqual([{ questionId: 'Q1', answer: 'Only on the merge phase' }]);
    expect(refusalDetailOf(() => board.answerSetupQuestion(setupId, 'Q9', { text: 'x' }, AT))).toEqual({ reason: 'unknown-setup-question', setupId, questionId: 'Q9' });
    for (const reply of [{ letters: [] }, { text: ' ' }]) {
      expect(refusalDetailOf(() => board.answerSetupQuestion(setupId, 'Q1', reply, AT))).toEqual({ reason: 'empty-setup-answer', setupId, questionId: 'Q1' });
    }
  });
});

describe('the write the hold makes', () => {
  test('a move writes the record, a start over removes it, and a refused move writes nothing', () => {
    const { board, setupId } = openedBoard();
    expect(board.pipelineSetupWrite()).toMatchObject({ write: 'record' });

    board.startOverSetup(setupId, AT);

    expect(board.pipelineSetupWrite()).toEqual({ write: 'removed' });
    expect(board.pipelineSetup()).toBeNull();
    expect(boardFixture().board.pipelineSetupWrite()).toEqual({ write: 'unchanged' });
  });
});
