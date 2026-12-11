/**
 * The editing agent of a file a hook made reads the files that hook read: an agent hook's Context or a script hook's Reads, the ticket's
 * record among them when named, from the version the ticket's wait entered with. Its own file is shown as its head, never again here.
 */
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { TicketRecordWriter }                        from '../../adapters/ticket-record/TicketRecordWriter.ts';
import type { Job }                                  from '../../domain/tracker-model/@types/Job.ts';
import type { ContextEntry, Hook }                   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { ArtifactDeliverer, TicketRecordEntry } from '../../domain/tracker-model/@types/TicketRecord.ts';
import {
  agentHookOf,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  scriptHookOf,
  versionWithHooks
} from '../../domain/tracker-model/testing/HookRunWorld.ts';
import { ArtifactVersionUtil }                            from '../../shared/utils/ArtifactVersionUtil.ts';
import { createInMemoryTicketArtifactStorage }            from '../../testing/InMemoryTicketArtifactStorage.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { createTicketArtifacts }                          from '../artifact-storage/TicketArtifacts.ts';
import { NO_RUN_CONTEXT, RunContextFiles }                from './RunContextFiles.ts';

const TICKET_ID = '001';
const HOOK_FILE = 'review-notes.md';
const TICKET_TEXT = '## Acceptance\n\nA1. Alex Example sees the total.\n';
const HOOK_FILE_TEXT = '# Review notes\n\nName the currency.\n';

const DELIVERS_THE_HOOK_FILE = [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' as const } }];

const HOOK_READS: ContextEntry[] = [
  { kind: 'delivered-file', fileName: 'ticket.md' },
  { kind: 'delivered-file', fileName: HOOK_FILE },
  { kind: 'kept-by-forge', file: 'meta.json' },
];

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function versionEntryOf(fileName: string, text: string, deliveredBy: ArtifactDeliverer): TicketRecordEntry {
  const content = new TextEncoder().encode(text);
  return {
    entry: 'artifact-version', fileName, version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, at: HOOK_RUN_AT, deliveredBy
  };
}

/** A ticket in progress waiting after the build at hook-1, or at no hook point, whose run made the hook's file, with that file's editing agent. */
async function editingAgentWorldOf(hook: Hook, ticketWaits: boolean) {
  const entries = [
    versionEntryOf('ticket.md', TICKET_TEXT, { kind: 'person', rowId: 'ticket', userId: 'USER' }),
    versionEntryOf(HOOK_FILE, HOOK_FILE_TEXT, hook.workDoneBy === 'agent'
      ? {
        kind: 'agent', rowId: 'hook-1', runIdentity: 'J7/1', jobId: 'J7'
      }
      : { kind: 'script', rowId: 'hook-1', runIdentity: 'J7/1' }),
  ];
  const world = hookRunWorldOf({
    version:              versionWithHooks({ 'after-the-build': [hook] }),
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([[TICKET_ID, { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries } }]]),
  });
  if (ticketWaits) world.board.enterHookPoint(TICKET_ID, { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt('c'.repeat(40)) }, HOOK_RUN_AT);
  const storage = createInMemoryTicketArtifactStorage({ adapterId: 'files' });
  for (const [fileName, text] of [['ticket.md', TICKET_TEXT], [HOOK_FILE, HOOK_FILE_TEXT]] as const) {
    const content = new TextEncoder().encode(text);
    await storage.writeArtifactVersion({
      ticketNumber: TICKET_ID, fileName, version: ArtifactVersionUtil.versionOf(content), content
    });
  }
  await storage.writeTicketRecord({ ticketNumber: TICKET_ID, content: TicketRecordWriter.contentsOf(TICKET_ID, entries) });
  const { job } = world.board.launchJob({
    kind: 'document-agent', role: 'editing-agent', ticketIds: [TICKET_ID], parentJobId: null, attempt: 1, target: null, fileName: HOOK_FILE
  }, HOOK_RUN_AT);
  const trackerDataFolder = createScratchDirectory('run-context-hooks-file');
  scratchFolders.push(trackerDataFolder);
  return {
    board: world.board, job, trackerDataFolder, ticketArtifacts: createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => 'files' })
  };
}

async function runContextOfEditingAgent(hook: Hook, ticketWaits = true) {
  const {
    board, job, ticketArtifacts, trackerDataFolder
  } = await editingAgentWorldOf(hook, ticketWaits);
  return RunContextFiles.runContextOf({
    board, job: job as Readonly<Job>, ticketArtifacts, trackerDataFolder
  });
}

describe('the editing agent of a hook\'s file', () => {
  test('reads the files its agent hook\'s Context names, the ticket\'s record among them, and not its own file', async () => {
    const context = await runContextOfEditingAgent(agentHookOf('hook-1', { context: HOOK_READS, delivers: DELIVERS_THE_HOOK_FILE }));

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect(context.textFiles.map((file) => file.fileName)).toEqual(['ticket.md']);
    expect(context.textFiles[0]?.text).toBe(TICKET_TEXT);
    expect(context.readCopies.map((copy) => copy.fileName)).toEqual(['meta.json']);
    expect([context.damaged, context.unmatched]).toEqual([[], []]);
  });

  test('reads the files its script hook\'s Reads names', async () => {
    const scriptHook = scriptHookOf('hook-1', { reads: [{ kind: 'delivered-file', fileName: 'ticket.md' }], delivers: DELIVERS_THE_HOOK_FILE });
    const context = await runContextOfEditingAgent(scriptHook);

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect(context.textFiles.map((file) => file.fileName)).toEqual(['ticket.md']);
  });

  test('reads nothing once no wait of the ticket names its hook, though the hook still names files', async () => {
    const context = await runContextOfEditingAgent(agentHookOf('hook-1', { context: HOOK_READS, delivers: DELIVERS_THE_HOOK_FILE }), false);

    expect(context).toEqual(NO_RUN_CONTEXT);
  });

  test('reads nothing when its hook names no file', async () => {
    const context = await runContextOfEditingAgent(agentHookOf('hook-1', { context: [], delivers: DELIVERS_THE_HOOK_FILE }));

    expect(context).toEqual(NO_RUN_CONTEXT);
  });
});
