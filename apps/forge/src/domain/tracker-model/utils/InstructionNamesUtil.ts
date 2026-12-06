/**
 * The file names an instructions document tells its agent to write: only the section under the heading "What you deliver", so a file the
 * instructions name for the agent to read is never taken for one it delivers.
 */
import { DeliversMatchingUtil } from './DeliversMatchingUtil.ts';

const DELIVERED_NAMES_HEADING = 'what you deliver';

const HEADING_PATTERN = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;

const CLOSING_HASHES_PATTERN = /[ \t]+#+$/;

const FENCE_PATTERN = /^ {0,3}(`{3,}|~{3,})/;

const INLINE_CODE_PATTERN = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g;

interface Heading {
  level: number;
  text:  string;
}

function headingOf(line: string): Heading | null {
  const match = HEADING_PATTERN.exec(line);
  if (match === null) return null;
  const [, hashes = '', text = ''] = match;
  return { level: hashes.length, text: text.replace(CLOSING_HASHES_PATTERN, '').trim() };
}

/** The document's lines, each `null` where it is inside a fenced code block, so a heading or a span in a code block is never read. */
function linesOutsideFencesOf(markdown: string): (string | null)[] {
  let openFence: string | null = null;
  return markdown.split(/\r?\n/).map((line) => {
    const fence = FENCE_PATTERN.exec(line)?.[1] ?? null;
    if (openFence === null) {
      if (fence === null) return line;
      openFence = fence;
      return null;
    }
    if (fence !== null && fence.startsWith(openFence.charAt(0)) && fence.length >= openFence.length) openFence = null;
    return null;
  });
}

/** The lines under the first "What you deliver" heading, at any level, up to the next heading of the same or a higher level. */
function deliveredSectionOf(markdown: string): string[] | null {
  let sectionLevel: number | null = null;
  const sectionLines: string[] = [];
  for (const line of linesOutsideFencesOf(markdown)) {
    const heading = line === null ? null : headingOf(line);
    if (sectionLevel === null) {
      if (heading !== null && heading.text.toLowerCase() === DELIVERED_NAMES_HEADING) sectionLevel = heading.level;
      continue;
    }
    if (heading !== null && heading.level <= sectionLevel) break;
    if (line !== null) sectionLines.push(line);
  }
  return sectionLevel === null ? null : sectionLines;
}

/** Each inline code span of the section whose text is a well-formed Delivers name, each once, in the order written; none without the section. */
function deliveredNamesOf(markdown: string): string[] {
  const section = deliveredSectionOf(markdown);
  if (section === null) return [];
  const spanTexts = [...section.join('\n').matchAll(INLINE_CODE_PATTERN)].map(([, , spanText = '']) => spanText.trim());
  return [...new Set(spanTexts.filter((spanText) => DeliversMatchingUtil.fileNameIsWellFormed(spanText)))];
}

/** Whether the document has the section at all, so a reader tells "names nothing" from "has no section". */
function namesItsDeliveries(markdown: string): boolean {
  return deliveredSectionOf(markdown) !== null;
}

export const InstructionNamesUtil = Object.freeze({
  deliveredNamesOf,
  namesItsDeliveries,
});
