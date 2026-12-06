/**
 * Every agent's instructions document is its role brief, sent as read, and no first message holds it; the job and the constitution, as data,
 * are the first message. What matters: a copy read from the main line reaches the builder; a `{{...}}` in it reaches the agent as written;
 * each agent kind, the Airlock agents and a fixed agent among them. A git call with no recorded answer fails the case.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join }            from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { Job }                                               from '../../src/domain/tracker-model/@types/Job.ts';
import type { AirlockFacts, JobLaunchFacts }                      from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import type { AssistantFacts }                                    from '../../src/services/hephaestus/AssistantBoot.ts';
import type { DocumentAgentFacts }                                from '../../src/services/hephaestus/DocumentAgentSessions.ts';
import { CONSTITUTION_DEFAULT_PATH, InstructionFiles }            from '../../src/services/hephaestus/InstructionFiles.ts';
import { boardCopyPathOf }                                        from '../../src/shared/constants/BoardDocuments.ts';
import { fakeAgentAdapter }                                       from '../../src/testing/FakeAgentAdapter.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../src/testing/RecordedGit.ts';
import type { RecordedGitStep }                                   from '../../src/testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                              from '../../src/testing/ToolGuard.ts';
import { HephaestusWording }                                      from './HephaestusWording.ts';

const PROMPT_FILLS = fakeAgentAdapter().promptFills;

const recordedGit = useRecordedGit();

const MAIN_LINE = 'master';

const MAIN_TIP = '1'.repeat(40);

const BUILDER_COPY = '# Example builder\n\nBuild ticket {{ticketId}} with care.\n';

const CONSTITUTION = 'Example rule: name things fully.\n';

let repositoryDirectory = '';

function jobOf(kind: string, role: Job['role']): Readonly<Job> {
  return {
    id: 'J4', kind, role, ticketIds: ['012'], attempt: 1, target: 'master'
  } as unknown as Readonly<Job>;
}

function factsWith(instructions: string, constitution: string | null, extra: Partial<JobLaunchFacts> = {}): JobLaunchFacts {
  return {
    tickets: [{
      id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
    }],
    nextGateStep:           null,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions,
    constitution,
    confinement:            'confined',
    ...extra,
  };
}

const AIRLOCK: AirlockFacts = {
  phase:           'resolving',
  targetTip:       'a'.repeat(40),
  branchTip:       'b'.repeat(40),
  worktree:        '/scratch/airlock',
  conflictedFiles: ['src/example.ts'],
  redHandoff:      null,
  resumesSession:  false,
};

function writeRepositoryFile(path: string, text: string): void {
  mkdirSync(dirname(join(repositoryDirectory, path)), { recursive: true });
  writeFileSync(join(repositoryDirectory, path), text);
}

/** The main line's tip holds the builder's copy, as `git show` prints a file byte for byte. */
const COPY_ON_THE_MAIN_LINE: RecordedGitStep[] = [
  {
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_LINE}^{commit}`],
    answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
    filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: MAIN_TIP },
  },
  {
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${boardCopyPathOf('builder')}`],
    answeredAs:   GIT_CALL_SHAPES.BLOB_OF_A_PATH,
    filledIn:     { [RECORDED_PLACEHOLDERS.BLOB]: '2'.repeat(40) },
  },
  {
    gitArguments: ['show', `${MAIN_TIP}:${boardCopyPathOf('builder')}`],
    answeredAs:   GIT_CALL_SHAPES.FILE_ON_BRANCH,
    filledIn:     { [RECORDED_PLACEHOLDERS.TEXT]: BUILDER_COPY.trimEnd() },
  },
];

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('instruction-files');
  writeRepositoryFile(CONSTITUTION_DEFAULT_PATH, CONSTITUTION);
  writeRepositoryFile(boardCopyPathOf('builder'), 'The checkout\'s copy.\n');
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('a board\'s copy at launch', () => {
  test('reaches the builder as its role brief, as written, and the first message holds the job and the constitution but no instructions', async () => {
    const reading = await recordedGit.playStage(
      COPY_ON_THE_MAIN_LINE,
      async () => InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder')),
    );
    if (reading.verdict !== 'read') throw new Error(`the reading was ${reading.verdict}`);
    const text = HephaestusWording.launchTextOf(jobOf('build', 'builder'), factsWith(reading.instructions, reading.constitution), PROMPT_FILLS);

    expect(text.roleBrief).toBe(BUILDER_COPY);
    expect(text.firstMessage).not.toContain('Example builder');
    expect(text.firstMessage).toContain('You build ticket #012, "Example basket total", as job J4, attempt 1.');
    expect(text.firstMessage).toContain(`### constitution.md\n\n${CONSTITUTION.trim()}`);
  });
});

describe('every agent\'s role brief', () => {
  const INSTRUCTIONS = '# Example instructions\n\nWork on {{ticketId}} in {{instructionFile}}.\n';

  test.each([
    ['a builder', jobOf('build', 'builder'), {}],
    ['a reviewer', jobOf('review', 'reviewer'), {}],
    ['a re-reviewer', jobOf('review', 're-reviewer'), {}],
    ['a conflict re-reviewer', jobOf('merge-agent', 'conflict-re-reviewer'), { airlock: { ...AIRLOCK, phase: 're-reviewing' } as AirlockFacts }],
    ['an Airlock agent taking over a builder', jobOf('merge-agent', 'builder'), { airlock: AIRLOCK }],
  ] as const)('%s gets its document as written, and its first message does not hold it', (_agent, job, extra) => {
    const text = HephaestusWording.launchTextOf(job, factsWith(INSTRUCTIONS, CONSTITUTION, extra), PROMPT_FILLS);

    expect(text.roleBrief).toBe(INSTRUCTIONS);
    expect(text.firstMessage).not.toContain('Example instructions');
    expect(text.firstMessage).toContain('## The constitution of the board');
  });

  test.each(['spec', 'plan'] as const)('a %s agent gets its document as written, and its first message holds the constitution but not the document', (document) => {
    const documentAgent: DocumentAgentFacts = {
      document,
      ticket:       { id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n' },
      request:      'write',
      head:         null,
      approvedSpec: null,
      conversation: null,
    };
    const text = HephaestusWording.launchTextOf(jobOf('document-agent', `${document}-agent`), factsWith(INSTRUCTIONS, CONSTITUTION, { documentAgent }), PROMPT_FILLS);

    expect(text.roleBrief).toBe(INSTRUCTIONS);
    expect(text.firstMessage).not.toContain('Example instructions');
    expect(text.firstMessage).toContain(`### constitution.md\n\n${CONSTITUTION.trim()}`);
  });

  test('a fixed agent\'s program text is filled with the job and the adapter\'s names, and the Assistant gets no constitution', () => {
    const assistant = { incidents: [], history: [], summary: { ticketCountByStatus: {}, openDecisionCount: 0, liveJobs: [] } } as unknown as AssistantFacts;
    const text = HephaestusWording.launchTextOf(
      jobOf('assistant', 'assistant'),
      factsWith('You are the Assistant, job {{jobId}}, in {{instructionFile}}.', null, { tickets: [], assistant }),
      PROMPT_FILLS,
    );

    expect(text.roleBrief).toBe(`You are the Assistant, job J4, in ${PROMPT_FILLS.instructionFile}.`);
    expect(text.firstMessage).not.toContain('## The constitution of the board');
  });

  test('a job no document speaks for is told its role in one line', () => {
    expect(HephaestusWording.launchTextOf(jobOf('build', 'builder'), factsWith('', null), PROMPT_FILLS).roleBrief).toBe('You are the builder of job J4.');
  });
});
