/**
 * The setup's Pipeline step: edit mode over the setup's draft, with the frame's head ("Proposed" and the panels' buttons in its title row)
 * and footer, a ring on each row an open question is about, and the agent's panel at the right, whose place a side panel takes while open.
 * A question's subject opens its row, or the Gates panel at its gate.
 */
import { type ReactNode, useState } from 'react';

import type { BoardPipelineSetupDocument }                                                from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupQuestionSubjectDocument }                                         from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineDraftStandingDocument, BoardPipelineRecordDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { Tag }                                                                            from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                                                        from '../../../@types/BoardServices.ts';
import { useTickingNow }                                                                  from '../../../shared/BoardClock.ts';
import type { PipelineReturn }                                                            from '../../../shared/routing/BoardDocumentRoute.ts';
import { TimeUtil }                                                                       from '../../../utils/TimeUtil.ts';
import type { PipelineViewFacts }                                                         from '../PipelineViewModel.ts';
import { SetupAgentPanel }                                                                from '../agent-panel/SetupAgentPanel.tsx';
import { SetupAgentPanelModel }                                                           from '../agent-panel/SetupAgentPanelModel.ts';
import { type ShownDraftReading, useDraftEditing, useShownDraft }                         from '../edit/DraftEditing.tsx';
import { EditModeModel }                                                                  from '../edit/EditModeModel.ts';
import { PipelineSidePanelButtons, usePipelineSidePanels }                                from '../panels/PipelineSidePanels.tsx';
import { PipelineStepModel }                                                              from './PipelineStepModel.ts';
import { SetupFooter }                                                                    from './SetupFooter.tsx';
import { type SetupFrameSurroundings, SetupStepHead }                                     from './SetupFrame.tsx';
import { SetupFrameModel }                                                                from './SetupFrameModel.ts';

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
  readonly frame:            SetupFrameSurroundings;
  readonly followTranscript: TranscriptFollower;
  /** The dialog or panel the route reopens, as the editor of a board document leads back; `null` for none. */
  readonly pipelineReturn:   PipelineReturn | null;
}

interface StepLayoutProps {
  readonly setup:        BoardPipelineSetupDocument;
  readonly frame:        SetupFrameSurroundings;
  readonly panelButtons: ReactNode;
  readonly main:         ReactNode;
  /** The agent's panel, or the side panel open in its place, and the dialogs. */
  readonly aside:        ReactNode;
  readonly statusLine:   ReactNode;
  readonly draftIsSaved: boolean;
  /** Forge's sentence of an edit refused where no dialog or row draws it; `null` for none. */
  readonly editFailure:  string | null;
}

function StepLayout({
  setup, frame, panelButtons, main, aside, statusLine, draftIsSaved, editFailure
}: StepLayoutProps) {
  return (
    <section className="board-pipeline-view" data-setup-step="pipeline" data-setup-frame-step="pipeline" aria-label={SetupFrameModel.questionOf('pipeline')}>
      <div className="board-pipeline-view-main">
        <SetupStepHead
          setup={setup}
          step="pipeline"
          clock={frame.clock}
          timestampSlices={frame.timestampSlices}
          titleTag={<Tag tone="neutral" text="Proposed" />}
          titleEnd={panelButtons}
        />
        {frame.notice}
        {main}
      </div>
      <div className="board-pipeline-view-footer">
        <SetupFooter
          setup={setup}
          shownStep="pipeline"
          agentDisplayName={frame.agentDisplayName}
          draftIsSaved={draftIsSaved}
          notice={editFailure === null ? null : <span className="board-pipeline-edit-failure" role="status">{editFailure}</span>}
        />
        {statusLine}
      </div>
      {aside}
    </section>
  );
}

interface AgentColumnProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly frame:            SetupFrameSurroundings;
  readonly followTranscript: TranscriptFollower;
  readonly targets:          PipelineAgentPanelTargets;
  /** The draft as last read, whose rows and gates name a question's subject; `null` before it is read. */
  readonly definition:       BoardPipelineRecordDefinitionDocument | null;
}

/** The pipeline agent's panel at the step, its subject links opening the rows and gates the page shows. */
function AgentColumn({
  facts, setup, frame, followTranscript, targets, definition
}: AgentColumnProps) {
  const now = useTickingNow(frame.clock, false);
  return (
    <SetupAgentPanel
      setup={setup}
      step="pipeline"
      boardJobs={{ jobs: facts.jobs, endedJobs: facts.endedJobs }}
      followTranscript={followTranscript}
      todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
      onOpenSubject={targets.showSubject}
      focusedQuestionId={targets.focusedQuestionId}
      subjectNameOf={(subject) => (definition === null ? null : PipelineStepModel.subjectNameOf(subject, definition))}
    />
  );
}

interface ProposedPipelineProps extends PipelineStepProps {
  readonly shownDraft: ShownDraftReading;
  /** The draft's definition as last read, kept while a newer revision is read. */
  readonly definition: BoardPipelineRecordDefinitionDocument;
}

/** The step over a draft that can be read: its phases, dialogs and panels, each change one edit of the draft. */
function ProposedPipeline(props: ProposedPipelineProps) {
  const {
    facts, setup, frame, pipelineReturn, shownDraft, definition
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
      agentStateText:  SetupAgentPanelModel.headWordsOf(SetupAgentPanelModel.headStateOf(setup, 'pipeline', { jobs: facts.jobs, endedJobs: facts.endedJobs })),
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
  const agentColumn = editing.shownPanel === null ? <AgentColumn {...props} targets={targets} definition={definition} /> : null;
  return (
    <StepLayout
      setup={setup}
      frame={frame}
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
function WaitingForTheDraft(props: PipelineStepProps & { readonly shownDraft: ShownDraftReading }) {
  const { setup, frame, shownDraft } = props;
  const panels = usePipelineSidePanels();
  const { shown, draftReading, draftReadFailed } = shownDraft;
  const line = shown.state === 'unreadable'
    ? `The draft cannot be read: ${shown.reason}.`
    : (draftReadFailed && draftReading.state === 'failed' ? draftReading.sentence : (shown.state === 'to-read' ? 'Reading the draft…' : 'The agent is still proposing'));
  return (
    <StepLayout
      setup={setup}
      frame={frame}
      panelButtons={<PipelineSidePanelButtons panels={panels} disabled />}
      main={<p className="board-pipeline-edit-notice" role="status">{line}</p>}
      aside={<AgentColumn {...props} targets={{ showSubject: () => undefined, focusedQuestionId: null }} definition={null} />}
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
  const { facts } = props;
  const shownDraft = useShownDraft(setupStandingOf(facts.pipeline.record.draft), null);
  const [lastDefinition, setLastDefinition] = useState<BoardPipelineRecordDefinitionDocument | null>(null);
  const shownDefinition = shownDraft.shown.state === 'shown' ? shownDraft.shown.draft.definition : null;
  // The agent changes the draft as it proposes, so the rows stay drawn while each newer revision is read.
  if (shownDefinition !== null && shownDefinition !== lastDefinition) setLastDefinition(shownDefinition);
  const definition = shownDefinition ?? (shownDraft.shown.state === 'to-read' ? lastDefinition : null);
  if (definition === null) return <WaitingForTheDraft {...props} shownDraft={shownDraft} />;
  return <ProposedPipeline {...props} shownDraft={shownDraft} definition={definition} />;
}
