/**
 * A ticket's hook runs, read from the log: in order, once per version of what they read; section 3's outcomes; a blocking no returned to
 * each hook point's agent at most its count, then parked; the same after a restart; and User's run again and move past, with who and why.
 */
import { describe, expect, test } from 'bun:test';

import { versionOfTextFixture }               from '../../testing/TicketDocumentFixtures.ts';
import type { HookPointEntry, HookPointName } from './@types/HookPoint.ts';
import type { Hook }                          from './@types/Pipeline.ts';
import type { PlaybookStep }                  from './@types/PlaybookStep.ts';
import type { TicketStatus }                  from './@types/Ticket.ts';
import type { DocumentMoveJudges }            from './TicketDocuments.ts';
import {
  agentHookOf,
  BUILT_ONCE,
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  LATER_COMMIT,
  scriptHookOf,
  versionWithHooks,
  type HookRunWorld
} from './testing/HookRunWorld.ts';

const AT = HOOK_RUN_AT;

const NEVER_BLOCKS = { kind: 'never-blocks' } as const;
const RETURNS_TWICE = { kind: 'returns-the-work', atMostTimes: 2 } as const;
const HALTS = { kind: 'halts-for-you' } as const;
const REPORT: Hook['delivers'] = [{ fileName: 'report.md', expects: { kind: 'exactly-one' } }];

function stepKindsOf(steps: readonly PlaybookStep[]): string[] {
  return steps.map((step) => step.kind);
}

/** A ticket in progress whose build ended, entering the hook point after the build with the commit the build handed over. */
function builtWorld(hooks: Hook[], commit = HANDED_OVER_COMMIT): HookRunWorld {
  const world = hookRunWorldOf({ version: versionWithHooks({ 'after-the-build': hooks }), ticket: { status: 'in-progress', branch: 'forge/001' } });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(commit) }, AT);
  return world;
}

function launchedRunOf(world: HookRunWorld): { kind: string; role: string | null; hookId: string | undefined } {
  const run = world.jobs().find((job) => job.hookId !== undefined);
  return { kind: run?.kind ?? 'none', role: run?.role ?? null, hookId: run?.hookId };
}

describe('the hooks of a wait', () => {
  test('run in order, each after the one before passed, and the ticket leaves once the last passed', () => {
    const world = builtWorld([scriptHookOf('hook-1'), agentHookOf('hook-2')]);
    expect(stepKindsOf(world.follow())).toEqual(['launch-hook-run']);
    expect(launchedRunOf(world)).toEqual({ kind: 'script-hook', role: null, hookId: 'hook-1' });
    expect(world.follow()).toEqual([]);

    world.endRun({ outcome: 'said-yes' });
    world.follow();
    expect(launchedRunOf(world)).toEqual({ kind: 'agent-hook', role: 'hook-agent', hookId: 'hook-2' });
    world.endRun({ outcome: 'said-yes' });
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });

  test('a run\'s job carries the hook and the version of what it reads, and its id is the run\'s identity', () => {
    const world = builtWorld([agentHookOf('hook-1', { codeAccess: 'snapshot' })]);
    world.follow();
    const launched = world.records.find((record) => record.kind === 'job-launched');
    expect(launched?.kind === 'job-launched' ? launched.fields : null).toMatchObject({ kind: 'agent-hook', hookId: 'hook-1', readsVersion: `code ${HANDED_OVER_COMMIT}` });
  });

  test('a held ticket starts no run, and starts it once the hold is lifted', () => {
    const world = builtWorld([scriptHookOf('hook-1')]);
    world.board.holdTicket('001', 'by User', AT);
    expect(stepKindsOf(world.follow())).toEqual([]);
    world.board.unholdTicket('001', AT);
    expect(stepKindsOf(world.follow())).toEqual(['launch-hook-run']);
  });
});

