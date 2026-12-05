/**
 * An untrusted body of a board kind read into the contract's command. What matters: every kind reads to itself with each optional field it
 * takes, the ticket document kinds too; a key the kind does not name is left behind, but a key a comment's anchor does not name refuses the
 * body; a missing or misshapen field, a field-string draft edit, a hook edit outside its closed shape and a foreign kind read as `null`.
 */
import { readFileSync }           from 'node:fs';
import { join }                   from 'node:path';
import { describe, expect, test } from 'bun:test';

import type { BoardTicketLineChoiceDocument }                 from 'forge-contracts/BoardCommand';
import { BOARD_COMMAND_SAMPLES, COMMENT_ANCHOR_SAMPLE }       from '../../../testing/BoardCommandSamples.ts';
import { BoardCommandReadingUtil, type BoardContractCommand } from './BoardCommandReadingUtil.ts';

function bodyOf(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

const PREPARE_STEP_LEFT = { kind: 'leave', dialog: { kind: 'add-a-prepare-step' } } as const;

const AIRLOCK_COPY = { kind: 'instructions-copy', agentStep: 'airlock' };

describe('a body of a board kind', () => {
  for (const command of Object.values(BOARD_COMMAND_SAMPLES)) {
    test(`${command.kind} reads to the command it names`, () => {
      expect(BoardCommandReadingUtil.boardCommandOf(bodyOf(command))).toEqual(command);
    });
  }

  test('a setup start with no agent reads with none, for forge to find the machine\'s program', () => {
    expect(BoardCommandReadingUtil.boardCommandOf({ kind: 'pipeline-setup-start', replacesUnreadablePipeline: false }))
      .toEqual({ kind: 'pipeline-setup-start', replacesUnreadablePipeline: false });
  });

  test('a key the kind does not name is left behind', () => {
    expect(BoardCommandReadingUtil.boardCommandOf({ kind: 'ticket-unhold', ticketReference: '7', admission: { filedByJob: 'J1' } }))
      .toEqual({ kind: 'ticket-unhold', ticketReference: '7' });
  });

  test.each([
    ['a missing ticket', { kind: 'ticket-priority', priority: 'high' }],
    ['a priority outside the list', { kind: 'ticket-priority', ticketReference: '7', priority: 'urgent' }],
    ['a stop mode that is a fresh agent', { kind: 'job-stop', jobId: 'J1', mode: 'fresh' }],
    ['a revision that is no whole number', {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 1.5, resumesBoard: false
    }],
    ['a billing with a key it does not hold', { kind: 'pipeline-setup-start', billing: { mode: 'subscription', key: 'secret' }, replacesUnreadablePipeline: false }],
    ['no draft edit', {
      kind: 'pipeline-draft-edit', setupId: 'S1', draftRevision: 0, edits: []
    }],
    ['a line choice of no known kind', { kind: 'ticket-track-set', ticketReferences: ['7'], line: { kind: 'group', epicKey: 'checkout' } }],
    ['a new track of no known kind', {
      kind:             'ticket-track-set',
      ticketReferences: ['7'],
      line:             {
        kind: 'new-track', epicKey: 'checkout-redesign', title: 'Checkout redesign', trackKind: 'fast'
      }
    }],
    ['a kind switch after no ticket and not null', {
      kind: 'track-kind-set', epicKey: 'checkout-redesign', trackKind: 'proto', afterTicketReference: 7
    }],
    ['an answer of no form', { kind: 'decision-answer', decisionId: 'D1', answer: { choices: ['a'] } }],
    ['a picture with no name', { kind: 'intake-start', text: 'Add a page.', pictures: [{ pictureId: 'a1b2' }] }],
    ['two of the three ticks', {
      kind: 'pipeline-constitution-edit', setupId: 'S1', revision: 0, draftedFrom: { contributing: true, research: true }
    }],
    ['a step move other than continue or open', {
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'reopen'
    }],
    ['the agent beside a board document of no known kind', { kind: 'pipeline-document-agent-start', document: { kind: 'readme' }, writes: 'ask-first' }],
    ['the agent beside a copy of a step no copy exists of', { kind: 'pipeline-document-agent-start', document: AIRLOCK_COPY, writes: 'auto-apply' }],
    ['a held write\'s word other than apply or discard', { kind: 'pipeline-document-agent-proposal', move: 'keep' }],
    ['a window with no tick', { kind: 'chart-range-set', range: { kind: 'window', from: '-4h', to: 'now' } }],
    ['an approval of a document that is neither spec nor plan', {
      kind: 'ticket-document-approve', ticketReference: '7', document: 'brief', version: 2
    }],
    ['a session move with no file name', { kind: 'artifact-session-turn-stop', ticketReference: '7' }],
    ['the effect reading, which forge 7.0 no longer takes', {
      kind: 'ticket-document-effect-read', ticketReference: '7', document: 'plan', version: 2
    }],
    ['a save on a version that is no whole number', {
      kind: 'artifact-session-save', ticketReference: '7', fileName: 'spec.md', baseVersion: '4', markdown: '# Spec\n'
    }],
    ['a save with no markdown', {
      kind: 'artifact-session-save', ticketReference: '7', fileName: 'spec.md', baseVersion: null
    }],
    ['a comment with no anchor key', {
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'spec.md', text: 'Why?'
    }],
    ['an anchor with a key it does not name', {
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'spec.md', anchor: { ...COMMENT_ANCHOR_SAMPLE, rendered: '<p>' }, text: 'Why?'
    }],
    ['an anchor whose lines end before they start', {
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'spec.md', anchor: { ...COMMENT_ANCHOR_SAMPLE, lines: { from: 5, to: 4 } }, text: 'Why?'
    }],
    ['an anchor of a view that is neither Preview nor Code', {
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'spec.md', anchor: { ...COMMENT_ANCHOR_SAMPLE, view: 'split' }, text: 'Why?'
    }],
    ['a diagram anchor with no node', {
      kind:            'artifact-session-comment',
      ticketReference: '7',
      fileName:        'spec.md',
      anchor:          { ...COMMENT_ANCHOR_SAMPLE, diagram: { lines: { from: 20, to: 20 }, diagramKind: 'flowchart', nodeLabel: 'Theme toggled' } },
      text:            'Why?',
    }],
    ['replacement lines that are no list of lists', {
      kind: 'artifact-session-proposal-apply', ticketReference: '7', fileName: 'plan.md', proposalId: 'P2', replacementLines: ['- Add the example page.']
    }],
    ['a proposal mode outside the list', {
      kind: 'artifact-session-mode-set', ticketReference: '7', fileName: 'spec.md', mode: 'always'
    }],
    ['a secret sent to an agent hook', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind:      'add-hook',
        hookPoint: 'after-the-build',
        hook:      {
          name:         'Example review',
          workDoneBy:   'agent',
          model:        'sonnet',
          effort:       'medium',
          context:      [],
          codeAccess:   'none',
          delivers:     [],
          network:      { kind: 'does-not-reach' },
          boundTurns:   20,
          whenItSaysNo: { kind: 'never-blocks' },
          secrets:      ['EXAMPLE_TOKEN'],
        },
      }],
    }],
    ['a hook done by User with a bound', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind:      'add-hook',
        hookPoint: 'after-the-build',
        hook:      {
          name: 'Example sign-off', workDoneBy: 'you', mustSignOff: [{ kind: 'the-code' }], alsoSee: [], showMe: 'the-whole-artifact', boundMinutes: 1,
        },
      }],
    }],
    ['the code in an approval step\'s list', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec', mustSignOff: [{ kind: 'the-code' }]
      }],
    }],
    ['a file forge keeps by no name it gives', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind:      'add-hook',
        hookPoint: 'after-the-build',
        hook:      {
          name:         'Example review',
          workDoneBy:   'script',
          command:      'bun run example',
          reads:        [{ kind: 'kept-by-forge', file: 'ticket.json' }],
          codeAccess:   'none',
          delivers:     [],
          network:      { kind: 'does-not-reach' },
          boundMinutes: 1,
          secrets:      [],
          whenItSaysNo: { kind: 'never-blocks' },
        },
      }],
    }],
    ['a "Show me" outside its choices', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec', showMe: 'the-diff'
      }],
    }],
    ['a file forge keeps in an agent step\'s Context', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', context: [{ kind: 'kept-by-forge', file: 'meta.json' }]
      }],
    }],
    ['a plan made in no way forge offers', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', howThePlanIsMade: 'by-the-reviewer'
      }]
    }],
    ['a red that never blocks at a gate step', {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: [], whenAGateFails: { kind: 'never-blocks' }
      }],
    }],
    ['a switch of an agent step', { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-step-switch', stepKey: 'builder', enabled: false }] }],
    ['a hook moved to no hook point', { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-deploy' }] }],
    ['a hook named by no id forge issues', { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'gate-1' }] }],
    ['a copy of an agent no board may copy', { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'copy-instructions', agentStep: 'approve-the-code' }] }],
    ['a board document of no kind forge knows', { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'write-board-document', document: { kind: 'readme' }, markdown: '' }] }],
    ['"Add a hook" dropped with no reserved id', { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build' } } }],
    ['a dialog left with no unsaved values', { kind: 'pipeline-dialog-leave', move: { kind: 'leave', dialog: { kind: 'add-a-prepare-step' } } }],
    ['a dialog left with values of no kind of edit', { kind: 'pipeline-dialog-leave', move: { ...PREPARE_STEP_LEFT, unsavedEdit: { name: 'Example' } } }],
    ['a left dialog of a row no kind names', { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { kind: 'row', row: { kind: 'column' } } } }],
    ['a kind outside the board\'s', { kind: 'ticket-add', title: 'Example' }],
    ['a control contract kind', { kind: 'hephaestus-pause' }],
  ])('%s reads as null', (_case, body) => {
    expect(BoardCommandReadingUtil.boardCommandOf(body)).toBeNull();
  });

  test('a comment on no lines reads with a null anchor', () => {
    expect(BoardCommandReadingUtil.boardCommandOf({
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'plan.md', anchor: null, text: 'Split the second step.'
    })).toEqual({
      kind: 'artifact-session-comment', ticketReference: '7', fileName: 'plan.md', anchor: null, text: 'Split the second step.'
    });
  });

  test('a kind switch that waits for no ticket reads with a null ticket', () => {
    expect(BoardCommandReadingUtil.boardCommandOf({
      kind: 'track-kind-set', epicKey: 'checkout-redesign', trackKind: 'proto', afterTicketReference: null
    }))
      .toEqual({
        kind: 'track-kind-set', epicKey: 'checkout-redesign', trackKind: 'proto', afterTicketReference: null
      });
  });

  test('a gate step\'s switch reads as sent, and a red that returns the work with no count returns it twice', () => {
    const switchedOff = { kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false } as const;
    const countless = {
      kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], whenAGateFails: { kind: 'returns-the-work' }
    } as const;
    const returnsTwice = { ...countless, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 2 } } as const;

    expect(BoardCommandReadingUtil.boardCommandOf({ kind: 'pipeline-edit', revision: 2, edits: [switchedOff, countless] }))
      .toEqual({ kind: 'pipeline-edit', revision: 2, edits: [switchedOff, returnsTwice] });
  });

  test('a board document\'s edits read as sent, and "Add a hook" names the id its left dialog reserved', () => {
    const sampledHook = BOARD_COMMAND_SAMPLES['pipeline-edit'].edits.find((edit) => edit.kind === 'add-hook');
    if (sampledHook === undefined) throw new Error('The samples add no hook');
    const command: BoardContractCommand = {
      kind:     'pipeline-edit',
      revision: 1,
      edits:    [
        { kind: 'write-board-document', document: { kind: 'instructions-copy', agentStep: 'builder' }, markdown: '# Builder\n' },
        { kind: 'copy-instructions', agentStep: 'reviewer' },
        { kind: 'return-instructions-to-default', agentStep: 're-review' },
        { ...sampledHook, reservedHookId: 'hook-4' },
      ],
    };
    expect(BoardCommandReadingUtil.boardCommandOf(command)).toEqual(command);
  });

  test('a dialog left the first time as "Add a hook" reads with no reserved id, and one dropped names it', () => {
    const firstLeft = { kind: 'add-a-hook', hookPoint: 'after-the-review' } as const;
    const unsavedEdit = { kind: 'add-hook', hookPoint: 'after-the-review' };
    const leave: BoardContractCommand = { kind: 'pipeline-dialog-leave', move: { kind: 'leave', dialog: firstLeft, unsavedEdit } };
    const drop: BoardContractCommand = { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { ...firstLeft, reservedHookId: 'hook-2' } } };
    const newGate: BoardContractCommand = { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { kind: 'new-gate', placeInGateStep: null } } };
    for (const body of [leave, drop, newGate]) expect(BoardCommandReadingUtil.boardCommandOf(body)).toEqual(body);
  });

  test('a first save reads with a null base version', () => {
    expect(BoardCommandReadingUtil.boardCommandOf({
      kind: 'artifact-session-save', ticketReference: '7', fileName: 'spec.md', baseVersion: null, markdown: ''
    }))
      .toEqual({
        kind: 'artifact-session-save', ticketReference: '7', fileName: 'spec.md', baseVersion: null, markdown: ''
      });
  });

  test('names each board kind and no other', () => {
    expect(Object.keys(BOARD_COMMAND_SAMPLES).every(BoardCommandReadingUtil.isBoardCommandKind)).toBe(true);
    expect(BoardCommandReadingUtil.isBoardCommandKind('hephaestus-pause')).toBe(false);
  });
});

