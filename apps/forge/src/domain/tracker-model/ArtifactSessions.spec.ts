/**
 * A file that is no spec or plan: a hook's file and `ticket.md` change at their step only, a hook's until its approval signed it, open no
 * document, and a hook's hand-over, an offer too, is queued at its step; a person's version pins a hook's file over its next hand-over, one
 * from changed inputs is offered; an edit of the ticket's text at its hook point enters it again.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf }         from '../../testing/BoardFixtures.ts';
import type { LogRecord }          from './@types/LogRecord.ts';
import type { DeliversEntry }      from './@types/Pipeline.ts';
import type { TicketRecordEntry }  from './@types/TicketRecord.ts';
import type { DocumentMoveJudges } from './TicketDocuments.ts';
import {
  agentHookOf,
  handedOverAt,
  HOOK_RUN_AT,
  type HookRunWorld,
  hookRunWorldOf,
  versionWithHooks
} from './testing/HookRunWorld.ts';

const HOOK_FILE = 'review-notes.md';

const HOOK_DELIVERS: readonly DeliversEntry[] = [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }];

const JUDGES: DocumentMoveJudges = {
  bodyGapsOf:       () => [],
  conflictNoticeOf: () => 'Example notice',
  versionOfText:    (text) => ({ contentHash: `version of ${text}`, content: new TextEncoder().encode(text) }),
};

function launchOf(jobId: string, readsVersion: string): LogRecord {
  return {
    at:     HOOK_RUN_AT,
    kind:   'job-launched',
    jobId,
    fields: {
      kind: 'agent-hook', role: 'hook-agent', ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null, hookId: 'hook-1', readsVersion
    },
  };
}

function hookVersionEntry(version: string, jobId: string): TicketRecordEntry {
  return {
    entry:       'artifact-version',
    fileName:    HOOK_FILE,
    version,
    byteCount:   5,
    at:          HOOK_RUN_AT,
    deliveredBy: {
      kind: 'agent', rowId: 'hook-1', runIdentity: `${jobId}/1`, jobId
    },
  };
}

/**
 * A ticket in progress waiting after the build at hook-1, whose first run made `review-notes.md`, followed by the given stored entries; the
 * stored log holds the given launches.
 */
function hookFileWorld(launches: readonly LogRecord[], laterEntries: readonly TicketRecordEntry[] = []): HookRunWorld {
  const entries = [hookVersionEntry('hook one', 'J7'), ...laterEntries];
  const world = hookRunWorldOf({
    version:              versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [...HOOK_DELIVERS] })] }),
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
    storedLogRecords:     [launchOf('J7', 'reads one'), ...launches],
  });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt('c'.repeat(40)) }, HOOK_RUN_AT);
  return world;
}

function handOverOf(world: HookRunWorld, jobId: string, version: string) {
  return world.board.recordArtifactHandOver({
    ticketId:     '001',
    rowId:        'hook-1',
    hookDelivers: HOOK_DELIVERS,
    deliverer:    {
      kind: 'agent', rowId: 'hook-1', runIdentity: `${jobId}/1`, jobId
    },
    runIdentity: `${jobId}/1`,
    files:       [{
      fileName: HOOK_FILE, version, byteCount: 5, content: new TextEncoder().encode(version)
    }],
  }, HOOK_RUN_AT);
}

describe('a hook\'s markdown file', () => {
  test('takes a comment and a save while the ticket waits at its hook point, and its session opens no document', () => {
    const world = hookFileWorld([]);
    const sessions = world.board.artifactSessions();
    expect(sessions.comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT).message).toMatchObject({ messageId: 'M1', from: 'person', state: 'queued' });
    expect(sessions.save('001', HOOK_FILE, 1, '# Notes\n\nThe owner is Alex Example.\n', JUDGES, HOOK_RUN_AT)).toMatchObject({ changed: true, versionNumber: 2 });
    expect(sessions.makerOf('001', HOOK_FILE)).toEqual({ kind: 'person', rowId: 'hook-1', userId: 'USER' });
    expect(world.board.editedDocumentsOf('001')).toBeNull();
  });

  test('refuses a save made on an older version, a file that is no markdown, and both moves once the ticket left the hook point', () => {
    const world = hookFileWorld([]);
    const sessions = world.board.artifactSessions();
    expect(refusalDetailOf(() => sessions.save('001', HOOK_FILE, null, '# Notes\n', JUDGES, HOOK_RUN_AT))).toEqual({
      reason: 'artifact-version-moved', ticketId: '001', fileName: HOOK_FILE, version: null, currentNumber: 1
    });
    const notMarkdown = refusalDetailOf(() => sessions.comment('001', 'diagram.png', null, 'Example', HOOK_RUN_AT));
    expect(notMarkdown).toEqual({ reason: 'artifact-not-markdown', ticketId: '001', fileName: 'diagram.png' });
    world.board.clearHookPoint('001', { how: 'set-by-hand', status: 'in-progress', reason: 'Example reason' }, HOOK_RUN_AT);
    const pastItsStep = {
      reason: 'artifact-not-at-its-step', ticketId: '001', fileName: HOOK_FILE, standing: 'past-its-step'
    } as const;
    expect(refusalDetailOf(() => sessions.comment('001', HOOK_FILE, null, 'Example', HOOK_RUN_AT))).toEqual(pastItsStep);
    expect(refusalDetailOf(() => sessions.save('001', HOOK_FILE, 1, '# Notes\n', JUDGES, HOOK_RUN_AT))).toEqual(pastItsStep);
  });
});

