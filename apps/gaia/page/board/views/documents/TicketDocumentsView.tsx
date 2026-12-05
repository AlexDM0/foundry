/**
 * A ticket's markdown artifact in the editor, at `documents/ticket/<id>/<spec|plan|file/<name>>[/line/<n>]`: the ticket's artifacts read
 * through Gaia's relay, the file's text at its listed version and at the version signed off, read again on each `board` and `documents`
 * event. A read that fails after a good one keeps the page as last read, so nothing User is doing is lost.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import { MarkdownBlocks }                             from '../../../../src/lib/markdown-render/MarkdownBlocks.ts';
import type { BoardDecisionDocument }                 from '../../../@types/board/BoardDecisionDocuments.ts';
import type { BoardDocument }                         from '../../../@types/board/BoardDocument.ts';
import type { BoardPipelineRecordDefinitionDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument }                   from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardTranscriptEntryDocument }          from '../../../@types/board/ConversationDocument.ts';
import type { GaiaTicketArtifactsDocument }           from '../../../@types/board/TicketArtifactsDocuments.ts';
import type { BoardLineRangeDocument }                from '../../../@types/board/TicketDocumentsDocument.ts';
import {
  Button,
  EmptyState,
  SegmentedControl,
  Tooltip,
  type SegmentOption
} from '../../../lib/design-system/DesignSystemInterface.ts';
import { BoardRouter, type BoardRoute, type EditedFileRoute } from '../../../shared/BoardRouter.ts';
import type { BoardServices }                                 from '../../@types/BoardServices.ts';
import type { BoardTabViewProps }                             from '../../@types/BoardTabViewProps.ts';
import { TicketArtifactsClient, type TicketArtifactsRead }    from '../../api/TicketArtifactsClient.ts';
import { useTranscript }                                      from '../../conversation/TranscriptLog.tsx';
import { useControlCommand }                                  from '../../shared/commands/ControlCommandSender.ts';
import { BoardDocumentRoute }                                 from '../../shared/routing/BoardDocumentRoute.ts';
import { useBoardHomeHref, useBoardHrefOf }                   from '../../shared/routing/BoardRouteLinks.ts';
import { DetailRoute }                                        from '../../shared/routing/DetailRoute.ts';
import { DraftRowsModel }                                     from '../../shared/tickets/DraftRowsModel.ts';
import { TICKET_SEGMENT_LABELS, TicketSegmentUtil }           from '../../shared/tickets/TicketSegmentUtil.ts';
import { LineChangesUtil }                                    from '../../utils/LineChangesUtil.ts';
import {
  ArtifactEditorModel,
  OPEN_QUESTIONS_LOCK_REASON,
  type ArtifactBarModel,
  type EditedArtifact,
  type SignOffActionModel
} from './ArtifactEditorModel.ts';
import { BoardDocumentView }                                  from './BoardDocumentView.tsx';
import type { CommentDraft }                                  from './CommentPopover.tsx';
import { DocumentAgentStripModelUtil, type DocumentViewMode } from './DocumentAgentStripModel.ts';
import { DocumentChat }                                       from './DocumentChat.tsx';
import { DocumentChatModel }                                  from './DocumentChatModel.ts';
import { DocumentCodeEditor }                                 from './DocumentCodeEditor.tsx';
import { DocumentPreview }                                    from './DocumentPreview.tsx';
import { questionCardIdOf }                                   from './DocumentQuestionCard.tsx';
import { DocumentQuestionsModel }                             from './DocumentQuestionsModel.ts';
import { DocumentSplitView }                                  from './DocumentSplitView.tsx';
import { ProposalModel }                                      from './ProposalModel.ts';

/** What the editor reads of a tracker's ticket artifacts; a DOM spec hands its own relay. */
export type ArtifactEditorReader = (trackerId: string) => Pick<TicketArtifactsClient, 'readArtifacts' | 'readFile'>;

export const ArtifactEditorReaderContext = createContext<ArtifactEditorReader>((trackerId) => TicketArtifactsClient.create(trackerId));

