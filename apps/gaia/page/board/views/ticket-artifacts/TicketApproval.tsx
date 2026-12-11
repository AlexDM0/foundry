/**
 * A ticket at an approval on its page: "You must sign off" with each file's preview, changes and sign-off, a pattern's files under their
 * fold, "Also available", what they were made from, the sign-offs beside them, and the footer that sends the findings and signs off every
 * file still open. A file whose version changed while the screen stood open says so under its row.
 */
import {
  useContext,
  useId,
  useMemo,
  useState
} from 'react';

import { createMarkdownRenderer }         from '../../../../src/lib/markdown-render/MarkdownRenderer.ts';
import { PAGE_CONTRACT_VERSIONS }         from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }      from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardApprovalFileDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import {
  Button,
  Icon,
  Tag,
  Text
} from '../../../lib/design-system/DesignSystemInterface.ts';
import type { TicketArtifactsClient }        from '../../api/TicketArtifactsClient.ts';
import { SandboxedHtmlFrame }                from '../../sandboxed-html/SandboxedHtmlFrame.tsx';
import { CommandButton }                     from '../../shared/commands/CommandButton.tsx';
import { useControlCommand }                 from '../../shared/commands/ControlCommandSender.ts';
import { useBoardHrefOf }                    from '../../shared/routing/BoardRouteLinks.ts';
import { LineChangesUtil, type ChangedLine } from '../../utils/LineChangesUtil.ts';
import { ArtifactFrame }                     from './ArtifactFrame.tsx';
import type {
  ApprovalEntryModel,
  ApprovalFileRowModel,
  ApprovalFindingsModel,
  ApprovalHistoryEntryModel,
  ApprovalPageModel,
  ApprovalWordPart
} from './TicketApprovalModel.ts';
import { PaintedTicketArtifactsContext, useArtifactsRead } from './TicketArtifactsReads.ts';

const MARK_NAMES = { 'signed-off': 'Signed off', 'open': 'To sign off', 'none': undefined } as const satisfies Readonly<Record<ApprovalFileRowModel['mark'], string | undefined>>;

const textDecoder = new TextDecoder();

const SIGN_GLYPHS = { added: '+', removed: '−', changed: '~' } as const satisfies Readonly<Record<ChangedLine['sign'], string>>;

const SIGN_WORDS = { added: 'Added', removed: 'Removed', changed: 'Changed' } as const satisfies Readonly<Record<ChangedLine['sign'], string>>;

export function Words({ parts }: { readonly parts: readonly ApprovalWordPart[] }) {
  return <>{parts.map((part, index) => (part.kind === 'mono' ? <span key={index} className="board-artifacts-mono">{part.text}</span> : part.text))}</>;
}

/** A file's text at one version, read through the relay or taken from a painted screen; with no version nothing is read. */
function useFileText(ticketId: string, fileName: string, version: string | null) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const key = version === null ? null : `${fileName}@${version}`;
  const read = useMemo(
    () => (client: TicketArtifactsClient) => client.readFile(ticketId, fileName, version).then((answer) => (
      answer.verdict === 'read' ? { verdict: 'read' as const, reading: textDecoder.decode(answer.reading) } : answer
    )),
    [ticketId, fileName, version],
  );
  return useArtifactsRead(key, key === null ? undefined : painted.fileTexts?.[key], read);
}

function FilePreview({ ticketId, row }: { readonly ticketId: string; readonly row: ApprovalFileRowModel }) {
  const fileName = row.fileName ?? '';
  const fileText = useFileText(ticketId, fileName, row.previewVersion);
  const markdownRenderer = useMemo(() => createMarkdownRenderer(), []);
  const html = useMemo(
    () => (row.showing === 'markdown' && fileText.state === 'read' ? markdownRenderer.renderMarkdown(fileText.reading) : ''),
    [markdownRenderer, row.showing, fileText],
  );
  if (fileText.state === 'reading') return <Text muted>Reading the file…</Text>;
  if (fileText.state === 'failed') return <p className="board-artifacts-note" role="status">{fileText.sentence}</p>;
  if (row.showing === 'markdown') return <SandboxedHtmlFrame title={fileName} html={html} placement="artifact" />;
  if (row.showing === 'html') return <ArtifactFrame title={fileName} html={fileText.reading} />;
  return <pre className="board-artifacts-text">{fileText.reading}</pre>;
}

