/**
 * Billing in the setup's frame against fake controls: the agent found with "Change", the ways it bills saved as they are chosen, the frame's
 * Continue saving the shown choice while the record holds another, also on a Billing opened again, and each state Billing shows in place
 * from forge's hold, its words beside Continue: no agent program, the key not set, an invalid cap.
 */
import {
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

import type { BoardDocument }                                                     from '../../../../@types/board/BoardDocument.ts';
import type { BoardPipelineSetupDocument, BoardSetupRecordDocument }              from '../../../../@types/board/BoardPipelineDocuments.ts';
import { EXAMPLE_AGENT_KEY_VARIABLE_NAME }                                        from '../../../testing/AgentFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }                       from '../../../testing/FakeControls.ts';
import { onBoard }                                                                from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, type PipelineFixtureName } from '../../../testing/PipelineFixture.ts';
import { PipelineView }                                                           from '../PipelineView.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const BILLING_ROUTE = { tab: 'pipeline', item: 'setup/billing' } as const;

const CONTINUE = {
  ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'billing', move: 'continue'
} as const;

function boardWithSetup(name: PipelineFixtureName, setupChanges: Partial<BoardPipelineSetupDocument>, recordChanges: Partial<BoardSetupRecordDocument> = {}): BoardDocument {
  const board = pipelineBoardStateOf(name);
  const { setup } = board.pipeline;
  if (setup === null) throw new Error(`the fixture ${name} has no setup`);
  return { ...board, pipeline: { ...board.pipeline, setup: { ...setup, ...setupChanges, record: { ...setup.record, ...recordChanges } } } };
}

function renderBilling(board: BoardDocument) {
  const controls = fakeControls();
  controls.render(onBoard(<PipelineView facts={board} route={BILLING_ROUTE} {...pipelineViewServicesOf()} />));
  return controls;
}

function continueButton(): HTMLButtonElement {
  return screen.getByRole('button', { name: 'Continue to research' }) as HTMLButtonElement;
}

describe('Billing', () => {
  test('asks how agents are paid for, with the agent found and the subscription chosen by default', () => {
    renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    expect(screen.getByRole('heading', { name: 'How are your agents paid for?' })).toBeDefined();
    expect(screen.getByText('Example Agent')).toBeDefined();
    expect(screen.getByText('Found')).toBeDefined();
    const group = screen.getByRole('radiogroup', { name: 'How agents are paid for' });
    expect((within(group).getByLabelText('Subscription') as HTMLInputElement).checked).toBe(true);
    expect(within(group).getByText('Default')).toBeDefined();
    expect(within(group).getByText('Agents run on this machine\'s Example Agent login. Usage counts against the plan\'s limits.')).toBeDefined();
    expect(within(group).getByText('Billed to the API key in Hephaestus\'s environment. The key is never stored.')).toBeDefined();
    expect(within(group).getByText(EXAMPLE_AGENT_KEY_VARIABLE_NAME)).toBeDefined();
  });

  test('the cap per launch is optional, says none, and is disabled while the subscription is chosen', () => {
    renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    const cap = screen.getByLabelText('Cap per launch') as HTMLInputElement;
    expect([cap.disabled, cap.placeholder]).toEqual([true, 'none']);
    expect(screen.getByText('Optional')).toBeDefined();
    expect(screen.getByText('US$')).toBeDefined();
  });

  test('choosing the API key saves it at once, and a cap is saved once its field is left', async () => {
    const controls = renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    await clickSettled(screen.getByLabelText('API key'));
    const cap = screen.getByLabelText('Cap per launch') as HTMLInputElement;
    expect(cap.disabled).toBe(false);
    fireEvent.change(cap, { target: { value: '2.50' } });
    fireEvent.blur(cap);
    await clickSettled(cap);
    expect(controls.sent).toEqual([
      {
        ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'api', maximumBudgetDollars: null }
      },
      {
        ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'api', maximumBudgetDollars: 2.5 }
      },
    ]);
  });

  test('Continue saves the default the record does not hold yet, continues, and opens the research', async () => {
    const controls = renderBilling(boardWithSetup('A0b-at-billing', { continueHold: { kind: 'billing-not-chosen' } }));
    await clickSettled(continueButton());
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'subscription' }
    }, CONTINUE]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/research');
  });

  test('a record that holds the chosen billing only continues', async () => {
    const controls = renderBilling(pipelineBoardStateOf('A0b-at-billing-api'));
    expect((screen.getByLabelText('API key') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Cap per launch') as HTMLInputElement).value).toBe('20');
    await clickSettled(continueButton());
    expect(controls.sent).toEqual([CONTINUE]);
  });

  test('"Change the agent" opens the vendor and the program in a dialog', async () => {
    renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    await clickSettled(screen.getByRole('button', { name: 'Change the agent' }));
    const dialog = screen.getByRole('dialog', { name: 'Change the agent' });
    expect(within(dialog).getByRole('region', { name: 'The agent\'s vendor' })).toBeDefined();
    expect(within(dialog).getByRole('region', { name: 'The Example Agent program' })).toBeDefined();
  });

  test('with no agent stored, the dialog shows the program forge found chosen, and "Done" keeps it for the setup', async () => {
    const agentNotFound = { cause: 'no-machine-program', programPath: null } as const;
    const board = boardWithSetup('A0b-at-billing', { continueHold: { kind: 'no-agent-program' } }, { agent: null, agentNotFound });
    const foundNotKept = {
      ...board,
      agent: {
        ...board.agent, choice: null, machineProgramPath: null, programPath: null, check: null
      }
    };
    const controls = renderBilling(foundNotKept);
    await clickSettled(screen.getByRole('button', { name: 'Change the agent' }));
    const dialog = screen.getByRole('dialog', { name: 'Change the agent' });
    expect((within(dialog).getByLabelText('This machine\'s Example Agent') as HTMLInputElement).checked).toBe(true);
    await clickSettled(within(dialog).getByRole('button', { name: 'Done' }));
    expect(controls.sent.map((command) => command.kind)).toEqual(['machine-agent-program-set', 'pipeline-setup-agent']);
  });

  test('with an agent stored, "Done" only closes the dialog', async () => {
    const controls = renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    await clickSettled(screen.getByRole('button', { name: 'Change the agent' }));
    await clickSettled(within(screen.getByRole('dialog', { name: 'Change the agent' })).getByRole('button', { name: 'Done' }));
    expect(controls.sent).toEqual([]);
    expect(screen.queryByRole('dialog', { name: 'Change the agent' })).toBeNull();
  });

  test('a refused billing shows forge\'s sentence', async () => {
    const controls = renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    controls.answerNextWith({ verdict: 'refused', refusal: 'Example refusal of the billing.' });
    await clickSettled(screen.getByLabelText('API key'));
    expect(screen.getByText('Example refusal of the billing.')).toBeDefined();
  });
});

