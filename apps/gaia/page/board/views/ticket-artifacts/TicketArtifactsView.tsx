/**
 * A ticket's artifacts on a page of their own at `artifacts/ticket/<id>`: the alerts over the list, then each file by phase with what it
 * delivered, its sign-off and the action that opens it; and one file at `.../file/<name>[/version/<version>]`, read only. Markdown is drawn
 * from its text in a sandboxed frame, HTML runs in the artifact frame, any other file shows as its text. A painted screen runs no read.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import { createMarkdownRenderer }                                         from '../../../../src/lib/markdown-render/MarkdownRenderer.ts';
import type { BoardDocument }                                             from '../../../@types/board/BoardDocument.ts';
import type { BoardPipelineRecordDefinitionDocument }                     from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument }                                       from '../../../@types/board/BoardTicketDocuments.ts';
import type { GaiaArtifactStoragesDocument, GaiaTicketArtifactsDocument } from '../../../@types/board/TicketArtifactsDocuments.ts';
import {
  Button,
  StatePill,
  Tag,
  Text
} from '../../../lib/design-system/DesignSystemInterface.ts';
import { BoardRouter, type ArtifactFileRoute }                   from '../../../shared/BoardRouter.ts';
import type { BoardTabViewProps }                                from '../../@types/BoardTabViewProps.ts';
import { TicketArtifactsClient, type TicketArtifactsRead }       from '../../api/TicketArtifactsClient.ts';
import { SandboxedHtmlFrame }                                    from '../../sandboxed-html/SandboxedHtmlFrame.tsx';
import { useBoardClock }                                         from '../../shared/BoardClock.ts';
import { useMachinePathTextOf }                                  from '../../shared/HomeFolder.ts';
import { BoardTrackerContext, useBoardHomeHref, useBoardHrefOf } from '../../shared/routing/BoardRouteLinks.ts';
import { DetailRoute }                                           from '../../shared/routing/DetailRoute.ts';
import { DisplayStateWordingUtil }                               from '../../utils/DisplayStateWordingUtil.ts';
import { StateToneUtil }                                         from '../../utils/StateToneUtil.ts';
import { TimeUtil }                                              from '../../utils/TimeUtil.ts';
import { ArtifactFrame }                                         from './ArtifactFrame.tsx';
import {
  TicketArtifactsModel,
  type ArtifactGroupModel,
  type ArtifactRowModel,
  type ArtifactsAlertModel,
  type ArtifactStampSurroundings,
  type OpenedArtifactModel
} from './TicketArtifactsModel.ts';

/** Reads a tracker's ticket artifacts; a DOM spec hands its own relay. */
export type TicketArtifactsReader = (trackerId: string) => TicketArtifactsClient;

export const TicketArtifactsReaderContext = createContext<TicketArtifactsReader>((trackerId) => TicketArtifactsClient.create(trackerId));

/** What a painted screen shows as read, since a server render runs no read: the list, an opened file's text and the storages. */
export interface PaintedTicketArtifacts {
  readonly artifacts?:     GaiaTicketArtifactsDocument;
  readonly fileText?:      string;
  readonly storages?:      GaiaArtifactStoragesDocument;
  /** The ticket's folder shown under its alert, as after "Show the ticket's folder". */
  readonly folderIsShown?: boolean;
}

export const PaintedTicketArtifactsContext = createContext<PaintedTicketArtifacts>({});

type Reading<Read> = { readonly state: 'reading' } | { readonly state: 'read'; readonly reading: Read } | { readonly state: 'failed'; readonly sentence: string };

const READ_FAILURE_SENTENCES = {
  'unreadable':  'Gaia cannot read this ticket\'s artifacts. Reload the page to read them again.',
  'unreachable': 'Gaia could not be reached. Reload the page once it answers.',
  'no-session':  'This window\'s session ended. Reload the page to open a new one.',
} as const;

function readingOf<Read>(read: TicketArtifactsRead<Read>): Reading<Read> {
  if (read.verdict === 'read') return { state: 'read', reading: read.reading };
  return { state: 'failed', sentence: read.verdict === 'refused' ? read.refusal : READ_FAILURE_SENTENCES[read.verdict] };
}

