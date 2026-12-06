/**
 * Edit mode's hooks: each hook's drag handle and pencil, "Add a hook" at each live hook point, the hook dialog, a move by pointer or by
 * keyboard with its drop lines and status line, a refused move's box where the hook was dropped, and the box under the row where "Update
 * pipeline" was refused. Each change is one edit of the draft, sent through the caller.
 */
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState
} from 'react';

import type { BoardCommandDocument }         from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineChoicesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardLeftDialogDocument,
  BoardLeftDialogOriginDocument,
  BoardHookRulesDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { Button, Icon, IconButton }                                              from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardDocumentTarget }                                              from '../../../shared/routing/BoardDocumentRoute.ts';
import { HookPointNameUtil }                                                     from '../../../utils/HookPointNameUtil.ts';
import { type PipelineHookPointParts, type PipelineRowParts, ROW_KEY_ATTRIBUTE } from '../PipelinePhases.tsx';
import { usePaintedPipelineScreen }                                              from '../PipelineRecordReading.ts';
import { ApprovalDialogModel }                                                   from '../dialogs/ApprovalDialogModel.ts';
import { HookDialog, type HookDialogTarget, type HookEditAnswer }                from '../dialogs/HookDialog.tsx';
import { HookDialogModel }                                                       from '../dialogs/HookDialogModel.ts';
import { LeftDialogEditUtil }                                                    from '../dialogs/LeftDialogEditUtil.ts';
import { EditModeModel }                                                         from '../edit/EditModeModel.ts';
import { BoardArtifactsPanelModel }                                              from '../panels/board-artifacts/BoardArtifactsPanelModel.ts';
import type { BoardArtifactsReading }                                            from '../panels/board-artifacts/BoardArtifactsReading.ts';
import type { ViewHookPoint, ViewHookRow, ViewRow }                              from '../view/ViewModeModel.ts';
import { HookMoveModel, type LiftedHook }                                        from './HookMoveModel.ts';
import { HookPointModel }                                                        from './HookPointModel.ts';

/** How the forge answered an edit the caller sent: applied, refused with its sentence and place, or not sent at all. */
export type DraftEditAnswer =
  | { readonly verdict: 'applied' }
  | { readonly verdict: 'refused'; readonly refusal: string; readonly place: BoardPipelineDraftRefusalPlaceDocument | null }
  | { readonly verdict: 'not-sent' };

/** A refusal of "Update pipeline" at a row of the pipeline. */
export interface UpdateRefusalAtRow {
  readonly refusal: string;
  readonly place:   BoardPipelineDraftRefusalPlaceDocument;
}

/** How far a painted screen draws a hook lifted by the pointer from its place. */
const PAINTED_POINTER_OFFSET_PIXELS = { x: 24, y: 64 } as const;

/** A hook placed by the keyboard whose handle takes the focus back once it is drawn at the hook point it went to. */
interface HandleToFocus {
  readonly hookId:    string;
  readonly hookPoint: BoardHookPointNameDocument;
}

interface RefusedMove {
  readonly hookId:      string;
  readonly hookName:    string;
  readonly toHookPoint: BoardHookPointNameDocument;
  readonly refusal:     string;
}

export interface HookEditingOptions {
  readonly definition:     BoardPipelineRecordDefinitionDocument;
  readonly rules:          BoardHookRulesDocument;
  readonly choices:        BoardPipelineChoicesDocument;
  /** Whether the draft can change now; a draft that cannot be read offers no hook control. */
  readonly draftCanChange: boolean;
  /** Sends one edit; `inPlace` says the refusal is drawn where it falls, not in the footer. */
  readonly sendEdit:       (edit: BoardPipelineDraftEditDocument, inPlace: boolean) => Promise<DraftEditAnswer>;
  readonly updateRefusal:  UpdateRefusalAtRow | null;
  /** Opens an approval's dialog, from "Edit approval" in the box of a refused update under its row. */
  readonly openApproval?:  (rowKey: string) => boolean;
  /** What a placed agent hook's instructions are read from, and how its dialog leaves for their editor and comes back as left. */
  readonly instructions?:  HookInstructionsSurroundings;
}

