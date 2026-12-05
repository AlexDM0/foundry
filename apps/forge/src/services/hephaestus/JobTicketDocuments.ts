/**
 * A ticket's spec and plan as a build or review job meets them: the readings its step's Context names and the text its Acceptance and
 * named-path checks read.
 */
import { TICKET_DOCUMENT_KINDS }                           from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { Job }                                        from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                                      from '../../domain/tracker-model/Board.ts';
import type { AgentStepKey }                               from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { DeliversMatchingUtil }                            from '../../domain/tracker-model/utils/DeliversMatchingUtil.ts';
import { JobAgentStepUtil }                                from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import { type DocumentReading, TicketDocumentReadingUtil } from '../../domain/tracker-model/utils/TicketDocumentReadingUtil.ts';
import { REVIEW_JOB_KIND }                                 from './WorktreeJobs.ts';

/** The step whose Context a build or a review job reads; `null` for any other job. */
function readingStepOf(job: Readonly<Job>): AgentStepKey | null {
  if (job.kind === 'build') return 'builder';
  if (job.kind !== REVIEW_JOB_KIND) return null;
  return JobAgentStepUtil.agentStepKeyOfRole(job.role) ?? 'reviewer';
}

/**
 * The ticket's spec and plan the job's step names in its Context, each at its approved head, in pipeline order; none for a ticket without
 * documents or another job.
 */
function ticketDocumentReadingsOf(board: Board, job: Readonly<Job>, ticketId: string): DocumentReading[] {
  const documents = board.editedDocumentsOf(ticketId);
  const stepKey   = readingStepOf(job);
  if (documents === null || stepKey === null) return [];
  const namesRead = board.namesReadByRowOf(ticketId, stepKey);
  return TICKET_DOCUMENT_KINDS.flatMap((kind) => {
    const reading = TicketDocumentReadingUtil.approvedHeadOf(documents, kind);
    const isNamed = reading !== null && namesRead.some((name) => DeliversMatchingUtil.patternMatches(name, reading.fileName));
    return reading !== null && isNamed ? [reading] : [];
  });
}

/**
 * The text Customs reads the Acceptance and the named paths from: the ticket's text, its own document once delivered, and for a ticket
 * with documents its spec and plan heads.
 */
function ticketTextOfCustoms(board: Board, ticket: Readonly<{ frontmatter: { id: string } }>): { ticketBody: string; acceptanceText?: string } {
  const ticketText = board.ticketTextOf(ticket.frontmatter.id);
  const documents = board.editedDocumentsOf(ticket.frontmatter.id);
  if (documents === null) return { ticketBody: ticketText };
  const specText = TicketDocumentReadingUtil.approvedHeadOf(documents, 'spec')?.text ?? '';
  const planText = TicketDocumentReadingUtil.briefTextOf(documents) ?? '';
  return { ticketBody: [ticketText, specText, planText].join('\n'), acceptanceText: specText };
}

export const JobTicketDocuments = Object.freeze({
  ticketDocumentReadingsOf,
  ticketTextOfCustoms,
});
