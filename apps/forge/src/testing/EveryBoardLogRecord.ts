/**
 * One record of every kind, as the Board's own changes log them, so a spec pinning what log.jsonl stores reads the Board's key order rather
 * than a hand-written copy of it. Test-only: nothing that ships may import `src/testing/`.
 */
import type { LogRecord }                                     from '../domain/tracker-model/@types/LogRecord.ts';
import type { Board }                                         from '../domain/tracker-model/Board.ts';
import { TicketLineUtil }                                     from '../domain/tracker-model/utils/TicketLineUtil.ts';
import { BOARD_CONSTITUTION_PATH }                            from '../shared/constants/BoardDocuments.ts';
import { boardFixture, ticketFixture }                        from './BoardFixtures.ts';
import { EVERY_BILLING_MODE_OFFERED, EXAMPLE_PIPELINE_AGENT } from './ExamplePipelineAgent.ts';
import { EXAMPLE_GREEN_TREE, queueOnCurrentGreen }            from './GreenQueue.ts';
import { definitionWith, switchedDefinitionOf }               from './PipelineRecordsOfDefinition.ts';
import { versionOfTextFixture }                               from './TicketDocumentFixtures.ts';

/** The sha256 of an obviously synthetic picture: the Board stores the id as given and never reads the store. */
const EXAMPLE_PICTURE_ID = 'a'.repeat(64);

/**
 * A draft of the spec-then-plan route walked through every document move on a board of its own, each logging its kind once. A document
 * agent's turn end that changed its snapshot is logged by Hephaestus outside the Board's moves, so it is built as it is stored.
 */
function everyTicketDocumentRecordOf(at: string): LogRecord[] {
  const draft = ticketFixture({ id: '004', status: 'draft' });
  const { board, records } = boardFixture({
    tickets:              [draft],
    definition:           switchedDefinitionOf({ route: 'spec-then-plan' }),
    ticketRecordReadings: new Map([['004', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '004', entries: [] } }]]),
  });
  const judges = {
    bodyGapsOf:       () => [],
    conflictNoticeOf: () => 'Example conflict notice',
    versionOfText:    (text: string) => {
      const content = new TextEncoder().encode(text);
      return { contentHash: versionOfTextFixture(text), content };
    },
  };
  const documents = board.ticketDocuments();
  documents.open('004', at);
  documents.save('004', 'spec', null, '## Acceptance\n\nA1. The basket shows.\n', judges, at);
  documents.comment('004', 'spec', null, 'Name the total.', at);
  documents.propose('004', 'spec', 'J4', {
    baseNumber: 1,
    edits:      [{
      fromLine: 1, toLine: 1, originalLines: ['## Acceptance'], replacementLines: ['## Acceptance items']
    }],
    summary: 'Rename'
  }, judges, at);
  documents.discardProposal('004', 'spec', 'P1', at);
  documents.markReady('004', 'spec', judges, at);
  board.signOffAtApproval('004', 'every-open-file', judges.bodyGapsOf, at);
  board.logArtifactHandOver('004', {
    jobId: 'J4', runIdentity: 'J4/1', rowId: 'spec', stored: ['spec.md'], withdrawn: [], madeFrom: { files: [], mainCommit: 'c1' }
  }, at);
  documents.setProposalMode('004', 'plan', 'auto-apply', at);
  return [
    ...records,
    {
      at, kind: 'ticket-document-snapshot-touched', ticketId: '004', fields: { document: 'plan', jobId: 'J9', checks: ['V16'] }
    },
  ];
}

/** A draft that waits at the hook point after its ticket step, with the one hook a spec's list gives it there, and a status set by hand. */
function everyHookPointRecordOf(at: string): LogRecord[] {
  const { board, records } = boardFixture({
    tickets:        [ticketFixture({ id: '006', status: 'draft' })],
    definition:     definitionWith(),
    hookPointHooks: { hooksAtHookPointOf: () => ['hook-1'], hooksPassedOf: () => [] },
  });
  board.submitDraftTickets(['006'], () => [], at);
  board.clearHookPoint('006', { how: 'set-by-hand', status: 'abandoned', reason: 'Example reason' }, at);
  return [...records.filter((record) => record.kind === 'hook-point-entered' || record.kind === 'hook-point-left'), ...everyHookMoveByHandOf(at)];
}

