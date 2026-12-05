/**
 * A board document in the editor, at `documents/board/<mode>/<from>/<document>`, changed only in edit mode through the draft with the
 * pipeline agent beside it; forge's default and an earlier version read only. Each save sends the whole text as one edit of the draft.
 * The setup's constitution opens in the same editor, with the setup's own agent beside it.
 */
import {
  createContext,
  useContext,
  useId,
  useMemo,
  useRef,
  useState
} from 'react';

import { MarkdownBlocks }                                                 from '../../../../src/lib/markdown-render/MarkdownBlocks.ts';
import type * as Artifacts                                                from '../../../@types/board/BoardArtifactsDocuments.ts';
import type { BoardDocument }                                             from '../../../@types/board/BoardDocument.ts';
import type { BoardAgentStepKeyDocument, BoardArtifactReferenceDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Button,
  EmptyState,
  SegmentedControl,
  Tag,
  useDismissal,
  type SegmentOption
} from '../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardRoute }                                                             from '../../../shared/BoardRouter.ts';
import type { TranscriptFollower }                                                     from '../../@types/BoardServices.ts';
import { BoardArtifactsClient }                                                        from '../../api/BoardArtifactsClient.ts';
import { useTranscript }                                                               from '../../conversation/TranscriptLog.tsx';
import { MarkdownEditor }                                                              from '../../markdown-editor/MarkdownEditor.tsx';
import type { EditorLineMarker }                                                       from '../../markdown-editor/MarkdownEditorModel.ts';
import { useControlCommandSequence }                                                   from '../../shared/commands/ControlCommandSender.ts';
import { BoardDocumentRoute, type BoardDocumentRouteTarget, type BoardDocumentTarget } from '../../shared/routing/BoardDocumentRoute.ts';
import { BoardTrackerContext, useBoardHrefOf, useBoardNavigation }                     from '../../shared/routing/BoardRouteLinks.ts';
import type { LineChange }                                                             from '../../utils/LineChangesUtil.ts';
import { TimeUtil }                                                                    from '../../utils/TimeUtil.ts';
import { BoardDocumentModel, type BoardDocumentCrumb, type OpenedBoardDocument }       from './BoardDocumentModel.ts';
import { ChangedLineSignsModel }                                                       from './ChangedLineSignsModel.ts';
import { DocumentAgentPanel }                                                          from './DocumentAgentPanel.tsx';
import { DocumentAgentPanelModel, type CommentItem, type DocumentSelection }           from './DocumentAgentPanelModel.ts';
import type { DocumentViewMode }                                                       from './DocumentAgentStripModel.ts';
import { DocumentBlocks, type CommentChip }                                            from './DocumentBlocks.tsx';
import { changePartsOf }                                                               from './DocumentChangeMarks.tsx';
import { DOCUMENT_SAVE_IDLE_MILLISECONDS }                                             from './DocumentCodeEditor.tsx';
import { READ_FAILURE_SENTENCE, useRelayRead }                                         from './DocumentRelayRead.ts';

/** What the editor reads of a tracker's board artifacts; a DOM spec hands its own relay. */
export type BoardDocumentReader = (trackerId: string) => Pick<BoardArtifactsClient, 'readArtifacts' | 'readVersions' | 'readVersion'>;

export const BoardDocumentReaderContext = createContext<BoardDocumentReader>((trackerId) => BoardArtifactsClient.create(trackerId));

/** What a painted screen shows: the board artifacts as read, an earlier version's text, and the view it opens in. */
export interface PaintedBoardDocument {
  readonly artifacts?:   Artifacts.BoardArtifactsReadingDocument;
  readonly earlierText?: Artifacts.BoardArtifactVersionReadingDocument;
  readonly view?:        DocumentViewMode;
}

export const PaintedBoardDocumentContext = createContext<PaintedBoardDocument>({});

const VIEW_OPTIONS: readonly SegmentOption<DocumentViewMode>[] = [
  { value: 'preview', label: 'Preview' },
  { value: 'code', label: 'Code' },
  { value: 'split', label: 'Split' },
];

const NO_CHANGES: readonly LineChange[] = [];

function defaultOfCopy(agentStep: BoardAgentStepKeyDocument): BoardDocumentTarget {
  return { kind: 'forge-default', agentStep };
}

