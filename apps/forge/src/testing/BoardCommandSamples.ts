/**
 * One body of each board command kind of the contract, the ticket document and edit session kinds included, with every optional field it takes, and one
 * typed draft edit of each target: what the board commands' reading and mapping specs read and map.
 */
import type { CommentAnchorDocument }                                                      from 'forge-contracts/ArtifactSessionDocuments';
import type { ForgeArtifactSessionCommand, ForgeBoardCommand, ForgeTicketDocumentCommand } from 'forge-contracts/BoardCommand';
import type { PipelineDraftEditDocument }                                                  from 'forge-contracts/BoardPipelineDocuments';
import type { DraftEditDocument, ForgePipelineRecordCommand }                              from 'forge-contracts/PipelineRecordDocuments';
import { BOARD_CONSTITUTION_PATH }                                                         from '../shared/constants/BoardDocuments.ts';

type BoardContractCommand = ForgeBoardCommand | ForgeTicketDocumentCommand | ForgeArtifactSessionCommand | ForgePipelineRecordCommand;

type BoardCommandSamples = { readonly [Kind in BoardContractCommand['kind']]: Extract<BoardContractCommand, { kind: Kind }> };

/** A comment on a mermaid node in Preview, with every optional key of an anchor. */
export const COMMENT_ANCHOR_SAMPLE: CommentAnchorDocument = {
  view:             'preview',
  versionNumber:    4,
  lines:            { from: 20, to: 22 },
  columns:          { from: 3, to: 18 },
  sectionPath:      ['3 Behaviour', 'Theme flow'],
  quote:            'Theme toggled',
  surroundingLines: { from: 17, to: 25 },
  diagram:          {
    lines: { from: 20, to: 20 }, diagramKind: 'flowchart', nodeId: 'toggle', nodeLabel: 'Theme toggled'
  },
};

export const DRAFT_EDIT_SAMPLES: readonly PipelineDraftEditDocument[] = [
  {
    target: 'gate',
    name:   'test',
    value:  {
      name: 'test', run: 'bun test', fix: 'bun run lint:fix', in: '/apps/web', definedBy: ['bunfig.toml'], network: ['registry.npmjs.org'], writes: ['~/.cache'], forgeOnly: true
    },
  },
  { target: 'gate', name: 'lint', value: null },
  { target: 'phase-order', phase: 'merge', names: ['test', 'lint'] },
  { target: 'prepare', name: 'install', value: { name: 'install', run: 'bun install', in: '/apps/web' } },
  { target: 'prepare-order', names: ['install'] },
  { target: 'review', value: { name: 'review', reReview: { thresholdLines: 40 } } },
  { target: 'constitution', value: { path: BOARD_CONSTITUTION_PATH } },
  {
    target: 'role',
    role:   'assistant',
    value:  { model: 'opus', effort: 'high', instructions: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'assistant' }, { kind: 'file', path: 'docs/brief.md' }] },
  },
  {
    target: 'role',
    role:   'builder',
    value:  { model: 'opus', documents: { spec: 'always', plan: 'never' } },
  },
  { target: 'airlock', value: { reReview: { thresholdLines: 750 } } },
  { target: 'tools', value: [{ name: 'bun', path: '/opt/example/bin/bun' }] },
  { target: 'approval', approval: 'merge', value: true },
];

