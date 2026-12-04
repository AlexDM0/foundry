/**
 * The board state's tickets over a scratch board with no Hephaestus up: a ticket whose own document is delivered shows that document,
 * read from the texts the store's newest write held, since a read without the lock reads no text through the port.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { requireWorkspace }                       from '../../../src/services/tracker/Workspace.ts';
import { ArtifactVersionUtil }                    from '../../../src/shared/utils/ArtifactVersionUtil.ts';
import { nativePlatformPorts }                    from '../../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                         from '../../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                 from '../../../src/testing/ScratchWorkspace.ts';
import { talosChildReadingsWith }                 from '../../../src/testing/TalosChildReadings.ts';
import { describeWhenRecorded }                   from '../../../src/testing/ToolGuard.ts';
import { boardStoreIn }                           from '../../BoardStoreOf.ts';
import { createCapturedCommandContext }           from '../../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository } from '../../testing/InitializedScratchRepository.ts';
import { readBoardState }                         from './BoardStateReader.ts';

const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');
const FILED_AT   = '2026-09-18T20:12:00Z';

const recordedGit = useRecordedGit();

let repositoryDirectory = '';

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('hephaestus', ['--project', 'Example Agency', '--no-hooks'], SPEC_CLOCK, recordedGit);
  recordedGit.enterFlowStage('tracker ready', repositoryDirectory);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenRecorded(['git-recording', 'process-table-recording'], 'the board state a client reads for its tickets', () => {
  test('shows a ticket\'s delivered own document, not its request', async () => {
    const context = createCapturedCommandContext({ currentDirectory: repositoryDirectory });
    const workspace = requireWorkspace(repositoryDirectory);
    const store = boardStoreIn(context, workspace);
    const ownText = '## Acceptance\n\nA1. The basket shows its total.\n';
    const content = new TextEncoder().encode(ownText);
    await store.transactions.transact({
      at:     FILED_AT,
      mutate: (transaction) => {
        const ticket = transaction.records.newTicket({
          title: 'Example basket page', type: 'ticket', requestFor: () => 'Alex Example asks for a basket.\n', at: transaction.at
        });
        transaction.board.fileTicket(ticket, transaction.at);
        const file = { version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content };
        transaction.board.editTicketArtifact({ ticketId: ticket.frontmatter.id, fileName: 'ticket.md', file }, transaction.at);
      },
    });

    const { state } = readBoardState({
      context,
      workspace,
      boardReads:    store.reads,
      boardChildren: talosChildReadingsWith(nativePlatformPorts(), workspace.trackerDirectory),
      notices:       () => [],
      hephaestus:    () => ({
        state: 'serving', url: null, generation: null, codeVersion: 'code-example', installVersion: 1, restartWarning: null, unreadableFiles: []
      }),
    });

    expect(state.page.tickets.map((ticket) => [ticket.bodyMarkdown.includes('Alex Example'), ticket.acceptanceItems.map((item) => item.text)]))
      .toEqual([[false, ['The basket shows its total.']]]);
  });
});
