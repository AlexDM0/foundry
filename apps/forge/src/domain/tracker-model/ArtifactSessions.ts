/**
 * The edit session of any markdown file of a ticket, known by the ticket and the file name. The spec's and the plan's files go to their
 * documents' moves; every other file keeps its messages, proposals and mode in the ticket's session record, and its versions in the record.
 * A file and its session change only at the file's step, where the queued messages of a file with an agent start that agent's turns.
 */
import type {
  ArtifactSessionOfFile,
  CommentAnchor,
  DocumentAnswer,
  DocumentMessage,
  DocumentMessageState,
  DocumentProposal,
  FreshStart,
  LineEdit,
  OfferedVersion,
  ProposalMode
} from './@types/ArtifactSession.ts';
import { ARTIFACT_SESSION_FORMAT_VERSION }                                      from './@types/ArtifactSession.ts';
import { TICKET_DOCUMENT_KINDS, type DocumentVersion, type TicketDocumentKind } from './@types/EditedDocument.ts';
import type { DocumentAgentFile }                                               from './@types/Job.ts';
import type { LogRecord }                                                       from './@types/LogRecord.ts';
import type { ArtifactDeliverer }                                               from './@types/TicketRecord.ts';
import type { BoardRecords }                                                    from './BoardRecords.ts';
import { BoardRefusal }                                                         from './BoardRefusal.ts';
import type { ArtifactEdit, TicketArtifactMoves }                               from './TicketArtifactMoves.ts';
import type {
  DocumentMessageQueued,
  DocumentMoved,
  DocumentMoveJudges,
  DocumentProposed,
  DocumentSaved,
  DocumentSettingChanged,
  ProposalSubmission,
  TicketDocuments
} from './TicketDocuments.ts';
import { ArtifactStepUtil }      from './utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil }  from './utils/DeliversMatchingUtil.ts';
import { DocumentAgentJobUtil }  from './utils/DocumentAgentJobUtil.ts';
import { DocumentLineMergeUtil } from './utils/DocumentLineMergeUtil.ts';
import { EditedDocumentUtil }    from './utils/EditedDocumentUtil.ts';
import { LineDiffUtil }          from './utils/LineDiffUtil.ts';

/** User's edit of one file through the Board, which also returns a ticket waiting at a hook point when the file is its text. */
export type EditTicketArtifact = (edit: ArtifactEdit, at: string) => { stored: boolean; logged: readonly LogRecord[] };

/** What a hook offers in place of a pinned file: the version it made, and the words of the message that asks the person again. */
export interface HookOffer {
  offer:   OfferedVersion;
  summary: string;
  notice:  string;
}

const MARKDOWN_FILE_PATTERN = /\.md$/iu;

