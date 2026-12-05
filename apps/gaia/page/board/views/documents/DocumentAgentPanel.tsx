/**
 * The pipeline agent beside a board document that can change: its head, "Conversation" with "Ask first" | "Auto-apply", the comments as
 * anchors with their states, a proposed edit to apply or discard and an applied one, the activity line, and the composer, whose chip names
 * the text selected in the document. Started and messaged through forge's commands of the agent beside a board document.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';

import type { BoardCommandDocument }                                                                          from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                                                                 from '../../../@types/board/BoardDocument.ts';
import type { BoardArtifactAgentDocument, BoardArtifactReferenceDocument, BoardPipelineDraftReadingDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardDocumentAgentWrites }                                                                      from '../../../@types/board/BoardVocabulary.ts';
import {
  BusyIndicator,
  Button,
  Row,
  SegmentedControl,
  StateDot,
  Tag,
  Text,
  TextButton,
  type SegmentOption
} from '../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }          from '../../@types/BoardServices.ts';
import { PipelineRecordClient }             from '../../api/PipelineRecordClient.ts';
import { Composer }                         from '../../conversation/Composer.tsx';
import { useTranscript }                    from '../../conversation/TranscriptLog.tsx';
import { useControlCommandSequence }        from '../../shared/commands/ControlCommandSender.ts';
import { BoardTrackerContext }              from '../../shared/routing/BoardRouteLinks.ts';
import { DocumentCommentUtil }              from '../../utils/DocumentCommentUtil.ts';
import { LineChangesUtil, type LineChange } from '../../utils/LineChangesUtil.ts';
import {
  DocumentAgentPanelModel,
  type CommentItem,
  type ConversationItem,
  type DocumentAgentHead,
  type DocumentSelection
} from './DocumentAgentPanelModel.ts';
import { useRelayRead } from './DocumentRelayRead.ts';

/** What the panel reads of a tracker's draft; a DOM spec hands its own relay. */
export type DocumentDraftReader = (trackerId: string) => Pick<PipelineRecordClient, 'readDraft'>;

export const DocumentDraftReaderContext = createContext<DocumentDraftReader>((trackerId) => PipelineRecordClient.create(trackerId));

/** The draft a painted screen shows as read. */
export const PaintedDocumentDraftContext = createContext<BoardPipelineDraftReadingDocument | undefined>(undefined);

const WRITES_OPTIONS: readonly SegmentOption<BoardDocumentAgentWrites>[] = [
  { value: 'ask-first', label: 'Ask first' },
  { value: 'auto-apply', label: 'Auto-apply' },
];

function HeadState({ head }: { readonly head: DocumentAgentHead }) {
  const headText = DocumentAgentPanelModel.headTextOf(head);
  if (headText === null) return null;
  return (
    <span className="board-document-agent-state" data-look={headText.look}>
      {headText.look === 'waiting' ? <StateDot tone="muted" shape="dashed-ring" /> : null}
      {headText.look === 'working' ? <BusyIndicator shape="spinner" accessibleName="The pipeline agent is working" /> : null}
      {headText.look === 'failed' ? <StateDot tone="error" shape="diamond" /> : null}
      <Text typeRole="small" bold={headText.look === 'failed'}>{headText.text}</Text>
    </span>
  );
}

interface EditBlockProps {
  readonly title:         'Proposed edit' | 'Applied edit';
  readonly changes:       readonly LineChange[];
  readonly versionDigits: string | null;
  readonly onApply?:      () => void;
  readonly onDiscard?:    () => void;
}

/** A diff block: its title, its first line and the version, each old line struck on the failure tint and each new one on the success tint. */
function EditBlock({
  title, changes, versionDigits, onApply, onDiscard
}: EditBlockProps) {
  const firstLine = changes[0]?.replacementFromLine ?? null;
  return (
    <section className="board-document-agent-edit" aria-label={title}>
      <Row centerY gap="eight" wrap>
        <Text bold>{title}</Text>
        {firstLine === null ? null : <Text typeRole="small" muted>{`line ${String(firstLine)}`}</Text>}
        {versionDigits === null ? null : <Text typeRole="small" mono muted>{versionDigits}</Text>}
      </Row>
      <ul className="board-document-agent-edit-lines">
        {changes.flatMap((change) => LineChangesUtil.changedLinesOf(change)).flatMap((line, i) => {
          if (line.sign === 'changed') {
            return [
              <li key={`${String(i)}-was`} className="board-document-agent-edit-line" data-sign="removed"><del>{line.was}</del></li>,
              <li key={`${String(i)}-now`} className="board-document-agent-edit-line" data-sign="added">{line.now}</li>,
            ];
          }
          return [
            <li key={String(i)} className="board-document-agent-edit-line" data-sign={line.sign}>
              {line.sign === 'removed' ? <del>{line.text}</del> : line.text}
            </li>,
          ];
        })}
      </ul>
      {onApply === undefined || onDiscard === undefined
        ? null
        : (
          <Row centerY gap="twelve">
            <TextButton label="Discard" onPress={onDiscard} />
            <Button label="Apply" compact onPress={onApply} />
          </Row>
        )}
    </section>
  );
}

