/**
 * A merged-tree gate's kept outcome both ways. What matters: what the writer stores, every optional field included, reads back as the same
 * gate, under its own `formatVersion` key, a refused line's refusal worded as its output and a gate's step run with its gate's id; a missing
 * file is absent; anything else, the earlier format whose step runs named no gate id too, is unreadable, never a throw, since an Airlock
 * settled on a malformed gate could merge a tree no gate judged.
 */
import { writeFileSync } from 'node:fs';
import { join }          from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test,
} from 'bun:test';
import { createScratchDirectory, removeScratchDirectory }                          from '../../testing/ScratchWorkspace.ts';
import type { MergedTreeGate, MergedTreeGateRunEnd }                               from './@types/MergedTreeGate.ts';
import { MERGED_TREE_GATE_OUTCOME_FORMAT_VERSION, MergedTreeGateOutcomeIngestion } from './MergedTreeGateOutcomeIngestion.ts';
import { MergedTreeGateOutcomeProblemWording }                                     from './MergedTreeGateOutcomeProblemWording.ts';
import { createMergedTreeGateOutcomeWriter }                                       from './MergedTreeGateOutcomeWriter.ts';

let scratchDirectory: string | null = null;

let outcomeFilePath = '';

const reading = (): ReturnType<MergedTreeGateOutcomeIngestion['read']> => new MergedTreeGateOutcomeIngestion(outcomeFilePath).read();

const PASSED_GATE: MergedTreeGateRunEnd = {
  outcome: 'passed', step: null, output: '', stamp: null
};

const RED_GATE: MergedTreeGateRunEnd = {
  outcome:      'failed',
  step:         'tests',
  output:       'expected 2, received 3',
  stamp:        { phase: 'merge', phaseHash: 'example-phase-hash' },
  cacheReports: { phase: 'merge', gates: [{ gateName: 'tests', cacheReport: 'partial' }, { gateName: 'lint', cacheReport: null }] },
  stepRuns:     {
    phase: 'merge',
    steps: [
      {
        stepKind: 'prepare', stepName: 'install', runMilliseconds: 300, ending: 'passed'
      },
      {
        stepKind: 'gate', stepName: 'tests', gateId: 'gate-2', runMilliseconds: 1200, ending: 'failed'
      },
    ]
  },
};

const GATE_STEP_RUN = {
  stepKind: 'gate', stepName: 'tests', gateId: 'gate-2', runMilliseconds: 1200, ending: 'failed'
};

const storedWith = (gate: unknown, formatVersion: unknown = MERGED_TREE_GATE_OUTCOME_FORMAT_VERSION): string => JSON.stringify({ formatVersion, gate });

const stepRunsOf = (stepRun: unknown): unknown => ({ ...PASSED_GATE, stepRuns: { phase: 'merge', steps: [stepRun] } });

beforeEach(() => {
  scratchDirectory = createScratchDirectory('merged-tree-gate-outcome');
  outcomeFilePath = join(scratchDirectory, 'outcome.json');
});

afterEach(() => {
  if (scratchDirectory !== null) removeScratchDirectory(scratchDirectory);
  scratchDirectory = null;
});

test('no file is absent', () => {
  expect(reading()).toEqual({ verdict: 'absent' });
});

test.each([['a pass', PASSED_GATE], ['a red gate with every field', RED_GATE]])('what the writer stores for %s reads back the same', (_case, gate) => {
  createMergedTreeGateOutcomeWriter(outcomeFilePath).write(gate);

  expect(reading()).toEqual({ verdict: 'readable', gate });
});

test('a refused line is stored with its refusal worded as the output', () => {
  createMergedTreeGateOutcomeWriter(outcomeFilePath).write({
    outcome: 'sandbox-unavailable', step: 'tests', refusal: { code: 'shell-run-refused', refusal: 'no-shell-grammar', directory: '/example' }, stamp: null
  });

  const refusedGate: MergedTreeGate = {
    outcome: 'sandbox-unavailable', step: 'tests', output: 'this platform has no shell to run a line in', stamp: null
  };
  expect(reading()).toEqual({ verdict: 'readable', gate: refusedGate });
});

test('an outcome of the earlier format, 1, whose gate step runs named no gate id, is refused, not migrated', () => {
  const { gateId: _gateId, ...stepRunOfTheEarlierFormat } = GATE_STEP_RUN;
  writeFileSync(outcomeFilePath, storedWith(stepRunsOf(stepRunOfTheEarlierFormat), 1));

  expect(reading()).toEqual({ verdict: 'unreadable', problem: { code: 'version-differs', field: 'formatVersion', expectedVersion: 2 } });
});

test.each([
  ['not JSON', '{"formatVersion": 2, "gate": ', 'it is not valid JSON'],
  ['no format version', JSON.stringify({ gate: PASSED_GATE }), 'its formatVersion is not 2'],
  ['another format version', storedWith(PASSED_GATE, 3), 'its formatVersion is not 2'],
  ['no gate', storedWith(undefined), '"gate" is not an object'],
  ['an unknown outcome', storedWith({ ...PASSED_GATE, outcome: 'green' }), '"gate.outcome"'],
  ['a step that is no text', storedWith({ ...PASSED_GATE, step: 3 }), '"gate.step"'],
  ['no output', storedWith({ ...PASSED_GATE, output: undefined }), '"gate.output"'],
  ['a stamp with no hash', storedWith({ ...PASSED_GATE, stamp: { phase: 'merge' } }), '"gate.stamp"'],
  ['a cache report of an unknown kind', storedWith({ ...PASSED_GATE, cacheReports: { phase: 'merge', gates: [{ gateName: 'tests', cacheReport: 'warm' }] } }), 'cacheReports'],
  ['step runs with no steps', storedWith({ ...PASSED_GATE, stepRuns: { phase: 'merge' } }), '"gate.stepRuns"'],
  ['a step run with no run time', storedWith({ ...PASSED_GATE, stepRuns: { phase: 'merge', steps: [{ stepKind: 'gate', stepName: 't', ending: 'passed' }] } }), 'stepRuns'],
  ['a gate\'s step run that names no gate id', storedWith(stepRunsOf({ ...GATE_STEP_RUN, gateId: undefined })), '"gate.stepRuns"'],
  ['a gate\'s step run whose gate id is its run name', storedWith(stepRunsOf({ ...GATE_STEP_RUN, gateId: 'tests' })), '"gate.stepRuns"'],
  ['a prepare step\'s run that names a gate id', storedWith(stepRunsOf({ ...GATE_STEP_RUN, stepKind: 'prepare' })), '"gate.stepRuns"'],
])('%s is unreadable, never a throw', (_case, storedText, reason) => {
  writeFileSync(outcomeFilePath, storedText);

  const outcomeReading = reading();

  expect(outcomeReading.verdict).toBe('unreadable');
  expect(outcomeReading.verdict === 'unreadable' ? MergedTreeGateOutcomeProblemWording.sentenceOf(outcomeReading.problem) : '').toContain(reason);
});
