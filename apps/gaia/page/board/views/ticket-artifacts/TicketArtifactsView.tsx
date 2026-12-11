/**
 * A ticket's artifacts at `artifacts/ticket/<id>`, headed by where the ticket stands: the alerts over the list, a waiting hook's moves among
 * them, then each file by phase; and one file at `.../file/<name>[/version/<version>]`, read only: markdown in a sandboxed frame, HTML in the
 * artifact frame, any other file as text. Names are the ticket's own pipeline's; a painted screen runs no read.
 */
import {
  useContext,
  useMemo,
  useState,
  type ReactNode
} from 'react';

import { createMarkdownRenderer }                                                                 from '../../../../src/lib/markdown-render/MarkdownRenderer.ts';
import { PAGE_CONTRACT_VERSIONS }                                                                 from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                                                              from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                                                     from '../../../@types/board/BoardDocument.ts';
import type { BoardTicketApprovalDocument, BoardTicketCodeApprovalDocument, BoardTicketDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import type { GaiaArtifactStoragesDocument, GaiaTicketArtifactsDocument }                         from '../../../@types/board/TicketArtifactsDocuments.ts';
import {
  Button,
  Icon,
  StatePill,
  Tag,
  Text
} from '../../../lib/design-system/DesignSystemInterface.ts';
import { BoardRouter, type ArtifactFileRoute }                            from '../../../shared/BoardRouter.ts';
import type { BoardTabViewProps }                                         from '../../@types/BoardTabViewProps.ts';
import type { TicketArtifactsClient, TicketFolderOpening }                from '../../api/TicketArtifactsClient.ts';
import { SandboxedHtmlFrame }                                             from '../../sandboxed-html/SandboxedHtmlFrame.tsx';
import { useBoardClock }                                                  from '../../shared/BoardClock.ts';
import { useMachinePathTextOf }                                           from '../../shared/HomeFolder.ts';
import { CommandButton }                                                  from '../../shared/commands/CommandButton.tsx';
import { BoardTrackerContext, useBoardHomeHref, useBoardHrefOf }          from '../../shared/routing/BoardRouteLinks.ts';
import { DetailRoute }                                                    from '../../shared/routing/DetailRoute.ts';
import { DisplayStateWordingUtil }                                        from '../../utils/DisplayStateWordingUtil.ts';
import type { HookWordPart }                                              from '../../utils/HookRunWordsUtil.ts';
import { StateToneUtil }                                                  from '../../utils/StateToneUtil.ts';
import { TimeUtil }                                                       from '../../utils/TimeUtil.ts';
import { ArtifactFrame }                                                  from './ArtifactFrame.tsx';
import { CodeApproval, CodeApprovalHeadLine }                             from './CodeApproval.tsx';
import { CodeApprovalModel, type CodeApprovalPageModel }                  from './CodeApprovalModel.ts';
import { HookWaitAlertModel, type HookWaitAlert, type HookWaitMoveModel } from './HookWaitAlertModel.ts';
import { ApprovalHeadLine, TicketApproval, useShownVersions }             from './TicketApproval.tsx';
import { TicketApprovalModel, type ApprovalPageModel }                    from './TicketApprovalModel.ts';
import {
  TicketArtifactsModel,
  type ArtifactGroupModel,
  type ArtifactRowModel,
  type ArtifactsAlertModel,
  type ArtifactStampSurroundings,
  type OpenedArtifactModel
} from './TicketArtifactsModel.ts';
import {
  PaintedTicketArtifactsContext,
  TicketArtifactsReaderContext,
  useArtifactsRead,
  type Reading
} from './TicketArtifactsReads.ts';
import type { TicketPlaceWords } from './utils/TicketPipelineUtil.ts';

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

const WAITING_ON_YOU = 'Waiting on you';

/** The step the ticket stands at over its phase, under the ticket's title and state. */
function PlaceLine({ place }: { readonly place: TicketPlaceWords }) {
  return (
    <div className="board-approval-head-line">
      <Text bold>{place.stepName}</Text>
      {place.phaseName === null ? null : <Tag tone="neutral" text={place.phaseName} />}
    </div>
  );
}

/** A ticket that waits on User at a hook reads the ask, over the hook and its phase, in place of its state. */
function TicketHead({
  board, ticket, ticketId, hookWait, approval, codeApproval, place
}: {
  readonly board:        BoardDocument;
  readonly ticket:       BoardTicketDocument | null;
  readonly ticketId:     string;
  readonly hookWait:     HookWaitAlert | null;
  readonly approval:     ApprovalPageModel | null;
  readonly codeApproval: CodeApprovalPageModel | null;
  /** `null` while the ticket's artifacts are being read. */
  readonly place:        TicketPlaceWords | null;
}) {
  if (ticket === null) return <Text typeRole="display" element="h2">{`#${ticketId}`}</Text>;
  if (codeApproval !== null) {
    return (
      <div className="board-artifacts-head-stack">
        <div className="board-artifacts-head">
          <Text typeRole="display" element="h2">{`#${ticket.id} · ${ticket.title}`}</Text>
          <span role="status"><StatePill label={codeApproval.tagText} tone={codeApproval.tagTone} width="fit" /></span>
        </div>
        <CodeApprovalHeadLine model={codeApproval} />
      </div>
    );
  }
  if (approval !== null) {
    return (
      <div className="board-artifacts-head-stack">
        <div className="board-artifacts-head">
          <Text typeRole="display" element="h2">{`#${ticket.id} · ${ticket.title}`}</Text>
          <span role="status"><StatePill label={approval.tagText} tone={approval.everyFileSigned ? 'success' : 'accent'} width="fit" /></span>
        </div>
        <ApprovalHeadLine model={approval} />
      </div>
    );
  }
  if (hookWait !== null) {
    return (
      <div className="board-artifacts-head-stack">
        <div className="board-artifacts-head">
          <Text typeRole="display" element="h2">{`#${ticket.id} · ${ticket.title}`}</Text>
          <span role="status"><StatePill label={WAITING_ON_YOU} tone="accent" width="fit" /></span>
        </div>
        {place === null ? <Text muted>{hookWait.headLine}</Text> : <PlaceLine place={place} />}
      </div>
    );
  }
  const displayState = board.page.facts.tickets.find((facts) => facts.ticketId === ticket.id)?.displayState ?? ticket.status;
  const stateLabel = DisplayStateWordingUtil.ticketStateLabelOf(displayState, ticket.facts.reviewRound ?? board.limits.firstRepeatReviewRound, ticket);
  return (
    <div className="board-artifacts-head-stack">
      <div className="board-artifacts-head">
        <Text typeRole="display" element="h2">{`#${ticket.id} · ${ticket.title}`}</Text>
        <StatePill label={stateLabel} {...StateToneUtil.pillLookOf(displayState)} />
      </div>
      {place === null ? null : <PlaceLine place={place} />}
    </div>
  );
}

const FOLDER_NOT_OPENED_SENTENCES: Readonly<Record<Exclude<TicketFolderOpening, 'opened'>, string>> = {
  'not-opened':  'Gaia could not open the folder. It is at',
  'unreachable': 'Gaia could not be reached. The folder is at',
  'no-session':  'This window\'s session ended. Reload the page; the folder is at',
};

/** Gaia opens the folder its forge names for the ticket; one it could not open is named here, so User can find it. */
function FolderAction({ ticketId, folder }: { readonly ticketId: string; readonly folder: string }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(TicketArtifactsReaderContext);
  const [opening, setOpening] = useState<TicketFolderOpening | 'opening' | null>(painted.folderOpening ?? null);
  const shownPath = useMachinePathTextOf()(folder);
  const openFolder = (): void => {
    if (trackerId === null) return;
    setOpening('opening');
    void reader(trackerId).openFolder(ticketId).then(setOpening);
  };
  return (
    <div className="board-artifacts-alert-action">
      <Button label="Open the ticket's folder" busy={opening === 'opening'} onPress={openFolder} />
      {opening === null || opening === 'opening' || opening === 'opened'
        ? null
        : (
          <span className="board-artifacts-folder" role="status">
            {`${FOLDER_NOT_OPENED_SENTENCES[opening]} `}
            <span className="board-artifacts-mono">{shownPath}</span>
          </span>
        )}
    </div>
  );
}

function ArtifactsAlert({ alert, ticketId, folder }: { readonly alert: ArtifactsAlertModel; readonly ticketId: string; readonly folder: string | null }) {
  return (
    <div className="board-artifacts-alert" role="alert">
      <p className="board-artifacts-alert-title">
        {alert.fileName === null ? null : <><span className="board-artifacts-mono">{alert.fileName}</span>{' '}</>}
        {alert.title}
      </p>
      <p className="board-artifacts-alert-body">{alert.body}</p>
      {alert.offersFolder && folder !== null ? <FolderAction ticketId={ticketId} folder={folder} /> : null}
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
      return <Tag tone="neutral" text="Also available" />;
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
        {row.open === null
          ? null
          : (
            <Button
              label={row.open.label}
              accessibleName={row.open.accessibleName}
              emphasis="ghost"
              compact
              trailing={<Icon name="chevron-right" label={null} />}
              href={hrefOf(row.open.route)}
            />
          )}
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

function WordParts({ parts }: { readonly parts: readonly HookWordPart[] }) {
  return <>{parts.map((part, index) => (part.kind === 'mono' ? <span key={index} className="board-artifacts-mono">{part.text}</span> : part.text))}</>;
}

/** The confirmation of a move: forge keeps why in its log and refuses a move without one, so the move waits until User says why. */
function HookMoveReason({
  ticketId, hookId, move, onClose
}: { readonly ticketId: string; readonly hookId: string; readonly move: HookWaitMoveModel; readonly onClose: () => void }) {
  const [reason, setReason] = useState('');
  const trimmedReason = reason.trim();
  const command: BoardCommandDocument | null = trimmedReason === '' ? null : {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: move.kind, ticketId, hookId, reason: trimmedReason,
  };
  return (
    <div className="board-artifacts-reason" role="group" aria-label={move.label}>
      <input className="board-artifacts-input" aria-label="Why" placeholder="Why" value={reason} onChange={(event) => setReason(event.target.value)} />
      <CommandButton label={move.confirmLabel} command={command} primary onApplied={onClose} />
      <Button label="Cancel" onPress={onClose} />
    </div>
  );
}

/** The hook that stops the ticket, why, and the moves forge takes on it now, each asking why in place before it is sent. */
function HookWaitAlertBox({ ticketId, alert }: { readonly ticketId: string; readonly alert: HookWaitAlert }) {
  const [openMove, setOpenMove] = useState<HookWaitMoveModel['kind'] | null>(null);
  const opened = alert.moves.find((move) => move.kind === openMove) ?? null;
  return (
    <div className="board-artifacts-alert" role="alert">
      <p className="board-artifacts-alert-title">{alert.title}</p>
      <p className="board-artifacts-alert-body">
        <WordParts parts={alert.causeParts} />
        {alert.causeParts.length === 0 ? alert.trail : ` ${alert.trail}`}
      </p>
      {alert.findings.length === 0 ? null : (
        <ul className="board-artifacts-findings" aria-label={`Findings of ${alert.hookName}`}>
          {alert.findings.map((finding, index) => <li key={`${String(index)}:${finding}`}>{finding}</li>)}
        </ul>
      )}
      {alert.moves.length === 0 ? null : (
        <div className="board-artifacts-alert-action">
          {[...alert.moves].reverse().map((move) => (
            <Button
              key={move.kind}
              label={move.label}
              emphasis={move.kind === 'ticket-hook-run-again' ? 'quiet' : 'ghost'}
              expanded={openMove === move.kind}
              onPress={() => setOpenMove(openMove === move.kind ? null : move.kind)}
            />
          ))}
        </div>
      )}
      {opened === null ? null : <HookMoveReason key={opened.kind} ticketId={ticketId} hookId={alert.hookId} move={opened} onClose={() => setOpenMove(null)} />}
    </div>
  );
}

function storageNameOf(document: GaiaTicketArtifactsDocument, storages: Reading<GaiaArtifactStoragesDocument>): string {
  if (storages.state !== 'read') return document.storageAdapterId;
  return storages.reading.storages.find((storage) => storage.adapterId === document.storageAdapterId)?.adapterName ?? document.storageAdapterId;
}

function ArtifactsListContent({ document, surroundings, hookWait }: {
  readonly document:     GaiaTicketArtifactsDocument;
  readonly surroundings: ArtifactStampSurroundings;
  readonly hookWait:     HookWaitAlert | null;
}) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const storages = useArtifactsRead('storages', painted.storages, readStorages);
  const model = TicketArtifactsModel.listModelOf(document, surroundings, hookWait?.couldNotRunHookId ?? null);
  return (
    <>
      {model.alerts.map((alert) => <ArtifactsAlert key={`${alert.fileName ?? ''}${alert.title}`} alert={alert} ticketId={document.ticketId} folder={document.folder} />)}
      <div className="board-artifacts-list-head">
        <Text typeRole="title" element="h3">Artifacts</Text>
        <Text typeRole="small" muted>{`Stored in: ${storageNameOf(document, storages)}`}</Text>
      </div>
      {model.groups.length === 0 ? null : <ArtifactsTable groups={model.groups} />}
    </>
  );
}

/**
 * The list with the hook's alert over it. The alert keeps one place while the list reads, so a why being typed survives the read, and its
 * moves, which are board commands, stay offered when the list cannot be read.
 */
function ArtifactsList({
  ticketId, artifacts, surroundings, hookWait
}: {
  readonly ticketId:     string;
  readonly artifacts:    Reading<GaiaTicketArtifactsDocument>;
  readonly surroundings: ArtifactStampSurroundings;
  readonly hookWait:     HookWaitAlert | null;
}) {
  return (
    <section className="board-artifacts-list" aria-label="Artifacts">
      {hookWait === null ? null : <HookWaitAlertBox key={hookWait.hookId} ticketId={ticketId} alert={hookWait} />}
      {artifacts.state === 'reading' ? <Text muted>Reading the artifacts…</Text> : null}
      {artifacts.state === 'failed' ? <p className="board-artifacts-note" role="status">{artifacts.sentence}</p> : null}
      {artifacts.state === 'read'
        ? <ArtifactsListContent document={artifacts.reading} surroundings={surroundings} hookWait={hookWait} />
        : null}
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

/** The approval's files and their standing, so the list is read again whenever one of them moves. */
function approvalKeyOf(approval: BoardTicketApprovalDocument | undefined): string {
  if (approval === undefined) return '';
  return approval.files.map((approvalFile) => {
    const name = approvalFile.subject.kind === 'code' ? '' : approvalFile.subject.fileName;
    return `${name}@${approvalFile.currentVersion}:${approvalFile.standing}`;
  }).join(',');
}

/** The review of the code and its stage, so the notes an approval wrote are read once it is taken. */
function codeApprovalKeyOf(codeApproval: BoardTicketCodeApprovalDocument | undefined): string {
  return codeApproval === undefined ? '' : `${String(codeApproval.review)}:${codeApproval.stage}`;
}

const CODE_CHANGE_UNREADABLE_SENTENCE = 'Gaia cannot read this ticket\'s change. Reload the page to read it again.';

/** The change is read again whenever the branch moves or the review moves on; `null` reads nothing for a ticket not at Approve the code. */
function codeChangeKeyOf(ticketId: string, codeApproval: BoardTicketCodeApprovalDocument | undefined): string | null {
  if (codeApproval === undefined) return null;
  return `${ticketId}#${codeApprovalKeyOf(codeApproval)}#${codeApproval.summary?.branchCommit ?? ''}`;
}

/** The whole list stays one press away under an approval, folded, since the approval asks only for its own files. */
function AllArtifactsFold({ children }: { readonly children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="board-approval-all">
      <Button label="All artifacts of the ticket" emphasis="ghost" expanded={isOpen} onPress={() => setIsOpen(!isOpen)} />
      {isOpen ? children : null}
    </div>
  );
}

function TicketArtifactsPage({ board, ticketId, file }: { readonly board: BoardDocument; readonly ticketId: string; readonly file: ArtifactFileRoute | null }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const clock = useBoardClock();
  const ticket = board.page.tickets.find((candidate) => candidate.id === ticketId) ?? null;
  const read = useMemo(() => (client: TicketArtifactsClient) => client.readArtifacts(ticketId), [ticketId]);
  const artifacts = useArtifactsRead(`${ticketId}#${approvalKeyOf(ticket?.approval)}#${codeApprovalKeyOf(ticket?.codeApproval)}`, painted.artifacts, read, true);
  const shownVersions = useShownVersions(ticket?.approval?.files ?? []);
  const readCodeChange = useMemo(() => (client: TicketArtifactsClient) => client.readCodeChange(ticketId), [ticketId]);
  const codeChange = useArtifactsRead(codeChangeKeyOf(ticketId, ticket?.codeApproval), painted.codeChange, readCodeChange, true, CODE_CHANGE_UNREADABLE_SENTENCE);
  const hookWait = HookWaitAlertModel.hookWaitAlertOf(ticket);
  const surroundings: ArtifactStampSurroundings = { now: clock.now(), slices: TimeUtil.timestampSlicesOf(board) };
  const pipeline = artifacts.state === 'read' ? artifacts.reading.pipeline : null;
  const opened = file === null || artifacts.state !== 'read'
    ? null
    : TicketArtifactsModel.openedArtifactOf(artifacts.reading, file.fileName, file.version, surroundings);
  const listedArtifacts = artifacts.state === 'read' && artifacts.reading.listing.verdict === 'listed' && file === null ? artifacts.reading.listing.artifacts : null;
  const approvalSurroundings = listedArtifacts === null ? null : {
    ...surroundings, ticketId, artifacts: listedArtifacts, pipeline, hookPoint: ticket?.hookPoint?.hookPoint ?? null, shownVersions,
  };
  const codeApproval = ticket?.codeApproval === undefined || approvalSurroundings === null
    ? null
    : CodeApprovalModel.pageModelOf(ticket.codeApproval, {
      ...approvalSurroundings,
      approval:          ticket.approval ?? null,
      jobs:              [...board.jobs, ...board.endedJobs],
      codeChange:        codeChange.state === 'read' ? codeChange.reading : null,
      codeChangeFailure: codeChange.state === 'failed' ? codeChange.sentence : null,
    });
  const approval = ticket?.approval === undefined || approvalSurroundings === null || codeApproval !== null
    ? null
    : TicketApprovalModel.approvalModelOf(ticket.approval, approvalSurroundings);
  const approvalPage = approval === null ? null : <TicketApproval ticketId={ticketId} model={approval} />;
  const shownApproval = codeApproval === null ? approvalPage : <CodeApproval ticketId={ticketId} model={codeApproval} />;
  const list = file === null ? <ArtifactsList ticketId={ticketId} artifacts={artifacts} surroundings={surroundings} hookWait={hookWait} /> : null;
  return (
    <div className="board-artifacts-page">
      <header className="board-artifacts-page-head">
        <Breadcrumb project={board.project} ticketId={ticketId} ticket={ticket} fileName={file?.fileName ?? null} />
        <TicketHead
          board={board}
          ticket={ticket}
          ticketId={ticketId}
          hookWait={hookWait}
          approval={approval}
          codeApproval={codeApproval}
          place={artifacts.state === 'read' ? TicketArtifactsModel.placeOf(artifacts.reading) : null}
        />
      </header>
      {file !== null && artifacts.state === 'reading' ? <Text muted>Reading the artifacts…</Text> : null}
      {file !== null && artifacts.state === 'failed' ? <p className="board-artifacts-note" role="status">{artifacts.sentence}</p> : null}
      {shownApproval}
      {list !== null && shownApproval === null ? list : null}
      {list !== null && shownApproval !== null ? <AllArtifactsFold>{list}</AllArtifactsFold> : null}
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