const VIEW_OPTIONS: readonly SegmentOption<DocumentViewMode>[] = [
  { value: 'preview', label: 'Preview' },
  { value: 'code', label: 'Code' },
  { value: 'split', label: 'Split' },
];

/** The parts whose change may change a ticket's artifacts: the documents' sessions, and the board for any other file's. */
const PARTS_READ_AGAIN_ON: ReadonlySet<string> = new Set(['documents', 'board']);

const textDecoder = new TextDecoder();

export interface TicketDocumentsPageProps {
  readonly project:          string;
  readonly ticket:           BoardTicketDocument;
  readonly artifact:         EditedArtifact;
  /** The text of the version signed off, which the changes compare with; `null` where there is none or it is the head. */
  readonly signedOffText:    string | null;
  readonly transcript:       readonly BoardTranscriptEntryDocument[];
  /** Why the newest read failed while the page shows the file as last read; `null` while it is current. */
  readonly readFailure?:     string | null;
  /** What a screen of the visual pass shows mid-use; the page starts in Preview with nothing open. */
  readonly atMount?:         PageStateAtMount;
  /** The board's open decisions: the page shows the ones its file's agent asked on this ticket. */
  readonly decisions?:       readonly BoardDecisionDocument[];
  /** Where "Next waiting on you" goes; `null` while no other draft waits on User. */
  readonly nextWaiting?:     BoardRoute | null;
  /** The line of the head a link opened the page at; `null` for its top. */
  readonly focusLine?:       number | null;
  /** The agent's question a link opened the page on; `null` for the one at the line. */
  readonly focusQuestionId?: string | null;
}

/** A jump to lines User asked for, a new one at each ask, so asking again for the same lines scrolls again. */
interface JumpRequest {
  readonly lines: BoardLineRangeDocument;
}

const READ_FAILURE_SENTENCES = {
  'unreadable':  'Gaia cannot read this ticket\'s artifacts. Reload the page to read them again.',
  'unreachable': 'Gaia could not be reached. The file is read again once it answers.',
  'no-session':  'This window\'s session ended. Reload the page to open a new one.',
} as const satisfies Readonly<Record<Exclude<TicketArtifactsRead<unknown>['verdict'], 'read' | 'refused'>, string>>;

function readFailureOf(read: Exclude<TicketArtifactsRead<unknown>, { readonly verdict: 'read' }>): string {
  return read.verdict === 'refused' ? read.refusal : READ_FAILURE_SENTENCES[read.verdict];
}

export interface PageStateAtMount {
  readonly view?:         DocumentViewMode;
  readonly draft?:        CommentDraft | null;
  readonly draftText?:    string;
  readonly editedText?:   string | null;
  readonly caretLine?:    number | null;
  /** The lines the page opens scrolled to, as a press on their comment's card leaves it. */
  readonly jumpedTo?:     BoardLineRangeDocument;
  /** The changes toggle as it opens; else pressed where the file's approval shows what changed. */
  readonly changesShown?: boolean;
}

function SignOffAction({ action }: { readonly action: SignOffActionModel }) {
  const sender = useControlCommand(action.command);
  // A held sign-off names the open questions too, while an unsaved edit or a waiting edit is the first reason it gives.
  const heldAlsoByQuestions = action.openQuestionsText !== null && action.lockReason !== OPEN_QUESTIONS_LOCK_REASON ? [OPEN_QUESTIONS_LOCK_REASON] : [];
  const button = (
    <Button
      label={action.label}
      emphasis="primary"
      compact
      disabled={!sender.enabled}
      onPress={() => void sender.send()}
      {...(action.lockReason === null ? {} : { accessibleName: [`${action.label}.`, action.lockReason, ...heldAlsoByQuestions].join(' ') })}
    />
  );
  return (
    <span className="board-document-primary">
      {action.openQuestionsText === null ? null : <span className="board-document-open-count">{action.openQuestionsText}</span>}
      {action.lockReason === null ? button : <Tooltip text={action.lockReason} placement="below">{button}</Tooltip>}
      {action.lockReason === null || action.openQuestionsText !== null ? null : <span className="board-document-note">{action.lockReason}</span>}
      {sender.refusal === null ? null : <span className="board-refusal" role="status">{sender.refusal}</span>}
    </span>
  );
}

