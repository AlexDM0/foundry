/**
 * A ticket's code change read fresh per request: the change of its branch since it left its target with git's diff, and who in the ticket's
 * runs made each commit, read from the starts and ends its record holds. A held record names no maker; git's author still names each commit.
 */
import type { ForgeTicketCodeChangeDocument } from 'forge-contracts/TicketCodeChangeDocuments';

import type { TicketCodeChangeGitReads }                      from '../../adapters/@types/CodeApprovalParts.ts';
import { TicketCodeChangeMappingUtil, type CommitMakerOfRun } from '../../adapters/board-document/utils/TicketCodeChangeMappingUtil.ts';
import { CommitMakerUtil }                                    from '../../domain/tracker-model/utils/CommitMakerUtil.ts';
import type { StoreReadFace }                                 from '../store/BoardStore.ts';
import { readingBoardOfContents }                             from '../tracker/BoardOfContents.ts';

/** `null` for a reference that names no ticket. */
async function ticketCodeChangeOf(boardReads: StoreReadFace, ticketReference: string, gitReads: TicketCodeChangeGitReads): Promise<ForgeTicketCodeChangeDocument | null> {
  const ticket = readingBoardOfContents(boardReads.requireBoard()).ticketByReference(ticketReference);
  if (ticket === undefined) return null;
  const ticketId = ticket.frontmatter.id;
  const reading = gitReads.changeWithDiffOf(ticketId);
  let makers: ReadonlyMap<string, CommitMakerOfRun> = new Map();
  if (reading.verdict === 'read') {
    const record = await boardReads.ticketArtifacts().readTicketRecord(ticketId);
    const { change } = reading;
    if (record.verdict === 'read') makers = CommitMakerUtil.makersOf(change.commits.map((commit) => commit.commit), change.fromCommit, record.record.entries);
  }
  return TicketCodeChangeMappingUtil.ticketCodeChangeOf({
    ticketId, branch: gitReads.branchOf(ticketId), target: gitReads.targetOf(ticketId), reading, makers
  });
}

export const TicketCodeChangeAssembly = Object.freeze({ ticketCodeChangeOf });
