/**
 * Sign-offs at a hook done by User: the ticket halts there and launches nothing, holds no slot, and is a wait on User; each file is signed
 * off by itself at its version, a file changed after its sign-off is asked again, and the hook passes only once every file is signed off at
 * its current version. A held ticket's sign-off is refused, and so is a file the hook does not ask for.
 */
import { describe, expect, test } from 'bun:test';

import type { SignOffHook }                             from './@types/Pipeline.ts';
import type { PlaybookStep }                            from './@types/PlaybookStep.ts';
import type { ArtifactVersionEntry, TicketRecordEntry } from './@types/TicketRecord.ts';
import { BoardRefusal }                                 from './BoardRefusal.ts';
import {
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  scriptHookOf,
  versionWithHooks,
  type HookRunWorld
} from './testing/HookRunWorld.ts';

const AT = HOOK_RUN_AT;
const REPORT_VERSION = 'a'.repeat(64);
const CHECKLIST_VERSION = 'b'.repeat(64);
const NO_BODY_GAPS = (): readonly [] => [];

function versionEntryOf(fileName: string, version: string): ArtifactVersionEntry {
  return {
    entry: 'artifact-version', fileName, version, byteCount: 12, at: AT, deliveredBy: { kind: 'script', rowId: 'hook-1', runIdentity: 'J1/1' },
  };
}

function signOffHookOf(mustSignOff: SignOffHook['mustSignOff']): SignOffHook {
  return {
    hookId: 'hook-2', name: 'Look at the report', workDoneBy: 'you', mustSignOff, alsoSee: [], showMe: 'what-changed-since-signed-off'
  };
}

/** After its build the ticket passes a script hook that made two files and halts at a hook done by User that must sign both off. */
function haltedWorld(mustSignOff: SignOffHook['mustSignOff'] = [
  { kind: 'delivered-file', fileName: 'report.md' }, { kind: 'delivered-file', fileName: 'checklist.md' },
]): HookRunWorld {
  const version = versionWithHooks({ 'after-the-build': [scriptHookOf('hook-1')] });
  version.definition.hookPoints['after-the-build'].push(signOffHookOf(mustSignOff));
  const entries: TicketRecordEntry[] = [versionEntryOf('report.md', REPORT_VERSION), versionEntryOf('checklist.md', CHECKLIST_VERSION)];
  const world = hookRunWorldOf({
    version,
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
  });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, AT);
  world.follow();
  world.endRun({ outcome: 'said-yes' });
  return world;
}

function stepKindsOf(steps: readonly PlaybookStep[]): string[] {
  return steps.map((step) => step.kind);
}

function signOff(world: HookRunWorld, file: string | null, version: string | null = null): ReturnType<HookRunWorld['board']['signOffAtApproval']> {
  const subject = file === null ? { kind: 'code' as const } : { kind: 'artifact' as const, fileName: file };
  return world.board.signOffAtApproval('001', [{ subject, version }], NO_BODY_GAPS, AT);
}

function standingsOf(world: HookRunWorld): string[] {
  return world.board.approvalWaitOf('001')?.files.map((file) => `${file.subject.kind === 'code' ? 'the code' : file.subject.fileName} ${file.standing}`) ?? [];
}

function refusalReasonOf(act: () => unknown): string | null {
  try {
    act();
    return null;
  } catch (thrown) {
    return thrown instanceof BoardRefusal ? thrown.detail.reason : null;
  }
}

