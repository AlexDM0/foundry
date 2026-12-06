/**
 * A gate step's dialog, pure: a gate defined once stands in each step in that step's own order, "Add a gate" offers only what the step does
 * not place, Save sends the step whole and its switch only where it changed, Airlock merge's re-review is left as stored while Review is off,
 * and a gate placed by "New gate" while the dialog is open joins its list.
 */
import { describe, expect, test } from 'bun:test';

import { NO_GATE_STATISTICS, gateStatisticsOfThirtyRunsOf }     from '../../../../testing/GateStatisticsFixture.ts';
import { REVIEW_OFF_DRAFT_DEFINITION, exampleRecordDefinition } from '../../../../testing/PipelineFixture.ts';
import { GateStepDialogModel }                                  from './GateStepDialogModel.ts';

const DEFINITION = exampleRecordDefinition();

const FIGURES = { statistics: NO_GATE_STATISTICS, profileRuns: [], inSetup: false } as const;

/** One gate, typecheck, placed in all three steps, each in its own order. */
const THREE_ORDERS = exampleRecordDefinition({
  buildPhase:  { ...DEFINITION.buildPhase, buildGates: { ...DEFINITION.buildPhase.buildGates, placedGateIds: ['gate-2', 'gate-1', 'gate-3'] } },
  reviewPhase: { ...DEFINITION.reviewPhase, reviewGates: { ...DEFINITION.reviewPhase.reviewGates, placedGateIds: ['gate-3', 'gate-2'] } },
  mergePhase:  { ...DEFINITION.mergePhase, airlockMerge: { ...DEFINITION.mergePhase.airlockMerge, placedGateIds: ['gate-4', 'gate-3', 'gate-2'] } },
});

describe('a gate step\'s gates', () => {
  test('stand in each step in that step\'s own order, the same gate in three', () => {
    const namesOf = (stepKey: 'build-gates' | 'review-gates' | 'airlock-merge') => GateStepDialogModel
      .placedRowsOf(GateStepDialogModel.formOf(THREE_ORDERS, stepKey), THREE_ORDERS, FIGURES).map((row) => row.name);
    expect(namesOf('build-gates')).toEqual(['typecheck', 'lint', 'test']);
    expect(namesOf('review-gates')).toEqual(['test', 'typecheck']);
    expect(namesOf('airlock-merge')).toEqual(['e2e', 'test', 'typecheck']);
  });

  test('carry their typical time here, or "No runs yet"', () => {
    const statistics = gateStatisticsOfThirtyRunsOf(DEFINITION, [{ milliseconds: 9_000, redCount: 6 }]);
    const rows = GateStepDialogModel.placedRowsOf(GateStepDialogModel.formOf(DEFINITION, 'build-gates'), DEFINITION, { ...FIGURES, statistics });
    expect(rows.map((row) => row.timeText)).toEqual(['9 s', 'No runs yet', 'No runs yet']);
  });

  test('"Add a gate" offers the defined gates the step does not place', () => {
    const offered = GateStepDialogModel.offeredGatesOf(GateStepDialogModel.formOf(DEFINITION, 'build-gates'), DEFINITION);
    expect(offered).toEqual([{ gateId: 'gate-4', name: 'e2e', command: 'playwright test' }]);
  });

  test('a moved gate lands at its new place and the others keep their order', () => {
    expect(GateStepDialogModel.movedGateIdsOf(['gate-1', 'gate-2', 'gate-3'], 2, 0)).toEqual(['gate-3', 'gate-1', 'gate-2']);
  });
});