function draftRevisionOf(board: BoardDocument): number {
  const { draft } = board.pipeline.record;
  return draft.readingVerdict === 'readable' ? draft.draft.revision : 0;
}

function Breadcrumb({ crumbs }: { readonly crumbs: readonly BoardDocumentCrumb[] }) {
  const hrefOf = useBoardHrefOf();
  return (
    <nav className="board-document-breadcrumb" aria-label="Breadcrumb">
      {crumbs.map((crumb, i) => (
        <span key={crumb.label} className="board-document-crumb">
          {i === 0 ? null : <span aria-hidden="true">/</span>}
          {crumb.route === null
            ? <span className="board-document-current" aria-current="page">{crumb.label}</span>
            : <a className="board-document-link" href={hrefOf(crumb.route)}>{crumb.label}</a>}
        </span>
      ))}
    </nav>
  );
}

interface EarlierVersionsMenuProps {
  readonly reference:     BoardArtifactReferenceDocument;
  readonly fileText:      string;
  readonly versionDigits: string;
  readonly target:        BoardDocumentRouteTarget;
  readonly board:         BoardDocument;
}

/** The version in the bar as a menu button of the document's earlier versions, newest first, each opening that version read only. */
function EarlierVersionsMenu({
  reference, fileText, versionDigits, target, board
}: EarlierVersionsMenuProps) {
  const navigateTo = useBoardNavigation();
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(BoardDocumentReaderContext);
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverElementId = useId();
  const menuName = `Earlier versions of ${fileText}`;
  useDismissal({
    isOpen,
    insideRefs:  [popoverRef, anchorRef],
    escapePhase: 'capture',
    onDismiss:   (reason) => {
      setIsOpen(false);
      if (reason === 'escape') triggerRef.current?.focus();
    },
  });
  const versions = useRelayRead(isOpen && trackerId !== null ? JSON.stringify(reference) : null, undefined, () => reader(trackerId ?? '').readVersions(reference));
  const items = versions.state === 'read' && versions.value.readingVerdict === 'readable'
    ? BoardDocumentModel.earlierItemsOf(versions.value.versions, TimeUtil.timestampSlicesOf(board))
    : [];
  const lineOf = (): string | null => {
    if (versions.state === 'reading') return 'Reading the versions…';
    if (versions.state === 'failed') return versions.sentence;
    if (versions.value.readingVerdict !== 'readable') return `Git could not read ${versions.value.path} on the main line.`;
    return items.length === 0 ? 'No earlier version' : null;
  };
  return (
    <span ref={anchorRef} className="board-document-versions">
      <Button
        label={versionDigits}
        accessibleName={menuName}
        compact
        emphasis="ghost"
        expanded={isOpen}
        controls={popoverElementId}
        buttonRef={triggerRef}
        onPress={() => setIsOpen((wasOpen) => !wasOpen)}
      />
      {isOpen
        ? (
          <div ref={popoverRef} id={popoverElementId} className="board-document-versions-popover" role="dialog" aria-label={menuName}>
            {lineOf() === null
              ? items.map((item) => (
                <button
                  key={item.commit}
                  type="button"
                  className="board-document-versions-item"
                  onClick={() => {
                    setIsOpen(false);
                    navigateTo(BoardDocumentModel.routeOf(target, { earlierCommit: item.commit }));
                  }}
                >
                  {item.label}
                </button>
              ))
              : <span className="board-document-note">{lineOf()}</span>}
          </div>
        )
        : null}
    </span>
  );
}

interface DocumentBodyProps {
  readonly document:     OpenedBoardDocument;
  readonly markdown:     string;
  readonly view:         DocumentViewMode;
  readonly readOnly:     boolean;
  readonly revision:     number;
  readonly changesShown: boolean;
  /** Each comment's chip after the text it quotes. */
  readonly chips:        readonly CommentChip[];
  readonly onOwnSave:    (markdown: string) => void;
}

