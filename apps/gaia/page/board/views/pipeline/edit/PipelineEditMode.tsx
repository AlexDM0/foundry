/**
 * Edit mode: the draft, or a copy of the applied version until the first change opens one. The head's title, the draft's tag and the
 * panels' buttons over the draft as `DraftEditing` draws it; the footer with "More for this pipeline", "Discard changes", which asks in
 * place, and "Update pipeline", refused at a row.
 */
import { useEffect, useRef, useState } from 'react';
import type {
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineVersionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  ActionBar,
  Button,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardClock }                              from '../../../shared/BoardClock.ts';
import { CommandButton }                                from '../../../shared/commands/CommandButton.tsx';
import { useControlCommandSequence }                    from '../../../shared/commands/ControlCommandSender.ts';
import type { PipelineReturn }                          from '../../../shared/routing/BoardDocumentRoute.ts';
import { useBoardNavigation }                           from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                                     from '../../../utils/TimeUtil.ts';
import { MoreForThisPipelineMenu }                      from '../MoreForThisPipelineMenu.tsx';
import { usePaintedPipelineScreen, useVersionsReading } from '../PipelineRecordReading.ts';
import { PipelineViewModel, type PipelineViewFacts }    from '../PipelineViewModel.ts';
import type { UpdateRefusalAtRow }                      from '../hooks/HookEditing.tsx';
import { PipelineSidePanelButtons }                     from '../panels/PipelineSidePanels.tsx';
import type { StampSurroundings }                       from '../view/ViewModeModel.ts';
import { draftLeftBy, useDraftEditing, useShownDraft }  from './DraftEditing.tsx';
import { EditModeModel }                                from './EditModeModel.ts';

const PAGE_TITLE = 'Your pipeline';

export interface PipelineEditModeProps {
  readonly facts:          PipelineViewFacts;
  readonly clock:          BoardClock;
  /** The panel or dialog the route reopens, as the editor of a board document leads back; `null` for none. */
  readonly pipelineReturn: PipelineReturn | null;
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

interface ReadableEditModeProps {
  readonly facts:          PipelineViewFacts;
  readonly pipelineReturn: PipelineReturn | null;
  readonly applied:        BoardPipelineVersionDocument;
  readonly standing:       BoardPipelineDraftStandingDocument;
  readonly surroundings:   StampSurroundings;
}

/** A refusal of "Update pipeline" the pipeline can draw at a row: one at a step or a hook. */
function updateRefusalAtRowOf(refusal: string, place: BoardPipelineDraftRefusalPlaceDocument | null): UpdateRefusalAtRow | null {
  const row = place?.row;
  if (place === null || row === null || row === undefined || (row.kind !== 'step' && row.kind !== 'hook')) return null;
  return { refusal, place };
}

function ReadableEditMode({
  facts, pipelineReturn, applied, standing, surroundings
}: ReadableEditModeProps) {
  const navigateTo = useBoardNavigation();
  const painted = usePaintedPipelineScreen();
  const [lastSent, setLastSent] = useState<'edit' | 'update'>(painted.updateRefusal === undefined ? 'edit' : 'update');
  const [discardIsAsked, setDiscardIsAsked] = useState(painted.discardIsAsked ?? false);
  const shownDraft = useShownDraft(standing, applied.versionNumber);
  const { shown } = shownDraft;
  const versions = useVersionsReading(String(applied.versionNumber));
  const [updateRefusal, setUpdateRefusal] = useState<UpdateRefusalAtRow | null>(painted.updateRefusal ?? null);
  const update = useControlCommandSequence({
    onApplied: (result) => {
      // An update whose board artifacts wait for the main line's commit answers the draft, and edit mode stays to show it waiting.
      const leftDraft = draftLeftBy(result);
      if (leftDraft === undefined || leftDraft === null) navigateTo(PipelineViewModel.liveRoute);
      else shownDraft.keepDraftLeft(leftDraft);
    },
    onRefusedHere: (refusal, place) => setUpdateRefusal(updateRefusalAtRowOf(refusal, place)),
  });
  const definition = shown.state === 'shown' ? shown.draft.definition : applied.definition;
  const editing = useDraftEditing({
    facts,
    pipelineReturn,
    shownDraft,
    definition,
    updateRefusal,
    editsAreHeld: update.isSending,
    onEditSent:   () => {
      setLastSent('edit');
      setUpdateRefusal(null);
    },
  });
  const buttons = EditModeModel.primaryButtonsOf(shown, update.isSending || editing.edits.isSending);
  const [versionAnUpdateWaitsOn, setVersionAnUpdateWaitsOn] = useState<number | null>(null);
  const versionWaitedOn = EditModeModel.versionAnUpdateWaitsOnOf(shown, applied.versionNumber, versionAnUpdateWaitsOn);
  if (versionWaitedOn !== versionAnUpdateWaitsOn) setVersionAnUpdateWaitsOn(versionWaitedOn);
  const waitedUpdateLanded = versionWaitedOn !== null && applied.versionNumber > versionWaitedOn;
  useEffect(() => {
    if (waitedUpdateLanded) navigateTo(PipelineViewModel.liveRoute);
  }, [waitedUpdateLanded, navigateTo]);
  const { dialogIsOpen } = editing;
  const sendUpdate = (): void => {
    setLastSent('update');
    setUpdateRefusal(null);
    editing.onOtherAction();
    void update.sendCommands([EditModeModel.updateCommand]);
  };
  const updateRequest = shown.state === 'shown' ? shown.draft.updateRequest : null;
  const updateRequestLine = EditModeModel.updateRequestLineOf(updateRequest);
  const updateIsRefused = updateRequest?.state === 'refused';
  const footerLine = EditModeModel.footerFailureOf(
    lastSent,
    lastSent === 'update' ? update.refusal ?? updateRefusal?.refusal ?? null : (editing.refusalIsInPlace ? null : editing.edits.refusal),
    lastSent === 'update' && updateRefusal !== null ? EditModeModel.rowNameOf(updateRefusal.place, definition) : null,
  );
  return (
    <>
      <div className="board-pipeline-view-main">
        <div className="board-pipeline-edit-head">
          <Text typeRole="display" element="h2">{PAGE_TITLE}</Text>
          <Tag tone="neutral" text={EditModeModel.draftTagOf(shown, applied.versionNumber)} />
          <PipelineSidePanelButtons panels={editing.panels} />
        </div>
        {editing.main}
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
                      editing.onOtherAction();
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
        {editing.statusLine}
      </div>
      {editing.overlays}
    </>
  );
}

/** Edit mode is picked only for a readable applied version. */
export function PipelineEditMode({ facts, clock, pipelineReturn }: PipelineEditModeProps) {
  const { appliedVersion, draft } = facts.pipeline.record;
  if (appliedVersion.readingVerdict !== 'readable') return null;
  const surroundings: StampSurroundings = { now: clock.now(), slices: TimeUtil.timestampSlicesOf(facts) };
  return (
    <div className="board-pipeline-view">
      <ReadableEditMode
        facts={facts}
        pipelineReturn={pipelineReturn}
        applied={appliedVersion.version}
        standing={draft}
        surroundings={surroundings}
      />
    </div>
  );
}
