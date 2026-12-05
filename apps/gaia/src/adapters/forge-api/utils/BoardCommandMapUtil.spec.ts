/**
 * Gaia's board commands mapped to the forge's contract: each kind to the contract's command of that kind, only kinds the forge takes from a client;
 * Gaia's names reach the contract's (`ticketId` as `ticketReference`, `runsIn` as `in`); a key Gaia holds as `null` is absent, in a pipeline
 * edit too; every typed edit, line choice and track command keeps its values; a rollback names `discardsDraft` only once the view warned;
 * a setup starts with no agent, and the pipeline agent beside a board artifact names the contract's board document.
 */
import { describe, expect, test }      from 'bun:test';
import { FORGE_CONTROL_COMMAND_KINDS } from 'forge-contracts/ForgeControlCommandKinds';

import type { BoardCommand, BoardTicketLineChoice }               from '../../../shared/@types/board/BoardCommand.ts';
import { EXAMPLE_BOARD_COMMAND_DOCUMENTS, exampleBoardCommandOf } from '../../page-api/testing/ExampleBoardCommandDocuments.ts';
import { BoardCommandMapUtil }                                    from './BoardCommandMapUtil.ts';

const EXAMPLE_COMMANDS: BoardCommand[] = Object.values(EXAMPLE_BOARD_COMMAND_DOCUMENTS).map(exampleBoardCommandOf);

const BY_HAND_KINDS = ['ticket-unready', 'ticket-reopen', 'ticket-status-set', 'log-note', 'namespace-set'];

function exampleCommandOf<Kind extends BoardCommand['kind']>(kind: Kind): Extract<BoardCommand, { readonly kind: Kind }> {
  return exampleBoardCommandOf(EXAMPLE_BOARD_COMMAND_DOCUMENTS[kind]) as Extract<BoardCommand, { readonly kind: Kind }>;
}

describe('the kinds Gaia sends', () => {
  test('are each a kind the forge takes from a client', () => {
    const contractKinds: readonly string[] = FORGE_CONTROL_COMMAND_KINDS;
    expect(BoardCommandMapUtil.kinds.filter((kind) => !contractKinds.includes(kind))).toEqual([]);
  });

  test('hold no kind only the forge\'s command line runs', () => {
    const kindsGaiaSends = new Set<string>(BoardCommandMapUtil.kinds);
    expect(BY_HAND_KINDS.filter((kind) => kindsGaiaSends.has(kind))).toEqual([]);
  });
});

