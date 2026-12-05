/**
 * The control contract as data: one example of every kind, typed so a new kind needs one, survives JSON unchanged, which a Hatch file and an
 * HTTP body depend on; and a ticket reference the hold cannot resolve leaves the service as a wordless detail, refused when nothing is
 * there and unrepaired when a file of that id will not parse, worded only by the adapter's refusal-wording util.
 */
import { describe, expect, test } from 'bun:test';

import { OperationRefusalWordingUtil }               from '../../adapters/utils/OperationRefusalWordingUtil.ts';
import type { ControlCommandKind, ControlCommandOf } from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }                          from '../../shared/OperationRefusal.ts';
import { boardFixture, ticketFixture }               from '../../testing/BoardFixtures.ts';
import { NO_UNREADABLE_RECORDS }                     from '../../testing/FixtureRecordAllocation.ts';
import type { UnreadableRecords }                    from '../tracker/@types/BoardRecords.ts';
import { CONTROL_COMMAND_KINDS }                     from './ControlService.ts';
import { ticketIdOfReference }                       from './ControlTicketLookup.ts';

const EXAMPLE_OF_KIND: { readonly [Kind in ControlCommandKind]: ControlCommandOf<Kind> } = {
  'ticket-add': {
    kind:          'ticket-add',
    title:         'Example basket page',
    type:          'bug',
    priority:      'high',
    size:          'S',
    model:         'opus',
    effort:        'medium',
    track:         'storefront',
    dependsOn:     ['001'],
    epics:         ['checkout-redesign'],
    network:       ['example.com'],
    introducedBy:  '001',
    foundInReview: null,
    bodyText:      '## Report\nAlex Example saw the basket empty itself.\n',
  },
  'ticket-edit': {
    kind: 'ticket-edit', ticketReference: '#3', title: 'Example title', requestText: null
  },
  'artifact-edit': {
    kind: 'artifact-edit', ticketReference: '3', fileName: 'ticket.md', text: '# The basket keeps its items\n'
  },
  'artifact-hand-over': { kind: 'artifact-hand-over', jobId: 'J4' },
  'ticket-depends':     {
    kind: 'ticket-depends', ticketReference: '3', edit: 'add', ticketIds: ['001', '002']
  },
  'ticket-priority': { kind: 'ticket-priority', ticketReference: '3', priority: 'low' },
  'ticket-epic':     {
    kind: 'ticket-epic', ticketReference: '3', edit: 'replace', epicKeys: []
  },
  'ticket-abandon': {
    kind: 'ticket-abandon', ticketReference: '3', reason: 'Example Agency dropped it', tokens: 1200
  },
  'ticket-ready':  { kind: 'ticket-ready', ticketReferences: ['3', '#4'] },
  'ticket-submit': { kind: 'ticket-submit', ticketReferences: ['3', '#4'] },
  'ticket-park':   {
    kind: 'ticket-park', ticketReference: '3', reason: 'Needs Alex Example', incidentId: 'I1'
  },
  'incident-answer':   { kind: 'incident-answer', incidentId: 'I1', text: 'Use the example setup script' },
  'incident-note':     { kind: 'incident-note', incidentId: 'I1', text: 'Seen twice' },
  'incident-escalate': { kind: 'incident-escalate', incidentId: 'I1' },
  'ticket-network':    { kind: 'ticket-network', ticketReference: '3', domains: [] },
  'ticket-track-set':  {
    kind:             'ticket-track-set',
    ticketReferences: ['3', '#4'],
    line:             {
      kind:     'new-track',
      proposal: {
        epicKey: 'checkout-redesign', title: 'Checkout redesign', kind: 'proto', reason: 'Alex Example tries it apart from main'
      }
    },
  },
  'track-merge-to-main': { kind: 'track-merge-to-main', epicKey: 'checkout-redesign' },
  'track-bring-main-in': { kind: 'track-bring-main-in', epicKey: 'checkout-redesign' },
  'track-kind-set':      {
    kind: 'track-kind-set', epicKey: 'checkout-redesign', trackKind: 'normal', afterTicketReference: '#4'
  },
  'track-kind-switch-cancel': { kind: 'track-kind-switch-cancel', epicKey: 'checkout-redesign' },
  'ticket-hold':              { kind: 'ticket-hold', ticketReference: '3', reason: '' },
  'ticket-unhold':            { kind: 'ticket-unhold', ticketReference: '3' },
  'ticket-sign-off':          { kind: 'ticket-sign-off', ticketReference: '3', signOffs: [{ file: 'notes.md' }] },
  'ticket-hook-run-again':    {
    kind: 'ticket-hook-run-again', ticketReference: '3', hookId: 'hook-1', reason: 'The network is back'
  },
  'ticket-hook-move-past': {
    kind: 'ticket-hook-move-past', ticketReference: '3', hookId: 'hook-1', reason: 'Checked by hand'
  },
  'ticket-hook-red-accept': {
    kind: 'ticket-hook-red-accept', ticketReference: '3', hookId: 'hook-1', reason: 'The finding does not apply'
  },
  'ticket-approval-move-past': { kind: 'ticket-approval-move-past', ticketReference: '3', reason: 'Reviewed outside forge' },
  'epic-add':                  {
    kind: 'epic-add', key: 'checkout-redesign', title: 'Checkout redesign', bodyText: ''
  },
  'draft-open': {
    kind: 'draft-open', title: 'Example intake', request: 'Alex Example asks for a basket.\n', owner: 'opus'
  },
  'draft-claim': {
    kind: 'draft-claim', draftId: 'D1', owner: 'opus', forces: false
  },
  'draft-release': { kind: 'draft-release', draftId: 'D1' },
  'draft-note':    {
    kind: 'draft-note', draftId: 'D1', text: 'The basket is a page.', noteKind: 'assumption'
  },
  'draft-ask': {
    kind:    'draft-ask',
    draftId: 'D1',
    asking:  {
      question: 'Which page?', context: 'Two exist.', optionTexts: ['Basket', 'Checkout'], multiple: false, recommendedLetters: ['a'], underQuestionId: null
    },
  },
  'draft-answer': {
    kind: 'draft-answer', draftId: 'D1', questionId: 'Q1', answer: 'a'
  },
  'draft-drop':      { kind: 'draft-drop', draftId: 'D1', itemId: 'N1' },
  'draft-close':     { kind: 'draft-close', draftId: 'D1', ticketReferences: ['3'] },
  'draft-abandon':   { kind: 'draft-abandon', draftId: 'D1', reason: 'Filed elsewhere' },
  'decision-answer': { kind: 'decision-answer', decisionId: 'E1', answer: { form: 'letters', choices: ['a'] } },
  'job-stop':        { kind: 'job-stop', jobId: 'J2', mode: 'wind-down' },
  'job-fresh':       { kind: 'job-fresh', jobId: 'J2' },
  'job-stop-all':    { kind: 'job-stop-all', mode: 'stop' },
  'job-message':     { kind: 'job-message', jobId: 'J2', text: 'Keep the basket page.' },
  'worktree-repair': {
    kind: 'worktree-repair', ticketReference: '1', step: 'prune', incidentId: 'I1'
  },
  'gate-retry':            { kind: 'gate-retry', jobId: 'J2', incidentId: 'I1' },
  'intake-start':          { kind: 'intake-start', text: 'Alex Example asks for a basket.' },
  'pipeline-agent-advise': { kind: 'pipeline-agent-advise' },
  'intake-close':          { kind: 'intake-close', jobId: 'J3', proposedDraftSets: [['4', '5']] },
  'intake-title':          { kind: 'intake-title', jobId: 'J3', title: 'Example basket' },
  'question-options':      {
    kind: 'question-options', jobId: 'J3', question: 'Which basket?', options: [{ label: 'Wicker', tradeOff: 'Lighter, less sturdy.' }]
  },
  'hephaestus-pause':          { kind: 'hephaestus-pause' },
  'hephaestus-unpause':        { kind: 'hephaestus-unpause' },
  'interrupted-work-resume':   { kind: 'interrupted-work-resume', target: 'all' },
  'hephaestus-stop':           { kind: 'hephaestus-stop', now: true },
  'hephaestus-restart':        { kind: 'hephaestus-restart', now: false },
  'talos-restart':             { kind: 'talos-restart' },
  'concurrency-set':           { kind: 'concurrency-set', limit: 3 },
  'machine-agent-limit-set':   { kind: 'machine-agent-limit-set', limit: 2 },
  'machine-agent-program-set': { kind: 'machine-agent-program-set', vendor: 'example-agent', programPath: '/opt/example/bin/agent' },
  'pipeline-prepare-step-set': { kind: 'pipeline-prepare-step-set', step: { name: 'install', run: 'bun install' } },
  'pipeline-gate-add':         { kind: 'pipeline-gate-add', gate: { name: 'test', run: 'bun test', definedBy: ['bunfig.toml'] } },
  'pipeline-gate-order':       { kind: 'pipeline-gate-order', phase: 'merge', names: ['test'] },
  'pipeline-gates-none':       { kind: 'pipeline-gates-none' },
  'pipeline-gate-remove':      { kind: 'pipeline-gate-remove', name: 'test' },
  'pipeline-approval-set':     { kind: 'pipeline-approval-set', approval: 'tickets', on: false },
  'pipeline-assistant-set':    { kind: 'pipeline-assistant-set', on: true },
  'pipeline-agent-set':        { kind: 'pipeline-agent-set', agent: { vendor: 'example-agent', program: { follows: 'machine' } } },
  'pipeline-tools-set':        { kind: 'pipeline-tools-set', tools: [{ name: 'bun', path: '/opt/example/bin/bun' }] },
  'agent-look-again':          { kind: 'agent-look-again' },
  'pipeline-reach-set':        { kind: 'pipeline-reach-set', paths: ['/packages/shared'] },
  'merge-accept':              { kind: 'merge-accept', ticketReference: '1' },
  'merge-update':              { kind: 'merge-update', ticketReference: '1' },
  'code-approve':              {
    kind: 'code-approve', ticketReference: '1', notes: '', confirmed: []
  },
  'code-bring-up':         { kind: 'code-bring-up', ticketReference: '1' },
  'code-review-as-it-is':  { kind: 'code-review-as-it-is', ticketReference: '1' },
  'code-bring-up-abandon': { kind: 'code-bring-up-abandon', ticketReference: '1', confirmed: [] },
  'pipeline-setup-start':  {
    kind: 'pipeline-setup-start', billing: { mode: 'api', maxBudgetUsd: 20 }, replacesUnreadablePipeline: false, agent: { vendor: 'example-agent', program: { follows: 'machine' } }
  },
  'pipeline-setup-billing': { kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'subscription' } },
  'pipeline-setup-agent':   { kind: 'pipeline-setup-agent', setupId: 'S1', agent: { vendor: 'example-agent', program: { follows: 'machine' } } },
  'pipeline-setup-step':    {
    kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'continue'
  },
  'pipeline-setup-start-over': { kind: 'pipeline-setup-start-over', setupId: 'S1' },
  'pipeline-setup-resume':     { kind: 'pipeline-setup-resume', setupId: 'S1' },
  'pipeline-setup-answer':     {
    kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'letters', choices: ['a'] }
  },
  'pipeline-constitution-edit': {
    kind:        'pipeline-constitution-edit',
    setupId:     'S1',
    revision:    2,
    markdown:    '# Example Agency\n\n- Keep the basket page fast.\n',
    draftedFrom: { contributing: true, research: false, installedDefault: false },
  },
  'pipeline-update-start': { kind: 'pipeline-update-start' },
  'pipeline-draft-edit':   {
    kind: 'pipeline-draft-edit', setupId: 'S1', draftRevision: 3, edits: [{ target: 'gate', name: 'test', value: { name: 'test', run: 'bun test' } }]
  },
  'pipeline-draft-undo':              { kind: 'pipeline-draft-undo', setupId: 'S1', editId: 'E1' },
  'pipeline-draft-discard':           { kind: 'pipeline-draft-discard', setupId: 'S1' },
  'pipeline-edit':                    { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] },
  'pipeline-edit-check':              { kind: 'pipeline-edit-check', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] },
  'pipeline-update':                  { kind: 'pipeline-update' },
  'pipeline-board-document-write':    { kind: 'pipeline-board-document-write', document: { kind: 'constitution' }, markdown: '# Example Agency\n' },
  'pipeline-document-agent-start':    { kind: 'pipeline-document-agent-start', document: { kind: 'constitution' }, writes: 'ask-first' },
  'pipeline-document-agent-message':  { kind: 'pipeline-document-agent-message', text: 'Keep the rules short.' },
  'pipeline-document-agent-writes':   { kind: 'pipeline-document-agent-writes', writes: 'auto-apply' },
  'pipeline-document-agent-proposal': { kind: 'pipeline-document-agent-proposal', move: 'discard' },
  'pipeline-dialog-leave':            { kind: 'pipeline-dialog-leave', move: { kind: 'leave', dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build' }, unsavedEdit: {} } },
  'pipeline-dialog-drop':             { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { kind: 'add-a-prepare-step' } } },
  'pipeline-discard':                 { kind: 'pipeline-discard' },
  'pipeline-rollback':                { kind: 'pipeline-rollback', versionNumber: 1 },
  'gate-profile-start':               {
    kind: 'gate-profile-start', fromDraft: true, gateName: 'test', phase: 'merge'
  },
  'gate-profile-stop': { kind: 'gate-profile-stop', profileRunId: 'P1' },
  'pipeline-apply':    {
    kind: 'pipeline-apply', setupId: 'S1', draftRevision: 2, resumesBoard: true
  },
  'pipeline-apply-cancel':   { kind: 'pipeline-apply-cancel', setupId: 'S1' },
  'pipeline-check':          { kind: 'pipeline-check', setupId: 'S1' },
  'pipeline-finding-record': {
    kind:        'pipeline-finding-record',
    jobId:       'J4',
    setupId:     'S1',
    topic:       'scripts',
    label:       'Type check',
    value:       'bun run typecheck',
    sourcePaths: ['package.json'],
    script:      {
      name: 'typecheck', run: 'bun run typecheck', meaning: 'Checks the types', gateCandidate: 'gate', needs: []
    },
  },
  'pipeline-question-ask': {
    kind:        'pipeline-question-ask',
    jobId:       'J4',
    setupId:     'S1',
    step:        'research',
    subject:     { kind: 'finding', reference: 'F1' },
    question:    'Is the type check a gate?',
    context:     'Example Agency runs it before each merge.',
    options:     ['Yes', 'No'],
    recommended: ['a'],
    multiple:    false,
  },
  'pipeline-constitution-draft': {
    kind:     'pipeline-constitution-draft',
    jobId:    'J4',
    setupId:  'S1',
    markdown: '# Example Agency\n\n- Keep the basket page fast.\n',
  },
  'pipeline-draft-propose': {
    kind: 'pipeline-draft-propose', jobId: 'J4', setupId: 'S1', edits: [{ kind: 'set-review-phase', enabled: true }]
  },
  'pipeline-step-ready': {
    kind: 'pipeline-step-ready', jobId: 'J4', setupId: 'S1', step: 'research'
  },
  'chart-range-set': {
    kind:  'chart-range-set',
    range: {
      kind: 'window', from: '-2h', to: 'now', tickMinutes: 15
    }
  },
  'tracker-clear':          { kind: 'tracker-clear', scope: 'tasks-and-log' },
  'ticket-deliver-by-hand': {
    kind: 'ticket-deliver-by-hand', ticketReference: '1', branch: 'ticket-001', commit: 'abc1234'
  },
  'ticket-document-save': {
    kind: 'ticket-document-save', ticketReference: '3', document: 'spec', baseVersion: 4, markdown: '# Example spec\n'
  },
  'ticket-document-comment': {
    kind:            'ticket-document-comment',
    ticketReference: '3',
    document:        'spec',
    anchor:          {
      view: 'code', versionNumber: 4, lines: { from: 2, to: 3 }, sectionPath: ['Example spec'], quote: 'Alex Example', surroundingLines: { from: 1, to: 5 }
    },
    text: 'Name the basket total here.',
  },
  'ticket-document-comment-withdraw': {
    kind: 'ticket-document-comment-withdraw', ticketReference: '3', document: 'spec', messageId: 'M2'
  },
  'ticket-document-proposal-apply': {
    kind: 'ticket-document-proposal-apply', ticketReference: '3', document: 'plan', proposalId: 'P1', replacementLines: [['Example line.']]
  },
  'ticket-document-proposal-discard': {
    kind: 'ticket-document-proposal-discard', ticketReference: '3', document: 'plan', proposalId: 'P1'
  },
  'ticket-document-mode-set': {
    kind: 'ticket-document-mode-set', ticketReference: '3', document: 'plan', mode: 'auto-apply'
  },
  'ticket-document-approve': {
    kind: 'ticket-document-approve', ticketReference: '3', document: 'spec', version: 4
  },
  'ticket-document-effect-read': {
    kind: 'ticket-document-effect-read', ticketReference: '3', document: 'plan', version: 2
  },
  'ticket-document-turn-stop': { kind: 'ticket-document-turn-stop', ticketReference: '3', document: 'spec' },
  'artifact-session-save':     {
    kind: 'artifact-session-save', ticketReference: '3', fileName: 'review-notes.md', baseVersion: 1, markdown: '# Notes\n'
  },
  'artifact-session-comment': {
    kind: 'artifact-session-comment', ticketReference: '3', fileName: 'review-notes.md', anchor: null, text: 'Name the owner.'
  },
  'artifact-session-comment-withdraw': {
    kind: 'artifact-session-comment-withdraw', ticketReference: '3', fileName: 'review-notes.md', messageId: 'M1'
  },
  'artifact-session-proposal-apply': {
    kind: 'artifact-session-proposal-apply', ticketReference: '3', fileName: 'review-notes.md', proposalId: 'P1'
  },
  'artifact-session-proposal-discard': {
    kind: 'artifact-session-proposal-discard', ticketReference: '3', fileName: 'review-notes.md', proposalId: 'P1'
  },
  'artifact-session-mode-set': {
    kind: 'artifact-session-mode-set', ticketReference: '3', fileName: 'review-notes.md', mode: 'auto-apply'
  },
  'artifact-session-turn-stop': { kind: 'artifact-session-turn-stop', ticketReference: '3', fileName: 'spec.md' },
  'artifact-session-compact':   { kind: 'artifact-session-compact', ticketReference: '3', fileName: 'spec.md' },
  'artifact-session-clear':     { kind: 'artifact-session-clear', ticketReference: '3', fileName: 'spec.md' },
  'artifact-findings-send':     {
    kind: 'artifact-findings-send', ticketReference: '3', fileName: 'spec.md', text: 'The total is missing.'
  },
  'ticket-document-agent-propose': {
    kind:        'ticket-document-agent-propose',
    baseVersion: 2,
    edits:       [{
      fromLine: 4, toLine: 4, originalLines: ['Alex Example sees the total.'], replacementLines: ['Alex Example sees the basket total.']
    }],
    summary: 'Name the basket total',
    answers: 'M2',
  },
  'ticket-document-agent-ready': { kind: 'ticket-document-agent-ready' },
  'ticket-document-agent-ask':   {
    kind: 'ticket-document-agent-ask', version: 3, lines: { from: 2, to: 2 }, question: 'Which store?', options: [{ label: 'Per forge' }, { label: 'Per viewer' }]
  },
  'task-add': {
    kind:              'task-add',
    name:              'Review the basket page',
    reviewOfReference: '#3',
    owner:             'Alex Example',
    note:              'Second pass',
    tokens:            1200,
    startsNow:         true,
    movesTheLink:      false,
  },
  'task-move': {
    kind: 'task-move', taskId: 4, status: 'in-review', movesAnyway: false, annotation: { owner: 'Alex Example', tokens: 300 }
  },
  'task-correct': {
    kind: 'task-correct', taskId: 4, correction: { name: 'Basket page', status: 'committed' }, movesAnyway: true, annotation: {}
  },
  'task-remove':   { kind: 'task-remove', taskId: 4 },
  'log-note':      { kind: 'log-note', text: 'Alex Example tried the basket by hand' },
  'namespace-set': { kind: 'namespace-set', namespace: 'web' },
  'ticket-link':   {
    kind: 'ticket-link', ticketReference: '#3', taskId: 4, movesTheLink: true
  },
  'ticket-size':  { kind: 'ticket-size', ticketReference: '3', size: 'M' },
  'ticket-agent': {
    kind: 'ticket-agent', ticketReference: '3', model: 'opus', effort: 'high'
  },
  'ticket-introduced-by': { kind: 'ticket-introduced-by', ticketReference: '7', causeTicketId: '003' },
  'ticket-rereview':      { kind: 'ticket-rereview', ticketReference: '3', reviewBar: { owner: 'Alex Example', note: 'Second look' } },
  'ticket-reopen':        {
    kind: 'ticket-reopen', ticketReference: '3', reason: 'The basket total is wrong', tokens: 400
  },
  'ticket-status-set': {
    kind: 'ticket-status-set', ticketReference: '3', status: 'in-review', branch: 'ticket-003', commit: 'abc1234'
  },
  'ticket-unready': { kind: 'ticket-unready', ticketReference: '3' },
  'epic-edit':      {
    kind: 'epic-edit', key: 'checkout', title: 'Checkout', body: { text: 'The basket and the payment.', appends: true }
  },
  'epic-remove': { kind: 'epic-remove', key: 'checkout' },
};

