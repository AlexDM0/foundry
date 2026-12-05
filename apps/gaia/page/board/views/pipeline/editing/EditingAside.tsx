/**
 * The panel of an applied pipeline being edited: the Changes tab first, with the change cards, the tickets in flight and Ask the pipeline
 * agent to check, then the Pipeline agent tab.
 */
import { useState }                                            from 'react';
import type { BoardPipelineSetupDocument }                     from '../../../../@types/board/BoardPipelineDocuments.ts';
import { CountBadge, Tabs, Text }                              from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                             from '../../../@types/BoardServices.ts';
import { type BoardClock, useTickingNow }                      from '../../../shared/BoardClock.ts';
import { CommandButton }                                       from '../../../shared/commands/CommandButton.tsx';
import { TimeUtil }                                            from '../../../utils/TimeUtil.ts';
import { PipelinePanel, PipelinePanelBody, PipelinePanelFoot } from '../PipelinePanel.tsx';
import type { PipelineViewFacts }                              from '../PipelineViewModel.ts';
import { AgentMeter }                                          from '../agent-panel/AgentMeter.tsx';
import { PipelineAgentPanel }                                  from '../agent-panel/PipelineAgentPanel.tsx';
import { PipelineAgentPanelModel }                             from '../agent-panel/PipelineAgentPanelModel.ts';
import { ApplyChangesDialogModel }                             from '../apply/ApplyChangesDialogModel.ts';
import { ChangeList }                                          from '../apply/ChangeList.tsx';
import { InFlightNote }                                        from '../apply/InFlightNote.tsx';
import { BillingStepModel }                                    from '../setup/BillingStepModel.ts';
import { DesignStepModel }                                     from '../setup/DesignStepModel.ts';
import { PipelineEditingModel }                                from './PipelineEditingModel.ts';

type PanelTab = 'changes' | 'agent';

export interface EditingAsideProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
}

export function EditingAside({
  facts, setup, followTranscript, clock
}: EditingAsideProps) {
  const [panelTab, setPanelTab] = useState<PanelTab>(setup.record.mode === 'advise' ? 'agent' : 'changes');
  const now = useTickingNow(clock, false);
  const { record } = setup;
  const flow = facts.pipeline.flow ?? null;
  const changeList = flow?.changeList ?? [];
  const ticketIdsInFlight = flow?.ticketIdsInFlight ?? [];
  const appliedRevision = ApplyChangesDialogModel.appliedRevisionOf(facts.pipeline.applied);
  const versionStepText = PipelineEditingModel.versionStepTextOf(appliedRevision);
  const tabs = (
    <Tabs
      label="Changes and the pipeline agent"
      mode="switch"
      size="section"
      selectedKey={panelTab}
      onSelect={setPanelTab}
      items={[
        {
          key:            'changes',
          label:          'Changes',
          countBadge:     <CountBadge count={changeList.length} tone="neutral" />,
          accessibleName: DesignStepModel.changesTabNameOf(changeList.length),
        },
        { key: 'agent', label: 'Pipeline agent' },
      ]}
    />
  );
  if (panelTab === 'agent') {
    return (
      <PipelinePanel
        label="Changes"
        title="Pipeline agent"
        status={PipelineEditingModel.agentStatusOf(PipelineAgentPanelModel.sessionOf(setup, facts.jobs).sessionState)}
        headEnd={<AgentMeter meter={BillingStepModel.pipelineAgentMeterOf(record, facts)} />}
        tabs={tabs}
        tabPanelLabel="Chat with the pipeline agent"
      >
        <PipelineAgentPanel
          setup={setup}
          step="pipeline"
          followTranscript={followTranscript}
          todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
          composerPlaceholder="For example: does the new gate need the network?"
          jobs={facts.jobs}
        />
      </PipelinePanel>
    );
  }
  return (
    <PipelinePanel
      label="Changes"
      title="Changes"
      headEnd={versionStepText === null ? null : <Text typeRole="tab" muted>{versionStepText}</Text>}
      tabs={tabs}
      tabPanelLabel="Changes"
    >
      <PipelinePanelBody>
        <ChangeList setupId={record.setupId} changeList={changeList} edits={record.edits} editing={PipelineEditingModel.changeListEditingOf(facts)} />
        <InFlightNote
          ticketIds={ticketIdsInFlight}
          lead={ApplyChangesDialogModel.inFlightLeadOf(ticketIdsInFlight.length)}
          text={ApplyChangesDialogModel.inFlightTextOf(appliedRevision)}
        />
      </PipelinePanelBody>
      <PipelinePanelFoot>
        <CommandButton
          label="Ask the pipeline agent to check"
          command={PipelineEditingModel.checkCommandOf(record.setupId)}
          onApplied={() => setPanelTab('agent')}
        />
      </PipelinePanelFoot>
    </PipelinePanel>
  );
}
