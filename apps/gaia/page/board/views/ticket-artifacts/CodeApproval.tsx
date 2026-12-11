/**
 * A ticket at Approve the code on its page: how the review begins, the bring-up with its gates and a stalled one, the code's row with its
 * commits, who made each, its files and the diff one press away, the files beside it, and the approval bar whose one control approves and is
 * never disabled. Approving with facts to confirm asks once, naming them; nothing here calls a builder or a reviewer back.
 */
import { useContext, useState } from 'react';

import { PAGE_CONTRACT_VERSIONS }        from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }     from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardCodeApprovalConfirm } from '../../../@types/board/BoardVocabulary.ts';
import { Button, Tag, Text }             from '../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                 from '../../shared/commands/CommandButton.tsx';
import { useControlCommandSequence }     from '../../shared/commands/ControlCommandSender.ts';
import {
  CodeApprovalModel,
  type AbandonedBringUpModel,
  type BringUpGatesModel,
  type CodeApprovalBarModel,
  type CodeApprovalBlockModel,
  type CodeApprovalConfirmFact,
  type CodeApprovalPageModel,
  type CodeChangeModel,
  type CodeRowModel
} from './CodeApprovalModel.ts';
import type { CodeDiffModel }              from './CodeDiffModel.ts';
import { ApprovalEntries, History, Words } from './TicketApproval.tsx';
import { PaintedTicketArtifactsContext }   from './TicketArtifactsReads.ts';

const COMMAND_VERSION = PAGE_CONTRACT_VERSIONS.gaiaBoardCommand;

const APPROVAL_NEEDS_A_CONFIRM = 'code-approval-needs-a-confirm';

const ABANDON_NEEDS_A_CONFIRM = 'code-bring-up-abandon-needs-a-confirm';

const NOTES_PLACEHOLDER = 'What you changed yourself, and why, for whoever reads this ticket later';

/** The approval's name over its phase, and the review's number from the second review on. */
export function CodeApprovalHeadLine({ model }: { readonly model: CodeApprovalPageModel }) {
  return (
    <div className="board-approval-head-line">
      <Text bold>{model.approvalName}</Text>
      <Tag tone="neutral" text={model.phaseName} />
      {model.reviewTag === null ? null : <Tag tone="neutral" text={model.reviewTag} />}
    </div>
  );
}