function ConversationItemView({ item, onShowLine }: { readonly item: ConversationItem; readonly onShowLine: (line: number) => void }) {
  if (item.kind === 'agent') return <li className="board-document-agent-message"><Text>{item.prose}</Text></li>;
  if (item.kind === 'user') return <li className="board-document-agent-message" data-user=""><Text>{item.text}</Text></li>;
  const mark = DocumentAgentPanelModel.commentMarkOf(item.number, item.comment.line);
  return (
    <li className="board-document-agent-comment" data-state={item.state}>
      <Row centerY gap="six" wrap>
        <TextButton label={mark} onPress={() => onShowLine(item.comment.line)} />
        <Text typeRole="small" muted>{item.state}</Text>
      </Row>
      <Text muted><q>{item.comment.quote}</q></Text>
      <Text>{item.comment.text}</Text>
    </li>
  );
}

/** The text the document held before the agent's newest write under "Auto-apply", and the text after it; `null` before any. */
function useAppliedEdit(markdown: string, textIsOwnSave: (text: string) => boolean, agentIsBeside: boolean): { readonly before: string; readonly after: string } | null {
  const previous = useRef(markdown);
  const [applied, setApplied] = useState<{ readonly before: string; readonly after: string } | null>(null);
  useEffect(() => {
    if (markdown === previous.current) return;
    if (agentIsBeside && !textIsOwnSave(markdown)) setApplied({ before: previous.current, after: markdown });
    previous.current = markdown;
  }, [markdown, textIsOwnSave, agentIsBeside]);
  return applied;
}

export interface DocumentAgentPanelProps {
  readonly board:            BoardDocument;
  readonly reference:        BoardArtifactReferenceDocument;
  /** The document's text as the editor shows it, from which an edit is drawn. */
  readonly markdown:         string;
  readonly versionDigits:    string | null;
  /** Whether a text is the one User saved last, so a change of the document that is not User's own reads as the agent's. */
  readonly textIsOwnSave:    (text: string) => boolean;
  readonly followTranscript: TranscriptFollower;
  readonly selection:        DocumentSelection | null;
  readonly onClearSelection: () => void;
  readonly onShowLine:       (line: number) => void;
  /** The comments User sent, each with its state, for their chips in the document. */
  readonly onComments:       (comments: readonly CommentItem[]) => void;
}