function ChangedLineRow({ line }: { readonly line: ChangedLine }) {
  return (
    <li className="board-approval-change-line" data-sign={line.sign}>
      <span className="board-approval-change-sign" aria-hidden="true">{SIGN_GLYPHS[line.sign]}</span>
      <span className="board-artifacts-hidden-label">{`${SIGN_WORDS[line.sign]}: `}</span>
      {line.sign === 'changed'
        ? <span><del>{line.was}</del>{' '}<ins>{line.now}</ins></span>
        : <span>{line.sign === 'removed' ? <del>{line.text}</del> : line.text}</span>}
    </li>
  );
}

/** "Changes since 51ab: +2, ~1", which folds the changed lines open under the row. */
function FileChanges({ ticketId, row, startsOpen }: { readonly ticketId: string; readonly row: ApprovalFileRowModel; readonly startsOpen: boolean }) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  const fileName = row.fileName ?? '';
  const { changes } = row;
  const signedText = useFileText(ticketId, fileName, changes?.signedVersion ?? null);
  const currentText = useFileText(ticketId, fileName, changes?.currentVersion ?? null);
  const lineChanges = useMemo(
    () => (signedText.state === 'read' && currentText.state === 'read' ? LineChangesUtil.changesOf(signedText.reading, currentText.reading) : null),
    [signedText, currentText],
  );
  if (changes === null) return null;
  const countsText = lineChanges === null ? '' : LineChangesUtil.countsTextOf(LineChangesUtil.countsOf(lineChanges));
  const label = `Changes since ${changes.signedDigits}${countsText === '' ? '' : `: ${countsText}`}`;
  return (
    <div className="board-approval-changes">
      <Button
        label={countsText === '' ? `Changes since ${changes.signedDigits}` : countsText}
        accessibleName={label}
        emphasis="ghost"
        compact
        expanded={isOpen}
        trailing={<FoldChevron isOpen={isOpen} />}
        onPress={() => setIsOpen(!isOpen)}
      />
      {isOpen && lineChanges !== null
        ? (
          <ul className="board-approval-change" aria-label={`Changes of ${fileName} since ${changes.signedDigits}`}>
            {lineChanges.flatMap(LineChangesUtil.changedLinesOf).map((line, i) => <ChangedLineRow key={i} line={line} />)}
          </ul>
        )
        : null}
    </div>
  );
}

/** The row's own sign-off, described by the alert of a file that changed while the screen stood open. */
function SignOffControl({ ticketId, row, alertId }: { readonly ticketId: string; readonly row: ApprovalFileRowModel; readonly alertId: string | null }) {
  const command: BoardCommandDocument | null = row.signOff === null ? null : {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'ticket-sign-off', ticketId, signOffs: [row.signOff],
  };
  const sender = useControlCommand(command);
  return (
    <span className="board-control">
      <Button
        label="Sign off"
        accessibleName={`Sign off ${row.title}`}
        disabled={!sender.enabled}
        onPress={() => void sender.send()}
        {...(alertId === null ? {} : { 'aria-describedby': alertId })}
      />
      {sender.refusal === null ? null : <span className="board-refusal" role="status">{sender.refusal}</span>}
    </span>
  );
}