function ChangeLists({ change, label }: { readonly change: CodeChangeModel; readonly label: string }) {
  return (
    <div className="board-code-change" role="group" aria-label={label}>
      <div className="board-code-box">
        <div className="board-code-box-title"><Text bold>{change.commitsTitle}</Text></div>
        <ul className="board-code-list" aria-label={`Commits of ${label}`}>
          {change.commits.map((commit) => (
            <li key={commit.commitDigits} className="board-code-commit">
              <span className="board-artifacts-mono">{commit.commitDigits}</span>
              <span>{commit.subject}</span>
              <Text muted>{commit.madeByName}</Text>
            </li>
          ))}
        </ul>
      </div>
      <div className="board-code-box">
        <div className="board-code-box-title"><Text bold>{change.filesTitle}</Text></div>
        <ul className="board-code-list" aria-label={`Files of ${label}`}>
          {change.files.map((file) => (
            <li key={file.path} className="board-code-file">
              <span className="board-artifacts-mono">{file.path}</span>
              {file.added === null ? null : <span className="board-code-count" data-sign="added" data-zero={file.added.isZero ? '' : undefined}>{file.added.text}</span>}
              {file.removed === null
                ? null
                : <span className="board-code-count" data-sign="removed" data-zero={file.removed.isZero ? '' : undefined}>{file.removed.text}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The agent's resolution folds open first; the whole change waits one press away. */
function ResolutionFolds({ row }: { readonly row: CodeRowModel }) {
  const [resolutionIsOpen, setResolutionIsOpen] = useState(true);
  const [wholeChangeIsOpen, setWholeChangeIsOpen] = useState(false);
  const { resolution, change } = row;
  if (resolution === null) return change === null ? null : <ChangeLists change={change} label="The change" />;
  return (
    <div className="board-code-folds">
      <Button label={resolution.foldLabel} emphasis="ghost" compact expanded={resolutionIsOpen} onPress={() => setResolutionIsOpen(!resolutionIsOpen)} />
      {resolutionIsOpen ? <ChangeLists change={resolution.change} label="The change since your sign-off" /> : null}
      {resolution.wholeChangeLabel === null || change === null ? null : (
        <>
          <Button label={resolution.wholeChangeLabel} emphasis="ghost" compact expanded={wholeChangeIsOpen} onPress={() => setWholeChangeIsOpen(!wholeChangeIsOpen)} />
          {wholeChangeIsOpen ? <ChangeLists change={change} label="The whole change" /> : null}
        </>
      )}
    </div>
  );
}

/** Git's diff as text, each line marked by its sign beside its words, never drawn as markup. */
function DiffView({ diff }: { readonly diff: CodeDiffModel | null }) {
  if (diff === null) return <Text muted>Reading the change…</Text>;
  if (diff.kind === 'not-read') return <p className="board-artifacts-note" role="status">{diff.sentence}</p>;
  return (
    <div className="board-code-diff" role="region" aria-label="The diff">
      {diff.files.map((file) => (
        <section key={file.path} className="board-code-diff-file" aria-label={file.path}>
          <p className="board-code-diff-path board-artifacts-mono">{file.path}</p>
          <ol className="board-code-diff-lines">
            {file.lines.map((line, index) => <li key={index} className="board-code-diff-line" data-sign={line.sign}>{line.text}</li>)}
          </ol>
        </section>
      ))}
    </div>
  );
}

function CodeRow({ row, isSigned }: { readonly row: CodeRowModel; readonly isSigned: boolean }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const [diffIsOpen, setDiffIsOpen] = useState(painted.diffIsOpen ?? false);
  return (
    <li className="board-approval-file" data-mark={isSigned ? 'signed-off' : 'open'}>
      <span className="board-approval-mark" data-mark={isSigned ? 'signed-off' : 'open'} role="img" aria-label={isSigned ? 'Signed off' : 'To sign off'}>
        {isSigned ? '✓' : null}
      </span>
      <div className="board-approval-file-body">
        {row.askedAgainNotice === null ? null : <p className="board-code-notice">{row.askedAgainNotice}</p>}
        <div className="board-approval-file-head"><span className="board-approval-file-name">The code of the ticket</span></div>
        {row.lines.map((line, index) => <Text key={index} muted><Words parts={line} /></Text>)}
        {row.gateLines.length === 0 ? null : (
          <div className="board-code-gates">
            {row.gateLines.map((line, index) => <span key={index} className="board-code-gate"><Words parts={line} /></span>)}
          </div>
        )}
        {row.signedLine === null ? null : <Text muted><Words parts={row.signedLine} /></Text>}
        <ResolutionFolds row={row} />
        {diffIsOpen ? <DiffView diff={row.diff} /> : null}
      </div>
      <div className="board-approval-file-actions">
        <Button label={diffIsOpen ? 'Close the diff' : 'Open the diff'} emphasis="ghost" compact expanded={diffIsOpen} onPress={() => setDiffIsOpen(!diffIsOpen)} />
      </div>
    </li>
  );
}

/** "Review it as it was before" goes back at once, or asks once to drop the uncommitted changes forge names. */
function GoBackControl({ ticketId }: { readonly ticketId: string }) {
  const sequence = useControlCommandSequence();
  const pathsToDrop = sequence.forgeRefusal?.code === ABANDON_NEEDS_A_CONFIRM ? CodeApprovalModel.refusedPathsOf(sequence.forgeRefusal.fields) : null;
  const [isConfirming, setIsConfirming] = useState(true);
  const goBack = (confirmed: boolean): void => {
    setIsConfirming(true);
    void sequence.sendCommands([{
      boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up-abandon', ticketId, confirmed: confirmed ? ['drops-uncommitted-changes'] : [],
    }]);
  };
  const asksToConfirm = pathsToDrop !== null && isConfirming;
  return (
    <span className="board-control">
      <Button label="Review it as it was before" disabled={!sequence.canSend} onPress={() => goBack(false)} />
      {asksToConfirm ? (
        <span className="board-code-confirm" role="group" aria-label="Confirm going back">
          <span>Going back drops the uncommitted changes in forge's worktree of this ticket: <span className="board-artifacts-mono">{pathsToDrop.join(', ')}</span></span>
          <Button label="Drop them and go back" onPress={() => goBack(true)} />
          <Button label="Cancel" emphasis="ghost" onPress={() => setIsConfirming(false)} />
        </span>
      ) : null}
      {sequence.refusal === null || pathsToDrop !== null ? null : <span className="board-refusal" role="status">{sequence.refusal}</span>}
    </span>
  );
}

/** Each gate the bring-up runs again with how it stands: a pass held, a run going, a wait, a failure. */
function BringUpGates({ gates }: { readonly gates: BringUpGatesModel }) {
  return (
    <div className="board-code-bring-up-gates">
      <Text bold>{gates.title}</Text>
      <ul className="board-code-list" aria-label={gates.title}>
        {gates.gates.map((gate) => (
          <li key={gate.name} className="board-code-bring-up-gate" data-standing={gate.standing}>
            <span className="board-code-bring-up-gate-mark" aria-hidden="true" />
            <span className="board-artifacts-mono">{gate.name}</span>
            <span className="board-code-bring-up-gate-standing">{gate.standingText}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function bringUpCommandOf(ticketId: string): BoardCommandDocument {
  return { boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up', ticketId };
}

function BeforeTheReview({ ticketId, block }: { readonly ticketId: string; readonly block: CodeApprovalBlockModel }) {
  switch (block.kind) {
    case 'choosing':
      return (
        <div className="board-code-block" role="group" aria-label="How the review begins">
          {block.behindLine === null ? null : <Text bold><Words parts={block.behindLine} /></Text>}
          <div className="board-artifacts-alert-action">
            {block.offersBringUp ? <CommandButton label="Bring up to date first" command={bringUpCommandOf(ticketId)} /> : null}
            {block.offersAsItIs ? <CommandButton label="Review it as it is" command={{ boardCommandVersion: COMMAND_VERSION, kind: 'code-review-as-it-is', ticketId }} /> : null}
          </div>
          {block.offersBringUp ? <Text muted>{block.bringUpLine}</Text> : null}
        </div>
      );
    case 'bringing-up':
      return (
        <div className="board-code-block" role="group" aria-label="Being brought up to date">
          <Text bold>Your review starts when the branch is up to date.</Text>
          <span className="board-code-working"><Words parts={block.workLine} /></span>
          {block.gatesLine === null ? null : <Text muted>{block.gatesLine}</Text>}
          {block.gates === null ? null : <BringUpGates gates={block.gates} />}
        </div>
      );
    default:
      return (
        <div className="board-artifacts-alert" role="alert">
          <p className="board-artifacts-alert-title">{block.title}</p>
          <p className="board-artifacts-alert-body">{block.body}</p>
          {block.gates === null ? null : <BringUpGates gates={block.gates} />}
          <div className="board-artifacts-alert-action">
            {block.offersRunAgain ? <CommandButton label="Run again" command={bringUpCommandOf(ticketId)} /> : null}
            {block.offersGoBack ? <GoBackControl ticketId={ticketId} /> : null}
          </div>
        </div>
      );
  }
}

function AbandonedNotice({ abandoned }: { readonly abandoned: AbandonedBringUpModel }) {
  return (
    <div className="board-code-block" role="note" aria-label="Could not bring up to date">
      <Text bold>{abandoned.title}</Text>
      {abandoned.lines.map((line, index) => <Text key={index} muted><Words parts={line} /></Text>)}
      {abandoned.droppedPaths.length === 0 ? null : (
        <>
          <Text muted>Dropped from forge's worktree of this ticket:</Text>
          <ul className="board-code-list" aria-label="Dropped paths">
            {abandoned.droppedPaths.map((path) => <li key={path} className="board-artifacts-mono">{path}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

/** The one control that approves: it asks once where there is a fact to confirm, and sends the notes as written. */
function ApprovalBar({ ticketId, bar }: { readonly ticketId: string; readonly bar: CodeApprovalBarModel }) {
  const painted = useContext(PaintedTicketArtifactsContext);
  const [notes, setNotes] = useState(painted.codeApprovalNotes ?? '');
  const [confirmFacts, setConfirmFacts] = useState<readonly CodeApprovalConfirmFact[] | null>(null);
  // Forge's refusal names only the facts still unconfirmed, so an answer to it keeps the earlier confirms; a fresh press starts over.
  const [confirmedSoFar, setConfirmedSoFar] = useState<readonly BoardCodeApprovalConfirm[]>([]);
  const sequence = useControlCommandSequence({
    onApplied: () => {
      setNotes('');
      setConfirmedSoFar([]);
    },
  });
  const approve = async (confirmed: readonly CodeApprovalConfirmFact[], confirmedBefore: readonly BoardCodeApprovalConfirm[]): Promise<void> => {
    const allConfirmed = [...new Set([...confirmedBefore, ...confirmed.map((fact) => fact.confirm)])];
    setConfirmFacts(null);
    setConfirmedSoFar(allConfirmed);
    await sequence.sendCommands([{
      boardCommandVersion: COMMAND_VERSION, kind: 'code-approve', ticketId, notes, confirmed: allConfirmed,
    }]);
  };
  const press = (): void => {
    setConfirmedSoFar([]);
    if (bar.confirmFacts.length > 0) setConfirmFacts(bar.confirmFacts);
    else void approve([], []);
  };
  const refusedFacts = sequence.forgeRefusal?.code === APPROVAL_NEEDS_A_CONFIRM ? CodeApprovalModel.refusedFactsOf(sequence.forgeRefusal.fields) : null;
  const [refusalIsAnswered, setRefusalIsAnswered] = useState<object | null>(null);
  const shownFacts = confirmFacts ?? (refusedFacts !== null && refusalIsAnswered !== sequence.forgeRefusal ? refusedFacts : null);
  return (
    <footer className="board-approval-footer board-code-bar">
      <label className="board-code-notes">
        <span className="board-code-notes-head"><Text bold>Notes, kept with the ticket</Text><Text muted>Optional</Text></span>
        <textarea className="board-code-notes-text" placeholder={NOTES_PLACEHOLDER} value={notes} onChange={(event) => setNotes(event.target.value)} />
        <Text muted>Kept as <span className="board-artifacts-mono">{bar.notesFileName}</span> when you approve, written or empty.</Text>
      </label>
      {shownFacts === null ? null : (
        <div className="board-code-confirm" role="group" aria-label="Confirm the approval">
          {shownFacts.map((fact) => <p key={fact.confirm} className="board-code-confirm-fact"><Words parts={fact.words} /></p>)}
          <Button label="Approve anyway" emphasis="primary" onPress={() => void approve(shownFacts, confirmedSoFar)} />
          <Button
            label="Cancel"
            emphasis="ghost"
            onPress={() => {
              setConfirmFacts(null);
              setConfirmedSoFar([]);
              setRefusalIsAnswered(sequence.forgeRefusal);
            }}
          />
        </div>
      )}
      <div className="board-code-approve">
        <Button label="Approve the code" emphasis="primary" onPress={press} />
        <Text muted>Approving takes the latest commit of this branch, your own changes included.</Text>
        {sequence.refusal === null || refusedFacts !== null ? null : <span className="board-refusal" role="status">{sequence.refusal}</span>}
      </div>
    </footer>
  );
}

function SignOffAllFooter({ ticketId, model }: { readonly ticketId: string; readonly model: CodeApprovalPageModel }) {
  if (model.signOffAll === null) return null;
  return (
    <div className="board-approval-footer">
      <CommandButton label="Sign off all files" command={{
        boardCommandVersion: COMMAND_VERSION, kind: 'ticket-sign-off', ticketId, signOffs: model.signOffAll
      }} />
    </div>
  );
}

export function CodeApproval({ ticketId, model }: { readonly ticketId: string; readonly model: CodeApprovalPageModel }) {
  return (
    <div className="board-approval">
      <section className="board-approval-main" aria-label={model.approvalName}>
        {model.block === null ? null : <BeforeTheReview ticketId={ticketId} block={model.block} />}
        {model.abandoned === null ? null : <AbandonedNotice abandoned={model.abandoned} />}
        <div className="board-artifacts-list-head">
          <Text typeRole="title" element="h3">You must sign off</Text>
          {model.signedCountText === null ? null : <Text bold>{model.signedCountText}</Text>}
        </div>
        <ul className="board-approval-files" aria-label="You must sign off">
          <CodeRow row={model.codeRow} isSigned={model.codeIsSignedOff} />
        </ul>
        {model.mustSignOff.length === 0 ? null : <ApprovalEntries ticketId={ticketId} entries={model.mustSignOff} label="Files to sign off" showMe={model.showMe} />}
        <SignOffAllFooter ticketId={ticketId} model={model} />
        {model.alsoAvailable.length === 0 ? null : (
          <>
            <Text typeRole="title" element="h3">Also available</Text>
            <ApprovalEntries ticketId={ticketId} entries={model.alsoAvailable.map((row) => ({ kind: 'file', row }))} label="Also available" showMe={model.showMe} />
          </>
        )}
        {model.approvalBar === null ? null : <ApprovalBar ticketId={ticketId} bar={model.approvalBar} />}
      </section>
      <History entries={model.history} />
    </div>
  );
}
