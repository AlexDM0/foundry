/**
 * What waits on User: the attention the forge serves, entry for entry and in its order, with only the action added, and the tab counts. Which
 * entries wait, and their order, are the forge's rules.
 */
import { describe, expect, test } from 'bun:test';

import { BoardRouter } from '../../shared/BoardRouter.ts';
import {
  AGENT_DECISION,
  BRING_UP_STALLED_ATTENTION,
  CODE_ASKED_AGAIN_ATTENTION,
  HELD_TICKET_ATTENTION,
  HOOK_WAIT_ATTENTION,
  nothingWaitingBoard,
  SIGN_OFF_ATTENTION,
  WAITING_ATTENTION,
  waitingOnUserBoard
} from '../testing/WaitingOnUserFixture.ts';
import { ATTENTION_KIND_WORDING, WaitingOnUserModel } from './WaitingOnUserModel.ts';

const {
  waitingOnUserOf, tabCountsOf, draftsWaitingCountOf, pillAriaLabelOf
} = WaitingOnUserModel;

describe('the served entries', () => {
  test('the list is the served attention entry for entry, in its order, the action only added', () => {
    const waiting = waitingOnUserOf(waitingOnUserBoard());
    const shownEntries = [...waiting.escalated, ...waiting.byAge].map(({ action: _action, ...entry }) => entry);
    expect(shownEntries).toEqual([...WAITING_ATTENTION]);
  });

  test('each action carries the served label and routes to the tab and item of the entry\'s served target', () => {
    const waiting = waitingOnUserOf(waitingOnUserBoard());
    const actions = [...waiting.escalated, ...waiting.byAge].map((item) => [item.idText, item.action.label, item.action.route]);
    expect(actions).toEqual([
      ['E3', 'Answer', { tab: 'questions', item: 'E3' }],
      ['D2', 'Answer', { tab: 'tickets', item: 'draft/D2' }],
      ['E2', 'Answer', { tab: 'questions', item: 'E2' }],
      ['#009', 'Ready', { tab: 'tickets', item: 'ticket/009' }],
      ['#006', 'Review', { tab: 'tickets', item: 'ticket/006' }],
      ['#005', 'Accept', { tab: 'tickets', item: 'ticket/005' }],
      ['#015', 'Ready', { tab: 'tickets', item: 'ticket/015' }],
      ['E4', 'Answer', { tab: 'questions', item: 'E4' }],
    ]);
  });

  test('an entry whose target is a job or an incident routes to its agent or to the Assistant', () => {
    const [first] = WAITING_ATTENTION;
    if (first === undefined) throw new Error('the waiting board serves attention');
    const board = waitingOnUserBoard({
      attention: [
        {
          ...first, kind: 'question', key: 'job:J7', target: { subject: 'job', id: 'J7' }
        },
        {
          ...first, kind: 'question', key: 'incident:I5', target: { subject: 'incident', id: 'I5' }
        },
      ],
    });
    expect(waitingOnUserOf(board).byAge.map((item) => item.action.route)).toEqual([{ tab: 'agents', item: 'J7' }, { tab: 'assistant', item: null }]);
  });

  test('the escalated entries lead with the one primary action, the rest keep the served order', () => {
    const waiting = waitingOnUserOf(waitingOnUserBoard());
    expect(waiting.escalated.map((item) => [item.idText, item.escalatedFromIncidentId, item.action.primary])).toEqual([['E3', 'I2', true]]);
    expect(waiting.byAge.every((item) => !item.action.primary)).toBe(true);
    expect(waiting.byAge.map((item) => item.key)).toEqual(WAITING_ATTENTION.slice(1).map((entry) => entry.key));
  });

  test('the total and the escalated count, and a board where nothing waits counts none', () => {
    const waiting = waitingOnUserOf(waitingOnUserBoard());
    expect([waiting.total, waiting.escalatedCount]).toEqual([8, 1]);
    const nothing = waitingOnUserOf(nothingWaitingBoard());
    expect([nothing.total, nothing.escalatedCount, nothing.escalated, nothing.byAge]).toEqual([0, 0, [], []]);
  });
});

describe('the tab counts and the accessible names', () => {
  test('Questions is escalated while any decision is, Tickets sums drafts and reviews, Progress the code to approve, the Assistant its incidents in grey', () => {
    const board = waitingOnUserBoard();
    expect(tabCountsOf(board, waitingOnUserOf(board))).toEqual({
      tickets:   { count: 4, tone: 'waiting', ariaLabel: 'Tickets, 4 wait on User' },
      progress:  { count: 1, tone: 'waiting', ariaLabel: 'Progress, 1 waits on User' },
      questions: { count: 3, tone: 'escalated', ariaLabel: 'Questions, 3 questions wait on User, 1 escalated' },
      assistant: { count: 1, tone: 'neutral', ariaLabel: 'Assistant, 1 incident the Assistant is settling' },
    });
  });

  test('the drafts waiting on User are the drafts and the tickets for review, Tickets\' count', () => {
    expect([draftsWaitingCountOf(waitingOnUserOf(waitingOnUserBoard())), draftsWaitingCountOf(waitingOnUserOf(nothingWaitingBoard()))]).toEqual([4, 0]);
  });

  test('with nothing escalated Questions waits in rose, one item reads singular, and a zero count gives no entry; Intake never gets one', () => {
    const board = waitingOnUserBoard({ decisions: [AGENT_DECISION], incidents: [], attention: WAITING_ATTENTION.filter((entry) => entry.idText === 'E4'), });
    const counts = tabCountsOf(board, waitingOnUserOf(board));
    expect(counts.questions).toEqual({ count: 1, tone: 'waiting', ariaLabel: 'Questions, 1 question waits on User' });
    expect([counts.tickets, counts.progress, counts.assistant, counts.intake]).toEqual([undefined, undefined, undefined, undefined]);
    const nothing = nothingWaitingBoard();
    expect(tabCountsOf(nothing, waitingOnUserOf(nothing))).toEqual({});
  });

  test('the pill names the total and the escalated, and none when nothing waits', () => {
    expect(pillAriaLabelOf(waitingOnUserOf(waitingOnUserBoard()))).toBe('Waiting on User: 8, 1 escalated');
    const unescalated = waitingOnUserBoard({ attention: WAITING_ATTENTION.map((entry) => ({ ...entry, kind: entry.kind === 'escalated-question' ? 'question' : entry.kind })) });
    expect(pillAriaLabelOf(waitingOnUserOf(unescalated))).toBe('Waiting on User: 8');
    expect(pillAriaLabelOf(waitingOnUserOf(nothingWaitingBoard()))).toBe('Waiting on User: none');
  });
});

