/**
 * The setup's Pipeline step: edit mode over the setup's draft. The title with its "?" and the tag "Proposed", the panels' buttons, the
 * phases as `DraftEditing` draws them with a ring on each row an open question is about; the footer with "Back", "Draft saved", what holds
 * Continue back and "Continue to apply"; the pipeline agent's panel at the right, whose place a side panel takes while it is open.
 */
import { type ReactNode, useState } from 'react';

import type { BoardPipelineSetupDocument }                                                from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupQuestionSubjectDocument }                                         from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineDraftStandingDocument, BoardPipelineRecordDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  ActionBar,
  Button,
  Tag,
  Text,
  Toggletip
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                                from '../../../@types/BoardServices.ts';
import { type BoardClock, useTickingNow }                         from '../../../shared/BoardClock.ts';
import { useControlCommand }                                      from '../../../shared/commands/ControlCommandSender.ts';
import type { PipelineReturn }                                    from '../../../shared/routing/BoardDocumentRoute.ts';
import { TimeUtil }                                               from '../../../utils/TimeUtil.ts';
import { PipelinePanel }                                          from '../PipelinePanel.tsx';
import type { PipelineViewFacts }                                 from '../PipelineViewModel.ts';
import { AgentSessionModel }                                      from '../agent-panel/AgentSessionModel.ts';
import { PipelineAgentPanel }                                     from '../agent-panel/PipelineAgentPanel.tsx';
import { type ShownDraftReading, useDraftEditing, useShownDraft } from '../edit/DraftEditing.tsx';
import { EditModeModel }                                          from '../edit/EditModeModel.ts';
import { PipelineSidePanelButtons, usePipelineSidePanels }        from '../panels/PipelineSidePanels.tsx';
import {
  ABOUT_THE_PIPELINE,
  PIPELINE_STEP_TITLE,
  type PipelineAgentState,
  PipelineStepModel
} from './PipelineStepModel.ts';

/** What the pipeline agent's panel offers the step: a question's subject shown on the page, and the question the Gates panel asked to see. */
export interface PipelineAgentPanelTargets {
  /** Shows a row the subject names with its Details open, or the Gates panel at its gate. */
  readonly showSubject:       (subject: BoardSetupQuestionSubjectDocument) => void;
  /** The question "see the question" asked for, to bring into view; `null` for none. */
  readonly focusedQuestionId: string | null;
}

export interface PipelineStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
  /** The dialog or panel the route reopens, as the editor of a board document leads back; `null` for none. */
  readonly pipelineReturn:   PipelineReturn | null;
  /** The pipeline agent's panel in the right column; absent, the step draws today's conversation of the agent. */
  readonly agentPanel?:      (targets: PipelineAgentPanelTargets) => ReactNode;
}

interface StepLayoutProps {
  readonly setup:        BoardPipelineSetupDocument;
  readonly panelButtons: ReactNode;
  readonly main:         ReactNode;
  /** The agent's panel, or the side panel open in its place, and the dialogs. */
  readonly aside:        ReactNode;
  readonly statusLine:   ReactNode;
  readonly draftIsSaved: boolean;
  /** "Not changed: " with forge's sentence of an edit refused where no dialog or row draws it; `null` for none. */
  readonly editFailure:  string | null;
}

function StepFooter({ setup, draftIsSaved, editFailure }: Pick<StepLayoutProps, 'setup' | 'draftIsSaved' | 'editFailure'>) {
  const { setupId } = setup.record;
  const back = useControlCommand(PipelineStepModel.openStepCommandOf(setupId, 'constitution'));
  const holdText = PipelineStepModel.holdTextOf(setup.continueHold);
  const proceed = useControlCommand(holdText === null ? PipelineStepModel.continueCommandOf(setupId) : null);
  const refusal = proceed.refusal ?? back.refusal ?? editFailure;
  return (
    <ActionBar
      label="The setup's step"
      start={(
        <>
          <Button label="Back" disabled={!back.enabled} busy={back.isSending} onPress={() => void back.send()} />
          {draftIsSaved ? <Text muted>Draft saved</Text> : null}
        </>
      )}
      end={(
        <>
          {refusal === null ? null : <span className="board-pipeline-edit-failure" role="status">{refusal}</span>}
          {holdText === null ? null : <Text muted>{holdText}</Text>}
          <Button
            label="Continue to apply"
            emphasis="primary"
            disabled={holdText !== null || !proceed.enabled}
            busy={proceed.isSending}
            onPress={() => void proceed.send()}
          />
        </>
      )}
    />
  );
}

function StepLayout({
  setup, panelButtons, main, aside, statusLine, draftIsSaved, editFailure
}: StepLayoutProps) {
  return (
    <div className="board-pipeline-view" data-setup-step="pipeline">
      <div className="board-pipeline-view-main">
        <div className="board-pipeline-edit-head">
          <Text typeRole="display" element="h2">{PIPELINE_STEP_TITLE}</Text>
          <Toggletip label="About the pipeline">{ABOUT_THE_PIPELINE}</Toggletip>
          <Tag tone="neutral" text="Proposed" />
          {panelButtons}
        </div>
        {main}
      </div>
      <div className="board-pipeline-view-footer">
        <StepFooter setup={setup} draftIsSaved={draftIsSaved} editFailure={editFailure} />
        {statusLine}
      </div>
      {aside}
    </div>
  );
}

