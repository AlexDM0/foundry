/**
 * A ticket's change in words and lines. What matters: git's diff cut into its files by their path after the change, each line signed and
 * the files' heads left out; why no diff can be read; and each commit's maker named from the ticket's runs, git's author where no run made it.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardCommitMakerDocument, GaiaTicketCodeChangeDocument } from '../../../@types/board/TicketCodeChangeDocuments.ts';
import { codeChangeOf }                                                from '../../testing/CodeApprovalFixture.ts';
import { exampleTicketPipelineAt }                                     from '../../testing/TicketPipelineFixture.ts';
import { CodeDiffModel }                                               from './CodeDiffModel.ts';

const RENAMED_FILE_DIFF = [
  'diff --git a/docs/old-name.md b/docs/new-name.md',
  'similarity index 90%',
  'rename from docs/old-name.md',
  'rename to docs/new-name.md',
  '@@ -1 +1 @@',
  '-# Old',
  '+# New',
  '\\ No newline at end of file',
  '',
].join('\n');

function changeWith(reading: GaiaTicketCodeChangeDocument['reading']): GaiaTicketCodeChangeDocument {
  return { ...codeChangeOf('behind'), reading };
}

describe('the diff of a ticket\'s change', () => {
  test('names each file by its path after the change and signs each line, leaving the file\'s head and git\'s notes out', () => {
    const read = codeChangeOf('behind');
    if (read.reading.verdict !== 'read') throw new Error('The fixture reads the change.');
    expect(CodeDiffModel.diffOf(changeWith({ ...read.reading, diffText: RENAMED_FILE_DIFF }))).toEqual({
      kind:  'read',
      files: [{ path: 'docs/new-name.md', lines: [{ sign: 'hunk', text: '@@ -1 +1 @@' }, { sign: 'removed', text: '-# Old' }, { sign: 'added', text: '+# New' }] }],
    });
  });

  test('names a file whose path git quotes by that path, without the quotes', () => {
    const read = codeChangeOf('behind');
    if (read.reading.verdict !== 'read') throw new Error('The fixture reads the change.');
    const quotedDiff = ['diff --git "a/docs/tab\\there.md" "b/docs/tab\\there.md"', '@@ -1 +1 @@', '-old', '+new', ''].join('\n');
    const diff = CodeDiffModel.diffOf(changeWith({ ...read.reading, diffText: quotedDiff }));
    expect(diff.kind === 'read' ? diff.files.map((file) => file.path) : null).toEqual(['docs/tab\\there.md']);
  });

  test('says why no diff can be read', () => {
    expect([CodeDiffModel.diffOf(changeWith({ verdict: 'no-branch' })), CodeDiffModel.diffOf(changeWith({ verdict: 'unreadable' }))]).toEqual([
      { kind: 'not-read', sentence: 'The ticket\'s branch is gone, so its change cannot be read.' },
      { kind: 'not-read', sentence: 'Forge could not read the change of this ticket\'s branch.' },
    ]);
  });
});

describe('who made each commit', () => {
  test('names a step, a fixed row, a hook, a bring-up\'s and the Airlock\'s agent by their role, a person as you, and git\'s author for the rest', () => {
    const read = codeChangeOf('behind');
    if (read.reading.verdict !== 'read') throw new Error('The fixture reads the change.');
    const commitOf = (index: number, madeBy: BoardCommitMakerDocument | null) => ({
      commit: `c${String(index)}`, subject: 'A change', authorName: 'Alex Example', madeBy,
    });
    const commits = [
      commitOf(1, { kind: 'step', step: 'builder', jobId: 'J12' }),
      commitOf(2, { kind: 'step', step: 'builder-fixes-the-merge', jobId: 'J12' }),
      commitOf(3, { kind: 'hook', hookId: 'hook-2', jobId: 'J14' }),
      commitOf(4, { kind: 'bring-up', jobId: 'J31' }),
      commitOf(5, { kind: 'airlock', part: 'agent-change', jobId: 'J99' }),
      commitOf(6, { kind: 'airlock', part: 'conflict-re-review', jobId: 'J40' }),
      commitOf(7, { kind: 'person', review: 1 }),
      commitOf(8, null),
    ];
    const roles: Readonly<Record<string, string>> = { J31: 'reviewer' };
    const names = CodeDiffModel.makerNamesOf(changeWith({ ...read.reading, commits }), exampleTicketPipelineAt('approve-the-code'), (jobId) => roles[jobId] ?? null);
    expect(commits.map((commit) => names[commit.commit])).toEqual([
      'Builder', 'Builder fixes the merge', 'Architecture check', 'Reviewer', 'Airlock merge', 'Re-review', 'You', 'Alex Example',
    ]);
    expect(CodeDiffModel.makerNamesOf(changeWith({ verdict: 'no-branch' }), null, () => null)).toEqual({});
  });
});
