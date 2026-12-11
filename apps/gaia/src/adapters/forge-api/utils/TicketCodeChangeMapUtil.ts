/**
 * Maps a forge's code change of a ticket, its shape already checked, into Gaia's model: each commit with who made it, the files and the diff.
 * Each value list is one record typed both ways, so a value either side adds is a compile error here.
 */
import type { AirlockMergePartDocument, CodeChangingStepDocument }                                  from 'forge-contracts/BoardPageDocuments';
import type { CommitMakerDocument, ForgeTicketCodeChangeDocument, TicketCodeChangeReadingDocument } from 'forge-contracts/TicketCodeChangeDocuments';

import type {
  BoardAirlockMergePart,
  BoardCodeChangingStep,
  BoardCommitMaker,
  BoardTicketCodeChange,
  BoardTicketCodeChangeReading
} from '../../../shared/@types/board/TicketCodeChange.ts';

type BothWays<ForgeValue extends string, GaiaValue extends string> = Record<ForgeValue, GaiaValue> & Record<GaiaValue, ForgeValue>;

const CODE_CHANGING_STEP = {
  'builder':                            'builder',
  'merge-main-into-the-tree-in-build':  'merge-main-into-the-tree-in-build',
  'builder-fixes-the-merge':            'builder-fixes-the-merge',
  'merge-main-into-the-tree-in-review': 'merge-main-into-the-tree-in-review',
  'reviewer':                           'reviewer',
  're-review':                          're-review',
} as const satisfies BothWays<CodeChangingStepDocument, BoardCodeChangingStep>;

const AIRLOCK_MERGE_PART = {
  'merge-main-in':      'merge-main-in',
  'agent-change':       'agent-change',
  'conflict-re-review': 'conflict-re-review',
  'landing':            'landing',
} as const satisfies BothWays<AirlockMergePartDocument, BoardAirlockMergePart>;

const CODE_CHANGE_VOCABULARIES = {
  codeChangingStep: CODE_CHANGING_STEP,
  airlockMergePart: AIRLOCK_MERGE_PART,
} as const;

export type TicketCodeChangeVocabularyName = keyof typeof CODE_CHANGE_VOCABULARIES;

function forgeValuesOf(name: TicketCodeChangeVocabularyName): readonly string[] {
  return Object.keys(CODE_CHANGE_VOCABULARIES[name]);
}

function commitMakerOf(maker: CommitMakerDocument): BoardCommitMaker {
  switch (maker.kind) {
    case 'step':
      return { kind: 'step', step: CODE_CHANGING_STEP[maker.step], jobId: maker.jobId };
    case 'hook':
      return { kind: 'hook', hookId: maker.hookId, jobId: maker.jobId };
    case 'bring-up':
      return { kind: 'bring-up', jobId: maker.jobId };
    case 'airlock':
      return { kind: 'airlock', part: AIRLOCK_MERGE_PART[maker.part], jobId: maker.jobId };
    case 'person':
      return { kind: 'person', review: maker.review };
  }
}

function readingOf(reading: TicketCodeChangeReadingDocument): BoardTicketCodeChangeReading {
  if (reading.verdict !== 'read') return { verdict: reading.verdict };
  return {
    verdict:    'read',
    fromCommit: reading.fromCommit,
    toCommit:   reading.toCommit,
    commits:    reading.commits.map((commit) => ({
      commit: commit.commit, subject: commit.subject, authorName: commit.authorName, madeBy: commit.madeBy === null ? null : commitMakerOf(commit.madeBy)
    })),
    files:    reading.files.map((file) => ({ path: file.path, linesAdded: file.linesAdded, linesRemoved: file.linesRemoved })),
    diffText: reading.diffText,
  };
}

function ticketCodeChangeOf(document: ForgeTicketCodeChangeDocument): BoardTicketCodeChange {
  return {
    ticketId: document.ticketId, branch: document.branch, target: document.target, reading: readingOf(document.reading)
  };
}

export const TicketCodeChangeMapUtil = {
  forgeValuesOf,
  ticketCodeChangeOf,
} as const;
