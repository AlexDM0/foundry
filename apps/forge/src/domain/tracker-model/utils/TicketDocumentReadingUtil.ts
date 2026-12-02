/**
 * Which version of a ticket's spec and plan each agent role reads, by the pipeline's reading rule, and the plan read where a one-ticket
 * body's Brief was: the plan takes the place of the Brief.
 */
import type {
  DocumentApprover,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from '../@types/EditedDocument.ts';
import { TICKET_DOCUMENT_KINDS }      from '../@types/EditedDocument.ts';
import type { DocumentReadingRule }   from '../@types/Pipeline.ts';
import { AppliedPipelineUtil }        from './AppliedPipelineUtil.ts';
import { TicketDocumentStandingUtil } from './TicketDocumentStandingUtil.ts';
import { TicketDocumentVersionUtil }  from './TicketDocumentVersionUtil.ts';
import type { TicketWorkAgentRole }   from './TicketWritingUtil.ts';

/** One document as a role reads it: the version given, who approved it, and its text. */
export interface DocumentReading {
  document:      TicketDocumentKind;
  fileName:      string;
  versionNumber: number;
  contentHash:   string;
  approvedBy:    DocumentApprover;
  text:          string;
}

/** A `#` or `##` heading, which would end a `## Brief` section; read as a plain line inside the plan's Brief. */
const SECTION_HEADING_MARKER = /^#{1,2}[ \t]+/u;

function documentOfKind(documents: Readonly<EditedDocuments>, kind: TicketDocumentKind): Readonly<EditedDocument> | null {
  return documents.documents.find((document) => document.kind === kind) ?? null;
}

function readingOfVersion(
  documents: Readonly<EditedDocuments>,
  document: Readonly<EditedDocument>,
  contentHash: string,
  approvedBy: DocumentApprover
): DocumentReading | null {
  const version = document.versions.findLast((candidate) => candidate.contentHash === contentHash);
  const text    = Object.hasOwn(documents.textOfContentHash, contentHash) ? documents.textOfContentHash[contentHash] : undefined;
  if (version === undefined || text === undefined) return null;
  return {
    document: document.kind, fileName: document.fileName, versionNumber: version.number, contentHash, approvedBy, text
  };
}

/** The head while an approval stands there; `null` otherwise. */
function approvedHeadOf(documents: Readonly<EditedDocuments>, kind: TicketDocumentKind): DocumentReading | null {
  const document = documentOfKind(documents, kind);
  const approval = document === null ? null : TicketDocumentVersionUtil.approvalAtHeadOf(document);
  return document === null || approval === null ? null : readingOfVersion(documents, document, approval.contentHash, approval.by);
}

/**
 * The version a rule gives. `if-person-approved` gives the version of the newest approval a person made, and of a plan only while the plan
 * is not out of date, so a plan written for an older spec never overrides the spec given.
 */
function readingByRuleOf(documents: Readonly<EditedDocuments>, kind: TicketDocumentKind, rule: DocumentReadingRule): DocumentReading | null {
  if (rule === 'never') return null;
  if (rule === 'always') return approvedHeadOf(documents, kind);
  const document       = documentOfKind(documents, kind);
  const personApproval = document?.approvals.findLast((approval) => approval.by === 'person');
  if (document === null || personApproval === undefined) return null;
  if (kind === 'plan' && TicketDocumentStandingUtil.standingsOf(documents).plan === 'out-of-date') return null;
  return readingOfVersion(documents, document, personApproval.contentHash, 'person');
}

/**
 * The documents a builder or a reviewer reads, in pipeline order.
 */
function readingsForRoleOf(documents: Readonly<EditedDocuments>, role: TicketWorkAgentRole): DocumentReading[] {
  const ruleOf = (kind: TicketDocumentKind): DocumentReadingRule => AppliedPipelineUtil.documentReadingRuleOf(role, kind);
  const spec   = readingByRuleOf(documents, 'spec', ruleOf('spec'));
  const plan   = readingByRuleOf(documents, 'plan', ruleOf('plan'));
  return TICKET_DOCUMENT_KINDS.flatMap((kind) => {
    const reading = kind === 'spec' ? spec : plan;
    return reading === null ? [] : [reading];
  });
}

/** The plan's approved head, which takes the place of a one-ticket body's Brief; `null` while the plan has no approved head. */
function briefTextOf(documents: Readonly<EditedDocuments>): string | null {
  return approvedHeadOf(documents, 'plan')?.text ?? null;
}

/** The plan as a body whose one `## Brief` holds every plan line, its own headings read as plain lines, for a reader of the Brief. */
function bodyWithPlanAsBriefOf(planText: string): string {
  const planLines = planText.split('\n').map((line) => line.replace(SECTION_HEADING_MARKER, ''));
  return ['## Brief', '', ...planLines].join('\n');
}

export const TicketDocumentReadingUtil = Object.freeze({
  approvedHeadOf, readingByRuleOf, readingsForRoleOf, briefTextOf, bodyWithPlanAsBriefOf
});
