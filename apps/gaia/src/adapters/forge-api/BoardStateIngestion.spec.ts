/**
 * The board document's ingestion over the boards a scratch forge at the supported version answered (`hephaestus-fetch-board`): every served
 * fact maps to its field of Gaia's model unchanged, through each recorded setup stage and a run past Approve the code; a missing key or a
 * value outside a value list makes the document malformed and is named; a key Gaia does not read is passed over.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardAgent }                                                      from '../../shared/@types/board/BoardAgent.ts';
import { BoardStateIngestion, type BoardReading }                               from './BoardStateIngestion.ts';
import { RECORDED_TRACKER_ID, recordedBoardDocumentOf, recordedCalendarDateOf } from './testing/BoardDocuments.ts';

type MutableDocument = Record<string, unknown>;

const INGESTION = new BoardStateIngestion();

/** A day as the forge writes it: year, month and day of month. */
const CALENDAR_DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

async function boardAtWorkDocument(): Promise<MutableDocument> {
  return structuredClone(await recordedBoardDocumentOf('board-at-work')) as MutableDocument;
}

function boardOf(reading: BoardReading) {
  if (reading.board === null) throw new Error(`The board did not read: ${reading.reason.invalidKeys.join(', ')}.`);
  return reading.board;
}

function recordAt(document: MutableDocument, path: readonly (string | number)[]): MutableDocument {
  let value: unknown = document;
  for (const step of path) value = (value as Record<string | number, unknown>)[step];
  return value as MutableDocument;
}

