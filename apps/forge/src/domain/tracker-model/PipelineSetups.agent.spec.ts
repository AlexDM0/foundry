/**
 * The forge's agent and the billing it decides, on the Board: a first setup holds at the billing step until the record holds a billing the
 * agent's vendor bills by; a change of agent never keeps a billing its new vendor does not offer; Apply stores both; and a launch refused
 * for the agent's program stands on its job, logged once, until it is tried again.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, refusalDetailOf }                                         from '../../testing/BoardFixtures.ts';
import { EVERY_BILLING_MODE_OFFERED, EXAMPLE_PIPELINE_AGENT }                    from '../../testing/ExamplePipelineAgent.ts';
import { appliedPipelineShapeOf }                                                from '../../testing/PipelineRecordsOfPipeline.ts';
import { storedShapeOf }                                                         from '../../testing/PipelineRecordsOfPipeline.ts';
import type { Pipeline, PipelineAgent }                                          from './@types/Pipeline.ts';
import type { BillingKeyReadingOf, OfferedBillingModesOf, PipelineSetupOpening } from './@types/PipelineSetup.ts';
import type { Board }                                                            from './Board.ts';
import { jobFixture }                                                            from './testing/LifecycleFixtures.ts';
import { PipelineUtil }                                                          from './utils/PipelineUtil.ts';

const AT = '2026-11-24T10:00:00+01:00';

const WITHOUT_BILLING: PipelineSetupOpening = {
  agent:                      EXAMPLE_PIPELINE_AGENT,
  agentNotFound:              null,
  billing:                    null,
  offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
  replacesUnreadablePipeline: false,
};

/** Every key reads as set. */
const KEYS_SET: BillingKeyReadingOf = () => null;

/** The agent's word on the research, then User's Continue of it. */
function researchFinished(board: Board, setupId: string): void {
  board.suggestSetupStepReady(setupId, 'research', AT);
  board.continueSetupStep(setupId, 'research', KEYS_SET, AT);
}

const PINNED_AGENT: PipelineAgent = { vendor: 'example-agent', program: { pinned: '/opt/example/bin/agent' } };

/** A vendor that bills only by its login. */
const LOGIN_ONLY_AGENT: PipelineAgent = { vendor: 'login-only-agent', program: { follows: 'machine' } };

const LOGIN_ONLY_FOR_ITS_VENDOR: OfferedBillingModesOf = (vendor) => (vendor === LOGIN_ONLY_AGENT.vendor ? ['subscription'] : ['subscription', 'api']);

const STORED_PIPELINE: Pipeline = { ...PipelineUtil.minimalPipelineOf(), agent: EXAMPLE_PIPELINE_AGENT };

