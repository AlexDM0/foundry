/**
 * The chat of a file's agent: each sent message before the turn it opened, the job's own user lines left out; proposals, working turns,
 * queued and untaken messages, the notice that an edit lands on User's text, and the agent's questions, answered ones in place and open
 * ones last.
 */
import { describe, expect, test } from 'bun:test';

import { MarkdownBlocks }   from '../../../../src/lib/markdown-render/MarkdownBlocks.ts';
import {
  DOCUMENTS_TICKET_ID,
  EDITED_SPECS,
  SAVED_CHOICE_QUESTION,
  SPEC_ASKS_EDITED,
  SPEC_TRANSCRIPT_ASKS,
  SPEC_TRANSCRIPT_IDLE,
  SPEC_TRANSCRIPT_SPLIT,
  SPEC_TRANSCRIPT_WORKING
} from '../../testing/TicketDocumentsFixture.ts';
import { DocumentChatModel }      from './DocumentChatModel.ts';
import { DocumentQuestionsModel } from './DocumentQuestionsModel.ts';

function shapeOf(items: readonly { readonly kind: string }[]): string[] {
  return items.map((item) => item.kind);
}

describe('the chat of a working spec agent (artboard 1)', () => {
  const spec = EDITED_SPECS.specWorking;
  const chat = DocumentChatModel.documentChatOf(spec, SPEC_TRANSCRIPT_WORKING);

  test('places each message before the turn it opened, and each settled edit after the turn that answered it', () => {
    expect(shapeOf(chat.items)).toEqual(['message', 'agent-turn', 'proposal-note', 'message', 'agent-turn', 'proposal-note', 'message', 'agent-turn']);
    expect(chat.items.filter((item) => item.kind === 'message').map((item) => (item.kind === 'message' ? item.anchorLine : null))).toEqual([
      null,
      'C1 · § 3 Behaviour · line 15 · Preview',
      'C2 · § 4 Acceptance › A3 · line 29 · Preview',
    ]);
  });

  test('works on C2, reading package.json, and the job\'s own user lines stay out', () => {
    expect([chat.working, chat.answeringComment, chat.runningCall?.toolName]).toEqual([true, 2, 'Read']);
    expect(chat.items.some((item) => item.kind === 'agent-turn' && item.prose.includes('"comment"'))).toBe(false);
  });
});

describe('the chat of an idle spec agent (artboards 2 to 4)', () => {
  const spec = EDITED_SPECS.specIdle;
  const chat = DocumentChatModel.documentChatOf(spec, SPEC_TRANSCRIPT_IDLE);

  test('ends on the proposed edit\'s diff card after C2\'s turn, and the agent no longer works', () => {
    expect(shapeOf(chat.items).slice(-3)).toEqual(['message', 'agent-turn', 'proposal']);
    expect([chat.working, chat.answeringComment, chat.runningCall]).toEqual([false, null, null]);
  });
});

describe('the chat while User edits in Split (artboard 5)', () => {
  const spec = EDITED_SPECS.specSplit;
  const chat = DocumentChatModel.documentChatOf(spec, SPEC_TRANSCRIPT_SPLIT);

  test('answers C3, made on v5, and keeps C4 queued under the composer', () => {
    expect([chat.working, chat.answeringComment, chat.answeringOnVersion]).toEqual([true, 3, 5]);
    expect(chat.queued.map((item) => [item.messageId, item.anchorLine])).toEqual([['M5', 'C4 · § 6 Open questions · line 39 · Preview']]);
    expect(chat.items.some((item) => item.kind === 'message' && item.messageId === 'M5')).toBe(false);
  });

  test('says User\'s edit on the caret\'s line lands under the agent\'s edit to C3\'s lines, proposed against the head', () => {
    expect(chat.answeringLines).toEqual({ from: 17, to: 23 });
    expect(DocumentChatModel.userEditNoticeOf({
      artifact: spec, chat, editing: true, caretLine: 34
    })).toBe('You changed line 34 while the agent works. It proposes against v6, so its edit to lines 17–23 lands on your text, not over it.');
    expect(DocumentChatModel.userEditNoticeOf({
      artifact: spec, chat, editing: false, caretLine: null
    })).toBe('You changed spec.md while the agent works. It proposes against v6, so its edit to lines 17–23 lands on your text, not over it.');
  });

  test('says nothing while the agent answers on the head, User saved nothing since and types nothing', () => {
    const onHead = { ...spec, versions: spec.versions.map((version) => ({ ...version, byPerson: false })) };
    expect(DocumentChatModel.userEditNoticeOf({
      artifact: onHead, chat, editing: false, caretLine: null
    })).toBeNull();
    expect(DocumentChatModel.userEditNoticeOf({
      artifact: onHead, chat, editing: true, caretLine: 34
    })).not.toBeNull();
    const idle = DocumentChatModel.documentChatOf(spec, SPEC_TRANSCRIPT_IDLE);
    expect(DocumentChatModel.userEditNoticeOf({
      artifact: spec, chat: idle, editing: true, caretLine: 34
    })).toBeNull();
  });
});

describe('a message the agent has not taken yet', () => {
  test('follows the turns', () => {
    const spec = EDITED_SPECS.specIdle;
    const [first] = spec.session.messages;
    if (first === undefined) throw new Error('no message');
    const sent = {
      ...spec,
      session: {
        ...spec.session,
        messages: [...spec.session.messages, {
          ...first, messageId: 'M9', agentTurn: null, text: 'One more thing.'
        }]
      }
    };
    const chat = DocumentChatModel.documentChatOf(sent, SPEC_TRANSCRIPT_IDLE);
    expect(chat.items.at(-1)).toMatchObject({ kind: 'message', messageId: 'M9' });
  });
});

describe('the chat of a spec agent that asks User (artboard 11)', () => {
  const spec = SPEC_ASKS_EDITED;
  const questionsOf = (messages = spec.session.messages) => DocumentQuestionsModel.documentQuestionsOf({
    decisions: [SAVED_CHOICE_QUESTION], messages, ticketId: DOCUMENTS_TICKET_ID, document: 'spec', blocks: MarkdownBlocks.blocksOf(spec.markdown),
  });

  test('the answered question stands as its card before the turn its answer opened, and the open question last', () => {
    const chat = DocumentChatModel.documentChatOf(spec, SPEC_TRANSCRIPT_ASKS, questionsOf());
    expect(shapeOf(chat.items)).toEqual(['message', 'agent-turn', 'proposal-note', 'answered-question', 'agent-turn', 'open-question']);
    expect(chat.items.at(-1)).toMatchObject({ kind: 'open-question', question: { decisionId: 'E7' } });
  });

  test('an answer waiting for the agent\'s turn stands as its card after the turns, and never in the queue under the composer', () => {
    const messages = spec.session.messages.map((message) => (message.decisionId === null ? message : { ...message, state: 'queued' as const, agentTurn: null }));
    const chat = DocumentChatModel.documentChatOf({ ...spec, session: { ...spec.session, messages } }, SPEC_TRANSCRIPT_ASKS.slice(0, 3), questionsOf(messages));
    expect(shapeOf(chat.items)).toEqual(['message', 'agent-turn', 'proposal-note', 'answered-question', 'open-question']);
    expect(chat.items.find((item) => item.kind === 'answered-question')).toMatchObject({ answered: { decisionId: 'E8', waitsForAgent: true } });
    expect(chat.queued).toEqual([]);
  });
});
