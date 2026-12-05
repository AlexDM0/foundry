/**
 * The draft's commands on a Board holding applied versions: an edit opens the one draft and counts one change per command, a check stores
 * nothing, an update applies the draft as the next version with the channel it came by, a discard drops it, and a rollback applies an
 * earlier version as the next. Each refusal leaves the record writes as they were.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineVersionRecord }                           from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import { noPipelineRecordWrites }                               from '../../domain/tracker-model/BoardRecords.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                  from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                     from '../../shared/OperationRefusal.ts';
import { boardWithAppliedVersions }                             from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf }              from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { EXAMPLE_PIPELINE_AGENT }                               from '../../testing/ExamplePipelineAgent.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { appliedPipelineShapeOf }                               from '../../testing/PipelineRecordsOfPipeline.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';


/** A setup started with its agent and no billing, at Billing. */
const SETUP_OPENING = {
  agent: EXAMPLE_PIPELINE_AGENT, agentNotFound: null, billing: null, offeredBillingModesOf: () => [], replacesUnreadablePipeline: false
} as const;
const CHANGED_AT = '2026-12-02T10:00:00+01:00';

const API_CONTEXT: ControlContext = Object.freeze({ ...ECHOED_CONTROL_CONTEXT, commandChannel: 'api' });

const SWITCH_REVIEW_ON: ControlCommand = { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] };

function changeOf(board: Board): BoardTransaction {
  return {
    board,
    workspace:                      workspacePathsFor('/example-agency/storefront'),
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline:             null,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function applied(board: Board, command: ControlCommand, context: ControlContext = ECHOED_CONTROL_CONTEXT): unknown {
  return ControlService.apply(command, changeOf(board), context).result;
}

function versionsOneAndTwo(): PipelineVersionRecord[] {
  const first = pipelineVersionFixture();
  const second = pipelineVersionFixture({ versionNumber: 2, identifiersIssued: { hooks: 0, gates: 3, prepareSteps: 1 } });
  second.definition.reviewPhase.enabled = true;
  return [first, second];
}

describe('pipeline-edit', () => {
  test('opens the draft on the applied version, counts the command as one change, and logs it', () => {
    const { board, records } = boardWithAppliedVersions([pipelineVersionFixture()]);

    const edits = [{ kind: 'set-review-phase', enabled: true }, { kind: 'set-code-approver', codeApprover: 'you-approve-the-code' }] as const;
    applied(board, { kind: 'pipeline-edit', revision: 0, edits }, API_CONTEXT);

    const draft = board.pipelineDraft();
    expect(draft).toMatchObject({ purpose: 'edit', baseVersionNumber: 1, revision: 1 });
    expect(draft?.changes).toEqual([{
      changeNumber: 1,
      by:           'user',
      through:      'api',
      editKinds:    ['set-review-phase', 'set-code-approver'],
      rows:         [{ kind: 'phase', phase: 'review' }, { kind: 'phase', phase: 'merge' }],
      at:           CHANGED_AT,
    }]);
    expect(board.pipelineRecordWrites().draft).toMatchObject({ write: 'written', draft: { revision: 1 } });
    expect(records).toEqual([{
      kind:   'pipeline-draft-changed',
      fields: {
        by: 'user', through: 'api', revision: 1, changeCount: 1
      },
      at: CHANGED_AT
    }]);
  });

  test('an edit that leaves the draft equal to its base counts no change', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, SWITCH_REVIEW_ON);

    applied(board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'set-review-phase', enabled: false }] });

    expect(board.pipelineDraft()).toMatchObject({ revision: 2, changes: [] });
    const draft = board.pipelineDraft();
    expect(draft === null ? null : board.pipelineDraftDiffers(draft)).toBe(false);
  });

  test('a stale revision, a definition forge cannot run, an edit beside an open setup and a misshapen edit are refused', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, SWITCH_REVIEW_ON);
    const writesBefore = structuredClone(board.pipelineRecordWrites());

    expect(refusalDetailOf(() => applied(board, SWITCH_REVIEW_ON))).toEqual({ reason: 'pipeline-draft-revision-stale', revision: 0, currentRevision: 1 });
    const unnamed: ControlCommand = { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'save-approval-step', stepKey: 'approve-the-code', name: '' }] };
    expect(refusalDetailOf(() => applied(board, unnamed))).toMatchObject({ reason: 'pipeline-draft-refused', problem: { code: 'has-no-name' } });
    expect(board.pipelineRecordWrites()).toEqual(writesBefore);

    const besideASetup = boardWithAppliedVersions([pipelineVersionFixture()]);
    besideASetup.board.openSetup(SETUP_OPENING, CHANGED_AT);
    applied(besideASetup.board, SWITCH_REVIEW_ON);
    expect(besideASetup.board.pipelineDraft()).toMatchObject({ purpose: 'setup', changes: [{ by: 'user', editKinds: ['set-review-phase'] }] });
    for (const command of [{ kind: 'pipeline-update' }, { kind: 'pipeline-discard' }, { kind: 'pipeline-rollback', versionNumber: 1 }] as const) {
      expect(refusalDetailOf(() => applied(besideASetup.board, command)), command.kind).toEqual({ reason: 'setup-in-progress', setupId: 'S1' });
    }

    let refusal: unknown = null;
    try {
      applied(board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'rename-gate' }] } as unknown as ControlCommand);
    } catch (error) {
      refusal = error;
    }
    expect(refusal instanceof OperationRefusal ? refusal.detail : null).toEqual({ kind: 'malformed-setup-command', commandKind: 'pipeline-edit', field: 'edits[0].kind' });
  });
});