/** "Forge › Tickets › In draft › #004 Account pages dark mode › spec.md": back to the segment the ticket stands in, and to its detail. */
function Breadcrumb({ project, ticket, fileName }: { readonly project: string; readonly ticket: BoardTicketDocument; readonly fileName: string }) {
  const hrefOf = useBoardHrefOf();
  const boardHref = useBoardHomeHref();
  const segment = TicketSegmentUtil.segmentOfStatus(ticket.status);
  return (
    <nav className="board-document-breadcrumb" aria-label="Breadcrumb">
      <a className="board-document-link" href={boardHref}>{project}</a>
      <span aria-hidden="true">›</span>
      <a className="board-document-link" href={hrefOf({ tab: 'tickets', item: null })}>Tickets</a>
      <span aria-hidden="true">›</span>
      <a className="board-document-link" href={hrefOf({ tab: 'tickets', item: segment })}>{TICKET_SEGMENT_LABELS[segment]}</a>
      <span aria-hidden="true">›</span>
      <a className="board-document-link" href={hrefOf({ tab: 'tickets', item: DetailRoute.itemTextOf({ form: 'ticket', ticketId: ticket.id }) })}>
        <span className="board-document-mono">{`#${ticket.id}`}</span>
        {` ${ticket.title}`}
      </a>
      <span aria-hidden="true">›</span>
      <span className="board-document-current board-document-mono" aria-current="page">{fileName}</span>
    </nav>
  );
}

function ArtifactState({ bar }: { readonly bar: ArtifactBarModel }) {
  switch (bar.state.kind) {
    case 'read-only':
      return <span className="board-document-note">Read only</span>;
    case 'signed-off':
      return <span className="board-document-note">Signed off by you at <span className="board-document-mono">{bar.state.versionDigits}</span></span>;
    case 'text':
      return <span className="board-document-note">{bar.state.text}</span>;
  }
}

interface ArtifactBarProps {
  readonly project:         string;
  readonly ticket:          BoardTicketDocument;
  readonly bar:             ArtifactBarModel;
  readonly view:            DocumentViewMode;
  readonly onView:          (view: DocumentViewMode) => void;
  readonly changesShown:    boolean;
  readonly onToggleChanges: () => void;
  readonly onShowComments:  () => void;
  readonly nextWaiting:     BoardRoute | null;
}

function ArtifactBar({
  project, ticket, bar, view, onView, changesShown, onToggleChanges, onShowComments, nextWaiting
}: ArtifactBarProps) {
  const hrefOf = useBoardHrefOf();
  return (
    <header className="board-document-head">
      <Breadcrumb project={project} ticket={ticket} fileName={bar.fileName} />
      <span className="board-document-mono board-document-file-name">{bar.fileName}</span>
      {bar.versionDigits === null ? null : <span className="board-document-mono board-document-note">{bar.versionDigits}</span>}
      <ArtifactState bar={bar} />
      {bar.changesSinceDigits === null
        ? null
        : (
          <button type="button" className="board-document-changes-toggle" aria-pressed={changesShown} onClick={onToggleChanges}>
            {'Changes since '}
            <span className="board-document-mono">{bar.changesSinceDigits}</span>
          </button>
        )}
      <span className="board-document-head-gap" />
      {nextWaiting === null ? null : <a className="board-document-next" href={hrefOf(nextWaiting)}>Next waiting on you ›</a>}
      <SegmentedControl accessibleName="View" options={VIEW_OPTIONS} selected={view} onSelect={onView} size="standard" />
      {bar.commentCount === 0 ? null : <Button label={`Comments ${bar.commentCount}`} compact onPress={onShowComments} />}
      {bar.signOff === null ? null : <SignOffAction action={bar.signOff} />}
    </header>
  );
}

