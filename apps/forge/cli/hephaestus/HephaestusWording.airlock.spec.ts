/**
 * The first message of a ticket's last worker resumed into its Airlock, and of a conflict re-reviewer: the conflict or red tree it must fix, that
 * it cannot ask, no budget of calls, and for a fresh agent its role's job and the ticket. Its instructions are its role brief, never in a message.
 * A red handoff's message ends with what its job's last red handoff does: a build, a review or a merge parks, a hook's run could not run, a
 * bring-up is abandoned.
 */
import { describe, expect, test } from 'bun:test';

import type { Job, JobKind }                                from '../../src/domain/tracker-model/@types/Job.ts';
import type { NextGateStep }                                from '../../src/domain/tracker-model/utils/NextGateStepUtil.ts';
import type { AirlockFacts, JobLaunchFacts, JobLaunchText } from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { fakeAgentAdapter }                                 from '../../src/testing/FakeAgentAdapter.ts';
import { HephaestusWording }                                from './HephaestusWording.ts';

const PROMPT_FILLS = fakeAgentAdapter().promptFills;

const CONFLICT: AirlockFacts = {
  worktree:        '/example-agency/storefront/.example-worktrees/ticket-012',
  branchTip:       '1111111111111111111111111111111111111111',
  targetTip:       '2222222222222222222222222222222222222222',
  phase:           'resolving',
  conflictedFiles: ['basket.ts', 'checkout.ts'],
  redHandoff:      null,
  resumesSession:  true,
};

const RED: AirlockFacts = {
  ...CONFLICT,
  phase:           'fixing',
  conflictedFiles: [],
  redHandoff:      {
    kind:                'gate',
    name:                'verify',
    command:             'bun run verify',
    fixCommand:          null,
    commit:              '3333333333333333333333333333333333333333',
    exitCode:            null,
    gateFailureNotePath: '/example-agency/jobs/J8/gate-failure.md',
    fullLogPath:         null,
    resume:              1,
    resumesAllowed:      2,
    interruptedInstance: 0,
  },
};

const TICKET_BODY = '## Acceptance\nA1. Example basket adds up.\n\n## Handoff\nExample handoff.\n\n## Review 1\nExample review.';

/** The merge's gates run after a conflict resolved at the Airlock. */
const AIRLOCK_GATE_STEP: NextGateStep['gateStep'] = 'airlock-merge';

function launchTextOf(airlock: AirlockFacts, role: Job['role'] = 'reviewer', instructions = '', promptFills = PROMPT_FILLS): JobLaunchText {
  const facts = {
    tickets: [{
      id: '012', title: 'Example basket total', body: TICKET_BODY, branch: 'ticket-012'
    }],
    nextGateStep:           { gateStep: AIRLOCK_GATE_STEP, switchedOff: false, gates: [{ name: 'verify', run: 'bun run verify' }] },
    earlierSessionReplaced: false,
    intake:                 null,
    airlock,
    assistant:              null,
    instructions,
    confinement:            'confined',
  } as JobLaunchFacts;
  const job = {
    id: 'J9', kind: 'merge-agent', role, ticketIds: ['012'], parentJobId: 'J8', attempt: 1, target: 'main'
  } as unknown as Readonly<Job>;
  return HephaestusWording.launchTextOf(job, facts, promptFills);
}

function messageOf(airlock: AirlockFacts, role: Job['role'] = 'reviewer', instructions = '', promptFills = PROMPT_FILLS): string {
  return launchTextOf(airlock, role, instructions, promptFills).firstMessage;
}

describe('a resumed agent on a conflict', () => {
  const message = messageOf(CONFLICT);

  test('is told the target tip, the branch tip, the Airlock worktree and every conflicted file, no placeholder left', () => {
    for (const fact of ['#012', CONFLICT.targetTip, CONFLICT.branchTip, CONFLICT.worktree, '- basket.ts', '- checkout.ts']) expect(message).toContain(fact);
    expect(message).not.toMatch(/\{\{\w+\}\}/);
  });

  test('is told it cannot ask User and no budget of calls', () => {
    expect(message).toContain('AskUserQuestion is not available');
    expect(message).not.toMatch(/\bcalls\b/);
    expect(message).not.toContain('Example handoff.');
  });
});

describe('a resumed agent on a red merged tree', () => {
  test('is given the red handoff of the merged tree', () => {
    const message = messageOf(RED);
    expect(message).toContain('verify');
    expect(message).toContain(RED.redHandoff?.commit ?? '');
    expect(message).not.toMatch(/\{\{\w+\}\}/);
  });
});

describe('a fresh agent in place of a session that could not resume', () => {
  test.each(['builder', 'reviewer'] as const)('as %s is given the ticket with its Handoff and Review, and no budget of calls', (role) => {
    const message = messageOf({ ...CONFLICT, resumesSession: false }, role);
    for (const part of ['Example handoff.', 'Example review.']) expect(message).toContain(part);
    expect(message).not.toMatch(/\bcalls\b/);
  });
});

