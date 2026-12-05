/**
 * The setup frame's model. What matters: each step's question and help; the resume line only for a day before today; words for every hold;
 * Continue held by forge or the step's own form, whose commands go first on any step, showing the next from a finished step shown before
 * the walk's, none on Apply; "Back" to the step before, none on Billing, held while an Apply is under way.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardCommandDocument }                                 from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument, BoardSetupRecordDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                                       from '../../../../@types/board/BoardVocabulary.ts';
import { SENT_COMMAND_VERSION }                                      from '../../../testing/FakeControls.ts';
import { pipelineBoardStateOf }                                      from '../../../testing/PipelineFixture.ts';
import { TimeUtil }                                                  from '../../../utils/TimeUtil.ts';
import { SetupFrameModel }                                           from './SetupFrameModel.ts';

function researchSetup(
  recordChanges: Partial<BoardSetupRecordDocument> = {},
  setupChanges: Partial<BoardPipelineSetupDocument> = {},
): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  if (setup === null) throw new Error('The fixture A1 has no setup.');
  return { ...setup, ...setupChanges, record: { ...setup.record, shownStep: 'research', ...recordChanges }, };
}

const openMove = (step: BoardSetupStep): BoardCommandDocument => ({
  ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step, move: 'open'
});

const continueMove = (step: BoardSetupStep): BoardCommandDocument => ({
  ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step, move: 'continue'
});

describe('the title', () => {
  test('each step asks its one question, with its help behind "About <step>"', () => {
    expect((['billing', 'research', 'constitution', 'pipeline', 'apply'] as const).map((step) => [SetupFrameModel.questionOf(step), SetupFrameModel.helpOf(step).label]))
      .toEqual([
        ['How are your agents paid for?', 'About billing'],
        ['Did the agent read your repository right?', 'About the research'],
        ['Are these the rules every agent works by?', 'About the constitution'],
        ['Is this how every ticket should travel?', 'About the pipeline'],
        ['Apply this pipeline?', 'About applying'],
      ]);
  });
});

describe('the resume line', () => {
  const slices = TimeUtil.timestampSlicesOf(pipelineBoardStateOf('A1'));

  test('names the day the step was left when that day is before today', () => {
    expect(SetupFrameModel.resumeLineOf('2026-11-28T16:05:00+01:00', '2026-12-01', slices)).toBe('You left off here on 28 November.');
  });

  test('says nothing for a step left today', () => {
    expect(SetupFrameModel.resumeLineOf('2026-12-01T08:00:00', '2026-12-01', slices)).toBeNull();
  });
});

describe('the hold', () => {
  test('words every hold forge serves', () => {
    const holds = [
      { kind: 'agent-not-started' },
      { kind: 'agent-reading' },
      { kind: 'agent-writing' },
      { kind: 'agent-proposing' },
      { kind: 'questions-open', count: 1 },
      { kind: 'questions-open', count: 2 },
      { kind: 'agent-stopped' },
      { kind: 'no-agent-program' },
      { kind: 'billing-not-chosen' },
      { kind: 'api-key-not-set', keyVariableName: 'EXAMPLE_API_KEY' },
      { kind: 'cap-invalid' },
    ] as const;
    expect(holds.map((hold) => SetupFrameModel.holdTextOf(hold, 'Example Agent'))).toEqual([
      'Start the agent to continue',
      'The agent is still reading',
      'The agent is still writing',
      'The agent is still proposing',
      'Answer 1 question to continue',
      'Answer 2 questions to continue',
      'Start the agent again to continue',
      'Install Example Agent to continue',
      'Choose how agents are paid for to continue',
      'Set the API key to continue',
      'Fix the cap to continue',
    ]);
  });
});

describe('Continue', () => {
  test('on the step the walk stands at it is held with forge\'s words while forge holds it', () => {
    const held = researchSetup({}, { continueHold: { kind: 'agent-reading' } });
    expect(SetupFrameModel.continuePrimaryOf(held, 'research', 'Example Agent'))
      .toEqual({ label: 'Continue to constitution', move: null, holdText: 'The agent is still reading' });
  });

  test('with no hold it finishes the step and shows the next', () => {
    const route = { tab: 'pipeline', item: 'setup/constitution' } as const;
    expect(SetupFrameModel.continuePrimaryOf(researchSetup(), 'research', 'Example Agent'))
      .toEqual({ label: 'Continue to constitution', move: { route, commands: [continueMove('research')] }, holdText: null });
  });

  test('a step\'s own form stands in for forge\'s hold, and its commands go first', () => {
    const held = researchSetup({}, { continueHold: { kind: 'billing-not-chosen' } });
    const billingSave: BoardCommandDocument = {
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'subscription' }
    };
    const released = SetupFrameModel.continuePrimaryOf(held, 'research', 'Example Agent', { commandsBefore: [billingSave], holdText: null });
    expect(released?.move?.commands).toEqual([billingSave, continueMove('research')]);
    expect(SetupFrameModel.continuePrimaryOf(researchSetup(), 'research', 'Example Agent', { commandsBefore: [], holdText: 'Fix the cap to continue' })?.holdText)
      .toBe('Fix the cap to continue');
  });

  test('on a finished step shown before the walk\'s step it shows the next, never held', () => {
    const backAtBilling = researchSetup({ shownStep: 'billing' }, { continueHold: { kind: 'agent-reading' } });
    const route = { tab: 'pipeline', item: 'setup/research' } as const;
    expect(SetupFrameModel.continuePrimaryOf(backAtBilling, 'billing', 'Example Agent'))
      .toEqual({ label: 'Continue to research', move: { route, commands: [continueMove('billing')] }, holdText: null });
  });

  test('on a finished step shown before the walk\'s step, the step\'s own form still saves first and holds while it is invalid', () => {
    const backAtBilling = researchSetup({ shownStep: 'billing' });
    const billingSave: BoardCommandDocument = {
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'subscription' }
    };
    expect(SetupFrameModel.continuePrimaryOf(backAtBilling, 'billing', 'Example Agent', { commandsBefore: [billingSave], holdText: null })?.move?.commands)
      .toEqual([billingSave, continueMove('billing')]);
    expect(SetupFrameModel.continuePrimaryOf(backAtBilling, 'billing', 'Example Agent', { commandsBefore: [], holdText: 'Fix the cap to continue' }))
      .toEqual({ label: 'Continue to research', move: null, holdText: 'Fix the cap to continue' });
  });

  test('Apply has no Continue', () => {
    expect(SetupFrameModel.continuePrimaryOf(researchSetup(), 'apply', 'Example Agent')).toBeNull();
  });
});

describe('Back', () => {
  test('opens the step before, and Billing has none', () => {
    expect(SetupFrameModel.backMoveOf(researchSetup(), 'research')).toEqual({ route: { tab: 'pipeline', item: 'setup/billing' }, commands: [openMove('billing')] });
    expect(SetupFrameModel.backMoveOf(researchSetup(), 'billing')).toBeNull();
  });

  test('is held while an Apply is under way, not after a refused one', () => {
    const applyState = {
      draftRevision: 7, resumesBoard: true, reason: null, blockingFiles: [], ticketIdHoldingMain: null
    } as const;
    expect(SetupFrameModel.backIsHeld(researchSetup({}, { applyState: { ...applyState, state: 'committing' } }))).toBe(true);
    expect(SetupFrameModel.backIsHeld(researchSetup({}, { applyState: { ...applyState, state: 'refused' } }))).toBe(false);
    expect(SetupFrameModel.backIsHeld(researchSetup())).toBe(false);
  });
});