describe('pipeline-edit-check', () => {
  test('hands back the draft the edits would leave, writes and logs nothing', () => {
    const { board, records } = boardWithAppliedVersions([pipelineVersionFixture()]);

    const checked = applied(board, { kind: 'pipeline-edit-check', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] }) as { draft: unknown };

    expect(checked.draft).toMatchObject({ revision: 1, definition: { reviewPhase: { enabled: true } } });
    expect(board.pipelineRecordWrites()).toEqual(noPipelineRecordWrites());
    expect(records).toEqual([]);
  });
});

describe('pipeline-update', () => {
  test('applies the draft as the next version with its channel and removes the draft in the same hold', () => {
    const { board, records } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, SWITCH_REVIEW_ON);

    applied(board, { kind: 'pipeline-update' }, API_CONTEXT);

    expect(board.pipelineRecordWrites().appliedVersion).toMatchObject({
      versionNumber: 2, application: 'update-pipeline', appliedThrough: 'api', appliedBy: 'USER', definition: { reviewPhase: { enabled: true } }
    });
    expect(board.pipelineRecordWrites().draft).toEqual({ write: 'unchanged' });
    expect(board.pipelineDraft()).toBeNull();
    expect(appliedPipelineShapeOf(board)?.review).toBeDefined();
    expect(records.at(-1)).toEqual({
      kind:   'pipeline-version-applied',
      fields: {
        versionNumber: 2, application: 'update-pipeline', through: 'api', changeCount: 1
      },
      at: CHANGED_AT
    });
  });

  test('refuses with no draft, a draft that changes nothing, and a draft made on an earlier version', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }))).toEqual({ reason: 'no-pipeline-draft' });
    applied(board, SWITCH_REVIEW_ON);
    applied(board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'set-review-phase', enabled: false }] });
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }))).toEqual({ reason: 'pipeline-draft-unchanged' });

    const [first, second] = versionsOneAndTwo();
    const draftOnVersionOne = { ...structuredClone(board.pipelineDraft()), revision: 3, definition: structuredClone(second?.definition) } as never;
    const stale = boardWithAppliedVersions([first, second] as PipelineVersionRecord[], {
      pipelineRecords: {
        versionsReading:      { verdict: 'readable', versions: [first, second] as PipelineVersionRecord[] },
        draftReading:         { verdict: 'readable', draft: draftOnVersionOne },
        boardSettingsReading: { verdict: 'absent' },
      },
    });
    const staleRefusal = refusalDetailOf(() => applied(stale.board, { kind: 'pipeline-update' }));
    expect(staleRefusal).toEqual({ reason: 'pipeline-draft-base-stale', baseVersionNumber: 1, appliedVersionNumber: 2 });
  });
});

describe('pipeline-discard', () => {
  test('drops the draft and logs how many changes went with it; with none it is refused', () => {
    const { board, records } = boardWithAppliedVersions([pipelineVersionFixture()]);
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-discard' }))).toEqual({ reason: 'no-pipeline-draft' });
    applied(board, SWITCH_REVIEW_ON);

    applied(board, { kind: 'pipeline-discard' });

    expect(board.pipelineDraft()).toBeNull();
    expect(board.pipelineRecordWrites().draft).toEqual({ write: 'unchanged' });
    expect(records.at(-1)).toEqual({ kind: 'pipeline-draft-dropped', fields: { changeCount: 1 }, at: CHANGED_AT });
  });
});

