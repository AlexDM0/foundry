/**
 * Edit mode: the draft, or a copy of the applied version until the first change opens one. The head's title, the draft's tag and
 * "Artifacts"; the four phases with their settings, switches, steps and hooks, each change one command of the draft; the footer with "More for
 * this pipeline", "Discard changes", which asks in place, and "Update pipeline", refused at a row; the Artifacts panel.
 */
import { useEffect, useRef, useState }       from 'react';
import type { BoardPipelineChoicesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardPipelineDraftDocument,
  BoardHookRulesDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineVersionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  ActionBar,
  Button,
  SegmentedControl,
  Switch,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';

import type { BoardCommandResult }               from '../../../api/BoardCommandClient.ts';
import type { BoardClock }                       from '../../../shared/BoardClock.ts';
import { CommandButton }                         from '../../../shared/commands/CommandButton.tsx';
import { useControlCommandSequence }             from '../../../shared/commands/ControlCommandSender.ts';
import { useBoardNavigation }                    from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                              from '../../../utils/TimeUtil.ts';
import { MoreForThisPipelineMenu }               from '../MoreForThisPipelineMenu.tsx';
import { PipelinePhases, type ShownPipelineRow } from '../PipelinePhases.tsx';
import {
  type RecordReading,
  useDraftReading,
  usePaintedPipelineScreen,
  useVersionsReading
} from '../PipelineRecordReading.ts';
import { PipelineViewModel, type PipelineViewFacts }                     from '../PipelineViewModel.ts';
import { useStepEditing }                                                from '../dialogs/steps/StepEditing.tsx';
import { type DraftEditAnswer, type UpdateRefusalAtRow, useHookEditing } from '../hooks/HookEditing.tsx';
import { ArtifactsPanel, ArtifactsPanelButton, useArtifactsPanel }       from '../panels/ArtifactsPanel.tsx';
import type { PipelineRowSwitch }                                        from '../parts/PipelineRow.tsx';
import { StorageDialog }                                                 from '../storage/StorageDialog.tsx';
import {
  ViewModeModel,
  type StampSurroundings,
  type ViewPhase,
  type ViewRow
} from '../view/ViewModeModel.ts';
import { useApprovalEditing } from './ApprovalEditing.tsx';
import {
  CODE_APPROVER_OPTIONS,
  type DraftAnEditLeft,
  EditModeModel,
  type ShownDraft,
  TICKET_ROUTE_OPTIONS
} from './EditModeModel.ts';

const PAGE_TITLE = 'Your pipeline';

export interface PipelineEditModeProps {
  readonly facts: PipelineViewFacts;
  readonly clock: BoardClock;
}

/** The draft as read once the board's revision is read, or the shown draft as the model left it. */
function shownDraftAfterReading(shown: ShownDraft, reading: RecordReading<BoardPipelineDraftReadingDocument>): ShownDraft {
  if (shown.state !== 'to-read' || reading.state !== 'read') return shown;
  const draftReading = reading.reading;
  if (draftReading.readingVerdict === 'readable') return { state: 'shown', draft: draftReading.draft };
  if (draftReading.readingVerdict === 'absent') return { state: 'none' };
  return EditModeModel.shownDraftOf(draftReading, null);
}

/** The draft an applied command of the draft left, `null` once it is removed, `undefined` for any other result. */
function draftLeftBy(result: BoardCommandResult): BoardPipelineDraftDocument | null | undefined {
  const recordResult = result.pipelineRecordResult;
  return recordResult !== undefined && 'draft' in recordResult ? recordResult.draft : undefined;
}

interface DiscardStripProps {
  readonly question:      string;
  readonly onKeepEditing: () => void;
  readonly onDiscarded:   () => void;
}

/** "Discard 4 changes?" asked in place in the footer, the danger strip with "Keep editing" and the crimson "Discard". */
function DiscardStrip({ question, onKeepEditing, onDiscarded }: DiscardStripProps) {
  const keepEditingButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    keepEditingButton.current?.focus();
  }, []);
  return (
    <span className="board-pipeline-edit-discard" role="alertdialog" aria-label={question}>
      <span className="board-pipeline-edit-discard-question">{question}</span>
      <Button label="Keep editing" compact buttonRef={keepEditingButton} onPress={onKeepEditing} />
      <CommandButton label="Discard" command={EditModeModel.discardCommand} compact danger onApplied={onDiscarded} />
    </span>
  );
}

interface PhaseSettingsProps {
  readonly definition: BoardPipelineRecordDefinitionDocument;
  readonly sendEdit:   (edit: BoardPipelineDraftEditDocument) => void;
}

