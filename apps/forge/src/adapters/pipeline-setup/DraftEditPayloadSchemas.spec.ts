/**
 * The closed shape of each kind of draft edit: a well-formed edit reads as itself, an approval's and a hook done by User's lists among them,
 * and a missing, misshapen or unknown key names its field.
 */
import { describe, expect, test } from 'bun:test';

import type { DraftEdit }          from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { DraftEditPayloadSchemas } from './DraftEditPayloadSchemas.ts';

const GATE_FIELDS = {
  name:                  'Example lint',
  folder:                null,
  command:               'bun run lint',
  fixCommand:            null,
  network:               { kind: 'reaches', domains: ['registry.npmjs.org'] },
  writesOutsideWorktree: [],
  definedBy:             ['eslint.config.js'],
} as const;

const PREPARE_STEP_FIELDS = {
  name: 'Example install', folder: '/', command: 'bun install', network: { kind: 'does-not-reach' }
} as const;

const AGENT_HOOK_FIELDS = {
  name:         'Architecture check',
  workDoneBy:   'agent',
  model:        'sonnet',
  effort:       'medium',
  context:      [{ kind: 'delivered-file', fileName: 'plan.md' }, { kind: 'constitution' }],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'architecture-report.md', expects: { kind: 'exactly-one' } }],
  network:      { kind: 'does-not-reach' },
  boundTurns:   20,
  whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 },
} as const;

const SCRIPT_HOOK_FIELDS = {
  name:         'Post to #storefront',
  workDoneBy:   'script',
  command:      'bun scripts/post-to-slack.ts',
  reads:        [],
  codeAccess:   'none',
  delivers:     [],
  network:      { kind: 'reaches', domains: ['hooks.example.com'] },
  boundMinutes: 1,
  secrets:      ['EXAMPLE_WEBHOOK_URL'],
  whenItSaysNo: { kind: 'never-blocks' },
} as const;

const SIGN_OFF_HOOK_FIELDS = {
  name:        'Check the build',
  workDoneBy:  'you',
  mustSignOff: [{ kind: 'the-code' }],
  alsoSee:     [{ kind: 'delivered-file', fileName: 'ticket.md' }, { kind: 'constitution' }],
  showMe:      'the-whole-artifact',
} as const;

/** The product owner is an agent of forge's own, whose instructions no board copies. */
const COPY_OF_THE_PRODUCT_OWNER = { kind: 'instructions-copy', agentStep: 'product-owner' };

const ONE_EDIT_OF_EVERY_KIND: readonly DraftEdit[] = [
  { kind: 'set-ticket-route', route: 'spec-then-plan' },
  { kind: 'set-review-phase', enabled: true },
  { kind: 'set-code-approver', codeApprover: 'airlock-only' },
  { kind: 'set-step-switch', stepKey: 'approve-the-ticket', enabled: false },
  {
    kind:           'save-agent-step',
    stepKey:        're-review',
    name:           'Re-review',
    model:          'sonnet',
    effort:         'medium',
    thresholdLines: 750,
    delivers:       [{ fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } }],
  },
  {
    kind: 'save-gate-step', stepKey: 'airlock-merge', name: 'Airlock merge', placedGateIds: ['gate-1'], reReviewAfterConflictThresholdLines: 750
  },
  {
    kind:                               'save-approval-step',
    stepKey:                            'approve-the-code',
    name:                               'Approve the code',
    mustSignOff:                        [],
    alsoSee:                            [{ kind: 'delivered-file', fileName: 'spec.md' }],
    showMe:                             'what-changed-since-signed-off',
    askedAgainAfterMergeThresholdLines: 750,
  },
  {
    kind: 'define-gate', gate: structuredClone(GATE_FIELDS) as never, placeInGateStep: null, forgeOnly: true
  },
  { kind: 'save-gate', gateId: 'gate-2', gate: structuredClone(GATE_FIELDS) as never },
  { kind: 'remove-gate', gateId: 'gate-2' },
  { kind: 'add-prepare-step', prepareStep: structuredClone(PREPARE_STEP_FIELDS) as never },
  { kind: 'save-prepare-step', prepareStepId: 'prepare-1', prepareStep: structuredClone(PREPARE_STEP_FIELDS) as never },
  { kind: 'remove-prepare-step', prepareStepId: 'prepare-1' },
  { kind: 'order-prepare-steps', prepareStepIds: ['prepare-2', 'prepare-1'] },
  { kind: 'set-ticket-artifact-storage', adapterId: 'files' },
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: structuredClone(AGENT_HOOK_FIELDS) as never },
  { kind: 'save-hook', hookId: 'hook-1', hook: structuredClone(SCRIPT_HOOK_FIELDS) as never },
  { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-review' },
  { kind: 'remove-hook', hookId: 'hook-1' },
  { kind: 'write-board-document', document: { kind: 'hook-instructions', hookId: 'hook-1' }, markdown: '# Architecture check\n' },
  { kind: 'copy-instructions', agentStep: 'builder' },
  { kind: 'return-instructions-to-default', agentStep: 're-review' },
];

