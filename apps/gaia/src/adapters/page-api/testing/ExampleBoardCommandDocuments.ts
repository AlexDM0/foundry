/**
 * One valid body of every board command kind the page sends, keyed by kind so a kind the contract gains is a compile error here until it
 * has an example; the draft edit's body and the pipeline edit's body each carry every kind of typed edit. Test-only.
 */
import type { BoardCommandDocument, BoardCommandDocumentKind } from '../../../../page/@types/board/BoardCommandDocument.ts';
import type { BoardDraftEditDocument }                         from '../../../../page/@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineDraftEditDocument }                 from '../../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardCommentAnchorDocument }                     from '../../../../page/@types/board/TicketArtifactsDocuments.ts';
import type { BoardCommand }                                   from '../../../shared/@types/board/BoardCommand.ts';
import { PAGE_CONTRACT_VERSIONS }                              from '../../../shared/constants/PageContractVersions.ts';

type ExampleBodies = { readonly [Kind in BoardCommandDocumentKind]: Extract<BoardCommandDocument, { readonly kind: Kind }> };

const VERSION = { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand } as const;

export const EXAMPLE_DRAFT_EDITS: readonly BoardDraftEditDocument[] = [
  {
    target: 'gate',
    name:   'unit',
    value:  {
      name: 'unit', run: 'bun test', fix: 'bun run lint:fix', runsIn: '/apps/web', network: ['registry.example.com'], writes: []
    },
  },
  { target: 'gate', name: 'retired', value: null },
  { target: 'phase-order', phase: 'review', names: ['unit', 'lint'] },
  { target: 'prepare', name: 'install', value: { name: 'install', run: 'bun install', runsIn: null } },
  { target: 'prepare-order', names: ['install'] },
  { target: 'review', value: { name: 'review', reReview: { thresholdLines: 40 } } },
  { target: 'constitution', constitutionPath: 'docs/constitution.md' },
  {
    target: 'role',
    role:   'builder',
    value:  { model: 'opus', effort: 'high', instructions: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'builder' }, { kind: 'file', path: 'docs/brief.md' }] },
  },
  { target: 'role', role: 'assistant', value: { model: null, effort: null, instructions: null } },
  {
    target: 'role',
    role:   'reviewer',
    value:  {
      model: null, effort: null, instructions: null, documents: { spec: 'always', plan: 'if-person-approved' }
    }
  },
  { target: 'role', role: 'specAgent', value: { model: 'sonnet', effort: 'medium', instructions: null } },
  { target: 'airlock', value: { reReview: null } },
  { target: 'tools', value: [{ name: 'bun', path: '/Users/example/.bun/bin/bun' }, { name: 'docker', path: null }] },
  { target: 'tools', value: null },
  { target: 'approval', approval: 'merge', value: true },
  { target: 'approval', approval: 'plan', value: false },
  { target: 'ticket-writing', value: 'spec-then-plan' },
  { target: 'ticket-writing', value: null },
];

