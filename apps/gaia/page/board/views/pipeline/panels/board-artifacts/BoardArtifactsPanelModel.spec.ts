/**
 * The Board artifacts panel's model: the constitution with who uses it, then each agent in use in run order with its source; the draft's
 * text and agents in edit mode and the applied version's in view mode; a hook with no instructions written in edit mode only; and the
 * names the instructions deliver set against Delivers, neither where they name none.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardArtifactsDocument }                from '../../../../../@types/board/BoardArtifactsDocuments.ts';
import { CONSTITUTION_TEXT, EXAMPLE_BOARD_ARTIFACTS } from '../../../../testing/BoardArtifactsFixture.ts';
import { exampleRecordDefinition }                    from '../../../../testing/PipelineFixture.ts';
import { BoardArtifactsPanelModel }                   from './BoardArtifactsPanelModel.ts';

const DEFINITION = exampleRecordDefinition();

describe('the panel\'s groups', () => {
  test('the constitution with who uses it, then the instructions of each agent in use, in run order, with their source', () => {
    const [constitution, instructions] = BoardArtifactsPanelModel.groupsOf(EXAMPLE_BOARD_ARTIFACTS, DEFINITION, 'view');
    expect(constitution?.rows.map((row) => [row.label, row.storedAt, row.versionText, row.usedBy.map((name) => name.name)])).toEqual([
      ['constitution.md', 'forge/constitution.md', '9b3e', ['Spec', 'Plan', 'Builder', 'Reviewer', 'Re-review']],
    ]);
    expect(instructions?.rows.map((row) => [row.label, row.sourceText, row.storedAt])).toEqual([
      ['Spec', 'Forge\'s default', '.forge/agents/spec-writer.md'],
      ['Plan', 'Forge\'s default', '.forge/agents/planner.md'],
      ['Test criteria', 'This board\'s', 'forge/agents/hook-1.md'],
      ['Builder', 'Your copy', 'forge/agents/builder.md'],
      ['Architecture check', 'This board\'s', 'forge/agents/hook-2.md'],
      ['Reviewer', 'Your copy', 'forge/agents/reviewer.md'],
      ['Re-review', 'Forge\'s default', '.forge/agents/re-reviewer.md'],
      ['Changelog note', 'This board\'s', 'forge/agents/hook-4.md'],
    ]);
  });

  test('a hook with no instructions yet offers "Write" in edit mode and nothing in view mode', () => {
    const rowOf = (mode: 'view' | 'edit') => BoardArtifactsPanelModel.groupsOf(EXAMPLE_BOARD_ARTIFACTS, DEFINITION, mode)[1]?.rows.find((row) => row.label === 'Changelog note');
    expect(rowOf('edit')).toMatchObject({ openLabel: 'Write', versionText: null, opens: { kind: 'hook-instructions', hookId: 'hook-4' } });
    expect(rowOf('view')?.opens).toBeNull();
  });

  test('each version says who applied it: the version whose update committed it, a commit outside a version, or the draft', () => {
    const appliedOf = (artifacts: BoardArtifactsDocument, mode: 'view' | 'edit', label: string) => BoardArtifactsPanelModel.groupsOf(artifacts, DEFINITION, mode)
      .flatMap((group) => group.rows)
      .find((row) => row.label === label)?.appliedText;
    expect(appliedOf(EXAMPLE_BOARD_ARTIFACTS, 'view', 'constitution.md')).toBe('applied by you with version 3');
    expect(appliedOf(EXAMPLE_BOARD_ARTIFACTS, 'view', 'Builder')).toBe('applied by you with version 3');
    expect(appliedOf(EXAMPLE_BOARD_ARTIFACTS, 'view', 'Plan')).toBeNull();
    expect(appliedOf(EXAMPLE_BOARD_ARTIFACTS, 'edit', 'Changelog note')).toBeNull();
    const { constitution } = EXAMPLE_BOARD_ARTIFACTS;
    const pulled: BoardArtifactsDocument = {
      ...EXAMPLE_BOARD_ARTIFACTS,
      constitution: {
        ...constitution,
        onMainLine: constitution.onMainLine === null ? null : {
          ...constitution.onMainLine,
          applier: {
            by: 'commit', commit: '5e6f7a8b', authorName: 'Alex Example', authorEmail: 'alex@example.com', committedAt: '2026-11-30T09:15:00+01:00'
          }
        },
        inDraft: { change: 'write', text: { markdown: '# New\n', contentHash: 'c0de'.padEnd(64, '0') } },
      },
    };
    expect(appliedOf(pulled, 'view', 'constitution.md')).toBe('committed outside a version by Alex Example');
    expect(appliedOf(pulled, 'edit', 'constitution.md')).toBe('changed in the draft, not applied yet');
  });

  test('edit mode shows the version of the draft\'s text, view mode the main line\'s', () => {
    const changed: BoardArtifactsDocument = {
      ...EXAMPLE_BOARD_ARTIFACTS,
      constitution: { ...EXAMPLE_BOARD_ARTIFACTS.constitution, inDraft: { change: 'write', text: { markdown: '# New\n', contentHash: 'c0de'.padEnd(64, '0') } } },
    };
    expect(BoardArtifactsPanelModel.groupsOf(changed, DEFINITION, 'edit')[0]?.rows[0]?.versionText).toBe('c0de');
    expect(BoardArtifactsPanelModel.groupsOf(changed, DEFINITION, 'view')[0]?.rows[0]?.versionText).toBe(CONSTITUTION_TEXT.contentHash.slice(0, 4));
  });
});

describe('a step\'s instructions', () => {
  test('carry their source and the names they deliver, which Delivers is set against', () => {
    expect(BoardArtifactsPanelModel.stepInstructionsOf(EXAMPLE_BOARD_ARTIFACTS, 'edit', 'builder')).toMatchObject({ source: 'board-copy', sourceText: 'Your copy' });
    const plan = BoardArtifactsPanelModel.stepInstructionsOf(EXAMPLE_BOARD_ARTIFACTS, 'edit', 'plan');
    const delivers = ['plan.md', 'illustration-*.html', 'notes-*.md', 'summary.md', ''];
    expect(BoardArtifactsPanelModel.deliveryLinesOf(plan?.deliveredNames ?? null, delivers)).toEqual({ namedButMissing: ['risks.md'], listedButUnnamed: ['summary.md'] });
    expect(BoardArtifactsPanelModel.deliveryLinesOf(null, ['summary.md'])).toEqual({ namedButMissing: [], listedButUnnamed: [] });
  });
});
