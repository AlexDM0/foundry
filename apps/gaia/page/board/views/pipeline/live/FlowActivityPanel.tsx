/**
 * The live flow's panel: the "On the flow" tab with what runs now and the newest pipeline records, the Pipeline agent tab, and the
 * About tab first on the smallest pipeline. Ask the pipeline agent sends `pipeline-agent-advise`.
 */

import { useState, type ReactNode } from 'react';
import {
  ActivityRow,
  MicroCapsLabel,
  ModelEffortMeter,
  type TabItem,
  Tabs,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { type BoardClock, useTickingNow } from '../../../shared/BoardClock.ts';
import { CommandButton }                  from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf }                 from '../../../shared/routing/BoardRouteLinks.ts';
import {
  PipelinePanel,
  PipelinePanelBody,
  PipelinePanelFoot,
  type PanelStatus
} from '../PipelinePanel.tsx';
import type { PipelineViewFacts } from '../PipelineViewModel.ts';
import { PipelineFlowModel }      from '../flow/PipelineFlowModel.ts';
import {
  FlowActivityPanelModel,
  type ActivityRowView,
  type HistoryLineView,
  type StampFormat
} from './FlowActivityPanelModel.ts';
import { LivePipelineModel }                       from './LivePipelineModel.ts';
import { ABOUT_PANEL_TITLE, MinimalPipelineAbout } from './MinimalPipelineNote.tsx';
import { MinimalPipelineNoteModel }                from './MinimalPipelineNoteModel.ts';

type ActivityTab = 'about' | 'flow' | 'agent';

const AGENT_NOT_RUNNING: PanelStatus = { tone: 'idle', text: 'Not running' };

const AGENT_TAB_LABEL = 'Pipeline agent';

export interface FlowActivityPanelProps {
  readonly facts:       PipelineViewFacts;
  readonly stampFormat: StampFormat | null;
  readonly clock:       BoardClock;
}

function NowRows({ rows }: { readonly rows: readonly ActivityRowView[] }) {
  const hrefOf = useBoardHrefOf();
  if (rows.length === 0) return <Text element="p" muted>Nothing is on the flow now.</Text>;
  return (
    <ul className="board-pipeline-activity-rows">
      {rows.map((row) => (
        <li key={row.key}>
          <ActivityRow
            href={hrefOf(row.route)}
            status={row.status}
            idText={row.idText}
            stepText={row.stepText}
            elapsed={row.elapsed}
            {...(row.meter === null
              ? {}
              : {
                meter: (
                  <ModelEffortMeter
                    model={row.meter.model}
                    effort={row.meter.effort}
                    level={row.meter.level}
                    levelCount={row.meter.levelCount}
                    accessibleName={row.meter.accessibleName}
                    size="node"
                  />
                ),
              })}
          />
        </li>
      ))}
    </ul>
  );
}

function EarlierLines({ lines }: { readonly lines: readonly HistoryLineView[] }) {
  if (lines.length === 0) return null;
  return (
    <>
      <MicroCapsLabel text="Earlier" element="h4" />
      <ul className="board-pipeline-activity-history">
        {lines.map((line) => (
          <li key={line.key} className="board-pipeline-activity-history-line">
            {line.clock === null ? null : <span className="board-pipeline-activity-history-clock">{line.clock}</span>}
            {line.text}
          </li>
        ))}
      </ul>
    </>
  );
}

export function FlowActivityPanel({ facts, stampFormat, clock }: FlowActivityPanelProps) {
  const flow = facts.pipeline.flow ?? null;
  const showsAbout = flow !== null && MinimalPipelineNoteModel.noteIsShownFor(flow);
  const [activityTab, setActivityTab] = useState<ActivityTab>(showsAbout ? 'about' : 'flow');
  const occupantCount = flow?.occupants.length ?? 0;
  const now = useTickingNow(clock, occupantCount > 0);
  const rows = flow === null ? [] : FlowActivityPanelModel.activityRowsOf(flow, PipelineFlowModel.flowWordingOf(facts), now);
  const historyLines = FlowActivityPanelModel.historyLinesOf(facts.pipeline.history ?? [], stampFormat);
  const concurrencyLimit = facts.concurrency?.limit ?? null;
  const tabItems: TabItem<ActivityTab>[] = [
    ...(showsAbout ? [{ key: 'about' as const, label: 'About' }] : []),
    { key: 'flow', label: 'On the flow' },
    { key: 'agent', label: AGENT_TAB_LABEL },
  ];
  const flowHeadText = concurrencyLimit === null ? null : FlowActivityPanelModel.buildsAtATimeTextOf(concurrencyLimit);
  const tabParts: Readonly<Record<ActivityTab, { title: string; status: PanelStatus | null; headEnd: ReactNode; body: ReactNode }>> = {
    about: {
      title: ABOUT_PANEL_TITLE, status: null, headEnd: null, body: flow === null ? null : <MinimalPipelineAbout flow={flow} />
    },
    flow: {
      title:   'On the flow',
      status:  FlowActivityPanelModel.flowStatusOf(rows.length),
      headEnd: flowHeadText === null ? null : <Text typeRole="small" subtle>{flowHeadText}</Text>,
      body:    (
        <>
          <MicroCapsLabel text={FlowActivityPanelModel.nowHeadingOf(rows.length)} element="h4" />
          <NowRows rows={rows} />
          <EarlierLines lines={historyLines} />
        </>
      ),
    },
    agent: {
      title:   AGENT_TAB_LABEL,
      status:  AGENT_NOT_RUNNING,
      headEnd: null,
      body:    (
        <Text element="p" muted>
          No pipeline agent runs now. Ask it to read the pipeline and the gate history: it proposes changes as an edit to apply.
        </Text>
      ),
    },
  };
  const selected = tabParts[activityTab];
  return (
    <PipelinePanel
      label="Activity"
      title={selected.title}
      status={selected.status}
      headEnd={selected.headEnd}
      tabs={<Tabs label="Activity and the pipeline agent" mode="switch" size="section" selectedKey={activityTab} onSelect={setActivityTab} items={tabItems} />}
      tabPanelLabel={tabItems.find((item) => item.key === activityTab)?.label ?? ''}
    >
      <PipelinePanelBody>{selected.body}</PipelinePanelBody>
      <PipelinePanelFoot>
        <CommandButton
          label="Ask the pipeline agent"
          command={LivePipelineModel.adviseCommand}
          onApplied={() => setActivityTab('agent')}
        />
      </PipelinePanelFoot>
    </PipelinePanel>
  );
}
