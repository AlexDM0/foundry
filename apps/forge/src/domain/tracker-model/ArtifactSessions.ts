/**
 * The edit session of any markdown file of a ticket, known by the ticket and the file name. The spec's and the plan's files go to their
 * documents' moves; every other file keeps its messages, proposals and mode in the ticket's session record, and its versions in the record.
 * A file and its session change only at the file's step.
 */
import type {
  ArtifactSessionOfFile,
  CommentAnchor,
  DocumentMessage,
  DocumentProposal,
  OfferedVersion,
  ProposalMode
} from './@types/ArtifactSession.ts';
import { ARTIFACT_SESSION_FORMAT_VERSION }          from './@types/ArtifactSession.ts';
import type { DocumentVersion, TicketDocumentKind } from './@types/EditedDocument.ts';
import type { LogRecord }                           from './@types/LogRecord.ts';
import type { ArtifactDeliverer }                   from './@types/TicketRecord.ts';
import type { BoardRecords }                        from './BoardRecords.ts';
import { BoardRefusal }                             from './BoardRefusal.ts';
import type { ArtifactEdit, TicketArtifactMoves }   from './TicketArtifactMoves.ts';
import type {
  DocumentMessageQueued,
  DocumentMoved,
  DocumentMoveJudges,
  DocumentSaved,
  DocumentSettingChanged,
  TicketDocuments
} from './TicketDocuments.ts';
import { ArtifactStepUtil }     from './utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil } from './utils/DeliversMatchingUtil.ts';
import { EditedDocumentUtil }   from './utils/EditedDocumentUtil.ts';

/** User's edit of one file through the Board, which also returns a ticket waiting at a hook point when the file is its text. */
export type EditTicketArtifact = (edit: ArtifactEdit, at: string) => { stored: boolean; logged: readonly LogRecord[] };

/** What a hook offers in place of a pinned file: the version it made, and the words of the message that asks the person again. */
export interface HookOffer {
  offer:   OfferedVersion;
  summary: string;
  notice:  string;
}

const MARKDOWN_FILE_PATTERN = /\.md$/iu;

/** A file of the ticket that is no spec or plan, with its session in the ticket's session record. */
interface ArtifactInHand {
  ticketId: string;
  fileName: string;
  session:  ArtifactSessionOfFile;
}

export class ArtifactSessions {
  constructor(
    private readonly records: BoardRecords,
    private readonly artifactMoves: TicketArtifactMoves,
    private readonly ticketDocuments: TicketDocuments,
    private readonly editTicketArtifact: EditTicketArtifact,
  ) {}

  /** The spec or the plan the file is, by the ticket's own steps; `null` for every other file. */
  documentKindOf(ticketId: string, fileName: string): TicketDocumentKind | null {
    const documents = this.records.editedDocumentsOf(ticketId)?.documents ?? [];
    return documents.find((document) => DeliversMatchingUtil.namesAreOne(document.fileName, fileName))?.kind ?? null;
  }

  /** The file's session as the ticket's session record holds it; `null` while it holds none for the file. */
  sessionOf(ticketId: string, fileName: string): Readonly<ArtifactSessionOfFile> | null {
    const sessionRecord = this.records.artifactSessionRecordOf(ticketId);
    const key = sessionRecord === undefined ? undefined : Object.keys(sessionRecord.files).find((name) => DeliversMatchingUtil.namesAreOne(name, fileName));
    return sessionRecord === undefined || key === undefined ? null : sessionRecord.files[key] ?? null;
  }

  /** Who made the file's current version, as the record stamps it; `null` for a file with no version. */
  makerOf(ticketId: string, fileName: string): Readonly<ArtifactDeliverer> | null {
    const record = this.records.ticketRecordOf(ticketId);
    return record === null ? null : ArtifactStepUtil.currentVersionOf(record, fileName)?.deliveredBy ?? null;
  }

  /** The file's versions in the ticket's record, numbered by their place among its version entries. */
  versionsOf(ticketId: string, fileName: string): readonly DocumentVersion[] {
    return EditedDocumentUtil.versionsOfFile(this.records.ticketRecordOf(ticketId), fileName);
  }

  /**
   * User's new text of the file, made on version `baseNumber`. Another file than the spec and the plan takes it only on its current version,
   * since no text of its versions is held to merge with: one made on an older version is refused `artifact-version-moved`.
   */
  save(ticketId: string, fileName: string, baseNumber: number | null, markdown: string, judges: DocumentMoveJudges, at: string): DocumentSaved {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.save(ticketId, kind, baseNumber, markdown, judges, at);
    this.requireFileAtItsStep(ticketId, fileName);
    this.requireCurrentVersion(ticketId, fileName, baseNumber);
    const { contentHash, content } = judges.versionOfText(markdown);
    const edited = this.editTicketArtifact({ ticketId, fileName, file: { version: contentHash, byteCount: content.byteLength, content } }, at);
    return { changed: edited.stored, versionNumber: this.currentNumberOf(ticketId, fileName) ?? 0, logged: edited.logged };
  }