export function DocumentAgentPanel({
  board, reference, markdown, versionDigits, textIsOwnSave, followTranscript, selection, onClearSelection, onShowLine, onComments
}: DocumentAgentPanelProps) {
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(DocumentDraftReaderContext);
  const paintedDraft = useContext(PaintedDocumentDraftContext);
  const commands = useControlCommandSequence();
  const [entryCount, setEntryCount] = useState(0);
  const [sentCount, setSentCount] = useState(0);
  const [chosenWrites, setChosenWrites] = useState<BoardDocumentAgentWrites>('ask-first');
  const { draft } = board.pipeline.record;
  const revision = draft.readingVerdict === 'readable' ? draft.draft.revision : 0;
  const jobsKey = board.jobs.map((job) => `${job.id}:${job.state}`).join(',');
  const draftKey = trackerId === null ? null : `${String(revision)}|${jobsKey}|${String(entryCount)}|${String(sentCount)}`;
  const draftReading = useRelayRead(draftKey, paintedDraft, () => reader(trackerId ?? '').readDraft());
  const agent: BoardArtifactAgentDocument | null = draftReading.state === 'read' && draftReading.value.readingVerdict === 'readable'
    ? draftReading.value.draft.artifactAgent
    : null;
  const { entries } = useTranscript(agent?.jobId ?? null, followTranscript);
  // A new entry may carry the agent's write or proposal, so the draft is read again.
  if (entries.length !== entryCount) setEntryCount(entries.length);
  const session = DocumentAgentPanelModel.sessionOf(agent, board.jobs, reference, entries);
  const besideThis = session.agent;
  const appliedEdit = useAppliedEdit(markdown, textIsOwnSave, besideThis?.writes === 'auto-apply');
  const send = (command: BoardCommandDocument): void => {
    void commands.sendCommands([command]).then(() => setSentCount((count) => count + 1));
  };
  const writes = besideThis?.writes ?? chosenWrites;
  const conversation = besideThis === null ? [] : DocumentAgentPanelModel.conversationOf(entries, session.head);
  const commentsKey = JSON.stringify(conversation.filter((item) => item.kind === 'comment'));
  useEffect(() => {
    onComments(JSON.parse(commentsKey) as CommentItem[]);
  }, [commentsKey, onComments]);
  const activityLine = besideThis === null ? null : DocumentAgentPanelModel.activityLineOf(entries);
  const draftReadFailure = draftReading.state === 'failed' ? draftReading.sentence : null;
  // An unread draft may hold an agent beside this document, so no start is offered on it.
  const canStart = draftReadFailure === null && (session.head === 'not-started' || session.head === 'stopped' || session.head === 'failed');
  const composerIsEnabled = DocumentAgentPanelModel.composerIsEnabled(session.head);
  const chip = selection === null
    ? null
    : (
      <Row centerY gap="six">
        <Tag text={`About line ${String(selection.line)}`} tone="neutral" chip />
        <Button label="Remove" accessibleName={`Remove about line ${String(selection.line)}`} compact emphasis="ghost" onPress={onClearSelection} />
      </Row>
    );
  return (
    <aside className="board-document-agent-aside" aria-label="Pipeline agent">
      <div className="board-document-agent-aside-head">
        <Text typeRole="title" element="h2">Pipeline agent</Text>
        <HeadState head={session.head} />
      </div>
      <section className="board-document-agent-conversation" aria-label="Conversation">
        <Row centerY between gap="eight">
          <Text typeRole="small" bold element="h3">Conversation</Text>
          <SegmentedControl
            accessibleName="The agent's edits"
            options={WRITES_OPTIONS}
            selected={writes}
            size="compact"
            onSelect={(chosen) => (besideThis === null ? setChosenWrites(chosen) : send(DocumentAgentPanelModel.writesCommandOf(chosen)))}
          />
        </Row>
        {session.besideOther === null ? null : <Text muted>The pipeline agent works beside another document of the draft. It starts here once it ends there.</Text>}
        {draftReadFailure === null ? null : <p className="board-refusal" role="status">{draftReadFailure}</p>}
        {session.head === 'failed' ? <p className="board-refusal" role="status">The pipeline agent could not start. What it wrote so far is kept in the draft.</p> : null}
        <ul className="board-document-agent-messages">
          {conversation.map((item) => <ConversationItemView key={item.key} item={item} onShowLine={onShowLine} />)}
        </ul>
        {besideThis === null || besideThis.proposedEdit === null
          ? null
          : (
            <EditBlock
              title="Proposed edit"
              changes={DocumentAgentPanelModel.editChangesOf(markdown, besideThis.proposedEdit.markdown)}
              versionDigits={versionDigits}
              onApply={() => send(DocumentAgentPanelModel.proposalCommandOf('apply'))}
              onDiscard={() => send(DocumentAgentPanelModel.proposalCommandOf('discard'))}
            />
          )}
        {appliedEdit === null || besideThis === null || besideThis.proposedEdit !== null
          ? null
          : <EditBlock title="Applied edit" changes={DocumentAgentPanelModel.editChangesOf(appliedEdit.before, appliedEdit.after)} versionDigits={versionDigits} />}
        {activityLine === null ? null : <Text typeRole="small" muted>{activityLine}</Text>}
        {canStart && session.besideOther === null
          ? (
            <Button
              label={session.head === 'not-started' ? 'Start the pipeline agent' : 'Start again'}
              compact
              disabled={!commands.canSend}
              onPress={() => send(DocumentAgentPanelModel.startCommandOf(reference, writes))}
            />
          )
          : null}
        {commands.refusal === null ? null : <p className="board-refusal" role="status">{commands.refusal}</p>}
      </section>
      <Composer
        label="Message the pipeline agent"
        recipientLabel="Pipeline agent"
        recipientJobId={besideThis?.jobId ?? null}
        status={null}
        placeholder="Message, or select text to comment"
        sendLabel="Send"
        attachments={chip}
        commandOf={(text) => {
          if (!composerIsEnabled || text.trim() === '') return null;
          const message = selection === null ? text : DocumentCommentUtil.messageOf({ line: selection.line, quote: selection.quote, text });
          return DocumentAgentPanelModel.messageCommandOf(message);
        }}
        onApplied={() => {
          onClearSelection();
          setSentCount((count) => count + 1);
        }}
      />
    </aside>
  );
}