/** Preview, Code or Split of the document, the comparison's signs drawn while the toggle is pressed. */
function DocumentBody({
  document, markdown, view, readOnly, revision, changesShown, chips, onOwnSave
}: DocumentBodyProps) {
  const [shownText, setShownText] = useState(markdown);
  const { comparison } = document;
  const changes = useMemo(() => (changesShown && comparison !== null ? comparison.changes : NO_CHANGES), [changesShown, comparison]);
  const blocks = useMemo(() => MarkdownBlocks.blocksOf(view === 'split' ? shownText : markdown), [view, shownText, markdown]);
  const signsByLine = useMemo(() => ChangedLineSignsModel.signsByLineOf(changes), [changes]);
  const markersByLine = useMemo(() => new Map(chips.map((chip): [number, EditorLineMarker] => [
    chip.line, { text: chip.text, title: chip.title, tone: chip.applied ? 'settled' : 'open' },
  ])), [chips]);
  const { reference } = document;
  const preview = (
    <article className="board-document-article" aria-label={document.fileText}>
      <DocumentBlocks blocks={blocks} parts={changePartsOf(changes)} chips={chips} />
    </article>
  );
  const editor = (
    <section className="board-document-code-view" aria-label="Markdown source">
      <MarkdownEditor
        label={`${document.fileText} markdown`}
        version={{ markdown, revision }}
        saveCommandOf={(editorText) => {
          if (readOnly || reference === null || editorText.text === editorText.baseMarkdown) return null;
          onOwnSave(editorText.text);
          return BoardDocumentModel.saveCommandOf(revision, reference, editorText.text);
        }}
        markerOf={(line) => markersByLine.get(line.number) ?? null}
        markerListLabel="Comments on the lines"
        gutter={{ signOf: (lineNumber) => signsByLine.get(lineNumber) ?? null }}
        idleSaveMilliseconds={DOCUMENT_SAVE_IDLE_MILLISECONDS}
        readOnly={readOnly}
        onTextChange={setShownText}
      />
    </section>
  );
  if (view === 'preview') return preview;
  if (view === 'code') return editor;
  return (
    <div className="board-document-split">
      {editor}
      <section className="board-document-split-preview" aria-label="Live preview">{preview}</section>
    </div>
  );
}

interface OpenedPageProps {
  readonly board:    BoardDocument;
  readonly target:   BoardDocumentRouteTarget;
  readonly document: OpenedBoardDocument;
  /** "Pipeline / Builder / Instructions", the origin named as the page's mode reads it. */
  readonly crumbs:   readonly BoardDocumentCrumb[];
  /** An earlier version's text and its version, which the page shows in place of the current one; `null` for the current one. */
  readonly earlier:  { readonly markdown: string; readonly contentHash: string } | null;
  /** The route's editor, with its breadcrumb, footer and the pipeline agent beside it; or the setup's step, which has its own. */
  readonly variant:  { readonly kind: 'route'; readonly followTranscript: TranscriptFollower } | SetupVariant;
}

/** The setup's constitution: no breadcrumb and no footer, "Drafting" before its first draft, and a selection handed to the setup's agent. */
interface SetupVariant {
  readonly kind:             'setup';
  /** The agent writes the first draft and the draft holds no constitution yet. */
  readonly drafting:         boolean;
  readonly onSelectText:     (selection: DocumentSelection) => void;
  /** Follows the setup agent's transcript, which holds the comments sent on the constitution. */
  readonly followTranscript: TranscriptFollower;
}

const STATE_CHIP_WORDS = { waiting: 'waiting', answering: 'answering', applied: 'applied' } as const;

function chipsOf(comments: readonly CommentItem[], markdown: string): CommentChip[] {
  return comments.flatMap((item) => {
    const line = DocumentAgentPanelModel.lineOfQuote(markdown, item.comment);
    if (line === null) return [];
    return [{
      key: item.key, line, text: `C${String(item.number)} · ${STATE_CHIP_WORDS[item.state]}`, applied: item.state === 'applied', title: item.comment.text,
    }];
  });
}

/** The text selected in the document, on the line its first character stands on, else where its first line is found. */
function selectionIn(main: HTMLElement, markdown: string): DocumentSelection | null {
  const selected = window.getSelection();
  const text = selected?.toString() ?? '';
  if (selected === null || text.trim() === '' || selected.anchorNode === null || !main.contains(selected.anchorNode)) return null;
  const anchor = selected.anchorNode instanceof Element ? selected.anchorNode : selected.anchorNode.parentElement;
  const sourceLine = Number(anchor?.closest('[data-source-line]')?.getAttribute('data-source-line') ?? Number.NaN);
  const found = DocumentAgentPanelModel.selectionOf(markdown, text);
  if (found === null) return null;
  return Number.isInteger(sourceLine) && sourceLine > 0 ? { line: sourceLine, quote: found.quote } : found;
}