describe('Billing in place', () => {
  test('with no agent program found, the fact says so with "Change", and the choice is disabled with Continue', () => {
    renderBilling(boardWithSetup('A0b-at-billing', { continueHold: { kind: 'no-agent-program' } }, { agentNotFound: { cause: 'not-found', programPath: null } }));
    expect(screen.getByText('No agent program found')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Change the agent' })).toBeDefined();
    expect((screen.getByLabelText('Subscription') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('API key') as HTMLInputElement).disabled).toBe(true);
    expect(continueButton().disabled).toBe(true);
    expect(screen.getByText('Install Example Agent to continue')).toBeDefined();
  });

  test('with the API key chosen and not set, "Not set" stands beside its variable with what to do', () => {
    renderBilling(boardWithSetup('A0b-at-billing-api', {
      continueHold: { kind: 'api-key-not-set', keyVariableName: EXAMPLE_AGENT_KEY_VARIABLE_NAME },
      billingKey:   { keyVariableName: EXAMPLE_AGENT_KEY_VARIABLE_NAME, isSet: false },
    }));
    expect(screen.getByText('Not set')).toBeDefined();
    expect(screen.getByText(`Hephaestus's environment has no ${EXAMPLE_AGENT_KEY_VARIABLE_NAME}. Set it and restart Hephaestus.`)).toBeDefined();
    expect(continueButton().disabled).toBe(true);
    expect(screen.getByText('Set the API key to continue')).toBeDefined();
  });

  test('a key that is set shows no "Not set"', () => {
    renderBilling(boardWithSetup('A0b-at-billing-api', { billingKey: { keyVariableName: EXAMPLE_AGENT_KEY_VARIABLE_NAME, isSet: true } }));
    expect(screen.queryByText('Not set')).toBeNull();
  });

  test('a cap forge holds as invalid is outlined with aria-invalid and says what to enter', () => {
    renderBilling(boardWithSetup('A0b-at-billing', { continueHold: { kind: 'cap-invalid' } }, { billing: { mode: 'api', maximumBudgetDollars: 0 } }));
    const cap = screen.getByLabelText('Cap per launch') as HTMLInputElement;
    expect(cap.value).toBe('0');
    expect(cap.getAttribute('aria-invalid')).toBe('true');
    const refusal = screen.getByText('Enter an amount above 0, such as 5 or 2.50.');
    expect(cap.getAttribute('aria-describedby')).toBe(refusal.id);
    expect(continueButton().disabled).toBe(true);
    expect(screen.getByText('Fix the cap to continue')).toBeDefined();
  });

  test('a cap typed that is no number is invalid at once and is not sent', async () => {
    const controls = renderBilling(pipelineBoardStateOf('A0b-at-billing-api'));
    const cap = screen.getByLabelText('Cap per launch') as HTMLInputElement;
    fireEvent.change(cap, { target: { value: 'five' } });
    fireEvent.blur(cap);
    await clickSettled(cap);
    expect(cap.getAttribute('aria-invalid')).toBe('true');
    expect(controls.sent).toEqual([]);
    expect(continueButton().disabled).toBe(true);
  });
});

describe('Billing opened again past billing', () => {
  const reopened = (): BoardDocument => boardWithSetup('A0b-running', {}, { shownStep: 'billing' });

  test('has no "Back", and its Continue opens the research with nothing held', async () => {
    const controls = renderBilling(reopened());
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await clickSettled(continueButton());
    expect(controls.sent).toEqual([CONTINUE]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/research');
  });

  test('a billing change is saved to the record as it is chosen', async () => {
    const controls = renderBilling(reopened());
    await clickSettled(screen.getByLabelText('API key'));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'api', maximumBudgetDollars: null }
    }]);
  });

  test('the pipeline agent\'s panel says it starts when Billing continues, its composer closed', () => {
    renderBilling(pipelineBoardStateOf('A0b-at-billing'));
    const panel = screen.getByRole('complementary', { name: 'Pipeline agent' });
    expect(within(panel).getByText('Not started')).toBeDefined();
    expect(within(panel).getByText('It starts when you continue.')).toBeDefined();
    expect((within(panel).getByRole('textbox', { name: 'Message the pipeline agent' }) as HTMLTextAreaElement).disabled).toBe(true);
  });
});
