/**
 * User's setup kinds: a misshapen body is refused naming the field; a start takes the agent sent or why none was found; Continue is held by
 * its step's hold and Back is an `open` move; the retired kinds are refused `setup-mode-retired`; and every move that changes the record or
 * its draft messages the agent in the same hold with what changed.
 */
import { describe, expect, test } from 'bun:test';

import type { GateFields }                                        from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { UnreadablePipelineRecordReading }                   from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { MainConstitution }                                  from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { BoardRefusal }                                           from '../../domain/tracker-model/BoardRefusal.ts';
import { PipelineDefinitionUtil }                                 from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ControlCommand }                                    from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                    from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                       from '../../shared/OperationRefusal.ts';
import { boardFixture, type BoardFixture }                        from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT, echoedControlContextWith }       from '../../testing/EchoedControlContext.ts';
import { EXAMPLE_PIPELINE_AGENT }                                 from '../../testing/ExamplePipelineAgent.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS }   from '../../testing/FixtureRecordAllocation.ts';
import { pipelineRecordsChanged }                                 from '../../testing/PipelineRecordsOfPipeline.ts';
import type { RecordedGitStep }                                   from '../../testing/RecordedGit.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                  from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                      from '../tracker/Workspace.ts';
import { ControlService }                                         from './ControlService.ts';

const CHANGED_AT = '2026-11-12T10:00:00+01:00';

/** The file a refusal of an unreadable pipeline names. */
const UNREADABLE_PIPELINE_LOCATION = createFixtureRecordAllocation(boardFixture().board).locationOf({ record: 'pipeline' });

const SNAPSHOT_COMMIT = '1'.repeat(40);

const MOVED_MAIN_TIP = '2'.repeat(40);

const recordedGit = useRecordedGit();

const WORKSPACE = workspacePathsFor('/example-agency/storefront');

/** The echoed context, reading main as holding no board document, so an edit of one has its base. */
const READS_NO_BOARD_DOCUMENT: ControlContext = Object.freeze({ ...ECHOED_CONTROL_CONTEXT, mainBoardDocumentOf: () => ({ verdict: 'absent' as const }) });

function changeOf(fixture: BoardFixture, unreadablePipeline: UnreadablePipelineRecordReading | null = null): BoardTransaction {
  return {
    board:                          fixture.board,
    workspace:                      WORKSPACE,
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(fixture.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function apply(fixture: BoardFixture, command: ControlCommand, context: ControlContext = READS_NO_BOARD_DOCUMENT): unknown {
  return ControlService.apply(command, changeOf(fixture), context).result;
}

function thrownBy(attempt: () => unknown): unknown {
  try {
    attempt();
  } catch (error) {
    return error;
  }
  throw new Error('the command was not refused');
}

function refusalDetailOf(attempt: () => unknown): unknown {
  const thrown = thrownBy(attempt);
  if (thrown instanceof BoardRefusal || thrown instanceof OperationRefusal) return thrown.detail;
  throw thrown;
}

/** A setup `S1` started with its agent and billing, its agent `J1` launched and running, walked to the Pipeline step. */
function boardAtPipeline(): BoardFixture {
  const fixture = boardFixture();
  apply(fixture, {
    kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'subscription' }, replacesUnreadablePipeline: false
  });
  fixture.board.moveJob('J1', 'running', CHANGED_AT);
  for (const step of ['research', 'constitution'] as const) {
    fixture.board.suggestSetupStepReady('S1', step, CHANGED_AT);
    apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step, move: 'continue'
    });
  }
  fixture.records.length = 0;
  return fixture;
}

function messagesOf(fixture: BoardFixture): unknown[] {
  const messaged = fixture.records.filter((record) => record.kind === 'job-messaged' || record.kind === 'job-reopened');
  return messaged.map((record) => ({ jobId: record.jobId, message: JSON.parse(String((record.fields as { text: string }).text)) as unknown }));
}

