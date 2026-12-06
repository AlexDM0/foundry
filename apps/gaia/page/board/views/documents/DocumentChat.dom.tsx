/**
 * The side of the file's agent in a happy-dom document: Stop and the queueing composer while a turn works, withdrawing a queued comment,
 * Cmd/Ctrl+Enter for the whole file, Ask first or Auto-apply, Compact and Clear, an edit's Apply, Discard and Edit first, and how the
 * chat's cards, notes and composer read.
 */
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { useState } from 'react';

import { MarkdownBlocks }                                   from '../../../../src/lib/markdown-render/MarkdownBlocks.ts';
import type { BoardTranscriptEntryDocument }                from '../../../@types/board/ConversationDocument.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION } from '../../testing/FakeControls.ts';
import { onBoard }                                          from '../../testing/OnBoard.ts';
import {
  DOCUMENT_STATES,
  DOCUMENTS_TICKET_ID,
  EDITED_SPECS,
  editedFileOf,
  SAVED_CHOICE_QUESTION,
  SPEC_ASKS_EDITED,
  SPEC_TRANSCRIPT_ASKS,
  SPEC_TRANSCRIPT_IDLE,
  SPEC_TRANSCRIPT_SPLIT,
  SPEC_TRANSCRIPT_WORKING,
  TEST_CRITERIA_STATES
} from '../../testing/TicketDocumentsFixture.ts';
import type { EditedArtifact }                                         from './ArtifactEditorModel.ts';
import { DocumentAgentStripModelUtil, type DocumentViewMode }          from './DocumentAgentStripModel.ts';
import { DocumentChat }                                                from './DocumentChat.tsx';
import { DocumentChatModel, type DocumentChat as DocumentChatContent } from './DocumentChatModel.ts';
import { DocumentQuestionsModel }                                      from './DocumentQuestionsModel.ts';
import { InlineProposal }                                              from './ProposalCard.tsx';
import { ProposalModel }                                               from './ProposalModel.ts';

afterEach(cleanup);

const PLACE = {
  ticketId: '004', fileName: 'spec.md', document: 'spec', agentName: 'Spec agent'
} as const;

interface ChatSurroundings {
  readonly view?:        DocumentViewMode;
  readonly draftIsOpen?: boolean;
}

function renderChat(
  artifact: EditedArtifact,
  transcript: readonly BoardTranscriptEntryDocument[],
  { view = 'preview', draftIsOpen = false }: ChatSurroundings = {},
) {
  const chat = DocumentChatModel.documentChatOf(artifact, transcript);
  const strip = DocumentAgentStripModelUtil.stripOf({ artifact, chat, view });
  const controls = fakeControls();
  controls.render(onBoard(
    <DocumentChat
      place={artifact.place}
      chat={chat}
      strip={strip}
      view={view}
      draftIsOpen={draftIsOpen}
      proposalMode="ask-first"
      headNumber={artifact.head?.number ?? null}
      settled={false}
      onJumpToAnchor={() => undefined}
      contextReset={artifact.resetsContext ? { freshStart: artifact.session.freshStart } : null}
    />,
  ));
  return controls;
}

describe('while the agent works (artboard 5)', () => {
  test('Stop ends the turn', async () => {
    const controls = renderChat(EDITED_SPECS.specSplit, SPEC_TRANSCRIPT_SPLIT);
    expect(screen.queryByRole('group', { name: 'Agent edits' })).toBeNull();
    await clickSettled(screen.getByRole('button', { name: 'Stop' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'artifact-session-turn-stop', ticketId: '004', fileName: 'spec.md'
    }]);
  });

  test('a queued comment waits under the composer, and × withdraws it', async () => {
    const controls = renderChat(EDITED_SPECS.specSplit, SPEC_TRANSCRIPT_SPLIT);
    expect(screen.getByText('Queued for the agent')).toBeTruthy();
    expect(screen.getByText('Sends when the agent finishes C3.')).toBeTruthy();
    await clickSettled(screen.getByRole('button', { name: 'Remove C4 from the queue' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'artifact-session-comment-withdraw', ticketId: '004', fileName: 'spec.md', messageId: 'M5'
    }]);
  });

  test('the composer queues with Queue ⌘↵, and Cmd+Enter sends a message about the whole document', async () => {
    const controls = renderChat(EDITED_SPECS.specSplit, SPEC_TRANSCRIPT_SPLIT);
    const composer = screen.getByRole('textbox', { name: 'Message the spec agent' });
    expect(screen.getByRole('button', { name: 'Queue ⌘↵' })).toBeTruthy();
    fireEvent.change(composer, { target: { value: 'Keep the open question short.' } });
    await act(async () => {
      fireEvent.keyDown(composer, { key: 'Enter', metaKey: true });
      await Promise.resolve();
    });
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'artifact-session-comment', ticketId: '004', fileName: 'spec.md', anchor: null, text: 'Keep the open question short.',
    }]);
  });
});