describe('once for each version of what a hook reads', () => {
  function returnedAndBuiltAgain(hooks: Hook[], commitAgain: string): HookRunWorld {
    const world = builtWorld([...hooks, agentHookOf('hook-9', { whenItSaysNo: RETURNS_TWICE })]);
    for (let index = 0; index < hooks.length; index += 1) {
      world.follow();
      world.endRun({ outcome: 'said-yes' });
    }
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example is wrong'] });
    expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
    world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(commitAgain) }, AT);
    return world;
  }

  test('a hook that reads the code runs again on a new commit handed over', () => {
    const world = returnedAndBuiltAgain([agentHookOf('hook-1', { codeAccess: 'snapshot' })], LATER_COMMIT);
    world.follow();
    expect(launchedRunOf(world).hookId).toBe('hook-1');
  });

  test('a hook that reads the code does not run again on the same commit: its yes still stands', () => {
    const world = returnedAndBuiltAgain([agentHookOf('hook-1', { codeAccess: 'snapshot' })], HANDED_OVER_COMMIT);
    world.follow();
    expect(launchedRunOf(world).hookId).toBe('hook-9');
  });

  test('a hook that reads nothing runs once for each pass through its hook point', () => {
    const world = returnedAndBuiltAgain([scriptHookOf('hook-1')], HANDED_OVER_COMMIT);
    world.follow();
    expect(launchedRunOf(world).hookId).toBe('hook-1');
  });
});