const MALFORMED_COMMANDS: readonly [string, Record<string, unknown>][] = [
  ['agent', { kind: 'pipeline-setup-start', agent: { vendor: 'example-agent' }, replacesUnreadablePipeline: false }],
  ['agentNotFound', { kind: 'pipeline-setup-start', agentNotFound: { programPath: null }, replacesUnreadablePipeline: false }],
  ['billing', {
    kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'credit' }, replacesUnreadablePipeline: false
  }],
  ['billing', {
    kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'api', maxBudgetUsd: 'ten' }, replacesUnreadablePipeline: false
  }],
  ['replacesUnreadablePipeline', { kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'subscription' } }],
  ['setupId', { kind: 'pipeline-setup-billing', billing: { mode: 'subscription' } }],
  ['step', {
    kind: 'pipeline-setup-step', setupId: 'S1', step: 'design', move: 'continue'
  }],
  ['move', {
    kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'reopen'
  }],
  ['setupId', { kind: 'pipeline-setup-start-over', setupId: 7 }],
  ['questionId', { kind: 'pipeline-setup-answer', setupId: 'S1', answer: { form: 'text', text: 'Yes' } }],
  ['answer', {
    kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: 'a'
  }],
  ['draftRevision', { kind: 'pipeline-apply', setupId: 'S1', resumesBoard: false }],
  ['resumesBoard', {
    kind: 'pipeline-apply', setupId: 'S1', draftRevision: 0, resumesBoard: 'yes'
  }],
  ['setupId', { kind: 'pipeline-apply-cancel' }],
  ['setupId', { kind: 'pipeline-check', setupId: null }],
];

describe('a misshapen body', () => {
  test.each(MALFORMED_COMMANDS)('refuses malformed-setup-command naming %s, with the Board untouched', (field, body) => {
    const fixture = boardAtPipeline();
    const before = structuredClone(fixture.board.pipelineSetup());
    const command = body as unknown as ControlCommand;

    expect(refusalDetailOf(() => apply(fixture, command))).toEqual({ kind: 'malformed-setup-command', commandKind: command.kind, field });
    expect(fixture.records).toEqual([]);
    expect(fixture.board.pipelineSetup()).toEqual(before);
  });
});

describe('the retired kinds', () => {
  test.each<ControlCommand>([
    { kind: 'pipeline-update-start' },
    { kind: 'pipeline-agent-advise' },
    {
      kind: 'pipeline-constitution-edit', setupId: 'S1', revision: 0, markdown: '# Rules\n'
    },
    {
      kind: 'pipeline-draft-edit', setupId: 'S1', draftRevision: 0, edits: [{ target: 'review', value: null }]
    },
    { kind: 'pipeline-draft-undo', setupId: 'S1', editId: 'E1' },
    { kind: 'pipeline-draft-discard', setupId: 'S1' },
  ])('$kind is refused setup-mode-retired, with the Board untouched', (command) => {
    const fixture = boardAtPipeline();
    const before = structuredClone(fixture.board.pipelineSetup());

    expect(refusalDetailOf(() => apply(fixture, command))).toEqual({ kind: 'setup-mode-retired', commandKind: command.kind });
    expect([fixture.records, fixture.board.pipelineSetup()]).toEqual([[], before]);
  });
});

