/** A ticket's code change mapped into the contract: each commit with who in the ticket's runs made it, the files, and the diff as git wrote it. */
import type { CommitMakerDocument, ForgeTicketCodeChangeDocument, TicketCodeChangeReadingDocument } from 'forge-contracts/TicketCodeChangeDocuments';

import type { CommitMaker }               from '../../../domain/tracker-model/@types/TicketRecord.ts';
import type { CodeChangeWithDiffReading } from '../../@types/CodeApprovalParts.ts';

/** A run that names a commit it made; a move by hand only names one. */
export type CommitMakerOfRun = Exclude<CommitMaker, { kind: 'by-hand' }>;

export interface TicketCodeChangeFacts {
  ticketId: string;
  branch:   string;
  target:   string;
  reading:  CodeChangeWithDiffReading;
  /** Who made each commit; a commit it leaves out no run made. */
  makers:   ReadonlyMap<string, CommitMakerOfRun>;
}

function commitMakerOf(maker: Readonly<CommitMakerOfRun>): CommitMakerDocument {
  switch (maker.kind) {
    case 'step':
      return { kind: 'step', step: maker.rowId, jobId: maker.jobId };
    case 'hook':
      return { kind: 'hook', hookId: maker.rowId as `hook-${number}`, jobId: maker.jobId };
    case 'bring-up':
      return { kind: 'bring-up', jobId: maker.jobId };
    case 'airlock':
      return { kind: 'airlock', part: maker.part, jobId: maker.jobId };
    case 'person':
      return { kind: 'person', review: maker.review, userId: maker.userId };
  }
}

function readingOf(facts: Readonly<TicketCodeChangeFacts>): TicketCodeChangeReadingDocument {
  const { reading } = facts;
  if (reading.verdict !== 'read') return { verdict: reading.verdict };
  const { change } = reading;
  return {
    verdict:    'read',
    fromCommit: change.fromCommit,
    toCommit:   change.toCommit,
    commits:    change.commits.map((commit) => {
      const maker = facts.makers.get(commit.commit);
      return {
        commit: commit.commit, subject: commit.subject, authorName: commit.authorName, madeBy: maker === undefined ? null : commitMakerOf(maker)
      };
    }),
    files:    change.files.map((file) => ({ path: file.path, linesAdded: file.linesAdded, linesRemoved: file.linesRemoved })),
    diffText: reading.diffText,
  };
}

function ticketCodeChangeOf(facts: Readonly<TicketCodeChangeFacts>): ForgeTicketCodeChangeDocument {
  return {
    ticketId: facts.ticketId, branch: facts.branch, target: facts.target, reading: readingOf(facts)
  };
}

export const TicketCodeChangeMappingUtil = Object.freeze({ commitMakerOf, ticketCodeChangeOf });
