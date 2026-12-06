/**
 * Billing in the setup's frame: the agent and how agents are paid for, beside the pipeline agent's panel before it starts. Continue saves
 * the choice shown while the record holds another, and waits on what Billing shows in place.
 */
import type { BoardPipelineSetupDocument }         from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { TranscriptFollower }                 from '../../../@types/BoardServices.ts';
import { useTickingNow }                           from '../../../shared/BoardClock.ts';
import { TimeUtil }                                from '../../../utils/TimeUtil.ts';
import type { PipelineViewFacts }                  from '../PipelineViewModel.ts';
import { SetupAgentPanel }                         from '../agent-panel/SetupAgentPanel.tsx';
import { BillingAnswer, useBillingChoice }         from './BillingAnswer.tsx';
import { BillingStepModel }                        from './BillingStepModel.ts';
import { SetupFrame, type SetupFrameSurroundings } from './SetupFrame.tsx';

export interface BillingStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly frame:            SetupFrameSurroundings;
  readonly followTranscript: TranscriptFollower;
}

export function BillingStep({
  facts, setup, frame, followTranscript
}: BillingStepProps) {
  const billing = useBillingChoice(facts, setup);
  const now = useTickingNow(frame.clock, false);
  const panel = (
    <SetupAgentPanel
      setup={setup}
      step="billing"
      boardJobs={{ jobs: facts.jobs, endedJobs: facts.endedJobs }}
      followTranscript={followTranscript}
      todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
    />
  );
  return (
    <SetupFrame
      {...frame}
      setup={setup}
      step="billing"
      panel={panel}
      stepContinue={BillingStepModel.stepContinueOf(setup, billing.choice, billing.cards, frame.agentDisplayName)}
    >
      <BillingAnswer facts={facts} setup={setup} billing={billing} />
    </SetupFrame>
  );
}