describe('starting a record', () => {
  test('a start with its agent and billing opens S1 with its draft, launches the agent, and a second start refuses setup-in-progress', () => {
    const fixture = boardFixture();

    apply(fixture, {
      kind: 'pipeline-setup-start', billing: { mode: 'api', maxBudgetUsd: 25 }, replacesUnreadablePipeline: true, agent: EXAMPLE_PIPELINE_AGENT
    });

    expect(fixture.board.pipelineSetup()).toMatchObject({
      setupId: 'S1', billing: { mode: 'api', maxBudgetUsd: 25 }, replacesUnreadablePipeline: true, agentJobId: 'J1', currentStep: 'research'
    });
    expect(fixture.board.pipelineDraft()).toMatchObject({ purpose: 'setup' });
    expect(fixture.board.jobs().map((job) => [job.id, job.kind, job.state, job.ticketIds])).toEqual([['J1', 'pipeline-agent', 'launching', []]]);
    expect(refusalDetailOf(() => apply(fixture, {
      kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'subscription' }, replacesUnreadablePipeline: false
    }))).toEqual({ reason: 'setup-in-progress', setupId: 'S1' });
  });

  test('a start with no agent found opens at Billing with the reason the check before the hold gave, and launches none', () => {
    const fixture = boardFixture();
    const agentNotFound = { cause: 'not-there', programPath: '/opt/example/bin/agent' };

    apply(fixture, { kind: 'pipeline-setup-start', agentNotFound, replacesUnreadablePipeline: false });

    expect(fixture.board.pipelineSetup()).toMatchObject({ currentStep: 'billing', agent: null, agentNotFound });
    expect(fixture.board.jobs()).toEqual([]);
  });

  test('Billing takes only a way the context says the record\'s vendor bills, and its Continue launches the agent once the record holds one', () => {
    const fixture = boardFixture();
    const loginOnly = { ...ECHOED_CONTROL_CONTEXT, offeredBillingModesOf: () => ['subscription'] as const };
    apply(fixture, { kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, replacesUnreadablePipeline: false });

    const byApiKey: ControlCommand = { kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'api' } };
    expect(refusalDetailOf(() => apply(fixture, byApiKey, loginOnly))).toMatchObject({ reason: 'billing-not-offered' });
    apply(fixture, { kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'subscription' } });
    apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'billing', move: 'continue'
    });

    expect(fixture.board.jobs().map((job) => [job.id, job.kind, job.state])).toEqual([['J1', 'pipeline-agent', 'launching']]);
    expect([fixture.board.pipelineSetup()?.agentJobId, fixture.board.pipelineSetup()?.currentStep]).toEqual(['J1', 'research']);
  });

  test('Billing by API key is held while the context reads the key as not set, naming its variable, and launches no agent', () => {
    const fixture = boardFixture();
    const keyNotSet: ControlContext = { ...ECHOED_CONTROL_CONTEXT, billingKeyReadingOf: () => ({ keyVariableName: 'EXAMPLE_AGENT_KEY', isSet: false }) };
    apply(fixture, { kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, replacesUnreadablePipeline: false });
    apply(fixture, { kind: 'pipeline-setup-billing', setupId: 'S1', billing: { mode: 'api' } });

    expect(refusalDetailOf(() => apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'billing', move: 'continue'
    }, keyNotSet))).toEqual({
      reason: 'setup-continue-held', setupId: 'S1', step: 'billing', hold: { kind: 'api-key-not-set', keyVariableName: 'EXAMPLE_AGENT_KEY' }
    });
    expect(fixture.board.jobs()).toEqual([]);
  });

  test('a start with an API billing whose key is not set opens at Billing and launches no agent, as Billing\'s Continue would hold', () => {
    const fixture = boardFixture();
    const keyNotSet: ControlContext = { ...ECHOED_CONTROL_CONTEXT, billingKeyReadingOf: () => ({ keyVariableName: 'EXAMPLE_AGENT_KEY', isSet: false }) };

    apply(fixture, {
      kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'api' }, replacesUnreadablePipeline: false
    }, keyNotSet);

    expect(fixture.board.pipelineSetup()).toMatchObject({ currentStep: 'billing', billing: { mode: 'api' }, agentJobId: null });
    expect(fixture.board.jobs()).toEqual([]);
  });
});

describe('the steps', () => {
  test('Continue of a step the agent has not finished is refused with its hold, and with no record of the step left unchanged', () => {
    const fixture = boardAtPipeline();

    expect(refusalDetailOf(() => apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'continue'
    }))).toEqual({
      reason: 'setup-continue-held', setupId: 'S1', step: 'pipeline', hold: { kind: 'agent-proposing' }
    });
    expect(fixture.records).toEqual([]);
  });

  test('an open move shows a step already reached and messages no agent', () => {
    const fixture = boardAtPipeline();

    apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'open'
    });

    expect(fixture.board.pipelineSetup()).toMatchObject({ shownStep: 'research', currentStep: 'pipeline' });
    expect(fixture.records.map((record) => record.kind)).toEqual(['pipeline-setup-step-opened']);
  });
});

