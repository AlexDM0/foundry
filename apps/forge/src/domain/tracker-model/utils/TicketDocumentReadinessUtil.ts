/**
 * What keeps a ticket from being readied or built, judged by its documents once it has a record and by its body before that. The body judge
 * is the caller's, since the model reads no markdown: with a record it reads the spec's head for a numbered Acceptance.
 */
import type { DocumentStanding, EditedDocuments } from '../@types/EditedDocument.ts';
import type { ReadinessGap }                      from '../@types/Ticket.ts';
import { TicketDocumentStandingUtil }             from './TicketDocumentStandingUtil.ts';
import { TicketDocumentVersionUtil }              from './TicketDocumentVersionUtil.ts';

export type BodyGapsOf = (body: string) => readonly ReadinessGap[];

function specGapOf(standing: DocumentStanding): ReadinessGap[] {
  return standing === 'approved' ? [] : ['spec-unapproved'];
}

function planGapOf(standing: DocumentStanding): ReadinessGap[] {
  if (standing === 'approved') return [];
  return standing === 'out-of-date' ? ['plan-out-of-date'] : ['plan-unapproved'];
}

/** The spec's head text, or none while the spec has no version. */
function specHeadTextOf(documents: Readonly<EditedDocuments>): string | null {
  const spec = documents.documents.find((document) => document.kind === 'spec');
  const head = spec === undefined ? null : TicketDocumentVersionUtil.headOf(spec);
  if (head === null || !Object.hasOwn(documents.textOfContentHash, head.contentHash)) return null;
  return documents.textOfContentHash[head.contentHash] ?? null;
}

/** The gaps of the documents alone: the spec, and the plan only when `judgesPlan`, as the hold of a builder that never reads it. */
function documentGapsOf(documents: Readonly<EditedDocuments>, judgesPlan: boolean): ReadinessGap[] {
  const standings = TicketDocumentStandingUtil.standingsOf(documents);
  return [...specGapOf(standings.spec), ...(judgesPlan ? planGapOf(standings.plan) : [])];
}

/** A record that could not be read approves neither document, so a ticket that has one is never judged ready by its body. */
const UNREADABLE_RECORD_GAPS: readonly ReadinessGap[] = Object.freeze(['spec-unapproved', 'plan-unapproved']);

/**
 * A ticket whose documents are not opened is judged by its text: its own document once delivered, its request until then. With them, the
 * spec's head must hold a numbered Acceptance (the Brief is the plan's, so `brief-missing` is not judged), and both documents must be
 * approved, the plan on the spec's approved head. With `unreadable` ones, neither document stands approved.
 */
function readinessGapsOf(ticketText: string, documents: Readonly<EditedDocuments> | 'unreadable' | undefined, bodyGapsOf: BodyGapsOf): ReadinessGap[] {
  if (documents === 'unreadable') return [...UNREADABLE_RECORD_GAPS];
  if (documents === undefined) return [...bodyGapsOf(ticketText)];
  const specText = specHeadTextOf(documents);
  const specGaps = specText === null ? ['acceptance-unnumbered' as const] : bodyGapsOf(specText).filter((gap) => gap === 'acceptance-unnumbered');
  return [...specGaps, ...documentGapsOf(documents, true)];
}

export const TicketDocumentReadinessUtil = Object.freeze({ readinessGapsOf, documentGapsOf, specHeadTextOf });