export function FileRow({ ticketId, row, showMe }: { readonly ticketId: string; readonly row: ApprovalFileRowModel; readonly showMe: ApprovalPageModel['showMe'] }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const hrefOf = useBoardHrefOf();
  const alertId = useId();
  const [isPreviewed, setIsPreviewed] = useState(showMe === 'the-whole-artifact' && row.changes !== null);
  const previewLabel = isPreviewed ? 'Close' : 'Preview';
  const changesStartOpen = painted.openedChanges?.includes(row.key) ?? showMe === 'what-changed-since-signed-off';
  return (
    <li className="board-approval-file" data-mark={row.mark} data-withdrawn={row.isWithdrawn ? '' : undefined}>
      <span className="board-approval-mark" data-mark={row.mark} role={row.mark === 'none' ? undefined : 'img'} aria-label={MARK_NAMES[row.mark]}>
        {row.mark === 'signed-off' ? '✓' : null}
      </span>
      <div className="board-approval-file-body">
        <div className="board-approval-file-head">
          <span className="board-approval-file-name board-artifacts-mono">{row.title}</span>
          {row.isWithdrawn ? <Tag tone="neutral" text="Withdrawn" /> : null}
        </div>
        {row.versionLine === null ? null : <Text muted><Words parts={row.versionLine} /></Text>}
        {row.signedLine === null ? null : <Text muted><Words parts={row.signedLine} /></Text>}
        {row.withdrawnLine === null ? null : <Text muted><Words parts={row.withdrawnLine} /></Text>}
        <FileChanges ticketId={ticketId} row={row} startsOpen={changesStartOpen} />
        {row.changedWhileOpen
          ? (
            <div className="board-approval-changed" role="alert" id={alertId}>
              <p className="board-artifacts-alert-title">This file changed.</p>
              <p className="board-artifacts-alert-body">Look at the new version.</p>
            </div>
          )
          : null}
        {isPreviewed && row.showing !== null ? <div className="board-approval-preview"><FilePreview ticketId={ticketId} row={row} /></div> : null}
      </div>
      <div className="board-approval-file-actions">
        {row.showing === null
          ? null
          : (
            <Button
              label={previewLabel}
              accessibleName={`${previewLabel} ${row.title}`}
              emphasis="ghost"
              compact
              expanded={isPreviewed}
              onPress={() => setIsPreviewed(!isPreviewed)}
            />
          )}
        {row.open === null
          ? null
          : (
            <Button
              label="Open"
              accessibleName={`Open ${row.title}`}
              emphasis="ghost"
              compact
              trailing={<Icon name="chevron-right" label={null} />}
              href={hrefOf(row.open)}
            />
          )}
        {row.signOff === null ? null : <SignOffControl ticketId={ticketId} row={row} alertId={row.changedWhileOpen ? alertId : null} />}
      </div>
    </li>
  );
}

function FoldChevron({ isOpen }: { readonly isOpen: boolean }) {
  return <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} label={null} />;
}

type PatternEntryModel = Extract<ApprovalEntryModel, { kind: 'pattern' }>;

function PatternFold({ ticketId, entry, showMe }: { readonly ticketId: string; readonly entry: PatternEntryModel; readonly showMe: ApprovalPageModel['showMe'] }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <li className="board-approval-pattern">
      <Button
        label={`${entry.pattern} ${entry.countText}`}
        emphasis="ghost"
        compact
        expanded={isOpen}
        trailing={<span className="board-approval-pattern-chevron"><FoldChevron isOpen={isOpen} /></span>}
        onPress={() => setIsOpen(!isOpen)}
      />
      {isOpen
        ? (
          <ul className="board-approval-files" aria-label={entry.pattern}>
            {entry.rows.map((row) => <FileRow key={row.key} ticketId={ticketId} row={row} showMe={showMe} />)}
          </ul>
        )
        : null}
    </li>
  );
}

export function ApprovalEntries({
  ticketId, entries, label, showMe
}: { readonly ticketId: string; readonly entries: readonly ApprovalEntryModel[]; readonly label: string; readonly showMe: ApprovalPageModel['showMe'] }) {
  return (
    <ul className="board-approval-files" aria-label={label}>
      {entries.map((entry) => (entry.kind === 'file'
        ? <FileRow key={entry.row.key} ticketId={ticketId} row={entry.row} showMe={showMe} />
        : <PatternFold key={entry.pattern} ticketId={ticketId} entry={entry} showMe={showMe} />))}
    </ul>
  );
}