describe('the message to the pipeline agent', () => {
  test('User\'s change of the setup\'s draft messages the live agent with its kinds, rows and the constitution\'s text', () => {
    const fixture = boardAtPipeline();

    apply(fixture, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] });
    apply(fixture, { kind: 'pipeline-board-document-write', document: { kind: 'constitution' }, markdown: '# Example Agency\n' });

    expect(messagesOf(fixture)).toEqual([
      {
        jobId:   'J1',
        message: {
          kind: 'setup-draft-changed', setupId: 'S1', draftRevision: 1, editKinds: ['set-review-phase'], rows: [{ kind: 'phase', phase: 'review' }], constitution: null
        },
      },
      {
        jobId:   'J1',
        message: {
          kind:          'setup-draft-changed',
          setupId:       'S1',
          draftRevision: 2,
          editKinds:     ['write-board-document'],
          rows:          [{ kind: 'board-document', document: { kind: 'constitution' } }],
          constitution:  '# Example Agency\n',
        },
      },
    ]);
  });

  test('a `gate` verb during a setup edits the setup\'s draft and messages the live agent as an edit does', () => {
    const fixture = boardAtPipeline();

    apply(fixture, { kind: 'pipeline-gate-add', gate: { name: 'tests', run: 'bun test' } });

    expect(messagesOf(fixture)).toEqual([{
      jobId:   'J1',
      message: {
        kind:          'setup-draft-changed',
        setupId:       'S1',
        draftRevision: 1,
        editKinds:     ['define-gate', 'save-gate-step'],
        rows:          [
          { kind: 'gate', gateId: 'gate-1' },
          { kind: 'step', stepKey: 'build-gates' },
          { kind: 'step', stepKey: 'review-gates' },
          { kind: 'step', stepKey: 'airlock-merge' },
        ],
        constitution: null,
      },
    }]);
  });

  test('an answer and the Continue each message the live agent', () => {
    const fixture = boardAtPipeline();
    fixture.board.askSetupQuestion('S1', {
      step: 'pipeline', subject: null, question: 'Run the tests on merge?', context: '', optionTexts: ['Yes', 'No'], recommendedLetters: ['a'], multiple: false
    }, CHANGED_AT);
    fixture.board.suggestSetupStepReady('S1', 'pipeline', CHANGED_AT);
    fixture.records.length = 0;

    apply(fixture, {
      kind: 'pipeline-setup-answer', setupId: 'S1', questionId: 'Q1', answer: { form: 'letters', choices: ['a'] }
    });
    apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step: 'pipeline', move: 'continue'
    });

    expect(messagesOf(fixture)).toEqual([
      {
        jobId:   'J1',
        message: {
          kind: 'question-answered', setupId: 'S1', questionId: 'Q1', reply: { letters: ['a'] }
        }
      },
      {
        jobId:   'J1',
        message: {
          kind: 'step-continued', setupId: 'S1', step: 'pipeline', currentStep: 'apply'
        }
      },
    ]);
  });

  test('a check messages the live agent with the gates Hephaestus runs', () => {
    const fixture = boardAtPipeline();
    apply(fixture, { kind: 'pipeline-gate-add', gate: { name: 'test', run: 'bun test' }, phases: ['merge'] });
    fixture.records.length = 0;

    apply(fixture, { kind: 'pipeline-check', setupId: 'S1' });

    expect(messagesOf(fixture)).toEqual([{
      jobId:   'J1',
      message: {
        kind: 'check-requested', setupId: 'S1', draftRevision: 1, gateNames: ['test']
      }
    }]);
  });

  test('an agent that ended other than by a stop is not opened again: the record is what a later agent starts from', () => {
    const fixture = boardAtPipeline();
    fixture.board.endJob('J1', { outcome: 'replaced' }, CHANGED_AT);
    fixture.records.length = 0;

    apply(fixture, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] });

    expect(fixture.records.map((record) => record.kind)).toEqual(['pipeline-draft-changed']);
  });
});