describe('the outcomes of section 3', () => {
  test.each([
    ['neither blocks nor delivers: recorded, and the flow goes on', NEVER_BLOCKS, [], 'passed'],
    ['does not block and delivers: the ticket waits for a person', NEVER_BLOCKS, REPORT, 'could-not-run'],
    ['blocks and delivers nothing: the ticket waits for a person', RETURNS_TWICE, [], 'could-not-run'],
    ['blocks and delivers: the ticket waits for a person', HALTS, REPORT, 'could-not-run'],
  ] as const)('a hook that could not run and %s', (_name, whenItSaysNo, delivers, standing) => {
    const world = builtWorld([scriptHookOf('hook-1', { whenItSaysNo, delivers: [...delivers] })]);
    world.follow();
    world.endRun({ outcome: 'could-not-run', cause: 'time-bound' });
    expect(world.board.ticketIsAtAHookPoint('001')).toBe(true);
    expect(world.board.hookWaitsOf().map((wait) => wait.waitsFor)).toEqual(standing === 'passed' ? [] : ['could-not-run']);
    expect(stepKindsOf(world.follow())).toEqual(standing === 'passed' ? ['leave-hook-point'] : []);
  });

  test('a no of a hook that never blocks has no meaning: the ticket goes on, also when the hook delivers', () => {
    const world = builtWorld([scriptHookOf('hook-1', { delivers: [...REPORT] })]);
    world.follow();
    world.endRun({ outcome: 'said-no' });
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
  });

  test('a no that halts for User keeps the ticket waiting with the hook\'s findings shown, and returns nothing', () => {
    const world = builtWorld([agentHookOf('hook-1', { whenItSaysNo: HALTS })]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The plan names no test'] });
    expect(world.follow()).toEqual([]);
    expect(world.board.hookWaitsOf()).toEqual([expect.objectContaining({
      ticketId: '001', hookId: 'hook-1', waitsFor: 'said-no', findings: ['The plan names no test'], hookPoint: 'after-the-build'
    })]);
  });
});

describe('a blocking no returns the work to the agent of its hook point', () => {
  /** A ticket of the given status waiting at the hook point by the entry, whose one hook said no and returns the work. */
  function saidNoAt(hookPoint: HookPointName, entry: HookPointEntry, status: TicketStatus, reviewIsOn = false): HookRunWorld {
    const world = hookRunWorldOf({
      version:          versionWithHooks({ [hookPoint]: [agentHookOf('hook-1', { whenItSaysNo: RETURNS_TWICE })] }, reviewIsOn),
      ticket:           { status, branch: 'forge/001' },
      storedLogRecords: [...BUILT_ONCE],
    });
    world.board.enterHookPoint('001', { hookPoint, entry, handedOver: handedOverAt(HANDED_OVER_COMMIT) }, AT);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['Example finding'] });
    return world;
  }

  test('before any code, after the ticket step, the ticket goes back to draft and the ticket\'s agent gets the findings in its file\'s session', () => {
    const world = saidNoAt('after-the-spec-or-ticket-step', 'submitted', 'draft');
    expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    expect(world.tickets[0]?.frontmatter.status).toBe('draft');
    expect(world.records.at(-2)).toMatchObject({ kind: 'hook-point-left', fields: { how: 'returned', hookId: 'hook-1' } });
    expect(world.records.at(-1)).toMatchObject({ kind: 'ticket-document-message-queued', fields: { document: 'ticket.md', messageId: 'M1' } });
    expect(world.board.artifactSessions().sessionOf('001', 'ticket.md')?.messages.map((message) => message.from)).toEqual(['board']);
  });

  test('after the plan the planner takes the work back: a message names the hook and its findings, the plan\'s step opens again, and its agent is launched next', () => {
    const judges: DocumentMoveJudges = {
      bodyGapsOf:       () => [],
      conflictNoticeOf: (proposal) => `Example notice: ${proposal.proposalId} conflicted.`,
      versionOfText:    (text) => ({ contentHash: versionOfTextFixture(text), content: new TextEncoder().encode(text) }),
    };
    const version = versionWithHooks({ 'after-the-plan': [agentHookOf('hook-1', { whenItSaysNo: RETURNS_TWICE })] });
    version.definition.ticketPhase.route = 'spec-then-plan';
    version.definition.ticketPhase.specApproval.enabled = false;
    version.definition.ticketPhase.planApproval.enabled = false;
    const world = hookRunWorldOf({
      version,
      ticket:               { status: 'draft' },
      ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [] } }]]),
    });
    const documents = world.board.ticketDocuments();
    documents.open('001', AT);
    for (const [document, jobId, lines] of [['spec', 'J4', ['# Example spec', '', 'A1. The basket shows two items.']], ['plan', 'J5', ['# Example plan']]] as const) {
      documents.propose('001', document, jobId, {
        baseNumber: null,
        edits:      [{
          fromLine: 1, toLine: 0, originalLines: [], replacementLines: [...lines]
        }],
        summary: `First ${document}`
      }, judges, AT);
      documents.markReady('001', document, judges, AT);
    }
    expect(world.board.hookPointOfTicket('001')?.hookPoint).toBe('after-the-plan');
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The plan names no test'] });
    expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    const plan = world.board.editedDocumentsOf('001')?.documents.find((document) => document.kind === 'plan');
    expect(plan?.session.messages).toEqual([expect.objectContaining({ from: 'board', state: 'queued', text: 'Example agent hook-1 said no: The plan names no test' })]);
    expect(world.follow()).toEqual([{ kind: 'launch-document-agent', ticketId: '001', document: 'plan' }]);
    expect(plan?.session.readyAtNumber).toBeUndefined();
    const corrected = documents.propose('001', 'plan', 'J6', {
      baseNumber: 1,
      edits:      [{
        fromLine: 1, toLine: 1, originalLines: ['# Example plan'], replacementLines: ['# Example plan', '', 'Test the basket.']
      }],
      summary: 'Name the test'
    }, judges, AT);
    expect(corrected.proposal.state).toBe('applied');
  });

  test('after the ticket a blocking no can only halt for User: nothing is returned', () => {
    const world = saidNoAt('after-the-ticket', 'committed', 'committed');
    expect(world.follow()).toEqual([]);
    expect(world.board.hookWaitsOf().map((wait) => wait.waitsFor)).toEqual(['said-no']);
  });

  test('after the build the builder takes the work back: the ticket leaves in progress, and its build is launched next', () => {
    const world = saidNoAt('after-the-build', 'built', 'in-progress');
    expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
    expect(world.tickets[0]?.frontmatter.status).toBe('in-progress');
    expect(stepKindsOf(world.follow())).toEqual(['launch-build']);
  });

  test('after the review the reviewer takes the work back: the ticket stays in review, and its review is launched next', () => {
    const world = saidNoAt('after-the-review', 'reviewed', 'in-review', true);
    expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
    expect(world.tickets[0]?.frontmatter.status).toBe('in-review');
    expect(stepKindsOf(world.follow())).toEqual(['launch-review']);
  });

  test('in review with no review phase the builder takes the work back, the ticket back in progress', () => {
    const world = saidNoAt('after-the-build', 'regated', 'in-review');
    world.follow();
    expect(world.tickets[0]?.frontmatter.status).toBe('in-progress');
  });

  test('after Approve the code the ticket leaves the merge queue with its acceptance', () => {
    const world = saidNoAt('after-approve-the-code', 'accepted', 'in-review', true);
    world.board.setTicketMergeQueued('001', true, AT);
    world.follow();
    expect(world.board.ticketIsMergeQueued('001')).toBe(false);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });

  test('past its count the ticket is parked at its hook point and keeps it; the count reads the same after a restart', () => {
    let world = saidNoAt('after-the-build', 'built', 'in-progress');
    for (let returned = 0; returned < 2; returned += 1) {
      expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
      world = world.restart();
      world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(`${returned}`.repeat(40)) }, AT);
      world.follow();
      world.endRun({ outcome: 'said-no', findings: ['Still wrong'] });
    }
    const steps = world.restart().follow();
    expect(steps).toEqual([{ kind: 'park', ticketId: '001', cause: 'hook-returns-spent' }]);
    world.follow();
    expect(world.tickets[0]?.frontmatter.hold).toBe('parked:hook-returns-spent');
    expect(world.board.hookPointOfTicket('001')?.hookPoint).toBe('after-the-build');
    expect(world.follow()).toEqual([]);
  });
});

