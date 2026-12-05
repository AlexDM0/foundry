/**
 * The billing step, the setup's first: its question and answer beside the pipeline agent's panel, over Continue, which launches the pipeline
 * agent. The setup's frame takes the step's place once it routes the five steps.
 */
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  Button,
  Row,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { FlintSlotHabitat }                                             from '../../../flint/FlintSlotHabitat.tsx';
import { FLINT_SLOT_HABITATS }                                          from '../../../flint/FlintSlotHabitats.ts';
import { useCoveringPanelHoldsTheFlintSlot }                            from '../../../shared/CoveringPanel.ts';
import { CommandButton }                                                from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf, useBoardNavigation }                           from '../../../shared/routing/BoardRouteLinks.ts';
import { PipelinePage }                                                 from '../PipelinePage.tsx';
import { PipelinePanel, PipelinePanelBody }                             from '../PipelinePanel.tsx';
import { PipelineViewModel, SETUP_STEP_LABELS, type PipelineViewFacts } from '../PipelineViewModel.ts';
import { AgentMeter }                                                   from '../agent-panel/AgentMeter.tsx';
import { AgentSessionModel }                                            from '../agent-panel/AgentSessionModel.ts';
import { PIPELINE_AGENT_FLINT_LABEL }                                   from '../agent-panel/AgentStrip.tsx';
import { BillingAnswer, useBillingChoice, type BillingChoiceState }     from './BillingAnswer.tsx';
import { BILLING_QUESTION, BillingStepModel, HOW_IT_WORKS_LINES }       from './BillingStepModel.ts';

export interface BillingStepProps {
  readonly facts: PipelineViewFacts;
  readonly setup: BoardPipelineSetupDocument;
}

/** The panel's introduction before the agent starts: Flint waving, and what it does once started. */
function MeetFlint() {
  const flintSlotIsCovered = useCoveringPanelHoldsTheFlintSlot();
  return (
    <>
      <Row centerY gap="fourteen">
        {flintSlotIsCovered
          ? null
          : (
            <FlintSlotHabitat
              habitat={FLINT_SLOT_HABITATS.setup}
              cue={null}
              label={PIPELINE_AGENT_FLINT_LABEL}
              ground="page"
            />
          )}
        <View gap="four">
          <Text typeRole="page" element="h4">Meet Flint</Text>
          <Text muted>Your pipeline agent. You work out the pipeline together.</Text>
        </View>
      </Row>
      <Text typeRole="lead" element="p">When you start it, Flint:</Text>
      <ol className="board-pipeline-setup-agent-steps">
        {HOW_IT_WORKS_LINES.map((line, i) => (
          <li key={line} className="board-pipeline-setup-agent-step">
            <span className="board-pipeline-setup-agent-step-number"><Text typeRole="small" subtle>{String(i + 1)}</Text></span>
            <Text>{line}</Text>
          </li>
        ))}
      </ol>
      <div className="board-pipeline-setup-agent-note">
        <Text muted>Starts one agent session, also while the board is paused.</Text>
        <Text bold>Nothing is stored until you apply.</Text>
      </div>
    </>
  );
}

interface ContinueOrBackProps {
  readonly setup:   BoardPipelineSetupDocument;
  readonly billing: BillingChoiceState;
}

/** Continue while the record stands at billing, saving the shown choice first while the record holds none; else the way back to where it stands. */
function ContinueOrBack({ setup, billing }: ContinueOrBackProps) {
  const hrefOf = useBoardHrefOf();
  const navigateTo = useBoardNavigation();
  const { record } = setup;
  if (record.currentStep !== 'billing') {
    return <Button label={PipelineViewModel.backToCurrentStepLabelOf(record)} emphasis="primary" href={hrefOf(PipelineViewModel.setupStepRouteOf(record.currentStep))} />;
  }
  const continueCommands = BillingStepModel.continueIsHeld(setup) ? null : BillingStepModel.continueCommandsOf(record, billing.choice, billing.cards);
  return (
    <CommandButton
      label={`Continue to ${SETUP_STEP_LABELS.research.toLowerCase()}`}
      command={continueCommands}
      primary
      attention={continueCommands !== null}
      onApplied={() => navigateTo(PipelineViewModel.setupStepRouteOf('research'))}
    />
  );
}

export function BillingStep({ facts, setup }: BillingStepProps) {
  const { record } = setup;
  const billing = useBillingChoice(facts, setup);
  const main = (
    <View gap="sixteen">
      <Text typeRole="page" element="h2">{BILLING_QUESTION}</Text>
      <BillingAnswer facts={facts} setup={setup} billing={billing} />
    </View>
  );
  const panel = (
    <PipelinePanel
      label="Pipeline agent"
      title="Pipeline agent"
      status={BillingStepModel.panelStatusOf(record, AgentSessionModel.setupSessionStateOf(setup, facts.jobs))}
      headEnd={<AgentMeter meter={BillingStepModel.pipelineAgentMeterOf(record, facts)} />}
    >
      <PipelinePanelBody>
        <MeetFlint />
      </PipelinePanelBody>
    </PipelinePanel>
  );
  const footer = (
    <ActionBar
      label="Billing actions"
      start={<Text muted>Draft saved</Text>}
      end={<ContinueOrBack setup={setup} billing={billing} />}
    />
  );
  return <PipelinePage main={main} panel={panel} footer={footer} />;
}