describe('a draft edit read from JSON', () => {
  test('an approval saved with its name alone reads as itself, keeping the stored lists', () => {
    const nameOnly = { kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec' };
    expect<unknown>(DraftEditPayloadSchemas.draftEditReadingOf(nameOnly, 0)).toEqual({ verdict: 'read', value: nameOnly });
  });

  test('a hook done by User and a hook reading a file forge keeps read as themselves', () => {
    const signOff = { kind: 'add-hook', hookPoint: 'after-the-build', hook: SIGN_OFF_HOOK_FIELDS };
    expect<unknown>(DraftEditPayloadSchemas.draftEditReadingOf(JSON.parse(JSON.stringify(signOff)), 0)).toEqual({ verdict: 'read', value: signOff });
    const readsTheRecord = { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...AGENT_HOOK_FIELDS, context: [{ kind: 'kept-by-forge', file: 'meta.json' }] } };
    expect<unknown>(DraftEditPayloadSchemas.draftEditReadingOf(JSON.parse(JSON.stringify(readsTheRecord)), 0)).toEqual({ verdict: 'read', value: readsTheRecord });
  });

  test('a hook that returns the work with no count sent returns it at most twice, a count sent is kept', () => {
    const withoutCount = { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...AGENT_HOOK_FIELDS, whenItSaysNo: { kind: 'returns-the-work' } } };
    expect(DraftEditPayloadSchemas.draftEditReadingOf(withoutCount, 0))
      .toMatchObject({ verdict: 'read', value: { hook: { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } } } });
    const withCount = { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...AGENT_HOOK_FIELDS, whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 5 } } };
    expect(DraftEditPayloadSchemas.draftEditReadingOf(withCount, 0))
      .toMatchObject({ verdict: 'read', value: { hook: { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 5 } } } });
  });

  test('an agent step\'s Context, bounds, plan\'s way and snapshot of the code, and a gate step\'s switch and count read as themselves', () => {
    const edits = [
      {
        kind:         'save-agent-step',
        stepKey:      'reviewer',
        name:         'Reviewer',
        model:        'opus',
        effort:       'low',
        context:      [{ kind: 'delivered-file', fileName: 'ticket.md' }],
        boundTurns:   90,
        readsTheCode: false,
      },
      {
        kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', model: 'opus', effort: 'high', turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone',
      },
      {
        kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: [], whenAGateFails: { kind: 'halts-for-you' },
      },
      { kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false },
    ];
    for (const edit of edits) expect<unknown>(DraftEditPayloadSchemas.draftEditReadingOf(edit, 0)).toEqual({ verdict: 'read', value: edit });
  });

  test('a gate step that returns the work with no count sent returns it at most twice', () => {
    const withoutCount = {
      kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], whenAGateFails: { kind: 'returns-the-work' }
    };
    expect(DraftEditPayloadSchemas.draftEditReadingOf(withoutCount, 0)).toMatchObject({ verdict: 'read', value: { whenAGateFails: { kind: 'returns-the-work', atMostTimes: 2 } } });
  });

  test.each<[string, unknown, string]>([
    ['a file forge keeps in a step\'s Context', {
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'low', context: [{ kind: 'kept-by-forge', file: 'meta.json' }],
    }, 'edits[0].context[0].file'],
    ['a way of making the plan it does not know', {
      kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', model: 'opus', effort: 'low', howThePlanIsMade: 'by-committee',
    }, 'edits[0].howThePlanIsMade'],
    ['a snapshot of the code that is no switch', {
      kind: 'save-agent-step', stepKey: 'reviewer', name: 'Reviewer', model: 'opus', effort: 'low', readsTheCode: 'yes',
    }, 'edits[0].readsTheCode'],
    ['a halt with a count', {
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: [], whenAGateFails: { kind: 'halts-for-you', atMostTimes: 2 },
    }, 'edits[0].whenAGateFails.atMostTimes'],
  ])('%s is malformed at its field', (_case, edit, field) => {
    expect(DraftEditPayloadSchemas.draftEditReadingOf(edit, 0)).toEqual({ verdict: 'malformed', field });
  });

  test('every kind is sampled once', () => {
    expect(ONE_EDIT_OF_EVERY_KIND.map((edit) => edit.kind).sort()).toEqual([...DraftEditPayloadSchemas.DRAFT_EDIT_KINDS].sort());
  });

  test.each(ONE_EDIT_OF_EVERY_KIND.map((edit) => [edit.kind, edit] as const))('a well-formed %s reads as itself', (_kind, edit) => {
    expect(DraftEditPayloadSchemas.anyDraftEditReadingOf(JSON.parse(JSON.stringify(edit)), 0)).toEqual({ verdict: 'read', value: edit });
  });

  test('reads a write of a board document only as any edit: the definition\'s edits alone refuse it at its kind', () => {
    const write: DraftEdit = { kind: 'write-board-document', document: { kind: 'constitution' }, markdown: '# Example Agency\n' };

    expect(DraftEditPayloadSchemas.anyDraftEditReadingOf(write, 0)).toEqual({ verdict: 'read', value: write });
    expect(DraftEditPayloadSchemas.draftEditReadingOf(write, 0)).toEqual({ verdict: 'malformed', field: 'edits[0].kind' });
  });

  test.each<DraftEdit>([
    { kind: 'copy-instructions', agentStep: 'plan' },
    { kind: 'return-instructions-to-default', agentStep: 'plan' },
  ])('reads a $kind only as any edit: the definition\'s edits alone refuse it at its kind', (edit) => {
    expect(DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, 0)).toEqual({ verdict: 'read', value: edit });
    expect(DraftEditPayloadSchemas.draftEditReadingOf(edit, 0)).toEqual({ verdict: 'malformed', field: 'edits[0].kind' });
  });

  test.each<[string, unknown]>([
    ['the product owner', { kind: 'copy-instructions', agentStep: 'product-owner' }],
    ['the pipeline agent', { kind: 'return-instructions-to-default', agentStep: 'pipeline-agent' }],
    ['a gate step', { kind: 'copy-instructions', agentStep: 'build-gates' }],
  ])('a copy of %s, which no board may copy, is malformed at its step', (_case, edit) => {
    expect(DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, 0)).toEqual({ verdict: 'malformed', field: 'edits[0].agentStep' });
  });

  test.each<[string, unknown, string]>([
    ['a document of no kind', { kind: 'write-board-document', document: { kind: 'brief' }, markdown: '' }, 'edits[0].document.kind'],
    ['a copy of an agent no board may copy', { kind: 'write-board-document', document: COPY_OF_THE_PRODUCT_OWNER, markdown: '' }, 'edits[0].document.agentStep'],
    ['a hook id not of its form', { kind: 'write-board-document', document: { kind: 'hook-instructions', hookId: 'gate-1' }, markdown: '' }, 'edits[0].document.hookId'],
    ['a key beside the constitution', { kind: 'write-board-document', document: { kind: 'constitution', hookId: 'hook-1' }, markdown: '' }, 'edits[0].document.hookId'],
    ['no text', { kind: 'write-board-document', document: { kind: 'constitution' } }, 'edits[0].markdown'],
  ])('a write of %s is malformed at its field', (_case, edit, field) => {
    expect(DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, 0)).toEqual({ verdict: 'malformed', field });
  });

  test.each<[string, unknown, string]>([
    ['not an object', 'set-review-phase', 'edits[0]'],
    ['an unknown kind', { kind: 'rename-gate' }, 'edits[0].kind'],
    ['a key of another kind', { kind: 'set-review-phase', enabled: true, route: 'single-ticket' }, 'edits[0].route'],
    ['a missing switch', { kind: 'set-review-phase' }, 'edits[0].enabled'],
    ['a step of the wrong kind', { kind: 'set-step-switch', stepKey: 'approve-the-code', enabled: true }, 'edits[0].stepKey'],
    ['an unknown model', {
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'gpt', effort: 'low'
    }, 'edits[0].model'],
    ['a threshold that is no whole number', {
      kind: 'save-agent-step', stepKey: 're-review', name: 'Re-review', model: 'opus', effort: 'low', thresholdLines: 1.5
    }, 'edits[0].thresholdLines'],
    ['an id not of its form', { kind: 'remove-gate', gateId: 'lint' }, 'edits[0].gateId'],
    ['a placed id not of its form', {
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: ['gate-0']
    }, 'edits[0].placedGateIds[0]'],
    ['a gate key it does not know', { kind: 'save-gate', gateId: 'gate-1', gate: { ...GATE_FIELDS, run: 'bun test' } }, 'edits[0].gate.run'],
    ['a network that reaches no list', { kind: 'add-prepare-step', prepareStep: { ...PREPARE_STEP_FIELDS, network: { kind: 'reaches' } } }, 'edits[0].prepareStep.network.domains'],
    [
      'domains on a network that does not reach',
      { kind: 'add-prepare-step', prepareStep: { ...PREPARE_STEP_FIELDS, network: { kind: 'does-not-reach', domains: [] } } },
      'edits[0].prepareStep.network.domains',
    ],
    ['a secret sent to an agent hook', { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...AGENT_HOOK_FIELDS, secrets: ['EXAMPLE_TOKEN'] } }, 'edits[0].hook.secrets'],
    ['a script hook that may change the code', { kind: 'save-hook', hookId: 'hook-1', hook: { ...SCRIPT_HOOK_FIELDS, codeAccess: 'worktree' } }, 'edits[0].hook.codeAccess'],
    ['a hook point it does not know', { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-lunch' }, 'edits[0].toHookPoint'],
    [
      'a count on a hook that never blocks',
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...AGENT_HOOK_FIELDS, whenItSaysNo: { kind: 'never-blocks', atMostTimes: 2 } } },
      'edits[0].hook.whenItSaysNo.atMostTimes',
    ],
    ['a hook id not of its form', { kind: 'remove-hook', hookId: 'gate-1' }, 'edits[0].hookId'],
    ['the code in an approval step\'s list', {
      kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code', mustSignOff: [{ kind: 'the-code' }]
    }, 'edits[0].mustSignOff[0].kind'],
    ['a "Show me" it does not know', {
      kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec', showMe: 'everything'
    }, 'edits[0].showMe'],
    [
      'a network sent to a hook done by User',
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...SIGN_OFF_HOOK_FIELDS, network: { kind: 'does-not-reach' } } },
      'edits[0].hook.network',
    ],
    [
      'a file forge does not keep',
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...AGENT_HOOK_FIELDS, context: [{ kind: 'kept-by-forge', file: 'notes.md' }] } },
      'edits[0].hook.context[0].file',
    ],
  ])('%s names its field', (_case, edit, field) => {
    expect(DraftEditPayloadSchemas.draftEditReadingOf(edit, 0)).toEqual({ verdict: 'malformed', field });
  });
});
