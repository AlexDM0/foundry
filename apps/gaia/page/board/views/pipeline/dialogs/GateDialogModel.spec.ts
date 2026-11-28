/**
 * The gate dialog's model: the form a stored or new gate starts from, when it can be saved, the definition and phase orders a Save sends,
 * the one `null` edit of Remove, the kicker, the profile box following the newest run of the gate in that phase, and at a proto-track's
 * level the track in the kicker, the board's value with Use the board's, Turn off on this track, and the profile on the track branch.
 */
import { describe, expect, test }                                               from 'bun:test';
import type { BoardGateProfileRunDocument, BoardPipelineDefinitionDocument }    from '../../../../@types/board/BoardPipelineDocuments.ts';
import { exampleGate, examplePipeline }                                         from '../../../testing/PipelineFixture.ts';
import { GateDialogModel, type GateDialogSubject, type GateDialogTrackContext } from './GateDialogModel.ts';

const DRAFT: BoardPipelineDefinitionDocument = examplePipeline({
  prepare: [{ name: 'install', run: 'bun install --frozen-lockfile', runsIn: null }],
  gates:   [
    exampleGate('typecheck', 'bun run typecheck', { writes: ['~/.cache/example'] }),
    exampleGate('browser-tests', 'bun run test:browser', { network: ['registry.example.com'] }),
  ],
  phases: { build: ['typecheck'], review: [], merge: ['typecheck', 'browser-tests'] },
});

const TYPECHECK: GateDialogSubject = { rowKind: 'gate', name: 'typecheck', phase: 'build' };

const NEW_REVIEW_GATE: GateDialogSubject = { rowKind: 'gate', name: null, phase: 'review' };

function profileRun(
  state: BoardGateProfileRunDocument['state'],
  elapsedMilliseconds: number | null,
  cacheReport: BoardGateProfileRunDocument['cacheReport'] = null,
): BoardGateProfileRunDocument {
  return {
    profileRunId: 'P1', entity: null, track: null, gateName: 'typecheck', phase: 'build', state, elapsedMilliseconds, cacheReport,
  };
}

describe('the form', () => {
  test('a stored gate ticks the phases it runs in, and its network is on with its domains', () => {
    expect(GateDialogModel.formOf(TYPECHECK, DRAFT).phases).toEqual({ build: true, review: false, merge: true });
    expect(GateDialogModel.formOf({ rowKind: 'gate', name: 'browser-tests', phase: 'merge' }, DRAFT)).toMatchObject({ networkIsOn: true, networkText: 'registry.example.com', });
  });

  test('a new gate ticks the phase it was opened from', () => {
    expect(GateDialogModel.formOf(NEW_REVIEW_GATE, DRAFT)).toMatchObject({ name: '', run: '', phases: { build: false, review: true, merge: false } });
  });

  test('a gate with no phase ticked, no name or no command cannot be saved; a prepare step needs no phase', () => {
    const form = GateDialogModel.formOf(TYPECHECK, DRAFT);
    expect(GateDialogModel.canSave(TYPECHECK, form)).toBe(true);
    expect(GateDialogModel.canSave(TYPECHECK, { ...form, phases: { build: false, review: false, merge: false } })).toBe(false);
    expect(GateDialogModel.canSave(TYPECHECK, { ...form, run: '  ' })).toBe(false);
    const prepare: GateDialogSubject = { rowKind: 'prepare', name: 'install', phase: 'build' };
    expect(GateDialogModel.canSave(prepare, GateDialogModel.formOf(prepare, DRAFT))).toBe(true);
  });
});

