/**
 * The one draft as edit mode and the setup's Pipeline step change it: the draft read and shown, then over its definition the four phases
 * with their settings, switches, steps and hooks, each change one command of the draft, the dialogs, and the Artifacts, Board artifacts
 * and Gates panels. In setup a panel leads back to the pipeline agent, and a row an open question is about carries the ring.
 */
import { type ReactNode, useRef, useState } from 'react';

import type { BoardCommandDocument }      from '../../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardGateIdDocument,
  BoardLeftDialogDocument,
  BoardPipelineDraftDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { SegmentedControl, Switch, Text }                               from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardCommandResult }                                      from '../../../api/BoardCommandClient.ts';
import { type ControlCommandSequenceSender, useControlCommandSequence } from '../../../shared/commands/ControlCommandSender.ts';
import {
  BoardDocumentRoute,
  type BoardDocumentOrigin,
  type BoardDocumentTarget,
  type PipelineReturn
} from '../../../shared/routing/BoardDocumentRoute.ts';
import { useBoardNavigation }                                                         from '../../../shared/routing/BoardRouteLinks.ts';
import { PipelinePhases, type ShownPipelineRow }                                      from '../PipelinePhases.tsx';
import { type RecordReading, useDraftReading, usePaintedPipelineScreen }              from '../PipelineRecordReading.ts';
import type { PipelineViewFacts }                                                     from '../PipelineViewModel.ts';
import { useGateEditing }                                                             from '../dialogs/gates/GateEditing.tsx';
import { useStepEditing }                                                             from '../dialogs/steps/StepEditing.tsx';
import { GatesPanel }                                                                 from '../gates/GatesPanel.tsx';
import { type DraftEditAnswer, type UpdateRefusalAtRow, useHookEditing }              from '../hooks/HookEditing.tsx';
import { ArtifactsPanel }                                                             from '../panels/ArtifactsPanel.tsx';
import { type PipelineSidePanelName, type PipelineSidePanels, usePipelineSidePanels } from '../panels/PipelineSidePanels.tsx';
import { BoardArtifactsPanel }                                                        from '../panels/board-artifacts/BoardArtifactsPanel.tsx';
import { BoardArtifactsPanelModel }                                                   from '../panels/board-artifacts/BoardArtifactsPanelModel.ts';
import { useBoardArtifacts }                                                          from '../panels/board-artifacts/BoardArtifactsReading.ts';
import type { PipelineRowSwitch }                                                     from '../parts/PipelineRow.tsx';
import type { PipelineSidePanelBackAction }                                           from '../parts/PipelineSidePanel.tsx';
import { StorageDialog }                                                              from '../storage/StorageDialog.tsx';
import { ViewModeModel, type ViewPhase, type ViewRow }                                from '../view/ViewModeModel.ts';
import { useApprovalEditing }                                                         from './ApprovalEditing.tsx';
import {
  CODE_APPROVER_OPTIONS,
  type DraftAnEditLeft,
  EditModeModel,
  type ShownDraft,
  TICKET_ROUTE_OPTIONS
} from './EditModeModel.ts';

/** The draft shown, as the board's standing and the last draft a command left say, with the read that fills it. */
export interface ShownDraftReading {
  readonly shown:                ShownDraft;
  readonly draftReading:         RecordReading<BoardPipelineDraftReadingDocument>;
  readonly draftReadFailed:      boolean;
  /** The applied version the draft copies until its first change; `null` in setup. */
  readonly appliedVersionNumber: number | null;
  /** Shows the draft a command left while the board has not caught up with it; `null` drops it, so the standing is read again. */
  readonly keepDraftLeft:        (draft: BoardPipelineDraftDocument | null) => void;
}

/** What the setup's Pipeline step adds: the pipeline agent's state, the rows its open questions are about, and its gate question. */
export interface DraftEditingInSetup {
  /** The agent's state after "Pipeline agent" above an open panel, such as "2 questions for you". */
  readonly agentStateText:  string;
  /** The rows of the steps and hooks an open question of the pipeline agent is about. */
  readonly questionRowKeys: ReadonlySet<string>;
  /** Brings the agent's panel back at its question about a gate whose benchmark the limit stopped. */
  readonly onSeeQuestion:   (gateId: BoardGateIdDocument) => void;
}

export interface DraftEditingOptions {
  readonly facts:          PipelineViewFacts;
  readonly pipelineReturn: PipelineReturn | null;
  readonly shownDraft:     ShownDraftReading;
  /** The draft's definition, or the applied version's until the first change. */
  readonly definition:     BoardPipelineRecordDefinitionDocument;
  /** A refusal of "Update pipeline" drawn at its row; always `null` in setup. */
  readonly updateRefusal:  UpdateRefusalAtRow | null;
  /** Called as an edit is sent, so the footer forgets a refusal of the last update. */
  readonly onEditSent:     () => void;
  /** No edit is sent while an update is on its way. */
  readonly editsAreHeld:   boolean;
  readonly setup?:         DraftEditingInSetup;
}

