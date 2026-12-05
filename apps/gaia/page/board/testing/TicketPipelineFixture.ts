/** The pipeline a ticket runs on as the page reads it with the ticket's artifacts: the example record's phases and no hook point's list. */
import type { BoardTicketPipelineDocument } from '../../@types/board/TicketArtifactsDocuments.ts';
import { exampleRecordDefinition }          from './PipelineFixture.ts';

export function exampleTicketPipeline(changes: Partial<BoardTicketPipelineDocument> = {}): BoardTicketPipelineDocument {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = exampleRecordDefinition();
  return {
    filedUnderVersion: 1, ticketPhase, buildPhase, reviewPhase, mergePhase, hookPoints: [], ...changes
  };
}
