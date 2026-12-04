/** The ticket's files a run reads beyond its text, spec and plan, as the section its first message ends with; nothing for a run with none. */
import { readFileSync } from 'node:fs';

import type { JobLaunchFacts } from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { filledTemplateOf }    from '../../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }  from '../../src/shared/ResourceFilePath.ts';
import { PRODUCT_NAMES }       from '../../src/shared/constants/ProductNames.ts';

function codeListOf(names: readonly string[]): string {
  return names.map((name) => `\`${name}\``).join(', ');
}

/** The first four hex digits of a version, as the screens show it. */
const SHOWN_VERSION_LENGTH = 4;

/** The ticket's files the run reads beyond its text, spec and plan: text as labelled data, any other file as the path of its read-only copy. */
export function runContextSectionOf(facts: Readonly<JobLaunchFacts>): string {
  const context = facts.runContext;
  if (context === undefined) return '';
  const parts = [
    ...context.textFiles.map((file) => [`### ${file.fileName}, version ${file.version.slice(0, SHOWN_VERSION_LENGTH)}`, '', file.text.trim()].join('\n')),
    ...(context.readCopies.length === 0 ? [] : [[
      'These files are not text. Read each file at its path. The copy is read-only.',
      '',
      ...context.readCopies.map((copy) => `- \`${copy.fileName}\`: \`${copy.path}\``),
    ].join('\n')]),
    ...(context.notCopied.length === 0 ? [] : [`These files are not text, and ${PRODUCT_NAMES.PROGRAM} could not make a copy of them: ${codeListOf(context.notCopied)}.`]),
    ...(context.damaged.length === 0 ? [] : [
      `These files changed outside ${PRODUCT_NAMES.PROGRAM}, so ${PRODUCT_NAMES.PROGRAM} does not give them to you: ${codeListOf(context.damaged)}.`,
    ]),
    ...(context.unmatched.length === 0 ? [] : [`Your step reads these files, but no step delivered them: ${codeListOf(context.unmatched)}.`]),
  ];
  const section = filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'RunContextSection.md'), 'utf8'), { files: parts.join('\n\n') });
  return `\n\n${section.trim()}\n`;
}