/** Only a markdown file takes an edit session: its messages, its agent's proposals and its versions made in the session. */
export function fileTakesAnEditSession(fileName: string): boolean {
  return MARKDOWN_FILE_PATTERN.test(fileName);
}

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

  /**
   * The spec or the plan the file is, by the ticket's own steps in the spec-then-plan route: the first Delivers entry of its Spec or Plan step,
   * whether or not its documents are opened yet. `null` for every other file.
   */
  documentKindOf(ticketId: string, fileName: string): TicketDocumentKind | null {
    const ticketPhase = this.records.ticketPhaseOf(ticketId);
    if (ticketPhase.route !== 'spec-then-plan') return null;
    return TICKET_DOCUMENT_KINDS.find((kind) => {
      const documentFileName = EditedDocumentUtil.documentFileNameOf(ticketPhase, kind);
      return documentFileName !== null && DeliversMatchingUtil.namesAreOne(documentFileName, fileName);
    }) ?? null;
  }

  /** The file the ticket's spec or plan is, by its own steps; `null` where that step names no file. */
  documentFileNameOf(ticketId: string, document: TicketDocumentKind): string | null {
    return EditedDocumentUtil.documentFileNameOf(this.records.ticketPhaseOf(ticketId), document);
  }

  /**
   * The agent the file's session starts turns of: the spec's or the plan's, the Ticket step's on the ticket's own file in the route
   * "Single ticket", and the editing agent of a markdown file a hook made. `null` for a file no agent works on.
   */
  agentFileOf(ticketId: string, fileName: string): DocumentAgentFile | null {
    const document = this.documentKindOf(ticketId, fileName);
    if (document !== null) return { fileName, role: DocumentAgentJobUtil.roleOf(document) };
    if (!fileTakesAnEditSession(fileName)) return null;
    const ownDocumentName = this.records.ownDocumentNameOf(ticketId);
    const isTheTicketsFile = ownDocumentName !== null && DeliversMatchingUtil.namesAreOne(ownDocumentName, fileName);
    if (isTheTicketsFile && this.records.ticketPhaseOf(ticketId).route === 'single-ticket') return { fileName, role: 'ticket-writer' };
    const maker = this.makerOf(ticketId, fileName);
    return maker !== null && ArtifactStepUtil.rowIsAHook(maker.rowId) ? { fileName, role: 'editing-agent' } : null;
  }

  /**
   * Each file that is no spec or plan, of a ticket on the board whose record can be used, standing at its step, whose session holds a message
   * queued for the file's agent.
   */
  fileAgentsWithAQueuedMessage(): { ticketId: string; agent: DocumentAgentFile }[] {
    return this.records.artifactSessionRecords.flatMap((sessionRecord) => {
      const ticketId = sessionRecord.ticketNumber;
      if (this.records.ticketRecordById(ticketId) === undefined) return [];
      return Object.entries(sessionRecord.files).flatMap(([fileName, session]) => {
        if (!session.messages.some((message) => message.state === 'queued') || this.documentKindOf(ticketId, fileName) !== null) return [];
        const agent = this.agentFileOf(ticketId, fileName);
        return agent === null || !this.fileIsAtItsStep(ticketId, fileName) ? [] : [{ ticketId, agent }];
      });
    });
  }

  /** The file may change now: its ticket's record can be used and the file stands at its step, a hook's file while its hook point waits. */
  fileIsAtItsStep(ticketId: string, fileName: string): boolean {
    return this.records.ticketRecordOf(ticketId) !== null && this.artifactMoves.standingOfFile(ticketId, fileName).standing === 'at-its-step';
  }

  /** The session the file's agent takes its messages from: a document's in its documents, any other file's in the session record. */
  agentSessionOf(ticketId: string, fileName: string): Readonly<ArtifactSessionOfFile> | null {
    const document = this.documentKindOf(ticketId, fileName);
    if (document !== null) return this.ticketDocuments.documentOf(ticketId, document)?.session ?? null;
    return this.sessionOf(ticketId, fileName);
  }

  /** The oldest message still queued for the file's agent; `null` when none waits. */
  nextQueuedMessageOf(ticketId: string, fileName: string): Readonly<DocumentMessage> | null {
    return this.agentSessionOf(ticketId, fileName)?.messages.find((message) => message.state === 'queued') ?? null;
  }

  /** Hephaestus wrote the queued message to the file's agent as its `deliveryNumber`th delivery, opening agent turn `agentTurn`. */
  markMessageSent(ticketId: string, fileName: string, messageId: string, deliveryNumber: number, agentTurn: number): void {
    const document = this.documentKindOf(ticketId, fileName);
    if (document !== null) {
      this.ticketDocuments.markMessageSent(ticketId, document, messageId, deliveryNumber, agentTurn);
      return;
    }
    const message = this.requireMessage(this.requireSession(ticketId, fileName), messageId);
    if (message.state !== 'queued') throw new BoardRefusal({
      reason: 'artifact-session-message-not-queued', ticketId, fileName, messageId, state: message.state
    });
    message.state          = 'sent';
    message.deliveryNumber = deliveryNumber;
    message.agentTurn      = agentTurn;
    this.records.markArtifactSessionChanged(ticketId);
  }

  /** User's Compact or Clear, kept on the file's session until its agent's session ended; `null` clears it once it did. */
  markFreshStart(ticketId: string, fileName: string, freshStart: FreshStart | null): void {
    const document = this.documentKindOf(ticketId, fileName);
    if (document !== null) {
      this.ticketDocuments.markFreshStart(ticketId, document, freshStart);
      return;
    }
    const { session } = this.requireSession(ticketId, fileName);
    if (freshStart === null) delete session.freshStart;
    else session.freshStart = freshStart;
    this.records.markArtifactSessionChanged(ticketId);
  }

  /** The text of the file's version of that number, where the board holds it; `null` for a version it does not hold. */
  versionTextOf(ticketId: string, fileName: string, versionNumber: number): string | null {
    const version = this.versionsOf(ticketId, fileName).find((candidate) => candidate.number === versionNumber);
    const texts = this.records.documentTextsOf(ticketId);
    return version === undefined || !Object.hasOwn(texts, version.contentHash) ? null : texts[version.contentHash] ?? null;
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
    const message = this.requireMessage(this.requireSession(ticketId, fileName), messageId);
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
   * User's Apply of an open proposal. On another file than the spec and the plan a hook's offer makes the version the hook made current,
   * stamped by the hook's run, which ends the pin; the file's agent's edits apply as its own, or as User's where User's lines replace them.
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
    if (offer === undefined) {
      if (replacementLines !== null && replacementLines.length !== proposal.edits.length) {
        throw new TypeError(`replacementLines holds ${replacementLines.length} lists, not one for each of the ${proposal.edits.length} edits`);
      }
      const edits = replacementLines === null ? proposal.edits : proposal.edits.map((edit, index) => ({ ...edit, replacementLines: replacementLines[index] ?? [] }));
      return { logged: this.settleByApplying(inHand, proposal, edits, replacementLines === null ? proposal.jobId : null, judges, at) };
    }
    this.requireCurrentVersion(ticketId, fileName, proposal.baseNumber);
    this.artifactMoves.recordOfferedVersion(ticketId, fileName, offer, at);
    proposal.state         = 'applied';
    proposal.appliedNumber = this.currentNumberOf(ticketId, fileName) ?? 0;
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

  /**
   * The edits of the agent of a file that is no spec or plan, made on the version it read. The first write, and in auto-apply every one,
   * applies at once, carried onto the current version; in ask-first each waits for User's Apply. One whose lines no longer stand there is
   * conflicted, and the agent is told.
   */
  proposeOfAgent(ticketId: string, fileName: string, jobId: string, submission: ProposalSubmission, judges: DocumentMoveJudges, at: string): DocumentProposed {
    this.requireFileAtItsStep(ticketId, fileName);
    const inHand = this.requireSession(ticketId, fileName);
    const { session } = inHand;
    const proposal: DocumentProposal = {
      proposalId: `P${session.nextProposalNumber}`,
      jobId,
      baseNumber: submission.baseNumber,
      edits:      submission.edits.map((edit) => ({
        fromLine: edit.fromLine, toLine: edit.toLine, originalLines: [...edit.originalLines], replacementLines: [...edit.replacementLines]
      })),
      summary: submission.summary,
      ...(submission.answersMessageId === undefined ? {} : { answersMessageId: submission.answersMessageId }),
      state:   'proposed',
      at,
    };
    session.nextProposalNumber += 1;
    session.proposals.push(proposal);
    this.records.markArtifactSessionChanged(ticketId);
    const proposed = this.records.logger.log({ kind: 'ticket-document-proposed', ticketId, fields: { document: fileName, proposalId: proposal.proposalId } }, at);
    const isFirstWrite = submission.baseNumber === null && this.currentNumberOf(ticketId, fileName) === null;
    if (!isFirstWrite && session.proposalMode === 'ask-first') return { proposal, logged: [proposed] };
    return { proposal, logged: [proposed, ...this.settleByApplying(inHand, proposal, proposal.edits, jobId, judges, at)] };
  }

  /** The file's agent calls its current version ready; a held ticket's record cannot be judged, so its ready is refused. */
  markReadyOfAgent(ticketId: string, fileName: string): DocumentMoved {
    this.requireFileAtItsStep(ticketId, fileName);
    const inHand = this.requireSession(ticketId, fileName);
    const currentNumber = this.currentNumberOf(ticketId, fileName);
    if (currentNumber === null || inHand.session.readyAtNumber === currentNumber) return { logged: [] };
    inHand.session.readyAtNumber = currentNumber;
    this.records.markArtifactSessionChanged(ticketId);
    return { logged: [] };
  }

  /** A version the file's agent names must be one the file holds, whose text the board holds; else `artifact-version-moved`. */
  requireHeldVersion(ticketId: string, fileName: string, versionNumber: number): string {
    const text = Number.isSafeInteger(versionNumber) && versionNumber >= 1 ? this.versionTextOf(ticketId, fileName, versionNumber) : null;
    if (text === null) throw new BoardRefusal({
      reason: 'artifact-version-moved', ticketId, fileName, version: versionNumber, currentNumber: this.currentNumberOf(ticketId, fileName)
    });
    return text;
  }

  /** User's answer to the file's agent's question, queued for the agent as its next message wherever the file stands. */
  queueAnswer(ticketId: string, fileName: string, answered: { decisionId: string; answer: DocumentAnswer | null }, text: string, at: string): DocumentMessageQueued {
    return this.queueMessage(this.requireSession(ticketId, fileName), {
      text, from: 'person', decisionId: answered.decisionId, ...(answered.answer === null ? {} : { answer: answered.answer })
    }, at);
  }

  /** forge's own message to the file's agent, queued like User's; it opens the file's session where none is. */
  queueBoardMessage(ticketId: string, fileName: string, text: string, at: string): DocumentMessageQueued {
    const kind = this.documentKindOf(ticketId, fileName);
    if (kind !== null) return this.ticketDocuments.queueBoardMessage(ticketId, kind, text, at);
    return this.queueMessage(this.requireSession(ticketId, fileName), { text, from: 'board' }, at);
  }

  /**
   * A hook made the pinned file anew from changed inputs: its version is offered on the person's current one, an earlier offer still open
   * is discarded, and a board message, written as told to User, asks the person again and starts no turn of the file's agent. Nothing
   * changes the pinned version until the person applies the offer.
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
    return [...logged, ...this.queueMessage(inHand, { text: hookOffer.notice, from: 'board' }, at, 'sent').logged];
  }

  /**
   * The edits carried from the proposal's base onto the current version and stored as the next version, made in the session by the agent
   * of `madeBy`, or by User where `null`. Edits whose lines no longer stand there, or a version whose text is not held, conflict.
   */
  private settleByApplying(
    inHand: ArtifactInHand, proposal: DocumentProposal, edits: readonly LineEdit[], madeBy: string | null, judges: DocumentMoveJudges, at: string,
  ): readonly LogRecord[] {
    const { ticketId, fileName, session } = inHand;
    const versions  = this.versionsOf(ticketId, fileName);
    const head      = versions.at(-1) ?? null;
    const base      = proposal.baseNumber === null ? null : versions.find((version) => version.number === proposal.baseNumber) ?? null;
    const baseFound = proposal.baseNumber === null ? head === null : base !== null;
    const headLines = this.linesOfVersion(ticketId, head);
    const baseLines = this.linesOfVersion(ticketId, base);
    const mapped    = baseFound && headLines !== null && baseLines !== null ? DocumentLineMergeUtil.editsOnHeadOf(baseLines, headLines, edits) : null;
    if (mapped === null || headLines === null) return this.conflict(inHand, proposal, judges, at);
    const text = DocumentLineMergeUtil.linesWithEditsApplied(headLines, mapped).join('\n');
    const { contentHash, content } = judges.versionOfText(text);
    const edited = this.editTicketArtifact({
      ticketId, fileName, file: { version: contentHash, byteCount: content.byteLength, content }, ...(madeBy === null ? {} : { madeInTheSessionBy: madeBy })
    }, at);
    this.records.holdDocumentText(ticketId, contentHash, text);
    proposal.state         = 'applied';
    proposal.appliedNumber = this.currentNumberOf(ticketId, fileName) ?? 0;
    const answered = proposal.answersMessageId === undefined ? undefined : session.messages.find((message) => message.messageId === proposal.answersMessageId);
    if (answered !== undefined) answered.state = 'applied';
    this.records.markArtifactSessionChanged(ticketId);
    return [...edited.logged, this.logSettled(inHand, proposal, at)];
  }

  /** The proposal could not land on the current version: it is settled conflicted, and a board message tells the file's agent. */
  private conflict(inHand: ArtifactInHand, proposal: DocumentProposal, judges: DocumentMoveJudges, at: string): readonly LogRecord[] {
    proposal.state = 'conflicted';
    this.records.markArtifactSessionChanged(inHand.ticketId);
    return [this.logSettled(inHand, proposal, at), ...this.queueMessage(inHand, { text: judges.conflictNoticeOf(proposal), from: 'board' }, at).logged];
  }

  /** A file with no version has no lines; `null` for a version whose text the board does not hold. */
  private linesOfVersion(ticketId: string, version: Readonly<DocumentVersion> | null): string[] | null {
    if (version === null) return [];
    const texts = this.records.documentTextsOf(ticketId);
    return Object.hasOwn(texts, version.contentHash) ? LineDiffUtil.linesOf(texts[version.contentHash] ?? '') : null;
  }

  /** A markdown file of a ticket whose record can be used, at the step that makes it. */
  private requireFileAtItsStep(ticketId: string, fileName: string): void {
    this.records.requireTicket(ticketId);
    if (!fileTakesAnEditSession(fileName)) throw new BoardRefusal({ reason: 'artifact-not-markdown', ticketId, fileName });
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

  private requireMessage(inHand: ArtifactInHand, messageId: string): DocumentMessage {
    const { ticketId, fileName } = inHand;
    const message = inHand.session.messages.find((candidate) => candidate.messageId === messageId);
    if (message === undefined) throw new BoardRefusal({
      reason: 'artifact-session-unknown-message', ticketId, fileName, messageId
    });
    return message;
  }

  /** A message for the file's agent is `queued`; one addressed to User is written `sent` with no delivery, so no agent ever takes it. */
  private queueMessage(
    inHand: ArtifactInHand,
    content: Pick<DocumentMessage, 'text' | 'from' | 'anchor' | 'placement' | 'decisionId' | 'answer'>,
    at: string,
    state: Extract<DocumentMessageState, 'queued' | 'sent'> = 'queued',
  ): DocumentMessageQueued {
    const { session, ticketId, fileName } = inHand;
    const isComment = content.anchor !== undefined;
    const message: DocumentMessage = {
      messageId: `M${session.nextMessageNumber}`,
      ...(isComment ? { commentNumber: session.nextCommentNumber } : {}),
      ...(content.decisionId === undefined ? {} : { decisionId: content.decisionId }),
      ...(content.answer === undefined ? {} : { answer: content.answer }),
      ...(content.anchor === undefined ? {} : { anchor: content.anchor }),
      ...(content.placement === undefined ? {} : { placement: content.placement }),
      text:      content.text,
      from:      content.from,
      state,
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
