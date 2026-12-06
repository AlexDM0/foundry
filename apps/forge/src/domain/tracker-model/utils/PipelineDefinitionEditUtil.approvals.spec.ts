/**
 * The draft's edits of an approval and of a hook done by User: a saved approval takes its lists, "Show me" and, on Approve the code alone,
 * its threshold for asking again, keeping what the edit leaves out; picking an entry of the other list moves it; a hook done by User is
 * added, saved, moved and removed as any hook; and an edit that takes away the one deliverer of a file an approval names is refused.
 */
import { describe, expect, test } from 'bun:test';

import { pipelineDefinitionFixture }  from '../../../testing/BoardFixtures.ts';
import type { IssuedIdentifiers }     from '../@types/Pipeline.ts';
import type { DraftEdit }             from '../@types/PipelineDraftEdit.ts';
import { BoardRefusal }               from '../BoardRefusal.ts';
import { PipelineDefinitionEditUtil } from './PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }     from './PipelineDefinitionUtil.ts';

const ISSUED: IssuedIdentifiers = { hooks: 0, gates: 2, prepareSteps: 1 };

type EditedDefinition = ReturnType<typeof PipelineDefinitionEditUtil.definitionAfterEdit>;

function editedBy(edits: readonly DraftEdit[]): EditedDefinition {
  let edited: EditedDefinition = {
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

const TICKET = { kind: 'delivered-file', fileName: 'ticket.md' } as const;
const SPEC = { kind: 'delivered-file', fileName: 'spec.md' } as const;

const CHECK_THE_BUILD = PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build');

describe('save-approval-step', () => {
  test('takes the lists and "Show me" it carries, and names the approval\'s row', () => {
    const edited = editedBy([{
      kind: 'save-approval-step', stepKey: 'approve-the-ticket', name: 'Read the ticket', mustSignOff: [TICKET], alsoSee: [{ kind: 'constitution' }], showMe: 'the-whole-artifact',
    }]);

    expect(edited.definition.ticketPhase.ticketApproval).toEqual({
      name: 'Read the ticket', enabled: true, mustSignOff: [TICKET], alsoSee: [{ kind: 'constitution' }], showMe: 'the-whole-artifact',
    });
    expect(edited.rows).toEqual([{ kind: 'step', stepKey: 'approve-the-ticket' }]);
  });

  test('keeps the stored lists, "Show me" and threshold where the edit carries none', () => {
    const stored = pipelineDefinitionFixture().mergePhase.codeApproval;
    const edited = editedBy([{ kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Read the code' }]);
    expect(edited.definition.mergePhase.codeApproval).toEqual({ ...stored, name: 'Read the code' });
  });

  test('picking a file of the other list moves it', () => {
    const edited = editedBy([{
      kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code', mustSignOff: [SPEC], alsoSee: [SPEC, TICKET]
    }]);
    expect(edited.definition.mergePhase.codeApproval.mustSignOff).toEqual([SPEC]);
    expect(edited.definition.mergePhase.codeApproval.alsoSee).toEqual([TICKET]);
  });

  test('Approve the code takes its threshold for asking again after the merge', () => {
    const edited = editedBy([{
      kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code', askedAgainAfterMergeThresholdLines: 1
    }]);
    expect(edited.definition.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines).toBe(1);
  });

  test('no other approval has the threshold, so carrying it there is refused', () => {
    expect(refusalOf([{
      kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec', askedAgainAfterMergeThresholdLines: 750
    }]))
      .toEqual({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'approve-the-spec', field: 'askedAgainAfterMergeThresholdLines' });
  });
});

describe('a Delivers entry an approval names', () => {
  test('saving the step without the file its approval signs off is refused, and with it kept is not', () => {
    expect(refusalOf([{
      kind: 'save-agent-step', stepKey: 'ticket', name: 'Ticket', delivers: [{ fileName: 'brief.md', expects: { kind: 'exactly-one' } }]
    }]))
      .toEqual({
        reason:  'pipeline-draft-refused',
        problem: {
          code: 'delivery-still-read', field: 'definition.ticketPhase.ticketApproval.mustSignOff[0]', fileName: 'ticket.md', readerName: 'Approve the ticket',
        },
      });
    const kept = editedBy([{
      kind:     'save-agent-step',
      stepKey:  'ticket',
      name:     'Ticket',
      delivers: [{ fileName: 'ticket.md', expects: { kind: 'exactly-one' } }, { fileName: 'brief.md', expects: { kind: 'exactly-one' } }],
    }]);
    expect(kept.definition.ticketPhase.ticket.delivers).toHaveLength(2);
  });

  test('removing a hook whose delivery a hook done by User signs off is refused', () => {
    const architectureReport = { fileName: 'architecture.md', expects: { kind: 'exactly-one' } as const };
    const delivers = { ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check'), delivers: [architectureReport] };
    const signsItOff = { ...CHECK_THE_BUILD, mustSignOff: [{ kind: 'delivered-file' as const, fileName: 'architecture.md' }] };
    expect(refusalOf([
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: delivers },
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: signsItOff },
      { kind: 'remove-hook', hookId: 'hook-1' },
    ])).toMatchObject({ reason: 'pipeline-draft-refused', problem: { code: 'delivery-still-read', fileName: 'architecture.md', readerName: 'Check the build' } });
  });
});

describe('a hook done by User', () => {
  test('is added with its lists at the end of its hook point under the next id', () => {
    const edited = editedBy([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...CHECK_THE_BUILD, mustSignOff: [{ kind: 'the-code' }] } }]);
    expect(edited.definition.hookPoints['after-the-build']).toEqual([{ hookId: 'hook-1', ...CHECK_THE_BUILD, mustSignOff: [{ kind: 'the-code' }] }]);
  });

  test('is saved with its lists, and picking an entry of its other list moves it', () => {
    const edited = editedBy([
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...CHECK_THE_BUILD, mustSignOff: [{ kind: 'the-code' }], alsoSee: [TICKET] } },
      { kind: 'save-hook', hookId: 'hook-1', hook: { ...CHECK_THE_BUILD, mustSignOff: [{ kind: 'the-code' }, TICKET], alsoSee: [TICKET] } },
    ]);
    expect(edited.definition.hookPoints['after-the-build'][0]).toMatchObject({ mustSignOff: [{ kind: 'the-code' }, TICKET], alsoSee: [] });
  });

  test('is moved and removed as any hook', () => {
    const moved = editedBy([
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...CHECK_THE_BUILD, mustSignOff: [TICKET] } },
      { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-ticket' },
    ]);
    expect(moved.definition.hookPoints['after-the-ticket'].map((hook) => hook.hookId)).toEqual(['hook-1']);
    const removed = PipelineDefinitionEditUtil.definitionAfterEdit(moved.definition, moved.identifiersIssued, { kind: 'remove-hook', hookId: 'hook-1' });
    expect(removed.definition.hookPoints['after-the-ticket']).toEqual([]);
  });
});
