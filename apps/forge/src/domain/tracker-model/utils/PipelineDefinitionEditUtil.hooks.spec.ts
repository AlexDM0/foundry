/**
 * The draft's edits of a hook: an added hook gets the next id forge issues, which no later hook takes again, at the end of its hook point;
 * a save keeps its id and place; a move places it last at any hook point, a dormant one too, unless it would pass the sign-off of what it
 * delivers; a remove takes it out; a save or a move that leaves a later hook's file undelivered is refused beside the definition it made, so
 * the refusal is placed in it; and an edit of an id the definition does not hold is refused.
 */
import { describe, expect, test } from 'bun:test';

import { pipelineDefinitionFixture }  from '../../../testing/BoardFixtures.ts';
import type { IssuedIdentifiers }     from '../@types/Pipeline.ts';
import type { DraftEdit, HookFields } from '../@types/PipelineDraftEdit.ts';
import { BoardRefusal }               from '../BoardRefusal.ts';
import { PipelineDefinitionEditUtil } from './PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }     from './PipelineDefinitionUtil.ts';

const ISSUED: IssuedIdentifiers = { hooks: 0, gates: 2, prepareSteps: 1 };

const ARCHITECTURE_CHECK: HookFields = PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check');

const STAGING_SMOKE: HookFields = { ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Staging smoke'), command: 'bun run smoke:staging' } as HookFields;

function editedBy(edits: readonly DraftEdit[]): ReturnType<typeof PipelineDefinitionEditUtil.definitionAfterEdit> {
  let edited: ReturnType<typeof PipelineDefinitionEditUtil.definitionAfterEdit> = {
    definition: pipelineDefinitionFixture(), identifiersIssued: ISSUED, rows: [], problem: null
  };
  for (const edit of edits) {
    edited = PipelineDefinitionEditUtil.definitionAfterEdit(edited.definition, edited.identifiersIssued, edit);
    if (edited.problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem: edited.problem });
  }
  return edited;
}

function refusalOf(edits: readonly DraftEdit[]): unknown {
  try {
    editedBy(edits);
  } catch (error) {
    if (error instanceof BoardRefusal) return error.detail;
    throw error;
  }
  throw new Error('the edit was not refused');
}

const ADD_ARCHITECTURE_CHECK: DraftEdit = { kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK };

describe('add-hook', () => {
  test('issues the next hook id, appends the hook and names its row', () => {
    const edited = editedBy([ADD_ARCHITECTURE_CHECK, { kind: 'add-hook', hookPoint: 'after-the-build', hook: STAGING_SMOKE }]);

    expect(edited.definition.hookPoints['after-the-build'].map((hook) => [hook.hookId, hook.name])).toEqual([['hook-1', 'Architecture check'], ['hook-2', 'Staging smoke']]);
    expect(edited.identifiersIssued).toEqual({ ...ISSUED, hooks: 2 });
    expect(edited.rows).toEqual([{ kind: 'hook', hookId: 'hook-2' }]);
  });

  test('never gives a removed hook\'s id to a new one', () => {
    const edited = editedBy([ADD_ARCHITECTURE_CHECK, { kind: 'remove-hook', hookId: 'hook-1' }, ADD_ARCHITECTURE_CHECK]);
    expect(edited.definition.hookPoints['after-the-build'].map((hook) => hook.hookId)).toEqual(['hook-2']);
  });
});

describe('save-hook', () => {
  test('keeps the id and the place, and may change who does the work', () => {
    const edited = editedBy([ADD_ARCHITECTURE_CHECK, { kind: 'save-hook', hookId: 'hook-1', hook: STAGING_SMOKE }]);
    expect(edited.definition.hookPoints['after-the-build']).toEqual([{ hookId: 'hook-1', ...STAGING_SMOKE }]);
    expect(edited.rows).toEqual([{ kind: 'hook', hookId: 'hook-1' }]);
  });
});

