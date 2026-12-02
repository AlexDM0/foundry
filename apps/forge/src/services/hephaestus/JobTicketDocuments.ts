/**
 * A ticket's spec and plan as a build or review job meets them: the readings its role is given and the text its Acceptance and named-path
 * checks read.
 */
import type { Job }                                        from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                                      from '../../domain/tracker-model/Board.ts';
import { type DocumentReading, TicketDocumentReadingUtil } from '../../domain/tracker-model/utils/TicketDocumentReadingUtil.ts';
import { REVIEW_JOB_KIND }                                 from './WorktreeJobs.ts';

/** The role that reads a build or a review job's ticket documents; `null` for any other job. */
function documentReadingRoleOf(job: Readonly<Job>): 'builder' | 'reviewer' | null {
  if (job.kind === 'build') return 'builder';
  return job.kind === REVIEW_JOB_KIND ? 'reviewer' : null;
}

/** The ticket's spec and plan as the job's role reads them, in pipeline order; none for a ticket without documents or another job. */
function ticketDocumentReadingsOf(board: Board, job: Readonly<Job>, ticketId: string): DocumentReading[] {
  const documents = board.editedDocumentsOf(ticketId);
  const role      = documentReadingRoleOf(job);
  if (documents === null || role === null) return [];
  return TicketDocumentReadingUtil.readingsForRoleOf(documents, role);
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
