/**
 * The pipeline the form's ticket runs on, read with its artifacts through the relay and again each time the ticket moves on; `null` until
 * read, when the read fails and where the board has no reader, so the form names its hooks from the applied version meanwhile.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react';

import type { BoardDocument }               from '../../../@types/board/BoardDocument.ts';
import type { BoardTicketPipelineDocument } from '../../../@types/board/TicketArtifactsDocuments.ts';
import type { TicketArtifactsReader }       from '../../@types/BoardServices.ts';
import type { DetailItem }                  from '../../shared/routing/DetailRoute.ts';

export const TicketPipelineReaderContext = createContext<TicketArtifactsReader | null>(null);

/** The ticket's place, so a ticket that moved past a step or a hook point is read again. */
function readKeyOf(board: BoardDocument, item: DetailItem): string | null {
  if (item.form !== 'ticket') return null;
  const ticket = board.page.tickets.find((candidate) => candidate.id === item.ticketId);
  if (ticket === undefined) return null;
  return [ticket.id, ticket.status, ticket.hookPoint?.hookPoint ?? '', ticket.approval?.approvalRowId ?? ''].join(':');
}

export function useTicketPipelineOf(board: BoardDocument, item: DetailItem): BoardTicketPipelineDocument | null {
  const reader = useContext(TicketPipelineReaderContext);
  const readKey = readKeyOf(board, item);
  const ticketId = item.form === 'ticket' ? item.ticketId : null;
  const [read, setRead] = useState<{ readonly key: string; readonly pipeline: BoardTicketPipelineDocument | null } | null>(null);
  useEffect(() => {
    if (readKey === null || ticketId === null || reader === null) return undefined;
    let answerIsStillWanted = true;
    void reader.readArtifacts(ticketId).then((answer) => {
      if (answerIsStillWanted) setRead({ key: readKey, pipeline: answer.verdict === 'read' ? answer.reading.pipeline : null });
    });
    return () => {
      answerIsStillWanted = false;
    };
  }, [readKey, ticketId, reader]);
  return read !== null && read.key === readKey ? read.pipeline : null;
}