/** User's moves by hand at a hook and an approval, built as they are stored: each needs a wait the specs of their moves drive. */
function everyHookMoveByHandOf(at: string): LogRecord[] {
  const fields = {
    hookPoint: 'after-the-build', hookId: 'hook-1', by: 'USER', reason: 'Example reason'
  } as const;
  return [
    {
      at, kind: 'hook-run-again-asked', ticketId: '006', fields
    },
    {
      at, kind: 'hook-moved-past', ticketId: '006', fields
    },
    {
      at,
      kind:     'hook-red-accepted',
      ticketId: '006',
      fields:   {
        hookPoint: 'after-the-build', hookId: 'hook-1', jobId: 'J1', by: 'USER', reason: 'Example reason'
      },
    },
    {
      at,
      kind:     'approval-moved-past',
      ticketId: '006',
      fields:   {
        approval: 'approve-the-code', by: 'USER', reason: 'Example reason', commit: 'a1b2c3d'
      }
    },
  ];
}

/**
 * A ticket's hold by its record and its release, built as they are stored: a pass logs them only as its record's reading changes, which a
 * fixture's Board does not; `Board.ticketArtifacts.spec.ts` holds the pass that logs the hold.
 */
function everyTicketRecordHoldOf(at: string): LogRecord[] {
  return [
    {
      at, kind: 'ticket-record-held', ticketId: '005', fields: { verdict: 'damaged' }
    },
    {
      at, kind: 'ticket-record-released', ticketId: '005', fields: {}
    },
  ];
}

/** Every billing's key reads as set, so no hold of Billing stands in the walk. */
const NO_BILLING_KEY_READ = (): null => null;

/** Accepts every definition, as a fixture needs no store's validation. */
const ACCEPTS_EVERY_DEFINITION = (): null => null;

/**
 * One setup record walked through every move, each logging its own kind once, its Apply request held, refused and cancelled before it is
 * started over; a second record, with no constitution, is applied at once.
 */
function logEverySetupRecordKind(board: Board, at: string): void {
  const opening = {
    agent:                      EXAMPLE_PIPELINE_AGENT,
    agentNotFound:              null,
    billing:                    { mode: 'subscription' as const },
    offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
    replacesUnreadablePipeline: false,
  };
  const { setup } = board.openSetup(opening, at);
  const { setupId } = setup;
  board.setSetupBilling(setupId, { mode: 'api', maxBudgetUsd: 5 }, EVERY_BILLING_MODE_OFFERED, at);
  board.setSetupAgent(setupId, EXAMPLE_PIPELINE_AGENT, EVERY_BILLING_MODE_OFFERED, at);
  board.recordFinding(setupId, {
    topic: 'scripts', label: 'Type check', value: 'bun run typecheck', sourcePaths: ['package.json'], script: null
  }, at);
  board.askSetupQuestion(setupId, {
    step:               'research',
    subject:            { kind: 'finding', reference: 'F1' },
    question:           'Is the type check a gate?',
    context:            'Example Agency runs it before each merge',
    optionTexts:        ['Yes', 'No'],
    recommendedLetters: ['a'],
    multiple:           false,
  }, at);
  board.answerSetupQuestion(setupId, 'Q1', { letters: ['a'] }, at);
  board.recordSetupSnapshotTouched(setupId, { check: 'V4', reason: 'worktree-dirty' }, at);
  board.suggestSetupStepReady(setupId, 'research', at);
  board.resumeSetup(setupId, 'e5f60718293a4b5c6d7e8f9012345678901234ab', ['package.json'], at);
  board.continueSetupStep(setupId, 'research', NO_BILLING_KEY_READ, at);
  board.openSetupStep(setupId, 'research', at);
  const { draft } = board.editPipelineDraft({
    by:       'pipeline-agent',
    through:  'command-line',
    revision: null,
    edits:    [{
      kind: 'define-gate',
      gate: {
        name: 'tests', folder: null, command: 'bun test', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
      },
      placeInGateStep: 'build-gates',
    }, { kind: 'write-board-document', document: { kind: 'constitution' }, markdown: '# Example constitution\n\n- Keep every change small.\n' }],
    boardDocumentsOnTheMainLine: [{ document: { kind: 'constitution' }, onMainLine: null }],
  }, ACCEPTS_EVERY_DEFINITION, at);
  board.requestPipelineCheck(setupId, at);
  board.requestApply(setupId, {
    draftRevision: draft?.revision ?? 0, resumesBoard: false, through: 'command-line', mainConstitution: null
  }, ACCEPTS_EVERY_DEFINITION, at);
  board.holdApply(setupId, { reason: 'dirty-checkout', blockingFiles: [BOARD_CONSTITUTION_PATH] }, at);
  board.refuseApply(setupId, { reason: 'git-failed', gitFailure: 'fatal: example failure' }, at);
  board.cancelApply(setupId, at);
  board.startOverSetup(setupId, at);
  const applied = board.openSetup(opening, at);
  board.requestApply(applied.setup.setupId, {
    draftRevision: 0, resumesBoard: false, through: 'command-line', mainConstitution: null
  }, ACCEPTS_EVERY_DEFINITION, at);
}

