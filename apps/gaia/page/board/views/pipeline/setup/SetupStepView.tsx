/**
 * An open setup's step in the setup's frame, the one its record shows: Billing, Research, Constitution, Pipeline or Apply. It holds what
 * the composer's next message is about, which the step sets and the agent's panel beside it shows, afresh for each step.
 */
import type { BoardPipelineSetupDocument }                      from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                                  from '../../../../@types/board/BoardVocabulary.ts';
import type { TranscriptFollower }                              from '../../../@types/BoardServices.ts';
import type { BoardClock }                                      from '../../../shared/BoardClock.ts';
import type { PipelineReturn }                                  from '../../../shared/routing/BoardDocumentRoute.ts';
import { TimeUtil }                                             from '../../../utils/TimeUtil.ts';
import { PipelineViewModel, type PipelineViewFacts }            from '../PipelineViewModel.ts';
import { AgentChoiceModel }                                     from '../agent/AgentChoiceModel.ts';
import { NotLaunchedJob }                                       from '../agent/NotLaunchedJob.tsx';
import { SetupComposerChipContext, useSetupComposerChipHolder } from '../agent-panel/SetupComposerChip.ts';
import { ApplyStep }                                            from './ApplyStep.tsx';
import { BillingStep }                                          from './BillingStep.tsx';
import { ConstitutionStep, type SetupConstitutionEditorSlot }   from './ConstitutionStep.tsx';
import { PipelineStep }                                         from './PipelineStep.tsx';
import { ResearchStep }                                         from './ResearchStep.tsx';
import type { SetupFrameSurroundings }                          from './SetupFrame.tsx';
import { SetupFrameModel }                                      from './SetupFrameModel.ts';

export interface SetupStepViewProps {
  readonly facts:              PipelineViewFacts;
  readonly setup:              BoardPipelineSetupDocument;
  readonly step:               BoardSetupStep;
  readonly followTranscript:   TranscriptFollower;
  readonly clock:              BoardClock;
  /** The dialog or panel the route reopens on the Pipeline step, as the editor of a board document leads back; `null` for none. */
  readonly pipelineReturn:     PipelineReturn | null;
  /** The editor of the setup's constitution, which the board's shell hands in; `null` draws the step's question alone. */
  readonly constitutionEditor: SetupConstitutionEditorSlot | null;
}

function StepOfTheFrame({
  facts, setup, step, followTranscript, clock, pipelineReturn, constitutionEditor
}: SetupStepViewProps) {
  const notLaunched = step === 'apply' ? null : SetupFrameModel.notLaunchedOf(setup, facts.jobs);
  const frame: SetupFrameSurroundings = {
    agentDisplayName: AgentChoiceModel.displayNameOf(facts.agent, AgentChoiceModel.chosenVendorOf(facts.agent, setup.record.agent)),
    clock,
    timestampSlices:  TimeUtil.timestampSlicesOf(facts),
    notice:           notLaunched === null
      ? null
      : (
        <NotLaunchedJob
          jobId={setup.record.agentJobId}
          notLaunched={notLaunched}
          // Billing's own "Change the agent" fixes the cause there, so the notice leads nowhere else.
          fix={step === 'billing' ? null : PipelineViewModel.notLaunchedFixOf(facts, notLaunched.cause)}
        />
      ),
  };
  switch (step) {
    case 'billing':
      return <BillingStep facts={facts} setup={setup} frame={frame} followTranscript={followTranscript} />;
    case 'research':
      return <ResearchStep facts={facts} setup={setup} frame={frame} followTranscript={followTranscript} />;
    case 'constitution':
      return <ConstitutionStep facts={facts} setup={setup} frame={frame} followTranscript={followTranscript} editor={constitutionEditor} />;
    case 'pipeline':
      return <PipelineStep facts={facts} setup={setup} frame={frame} followTranscript={followTranscript} pipelineReturn={pipelineReturn} />;
    case 'apply':
      return <ApplyStep setup={setup} frame={frame} ticketCount={facts.page.tickets.length} />;
  }
}

function StepWithItsChip(props: SetupStepViewProps) {
  const chipHolder = useSetupComposerChipHolder();
  return (
    <SetupComposerChipContext value={chipHolder}>
      <StepOfTheFrame {...props} />
    </SetupComposerChipContext>
  );
}

export function SetupStepView(props: SetupStepViewProps) {
  // A step opened afresh starts with no chip and its own state, as forge's shown step changes.
  return <StepWithItsChip key={props.step} {...props} />;
}