describe('boardOf, on the board of a forge at work', () => {
  test('stamps the board with the forge it was read from, which the document does not name', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(board.trackerId).toBe(RECORDED_TRACKER_ID);
    expect(board.project).toBe('Example Storefront');
    expect(board.hephaestus).toEqual({ state: 'serving', paused: false, codeVersion: expect.any(String) });
  });

  test('keeps the attention entries in the forge\'s order, each with its typed target', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(board.attention.map(({
      key, kind, actionLabel, target
    }) => ({
      key, kind, actionLabel, target
    }))).toEqual([
      {
        key: 'decision:E2', kind: 'escalated-question', actionLabel: 'Answer', target: { subject: 'decision', id: 'E2' }
      },
      {
        key: 'ticket:001', kind: 'draft-ticket', actionLabel: 'Ready', target: { subject: 'ticket', id: '001' }
      },
    ]);
    expect(board.attention[0]?.escalatedFromIncidentId).toBe('I3');
  });

  test('keeps a notice\'s kind, facts, sentence and cause sentence as the forge worded them', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(board.notices).toEqual([{
      kind:          'incident-defaulted',
      facts:         { incidentId: 'I2', move: 'incident-escalate', cause: 'turn-closed' },
      sentence:      'incident I2 took its default, incident-escalate: its delivery turn closed',
      causeSentence: 'its delivery turn closed',
    }]);
    expect(board.warnings).toEqual([]);
  });

  test('keeps today\'s figures with the date they were counted on, and the open decisions in answering order with the escalated ones', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(board.today).toEqual({ calendarDate: await recordedCalendarDateOf('board-at-work'), deliveredTickets: 0, tokens: 0 });
    expect(board.today.calendarDate).toMatch(CALENDAR_DATE_SHAPE);
    expect(board.openDecisionIds).toEqual(['E2']);
    expect(board.escalatedDecisionIds).toEqual(['E2']);
  });

  test('keeps a decision option\'s unmarked label beside its recommendation, and fills what an option leaves out', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(board.decisions[0]?.questions[0]?.options).toEqual([
      {
        letter:           'a',
        label:            'Card first',
        description:      'The card form opens at once.',
        recommended:      true,
        touches:          ['apps/web/checkout.ts'],
        tradeOff:         'One step fewer.',
        acceptanceEffect: null,
      },
      {
        letter: 'b', label: 'Choice first', description: 'The shopper picks a way to pay first.', recommended: false, touches: [], tradeOff: null, acceptanceEffect: null
      },
    ]);
  });

  test('keeps each ticket\'s served facts and the commands it accepts now', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    const draftTicket = board.page.tickets.find((ticket) => ticket.id === '001');
    expect(draftTicket?.facts).toEqual({
      resolvedPriority:                'normal',
      settlesADependency:              false,
      settlesADependencyOnAnotherLine: false,
      isClosed:                        false,
      noAgentHasPickedItUp:            true,
      reviewRound:                     null,
      isRepeatReview:                  false,
    });
    const draftOfferKinds = ['ticket-ready', 'ticket-hold', 'ticket-park', 'ticket-network', 'ticket-priority', 'ticket-track-set'];
    expect(draftTicket?.offers.kinds).toHaveLength(draftOfferKinds.length);
    expect(draftTicket?.offers).toEqual({ kinds: expect.arrayContaining(draftOfferKinds), priorityChoices: ['high', 'low'] });
    expect(draftTicket).toMatchObject({ track: null, trackMerge: null, trackProposal: null });
    expect(draftTicket?.priority).toBeNull();
    expect(board.page.facts.readyTickets).toEqual([{ id: '002', isHeld: false }]);
  });

  test('keeps each job\'s stop holds as the forge words them and what it accepts now', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    const assistant = board.jobs.find((job) => job.role === 'assistant');
    expect(assistant?.stopHolds).toEqual({ stop: `stopped by User (${assistant?.id})`, windDown: `wound down by User (${assistant?.id})` });
    expect(assistant?.offers).toEqual({ stopModes: ['stop', 'wind-down'], takesFresh: false, takesMessage: true });
    expect(assistant?.interruption).toBeNull();
  });

  test('keeps the limits and defaults the forge\'s rules apply', async () => {
    const { limits } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(limits).toMatchObject({
      concurrency:                { lowest: 1, ceiling: 10, defaultLimit: 2 },
      workerModel:                'opus',
      workerEffort:               'medium',
      reworkRoundThresholdLines:  750,
      defaultTicketPriority:      'normal',
      firstRepeatReviewRound:     2,
      reReviewThresholdStepLines: 50,
      minimumBarWidthPercent:     0.6,
    });
    expect(['defaultInstructionsOfRole', 'defaultDocumentsOfRole', 'fixedDocumentsOfRole'].filter((key) => Object.hasOwn(limits, key))).toEqual([]);
  });

  test('keeps the defaults a pipeline means where it says nothing, as the forge serves them', async () => {
    const { limits } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(Object.keys(limits.defaultAgentPairOfRole)).toHaveLength(9);
    expect([limits.defaultAgentPairOfRole.builder, limits.defaultAgentPairOfRole.specAgent, limits.defaultAgentPairOfRole.planAgent]).toEqual([
      { model: 'opus', effort: 'medium' },
      { model: 'sonnet', effort: 'medium' },
      { model: 'opus', effort: 'high' },
    ]);
    expect(limits.defaultApprovals).toEqual({
      tickets: true, merge: false, spec: true, plan: true
    });
    expect(limits.defaultTicketWritingRoute).toBe('one-ticket');
  });

  test('keeps the billing of the board\'s settings beside the applied version of the record', async () => {
    const { pipeline } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    const { appliedVersion } = pipeline.record;
    expect([pipeline.storedBilling, appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.versionNumber : null]).toEqual([{ mode: 'subscription' }, 1]);
    expect(Object.hasOwn(pipeline, 'applied')).toBe(false);
  });

  test('reads the Assistant\'s switch from the board\'s settings as the forge served it: off once switched off, and on once switched on again', async () => {
    expect(boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument())).assistantIsOn).toBe(true);
    const switchedOff = await recordedBoardDocumentOf('assistant-switched-off') as MutableDocument;
    expect(recordAt(switchedOff, ['boardSettings'])['assistantIsOn']).toBe(false);
    expect(boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, switchedOff)).assistantIsOn).toBe(false);
    expect(boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await recordedBoardDocumentOf('assistant-switched-on'))).assistantIsOn).toBe(true);
  });

  test('reads no stored billing while the board\'s settings hold none', async () => {
    const withoutBilling = await boardAtWorkDocument();
    recordAt(withoutBilling, ['boardSettings'])['billing'] = null;
    expect(boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, withoutBilling)).pipeline.storedBilling).toBeNull();
  });

  test('keeps the Apply refusal the forge serves, its code, fields and sentence unchanged', async () => {
    const { setup } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument())).pipeline;
    expect(setup?.applyRefusal).toEqual({
      code:     'setup-question-open',
      fields:   expect.objectContaining({ setupId: 'S2' }),
      sentence: expect.stringMatching(/^Pipeline setup S2/),
    });
    expect(setup?.record.stepStates).toEqual({
      billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started'
    });
  });

  test('keeps the setup at its constitution: the step shown and when, its open question holding Continue, no key to read and what Apply commits', async () => {
    const { setup } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument())).pipeline;
    expect(setup?.record).toMatchObject({
      currentStep: 'constitution', shownStep: 'constitution', leftAt: expect.any(String), agentNotFound: null
    });
    const apply = { committedPaths: [], storageAdapterId: 'files', versionNumber: 2 };
    expect([setup?.continueHold, setup?.billingKey, setup?.apply]).toEqual([{ kind: 'questions-open', count: 1 }, null, apply]);
  });

  test('keeps a step left for an earlier one: the research shown while the setup stands at its constitution', async () => {
    const { setup } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await recordedBoardDocumentOf('setup-step-left'))).pipeline;
    expect([setup?.record.currentStep, setup?.record.shownStep]).toEqual(['constitution', 'research']);
  });

  test('keeps the gate a setup\'s draft adds before any Apply in the gates\' statistics, by its id with its benchmark', async () => {
    const { pipeline } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    const [profileRun] = pipeline.profileRuns;
    expect(pipeline.record?.gateStatistics.gates.find((gate) => gate.gateId === profileRun?.gateId)).toMatchObject({ source: 'benchmark' });
  });

  test('keeps each step line\'s newest run time with its kind, name, phase and ending', async () => {
    const { pipeline } = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    expect(pipeline.stepRunTimes).toEqual([{
      stepKind:        'gate',
      stepName:        'e2e',
      phase:           'build',
      runMilliseconds: expect.any(Number),
      ending:          'passed',
      at:              expect.any(String),
    }]);
  });

  test('reads the board a forge serves while an install change holds its launches', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await recordedBoardDocumentOf('board-install-held')));
    expect(board.hephaestus.state).toBe('held-by-install-change');
  });
});

