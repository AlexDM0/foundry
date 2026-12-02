/** The file names a step delivers, as the one sentence a first message names inline, for a worker and for a document agent alike. */
import type { DeliversEntry, DeliversExpectation } from '../../src/domain/tracker-model/@types/Pipeline.ts';

const EXPECTATION_WORDS: Readonly<Record<DeliversExpectation['kind'], string>> = {
  'exactly-one':  'one file',
  'at-least-one': 'one file or more',
  'any-number':   'zero or more files',
};

function expectationWordsOf(expects: DeliversExpectation): string {
  const most = expects.kind === 'exactly-one' ? null : expects.atMost;
  return most === null ? EXPECTATION_WORDS[expects.kind] : `${EXPECTATION_WORDS[expects.kind]}, ${most} at most`;
}

/** `*` stands for any characters; `noneSentence` is what a step that delivers none of these files is told. */
export function deliveredFilesSentenceOf(delivers: readonly DeliversEntry[], noneSentence: string, someLead: string): string {
  if (delivers.length === 0) return noneSentence;
  const entries = delivers.map((entry) => `\`${entry.fileName}\` (${expectationWordsOf(entry.expects)})`);
  return `${someLead}, where \`*\` stands for any characters: ${entries.join(', ')}.`;
}
