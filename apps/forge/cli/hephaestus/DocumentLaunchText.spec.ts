/**
 * What the agent of a file that is no spec or plan is told at launch: the file agent's first message names the file and shows it numbered
 * by line where the board holds its text; the Ticket step's agent gets its document as its role brief, and the editing agent of a hook's
 * file, which reads no document, is told its role in one line. The planner is told how the plan is made: alone, it writes the whole plan
 * and asks User nothing; in a conversation, it drafts a first version for User to lead.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }                from '../../src/domain/tracker-model/@types/Job.ts';
import type { JobLaunchFacts }     from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import type { DocumentAgentFacts } from '../../src/services/hephaestus/DocumentAgentSessions.ts';
import { documentLaunchTextOf }    from './DocumentLaunchText.ts';

const TICKET_TEXT = '# Basket total\n\nAlex Example sees the total.\n';

function jobOf(role: Job['role']): Readonly<Job> {
  return {
    id: 'J4', kind: 'document-agent', role, ticketIds: ['012'], attempt: 1, target: null
  } as unknown as Readonly<Job>;
}

function factsWith(instructions: string, documentAgent: DocumentAgentFacts): JobLaunchFacts {
  return {
    tickets:                [],
    nextGateStep:           null,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions,
    constitution:           'Example rule: name things fully.\n',
    confinement:            'confined',
    documentAgent,
  } as unknown as JobLaunchFacts;
}

function fileAgentFacts(fileName: string, text: string | null): DocumentAgentFacts {
  return {
    document:     null,
    fileName,
    ticket:       { id: '012', title: 'Example basket total', body: 'Show the total.' },
    request:      'read',
    head:         { versionNumber: 2, text },
    approvedSpec: null,
    conversation: null,
  };
}

describe('the launch of the agent of a file that is no spec or plan', () => {
  test('the Ticket step\'s agent gets its document as written and a first message with ticket.md numbered by line', () => {
    const text = documentLaunchTextOf(jobOf('ticket-writer'), factsWith('# Example ticket writer\n', fileAgentFacts('ticket.md', TICKET_TEXT)));

    expect(text?.roleBrief).toBe('# Example ticket writer\n');
    expect(text?.firstMessage).toContain('You are job J4, the agent of the file `ticket.md` of ticket #012.');
    expect(text?.firstMessage).toContain('Version 2, with line numbers:\n\n1| # Basket total');
    expect(text?.firstMessage).toContain('### constitution.md');
    expect(text?.firstMessage).not.toContain('document propose');
    expect(text?.firstMessage).toContain('Your instructions can tell you to write, edit or deliver the file. In this session, do not do this.');
  });

  test('the editing agent of a hook\'s file is told its role in one line, and that the board holds no text of its file', () => {
    const text = documentLaunchTextOf(jobOf('editing-agent'), factsWith('', fileAgentFacts('review-notes.md', null)));

    expect(text?.roleBrief).toBe('You are the editing-agent of job J4.');
    expect(text?.firstMessage).toContain('the agent of the file `review-notes.md`');
    expect(text?.firstMessage).toContain('Version 2. The board does not hold its text, so it is not shown here.');
  });
});

describe('how the plan is made', () => {
  function planFacts(howThePlanIsMade: NonNullable<DocumentAgentFacts['howThePlanIsMade']>): DocumentAgentFacts {
    return {
      document:     'plan',
      ticket:       { id: '012', title: 'Example basket total', body: 'Show the total.' },
      request:      'write',
      head:         null,
      approvedSpec: null,
      conversation: null,
      howThePlanIsMade,
    };
  }

  test('a planner that works alone writes the complete plan, asks User nothing and calls it ready', () => {
    const text = documentLaunchTextOf(jobOf('plan-agent'), factsWith('# Example planner\n', planFacts('the-planner-works-alone')));

    expect(text?.firstMessage).toContain('You work alone on the plan: User reads it when it is done. Do not ask User a question.');
  });

  test('a planner in a conversation with User writes a first version, and is not told to work alone', () => {
    const text = documentLaunchTextOf(jobOf('plan-agent'), factsWith('# Example planner\n', planFacts('in-a-conversation-with-you')));

    expect(text?.firstMessage).toContain('Write the first version of the plan.');
    expect(text?.firstMessage).not.toContain('You work alone');
  });
});
