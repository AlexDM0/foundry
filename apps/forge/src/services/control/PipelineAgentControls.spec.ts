/**
 * The pipeline agent's setup kinds, applied as the Bouncer admitted and stamped them: a misshapen payload, a malformed question, an edit
 * outside the draft's kinds or a bad constitution is refused naming the field. Its constitution and edits land on the setup's draft as the
 * agent's changes. Every refusal leaves the record and the log untouched, since a relayed command shares Hephaestus's hold.
 */
import { describe, expect, test } from 'bun:test';

import { BoardRefusal }                                          from '../../domain/tracker-model/BoardRefusal.ts';
import { CONSTITUTION_LIMIT_CHARACTERS }                         from '../../domain/tracker-model/constants/PipelineSetupVocabulary.ts';
import type { ControlCommand, ControlCommandOf }                 from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                   from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                      from '../../shared/OperationRefusal.ts';
import { boardFixture, type BoardFixture }                       from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                                from '../../testing/EchoedControlContext.ts';
import { EXAMPLE_PIPELINE_AGENT }                                from '../../testing/ExamplePipelineAgent.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS }  from '../../testing/FixtureRecordAllocation.ts';
import { GIT_CALL_SHAPES, type RecordedGitStep, useRecordedGit } from '../../testing/RecordedGit.ts';
import { testWhenGitIsRecorded }                                 from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                 from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                     from '../tracker/Workspace.ts';
import { ControlService }                                        from './ControlService.ts';

const CHANGED_AT = '2026-11-12T10:00:00+01:00';

const SNAPSHOT_COMMIT = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';

const UNPORTABLE_TREE: RecordedGitStep = { gitArguments: ['ls-tree', '-r', '-z', '--full-tree', SNAPSHOT_COMMIT], answeredAs: GIT_CALL_SHAPES.TREE_OF_AN_UNPORTABLE_COMMIT };

const recordedGit = useRecordedGit();

const CONSTITUTION_TEXT = '# Example Agency\r\n\r\n- Keep it small.\r\n';

