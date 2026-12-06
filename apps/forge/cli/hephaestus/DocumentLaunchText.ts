/**
 * What a document agent is told at launch: the document agent's prompt with its ticket, its documents numbered by line, its job folder and
 * its task now, then the constitution as data. The agent of any other file's session gets the file agent's prompt with the file instead.
 * Its instructions document is its role brief, sent as read.
 */
import { readFileSync } from 'node:fs';

import type { TicketDocumentKind }            from '../../src/domain/tracker-model/@types/EditedDocument.ts';
import type { Job }                           from '../../src/domain/tracker-model/@types/Job.ts';
import type { JobLaunchFacts, JobLaunchText } from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import type { DocumentAgentFacts }            from '../../src/services/hephaestus/DocumentAgentSessions.ts';
import { DocumentAgentWording }               from '../../src/services/hephaestus/DocumentAgentWording.ts';
import { filledTemplateOf }                   from '../../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }                 from '../../src/shared/ResourceFilePath.ts';
import { PRODUCT_NAMES }                      from '../../src/shared/constants/ProductNames.ts';
import { constitutionSectionOf }              from './ConstitutionText.ts';
import { deliveredFilesSentenceOf }           from './DeliveredFilesText.ts';
import { runContextSectionOf }                from './RunContextText.ts';

const DOCUMENT_AGENT_LIMITS = {
  'confined':             'You may write only your Hatch folder, and you have no network.',
  'unconfined-by-design': 'Write only to your Hatch folder, and do not use the network. No sandbox runs on this machine: nothing stops a command that breaks this rule.',
} as const satisfies Record<JobLaunchFacts['confinement'], string>;

function promptOf(fileName: string): string {
  return readFileSync(resourceFilePathOf('prompts', fileName), 'utf8');
}

/** A plan made alone is written whole with no question to User, who reads it when it is done; in a conversation User leads and the planner drafts. */
const PLAN_MADE_ALONE_REQUEST = 'You work alone on the plan: User reads it when it is done. Do not ask User a question. Write the complete plan, send '
  + 'it with baseVersion null, then send document ready.';

function requestTextOf(facts: DocumentAgentFacts): string {
  if (facts.request === 'write' && facts.howThePlanIsMade === 'the-planner-works-alone') return PLAN_MADE_ALONE_REQUEST;
  if (facts.request === 'write') return `Write the first version of the ${facts.document}. Send it with baseVersion null, then send document ready.`;
  return `Read the ${facts.document}. Then wait: the messages of User come as the next turns.`;
}

function headSectionOf(facts: DocumentAgentFacts): string {
  if (facts.head === null) return 'There is no version yet.';
  if (facts.head.text === null) return `Version ${facts.head.versionNumber}. The board does not hold its text, so it is not shown here.`;
  return `Version ${facts.head.versionNumber}, with line numbers:\n\n${DocumentAgentWording.numberedTextOf(facts.head.text)}`;
}

/** A plan is written for the approved spec, which the plan agent reads and never changes. */
function specSectionOf(facts: DocumentAgentFacts): string {
  if (facts.document !== 'plan' || facts.approvedSpec === null) return '';
  return `## The approved spec, version ${facts.approvedSpec.versionNumber}\n\n${DocumentAgentWording.numberedTextOf(facts.approvedSpec.text)}\n\n`;
}

/** The files of the agent's step beside its document, the first entry of its step's Delivers, which its session writes. */
function otherDeliveredFilesSentenceOf(launch: Readonly<JobLaunchFacts>): string {
  const otherFiles = (launch.handOver?.delivers ?? []).slice(1);
  return deliveredFilesSentenceOf(otherFiles, 'Your step delivers no other file, so you hand over no file.', 'Your step also delivers these files');
}

const SPEAKER_OF_LINE = { person: 'User', board: 'The board', agent: 'You' } as const;

/** After User's Compact the agent starts afresh, given the conversation so far in place of the session it had. */
function conversationSectionOf(facts: DocumentAgentFacts): string {
  if (facts.conversation === null) return '';
  const lines = facts.conversation.map((line) => `- ${SPEAKER_OF_LINE[line.from]}: ${line.text.replaceAll('\n', ' ')}`);
  const said = lines.length === 0 ? ['Nobody said a thing yet.'] : lines;
  return ['## The conversation so far', '', 'User made your earlier session shorter. These are its messages, in order.', '', ...said, '', ''].join('\n');
}

function documentAgentTextOf(job: Readonly<Job>, facts: DocumentAgentFacts, document: TicketDocumentKind, launch: Readonly<JobLaunchFacts>): JobLaunchText {
  const { instructions, confinement } = launch;
  const fills = { jobId: job.id, ticketId: facts.ticket.id, program: PRODUCT_NAMES.PROGRAM };
  const firstMessage = filledTemplateOf(promptOf('DocumentAgentPrompt.md'), {
    ...fills,
    document,
    documentAgentLimits: DOCUMENT_AGENT_LIMITS[confinement],
    ticketTitle:         facts.ticket.title,
    ticketBody:          facts.ticket.body.trim(),
    specSection:         specSectionOf(facts),
    conversationSection: conversationSectionOf(facts),
    headSection:         headSectionOf(facts),
    requestText:         requestTextOf(facts),
    artifactFolder:      launch.handOver?.artifactFolder ?? '',
    deliveredFiles:      otherDeliveredFilesSentenceOf(launch),
  }) + constitutionSectionOf(launch) + runContextSectionOf(launch);
  return { firstMessage, roleBrief: instructions };
}

/** The agent of a file that is no spec or plan proposes, readies and asks on its file alone: it has no step's files to hand over. */
function fileAgentTextOf(job: Readonly<Job>, facts: DocumentAgentFacts, fileName: string, launch: Readonly<JobLaunchFacts>): JobLaunchText {
  const firstMessage = filledTemplateOf(promptOf('FileAgentPrompt.md'), {
    jobId:               job.id,
    ticketId:            facts.ticket.id,
    program:             PRODUCT_NAMES.PROGRAM,
    fileName,
    documentAgentLimits: DOCUMENT_AGENT_LIMITS[launch.confinement],
    ticketTitle:         facts.ticket.title,
    ticketBody:          facts.ticket.body.trim(),
    conversationSection: conversationSectionOf(facts),
    headSection:         headSectionOf(facts),
  }) + constitutionSectionOf(launch) + runContextSectionOf(launch);
  const roleBrief = launch.instructions.trim() === '' ? `You are the ${job.role ?? job.kind} of job ${job.id}.` : launch.instructions;
  return { firstMessage, roleBrief };
}

/** `null` for a job that is no document agent, which the other launch texts word. */
export function documentLaunchTextOf(job: Readonly<Job>, facts: JobLaunchFacts): JobLaunchText | null {
  const { documentAgent } = facts;
  if (documentAgent === undefined || documentAgent === null) return null;
  if (documentAgent.document === null) return fileAgentTextOf(job, documentAgent, documentAgent.fileName, facts);
  return documentAgentTextOf(job, documentAgent, documentAgent.document, facts);
}