function OpenedPage({
  board, target, document, crumbs, earlier, variant
}: OpenedPageProps) {
  const navigateTo = useBoardNavigation();
  const painted = useContext(PaintedBoardDocumentContext);
  const [view, setView] = useState<DocumentViewMode>(painted.view ?? 'preview');
  const [changesShown, setChangesShown] = useState(true);
  const [selection, setSelection] = useState<DocumentSelection | null>(null);
  // Kept in a ref: the editor asks for its save command while it renders, where no state of this page may change.
  const ownSavedText = useRef<string | null>(null);
  const [panelComments, setPanelComments] = useState<readonly CommentItem[]>([]);
  const setupAgentJobId = variant.kind === 'setup' ? board.pipeline.setup?.record.agentJobId ?? null : null;
  const { entries: setupEntries } = useTranscript(setupAgentJobId, variant.followTranscript);
  const comments = variant.kind === 'setup' ? DocumentAgentPanelModel.commentsOf(setupEntries) : panelComments;
  const mainRef = useRef<HTMLElement | null>(null);
  const drafting = variant.kind === 'setup' && variant.drafting;
  const commands = useControlCommandSequence();
  const readOnly = earlier !== null || !document.canChange || drafting;
  const markdown = earlier?.markdown ?? document.markdown;
  const showLine = (line: number): void => {
    mainRef.current?.querySelector(`[data-source-line="${String(line)}"]`)?.scrollIntoView({ block: 'center' });
  };
  const takeSelection = (): void => {
    if (readOnly || mainRef.current === null) return;
    const taken = selectionIn(mainRef.current, markdown);
    if (taken === null) return;
    if (variant.kind === 'setup') variant.onSelectText(taken);
    else setSelection(taken);
  };
  const { document: opened } = target;
  const sendEditThen = (edit: 'copy' | 'back', then: BoardRoute): void => {
    const agentStep = opened.kind === 'instructions-copy' || opened.kind === 'forge-default' ? opened.agentStep : null;
    if (agentStep === null) return;
    const kind = edit === 'copy' ? 'copy-instructions' : 'return-instructions-to-default';
    void commands.sendCommands([BoardDocumentModel.editCommandOf(draftRevisionOf(board), { kind, agentStep })]).then((applied) => {
      if (applied) navigateTo(then);
    });
  };
  const copyRoute = opened.kind === 'forge-default' ? BoardDocumentModel.routeOf(target, { document: { kind: 'instructions-copy', agentStep: opened.agentStep } }) : null;
  const stateText = (() => {
    if (drafting) return 'Drafting';
    if (readOnly) return 'Read only';
    return document.savedInDraft ? 'Draft saved' : null;
  })();
  const comparison = earlier === null ? document.comparison : null;
  return (
    <div className="board-document-page" data-view={view} data-read-only={readOnly ? '' : undefined}>
      <header className="board-document-head">
        {variant.kind === 'route' ? <Breadcrumb crumbs={crumbs} /> : null}
        <span className={document.fileIsPath ? 'board-document-mono board-document-file-name' : 'board-document-file-name'}>{document.fileText}</span>
        {document.tag === null ? null : <Tag tone="neutral" text={document.tag} />}
        {document.versionDigits === null || drafting
          ? null
          : (document.reference === null || earlier !== null
            ? <span className="board-document-mono board-document-note">{earlier === null ? document.versionDigits : BoardDocumentModel.digitsOf(earlier.contentHash)}</span>
            : (
              <EarlierVersionsMenu
                reference={document.reference}
                fileText={document.fileText}
                versionDigits={document.versionDigits}
                target={target}
                board={board}
              />
            ))}
        {stateText === null ? null : <span className="board-document-note">{stateText}</span>}
        {comparison === null
          ? null
          : (
            <button type="button" className="board-document-changes-toggle" aria-pressed={changesShown} onClick={() => setChangesShown(!changesShown)}>
              {'Changes since '}
              <span className="board-document-mono">{comparison.sinceDigits}</span>
            </button>
          )}
        <span className="board-document-head-gap" />
        <SegmentedControl
          accessibleName="View"
          options={drafting ? VIEW_OPTIONS.map((option) => ({ ...option, disabled: true })) : VIEW_OPTIONS}
          selected={view}
          onSelect={setView}
          size="standard"
        />
      </header>
      {earlier === null
        ? null
        : (
          <p className="board-document-earlier-strip" role="status">
            <span>{BoardDocumentModel.earlierStripOf(earlier.contentHash, document.fileText)}</span>
            <Button label="Back to the current version" compact emphasis="ghost" onPress={() => navigateTo(BoardDocumentModel.routeOf(target, {}))} />
          </p>
        )}
      <div className="board-document-body">
        <main className="board-document-main" aria-label={document.fileText} ref={mainRef} onMouseUp={takeSelection}>
          {earlier === null && document.defaultChanged
            ? (
              <p className="board-document-changes-notice" role="status">
                <span>Forge&apos;s default changed since you copied it.</span>
                {opened.kind === 'instructions-copy'
                  ? (
                    <>
                      <Button
                        label="See what changed"
                        compact
                        emphasis="ghost"
                        onPress={() => navigateTo(BoardDocumentModel.routeOf(target, { document: defaultOfCopy(opened.agentStep), comparesTheDefaults: true }))}
                      />
                      <Button label="Back to forge's default" compact emphasis="ghost" onPress={() => sendEditThen('back', BoardDocumentModel.originRouteOf(target))} />
                    </>
                  )
                  : null}
              </p>
            )
            : null}
          {comparison !== null && changesShown ? <p className="board-document-changes-notice" role="status">{BoardDocumentModel.comparisonNoticeOf(comparison.changes)}</p> : null}
          {commands.refusal === null ? null : <p className="board-refusal" role="status">{commands.refusal}</p>}
          {drafting
            ? <p className="board-document-note" role="status">Writing the first draft</p>
            : (
              <DocumentBody
                key={`${view}:${earlier?.contentHash ?? 'current'}`}
                document={document}
                markdown={markdown}
                view={view}
                readOnly={readOnly}
                revision={draftRevisionOf(board)}
                changesShown={changesShown}
                chips={readOnly ? [] : chipsOf(comments, markdown)}
                onOwnSave={(text) => {
                  ownSavedText.current = text;
                }}
              />
            )}
        </main>
        {readOnly || variant.kind === 'setup' || document.reference === null
          ? null
          : (
            <DocumentAgentPanel
              board={board}
              reference={document.reference}
              markdown={markdown}
              versionDigits={document.versionDigits}
              textIsOwnSave={(text) => text === ownSavedText.current}
              followTranscript={variant.followTranscript}
              selection={selection}
              onClearSelection={() => setSelection(null)}
              onShowLine={showLine}
              onComments={setPanelComments}
            />
          )}
      </div>
      {variant.kind === 'setup' ? null : (
        <footer className="board-document-foot">
          {comparison === null || copyRoute === null ? null : <Button label="Back to your copy" emphasis="ghost" onPress={() => navigateTo(copyRoute)} />}
          {comparison === null && (opened.kind === 'forge-default' || readOnly)
            ? <Button label="Back" emphasis="ghost" onPress={() => navigateTo(BoardDocumentModel.originRouteOf(target))} />
            : null}
          <span className="board-document-head-gap" />
          {opened.kind === 'forge-default' && comparison === null && target.mode === 'edit' && copyRoute !== null
            ? <Button label="Copy and change" emphasis="primary" disabled={!commands.canSend} onPress={() => sendEditThen('copy', copyRoute)} />
            : null}
          {readOnly ? null : <Button label="Done" onPress={() => navigateTo(BoardDocumentModel.originRouteOf(target))} />}
        </footer>
      )}
    </div>
  );
}

