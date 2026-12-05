/**
 * The pipeline agent's panel beside the setup's steps one to four: its head with the agent's state, the step's questions above the
 * conversation, the activity line while it works, the failure with "Start again" once it ended, and the composer with its chip. Apply has
 * none.
 */
import type { BoardPipelineSetupDocument, BoardSetupQuestionSubjectDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                                                from '../../../../@types/board/BoardVocabulary.ts';
import {
  Callout,
  Text,
  TypingIndicator,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                                             from '../../../@types/BoardServices.ts';
import { ChatThread }                                                          from '../../../conversation/ChatThread.tsx';
import { useTranscript }                                                       from '../../../conversation/TranscriptLog.tsx';
import { CommandButton }                                                       from '../../../shared/commands/CommandButton.tsx';
import { PipelinePanel, PipelinePanelBody, PipelinePanelFoot }                 from '../PipelinePanel.tsx';
import { PIPELINE_AGENT_SPEAKER, PipelineAgentPanelModel }                     from './PipelineAgentPanelModel.ts';
import { SetupAgentComposer }                                                  from './SetupAgentComposer.tsx';
import { SetupAgentPanelModel, type SetupAgentHeadState, type SetupAgentJobs } from './SetupAgentPanelModel.ts';
import { SetupAgentQuestion }                                                  from './SetupAgentQuestion.tsx';
import type { SetupComposerChip }                                              from './SetupComposerChip.ts';

export interface SetupAgentPanelProps {
  readonly setup:              BoardPipelineSetupDocument;
  /** The step shown, whose questions the panel asks. */
  readonly step:               BoardSetupStep;
  readonly boardJobs:          SetupAgentJobs;
  readonly followTranscript:   TranscriptFollower;
  readonly todayCalendarDate:  string;
  /** Opens a question's subject where the step shows it. */
  readonly onOpenSubject?:     (subject: BoardSetupQuestionSubjectDocument) => void;
  /** The question the step asked to bring into view; `null` for none. */
  readonly focusedQuestionId?: string | null;
  /** Told of a message sent with its chip. */
  readonly onChipSent?:        (chip: SetupComposerChip) => void;
  /** A subject's name as the step shows it; `null` falls back to the panel's own naming. */
  readonly subjectNameOf?:     (subject: BoardSetupQuestionSubjectDocument) => string | null;
}

function AgentFailure({ setupId, step }: { readonly setupId: string; readonly step: BoardSetupStep }) {
  const words = SetupAgentPanelModel.failureWordsOf(step);
  return (
    <Callout tone="error" actions={<CommandButton label="Start again" command={SetupAgentPanelModel.startAgainCommandOf(setupId)} />}>
      <Text element="p">{words.happened}</Text>
      <Text element="p">{words.kept}</Text>
    </Callout>
  );
}

interface ConversationProps {
  readonly agentJobId:        string;
  readonly followTranscript:  TranscriptFollower;
  readonly todayCalendarDate: string;
  readonly headState:         SetupAgentHeadState;
}

function Conversation({
  agentJobId, followTranscript, todayCalendarDate, headState
}: ConversationProps) {
  const { entries, historyKey } = useTranscript(agentJobId, followTranscript);
  const turns = PipelineAgentPanelModel.chatTurnsOf(entries, agentJobId, todayCalendarDate);
  const activityLine = SetupAgentPanelModel.agentHasEnded(headState) ? null : PipelineAgentPanelModel.activityLineOf(entries);
  return (
    <section aria-label="Conversation">
      <View gap="eight">
        <Text typeRole="title" element="h4">Conversation</Text>
        {turns.length === 0 ? null : <ChatThread label={`Conversation of ${agentJobId}`} turns={turns} renderDecision={() => null} historyKey={historyKey} />}
        {activityLine === null ? null : <TypingIndicator text={activityLine} accessibleName={`${PIPELINE_AGENT_SPEAKER} is working`} />}
      </View>
    </section>
  );
}

export function SetupAgentPanel({
  setup, step, boardJobs, followTranscript, todayCalendarDate, onOpenSubject, focusedQuestionId = null, onChipSent, subjectNameOf
}: SetupAgentPanelProps) {
  const { record } = setup;
  const headState = SetupAgentPanelModel.headStateOf(setup, step, boardJobs);
  const questions = record.questions.filter((question) => question.step === step);
  return (
    <PipelinePanel label={PIPELINE_AGENT_SPEAKER} title={PIPELINE_AGENT_SPEAKER} status={SetupAgentPanelModel.panelStatusOf(headState)}>
      <PipelinePanelBody followsEnd>
        {headState.kind === 'not-started' ? <Text muted element="p">{SetupAgentPanelModel.notStartedLine}</Text> : null}
        {questions.map((question) => (
          <SetupAgentQuestion
            key={question.questionId}
            setupId={record.setupId}
            question={question}
            findings={record.findings}
            isFocused={question.questionId === focusedQuestionId}
            {...(onOpenSubject === undefined ? {} : { onOpenSubject })}
            {...(subjectNameOf === undefined ? {} : { subjectNameOf })}
          />
        ))}
        {record.agentJobId === null ? null : (
          <Conversation agentJobId={record.agentJobId} followTranscript={followTranscript} todayCalendarDate={todayCalendarDate} headState={headState} />
        )}
        {SetupAgentPanelModel.agentHasEnded(headState) ? <AgentFailure setupId={record.setupId} step={SetupAgentPanelModel.workStepOf(record, step)} /> : null}
      </PipelinePanelBody>
      <PipelinePanelFoot>
        <SetupAgentComposer
          agentJobId={record.agentJobId}
          isOpen={SetupAgentPanelModel.composerIsOpen(headState)}
          {...(onChipSent === undefined ? {} : { onChipSent })}
        />
      </PipelinePanelFoot>
    </PipelinePanel>
  );
}