describe('User\'s run again and move past', () => {
  function couldNotRun(): HookRunWorld {
    const world = builtWorld([scriptHookOf('hook-1', { whenItSaysNo: HALTS }), scriptHookOf('hook-2')]);
    world.follow();
    world.endRun({ outcome: 'could-not-run', cause: 'time-bound' });
    return world;
  }

  test('a hook that could not run runs again once User asks, and the ask is logged with who and why', () => {
    const world = couldNotRun();
    expect(world.follow()).toEqual([]);
    world.board.askToRunHookAgain('001', 'hook-1', 'The network is back', AT);
    expect(world.records.at(-1)).toMatchObject({
      kind:     'hook-run-again-asked',
      ticketId: '001',
      fields:   {
        hookId: 'hook-1', by: 'USER', reason: 'The network is back', hookPoint: 'after-the-build'
      }
    });
    expect(stepKindsOf(world.follow())).toEqual(['launch-hook-run']);
    expect(world.jobs().filter((job) => job.hookId === 'hook-1')).toHaveLength(1);
  });

  test('a move past passes the hook, logged with who and why, and the next hook runs', () => {
    const world = couldNotRun();
    world.board.moveTicketPastHook('001', 'hook-1', 'Checked by hand', AT);
    expect(world.records.at(-1)).toMatchObject({ kind: 'hook-moved-past', fields: { hookId: 'hook-1', by: 'USER', reason: 'Checked by hand' } });
    world.follow();
    expect(launchedRunOf(world).hookId).toBe('hook-2');
  });

  test('each is refused at a ticket that does not wait on the hook, and without a reason', () => {
    const world = couldNotRun();
    expect(() => world.board.askToRunHookAgain('001', 'hook-1', ' ', AT)).toThrow();
    expect(() => world.board.askToRunHookAgain('001', 'hook-2', 'Why not', AT)).toThrow();
    world.board.askToRunHookAgain('001', 'hook-1', 'Again', AT);
    world.follow();
    expect(() => world.board.moveTicketPastHook('001', 'hook-1', 'It runs', AT)).toThrow();
    const elsewhere = hookRunWorldOf({ version: versionWithHooks({}), ticket: { status: 'committed' } });
    expect(() => elsewhere.board.moveTicketPastHook('001', 'hook-1', 'No wait', AT)).toThrow();
  });
});

describe('a crash between a hook\'s verdict and its record', () => {
  test('a run that ended before the crash is not run again by a fresh Board, which reads its yes from the log', () => {
    const world = builtWorld([scriptHookOf('hook-1')]);
    world.follow();
    world.endRun({ outcome: 'said-yes' });
    expect(stepKindsOf(world.restart().follow())).toEqual(['leave-hook-point']);
  });

  test('a run still live at the crash is not launched twice', () => {
    const world = builtWorld([scriptHookOf('hook-1')]);
    world.follow();
    const restarted = world.restart();
    expect(restarted.follow()).toEqual([]);
    expect(restarted.jobs()).toHaveLength(1);
  });
});

