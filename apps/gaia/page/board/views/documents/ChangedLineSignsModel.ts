/**
 * The signs Code draws in its gutter for the changes since the version signed off, pure: each line of the newer text a change added or
 * changed, and the line a removal falls after, each with the words a screen reader reads and the old text a changed line replaced.
 */
import { LineChangesUtil, type LineChange } from '../../utils/LineChangesUtil.ts';

export type ChangedLineSignKind = 'added' | 'removed' | 'changed';

export interface ChangedLineSign {
  readonly kind:  ChangedLineSignKind;
  readonly glyph: string;
  /** "Changed, was: Retry each delivery twice." */
  readonly words: string;
}

/** The glyph of each sign, in Code's gutter and in Preview's marks alike. */
export const CHANGED_LINE_GLYPHS: Readonly<Record<ChangedLineSignKind, string>> = { added: '+', removed: '−', changed: '~' };

function removedWordsOf(removedLines: readonly string[]): string {
  return `Removed after this line: ${removedLines.join(' / ')}`;
}

/** Signs by the line number of the newer text; a removal shares a line that carries a sign of its own, in that sign's words. */
function signsByLineOf(changes: readonly LineChange[]): ReadonlyMap<number, ChangedLineSign> {
  const signs = new Map<number, ChangedLineSign>();
  for (const change of changes) {
    const changedLines = LineChangesUtil.changedLinesOf(change);
    let lineNumber = change.replacementFromLine;
    for (const line of changedLines) {
      if (line.sign === 'changed') signs.set(lineNumber, { kind: 'changed', glyph: CHANGED_LINE_GLYPHS.changed, words: `Changed, was: ${line.was}` });
      if (line.sign === 'added') signs.set(lineNumber, { kind: 'added', glyph: CHANGED_LINE_GLYPHS.added, words: 'Added' });
      if (line.sign !== 'removed') lineNumber += 1;
    }
    const removedLines = changedLines.flatMap((line) => (line.sign === 'removed' ? [line.text] : []));
    if (removedLines.length === 0) continue;
    const afterLine = LineChangesUtil.lastReplacementLineOf(change);
    const shared = signs.get(afterLine);
    signs.set(afterLine, shared === undefined
      ? { kind: 'removed', glyph: CHANGED_LINE_GLYPHS.removed, words: removedWordsOf(removedLines) }
      : { ...shared, words: `${shared.words}. ${removedWordsOf(removedLines)}` });
  }
  return signs;
}

export const ChangedLineSignsModel = Object.freeze({ signsByLineOf });