describe('a hook done by User', () => {
  test('halts the ticket, launches nothing and holds no job, and is a wait on User', () => {
    const world = haltedWorld();
    expect(stepKindsOf(world.follow())).toEqual([]);
    expect(world.jobs()).toEqual([]);
    expect(world.board.hookPointOfTicket('001')?.hookPoint).toBe('after-the-build');
    expect(world.board.signOffWaitsOf()).toEqual([{
      ticketId: '001', hookId: 'hook-2', hookName: 'Look at the report', since: AT
    }]);
    expect(standingsOf(world)).toEqual(['report.md to-sign-off', 'checklist.md to-sign-off']);
  });

  test('passes only once both files are signed off, each at its version, with the sign-off in the record and the log', () => {
    const world = haltedWorld();
    expect(signOff(world, 'report.md').changed).toBe(true);
    expect(stepKindsOf(world.follow())).toEqual([]);
    expect(standingsOf(world)).toEqual(['report.md signed-off', 'checklist.md to-sign-off']);
    signOff(world, 'checklist.md', CHECKLIST_VERSION);
    expect(world.records.filter((record) => record.kind === 'sign-off').map((record) => record.kind === 'sign-off' && record.fields)).toEqual([
      { approval: 'hook-2', file: 'report.md', version: REPORT_VERSION },
      { approval: 'hook-2', file: 'checklist.md', version: CHECKLIST_VERSION },
    ]);
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });

  test('asks again for a file whose version changed after its sign-off, and passes once it is signed off again', () => {
    const world = haltedWorld();
    signOff(world, 'report.md');
    const changed = { version: 'c'.repeat(64), byteCount: 9, content: new TextEncoder().encode('Changed.\n') };
    world.board.editTicketArtifact({ ticketId: '001', fileName: 'report.md', file: changed }, AT);
    signOff(world, 'checklist.md');
    expect(standingsOf(world)).toEqual(['report.md asked-again', 'checklist.md signed-off']);
    expect(stepKindsOf(world.follow())).toEqual([]);
    expect(refusalReasonOf(() => signOff(world, 'report.md', REPORT_VERSION))).toBe('sign-off-of-an-older-version');
    signOff(world, 'report.md', 'c'.repeat(64));
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
  });

  test('signs every open file at once, and a second sign-off of a signed file changes nothing', () => {
    const world = haltedWorld();
    signOff(world, 'report.md');
    expect(signOff(world, 'report.md').changed).toBe(false);
    expect(world.board.signOffAtApproval('001', 'every-open-file', NO_BODY_GAPS, AT).logged.length).toBe(1);
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
  });

  test('signs a file named twice in one sign-off once', () => {
    const world = haltedWorld();
    const report = { subject: { kind: 'artifact' as const, fileName: 'report.md' }, version: null };
    expect(world.board.signOffAtApproval('001', [report, report], NO_BODY_GAPS, AT).logged.length).toBe(1);
  });

  test('signs off the code at the commit handed over, where its list names the code', () => {
    const world = haltedWorld([{ kind: 'the-code' }]);
    expect(standingsOf(world)).toEqual(['the code to-sign-off']);
    signOff(world, null, HANDED_OVER_COMMIT);
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
  });

  test('refuses a file it does not ask for, and a ticket that waits at no approval', () => {
    const world = haltedWorld([{ kind: 'delivered-file', fileName: 'report.md' }]);
    expect(refusalReasonOf(() => signOff(world, 'checklist.md'))).toBe('not-a-file-to-sign-off');
    const built = hookRunWorldOf({
      version:              versionWithHooks({}),
      ticket:               { status: 'in-progress', branch: 'forge/001' },
      ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [] } }]]),
    });
    expect(refusalReasonOf(() => built.board.signOffAtApproval('001', 'every-open-file', NO_BODY_GAPS, AT))).toBe('no-approval-waits');
  });

  test('refuses the sign-off of a held ticket, whose record cannot be used', () => {
    const version = versionWithHooks({ 'after-the-build': [] });
    version.definition.hookPoints['after-the-build'].push(signOffHookOf([{ kind: 'delivered-file', fileName: 'report.md' }]));
    const world = hookRunWorldOf({
      version,
      ticket:               { status: 'in-progress', branch: 'forge/001' },
      ticketRecordReadings: new Map([['001', { verdict: 'damaged', problem: { code: 'seal-mismatch' } } as never]]),
    });
    world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, AT);
    expect(refusalReasonOf(() => world.board.signOffAtApproval('001', 'every-open-file', NO_BODY_GAPS, AT))).toBe('ticket-record-unusable');
  });
});

describe('ticket review with two files to sign off', () => {
  function reviewWorld(): HookRunWorld {
    const version = versionWithHooks({});
    version.definition.ticketPhase.route = 'single-ticket';
    version.definition.ticketPhase.ticketApproval.enabled = true;
    version.definition.ticketPhase.ticketApproval.mustSignOff = [
      { kind: 'delivered-file', fileName: 'ticket.md' }, { kind: 'delivered-file', fileName: 'notes.md' },
    ];
    const entries: TicketRecordEntry[] = [
      { ...versionEntryOf('ticket.md', REPORT_VERSION), deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' } },
      { ...versionEntryOf('notes.md', CHECKLIST_VERSION), deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' } },
    ];
    return hookRunWorldOf({
      version,
      ticket:               { status: 'ready-for-review' },
      ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
    });
  }

  test('User\'s ready signs off the ticket\'s own document and the ticket waits for the other file', () => {
    const world = reviewWorld();
    world.board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT);
    expect(world.tickets[0]?.frontmatter.status).toBe('ready-for-review');
    expect(standingsOf(world)).toEqual(['ticket.md signed-off', 'notes.md to-sign-off']);
    signOff(world, 'notes.md');
    expect(world.tickets[0]?.frontmatter.status).toBe('committed');
  });

  test('the other file signed off first, the ready passes the review at once', () => {
    const world = reviewWorld();
    signOff(world, 'notes.md');
    expect(world.tickets[0]?.frontmatter.status).toBe('ready-for-review');
    world.board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT);
    expect(world.tickets[0]?.frontmatter.status).toBe('committed');
  });

  test('refuses User\'s ready of a held ticket, which stays ready for review with nothing signed off', () => {
    const version = versionWithHooks({});
    version.definition.ticketPhase.route = 'single-ticket';
    version.definition.ticketPhase.ticketApproval.enabled = true;
    const world = hookRunWorldOf({
      version,
      ticket:               { status: 'ready-for-review' },
      ticketRecordReadings: new Map([['001', { verdict: 'damaged', problem: { code: 'seal-mismatch' } } as never]]),
    });
    expect(refusalReasonOf(() => world.board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT))).toBe('ticket-record-unusable');
    expect(world.tickets[0]?.frontmatter.status).toBe('ready-for-review');
    expect(world.records.filter((record) => record.kind === 'sign-off')).toEqual([]);
  });
});