describe('the role an Airlock agent stands in for', () => {
  const instructions = '# Example instructions\n\nWork on #{{ticketId}} with care.\n';

  test.each([
    ['builder', 'You build ticket #012'],
    ['reviewer', 'You review ticket #012'],
  ] as const)('a fresh agent as %s reads its role\'s job first, and its instructions as its role brief', (role, opening) => {
    const text = launchTextOf({ ...CONFLICT, resumesSession: false }, role, instructions);

    expect(text.firstMessage.startsWith(opening)).toBe(true);
    expect(text.firstMessage).not.toContain('Example instructions');
    expect(text.firstMessage).not.toMatch(/\{\{\w+\}\}/);
    expect(text.roleBrief).toBe(instructions);
  });

  test('a resumed session is not given its job again: it read it at its own launch', () => {
    expect(messageOf(CONFLICT, 'builder', instructions)).not.toContain('You build ticket');
  });
});

describe('a conflict re-reviewer in the Airlock', () => {
  const instructions = '# Example re-review\n\nReview #{{ticketId}} again.\n';
  const text = launchTextOf({ ...CONFLICT, phase: 're-reviewing', resumesSession: false }, 'conflict-re-reviewer', instructions);
  const message = text.firstMessage;

  test('reads the reviewer\'s job filled as a first review round\'s, the ticket among it, then the re-review of the resolution', () => {
    expect(message).toContain('You review ticket #012, "Example basket total", as job J9, review round 1.');
    expect(message).toContain('Example basket adds up.');
    expect(message.indexOf('Example basket adds up.')).toBeLessThan(message.indexOf('conflict re-reviewer, job J9'));
    for (const fact of [CONFLICT.targetTip, CONFLICT.branchTip, CONFLICT.worktree, '- basket.ts', '- checkout.ts']) expect(message).toContain(fact);
    expect(message).not.toMatch(/\{\{\w+\}\}/);
  });

  test('reads Re-review\'s document as its role brief, as written, and examines only the merge', () => {
    expect(text.roleBrief).toBe(instructions);
    expect(message).toContain('Examine only the merge commit at HEAD and the lines that the resolution changed.');
  });

  test('is told it cannot ask User, proposes no waiver, and no budget of calls', () => {
    expect(message).toContain('AskUserQuestion is not available. Do not propose a waiver.');
    expect(message).not.toMatch(/\bcalls\b/);
  });
});

describe('the asking tool a message names', () => {
  test('is the adapter\'s fill, so with Claude Code\'s fills the message reads as it did before the port named it', () => {
    expect(messageOf(CONFLICT)).toContain('You cannot ask User in the Airlock: AskUserQuestion is not available.');
    expect(messageOf(CONFLICT, 'reviewer', '', { ...PROMPT_FILLS, askUserTool: 'example-ask' }))
      .toContain('You cannot ask User in the Airlock: example-ask is not available.');
  });
});

describe('a new job that resumes an ended session on its red handoff', () => {
  const facts = {
    kind:                'gate' as const,
    name:                'checks',
    command:             null,
    fixCommand:          null,
    commit:              CONFLICT.branchTip,
    exitCode:            1,
    gateFailureNotePath: '/example-agency/jobs/J8/gate-failure.md',
    fullLogPath:         null,
    resume:              1,
    resumesAllowed:      2,
    interruptedInstance: 1,
  };
  const handOver = { artifactFolder: '/example-agency/hatch/J9/hand-over', delivers: [{ fileName: 'summary.md', expects: { kind: 'exactly-one' as const } }] };

  test('is told its new folder, which holds the files of its earlier one; a resume of its own job is not', () => {
    expect(HephaestusWording.redHandoffMessageOf(facts, 'build', handOver)).toContain('Your job folder is now `/example-agency/hatch/J9/hand-over`');
    expect(HephaestusWording.redHandoffMessageOf(facts, 'build')).not.toContain('Your job folder is now');
  });

  test.each<[JobKind, string]>([
    ['build', 'A red handoff after the last resume parks the ticket for User.'],
    ['review', 'A red handoff after the last resume parks the ticket for User.'],
    ['merge-agent', 'A red handoff after the last resume parks the ticket for User.'],
    ['agent-hook', 'A red handoff after the last resume stops this hook run. Then the hook could not run, and the ticket waits at its hook point.'],
    ['bring-up', 'A red handoff after the last resume abandons the bring-up.'],
  ])('of a %s job ends with what its last red handoff does', (jobKind, lastSentence) => {
    expect(HephaestusWording.redHandoffMessageOf(facts, jobKind).endsWith(`This is resume 1 of 2. ${lastSentence}`)).toBe(true);
  });
});