/** One edit of every kind of the pipeline's one draft, each with every key its kind carries. */
export const EXAMPLE_PIPELINE_DRAFT_EDITS: readonly BoardPipelineDraftEditDocument[] = [
  { kind: 'set-ticket-route', route: 'spec-then-plan' },
  { kind: 'set-review-phase', enabled: false },
  { kind: 'set-code-approver', codeApprover: 'airlock-only' },
  { kind: 'set-step-switch', stepKey: 'approve-the-spec', enabled: true },
  { kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false },
  {
    kind:                    'save-agent-step',
    stepKey:                 're-review',
    name:                    'Re-review',
    model:                   'opus',
    effort:                  'high',
    thresholdLines:          40,
    context:                 [{ kind: 'constitution' }, { kind: 'delivered-file', fileName: 'ticket.md' }],
    delivers:                null,
    turnsUntilFirstDelivery: null,
    howThePlanIsMade:        null,
    boundTurns:              90,
    readsTheCode:            false,
  },
  {
    kind:                    'save-agent-step',
    stepKey:                 'plan',
    name:                    'Plan',
    model:                   'opus',
    effort:                  'high',
    thresholdLines:          null,
    context:                 null,
    delivers:                null,
    turnsUntilFirstDelivery: 40,
    howThePlanIsMade:        'the-planner-works-alone',
    boundTurns:              null,
    readsTheCode:            null,
  },
  {
    kind:                    'save-agent-step',
    stepKey:                 'ticket',
    name:                    'Ticket',
    model:                   null,
    effort:                  null,
    thresholdLines:          null,
    context:                 null,
    delivers:                null,
    turnsUntilFirstDelivery: null,
    howThePlanIsMade:        null,
    boundTurns:              null,
    readsTheCode:            null,
  },
  {
    kind:                    'save-agent-step',
    stepKey:                 'builder',
    name:                    'Builder',
    model:                   'sonnet',
    effort:                  'medium',
    thresholdLines:          null,
    context:                 null,
    turnsUntilFirstDelivery: null,
    howThePlanIsMade:        null,
    boundTurns:              null,
    readsTheCode:            null,
    delivers:                [
      { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
      { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
      { fileName: 'risks-*.md', expects: { kind: 'at-least-one', atMost: 3 } },
    ],
  },
  {
    kind:                                'save-gate-step',
    stepKey:                             'airlock-merge',
    name:                                'Airlock merge',
    placedGateIds:                       ['gate-2', 'gate-1'],
    reReviewAfterConflictThresholdLines: 20,
    whenAGateFails:                      null,
  },
  {
    kind:                                'save-gate-step',
    stepKey:                             'build-gates',
    name:                                'Build gates',
    placedGateIds:                       [],
    reReviewAfterConflictThresholdLines: null,
    whenAGateFails:                      { kind: 'returns-the-work', atMostTimes: 3 },
  },
  {
    kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], reReviewAfterConflictThresholdLines: null, whenAGateFails: { kind: 'halts-for-you' },
  },
  {
    kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code', mustSignOff: null, alsoSee: null, showMe: null, askedAgainAfterMergeThresholdLines: null,
  },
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
    kind: 'define-gate',
    gate: {
      name:                  'unit',
      folder:                '/apps/web',
      command:               'bun test',
      fixCommand:            'bun run lint:fix',
      network:               { kind: 'reaches', domains: ['registry.example.com'] },
      writesOutsideWorktree: [],
      definedBy:             ['package.json'],
    },
    placeInGateStep: 'build-gates',
    forgeOnly:       null,
  },
  {
    kind:   'save-gate',
    gateId: 'gate-1',
    gate:   {
      name: 'lint', folder: null, command: 'bun run lint', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
    },
    forgeOnly: true,
  },
  { kind: 'remove-gate', gateId: 'gate-3' },
  {
    kind:        'add-prepare-step',
    prepareStep: {
      name: 'install', folder: '/', command: 'bun install --frozen-lockfile', network: { kind: 'reaches', domains: ['registry.npmjs.org'] }
    }
  },
  {
    kind:          'save-prepare-step',
    prepareStepId: 'prepare-1',
    prepareStep:   {
      name: 'install', folder: null, command: 'bun install', network: { kind: 'does-not-reach' }
    }
  },
  { kind: 'remove-prepare-step', prepareStepId: 'prepare-2' },
  { kind: 'order-prepare-steps', prepareStepIds: ['prepare-3', 'prepare-1'] },
  { kind: 'set-ticket-artifact-storage', adapterId: 'files' },
  {
    kind:           'add-hook',
    hookPoint:      'after-the-build',
    reservedHookId: 'hook-4',
    hook:           {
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
  { kind: 'write-board-document', document: { kind: 'hook-instructions', hookId: 'hook-4' }, markdown: '# Example security review\n\n## What you deliver\n' },
  { kind: 'copy-instructions', agentStep: 'builder' },
  { kind: 'return-instructions-to-default', agentStep: 're-review' },
];

/** A comment on a diagram node in Preview, which carries every key an anchor has. */
export const EXAMPLE_COMMENT_ANCHOR: BoardCommentAnchorDocument = {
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
};

export const EXAMPLE_BOARD_COMMAND_DOCUMENTS: ExampleBodies = {
  'pipeline-edit': {
    ...VERSION, kind: 'pipeline-edit', revision: 3, edits: EXAMPLE_PIPELINE_DRAFT_EDITS
  },
  'pipeline-edit-check': {
    ...VERSION, kind: 'pipeline-edit-check', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }]
  },
  'pipeline-update':       { ...VERSION, kind: 'pipeline-update' },
  'pipeline-discard':      { ...VERSION, kind: 'pipeline-discard' },
  'pipeline-dialog-leave': {
    ...VERSION,
    kind:        'pipeline-dialog-leave',
    dialog:      { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: null },
    unsavedEdit: { kind: 'add-hook', hookPoint: 'after-the-build' },
  },
  'pipeline-dialog-drop': { ...VERSION, kind: 'pipeline-dialog-drop', dialog: { kind: 'row', row: { kind: 'step', stepKey: 'builder' } } },
  'pipeline-rollback':    {
    ...VERSION, kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: true
  },
  'hephaestus-pause':        { ...VERSION, kind: 'hephaestus-pause' },
  'hephaestus-unpause':      { ...VERSION, kind: 'hephaestus-unpause' },
  'hephaestus-stop':         { ...VERSION, kind: 'hephaestus-stop', now: false },
  'hephaestus-restart':      { ...VERSION, kind: 'hephaestus-restart', now: true },
  'concurrency-set':         { ...VERSION, kind: 'concurrency-set', limit: 3 },
  'interrupted-work-resume': { ...VERSION, kind: 'interrupted-work-resume', target: { ticketReference: '002' } },
  'chart-range-set':         {
    ...VERSION,
    kind:  'chart-range-set',
    range: {
      kind: 'window', from: 'start', to: 'now', tickMinutes: null
    }
  },
  'code-approve': {
    ...VERSION, kind: 'code-approve', ticketId: '002', notes: 'I shortened the first retry delay.', confirmed: ['uncommitted-changes']
  },
  'code-bring-up':         { ...VERSION, kind: 'code-bring-up', ticketId: '002' },
  'code-bring-up-abandon': {
    ...VERSION, kind: 'code-bring-up-abandon', ticketId: '002', confirmed: ['drops-uncommitted-changes']
  },
  'code-review-as-it-is': { ...VERSION, kind: 'code-review-as-it-is', ticketId: '002' },
  'decision-answer':      {
    ...VERSION, kind: 'decision-answer', decisionId: 'E2', answer: { form: 'letters', choices: ['b'], note: 'Keep the old basket too.' }
  },
  'gate-profile-start': {
    ...VERSION, kind: 'gate-profile-start', setupId: null, gateName: 'unit', phase: 'build'
  },
  'gate-profile-stop': { ...VERSION, kind: 'gate-profile-stop', profileRunId: 'P1' },
  'intake-close':      {
    ...VERSION, kind: 'intake-close', jobId: null, proposedDraftSets: [['D1', 'D2'], []]
  },
  'intake-start': {
    ...VERSION, kind: 'intake-start', text: 'Suggest searches as the shopper types.', pictures: [{ pictureId: 'a'.repeat(64), name: 'example-sketch.png' }]
  },
  'job-fresh': {
    ...VERSION, kind: 'job-fresh', jobId: 'J1', incidentId: 'I2'
  },
  'job-message': {
    ...VERSION, kind: 'job-message', jobId: 'J4', text: 'Use the example provider.', pictures: [], incidentId: null
  },
  'job-stop': {
    ...VERSION, kind: 'job-stop', jobId: 'J1', mode: 'wind-down'
  },
  'merge-accept':          { ...VERSION, kind: 'merge-accept', ticketId: '002' },
  'merge-update':          { ...VERSION, kind: 'merge-update', ticketId: '002' },
  'pipeline-agent-advise': { ...VERSION, kind: 'pipeline-agent-advise' },
  'pipeline-apply':        {
    ...VERSION, kind: 'pipeline-apply', setupId: 'S2', draftRevision: 4, resumesBoard: true
  },
  'pipeline-apply-cancel':      { ...VERSION, kind: 'pipeline-apply-cancel', setupId: 'S2' },
  'pipeline-assistant-set':     { ...VERSION, kind: 'pipeline-assistant-set', on: true },
  'pipeline-check':             { ...VERSION, kind: 'pipeline-check', setupId: 'S2' },
  'pipeline-constitution-edit': {
    ...VERSION,
    kind:        'pipeline-constitution-edit',
    setupId:     'S2',
    revision:    1,
    markdown:    '# Example constitution',
    draftedFrom: { contributing: true, research: false, installedDefault: true },
  },
  'pipeline-draft-discard': { ...VERSION, kind: 'pipeline-draft-discard', setupId: 'S2' },
  'pipeline-draft-edit':    {
    ...VERSION, kind: 'pipeline-draft-edit', setupId: 'S2', draftRevision: 4, edits: EXAMPLE_DRAFT_EDITS
  },
  'pipeline-draft-undo': {
    ...VERSION, kind: 'pipeline-draft-undo', setupId: 'S2', editId: 'X3'
  },
  'pipeline-setup-answer': {
    ...VERSION, kind: 'pipeline-setup-answer', setupId: 'S2', questionId: 'Q1', answer: { form: 'text', text: 'Bun, not Node.' }
  },
  'pipeline-setup-billing': {
    ...VERSION, kind: 'pipeline-setup-billing', setupId: 'S2', billing: { mode: 'api', maximumBudgetDollars: 12.5 }
  },
  'pipeline-setup-resume': { ...VERSION, kind: 'pipeline-setup-resume', setupId: 'S2' },
  'pipeline-setup-start':  {
    ...VERSION, kind: 'pipeline-setup-start', agent: { vendor: 'example-agent', program: { follows: 'machine' } }, replacesUnreadablePipeline: false
  },
  'pipeline-setup-agent': {
    ...VERSION, kind: 'pipeline-setup-agent', setupId: 'S2', agent: { vendor: 'example-agent', program: { follows: 'machine' } }
  },
  'pipeline-agent-set': {
    ...VERSION,
    kind:    'pipeline-agent-set',
    agent:   { vendor: 'example-agent', program: { pinned: '/Users/example/.local/bin/example-agent' } },
    billing: { mode: 'api', maximumBudgetDollars: 4 },
  },
  'pipeline-tools-set':        { ...VERSION, kind: 'pipeline-tools-set', tools: [{ name: 'gh', path: null }] },
  'agent-look-again':          { ...VERSION, kind: 'agent-look-again' },
  'machine-agent-program-set': {
    ...VERSION, kind: 'machine-agent-program-set', vendor: 'example-agent', programPath: '/Users/example/.local/bin/example-agent'
  },
  'pipeline-setup-start-over': { ...VERSION, kind: 'pipeline-setup-start-over', setupId: 'S2' },
  'pipeline-setup-step':       {
    ...VERSION, kind: 'pipeline-setup-step', setupId: 'S2', step: 'constitution', move: 'continue'
  },
  'pipeline-document-agent-start': {
    ...VERSION, kind: 'pipeline-document-agent-start', artifact: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first'
  },
  'pipeline-document-agent-message':  { ...VERSION, kind: 'pipeline-document-agent-message', text: 'Name the example rule in one line.' },
  'pipeline-document-agent-writes':   { ...VERSION, kind: 'pipeline-document-agent-writes', writes: 'auto-apply' },
  'pipeline-document-agent-proposal': { ...VERSION, kind: 'pipeline-document-agent-proposal', move: 'apply' },
  'pipeline-update-start':            { ...VERSION, kind: 'pipeline-update-start' },
  'ticket-approval-move-past':        {
    ...VERSION, kind: 'ticket-approval-move-past', ticketId: '002', reason: 'Reviewed outside forge.'
  },
  'ticket-deliver-by-hand': {
    ...VERSION, kind: 'ticket-deliver-by-hand', ticketId: '002', branch: null, commit: '0123abc'
  },
  'ticket-sign-off': {
    ...VERSION, kind: 'ticket-sign-off', ticketId: '004', signOffs: [{ file: 'plan.md', version: 'a'.repeat(64) }, { file: null, version: null }]
  },
  'ticket-hold': {
    ...VERSION, kind: 'ticket-hold', ticketId: '001', reason: 'Waits for the example provider.'
  },
  'ticket-hook-run-again': {
    ...VERSION, kind: 'ticket-hook-run-again', ticketId: '001', hookId: 'hook-2', reason: 'The example service is reachable again.'
  },
  'ticket-hook-red-accept': {
    ...VERSION, kind: 'ticket-hook-red-accept', ticketId: '001', hookId: 'hook-2', reason: 'The example check fails on an unrelated file.'
  },
  'ticket-hook-move-past': {
    ...VERSION, kind: 'ticket-hook-move-past', ticketId: '001', hookId: 'hook-2', reason: 'The example report is not needed.'
  },
  'ticket-network': {
    ...VERSION, kind: 'ticket-network', ticketId: '001', domains: ['api.example.com']
  },
  'ticket-park': {
    ...VERSION, kind: 'ticket-park', ticketId: '001', reason: 'Parked by the example.', incidentId: null
  },
  'ticket-priority': {
    ...VERSION, kind: 'ticket-priority', ticketId: '001', priority: 'high'
  },
  'ticket-ready':     { ...VERSION, kind: 'ticket-ready', ticketIds: ['001', '002'] },
  'ticket-track-set': {
    ...VERSION,
    kind:      'ticket-track-set',
    ticketIds: ['001', '002'],
    line:      {
      kind: 'new-track', epicKey: 'example-track', title: 'Example track', trackKind: 'proto', reason: 'The checkout lands together.'
    },
  },
  'ticket-unhold':       { ...VERSION, kind: 'ticket-unhold', ticketId: '001' },
  'track-bring-main-in': { ...VERSION, kind: 'track-bring-main-in', epicKey: 'example-track' },
  'track-kind-set':      {
    ...VERSION, kind: 'track-kind-set', epicKey: 'example-track', trackKind: 'normal', afterTicketId: '002'
  },
  'track-kind-switch-cancel': { ...VERSION, kind: 'track-kind-switch-cancel', epicKey: 'example-track' },
  'track-merge-to-main':      { ...VERSION, kind: 'track-merge-to-main', epicKey: 'example-track' },
  'tracker-clear':            { ...VERSION, kind: 'tracker-clear', scope: 'tasks-and-log' },
  'ticket-document-approve':  {
    ...VERSION, kind: 'ticket-document-approve', ticketId: '004', document: 'spec', version: 5
  },
  'artifact-session-save': {
    ...VERSION, kind: 'artifact-session-save', ticketId: '004', fileName: 'spec.md', baseVersion: 4, markdown: '# Example spec\n\n## Outcome\n'
  },
  'artifact-session-comment': {
    ...VERSION, kind: 'artifact-session-comment', ticketId: '004', fileName: 'spec.md', anchor: EXAMPLE_COMMENT_ANCHOR, text: 'Name the theme tokens here.'
  },
  'artifact-session-comment-withdraw': {
    ...VERSION, kind: 'artifact-session-comment-withdraw', ticketId: '004', fileName: 'spec.md', messageId: 'M3'
  },
  'artifact-session-proposal-apply': {
    ...VERSION, kind: 'artifact-session-proposal-apply', ticketId: '004', fileName: 'plan.md', proposalId: 'P2', replacementLines: [['- Read the theme from tokens.'], []]
  },
  'artifact-session-proposal-discard': {
    ...VERSION, kind: 'artifact-session-proposal-discard', ticketId: '004', fileName: 'plan.md', proposalId: 'P1'
  },
  'artifact-session-mode-set': {
    ...VERSION, kind: 'artifact-session-mode-set', ticketId: '004', fileName: 'notes-example.md', mode: 'auto-apply'
  },
  'artifact-session-turn-stop': {
    ...VERSION, kind: 'artifact-session-turn-stop', ticketId: '004', fileName: 'plan.md'
  },
  'artifact-session-compact': {
    ...VERSION, kind: 'artifact-session-compact', ticketId: '004', fileName: 'plan.md'
  },
  'artifact-session-clear': {
    ...VERSION, kind: 'artifact-session-clear', ticketId: '004', fileName: 'ticket.md'
  },
  'artifact-findings-send': {
    ...VERSION, kind: 'artifact-findings-send', ticketId: '004', fileName: 'plan.md', text: 'Name the page the plan adds.'
  },
};

/**
 * The model command each example body reads into: the same keys and values, without the page's version; the two kinds of views that
 * predate the approval of the code read as the commands that replaced them.
 */
export function exampleBoardCommandOf(document: BoardCommandDocument): BoardCommand {
  const { boardCommandVersion: _version, ...command } = document;
  if (command.kind === 'merge-accept') {
    return {
      kind: 'code-approve', ticketId: command.ticketId, notes: '', confirmed: []
    };
  }
  if (command.kind === 'merge-update') return { kind: 'code-bring-up', ticketId: command.ticketId };
  return command;
}