/** Scrolls the innermost block that holds the lines' first to the middle of the container. */
export function scrollToLines(container: HTMLElement | null, lines: BoardLineRangeDocument): void {
  if (container === null) return;
  const holding = [...container.querySelectorAll<HTMLElement>('[data-from-line]')].filter((element) => (
    Number(element.dataset['fromLine']) <= lines.from && lines.from <= Number(element.dataset['toLine'])
  ));
  holding.at(-1)?.scrollIntoView?.({ block: 'center' });
}

const NO_DECISIONS: readonly BoardDecisionDocument[] = [];

export function TicketDocumentsPage({
  project, ticket, artifact, signedOffText, transcript, readFailure = null, atMount = {}, decisions = NO_DECISIONS, nextWaiting = null, focusLine = null,
  focusQuestionId = null
}: TicketDocumentsPageProps) {
  const [view, setView] = useState<DocumentViewMode>(atMount.view ?? 'preview');
  const [draft, setDraft] = useState<CommentDraft | null>(atMount.draft ?? null);
  const [editedText, setEditedText] = useState<string | null>(atMount.editedText ?? null);
  const [changesShown, setChangesShown] = useState(atMount.changesShown ?? ArtifactEditorModel.changesShownAtFirstOf(artifact));
  const linesAtMount = atMount.jumpedTo ?? (focusLine === null ? undefined : { from: focusLine, to: focusLine });
  const [jump, setJump] = useState<JumpRequest | null>(linesAtMount === undefined ? null : { lines: linesAtMount });
  const [chosenQuestionId, setChosenQuestionId] = useState<string | null>(focusQuestionId);
  const [caretLine, setCaretLine] = useState<number | null>(atMount.caretLine ?? null);
  const main = useRef<HTMLElement>(null);
  const { place, session, markdown } = artifact;
  // Only an editor that is open holds text; Preview edits nothing.
  const editing = view !== 'preview' && editedText !== null && editedText !== markdown;
  const blocks = useMemo(() => MarkdownBlocks.blocksOf(markdown), [markdown]);
  const agentTurns = useMemo(() => DocumentChatModel.agentTurnProgressOf(transcript), [transcript]);
  const questions = useMemo(() => DocumentQuestionsModel.documentQuestionsOf({
    decisions, messages: session.messages, proposals: session.proposals, agentTurns, ticketId: ticket.id, document: place.document, blocks
  }), [decisions, session.messages, session.proposals, agentTurns, ticket.id, place.document, blocks]);
  const bar = ArtifactEditorModel.barOf({ artifact, editing, openQuestionCount: questions.open.length });
  const changes = useMemo(() => (
    signedOffText === null || bar.changesSinceDigits === null ? [] : LineChangesUtil.changesOf(signedOffText, markdown)
  ), [signedOffText, bar.changesSinceDigits, markdown]);
  // A text of the version signed off that could not be read offers no toggle, which would show nothing.
  const showsChanges = changesShown && bar.changesSinceDigits !== null && signedOffText !== null;
  const chat = useMemo(() => DocumentChatModel.documentChatOf(artifact, transcript, questions), [artifact, transcript, questions]);
  const expandedQuestionId = questions.open.some((question) => question.decisionId === chosenQuestionId)
    ? chosenQuestionId
    : DocumentQuestionsModel.questionAtLineOf(questions.open, focusLine)?.decisionId ?? null;

  // A link to another line of the page, such as a question's in the Questions tab, scrolls there without opening the page again.
  const [focusLineJumpedTo, setFocusLineJumpedTo] = useState(focusLine);
  if (focusLine !== focusLineJumpedTo) {
    setFocusLineJumpedTo(focusLine);
    if (focusLine !== null) setJump({ lines: { from: focusLine, to: focusLine } });
  }
  const [focusQuestionFollowed, setFocusQuestionFollowed] = useState(focusQuestionId);
  if (focusQuestionId !== focusQuestionFollowed) {
    setFocusQuestionFollowed(focusQuestionId);
    if (focusQuestionId !== null) setChosenQuestionId(focusQuestionId);
  }

  // Each ask is a new request, so the same lines scroll again, and a change of view alone scrolls nowhere.
  useEffect(() => {
    if (jump !== null) scrollToLines(main.current, jump.lines);
  }, [jump]);

  const strip = DocumentAgentStripModelUtil.stripOf({
    artifact, chat, view, openQuestionCount: questions.open.length
  });
  const showQuestion = (decisionId: string): void => {
    setChosenQuestionId(decisionId);
    globalThis.document.getElementById(questionCardIdOf(decisionId))?.scrollIntoView?.({ block: 'nearest' });
  };
  const proposals = ProposalModel.openProposalsOf(place.agentName, session.proposals);
  const settled = artifact.readOnly;
  // A read-only file takes no comment: no version to make one on, and none of its comments shown.
  const versionNumber = settled ? null : artifact.head?.number ?? null;
  const messages = settled ? [] : session.messages;
  const userEditNotice = DocumentChatModel.userEditNoticeOf({
    artifact, chat, editing, caretLine: editing ? caretLine : null
  });
  const changeView = (next: DocumentViewMode): void => {
    setView(next);
    setDraft(null);
    setEditedText(null);
    setCaretLine(null);
  };
  const jumpTo = (lines: BoardLineRangeDocument): void => {
    if (view !== 'preview') changeView('preview');
    setJump({ lines });
  };

  const documentView = (() => {
    switch (view) {
      case 'preview':
        return (
          <DocumentPreview
            place={place}
            markdown={markdown}
            versionNumber={versionNumber}
            messages={messages}
            proposals={settled ? [] : proposals}
            changes={showsChanges ? changes : []}
            draft={draft?.anchor.view === 'preview' ? draft : null}
            onDraft={setDraft}
            settled={settled}
            questions={questions}
            onShowQuestion={showQuestion}
            {...(atMount.draftText === undefined ? {} : { draftText: atMount.draftText })}
          />
        );
      case 'code':
        return (
          <DocumentCodeEditor
            place={place}
            markdown={markdown}
            versionNumber={versionNumber}
            messages={messages}
            readOnly={settled}
            draft={draft}
            onDraft={setDraft}
            onTextChange={setEditedText}
            onCaretLine={setCaretLine}
            changes={showsChanges ? changes : []}
            {...(atMount.draftText === undefined ? {} : { draftText: atMount.draftText })}
          />
        );
      case 'split':
        return (
          <DocumentSplitView
            place={place}
            markdown={markdown}
            versionNumber={versionNumber}
            messages={messages}
            readOnly={settled}
            draft={draft}
            onDraft={setDraft}
            onTextChange={setEditedText}
            caretLineAtMount={atMount.caretLine ?? null}
            onCaretLine={setCaretLine}
            changes={showsChanges ? changes : []}
          />
        );
    }
  })();

  return (
    <div className="board-document-page" data-view={view} data-read-only={settled ? '' : undefined}>
      <ArtifactBar
        project={project}
        ticket={ticket}
        bar={signedOffText === null ? { ...bar, changesSinceDigits: null } : bar}
        view={view}
        onView={changeView}
        changesShown={showsChanges}
        onToggleChanges={() => setChangesShown(!showsChanges)}
        onShowComments={() => globalThis.document.querySelector<HTMLElement>('.board-document-chat')?.scrollIntoView?.({ block: 'start' })}
        nextWaiting={nextWaiting}
      />
      <div className="board-document-body">
        <main ref={main} className="board-document-main" aria-label={`${place.fileName} of ticket ${ticket.id}`}>
          {readFailure === null ? null : <p className="board-refusal" role="status">{readFailure}</p>}
          {showsChanges ? <p className="board-document-changes-notice" role="status">{ArtifactEditorModel.changesNoticeOf(artifact, changes)}</p> : null}
          {documentView}
        </main>
        {settled
          ? null
          : (
            <DocumentChat
              place={place}
              chat={chat}
              strip={strip}
              view={view}
              draftIsOpen={draft !== null}
              proposalMode={session.proposalMode}
              headNumber={versionNumber}
              settled={settled}
              onJumpToAnchor={jumpTo}
              contextReset={artifact.resetsContext ? { freshStart: session.freshStart } : null}
              userEditNotice={userEditNotice}
              expandedQuestionId={expandedQuestionId}
              onExpandQuestion={setChosenQuestionId}
            />
          )}
      </div>
    </div>
  );
}

