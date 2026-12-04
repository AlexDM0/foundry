/**
 * Where a ticket document stands, judged on content hashes alone. A plan is out of date when the spec version the agent's proposal that
 * made its head was written for is not the spec's approved head.
 */
import type {
  DocumentStanding,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from '../@types/EditedDocument.ts';
import { TICKET_DOCUMENT_KINDS }     from '../@types/EditedDocument.ts';
import { TicketDocumentVersionUtil } from './TicketDocumentVersionUtil.ts';

/** A spec version as a plan names it: its number for display, its content hash for the judgement. */
export interface SpecVersionOfPlan {
  number:      number;
  contentHash: string;
}

/** The spec version the proposal that made the plan's head was written for; `null` for a head User wrote, or a plan with no version. */
function specVersionOfPlanHeadOf(plan: Readonly<EditedDocument>, spec: Readonly<EditedDocument> | null): SpecVersionOfPlan | null {
  const head        = TicketDocumentVersionUtil.headOf(plan);
  const madeTheHead = head === null ? undefined : plan.session.proposals.find((proposal) => proposal.state === 'applied' && proposal.appliedNumber === head.number);
  const writtenFor  = madeTheHead?.forSpecNumber;
  const specVersion = writtenFor === undefined || spec === null ? null : TicketDocumentVersionUtil.versionOfNumber(spec, writtenFor);
  return specVersion === null ? null : { number: specVersion.number, contentHash: specVersion.contentHash };
}

function standingOf(document: Readonly<EditedDocument>, spec: Readonly<EditedDocument> | null): DocumentStanding {
  const head = TicketDocumentVersionUtil.headOf(document);
  if (head === null) return 'unwritten';
  const approvalAtHead = TicketDocumentVersionUtil.approvalAtHeadOf(document);
  if (document.kind === 'plan') {
    const approvedSpecHeadHash = spec === null ? null : TicketDocumentVersionUtil.approvedHeadHashOf(spec);
    const specVersion          = specVersionOfPlanHeadOf(document, spec);
    const writtenForAnotherSpec = specVersion !== null && specVersion.contentHash !== approvedSpecHeadHash;
    if (approvalAtHead !== null) return writtenForAnotherSpec || approvedSpecHeadHash === null ? 'out-of-date' : 'approved';
    if (writtenForAnotherSpec && approvedSpecHeadHash !== null) return 'out-of-date';
  } else if (approvalAtHead !== null) {
    return 'approved';
  }
  if (document.approvals.length > 0) return 'changed-since-approval';
  return document.session.readyAtNumber === head.number ? 'awaiting-review' : 'drafting';
}

/** Each document's standing; a document the ticket's step names no file for is `unwritten`. */
function standingsOf(documents: Readonly<EditedDocuments>): Record<TicketDocumentKind, DocumentStanding> {
  const documentOfKind = (kind: TicketDocumentKind): Readonly<EditedDocument> | null => documents.documents.find((document) => document.kind === kind) ?? null;
  const spec           = documentOfKind('spec');
  const standingOfKind = (kind: TicketDocumentKind): DocumentStanding => {
    const document = documentOfKind(kind);
    return document === null ? 'unwritten' : standingOf(document, spec);
  };
  return Object.fromEntries(TICKET_DOCUMENT_KINDS.map((kind) => [kind, standingOfKind(kind)])) as Record<TicketDocumentKind, DocumentStanding>;
}

export const TicketDocumentStandingUtil = Object.freeze({ standingOf, standingsOf, specVersionOfPlanHeadOf });
