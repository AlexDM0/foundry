/**
 * Which file a document agent job works on, and which job is the live agent of a ticket's file: the one document-agent job on the board for
 * that ticket and file. A spec's or plan's agent is also known by its document, read from its role.
 */
import type { TicketDocumentKind }              from '../@types/EditedDocument.ts';
import type { DocumentAgentRole, Job, JobRole } from '../@types/Job.ts';
import { DeliversMatchingUtil }                 from './DeliversMatchingUtil.ts';

const DOCUMENT_AGENT_KIND = 'document-agent';

const DOCUMENT_AGENT_ROLES: readonly DocumentAgentRole[] = Object.freeze(['spec-agent', 'plan-agent', 'ticket-writer', 'editing-agent']);

const DOCUMENT_OF_ROLE: Readonly<Partial<Record<JobRole, TicketDocumentKind>>> = Object.freeze({ 'spec-agent': 'spec', 'plan-agent': 'plan' });

const ROLE_OF_DOCUMENT: Readonly<Record<TicketDocumentKind, DocumentAgentRole>> = Object.freeze({ spec: 'spec-agent', plan: 'plan-agent' });

/** Whether a role is one an agent of a file's session runs as: the spec's, the plan's, the Ticket step's or a hook's markdown file's. */
function roleIsADocumentAgentRole(role: JobRole | null): role is DocumentAgentRole {
  return DOCUMENT_AGENT_ROLES.some((documentAgentRole) => documentAgentRole === role);
}

/** The role a document agent job runs as; `null` for a job that is no agent of a file's session. */
function agentRoleOf(job: Readonly<Pick<Job, 'kind' | 'role'>>): DocumentAgentRole | null {
  if (job.kind !== DOCUMENT_AGENT_KIND) return null;
  return roleIsADocumentAgentRole(job.role) ? job.role : null;
}

/** The agent of any file's session: of the spec, the plan, the ticket's own file or a hook's markdown file. */
function isDocumentAgent(job: Readonly<Pick<Job, 'kind' | 'role'>>): boolean {
  return agentRoleOf(job) !== null;
}

/** `null` for a job that is no agent of a spec or a plan. */
function documentOf(job: Readonly<Pick<Job, 'kind' | 'role'>>): TicketDocumentKind | null {
  if (job.kind !== DOCUMENT_AGENT_KIND || job.role === null) return null;
  return DOCUMENT_OF_ROLE[job.role] ?? null;
}

function roleOf(document: TicketDocumentKind): DocumentAgentRole {
  return ROLE_OF_DOCUMENT[document];
}

/** The document agent job on the board for the ticket's document; `null` while none is. */
function liveAgentOf(jobs: readonly Readonly<Job>[], ticketId: string, document: TicketDocumentKind): Readonly<Job> | null {
  return jobs.find((job) => documentOf(job) === document && job.ticketIds[0] === ticketId) ?? null;
}

/**
 * The document agent job on the board for the ticket's file, `document` naming the spec or the plan the file is: their agents are known by
 * their role, also one launched before its job named its file. `null` while none is.
 */
function liveAgentOfFile(jobs: readonly Readonly<Job>[], ticketId: string, fileName: string, document: TicketDocumentKind | null): Readonly<Job> | null {
  if (document !== null) return liveAgentOf(jobs, ticketId, document);
  return jobs.find((job) => (
    isDocumentAgent(job) && documentOf(job) === null && job.ticketIds[0] === ticketId && job.fileName !== undefined
      && DeliversMatchingUtil.namesAreOne(job.fileName, fileName)
  )) ?? null;
}

export const DocumentAgentJobUtil = Object.freeze({
  roleIsADocumentAgentRole,
  agentRoleOf,
  isDocumentAgent,
  documentOf,
  roleOf,
  liveAgentOf,
  liveAgentOfFile,
});
