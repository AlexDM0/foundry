/**
 * A board document in the editor, at `documents/board/<mode>/<from>/<document>`: the constitution, a step's copy of its instructions or a
 * hook's own, which change only in edit mode and only through the draft, and forge's default, which is read only, with what changed since
 * the copy was made. Each save sends the whole text as one edit of the draft. An earlier version opens read only under its strip.
 */
import {
  createContext,
  useContext,
  useEffect,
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
  Text,
  useDismissal,
  type SegmentOption
} from '../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardRoute }                                                             from '../../../shared/BoardRouter.ts';
import { BoardArtifactsClient }                                                        from '../../api/BoardArtifactsClient.ts';
import type { PipelineRecordRead }                                                     from '../../api/PipelineRecordClient.ts';
import { MarkdownEditor }                                                              from '../../markdown-editor/MarkdownEditor.tsx';
import { useControlCommandSequence }                                                   from '../../shared/commands/ControlCommandSender.ts';
import { BoardDocumentRoute, type BoardDocumentRouteTarget, type BoardDocumentTarget } from '../../shared/routing/BoardDocumentRoute.ts';
import { BoardTrackerContext, useBoardHrefOf, useBoardNavigation }                     from '../../shared/routing/BoardRouteLinks.ts';
import type { LineChange }                                                             from '../../utils/LineChangesUtil.ts';
import { TimeUtil }                                                                    from '../../utils/TimeUtil.ts';
import { BoardDocumentModel, type OpenedBoardDocument }                                from './BoardDocumentModel.ts';
import { ChangedLineSignsModel }                                                       from './ChangedLineSignsModel.ts';
import type { DocumentViewMode }                                                       from './DocumentAgentStripModel.ts';
import { DocumentBlocks }                                                              from './DocumentBlocks.tsx';
import { changePartsOf }                                                               from './DocumentChangeMarks.tsx';
import { DOCUMENT_SAVE_IDLE_MILLISECONDS }                                             from './DocumentCodeEditor.tsx';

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

const READ_FAILURE_SENTENCE = 'Gaia cannot read the board artifacts. Reload the page to read them again.';

type Reading<Value> = { readonly state: 'reading' } | { readonly state: 'read'; readonly value: Value } | { readonly state: 'failed'; readonly sentence: string };

function readingOf<Value>(read: PipelineRecordRead<Value>): Reading<Value> {
  if (read.verdict === 'read') return { state: 'read', value: read.reading };
  return { state: 'failed', sentence: read.verdict === 'refused' ? read.refusal : READ_FAILURE_SENTENCE };
}

/** One read of the relay, again whenever `key` changes, which names what is read; `null` reads nothing, a painted value is read already. */
function useRelayRead<Value>(key: string | null, painted: Value | undefined, read: () => Promise<PipelineRecordRead<Value>>): Reading<Value> {
  const [keyed, setKeyed] = useState<{ readonly key: string; readonly reading: Reading<Value> } | null>(null);
  const latestRead = useRef(read);
  useEffect(() => {
    latestRead.current = read;
  });
  useEffect(() => {
    if (key === null || painted !== undefined) return undefined;
    let isMounted = true;
    void latestRead.current().then((answer) => {
      if (isMounted) setKeyed({ key, reading: readingOf(answer) });
    });
    return () => {
      isMounted = false;
    };
  }, [key, painted]);
  if (painted !== undefined) return { state: 'read', value: painted };
  return keyed === null ? { state: 'reading' } : keyed.reading;
}

function defaultOfCopy(agentStep: BoardAgentStepKeyDocument): BoardDocumentTarget {
  return { kind: 'forge-default', agentStep };
}

function draftRevisionOf(board: BoardDocument): number {
  const { draft } = board.pipeline.record;
  return draft.readingVerdict === 'readable' ? draft.draft.revision : 0;
}

function Breadcrumb({ target, hookNameOf }: { readonly target: BoardDocumentRouteTarget; readonly hookNameOf: (hookId: string) => string }) {
  const hrefOf = useBoardHrefOf();
  const crumbs = BoardDocumentModel.crumbsOf(target, hookNameOf);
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
}

