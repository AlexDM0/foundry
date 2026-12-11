/**
 * The board document editor's model: which text a route opens in each mode, what can change, the copy's notice, the comparison of forge's
 * defaults with its counts, the breadcrumb, the save's command, and the earlier versions' items.
 */
import { describe, expect, test } from 'bun:test';

import { PAGE_CONTRACT_VERSIONS }                         from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardArtifactsDocument }                    from '../../../@types/board/BoardArtifactsDocuments.ts';
import type { BoardDocumentRouteTarget }                  from '../../shared/routing/BoardDocumentRoute.ts';
import { CONSTITUTION_VERSIONS, EXAMPLE_BOARD_ARTIFACTS } from '../../testing/BoardArtifactsFixture.ts';
import { exampleRecordDefinition }                        from '../../testing/PipelineFixture.ts';
import { EXAMPLE_TIMESTAMP_SLICES }                       from '../../testing/TimestampSlicesFixture.ts';
import { BoardDocumentModel }                             from './BoardDocumentModel.ts';

const DEFINITION = exampleRecordDefinition();

function targetOf(changes: Partial<BoardDocumentRouteTarget>): BoardDocumentRouteTarget {
  return {
    document: { kind: 'constitution' }, mode: 'edit', origin: { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null, ...changes,
  };
}

describe('the document a route opens', () => {
  test('the constitution can change in edit mode only', () => {
    const edit = BoardDocumentModel.openedDocumentOf(EXAMPLE_BOARD_ARTIFACTS, targetOf({}), DEFINITION);
    expect(edit).toMatchObject({
      verdict:  'opened',
      document: {
        fileText: 'forge/constitution.md', tag: null, versionDigits: '9b3e', canChange: true
      }
    });
    expect(BoardDocumentModel.openedDocumentOf(EXAMPLE_BOARD_ARTIFACTS, targetOf({ mode: 'view' }), DEFINITION)).toMatchObject({ document: { canChange: false } });
  });

  test('a copy whose default changed carries the notice; forge\'s default compared counts what changed since the copy', () => {
    const copy = BoardDocumentModel.openedDocumentOf(EXAMPLE_BOARD_ARTIFACTS, targetOf({ document: { kind: 'instructions-copy', agentStep: 'builder' } }), DEFINITION);
    expect(copy).toMatchObject({ document: { tag: 'Your copy', defaultChanged: true, reference: { kind: 'instructions-copy', agentStep: 'builder' } } });
    const compared = BoardDocumentModel.openedDocumentOf(
      EXAMPLE_BOARD_ARTIFACTS,
      targetOf({ document: { kind: 'forge-default', agentStep: 'builder' }, comparesTheDefaults: true }),
      DEFINITION,
    );
    if (compared.verdict !== 'opened' || compared.document.comparison === null) throw new Error('the comparison is not opened');
    expect([compared.document.canChange, compared.document.comparison.sinceDigits]).toEqual([false, 'a71f']);
    expect(BoardDocumentModel.comparisonNoticeOf(compared.document.comparison.changes)).toBe('Forge\'s default changed since you copied it. +1, ~1');
  });

  test('a step with no copy has none to open, and a hook\'s own instructions are named by the hook', () => {
    const planCopy = targetOf({ document: { kind: 'instructions-copy', agentStep: 'plan' } });
    const missing = { verdict: 'missing', sentence: 'This board has no copy of the Plan instructions.' } as const;
    expect(BoardDocumentModel.openedDocumentOf(EXAMPLE_BOARD_ARTIFACTS, planCopy, DEFINITION)).toEqual(missing);
    expect(BoardDocumentModel.openedDocumentOf(EXAMPLE_BOARD_ARTIFACTS, targetOf({ document: { kind: 'hook-instructions', hookId: 'hook-2' } }), DEFINITION))
      .toMatchObject({ document: { fileText: 'Architecture check instructions', fileIsPath: false, tag: 'This board\'s' } });
  });

  test('a hook added in the draft is named by the draft\'s agents in edit mode, as the applied version does not hold it yet', () => {
    const { applied } = EXAMPLE_BOARD_ARTIFACTS;
    const withNewHook: BoardArtifactsDocument = {
      ...EXAMPLE_BOARD_ARTIFACTS,
      draft: applied === null ? null : {
        ...applied,
        instructions: [...applied.instructions, {
          agent:          { kind: 'hook', hookId: 'hook-9' },
          name:           'Security check',
          inUse:          true,
          source:         'hook-own',
          path:           'forge/agents/hook-9.md',
          contentHash:    null,
          deliveredNames: null,
        }],
      },
    };
    const newHook = targetOf({ document: { kind: 'hook-instructions', hookId: 'hook-9' }, origin: { kind: 'hook', hookId: 'hook-9' } });
    expect(BoardDocumentModel.openedDocumentOf(withNewHook, newHook, DEFINITION)).toMatchObject({ document: { fileText: 'Security check instructions' } });
    expect(BoardDocumentModel.crumbsOf(newHook, withNewHook, DEFINITION)[1]?.label).toBe('Security check');
    expect(BoardDocumentModel.crumbsOf({ ...newHook, mode: 'view' }, withNewHook, DEFINITION)[1]?.label).toBe('hook-9');
  });
});

describe('the page around it', () => {
  test('the breadcrumb leads to the pipeline and to where the editor was opened from', () => {
    const builderCopy = targetOf({ document: { kind: 'instructions-copy', agentStep: 'builder' }, origin: { kind: 'step', stepKey: 'builder' } });
    expect(BoardDocumentModel.crumbsOf(builderCopy, null, DEFINITION)).toEqual([
      { label: 'Pipeline', route: { tab: 'pipeline', item: 'edit' } },
      { label: 'Builder', route: { tab: 'pipeline', item: 'edit/step/builder' } },
      { label: 'Instructions', route: null },
    ]);
  });

  test('the breadcrumb names a step by its name in the mode, as a step renamed in the draft', () => {
    const { applied } = EXAMPLE_BOARD_ARTIFACTS;
    const renamed = (entry: NonNullable<BoardArtifactsDocument['applied']>['instructions'][number]) => (
      entry.agent.kind === 'step' && entry.agent.stepKey === 'builder' ? { ...entry, name: 'Example builder' } : entry
    );
    const withRenamedBuilder: BoardArtifactsDocument = {
      ...EXAMPLE_BOARD_ARTIFACTS,
      draft: applied === null ? null : { ...applied, instructions: applied.instructions.map(renamed) },
    };
    const builderCopy = targetOf({ document: { kind: 'instructions-copy', agentStep: 'builder' }, origin: { kind: 'step', stepKey: 'builder' } });
    expect(BoardDocumentModel.crumbsOf(builderCopy, withRenamedBuilder, DEFINITION)[1]?.label).toBe('Example builder');
    expect(BoardDocumentModel.crumbsOf({ ...builderCopy, mode: 'view' }, withRenamedBuilder, DEFINITION)[1]?.label).toBe('Builder');
  });

  test('a save sends the whole text as one edit of the draft at its revision', () => {
    expect(BoardDocumentModel.saveCommandOf(4, { kind: 'constitution' }, '# Rules\n')).toEqual({
      boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand,
      kind:                'pipeline-edit',
      revision:            4,
      edits:               [{ kind: 'write-board-document', document: { kind: 'constitution' }, markdown: '# Rules\n' }],
    });
  });

  test('the earlier versions read newest first by their version and when they were applied', () => {
    if (CONSTITUTION_VERSIONS.readingVerdict !== 'readable') throw new Error('the versions are not readable');
    expect(BoardDocumentModel.earlierItemsOf(CONSTITUTION_VERSIONS.versions, EXAMPLE_TIMESTAMP_SLICES).map((item) => item.label)).toEqual([
      '9b3e · applied 2026-11-12 08:30', 'a71f · applied 2026-11-03 09:00',
    ]);
    const earlierHash = CONSTITUTION_VERSIONS.versions[1]?.contentHash ?? '';
    expect(BoardDocumentModel.earlierStripOf(earlierHash, 'forge/constitution.md')).toBe('Version a71f of forge/constitution.md. Read only.');
  });

  test('a commit no version made reads with its author and when it was committed', () => {
    if (CONSTITUTION_VERSIONS.readingVerdict !== 'readable') throw new Error('the versions are not readable');
    const earlierVersion = CONSTITUTION_VERSIONS.versions[1];
    if (earlierVersion === undefined) throw new Error('the versions hold no earlier version');
    const committedOutside = {
      ...earlierVersion,
      applier: {
        by: 'commit', commit: earlierVersion.commit, authorName: 'Alex Example', authorEmail: 'alex@example.com', committedAt: '2026-11-03T09:00:00Z',
      },
    } as const;
    expect(BoardDocumentModel.earlierItemsOf([committedOutside], EXAMPLE_TIMESTAMP_SLICES).map((item) => item.label)).toEqual([
      'a71f · committed outside a version by Alex Example, 2026-11-03 09:00',
    ]);
  });
});
