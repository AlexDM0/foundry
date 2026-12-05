/**
 * The constitution step: the free markdown document in Edit or a sandboxed Preview beside the pipeline agent's panel. Editing an applied pipeline's
 * constitution it leads only back to the flow.
 */
import { useId, useState }                 from 'react';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  Button,
  PageHead,
  Row,
  SegmentedControl,
  Tag,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { TranscriptFollower }                   from '../../../@types/BoardServices.ts';
import { SandboxedHtmlFrame }                        from '../../../sandboxed-html/SandboxedHtmlFrame.tsx';
import { type BoardClock, useTickingNow }            from '../../../shared/BoardClock.ts';
import { CommandButton }                             from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf, useBoardNavigation }        from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                                  from '../../../utils/TimeUtil.ts';
import { PipelinePage }                              from '../PipelinePage.tsx';
import { PipelinePanel }                             from '../PipelinePanel.tsx';
import { PipelineViewModel, type PipelineViewFacts } from '../PipelineViewModel.ts';
import { AgentMeter }                                from '../agent-panel/AgentMeter.tsx';
import { AgentSessionModel }                         from '../agent-panel/AgentSessionModel.ts';
import { PipelineAgentPanel }                        from '../agent-panel/PipelineAgentPanel.tsx';
import { BillingStepModel }                          from './BillingStepModel.ts';
import { ConstitutionEditor }                        from './ConstitutionEditor.tsx';
import { ConstitutionStepModel }                     from './ConstitutionStepModel.ts';
import { SourceChoices }                             from './SourceChoices.tsx';

type ConstitutionView = 'edit' | 'preview';

const VIEW_OPTIONS = [{ value: 'edit', label: 'Edit' }, { value: 'preview', label: 'Preview' }] as const;

export interface ConstitutionStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
}

/** Who reads the constitution, as pills, and who gets the conflicts and red gates. */
function ReadBy({ setup }: { readonly setup: BoardPipelineSetupDocument }) {
  return (
    <section className="board-pipeline-constitution-readers" aria-label="Read by">
      <Text typeRole="small" subtle element="h4">Read by</Text>
      <ul className="board-pipeline-constitution-reader-list">
        {ConstitutionStepModel.readerLabelsOf(setup.readByRoles).map((label) => (
          <li key={label} className="board-pipeline-constitution-reader">{label}</li>
        ))}
      </ul>
      <Text typeRole="tab" muted element="p">Conflicts and red gates go to the last of them that worked on the code, so no other agent reads it.</Text>
    </section>
  );
}

export function ConstitutionStep({
  facts, setup, followTranscript, clock
}: ConstitutionStepProps) {
  const hrefOf = useBoardHrefOf();
  const navigateTo = useBoardNavigation();
  const viewLabelId = useId();
  const [view, setView] = useState<ConstitutionView>('edit');
  const { record } = setup;
  const mode = ConstitutionStepModel.stepModeOf(record.mode);
  const agentState = ConstitutionStepModel.agentStateOf(setup, AgentSessionModel.setupSessionStateOf(setup, facts.jobs));
  const now = useTickingNow(clock, false);
  const outlineText = ConstitutionStepModel.outlineTextOf(setup.constitutionOutline);
  const main = (
    <>
      <Row between gap="sixteen">
        <View gap="two">
          <span className="board-pipeline-constitution-status" data-state={agentState}>
            <span className="board-pipeline-constitution-status-dot" data-state={agentState} aria-hidden="true" />
            {ConstitutionStepModel.statusLineOf(agentState)}
          </span>
          <PageHead
            titleElement="h2"
            title="The constitution"
            lead={(
              <>
                What every builder and reviewer reads first, before its own brief. Edit it here or ask the agent; Apply commits it to main as
                {' '}
                <code>forge/constitution.md</code>
                .
              </>
            )}
          />
        </View>
        <span id={viewLabelId} className="board-visually-hidden">Show the constitution as</span>
        <span className="board-pipeline-constitution-view-switch">
          <SegmentedControl labelledBy={viewLabelId} options={VIEW_OPTIONS} selected={view} onSelect={setView} size="standard" />
        </span>
      </Row>
      <article className="board-pipeline-constitution-article" data-view={view} aria-label="Constitution">
        <div className="board-pipeline-constitution-article-head">
          <Text typeRole="small" mono muted>forge/constitution.md</Text>
          <Text typeRole="small" subtle>The pill beside a rule names its source</Text>
        </div>
        {view === 'edit'
          ? (
            <ConstitutionEditor
              key={record.setupId}
              setupId={record.setupId}
              version={ConstitutionStepModel.versionOf(record.constitution)}
              annotations={setup.annotations}
              drafting={agentState === 'drafting'}
            />
          )
          : setup.constitutionHtml === null
            ? <Text element="p" muted>The agent has not drafted the constitution yet.</Text>
            : <SandboxedHtmlFrame title="Constitution preview" html={setup.constitutionHtml} placement="constitution" />}
      </article>
    </>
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
        composerPlaceholder="For example: small commits, one subject line each"
        jobs={facts.jobs}
        beforeChat={(
          <>
            <ReadBy setup={setup} />
            <SourceChoices setup={setup} />
          </>
        )}
        showsAgentStrip
      />
    </PipelinePanel>
  );
  const footer = (
    <ActionBar
      label="Constitution actions"
      start={(
        <>
          <Tag text="Draft" tone="neutral" />
          {outlineText === null ? null : <Text bold>{outlineText}</Text>}
          <Text muted>{ConstitutionStepModel.footerNoteOf(mode)}</Text>
        </>
      )}
      end={mode === 'setup'
        ? (
          <>
            <Button label="Back to research" href={hrefOf(PipelineViewModel.setupStepRouteOf('research'))} />
            <CommandButton
              label="Continue to pipeline design"
              command={ConstitutionStepModel.continueCommandOf(setup)}
              primary
              attention={ConstitutionStepModel.continueHasAttention(setup)}
              onApplied={() => navigateTo(PipelineViewModel.setupStepRouteOf('pipeline'))}
            />
          </>
        )
        : <Button label="Back to the flow" href={hrefOf({ tab: 'pipeline', item: null })} />}
    />
  );
  return (
    <div className="board-pipeline-constitution" data-mode={mode} data-state={agentState}>
      <PipelinePage main={main} panel={panel} footer={footer} />
    </div>
  );
}
