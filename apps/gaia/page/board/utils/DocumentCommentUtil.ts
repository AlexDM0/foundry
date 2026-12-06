/**
 * A comment on a document's text as it travels to an agent: one message that names the line, quotes the text and says the comment, so the
 * agent and the transcript both read it, and the comment read back from such a message.
 */

/** A comment User sent: what it quotes, on which line, and what it says. */
export interface DocumentComment {
  readonly line:  number;
  readonly quote: string;
  readonly text:  string;
}

const COMMENT_PATTERN = /^Comment on line (\d+): "([^\n]*)"\n\n([\s\S]*)$/u;

function messageOf(comment: DocumentComment): string {
  return `Comment on line ${String(comment.line)}: "${comment.quote}"\n\n${comment.text}`;
}

/** The comment a message carries; `null` for a message that is no comment. */
function commentOf(messageText: string): DocumentComment | null {
  const match = COMMENT_PATTERN.exec(messageText);
  if (match === null) return null;
  return { line: Number(match[1]), quote: match[2] ?? '', text: match[3] ?? '' };
}

export const DocumentCommentUtil = Object.freeze({
  messageOf,
  commentOf,
});