export interface DraftEditing {
  readonly draftCanChange:   boolean;
  readonly dialogIsOpen:     boolean;
  readonly edits:            ControlCommandSequenceSender;
  /** Whether the last refused edit is drawn where it falls, so the footer does not repeat it. */
  readonly refusalIsInPlace: boolean;
  readonly panels:           PipelineSidePanels;
  /** The panel open now, or closing, which in setup takes the pipeline agent's place. */
  readonly shownPanel:       PipelineSidePanelName | null;
  /** The draft's notices and its phases, or the line while it is read. */
  readonly main:             ReactNode;
  /** The line under the footer while a hook is moved by keyboard. */
  readonly statusLine:       ReactNode;
  /** The dialogs and the side panels, drawn after the page. */
  readonly overlays:         ReactNode;
  readonly onOtherAction:    () => void;
  /** Folds a row's Details open and brings it into view, as a question's subject does. */
  readonly revealRow:        (rowKey: string) => void;
  /** Opens the Gates panel with the gate's row open. */
  readonly revealGate:       (gateId: BoardGateIdDocument) => void;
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
export function draftLeftBy(result: BoardCommandResult): BoardPipelineDraftDocument | null | undefined {
  const recordResult = result.pipelineRecordResult;
  return recordResult !== undefined && 'draft' in recordResult ? recordResult.draft : undefined;
}

/** The draft to show over the board's standing; `appliedVersionNumber` is `null` in setup, where no version is applied. */
export function useShownDraft(standing: BoardPipelineDraftStandingDocument, appliedVersionNumber: number | null): ShownDraftReading {
  const [draftAnEditLeft, setDraftAnEditLeft] = useState<DraftAnEditLeft | null>(null);
  const leftDraftTheBoardKeeps = EditModeModel.leftDraftAfterBoard(draftAnEditLeft, standing, appliedVersionNumber);
  if (leftDraftTheBoardKeeps !== draftAnEditLeft) setDraftAnEditLeft(leftDraftTheBoardKeeps);
  const modelShown = EditModeModel.shownDraftOf(standing, leftDraftTheBoardKeeps?.draft ?? null);
  const draftReading = useDraftReading(modelShown.state === 'to-read' ? String(modelShown.revision) : null);
  return {
    shown:           shownDraftAfterReading(modelShown, draftReading),
    draftReading,
    draftReadFailed: draftReading.state === 'failed' && modelShown.state === 'to-read',
    appliedVersionNumber,
    keepDraftLeft:   (draft) => setDraftAnEditLeft(draft === null ? null : EditModeModel.draftLeftOf(draft, standing, appliedVersionNumber)),
  };
}

/** The forge's sentence of the last refused edit, and where it falls. */
interface RefusedHere {
  readonly refusal: string;
  readonly place:   BoardPipelineDraftRefusalPlaceDocument | null;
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

const PANEL_NAMES: readonly PipelineSidePanelName[] = ['artifacts', 'board-artifacts', 'gates'];

export function useDraftEditing({
  facts, pipelineReturn, shownDraft, definition, updateRefusal, onEditSent, editsAreHeld, setup
}: DraftEditingOptions): DraftEditing {
  const navigateTo = useBoardNavigation();
  const painted = usePaintedPipelineScreen();
  const {
    shown, draftReading, draftReadFailed, appliedVersionNumber, keepDraftLeft
  } = shownDraft;
  const refusedHere = useRef<RefusedHere | null>(null);
  const leftDialogsOfTheLastCommand = useRef<readonly BoardLeftDialogDocument[] | null>(null);
  const [refusalIsInPlace, setRefusalIsInPlace] = useState(false);
  const edits = useControlCommandSequence({
    onApplied: (result) => {
      const leftDraft = draftLeftBy(result);
      leftDialogsOfTheLastCommand.current = leftDraft?.leftDialogs ?? null;
      if (leftDraft !== undefined) keepDraftLeft(leftDraft);
    },
    onRefusedHere: (refusal, place) => {
      refusedHere.current = { refusal, place };
    },
  });
  const draftCanChange = (shown.state === 'shown' || shown.state === 'none') && !EditModeModel.updateWaitsOf(shown);
  const sendDraftEdits = async (sentEdits: readonly BoardPipelineDraftEditDocument[], inPlace: boolean): Promise<DraftEditAnswer> => {
    if (!draftCanChange || !edits.canSend || editsAreHeld) return { verdict: 'not-sent' };
    onEditSent();
    refusedHere.current = null;
    setRefusalIsInPlace(false);
    const wasApplied = await edits.sendCommands([EditModeModel.editCommandOf(EditModeModel.revisionOf(shown), sentEdits)]);
    if (wasApplied) return { verdict: 'applied' };
    // A refused edit drops the draft it was made on, so the board's standing is read again.
    keepDraftLeft(null);
    // The sender's callback filled it while the send was on its way, which the narrowing above cannot see.
    const refusal = refusedHere.current as RefusedHere | null;
    if (refusal === null) return { verdict: 'not-sent' };
    setRefusalIsInPlace(inPlace);
    return { verdict: 'refused', ...refusal };
  };
  const boardArtifacts = useBoardArtifacts(`${String(appliedVersionNumber ?? 'none')}:${String(EditModeModel.revisionOf(shown))}`);
  const openDocument = (document: BoardDocumentTarget, origin: BoardDocumentOrigin | null): void => {
    navigateTo(BoardDocumentRoute.editorRouteOf({
      document, mode: 'edit', origin: origin ?? { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null,
    }));
  };
  const leftDialogs = shown.state === 'shown' ? shown.draft.leftDialogs : [];
  const sendCommand = (command: BoardCommandDocument): Promise<boolean> => edits.sendCommands([command]);
  const leaveDialog = async (command: BoardCommandDocument): Promise<readonly BoardLeftDialogDocument[] | null> => {
    leftDialogsOfTheLastCommand.current = null;
    const wasLeft = await edits.sendCommands([command]);
    // The sender's callback filled it while the send was on its way, which the narrowing above cannot see.
    const left = leftDialogsOfTheLastCommand.current as readonly BoardLeftDialogDocument[] | null;
    return wasLeft ? left : null;
  };
  const approvalEditing = useApprovalEditing({
    definition,
    draftCanChange,
    sendEdits: (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:    () => hookEditing.onOtherAction(),
  });
  const hookEditing = useHookEditing({
    definition,
    rules:        facts.pipeline.record.hookRules,
    choices:      facts.pipeline.choices,
    draftCanChange,
    sendEdit:     (edit, inPlace) => sendDraftEdits([edit], inPlace),
    updateRefusal,
    openApproval: approvalEditing.openApproval,
    instructions: {
      boardArtifacts,
      leftDialogs,
      reopenedHook: pipelineReturn?.dialog?.kind === 'hook' && shown.state !== 'to-read' ? pipelineReturn.dialog.hookId : null,
      sendCommand,
      leaveDialog,
      openDocument: (document, hookId) => openDocument(document, { kind: 'hook', hookId }),
    },
  });
  const stepEditing = useStepEditing({
    definition,
    choices:      facts.pipeline.choices,
    draftCanChange,
    sendEdits:    (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:       () => hookEditing.onOtherAction(),
    boardArtifacts,
    leftDialogs,
    reopenedStep: pipelineReturn?.dialog?.kind === 'step' ? pipelineReturn.dialog.stepKey : null,
    sendCommand,
    openDocument: (document, stepKey) => openDocument(document, { kind: 'step', stepKey }),
  });
  const figureSources = { statistics: facts.pipeline.record.gateStatistics, profileRuns: facts.pipeline.profileRuns, inSetup: setup !== undefined };
  const gateEditing = useGateEditing({
    definition,
    figureSources,
    draftCanChange,
    sendEdits: (sentEdits) => sendDraftEdits(sentEdits, true),
    onOpen:    () => hookEditing.onOtherAction(),
    ...(painted.gateDialogs === undefined ? {} : { painted: painted.gateDialogs }),
  });
  const dialogIsOpen = hookEditing.dialogIsOpen || approvalEditing.dialogIsOpen || stepEditing.dialogIsOpen || gateEditing.dialogIsOpen;
  const sendEdit = (edit: BoardPipelineDraftEditDocument): void => {
    hookEditing.onOtherAction();
    void sendDraftEdits([edit], false);
  };
  const panels = usePipelineSidePanels(pipelineReturn?.boardArtifactsPanelIsOpen === true ? 'board-artifacts' : null);
  const shownPanel = PANEL_NAMES.find((name) => panels[name].state !== 'closed') ?? null;
  const [shownRow, setShownRow] = useState<ShownPipelineRow | null>(null);
  const [gatesPanelOpenRowId, setGatesPanelOpenRowId] = useState<string | null>(painted.gatesPanel?.openRowId ?? null);
  const revealRow = (rowKey: string): void => setShownRow({ rowKey, serial: (shownRow?.serial ?? 0) + 1 });
  const showRow = (rowKey: string): void => {
    const dialogOpened = hookEditing.openHook(rowKey) || approvalEditing.openApproval(rowKey) || stepEditing.openStep(rowKey) || gateEditing.openGateStep(rowKey);
    if (!dialogOpened) revealRow(rowKey);
  };
  const revealGate = (gateId: BoardGateIdDocument): void => {
    setGatesPanelOpenRowId(gateId);
    if (panels.gates.state !== 'open') panels.gates.toggle();
  };
  const readings = {
    figureSources,
    instructionsTextOf: (stepKey: BoardAgentStepKeyDocument) => (
      boardArtifacts.state === 'read' && boardArtifacts.reading.readingVerdict === 'readable'
        ? BoardArtifactsPanelModel.stepInstructionsOf(boardArtifacts.reading.artifacts, 'edit', stepKey)?.sourceText ?? null
        : null
    ),
  };
  const [storageDialogIsOpen, setStorageDialogIsOpen] = useState(painted.storageDialog !== undefined && setup === undefined);
  const backActionOf = (name: PipelineSidePanelName): PipelineSidePanelBackAction | undefined => (
    setup === undefined ? undefined : { label: 'Pipeline agent', state: setup.agentStateText, onPress: panels[name].close }
  );
  const ringedRowPartsOf = (row: ViewRow) => {
    const parts = gateEditing.rowPartsOf(row, stepEditing.rowPartsOf(row, approvalEditing.rowPartsOf(row, hookEditing.rowPartsOf(row))));
    // A row an open question is about takes the selection ring, the signal colour, unless another ring already says more.
    const isAsked = setup?.questionRowKeys.has(row.rowKey) === true;
    return !isAsked || parts?.ring !== undefined ? parts : { ...parts, ring: 'selected' as const };
  };
  const main = (
    <>
      {shown.state === 'unreadable'
        ? <p className="board-pipeline-edit-notice" role="status">{`The draft cannot be read: ${shown.reason}. Discard it to change the pipeline again.`}</p>
        : null}
      {draftReading.state === 'failed' && draftReadFailed ? <p className="board-pipeline-edit-notice" role="status">{draftReading.sentence}</p> : null}
      {/* In setup the agent changes the draft as it proposes, so the rows it last read stay drawn while the next revision is read. */}
      {shown.state === 'to-read' && setup === undefined
        ? (draftReadFailed ? null : <Text muted>Reading the draft…</Text>)
        : (
          <PipelinePhases
            phases={ViewModeModel.phasesOf(definition, readings)}
            headEndOf={draftCanChange ? (phase) => <PhaseSetting phase={phase} definition={definition} sendEdit={sendEdit} /> : settingTextOf}
            {...(draftCanChange ? { switchOf: (row: ViewRow) => approvalSwitchOf(row, sendEdit) ?? gateEditing.switchOf(row) } : {})}
            rowPartsOf={ringedRowPartsOf}
            hookPointPartsOf={hookEditing.hookPointPartsOf}
            shownRow={shownRow}
          />
        )}
    </>
  );
  const artifactsBackAction = backActionOf('artifacts');
  const boardArtifactsBackAction = backActionOf('board-artifacts');
  const gatesBackAction = backActionOf('gates');
  const overlays = (
    <>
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
            {...(boardArtifactsBackAction === undefined ? {} : { backAction: boardArtifactsBackAction })}
          />
        )}
      {panels.gates.state === 'closed'
        ? null
        : (
          <GatesPanel
            sources={{
              definition,
              statistics:            facts.pipeline.record.gateStatistics,
              prepareStepsRun:       facts.pipeline.record.prepareStepsRun,
              prepareStepStatistics: facts.pipeline.record.prepareStepStatistics,
              profileRuns:           facts.pipeline.profileRuns,
              stepRunTimes:          facts.pipeline.stepRunTimes,
              inSetup:               setup !== undefined,
            }}
            panel={panels.gates}
            openRowIdAtMount={gatesPanelOpenRowId}
            {...(gateEditing.panelEditing === undefined ? {} : { editing: gateEditing.panelEditing })}
            {...(setup === undefined || gatesBackAction === undefined ? {} : {
              setup: {
                backAction:    gatesBackAction,
                onSeeQuestion: (gateId: BoardGateIdDocument) => {
                  panels.gates.close();
                  setup.onSeeQuestion(gateId);
                },
              },
            })}
          />
        )}
      {panels.artifacts.state === 'closed'
        ? null
        : (
          <ArtifactsPanel
            definition={definition}
            panel={panels.artifacts}
            onShowRow={showRow}
            {...(artifactsBackAction === undefined ? {} : { backAction: artifactsBackAction })}
            {...(draftCanChange && setup === undefined ? {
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
            ticketCount={facts.page.tickets.length}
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
  return {
    draftCanChange,
    dialogIsOpen,
    edits,
    refusalIsInPlace,
    panels,
    shownPanel,
    main,
    statusLine:    hookEditing.statusLine,
    overlays,
    onOtherAction: hookEditing.onOtherAction,
    revealRow,
    revealGate,
  };
}