  /** User's message to the file's agent; an anchor names the current version, its lines as they stand there. */
  comment(ticketId: string, fileName: string, anchor: CommentAnchor | null, text: string, at: string): DocumentMessageQueued {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.comment(ticketId, kind, anchor, text, at);
    this.requireFileAtItsStep(ticketId, fileName);
    if (anchor !== null) this.requireCurrentVersion(ticketId, fileName, anchor.versionNumber);
    return this.queueMessage(this.requireSession(ticketId, fileName), { text, from: 'person', ...(anchor === null ? {} : { anchor, placement: anchor.lines }) }, at);
  }

  /** Only a message still queued is withdrawn: one already written to a session stays in the chat. */
  withdrawComment(ticketId: string, fileName: string, messageId: string): DocumentSettingChanged {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.withdrawComment(ticketId, kind, messageId);
    const inHand  = this.requireSession(ticketId, fileName);
    const message = inHand.session.messages.find((candidate) => candidate.messageId === messageId);
    if (message === undefined) throw new BoardRefusal({
      reason: 'artifact-session-unknown-message', ticketId, fileName, messageId
    });
    if (message.state === 'withdrawn') return { changed: false, logged: [] };
    if (message.state !== 'queued') throw new BoardRefusal({
      reason: 'artifact-session-message-not-queued', ticketId, fileName, messageId, state: message.state
    });
    message.state = 'withdrawn';
    this.records.markArtifactSessionChanged(ticketId);
    return { changed: true, logged: [] };
  }

  setProposalMode(ticketId: string, fileName: string, mode: ProposalMode, at: string): DocumentSettingChanged {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.setProposalMode(ticketId, kind, mode, at);
    this.requireFileAtItsStep(ticketId, fileName);
    const inHand = this.requireSession(ticketId, fileName);
    if (inHand.session.proposalMode === mode) return { changed: false, logged: [] };
    inHand.session.proposalMode = mode;
    this.records.markArtifactSessionChanged(ticketId);
    return { changed: true, logged: [this.records.logger.log({ kind: 'ticket-document-mode-set', ticketId, fields: { document: fileName, mode } }, at)] };
  }

  /**
   * User's Apply of an open proposal. On another file than the spec and the plan the one proposal is a hook's offer, whose Apply makes the
   * version the hook made current, stamped by the hook's run, which ends the pin.
   */
  applyProposal(
    ticketId: string, fileName: string, proposalId: string, replacementLines: string[][] | null, judges: DocumentMoveJudges, at: string,
  ): DocumentMoved {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.applyProposal(ticketId, kind, proposalId, replacementLines, judges, at);
    this.requireFileAtItsStep(ticketId, fileName);
    const inHand   = this.requireSession(ticketId, fileName);
    const proposal = this.requireOpenProposal(inHand, proposalId);
    const { offer } = proposal;
    if (offer === undefined) throw new BoardRefusal({
      reason: 'artifact-session-proposal-not-open', ticketId, fileName, proposalId, state: proposal.state
    });
    this.requireCurrentVersion(ticketId, fileName, proposal.baseNumber);
    this.artifactMoves.recordOfferedVersion(ticketId, fileName, offer, at);
    proposal.state         = 'applied';
    proposal.appliedNumber = (this.currentNumberOf(ticketId, fileName) ?? 0) + 1;
    this.records.markArtifactSessionChanged(ticketId);
    return { logged: [this.logSettled(inHand, proposal, at)] };
  }

  discardProposal(ticketId: string, fileName: string, proposalId: string, at: string): DocumentMoved {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.discardProposal(ticketId, kind, proposalId, at);
    this.requireFileAtItsStep(ticketId, fileName);
    const inHand   = this.requireSession(ticketId, fileName);
    const proposal = this.requireOpenProposal(inHand, proposalId);
    proposal.state = 'discarded';
    this.records.markArtifactSessionChanged(ticketId);
    return { logged: [this.logSettled(inHand, proposal, at)] };
  }

  /** forge's own message to the file's agent, queued like User's; it opens the file's session where none is. */
  queueBoardMessage(ticketId: string, fileName: string, text: string, at: string): DocumentMessageQueued {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.queueBoardMessage(ticketId, kind, text, at);
    return this.queueMessage(this.requireSession(ticketId, fileName), { text, from: 'board' }, at);
  }

  /**
   * A hook made the pinned file anew from changed inputs: its version is offered on the person's current one, an earlier offer still open
   * is discarded, and a board message asks the person again. Nothing changes the pinned version until the person applies the offer.
   */
  offerHookVersion(ticketId: string, fileName: string, hookOffer: HookOffer, at: string): readonly LogRecord[] {
    const inHand = this.requireSession(ticketId, fileName);
    const logged: LogRecord[] = [];
    for (const open of inHand.session.proposals.filter((proposal) => proposal.state === 'proposed' && proposal.offer !== undefined)) {
      open.state = 'discarded';
      logged.push(this.logSettled(inHand, open, at));
    }
    const proposal: DocumentProposal = {
      proposalId: `P${inHand.session.nextProposalNumber}`,
      jobId:      hookOffer.offer.deliveredBy.kind === 'agent' ? hookOffer.offer.deliveredBy.jobId : hookOffer.offer.deliveredBy.runIdentity,
      baseNumber: this.currentNumberOf(ticketId, fileName),
      edits:      [],
      summary:    hookOffer.summary,
      state:      'proposed',
      offer:      hookOffer.offer,
      at,
    };
    inHand.session.nextProposalNumber += 1;
    inHand.session.proposals.push(proposal);
    this.records.markArtifactSessionChanged(ticketId);
    logged.push(this.records.logger.log({ kind: 'ticket-document-proposed', ticketId, fields: { document: fileName, proposalId: proposal.proposalId } }, at));
    return [...logged, ...this.queueMessage(inHand, { text: hookOffer.notice, from: 'board' }, at).logged];
  }

