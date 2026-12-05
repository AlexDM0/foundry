/**
 * The Waiting on User list. What matters: each kind comes from its own source; an escalated decision leads, then the rest oldest first, a
 * tie in key order, so no clock orders it; each entry names what it opens as a typed target; a draft its agent writes waits on its agent;
 * a held ticket waits on User with why; a ticket at Approve the code is the sign-off it waits for, its code asked again, or its stalled
 * bring-up, and nothing while its bring-up runs or once the code is signed off; and a board without its optional slices lists its
 * decisions alone.
 */
import { describe, expect, test } from 'bun:test';

import { attentionEntriesOf, type AttentionBoard } from './AttentionEntries.ts';

function decisionOf(id: string, kind: string, openedAt: string): AttentionBoard['decisions'][number] {
  return {
    id, kind, ticketIds: ['042'], jobId: 'J3', askedBy: 'builder', questions: [{ question: `Example question ${id}` }], context: 'Example context', openedAt
  };
}

const BOARD: AttentionBoard = {
  decisions:       [decisionOf('E1', 'agent-question', '2026-11-12T10:00:00'), decisionOf('E2', 'target-moved', '2026-11-12T08:00:00')],
  questionHistory: [{ kind: 'incident-escalated', incidentId: 'I4', fields: { decisionId: 'E1' } }],
  page:            {
    tickets: [
      {
        id: '009', title: 'Example draft', status: 'draft', filed: '2026-11-12T09:00:00', updated: '2026-11-12T09:00:00'
      },
      {
        id: '006', title: 'Example review', status: 'ready-for-review', updated: '2026-11-12T09:00:00'
      },
      {
        id: '005', title: 'Example reviewed change', status: 'reviewed', updated: '2026-11-12T07:00:00'
      },
    ],
    payload: {
      boardFacts: {
        drafts: [
          {
            id: 'D2', title: 'Example filing draft', state: 'waiting', openQuestionCount: 1, openedAt: '2026-11-12T11:00:00'
          },
          {
            id: 'D3', title: 'Example researching draft', state: 'researching', openQuestionCount: 0, openedAt: '2026-11-12T06:00:00'
          },
        ],
      },
    },
  },
  codeApprovals: [{
    ticketId: '005', target: 'main', stage: 'choosing', askedAgain: false, stallCause: null, since: '2026-11-12T07:00:00'
  }],
};

