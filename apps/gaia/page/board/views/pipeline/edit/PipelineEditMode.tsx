/**
 * Edit mode: the draft, or a copy of the applied version until the first change opens one. The head's title, the draft's tag and
 * "Artifacts"; the four phases with their settings, switches, steps and hooks, each change one command of the draft; the footer with "More for
 * this pipeline", "Discard changes", which asks in place, and "Update pipeline", refused at a row; the Artifacts panel.
 */
import { useEffect, useRef, useState }       from 'react';
import type { BoardPipelineChoicesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardAgentStepKeyDocument,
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

import type { BoardCommandResult }   from '../../../api/BoardCommandClient.ts';
import type { BoardClock }           from '../../../shared/BoardClock.ts';
import { CommandButton }             from '../../../shared/commands/CommandButton.tsx';
import { useControlCommandSequence } from '../../../shared/commands/ControlCommandSender.ts';
import {
  BoardDocumentRoute,
  type BoardDocumentOrigin,
  type BoardDocumentTarget,
  type PipelineReturn
} from '../../../shared/routing/BoardDocumentRoute.ts';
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
import { useGateEditing }                                                from '../dialogs/gates/GateEditing.tsx';
import { useStepEditing }                                                from '../dialogs/steps/StepEditing.tsx';
import { GatesPanel }                                                    from '../gates/GatesPanel.tsx';
import { type DraftEditAnswer, type UpdateRefusalAtRow, useHookEditing } from '../hooks/HookEditing.tsx';
import { ArtifactsPanel }                                                from '../panels/ArtifactsPanel.tsx';
import { PipelineSidePanelButtons, usePipelineSidePanels }               from '../panels/PipelineSidePanels.tsx';
import { BoardArtifactsPanel }                                           from '../panels/board-artifacts/BoardArtifactsPanel.tsx';
import { BoardArtifactsPanelModel }                                      from '../panels/board-artifacts/BoardArtifactsPanelModel.ts';
import { useBoardArtifacts }                                             from '../panels/board-artifacts/BoardArtifactsReading.ts';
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
  readonly facts:          PipelineViewFacts;
  readonly clock:          BoardClock;
  /** The panel or dialog the route reopens, as the editor of a board document leads back; `null` for none. */
  readonly pipelineReturn: PipelineReturn | null;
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
  readonly facts:          PipelineViewFacts;
  readonly pipelineReturn: PipelineReturn | null;
  readonly applied:        BoardPipelineVersionDocument;
  readonly hookRules:      BoardHookRulesDocument;
  readonly choices:        BoardPipelineChoicesDocument;
  readonly standing:       BoardPipelineDraftStandingDocument;
  readonly surroundings:   StampSurroundings;
  /** How many tickets the board has: a board that has any asks once before another storage goes into the draft. */
  readonly ticketCount:    number;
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
  facts, pipelineReturn, applied, hookRules, choices, standing, surroundings, ticketCount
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
    onApplied: (result) => {
      // An update whose board artifacts wait for the main line's commit answers the draft, and edit mode stays to show it waiting.
      const leftDraft = draftLeftBy(result);
      if (leftDraft === undefined || leftDraft === null) navigateTo(PipelineViewModel.liveRoute);
      else setDraftAnEditLeft(EditModeModel.draftLeftOf(leftDraft, standing, applied.versionNumber));
    },
    onRefusedHere: (refusal, place) => setUpdateRefusal(updateRefusalAtRowOf(refusal, place)),
  });
  const buttons = EditModeModel.primaryButtonsOf(shown, update.isSending || edits.isSending);
  const updateWaits = EditModeModel.updateWaitsOf(shown);
  const [versionAnUpdateWaitsOn, setVersionAnUpdateWaitsOn] = useState<number | null>(null);
  const versionWaitedOn = EditModeModel.versionAnUpdateWaitsOnOf(shown, applied.versionNumber, versionAnUpdateWaitsOn);
  if (versionWaitedOn !== versionAnUpdateWaitsOn) setVersionAnUpdateWaitsOn(versionWaitedOn);
  const waitedUpdateLanded = versionWaitedOn !== null && applied.versionNumber > versionWaitedOn;
  useEffect(() => {
    if (waitedUpdateLanded) navigateTo(PipelineViewModel.liveRoute);
  }, [waitedUpdateLanded, navigateTo]);
  const draftCanChange = (shown.state === 'shown' || shown.state === 'none') && !updateWaits;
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
  const boardArtifacts = useBoardArtifacts(`${String(applied.versionNumber)}:${String(EditModeModel.revisionOf(shown))}`);
  const openDocument = (document: BoardDocumentTarget, origin: BoardDocumentOrigin | null): void => {
    navigateTo(BoardDocumentRoute.editorRouteOf({
      document, mode: 'edit', origin: origin ?? { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null,
    }));
  };
  const leftDialogs = shown.state === 'shown' ? shown.draft.leftDialogs : [];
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
    instructions: {
      boardArtifacts,
      leftDialogs,
      reopenedHook: pipelineReturn?.dialog?.kind === 'hook' ? pipelineReturn.dialog.hookId : null,
      sendCommand:  (command) => edits.sendCommands([command]),
      openDocument: (document, hookId) => openDocument(document, { kind: 'hook', hookId }),
    },
  });
  const stepEditing = useStepEditing({
    definition,
    choices,
    draftCanChange,
    sendEdits:    (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:       () => hookEditing.onOtherAction(),
    boardArtifacts,
    leftDialogs,
    reopenedStep: pipelineReturn?.dialog?.kind === 'step' ? pipelineReturn.dialog.stepKey : null,
    sendCommand:  (command) => edits.sendCommands([command]),
    openDocument: (document, stepKey) => openDocument(document, { kind: 'step', stepKey }),
  });
  const gateEditing = useGateEditing({
    definition,
    figureSources: { statistics: facts.pipeline.record.gateStatistics, profileRuns: facts.pipeline.profileRuns, inSetup: false },
    draftCanChange,
    sendEdits:     (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:        () => hookEditing.onOtherAction(),
    ...(painted.gateDialogs === undefined ? {} : { painted: painted.gateDialogs }),
  });
  const dialogIsOpen = hookEditing.dialogIsOpen || approvalEditing.dialogIsOpen || stepEditing.dialogIsOpen || gateEditing.dialogIsOpen;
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
  const panels = usePipelineSidePanels(pipelineReturn?.boardArtifactsPanelIsOpen === true ? 'board-artifacts' : null);
  const artifactsPanel = panels.artifacts;
  const showRow = (rowKey: string): void => {
    const dialogOpened = hookEditing.openHook(rowKey) || approvalEditing.openApproval(rowKey) || stepEditing.openStep(rowKey) || gateEditing.openGateStep(rowKey);
    if (!dialogOpened) setShownRow({ rowKey, serial: (shownRow?.serial ?? 0) + 1 });
  };
  const readings = {
    figureSources:      { statistics: facts.pipeline.record.gateStatistics, profileRuns: facts.pipeline.profileRuns, inSetup: false },
    instructionsTextOf: (stepKey: BoardAgentStepKeyDocument) => (
      boardArtifacts.state === 'read' && boardArtifacts.reading.readingVerdict === 'readable'
        ? BoardArtifactsPanelModel.stepInstructionsOf(boardArtifacts.reading.artifacts, 'edit', stepKey)?.sourceText ?? null
        : null
    ),
  };
  const [shownRow, setShownRow] = useState<ShownPipelineRow | null>(null);
  const [storageDialogIsOpen, setStorageDialogIsOpen] = useState(painted.storageDialog !== undefined);
  const updateRequest = shown.state === 'shown' ? shown.draft.updateRequest : null;
  const updateRequestLine = EditModeModel.updateRequestLineOf(updateRequest);
  const updateIsRefused = updateRequest?.state === 'refused';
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
          <PipelineSidePanelButtons panels={panels} />
        </div>
        {shown.state === 'unreadable'
          ? <p className="board-pipeline-edit-notice" role="status">{`The draft cannot be read: ${shown.reason}. Discard it to change the pipeline again.`}</p>
          : null}
        {draftReading.state === 'failed' && draftReadFailed ? <p className="board-pipeline-edit-notice" role="status">{draftReading.sentence}</p> : null}
        {shown.state === 'to-read'
          ? (draftReadFailed ? null : <Text muted>Reading the draft…</Text>)
          : (
            <PipelinePhases
              phases={ViewModeModel.phasesOf(definition, readings)}
              headEndOf={draftCanChange ? (phase) => <PhaseSetting phase={phase} definition={definition} sendEdit={sendEdit} /> : settingTextOf}
              {...(draftCanChange ? { switchOf: (row: ViewRow) => approvalSwitchOf(row, sendEdit) ?? gateEditing.switchOf(row) } : {})}
              rowPartsOf={(row) => gateEditing.rowPartsOf(row, stepEditing.rowPartsOf(row, approvalEditing.rowPartsOf(row, hookEditing.rowPartsOf(row))))}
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
              {footerLine === null && updateRequestLine !== null
                ? <span className={updateIsRefused ? 'board-pipeline-edit-failure' : 'board-pipeline-edit-waiting'} role="status">{updateRequestLine}</span>
                : null}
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
      {gateEditing.dialog}
      {panels['board-artifacts'].state === 'closed'
        ? null
        : (
          <BoardArtifactsPanel
            reading={boardArtifacts}
            definition={definition}
            mode="edit"
            panel={panels['board-artifacts']}
            onOpen={(document) => openDocument(document, null)}
            onShowRow={showRow}
          />
        )}
      {panels.gates.state === 'closed'
        ? null
        : (
          <GatesPanel
            sources={{
              definition,
              statistics:      facts.pipeline.record.gateStatistics,
              prepareStepsRun: facts.pipeline.record.prepareStepsRun,
              profileRuns:     facts.pipeline.profileRuns,
              stepRunTimes:    facts.pipeline.stepRunTimes,
              inSetup:         false,
            }}
            panel={panels.gates}
            {...(gateEditing.panelEditing === undefined ? {} : { editing: gateEditing.panelEditing })}
            {...(painted.gatesPanel === undefined ? {} : { openRowIdAtMount: painted.gatesPanel.openRowId })}
          />
        )}
      {artifactsPanel.state === 'closed'
        ? null
        : (
          <ArtifactsPanel
            definition={definition}
            panel={artifactsPanel}
            onShowRow={showRow}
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
export function PipelineEditMode({ facts, clock, pipelineReturn }: PipelineEditModeProps) {
  const { appliedVersion, draft, hookRules } = facts.pipeline.record;
  if (appliedVersion.readingVerdict !== 'readable') return null;
  const surroundings: StampSurroundings = { now: clock.now(), slices: TimeUtil.timestampSlicesOf(facts) };
  return (
    <div className="board-pipeline-view">
      <ReadableEditMode
        facts={facts}
        pipelineReturn={pipelineReturn}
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
