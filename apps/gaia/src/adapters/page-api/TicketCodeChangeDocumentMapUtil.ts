/** Maps a ticket's code change as Gaia holds it out to the page's document, key by key. */
import type { BoardCommitMakerDocument, GaiaTicketCodeChangeDocument } from '../../../page/@types/board/TicketCodeChangeDocuments.ts';
import type { BoardCommitMaker, BoardTicketCodeChange }                from '../../shared/@types/board/TicketCodeChange.ts';
import { PAGE_CONTRACT_VERSIONS }                                      from '../../shared/constants/PageContractVersions.ts';

function commitMakerOut(maker: BoardCommitMaker): BoardCommitMakerDocument {
  switch (maker.kind) {
    case 'step':
      return { kind: 'step', step: maker.step, jobId: maker.jobId };
    case 'hook':
      return { kind: 'hook', hookId: maker.hookId, jobId: maker.jobId };
    case 'bring-up':
      return { kind: 'bring-up', jobId: maker.jobId };
    case 'airlock':
      return { kind: 'airlock', part: maker.part, jobId: maker.jobId };
    case 'person':
      return { kind: 'person', review: maker.review };
  }
}

function readingOut(reading: BoardTicketCodeChange['reading']): GaiaTicketCodeChangeDocument['reading'] {
  if (reading.verdict !== 'read') return { verdict: reading.verdict };
  return {
    verdict:    'read',
    fromCommit: reading.fromCommit,
    toCommit:   reading.toCommit,
    commits:    reading.commits.map((commit) => ({
      commit: commit.commit, subject: commit.subject, authorName: commit.authorName, madeBy: commit.madeBy === null ? null : commitMakerOut(commit.madeBy)
    })),
    files:    reading.files.map((file) => ({ path: file.path, linesAdded: file.linesAdded, linesRemoved: file.linesRemoved })),
    diffText: reading.diffText,
  };
}

function ticketCodeChangeDocumentOf(codeChange: BoardTicketCodeChange): GaiaTicketCodeChangeDocument {
  return {
    ticketCodeChangeVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketCodeChange,
    ticketId:                codeChange.ticketId,
    branch:                  codeChange.branch,
    target:                  codeChange.target,
    reading:                 readingOut(codeChange.reading),
  };
}

export const TicketCodeChangeDocumentMapUtil = { ticketCodeChangeDocumentOf } as const;