describe('the line of a ticket-track-set', () => {
  const API_REFERENCE = readFileSync(join(import.meta.dir, '..', '..', '..', '..', 'docs', 'reference', 'hephaestus-api.md'), 'utf8')
    .replaceAll(/\s+/g, ' ');

  test.each<[string, BoardTicketLineChoiceDocument]>([
    ['{ kind: \'main-line\' }', { kind: 'main-line' }],
    ['{ kind: \'track\', epicKey }', { kind: 'track', epicKey: 'checkout' }],
    ['{ kind: \'new-track\', epicKey, title, trackKind, reason? }', {
      kind: 'new-track', epicKey: 'checkout', title: 'Checkout', trackKind: 'normal', reason: 'One release.'
    }],
  ])('the API reference documents %s, and a body of that shape reads', (documentedShape, line) => {
    expect(API_REFERENCE).toContain(documentedShape);
    expect(BoardCommandReadingUtil.boardCommandOf({ kind: 'ticket-track-set', ticketReferences: ['7'], line }))
      .toEqual({ kind: 'ticket-track-set', ticketReferences: ['7'], line });
  });

  test('a line without its kind is refused', () => {
    expect(BoardCommandReadingUtil.boardCommandOf({ kind: 'ticket-track-set', ticketReferences: ['7'], line: { epicKey: 'checkout' } })).toBeNull();
  });
});