/** A phase's setting in its head: Ticket's and Merge's segmented controls, Review's switch with "Off" before it while off. */
function PhaseSetting({ phase, definition, sendEdit }: PhaseSettingsProps & { readonly phase: ViewPhase }) {
  if (phase.phase === 'ticket') {
    const { route } = definition.ticketPhase;
    return (
      <SegmentedControl
        accessibleName="How a ticket starts"
        size="compact"
        options={TICKET_ROUTE_OPTIONS}
        selected={route}
        onSelect={(chosen) => {
          if (chosen !== route) sendEdit({ kind: 'set-ticket-route', route: chosen });
        }}
      />
    );
  }
  if (phase.phase === 'merge') {
    const { codeApprover } = definition.mergePhase;
    return (
      <SegmentedControl
        accessibleName="Who approves the merge"
        size="compact"
        options={CODE_APPROVER_OPTIONS}
        selected={codeApprover}
        onSelect={(chosen) => {
          if (chosen !== codeApprover) sendEdit({ kind: 'set-code-approver', codeApprover: chosen });
        }}
      />
    );
  }
  if (phase.phase !== 'review') return null;
  const reviewIsOn = definition.reviewPhase.enabled;
  return (
    <>
      {reviewIsOn ? null : <span className="board-pipeline-edit-setting-off">Off</span>}
      <Switch accessibleName="Run the review phase" checked={reviewIsOn} onToggle={() => sendEdit({ kind: 'set-review-phase', enabled: !reviewIsOn })} />
    </>
  );
}

/** An approval's switch, the one setting of its step. */
function approvalSwitchOf(row: ViewRow, sendEdit: (edit: BoardPipelineDraftEditDocument) => void): PipelineRowSwitch | undefined {
  const approvalSwitch = EditModeModel.approvalSwitchOf(row.rowKey);
  if (approvalSwitch === null) return undefined;
  return {
    isOn:           !row.isOff,
    accessibleName: approvalSwitch.switchName,
    onToggle:       () => sendEdit({ kind: 'set-step-switch', stepKey: approvalSwitch.stepKey, enabled: row.isOff }),
  };
}

/** A phase's setting as quiet text, while the draft cannot be changed. */
function settingTextOf(phase: ViewPhase) {
  return phase.setting === null ? undefined : <span className="board-pipeline-view-setting">{phase.setting}</span>;
}

interface ReadableEditModeProps {
  readonly applied:      BoardPipelineVersionDocument;
  readonly hookRules:    BoardHookRulesDocument;
  readonly choices:      BoardPipelineChoicesDocument;
  readonly standing:     BoardPipelineDraftStandingDocument;
  readonly surroundings: StampSurroundings;
  /** How many tickets the board has: a board that has any asks once before another storage goes into the draft. */
  readonly ticketCount:  number;
}

/** The forge's sentence of the last refused edit, and where it falls. */
interface RefusedHere {
  readonly refusal: string;
  readonly place:   BoardPipelineDraftRefusalPlaceDocument | null;
}

/** A refusal of "Update pipeline" the pipeline can draw at a row: one at a step or a hook. */
function updateRefusalAtRowOf(refusal: string, place: BoardPipelineDraftRefusalPlaceDocument | null): UpdateRefusalAtRow | null {
  const row = place?.row;
  if (place === null || row === null || row === undefined || (row.kind !== 'step' && row.kind !== 'hook')) return null;
  return { refusal, place };
}

