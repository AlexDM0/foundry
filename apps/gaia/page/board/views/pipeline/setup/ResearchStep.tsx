/**
 * Research in the setup's frame: what the agent found beside its panel. "Not right" puts the finding in the composer as what the next
 * message is about, and the finding shows "Rechecking" once that message is sent; a question about a finding opens it in the list.
 */
import { useState } from 'react';

import type { BoardPipelineSetupDocument }         from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { TranscriptFollower }                 from '../../../@types/BoardServices.ts';
import { useTickingNow }                           from '../../../shared/BoardClock.ts';
import { TimeUtil }                                from '../../../utils/TimeUtil.ts';
import type { PipelineViewFacts }                  from '../PipelineViewModel.ts';
import { SetupAgentPanel }                         from '../agent-panel/SetupAgentPanel.tsx';
import { useSetupComposerChip }                    from '../agent-panel/SetupComposerChip.ts';
import { ResearchAnswer, useFindingCorrections }   from './ResearchAnswer.tsx';
import { SetupFrame, type SetupFrameSurroundings } from './SetupFrame.tsx';

export interface ResearchStepProps {
  readonly facts:            PipelineViewFacts;
  readonly setup:            BoardPipelineSetupDocument;
  readonly frame:            SetupFrameSurroundings;
  readonly followTranscript: TranscriptFollower;
}

export function ResearchStep({
  facts, setup, frame, followTranscript
}: ResearchStepProps) {
  const { record } = setup;
  const now = useTickingNow(frame.clock, false);
  const { setChip } = useSetupComposerChip();
  const corrections = useFindingCorrections(record.findings);
  const [shownFindingId, setShownFindingId] = useState<string | null>(null);
  const panel = (
    <SetupAgentPanel
      setup={setup}
      step="research"
      boardJobs={{ jobs: facts.jobs, endedJobs: facts.endedJobs }}
      followTranscript={followTranscript}
      todayCalendarDate={TimeUtil.calendarDateOf(now.getTime())}
      onOpenSubject={(subject) => {
        if (subject.kind === 'finding') setShownFindingId(subject.reference);
      }}
      onChipSent={(chip) => {
        if (chip.kind === 'subject' && chip.findingId !== null) corrections.markCorrectionSent(chip.findingId);
      }}
    />
  );
  return (
    <SetupFrame {...frame} setup={setup} step="research" panel={panel}>
      <ResearchAnswer
        setup={setup}
        recheckingFindingIds={corrections.recheckingFindingIds}
        shownFindingId={shownFindingId}
        onNotRight={(subject) => setChip({ kind: 'subject', subjectName: subject.name, findingId: subject.findingId })}
      />
    </SetupFrame>
  );
}