interface AgentColumnProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
  readonly agentState:       PipelineAgentState;
}

/** Today's conversation of the pipeline agent, its head saying its state. */
function DefaultAgentPanel({
  facts, setup, followTranscript, clock, agentState
}: AgentColumnProps) {
  const now = useTickingNow(clock, false);
  return (
    <PipelinePanel label="Pipeline agent" title="Pipeline agent" status={PipelineStepModel.panelStatusOf(agentState)}>
      <PipelineAgentPanel
        setup={setup}
        step="pipeline"
        followTranscript={followTranscript}
        todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
        composerPlaceholder="Ask for a change, or ask why"
        jobs={facts.jobs}
      />
    </PipelinePanel>
  );
}

interface ProposedPipelineProps extends PipelineStepProps {
  readonly shownDraft: ShownDraftReading;
  /** The draft's definition as last read, kept while a newer revision is read. */
  readonly definition: BoardPipelineRecordDefinitionDocument;
  readonly agentState: PipelineAgentState;
}

/** The step over a draft that can be read: its phases, dialogs and panels, each change one edit of the draft. */
function ProposedPipeline(props: ProposedPipelineProps) {
  const {
    facts, setup, pipelineReturn, agentPanel, shownDraft, definition, agentState
  } = props;
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);
  const editing = useDraftEditing({
    facts,
    pipelineReturn,
    shownDraft,
    definition,
    updateRefusal: null,
    editsAreHeld:  false,
    onEditSent:    () => setFocusedQuestionId(null),
    setup:         {
      agentStateText:  PipelineStepModel.agentStateTextOf(agentState),
      questionRowKeys: PipelineStepModel.questionRowKeysOf(setup.record.questions),
      onSeeQuestion:   (gateId) => setFocusedQuestionId(PipelineStepModel.gateQuestionIdOf(setup.record.questions, gateId)),
    },
  });
  const targets: PipelineAgentPanelTargets = {
    focusedQuestionId,
    showSubject: (subject) => {
      if (subject.kind === 'node') editing.revealRow(subject.reference);
      const gateId = subject.kind === 'gate' ? PipelineStepModel.gateIdOf(subject.reference) : null;
      if (gateId !== null) editing.revealGate(gateId);
    },
  };
  const agentColumn = editing.shownPanel === null ? (agentPanel?.(targets) ?? <DefaultAgentPanel {...props} />) : null;
  return (
    <StepLayout
      setup={setup}
      panelButtons={<PipelineSidePanelButtons panels={editing.panels} />}
      main={editing.main}
      aside={<>{agentColumn}{editing.overlays}</>}
      statusLine={editing.statusLine}
      draftIsSaved
      editFailure={EditModeModel.footerFailureOf('edit', editing.refusalIsInPlace ? null : editing.edits.refusal, null)}
    />
  );
}

/** The step before the setup's draft can be read: the agent's panel beside the line that says why no pipeline stands yet. */
function WaitingForTheDraft(props: PipelineStepProps & { readonly shownDraft: ShownDraftReading; readonly agentState: PipelineAgentState }) {
  const { setup, agentPanel, shownDraft } = props;
  const panels = usePipelineSidePanels();
  const { shown, draftReading, draftReadFailed } = shownDraft;
  const line = shown.state === 'unreadable'
    ? `The draft cannot be read: ${shown.reason}.`
    : (draftReadFailed && draftReading.state === 'failed' ? draftReading.sentence : (shown.state === 'to-read' ? 'Reading the draft…' : 'The agent is still proposing'));
  return (
    <StepLayout
      setup={setup}
      panelButtons={<PipelineSidePanelButtons panels={panels} disabled />}
      main={<p className="board-pipeline-edit-notice" role="status">{line}</p>}
      aside={agentPanel?.({ showSubject: () => undefined, focusedQuestionId: null }) ?? <DefaultAgentPanel {...props} />}
      statusLine={null}
      draftIsSaved={false}
      editFailure={null}
    />
  );
}

/** The setup's draft is the one draft; in setup no version is applied, so it is shown from its first read. */
function setupStandingOf(standing: BoardPipelineDraftStandingDocument): BoardPipelineDraftStandingDocument {
  return standing.readingVerdict === 'readable' && standing.draft.purpose !== 'setup' ? { readingVerdict: 'absent' } : standing;
}

export function PipelineStep(props: PipelineStepProps) {
  const { facts, setup } = props;
  const shownDraft = useShownDraft(setupStandingOf(facts.pipeline.record.draft), null);
  const agentState = PipelineStepModel.agentStateOf(setup, AgentSessionModel.setupSessionStateOf(setup, facts.jobs));
  const [lastDefinition, setLastDefinition] = useState<BoardPipelineRecordDefinitionDocument | null>(null);
  const shownDefinition = shownDraft.shown.state === 'shown' ? shownDraft.shown.draft.definition : null;
  // The agent changes the draft as it proposes, so the rows stay drawn while each newer revision is read.
  if (shownDefinition !== null && shownDefinition !== lastDefinition) setLastDefinition(shownDefinition);
  const definition = shownDefinition ?? (shownDraft.shown.state === 'to-read' ? lastDefinition : null);
  if (definition === null) return <WaitingForTheDraft {...props} shownDraft={shownDraft} agentState={agentState} />;
  return <ProposedPipeline {...props} shownDraft={shownDraft} definition={definition} agentState={agentState} />;
}
