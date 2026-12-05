/**
 * The pipeline agent beside a board document, pure: its head from the draft's agent and its job, a comment's round trip through a message,
 * each comment's state as the agent answers it, where a quote stands after the text moved, a selection's line, and the activity line.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardArtifactAgentDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import { EXAMPLE_NOT_LAUNCHED }            from '../../testing/AgentFixture.ts';
import { exampleAgentJob }                 from '../../testing/BoardStateFixture.ts';
import { exampleTranscriptEntry }          from '../../testing/TranscriptEntryFixture.ts';
import { DocumentAgentPanelModel }         from './DocumentAgentPanelModel.ts';

const AGENT: BoardArtifactAgentDocument = {
  jobId: 'J9', artifact: { kind: 'constitution' }, writes: 'ask-first', proposedEdit: null,
};

const JOB = exampleAgentJob({ id: 'J9' });

const COMMENT = { line: 5, quote: 'Name every identifier in full words.', text: 'Also for files.' };

function userEntry(cursor: string, text: string) {
  return exampleTranscriptEntry({
    cursor, role: 'user', clientAct: 'chat', sentBy: 'user', text
  });
}

describe('the head', () => {
  test('is not started with no agent, and names the other document while the agent is beside another', () => {
    expect(DocumentAgentPanelModel.sessionOf(null, [JOB], { kind: 'constitution' }, []).head).toBe('not-started');
    const elsewhere = DocumentAgentPanelModel.sessionOf(AGENT, [JOB], { kind: 'hook-instructions', hookId: 'hook-1' }, []);
    expect([elsewhere.head, elsewhere.besideOther]).toEqual(['beside-another', { kind: 'constitution' }]);
  });

  test('reads stopped with no job, failed with a refused launch, the proposal before the work, and idle between turns', () => {
    const headOf = (agent: BoardArtifactAgentDocument, jobs: readonly typeof JOB[], entries: Parameters<typeof DocumentAgentPanelModel.sessionOf>[3] = []) => (
      DocumentAgentPanelModel.sessionOf(agent, jobs, { kind: 'constitution' }, entries).head
    );
    expect(headOf(AGENT, [])).toBe('stopped');
    expect(headOf(AGENT, [{ ...JOB, notLaunched: EXAMPLE_NOT_LAUNCHED }])).toBe('failed');
    expect(headOf({ ...AGENT, proposedEdit: { markdown: 'x', at: '2026-11-12T10:00:00Z' } }, [JOB])).toBe('proposal-ready');
    expect(headOf(AGENT, [JOB], [exampleTranscriptEntry({ cursor: '1.1', role: 'assistant', text: 'Reading.' })])).toBe('working');
    expect(headOf(AGENT, [JOB])).toBe('idle');
    expect(DocumentAgentPanelModel.headTextOf('idle')).toBeNull();
    expect(DocumentAgentPanelModel.headTextOf('working')).toEqual({ text: 'Working', look: 'working' });
  });
});

describe('a comment', () => {
  test('travels as a message naming its line and quoting its text, and is read back from it', () => {
    const message = DocumentAgentPanelModel.commentMessageOf(COMMENT);
    expect(message).toBe('Comment on line 5: "Name every identifier in full words."\n\nAlso for files.');
    expect(DocumentAgentPanelModel.commentOf(message)).toEqual(COMMENT);
    expect(DocumentAgentPanelModel.commentOf('Add a rule on commits.')).toBeNull();
  });

  test('waits until the agent answers, is answered while the agent works on the newest one, and is applied once the turn after it ended', () => {
    const commentEntry = userEntry('1.1', DocumentAgentPanelModel.commentMessageOf(COMMENT));
    const stateOf = (entries: readonly ReturnType<typeof userEntry>[], head: 'working' | 'idle') => (
      DocumentAgentPanelModel.conversationOf(entries, head).flatMap((item) => (item.kind === 'comment' ? [item.state] : []))
    );
    expect(stateOf([commentEntry], 'idle')).toEqual(['waiting']);
    const answered = [commentEntry, exampleTranscriptEntry({ cursor: '1.2', role: 'assistant', text: 'On it.' })];
    expect(stateOf(answered, 'working')).toEqual(['answering']);
    expect(stateOf([...answered, exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' })], 'idle')).toEqual(['applied']);
  });

  test('numbers the comments in order, and keeps a plain message as the user\'s', () => {
    const items = DocumentAgentPanelModel.conversationOf([
      userEntry('1.1', 'Hello.'),
      userEntry('1.2', DocumentAgentPanelModel.commentMessageOf(COMMENT)),
      userEntry('1.3', DocumentAgentPanelModel.commentMessageOf({ ...COMMENT, line: 8, quote: 'Put each spec beside its module.' })),
    ], 'idle');
    expect(items.map((item) => (item.kind === 'comment' ? DocumentAgentPanelModel.commentMarkOf(item.number, item.comment.line) : item.kind))).toEqual([
      'user', 'C1 · line 5', 'C2 · line 8',
    ]);
  });

  test('read from a transcript alone, a comment is answering while the agent\'s newest turn works, and only comments are kept', () => {
    const entries = [userEntry('1.1', 'Hello.'), userEntry('1.2', DocumentAgentPanelModel.commentMessageOf(COMMENT))];
    const working = [...entries, exampleTranscriptEntry({ cursor: '1.3', role: 'assistant', text: 'On it.' })];
    expect(DocumentAgentPanelModel.commentsOf(entries).map((item) => item.state)).toEqual(['waiting']);
    expect(DocumentAgentPanelModel.commentsOf(working).map((item) => item.state)).toEqual(['answering']);
    const ended = [...working, exampleTranscriptEntry({ cursor: '1.4', role: 'turn-end', text: '' })];
    expect(DocumentAgentPanelModel.commentsOf(ended).map((item) => item.state)).toEqual(['applied']);
  });

  test('stands on its line while that line holds its quote, else where the quote moved, and nowhere once it is gone', () => {
    expect(DocumentAgentPanelModel.lineOfQuote('a\nb\nc\nd\nName every identifier in full words.', COMMENT)).toBe(5);
    expect(DocumentAgentPanelModel.lineOfQuote('Name every identifier in full words.', COMMENT)).toBe(1);
    expect(DocumentAgentPanelModel.lineOfQuote('nothing here', COMMENT)).toBeNull();
  });

  test('is found on a line whose emphasis, code and links the preview drew without their marks', () => {
    const quote = 'Name every identifier in full words, see the guide.';
    expect(DocumentAgentPanelModel.lineOfQuote('# Rules\n- Name **every** `identifier` in full words, see [the guide](guide.md).', { ...COMMENT, quote })).toBe(2);
  });
});

describe('a selection', () => {
  test('stands on the line of its first line, and an empty one is none', () => {
    expect(DocumentAgentPanelModel.selectionOf('# Title\n- First rule.\n- Second rule.', ' Second rule.\n- more')).toEqual({ line: 3, quote: 'Second rule.' });
    expect(DocumentAgentPanelModel.selectionOf('# Title', '   ')).toBeNull();
  });

  test('of text the preview drew from emphasis or code stands on the line that holds it', () => {
    expect(DocumentAgentPanelModel.selectionOf('# Title\n- Use TypeScript in **strict** mode with `bun test`.', 'Use TypeScript in strict mode with bun test.'))
      .toEqual({ line: 2, quote: 'Use TypeScript in strict mode with bun test.' });
  });
});

describe('the activity line', () => {
  test('is the last line of the working turn, that it works with no prose, and none between turns', () => {
    expect(DocumentAgentPanelModel.activityLineOf([exampleTranscriptEntry({ cursor: '1.1', role: 'assistant', text: 'Reading apps/admin.\nWriting an edit for C2' })]))
      .toBe('Writing an edit for C2');
    expect(DocumentAgentPanelModel.activityLineOf([
      exampleTranscriptEntry({ cursor: '1.1', role: 'assistant', text: 'Done.' }),
      exampleTranscriptEntry({ cursor: '1.2', role: 'turn-end', text: '' }),
    ])).toBeNull();
  });
});