describe('move-hook', () => {
  test('places the hook last at its new hook point, a dormant one too, its id kept', () => {
    const fixture = pipelineDefinitionFixture();
    expect(fixture.reviewPhase.enabled).toBe(false);
    const edited = editedBy([
      ADD_ARCHITECTURE_CHECK,
      { kind: 'add-hook', hookPoint: 'after-the-review', hook: STAGING_SMOKE },
      { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-review' },
    ]);
    expect(edited.definition.hookPoints['after-the-build']).toEqual([]);
    expect(edited.definition.hookPoints['after-the-review'].map((hook) => hook.hookId)).toEqual(['hook-2', 'hook-1']);
    expect(edited.rows).toEqual([{ kind: 'hook', hookId: 'hook-1' }]);
  });

  test('refuses a move past the approval that signs off what the hook delivers, the hook left where it was', () => {
    const deliversNotes: HookFields = { ...ARCHITECTURE_CHECK, delivers: [{ fileName: '*.md', expects: { kind: 'any-number', atMost: null } }] };
    expect(refusalOf([
      { kind: 'add-hook', hookPoint: 'after-the-spec-or-ticket-step', hook: deliversNotes },
      { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-ticket' },
    ])).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code:         'moved-after-its-sign-off',
        field:        'definition.hookPoints.after-the-ticket[0]',
        hookName:     'Architecture check',
        changedEntry: { kind: 'delivered-file', fileName: '*.md' },
        approvalName: 'Approve the ticket',
      },
    });
  });
});

describe('remove-hook', () => {
  test('takes the hook out and names its row', () => {
    const edited = editedBy([ADD_ARCHITECTURE_CHECK, { kind: 'remove-hook', hookId: 'hook-1' }]);
    expect(edited.definition.hookPoints['after-the-build']).toEqual([]);
    expect(edited.rows).toEqual([{ kind: 'hook', hookId: 'hook-1' }]);
  });
});

describe('an edit of a hook that takes away the one deliverer of a file a later hook reads', () => {
  const DELIVERS_FINDINGS: HookFields = { ...ARCHITECTURE_CHECK, delivers: [{ fileName: 'findings.md', expects: { kind: 'any-number', atMost: null } }] };
  const READS_FINDINGS: HookFields = { ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Findings triage'), context: [{ kind: 'delivered-file', fileName: 'findings.md' }] };
  const DELIVERER_AND_READER: readonly DraftEdit[] = [
    { kind: 'add-hook', hookPoint: 'after-the-build', hook: DELIVERS_FINDINGS },
    { kind: 'add-hook', hookPoint: 'after-the-build', hook: READS_FINDINGS },
  ];

  test('saved, is refused beside the definition it made, whose hook the refusal\'s field indexes into', () => {
    const saveWithoutDelivers: DraftEdit = { kind: 'save-hook', hookId: 'hook-1', hook: ARCHITECTURE_CHECK };
    const edited = PipelineDefinitionEditUtil.definitionAfterEdit(editedBy(DELIVERER_AND_READER).definition, { ...ISSUED, hooks: 2 }, saveWithoutDelivers);

    expect(edited.problem).toEqual({
      code: 'delivery-still-read', field: 'definition.hookPoints.after-the-build[1].context[0]', fileName: 'findings.md', readerName: 'Findings triage'
    });
    expect(edited.definition.hookPoints['after-the-build'].map((hook) => [hook.hookId, hook.workDoneBy === 'you' ? null : hook.delivers])).toEqual([
      ['hook-1', []], ['hook-2', []],
    ]);
  });

  test('moved past its reader, is refused beside the definition it made, the reader first at its hook point', () => {
    const edits: readonly DraftEdit[] = [...DELIVERER_AND_READER, { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-review' }];
    const definition = PipelineDefinitionEditUtil.uncheckedDefinitionAfterEdits(pipelineDefinitionFixture(), ISSUED, edits);

    expect(refusalOf(edits)).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'delivery-still-read', field: 'definition.hookPoints.after-the-build[0].context[0]', fileName: 'findings.md', readerName: 'Findings triage'
      },
    });
    expect(definition.hookPoints['after-the-build'].map((hook) => hook.hookId)).toEqual(['hook-2']);
    expect(definition.hookPoints['after-the-review'].map((hook) => hook.hookId)).toEqual(['hook-1']);
  });
});

describe('a hook the definition does not hold', () => {
  test.each<DraftEdit>([
    { kind: 'save-hook', hookId: 'hook-7', hook: ARCHITECTURE_CHECK },
    { kind: 'move-hook', hookId: 'hook-7', toHookPoint: 'after-the-review' },
    { kind: 'remove-hook', hookId: 'hook-7' },
  ])('$kind is refused at its hook id, naming the hooks there are', (edit) => {
    expect(refusalOf([ADD_ARCHITECTURE_CHECK, edit])).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'names-no-hook', field: 'hookId', hookId: 'hook-7', hookIds: ['hook-1']
      }
    });
  });
});
