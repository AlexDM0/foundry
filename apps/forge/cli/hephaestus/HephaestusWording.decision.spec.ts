/**
 * The questions Hephaestus itself opens, as User reads them: `checks-not-set` in its own words, and the API billing decisions naming the
 * adapter's variable, never a vendor's.
 */
import { expect, test } from 'bun:test';

import type { DecisionDraft } from '../../src/domain/tracker-model/@types/PlaybookStep.ts';
import type { AgentAdapter }  from '../../src/lib/agent-launch/AgentAdapter.ts';
import { PRODUCT_NAMES }      from '../../src/shared/constants/ProductNames.ts';
import { HephaestusWording }  from './HephaestusWording.ts';

const PLANTED_BILLING_FACTS: Pick<AgentAdapter, 'credentials' | 'billingOptions'> = {
  credentials:    { configurationFolderVariableName: 'EXAMPLE_AGENT_FOLDER', authenticationCheckSentence: 'no example policy refuses keys' },
  billingOptions: [
    { mode: 'subscription', keyVariableName: null, capsEachLaunch: false },
    { mode: 'api', keyVariableName: 'EXAMPLE_AGENT_KEY', capsEachLaunch: true },
  ],
};

function decisionWordingOf(draft: DecisionDraft): ReturnType<typeof HephaestusWording.decisionWordingOf> {
  return HephaestusWording.decisionWordingOf(draft, PLANTED_BILLING_FACTS);
}

test('checks-not-set says that no pipeline is set and that the setup\'s Apply sets one and withdraws the question', () => {
  const wording = decisionWordingOf({ kind: 'checks-not-set', ticketIds: [], jobId: null });

  expect(wording.questions).toEqual([{
    question:    'No pipeline is set, so no ticket builds. Set up the pipeline on the Pipeline page, then press Apply.',
    header:      'checks-not-set',
    multiSelect: false,
    options:     [],
  }]);
  expect(wording.context).toContain('Apply withdraws this question.');
  expect(wording.context).toContain(`\`${PRODUCT_NAMES.PROGRAM} gate none\``);
  expect(JSON.stringify(wording)).not.toContain('needs a decision');
});

test('api-key-not-set names the agent adapter\'s billing key variable and the set-up section', () => {
  const wording = decisionWordingOf({ kind: 'api-key-not-set', ticketIds: [], jobId: null });

  expect(wording.questions[0]?.question).toBe('The pipeline sets API billing, and the environment of Hephaestus has no EXAMPLE_AGENT_KEY. No agent '
    + 'starts until you set it.');
  expect(wording.context).toContain('Set EXAMPLE_AGENT_KEY at OS level, never in a committed file, as the docs/cli.md section "API billing set-up" tells.');
});

test('api-authentication-failed names the agent adapter\'s billing key variable and its authentication check', () => {
  const wording = decisionWordingOf({ kind: 'api-authentication-failed', ticketIds: [], jobId: null });

  expect(wording.questions[0]?.header).toBe('api-authentication-failed');
  expect(wording.context).toBe('Make sure that EXAMPLE_AGENT_KEY holds a valid key, and that no example policy refuses keys. Then answer: the stopped '
    + 'sessions resume.');
});

test('agent-sign-in-failed asks User to sign the agent program in again, and names no command and no key', () => {
  const wording = decisionWordingOf({ kind: 'agent-sign-in-failed', ticketIds: [], jobId: null });

  expect(wording.questions[0]?.header).toBe('agent-sign-in-failed');
  expect(wording.context).toBe('Sign the agent program in again on this machine. Then answer: the stopped sessions resume.');
  expect(`${wording.questions[0]?.question} ${wording.context}`).not.toContain('EXAMPLE_AGENT_KEY');
});

test('a kind with no wording of its own is named in the generic sentence', () => {
  const wording = decisionWordingOf({ kind: 'target-moved', ticketIds: ['004'], jobId: null });

  expect(wording.questions[0]?.question).toBe('Hephaestus needs a decision (target-moved) about #004.');
});
