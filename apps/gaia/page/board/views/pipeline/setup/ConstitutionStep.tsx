/**
 * The constitution step: its question over the editor of the draft's `forge/constitution.md`, with no sources and no readers, beside the
 * pipeline agent's panel. The board's shell hands the editor in, since the editor is the documents view's; the setup's frame takes the
 * step's place once it routes the five steps.
 */
import type { ReactNode }                  from 'react';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  Button,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                      from '../../../@types/BoardServices.ts';
import { type BoardClock, useTickingNow }               from '../../../shared/BoardClock.ts';
import { CommandButton }                                from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf, useBoardNavigation }           from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                                     from '../../../utils/TimeUtil.ts';
import { PipelinePage }                                 from '../PipelinePage.tsx';
import { PipelinePanel }                                from '../PipelinePanel.tsx';
import { PipelineViewModel, type PipelineViewFacts }    from '../PipelineViewModel.ts';
import { AgentMeter }                                   from '../agent-panel/AgentMeter.tsx';
import { AgentSessionModel }                            from '../agent-panel/AgentSessionModel.ts';
import { PipelineAgentPanel }                           from '../agent-panel/PipelineAgentPanel.tsx';
import { BillingStepModel }                             from './BillingStepModel.ts';
import { CONSTITUTION_QUESTION, ConstitutionStepModel } from './ConstitutionStepModel.ts';

export interface ConstitutionStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
  /** The editor of the setup's constitution, which the board's shell hands in; none draws only the question. */
  readonly editor?:          ReactNode;
}

export function ConstitutionStep({
  facts, setup, followTranscript, clock, editor = null
}: ConstitutionStepProps) {
  const hrefOf = useBoardHrefOf();
  const navigateTo = useBoardNavigation();
  const { record } = setup;
  const agentState = ConstitutionStepModel.agentStateOf(setup, AgentSessionModel.setupSessionStateOf(setup, facts.jobs));
  const now = useTickingNow(clock, false);
  const main = (
    <View gap="sixteen">
      <Text typeRole="page" element="h2">{CONSTITUTION_QUESTION}</Text>
      {editor}
    </View>
  );
  const panel = (
    <PipelinePanel
      label="Pipeline agent"
      title="Pipeline agent"
      status={ConstitutionStepModel.panelStatusOf(agentState)}
      headEnd={<AgentMeter meter={BillingStepModel.pipelineAgentMeterOf(record, facts)} />}
    >
      <PipelineAgentPanel
        setup={setup}
        step="constitution"
        followTranscript={followTranscript}
        todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
        composerPlaceholder="Message, or select text to comment"
        jobs={facts.jobs}
        showsAgentStrip
      />
    </PipelinePanel>
  );
  const footer = (
    <ActionBar
      label="Constitution actions"
      start={<Text muted>Draft saved</Text>}
      end={(
        <>
          <Button label="Back" href={hrefOf(PipelineViewModel.setupStepRouteOf('research'))} />
          <CommandButton
            label="Continue to pipeline"
            command={ConstitutionStepModel.continueCommandOf(setup)}
            primary
            attention={ConstitutionStepModel.continueHasAttention(setup)}
            onApplied={() => navigateTo(PipelineViewModel.setupStepRouteOf('pipeline'))}
          />
        </>
      )}
    />
  );
  return <PipelinePage main={main} panel={panel} footer={footer} />;
}
