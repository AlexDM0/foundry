/**
 * The board document's summary of a ticket's spec and plan, and the fingerprint of each ticket's documents that tells the event stream
 * which tickets' sessions moved. The documents themselves are served with the ticket's artifacts.
 */
import type { BoardTicketDocumentsSummaryDocument, TicketDocumentSummaryDocument } from 'forge-contracts/BoardPageDocuments';

import type {
  DocumentStanding,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from '../../domain/tracker-model/@types/EditedDocument.ts';
import { TICKET_DOCUMENT_KINDS }          from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { Job }                       from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline }           from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket, TicketFrontmatter } from '../../domain/tracker-model/@types/Ticket.ts';
import { AppliedPipelineUtil }            from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { DocumentAgentJobUtil }           from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { TicketDocumentReadinessUtil }    from '../../domain/tracker-model/utils/TicketDocumentReadinessUtil.ts';
import { TicketDocumentStandingUtil }     from '../../domain/tracker-model/utils/TicketDocumentStandingUtil.ts';
import { TicketDocumentVersionUtil }      from '../../domain/tracker-model/utils/TicketDocumentVersionUtil.ts';

/** A committed ticket waits for its build while the readiness rule finds a gap in its documents, the rule Hephaestus holds it by. */
function buildIsHeld(ticket: Readonly<TicketFrontmatter>, documents: Readonly<EditedDocuments>): boolean {
  if (ticket.status !== 'committed') return false;
  const builderReadsThePlan = AppliedPipelineUtil.documentReadingRuleOf('builder', 'plan') !== 'never';
  return TicketDocumentReadinessUtil.documentGapsOf(documents, builderReadsThePlan).length > 0;
}

function documentSummaryOf(document: Readonly<EditedDocument> | undefined, standing: DocumentStanding): TicketDocumentSummaryDocument {
  return {
    standing,
    headNumber:     document === undefined ? null : TicketDocumentVersionUtil.headOf(document)?.number ?? null,
    approvedNumber: document?.approvals.at(-1)?.number ?? null,
  };
}

/**
 * Each document's standing, its head's number and its newest approved number, and `buildHeld` while they keep a committed ticket from its
 * build; `null` for a ticket whose documents are not opened, which the board document then carries no summary for.
 */
function documentsSummaryOf(
  ticket: Readonly<TicketFrontmatter>,
  documents: Readonly<EditedDocuments> | null,
): BoardTicketDocumentsSummaryDocument | null {
  if (documents === null) return null;
  const standings = TicketDocumentStandingUtil.standingsOf(documents);
  const documentOf = (kind: TicketDocumentKind): Readonly<EditedDocument> | undefined => documents.documents.find((document) => document.kind === kind);
  return {
    spec:      documentSummaryOf(documentOf('spec'), standings.spec),
    plan:      documentSummaryOf(documentOf('plan'), standings.plan),
    buildHeld: buildIsHeld(ticket, documents),
  };
}

/** What a ticket's served documents are built from. */
export interface TicketDocumentsFingerprintSource {
  everyEditedDocuments: readonly Readonly<EditedDocuments>[];
  tickets:              readonly Readonly<Ticket>[];
  pipeline:             Readonly<AppliedPipeline> | null;
  jobs:                 readonly Readonly<Job>[];
}

/**
 * Each ticket's documents as a text that changes whenever what the artifacts endpoint serves of them does, keyed by ticket, so a publish can
 * tell which tickets' documents moved: the versions, approvals and session, the ticket's status, each review switch and the live agents.
 */
function fingerprintsOf(source: TicketDocumentsFingerprintSource): ReadonlyMap<string, string> {
  return new Map(source.everyEditedDocuments.map((editedDocuments) => {
    const { ticketId } = editedDocuments;
    const ticket = source.tickets.find((candidate) => candidate.frontmatter.id === ticketId);
    const servedFacts = TICKET_DOCUMENT_KINDS.map((document) => ({
      reviewIsOn: AppliedPipelineUtil.documentReviewIsOn(source.pipeline, document),
      agentJobId: DocumentAgentJobUtil.liveAgentOf(source.jobs, ticketId, document)?.id ?? null,
    }));
    return [ticketId, JSON.stringify({ documents: editedDocuments.documents, status: ticket?.frontmatter.status ?? null, servedFacts })];
  }));
}

export const TicketDocumentsAssembly = Object.freeze({ documentsSummaryOf, fingerprintsOf });