/** One read through the relay, again whenever `key` changes; a painted reading is shown as read and nothing is asked. */
function useArtifactsRead<Read>(key: string | null, painted: Read | undefined, read: (client: TicketArtifactsClient) => Promise<TicketArtifactsRead<Read>>): Reading<Read> {
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(TicketArtifactsReaderContext);
  const [keyed, setKeyed] = useState<{ readonly key: string; readonly reading: Reading<Read> } | null>(null);
  useEffect(() => {
    if (key === null || trackerId === null || painted !== undefined) return undefined;
    let isMounted = true;
    void read(reader(trackerId)).then((answer) => {
      if (isMounted) setKeyed({ key, reading: readingOf(answer) });
    });
    return () => {
      isMounted = false;
    };
  }, [key, trackerId, reader, painted, read]);
  if (painted !== undefined) return { state: 'read', reading: painted };
  return keyed !== null && keyed.key === key ? keyed.reading : { state: 'reading' };
}

function appliedDefinitionOf(board: BoardDocument): BoardPipelineRecordDefinitionDocument | null {
  const { appliedVersion } = board.pipeline.record;
  return appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.definition : null;
}

function Breadcrumb({
  project, ticketId, ticket, fileName
}: { readonly project: string; readonly ticketId: string; readonly ticket: BoardTicketDocument | null; readonly fileName: string | null }) {
  const hrefOf = useBoardHrefOf();
  const homeHref = useBoardHomeHref();
  return (
    <nav className="board-artifacts-breadcrumb" aria-label="Breadcrumb">
      <a className="board-artifacts-link" href={homeHref}>{project}</a>
      <span aria-hidden="true">/</span>
      <a className="board-artifacts-link" href={hrefOf({ tab: 'tickets', item: null })}>Tickets</a>
      <span aria-hidden="true">/</span>
      <a className="board-artifacts-link" href={hrefOf({ tab: 'tickets', item: DetailRoute.itemTextOf({ form: 'ticket', ticketId }) })}>
        <span className="board-artifacts-mono">{`#${ticketId}`}</span>
        {ticket === null ? null : ` ${ticket.title}`}
      </a>
      {fileName === null
        ? null
        : (
          <>
            <span aria-hidden="true">/</span>
            <a className="board-artifacts-link" href={hrefOf(BoardRouter.artifactsRouteOf(ticketId))}>Artifacts</a>
            <span aria-hidden="true">/</span>
            <span className="board-artifacts-mono" aria-current="page">{fileName}</span>
          </>
        )}
    </nav>
  );
}

function TicketHead({ board, ticket, ticketId }: { readonly board: BoardDocument; readonly ticket: BoardTicketDocument | null; readonly ticketId: string }) {
  if (ticket === null) return <Text typeRole="display" element="h2">{`#${ticketId}`}</Text>;
  const displayState = board.page.facts.tickets.find((facts) => facts.ticketId === ticket.id)?.displayState ?? ticket.status;
  const stateLabel = DisplayStateWordingUtil.ticketStateLabelOf(displayState, ticket.facts.reviewRound ?? board.limits.firstRepeatReviewRound, ticket);
  return (
    <div className="board-artifacts-head">
      <Text typeRole="display" element="h2">{`#${ticket.id} · ${ticket.title}`}</Text>
      <StatePill label={stateLabel} {...StateToneUtil.pillLookOf(displayState)} />
    </div>
  );
}

function FolderAction({ folder }: { readonly folder: string }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const [isShown, setIsShown] = useState(painted.folderIsShown ?? false);
  const shownPath = useMachinePathTextOf()(folder);
  return (
    <div className="board-artifacts-alert-action">
      <Button label="Show the ticket's folder" expanded={isShown} onPress={() => setIsShown(!isShown)} />
      {isShown ? <span className="board-artifacts-mono board-artifacts-folder">{shownPath}</span> : null}
    </div>
  );
}

function ArtifactsAlert({ alert, folder }: { readonly alert: ArtifactsAlertModel; readonly folder: string | null }) {
  return (
    <div className="board-artifacts-alert" role="alert">
      <p className="board-artifacts-alert-title">
        {alert.fileName === null ? null : <><span className="board-artifacts-mono">{alert.fileName}</span>{' '}</>}
        {alert.title}
      </p>
      <p className="board-artifacts-alert-body">{alert.body}</p>
      {alert.offersFolder && folder !== null ? <FolderAction folder={folder} /> : null}
    </div>
  );
}