  /** A markdown file of a ticket whose record can be used, at the step that makes it. */
  private requireFileAtItsStep(ticketId: string, fileName: string): void {
    this.records.requireTicket(ticketId);
    if (!MARKDOWN_FILE_PATTERN.test(fileName)) throw new BoardRefusal({ reason: 'artifact-not-markdown', ticketId, fileName });
    this.artifactMoves.requireUsableRecord(ticketId);
    const { standing } = this.artifactMoves.standingOfFile(ticketId, fileName);
    if (standing !== 'at-its-step') throw new BoardRefusal({
      reason: 'artifact-not-at-its-step', ticketId, fileName, standing
    });
  }

  private requireCurrentVersion(ticketId: string, fileName: string, versionNumber: number | null): void {
    const currentNumber = this.currentNumberOf(ticketId, fileName);
    if (versionNumber !== currentNumber) throw new BoardRefusal({
      reason: 'artifact-version-moved', ticketId, fileName, version: versionNumber, currentNumber
    });
  }

  /** The number of the file's current version; `null` for a file with no version. */
  private currentNumberOf(ticketId: string, fileName: string): number | null {
    return this.versionsOf(ticketId, fileName).at(-1)?.number ?? null;
  }

  /** The file's session, with the ticket's session record and the file's entry in it added empty where they are not yet. */
  private requireSession(ticketId: string, fileName: string): ArtifactInHand {
    this.records.requireTicket(ticketId);
    const sessionRecord = this.records.artifactSessionRecordOf(ticketId)
      ?? this.records.openArtifactSessionRecord({
        formatVersion: ARTIFACT_SESSION_FORMAT_VERSION, ticketNumber: ticketId, documentsOpened: false, files: {}
      });
    const key = Object.keys(sessionRecord.files).find((name) => DeliversMatchingUtil.namesAreOne(name, fileName));
    const held = key === undefined ? undefined : sessionRecord.files[key];
    if (held !== undefined) return { ticketId, fileName, session: held };
    const session = EditedDocumentUtil.emptySessionOfFile();
    Object.defineProperty(sessionRecord.files, fileName, { value: session, enumerable: true, writable: true });
    this.records.markArtifactSessionChanged(ticketId);
    return { ticketId, fileName, session };
  }

  private requireOpenProposal(inHand: ArtifactInHand, proposalId: string): DocumentProposal {
    const { ticketId, fileName } = inHand;
    const proposal = inHand.session.proposals.find((candidate) => candidate.proposalId === proposalId);
    if (proposal === undefined) throw new BoardRefusal({
      reason: 'artifact-session-unknown-proposal', ticketId, fileName, proposalId
    });
    if (proposal.state !== 'proposed') throw new BoardRefusal({
      reason: 'artifact-session-proposal-not-open', ticketId, fileName, proposalId, state: proposal.state
    });
    return proposal;
  }

  private queueMessage(inHand: ArtifactInHand, content: Pick<DocumentMessage, 'text' | 'from' | 'anchor' | 'placement'>, at: string): DocumentMessageQueued {
    const { session, ticketId, fileName } = inHand;
    const isComment = content.anchor !== undefined;
    const message: DocumentMessage = {
      messageId: `M${session.nextMessageNumber}`,
      ...(isComment ? { commentNumber: session.nextCommentNumber } : {}),
      ...(content.anchor === undefined ? {} : { anchor: content.anchor }),
      ...(content.placement === undefined ? {} : { placement: content.placement }),
      text:      content.text,
      from:      content.from,
      state:     'queued',
      queuedAt:  at,
    };
    session.nextMessageNumber += 1;
    if (isComment) session.nextCommentNumber += 1;
    session.messages.push(message);
    this.records.markArtifactSessionChanged(ticketId);
    const logged = this.records.logger.log({ kind: 'ticket-document-message-queued', ticketId, fields: { document: fileName, messageId: message.messageId } }, at);
    return { message, logged: [logged] };
  }

  private logSettled(inHand: ArtifactInHand, proposal: Readonly<DocumentProposal>, at: string): LogRecord {
    return this.records.logger.log({
      kind:     'ticket-document-proposal-settled',
      ticketId: inHand.ticketId,
      fields:   { document: inHand.fileName, proposalId: proposal.proposalId, state: proposal.state },
    }, at);
  }
}