function refusalOf(attempt: () => unknown): OperationRefusal {
  try {
    attempt();
  } catch (error) {
    if (error instanceof OperationRefusal) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('ControlCommand', () => {
  test('the examples cover every kind the service applies', () => {
    expect(Object.keys(EXAMPLE_OF_KIND).sort()).toEqual([...CONTROL_COMMAND_KINDS].sort());
  });

  test('every command is JSON and comes back from a round trip unchanged', () => {
    for (const command of Object.values(EXAMPLE_OF_KIND)) {
      expect(JSON.parse(JSON.stringify(command)), command.kind).toEqual(command);
    }
  });
});

describe('ticketIdOfReference', () => {
  const { board } = boardFixture({ tickets: [ticketFixture({ id: '001' }), ticketFixture({ id: '003' })] });
  const unreadableRecords: UnreadableRecords = {
    ...NO_UNREADABLE_RECORDS,
    tickets: [{
      record: 'ticket', key: '004', location: '/example-agency/.agent-progress/tickets/004-broken.md', problem: { code: 'not-a-json-object' }, line: 1
    }],
  };

  test('3, 003 and #3 resolve to ticket 003', () => {
    for (const reference of ['3', '003', '#3']) expect(ticketIdOfReference({ board, unreadableRecords }, reference), reference).toBe('003');
  });

  test('a reference with nothing there is refused with a wordless detail the adapter words', () => {
    const refusal = refusalOf(() => ticketIdOfReference({ board, unreadableRecords }, '2'));

    expect(refusal.status).toBe('refused');
    expect(refusal.detail).toEqual({ kind: 'no-readable-ticket', reference: '2' });
    expect(OperationRefusalWordingUtil.messageOf(refusal)).toStartWith('There is no readable ticket 2.');
  });

  test('a reference whose file will not parse is unrepaired, naming the file, its line and why', () => {
    const refusal = refusalOf(() => ticketIdOfReference({ board, unreadableRecords }, '#4'));

    expect(refusal.status).toBe('unrepaired');
    expect(OperationRefusalWordingUtil.messageOf(refusal)).toBe(
      'Ticket file ignored: /example-agency/.agent-progress/tickets/004-broken.md (line 1): the document is not a JSON object',
    );
  });
});