/** One gate profile that ends by itself, and one User stops while it waits, each logging its own kind once. */
function logEveryGateProfileRecordKind(board: Board, at: string): void {
  const request = {
    fromDraft: false, setupId: null, gateId: 'gate-1', phase: 'build', gate: { name: 'tests', run: 'bun test' }, prepare: []
  } as const;
  const { run } = board.queueGateProfile(request, at);
  board.markGateProfileRunning(run.profileRunId);
  board.endGateProfile(run.profileRunId, { ending: 'passed', elapsedMilliseconds: 4200, cacheReport: 'hit' }, at);
  board.stopGateProfile(board.queueGateProfile(request, at).run.profileRunId, at);
}

/** The kinds only a track's moves log; the moves of tickets they make along the way are logged by the main scenario already. */
const TRACK_RECORD_KINDS: readonly LogRecord['kind'][] = [
  'ticket-track-proposal-set', 'epic-track-marked', 'track-kind-pending-set', 'track-kind-pending-cleared', 'track-kind-set', 'track-merge-filed', 'track-merged-to-main',
];

/**
 * A proposal realised into a track on a board of its own, its kind switched pending, cancelled and now, its ticket landed on it and the
 * track merged to main; the first record of each track kind is kept.
 */
function everyTrackRecordOf(at: string): LogRecord[] {
  const { board, records } = boardFixture({
    tickets:    [ticketFixture({ id: '010', title: 'Example track work', status: 'draft' })],
    definition: definitionWith(),
  });
  board.setTicketLine(['010'], {
    kind:     'new-track',
    proposal: {
      epicKey: 'shop', title: 'Shop', kind: 'normal', reason: 'At once'
    }
  }, at);
  board.readyDraftTickets(['010'], () => [], at);
  board.setTrackKind('shop', 'proto', '010', at);
  board.cancelPendingTrackKindSwitch('shop', at);
  board.setTrackKind('shop', 'proto', null, at);
  board.moveTicket('010', 'in-progress', { checksLegality: true }, at);
  board.moveTicket('010', 'in-review', { checksLegality: true }, at);
  board.landTicketOnTrack('010', at);
  board.fileTrackMergeTicket('shop', 'merge-to-main', ticketFixture({ id: '011', title: 'Merge track-shop into main', status: 'draft' }), at);
  board.moveTicket('011', 'in-progress', { checksLegality: true }, at);
  board.moveTicket('011', 'in-review', { checksLegality: true }, at);
  board.deliverTrack('shop', '011', { branch: 'ticket-011', commit: 'e5f6071' }, at);
  return records.filter((record, i) => TRACK_RECORD_KINDS.includes(record.kind) && records.findIndex((earlier) => earlier.kind === record.kind) === i);
}

/** The pipeline agent beside the constitution under "Ask first", whose write waits for User, who discards it. */
function everyPipelineDocumentAgentRecordOf(at: string): LogRecord[] {
  const { board, records } = boardFixture({ definition: definitionWith() });
  board.startPipelineAgentBesideADocument({ document: { kind: 'constitution' }, onMainLine: null }, 'ask-first', at);
  board.holdProposedDocumentEdit('# Example constitution\n\n- Name every total.\n', at);
  board.discardProposedDocumentEdit(at);
  return records.filter((record) => record.kind === 'pipeline-document-edit-held' || record.kind === 'pipeline-document-edit-discarded');
}