describe('a gate step\'s Save', () => {
  test('sends the step whole, and the switch only where it changed', () => {
    const form = { ...GateStepDialogModel.formOf(DEFINITION, 'build-gates'), failure: 'halts-for-you' as const };
    expect(GateStepDialogModel.editsOf('build-gates', form, DEFINITION)).toEqual([{
      kind:                                'save-gate-step',
      stepKey:                             'build-gates',
      name:                                'Build gates',
      placedGateIds:                       ['gate-1', 'gate-2', 'gate-3'],
      reReviewAfterConflictThresholdLines: null,
      whenAGateFails:                      { kind: 'halts-for-you' },
    }]);
    const switchedOff = GateStepDialogModel.editsOf('review-gates', { ...GateStepDialogModel.formOf(DEFINITION, 'review-gates'), isOn: false }, DEFINITION);
    expect(switchedOff[1]).toEqual({ kind: 'set-step-switch', stepKey: 'review-gates', enabled: false });
  });

  test('sends Airlock merge\'s re-review threshold while Review is on, and keeps the stored one while it is off', () => {
    const merge = { ...GateStepDialogModel.formOf(DEFINITION, 'airlock-merge'), reReviewThresholdLines: 900 };
    expect(GateStepDialogModel.editsOf('airlock-merge', merge, DEFINITION)[0]).toMatchObject({ reReviewAfterConflictThresholdLines: 900 });
    const storedWhileReviewIsOff = REVIEW_OFF_DRAFT_DEFINITION.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines;
    expect(GateStepDialogModel.editsOf('airlock-merge', merge, REVIEW_OFF_DRAFT_DEFINITION)[0]).toMatchObject({ reReviewAfterConflictThresholdLines: storedWhileReviewIsOff });
    expect(GateStepDialogModel.reReviewOffLineOf(REVIEW_OFF_DRAFT_DEFINITION)).toBe('Review is off for this board');
    expect(GateStepDialogModel.reReviewOffLineOf(DEFINITION)).toBeNull();
  });

  test('waits for a name, and a refusal of the forge falls at the part its field names', () => {
    expect(GateStepDialogModel.primaryReasonOf({ ...GateStepDialogModel.formOf(DEFINITION, 'build-gates'), name: ' ' }, null)).toBe('Give it a name');
    expect(GateStepDialogModel.fieldRefusalOf('No such gate.', 'placedGateIds[2]').field).toBe('gates');
    expect(GateStepDialogModel.fieldRefusalOf('At least 1.', 'whenAGateFails').field).toBe('failure');
    expect(GateStepDialogModel.fieldRefusalOf('Refused.', null).field).toBe('step');
  });
});

describe('a gate step\'s dialog while the draft changes', () => {
  test('appends a gate "New gate" placed here, and drops a gate the draft no longer defines', () => {
    const opened = GateStepDialogModel.openingReconciliationOf(DEFINITION, 'build-gates');
    const newGate = {
      gateId:                'gate-5',
      name:                  'audit',
      folder:                null,
      command:               'bun audit',
      fixCommand:            null,
      network:               { kind: 'does-not-reach' },
      writesOutsideWorktree: [],
      definedBy:             [],
      forgeOnly:             false,
    } as const;
    const placedHere = exampleRecordDefinition({
      gates:      [...DEFINITION.gates.filter((gate) => gate.gateId !== 'gate-1'), newGate],
      buildPhase: { ...DEFINITION.buildPhase, buildGates: { ...DEFINITION.buildPhase.buildGates, placedGateIds: ['gate-2', 'gate-3', 'gate-5'] } },
    });
    const reconciled = GateStepDialogModel.reconciliationOf(opened, placedHere, 'build-gates');
    expect(reconciled.form.placedGateIds).toEqual(['gate-2', 'gate-3', 'gate-5']);
    expect(GateStepDialogModel.reconciliationOf(reconciled, placedHere, 'build-gates')).toBe(reconciled);
  });

  test('keeps a gate the person removed from the list out, though the stored step still places it', () => {
    const opened = GateStepDialogModel.openingReconciliationOf(DEFINITION, 'build-gates');
    const removed = { ...opened, form: { ...opened.form, placedGateIds: ['gate-2', 'gate-3'] as const } };
    expect(GateStepDialogModel.reconciliationOf(removed, DEFINITION, 'build-gates')).toBe(removed);
  });
});