/** The tracker id of the second board the recording drives past a run, Example Checkout. */
const RECORDED_RUN_TRACKER_ID = 'example-checkout-3b9e';

describe('boardOf, on a board a run drove past a build and a review', () => {
  test('reads each ticket at Approve the code in review, its green current and its branch\'s commits as the run made them', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_RUN_TRACKER_ID, await recordedBoardDocumentOf('board-at-code-approval')));
    const codeApprovals = board.page.tickets.map((ticket) => ticket.codeApproval);
    expect(codeApprovals.map((codeApproval) => codeApproval?.stage)).toEqual(['in-review', 'in-review']);
    for (const codeApproval of codeApprovals) {
      expect(codeApproval?.gates).toEqual({ greenPhase: 'build', greenIsCurrent: true });
      expect(codeApproval?.offers).toContain('code-approve');
      expect(codeApproval?.summary?.commitsBehind).toBe(0);
      expect(codeApproval?.summary?.change?.commits.length).toBeGreaterThan(0);
    }
  });

  test('reads a ticket approved and delivered, and one moved past Approve the code by hand with who, why and the commit it handed on', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_RUN_TRACKER_ID, await recordedBoardDocumentOf('board-approval-moved-past')));
    const [approved, movedPast] = board.page.tickets;
    expect(approved?.status).toBe('delivered');
    expect(movedPast?.codeApproval?.stage).toBe('moved-by-hand');
    expect(movedPast?.codeApproval?.summary?.commitsBehind).toBe(1);
    const branchCommit = movedPast?.codeApproval?.summary?.branchCommit;
    expect(branchCommit).toEqual(expect.any(String));
    expect(movedPast?.movesByHand).toMatchObject([
      {
        move: 'move-past-approval', approval: 'approve-the-code', commit: branchCommit, by: 'USER', reason: 'Example: reviewed outside forge.'
      },
    ]);
  });
});