/** The records of a ticket at Approve the code, each built as it is stored: one review started, a bring-up asked and abandoned, an ask again. */
function everyCodeApprovalRecordOf(at: string): LogRecord[] {
  return [
    {
      at,
      kind:     'recorded-commit-not-kept',
      ticketId: '001',
      fields:   { commit: 'a'.repeat(40), gitMessage: 'fatal: example refusal' },
    },
    {
      at,
      kind:     'code-review-started',
      ticketId: '001',
      fields:   {
        review: 1, commit: 'a1b2c3d', how: 'as-it-is', commitsBehind: 2
      },
    },
    {
      at,
      kind:     'code-bring-up-asked',
      ticketId: '001',
      fields:   {
        review: 1, branchCommit: 'a1b2c3d', commitsBehind: 2, mainLineCommit: 'b2c3d4e'
      },
    },
    {
      at,
      kind:     'code-bring-up-abandoned',
      ticketId: '001',
      fields:   {
        review:          1,
        jobId:           'J7',
        because:         'cannot-resolve',
        resetTo:         'a1b2c3d',
        leftAt:          'c3d4e5f',
        commitsTakenOff: 1,
        droppedPaths:    [],
      },
    },
    {
      at,
      kind:     'code-asked-again',
      ticketId: '001',
      fields:   {
        review:         2,
        because:        'agent-change-at-the-merge',
        signedCommit:   'a1b2c3d',
        putBeforeUser:  'd4e5f6a',
        mergeCommit:    'c3d4e5f',
        changedLines:   240,
        thresholdLines: 200,
        jobId:          'J8',
      },
    },
  ];
}

