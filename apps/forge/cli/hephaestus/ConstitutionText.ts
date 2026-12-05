/**
 * The labelled data a session is given beside its task: the board's constitution, and for a pipeline agent the board documents the draft
 * changes. A first message carries it, and the message that resumes a session carries it again once it changed.
 */
import { readFileSync } from 'node:fs';

import type { JobLaunchFacts } from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { filledTemplateOf }    from '../../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }  from '../../src/shared/ResourceFilePath.ts';
import { PRODUCT_NAMES }       from '../../src/shared/constants/ProductNames.ts';

/** Filled in one pass, so a placeholder the constitution holds reaches the agent as written. */
export function constitutionSectionOf(facts: Readonly<Pick<JobLaunchFacts, 'constitution'>>): string {
  const constitution = facts.constitution ?? null;
  if (constitution === null) return '';
  const section = filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'ConstitutionSection.md'), 'utf8'), { constitution: constitution.trim() });
  return `\n\n${section.trim()}\n`;
}

/** Each board document the edit draft changes, by its path; nothing for any other session, or a draft that changes none. */
export function boardDocumentsInTheDraftSectionOf(facts: Readonly<Pick<JobLaunchFacts, 'pipelineAgent'>>): string {
  const documents = facts.pipelineAgent?.boardDocumentsInTheDraft ?? [];
  if (documents.length === 0) return '';
  const documentParts = documents.map((document) => `### ${document.path}\n\n${document.markdown.trim()}`);
  const template = readFileSync(resourceFilePathOf('prompts', 'BoardDocumentsInTheDraftSection.md'), 'utf8');
  const section = filledTemplateOf(template, { program: PRODUCT_NAMES.PROGRAM, documents: documentParts.join('\n\n') });
  return `\n\n${section.trim()}\n`;
}

const WRITES_SENTENCES = {
  'ask-first':  'Each write waits for User. User applies it to the draft or discards it.',
  'auto-apply': 'Each write goes into the draft at once.',
} as const;

/** The one board document User started the pipeline agent beside, with its text; nothing for any other session. */
export function documentBesideTheAgentSectionOf(facts: Readonly<Pick<JobLaunchFacts, 'pipelineAgent'>>): string {
  const beside = facts.pipelineAgent?.besideDocument;
  if (beside === undefined) return '';
  const template = readFileSync(resourceFilePathOf('prompts', 'DocumentBesideTheAgentSection.md'), 'utf8');
  const section = filledTemplateOf(template, {
    program:      PRODUCT_NAMES.PROGRAM,
    path:         beside.path,
    documentName: beside.documentName,
    writes:       WRITES_SENTENCES[beside.writes],
    text:         beside.markdown === null ? 'The document has no text yet.' : `### ${beside.path}\n\n${beside.markdown.trim()}`,
  });
  return `\n\n${section.trim()}\n`;
}

/** Everything the session reads as labelled data beside its task, as one text a resume compares with what the session was given. */
export function labelledDataSectionOf(facts: Readonly<Pick<JobLaunchFacts, 'constitution' | 'pipelineAgent'>>): string {
  return constitutionSectionOf(facts) + boardDocumentsInTheDraftSectionOf(facts) + documentBesideTheAgentSectionOf(facts);
}
