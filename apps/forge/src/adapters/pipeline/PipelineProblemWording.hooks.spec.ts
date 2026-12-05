/**
 * The words of a hook's and an approval's refusals that only "Update pipeline" or an edit of the draft gives, which no stored definition can
 * hold and so no frozen row reads: each names the reader and what it reads, delivers or lacks.
 */
import { expect, test } from 'bun:test';

import type { PipelineProblem }   from '../../domain/tracker-model/@types/PipelineProblem.ts';
import { PipelineProblemWording } from './PipelineProblemWording.ts';

const FIELD = 'definition.hookPoints.after-the-build[0]';

test.each<[PipelineProblem, string]>([
  [
    {
      code: 'reads-what-nothing-earlier-delivers', field: `${FIELD}.context[0]`, readerName: 'Architecture check', fileName: 'changelog-note.md'
    },
    `${FIELD}.context[0]: nothing delivers "changelog-note.md" before Architecture check`,
  ],
  [
    { code: 'returns-what-its-phase-cannot-change', field: `${FIELD}.whenItSaysNo`, hookName: 'Architecture check' },
    `${FIELD}.whenItSaysNo: Architecture check returns the work, but reads nothing its phase delivers or changes`,
  ],
  [
    {
      code:         'moved-after-its-sign-off',
      field:        FIELD,
      hookName:     'Test criteria',
      changedEntry: { kind: 'delivered-file', fileName: 'test-criteria.md' },
      approvalName: 'Approve the plan and test criteria',
    },
    `${FIELD}: Test criteria can't go after Approve the plan and test criteria, which signs off "test-criteria.md"`,
  ],
  [
    {
      code: 'moved-after-its-sign-off', field: FIELD, hookName: 'Architecture fix', changedEntry: { kind: 'the-code' }, approvalName: 'Check the build'
    },
    `${FIELD}: Architecture fix can't go after Check the build, which signs off the code of the ticket`,
  ],
  [
    {
      code: 'delivery-still-read', field: 'definition.ticketPhase.ticketApproval.mustSignOff[0]', fileName: 'ticket.md', readerName: 'Approve the ticket'
    },
    'definition.ticketPhase.ticketApproval.mustSignOff[0]: Approve the ticket still names "ticket.md", and nothing else delivers it before it',
  ],
  [{
    code: 'names-no-hook', field: 'hookId', hookId: 'hook-7', hookIds: []
  }, 'hookId names "hook-7", which is not a hook; the hooks are none'],
  [
    {
      code: 'has-no-instructions', field: FIELD, hookName: 'Architecture check', documentPath: 'forge/agents/hook-1.md'
    },
    `${FIELD}: Architecture check has no instructions yet; write forge/agents/hook-1.md on the main line`,
  ],
  [
    {
      code: 'instructions-unreadable', field: FIELD, hookName: 'Architecture check', documentPath: 'forge/agents/hook-1.md'
    },
    `${FIELD}: the instructions of Architecture check, forge/agents/hook-1.md, cannot be read from the main line`,
  ],
])('words %p', (problem, sentence) => {
  expect(PipelineProblemWording.sentenceOf(problem)).toBe(sentence);
});
