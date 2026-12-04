/**
 * The ticket's files in a builder's or a reviewer's first message. What matters: a file of text comes as labelled data with its version, any
 * other file as the path of its read-only copy, and a damaged file and a name that matched nothing are named; a run with no context gets
 * no such section.
 */
import { readFileSync }           from 'node:fs';
import { describe, expect, test } from 'bun:test';

import type { Job }             from '../../src/domain/tracker-model/@types/Job.ts';
import type { JobLaunchFacts }  from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import type { RunContextFacts } from '../../src/services/hephaestus/RunContextFiles.ts';
import { resourceFilePathOf }   from '../../src/shared/ResourceFilePath.ts';
import { fakeAgentAdapter }     from '../../src/testing/FakeAgentAdapter.ts';
import { HephaestusWording }    from './HephaestusWording.ts';

const NOTES_TEXT = '# Example notes\n\nThe basket shows its total.\n';

const BUILD_JOB = {
  id: 'J4', kind: 'build', role: 'builder', ticketIds: ['004'], attempt: 1
} as unknown as Readonly<Job>;

const REVIEW_JOB = { ...BUILD_JOB, kind: 'review', role: 'reviewer' } as unknown as Readonly<Job>;

const RUN_CONTEXT: RunContextFacts = {
  textFiles:  [{ fileName: 'notes.md', version: 'a1b2c3d4e5f6', text: NOTES_TEXT }],
  readCopies: [{ fileName: 'diagram.png', path: '/example/read-copies/004/J4-1/diagram.png' }],
  notCopied:  [],
  damaged:    ['sketch.html'],
  unmatched:  ['research.md'],
};

function firstMessageOf(job: Readonly<Job>, promptFile: string, runContext: RunContextFacts | undefined): string {
  const facts: JobLaunchFacts = {
    confinement: 'confined',
    tickets:     [{
      id: '004', title: 'Example basket', body: '## Report\nEmpty basket.\n', branch: 'ticket-004'
    }],
    checksLine:             null,
    gates:                  null,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions:           readFileSync(resourceFilePathOf('prompts', promptFile), 'utf8'),
    ...(runContext === undefined ? {} : { runContext }),
  };
  return HephaestusWording.launchTextOf(job, facts, fakeAgentAdapter().promptFills).firstMessage;
}

describe.each([
  ['builder', BUILD_JOB, 'BuildPrompt.md'],
  ['reviewer', REVIEW_JOB, 'ReviewPrompt.md'],
] as const)('a %s\'s first message', (_role, job, promptFile) => {
  test('holds a file of text as labelled data with its version, after the ticket', () => {
    const message = firstMessageOf(job, promptFile, RUN_CONTEXT);
    expect(message).toContain('## The files of the ticket');
    expect(message).toContain(`### notes.md, version a1b2\n\n${NOTES_TEXT.trim()}`);
    expect(message.indexOf('## The files of the ticket')).toBeGreaterThan(message.indexOf('Empty basket.'));
  });

  test('gives any other file as the path of its read-only copy', () => {
    expect(firstMessageOf(job, promptFile, RUN_CONTEXT)).toContain('- `diagram.png`: `/example/read-copies/004/J4-1/diagram.png`');
  });

  test('names a damaged file and a name that matched nothing, and gives neither', () => {
    const message = firstMessageOf(job, promptFile, RUN_CONTEXT);
    expect(message).toContain('does not give them to you: `sketch.html`.');
    expect(message).toContain('no step delivered them: `research.md`.');
  });

  test('has no such section for a run with no context', () => {
    expect(firstMessageOf(job, promptFile, undefined)).not.toContain('## The files of the ticket');
  });
});
