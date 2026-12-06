/**
 * The message a User setup move sends the pipeline agent. A change of the setup's draft carries its rows and the constitution's text, since
 * the agent has no read of the record; a Continue carries the next step's block unless the session already works under it; a resume names
 * how far main moved; and a check's end gives each gate's verdict, or why it could not run.
 */
import { expect, test } from 'bun:test';

import type { SetupMessage }    from '../src/shared/@types/ControlContext.ts';
import { fakeAgentAdapter }     from '../src/testing/FakeAgentAdapter.ts';
import { PipelineAgentWording } from './PipelineAgentWording.ts';

const PROMPT_FILLS = fakeAgentAdapter().promptFills;

test.each<[SetupMessage, string]>([
  [{
    kind: 'question-answered', setupId: 'S1', questionId: 'Q3', reply: { letters: ['a', 'c'] }
  }, 'User answered Q3: a, c.'],
  [{
    kind: 'question-answered', setupId: 'S1', questionId: 'Q4', reply: { text: 'Only on the main line.' }
  }, 'User answered Q4: Only on the main line.'],
  [{
    kind: 'step-continued', setupId: 'S1', step: 'billing', currentStep: 'research'
  }, 'User completed the billing step. The current step is research.'],
  [
    {
      kind: 'setup-draft-changed', setupId: 'S1', draftRevision: 6, editKinds: ['remove-gate'], rows: [{ kind: 'gate', gateId: 'gate-3' }], constitution: null
    },
    'User changed the draft. The draft is now at revision 6. User changed: gate gate-3. Do not undo the change of User in your next proposal.',
  ],
])('%o is worded for the agent', (message, wording) => {
  expect(PipelineAgentWording.setupMessageWordingOf(message, PROMPT_FILLS)).toBe(wording);
});

test('a change of the constitution carries its whole new text, fenced past any fence it holds, so the agent keeps User\'s change without a read', () => {
  const wording = PipelineAgentWording.setupMessageWordingOf({
    kind:          'setup-draft-changed',
    setupId:       'S1',
    draftRevision: 4,
    editKinds:     ['write-board-document'],
    rows:          [{ kind: 'board-document', document: { kind: 'constitution' } }],
    constitution:  '## Rules\n\n- Example rule with ``` a fence.\n',
  }, PROMPT_FILLS);
  expect(wording).toBe([
    'User changed the draft. The draft is now at revision 4. User changed: forge/constitution.md. Do not undo the change of User in your next proposal.',
    'The full text of the constitution is now:',
    '````markdown\n## Rules\n\n- Example rule with ``` a fence.\n````',
  ].join('\n\n'));
});

test.each([
  ['research', 'constitution', '### Constitution'],
  ['constitution', 'pipeline', '### Pipeline'],
] as const)('a Continue from %s carries the block of the %s step', (step, currentStep, heading) => {
  const wording = PipelineAgentWording.setupMessageWordingOf({
    kind: 'step-continued', setupId: 'S1', step, currentStep
  }, PROMPT_FILLS);

  expect(wording.startsWith(`User completed the ${step} step. The current step is ${currentStep}.\n\n${heading}\n`)).toBe(true);
  expect(wording).not.toContain('{{');
});

test.each<[SetupMessage, string]>([
  [{
    kind: 'setup-resumed', setupId: 'S1', mainMovedByCommits: 0, changedPaths: []
  }, 'User resumed the setup. Main did not move.'],
  [
    {
      kind: 'setup-resumed', setupId: 'S1', mainMovedByCommits: 1, changedPaths: ['package.json']
    },
    'User resumed the setup. Main moved 1 commit. These paths changed: package.json. Check the findings that name them.',
  ],
  [
    {
      kind: 'setup-resumed', setupId: 'S1', mainMovedByCommits: 3, changedPaths: ['package.json', 'Makefile']
    },
    'User resumed the setup. Main moved 3 commits. These paths changed: package.json, Makefile. Check the findings that name them.',
  ],
])('a resume is worded as %o', (message, wording) => {
  expect(PipelineAgentWording.setupMessageWordingOf(message, PROMPT_FILLS)).toBe(wording);
});

test('a check\'s request names the gates Hephaestus runs', () => {
  expect(PipelineAgentWording.setupMessageWordingOf({
    kind: 'check-requested', setupId: 'S1', draftRevision: 3, gateNames: ['tests', 'lint']
  }, PROMPT_FILLS)).toBe('User asked for a check of draft revision 3. Hephaestus runs these gates two times in a fresh worktree of main: tests, lint. '
    + 'You get the result in a later message. Do not run a gate or a script yourself.');
});

test('an ended benchmark names the gate, its phase, its ending and its time in seconds, and asks the agent to run nothing', () => {
  const wordingOf = (ending: 'passed' | 'timed-out') => PipelineAgentWording.setupMessageWordingOf({
    kind: 'profile-ended', setupId: 'S1', gateId: 'gate-2', gateName: 'e2e', phase: 'merge', ending, elapsedMilliseconds: 61_400
  }, PROMPT_FILLS);

  expect(wordingOf('passed')).toBe('The benchmark of gate gate-2 (`e2e`) in the merge phase passed after 61 seconds. If this gate is slow, red or did not '
    + 'finish, you can ask User about it. Do not run a gate or a script yourself.');
  expect(wordingOf('timed-out')).toContain('in the merge phase did not finish in the time limit of the benchmark after 61 seconds.');
});

test('a checked result gives each gate\'s verdict, its runs and the end of its output, with every hole filled', () => {
  const wording = PipelineAgentWording.setupMessageWordingOf({
    kind:    'check-ended',
    setupId: 'S1',
    check:   {
      draftRevision: 3,
      gateNames:     ['tests', 'lint'],
      state:         'checked',
      result:        {
        snapshotCommit: 'c'.repeat(40),
        prepare:        { failedSteps: [null, null], output: '' },
        gates:          [
          {
            name: 'tests', outcomes: ['failed', 'passed'], durationsMilliseconds: [1200, 900], verdict: 'disagreeing', output: '1 test failed\n'
          },
          {
            name: 'lint', outcomes: ['passed', 'passed'], durationsMilliseconds: [300, 310], verdict: 'green', output: ''
          },
        ],
      },
      reason: null,
    },
  }, PROMPT_FILLS);

  expect(wording).toContain('draft revision\n3 changes or adds');
  expect(wording).toContain(`at commit ${'c'.repeat(40)}`);
  expect(wording).toContain('Prepare steps: run 1 passed, run 2 passed.');
  expect(wording).toContain('- `tests`: disagreeing. Runs: failed, passed. The end of the output:\n\n```\n1 test failed\n```');
  expect(wording).toContain('- `lint`: green. Runs: passed, passed.\n');
  expect(wording).toContain('pipeline propose');
  expect(wording).not.toContain('{{');
});

test('a check that could not run says why', () => {
  expect(PipelineAgentWording.setupMessageWordingOf({
    kind:    'check-ended',
    setupId: 'S1',
    check:   {
      draftRevision: 3, gateNames: ['tests'], state: 'cannot-run', result: null, reason: 'example sandbox tool missing'
    },
  }, PROMPT_FILLS)).toBe('User\'s check of draft revision 3 could not run: example sandbox tool missing. Tell User. Do not run a gate or a script yourself.');
});