describe('a start over', () => {
  test('stops the record\'s live agent in the same hold and removes the record and its draft', () => {
    const fixture = boardAtPipeline();

    apply(fixture, { kind: 'pipeline-setup-start-over', setupId: 'S1' });

    expect([fixture.board.pipelineSetup(), fixture.board.pipelineDraft()]).toEqual([null, null]);
    expect(fixture.board.jobById('J1')).toMatchObject({ state: 'stopping', stopRequest: 'stop' });
  });

  test('removes an unreadable record and stops every pipeline agent, since none has a record left to serve', () => {
    const fixture = boardFixture({
      pipelineSetup: {
        verdict: 'malformed',
        problem: {
          code: 'format-version-not-read', field: 'formatVersion', storedValue: 5, readVersion: 6
        }
      }
    });
    const { job } = fixture.board.launchJob({
      kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], attempt: 1, target: null, parentJobId: null
    }, CHANGED_AT);
    fixture.board.moveJob(job.id, 'running', CHANGED_AT);

    apply(fixture, { kind: 'pipeline-setup-start-over', setupId: 'S4' });

    expect(fixture.board.pipelineSetupWrite()).toEqual({ write: 'removed' });
    expect(fixture.board.jobById(job.id)).toMatchObject({ state: 'stopping', stopRequest: 'stop' });
  });

  test('a start beside a record of format 5 sets the setup up again, as a start over would', () => {
    const fixture = boardFixture({
      pipelineSetup: {
        verdict: 'malformed',
        problem: {
          code: 'format-version-not-read', field: 'formatVersion', storedValue: 5, readVersion: 6
        }
      }
    });

    apply(fixture, {
      kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'subscription' }, replacesUnreadablePipeline: false
    });

    expect(fixture.records.map((record) => record.kind).slice(0, 2)).toEqual(['pipeline-setup-discarded', 'pipeline-setup-opened']);
    expect(fixture.board.pipelineSetup()?.formatVersion).toBe(6);
  });
});

describe('a resume', () => {
  const mainLineRead: RecordedGitStep = {
    gitArguments: ['symbolic-ref', '--quiet', '--short', 'HEAD'],
    answeredAs:   GIT_CALL_SHAPES.CURRENT_BRANCH,
    filledIn:     { [RECORDED_PLACEHOLDERS.BRANCH]: 'main' },
  };

  function mainTipRead(commit: string): RecordedGitStep {
    return {
      gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', 'main^{commit}'],
      answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
      filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: commit },
    };
  }

  /** `S1` at the Pipeline step, its snapshot at `SNAPSHOT_COMMIT`, its agent `J1` closed by a stop. */
  function closedAgentBoard(): BoardFixture {
    const fixture = boardAtPipeline();
    fixture.board.attachSetupAgent('S1', 'J1', SNAPSHOT_COMMIT);
    fixture.board.requestJobStop('J1', 'stop', CHANGED_AT);
    fixture.board.endJob('J1', { outcome: 'closed' }, CHANGED_AT);
    fixture.records.length = 0;
    return fixture;
  }

  testWhenGitIsRecorded('after main moved it takes main\'s tip and the changed paths, sends research to a recheck and opens the agent naming them', async () => {
    const fixture = closedAgentBoard();
    const moveRead: RecordedGitStep[] = [
      mainLineRead,
      mainTipRead(MOVED_MAIN_TIP),
      { gitArguments: ['rev-list', '--count', '--end-of-options', `${SNAPSHOT_COMMIT}..${MOVED_MAIN_TIP}`], answeredAs: GIT_CALL_SHAPES.COMMITS_AHEAD_ONE },
      {
        gitArguments: ['diff', '--name-only', '--no-renames', '-z', SNAPSHOT_COMMIT, MOVED_MAIN_TIP, '--'],
        answeredAs:   GIT_CALL_SHAPES.FILES_CHANGED_UP_TO_A_COMMIT,
        filledIn:     { [RECORDED_PLACEHOLDERS.PATH]: 'package.json' },
      },
    ];

    await recordedGit.playStage(moveRead, async () => apply(fixture, { kind: 'pipeline-setup-resume', setupId: 'S1' }));

    expect(fixture.board.pipelineSetup()).toMatchObject({ snapshotCommit: MOVED_MAIN_TIP, stepStates: { research: 'needs-recheck' } });
    expect(messagesOf(fixture)).toEqual([{
      jobId:   'J1',
      message: {
        kind: 'setup-resumed', setupId: 'S1', mainMovedByCommits: 1, changedPaths: ['package.json']
      }
    }]);
  });

  testWhenGitIsRecorded('with main where the snapshot is, it moves nothing and only opens the agent', async () => {
    const fixture = closedAgentBoard();

    await recordedGit.playStage([mainLineRead, mainTipRead(SNAPSHOT_COMMIT)], async () => apply(fixture, { kind: 'pipeline-setup-resume', setupId: 'S1' }));

    expect(fixture.board.pipelineSetup()?.snapshotCommit).toBe(SNAPSHOT_COMMIT);
    expect(fixture.records.map((record) => record.kind)).toEqual(['job-reopened']);
  });

  test('a setup still at Billing is refused setup-resume-before-billing and starts no agent, which would bill by no choice', () => {
    const fixture = boardFixture();
    apply(fixture, { kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, replacesUnreadablePipeline: false });

    expect(refusalDetailOf(() => apply(fixture, { kind: 'pipeline-setup-resume', setupId: 'S1' }))).toEqual({ reason: 'setup-resume-before-billing', setupId: 'S1' });
    expect([fixture.board.jobs(), fixture.board.pipelineSetup()?.agentJobId]).toEqual([[], null]);
  });
});