describe('a hook\'s hand-over', () => {
  test('is queued at its step at the first, which stays so once the ticket leaves the hook point in the same change', () => {
    const world = hookRunWorldOf({
      version:              versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [...HOOK_DELIVERS] })] }),
      ticket:               { status: 'in-progress', branch: 'forge/001' },
      ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [] } }]]),
      storedLogRecords:     [launchOf('J7', 'reads one')],
    });
    world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt('c'.repeat(40)) }, HOOK_RUN_AT);
    expect(handOverOf(world, 'J7', 'hook one').stored).toEqual([HOOK_FILE]);
    world.board.clearHookPoint('001', { how: 'set-by-hand', status: 'in-progress', reason: 'Example reason' }, HOOK_RUN_AT);
    expect(world.board.standingOfQueuedTicketFile('001', HOOK_FILE)).toBe('at-its-step');
  });

  test('queues the version it offers over a person\'s stored pin at its step, which stays so once the ticket leaves the hook point', () => {
    const personsVersion: TicketRecordEntry = {
      entry: 'artifact-version', fileName: HOOK_FILE, version: 'person one', byteCount: 5, at: HOOK_RUN_AT, deliveredBy: { kind: 'person', rowId: 'hook-1', userId: 'USER' },
    };
    const world = hookFileWorld([launchOf('J8', 'reads two')], [personsVersion]);
    expect(handOverOf(world, 'J8', 'hook two').pinned[0]?.offer?.version).toBe('hook two');
    world.board.clearHookPoint('001', { how: 'set-by-hand', status: 'in-progress', reason: 'Example reason' }, HOOK_RUN_AT);
    expect(world.board.standingOfQueuedTicketFile('001', HOOK_FILE)).toBe('at-its-step');
  });
});

describe('a hook\'s file signed off by a Ticket phase approval', () => {
  /** A draft whose hook after the ticket step made `review-notes.md`, which the ticket's approval must sign off; the hook point is left. */
  function approvalWorld(signedOff: boolean): HookRunWorld {
    const version = versionWithHooks({ 'after-the-spec-or-ticket-step': [agentHookOf('hook-1', { delivers: [...HOOK_DELIVERS] })] });
    version.definition.ticketPhase.route = 'single-ticket';
    version.definition.ticketPhase.ticketApproval.enabled = true;
    version.definition.ticketPhase.ticketApproval.mustSignOff = [{ kind: 'delivered-file', fileName: HOOK_FILE }];
    const signOff: TicketRecordEntry = {
      entry: 'sign-off', approvalRowId: 'approve-the-ticket', subject: { kind: 'artifact', fileName: HOOK_FILE }, version: 'hook one', userId: 'USER', at: HOOK_RUN_AT,
    };
    const entries = [hookVersionEntry('hook one', 'J7'), ...(signedOff ? [signOff] : [])];
    return hookRunWorldOf({
      version,
      ticket:               { status: 'draft' },
      ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
    });
  }

  test('stays at its step while the approval waits, so User edits it there, and is past its step once the approval signed it', () => {
    const waiting = approvalWorld(false);
    expect(waiting.board.artifactSessions().save('001', HOOK_FILE, 1, '# Notes by User\n', JUDGES, HOOK_RUN_AT)).toMatchObject({ changed: true, versionNumber: 2 });
    const signed = approvalWorld(true);
    expect(refusalDetailOf(() => signed.board.artifactSessions().save('001', HOOK_FILE, 1, '# Notes by User\n', JUDGES, HOOK_RUN_AT))).toEqual({
      reason: 'artifact-not-at-its-step', ticketId: '001', fileName: HOOK_FILE, standing: 'past-its-step'
    });
  });
});