/** One edit of the one draft of every kind, each optional field sent where its kind takes it. */
const ONE_DRAFT_EDIT_SAMPLES: readonly DraftEditDocument[] = [
  { kind: 'set-ticket-route', route: 'spec-then-plan' },
  { kind: 'set-review-phase', enabled: true },
  { kind: 'set-code-approver', codeApprover: 'you-approve-the-code' },
  { kind: 'set-step-switch', stepKey: 'approve-the-ticket', enabled: false },
  { kind: 'set-step-switch', stepKey: 'build-gates', enabled: false },
  { kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false },
  {
    kind: 'save-agent-step', stepKey: 're-review', name: 'Re-review', model: 'opus', effort: 'high', thresholdLines: 40
  },
  { kind: 'save-agent-step', stepKey: 'ticket', name: 'Ticket' },
  {
    kind:     'save-agent-step',
    stepKey:  'builder',
    name:     'Builder',
    delivers: [
      { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
      { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
      { fileName: 'risks-*.md', expects: { kind: 'at-least-one', atMost: 3 } },
    ],
  },
  {
    kind:         'save-agent-step',
    stepKey:      'reviewer',
    name:         'Reviewer',
    context:      [{ kind: 'constitution' }, { kind: 'delivered-file', fileName: 'ticket.md' }],
    boundTurns:   90,
    readsTheCode: false,
  },
  {
    kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone'
  },
  {
    kind: 'save-gate-step', stepKey: 'airlock-merge', name: 'Airlock merge', placedGateIds: ['gate-2', 'gate-1'], reReviewAfterConflictThresholdLines: 30
  },
  {
    kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: ['gate-1'], whenAGateFails: { kind: 'returns-the-work', atMostTimes: 3 }
  },
  {
    kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], whenAGateFails: { kind: 'halts-for-you' }
  },
  { kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code' },
  {
    kind:                               'save-approval-step',
    stepKey:                            'approve-the-code',
    name:                               'Approve the code',
    mustSignOff:                        [{ kind: 'delivered-file', fileName: 'summary.md' }],
    alsoSee:                            [{ kind: 'constitution' }],
    showMe:                             'the-whole-artifact',
    askedAgainAfterMergeThresholdLines: 300,
  },
  {
    kind:        'save-approval-step',
    stepKey:     'approve-the-plan-and-test-criteria',
    name:        'Approve the plan',
    mustSignOff: [{ kind: 'delivered-file', fileName: 'plan.md' }],
    alsoSee:     [{ kind: 'delivered-file', fileName: 'notes-*.md' }],
    showMe:      'what-changed-since-signed-off',
  },
  {
    kind: 'define-gate',
    gate: {
      name:                  'Example lint',
      folder:                null,
      command:               'bun run lint',
      fixCommand:            'bun run lint:fix',
      network:               { kind: 'does-not-reach' },
      writesOutsideWorktree: ['~/.cache'],
      definedBy:             ['eslint.config.js'],
    },
    placeInGateStep: 'build-gates',
    forgeOnly:       true,
  },
  {
    kind:   'save-gate',
    gateId: 'gate-2',
    gate:   {
      name:                  'Example tests',
      folder:                '/apps/example',
      command:               'bun test',
      fixCommand:            null,
      network:               { kind: 'reaches', domains: ['registry.example.com'] },
      writesOutsideWorktree: [],
      definedBy:             [],
    },
  },
  { kind: 'remove-gate', gateId: 'gate-3' },
  {
    kind:        'add-prepare-step',
    prepareStep: {
      name: 'install', folder: null, command: 'bun install', network: { kind: 'reaches', domains: ['registry.example.com'] }
    }
  },
  {
    kind:          'save-prepare-step',
    prepareStepId: 'prepare-1',
    prepareStep:   {
      name: 'install', folder: '/apps/example', command: 'bun install --frozen-lockfile', network: { kind: 'does-not-reach' }
    }
  },
  { kind: 'remove-prepare-step', prepareStepId: 'prepare-2' },
  { kind: 'order-prepare-steps', prepareStepIds: ['prepare-1'] },
  { kind: 'set-ticket-artifact-storage', adapterId: 'files' },
  {
    kind:      'add-hook',
    hookPoint: 'after-the-build',
    hook:      {
      name:         'Example security review',
      workDoneBy:   'agent',
      model:        'opus',
      effort:       'high',
      context:      [{ kind: 'delivered-file', fileName: 'summary.md' }, { kind: 'constitution' }, { kind: 'kept-by-forge', file: 'meta.json' }],
      codeAccess:   'worktree',
      delivers:     [{ fileName: 'security-*.md', expects: { kind: 'at-least-one', atMost: 2 } }],
      network:      { kind: 'does-not-reach' },
      boundTurns:   20,
      whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 3 },
    },
  },
  {
    kind:   'save-hook',
    hookId: 'hook-2',
    hook:   {
      name:         'Example licence scan',
      workDoneBy:   'script',
      command:      'bun run licences',
      reads:        [{ kind: 'kept-by-forge', file: 'code-approval-notes' }],
      codeAccess:   'none',
      delivers:     [],
      network:      { kind: 'reaches', domains: ['registry.example.com'] },
      boundMinutes: 1,
      secrets:      ['EXAMPLE_REGISTRY_TOKEN'],
      whenItSaysNo: { kind: 'halts-for-you' },
    },
  },
  {
    kind:      'add-hook',
    hookPoint: 'after-the-review',
    hook:      {
      name:        'Example staging sign-off',
      workDoneBy:  'you',
      mustSignOff: [{ kind: 'the-code' }, { kind: 'delivered-file', fileName: 'security-*.md' }],
      alsoSee:     [{ kind: 'constitution' }],
      showMe:      'the-whole-artifact',
    },
  },
  { kind: 'move-hook', hookId: 'hook-2', toHookPoint: 'after-the-merge' },
  { kind: 'remove-hook', hookId: 'hook-1' },
  { kind: 'write-board-document', document: { kind: 'hook-instructions', hookId: 'hook-1' }, markdown: '# Example check\n\n## What you deliver\n' },
  { kind: 'copy-instructions', agentStep: 'builder' },
  { kind: 'return-instructions-to-default', agentStep: 'plan' },
];

export const BOARD_COMMAND_SAMPLES: BoardCommandSamples = {
  'chart-range-set': {
    kind:  'chart-range-set',
    range: {
      kind: 'window', from: '-4h', to: 'now', tickMinutes: 30
    }
  },
  'code-approve': {
    kind: 'code-approve', ticketReference: '7', notes: 'I shortened the first retry delay.', confirmed: ['uncommitted-changes']
  },
  'code-bring-up':         { kind: 'code-bring-up', ticketReference: '7' },
  'code-bring-up-abandon': { kind: 'code-bring-up-abandon', ticketReference: '7', confirmed: ['drops-uncommitted-changes'] },
  'code-review-as-it-is':  { kind: 'code-review-as-it-is', ticketReference: '7' },
  'decision-answer':       { kind: 'decision-answer', decisionId: 'D1', answer: { form: 'letters', choices: ['a', 'bc'] } },
  'gate-profile-start':    {
    kind: 'gate-profile-start', setupId: null, gateName: 'test', phase: 'build'
  },
  'gate-profile-stop': { kind: 'gate-profile-stop', profileRunId: 'P1' },
  'intake-close':      { kind: 'intake-close', jobId: 'J1', proposedDraftSets: [['1', '2'], ['3']] },
  'intake-start':      { kind: 'intake-start', text: 'Add a basket page.', pictures: [{ pictureId: 'a1b2', name: 'basket.png' }] },
  'job-fresh':         { kind: 'job-fresh', jobId: 'J1', incidentId: 'I1' },
  'job-message':       {
    kind: 'job-message', jobId: 'J1', text: 'Use the example data.', pictures: [{ pictureId: 'a1b2', name: 'basket.png' }], incidentId: 'I1'
  },
  'job-stop':              { kind: 'job-stop', jobId: 'J1', mode: 'wind-down' },
  'pipeline-agent-advise': { kind: 'pipeline-agent-advise' },
  'pipeline-apply':        {
    kind: 'pipeline-apply', setupId: 'S1', draftRevision: 3, resumesBoard: true
  },
  'pipeline-apply-cancel':  { kind: 'pipeline-apply-cancel', setupId: 'S1' },
  'pipeline-assistant-set': { kind: 'pipeline-assistant-set', on: false },
  'pipeline-agent-set':     {
    kind:    'pipeline-agent-set',
    agent:   { vendor: 'example-agent', program: { pinned: '/opt/example/bin/agent' } },
    billing: { mode: 'api', maxBudgetUsd: 4 },
  },
  'pipeline-tools-set':         { kind: 'pipeline-tools-set', tools: [{ name: 'bun', path: '/opt/example/bin/bun' }, { name: 'git', path: '/usr/bin/git' }] },
  'agent-look-again':           { kind: 'agent-look-again' },
  'pipeline-check':             { kind: 'pipeline-check', setupId: 'S1' },
  'pipeline-constitution-edit': {
    kind:        'pipeline-constitution-edit',
    setupId:     'S1',
    revision:    2,
    markdown:    '# Example Agency\n',
    draftedFrom: { contributing: true, research: false, installedDefault: true },
  },
  'pipeline-draft-discard': { kind: 'pipeline-draft-discard', setupId: 'S1' },
  'pipeline-draft-edit':    {
    kind: 'pipeline-draft-edit', setupId: 'S1', draftRevision: 3, edits: DRAFT_EDIT_SAMPLES
  },
  'pipeline-draft-undo':   { kind: 'pipeline-draft-undo', setupId: 'S1', editId: 'E2' },
  'pipeline-setup-answer': {
    kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'text', text: 'Only on merge.' }
  },
  'pipeline-setup-billing': { kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'api', maxBudgetUsd: 10 } },
  'pipeline-setup-resume':  { kind: 'pipeline-setup-resume', setupId: 'S1' },
  'pipeline-setup-start':   {
    kind: 'pipeline-setup-start', billing: { mode: 'subscription' }, replacesUnreadablePipeline: false, agent: { vendor: 'example-agent', program: { follows: 'machine' } }
  },
  'pipeline-setup-agent':      { kind: 'pipeline-setup-agent', setupId: 'S1', agent: { vendor: 'example-agent', program: { follows: 'machine' } } },
  'pipeline-setup-start-over': { kind: 'pipeline-setup-start-over', setupId: 'S1' },
  'pipeline-setup-step':       {
    kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'open'
  },
  'pipeline-document-agent-start':    { kind: 'pipeline-document-agent-start', document: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first' },
  'pipeline-document-agent-message':  { kind: 'pipeline-document-agent-message', text: 'Name the example rule in one line.' },
  'pipeline-document-agent-writes':   { kind: 'pipeline-document-agent-writes', writes: 'auto-apply' },
  'pipeline-document-agent-proposal': { kind: 'pipeline-document-agent-proposal', move: 'discard' },
  'pipeline-update-start':            { kind: 'pipeline-update-start' },
  'pipeline-edit':                    { kind: 'pipeline-edit', revision: 0, edits: ONE_DRAFT_EDIT_SAMPLES },
  'pipeline-edit-check':              { kind: 'pipeline-edit-check', revision: 3, edits: [{ kind: 'set-review-phase', enabled: false }] },
  'pipeline-update':                  { kind: 'pipeline-update' },
  'pipeline-discard':                 { kind: 'pipeline-discard' },
  'pipeline-rollback':                { kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: true },
  'pipeline-dialog-leave':            {
    kind: 'pipeline-dialog-leave',
    move: { kind: 'leave', dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build' }, unsavedEdit: { kind: 'add-hook', hookPoint: 'after-the-build' } },
  },
  'pipeline-dialog-drop':      { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { kind: 'row', row: { kind: 'step', stepKey: 'builder' } } } },
  'ticket-approval-move-past': { kind: 'ticket-approval-move-past', ticketReference: '7', reason: 'The example change was reviewed outside forge.' },
  'ticket-deliver-by-hand':    {
    kind: 'ticket-deliver-by-hand', ticketReference: '7', branch: 'ticket-007', commit: 'abc1234'
  },
  'ticket-hold':           { kind: 'ticket-hold', ticketReference: '7', reason: 'Wait for the example design.' },
  'ticket-hook-move-past': {
    kind: 'ticket-hook-move-past', ticketReference: '7', hookId: 'hook-2', reason: 'The example report is not needed for this ticket.'
  },
  'ticket-hook-red-accept': {
    kind: 'ticket-hook-red-accept', ticketReference: '7', hookId: 'hook-2', reason: 'The example check fails on an unrelated file.'
  },
  'ticket-hook-run-again': {
    kind: 'ticket-hook-run-again', ticketReference: '7', hookId: 'hook-2', reason: 'The example service is reachable again.'
  },
  'ticket-network': { kind: 'ticket-network', ticketReference: '7', domains: ['example.com'] },
  'ticket-park':    {
    kind: 'ticket-park', ticketReference: '7', reason: 'Blocked by the example vendor.', incidentId: 'I1'
  },
  'ticket-priority':  { kind: 'ticket-priority', ticketReference: '7', priority: 'high' },
  'ticket-ready':     { kind: 'ticket-ready', ticketReferences: ['7', '8'] },
  'ticket-sign-off':  { kind: 'ticket-sign-off', ticketReference: '7', signOffs: [{ file: 'plan.md', version: 'a'.repeat(64) }, { file: null }] },
  'ticket-unhold':    { kind: 'ticket-unhold', ticketReference: '7' },
  'ticket-track-set': {
    kind:             'ticket-track-set',
    ticketReferences: ['7', '8'],
    line:             {
      kind: 'new-track', epicKey: 'checkout-redesign', title: 'Checkout redesign', trackKind: 'proto', reason: 'The new checkout lands as one.'
    },
  },
  'track-bring-main-in': { kind: 'track-bring-main-in', epicKey: 'checkout-redesign' },
  'track-kind-set':      {
    kind: 'track-kind-set', epicKey: 'checkout-redesign', trackKind: 'normal', afterTicketReference: '7'
  },
  'track-kind-switch-cancel': { kind: 'track-kind-switch-cancel', epicKey: 'checkout-redesign' },
  'track-merge-to-main':      { kind: 'track-merge-to-main', epicKey: 'checkout-redesign' },
  'tracker-clear':            { kind: 'tracker-clear', scope: 'tasks-and-log' },
  'ticket-document-approve':  {
    kind: 'ticket-document-approve', ticketReference: '7', document: 'spec', version: 5
  },
  'artifact-session-save': {
    kind: 'artifact-session-save', ticketReference: '7', fileName: 'spec.md', baseVersion: 4, markdown: '# Example spec\n\n## Outcome\n'
  },
  'artifact-session-comment': {
    kind: 'artifact-session-comment', ticketReference: '7', fileName: 'spec.md', anchor: COMMENT_ANCHOR_SAMPLE, text: 'Name the example page.'
  },
  'artifact-session-comment-withdraw': {
    kind: 'artifact-session-comment-withdraw', ticketReference: '7', fileName: 'spec.md', messageId: 'M3'
  },
  'artifact-session-proposal-apply': {
    kind: 'artifact-session-proposal-apply', ticketReference: '7', fileName: 'plan.md', proposalId: 'P2', replacementLines: [['- Add the example page.'], []]
  },
  'artifact-session-proposal-discard': {
    kind: 'artifact-session-proposal-discard', ticketReference: '7', fileName: 'plan.md', proposalId: 'P2'
  },
  'artifact-session-mode-set': {
    kind: 'artifact-session-mode-set', ticketReference: '7', fileName: 'notes-example.md', mode: 'auto-apply'
  },
  'artifact-session-turn-stop': { kind: 'artifact-session-turn-stop', ticketReference: '7', fileName: 'spec.md' },
  'artifact-session-compact':   { kind: 'artifact-session-compact', ticketReference: '7', fileName: 'plan.md' },
  'artifact-session-clear':     { kind: 'artifact-session-clear', ticketReference: '7', fileName: 'ticket.md' },
  'artifact-findings-send':     {
    kind: 'artifact-findings-send', ticketReference: '7', fileName: 'plan.md', text: 'Name the page the plan adds.'
  },
};