interface BoardDocumentOfTargetProps {
  readonly board:   BoardDocument;
  readonly target:  BoardDocumentRouteTarget;
  readonly variant: OpenedPageProps['variant'];
}

function BoardDocumentOfTarget({ board, target, variant }: BoardDocumentOfTargetProps) {
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(BoardDocumentReaderContext);
  const painted = useContext(PaintedBoardDocumentContext);
  const client = useMemo(() => (trackerId === null ? null : reader(trackerId)), [reader, trackerId]);
  const artifactsKey = client === null ? null : `${String(draftRevisionOf(board))}:${board.pipeline.record.appliedVersion.readingVerdict}`;
  const artifacts = useRelayRead(artifactsKey, painted.artifacts, () => client?.readArtifacts() ?? Promise.resolve({ verdict: 'unreadable' as const }));
  const { appliedVersion } = board.pipeline.record;
  const definition = appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.definition : null;
  const readArtifacts = artifacts.state === 'read' && artifacts.value.readingVerdict === 'readable' ? artifacts.value.artifacts : null;
  const opened = readArtifacts === null ? null : BoardDocumentModel.openedDocumentOf(readArtifacts, target, definition);
  const crumbs = BoardDocumentModel.crumbsOf(target, readArtifacts, definition);
  const shownVariant = variant.kind === 'setup' ? { ...variant, drafting: variant.drafting && readArtifacts?.constitution.inDraft === null } : variant;
  const reference = opened?.verdict === 'opened' ? opened.document.reference : null;
  const earlierKey = target.earlierCommit === null || reference === null || client === null ? null : `${JSON.stringify(reference)}@${target.earlierCommit}`;
  const { earlierCommit } = target;
  const earlier = useRelayRead(earlierKey, earlierCommit === null ? undefined : painted.earlierText, () => (
    reference === null || client === null || earlierCommit === null ? Promise.resolve({ verdict: 'unreadable' as const }) : client.readVersion(reference, earlierCommit)
  ));
  if (artifacts.state === 'reading') return <EmptyState text="Reading the board artifacts." />;
  if (artifacts.state === 'failed') return <EmptyState text={artifacts.sentence} />;
  if (artifacts.value.readingVerdict === 'main-line-unreadable') return <EmptyState text={`Git could not read ${artifacts.value.path} on the main line.`} />;
  if (opened === null || opened.verdict === 'missing') return <p className="board-refusal" role="status">{opened?.sentence ?? READ_FAILURE_SENTENCE}</p>;
  if (target.earlierCommit !== null) {
    if (earlier.state === 'reading') return <EmptyState text="Reading the earlier version." />;
    if (earlier.state === 'failed') return <EmptyState text={earlier.sentence} />;
    if (earlier.value.readingVerdict !== 'readable') return <EmptyState text={`Git could not read ${earlier.value.path} on the main line.`} />;
    return <OpenedPage board={board} target={target} document={opened.document} crumbs={crumbs} earlier={earlier.value.text} variant={shownVariant} />;
  }
  return <OpenedPage board={board} target={target} document={opened.document} crumbs={crumbs} earlier={null} variant={shownVariant} />;
}

