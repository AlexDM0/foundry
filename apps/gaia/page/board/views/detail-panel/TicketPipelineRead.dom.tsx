/**
 * The ticket form's read of the pipeline its ticket runs on. What matters: it reads through the board's reader and reads again once the
 * ticket moves on, and a board with no reader, as in every other spec, reads nothing, so the form names its hooks from the applied version.
 */
import { act, cleanup, render } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocument }         from '../../../@types/board/BoardDocument.ts';
import type { TicketArtifactsReader } from '../../@types/BoardServices.ts';
import type { DetailItem }            from '../../shared/routing/DetailRoute.ts';
import { pipelineBoardStateOf }       from '../../testing/PipelineFixture.ts';
import {
  ARTIFACTS_TICKET_ID,
  artifactsTicket,
  ticketArtifactsOf,
  withArtifactsTicket
} from '../../testing/TicketArtifactsFixture.ts';
import { TicketPipelineReaderContext, useTicketPipelineOf } from './TicketPipelineRead.ts';

const TICKET_FORM: DetailItem = { form: 'ticket', ticketId: ARTIFACTS_TICKET_ID };

function boardAt(status: 'in-progress' | 'in-review'): BoardDocument {
  return withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'), artifactsTicket({ status }));
}

function FiledUnder({ board }: { readonly board: BoardDocument }) {
  const pipeline = useTicketPipelineOf(board, TICKET_FORM);
  return <p>{pipeline === null ? 'not read' : `filed under ${String(pipeline.filedUnderVersion)}`}</p>;
}

function countingReader(): { readonly reader: TicketArtifactsReader; readonly reads: string[] } {
  const reads: string[] = [];
  return {
    reads,
    reader: {
      readArtifacts: (ticketId) => {
        reads.push(ticketId);
        return Promise.resolve({ verdict: 'read', reading: ticketArtifactsOf('building') });
      },
    },
  };
}

async function settled(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

afterEach(() => {
  cleanup();
});

describe('the ticket form\'s read of its pipeline', () => {
  test('reads through the board\'s reader, and again once the ticket moves on', async () => {
    const { reader, reads } = countingReader();
    const rendered = render(<TicketPipelineReaderContext value={reader}><FiledUnder board={boardAt('in-progress')} /></TicketPipelineReaderContext>);
    await settled();
    expect(rendered.container.textContent).toBe(`filed under ${String(ticketArtifactsOf('building').pipeline.filedUnderVersion)}`);
    rendered.rerender(<TicketPipelineReaderContext value={reader}><FiledUnder board={boardAt('in-review')} /></TicketPipelineReaderContext>);
    await settled();
    expect(reads).toEqual([ARTIFACTS_TICKET_ID, ARTIFACTS_TICKET_ID]);
  });

  test('a board with no reader reads nothing', async () => {
    const rendered = render(<FiledUnder board={boardAt('in-progress')} />);
    await settled();
    expect(rendered.container.textContent).toBe('not read');
  });
});
