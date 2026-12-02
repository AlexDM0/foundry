/**
 * The research step: what the agent found by topic and its scripts, beside the pipeline agent's panel. Continue stays offered while the agent
 * works.
 */

import type { BoardPipelineSetupDocument, BoardResearchFindingDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  Button,
  PageHead,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                   from '../../../@types/BoardServices.ts';
import { type BoardClock, useTickingNow }            from '../../../shared/BoardClock.ts';
import { CommandButton }                             from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf, useBoardNavigation }        from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                                  from '../../../utils/TimeUtil.ts';
import { PipelinePage }                              from '../PipelinePage.tsx';
import { PipelinePanel }                             from '../PipelinePanel.tsx';
import { PipelineViewModel, type PipelineViewFacts } from '../PipelineViewModel.ts';
import { NotLaunchedJob }                            from '../agent/NotLaunchedJob.tsx';
import { AgentMeter }                                from '../agent-panel/AgentMeter.tsx';
import { AgentSessionModel }                         from '../agent-panel/AgentSessionModel.ts';
import { PipelineAgentPanel }                        from '../agent-panel/PipelineAgentPanel.tsx';
import { BillingStepModel }                          from './BillingStepModel.ts';
import { ResearchLayers }                            from './ResearchLayers.tsx';
import { ResearchStepModel }                         from './ResearchStepModel.ts';

export interface ResearchStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
}

const LEAD = 'The agent finds the stack, the conventions and the scripts. It runs nothing and proposes nothing yet. Tell it what it got wrong.';

const PLACEHOLDER = 'Correct a finding, for example: the tests also need Redis';

/** Stands for the findings while forge did not start the agent, in place of grey lines that would read as work under way. */
const NOT_LAUNCHED_EMPTY_TEXT = 'Nothing found yet: forge has not started the agent.';

const FOOTER_NOTE = 'Saved as you go · the agent keeps working if you leave';

/** The findings as their research layers, every layer drawn from the start; with nothing to show it says why instead. */
function SessionFindings({ findings, researching, emptyText }: {
  readonly findings:    readonly BoardResearchFindingDocument[];
  readonly researching: boolean;
  readonly emptyText:   string | null;
}) {
  if (findings.length === 0 && emptyText !== null) return <Text muted>{emptyText}</Text>;
  return <ResearchLayers layers={ResearchStepModel.layersOf(findings, researching)} scriptRows={ResearchStepModel.scriptRowsOf(findings)} />;
}

function launchStampOf(facts: PipelineViewFacts, agentJobId: string | null): string | null {
  if (agentJobId === null) return null;
  return facts.jobs?.find((job) => job.id === agentJobId)?.launchedAt ?? null;
}

export function ResearchStep({
  facts, setup, followTranscript, clock
}: ResearchStepProps) {
  const { record } = setup;
  const sessionState = AgentSessionModel.setupSessionStateOf(setup, facts.jobs);
  const state = ResearchStepModel.researchStateOf(setup, sessionState);
  const now = useTickingNow(clock, ResearchStepModel.researchIsUnderWay(state));
  const boardHrefOf = useBoardHrefOf();
  const navigateTo = useBoardNavigation();
  const notLaunched = ResearchStepModel.notLaunchedOf(setup, facts.jobs);
  const status = ResearchStepModel.panelStatusOf(state);
  const statusLine = ResearchStepModel.statusLineOf({ setup, sessionState, agentLaunchedAt: launchStampOf(facts, record.agentJobId) }, now);
  const continueStep = ResearchStepModel.CONTINUE_STEP;
  const main = (
    <>
      <View gap="two">
        <Text typeRole="small" mono muted>{PipelineViewModel.stepPositionTextOf('research')}</Text>
        <PageHead titleElement="h2" title={ResearchStepModel.headingOf(facts.project ?? '')} lead={LEAD} />
      </View>
      <span className="board-pipeline-research-status" data-state={state}>
        <span className="board-pipeline-research-status-dot" aria-hidden="true" />
        {statusLine}
      </span>
      {notLaunched === null
        ? null
        : <NotLaunchedJob jobId={record.agentJobId} notLaunched={notLaunched} fix={PipelineViewModel.notLaunchedFixOf(facts, notLaunched.cause)} />}
      <SessionFindings findings={record.findings} researching={state === 'researching'} emptyText={state === 'not-launched' ? NOT_LAUNCHED_EMPTY_TEXT : null} />
    </>
  );
  const panel = (
    <PipelinePanel
      label="Pipeline agent"
      title="Pipeline agent"
      status={status}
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
  const footer = <ActionBar label="Research actions" start={<Text muted>{FOOTER_NOTE}</Text>} end={<>{back}{continueButton}</>} />;
  return (
    <div className="board-pipeline-research" data-state={state}>
      <PipelinePage main={main} panel={panel} footer={footer} />
    </div>
  );
}
