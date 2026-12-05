/**
 * The research step: its question and answer beside the pipeline agent's panel, where "Not right" puts what a message is about. The setup's
 * frame takes the step's place once it routes the five steps.
 */
import { useState }                        from 'react';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  Button,
  Row,
  Tag,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                                   from '../../../@types/BoardServices.ts';
import { type BoardClock, useTickingNow }                            from '../../../shared/BoardClock.ts';
import { CommandButton }                                             from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf, useBoardNavigation }                        from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                                                  from '../../../utils/TimeUtil.ts';
import { PipelinePage }                                              from '../PipelinePage.tsx';
import { PipelinePanel }                                             from '../PipelinePanel.tsx';
import { PipelineViewModel, type PipelineViewFacts }                 from '../PipelineViewModel.ts';
import { NotLaunchedJob }                                            from '../agent/NotLaunchedJob.tsx';
import { AgentMeter }                                                from '../agent-panel/AgentMeter.tsx';
import { AgentSessionModel }                                         from '../agent-panel/AgentSessionModel.ts';
import { PipelineAgentPanel }                                        from '../agent-panel/PipelineAgentPanel.tsx';
import { BillingStepModel }                                          from './BillingStepModel.ts';
import { ResearchAnswer, useFindingCorrections }                     from './ResearchAnswer.tsx';
import { RESEARCH_QUESTION, ResearchStepModel, type FindingSubject } from './ResearchStepModel.ts';

export interface ResearchStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
}

const PLACEHOLDER = 'Correct a finding, for example: the tests also need Redis';

export function ResearchStep({
  facts, setup, followTranscript, clock
}: ResearchStepProps) {
  const { record } = setup;
  const sessionState = AgentSessionModel.setupSessionStateOf(setup, facts.jobs);
  const state = ResearchStepModel.researchStateOf(setup, sessionState);
  const now = useTickingNow(clock, false);
  const boardHrefOf = useBoardHrefOf();
  const navigateTo = useBoardNavigation();
  const corrections = useFindingCorrections(record.findings);
  const [subject, setSubject] = useState<FindingSubject | null>(null);
  const notLaunched = ResearchStepModel.notLaunchedOf(setup, facts.jobs);
  const continueStep = ResearchStepModel.CONTINUE_STEP;
  const main = (
    <View gap="sixteen">
      <View gap="two">
        <Text typeRole="small" mono muted>{PipelineViewModel.stepPositionTextOf('research')}</Text>
        <Text typeRole="page" element="h2">{RESEARCH_QUESTION}</Text>
        <Text muted>{facts.project === null || facts.project === '' ? 'What the repository is made of' : `What ${facts.project} is made of`}</Text>
      </View>
      {notLaunched === null
        ? null
        : <NotLaunchedJob jobId={record.agentJobId} notLaunched={notLaunched} fix={PipelineViewModel.notLaunchedFixOf(facts, notLaunched.cause)} />}
      <ResearchAnswer setup={setup} recheckingFindingIds={corrections.recheckingFindingIds} onNotRight={setSubject} />
    </View>
  );
  const subjectChip = subject === null
    ? null
    : (
      <Row centerY gap="six">
        <Tag text={subject.chipText} tone="neutral" chip />
        <Button label="Remove" accessibleName={`Remove ${subject.chipText}`} compact emphasis="ghost" onPress={() => setSubject(null)} />
      </Row>
    );
  const panel = (
    <PipelinePanel
      label="Pipeline agent"
      title="Pipeline agent"
      status={ResearchStepModel.panelStatusOf(state)}
      headEnd={(
        <>
          <AgentMeter meter={BillingStepModel.pipelineAgentMeterOf(record, facts)} />
          <CommandButton
            label="Stop"
            accessibleName="Stop the pipeline agent"
            command={ResearchStepModel.stopCommandOf(setup)}
            compact
            onApplied={() => navigateTo({ tab: 'pipeline', item: null })}
          />
        </>
      )}
    >
      <PipelineAgentPanel
        setup={setup}
        step="research"
        jobs={facts.jobs}
        followTranscript={followTranscript}
        todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
        composerPlaceholder={PLACEHOLDER}
        afterChat={subjectChip}
        showsAgentStrip
      />
    </PipelinePanel>
  );
  const back = <Button label="Back" href={boardHrefOf(PipelineViewModel.setupStepRouteOf('billing'))} />;
  const continueButton = (
    <CommandButton
      label={`Continue to ${continueStep}`}
      command={ResearchStepModel.continueCommandOf(setup)}
      primary
      attention={ResearchStepModel.continueHasAttention(setup)}
      onApplied={() => navigateTo(PipelineViewModel.setupStepRouteOf(continueStep))}
    />
  );
  const footer = <ActionBar label="Research actions" start={<Text muted>Draft saved</Text>} end={<>{back}{continueButton}</>} />;
  return <PipelinePage main={main} panel={panel} footer={footer} />;
}
