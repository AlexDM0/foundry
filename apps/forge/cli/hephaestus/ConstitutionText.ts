/** The board's constitution as labelled data in a first message; nothing for an agent that gets none. */
import { readFileSync } from 'node:fs';

import type { JobLaunchFacts } from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { filledTemplateOf }    from '../../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }  from '../../src/shared/ResourceFilePath.ts';

/** Filled in one pass, so a placeholder the constitution holds reaches the agent as written. */
export function constitutionSectionOf(facts: Readonly<Pick<JobLaunchFacts, 'constitution'>>): string {
  const constitution = facts.constitution ?? null;
  if (constitution === null) return '';
  const section = filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'ConstitutionSection.md'), 'utf8'), { constitution: constitution.trim() });
  return `\n\n${section.trim()}\n`;
}
