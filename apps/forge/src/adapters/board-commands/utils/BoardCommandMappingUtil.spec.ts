/**
 * The contract's board command mapped into forge's: each kind and each typed draft edit maps to forge's with equal fields, an agent
 * step's and a gate step's among them, optional ones kept only when sent, and the mapped command shares no array with the contract's, so
 * the model may change it without touching the read.
 */
import { describe, expect, test } from 'bun:test';

import { BOARD_COMMAND_SAMPLES }   from '../../../testing/BoardCommandSamples.ts';
import { BoardCommandMappingUtil } from './BoardCommandMappingUtil.ts';

/** The one kind whose fields the model shapes differently: a new track's choice holds the model's track proposal. */
const KINDS_THE_MODEL_RESHAPES: readonly string[] = ['ticket-track-set', 'gate-profile-start', 'pipeline-setup-step'];

describe('a board command', () => {
  for (const command of Object.values(BOARD_COMMAND_SAMPLES).filter((sample) => !KINDS_THE_MODEL_RESHAPES.includes(sample.kind))) {
    test(`${command.kind} maps to forge's command of the same kind with equal fields`, () => {
      expect<unknown>(BoardCommandMappingUtil.controlCommandOf(command)).toEqual(command);
    });
  }

  test('a line choice of a new track maps to the model\'s proposal, and the other choices as sent', () => {
    expect(BoardCommandMappingUtil.controlCommandOf(BOARD_COMMAND_SAMPLES['ticket-track-set'])).toEqual({
      kind:             'ticket-track-set',
      ticketReferences: ['7', '8'],
      line:             {
        kind:     'new-track',
        proposal: {
          epicKey: 'checkout-redesign', title: 'Checkout redesign', kind: 'proto', reason: 'The new checkout lands as one.'
        }
      },
    });
    expect(BoardCommandMappingUtil.controlCommandOf({ kind: 'ticket-track-set', ticketReferences: ['7'], line: { kind: 'main-line' } }))
      .toEqual({ kind: 'ticket-track-set', ticketReferences: ['7'], line: { kind: 'main-line' } });
    expect(BoardCommandMappingUtil.controlCommandOf({ kind: 'ticket-track-set', ticketReferences: ['7'], line: { kind: 'track', epicKey: 'search' } }))
      .toEqual({ kind: 'ticket-track-set', ticketReferences: ['7'], line: { kind: 'track', epicKey: 'search' } });
  });

  test('an optional field the body did not send stays absent', () => {
    const mapped = BoardCommandMappingUtil.controlCommandOf({ kind: 'job-fresh', jobId: 'J1' });

    expect(mapped).toEqual({ kind: 'job-fresh', jobId: 'J1' });
    expect(Object.hasOwn(mapped, 'incidentId')).toBe(false);
  });

  test('an anchor with no columns, quote or diagram keeps none of them', () => {
    const anchor = {
      view: 'code', versionNumber: 5, lines: { from: 17, to: 23 }, sectionPath: ['3 Behaviour'], surroundingLines: { from: 15, to: 25 }
    } as const;
    const mapped = BoardCommandMappingUtil.controlCommandOf({
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'spec.md', anchor, text: 'Split this block.'
    });

    expect(mapped.kind === 'artifact-session-comment' ? mapped.anchor : null).toEqual({ ...anchor, sectionPath: ['3 Behaviour'] });
    expect(Object.keys(mapped.kind === 'artifact-session-comment' ? mapped.anchor ?? {} : {})).toEqual(['view', 'versionNumber', 'lines', 'sectionPath', 'surroundingLines']);
  });

  test('a list is copied, never shared', () => {
    const command = BOARD_COMMAND_SAMPLES['ticket-ready'];
    const mapped = BoardCommandMappingUtil.controlCommandOf(command);

    expect(mapped.kind === 'ticket-ready' ? mapped.ticketReferences : null).not.toBe(command.ticketReferences);
  });

  test('a hook edit maps each hook field, a script hook\'s secrets copied, never shared', () => {
    const command = BOARD_COMMAND_SAMPLES['pipeline-edit'];
    const mapped = BoardCommandMappingUtil.controlCommandOf(command);
    const sentHook = command.edits.find((edit) => edit.kind === 'save-hook');
    const mappedHook = mapped.kind === 'pipeline-edit' ? mapped.edits.find((edit) => edit.kind === 'save-hook') : undefined;

    expect<unknown>(mappedHook).toEqual(sentHook);
    expect(mappedHook?.hook.workDoneBy === 'script' && sentHook?.hook.workDoneBy === 'script' && mappedHook.hook.secrets !== sentHook.hook.secrets).toBe(true);
  });

  test('an approval\'s save and a hook done by User map their lists, "Show me" and the threshold, each list copied, never shared', () => {
    const command = BOARD_COMMAND_SAMPLES['pipeline-edit'];
    const mapped = BoardCommandMappingUtil.controlCommandOf(command);
    const mappedEdits = mapped.kind === 'pipeline-edit' ? mapped.edits : [];
    const sentApproval = command.edits.find((edit) => edit.kind === 'save-approval-step' && edit.mustSignOff !== undefined);
    const mappedApproval = mappedEdits.find((edit) => edit.kind === 'save-approval-step' && edit.mustSignOff !== undefined);
    const sentSignOffHook = command.edits.find((edit) => edit.kind === 'add-hook' && edit.hook.workDoneBy === 'you');
    const mappedSignOffHook = mappedEdits.find((edit) => edit.kind === 'add-hook' && edit.hook.workDoneBy === 'you');

    expect<unknown>(mappedApproval).toEqual(sentApproval);
    expect(mappedApproval?.kind === 'save-approval-step' && sentApproval?.kind === 'save-approval-step' && mappedApproval.mustSignOff !== sentApproval.mustSignOff).toBe(true);
    expect<unknown>(mappedSignOffHook).toEqual(sentSignOffHook);
  });

  test('an agent step\'s Context, bounds and plan\'s way and a gate step\'s count map as sent, the Context copied, never shared', () => {
    const command = BOARD_COMMAND_SAMPLES['pipeline-edit'];
    const mapped = BoardCommandMappingUtil.controlCommandOf(command);
    const mappedEdits = mapped.kind === 'pipeline-edit' ? mapped.edits : [];
    const sentReviewer = command.edits.find((edit) => edit.kind === 'save-agent-step' && edit.stepKey === 'reviewer');
    const mappedReviewer = mappedEdits.find((edit) => edit.kind === 'save-agent-step' && edit.stepKey === 'reviewer');

    expect<unknown>(mappedReviewer).toEqual(sentReviewer);
    expect(mappedReviewer?.kind === 'save-agent-step' && sentReviewer?.kind === 'save-agent-step' && mappedReviewer.context !== sentReviewer.context).toBe(true);
    expect(mappedEdits.filter((edit) => edit.kind === 'save-gate-step').map((edit) => edit.whenAGateFails))
      .toEqual([undefined, { kind: 'returns-the-work', atMostTimes: 3 }, { kind: 'halts-for-you' }]);
  });

  test('an agent step\'s save that sends only its name keeps every field of the record absent', () => {
    const nameOnly = { kind: 'save-agent-step', stepKey: 'reviewer', name: 'Reviewer' } as const;
    const mapped = BoardCommandMappingUtil.controlCommandOf({ kind: 'pipeline-edit', revision: 1, edits: [nameOnly] });

    expect(mapped.kind === 'pipeline-edit' ? mapped.edits : null).toEqual([nameOnly]);
  });

  test('an approval\'s save that sends only its name keeps every list and the threshold absent', () => {
    const nameOnly = { kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code' } as const;
    const mapped = BoardCommandMappingUtil.controlCommandOf({ kind: 'pipeline-edit', revision: 1, edits: [nameOnly] });

    expect(mapped.kind === 'pipeline-edit' ? mapped.edits : null).toEqual([nameOnly]);
  });
});

describe('a setup command forge names otherwise', () => {
  test('a profile of the open setup\'s draft is a profile from the one draft, and one of no setup from the applied pipeline', () => {
    expect(BoardCommandMappingUtil.controlCommandOf({
      kind: 'gate-profile-start', setupId: 'S1', gateName: 'test', phase: 'build'
    })).toEqual({
      kind: 'gate-profile-start', fromDraft: true, gateName: 'test', phase: 'build'
    });
    expect(BoardCommandMappingUtil.controlCommandOf({
      kind: 'gate-profile-start', setupId: null, gateName: 'test', phase: 'build'
    })).toEqual({
      kind: 'gate-profile-start', fromDraft: false, gateName: 'test', phase: 'build'
    });
  });

  test('a setup start with no agent maps with none, and the agent beside a hook\'s instructions names that hook', () => {
    expect(BoardCommandMappingUtil.controlCommandOf({ kind: 'pipeline-setup-start', replacesUnreadablePipeline: true }))
      .toEqual({ kind: 'pipeline-setup-start', replacesUnreadablePipeline: true });
    const besideAHook = { kind: 'pipeline-document-agent-start', document: { kind: 'hook-instructions', hookId: 'hook-2' }, writes: 'auto-apply' } as const;
    expect(BoardCommandMappingUtil.controlCommandOf(besideAHook)).toEqual(besideAHook);
  });

  test('the design step is forge\'s pipeline step, and the agent step is Billing, behind which the agent is chosen', () => {
    expect(BoardCommandMappingUtil.controlCommandOf({
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'design', move: 'continue'
    })).toEqual({
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'continue'
    });
    expect(BoardCommandMappingUtil.controlCommandOf({
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'agent', move: 'continue'
    })).toMatchObject({ step: 'billing' });
  });
});
