/**
 * What changed between two versions of a file, line by line, pure: each run of lines that differs, the lines of the older version it
 * replaced and the lines of the newer one, and the counts a notice names, "+2, ~1". A line both removed and added counts as changed.
 */

export interface LineChange {
  /** The first line the change replaced in the older version, or the line after the place where it replaced none. */
  readonly originalFromLine:    number;
  readonly originalLines:       readonly string[];
  /** The first line of the change in the newer version, or the line after the place where it holds none. */
  readonly replacementFromLine: number;
  readonly replacementLines:    readonly string[];
}

export interface LineChangeCounts {
  readonly added:   number;
  readonly changed: number;
  readonly removed: number;
}

/** One line of a change as the editor draws it: added, removed, or changed with what it was. */
export type ChangedLine =
  | { readonly sign: 'added'; readonly text: string }
  | { readonly sign: 'removed'; readonly text: string }
  | { readonly sign: 'changed'; readonly was: string; readonly now: string };

function linesOf(text: string): string[] {
  return text === '' ? [] : text.replace(/\n$/u, '').split('\n');
}

/** The length of the longest run of lines both versions share after each pair of places, filled from the ends. */
function commonLengthsOf(originalLines: readonly string[], replacementLines: readonly string[]): Uint32Array {
  const columnCount = replacementLines.length + 1;
  const lengths = new Uint32Array((originalLines.length + 1) * columnCount);
  for (let originalPosition = originalLines.length - 1; originalPosition >= 0; originalPosition -= 1) {
    for (let replacementPosition = replacementLines.length - 1; replacementPosition >= 0; replacementPosition -= 1) {
      const here = originalPosition * columnCount + replacementPosition;
      const pastBoth = (originalPosition + 1) * columnCount + replacementPosition + 1;
      lengths[here] = originalLines[originalPosition] === replacementLines[replacementPosition]
        ? (lengths[pastBoth] ?? 0) + 1
        : Math.max(lengths[here + columnCount] ?? 0, lengths[here + 1] ?? 0);
    }
  }
  return lengths;
}

/** How many lines both versions share at their start, and then at their end, which no change can touch. */
function sharedEndsOf(originalLines: readonly string[], replacementLines: readonly string[]): { readonly leading: number; readonly trailing: number } {
  const shorterLength = Math.min(originalLines.length, replacementLines.length);
  let leading = 0;
  while (leading < shorterLength && originalLines[leading] === replacementLines[leading]) leading += 1;
  let trailing = 0;
  while (leading + trailing < shorterLength && originalLines.at(-1 - trailing) === replacementLines.at(-1 - trailing)) trailing += 1;
  return { leading, trailing };
}

/** The runs that differ, aligned on the longest run of lines both versions share; the shared ends are set aside first so the table stays small. */
function changesOf(originalText: string, replacementText: string): LineChange[] {
  const allOriginalLines = linesOf(originalText);
  const allReplacementLines = linesOf(replacementText);
  const { leading, trailing } = sharedEndsOf(allOriginalLines, allReplacementLines);
  const originalLines = allOriginalLines.slice(leading, allOriginalLines.length - trailing);
  const replacementLines = allReplacementLines.slice(leading, allReplacementLines.length - trailing);
  const lengths = commonLengthsOf(originalLines, replacementLines);
  const columnCount = replacementLines.length + 1;
  const changes: LineChange[] = [];
  let originalPosition = 0;
  let replacementPosition = 0;
  let pending: { readonly originalFrom: number; readonly replacementFrom: number } | null = null;
  const closePending = (): void => {
    if (pending === null) return;
    changes.push({
      originalFromLine:    leading + pending.originalFrom + 1,
      originalLines:       originalLines.slice(pending.originalFrom, originalPosition),
      replacementFromLine: leading + pending.replacementFrom + 1,
      replacementLines:    replacementLines.slice(pending.replacementFrom, replacementPosition),
    });
    pending = null;
  };
  while (originalPosition < originalLines.length || replacementPosition < replacementLines.length) {
    const linesAreOne = originalPosition < originalLines.length && replacementPosition < replacementLines.length
      && originalLines[originalPosition] === replacementLines[replacementPosition];
    if (linesAreOne) {
      closePending();
      originalPosition += 1;
      replacementPosition += 1;
      continue;
    }
    pending ??= { originalFrom: originalPosition, replacementFrom: replacementPosition };
    const lengthPastOriginal = lengths[(originalPosition + 1) * columnCount + replacementPosition] ?? 0;
    const lengthPastReplacement = lengths[originalPosition * columnCount + replacementPosition + 1] ?? 0;
    const passesOriginal = replacementPosition >= replacementLines.length
      || (originalPosition < originalLines.length && lengthPastOriginal >= lengthPastReplacement);
    if (passesOriginal) originalPosition += 1;
    else replacementPosition += 1;
  }
  closePending();
  return changes;
}

/** A change's lines as drawn: its lines paired first as changed, then what is left as added or removed. */
function changedLinesOf(change: LineChange): ChangedLine[] {
  const pairedCount = Math.min(change.originalLines.length, change.replacementLines.length);
  return [
    ...change.replacementLines.slice(0, pairedCount).map((now, i): ChangedLine => ({ sign: 'changed', was: change.originalLines[i] ?? '', now })),
    ...change.replacementLines.slice(pairedCount).map((text): ChangedLine => ({ sign: 'added', text })),
    ...change.originalLines.slice(pairedCount).map((text): ChangedLine => ({ sign: 'removed', text })),
  ];
}

function countsOf(changes: readonly LineChange[]): LineChangeCounts {
  const lines = changes.flatMap(changedLinesOf);
  return {
    added:   lines.filter((line) => line.sign === 'added').length,
    changed: lines.filter((line) => line.sign === 'changed').length,
    removed: lines.filter((line) => line.sign === 'removed').length,
  };
}

/** "+2, ~1, −1", leaving out a count of none; empty where nothing changed. */
function countsTextOf(counts: LineChangeCounts): string {
  return [
    counts.added === 0 ? null : `+${counts.added}`,
    counts.changed === 0 ? null : `~${counts.changed}`,
    counts.removed === 0 ? null : `−${counts.removed}`,
  ].filter((part) => part !== null).join(', ');
}

/** The line of the newer version a change is drawn after: its last line, or the line before it where it holds none. */
function lastReplacementLineOf(change: LineChange): number {
  return Math.max(change.replacementFromLine + change.replacementLines.length - 1, 1);
}

export const LineChangesUtil = Object.freeze({
  changesOf,
  changedLinesOf,
  countsOf,
  countsTextOf,
  lastReplacementLineOf,
});