/** The file as read: the ticket's artifacts, the file's head text and the text of the version signed off. */
interface ArtifactReading {
  readonly artifacts:     GaiaTicketArtifactsDocument;
  readonly fileName:      string;
  readonly markdown:      string;
  readonly signedOffText: string | null;
}

type ArtifactRead =
  | { readonly verdict: 'read'; readonly reading: ArtifactReading }
  | { readonly verdict: 'missing'; readonly sentence: string }
  | { readonly verdict: 'failed'; readonly sentence: string };

async function textAt(
  client: Pick<TicketArtifactsClient, 'readFile'>,
  ticketId: string,
  fileName: string,
  version: string,
): Promise<{ readonly text: string } | { readonly sentence: string }> {
  const read = await client.readFile(ticketId, fileName, version);
  return read.verdict === 'read' ? { text: textDecoder.decode(read.reading) } : { sentence: readFailureOf(read) };
}

/** The ticket's artifacts, then the file's text at its listed version, so a version stored after the listing never shows under its head. */
async function artifactReadOf(client: Pick<TicketArtifactsClient, 'readArtifacts' | 'readFile'>, ticketId: string, file: EditedFileRoute): Promise<ArtifactRead> {
  const listed = await client.readArtifacts(ticketId);
  if (listed.verdict === 'refused') return { verdict: 'missing', sentence: listed.refusal };
  if (listed.verdict !== 'read') return { verdict: 'failed', sentence: readFailureOf(listed) };
  const { listing } = listed.reading;
  if (listing.verdict === 'held') return { verdict: 'missing', sentence: `Ticket ${ticketId}'s record cannot be read, so its files cannot be opened.` };
  const fileName = ArtifactEditorModel.fileNameOfRoute(listing.artifacts, file);
  const artifact = fileName === null ? undefined : listing.artifacts.find((candidate) => candidate.fileName === fileName);
  if (fileName === null || artifact === undefined || !ArtifactEditorModel.artifactCanBeEditedOf(artifact) || artifact.currentVersion === null) {
    return { verdict: 'missing', sentence: `Ticket ${ticketId} has no ${fileName ?? (file.form === 'document' ? file.document : file.fileName)} to open.` };
  }
  const head = await textAt(client, ticketId, fileName, artifact.currentVersion.version);
  if ('sentence' in head) return { verdict: 'failed', sentence: head.sentence };
  const signedOffVersion = artifact.signOffs.at(-1)?.version ?? null;
  const signedOff = signedOffVersion === null || signedOffVersion === artifact.currentVersion.version
    ? null
    : await textAt(client, ticketId, fileName, signedOffVersion);
  return {
    verdict: 'read',
    reading: {
      artifacts: listed.reading, fileName, markdown: head.text, signedOffText: signedOff !== null && 'text' in signedOff ? signedOff.text : null
    },
  };
}

