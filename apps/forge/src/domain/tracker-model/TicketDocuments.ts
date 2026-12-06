/**
 * A ticket's spec and plan in the spec-then-plan route, each the file its step delivers: the user's saves, comments and approvals, the
 * agent's proposals and its ready, and the queue of messages Hephaestus writes to the agent one at a time. A version or a sign-off is queued
 * for the ticket's record through the artifact moves, at its step only; the rest changes the ticket's session record in place.
 */
import type {
  CommentAnchor,
  DocumentAnswer,
  DocumentMessage,
  DocumentProposal,
  FreshStart,
  LineEdit,
  LineRange,
  ProposalMode
} from './@types/ArtifactSession.ts';
import { ARTIFACT_SESSION_FORMAT_VERSION } from './@types/ArtifactSession.ts';
import type {
  DocumentApprover,
  DocumentAuthor,
  DocumentStanding,
  DocumentVersion,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from './@types/EditedDocument.ts';
import { DOCUMENT_CHARACTER_LIMIT, TICKET_DOCUMENT_KINDS } from './@types/EditedDocument.ts';
import type { LogRecord }                                  from './@types/LogRecord.ts';
import type { Ticket }                                     from './@types/Ticket.ts';
import type { ArtifactDeliverer }                          from './@types/TicketRecord.ts';
import type { BoardRecords }                               from './BoardRecords.ts';
import { BoardRefusal }                                    from './BoardRefusal.ts';
import type { HookPointMoves }                             from './HookPointMoves.ts';
import type { TicketArtifactMoves }                        from './TicketArtifactMoves.ts';
import { TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP }          from './constants/Statuses.ts';
import { AppliedPipelineUtil }                             from './utils/AppliedPipelineUtil.ts';
import { DocumentLineMergeUtil }                           from './utils/DocumentLineMergeUtil.ts';
import { EditedDocumentUtil }                              from './utils/EditedDocumentUtil.ts';
import { HookPointStateUtil }                              from './utils/HookPointStateUtil.ts';
import { LineDiffUtil }                                    from './utils/LineDiffUtil.ts';
import type { LineHunk }                                   from './utils/LineDiffUtil.ts';
import type { BodyGapsOf }                                 from './utils/TicketDocumentReadinessUtil.ts';
import { TicketDocumentStandingUtil }                      from './utils/TicketDocumentStandingUtil.ts';
import { TicketDocumentVersionUtil }                       from './utils/TicketDocumentVersionUtil.ts';

export interface ProposalSubmission {
  baseNumber:        number | null;
  edits:             LineEdit[];
  summary:           string;
  answersMessageId?: string;
  forSpecNumber?:    number;
}

/**
 * What the document moves read that the model cannot: a body's readiness gaps, read from markdown, the words of the board's message that
 * tells an agent its edit conflicted, since the model words nothing, and a version's hash.
 */
export interface DocumentMoveJudges {
  bodyGapsOf:       BodyGapsOf;
  conflictNoticeOf: (proposal: Readonly<DocumentProposal>) => string;
  /** A text's bytes and their content hash, the SHA-256 the ticket's record names a version by, computed outside the model. */
  versionOfText:    (text: string) => { contentHash: string; content: Uint8Array };
}

/** What ends a document agent User compacted or cleared, as its `job-ended` names it: the next agent reads it to carry the conversation. */
export const FRESH_START_CAUSES: Readonly<Record<FreshStart, string>> = Object.freeze({
  compact: 'compacted by User',
  clear:   'cleared by User',
});

/** Readies a draft ticket whose documents are both approved, through the Board's one way to `committed`. */
export type ReadyDraftTicket = (ticketId: string, bodyGapsOf: BodyGapsOf, at: string) => readonly LogRecord[];

export interface DocumentMoved {
  logged: readonly LogRecord[];
}

/** `versionNumber` is the head after the save; `changed` is false for a text equal to the head's, which makes no version. */
export interface DocumentSaved extends DocumentMoved {
  changed:       boolean;
  versionNumber: number;
}

export interface DocumentMessageQueued extends DocumentMoved {
  message: Readonly<DocumentMessage>;
}

export interface DocumentProposed extends DocumentMoved {
  proposal: Readonly<DocumentProposal>;
}

/** `changed` is false where the move found its result already in place: the same mode, or an approval already standing. */
export interface DocumentSettingChanged extends DocumentMoved {
  changed: boolean;
}

interface DocumentInHand {
  ticket:    Ticket;
  documents: EditedDocuments;
  document:  EditedDocument;
}

/** Who made a version, for its entry in the ticket's record. */
interface Authorship {
  author: DocumentAuthor;
  jobId?: string;
}

/** A document with no version has no lines, unlike a version whose text is empty, which has one empty line. */
function linesOfVersion(documents: Readonly<EditedDocuments>, contentHash: string | null): string[] {
  if (contentHash === null) return [];
  return LineDiffUtil.linesOf(textOfContentHash(documents, contentHash));
}

function textOfContentHash(documents: Readonly<EditedDocuments>, contentHash: string): string {
  if (!Object.hasOwn(documents.textOfContentHash, contentHash)) throw new Error(`The documents of #${documents.ticketId} hold no text for ${contentHash}.`);
  return documents.textOfContentHash[contentHash] ?? '';
}

/** Base lines as 0-based indexes, `end` excluded; equal for an insert before line `fromLine`. */
interface BaseSpan {
  start: number;
  end:   number;
}

function baseSpanOf(fromLine: number, lineCount: number): BaseSpan {
  return { start: fromLine - 1, end: fromLine - 1 + lineCount };
}

/** Two changes overlap when they change a common line, or both insert at one place, or one inserts at the other's first line. */
function spansOverlap(first: BaseSpan, second: BaseSpan): boolean {
  if (first.start < second.end && second.start < first.end) return true;
  return first.start === second.start && (first.start === first.end || second.start === second.end);
}

/** A change's lines carried back to the base through `backToBase`; `null` when a line it changed is not in the base. */
function baseSpanOfLinesIn(hunk: Readonly<LineHunk>, backToBase: readonly Readonly<LineHunk>[]): BaseSpan | null {
  if (hunk.originalLines.length === 0) {
    const insertedBefore = LineDiffUtil.lineRangeAfter(hunk.originalFromLine, backToBase);
    return insertedBefore === null ? null : baseSpanOf(insertedBefore.from, 0);
  }
  const first = LineDiffUtil.lineRangeAfter(hunk.originalFromLine, backToBase);
  const last  = LineDiffUtil.lineRangeAfter(hunk.originalFromLine + hunk.originalLines.length - 1, backToBase);
  return first === null || last === null ? null : baseSpanOf(first.from, last.to - first.from + 1);
}

function lineRangeIsWithin(range: Readonly<LineRange>, lineCount: number): boolean {
  return range.from >= 1 && range.from <= range.to && range.to <= lineCount;
}

function spanOf(ranges: readonly LineRange[]): LineRange | null {
  if (ranges.length === 0) return null;
  return { from: Math.min(...ranges.map((range) => range.from)), to: Math.max(...ranges.map((range) => range.to)) };
}

export class TicketDocuments {
  constructor(
    private readonly records: BoardRecords,
    private readonly artifactMoves: TicketArtifactMoves,
    private readonly readyDraftTicket: ReadyDraftTicket,
    private readonly hookPointMoves: HookPointMoves,
  ) {}

  /** `null` for a ticket with no documents opened, or whose step names no file for that document. */
  documentOf(ticketId: string, kind: TicketDocumentKind): Readonly<EditedDocument> | null {
    const documents = this.records.editedDocumentsOf(ticketId);
    return documents === undefined ? null : EditedDocumentUtil.documentOfKind(documents, kind);
  }

  /** The document as `documentOf` reads it, refused `ticket-has-no-documents` where it reads none. */
  requireHeldDocument(ticketId: string, kind: TicketDocumentKind): Readonly<EditedDocument> {
    const held = this.documentOf(ticketId, kind);
    if (held === null) throw new BoardRefusal({ reason: 'ticket-has-no-documents', ticketId });
    return held;
  }

  /** A reading names a version the document holds; one of another, or a version that is no whole number from 1, is refused naming the head. */
  requireHeldVersion(ticketId: string, kind: TicketDocumentKind, version: number): void {
    const held         = this.requireHeldDocument(ticketId, kind);
    const namedVersion = Number.isSafeInteger(version) && version >= 1 ? version : null;
    if (namedVersion === null || TicketDocumentVersionUtil.versionOfNumber(held, namedVersion) === null) {
      const headNumber = TicketDocumentVersionUtil.headOf(held)?.number ?? null;
      throw new BoardRefusal({
        reason: 'document-version-moved', ticketId, document: kind, version: namedVersion, headNumber
      });
    }
  }

  /** `null` for a ticket with no documents opened; a document with no version is `unwritten`. */
  standingOf(ticketId: string, kind: TicketDocumentKind): DocumentStanding | null {
    const documents = this.records.editedDocumentsOf(ticketId);
    return documents === undefined ? null : TicketDocumentStandingUtil.standingsOf(documents)[kind];
  }

  /** The text of a version the document holds by its number; `null` for no documents, no document or no such version. */
  versionTextOf(ticketId: string, kind: TicketDocumentKind, versionNumber: number): string | null {
    const documents = this.records.editedDocumentsOf(ticketId);
    const document  = this.documentOf(ticketId, kind);
    const version   = document === null ? null : TicketDocumentVersionUtil.versionOfNumber(document, versionNumber);
    return documents === undefined || version === null ? null : textOfContentHash(documents, version.contentHash);
  }

  /** The oldest message still queued for the document's agent, in the order the messages were queued; `null` when none waits. */
  nextQueuedMessageOf(ticketId: string, document: TicketDocumentKind): Readonly<DocumentMessage> | null {
    return this.documentOf(ticketId, document)?.session.messages.find((message) => message.state === 'queued') ?? null;
  }

  /**
   * Hephaestus wrote the message to the agent's session as its `deliveryNumber`th delivery, opening agent turn `agentTurn`. Refuses
   * `ticket-has-no-documents`, `document-unknown-message`, and `document-message-not-queued` for a message already sent or withdrawn.
   */
  markMessageSent(ticketId: string, document: TicketDocumentKind, messageId: string, deliveryNumber: number, agentTurn: number): void {
    const inHand  = this.requireDocument(ticketId, document);
    const message = this.requireMessage(inHand, messageId);
    if (message.state !== 'queued') {
      throw new BoardRefusal({
        reason: 'document-message-not-queued', ticketId, document, messageId, state: message.state
      });
    }
    message.state          = 'sent';
    message.deliveryNumber = deliveryNumber;
    message.agentTurn      = agentTurn;
    this.records.markArtifactSessionChanged(ticketId);
  }

  /**
   * Opens the ticket's spec and plan to their agents with an empty session record, or in the record other files' sessions opened; a ticket
   * whose documents are opened is left as it is.
   */
  open(ticketId: string, at: string): DocumentMoved {
    this.records.requireTicket(ticketId);
    const held = this.records.artifactSessionRecordOf(ticketId);
    if (held !== undefined && held.documentsOpened !== false) return { logged: [] };
    if (held !== undefined) {
      delete held.documentsOpened;
      this.records.markArtifactSessionChanged(ticketId);
    }
    const sessionRecord = held ?? this.records.openArtifactSessionRecord({ formatVersion: ARTIFACT_SESSION_FORMAT_VERSION, ticketNumber: ticketId, files: {} });
    for (const document of this.records.editedDocumentsOf(ticketId)?.documents ?? []) {
      if (Object.hasOwn(sessionRecord.files, document.fileName)) continue;
      Object.defineProperty(sessionRecord.files, document.fileName, { value: EditedDocumentUtil.emptySessionOfFile(), enumerable: true, writable: true });
    }
    return { logged: [this.records.logger.log({ kind: 'ticket-documents-opened', ticketId, fields: {} }, at)] };
  }

  /**
   * User's save, made on `baseNumber`. A head that moved since is merged three ways: changes apart from each other both apply, and where
   * User's overlaps an agent's, User's wins and the agent's is kept as a conflicted proposal it is told of. An overlap with lines another
   * save of a person changed since is `document-merge-conflict`. A draft in the spec-then-plan route with no session opens one.
   */
  save(ticketId: string, document: TicketDocumentKind, baseNumber: number | null, markdown: string, judges: DocumentMoveJudges, at: string): DocumentSaved {
    const opened = this.openForUser(ticketId, at);
    const inHand = this.editableDocumentOf(ticketId, document);
    this.refuseAnEditOfADocumentItsAgentKeeps(inHand);
    this.refuseAPlanBeforeAnApprovedSpec(inHand);
    this.refuseADocumentPastItsStep(inHand);
    if (markdown.length > DOCUMENT_CHARACTER_LIMIT) {
      throw new BoardRefusal({
        reason: 'document-too-long', ticketId, document, characterCount: markdown.length, characterLimit: DOCUMENT_CHARACTER_LIMIT
      });
    }
    const { documents, document: writable } = inHand;
    const head = TicketDocumentVersionUtil.headOf(writable);
    const headNumber = head?.number ?? null;
    let savedText = markdown;
    const logged: LogRecord[] = [...opened];
    if (baseNumber !== headNumber) {
      const base = baseNumber === null ? null : TicketDocumentVersionUtil.versionOfNumber(writable, baseNumber);
      if (base === null || head === null) {
        throw new BoardRefusal({
          reason: 'document-version-moved', ticketId, document, version: baseNumber, headNumber
        });
      }
      const merge = DocumentLineMergeUtil.mergeOf(
        linesOfVersion(documents, base.contentHash),
        linesOfVersion(documents, head.contentHash),
        LineDiffUtil.linesOf(markdown)
      );
      if (merge.overriddenHeadHunks.length > 0) {
        const versionsSince = writable.versions.filter((version) => version.number > base.number);
        if (this.aPersonChangedAnOverriddenLine(inHand, base, merge.overriddenHeadHunks)) {
          throw new BoardRefusal({
            reason: 'document-merge-conflict', ticketId, document, baseNumber: base.number, headNumber: head.number
          });
        }
        const agentVersion = versionsSince.findLast((version) => version.author === 'agent');
        const overridden = this.addProposal(inHand, {
          jobId:      agentVersion?.jobId ?? '',
          baseNumber: base.number,
          edits:      merge.overriddenHeadHunks.map((hunk) => ({
            fromLine:         hunk.originalFromLine,
            toLine:           hunk.originalFromLine + hunk.originalLines.length - 1,
            originalLines:    hunk.originalLines,
            replacementLines: hunk.replacementLines,
          })),
          summary: '',
        }, at);
        logged.push(...overridden.logged, ...this.conflict(inHand, overridden.proposal, judges, at));
      }
      savedText = merge.mergedLines.join('\n');
    }
    const versioned = this.addVersion(inHand, savedText, { author: 'person' }, judges, at);
    logged.push(...versioned.logged);
    return { changed: versioned.logged.length > 0, versionNumber: versioned.versionNumber, logged };
  }

  /**
   * User's message to the document's agent, queued behind the ones before it; with an anchor it is comment `C<n>`, placed on the head as the
   * lines it names stand there now. A draft in the spec-then-plan route with no session opens one.
   */
  comment(ticketId: string, document: TicketDocumentKind, anchor: CommentAnchor | null, text: string, at: string): DocumentMessageQueued {
    const opened = this.openForUser(ticketId, at);
    const inHand = this.editableDocumentOf(ticketId, document);
    this.refuseAPlanBeforeAnApprovedSpec(inHand);
    this.refuseADocumentPastItsStep(inHand);
    const placed = anchor === null ? {} : this.placedAnchorOf(inHand, anchor);
    const queued = this.queueMessage(inHand, { text, from: 'person', ...placed }, at);
    return { message: queued.message, logged: [...opened, ...queued.logged] };
  }

  /**
   * Only a message still queued is withdrawn: one Hephaestus already wrote to the session stays in the chat. An answer to the agent's
   * question is never withdrawn, since its question closed when User answered it.
   */
  withdrawComment(ticketId: string, document: TicketDocumentKind, messageId: string): DocumentSettingChanged {
    const inHand  = this.editableDocumentOf(ticketId, document);
    const message = this.requireMessage(inHand, messageId);
    if (message.decisionId !== undefined) {
      throw new BoardRefusal({
        reason: 'document-answer-not-withdrawn', ticketId, document, messageId, decisionId: message.decisionId
      });
    }
    if (message.state === 'withdrawn') return { changed: false, logged: [] };
    if (message.state !== 'queued') {
      throw new BoardRefusal({
        reason: 'document-message-not-queued', ticketId, document, messageId, state: message.state
      });
    }
    message.state = 'withdrawn';
    this.records.markArtifactSessionChanged(ticketId);
    return { changed: true, logged: [] };
  }

  /**
   * User's answer to the agent's own question, its decision and its parts, queued for the agent like a message and anchored on the lines the
   * question was asked on, carried to the head as a comment's lines are.
   */
  queueAnswer(
    ticketId: string, document: TicketDocumentKind, answered: { decisionId: string; answer: DocumentAnswer | null }, anchor: CommentAnchor, text: string, at: string
  ): DocumentMessageQueued {
    const inHand = this.requireDocument(ticketId, document);
    return this.queueMessage(inHand, {
      text, from: 'person', decisionId: answered.decisionId, ...(answered.answer === null ? {} : { answer: answered.answer }), ...this.placedAnchorOf(inHand, anchor)
    }, at);
  }

  /** Where the anchor's lines stand on the head now; `null` for a document the ticket lacks, an anchor it cannot place, or orphaned lines. */
  placementAtHeadOf(ticketId: string, document: TicketDocumentKind, anchor: CommentAnchor): LineRange | null {
    const documents = this.records.editedDocumentsOf(ticketId);
    const ticket    = this.records.ticketRecordById(ticketId);
    const held      = documents === undefined ? null : EditedDocumentUtil.documentOfKind(documents, document);
    if (documents === undefined || ticket === undefined || held === null) return null;
    try {
      return this.placedAnchorOf({ ticket, documents, document: held }, anchor).placement ?? null;
    } catch {
      return null;
    }
  }

  /** User's Compact or Clear, kept on the document's session until its agent's session ended; `null` clears it once it did. */
  markFreshStart(ticketId: string, kind: TicketDocumentKind, freshStart: FreshStart | null): void {
    const { session } = this.requireDocument(ticketId, kind).document;
    if (freshStart === null) delete session.freshStart;
    else session.freshStart = freshStart;
    this.records.markArtifactSessionChanged(ticketId);
  }

  /**
   * A blocking hook's no returns the work to the document's agent: the document is no longer ready, so its step opens again, and the
   * returned work reaches the agent as the board's message.
   */
  returnTheWork(ticketId: string, kind: TicketDocumentKind, text: string, at: string): DocumentMessageQueued {
    const inHand = this.requireDocument(ticketId, kind);
    delete inHand.document.session.readyAtNumber;
    this.records.markArtifactSessionChanged(ticketId);
    return this.queueMessage(inHand, { text, from: 'board' }, at);
  }

  /** forge's own message to the agent, such as an edit that conflicted, queued like User's. */
  queueBoardMessage(ticketId: string, document: TicketDocumentKind, text: string, at: string): DocumentMessageQueued {
    return this.queueMessage(this.requireDocument(ticketId, document), { text, from: 'board' }, at);
  }

  /**
   * The agent's edits, made on the version it read. The first write applies at once; in auto-apply, with the review off, and for a plan the
   * planner makes alone, nobody is left to apply the others, so each does, carried onto the head. An edit whose original lines no longer
   * stand there makes the proposal conflicted, and the agent is told.
   */
  propose(
    ticketId: string,
    document: TicketDocumentKind,
    jobId: string,
    submission: ProposalSubmission,
    judges: DocumentMoveJudges,
    at: string
  ): DocumentProposed {
    const inHand   = this.editableDocumentOf(ticketId, document);
    this.refuseADocumentPastItsStep(inHand);
    const proposed = this.addProposal(inHand, { ...submission, jobId }, at);
    const { proposal } = proposed;
    const isFirstWrite = submission.baseNumber === null && inHand.document.versions.length === 0;
    const waitsForUser = inHand.document.session.proposalMode === 'ask-first' && inHand.document.reviewIsOn && !this.planIsMadeAlone(ticketId, document);
    if (!isFirstWrite && waitsForUser) return proposed;
    const settled = this.settleByApplying(inHand, proposal, proposal.edits, { author: 'agent', jobId }, judges, at);
    return { proposal, logged: [...proposed.logged, ...settled] };
  }

  /** The pipeline the ticket runs on has the planner make the plan alone; the spec has no such choice. */
  private planIsMadeAlone(ticketId: string, document: TicketDocumentKind): boolean {
    return document === 'plan' && this.artifactMoves.ticketPipelineViewOf(ticketId).ticketPhase.plan.howThePlanIsMade === 'the-planner-works-alone';
  }

  /** User's Apply of an open proposal; with `replacementLines`, one list per edit, User's own lines take the agent's place (Edit first). */
  applyProposal(
    ticketId: string,
    document: TicketDocumentKind,
    proposalId: string,
    replacementLines: string[][] | null,
    judges: DocumentMoveJudges,
    at: string
  ): DocumentMoved {
    const inHand   = this.editableDocumentOf(ticketId, document);
    this.refuseAnEditOfADocumentItsAgentKeeps(inHand);
    this.refuseADocumentPastItsStep(inHand);
    const proposal = this.requireOpenProposal(inHand, proposalId);
    if (replacementLines !== null && replacementLines.length !== proposal.edits.length) {
      throw new TypeError(`replacementLines holds ${replacementLines.length} lists, not one for each of the ${proposal.edits.length} edits`);
    }
    const edits  = replacementLines === null ? proposal.edits : proposal.edits.map((edit, index) => ({ ...edit, replacementLines: replacementLines[index] ?? [] }));
    const author: Authorship = replacementLines === null ? { author: 'agent', jobId: proposal.jobId } : { author: 'person' };
    return { logged: this.settleByApplying(inHand, proposal, edits, author, judges, at) };
  }

  discardProposal(ticketId: string, document: TicketDocumentKind, proposalId: string, at: string): DocumentMoved {
    const inHand   = this.editableDocumentOf(ticketId, document);
    this.refuseAnEditOfADocumentItsAgentKeeps(inHand);
    this.refuseADocumentPastItsStep(inHand);
    const proposal = this.requireOpenProposal(inHand, proposalId);
    proposal.state = 'discarded';
    this.records.markArtifactSessionChanged(ticketId);
    return { logged: [this.logSettled(inHand, proposal, at)] };
  }

  /** Whether the agent's proposals wait for User's Apply or apply as they arrive; it changes no open proposal. */
  setProposalMode(ticketId: string, document: TicketDocumentKind, mode: ProposalMode, at: string): DocumentSettingChanged {
    const inHand = this.editableDocumentOf(ticketId, document);
    this.refuseADocumentPastItsStep(inHand);
    if (inHand.document.session.proposalMode === mode) return { changed: false, logged: [] };
    inHand.document.session.proposalMode = mode;
    this.records.markArtifactSessionChanged(ticketId);
    return { changed: true, logged: [this.records.logger.log({ kind: 'ticket-document-mode-set', ticketId, fields: { document, mode } }, at)] };
  }

  /**
   * The agent calls its head ready: with review on User approves it next, with it off the pipeline approves it here, a still open proposal
   * applying first. A spec without numbered Acceptance is refused, and so is a held ticket, whose record cannot be judged. A head not yet
   * approved enters the document's hook point, and the pipeline's approval is that hook point's exit.
   */
  markReady(ticketId: string, document: TicketDocumentKind, judges: DocumentMoveJudges, at: string): DocumentMoved {
    const inHand     = this.editableDocumentOf(ticketId, document);
    this.artifactMoves.requireUsableRecord(ticketId);
    const { reviewIsOn } = inHand.document;
    const settled    = reviewIsOn ? { logged: [], allApplied: true } : this.applyOpenProposals(inHand, judges, at);
    if (!settled.allApplied) return { logged: settled.logged };
    const head = TicketDocumentVersionUtil.headOf(inHand.document);
    if (head === null) return { logged: settled.logged };
    this.refuseASpecWithoutNumberedAcceptance(inHand, head.contentHash, judges);
    const wasApproved = this.standingOfInHand(inHand) === 'approved';
    inHand.document.session.readyAtNumber = head.number;
    this.records.markArtifactSessionChanged(ticketId);
    if (wasApproved) return { logged: settled.logged };
    const entered = this.hookPointMoves.enterHookPoint(ticketId, {
      hookPoint: HookPointStateUtil.hookPointOfDocument(document), entry: 'document-ready', handedOver: null, bodyGapsOf: judges.bodyGapsOf
    }, at);
    return { logged: [...settled.logged, ...entered.logged] };
  }

  /** The exit of a ready document's hook point with its review off: the pipeline approves the head the agent called ready. */
  approveHeadByThePipeline(ticketId: string, document: TicketDocumentKind, bodyGapsOf: BodyGapsOf, at: string): readonly LogRecord[] {
    return this.approveHead(this.editableDocumentOf(ticketId, document), 'pipeline', bodyGapsOf, at).logged;
  }

  /** Each proposal still open applies in the order it came, as the agent's; `allApplied` is false once one conflicted. */
  private applyOpenProposals(inHand: DocumentInHand, judges: DocumentMoveJudges, at: string): { logged: readonly LogRecord[]; allApplied: boolean } {
    const logged: LogRecord[] = [];
    let allApplied = true;
    for (const proposal of inHand.document.session.proposals.filter((candidate) => candidate.state === 'proposed')) {
      logged.push(...this.settleByApplying(inHand, proposal, proposal.edits, { author: 'agent', jobId: proposal.jobId }, judges, at));
      allApplied &&= proposal.state === 'applied';
    }
    return { logged, allApplied };
  }

  /**
   * User's sign-off of the head, named by its number. Refused while the document's review is off, on a version that is no longer the head,
   * on a spec whose head holds no numbered Acceptance, and on a plan before its spec is approved. It is an entry of the ticket's record,
   * never replacing an earlier one; one that leaves both documents approved readies a draft ticket in the same write.
   */
  approve(ticketId: string, document: TicketDocumentKind, versionNumber: number, judges: DocumentMoveJudges, at: string): DocumentSettingChanged {
    const inHand = this.editableDocumentOf(ticketId, document);
    if (!inHand.document.reviewIsOn) throw new BoardRefusal({ reason: 'document-review-is-off', ticketId, document });
    if (this.hookPointMoves.hookPointOfTicket(ticketId)?.hookPoint === HookPointStateUtil.hookPointOfDocument(document)) {
      this.hookPointMoves.refuseAtAHookPoint(ticketId, 'approve-document');
    }
    const head = TicketDocumentVersionUtil.headOf(inHand.document);
    if (head?.number !== versionNumber) {
      throw new BoardRefusal({
        reason: 'document-version-moved', ticketId, document, version: versionNumber, headNumber: head?.number ?? null
      });
    }
    this.refuseASpecWithoutNumberedAcceptance(inHand, head.contentHash, judges);
    return this.approveHead(inHand, 'person', judges.bodyGapsOf, at);
  }

  /** A person's approval is a sign-off entry of the head; the pipeline's is the agent's ready, already in the session. */
  private approveHead(inHand: DocumentInHand, by: DocumentApprover, bodyGapsOf: BodyGapsOf, at: string): DocumentSettingChanged {
    const { ticket, documents, document } = inHand;
    const head = TicketDocumentVersionUtil.headOf(document);
    if (head === null) return { changed: false, logged: [] };
    const spec = EditedDocumentUtil.documentOfKind(documents, 'spec');
    this.refuseAPlanBeforeItsSpecIsApproved(inHand);
    this.refuseADocumentWithOpenQuestions(inHand);
    const signedOff: LogRecord[] = [];
    if (by === 'person') {
      const approvalRowId = EditedDocumentUtil.APPROVAL_ROW_OF_DOCUMENT[document.kind];
      if (this.standingOfInHand(inHand) === 'approved') return { changed: false, logged: [] };
      if (this.artifactMoves.fileIsSignedOffAt(ticket.frontmatter.id, document.fileName, head.contentHash, approvalRowId)) return { changed: false, logged: [] };
      signedOff.push(this.artifactMoves.queueDocumentSignOff(ticket.frontmatter.id, document.fileName, head.contentHash, approvalRowId, at));
      // The approval passes only once every other file of its list is signed off; its last sign-off approves the document then.
      if (this.standingOfInHand(inHand) !== 'approved') return { changed: true, logged: signedOff };
    }
    const specHead     = spec === null ? null : TicketDocumentVersionUtil.headOf(spec);
    const onSpecNumber = document.kind === 'plan' ? TicketDocumentStandingUtil.specVersionOfPlanHeadOf(document, spec)?.number ?? specHead?.number : undefined;
    const approved = this.records.logger.log({
      kind:     'ticket-document-approved',
      ticketId: ticket.frontmatter.id,
      fields:   {
        document: document.kind, number: head.number, by, ...(onSpecNumber === undefined ? {} : { onSpecNumber })
      }
    }, at);
    return { changed: true, logged: [...signedOff, approved, ...this.readyWhenBothApproved(inHand, bodyGapsOf, at)] };
  }

  /**
   * A sign-off at the approval of a spec or a plan, of any file of its list, is refused where User's approve of that document is: a spec
   * whose head holds no numbered Acceptance, a plan before its spec is approved, and a document with open questions.
   */
  refuseASignOffAtTheApprovalOfADocument(ticketId: string, approvalRowId: string, bodyGapsOf: BodyGapsOf): void {
    const document = TICKET_DOCUMENT_KINDS.find((kind) => EditedDocumentUtil.APPROVAL_ROW_OF_DOCUMENT[kind] === approvalRowId);
    if (document === undefined) return;
    const inHand = this.requireDocument(ticketId, document);
    const head = TicketDocumentVersionUtil.headOf(inHand.document);
    if (head !== null) this.refuseASpecWithoutNumberedAcceptance(inHand, head.contentHash, { bodyGapsOf });
    this.refuseAPlanBeforeItsSpecIsApproved(inHand);
    this.refuseADocumentWithOpenQuestions(inHand);
  }

  /**
   * The approval of a document whose own sign-off came before the last of its approval's other files: once that last sign-off passes the
   * approval, the document is approved by the person, as if its own sign-off came last.
   */
  approveOnceTheApprovalPassed(ticketId: string, document: TicketDocumentKind, bodyGapsOf: BodyGapsOf, at: string): readonly LogRecord[] {
    const inHand = this.requireDocument(ticketId, document);
    const head = TicketDocumentVersionUtil.headOf(inHand.document);
    if (head === null || this.standingOfInHand(inHand) !== 'approved') return [];
    const approved = this.records.logger.log({ kind: 'ticket-document-approved', ticketId, fields: { document, number: head.number, by: 'person' } }, at);
    return [approved, ...this.readyWhenBothApproved(inHand, bodyGapsOf, at)];
  }

  private readyWhenBothApproved(inHand: DocumentInHand, bodyGapsOf: BodyGapsOf, at: string): readonly LogRecord[] {
    if (inHand.ticket.frontmatter.status !== 'draft') return [];
    const standings = TicketDocumentStandingUtil.standingsOf(inHand.documents);
    if (!TICKET_DOCUMENT_KINDS.every((kind) => standings[kind] === 'approved')) return [];
    return this.readyDraftTicket(inHand.ticket.frontmatter.id, bodyGapsOf, at);
  }

  private standingOfInHand(inHand: DocumentInHand): DocumentStanding {
    return TicketDocumentStandingUtil.standingsOf(inHand.documents)[inHand.document.kind];
  }

  private settleByApplying(
    inHand: DocumentInHand,
    proposal: DocumentProposal,
    edits: readonly LineEdit[],
    authorship: Authorship,
    judges: DocumentMoveJudges,
    at: string
  ): readonly LogRecord[] {
    const { documents, document } = inHand;
    const head      = TicketDocumentVersionUtil.headOf(document);
    const base      = proposal.baseNumber === null ? null : TicketDocumentVersionUtil.versionOfNumber(document, proposal.baseNumber);
    const baseFound = proposal.baseNumber === null ? head === null : base !== null;
    const headLines = linesOfVersion(documents, head?.contentHash ?? null);
    const mapped    = baseFound ? DocumentLineMergeUtil.editsOnHeadOf(linesOfVersion(documents, base?.contentHash ?? null), headLines, edits) : null;
    if (mapped === null) return this.conflict(inHand, proposal, judges, at);

    const versioned = this.addVersion(inHand, DocumentLineMergeUtil.linesWithEditsApplied(headLines, mapped).join('\n'), authorship, judges, at);
    proposal.state         = 'applied';
    proposal.appliedNumber = versioned.versionNumber;
    const answered = proposal.answersMessageId === undefined ? undefined : document.session.messages.find((message) => message.messageId === proposal.answersMessageId);
    if (answered !== undefined) {
      answered.state = 'applied';
      const placement = spanOf(DocumentLineMergeUtil.replacementRangesOf(mapped));
      if (answered.anchor !== undefined) this.placeMessage(answered, placement);
    }
    this.records.markArtifactSessionChanged(inHand.documents.ticketId);
    return [...versioned.logged, this.logSettled(inHand, proposal, at)];
  }

  /** The proposal could not land on the head: it is settled conflicted, and a board message tells its agent. */
  private conflict(inHand: DocumentInHand, proposal: DocumentProposal, judges: DocumentMoveJudges, at: string): readonly LogRecord[] {
    proposal.state = 'conflicted';
    this.records.markArtifactSessionChanged(inHand.documents.ticketId);
    const settled = this.logSettled(inHand, proposal, at);
    return [settled, ...this.queueMessage(inHand, { text: judges.conflictNoticeOf(proposal), from: 'board' }, at).logged];
  }

  private addProposal(inHand: DocumentInHand, submission: ProposalSubmission & { jobId: string }, at: string): DocumentProposed {
    const { document, ticket } = inHand;
    const { session } = document;
    const proposal: DocumentProposal = {
      proposalId: `P${session.nextProposalNumber}`,
      jobId:      submission.jobId,
      baseNumber: submission.baseNumber,
      edits:      submission.edits.map((edit) => ({
        fromLine: edit.fromLine, toLine: edit.toLine, originalLines: [...edit.originalLines], replacementLines: [...edit.replacementLines]
      })),
      summary: submission.summary,
      ...(submission.answersMessageId === undefined ? {} : { answersMessageId: submission.answersMessageId }),
      ...(submission.forSpecNumber === undefined ? {} : { forSpecNumber: submission.forSpecNumber }),
      state:   'proposed',
      at,
    };
    session.nextProposalNumber += 1;
    session.proposals.push(proposal);
    this.records.markArtifactSessionChanged(ticket.frontmatter.id);
    const ticketId = ticket.frontmatter.id;
    const logged   = this.records.logger.log({ kind: 'ticket-document-proposed', ticketId, fields: { document: document.kind, proposalId: proposal.proposalId } }, at);
    return { proposal, logged: [logged] };
  }

  private logSettled(inHand: DocumentInHand, proposal: Readonly<DocumentProposal>, at: string): LogRecord {
    return this.records.logger.log({
      kind:     'ticket-document-proposal-settled',
      ticketId: inHand.ticket.frontmatter.id,
      fields:   { document: inHand.document.kind, proposalId: proposal.proposalId, state: proposal.state },
    }, at);
  }

  /** A document agent's version is stamped with its run: the job and the instance of the session that wrote it. */
  private delivererOf(document: Readonly<EditedDocument>, authorship: Authorship): ArtifactDeliverer {
    const rowId = EditedDocumentUtil.ROW_OF_DOCUMENT[document.kind];
    if (authorship.author === 'person' || authorship.jobId === undefined) return { kind: 'person', rowId, userId: 'USER' };
    const { jobId } = authorship;
    const childInstance = this.records.progress.jobs?.find((job) => job.id === jobId)?.childInstance ?? 1;
    return {
      kind: 'agent', rowId, runIdentity: `${jobId}/${childInstance}`, jobId
    };
  }

  /**
   * A new head of `text`, unless it equals the head's, queued for the ticket's record at the document's step only, and every anchored
   * message carried onto it: a message on lines a change replaced moves to the replacement, and one whose lines were all deleted, or whose
   * quote the replacement lost, is orphaned.
   */
  private addVersion(
    inHand: DocumentInHand, text: string, authorship: Authorship, judges: DocumentMoveJudges, at: string
  ): { versionNumber: number; logged: readonly LogRecord[] } {
    const { documents, document, ticket } = inHand;
    const head = TicketDocumentVersionUtil.headOf(document);
    const { contentHash, content } = judges.versionOfText(text);
    if (head?.contentHash === contentHash) return { versionNumber: head.number, logged: [] };
    if (text.length > DOCUMENT_CHARACTER_LIMIT) {
      throw new BoardRefusal({
        reason: 'document-too-long', ticketId: ticket.frontmatter.id, document: document.kind, characterCount: text.length, characterLimit: DOCUMENT_CHARACTER_LIMIT
      });
    }
    const ticketId  = ticket.frontmatter.id;
    const file = { version: contentHash, byteCount: content.byteLength, content };
    this.artifactMoves.queueDocumentVersion(ticketId, document.fileName, file, this.delivererOf(document, authorship), at);
    const headLines = linesOfVersion(documents, head?.contentHash ?? null);
    const newLines  = LineDiffUtil.linesOf(text);
    const hunks     = LineDiffUtil.hunksOf(headLines, newLines);
    for (const message of document.session.messages) {
      if (message.placement === undefined || message.orphaned === true) continue;
      this.placeMessage(message, LineDiffUtil.placementAfter(message.placement, message.anchor?.quote ?? null, hunks, newLines));
    }
    this.records.holdDocumentText(ticketId, contentHash, text);
    this.records.markArtifactSessionChanged(ticketId);
    const versionNumber = TicketDocumentVersionUtil.headOf(document)?.number ?? 1;
    const fields = { document: document.kind, number: versionNumber, author: authorship.author };
    const logged = this.records.logger.log({ kind: 'ticket-document-versioned', ticketId, fields }, at);
    const waitsAtItsHookPoint = this.hookPointMoves.hookPointOfTicket(ticketId)?.hookPoint === HookPointStateUtil.hookPointOfDocument(document.kind);
    return { versionNumber, logged: [logged, ...(waitsAtItsHookPoint ? this.hookPointMoves.leaveAfterAnEdit(ticketId, at).logged : [])] };
  }

  private placeMessage(message: DocumentMessage, placement: LineRange | null): void {
    if (placement === null) {
      delete message.placement;
      message.orphaned = true;
      return;
    }
    message.placement = placement;
    delete message.orphaned;
  }

  /**
   * The anchor as sent, and where its lines stand on the head: carried from the version it names when the head moved since. An anchor whose
   * lines the version it names does not hold is refused, as one on a version that moved.
   */
  private placedAnchorOf(inHand: DocumentInHand, anchor: CommentAnchor): Pick<DocumentMessage, 'anchor' | 'placement' | 'orphaned'> {
    const { documents, document, ticket } = inHand;
    const head    = TicketDocumentVersionUtil.headOf(document);
    const version = TicketDocumentVersionUtil.versionOfNumber(document, anchor.versionNumber);
    if (head === null || version === null) {
      throw new BoardRefusal({
        reason: 'document-version-moved', ticketId: ticket.frontmatter.id, document: document.kind, version: anchor.versionNumber, headNumber: head?.number ?? null
      });
    }
    const versionLines = linesOfVersion(documents, version.contentHash);
    if (!lineRangeIsWithin(anchor.lines, versionLines.length)) {
      throw new BoardRefusal({
        reason: 'document-version-moved', ticketId: ticket.frontmatter.id, document: document.kind, version: anchor.versionNumber, headNumber: head.number
      });
    }
    const headLines = linesOfVersion(documents, head.contentHash);
    const hunks     = LineDiffUtil.hunksOf(versionLines, headLines);
    const placement = LineDiffUtil.placementAfter(anchor.lines, anchor.quote ?? null, hunks, headLines);
    return placement === null ? { anchor, orphaned: true } : { anchor, placement };
  }

  private queueMessage(
    inHand: DocumentInHand,
    content: Pick<DocumentMessage, 'text' | 'from' | 'anchor' | 'placement' | 'orphaned' | 'decisionId' | 'answer'>,
    at: string
  ): DocumentMessageQueued {
    const { document, ticket } = inHand;
    const { session } = document;
    const isComment = content.anchor !== undefined && content.decisionId === undefined;
    const message: DocumentMessage = {
      messageId: `M${session.nextMessageNumber}`,
      ...(isComment ? { commentNumber: session.nextCommentNumber } : {}),
      ...(content.decisionId === undefined ? {} : { decisionId: content.decisionId }),
      ...(content.answer === undefined ? {} : { answer: content.answer }),
      ...(content.anchor === undefined ? {} : { anchor: content.anchor }),
      ...(content.placement === undefined ? {} : { placement: content.placement }),
      ...(content.orphaned === true ? { orphaned: true as const } : {}),
      text:      content.text,
      from:      content.from,
      state:     'queued',
      queuedAt:  at,
    };
    session.nextMessageNumber += 1;
    if (isComment) session.nextCommentNumber += 1;
    session.messages.push(message);
    this.records.markArtifactSessionChanged(ticket.frontmatter.id);
    const ticketId = ticket.frontmatter.id;
    const logged   = this.records.logger.log({ kind: 'ticket-document-message-queued', ticketId, fields: { document: document.kind, messageId: message.messageId } }, at);
    return { message, logged: [logged] };
  }

  /** User's first save or message on a draft opens its session, but only in the spec-then-plan route. */
  private openForUser(ticketId: string, at: string): readonly LogRecord[] {
    if (this.records.editedDocumentsOf(ticketId) !== undefined) return [];
    const ticket = this.records.requireTicket(ticketId);
    if (AppliedPipelineUtil.ticketWritingRouteOf(this.records.pipelineOfTicket(ticketId)) !== 'spec-then-plan' || ticket.frontmatter.status !== 'draft') {
      throw new BoardRefusal({ reason: 'ticket-has-no-documents', ticketId });
    }
    return this.open(ticketId, at).logged;
  }

  /** The document with its file's session in the session record, added empty for a file the record does not hold yet. */
  private requireDocument(ticketId: string, kind: TicketDocumentKind): DocumentInHand {
    const documents = this.records.editedDocumentsOf(ticketId);
    const document  = documents === undefined ? null : EditedDocumentUtil.documentOfKind(documents, kind);
    const sessionRecord = this.records.artifactSessionRecordOf(ticketId);
    if (documents === undefined || document === null || sessionRecord === undefined) throw new BoardRefusal({ reason: 'ticket-has-no-documents', ticketId });
    const ticket = this.records.requireTicket(ticketId);
    if (!Object.hasOwn(sessionRecord.files, document.fileName)) {
      Object.defineProperty(sessionRecord.files, document.fileName, { value: EditedDocumentUtil.emptySessionOfFile(), enumerable: true, writable: true });
      this.records.markArtifactSessionChanged(ticketId);
    }
    return { ticket, documents, document };
  }

  /** Edits and messages stop once an agent picked the ticket up: its build reads the documents as they stood. */
  private editableDocumentOf(ticketId: string, kind: TicketDocumentKind): DocumentInHand {
    const inHand = this.requireDocument(ticketId, kind);
    const { status } = inHand.ticket.frontmatter;
    if (!TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(status)) throw new BoardRefusal({
      reason: 'document-not-editable', ticketId, document: kind, status
    });
    return inHand;
  }

  /**
   * Whether a person's save since `base` changed a line of an overridden head change, both read in the base's numbering. Each person
   * version's own change, against the version before it, is carried back to the base; one that cannot be, made on lines added since, counts.
   */
  private aPersonChangedAnOverriddenLine(inHand: DocumentInHand, base: Readonly<DocumentVersion>, overriddenHunks: readonly LineHunk[]): boolean {
    const { documents, document } = inHand;
    const baseLines       = linesOfVersion(documents, base.contentHash);
    const overriddenSpans = overriddenHunks.map((hunk) => baseSpanOf(hunk.originalFromLine, hunk.originalLines.length));
    const { versions } = document;
    return versions.some((version, index) => {
      const before = versions[index - 1];
      if (version.number <= base.number || version.author !== 'person' || before === undefined) return false;
      const beforeLines = linesOfVersion(documents, before.contentHash);
      const backToBase  = LineDiffUtil.hunksOf(beforeLines, baseLines);
      return LineDiffUtil.hunksOf(beforeLines, linesOfVersion(documents, version.contentHash)).some((ownHunk) => {
        const span = baseSpanOfLinesIn(ownHunk, backToBase);
        return span === null || overriddenSpans.some((overridden) => spansOverlap(span, overridden));
      });
    });
  }

  /** With its review off, a document is its agent's: User reads it and talks to the agent, and does not edit it. */
  private refuseAnEditOfADocumentItsAgentKeeps(inHand: DocumentInHand): void {
    if (inHand.document.reviewIsOn) return;
    throw new BoardRefusal({
      reason: 'document-not-editable', ticketId: inHand.ticket.frontmatter.id, document: inHand.document.kind, status: inHand.ticket.frontmatter.status
    });
  }

  /** A document changes only at its step: once its approval signed it, or with its approval off once it left its hook point, it is read only. */
  private refuseADocumentPastItsStep(inHand: DocumentInHand): void {
    const ticketId = inHand.ticket.frontmatter.id;
    const { fileName } = inHand.document;
    if (this.artifactMoves.standingOfFile(ticketId, fileName).standing !== 'past-its-step') return;
    throw new BoardRefusal({
      reason: 'artifact-not-at-its-step', ticketId, fileName, standing: 'past-its-step'
    });
  }

  /** The plan is written from an approved spec, so it waits until the spec was approved at least once. */
  private refuseAPlanBeforeAnApprovedSpec(inHand: DocumentInHand): void {
    if (inHand.document.kind !== 'plan') return;
    if ((EditedDocumentUtil.documentOfKind(inHand.documents, 'spec')?.approvals.length ?? 0) > 0) return;
    throw new BoardRefusal({ reason: 'plan-before-approved-spec', ticketId: inHand.ticket.frontmatter.id });
  }

  /** The agent's questions on the document wait on User's answers, which may change it, so it is approved by no one until they are answered. */
  private refuseADocumentWithOpenQuestions(inHand: DocumentInHand): void {
    const ticketId = inHand.ticket.frontmatter.id;
    const openDecisionIds = (this.records.progress.decisions ?? [])
      .filter((decision) => decision.document === inHand.document.kind && decision.ticketIds.includes(ticketId))
      .map((decision) => decision.id);
    if (openDecisionIds.length === 0) return;
    throw new BoardRefusal({
      reason: 'document-has-open-questions', ticketId, document: inHand.document.kind, decisionIds: openDecisionIds
    });
  }

  private refuseAPlanBeforeItsSpecIsApproved(inHand: DocumentInHand): void {
    if (inHand.document.kind !== 'plan') return;
    const spec = EditedDocumentUtil.documentOfKind(inHand.documents, 'spec');
    if (spec !== null && TicketDocumentVersionUtil.approvedHeadHashOf(spec) !== null) return;
    throw new BoardRefusal({ reason: 'plan-before-approved-spec', ticketId: inHand.ticket.frontmatter.id });
  }

  private refuseASpecWithoutNumberedAcceptance(inHand: DocumentInHand, contentHash: string, judges: Pick<DocumentMoveJudges, 'bodyGapsOf'>): void {
    if (inHand.document.kind !== 'spec') return;
    if (!judges.bodyGapsOf(textOfContentHash(inHand.documents, contentHash)).includes('acceptance-unnumbered')) return;
    throw new BoardRefusal({ reason: 'spec-acceptance-unnumbered', ticketId: inHand.ticket.frontmatter.id });
  }

  private requireMessage(inHand: DocumentInHand, messageId: string): DocumentMessage {
    const message = inHand.document.session.messages.find((candidate) => candidate.messageId === messageId);
    if (message === undefined) {
      throw new BoardRefusal({
        reason: 'document-unknown-message', ticketId: inHand.ticket.frontmatter.id, document: inHand.document.kind, messageId
      });
    }
    return message;
  }

  private requireOpenProposal(inHand: DocumentInHand, proposalId: string): DocumentProposal {
    const ticketId = inHand.ticket.frontmatter.id;
    const document = inHand.document.kind;
    const proposal = inHand.document.session.proposals.find((candidate) => candidate.proposalId === proposalId);
    if (proposal === undefined) throw new BoardRefusal({
      reason: 'document-unknown-proposal', ticketId, document, proposalId
    });
    if (proposal.state !== 'proposed') {
      throw new BoardRefusal({
        reason: 'document-proposal-not-open', ticketId, document, proposalId, state: proposal.state
      });
    }
    return proposal;
  }
}
