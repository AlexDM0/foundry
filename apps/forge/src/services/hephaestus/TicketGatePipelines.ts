/**
 * The pipeline a ticket's gates run on: the version the ticket was filed under, with the board settings as applied, so its switches, its
 * placements, their order and its green's phase hash stay its own after a later version. Read through the Board in a hold, from the store
 * outside one; with it, the tools a job's lines find and the gates Customs guards for its worker.
 */
import { isDeepStrictEqual } from 'node:util';

import type { Job }                                                  from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline, PipelineGate, PipelineVersionRecord } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                                                from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil }                                       from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { TicketPipelineVersionUtil }                                 from '../../domain/tracker-model/utils/TicketPipelineVersionUtil.ts';
import { AgentTools, type ToolNamingSteps }                          from '../control/AgentTools.ts';
import type { StoreReadFace }                                        from '../store/BoardStore.ts';

/** The pipeline a job's gates run on; `null` while no pipeline is applied. */
export type JobGatePipelineOf = (job: Readonly<Pick<Job, 'ticketIds'>>) => Readonly<AppliedPipeline> | null;

export type TicketGatePipelineBoard = Pick<Board, 'appliedPipeline' | 'pipelineOfTicket' | 'ticketByReference'>;

/** A ticket the board no longer holds runs the applied pipeline, as a job of no ticket does. */
function pipelineOfTicketOnBoard(board: TicketGatePipelineBoard, ticketId: string | undefined): Readonly<AppliedPipeline> | null {
  const ticket = ticketId === undefined ? undefined : board.ticketByReference(ticketId);
  return ticket === undefined ? board.appliedPipeline() : board.pipelineOfTicket(ticket.frontmatter.id);
}

function pipelineOfJobOnBoard(board: TicketGatePipelineBoard, job: Readonly<Pick<Job, 'ticketIds'>>): Readonly<AppliedPipeline> | null {
  return pipelineOfTicketOnBoard(board, job.ticketIds[0]);
}

/**
 * The gate catalogue Customs guards for a job's worker: the applied version's gates, which every later ticket runs, and those of the version
 * its ticket runs on, which judge its own work though a later version removed them; a gate the two hold alike is named once.
 */
function guardedGatesOfJobOnBoard(board: TicketGatePipelineBoard, job: Readonly<Pick<Job, 'ticketIds'>>): PipelineGate[] {
  const applied = board.appliedPipeline();
  const appliedGates = applied === null ? [] : AppliedPipelineUtil.runGatesOf(applied);
  const ticketPipeline = pipelineOfJobOnBoard(board, job);
  const ticketGates = ticketPipeline === null ? [] : AppliedPipelineUtil.runGatesOf(ticketPipeline);
  return [...appliedGates, ...ticketGates.filter((ticketGate) => !appliedGates.some((appliedGate) => isDeepStrictEqual(appliedGate, ticketGate)))];
}

/**
 * What names the tools on the search path of a job's agent and of its script hook's lines: its ticket's version's steps and gates, the
 * ones its gate lines run and its agent is told to run, with the tools the board settings keep.
 */
function toolNamingStepsOfJobOnBoard(board: TicketGatePipelineBoard, job: Readonly<Pick<Job, 'ticketIds'>>): ToolNamingSteps | null {
  return AgentTools.appliedToolNamingStepsOf(pipelineOfJobOnBoard(board, job));
}

/**
 * Outside a hold, from what the store holds now. The versions and the tickets are read once, at the first job that asks, and the tickets
 * only where more than one version exists, since with one every ticket runs it.
 */
function storedPipelineOfJobOf(reads: Pick<StoreReadFace, 'readPipelineVersions' | 'listTickets'>, applied: Readonly<AppliedPipeline> | null): JobGatePipelineOf {
  let versions: readonly PipelineVersionRecord[] | null = null;
  let filedVersionByTicketId: ReadonlyMap<string, number | null | undefined> | null = null;
  return (job) => {
    if (applied === null) return null;
    if (versions === null) {
      const versionsReading = reads.readPipelineVersions();
      versions = versionsReading.verdict === 'readable' ? versionsReading.versions : [];
    }
    if (versions.length <= 1) return applied;
    filedVersionByTicketId ??= new Map(reads.listTickets().tickets.map((ticket) => [ticket.frontmatter.id, ticket.frontmatter.pipelineVersion]));
    const [ticketId] = job.ticketIds;
    if (ticketId === undefined || !filedVersionByTicketId.has(ticketId)) return applied;
    return TicketPipelineVersionUtil.pipelineOfTicketOf(applied, versions, filedVersionByTicketId.get(ticketId));
  };
}

export const TicketGatePipelines = Object.freeze({
  pipelineOfTicketOnBoard,
  pipelineOfJobOnBoard,
  guardedGatesOfJobOnBoard,
  toolNamingStepsOfJobOnBoard,
  storedPipelineOfJobOf,
});