function ReadableEditMode({
  applied, hookRules, choices, standing, surroundings, ticketCount
}: ReadableEditModeProps) {
  const navigateTo = useBoardNavigation();
  const painted = usePaintedPipelineScreen();
  const [draftAnEditLeft, setDraftAnEditLeft] = useState<DraftAnEditLeft | null>(null);
  const [lastSent, setLastSent] = useState<'edit' | 'update'>(painted.updateRefusal === undefined ? 'edit' : 'update');
  const [discardIsAsked, setDiscardIsAsked] = useState(painted.discardIsAsked ?? false);
  const leftDraftTheBoardKeeps = EditModeModel.leftDraftAfterBoard(draftAnEditLeft, standing, applied.versionNumber);
  if (leftDraftTheBoardKeeps !== draftAnEditLeft) setDraftAnEditLeft(leftDraftTheBoardKeeps);
  const modelShown = EditModeModel.shownDraftOf(standing, leftDraftTheBoardKeeps?.draft ?? null);
  const draftReading = useDraftReading(modelShown.state === 'to-read' ? String(modelShown.revision) : null);
  const shown = shownDraftAfterReading(modelShown, draftReading);
  const draftReadFailed = draftReading.state === 'failed' && modelShown.state === 'to-read';
  const versions = useVersionsReading(String(applied.versionNumber));
  const refusedHere = useRef<RefusedHere | null>(null);
  const [refusalIsInPlace, setRefusalIsInPlace] = useState(false);
  const [updateRefusal, setUpdateRefusal] = useState<UpdateRefusalAtRow | null>(painted.updateRefusal ?? null);
  const edits = useControlCommandSequence({
    onApplied: (result) => {
      const leftDraft = draftLeftBy(result);
      if (leftDraft !== undefined) setDraftAnEditLeft(leftDraft === null ? null : EditModeModel.draftLeftOf(leftDraft, standing, applied.versionNumber));
    },
    onRefusedHere: (refusal, place) => {
      refusedHere.current = { refusal, place };
    },
  });
  const update = useControlCommandSequence({
    onApplied:     () => navigateTo(PipelineViewModel.liveRoute),
    onRefusedHere: (refusal, place) => setUpdateRefusal(updateRefusalAtRowOf(refusal, place)),
  });
  const buttons = EditModeModel.primaryButtonsOf(shown, update.isSending || edits.isSending);
  const draftCanChange = shown.state === 'shown' || shown.state === 'none';
  const definition = shown.state === 'shown' ? shown.draft.definition : applied.definition;
  const sendDraftEdits = async (sentEdits: readonly BoardPipelineDraftEditDocument[], inPlace: boolean): Promise<DraftEditAnswer> => {
    if (!draftCanChange || !edits.canSend || update.isSending) return { verdict: 'not-sent' };
    setLastSent('edit');
    refusedHere.current = null;
    setRefusalIsInPlace(false);
    setUpdateRefusal(null);
    const wasApplied = await edits.sendCommands([EditModeModel.editCommandOf(EditModeModel.revisionOf(shown), sentEdits)]);
    if (wasApplied) return { verdict: 'applied' };
    // A refused edit drops the draft it was made on, so the board's standing is read again.
    setDraftAnEditLeft(null);
    // The sender's callback filled it while the send was on its way, which the narrowing above cannot see.
    const refusal = refusedHere.current as RefusedHere | null;
    if (refusal === null) return { verdict: 'not-sent' };
    setRefusalIsInPlace(inPlace);
    return { verdict: 'refused', ...refusal };
  };
  const approvalEditing = useApprovalEditing({
    definition,
    draftCanChange,
    sendEdits: (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:    () => hookEditing.onOtherAction(),
  });
  const hookEditing = useHookEditing({
    definition,
    rules:        hookRules,
    choices,
    draftCanChange,
    sendEdit:     (edit, inPlace) => sendDraftEdits([edit], inPlace),
    updateRefusal,
    openApproval: approvalEditing.openApproval,
  });
  const stepEditing = useStepEditing({
    definition,
    choices,
    draftCanChange,
    sendEdits: (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:    () => hookEditing.onOtherAction(),
  });
  const dialogIsOpen = hookEditing.dialogIsOpen || approvalEditing.dialogIsOpen || stepEditing.dialogIsOpen;
  const sendEdit = (edit: BoardPipelineDraftEditDocument): void => {
    hookEditing.onOtherAction();
    void sendDraftEdits([edit], false);
  };
  const sendUpdate = (): void => {
    setLastSent('update');
    setUpdateRefusal(null);
    hookEditing.onOtherAction();
    void update.sendCommands([EditModeModel.updateCommand]);
  };
  const artifactsPanel = useArtifactsPanel();
  const [shownRow, setShownRow] = useState<ShownPipelineRow | null>(null);
  const [storageDialogIsOpen, setStorageDialogIsOpen] = useState(painted.storageDialog !== undefined);
  const footerLine = EditModeModel.footerFailureOf(
    lastSent,
    lastSent === 'update' ? update.refusal ?? updateRefusal?.refusal ?? null : (refusalIsInPlace ? null : edits.refusal),
    lastSent === 'update' && updateRefusal !== null ? EditModeModel.rowNameOf(updateRefusal.place, definition) : null,
  );
  return (
    <>
      <div className="board-pipeline-view-main">
        <div className="board-pipeline-edit-head">
          <Text typeRole="display" element="h2">{PAGE_TITLE}</Text>
          <Tag tone="neutral" text={EditModeModel.draftTagOf(shown, applied.versionNumber)} />
          <ArtifactsPanelButton panel={artifactsPanel} />
        </div>
        {shown.state === 'unreadable'
          ? <p className="board-pipeline-edit-notice" role="status">{`The draft cannot be read: ${shown.reason}. Discard it to change the pipeline again.`}</p>
          : null}
        {draftReading.state === 'failed' && draftReadFailed ? <p className="board-pipeline-edit-notice" role="status">{draftReading.sentence}</p> : null}
        {shown.state === 'to-read'
          ? (draftReadFailed ? null : <Text muted>Reading the draft…</Text>)
          : (
            <PipelinePhases
              phases={ViewModeModel.phasesOf(definition)}
              headEndOf={draftCanChange ? (phase) => <PhaseSetting phase={phase} definition={definition} sendEdit={sendEdit} /> : settingTextOf}
              {...(draftCanChange ? { switchOf: (row: ViewRow) => approvalSwitchOf(row, sendEdit) } : {})}
              rowPartsOf={(row) => stepEditing.rowPartsOf(row, approvalEditing.rowPartsOf(row, hookEditing.rowPartsOf(row)))}
              hookPointPartsOf={hookEditing.hookPointPartsOf}
              shownRow={shownRow}
            />
          )}
      </div>
      <div className="board-pipeline-view-footer">
        <ActionBar
          label="The draft"
          start={null}
          end={(
            <>
              {footerLine === null ? null : <span className="board-pipeline-edit-failure" role="status">{footerLine}</span>}
              {footerLine === null && buttons.nothingChanged ? <Text muted>Nothing changed yet</Text> : null}
              <MoreForThisPipelineMenu versions={versions} surroundings={surroundings} />
              {discardIsAsked && buttons.discardIsEnabled
                ? (
                  <DiscardStrip
                    question={EditModeModel.discardQuestionOf(buttons.changeCount)}
                    onKeepEditing={() => setDiscardIsAsked(false)}
                    onDiscarded={() => navigateTo(PipelineViewModel.liveRoute)}
                  />
                )
                : (
                  <>
                    <Button label="Discard changes" disabled={!buttons.discardIsEnabled} onPress={() => {
                      hookEditing.onOtherAction();
                      setDiscardIsAsked(true);
                    }}
                    />
                    <Button
                      label="Update pipeline"
                      {...(dialogIsOpen ? {} : { emphasis: 'primary' as const })}
                      disabled={!buttons.updateIsEnabled || !update.canSend || dialogIsOpen}
                      busy={update.isSending}
                      onPress={sendUpdate}
                    />
                  </>
                )}
            </>
          )}
        />
        {hookEditing.statusLine}
      </div>
      {hookEditing.dialog}
      {approvalEditing.dialog}
      {stepEditing.dialog}
      {artifactsPanel.state === 'closed'
        ? null
        : (
          <ArtifactsPanel
            definition={definition}
            panel={artifactsPanel}
            onShowRow={(rowKey) => {
              const dialogOpened = hookEditing.openHook(rowKey) || approvalEditing.openApproval(rowKey) || stepEditing.openStep(rowKey);
              if (!dialogOpened) setShownRow({ rowKey, serial: (shownRow?.serial ?? 0) + 1 });
            }}
            {...(draftCanChange ? {
              onChangeStorage: () => {
                hookEditing.onOtherAction();
                setStorageDialogIsOpen(true);
              },
            } : {})}
          />
        )}
      {storageDialogIsOpen
        ? (
          <StorageDialog
            inUseAdapterId={definition.ticketArtifactStorage.adapterId}
            ticketCount={ticketCount}
            onClose={() => setStorageDialogIsOpen(false)}
            onStore={(adapterId) => {
              setStorageDialogIsOpen(false);
              sendEdit({ kind: 'set-ticket-artifact-storage', adapterId });
            }}
          />
        )
        : null}
    </>
  );
}

/** Edit mode is picked only for a readable applied version. */
export function PipelineEditMode({ facts, clock }: PipelineEditModeProps) {
  const { appliedVersion, draft, hookRules } = facts.pipeline.record;
  if (appliedVersion.readingVerdict !== 'readable') return null;
  const surroundings: StampSurroundings = { now: clock.now(), slices: TimeUtil.timestampSlicesOf(facts) };
  return (
    <div className="board-pipeline-view">
      <ReadableEditMode
        applied={appliedVersion.version}
        hookRules={hookRules}
        choices={facts.pipeline.choices}
        standing={draft}
        surroundings={surroundings}
        ticketCount={facts.page.tickets.length}
      />
    </div>
  );
}