/** Preview, Code or Split of the document, the comparison's signs drawn while the toggle is pressed. */
function DocumentBody({
  document, markdown, view, readOnly, revision, changesShown
}: DocumentBodyProps) {
  const [shownText, setShownText] = useState(markdown);
  const { comparison } = document;
  const changes = useMemo(() => (changesShown && comparison !== null ? comparison.changes : NO_CHANGES), [changesShown, comparison]);
  const blocks = useMemo(() => MarkdownBlocks.blocksOf(view === 'split' ? shownText : markdown), [view, shownText, markdown]);
  const signsByLine = useMemo(() => ChangedLineSignsModel.signsByLineOf(changes), [changes]);
  const { reference } = document;
  const preview = (
    <article className="board-document-article" aria-label={document.fileText}>
      <DocumentBlocks blocks={blocks} parts={changePartsOf(changes)} />
    </article>
  );
  const editor = (
    <section className="board-document-code-view" aria-label="Markdown source">
      <MarkdownEditor
        label={`${document.fileText} markdown`}
        version={{ markdown, revision }}
        saveCommandOf={(editorText) => (
          readOnly || reference === null || editorText.text === editorText.baseMarkdown ? null : BoardDocumentModel.saveCommandOf(revision, reference, editorText.text)
        )}
        markerOf={() => null}
        markerListLabel="Changed lines"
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
  readonly board:      BoardDocument;
  readonly target:     BoardDocumentRouteTarget;
  readonly document:   OpenedBoardDocument;
  /** A hook's name as the page's mode reads it, for the breadcrumb. */
  readonly hookNameOf: (hookId: string) => string;
  /** An earlier version's text and its version, which the page shows in place of the current one; `null` for the current one. */
  readonly earlier:    { readonly markdown: string; readonly contentHash: string } | null;
}

function OpenedPage({
  board, target, document, hookNameOf, earlier
}: OpenedPageProps) {
  const navigateTo = useBoardNavigation();
  const painted = useContext(PaintedBoardDocumentContext);
  const [view, setView] = useState<DocumentViewMode>(painted.view ?? 'preview');
  const [changesShown, setChangesShown] = useState(true);
  const commands = useControlCommandSequence();
  const readOnly = earlier !== null || !document.canChange;
  const markdown = earlier?.markdown ?? document.markdown;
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
    if (readOnly) return 'Read only';
    return document.savedInDraft ? 'Draft saved' : null;
  })();
  const comparison = earlier === null ? document.comparison : null;
  return (
    <div className="board-document-page" data-view={view} data-read-only={readOnly ? '' : undefined}>
      <header className="board-document-head">
        <Breadcrumb target={target} hookNameOf={hookNameOf} />
        <span className={document.fileIsPath ? 'board-document-mono board-document-file-name' : 'board-document-file-name'}>{document.fileText}</span>
        {document.tag === null ? null : <Tag tone="neutral" text={document.tag} />}
        {document.versionDigits === null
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
        <SegmentedControl accessibleName="View" options={VIEW_OPTIONS} selected={view} onSelect={setView} size="standard" />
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
        <main className="board-document-main" aria-label={document.fileText}>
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
          <DocumentBody
            key={`${view}:${earlier?.contentHash ?? 'current'}`}
            document={document}
            markdown={markdown}
            view={view}
            readOnly={readOnly}
            revision={draftRevisionOf(board)}
            changesShown={changesShown}
          />
        </main>
        {readOnly
          ? null
          : (
            <aside className="board-document-agent-aside" aria-label="Pipeline agent">
              <div className="board-document-agent-aside-head">
                <Text typeRole="title" element="h2">Pipeline agent</Text>
                <Text typeRole="small" muted>Not started</Text>
              </div>
              <Text muted>What the pipeline agent writes here joins the draft, as your saves do.</Text>
            </aside>
          )}
      </div>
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
    </div>
  );
}

function BoardDocumentOfRoute({ board, target }: { readonly board: BoardDocument; readonly target: BoardDocumentRouteTarget }) {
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
  const hookNameOf = (hookId: string): string => BoardDocumentModel.hookNameOf(hookId, readArtifacts, target.mode, definition);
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
    return <OpenedPage board={board} target={target} document={opened.document} hookNameOf={hookNameOf} earlier={earlier.value.text} />;
  }
  return <OpenedPage board={board} target={target} document={opened.document} hookNameOf={hookNameOf} earlier={null} />;
}

/** The editor of the board document the route names, or `null` for a route of a ticket's file. */
export function BoardDocumentView({ board, route }: { readonly board: BoardDocument; readonly route: BoardRoute }) {
  const target = BoardDocumentRoute.editorTargetOf(route);
  if (target === null) return null;
  return <BoardDocumentOfRoute key={route.item ?? ''} board={board} target={target} />;
}