describe('pipeline-rollback', () => {
  test('applies an earlier version as the next, keeps the counters, drops a draft it was told to and names what it copies', () => {
    const versions = versionsOneAndTwo();
    const { board, records } = boardWithAppliedVersions(versions);
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-ticket-route', route: 'spec-then-plan' }] });

    applied(board, { kind: 'pipeline-rollback', versionNumber: 1, discardsDraft: true });

    expect(board.pipelineRecordWrites().appliedVersion).toMatchObject({
      versionNumber: 3, application: 'rollback', rolledBackTo: 1, appliedThrough: 'command-line', identifiersIssued: { gates: 3 }
    });
    expect(board.pipelineRecordWrites().appliedVersion?.definition).toEqual(versions[0]?.definition);
    expect(board.pipelineDraft()).toBeNull();
    expect(records.at(-1)).toEqual({
      kind:   'pipeline-version-applied',
      fields: {
        versionNumber: 3, application: 'rollback', through: 'command-line', rolledBackTo: 1, changeCount: 1
      },
      at: CHANGED_AT
    });
  });

  test('a draft with changes is not dropped unwarned: the rollback is refused, and a draft with none goes with it', () => {
    const { board } = boardWithAppliedVersions(versionsOneAndTwo());
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: false }] });
    const writesBefore = structuredClone(board.pipelineRecordWrites());

    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-rollback', versionNumber: 1 }))).toEqual({ reason: 'pipeline-draft-open', changeCount: 1 });
    expect(board.pipelineRecordWrites()).toEqual(writesBefore);
    const misshapen = { kind: 'pipeline-rollback', versionNumber: 1, discardsDraft: 'yes' } as unknown as ControlCommand;
    expect(() => applied(board, misshapen)).toThrow(OperationRefusal);

    applied(board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'set-review-phase', enabled: true }] });
    applied(board, { kind: 'pipeline-rollback', versionNumber: 1 });
    expect(board.pipelineRecordWrites().appliedVersion).toMatchObject({ versionNumber: 3, rolledBackTo: 1 });
    expect(board.pipelineDraft()).toBeNull();
  });

  test('a version that does not exist or is the applied one is refused', () => {
    const { board } = boardWithAppliedVersions(versionsOneAndTwo());
    const unknown = refusalDetailOf(() => applied(board, { kind: 'pipeline-rollback', versionNumber: 7 }));
    expect(unknown).toEqual({ reason: 'unknown-pipeline-version', versionNumber: 7, versionNumbers: [1, 2] });
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-rollback', versionNumber: 2 }))).toEqual({ reason: 'rollback-to-the-applied-version', versionNumber: 2 });
  });
});

describe('a setup beside the one draft', () => {
  test('opens only where the draft has no changes, and drops a draft with none in the same hold', () => {
    const withChanges = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(withChanges.board, SWITCH_REVIEW_ON);
    expect(refusalDetailOf(() => withChanges.board.openSetup(SETUP_OPENING, CHANGED_AT))).toEqual({ reason: 'pipeline-draft-open', changeCount: 1 });
    expect(withChanges.board.pipelineSetup()).toBeNull();

    const unchanged = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(unchanged.board, SWITCH_REVIEW_ON);
    applied(unchanged.board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'set-review-phase', enabled: false }] });
    unchanged.board.openSetup(SETUP_OPENING, CHANGED_AT);
    expect(unchanged.board.pipelineSetup()?.setupId).toBe('S1');
    expect(unchanged.board.pipelineDraft()).toMatchObject({ purpose: 'setup', baseVersionNumber: 1, changes: [] });
  });
});

describe('a ticket\'s pipeline version', () => {
  test('a filed ticket keeps the applied version, and one filed before any version keeps null, which reads as the lowest version', () => {
    const versions = versionsOneAndTwo();
    const { board } = boardWithAppliedVersions(versions);
    applied(board, {
      kind: 'ticket-add', title: 'Example checkout page', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: ''
    });
    const [filed] = board.tickets();
    expect(filed?.frontmatter.pipelineVersion).toBe(2);
    expect(board.pipelineVersionOfTicket(filed?.frontmatter.id ?? '')?.versionNumber).toBe(2);

    const { board: withoutVersions } = boardWithAppliedVersions([]);
    applied(withoutVersions, {
      kind: 'ticket-add', title: 'Example cart', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: ''
    });
    expect(withoutVersions.tickets()[0]?.frontmatter.pipelineVersion).toBeNull();
    expect(withoutVersions.pipelineVersionOfTicket(withoutVersions.tickets()[0]?.frontmatter.id ?? '')).toBeNull();
  });
});
