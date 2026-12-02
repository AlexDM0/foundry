/** The closed shape of each kind of draft edit: a well-formed edit reads as itself, and a missing, misshapen or unknown key names its field. */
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
  { kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code' },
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
];

describe('a draft edit read from JSON', () => {
  test('every kind is sampled once', () => {
    expect(ONE_EDIT_OF_EVERY_KIND.map((edit) => edit.kind).sort()).toEqual([...DraftEditPayloadSchemas.DRAFT_EDIT_KINDS].sort());
  });

  test.each(ONE_EDIT_OF_EVERY_KIND.map((edit) => [edit.kind, edit] as const))('a well-formed %s reads as itself', (_kind, edit) => {
    expect(DraftEditPayloadSchemas.draftEditReadingOf(JSON.parse(JSON.stringify(edit)), 0)).toEqual({ verdict: 'read', value: edit });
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
  ])('%s names its field', (_case, edit, field) => {
    expect(DraftEditPayloadSchemas.draftEditReadingOf(edit, 0)).toEqual({ verdict: 'malformed', field });
  });
});