describe('a Save', () => {
  test('sends the definition, keeping what the dialog does not show, and only the phase orders that changed', () => {
    const form = GateDialogModel.formOf(TYPECHECK, DRAFT);
    const edits = GateDialogModel.saveEditsOf(TYPECHECK, { ...form, fix: 'bun run typecheck --fix', phases: { build: true, review: true, merge: false }, }, DRAFT);
    expect(edits).toEqual([
      {
        target: 'gate',
        name:   'typecheck',
        value:  {
          name: 'typecheck', run: 'bun run typecheck', fix: 'bun run typecheck --fix', runsIn: null, network: [], writes: ['~/.cache/example'],
        }
      },
      { target: 'phase-order', phase: 'review', names: ['typecheck'] },
      { target: 'phase-order', phase: 'merge', names: ['browser-tests'] },
    ]);
  });

  test('a network switched off drops the domains', () => {
    const subject: GateDialogSubject = { rowKind: 'gate', name: 'browser-tests', phase: 'merge' };
    const [gateEdit] = GateDialogModel.saveEditsOf(subject, { ...GateDialogModel.formOf(subject, DRAFT), networkIsOn: false }, DRAFT);
    expect(gateEdit).toEqual({
      target: 'gate',
      name:   'browser-tests',
      value:  {
        name: 'browser-tests', run: 'bun run test:browser', fix: null, runsIn: null, network: [], writes: []
      }
    });
  });

  test('a new gate is defined and appended to its phase', () => {
    const form = { ...GateDialogModel.formOf(NEW_REVIEW_GATE, DRAFT), name: 'lint', run: 'bun run lint' };
    expect(GateDialogModel.saveEditsOf(NEW_REVIEW_GATE, form, DRAFT)).toEqual([
      {
        target: 'gate',
        name:   'lint',
        value:  {
          name: 'lint', run: 'bun run lint', fix: null, runsIn: null, network: [], writes: []
        }
      },
      { target: 'phase-order', phase: 'review', names: ['lint'] },
    ]);
  });

  test('a prepare step sends its command; a new one also the prepare order', () => {
    const stored: GateDialogSubject = { rowKind: 'prepare', name: 'install', phase: 'build' };
    expect(GateDialogModel.saveEditsOf(stored, { ...GateDialogModel.formOf(stored, DRAFT), run: 'bun install' }, DRAFT)).toEqual([
      { target: 'prepare', name: 'install', value: { name: 'install', run: 'bun install', runsIn: null } },
    ]);
    const added: GateDialogSubject = { rowKind: 'prepare', name: null, phase: 'build' };
    const form = { ...GateDialogModel.formOf(added, DRAFT), name: 'generate', run: 'bun run generate' };
    expect(GateDialogModel.saveEditsOf(added, form, DRAFT)).toEqual([
      { target: 'prepare', name: 'generate', value: { name: 'generate', run: 'bun run generate', runsIn: null } },
      { target: 'prepare-order', names: ['install', 'generate'] },
    ]);
  });
});

test('Remove is one null edit of the gate, or of the prepare step', () => {
  expect(GateDialogModel.removeEditsOf(TYPECHECK)).toEqual([{ target: 'gate', name: 'typecheck', value: null }]);
  expect(GateDialogModel.removeEditsOf({ rowKind: 'prepare', name: 'install', phase: 'build' })).toEqual([{ target: 'prepare', name: 'install', value: null }]);
  expect(GateDialogModel.removeEditsOf(NEW_REVIEW_GATE)).toEqual([]);
});

describe('the words', () => {
  test('the kicker says the phase, the place among its gates and the mark', () => {
    expect(GateDialogModel.kickerOf({ rowKind: 'gate', name: 'browser-tests', phase: 'merge' }, DRAFT, 'proposed')).toBe('Merge gate 2 · proposed');
    expect(GateDialogModel.kickerOf(TYPECHECK, DRAFT, 'unchanged')).toBe('Build gate 1');
    expect(GateDialogModel.kickerOf(NEW_REVIEW_GATE, DRAFT, 'unchanged')).toBe('New review gate');
    expect(GateDialogModel.titleOf(NEW_REVIEW_GATE)).toBe('Add review gate');
  });

  test('the network line says what the switch allows', () => {
    expect(GateDialogModel.networkHintOf(false)).toBe('Off · no network');
    expect(GateDialogModel.networkHintOf(true)).toBe('On · only the domains below');
  });
});