describe('contractCommandOf', () => {
  test.each(EXAMPLE_COMMANDS)('maps $kind to the contract\'s command of the same kind', (command) => {
    expect(BoardCommandMapUtil.contractCommandOf(command).kind).toBe(command.kind);
  });

  test('maps the Assistant\'s switch to the contract\'s command, on and off', () => {
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-assistant-set', on: true })).toEqual({ kind: 'pipeline-assistant-set', on: true });
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-assistant-set', on: false })).toEqual({ kind: 'pipeline-assistant-set', on: false });
  });

  test('names a ticket by its reference, and leaves out a key Gaia holds as null', () => {
    const hold = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('ticket-hold'));
    expect(hold).toEqual({ kind: 'ticket-hold', ticketReference: '001', reason: 'Waits for the example provider.' });
    const deliveryByHand = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('ticket-deliver-by-hand'));
    expect(deliveryByHand).toEqual({ kind: 'ticket-deliver-by-hand', ticketReference: '002', commit: '0123abc' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('ticket-ready'))).toEqual({ kind: 'ticket-ready', ticketReferences: ['001', '002'] });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('job-message'))).toEqual({ kind: 'job-message', jobId: 'J4', text: 'Use the example provider.' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('intake-close'))).toEqual({ kind: 'intake-close', proposedDraftSets: [['D1', 'D2'], []] });
  });

  test('maps an answer\'s choices, a budget in dollars, a resume\'s target and a chart window', () => {
    const answer = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('decision-answer'));
    expect(answer).toEqual({ kind: 'decision-answer', decisionId: 'E2', answer: { form: 'letters', choices: ['b'], note: 'Keep the old basket too.' } });
    const withoutNote = BoardCommandMapUtil.contractCommandOf({ kind: 'decision-answer', decisionId: 'E3', answer: { form: 'letters', choices: ['a', 'bc'] } });
    expect(withoutNote).toEqual({ kind: 'decision-answer', decisionId: 'E3', answer: { form: 'letters', choices: ['a', 'bc'] } });
    const billing = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-setup-billing'));
    expect(billing).toEqual({ kind: 'pipeline-setup-billing', setupId: 'S2', billing: { mode: 'api', maxBudgetUsd: 12.5 } });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('interrupted-work-resume'))).toEqual({ kind: 'interrupted-work-resume', target: { ticketReference: '002' } });
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'interrupted-work-resume', target: 'all' })).toEqual({ kind: 'interrupted-work-resume', target: 'all' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('chart-range-set'))).toEqual({
      kind:  'chart-range-set',
      range: {
        kind: 'window', from: 'start', to: 'now', tickMinutes: null
      }
    });
  });

  test('maps every typed draft edit to the contract\'s typed edit', () => {
    const contractCommand = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-draft-edit'));
    expect(contractCommand).toEqual({
      kind:          'pipeline-draft-edit',
      setupId:       'S2',
      draftRevision: 4,
      edits:         [
        {
          target: 'gate',
          name:   'unit',
          value:  {
            name: 'unit', run: 'bun test', fix: 'bun run lint:fix', in: '/apps/web', network: ['registry.example.com'], writes: []
          },
        },
        { target: 'gate', name: 'retired', value: null },
        { target: 'phase-order', phase: 'review', names: ['unit', 'lint'] },
        { target: 'prepare', name: 'install', value: { name: 'install', run: 'bun install' } },
        { target: 'prepare-order', names: ['install'] },
        { target: 'review', value: { name: 'review', reReview: { thresholdLines: 40 } } },
        { target: 'constitution', value: { path: 'docs/constitution.md' } },
        {
          target: 'role',
          role:   'builder',
          value:  { model: 'opus', effort: 'high', instructions: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'builder' }, { kind: 'file', path: 'docs/brief.md' }] },
        },
        { target: 'role', role: 'assistant', value: {} },
        { target: 'role', role: 'reviewer', value: { documents: { spec: 'always', plan: 'if-person-approved' } } },
        { target: 'role', role: 'specAgent', value: { model: 'sonnet', effort: 'medium' } },
        { target: 'airlock', value: {} },
        { target: 'tools', value: [{ name: 'bun', path: '/Users/example/.bun/bin/bun' }, { name: 'docker' }] },
        { target: 'tools', value: null },
        { target: 'approval', approval: 'merge', value: true },
        { target: 'approval', approval: 'plan', value: false },
        { target: 'ticket-writing', value: 'spec-then-plan' },
        { target: 'ticket-writing', value: null },
      ],
    });
  });

  test('puts tickets on a line by their references, a new track\'s reason only when given, and every line choice', () => {
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('ticket-track-set'))).toEqual({
      kind:             'ticket-track-set',
      ticketReferences: ['001', '002'],
      line:             {
        kind: 'new-track', epicKey: 'example-track', title: 'Example track', trackKind: 'proto', reason: 'The checkout lands together.'
      },
    });
    const lineOf = (line: BoardTicketLineChoice) => BoardCommandMapUtil.contractCommandOf({ kind: 'ticket-track-set', ticketIds: ['001'], line });
    expect(lineOf({
      kind: 'new-track', epicKey: 'example-track', title: 'Example track', trackKind: 'normal', reason: null
    })).toMatchObject({
      line: {
        kind: 'new-track', epicKey: 'example-track', title: 'Example track', trackKind: 'normal'
      }
    });
    expect(lineOf({ kind: 'track', epicKey: 'example-track' })).toMatchObject({ line: { kind: 'track', epicKey: 'example-track' } });
    expect(lineOf({ kind: 'main-line' })).toMatchObject({ line: { kind: 'main-line' } });
    expect(lineOf({
      kind: 'new-track', epicKey: 'example-track', title: 'Example track', trackKind: 'normal', reason: null
    })).not.toHaveProperty('line.reason');
  });

  test('names a track by its epic key, and a kind switch\'s ticket by its reference, `null` when the switch is now', () => {
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('track-merge-to-main'))).toEqual({ kind: 'track-merge-to-main', epicKey: 'example-track' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('track-bring-main-in'))).toEqual({ kind: 'track-bring-main-in', epicKey: 'example-track' });
    const switchCancel = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('track-kind-switch-cancel'));
    expect(switchCancel).toEqual({ kind: 'track-kind-switch-cancel', epicKey: 'example-track' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('track-kind-set'))).toEqual({
      kind: 'track-kind-set', epicKey: 'example-track', trackKind: 'normal', afterTicketReference: '002'
    });
    expect(BoardCommandMapUtil.contractCommandOf({
      kind: 'track-kind-set', epicKey: 'example-track', trackKind: 'proto', afterTicketId: null
    })).toEqual({
      kind: 'track-kind-set', epicKey: 'example-track', trackKind: 'proto', afterTicketReference: null
    });
  });

  test('maps an agent by its vendor and its program, followed on the machine or pinned to a path', () => {
    const programPath = '/Users/example/.local/bin/example-agent';
    const followingAgent = { vendor: 'example-agent', program: { follows: 'machine' } } as const;
    const pinnedAgent = { vendor: 'example-agent', program: { pinned: programPath } };
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-setup-agent'))).toEqual({ kind: 'pipeline-setup-agent', setupId: 'S2', agent: followingAgent });
    const billedByKey = { mode: 'api', maxBudgetUsd: 4 } as const;
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-agent-set'))).toEqual({ kind: 'pipeline-agent-set', agent: pinnedAgent, billing: billedByKey });
    const machineProgram = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('machine-agent-program-set'));
    expect(machineProgram).toEqual({ kind: 'machine-agent-program-set', vendor: 'example-agent', programPath });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('agent-look-again'))).toEqual({ kind: 'agent-look-again' });
  });

  test('starts a setup with its agent alone, so the record opens at its billing step', () => {
    const agent = { vendor: 'example-agent', program: { follows: 'machine' } } as const;
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-setup-start'))).toEqual({ kind: 'pipeline-setup-start', agent, replacesUnreadablePipeline: false });
  });

  test('starts a setup with no agent for the forge to find one, and shows a step already reached by its contract name', () => {
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-setup-start', replacesUnreadablePipeline: true }))
      .toEqual({ kind: 'pipeline-setup-start', replacesUnreadablePipeline: true });
    const stepShown = {
      kind: 'pipeline-setup-step', setupId: 'S2', step: 'pipeline', move: 'open'
    } as const;
    expect(BoardCommandMapUtil.contractCommandOf(stepShown)).toEqual(stepShown);
  });

  test('starts the pipeline agent beside a board artifact as the contract\'s board document, and passes its other moves as they are', () => {
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-document-agent-start')))
      .toEqual({ kind: 'pipeline-document-agent-start', document: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first' });
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-document-agent-start', artifact: { kind: 'hook-instructions', hookId: 'hook-2' }, writes: 'auto-apply' }))
      .toEqual({ kind: 'pipeline-document-agent-start', document: { kind: 'hook-instructions', hookId: 'hook-2' }, writes: 'auto-apply' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-document-agent-message')))
      .toEqual({ kind: 'pipeline-document-agent-message', text: 'Name the example rule in one line.' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-document-agent-writes'))).toEqual({ kind: 'pipeline-document-agent-writes', writes: 'auto-apply' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-document-agent-proposal'))).toEqual({ kind: 'pipeline-document-agent-proposal', move: 'apply' });
  });

  test('sends a tool named without a path by its name alone, for the forge to find, and no list as null', () => {
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-tools-set'))).toEqual({ kind: 'pipeline-tools-set', tools: [{ name: 'gh' }] });
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-tools-set', tools: null })).toEqual({ kind: 'pipeline-tools-set', tools: null });
  });
});

describe('contractCommandOf, on the edit session\'s commands', () => {
  test('names the ticket by its reference, the file by its name, and keeps every key of a comment\'s anchor', () => {
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('artifact-session-comment'))).toEqual({
      kind:            'artifact-session-comment',
      ticketReference: '004',
      fileName:        'spec.md',
      anchor:          {
        view:             'preview',
        versionNumber:    4,
        lines:            { from: 20, to: 20 },
        columns:          { from: 5, to: 18 },
        sectionPath:      ['Example spec', 'Behaviour'],
        quote:            'Theme[Read theme]',
        surroundingLines: { from: 17, to: 23 },
        diagram:          {
          lines: { from: 17, to: 23 }, diagramKind: 'flowchart', nodeId: 'Theme', nodeLabel: 'Read theme'
        },
      },
      text: 'Name the theme tokens here.',
    });
  });

  test('leaves out an anchor\'s absent columns, quote and diagram, and keeps a comment with no anchor as null', () => {
    const comment = exampleCommandOf('artifact-session-comment');
    if (comment.anchor === null) throw new Error('The example comment has an anchor.');
    const bareAnchor = {
      ...comment.anchor, columns: null, quote: null, diagram: null
    };
    expect(BoardCommandMapUtil.contractCommandOf({ ...comment, anchor: bareAnchor })).toEqual({
      kind:            'artifact-session-comment',
      ticketReference: '004',
      fileName:        'spec.md',
      anchor:          {
        view: 'preview', versionNumber: 4, lines: { from: 20, to: 20 }, sectionPath: ['Example spec', 'Behaviour'], surroundingLines: { from: 17, to: 23 },
      },
      text: 'Name the theme tokens here.',
    });
    expect(BoardCommandMapUtil.contractCommandOf({ ...comment, anchor: null })).toHaveProperty('anchor', null);
  });

  test('sends User\'s own replacement lines, and none when the agent\'s apply', () => {
    const apply = exampleCommandOf('artifact-session-proposal-apply');
    expect(BoardCommandMapUtil.contractCommandOf(apply)).toEqual({
      kind: 'artifact-session-proposal-apply', ticketReference: '004', fileName: 'plan.md', proposalId: 'P2', replacementLines: [['- Read the theme from tokens.'], []],
    });
    expect(BoardCommandMapUtil.contractCommandOf({ ...apply, replacementLines: null })).toEqual({
      kind: 'artifact-session-proposal-apply', ticketReference: '004', fileName: 'plan.md', proposalId: 'P2',
    });
  });

  test('sends Compact, Clear and findings by the ticket and the file, and an approval by its document', () => {
    const compact = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('artifact-session-compact'));
    const clear = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('artifact-session-clear'));
    expect(compact).toEqual({ kind: 'artifact-session-compact', ticketReference: '004', fileName: 'plan.md' });
    expect(clear).toEqual({ kind: 'artifact-session-clear', ticketReference: '004', fileName: 'ticket.md' });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('artifact-findings-send'))).toEqual({
      kind: 'artifact-findings-send', ticketReference: '004', fileName: 'plan.md', text: 'Name the page the plan adds.'
    });
    expect(BoardCommandMapUtil.contractCommandOf(exampleCommandOf('ticket-document-approve'))).toEqual({
      kind: 'ticket-document-approve', ticketReference: '004', document: 'spec', version: 5
    });
  });

  test('keeps a first save\'s base version as null, which the contract names', () => {
    const save = { ...exampleCommandOf('artifact-session-save'), baseVersion: null };
    expect(BoardCommandMapUtil.contractCommandOf(save)).toEqual({
      kind: 'artifact-session-save', ticketReference: '004', fileName: 'spec.md', baseVersion: null, markdown: '# Example spec\n\n## Outcome\n',
    });
  });
});