function changeOf(fixture: BoardFixture, projectDirectory = '/example-agency/storefront'): BoardTransaction {
  return {
    board:                          fixture.board,
    workspace:                      workspacePathsFor(projectDirectory),
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(fixture.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline:             null,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

/** The echoed context, reading main as holding no board document, so a write of one has its base. */
const READS_NO_BOARD_DOCUMENT: ControlContext = Object.freeze({ ...ECHOED_CONTROL_CONTEXT, mainBoardDocumentOf: () => ({ verdict: 'absent' as const }) });

function apply(fixture: BoardFixture, command: ControlCommand): unknown {
  return ControlService.apply(command, changeOf(fixture), READS_NO_BOARD_DOCUMENT).result;
}

/** The record and draft each board stood at when `boardAt` handed it over. */
const HANDED_OVER = new WeakMap<BoardFixture, unknown>();

function standingOf(fixture: BoardFixture): unknown {
  return structuredClone([fixture.board.pipelineSetup(), fixture.board.pipelineDraft()]);
}

/** A relayed refusal is caught inside Hephaestus's hold, which goes on to write: the Board must be as it was. */
function expectUntouched(fixture: BoardFixture): void {
  expect(fixture.records).toEqual([]);
  expect(standingOf(fixture)).toEqual(HANDED_OVER.get(fixture));
}

function refusalDetailOf(attempt: () => unknown): unknown {
  try {
    attempt();
  } catch (error) {
    if (error instanceof BoardRefusal || error instanceof OperationRefusal) return error.detail;
    throw error;
  }
  throw new Error('the command was not refused');
}

/** A board whose open first setup `S1` is at `step`, its agent `J1` launched, its draft as the setup opened it. */
function boardAt(step: 'research' | 'pipeline'): BoardFixture {
  const fixture = boardFixture();
  apply(fixture, {
    kind: 'pipeline-setup-start', billing: { mode: 'subscription' }, replacesUnreadablePipeline: false, agent: EXAMPLE_PIPELINE_AGENT
  });
  const continued = step === 'research' ? [] : ['research', 'constitution'] as const;
  for (const doneStep of continued) {
    fixture.board.suggestSetupStepReady('S1', doneStep, CHANGED_AT);
    apply(fixture, {
      kind: 'pipeline-setup-step', setupId: 'S1', step: doneStep, move: 'continue'
    });
  }
  fixture.records.length = 0;
  HANDED_OVER.set(fixture, standingOf(fixture));
  return fixture;
}

function question(overrides: Partial<ControlCommandOf<'pipeline-question-ask'>> = {}): ControlCommandOf<'pipeline-question-ask'> {
  return {
    kind:        'pipeline-question-ask',
    jobId:       'J1',
    setupId:     'S1',
    step:        'research',
    subject:     null,
    question:    'Is the type check a gate?',
    context:     '',
    options:     ['Yes', 'No'],
    recommended: ['a'],
    multiple:    false,
    ...overrides,
  };
}

function constitution(markdown: string): ControlCommandOf<'pipeline-constitution-draft'> {
  return {
    kind: 'pipeline-constitution-draft', jobId: 'J1', setupId: 'S1', markdown
  };
}

const TEST_GATE = {
  name: 'test', folder: null, command: 'bun test', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
} as const;

function proposal(edits: readonly unknown[]): ControlCommand {
  return {
    kind: 'pipeline-draft-propose', jobId: 'J1', setupId: 'S1', edits
  } as unknown as ControlCommand;
}

describe('a misshapen command', () => {
  test.each([
    ['setupId', { kind: 'pipeline-step-ready', jobId: 'J1', step: 'research' }],
    ['step', {
      kind: 'pipeline-step-ready', jobId: 'J1', setupId: 'S1', step: 'apply'
    }],
    ['label', {
      kind: 'pipeline-finding-record', jobId: 'J1', setupId: 'S1', topic: 'note'
    }],
    ['options[1]', question({ options: ['Yes', 'Other'] })],
    ['edits[0].kind', proposal([{ kind: 'set-phases', phases: {} }])],
    ['edits', proposal([])],
    ['sources', { ...constitution(CONSTITUTION_TEXT), sources: [] }],
  ])('refuses malformed-setup-command naming %s, with the Board untouched', (field, body) => {
    const fixture = boardAt('pipeline');
    const command = body as unknown as ControlCommand;

    expect(refusalDetailOf(() => apply(fixture, command))).toEqual({ kind: 'malformed-setup-command', commandKind: command.kind, field });
    expectUntouched(fixture);
  });
});

describe('a finding', () => {
  test('is recorded as F1 on the setup the Bouncer stamped', () => {
    const fixture = boardAt('research');
    apply(fixture, {
      kind: 'pipeline-finding-record', jobId: 'J1', setupId: 'S1', topic: 'scripts', label: 'Unit tests', value: 'bun test', sourcePaths: ['package.json'], script: null
    });
    expect(fixture.board.pipelineSetup()?.findings).toEqual([{
      findingId: 'F1', topic: 'scripts', label: 'Unit tests', value: 'bun test', sourcePaths: ['package.json'], script: null, needsRecheck: false
    }]);
  });
});

describe('a question', () => {
  test('two to four options with one recommendation is asked as Q1, lettered a, b', () => {
    const fixture = boardAt('research');
    apply(fixture, question());
    expect(fixture.board.pipelineSetup()?.questions[0]).toMatchObject({
      questionId: 'Q1', options: [{ letter: 'a', text: 'Yes' }, { letter: 'b', text: 'No' }], recommended: ['a'], answer: null
    });
  });

  test.each([
    ['one option', question({ options: ['Yes'] }), 'setup-question-option-count'],
    ['five options', question({ options: ['A', 'B', 'C', 'D', 'E'] }), 'setup-question-option-count'],
    ['no recommendation', question({ recommended: [] }), 'setup-question-without-recommendation'],
    ['two recommendations on a single choice', question({ recommended: ['a', 'b'] }), 'several-letters-on-single-select-setup-question'],
    ['a recommendation outside the options', question({ recommended: ['c'] }), 'unknown-setup-option-letters'],
  ])('%s is refused %s, with the Board untouched', (_what, command, reason) => {
    const fixture = boardAt('research');
    expect(refusalDetailOf(() => apply(fixture, command))).toMatchObject({ reason });
    expectUntouched(fixture);
  });

  test('a question taking several answers may recommend several', () => {
    const fixture = boardAt('research');
    apply(fixture, question({ options: ['Lint', 'Test', 'Build'], recommended: ['a', 'b'], multiple: true }));
    expect(fixture.board.pipelineSetup()?.questions[0]?.recommended).toEqual(['a', 'b']);
  });
});

describe('a proposal', () => {
  test('lands on the setup\'s draft as one change by the pipeline agent, naming its kinds and rows, at the next revision', () => {
    const fixture = boardAt('pipeline');
    apply(fixture, proposal([{ kind: 'define-gate', gate: TEST_GATE, placeInGateStep: 'build-gates' }, { kind: 'set-review-phase', enabled: true }]));

    expect(fixture.board.pipelineDraft()).toMatchObject({
      purpose:  'setup',
      revision: 1,
      changes:  [{ changeNumber: 1, by: 'pipeline-agent', editKinds: ['define-gate', 'set-review-phase'] }],
    });
    expect(fixture.board.pipelineDraft()?.definition.gates.map((gate) => gate.name)).toContain('test');
  });

  testWhenGitIsRecorded('the first records what the snapshot\'s tree cannot hold on every OS, read from git\'s index; a later one reads nothing', async () => {
    const fixture = boardAt('pipeline');
    fixture.board.attachSetupAgent('S1', 'J1', SNAPSHOT_COMMIT);

    await recordedGit.playStage([UNPORTABLE_TREE], () => Promise.resolve(apply(fixture, proposal([{ kind: 'set-review-phase', enabled: true }]))));
    await recordedGit.playStage([], () => Promise.resolve(apply(fixture, proposal([{ kind: 'set-review-phase', enabled: false }]))));

    const findings = fixture.board.pipelineSetup()?.findings ?? [];
    expect(findings.map((finding) => [finding.topic, finding.label])).toEqual(expect.arrayContaining([
      ['note', 'reserved-name'], ['note', 'symbolic-link'], ['note', 'case-collision'],
    ]));
    expect(findings.every((finding) => finding.topic === 'note' && finding.sourcePaths.length > 0 && finding.value === null)).toBe(true);
  });

  test('a proposal leaving a draft forge cannot run is refused pipeline-draft-refused, with the record, its draft and the log untouched', () => {
    const fixture = boardAt('pipeline');
    const detail  = refusalDetailOf(() => apply(fixture, proposal([{ kind: 'save-approval-step', stepKey: 'approve-the-code', name: '' }])));
    expect(detail).toMatchObject({ reason: 'pipeline-draft-refused', problem: { code: 'has-no-name' } });
    expectUntouched(fixture);
  });

  test('a proposal stamped with a record that is not the open one is refused no-setup-open', () => {
    const fixture = boardAt('pipeline');
    const stampedElsewhere = { ...proposal([{ kind: 'set-review-phase', enabled: true }]), setupId: 'S9' } as unknown as ControlCommand;
    expect(refusalDetailOf(() => apply(fixture, stampedElsewhere))).toEqual({ reason: 'no-setup-open', setupId: 'S9' });
    expectUntouched(fixture);
  });
});

describe('the constitution', () => {
  test('is written into the setup\'s draft as its constitution board document, byte for byte, line endings kept', () => {
    const fixture = boardAt('pipeline');
    apply(fixture, constitution(CONSTITUTION_TEXT));
    expect(fixture.board.pipelineDraft()?.boardDocumentChanges).toMatchObject([{ document: { kind: 'constitution' }, change: { kind: 'write', markdown: CONSTITUTION_TEXT } }]);
    const constitutionRow = { kind: 'board-document', document: { kind: 'constitution' } };
    expect(fixture.board.pipelineDraft()?.changes).toMatchObject([{ by: 'pipeline-agent', editKinds: ['write-board-document'], rows: [constitutionRow] }]);
  });

  test.each([
    ['an empty text', constitution(' \n'), { reason: 'constitution-empty' }],
    ['an overlong text', constitution('x'.repeat(CONSTITUTION_LIMIT_CHARACTERS + 1)), { reason: 'constitution-too-long' }],
  ])('%s is refused, with the Board untouched', (_what, command, detail) => {
    const fixture = boardAt('pipeline');
    expect(refusalDetailOf(() => apply(fixture, command))).toMatchObject(detail);
    expectUntouched(fixture);
  });
});

describe('a ready step', () => {
  test('is kept as a suggestion once, logged once, and moves no step', () => {
    const fixture = boardAt('research');
    const command: ControlCommand = {
      kind: 'pipeline-step-ready', jobId: 'J1', setupId: 'S1', step: 'research'
    };
    apply(fixture, command);
    apply(fixture, command);
    const setup = fixture.board.pipelineSetup();
    expect(setup?.readyToContinue).toEqual(['research']);
    expect(setup?.currentStep).toBe('research');
    expect(fixture.records.map((record) => record.kind)).toEqual(['pipeline-step-ready-suggested']);
  });

  test('a step that is not the current one is refused setup-step-not-current, with the Board untouched', () => {
    const fixture = boardAt('research');
    expect(refusalDetailOf(() => apply(fixture, {
      kind: 'pipeline-step-ready', jobId: 'J1', setupId: 'S1', step: 'pipeline'
    }))).toEqual({
      reason: 'setup-step-not-current', setupId: 'S1', step: 'pipeline', currentStep: 'research'
    });
    expectUntouched(fixture);
  });
});