describe('the profile box', () => {
  test('with no run it offers a first one', () => {
    expect(GateDialogModel.profileBoxViewOf('typecheck', 'build', [], null)).toEqual({ state: 'none', startLabel: 'Profile' });
  });

  test('a queued or running run is profiling; a run of another phase is not this one', () => {
    expect(GateDialogModel.profileBoxViewOf('typecheck', 'build', [profileRun('running', 4000)], null).state).toBe('profiling');
    expect(GateDialogModel.profileBoxViewOf('typecheck', 'build', [profileRun('queued', null)], null).state).toBe('profiling');
    expect(GateDialogModel.profileBoxViewOf('typecheck', 'merge', [profileRun('running', 4000)], null).state).toBe('none');
  });

  test('a result is worded with its seconds, and only a red run shows its output', () => {
    const textOf = (run: BoardGateProfileRunDocument) => {
      const view = GateDialogModel.profileBoxViewOf('typecheck', 'build', [run], null);
      return view.state === 'result' ? [view.tone, view.text, view.showsOutput, view.startLabel] : null;
    };
    expect(textOf(profileRun('passed', 58_000))).toEqual(['passed', 'Passed in 58 s', false, 'Profile again']);
    expect(textOf(profileRun('timed-out', 120_000))).toEqual(['timed-out', 'Last profile: timed out at 120 s', false, 'Profile again']);
    expect(textOf(profileRun('stopped', 3000))).toEqual(['stopped', 'Stopped · no result', false, 'Profile again']);
    expect(textOf(profileRun('red', 9000))).toEqual(['red', 'Red after 9 s', true, 'Profile again']);
  });

  test('a result whose gate reported a cache hit says so beside its seconds', () => {
    const textOf = (run: BoardGateProfileRunDocument) => {
      const view = GateDialogModel.profileBoxViewOf('typecheck', 'build', [run], null);
      return view.state === 'result' ? view.text : null;
    };
    expect([textOf(profileRun('passed', 1000, 'hit')), textOf(profileRun('red', 9000, 'partial')), textOf(profileRun('passed', 58_000, 'miss'))])
      .toEqual(['Passed in 1 s · cached', 'Red after 9 s · partly cached', 'Passed in 58 s']);
  });

  test('a proto-track\'s run of a gate is not shown in the board\'s dialog, nor the board\'s run in the track\'s', () => {
    const boardRun = profileRun('passed', 58_000);
    const trackRun = { ...profileRun('running', 4000), profileRunId: 'P2', track: 'example-track' };

    expect([
      GateDialogModel.profileBoxViewOf('typecheck', 'build', [trackRun], null).state,
      GateDialogModel.profileBoxViewOf('typecheck', 'build', [boardRun], 'example-track').state,
      GateDialogModel.profileBoxViewOf('typecheck', 'build', [trackRun, boardRun], null),
      GateDialogModel.profileBoxViewOf('typecheck', 'build', [boardRun, trackRun], 'example-track'),
    ]).toEqual([
      'none',
      'none',
      expect.objectContaining({ state: 'result', profileRunId: 'P1' }),
      { state: 'profiling', profileRunId: 'P2' },
    ]);
  });
});

describe('the profile log', () => {
  test('each stream line is output, keyed by its line number', () => {
    expect(GateDialogModel.logTailLinesOf([{ lineNumber: 4, text: 'Running 12 tests' }, { lineNumber: 5, text: '12 passed' }])).toEqual([
      { key: '4', text: 'Running 12 tests', kind: 'output' },
      { key: '5', text: '12 passed', kind: 'output' },
    ]);
  });
});

describe('at a proto-track\'s level', () => {
  const trackContext: GateDialogTrackContext = { epicKey: 'example-search', title: 'Example search track', boardGate: exampleGate('typecheck', 'bun run typecheck') };

  test('the kicker names the track, and the board\'s value shows beside the track\'s', () => {
    expect(GateDialogModel.trackKickerOf(GateDialogModel.kickerOf(TYPECHECK, DRAFT, 'unchanged'), trackContext)).toBe('Example search track · Build gate 1');
    expect(GateDialogModel.boardValueTextOf(trackContext)).toBe('The board\'s: bun run typecheck');
    expect(GateDialogModel.boardValueTextOf({ ...trackContext, boardGate: null })).toBe('Only on this track: the board has no gate of this name.');
  });

  test('Use the board\'s sends the board\'s gate; a gate the board lacks has nothing to take', () => {
    expect(GateDialogModel.boardValueEditsOf(trackContext)).toEqual([{ target: 'gate', name: 'typecheck', value: exampleGate('typecheck', 'bun run typecheck') }]);
    expect(GateDialogModel.boardValueEditsOf({ ...trackContext, boardGate: null })).toEqual([]);
  });

  test('Turn off on this track leaves the gate out of the dialog\'s phase only', () => {
    expect(GateDialogModel.turnOffEditsOf({ rowKind: 'gate', name: 'typecheck', phase: 'merge' }, DRAFT))
      .toEqual([{ target: 'phase-order', phase: 'merge', names: ['browser-tests'] }]);
    expect(GateDialogModel.turnOffEditsOf({ rowKind: 'gate', name: 'typecheck', phase: 'review' }, DRAFT)).toEqual([]);
  });

  test('a track\'s gate is profiled on the track branch', () => {
    expect(GateDialogModel.profileLeadOf('merge', trackContext)).toBe('Runs the command once in the merge phase, on the track branch.');
    expect(GateDialogModel.profileLeadOf('merge')).toBe('Runs the command once in the merge phase, on main.');
  });
});