describe('the agent and billing steps', () => {
  test('a setup started with its agent and no billing opens at the billing step, with research not started', () => {
    const { board } = boardFixture();
    const { setup } = board.openSetup(WITHOUT_BILLING, AT);
    expect([setup.currentStep, setup.agent, setup.billing, setup.stepStates.billing, setup.stepStates.research])
      .toEqual(['billing', EXAMPLE_PIPELINE_AGENT, null, 'in-progress', 'not-started']);
  });

  test('the billing step\'s Continue is refused while the record holds no billing, and once it holds one research opens', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup(WITHOUT_BILLING, AT).setup;
    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'billing', KEYS_SET, AT))).toEqual({
      reason: 'setup-continue-held', setupId, step: 'billing', hold: { kind: 'billing-not-chosen' }
    });

    const chosen = board.setSetupBilling(setupId, { mode: 'api', maxBudgetUsd: 4 }, EVERY_BILLING_MODE_OFFERED, AT);
    expect(chosen.logged).toEqual([{
      at: AT, kind: 'pipeline-setup-billing-set', setupId, fields: { mode: 'api', maxBudgetUsd: 4 }
    }]);
    const { setup } = board.continueSetupStep(setupId, 'billing', KEYS_SET, AT);
    expect([setup.currentStep, setup.stepStates.billing, setup.stepStates.research]).toEqual(['research', 'done', 'in-progress']);
  });

  test('a setup started with a billing too opens past the billing step', () => {
    const first = boardFixture().board.openSetup({ ...WITHOUT_BILLING, billing: { mode: 'subscription' } }, AT).setup;
    expect([first.currentStep, first.stepStates.billing, first.billing]).toEqual(['research', 'done', { mode: 'subscription' }]);
  });

  test('a billing the agent\'s vendor does not bill by is refused, at the start and on the step, and takes no setup id', () => {
    const { board, progress } = boardFixture();
    const apiStart = {
      ...WITHOUT_BILLING, agent: LOGIN_ONLY_AGENT, billing: { mode: 'api' }, offeredBillingModesOf: LOGIN_ONLY_FOR_ITS_VENDOR
    } as const;
    expect(refusalDetailOf(() => board.openSetup(apiStart, AT))).toEqual({
      reason: 'billing-not-offered', setupId: 'S1', vendor: 'login-only-agent', mode: 'api'
    });
    expect(progress.nextSetupId ?? 1).toBe(1);
    const { setupId } = board.openSetup({ ...apiStart, billing: null }, AT).setup;
    expect(refusalDetailOf(() => board.setSetupBilling(setupId, { mode: 'api' }, LOGIN_ONLY_FOR_ITS_VENDOR, AT))).toEqual({
      reason: 'billing-not-offered', setupId, vendor: 'login-only-agent', mode: 'api'
    });
  });

  test('a setup with no agent found takes no billing before an agent is chosen', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup({ ...WITHOUT_BILLING, agent: null }, AT).setup;
    expect(refusalDetailOf(() => board.setSetupBilling(setupId, { mode: 'subscription' }, EVERY_BILLING_MODE_OFFERED, AT)))
      .toEqual({ reason: 'setup-billing-before-agent', setupId });
  });

  test('a change of agent keeps a billing its vendor bills by, its cap included, and reopens no step', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup({ ...WITHOUT_BILLING, billing: { mode: 'api', maxBudgetUsd: 3 } }, AT).setup;
    const changed = board.setSetupAgent(setupId, PINNED_AGENT, EVERY_BILLING_MODE_OFFERED, AT);
    expect(changed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-agent-set']);
    expect([changed.setup.billing, changed.setup.currentStep]).toEqual([{ mode: 'api', maxBudgetUsd: 3 }, 'research']);
  });

  test('a change to an agent that does not bill that way clears the billing and asks the billing step again, later done steps rechecked', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup({ ...WITHOUT_BILLING, billing: { mode: 'api' }, offeredBillingModesOf: LOGIN_ONLY_FOR_ITS_VENDOR }, AT).setup;
    researchFinished(board, setupId);
    const changed = board.setSetupAgent(setupId, LOGIN_ONLY_AGENT, LOGIN_ONLY_FOR_ITS_VENDOR, AT);
    expect(changed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-agent-set', 'pipeline-setup-step-moved']);
    expect([changed.setup.billing, changed.setup.currentStep, changed.setup.stepStates.billing, changed.setup.stepStates.research])
      .toEqual([null, 'billing', 'in-progress', 'needs-recheck']);
    expect(refusalDetailOf(() => board.continueSetupStep(setupId, 'billing', KEYS_SET, AT))).toMatchObject({ reason: 'setup-continue-held', hold: { kind: 'billing-not-chosen' } });
  });

  test('a change at the billing step clears a billing the new vendor does not bill by and moves no step', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup(WITHOUT_BILLING, AT).setup;
    board.setSetupBilling(setupId, { mode: 'api' }, EVERY_BILLING_MODE_OFFERED, AT);
    const changed = board.setSetupAgent(setupId, LOGIN_ONLY_AGENT, LOGIN_ONLY_FOR_ITS_VENDOR, AT);
    expect(changed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-agent-set']);
    expect([changed.setup.billing, changed.setup.currentStep]).toEqual([null, 'billing']);
  });

  test('Apply stores the record\'s billing beside its agent, so every job after it launches billed that way', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup({ ...WITHOUT_BILLING, billing: { mode: 'api', maxBudgetUsd: 6 } }, AT).setup;
    board.requestApply(setupId, {
      draftRevision: 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    expect(appliedPipelineShapeOf(board)?.billing).toEqual({ mode: 'api', maxBudgetUsd: 6 });
  });

  test('a setup with no billing chosen keeps the board settings\' billing at Apply, absent staying absent', () => {
    const { board } = boardFixture();
    board.setAgent(EXAMPLE_PIPELINE_AGENT, { mode: 'api' }, EVERY_BILLING_MODE_OFFERED, AT);
    const { setupId } = board.openSetup(WITHOUT_BILLING, AT).setup;
    board.requestApply(setupId, {
      draftRevision: 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    expect(appliedPipelineShapeOf(board)?.billing).toEqual({ mode: 'api' });

    const withoutBilling = boardFixture().board;
    const { setup } = withoutBilling.openSetup(WITHOUT_BILLING, AT);
    withoutBilling.requestApply(setup.setupId, {
      draftRevision: 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    expect(appliedPipelineShapeOf(withoutBilling)).not.toHaveProperty('billing');
  });

  test('Apply stores the record\'s agent in the pipeline', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup({ ...WITHOUT_BILLING, agent: PINNED_AGENT, billing: { mode: 'subscription' } }, AT).setup;
    board.requestApply(setupId, {
      draftRevision: 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    expect(appliedPipelineShapeOf(board)?.agent).toEqual(PINNED_AGENT);
  });
});

describe('the forge\'s agent and tools', () => {
  test('the agent goes into the stored pipeline and the open record alike, and nothing else of the pipeline changes', () => {
    const { board } = boardFixture({ pipeline: STORED_PIPELINE });
    board.openSetup({ ...WITHOUT_BILLING, billing: { mode: 'subscription' } }, AT);
    const { logged } = board.setAgent(PINNED_AGENT, undefined, EVERY_BILLING_MODE_OFFERED, AT);
    expect(logged).toEqual([{ at: AT, kind: 'pipeline-agent-set', fields: { vendor: 'example-agent', program: '/opt/example/bin/agent' } }]);
    expect([appliedPipelineShapeOf(board)?.agent, board.pipelineSetup()?.agent, board.agentOfForge()]).toEqual([PINNED_AGENT, PINNED_AGENT, PINNED_AGENT]);
    expect(PipelineUtil.contentHashOf(appliedPipelineShapeOf(board) ?? STORED_PIPELINE)).toBe(PipelineUtil.contentHashOf(storedShapeOf(STORED_PIPELINE)));
  });

  test('a forge agent that does not bill the stored way is refused billing-not-offered, with nothing changed, unless a way it bills comes with it', () => {
    const stored: Pipeline = { ...STORED_PIPELINE, billing: { mode: 'api' } };
    const { board } = boardFixture({ pipeline: stored });
    expect(refusalDetailOf(() => board.setAgent(LOGIN_ONLY_AGENT, undefined, LOGIN_ONLY_FOR_ITS_VENDOR, AT))).toEqual({
      reason: 'billing-not-offered', setupId: null, vendor: 'login-only-agent', mode: 'api'
    });
    expect(appliedPipelineShapeOf(board)).toEqual(storedShapeOf(stored));
    expect(refusalDetailOf(() => board.setAgent(LOGIN_ONLY_AGENT, { mode: 'api' }, LOGIN_ONLY_FOR_ITS_VENDOR, AT))).toMatchObject({ reason: 'billing-not-offered' });

    board.setAgent(LOGIN_ONLY_AGENT, { mode: 'subscription' }, LOGIN_ONLY_FOR_ITS_VENDOR, AT);
    expect([appliedPipelineShapeOf(board)?.agent, appliedPipelineShapeOf(board)?.billing]).toEqual([LOGIN_ONLY_AGENT, { mode: 'subscription' }]);
  });

  test('a first setup\'s record beside a stored pipeline follows a forge agent that does not bill its way by asking its billing step again', () => {
    const { board } = boardFixture({ pipeline: STORED_PIPELINE });
    const { setupId } = board.openSetup({ ...WITHOUT_BILLING, billing: { mode: 'api' } }, AT).setup;
    researchFinished(board, setupId);
    const { logged } = board.setAgent(LOGIN_ONLY_AGENT, undefined, LOGIN_ONLY_FOR_ITS_VENDOR, AT);
    expect(logged.map((record) => record.kind)).toEqual(['pipeline-agent-set', 'pipeline-setup-step-moved']);
    expect([board.pipelineSetup()?.billing, board.pipelineSetup()?.currentStep]).toEqual([null, 'billing']);
  });

  test('with no version applied the board settings take the agent, and the open record with them', () => {
    const { board } = boardFixture();
    board.setAgent(PINNED_AGENT, undefined, EVERY_BILLING_MODE_OFFERED, AT);
    expect([appliedPipelineShapeOf(board), board.boardSettings()?.agent, board.agentOfForge()]).toEqual([null, PINNED_AGENT, PINNED_AGENT]);
    board.openSetup(WITHOUT_BILLING, AT);
    board.setAgent(PINNED_AGENT, undefined, EVERY_BILLING_MODE_OFFERED, AT);
    expect([appliedPipelineShapeOf(board), board.pipelineSetup()?.agent, board.agentOfForge()]).toEqual([null, PINNED_AGENT, PINNED_AGENT]);
    expect(refusalDetailOf(() => board.setAgent(LOGIN_ONLY_AGENT, { mode: 'api' }, LOGIN_ONLY_FOR_ITS_VENDOR, AT))).toMatchObject({ reason: 'billing-not-offered', setupId: 'S1' });
    expect(board.pipelineSetup()?.agent).toEqual(PINNED_AGENT);
    board.setAgent(LOGIN_ONLY_AGENT, { mode: 'subscription' }, LOGIN_ONLY_FOR_ITS_VENDOR, AT);
    expect([board.pipelineSetup()?.agent, board.pipelineSetup()?.billing]).toEqual([LOGIN_ONLY_AGENT, { mode: 'subscription' }]);
  });

  test('the tools are written with no version applied too, and null removes the list', () => {
    const unset = boardFixture().board;
    unset.setTools([{ name: 'bun', path: '/opt/example/bin/bun' }], AT);
    expect([appliedPipelineShapeOf(unset), unset.boardSettings()?.tools]).toEqual([null, [{ name: 'bun', path: '/opt/example/bin/bun' }]]);
    const { board } = boardFixture({ pipeline: STORED_PIPELINE });
    board.setTools([{ name: 'bun', path: '/opt/example/bin/bun' }], AT);
    expect(appliedPipelineShapeOf(board)?.tools).toEqual([{ name: 'bun', path: '/opt/example/bin/bun' }]);
    const { logged } = board.setTools(null, AT);
    expect([appliedPipelineShapeOf(board)?.tools, logged.map((record) => record.fields)]).toEqual([undefined, [{ paths: [] }]]);
  });

});

describe('a launch that is not launched', () => {
  test('stands on its job, logged once however often it is refused alike, until it is tried again, which every agent change does', () => {
    const { board, progress } = boardFixture({ pipeline: STORED_PIPELINE });
    progress.jobs = [jobFixture({ id: 'J1', state: 'launching' })];
    const notLaunched = { cause: 'not-there', programPath: '/opt/example/bin/agent' } as const;
    expect(board.recordNotLaunched('J1', notLaunched, AT).logged.map((record) => record.kind)).toEqual(['job-not-launched']);
    expect(board.recordNotLaunched('J1', notLaunched, AT).logged).toEqual([]);
    expect(board.jobById('J1')?.notLaunched).toEqual(notLaunched);

    expect(board.setAgent(PINNED_AGENT, undefined, EVERY_BILLING_MODE_OFFERED, AT).logged.map((record) => record.kind)).toEqual(['pipeline-agent-set', 'job-launch-retried']);
    expect(board.jobById('J1')?.notLaunched).toBeUndefined();
    expect(board.retryNotLaunched(AT).logged).toEqual([]);
  });
});