describe('the commands of the pipeline\'s draft', () => {
  test('send every kind of edit, with a value Gaia holds as null left out, so the forge keeps the stored one', () => {
    const edit = BoardCommandMapUtil.contractCommandOf(exampleCommandOf('pipeline-edit'));
    if (edit.kind !== 'pipeline-edit') throw new Error('an edit maps to another kind');
    expect(edit.revision).toBe(3);
    expect(edit.edits.map((draftEdit) => draftEdit.kind)).toEqual(EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-edit'].edits.map((draftEdit) => draftEdit.kind));
    expect(edit.edits.filter((draftEdit) => draftEdit.kind === 'save-agent-step')).toEqual([
      {
        kind:           'save-agent-step',
        stepKey:        're-review',
        name:           'Re-review',
        model:          'opus',
        effort:         'high',
        thresholdLines: 40,
        context:        [{ kind: 'constitution' }, { kind: 'delivered-file', fileName: 'ticket.md' }],
        boundTurns:     90,
        readsTheCode:   false,
      },
      {
        kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', model: 'opus', effort: 'high', turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone',
      },
      { kind: 'save-agent-step', stepKey: 'ticket', name: 'Ticket' },
      {
        kind:     'save-agent-step',
        stepKey:  'builder',
        name:     'Builder',
        model:    'sonnet',
        effort:   'medium',
        delivers: [
          { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
          { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
          { fileName: 'risks-*.md', expects: { kind: 'at-least-one', atMost: 3 } },
        ],
      },
    ]);
    expect(edit.edits.filter((draftEdit) => draftEdit.kind === 'save-gate-step' || draftEdit.kind === 'define-gate')).toEqual([
      {
        kind: 'save-gate-step', stepKey: 'airlock-merge', name: 'Airlock merge', placedGateIds: ['gate-2', 'gate-1'], reReviewAfterConflictThresholdLines: 20
      },
      {
        kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: [], whenAGateFails: { kind: 'returns-the-work', atMostTimes: 3 }
      },
      {
        kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], whenAGateFails: { kind: 'halts-for-you' }
      },
      expect.objectContaining({ kind: 'define-gate', placeInGateStep: 'build-gates' }),
    ]);
    expect(edit.edits.find((draftEdit) => draftEdit.kind === 'define-gate')).not.toHaveProperty('forgeOnly');
    expect(edit.edits.find((draftEdit) => draftEdit.kind === 'save-gate')).toMatchObject({ gateId: 'gate-1', forgeOnly: true });
  });

  test('name discardsDraft on a rollback only once the view warned that the draft goes', () => {
    const warned = { kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: true } as const;
    expect(BoardCommandMapUtil.contractCommandOf(warned)).toEqual(warned);
    expect(BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: false })).toEqual({ kind: 'pipeline-rollback', versionNumber: 2 });
    expect([BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-update' }), BoardCommandMapUtil.contractCommandOf({ kind: 'pipeline-discard' })])
      .toEqual([{ kind: 'pipeline-update' }, { kind: 'pipeline-discard' }]);
  });
});