describe('Apply', () => {
  const MAIN_CONSTITUTION: MainConstitution = { path: 'forge/constitution.md', markdown: '# Example Agency\n\n- Keep the basket page fast.\n', blob: 'c'.repeat(40) };
  const MAIN_HOLDS_THE_TEXT = echoedControlContextWith({ verdict: 'read', constitution: MAIN_CONSTITUTION });

  function applyIn(fixture: BoardFixture, command: ControlCommand, context = ECHOED_CONTROL_CONTEXT, unreadablePipeline: UnreadablePipelineRecordReading | null = null): unknown {
    return ControlService.apply(command, changeOf(fixture, unreadablePipeline), context).result;
  }

  test('a constitution the setup\'s draft changes waits for its commit, and apply-cancel clears the request', () => {
    const fixture = boardAtPipeline();
    apply(fixture, { kind: 'pipeline-board-document-write', document: { kind: 'constitution' }, markdown: MAIN_CONSTITUTION.markdown });

    expect(applyIn(fixture, {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 1, resumesBoard: false
    })).toMatchObject({ outcome: 'committing' });
    applyIn(fixture, { kind: 'pipeline-apply-cancel', setupId: 'S1' });

    expect(fixture.board.pipelineSetup()?.applyRequest).toBeNull();
    expect(refusalDetailOf(() => applyIn(fixture, { kind: 'pipeline-apply-cancel', setupId: 'S1' }))).toEqual({ reason: 'no-apply-pending', setupId: 'S1' });
  });

  test('a main that holds the draft\'s text already applies at once', () => {
    const fixture = boardAtPipeline();
    apply(fixture, { kind: 'pipeline-board-document-write', document: { kind: 'constitution' }, markdown: MAIN_CONSTITUTION.markdown });

    expect(applyIn(fixture, {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 1, resumesBoard: false
    }, MAIN_HOLDS_THE_TEXT)).toMatchObject({ outcome: 'applied' });
    expect([fixture.board.pipelineSetup(), fixture.board.pipelineDraft(), fixture.board.pipelineVersions().length]).toEqual([null, null, 1]);
  });

  test('an agent hook with no instructions refuses the Apply at its row, as "Update pipeline" does, and nothing is written', () => {
    const fixture = boardAtPipeline();
    apply(fixture, {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check') }]
    });

    expect(refusalDetailOf(() => applyIn(fixture, {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 1, resumesBoard: false
    }, READS_NO_BOARD_DOCUMENT))).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'has-no-instructions', field: 'definition.hookPoints.after-the-build[0]', hookName: 'Architecture check', documentPath: 'forge/agents/hook-1.md'
      },
    });
    expect([fixture.board.pipelineSetup()?.applyRequest, fixture.board.pipelineVersions()]).toEqual([null, []]);
  });

  test('an Apply posted to the API records the API as its version\'s channel', () => {
    const fixture = boardAtPipeline();

    applyIn(fixture, {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 0, resumesBoard: false
    }, { ...ECHOED_CONTROL_CONTEXT, commandChannel: 'api' });

    expect(fixture.board.pipelineVersions()).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline', appliedThrough: 'api' }]);
  });

  test('an unreadable pipeline is replaced only by a setup opened to replace it', () => {
    const older: UnreadablePipelineRecordReading = { verdict: 'older', location: UNREADABLE_PIPELINE_LOCATION };
    const keeping = boardFixture();
    applyIn(keeping, { kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, replacesUnreadablePipeline: false });
    const replacing = boardFixture();
    applyIn(replacing, { kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, replacesUnreadablePipeline: true });
    const command: ControlCommand = {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 0, resumesBoard: false
    };

    expect(refusalDetailOf(() => applyIn(keeping, command, ECHOED_CONTROL_CONTEXT, older))).toMatchObject({ kind: 'older-pipeline' });
    expect(applyIn(replacing, command, ECHOED_CONTROL_CONTEXT, older)).toMatchObject({ outcome: 'applied' });
    expect(pipelineRecordsChanged(replacing.board)).toBe(true);
  });

  test('a main whose constitution git cannot read refuses main-constitution-unreadable, with the Board untouched', () => {
    const fixture = boardAtPipeline();
    const unreadable = echoedControlContextWith({ verdict: 'unreadable', problem: { code: 'git-not-started', gitArguments: ['show'] } });

    expect(refusalDetailOf(() => applyIn(fixture, {
      kind: 'pipeline-apply', setupId: 'S1', draftRevision: 0, resumesBoard: false
    }, unreadable))).toEqual({ kind: 'main-constitution-unreadable', problem: { code: 'git-not-started', gitArguments: ['show'] } });
    expect(fixture.board.pipelineSetup()?.applyRequest).toBeNull();
  });
});