function DeliveredCellView({ row }: { readonly row: ArtifactRowModel }) {
  const [earlierAreShown, setEarlierAreShown] = useState(false);
  const hrefOf = useBoardHrefOf();
  const { delivered } = row;
  return (
    <>
      {delivered.kind === 'words'
        ? <span>{delivered.text}</span>
        : <span>{delivered.lead}<span className="board-artifacts-mono">{delivered.versionDigits}</span>{delivered.trail}</span>}
      {row.earlierVersionsText === null
        ? null
        : (
          <span className="board-artifacts-earlier">
            <Button label={row.earlierVersionsText} emphasis="ghost" compact expanded={earlierAreShown} onPress={() => setEarlierAreShown(!earlierAreShown)} />
            {earlierAreShown
              ? (
                <ul className="board-artifacts-earlier-list" aria-label={`Earlier versions of ${row.fileName}`}>
                  {row.earlierVersions.map((version) => (
                    <li key={version.versionDigits}>
                      <a className="board-artifacts-link" href={hrefOf(version.route)}>
                        <span className="board-artifacts-mono">{version.versionDigits}</span>
                        {` · ${version.text}`}
                      </a>
                    </li>
                  ))}
                </ul>
              )
              : null}
          </span>
        )}
    </>
  );
}

function SignOffCellView({ row }: { readonly row: ArtifactRowModel }) {
  const { signOff } = row;
  switch (signOff.kind) {
    case 'signed-off':
      return <span>Signed off by you at <span className="board-artifacts-mono">{signOff.versionDigits}</span>{signOff.trail}</span>;
    case 'also-available':
      return <span>Also available</span>;
    case 'damaged':
      return <Tag tone="error" text="Damaged" />;
    default:
      return null;
  }
}

function ArtifactRow({ row }: { readonly row: ArtifactRowModel }) {
  const hrefOf = useBoardHrefOf();
  return (
    <tr className="board-artifacts-row" data-muted={row.isMuted ? '' : undefined}>
      <th scope="row" className="board-artifacts-file"><span className="board-artifacts-mono">{row.fileName}</span></th>
      <td className="board-artifacts-delivered"><DeliveredCellView row={row} /></td>
      <td className="board-artifacts-sign-off"><SignOffCellView row={row} /></td>
      <td className="board-artifacts-action">
        {row.open === null ? null : <Button label={row.open.label} accessibleName={row.open.accessibleName} emphasis="ghost" compact href={hrefOf(row.open.route)} />}
      </td>
    </tr>
  );
}

function ArtifactsTable({ groups }: { readonly groups: readonly ArtifactGroupModel[] }) {
  return (
    <table className="board-artifacts-table" aria-label="Artifacts">
      <thead>
        <tr>
          <th scope="col">File</th>
          <th scope="col">Delivered</th>
          <th scope="col">Sign-off</th>
          <th scope="col"><span className="board-artifacts-hidden-label">Action</span></th>
        </tr>
      </thead>
      {groups.map((group) => (
        <tbody key={group.group} className="board-artifacts-group" data-group={group.group}>
          <tr>
            <th scope="colgroup" colSpan={4} className="board-artifacts-group-title">{group.title}</th>
          </tr>
          {group.rows.map((row) => <ArtifactRow key={row.fileName} row={row} />)}
        </tbody>
      ))}
    </table>
  );
}

function storageNameOf(document: GaiaTicketArtifactsDocument, storages: Reading<GaiaArtifactStoragesDocument>): string {
  if (storages.state !== 'read') return document.storageAdapterId;
  return storages.reading.storages.find((storage) => storage.adapterId === document.storageAdapterId)?.adapterName ?? document.storageAdapterId;
}

function ArtifactsList({ document, definition, surroundings }: {
  readonly document:     GaiaTicketArtifactsDocument;
  readonly definition:   BoardPipelineRecordDefinitionDocument | null;
  readonly surroundings: ArtifactStampSurroundings;
}) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const storages = useArtifactsRead('storages', painted.storages, readStorages);
  const model = TicketArtifactsModel.listModelOf(document, definition, surroundings);
  return (
    <section className="board-artifacts-list" aria-label="Artifacts">
      {model.alerts.map((alert) => <ArtifactsAlert key={`${alert.fileName ?? ''}${alert.title}`} alert={alert} folder={document.folder} />)}
      <div className="board-artifacts-list-head">
        <Text typeRole="title" element="h3">Artifacts</Text>
        <Text typeRole="small" muted>{`Stored in: ${storageNameOf(document, storages)}`}</Text>
      </div>
      {model.groups.length === 0 ? null : <ArtifactsTable groups={model.groups} />}
    </section>
  );
}

