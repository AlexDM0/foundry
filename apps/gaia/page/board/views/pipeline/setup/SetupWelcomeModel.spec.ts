/**
 * The setup welcome's model: the title, the steps a setup with no record walks, the agent line and the tickets line.
 */
import { describe, expect, test } from 'bun:test';

import { SETUP_STEPS }                                                           from '../../../../shared/constants/SetupSteps.ts';
import { EXAMPLE_AGENT_PROGRAM_PATH, exampleBoardAgent, nothingFoundBoardAgent } from '../../../testing/AgentFixture.ts';
import { SetupWelcomeModel }                                                     from './SetupWelcomeModel.ts';

describe('the title', () => {
  test('names the project, and the pipeline when the forge has no project name', () => {
    expect(SetupWelcomeModel.titleOf('Example Agency')).toBe('Set up Example Agency\'s pipeline');
    expect(SetupWelcomeModel.titleOf('')).toBe('Set up the pipeline');
  });
});

describe('the steps', () => {
  test('are the steps a setup with no record walks, numbered in order, Billing first and current', () => {
    const rows = SetupWelcomeModel.stepRowsOf();
    expect(rows.map((row) => row.step)).toEqual([...SETUP_STEPS]);
    expect(rows.map((row) => row.position)).toEqual(rows.map((_row, index) => index + 1));
    expect(rows.filter((row) => row.isCurrent).map((row) => row.step)).toEqual(['billing']);
  });

  test('each says what it decides in one line', () => {
    expect(SetupWelcomeModel.stepRowsOf()[0]).toEqual({
      step: 'billing', position: 1, label: 'Billing', summary: 'The coding agent every job runs, and how its work is paid for.', isCurrent: true
    });
  });
});

describe('the agent line', () => {
  test('says where forge found this machine\'s program, by the vendor\'s name', () => {
    expect(SetupWelcomeModel.agentLineOf(exampleBoardAgent())).toEqual({ programIsFound: true, text: 'Example Agent found at', path: EXAMPLE_AGENT_PROGRAM_PATH });
  });

  test('says forge found none, and where it is chosen, while no program is there', () => {
    const text = 'Forge found no Example Agent program yet. You choose it at Billing.';
    expect(SetupWelcomeModel.agentLineOf(nothingFoundBoardAgent())).toEqual({ programIsFound: false, text });
  });
});

describe('the waiting tickets', () => {
  test('count the committed tickets, and say nothing while none waits', () => {
    expect(SetupWelcomeModel.waitingTicketsTextOf([{ status: 'committed' }, { status: 'committed' }, { status: 'in-progress' }]))
      .toBe('2 tickets wait for a pipeline; none of them builds yet.');
    expect(SetupWelcomeModel.waitingTicketsTextOf([{ status: 'in-progress' }])).toBeNull();
  });
});