describe('a check', () => {
  test('queues only the gates the setup\'s draft changes or adds against forge\'s default, in draft order, logged with the revision', () => {
    const fixture = boardAtPipeline();
    apply(fixture, { kind: 'pipeline-gate-add', gate: { name: 'test', run: 'bun test' } });
    apply(fixture, { kind: 'pipeline-gate-add', gate: { name: 'lint', run: 'eslint .' }, phases: ['build'] });
    fixture.records.length = 0;

    apply(fixture, { kind: 'pipeline-check', setupId: 'S1' });

    expect(fixture.board.pipelineSetup()?.check).toEqual({
      draftRevision: 2, gateNames: ['test', 'lint'], state: 'queued', result: null, reason: null
    });
    expect(fixture.records.filter((record) => record.kind === 'pipeline-check-requested')).toEqual([{
      at: CHANGED_AT, kind: 'pipeline-check-requested', setupId: 'S1', fields: { revision: 2, gateNames: ['test', 'lint'] }
    }]);
  });

  test('runs each gate and prepare step under its run name, so two gates of one name and a prepare step of that name stay apart', () => {
    const fixture = boardAtPipeline();
    apply(fixture, { kind: 'pipeline-prepare-step-set', step: { name: 'test', run: 'bun install' } });
    apply(fixture, { kind: 'pipeline-gate-add', gate: { name: 'test', run: 'bun test' } });
    const gateFields: GateFields = {
      name: 'test', folder: null, command: 'bun test --only-failures', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
    };
    apply(fixture, { kind: 'pipeline-edit', revision: fixture.board.pipelineDraft()?.revision ?? 0, edits: [{ kind: 'define-gate', gate: gateFields, placeInGateStep: null }] });
    apply(fixture, { kind: 'pipeline-check', setupId: 'S1' });

    const started = fixture.board.startPipelineCheck('S1');

    expect(started?.prepare.map((step) => step.name)).toEqual(['test']);
    expect(started?.gates.map((gate) => [gate.name, gate.run])).toEqual([['test (gate-1)', 'bun test'], ['test (gate-2)', 'bun test --only-failures']]);
    expect(fixture.board.pipelineSetup()?.check?.gateNames).toEqual(['test (gate-1)', 'test (gate-2)']);
  });

  test('a second press while the check waits refuses pipeline-check-running, a draft with no gate no-gate-to-check, another record no-setup-open', () => {
    const fixture = boardAtPipeline();
    expect(refusalDetailOf(() => apply(fixture, { kind: 'pipeline-check', setupId: 'S1' }))).toEqual({ reason: 'no-gate-to-check', setupId: 'S1' });
    expect(refusalDetailOf(() => apply(fixture, { kind: 'pipeline-check', setupId: 'S9' }))).toEqual({ reason: 'no-setup-open', setupId: 'S9' });
    apply(fixture, { kind: 'pipeline-gate-add', gate: { name: 'test', run: 'bun test' } });
    apply(fixture, { kind: 'pipeline-check', setupId: 'S1' });

    expect(refusalDetailOf(() => apply(fixture, { kind: 'pipeline-check', setupId: 'S1' }))).toEqual({ reason: 'pipeline-check-running', setupId: 'S1' });
  });
});
