/**
 * Research's answer: what the agent found, growing while it still reads, and "Not right" on each finding, which hands the finding to the
 * composer as what a message is about. A correction sent about a finding shows "Rechecking" until forge records the finding again.
 */
import { useMemo, useState }                                             from 'react';
import type { BoardPipelineSetupDocument, BoardResearchFindingDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { ResearchLayers }                                                from './ResearchLayers.tsx';
import { ResearchStepModel, type FindingSubject }                        from './ResearchStepModel.ts';

/** The findings a correction was sent about and forge has not recorded again, and the mark of a sent correction. */
export interface FindingCorrections {
  readonly recheckingFindingIds: ReadonlySet<string>;
  readonly markCorrectionSent:   (findingId: string) => void;
}

export function useFindingCorrections(findings: readonly BoardResearchFindingDocument[]): FindingCorrections {
  const [sentContents, setSentContents] = useState<ReadonlyMap<string, string>>(() => new Map());
  const recheckingFindingIds = useMemo(() => ResearchStepModel.correctionsStillOpenOf(sentContents, findings), [sentContents, findings]);
  return {
    recheckingFindingIds,
    markCorrectionSent: (findingId) => {
      const finding = findings.find((candidate) => candidate.findingId === findingId);
      if (finding === undefined) return;
      setSentContents((sent) => new Map(sent).set(findingId, ResearchStepModel.findingContentOf(finding)));
    },
  };
}

export interface ResearchAnswerProps {
  readonly setup:                BoardPipelineSetupDocument;
  readonly recheckingFindingIds: ReadonlySet<string>;
  /** The finding a question's subject opened: its layer opens and the row comes into view; `null` for none. */
  readonly shownFindingId?:      string | null;
  readonly onNotRight:           (subject: FindingSubject) => void;
}

export function ResearchAnswer({
  setup, recheckingFindingIds, shownFindingId = null, onNotRight
}: ResearchAnswerProps) {
  const stillReading = setup.continueHold?.kind === 'agent-reading';
  const layers = ResearchStepModel.layersOf(setup.record.findings, recheckingFindingIds, stillReading);
  return <ResearchLayers layers={layers} stillReading={stillReading} shownFindingId={shownFindingId} onNotRight={onNotRight} />;
}