interface ArtifactReadingState {
  readonly key:         string;
  readonly read:        ArtifactRead | null;
  readonly lastReading: ArtifactReading | null;
}

/** The file, read when the page opens, on each `board` and `documents` event and when the stream comes back. */
function useEditedArtifact(services: BoardServices, ticketId: string, file: EditedFileRoute): Omit<ArtifactReadingState, 'key'> {
  const reader = useContext(ArtifactEditorReaderContext);
  const client = useMemo(() => reader(services.trackerId), [reader, services.trackerId]);
  const key = `${ticketId}/${JSON.stringify(file)}`;
  const [state, setState] = useState<ArtifactReadingState>({ key, read: null, lastReading: null });
  useEffect(() => {
    let isMounted = true;
    let readNumber = 0;
    const readAgain = (): void => {
      readNumber += 1;
      const thisRead = readNumber;
      void artifactReadOf(client, ticketId, file).then((read) => {
        if (!isMounted || thisRead !== readNumber) return;
        setState((before) => {
          const readingBefore = before.key === key ? before.lastReading : null;
          return { key, read, lastReading: read.verdict === 'read' ? read.reading : readingBefore };
        });
      });
    };
    readAgain();
    const stream = services.openEventStream({
      onEvent: (event) => {
        if (event.kind === 'board-changed' || PARTS_READ_AGAIN_ON.has(event.part)) readAgain();
      },
      onConnection: (connection) => {
        if (connection === 'live') readAgain();
      },
    });
    return () => {
      isMounted = false;
      stream.close();
    };
  }, [client, services, ticketId, key, file]);
  return state.key === key ? state : { read: null, lastReading: null };
}