describe('User\'s accept of a hook\'s red', () => {
  /** A hook that reads the code says no and halts for User; a hook after it returns the work, so the ticket passes the hook point again. */
  function haltedWorld(): HookRunWorld {
    const world = builtWorld([scriptHookOf('hook-1', { whenItSaysNo: HALTS, codeAccess: 'snapshot' }), agentHookOf('hook-9', { whenItSaysNo: RETURNS_TWICE })]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example check failed'] });
    return world;
  }

  test('a no that halts for User waits with its findings, and nothing runs until User acts', () => {
    const world = haltedWorld();
    expect(world.board.hookWaitsOf()).toMatchObject([{ hookId: 'hook-1', waitsFor: 'said-no', findings: ['The example check failed'] }]);
    expect(world.follow()).toEqual([]);
  });

  test('the accept lets the flow go on past the red, logged with who accepted which run\'s no and why', () => {
    const world = haltedWorld();
    const redJobId = world.records.findLast((record) => record.kind === 'job-ended')?.jobId;
    world.board.acceptHookRed('001', 'hook-1', 'The example check is known to fail on this branch', AT);
    expect(world.records.at(-1)).toMatchObject({
      kind:     'hook-red-accepted',
      ticketId: '001',
      fields:   {
        hookPoint:    'after-the-build',
        hookId:       'hook-1',
        jobId:        redJobId,
        by:           'USER',
        reason:       'The example check is known to fail on this branch',
        readsVersion: `code ${HANDED_OVER_COMMIT}`,
      },
    });
    world.follow();
    expect(launchedRunOf(world).hookId).toBe('hook-9');
  });

  test('the accept is refused without a reason, at a hook that did not say no, and the red is not moved past by hand', () => {
    const world = haltedWorld();
    expect(() => world.board.acceptHookRed('001', 'hook-1', ' ', AT)).toThrow('hook-move-without-reason');
    expect(() => world.board.acceptHookRed('001', 'hook-9', 'Not its turn', AT)).toThrow('hook-not-waiting');
    expect(() => world.board.moveTicketPastHook('001', 'hook-1', 'Past the red', AT)).toThrow('hook-not-waiting');
    world.board.askToRunHookAgain('001', 'hook-1', 'The example service is back', AT);
    expect(() => world.board.acceptHookRed('001', 'hook-1', 'It is due', AT)).toThrow('hook-not-waiting');
  });

  test('a no that returns the work by itself has no red to accept: the work goes back as the hook says', () => {
    const world = builtWorld([agentHookOf('hook-1', { whenItSaysNo: RETURNS_TWICE })]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example is wrong'] });
    expect(() => world.board.acceptHookRed('001', 'hook-1', 'Past the returned work', AT)).toThrow('hook-not-waiting');
    expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
  });

  test('a no that returns the work has a red to accept once its count parked the ticket, and the hook then stands passed', () => {
    const world = builtWorld([agentHookOf('hook-1', { whenItSaysNo: RETURNS_TWICE })]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example is wrong'] });
    for (let returned = 0; returned < 2; returned += 1) {
      expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
      world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(`${returned}`.repeat(40)) }, AT);
      world.follow();
      world.endRun({ outcome: 'said-no', findings: ['Still wrong'] });
    }
    expect(stepKindsOf(world.follow())).toEqual(['park']);
    expect(world.board.hookWaitsOf()).toMatchObject([{ hookId: 'hook-1', waitsFor: 'said-no' }]);
    world.board.acceptHookRed('001', 'hook-1', 'The example finding is accepted', AT);
    expect(world.records.at(-1)).toMatchObject({ kind: 'hook-red-accepted', fields: { hookId: 'hook-1', reason: 'The example finding is accepted' } });
    expect(world.board.hookWaitsOf()).toEqual([]);
    expect(world.board.hookRunStandingsOf('001')).toEqual([{ hookId: 'hook-1', standing: { standing: 'passed' } }]);
  });

  test('the accept holds for the version it accepted: on a new commit the hook runs again, on the same one it stays passed', () => {
    const returnedAt = (commit: string): HookRunWorld => {
      const world = haltedWorld();
      world.board.acceptHookRed('001', 'hook-1', 'Known to fail', AT);
      world.follow();
      world.endRun({ outcome: 'said-no', findings: ['The example is wrong'] });
      expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
      world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(commit) }, AT);
      world.follow();
      return world;
    };
    expect(launchedRunOf(returnedAt(LATER_COMMIT)).hookId).toBe('hook-1');
    expect(launchedRunOf(returnedAt(HANDED_OVER_COMMIT)).hookId).toBe('hook-9');
  });
});