export function everyRecordKindTheBoardLogs(at: string): LogRecord[] {
  const { board, records } = boardFixture({
    tickets: [
      ticketFixture({ id: '001', title: 'Example checkout page' }),
      ticketFixture({ id: '002', title: 'Example cart' }),
      ticketFixture({
        id: '004', title: 'Example cart total is wrong', type: 'bug', hold: 'interrupted:merge'
      }),
    ],
  });
  board.recordNote('Example note from the orchestrator', at);
  board.fileTicket(ticketFixture({ id: '003', title: 'Example search page', status: 'draft' }), at);
  board.editTicket('003', { title: 'Example search results page', writtenBy: 'command' }, at);
  board.setTicketNetwork('003', ['api.example.com'], at);
  board.submitDraftTickets(['003'], () => [], at);
  board.readyDraftTickets(['003'], () => [], at, ['ready-for-review']);
  board.unreadyTicket('003', at);
  board.setTicketPriority('001', 'high', at);
  board.setTicketSize('001', 'M', at);
  board.setTicketDependencies('002', ['001'], at);
  board.setTicketAgents('001', { model: 'sonnet', effort: 'high' }, at);
  board.holdTicket('001', 'waiting on Example Agency', at);
  board.unholdTicket('001', at);
  board.liftInterruptedHold('004', at);
  board.recordWorktreeRepaired('001', { step: 'prune', patchPath: null }, at);
  board.addEpic({ key: 'example-checkout', title: 'Example checkout redesign', body: '' }, at);
  board.editEpic('example-checkout', { title: 'Example checkout overhaul' }, at);
  board.removeEpic('example-checkout', at);
  board.setTicketEpics('002', [], at);
  board.openDraft({ title: 'Example export', request: 'Alex Example asks for an export', owner: 'opus' }, at);
  board.releaseDraft('D1', at);
  board.claimDraft('D1', { owner: 'opus', forces: false }, at);
  board.claimDraft('D1', { owner: 'example-session', forces: true }, at);
  board.addDraftNote('D1', { text: 'The export lives in src/export/', kind: 'fact' }, at);
  board.askDraftQuestion('D1', {
    question:           'Which format?',
    context:            'Alex Example named two',
    optionTexts:        ['CSV', 'JSON'],
    multiple:           false,
    recommendedLetters: ['a'],
    underQuestionId:    null,
  }, at);
  board.answerDraftQuestion('D1', 'Q1', 'a', at);
  board.dropDraftItem('D1', 'N1', at);
  board.closeDraft('D1', ['3'], at);
  board.openDraft({ title: 'Example import', request: '', owner: 'opus' }, at);
  board.abandonDraft('D2', 'folded into D1', at);
  board.moveTicket('001', 'in-progress', { checksLegality: true }, at);
  board.setPrepareStep({ name: 'install', run: 'bun install --frozen-lockfile' }, at);
  board.addGate({ name: 'checks', run: 'bun run example-checks' }, at);
  board.orderPhaseGates('merge', ['checks'], at);
  // A gate's run while the gate is applied, so its record names the gate's id.
  board.recordPipelineStepsRan([{
    stepKind: 'gate', stepName: 'checks', runMilliseconds: 4200, ending: 'passed'
  }], 'build', at);
  board.removeGate('checks', at);
  board.setNoGates(at);
  board.setApproval('tickets', false, at);
  board.setAssistant(true, at);
  board.setAgent(EXAMPLE_PIPELINE_AGENT, undefined, EVERY_BILLING_MODE_OFFERED, at);
  board.setTools([{ name: 'bun', path: '/opt/example/bin/bun' }], at);
  board.setReach(['/packages/shared'], at);
  board.editPipelineDraft({
    by: 'user', through: 'api', revision: null, edits: [{ kind: 'set-review-phase', enabled: true }]
  }, () => null, at);
  board.discardPipelineDraft(at);
  board.recordGateRan({ tree: '4b825dc642cb6eb9a060e54bf8d69288fbee4904', outcome: 'passed', cached: true }, at);
  board.moveTicket('001', 'in-review', { checksLegality: true }, at);
  board.startReviewBar('001', { round: 1 }, at);
  board.recordReview('001', {
    verdict:                 'round-requested',
    reviewStartCommit:       'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
    fixReworkedCodeLines:    12,
    rebaseReworkedCodeLines: 4,
    totalReworkedCodeLines:  16,
    builderChangedFiles:     3,
    builderInsertions:       120,
    builderDeletions:        8,
    claims:                  [{ item: 'A1', result: 'holds' }],
    findings:                [
      {
        class:    'test-gap',
        severity: 'quality',
        file:     'src/example/ExampleCheckout.ts',
        summary:  'The empty cart had no spec',
        evidence: 'watched-fail',
        outcome:  'fixed',
        commit:   'b2c3d4e',
      },
      {
        class:         'out-of-scope',
        severity:      'nit',
        file:          'docs/example.md',
        summary:       'An example sentence wraps late',
        evidence:      'reading',
        outcome:       'filed',
        filedTicketId: '004',
      },
    ],
  }, at);
  queueOnCurrentGreen(board, '001', 'main', at);
  const merge = board.claimAirlock({
    ticketId:               '001',
    target:                 'main',
    targetTip:              'b2c3d4e5f60718293a4b5c6d7e8f901234567890',
    branchTip:              'c3d4e5f60718293a4b5c6d7e8f90123456789012',
    predictedConflictFiles: ['src/example/ExampleCheckout.ts'],
  }, (line) => TicketLineUtil.targetBranchOf(line, { mainLine: 'main', trackBranchPrefix: 'track-' }), () => EXAMPLE_GREEN_TREE, () => null, at);
  board.setApproval('merge', true, at);
  board.recordMergeLanded(merge.job.id, { target: 'main', commit: 'd4e5f60718293a4b5c6d7e8f9012345678901234', kind: 'landed' }, at);
  board.endJob(merge.job.id, { outcome: 'landed', commit: 'd4e5f60718293a4b5c6d7e8f9012345678901234' }, at);
  board.rereviewTicket('001', at);
  board.moveTicket('001', 'reviewed', { checksLegality: true }, at);
  board.moveTicket('001', 'delivered', { checksLegality: true }, at);
  board.setTicketIntroducedBy('004', '001', at);
  board.moveTicket('001', 'committed', { checksLegality: false }, at);
  board.moveTicket('003', 'abandoned', { checksLegality: true, reason: 'superseded by #001' }, at);
  board.setChartRange({
    kind:        'relative',
    from:        '-2h',
    to:          'now',
    tickMinutes: 15,
  }, at);
  board.setConcurrencyLimit(3, at);
  board.setHephaestusState('running', at);
  board.setBranchNamespace('web', at);
  board.recordAgentStop({
    agentId:              'example-agent',
    agentType:            'agent-progress-worker',
    apiCallCount:         12,
    endContextTokens:     48_000,
    totalInputTokens:     310_000,
    cacheReadInputTokens: 250_000,
    outputTokens:         9_000,
  }, [], at);
  board.recordHephaestusStarted({ codeVersion: 'a1b2c3d', installVersion: 17 }, at);
  board.recordStartClassified({
    kind: 'machine-went-down', startOrigin: 'successor', previousGeneration: 3, crashSuspected: true, crashLogNumber: 3
  }, at);
  const { job } = board.launchJob({
    kind:        'build',
    role:        'builder',
    ticketIds:   ['002'],
    parentJobId: null,
    attempt:     1,
    target:      'main',
  }, at);
  board.moveJob(job.id, 'running', at);
  board.interruptJob(job.id, 'agent-crashed', at);
  board.recordLineLost(job.id, 'gate', 'forge-crashed', at);
  board.instructResume(job.id, at);
  board.recordUsageLimitHit(job.id, { window: 'five_hour', resetsAt: '2026-09-26T13:00:34.000Z' }, at);
  board.moveJob(job.id, 'running', at, { instructed: true });
  board.messageJob(job.id, 'Keep the example export small.', [], at);
  board.recordNotLaunched(job.id, { cause: 'not-there', programPath: '/opt/example/bin/agent' }, at);
  board.retryNotLaunched(at);
  board.requestJobStop(job.id, 'wind-down', at);
  board.endJob(job.id, { outcome: 'failed', cause: 'no report', deniedPermissions: ['WebFetch'] }, at);
  const intake = board.startIntake('File the example export ticket.', [{ pictureId: EXAMPLE_PICTURE_ID, name: 'export-mockup.png' }], at);
  board.titleIntake(intake.job.id, 'Example export ticket', at);
  board.endJob(intake.job.id, { outcome: 'closed' }, at);
  board.messageJob(intake.job.id, 'Add the example import as well.', [{ pictureId: EXAMPLE_PICTURE_ID, name: 'import-mockup.png' }], at);
  const question = {
    question:    'Ship the example export as CSV?',
    header:      'Export',
    multiSelect: false,
    options:     [{ label: 'CSV', description: 'Comma separated', isRecommended: false }, { label: 'JSON', description: 'One document', isRecommended: false }],
  };
  board.openDecision({
    kind: 'agent-question', ticketIds: ['002'], jobId: job.id, askedBy: 'builder', requestId: 'request-1', questions: [question], context: 'Example cart',
  }, at);
  board.answerDecision('E1', ['CSV'], at);
  board.openDecision({
    kind: 'outage', ticketIds: [], jobId: null, askedBy: 'hephaestus', requestId: null, questions: [question], context: 'Two crashed jobs',
  }, at);
  board.withdrawDecision('E2', 'job stopped', at);
  const incidentOpening = {
    kind: 'system-question', ticketIds: ['002'], jobId: job.id, facts: { requestId: 'request-2' }, defaultMove: 'incident-escalate',
  } as const;
  board.openIncident(incidentOpening, at);
  board.answerIncident('I1', 'Use the example setup script', at);
  board.openIncident({ ...incidentOpening, facts: { requestId: 'request-3' } }, at);
  board.noteIncident('I2', 'Example note', at);
  board.defaultIncident('I2', 'turn-closed', at);
  board.openIncident({ ...incidentOpening, facts: { requestId: 'request-4' } }, at);
  board.escalateIncident('I3', { askedBy: 'builder', questions: [question], context: 'Example cart' }, at);
  board.recordHephaestusStopped('stopped', at);
  // No Board change logs this kind any more; a stored log may still hold it, so it is built as it was stored.
  records.push({
    at,
    kind:   'flint-brain-ended',
    fields: {
      startedBy: 'bridge', startedAt: '2026-09-26T08:13:00.000Z', endedAt: '2026-09-26T08:15:00.000Z', endedReason: 'time', tokens: 4_200, calls: 3
    },
  });
  board.recordRestartFailed({ successorCodeVersion: 'd4e5f6a', step: 'read-child-records', error: 'Example record error' }, at);
  board.recordHatchApplied('J1', {
    requestId: 'request-5', commandKind: 'ticket-add', outcome: 'done', ticketIds: ['001']
  }, at);
  logEverySetupRecordKind(board, at);
  logEveryGateProfileRecordKind(board, at);
  records.push(...everyTicketDocumentRecordOf(at));
  records.push(...everyTicketRecordHoldOf(at));
  records.push(...everyHookPointRecordOf(at));
  records.push(...everyTrackRecordOf(at));
  records.push(...everyCodeApprovalRecordOf(at));
  records.push(...everyPipelineDocumentAgentRecordOf(at));
  board.clearTracker({ ticketsSurvive: true }, at);
  return records;
}