describe('while the agent idles with an edit proposed (artboard 4)', () => {
  test('offers Ask first or Auto-apply, and Auto-apply sends the mode', async () => {
    const controls = renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    expect(screen.getByRole('button', { name: 'Send ⌘↵' })).toBeTruthy();
    await clickSettled(within(screen.getByRole('group', { name: 'Agent edits' })).getByRole('button', { name: 'Auto-apply' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'artifact-session-mode-set', ticketId: '004', fileName: 'spec.md', mode: 'auto-apply'
    }]);
  });

  test('the diff card numbers its lines and Apply and Discard send the proposal', async () => {
    const controls = renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    const card = screen.getByRole('group', { name: 'Proposed edit, line 29' });
    expect([...card.querySelectorAll('.board-document-diff-number')].map((cell) => cell.textContent)).toEqual(['29', '29']);
    await clickSettled(within(card).getByRole('button', { name: 'Apply' }));
    await clickSettled(within(card).getByRole('button', { name: 'Discard' }));
    expect<unknown[]>(controls.sent.map((command) => command.kind)).toEqual(['artifact-session-proposal-apply', 'artifact-session-proposal-discard']);
  });
});

describe('what the chat draws', () => {
  test('the agent\'s turns are Markdown: bold and code keep their emphasis', () => {
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    const log = screen.getByRole('log', { name: 'Chat with the spec agent' });
    expect([...log.querySelectorAll('strong')].map((bold) => bold.textContent)).toContain('Saved choice');
    expect([...log.querySelectorAll('code')].map((code) => code.textContent)).toEqual(['check:contrast', 'package.json']);
  });

  test('a comment card sets only its name and lines in mono, and one whose edit waits is marked and offers ↦ show', () => {
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    const waiting = screen.getByRole('button', { name: 'Show C2 · § 4 Acceptance › A3 · line 29 · Preview' });
    const settled = screen.getByRole('button', { name: 'Show C1 · § 3 Behaviour · line 15 · Preview' });
    expect([...waiting.querySelectorAll('.board-document-mono')].map((mono) => mono.textContent)).toEqual(['C2', 'line 29']);
    expect([waiting.hasAttribute('data-answering'), waiting.textContent.includes('↦ show')]).toEqual([true, true]);
    expect([settled.hasAttribute('data-answering'), settled.textContent.includes('↦ show')]).toEqual([false, false]);
  });

  test('an edit\'s card says what Apply closes', () => {
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    expect(screen.getByText('Applying closes C2; its mark turns to ✓ C2.')).toBeTruthy();
  });

  test('while the agent reads, the chat names the whole path it reads', () => {
    renderChat(EDITED_SPECS.specSplit, SPEC_TRANSCRIPT_SPLIT);
    expect(screen.getByText('apps/storefront/server/render.ts').closest('.board-document-activity')).toBeTruthy();
    cleanup();
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    expect(document.querySelector('.board-document-activity')).toBeNull();
  });

  test('a note of the board\'s stands as a dashed note before the agent\'s turn', () => {
    const spec = EDITED_SPECS.specIdle;
    const [first] = spec.session.messages;
    if (first === undefined) throw new Error('no message');
    const boardNote = {
      ...first, messageId: 'M0', from: 'board' as const, text: 'The ticket was moved back to Spec.', agentTurn: 1
    };
    renderChat({ ...spec, session: { ...spec.session, messages: [boardNote] } }, SPEC_TRANSCRIPT_IDLE);
    const note = screen.getByText('The ticket was moved back to Spec.');
    expect(note.className).toBe('board-document-board-note');
    expect(note.nextElementSibling?.className).toBe('board-document-agent-turn');
  });

  test('the composer asks for lines in Code and text elsewhere, says where a comment being written lands, and names the version only while no edit waits', () => {
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE, { view: 'code', draftIsOpen: true });
    const composer = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Message the spec agent' });
    expect(composer.placeholder).toBe('Ask about the whole spec.md, or select lines to comment on one part');
    expect(screen.getByText('A comment lands here as its own message')).toBeTruthy();
    cleanup();
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Message the spec agent' }).placeholder)
      .toBe('Ask about the whole spec.md, or select text in it to comment on one part');
    expect(screen.queryByText('Sees the whole spec.md at v4')).toBeNull();
    cleanup();
    renderChat(EDITED_SPECS.specWorking, SPEC_TRANSCRIPT_WORKING);
    expect(screen.getByText('Sees the whole spec.md at v4')).toBeTruthy();
  });

  test('while a comment is written, the waiting edit folds to one line that Show unfolds, and the cards drop the view shown', () => {
    renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE, { draftIsOpen: true });
    expect(screen.queryByText('Applying closes C2; its mark turns to ✓ C2.')).toBeNull();
    const waiting = screen.getByRole('button', { name: 'Show C2 · § 4 Acceptance › A3 · line 29 · Preview' });
    expect([waiting.textContent.includes('· Preview'), waiting.textContent.includes('↦ show')]).toEqual([false, false]);
    expect(screen.getByText('Edit proposed for line 29')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(screen.getByText('Applying closes C2; its mark turns to ✓ C2.')).toBeTruthy();
  });

  test('the working agent\'s whole path shows only where the strip shortens it', () => {
    renderChat(EDITED_SPECS.specWorking, SPEC_TRANSCRIPT_WORKING);
    expect(document.querySelector('.board-document-activity')).toBeNull();
  });
});

