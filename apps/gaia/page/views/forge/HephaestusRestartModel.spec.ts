/**
 * A restart of Hephaestus stands at checking while its command is on its way, at restarting while the Hephaestus that answered it, or none,
 * serves, and ends only once a Hephaestus with a start of its own serves; the dialog's steps follow the phase.
 */
import { describe, expect, test } from 'bun:test';

import type { CommandState }                            from '../../api/CommandSender.ts';
import { type HephaestusStart, HephaestusRestartModel } from './HephaestusRestartModel.ts';

const STARTED_WHEN_ASKED = '2026-11-28T10:00:00.000Z';

const STARTED_AGAIN = '2026-11-28T10:00:09.000Z';

const IDLE: CommandState = { onItsWay: null, failure: null, restartPending: false };

const ON_ITS_WAY: CommandState = { ...IDLE, onItsWay: 'forge-restart' };

function phaseFor(commandState: CommandState, hephaestus: HephaestusStart) {
  return HephaestusRestartModel.phaseOf(STARTED_WHEN_ASKED, commandState, hephaestus);
}

describe('the restart\'s phase', () => {
  test('is checking while the restart command is on its way, whatever the forge reports', () => {
    expect(phaseFor(ON_ITS_WAY, { startedAt: STARTED_AGAIN, serves: true })).toBe('checking');
  });

  test('is restarting while the Hephaestus that answered still serves, or while none serves', () => {
    expect(phaseFor(IDLE, { startedAt: STARTED_WHEN_ASKED, serves: true })).toBe('restarting');
    expect(phaseFor(IDLE, { startedAt: STARTED_AGAIN, serves: false })).toBe('restarting');
    expect(phaseFor(IDLE, { startedAt: null, serves: true })).toBe('restarting');
  });

  test('is serving once a Hephaestus that started after the ask serves', () => {
    expect(phaseFor(IDLE, { startedAt: STARTED_AGAIN, serves: true })).toBe('serving');
  });
});

describe('the dialog\'s content', () => {
  test('names the forge, and marks the step under way current, those before it done and those after it upcoming', () => {
    const restarting = HephaestusRestartModel.contentOf('Example Agency', 'restarting');
    expect(restarting.kicker).toBe('Example Agency');
    expect(restarting.title).toBe('Restarting Hephaestus');
    expect(restarting.steps.map((step) => step.status)).toEqual(['done', 'current', 'upcoming']);
    expect(HephaestusRestartModel.contentOf('Example Agency', 'checking').steps.map((step) => step.status)).toEqual(['current', 'upcoming', 'upcoming']);
  });

  test('runs its bar while the restart is under way, and shows every step done and no bar once Hephaestus serves', () => {
    expect(HephaestusRestartModel.contentOf('Example Agency', 'checking').busyName).toStartWith('Example Agency: ');
    const serving = HephaestusRestartModel.contentOf('Example Agency', 'serving');
    expect(serving.busyName).toBeNull();
    expect(serving.steps.every((step) => step.status === 'done')).toBe(true);
  });
});
