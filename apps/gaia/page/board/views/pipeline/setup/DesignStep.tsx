/**
 * The design step: the proposed flow beside the pipeline agent's Conversation and change list. Nothing is stored before Apply, which waits while a
 * question is open.
 */

import { useId, useState }                 from 'react';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  Button,
  CountBadge,
  Tabs,
  Tag,
  Text,
  TextButton
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                   from '../../../@types/BoardServices.ts';
import { type BoardClock, useTickingNow }            from '../../../shared/BoardClock.ts';
import { CommandButton }                             from '../../../shared/commands/CommandButton.tsx';
import { TimeUtil }                                  from '../../../utils/TimeUtil.ts';
import { FlowWorkspace }                             from '../FlowWorkspace.tsx';
import { PipelinePanel, PipelinePanelBody }          from '../PipelinePanel.tsx';
import { PipelineViewModel, type PipelineViewFacts } from '../PipelineViewModel.ts';
import { ToolListDialog }                            from '../agent/ToolListDialog.tsx';
import { ToolListModel }                             from '../agent/ToolListModel.ts';
import { AgentMeter }                                from '../agent-panel/AgentMeter.tsx';
import { AgentSessionModel }                         from '../agent-panel/AgentSessionModel.ts';
import { PipelineAgentPanel }                        from '../agent-panel/PipelineAgentPanel.tsx';
import { ApplyDialog }                               from '../apply/ApplyDialog.tsx';
import { ChangeList }                                from '../apply/ChangeList.tsx';
import { ChangeListModel }                           from '../apply/ChangeListModel.ts';
import { useFlowSelection, type FlowSelection }      from '../flow/FlowSelection.ts';
import { BillingStepModel }                          from './BillingStepModel.ts';
import { DesignStepModel }                           from './DesignStepModel.ts';

type PanelTab = 'conversation' | 'changes';

const NEWEST_AGENT_CHANGE_LABEL = 'The agent\'s newest change';

export interface DesignStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
  /** Called with the board's resume choice once Hephaestus took the Apply. */
  readonly onApplySent?:     (resumesBoard: boolean) => void;
}

interface NewestAgentChangeProps {
  readonly facts:     PipelineViewFacts;
  readonly setup:     BoardPipelineSetupDocument;
  readonly selection: FlowSelection;
}

/**
 * The change the agent's last reply names, framed under its label, on one line: the link that shows it on the flow, named by its phase and
 * what it changed, and its Undo. The reply above already says what the change does, so the card does not repeat it.
 */
function NewestAgentChange({ facts, setup, selection }: NewestAgentChangeProps) {
  const labelId = useId();
  const edit = DesignStepModel.newestAgentEditOf(setup.record.edits);
  const flow = facts.pipeline.flow ?? null;
  if (edit === null) return null;
  const target = flow === null ? null : DesignStepModel.flowTargetOf(edit.field, flow);
  const wordedField = edit.field;
  return (
    <section className="board-pipeline-design-latest-change" aria-labelledby={labelId}>
      <span id={labelId} className="board-pipeline-design-latest-change-label">{NEWEST_AGENT_CHANGE_LABEL}</span>
      <span className="board-pipeline-design-latest-change-links">
        {target === null
          ? null
          : (
            <TextButton
              label={DesignStepModel.showLinkTextOf(wordedField, target.phase, setup.record.draft, facts.limits)}
              underlined
              onPress={() => selection.showOnFlow(target)}
            />
          )}
        <CommandButton
          label="Undo this change"
          accessibleName={`Undo the change to ${ChangeListModel.fieldWordsOf(wordedField).title}`}
          command={ChangeListModel.undoCommandOf(setup.record.setupId, edit.editId)}
          compact
          ghost
        />
      </span>
    </section>
  );
}