/** The route of the draft after this ticket among those that wait on User, oldest wait first, round to the first; `null` with no other. */
function nextWaitingRouteOf(board: BoardDocument, ticketId: string): BoardRoute | null {
  const waiting = DraftRowsModel.waitingRowsOf(board);
  const position = waiting.findIndex((row) => row.ticketId === ticketId);
  const next = waiting[(position + 1) % Math.max(waiting.length, 1)];
  return next === undefined || next.ticketId === ticketId ? null : next.actionRoute;
}

function appliedDefinitionOf(board: BoardDocument): BoardPipelineRecordDefinitionDocument | null {
  const { appliedVersion } = board.pipeline.record;
  return appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.definition : null;
}

function ArtifactOfTicket({
  board, services, ticketId, file, focusLine, focusQuestionId
}: {
  readonly board:           BoardDocument;
  readonly services:        BoardServices;
  readonly ticketId:        string;
  readonly file:            EditedFileRoute;
  readonly focusLine:       number | null;
  readonly focusQuestionId: string | null;
}) {
  // The page is keyed by its file, so the route's file of its first render stands for its whole life, and a new object reads nothing again.
  const [routedFile] = useState(file);
  const { read, lastReading } = useEditedArtifact(services, ticketId, routedFile);
  const definition = appliedDefinitionOf(board);
  const artifact = useMemo(() => {
    if (lastReading === null || lastReading.artifacts.listing.verdict !== 'listed') return null;
    const listed = lastReading.artifacts.listing.artifacts.find((candidate) => candidate.fileName === lastReading.fileName);
    return listed === undefined ? null : ArtifactEditorModel.editedArtifactOf({
      ticketId, artifact: listed, markdown: lastReading.markdown, definition
    });
  }, [lastReading, ticketId, definition]);
  const { entries } = useTranscript(artifact?.session.agentJobId ?? null, services.followTranscript);
  const ticket = board.page.tickets.find((candidate) => candidate.id === ticketId) ?? null;
  if (ticket === null) return <EmptyState text={`The board has no ticket ${ticketId}.`} />;
  if (read === null) return <EmptyState text={`Reading the artifacts of ticket ${ticketId}.`} />;
  if (artifact !== null && lastReading !== null) {
    return (
      <TicketDocumentsPage
        key={artifact.place.fileName}
        project={board.project}
        ticket={ticket}
        artifact={artifact}
        signedOffText={lastReading.signedOffText}
        transcript={entries}
        readFailure={read.verdict === 'read' ? null : read.sentence}
        decisions={board.decisions}
        nextWaiting={nextWaitingRouteOf(board, ticketId)}
        focusLine={focusLine}
        focusQuestionId={focusQuestionId}
      />
    );
  }
  if (read.verdict === 'read') return null;
  return read.verdict === 'missing' ? <p className="board-refusal" role="status">{read.sentence}</p> : <EmptyState text={read.sentence} />;
}

export function TicketDocumentsView({ board, route, services }: BoardTabViewProps) {
  if (BoardDocumentRoute.editorTargetOf(route) !== null) return <BoardDocumentView board={board} route={route} followTranscript={services.followTranscript} />;
  const target = BoardRouter.documentOfRoute(route);
  if (target === null) return <EmptyState text="No ticket file is at this address." />;
  return (
    <ArtifactOfTicket
      key={`${target.ticketId}/${JSON.stringify(target.file)}`}
      board={board}
      services={services}
      ticketId={target.ticketId}
      file={target.file}
      focusLine={target.line}
      focusQuestionId={target.questionId}
    />
  );
}