export interface BoardDocumentViewProps {
  readonly board:             BoardDocument;
  readonly route:             BoardRoute;
  /** Follows the pipeline agent's transcript; a painted screen follows none. */
  readonly followTranscript?: TranscriptFollower;
}

const FOLLOWS_NO_TRANSCRIPT: TranscriptFollower = () => ({ close: () => undefined });

/** The editor of the board document the route names, or `null` for a route of a ticket's file. */
export function BoardDocumentView({ board, route, followTranscript = FOLLOWS_NO_TRANSCRIPT }: BoardDocumentViewProps) {
  const target = BoardDocumentRoute.editorTargetOf(route);
  if (target === null) return null;
  return <BoardDocumentOfTarget key={route.item ?? ''} board={board} target={target} variant={{ kind: 'route', followTranscript }} />;
}

const SETUP_CONSTITUTION_TARGET: BoardDocumentRouteTarget = {
  document: { kind: 'constitution' }, mode: 'edit', origin: { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null,
};

export interface SetupConstitutionEditorProps {
  readonly board:            BoardDocument;
  /** The setup's agent writes the first draft: before the draft holds one, the editor says so and takes no edit. */
  readonly agentWrites:      boolean;
  /** A selection in the constitution, handed to the setup's agent as what a message is about. */
  readonly onSelectText:     (selection: DocumentSelection) => void;
  /** Follows the setup agent's transcript, from which each comment's chip and state are read. */
  readonly followTranscript: TranscriptFollower;
}

/**
 * The setup's draft of `forge/constitution.md` in the editor, with no sources and no readers; the setup's agent stands beside it, and each
 * comment sent to it shows its chip and state.
 */
export function SetupConstitutionEditor({
  board, agentWrites, onSelectText, followTranscript
}: SetupConstitutionEditorProps) {
  const variant: SetupVariant = {
    kind: 'setup', drafting: agentWrites, onSelectText, followTranscript
  };
  return <BoardDocumentOfTarget board={board} target={SETUP_CONSTITUTION_TARGET} variant={variant} />;
}
