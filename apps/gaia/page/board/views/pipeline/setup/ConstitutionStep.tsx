/**
 * Constitution in the setup's frame: the editor of the draft's `forge/constitution.md`, with no sources and no readers, beside the pipeline
 * agent's panel. The board's shell hands the editor in, since the editor is the documents view's; a selection in it becomes the composer's
 * comment on that line.
 */
import type { ReactNode } from 'react';

import type { BoardPipelineSetupDocument }         from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { TranscriptFollower }                 from '../../../@types/BoardServices.ts';
import { useTickingNow }                           from '../../../shared/BoardClock.ts';
import { TimeUtil }                                from '../../../utils/TimeUtil.ts';
import type { PipelineViewFacts }                  from '../PipelineViewModel.ts';
import { SetupAgentPanel }                         from '../agent-panel/SetupAgentPanel.tsx';
import { useSetupComposerChip }                    from '../agent-panel/SetupComposerChip.ts';
import { ConstitutionStepModel }                   from './ConstitutionStepModel.ts';
import { SetupFrame, type SetupFrameSurroundings } from './SetupFrame.tsx';

/** What the editor of the setup's constitution is told: whether the agent still writes the first draft, and where a selection goes. */
export interface SetupConstitutionEditorSurroundings {
  readonly agentWrites:  boolean;
  readonly onSelectText: (selection: { readonly line: number; readonly quote: string }) => void;
}

/** Draws the editor of the setup's constitution; the board's shell hands it in. */
export type SetupConstitutionEditorSlot = (surroundings: SetupConstitutionEditorSurroundings) => ReactNode;

export interface ConstitutionStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly frame:            SetupFrameSurroundings;
  readonly followTranscript: TranscriptFollower;
  /** The editor of the setup's constitution; with none the step draws its question alone. */
  readonly editor:           SetupConstitutionEditorSlot | null;
}

export function ConstitutionStep({
  facts, setup, frame, followTranscript, editor
}: ConstitutionStepProps) {
  const now = useTickingNow(frame.clock, false);
  const { setChip } = useSetupComposerChip();
  const panel = (
    <SetupAgentPanel
      setup={setup}
      step="constitution"
      boardJobs={{ jobs: facts.jobs, endedJobs: facts.endedJobs }}
      followTranscript={followTranscript}
      todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
    />
  );
  return (
    <SetupFrame {...frame} setup={setup} step="constitution" panel={panel}>
      {editor?.({
        agentWrites:  ConstitutionStepModel.agentWrites(setup),
        onSelectText: ({ line, quote }) => setChip({ kind: 'comment', line, quote }),
      }) ?? null}
    </SetupFrame>
  );
}