describe('attentionEntriesOf', () => {
  test('lists the escalated decision first, then the rest oldest first, a tie in key order, each with the target it opens', () => {
    expect(attentionEntriesOf(BOARD).map((entry) => [entry.key, entry.kind, entry.target])).toEqual([
      ['decision:E1', 'escalated-question', { subject: 'decision', id: 'E1' }],
      ['sign-off:005', 'sign-off', { subject: 'ticket', id: '005' }],
      ['decision:E2', 'question', { subject: 'decision', id: 'E2' }],
      ['ticket:006', 'review', { subject: 'ticket', id: '006' }],
      ['ticket:009', 'draft-ticket', { subject: 'ticket', id: '009' }],
      ['draft:D2', 'filing-draft', { subject: 'draft', id: 'D2' }],
    ]);
  });

  test('an escalated decision names its incident, a code-opened one its kind, and a filing draft its state line', () => {
    const byKey = new Map(attentionEntriesOf(BOARD).map((entry) => [entry.key, entry]));
    expect(byKey.get('decision:E1')).toMatchObject({ escalatedFromIncidentId: 'I4', decisionKind: null, subject: 'Example question E1' });
    expect(byKey.get('decision:E2')).toMatchObject({ escalatedFromIncidentId: null, decisionKind: 'target-moved' });
    expect(byKey.get('draft:D2')?.metaText).toBe('Waiting on you · 1 open question');
  });

  test('a spec-then-plan draft is listed only while its stage waits on User, never while its agent writes it', () => {
    const draftOf = (waitsOnUser: string | null): AttentionBoard => ({
      decisions: [],
      page:      {
        tickets: [{
          id: '012', title: 'Example draft written', status: 'draft', updated: '2026-11-12T09:00:00', draft: { waitsOnUser }
        }],
        payload: { boardFacts: {} },
      },
    });
    expect(attentionEntriesOf(draftOf(null))).toEqual([]);
    expect(attentionEntriesOf(draftOf('answer')).map((entry) => entry.key)).toEqual(['ticket:012']);
  });

  test('a held ticket waits on User since the log held it, worded by its record\'s verdict; a held ticket no longer on the board is left out', () => {
    const held: AttentionBoard = {
      ...BOARD,
      heldTickets: [
        { ticketId: '006', verdict: 'damaged', since: '2026-11-12T05:00:00' },
        { ticketId: '009', verdict: 'unreachable', since: null },
        { ticketId: '404', verdict: 'damaged', since: '2026-11-12T05:00:00' },
      ],
    };

    const heldEntries = attentionEntriesOf(held).filter((entry) => entry.kind === 'ticket-held');

    const factsOf = (entry: (typeof heldEntries)[number]): unknown[] => [
      entry.key, entry.idText, entry.subject, entry.metaText, entry.stamp, entry.stampWord, entry.actionLabel, entry.target,
    ];
    expect(heldEntries.map(factsOf)).toEqual([
      ['ticket-held:009', '#009', 'Example draft', 'its storage cannot be reached, so no run starts', '', 'held since', 'Open', { subject: 'ticket', id: '009' }],
      [
        'ticket-held:006',
        '#006',
        'Example review',
        'its meta.json was changed by hand, so no run starts',
        '2026-11-12T05:00:00',
        'held since',
        'Open',
        { subject: 'ticket', id: '006' },
      ],
    ]);
  });

  test('a ticket waiting on User at a hook is a hook-wait entry naming the hook; a draft whose hooks run waits on nobody', () => {
    const waiting: AttentionBoard = {
      ...BOARD,
      hookWaits: [
        {
          ticketId: '006', hookId: 'hook-2', hookName: 'Smoke test', waitsFor: 'could-not-run', cause: 'time-bound', since: '2026-11-12T05:00:00'
        },
        {
          ticketId: '009', hookId: 'hook-3', hookName: 'Plan check', waitsFor: 'said-no', cause: null, since: '2026-11-12T06:00:00'
        },
      ],
    };
    const hookEntries = attentionEntriesOf(waiting).filter((entry) => entry.key.startsWith('hook-wait:'));
    expect(hookEntries.map((entry) => [entry.key, entry.kind, entry.metaText, entry.actionLabel])).toEqual([
      ['hook-wait:006', 'hook-wait', 'its hook Smoke test could not run (time-bound), so it waits until User runs the hook again or moves it past', 'Open'],
      ['hook-wait:009', 'hook-wait', 'its hook Plan check said no and halts for User', 'Open'],
    ]);
    const draftAtAHookPoint: AttentionBoard = {
      decisions: [],
      page:      {
        tickets: [{
          id: '012', title: 'Example draft', status: 'draft', updated: '2026-11-12T09:00:00', waitsAtAHookPoint: true
        }],
        payload: { boardFacts: {} }
      },
    };
    expect(attentionEntriesOf(draftAtAHookPoint)).toEqual([]);
  });

  test('a ticket halted at a hook done by User is a sign-off entry, waiting since it halted there', () => {
    const waiting: AttentionBoard = {
      ...BOARD,
      codeApprovals: [],
      hookWaits:     [{
        ticketId: '006', hookId: 'hook-2', hookName: 'Look at the report', waitsFor: 'sign-off', cause: null, since: '2026-11-12T05:00:00'
      }],
    };
    const signOffEntries = attentionEntriesOf(waiting).filter((entry) => entry.kind === 'sign-off');
    expect(signOffEntries.map((entry) => [entry.key, entry.metaText, entry.stamp, entry.stampWord, entry.actionLabel])).toEqual([
      ['sign-off:006', 'its hook Look at the report is done by User and waits for User\'s sign-off', '2026-11-12T05:00:00', 'waiting since', 'Open'],
    ]);
  });

  test('a ticket at Approve the code waits for User\'s approval, its code asked again or its stalled bring-up, and on nobody while it brings up or lands', () => {
    const approvalOf = (
      ticketId: string, stage: NonNullable<AttentionBoard['codeApprovals']>[number]['stage'], askedAgain = false, stallCause: string | null = null
    ): NonNullable<AttentionBoard['codeApprovals']>[number] => ({
      ticketId, target: 'main', stage, askedAgain, stallCause, since: `2026-11-12T0${ticketId.at(-1) ?? '0'}:00:00`
    });
    const waiting: AttentionBoard = {
      decisions:     [],
      codeApprovals: [
        approvalOf('001', 'choosing'),
        approvalOf('002', 'in-review', true),
        approvalOf('003', 'bring-up-stalled', false, 'out-of-calls'),
        approvalOf('004', 'bringing-up'),
        approvalOf('005', 'signed-off'),
        approvalOf('006', 'moved-by-hand'),
      ],
    };
    expect(attentionEntriesOf(waiting).map((entry) => [entry.key, entry.kind, entry.metaText, entry.stamp, entry.stampWord, entry.actionLabel])).toEqual([
      ['sign-off:001', 'sign-off', 'waits for User\'s approval of the code on main', '2026-11-12T01:00:00', 'waiting since', 'Open'],
      [
        'code-asked-again:002',
        'code-asked-again',
        'its code is put before User again and waits for User\'s approval of the code on main',
        '2026-11-12T02:00:00',
        'waiting since',
        'Open',
      ],
      [
        'bring-up-stalled:003',
        'bring-up-stalled',
        'its bring-up to main stalled (out-of-calls), so it waits until User brings it up again or abandons the bring-up',
        '2026-11-12T03:00:00',
        'waiting since',
        'Open',
      ],
    ]);
  });

  test('a board without its optional slices lists its decisions alone', () => {
    expect(attentionEntriesOf({ decisions: [decisionOf('E2', 'agent-question', '2026-11-12T08:00:00')] }).map((entry) => entry.key)).toEqual(['decision:E2']);
  });
});