describe('boardOf, on a board whose hook reads the code and says no', () => {
  test('reads the ticket halted at the hook with the script\'s output as its findings and the move that accepts its red', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_RUN_TRACKER_ID, await recordedBoardDocumentOf('board-hook-said-no')));
    const halted = board.page.tickets.find((ticket) => ticket.hookPoint !== undefined);
    expect(halted?.hookPoint?.hookPoint).toBe('after-the-build');
    const hooks = halted?.hookPoint?.hooks ?? [];
    expect(hooks.map(({ hook }) => hook)).toEqual([expect.objectContaining({ workDoneBy: 'script', codeAccess: 'snapshot' })]);
    expect(hooks.map(({ standing, findings, offers }) => ({ standing, findings, offers }))).toEqual([{
      standing: 'said-no',
      findings: ['Example smoke test: the receipt page did not load.'],
      offers:   expect.arrayContaining(['ticket-hook-red-accept']),
    }]);
  });

  test('reads the red User accepted as a move by hand of the ticket, with the run whose no it let through, and the ticket choosing at Approve the code', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_RUN_TRACKER_ID, await recordedBoardDocumentOf('board-red-accepted')));
    const accepted = board.page.tickets.find((ticket) => ticket.movesByHand.some((move) => move.move === 'accept-red'));
    expect(accepted?.movesByHand).toMatchObject([{
      move: 'accept-red', hookId: 'hook-1', jobId: expect.any(String), by: 'USER', reason: 'Example: the receipt page loads on staging.'
    }]);
    expect(accepted?.codeApproval?.stage).toBe('choosing');
    expect(accepted?.codeApproval?.offers).toContain('code-bring-up');
  });

  test('reads a bring-up at work with the gates it runs again, each waiting while its session works', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_RUN_TRACKER_ID, await recordedBoardDocumentOf('board-bringing-up')));
    const bringingUp = board.page.tickets.find((ticket) => ticket.codeApproval?.stage === 'bringing-up');
    expect(bringingUp?.codeApproval?.bringUpJobId).toEqual(expect.any(String));
    expect(bringingUp?.codeApproval?.bringUpGates).toEqual({ phase: 'build', gates: [{ name: 'unit', standing: 'waiting' }] });
  });
});

describe('boardOf, on a forge\'s agent', () => {
  test('reads a first setup record at its billing step, started with its agent and no billing chosen, and each vendor\'s ways to bill', async () => {
    const document = await recordedBoardDocumentOf('setup-choosing-billing') as MutableDocument;
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, document));
    const vendors = recordAt(document, ['agent'])['vendors'] as BoardAgent['vendors'];
    expect(vendors.some((vendor) => vendor.supported && vendor.billingOptions.length > 0)).toBe(true);
    expect(board.agent).toMatchObject({
      vendors,
      machineProgramPath: null,
      places:             [
        { path: '/Users/example/.bun/bin/bun', found: true },
        { path: '/opt/homebrew/bin/bun', found: false },
        { path: '/usr/local/bin/bun', found: false },
        { path: '/Users/example/.local/bin/bun', found: false },
      ],
      toolsListed: false,
      tools:       [{
        name: 'git', path: expect.any(String), approved: true, usedBy: [{ kind: 'every-job', name: null }]
      }],
    });
    const record = board.pipeline.setup?.record;
    expect(record?.currentStep).toBe('billing');
    expect(record?.billing).toBeNull();
    expect(record?.agent).toEqual({ vendor: vendors[0]?.vendor ?? '', program: { pinned: '/Users/example/.bun/bin/bun' } });
    expect(record?.stepStates).toMatchObject({ billing: 'in-progress', research: 'not-started' });
    expect(record?.tools).toEqual(board.agent.tools);
    expect(record?.agentJobId).toBeNull();
    expect(board.jobs).toEqual([]);
  });

  test('reads the agent chosen, pinned to its program, which runs with its version, beside the second setup that follows it', async () => {
    const document = await boardAtWorkDocument();
    const [vendor] = recordAt(document, ['agent'])['vendors'] as { vendor: string }[];
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, document));
    const choice = { vendor: vendor?.vendor, program: { pinned: '/Users/example/.bun/bin/bun' } };
    expect(board.agent).toMatchObject({ choice, programPath: '/Users/example/.bun/bin/bun', check: { verdict: 'runs', version: expect.any(String) } });
    expect(board.pipeline.setup?.record).toMatchObject({ currentStep: 'constitution', agent: choice, tools: board.agent.tools });
    expect(board.jobs.map((job) => job.notLaunched)).toEqual(board.jobs.map(() => null));
  });

  test('reads a job standing not launched with the forge\'s cause, program and sentence, and the program looked at again that does not run', async () => {
    const board = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await recordedBoardDocumentOf('job-not-launched')));
    const vanishedProgramPath = '/Users/example/.local/bin/example-agent';
    const sentence = `the Claude Code at ${vanishedProgramPath} is not there`;
    expect(board.jobs.flatMap((job) => (job.notLaunched === null ? [] : [{ role: job.role, notLaunched: job.notLaunched }]))).toEqual([
      { role: 'product-owner', notLaunched: { cause: 'not-there', programPath: vanishedProgramPath, sentence } },
    ]);
    const check = { verdict: 'does-not-run', cause: 'not-there', sentence };
    expect(board.agent).toMatchObject({ choice: { program: { pinned: vanishedProgramPath } }, programPath: vanishedProgramPath, check });
  });
});