describe('a held ticket', () => {
  const board = waitingOnUserBoard({ attention: [...WAITING_ATTENTION, HELD_TICKET_ATTENTION] });

  test('opens on the ticket\'s artifacts, where its alert says why it is held, with the served label', () => {
    const held = waitingOnUserOf(board).byAge.find((item) => item.kind === 'ticket-held');
    expect([held?.action.label, held?.action.route, held?.action.primary]).toEqual(['Open', { tab: 'artifacts', item: 'ticket/142' }, false]);
  });

  test('is counted on Tickets and named Held in the failure colours', () => {
    expect(draftsWaitingCountOf(waitingOnUserOf(board))).toBe(draftsWaitingCountOf(waitingOnUserOf(waitingOnUserBoard())) + 1);
    expect(ATTENTION_KIND_WORDING['ticket-held']).toEqual({ text: 'Held', state: 'paused', isFailure: true });
  });
});

describe('a ticket at an approval', () => {
  const board = waitingOnUserBoard({ attention: [...WAITING_ATTENTION, SIGN_OFF_ATTENTION] });

  test('opens on the ticket\'s artifacts, the approval where User signs off its files, with the served label', () => {
    const waiting = waitingOnUserOf(board).byAge.find((item) => item.kind === 'sign-off');
    expect([waiting?.action.label, waiting?.action.route, waiting?.action.primary]).toEqual(['Open', { tab: 'artifacts', item: 'ticket/144' }, false]);
  });

  test('is counted on Tickets and named Sign off, not in the failure colours', () => {
    expect(draftsWaitingCountOf(waitingOnUserOf(board))).toBe(draftsWaitingCountOf(waitingOnUserOf(waitingOnUserBoard())) + 1);
    expect(ATTENTION_KIND_WORDING['sign-off']).toEqual({ text: 'Sign off', state: 'ready-for-review', isFailure: false });
  });
});

describe('a ticket at Approve the code', () => {
  test('is named Approve, the word of the approval of the code', () => {
    expect(ATTENTION_KIND_WORDING['merge-accept']).toEqual({ text: 'Approve', state: 'ready-for-review', isFailure: false });
  });
});

describe('a ticket at Approve the code asked again, and one whose bring-up stalled', () => {
  const board = waitingOnUserBoard({ attention: [...WAITING_ATTENTION, CODE_ASKED_AGAIN_ATTENTION, BRING_UP_STALLED_ATTENTION] });

  test('each opens on the ticket, where User approves the code or chooses how to go on, with the served label', () => {
    const waiting = waitingOnUserOf(board).byAge.filter((item) => item.kind === 'code-asked-again' || item.kind === 'bring-up-stalled');
    expect(waiting.map((item) => [item.kind, item.action.label, item.action.route])).toEqual([
      ['code-asked-again', 'Open', BoardRouter.routeOfTarget({ subject: 'ticket', id: '145' })],
      ['bring-up-stalled', 'Open', BoardRouter.routeOfTarget({ subject: 'ticket', id: '146' })],
    ]);
  });

  test('are counted on Tickets and named, the stall in the failure colours', () => {
    expect(draftsWaitingCountOf(waitingOnUserOf(board))).toBe(draftsWaitingCountOf(waitingOnUserOf(waitingOnUserBoard())) + 2);
    expect([ATTENTION_KIND_WORDING['code-asked-again'], ATTENTION_KIND_WORDING['bring-up-stalled']]).toEqual([
      { text: 'Asked again', state: 'ready-for-review', isFailure: false },
      { text: 'Stalled', state: 'paused', isFailure: true },
    ]);
  });
});

describe('a ticket whose hook could not run', () => {
  const board = waitingOnUserBoard({ attention: [...WAITING_ATTENTION, HOOK_WAIT_ATTENTION] });

  test('opens on the ticket\'s artifacts, where User runs the hook again or moves the ticket past it, with the served label', () => {
    const waiting = waitingOnUserOf(board).byAge.find((item) => item.kind === 'hook-wait');
    expect([waiting?.action.label, waiting?.action.route, waiting?.action.primary]).toEqual(['Open', { tab: 'artifacts', item: 'ticket/143' }, false]);
  });

  test('is counted on Tickets and named Hook in the failure colours', () => {
    expect(draftsWaitingCountOf(waitingOnUserOf(board))).toBe(draftsWaitingCountOf(waitingOnUserOf(waitingOnUserBoard())) + 1);
    expect(ATTENTION_KIND_WORDING['hook-wait']).toEqual({ text: 'Hook', state: 'paused', isFailure: true });
  });
});
