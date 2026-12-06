/**
 * A comment's round trip through a message. What matters: the message names the line and quotes the text before the comment, and only such
 * a message reads back as a comment, whole.
 */
import { describe, expect, test } from 'bun:test';

import { DocumentCommentUtil } from './DocumentCommentUtil.ts';

const COMMENT = { line: 5, quote: 'Name every identifier in full words.', text: 'Also for files.' };

describe('a comment', () => {
  test('travels as a message naming its line and quoting its text, and is read back from it', () => {
    const message = DocumentCommentUtil.messageOf(COMMENT);
    expect(message).toBe('Comment on line 5: "Name every identifier in full words."\n\nAlso for files.');
    expect(DocumentCommentUtil.commentOf(message)).toEqual(COMMENT);
  });

  test('a message that is no comment reads as none', () => {
    expect(DocumentCommentUtil.commentOf('Add a rule on commits.')).toBeNull();
  });
});