export interface HookInstructionsSurroundings {
  readonly boardArtifacts: BoardArtifactsReading;
  readonly leftDialogs:    readonly BoardLeftDialogDocument[];
  /** The hook whose dialog the route opens again, or the id a left "Add a hook" reserved; `null` for none, and while the draft is read. */
  readonly reopenedHook:   BoardHookIdDocument | null;
  readonly sendCommand:    (command: BoardCommandDocument) => Promise<boolean>;
  /** Leaves a dialog for the editor; the draft's left dialogs once the forge applied it, `null` otherwise. */
  readonly leaveDialog:    (command: BoardCommandDocument) => Promise<readonly BoardLeftDialogDocument[] | null>;
  readonly openDocument:   (document: BoardDocumentTarget, hookId: BoardHookIdDocument) => void;
}

function hookOriginOf(hookId: BoardHookIdDocument): BoardLeftDialogOriginDocument {
  return { kind: 'row', row: { kind: 'hook', hookId } };
}

function leftHookDialogOf(leftDialogs: readonly BoardLeftDialogDocument[], hookId: string): BoardLeftDialogDocument | null {
  return leftDialogs.find(({ dialog }) => dialog.kind === 'row' && dialog.row.kind === 'hook' && dialog.row.hookId === hookId) ?? null;
}

/** A left "Add a hook" at the hook point: the one that reserved the id, or before an id is known the newest there. */
function leftAddDialogOf(
  leftDialogs: readonly BoardLeftDialogDocument[],
  hookPoint: BoardHookPointNameDocument,
  reservedHookId: BoardHookIdDocument | null,
): BoardLeftDialogDocument | null {
  const atTheHookPoint = leftDialogs.filter(({ dialog }) => dialog.kind === 'add-a-hook' && dialog.hookPoint === hookPoint);
  if (reservedHookId === null) return atTheHookPoint.at(-1) ?? null;
  return atTheHookPoint.find(({ dialog }) => dialog.kind === 'add-a-hook' && dialog.reservedHookId === reservedHookId) ?? null;
}

function reservedHookIdOf(left: BoardLeftDialogDocument | null): BoardHookIdDocument | null {
  return left?.dialog.kind === 'add-a-hook' ? left.dialog.reservedHookId : null;
}

/** The dialog's identity, so a dialog for another hook, or for a new hook under another reserved id, mounts afresh. */
function dialogKeyOf(target: HookDialogTarget): string {
  return target.kind === 'edit' ? target.hook.hookId : `${target.hookPoint}:${target.reservedHookId ?? 'new'}`;
}

export interface HookEditing {
  readonly rowPartsOf:       (row: ViewRow) => PipelineRowParts | undefined;
  readonly hookPointPartsOf: (hookPoint: ViewHookPoint) => PipelineHookPointParts;
  /** The dialog while one is open, and the status line while a hook is moved by keyboard. */
  readonly dialog:           ReactNode;
  readonly statusLine:       ReactNode;
  readonly dialogIsOpen:     boolean;
  /** Opens a placed hook's dialog, as a name in the Artifacts panel does. */
  readonly openHook:         (hookId: string) => boolean;
  /** Another action on the page takes a refused move's box away. */
  readonly onOtherAction:    () => void;
}

function isHookRow(row: ViewRow): row is ViewHookRow {
  return 'hookId' in row;
}

function rowIsAt(row: ViewRow, place: BoardPipelineDraftRefusalPlaceDocument | undefined): boolean {
  const placedRow = place?.row;
  if (placedRow === null || placedRow === undefined) return false;
  if (placedRow.kind === 'hook') return placedRow.hookId === row.rowKey;
  return placedRow.kind === 'step' && placedRow.stepKey === row.rowKey;
}

/**
 * Whether a refused dialog edit falls at the dialog's own hook, so its field places the sentence; a refusal at another row stands at the
 * hook as a whole. An added hook's row is the id the forge would have issued, which no placed hook holds.
 */
function refusalFallsAtDialogHook(
  place: BoardPipelineDraftRefusalPlaceDocument | null,
  target: HookDialogTarget,
  definition: BoardPipelineRecordDefinitionDocument,
): boolean {
  const row = place?.row ?? null;
  if (row === null) return true;
  if (row.kind !== 'hook') return false;
  return target.kind === 'edit' ? row.hookId === target.hook.hookId : HookPointNameUtil.hookOf(row.hookId, definition) === null;
}

function FailureBox({ title, sentence, action }: { readonly title?: string; readonly sentence: string; readonly action?: ReactNode }) {
  return (
    <div className="board-pipeline-failure-box" role="status">
      <span className="board-pipeline-failure-box-words">
        {title === undefined ? null : <span className="board-pipeline-failure-box-title">{title}</span>}
        <span>{sentence}</span>
      </span>
      {action}
    </div>
  );
}