const markdownRenderer = createMarkdownRenderer();

const textDecoder = new TextDecoder();

function OpenedFileContent({ opened, text }: { readonly opened: OpenedArtifactModel; readonly text: string }) {
  const html = useMemo(() => (opened.showing === 'markdown' ? markdownRenderer.renderMarkdown(text) : ''), [opened.showing, text]);
  if (opened.showing === 'markdown') return <SandboxedHtmlFrame title={opened.fileName} html={html} placement="artifact" />;
  if (opened.showing === 'html') return <ArtifactFrame title={opened.fileName} html={text} />;
  return <pre className="board-artifacts-text">{text}</pre>;
}

function OpenedFile({ ticketId, opened }: { readonly ticketId: string; readonly opened: OpenedArtifactModel }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const read = useMemo(
    () => (client: TicketArtifactsClient) => client.readFile(ticketId, opened.fileName, opened.version).then((answer) => (
      answer.verdict === 'read' ? { verdict: 'read' as const, reading: textDecoder.decode(answer.reading) } : answer
    )),
    [ticketId, opened.fileName, opened.version],
  );
  const fileText = useArtifactsRead(`${opened.fileName}@${opened.version ?? 'current'}`, painted.fileText, read);
  return (
    <section className="board-artifacts-opened" aria-label={opened.fileName}>
      <div className="board-artifacts-list-head">
        <Text typeRole="title" element="h3"><span className="board-artifacts-mono">{opened.fileName}</span></Text>
        <Text typeRole="small" muted>{opened.line}</Text>
      </div>
      {fileText.state === 'read' ? <OpenedFileContent opened={opened} text={fileText.reading} /> : null}
      {fileText.state === 'reading' ? <Text muted>Reading the file…</Text> : null}
      {fileText.state === 'failed' ? <p className="board-artifacts-note" role="status">{fileText.sentence}</p> : null}
    </section>
  );
}

const readStorages = (client: TicketArtifactsClient) => client.readStorages();

const NOT_LISTED_SENTENCE = 'This file is not among the ticket\'s artifacts at that version.';

function TicketArtifactsPage({ board, ticketId, file }: { readonly board: BoardDocument; readonly ticketId: string; readonly file: ArtifactFileRoute | null }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const clock = useBoardClock();
  const read = useMemo(() => (client: TicketArtifactsClient) => client.readArtifacts(ticketId), [ticketId]);
  const artifacts = useArtifactsRead(ticketId, painted.artifacts, read);
  const ticket = board.page.tickets.find((candidate) => candidate.id === ticketId) ?? null;
  const definition = appliedDefinitionOf(board);
  const surroundings: ArtifactStampSurroundings = { now: clock.now(), slices: TimeUtil.timestampSlicesOf(board) };
  const opened = file === null || artifacts.state !== 'read'
    ? null
    : TicketArtifactsModel.openedArtifactOf(artifacts.reading, file.fileName, file.version, definition, surroundings);
  return (
    <div className="board-artifacts-page">
      <header className="board-artifacts-page-head">
        <Breadcrumb project={board.project} ticketId={ticketId} ticket={ticket} fileName={file?.fileName ?? null} />
        <TicketHead board={board} ticket={ticket} ticketId={ticketId} />
      </header>
      {artifacts.state === 'reading' ? <Text muted>Reading the artifacts…</Text> : null}
      {artifacts.state === 'failed' ? <p className="board-artifacts-note" role="status">{artifacts.sentence}</p> : null}
      {artifacts.state === 'read' && file === null ? <ArtifactsList document={artifacts.reading} definition={definition} surroundings={surroundings} /> : null}
      {artifacts.state === 'read' && file !== null && opened === null ? <p className="board-artifacts-note" role="status">{NOT_LISTED_SENTENCE}</p> : null}
      {opened === null ? null : <OpenedFile key={`${opened.fileName}@${opened.version ?? ''}`} ticketId={ticketId} opened={opened} />}
    </div>
  );
}

const NO_TICKET_SENTENCE = 'This address names no ticket\'s artifacts.';

export function TicketArtifactsView({ board, route }: BoardTabViewProps) {
  const target = BoardRouter.artifactsOfRoute(route);
  if (target === null) return <p className="board-artifacts-note" role="status">{NO_TICKET_SENTENCE}</p>;
  return <TicketArtifactsPage key={target.ticketId} board={board} ticketId={target.ticketId} file={target.file} />;
}