export function History({ entries }: { readonly entries: readonly ApprovalHistoryEntryModel[] }) {
  return (
    <aside className="board-approval-history" aria-label="Sign-offs on this ticket">
      <Text typeRole="title" element="h3">Sign-offs on this ticket</Text>
      <ol className="board-approval-history-list">
        {entries.map((entry) => (
          <li key={entry.key} className="board-approval-history-entry">
            <Text bold><Words parts={entry.title} /></Text>
            <Text muted><Words parts={entry.line} /></Text>
            <Text muted>{entry.whenText}</Text>
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** Findings go only to the agent that made the work; the field opens in place. */
function FindingsControl({ ticketId, findings }: { readonly ticketId: string; readonly findings: ApprovalFindingsModel }) {
  const [isOpen, setIsOpen] = useState(false);
  const [findingsText, setFindingsText] = useState('');
  const trimmed = findingsText.trim();
  if (!isOpen) return <Button label={findings.label} onPress={() => setIsOpen(true)} />;
  return (
    <div className="board-approval-findings" role="group" aria-label={findings.label}>
      <textarea
        className="board-approval-findings-text"
        aria-label="Findings"
        placeholder="Findings"
        value={findingsText}
        onChange={(event) => setFindingsText(event.target.value)}
      />
      <CommandButton
        label="Send findings"
        command={trimmed === '' ? null : {
          boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'artifact-findings-send', ticketId, fileName: findings.fileName, text: trimmed,
        }}
        primary
        onApplied={() => {
          setFindingsText('');
          setIsOpen(false);
        }}
      />
      <Button label="Cancel" onPress={() => setIsOpen(false)} />
    </div>
  );
}

function ApprovalFooter({ ticketId, model }: { readonly ticketId: string; readonly model: ApprovalPageModel }) {
  const command: BoardCommandDocument | null = model.signOffAll === null ? null : {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'ticket-sign-off', ticketId, signOffs: model.signOffAll,
  };
  return (
    <footer className="board-approval-footer">
      {model.findings === null ? null : <FindingsControl ticketId={ticketId} findings={model.findings} />}
      {model.signOffAllReason === null ? null : <Text muted>{model.signOffAllReason}</Text>}
      <CommandButton label="Sign off all" command={command} primary />
    </footer>
  );
}

/** The approval's head line under the ticket's title: its name over its phase. */
export function ApprovalHeadLine({ model }: { readonly model: ApprovalPageModel }) {
  return (
    <div className="board-approval-head-line">
      <Text bold>{model.approvalName}</Text>
      <Tag tone="neutral" text={model.phaseName} />
    </div>
  );
}

/** The version of each file first shown, kept while the screen stands open, so a later version reads as changed since. */
export function useShownVersions(files: readonly BoardApprovalFileDocument[]): Readonly<Record<string, string>> {
  const painted = useContext(PaintedTicketArtifactsContext);
  const [shownVersions, setShownVersions] = useState<Readonly<Record<string, string>>>(painted.shownVersions ?? {});
  const unseen = files.flatMap((file) => {
    if (file.subject.kind !== 'artifact' || Object.hasOwn(shownVersions, file.subject.fileName)) return [];
    return [[file.subject.fileName, file.currentVersion] as const];
  });
  if (unseen.length === 0) return shownVersions;
  const withUnseen = { ...shownVersions, ...Object.fromEntries(unseen) };
  setShownVersions(withUnseen);
  return withUnseen;
}

export function TicketApproval({ ticketId, model }: { readonly ticketId: string; readonly model: ApprovalPageModel }) {
  return (
    <div className="board-approval">
      <section className="board-approval-main" aria-label={model.approvalName}>
        <div className="board-artifacts-list-head">
          <Text typeRole="title" element="h3">You must sign off</Text>
          <Text bold>{model.signedCountText}</Text>
        </div>
        <ApprovalEntries ticketId={ticketId} entries={model.mustSignOff} label="You must sign off" showMe={model.showMe} />
        {model.alsoAvailable.length === 0 ? null : (
          <>
            <Text typeRole="title" element="h3">Also available</Text>
            <ApprovalEntries ticketId={ticketId} entries={model.alsoAvailable} label="Also available" showMe={model.showMe} />
          </>
        )}
        {model.madeFrom === null ? null : <p className="board-approval-made-from"><Words parts={model.madeFrom} /></p>}
        <ApprovalFooter ticketId={ticketId} model={model} />
      </section>
      <History entries={model.history} />
    </div>
  );
}