export function DesignStep({
  facts, setup, followTranscript, clock, onApplySent
}: DesignStepProps) {
  const selection = useFlowSelection(setup.applyState === null ? null : setup.record.setupId);
  const [panelTab, setPanelTab] = useState<PanelTab>('conversation');
  const [toolsAreOpen, setToolsAreOpen] = useState(false);
  const applyIsAsked = selection.applyIsAskedFor(setup.record.setupId);
  const { record } = setup;
  const now = useTickingNow(clock, false);
  const agentState = DesignStepModel.agentStateOf(setup, AgentSessionModel.setupSessionStateOf(setup, facts.jobs));
  const changeCount = facts.pipeline.flow?.changeList.length ?? 0;
  const apply = DesignStepModel.applyAvailabilityOf(setup.openQuestionCount);
  const words = PipelineViewModel.flowPageWordsOf('proposal', facts.pipeline.flow ?? null, null);
  const panel = (
    <PipelinePanel
      label="Pipeline agent"
      title="Pipeline agent"
      status={DesignStepModel.panelStatusOf(agentState)}
      headEnd={<AgentMeter meter={BillingStepModel.pipelineAgentMeterOf(record, facts)} />}
      tabs={(
        <Tabs
          label="Pipeline agent and changes"
          mode="switch"
          size="section"
          selectedKey={panelTab}
          onSelect={setPanelTab}
          items={[
            { key: 'conversation', label: 'Conversation' },
            {
              key:            'changes',
              label:          'Changes',
              countBadge:     <CountBadge count={changeCount} tone="neutral" />,
              accessibleName: DesignStepModel.changesTabNameOf(changeCount),
            },
          ]}
        />
      )}
      tabPanelLabel={panelTab === 'conversation' ? 'Chat with the pipeline agent' : 'Changes'}
    >
      {panelTab === 'conversation'
        ? (
          <PipelineAgentPanel
            setup={setup}
            step="pipeline"
            followTranscript={followTranscript}
            todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
            composerPlaceholder="Ask for a change, or ask why"
            jobs={facts.jobs}
            afterChat={<NewestAgentChange facts={facts} setup={setup} selection={selection} />}
            showsAgentStrip
          />
        )
        : (
          <PipelinePanelBody>
            <ChangeList setupId={record.setupId} changeList={facts.pipeline.flow?.changeList ?? []} edits={record.edits} />
          </PipelinePanelBody>
        )}
    </PipelinePanel>
  );
  const footer = (
    <ActionBar
      label="Pipeline design actions"
      start={(
        <>
          <Tag text="Proposal" tone="state" stateTone="accent-outline" dashed />
          <Text muted>Nothing is stored until you apply.</Text>
          <Tag text={`Agent tools: ${ToolListModel.summaryOf(record.tools)}`} tone="neutral" chip onPress={() => setToolsAreOpen(true)} />
        </>
      )}
      end={(
        <>
          <span className="board-pipeline-design-hint" data-tone={apply.hint.tone} role="status">
            {apply.hint.tone === 'question-open' ? <span className="board-pipeline-design-hint-dot" aria-hidden="true" /> : null}
            {apply.hint.text}
          </span>
          <CommandButton label="Discard proposal" command={DesignStepModel.discardCommandOf(record.setupId)} ghost />
          <span className="board-pipeline-design-apply" title={apply.disabledReason ?? undefined}>
            <Button
              label="Apply pipeline"
              emphasis="primary"
              attention={apply.enabled}
              disabled={!apply.enabled}
              expanded={applyIsAsked}
              onPress={() => selection.askApply(setup.record.setupId)}
            />
          </span>
        </>
      )}
    />
  );
  const designingNotice = record.draft === null ? <div role="status"><Text element="p" muted>The pipeline agent is designing…</Text></div> : null;
  return (
    <div className="board-pipeline-design" data-state={agentState}>
      <FlowWorkspace
        facts={facts}
        selection={selection}
        title={words.title}
        lead={words.lead}
        notice={designingNotice}
        aside={panel}
        footer={footer}
      />
      {applyIsAsked
        ? (
          <ApplyDialog
            setup={setup}
            pendingTicketCount={BillingStepModel.pendingTicketCountOf(facts.page.tickets)}
            concurrencyLimit={facts.concurrency.limit}
            onClose={selection.closeApply}
            {...(onApplySent === undefined ? {} : { onApplySent })}
          />
        )
        : null}
      {toolsAreOpen
        ? (
          <ToolListDialog
            tools={record.tools}
            target={{ kind: 'draft', setupId: record.setupId, draftRevision: record.draftRevision }}
            title={facts.project === '' ? 'The tools this forge\'s agents use' : `The tools ${facts.project}'s agents use`}
            isOpen
            onClose={() => setToolsAreOpen(false)}
          />
        )
        : null}
    </div>
  );
}