export function useHookEditing({
  definition, rules, choices, draftCanChange, sendEdit, updateRefusal, openApproval, instructions
}: HookEditingOptions): HookEditing {
  const painted = usePaintedPipelineScreen();
  const placedTargetOf = (hookId: BoardHookIdDocument): HookDialogTarget | null => {
    const hook = HookPointNameUtil.hookOf(hookId, definition);
    const hookPoint = HookPointModel.hookPointOfHook(hookId, definition);
    return hook === null || hookPoint === null ? null : { kind: 'edit', hook, hookPoint };
  };
  const [dialog, setDialog] = useState<HookDialogTarget | null>(() => {
    const paintedDialog = painted.hookDialog;
    if (paintedDialog === undefined) return null;
    if (paintedDialog.kind === 'add') return { kind: 'add', hookPoint: paintedDialog.hookPoint, reservedHookId: null };
    return placedTargetOf(paintedDialog.hookId);
  });
  const [reopenIsHandled, setReopenIsHandled] = useState(painted.hookDialog !== undefined);
  const reopenedHook = instructions?.reopenedHook ?? null;
  // The route names the hook once the draft is read: a placed hook opens its dialog, a reserved id the "Add a hook" that was left for its instructions.
  if (!reopenIsHandled && reopenedHook !== null) {
    setReopenIsHandled(true);
    const leftAdd = instructions?.leftDialogs.find(({ dialog: left }) => left.kind === 'add-a-hook' && left.reservedHookId === reopenedHook);
    const reopened = placedTargetOf(reopenedHook)
      ?? (leftAdd?.dialog.kind === 'add-a-hook' ? { kind: 'add' as const, hookPoint: leftAdd.dialog.hookPoint, reservedHookId: reopenedHook } : null);
    if (reopened !== null) setDialog(reopened);
  }
  const [lifted, setLifted] = useState<LiftedHook | null>(() => {
    const paintedMove = painted.hookMove;
    const hook = paintedMove === undefined ? null : HookPointNameUtil.hookOf(paintedMove.hookId, definition);
    const from = paintedMove === undefined ? null : HookPointModel.hookPointOfHook(paintedMove.hookId, definition);
    if (paintedMove === undefined || hook === null || from === null) return null;
    const offset = paintedMove.by === 'pointer' ? PAINTED_POINTER_OFFSET_PIXELS : { x: 0, y: 0 };
    const landing = HookPointModel.landingHookPointsOf(hook, definition, rules);
    return {
      hookId: hook.hookId, hookName: hook.name, from, landing, by: paintedMove.by, over: paintedMove.toHookPoint, offset,
    };
  });
  const [refusedMove, setRefusedMove] = useState<RefusedMove | null>(() => {
    const paintedRefusal = painted.refusedMove;
    const hook = paintedRefusal === undefined ? null : HookPointNameUtil.hookOf(paintedRefusal.hookId, definition);
    return paintedRefusal === undefined || hook === null ? null : { ...paintedRefusal, hookName: hook.name };
  });
  const handleToFocus = useRef<HandleToFocus | null>(null);
  const [placedByKeyboardCount, setPlacedByKeyboardCount] = useState(0);
  const [pointerStart, setPointerStart] = useState({ x: 0, y: 0 });

  // A hook placed by the keyboard is drawn anew at its hook point, so its handle takes the focus back once the draft shows it there, which
  // may be before or after the forge's answer arrives.
  useEffect(() => {
    const placed = handleToFocus.current;
    if (placed === null) return;
    const handle = document.querySelector(`[data-hook-point="${placed.hookPoint}"] [${ROW_KEY_ATTRIBUTE}="${placed.hookId}"] button[aria-roledescription="drag handle"]`);
    if (!(handle instanceof HTMLElement)) return;
    handleToFocus.current = null;
    handle.focus();
  }, [definition, placedByKeyboardCount]);

  const place = (move: LiftedHook, toHookPoint: BoardHookPointNameDocument): void => {
    setLifted(null);
    handleToFocus.current = null;
    const idsAtTarget = definition.hookPoints[toHookPoint].map((hook) => hook.hookId);
    if (!HookMoveModel.dropMoves(move, toHookPoint, idsAtTarget)) return;
    void sendEdit({ kind: 'move-hook', hookId: move.hookId, toHookPoint }, true).then((answer) => {
      if (answer.verdict === 'refused') setRefusedMove({
        hookId: move.hookId, hookName: move.hookName, toHookPoint, refusal: answer.refusal
      });
      if (answer.verdict !== 'applied' || move.by !== 'keyboard') return;
      handleToFocus.current = { hookId: move.hookId, hookPoint: toHookPoint };
      setPlacedByKeyboardCount((count) => count + 1);
    });
  };

  const pointerMove = lifted?.by === 'pointer' ? lifted : null;
  useEffect(() => {
    if (pointerMove === null) return undefined;
    const follow = (event: globalThis.PointerEvent): void => {
      setLifted((before) => (before === null ? null : { ...before, offset: { x: event.clientX - pointerStart.x, y: event.clientY - pointerStart.y } }));
    };
    const release = (): void => {
      if (pointerMove.over === null) setLifted(null);
      else place(pointerMove, pointerMove.over);
    };
    const escape = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') setLifted(null);
    };
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', release);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('keydown', escape);
    };
  });

  const liftOf = (row: ViewHookRow, by: LiftedHook['by']): LiftedHook | null => {
    const from = HookPointModel.hookPointOfHook(row.hookId, definition);
    if (from === null) return null;
    const landing = HookPointModel.landingHookPointsOf(row.hook, definition, rules);
    return {
      hookId: row.hookId, hookName: row.name, from, landing, by, over: by === 'keyboard' ? from : null, offset: { x: 0, y: 0 },
    };
  };

  const handleOf = (row: ViewHookRow) => ({
    isPressed:     lifted?.hookId === row.hookId && lifted.by === 'keyboard',
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (lifted !== null) return;
      event.preventDefault();
      setRefusedMove(null);
      setPointerStart({ x: event.clientX, y: event.clientY });
      setLifted(liftOf(row, 'pointer'));
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      const isLifted = lifted?.hookId === row.hookId && lifted.by === 'keyboard';
      const action = HookMoveModel.keyActionOf(event.key, isLifted);
      if (action === 'none') return;
      event.preventDefault();
      if (action === 'lift') {
        setRefusedMove(null);
        setLifted(liftOf(row, 'keyboard'));
      }
      if (!isLifted || lifted === null) return;
      if (action === 'up' || action === 'down') setLifted({ ...lifted, over: HookMoveModel.steppedOver(lifted, action === 'up' ? -1 : 1) });
      if (action === 'put-back') setLifted(null);
      if (action === 'place' && lifted.over !== null) place(lifted, lifted.over);
    },
  });

  const openDialog = (target: HookDialogTarget): void => {
    setRefusedMove(null);
    setDialog(target);
  };

  const openHook = (hookId: string): boolean => {
    const hook = HookPointNameUtil.hookOf(hookId, definition);
    const hookPoint = HookPointModel.hookPointOfHook(hookId, definition);
    if (!draftCanChange || hook === null || hookPoint === null) return false;
    openDialog({ kind: 'edit', hook, hookPoint });
    return true;
  };

  /** "Write" for an agent hook with no instructions yet, which "Update pipeline" refuses; else "Edit hook". */
  const hookBoxActionOf = (row: ViewHookRow) => {
    const artifacts = instructions?.boardArtifacts;
    const entry = artifacts?.state === 'read' && artifacts.reading.readingVerdict === 'readable'
      ? BoardArtifactsPanelModel.hookInstructionsOf(artifacts.reading.artifacts, 'edit', row.hookId)
      : null;
    if (instructions === undefined || entry === null || entry.contentHash !== null) return <Button label="Edit hook" compact onPress={() => openHook(row.hookId)} />;
    return (
      <Button
        label="Write"
        accessibleName={`Write ${entry.name.toLowerCase()} instructions`}
        compact
        onPress={() => instructions.openDocument({ kind: 'hook-instructions', hookId: row.hookId }, row.hookId)}
      />
    );
  };

  const updateBoxUnder = (row: ViewRow) => {
    if (updateRefusal === null || !rowIsAt(row, updateRefusal.place)) return undefined;
    const opensApproval = openApproval !== undefined && ApprovalDialogModel.isApprovalStepKey(row.rowKey);
    const action = !draftCanChange
      ? undefined
      : isHookRow(row)
        ? hookBoxActionOf(row)
        : (opensApproval ? <Button label="Edit approval" compact onPress={() => openApproval(row.rowKey)} /> : undefined);
    return <FailureBox sentence={updateRefusal.refusal} {...(action === undefined ? {} : { action })} />;
  };

  const rowPartsOf = (row: ViewRow): PipelineRowParts | undefined => {
    const below = updateBoxUnder(row);
    const refusedRing = below === undefined ? {} : { ring: 'refused' as const, below };
    if (!isHookRow(row)) return below === undefined ? undefined : refusedRing;
    const isLifted = lifted?.hookId === row.hookId;
    const isEdited = dialog?.kind === 'edit' && dialog.hook.hookId === row.hookId;
    const ring = isLifted ? 'selected' : isEdited ? 'editing' : refusedMove?.hookId === row.hookId ? 'returned' : undefined;
    if (!draftCanChange) return refusedRing;
    return {
      ...refusedRing,
      ...(ring === undefined ? {} : { ring }),
      dragHandle: handleOf(row),
      onEdit:     () => {
        const hookPoint = HookPointModel.hookPointOfHook(row.hookId, definition);
        if (hookPoint !== null) openDialog({ kind: 'edit', hook: row.hook, hookPoint });
      },
      lifted: isLifted,
      ...(isLifted && lifted.by === 'pointer' ? { offsetPixels: lifted.offset } : {}),
    };
  };

  const hookPointPartsOf = (hookPoint: ViewHookPoint): PipelineHookPointParts => {
    const refusedHere = refusedMove?.toHookPoint === hookPoint.hookPoint ? refusedMove : null;
    const above = refusedHere === null
      ? undefined
      : (
        <FailureBox
          title={HookMoveModel.refusedMoveTitleOf(refusedHere.hookName, hookPoint.name)}
          sentence={refusedHere.refusal}
          action={<IconButton glyph="close" accessibleName="Dismiss" onPress={() => setRefusedMove(null)} />}
        />
      );
    const mayLand = lifted !== null && lifted.landing.includes(hookPoint.hookPoint);
    const dropIsShown = mayLand && (lifted.by === 'pointer' || lifted.over === hookPoint.hookPoint);
    const drop = dropIsShown
      ? (
        <div
          className="board-pipeline-hook-point-drop"
          aria-hidden="true"
          data-drop-hook-point={hookPoint.hookPoint}
          onPointerOver={() => setLifted((before) => (before === null ? null : { ...before, over: hookPoint.hookPoint }))}
          onPointerOut={() => setLifted((before) => (before?.over === hookPoint.hookPoint ? { ...before, over: null } : before))}
        >
          Move here
        </div>
      )
      : null;
    const add = draftCanChange && !hookPoint.isDormant
      ? (
        <span className="board-pipeline-hook-point-add">
          <Button
            label="Add a hook"
            accessibleName={`Add a hook ${hookPoint.name}`}
            emphasis="ghost"
            compact
            leading={<Icon name="plus" label={null} />}
            onPress={() => openDialog({ kind: 'add', hookPoint: hookPoint.hookPoint, reservedHookId: null })}
          />
        </span>
      )
      : null;
    return { ...(above === undefined ? {} : { above }), below: <>{drop}{add}</> };
  };

  const keyboardMove = lifted?.by === 'keyboard' ? lifted : null;
  const statusLine = keyboardMove === null
    ? null
    : (
      <p className="board-pipeline-edit-moving" role="status" aria-live="polite">
        {HookMoveModel.statusLineOf(keyboardMove.hookName)}
        <span className="board-pipeline-visually-hidden">
          {` ${HookMoveModel.placeLineOf(keyboardMove, keyboardMove.over === null ? '' : HookPointNameUtil.hookPointNameOf(keyboardMove.over, definition))}`}
        </span>
      </p>
    );

  const sendFromDialog = async (edit: BoardPipelineDraftEditDocument): Promise<HookEditAnswer> => {
    const answer = await sendEdit(edit, true);
    if (answer.verdict === 'applied') return { verdict: 'applied' };
    if (answer.verdict === 'not-sent') return { verdict: 'not-sent' };
    const fallsAtThisHook = dialog !== null && refusalFallsAtDialogHook(answer.place, dialog, definition);
    return { verdict: 'refused', refusal: answer.refusal, field: fallsAtThisHook ? answer.place?.field ?? null : null };
  };

  const paintedForm = painted.hookDialog === undefined
    ? undefined
    : painted.hookDialog.kind === 'add'
      ? (painted.hookDialog.workDoneBy === undefined ? undefined : { workDoneBy: painted.hookDialog.workDoneBy })
      : (painted.hookDialog.changesTheCode === true ? { getsTheCode: true, changesTheCode: true } : undefined);
  const leftDialogsNow = instructions?.leftDialogs ?? [];
  const leftDialog = dialog === null
    ? null
    : (dialog.kind === 'edit' ? leftHookDialogOf(leftDialogsNow, dialog.hook.hookId) : leftAddDialogOf(leftDialogsNow, dialog.hookPoint, dialog.reservedHookId));
  // A new "Add a hook" where one was left at its hook point is that one again, under the id forge reserved for its instructions.
  const shownDialog = dialog?.kind === 'add' && dialog.reservedHookId === null && leftDialog !== null
    ? { ...dialog, reservedHookId: reservedHookIdOf(leftDialog) }
    : dialog;
  const closeDialog = (): void => {
    if (leftDialog !== null) void instructions?.sendCommand(EditModeModel.dialogDropCommandOf(leftDialog.dialog));
    setDialog(null);
  };
  const instructionsEntryOf = (hookId: BoardHookIdDocument | null, { boardArtifacts }: HookInstructionsSurroundings) => (
    hookId !== null && boardArtifacts.state === 'read' && boardArtifacts.reading.readingVerdict === 'readable'
      ? BoardArtifactsPanelModel.hookInstructionsOf(boardArtifacts.reading.artifacts, 'edit', hookId)
      : null
  );
  const instructionsActionsOf = (target: HookDialogTarget, surroundings: HookInstructionsSurroundings) => {
    const hookId = target.kind === 'edit' ? target.hook.hookId : target.reservedHookId;
    const entry = instructionsEntryOf(hookId, surroundings);
    return {
      hasText:        entry !== null && entry.contentHash !== null,
      deliveredNames: entry?.deliveredNames ?? null,
      onOpen:         (unsavedEdit: BoardPipelineDraftEditDocument) => {
        if (target.kind === 'edit') {
          void surroundings.sendCommand(EditModeModel.dialogLeaveCommandOf(hookOriginOf(target.hook.hookId), unsavedEdit)).then((wasLeft) => {
            if (wasLeft) surroundings.openDocument({ kind: 'hook-instructions', hookId: target.hook.hookId }, target.hook.hookId);
          });
          return;
        }
        const origin = { kind: 'add-a-hook', hookPoint: target.hookPoint, reservedHookId: target.reservedHookId } as const;
        void surroundings.leaveDialog(EditModeModel.dialogLeaveCommandOf(origin, unsavedEdit)).then((left) => {
          // The forge reserves the new hook's id the first time "Add a hook" is left, so its instructions are written under it.
          const reservedHookId = reservedHookIdOf(left === null ? null : leftAddDialogOf(left, target.hookPoint, target.reservedHookId));
          if (reservedHookId !== null) surroundings.openDocument({ kind: 'hook-instructions', hookId: reservedHookId }, reservedHookId);
        });
      },
    };
  };
  const leftHook = leftDialog === null || shownDialog === null
    ? null
    : (shownDialog.kind === 'edit'
      ? LeftDialogEditUtil.hookFieldsOf(leftDialog.unsavedEdit, shownDialog.hook.hookId, rules)
      : LeftDialogEditUtil.addedHookFieldsOf(leftDialog.unsavedEdit, shownDialog.hookPoint, rules));
  const formAtMount = leftHook === null ? undefined : HookDialogModel.formOf(leftHook, rules);
  const dialogElement = shownDialog === null
    ? null
    : (
      <HookDialog
        key={`${dialogKeyOf(shownDialog)}:${formAtMount === undefined ? 'as-placed' : 'as-left'}`}
        target={shownDialog}
        definition={definition}
        rules={rules}
        choices={choices}
        onSend={sendFromDialog}
        onClose={closeDialog}
        {...(paintedForm === undefined ? {} : { paintedForm })}
        {...(instructions === undefined ? {} : { instructions: instructionsActionsOf(shownDialog, instructions) })}
        {...(formAtMount === undefined ? {} : { formAtMount })}
      />
    );

  return {
    rowPartsOf,
    hookPointPartsOf,
    dialog:        dialogElement,
    statusLine,
    dialogIsOpen:  dialog !== null,
    openHook,
    onOtherAction: () => setRefusedMove(null),
  };
}