describe('boardOf, on a document Gaia cannot read', () => {
  test('names every key Gaia reads that is missing, nested keys as paths', async () => {
    const document = await boardAtWorkDocument();
    delete recordAt(document, ['today'])['calendarDate'];
    delete document['openDecisionIds'];
    delete recordAt(document, ['pipelineSetup', 'record'])['currentStep'];
    expect(INGESTION.boardOf(RECORDED_TRACKER_ID, document)).toEqual({
      board:  null,
      reason: { invalidKeys: ['pipelineSetup.record.currentStep', 'today.calendarDate', 'openDecisionIds'] },
    });
  });

  test('names a value outside a value list Gaia maps', async () => {
    const document = await boardAtWorkDocument();
    recordAt(document, ['page', 'tickets', 0])['status'] = 'example-added-status';
    recordAt(document, ['jobs', 0])['state'] = 'example-added-state';
    expect(INGESTION.boardOf(RECORDED_TRACKER_ID, document)).toEqual({ board: null, reason: { invalidKeys: ['page.tickets[0].status', 'jobs[0].state'] } });
  });

  test('names a cause of a job not launched outside the value list, and a program check whose cause is outside it as a whole', async () => {
    const document = structuredClone(await recordedBoardDocumentOf('job-not-launched')) as MutableDocument;
    const notLaunchedJobIndex = (document['jobs'] as MutableDocument[]).findIndex((job) => job['notLaunched'] !== null);
    recordAt(document, ['jobs', notLaunchedJobIndex, 'notLaunched'])['cause'] = 'example-added-cause';
    recordAt(document, ['agent', 'check'])['cause'] = 'example-added-cause';
    expect(INGESTION.boardOf(RECORDED_TRACKER_ID, document)).toEqual({ board: null, reason: { invalidKeys: [`jobs[${notLaunchedJobIndex}].notLaunched.cause`, 'agent.check'] } });
  });

  test('reads no board whose Assistant switch is no boolean', async () => {
    const document = await boardAtWorkDocument();
    recordAt(document, ['boardSettings'])['assistantIsOn'] = 'on';
    expect(INGESTION.boardOf(RECORDED_TRACKER_ID, document).board).toBeNull();
  });

  test('maps nothing of a body that is no object', () => {
    const reading = INGESTION.boardOf(RECORDED_TRACKER_ID, ['example']);
    expect(reading.board).toBeNull();
  });
});

describe('boardOf, on keys Gaia does not read', () => {
  test('passes over a key the forge adds, at the top and inside a part', async () => {
    const recorded = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    const document = await boardAtWorkDocument();
    document['exampleAddedFact'] = { example: true };
    recordAt(document, ['jobs', 0])['exampleAddedFact'] = 1;
    expect(boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, document))).toEqual(recorded);
  });

  test('passes over a key it names but no view reads, whatever it holds', async () => {
    const recorded = boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, await boardAtWorkDocument()));
    const document = await boardAtWorkDocument();
    delete document['confinement'];
    recordAt(document, ['hephaestus'])['restartWarning'] = 'example';
    expect(boardOf(INGESTION.boardOf(RECORDED_TRACKER_ID, document))).toEqual(recorded);
  });
});
