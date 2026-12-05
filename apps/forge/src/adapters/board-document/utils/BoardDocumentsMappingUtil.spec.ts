/**
 * The board's documents mapped into the contract. What matters: a path's segment names the constitution, a copyable step's copy or a
 * hook's own instructions and nothing else; an applier keeps its version or its commit; a commit of no version maps to no document, so the
 * route answers 404; an unreadable main line keeps its path.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocumentState }   from '../../../domain/tracker-model/@types/BoardDocumentsView.ts';
import { BoardDocumentsMappingUtil } from './BoardDocumentsMappingUtil.ts';

const COMMIT = 'a71f'.repeat(10);
const TEXT = { markdown: '# Example Agency\n', contentHash: 'e85a'.repeat(16) };

describe('a path\'s board document', () => {
  test('is the constitution, a copyable step\'s copy or a hook\'s own instructions', () => {
    expect(BoardDocumentsMappingUtil.boardDocumentOfKey('constitution')).toEqual({ kind: 'constitution' });
    expect(BoardDocumentsMappingUtil.boardDocumentOfKey('re-review')).toEqual({ kind: 'instructions-copy', agentStep: 're-review' });
    expect(BoardDocumentsMappingUtil.boardDocumentOfKey('hook-12')).toEqual({ kind: 'hook-instructions', hookId: 'hook-12' });
  });

  test('is nothing for a step no board may copy, a copy\'s file name or a malformed hook id', () => {
    for (const key of ['approve-the-code', 'planner', 'hook-0', 'hook-', 'copied-from']) expect(BoardDocumentsMappingUtil.boardDocumentOfKey(key), key).toBeNull();
  });
});

describe('the board\'s documents', () => {
  const constitution: BoardDocumentState = {
    path:       'forge/constitution.md',
    onMainLine: {
      text:    TEXT,
      applier: {
        by: 'version', versionNumber: 4, appliedBy: 'USER', appliedAt: '2026-12-01T10:00:00+01:00', commit: COMMIT
      }
    },
    inDraft: { change: 'remove', text: null },
  };

  test('carry each document\'s main line text with who applied it and the draft\'s change', () => {
    const reading = BoardDocumentsMappingUtil.boardDocumentsReadingOf({
      verdict:   'read',
      documents: {
        constitution, stepInstructions: [], hookInstructions: [], applied: { constitutionUsedBy: [{ kind: 'hook', hookId: 'hook-3' }], instructions: [] }, draft: null,
      },
    });
    expect(reading).toEqual({
      readingVerdict: 'readable',
      documents:      {
        constitution,
        stepInstructions: [],
        hookInstructions: [],
        applied:          { constitutionUsedBy: [{ kind: 'hook', hookId: 'hook-3' }], instructions: [] },
        draft:            null,
      },
    });
  });

  test('of a main line git cannot read name the path', () => {
    expect(BoardDocumentsMappingUtil.boardDocumentsReadingOf({ verdict: 'main-line-unreadable', path: 'forge/agents/builder.md' }))
      .toEqual({ readingVerdict: 'main-line-unreadable', path: 'forge/agents/builder.md' });
  });
});

describe('a board document\'s versions', () => {
  test('carry each commit with its version, none at a removal, and the commit as the applier where no version made it', () => {
    const applier = {
      by: 'commit', commit: COMMIT, author: { name: 'Alex Example', email: 'alex@example.com' }, at: '2026-11-30T09:15:00+01:00'
    } as const;
    expect(BoardDocumentsMappingUtil.versionsReadingOf({ verdict: 'read', path: 'forge/agents/hook-3.md', versions: [{ commit: COMMIT, contentHash: null, applier }] }))
      .toEqual({ readingVerdict: 'readable', path: 'forge/agents/hook-3.md', versions: [{ commit: COMMIT, contentHash: null, applier: { by: 'commit', commit: COMMIT } }] });
  });

  test('give one version\'s text, and no document for a commit of no version', () => {
    expect(BoardDocumentsMappingUtil.versionReadingOf({
      verdict: 'read', path: 'forge/constitution.md', commit: COMMIT, text: TEXT
    })).toEqual({
      readingVerdict: 'readable', path: 'forge/constitution.md', commit: COMMIT, text: TEXT
    });
    expect(BoardDocumentsMappingUtil.versionReadingOf({ verdict: 'not-a-version' })).toBeNull();
  });
});