describe('a pin', () => {
  test('keeps a person\'s version over the hook\'s next hand-over made from the same inputs, and asks nothing', () => {
    const world = hookFileWorld([launchOf('J8', 'reads one')]);
    world.board.artifactSessions().save('001', HOOK_FILE, 1, '# Notes by User\n', JUDGES, HOOK_RUN_AT);
    const recorded = handOverOf(world, 'J8', 'hook two');
    expect([recorded.stored, recorded.withdrawn, recorded.pinned]).toEqual([[], [], [{ fileName: HOOK_FILE, offer: null }]]);
    expect(world.board.artifactSessions().makerOf('001', HOOK_FILE)?.kind).toBe('person');
  });

  test('offers the hook\'s version made from changed inputs and asks the person again; the Apply makes it current and ends the pin', () => {
    const world = hookFileWorld([launchOf('J8', 'reads two')]);
    const sessions = world.board.artifactSessions();
    sessions.save('001', HOOK_FILE, 1, '# Notes by User\n', JUDGES, HOOK_RUN_AT);
    const recorded = handOverOf(world, 'J8', 'hook two');
    expect(recorded.stored).toEqual([]);
    const offer = recorded.pinned[0]?.offer;
    if (offer === null || offer === undefined) throw new Error('the changed inputs offer the hook\'s version');
    sessions.offerHookVersion('001', HOOK_FILE, { offer, summary: 'hook-1 made it anew', notice: 'Example notice' }, HOOK_RUN_AT);
    const session = sessions.sessionOf('001', HOOK_FILE);
    expect(session?.proposals.map((proposal) => [proposal.proposalId, proposal.state, proposal.offer?.version])).toEqual([['P1', 'proposed', 'hook two']]);
    expect(session?.messages.map((message) => [message.from, message.text])).toEqual([['board', 'Example notice']]);
    sessions.applyProposal('001', HOOK_FILE, 'P1', null, JUDGES, HOOK_RUN_AT);
    expect(sessions.makerOf('001', HOOK_FILE)).toEqual({
      kind: 'agent', rowId: 'hook-1', runIdentity: 'J8/1', jobId: 'J8'
    });
    expect(sessions.versionsOf('001', HOOK_FILE).map((version) => version.number)).toEqual([1, 2, 3]);
    expect(sessions.sessionOf('001', HOOK_FILE)?.proposals[0]).toMatchObject({ state: 'applied', appliedNumber: 3 });
  });
});

describe('the ticket\'s own ticket.md', () => {
  function ticketFileWorld(): HookRunWorld {
    const entry: TicketRecordEntry = {
      entry: 'artifact-version', fileName: 'ticket.md', version: 'ticket one', byteCount: 5, at: HOOK_RUN_AT, deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' },
    };
    const world = hookRunWorldOf({
      version:              versionWithHooks({ 'after-the-spec-or-ticket-step': [agentHookOf('hook-1')] }),
      ticket:               { status: 'draft' },
      ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [entry] } }]]),
    });
    world.board.enterHookPoint('001', { hookPoint: 'after-the-spec-or-ticket-step', entry: 'submitted', handedOver: null }, HOOK_RUN_AT);
    return world;
  }

  test('takes a comment in its own session, which opens no document', () => {
    const world = ticketFileWorld();
    world.board.artifactSessions().comment('001', 'ticket.md', null, 'Add the total.', HOOK_RUN_AT);
    expect(world.board.artifactSessions().sessionOf('001', 'ticket.md')?.messages.map((message) => message.text)).toEqual(['Add the total.']);
    expect(world.board.editedDocumentsOf('001')).toBeNull();
  });

  test('edited while the ticket waits at its hook point is a return that enters the hook point again, so every hook runs on the new text', () => {
    const world = ticketFileWorld();
    world.board.artifactSessions().save('001', 'ticket.md', 1, '# Basket\n\nShow the total.\n', JUDGES, HOOK_RUN_AT);
    const hookPointRecords = world.records.filter((record) => record.kind === 'hook-point-left' || record.kind === 'hook-point-entered').slice(-2);
    expect(hookPointRecords.map((record) => [record.kind, record.fields])).toEqual([
      ['hook-point-left', { hookPoint: 'after-the-spec-or-ticket-step', how: 'returned' }],
      ['hook-point-entered', { hookPoint: 'after-the-spec-or-ticket-step', entry: 'submitted', pipelineVersion: 1 }],
    ]);
    expect(world.board.hookPointOfTicket('001')?.hookPoint).toBe('after-the-spec-or-ticket-step');
  });

  test('named in another case is still the ticket\'s text, so its edit enters the hook point again', () => {
    const world = ticketFileWorld();
    world.board.artifactSessions().save('001', 'Ticket.md', 1, '# Basket\n\nShow the total.\n', JUDGES, HOOK_RUN_AT);
    expect(world.records.filter((record) => record.kind === 'hook-point-left' || record.kind === 'hook-point-entered').slice(-2).map((record) => record.kind)).toEqual([
      'hook-point-left', 'hook-point-entered'
    ]);
  });
});