describe('the agent\'s context', () => {
  test('Compact and Clear each send their command by the file\'s name', async () => {
    const controls = renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    await clickSettled(screen.getByRole('button', { name: 'Compact the conversation' }));
    await clickSettled(screen.getByRole('button', { name: 'Clear the agent\'s context' }));
    expect<unknown[]>(controls.sent).toEqual([
      {
        ...SENT_COMMAND_VERSION, kind: 'artifact-session-compact', ticketId: '004', fileName: 'spec.md'
      },
      {
        ...SENT_COMMAND_VERSION, kind: 'artifact-session-clear', ticketId: '004', fileName: 'spec.md'
      },
    ]);
  });

  test('once cleared, says how the agent starts again and offers Clear no more', () => {
    renderChat(editedFileOf(DOCUMENT_STATES.specCleared).artifact, SPEC_TRANSCRIPT_IDLE);
    expect(screen.getByText('Cleared. The agent starts again with the file as it is now.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Clear the agent\'s context' }).disabled).toBe(true);
  });

  test('a refused Compact reads the forge\'s sentence', async () => {
    const controls = renderChat(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE);
    controls.answerNextWith({ verdict: 'refused', refusal: 'The spec agent of ticket 004 is working; compact it once its turn ends.' });
    await clickSettled(screen.getByRole('button', { name: 'Compact the conversation' }));
    expect(screen.getByText('The spec agent of ticket 004 is working; compact it once its turn ends.')).toBeTruthy();
  });

  test('the editing agent of a hook\'s file offers neither', () => {
    renderChat(editedFileOf(TEST_CRITERIA_STATES.changed).artifact, []);
    expect(screen.queryByRole('button', { name: 'Compact the conversation' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Message the editing agent' })).toBeTruthy();
  });
});

describe('an edit inline', () => {
  test('Edit first opens the agent\'s lines in a field, and Apply sends User\'s own', async () => {
    const [proposal] = ProposalModel.openProposalsOf('Spec agent', EDITED_SPECS.specIdle.session.proposals);
    if (proposal === undefined) throw new Error('no proposal');
    const controls = fakeControls();
    controls.render(onBoard(<InlineProposal place={PLACE} proposal={proposal} />));
    expect(screen.getByRole('group', { name: 'Spec agent proposes · line 29 only' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit first' }));
    const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your text for edit 1' });
    expect(field.value).toContain('bun run check:contrast');
    fireEvent.change(field, { target: { value: '- [ ] **A3** `bun run check:contrast` passes.' } });
    await clickSettled(screen.getByRole('button', { name: 'Apply' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION,
      kind:             'artifact-session-proposal-apply',
      ticketId:         '004',
      fileName:         'spec.md',
      proposalId:       'P3',
      replacementLines: [['- [ ] **A3** `bun run check:contrast` passes.']],
    }]);
  });
});

describe('the open question (artboard 11)', () => {
  test('comes to the chat\'s top as it unfolds, and not again when the agent\'s turn changes while User reads down its card', () => {
    const spec = SPEC_ASKS_EDITED;
    const questions = DocumentQuestionsModel.documentQuestionsOf({
      decisions: [SAVED_CHOICE_QUESTION], messages: spec.session.messages, ticketId: DOCUMENTS_TICKET_ID, document: 'spec', blocks: MarkdownBlocks.blocksOf(spec.markdown),
    });
    const idle = DocumentChatModel.documentChatOf(spec, SPEC_TRANSCRIPT_ASKS, questions);
    const strip = DocumentAgentStripModelUtil.stripOf({ artifact: spec, chat: idle, view: 'preview' });
    let showChat: (chat: DocumentChatContent) => void = () => undefined;

    function ChatOverTurns() {
      const [chat, setChat] = useState(idle);
      showChat = setChat;
      return (
        <DocumentChat
          place={PLACE}
          chat={chat}
          strip={strip}
          view="preview"
          draftIsOpen={false}
          proposalMode="ask-first"
          headNumber={spec.head?.number ?? null}
          settled={false}
          expandedQuestionId="E7"
          onJumpToAnchor={() => undefined}
          contextReset={null}
        />
      );
    }
    fakeControls().render(onBoard(<ChatOverTurns />));
    const chatElement = document.querySelector<HTMLElement>('.board-document-chat');
    const card = document.querySelector<HTMLElement>('.board-document-question[data-state="open"]');
    if (chatElement === null || card === null) throw new Error('no chat or no open question');
    card.getBoundingClientRect = () => ({ top: -100 }) as DOMRect;
    chatElement.scrollTop = 500;
    act(() => {
      showChat({ ...idle, working: true });
    });
    expect(chatElement.scrollTop).toBe(500);
  });
});
