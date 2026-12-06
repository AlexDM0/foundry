/**
 * The setup's frame around its steps: the step's question as the page title with its "?", the line that says where User left off, the
 * step's one answer area, the agent's panel at the right on every step but Apply, and the footer. The Pipeline step, which is edit mode's
 * layout, draws the frame's head and footer itself.
 */
import type { ReactNode } from 'react';

import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }             from '../../../../@types/board/BoardVocabulary.ts';
import {
  Row,
  Text,
  Toggletip,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { type BoardClock, useTickingNow }          from '../../../shared/BoardClock.ts';
import { TimeUtil, type TimestampSlices }          from '../../../utils/TimeUtil.ts';
import { PipelinePage }                            from '../PipelinePage.tsx';
import { SetupFooter }                             from './SetupFooter.tsx';
import { SetupFrameModel, type SetupStepContinue } from './SetupFrameModel.ts';

export interface SetupFrameProps {
  readonly setup:            BoardPipelineSetupDocument;
  /** The step the frame shows. */
  readonly step:             BoardSetupStep;
  readonly agentDisplayName: string;
  readonly clock:            BoardClock;
  /** The board's stamp slices, by which the resume line reads the day the step was left. */
  readonly timestampSlices:  TimestampSlices;
  /** The step's one answer area. */
  readonly children:         ReactNode;
  /** The agent's panel; `null` on Apply, which has none. */
  readonly panel:            ReactNode;
  /** A tag after the title, as the Pipeline step's "Proposed". */
  readonly titleTag?:        ReactNode;
  /** The end of the title row, as the Pipeline step's panel buttons. */
  readonly titleEnd?:        ReactNode;
  /** What stands between the answer area and the footer, as Apply's refusal. */
  readonly aboveFooter?:     ReactNode;
  readonly stepContinue?:    SetupStepContinue | null;
  /** The step's own primary in place of Continue. */
  readonly primary?:         ReactNode;
  /** The step holds "Back" for its own reason, as Apply does while its command is on its way. */
  readonly backIsHeld?:      boolean;
  /** What stands under the title before the answer area, as a launch forge refused. */
  readonly notice?:          ReactNode;
}

/** What every step hands its frame alike, as the router reads it from the board. */
export type SetupFrameSurroundings = Pick<SetupFrameProps, 'agentDisplayName' | 'clock' | 'timestampSlices' | 'notice'>;

function StepTitle({ step, titleTag, titleEnd }: Pick<SetupFrameProps, 'step' | 'titleTag' | 'titleEnd'>) {
  const help = SetupFrameModel.helpOf(step);
  return (
    <Row between centerY gap="eight">
      <Row centerY gap="eight">
        <Text typeRole="page" element="h2">{SetupFrameModel.questionOf(step)}</Text>
        <Toggletip label={help.label}>{help.text}</Toggletip>
        {titleTag}
      </Row>
      {titleEnd}
    </Row>
  );
}

/** "You left off here on 28 November." under the title, while the step shown was left on an earlier day. */
function ResumeLine({ leftAt, clock, timestampSlices }: { readonly leftAt: string; readonly clock: BoardClock; readonly timestampSlices: TimestampSlices }) {
  const now = useTickingNow(clock, false);
  const line = SetupFrameModel.resumeLineOf(leftAt, TimeUtil.calendarDateOf(now.getTime()), timestampSlices);
  if (line === null) return null;
  return <div role="status"><Text muted>{line}</Text></div>;
}

export type SetupStepHeadProps = Pick<SetupFrameProps, 'setup' | 'step' | 'clock' | 'timestampSlices' | 'titleTag' | 'titleEnd'>;

/** The frame's head: the question with its "?" and what follows it in the title row, and the line that says where User left off. */
export function SetupStepHead({
  setup, step, clock, timestampSlices, titleTag, titleEnd
}: SetupStepHeadProps) {
  return (
    <View gap="four">
      <StepTitle step={step} titleTag={titleTag} titleEnd={titleEnd} />
      {step === setup.record.shownStep ? <ResumeLine leftAt={setup.record.leftAt} clock={clock} timestampSlices={timestampSlices} /> : null}
    </View>
  );
}

export function SetupFrame({
  setup, step, agentDisplayName, clock, timestampSlices, children, panel, titleTag, titleEnd, aboveFooter, stepContinue = null, primary, backIsHeld = false,
  notice = null
}: SetupFrameProps) {
  const main = (
    <View gap="sixteen">
      <SetupStepHead setup={setup} step={step} clock={clock} timestampSlices={timestampSlices} titleTag={titleTag} titleEnd={titleEnd} />
      {notice}
      {children}
      {aboveFooter}
    </View>
  );
  const footer = (
    <SetupFooter
      setup={setup}
      shownStep={step}
      agentDisplayName={agentDisplayName}
      stepContinue={stepContinue}
      primary={primary}
      backIsHeld={backIsHeld}
    />
  );
  return (
    <section aria-label={SetupFrameModel.questionOf(step)} data-setup-frame-step={step}>
      {panel === null ? <FrameWithoutPanel main={main} footer={footer} /> : <PipelinePage main={main} panel={panel} footer={footer} />}
    </section>
  );
}

/** Apply's page: the main column over the footer, with no panel beside it. */
function FrameWithoutPanel({ main, footer }: { readonly main: ReactNode; readonly footer: ReactNode }) {
  return (
    <div className="board-pipeline-focus">
      <div className="board-pipeline-focus-body">
        <div className="board-pipeline-focus-main">{main}</div>
      </div>
      <div className="board-pipeline-focus-footer">{footer}</div>
    </div>
  );
}
