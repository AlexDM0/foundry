/**
 * The product owner's close of its intake: the drafts its intake chain filed are submitted, or each complete one whose version has the
 * spec-then-plan route opens its spec and plan.
 */
import type { JobChanged }           from './@types/BoardChanges.ts';
import type { TicketWritingRoute }   from './@types/Pipeline.ts';
import type { ReadinessGap, Ticket } from './@types/Ticket.ts';
import type { BoardRecords }         from './BoardRecords.ts';
import type { JobControls }          from './JobControls.ts';
import type { Jobs }                 from './Jobs.ts';
import type { TicketDocuments }      from './TicketDocuments.ts';
import type { TicketMoves }          from './TicketMoves.ts';
import { AppliedPipelineUtil }       from './utils/AppliedPipelineUtil.ts';

export class IntakeCloses {
  constructor(
    private readonly records: BoardRecords,
    private readonly jobRules: Jobs,
    private readonly jobControls: JobControls,
    private readonly ticketMoves: TicketMoves,
    private readonly ticketDocumentRules: TicketDocuments,
  ) {}

  /**
   * The product owner's close submits every draft its intake chain filed: readied, or ready for review when its ticket review is on. A
   * complete draft whose own version has the spec-then-plan route opens its spec and plan instead, which ready it.
   */
  closeIntake(
    jobId: string,
    proposedDraftSets: readonly (readonly string[])[],
    readinessGapsOfRoute: (route: TicketWritingRoute) => (body: string) => readonly ReadinessGap[],
    at: string,
  ): JobChanged {
    const routeOf = (ticket: Readonly<Ticket>): TicketWritingRoute => AppliedPipelineUtil.ticketWritingRouteOf(this.records.pipelineOfTicket(ticket.frontmatter.id));
    const completeSpecThenPlanDrafts = this.draftsFiledByIntakeOf(jobId)
      .filter((ticket) => routeOf(ticket) === 'spec-then-plan' && readinessGapsOfRoute('spec-then-plan')(ticket.request).length === 0);
    const closed         = this.jobControls.closeIntake(jobId, proposedDraftSets, at);
    const opened         = completeSpecThenPlanDrafts.flatMap((ticket) => this.ticketDocumentRules.open(ticket.frontmatter.id, at).logged);
    const oneTicketIds   = this.draftsFiledByIntakeOf(jobId).filter((ticket) => routeOf(ticket) === 'one-ticket').map((ticket) => ticket.frontmatter.id);
    const submitted      = oneTicketIds.length === 0 ? [] : this.ticketMoves.submitDraftTickets(oneTicketIds, readinessGapsOfRoute('one-ticket'), at).logged;
    return { job: closed.job, logged: [...closed.logged, ...opened, ...submitted] };
  }

  /** The drafts a product owner and every session it took over from filed, still drafts. */
  draftsFiledByIntakeOf(jobId: string): readonly Readonly<Ticket>[] {
    const job = this.jobRules.jobById(jobId);
    if (job === undefined) return [];
    const filingJobIds = this.jobControls.intakeChainOf(job);
    return this.records.ticketRecords.filter(({ frontmatter }) => frontmatter.status === 'draft' && frontmatter.filedByJob !== undefined
      && filingJobIds.includes(frontmatter.filedByJob));
  }
}
