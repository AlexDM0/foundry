/**
 * Where a restart of Hephaestus that User asked for from a forge's bar stands, and what its dialog says: the forge checks the installed code,
 * then a new Hephaestus starts, and the restart is over once one serves with a start of its own.
 */
import type { FleetDocumentCondition, FleetDocumentForge } from '../../@types/FleetDocument.ts';
import type { CommandState }                               from '../../api/CommandSender.ts';
import type { StepperStatus }                              from '../../lib/design-system/DesignSystemInterface.ts';

/** The forge's Hephaestus as a restart watches it: when it started, and whether it serves. */
export interface HephaestusStart {
  readonly startedAt: string | null;
  readonly serves:    boolean;
}

/** `checking` while the forge runs its preflight on the installed code, `restarting` until a new Hephaestus serves, then `serving`. */
export type HephaestusRestartPhase = 'checking' | 'restarting' | 'serving';

export interface HephaestusRestartStep {
  readonly key:    string;
  readonly label:  string;
  readonly detail: string;
  readonly status: StepperStatus;
}

export interface HephaestusRestartContent {
  readonly kicker:      string;
  readonly title:       string;
  readonly description: string;
  readonly busyName:    string | null;
  readonly steps:       readonly HephaestusRestartStep[];
}

const SERVING_CONDITIONS: ReadonlySet<FleetDocumentCondition> = new Set(['live', 'paused', 'held']);

const RESTART_TITLE = 'Restarting Hephaestus';

const STEP_WORDS = [
  { key: 'check', label: 'Check the installed code', detail: 'The forge runs its preflight on the code on disk.' },
  { key: 'start', label: 'Start the new Hephaestus', detail: 'The running Hephaestus hands over, and a new one starts on that code.' },
  { key: 'serve', label: 'Serve again', detail: 'This view reads the new Hephaestus as soon as it answers.' },
] as const;

const DESCRIPTIONS: Readonly<Record<HephaestusRestartPhase, string>> = {
  checking:   'Hephaestus checks the installed code before it hands over.',
  restarting: 'A new Hephaestus is starting on the installed code.',
  serving:    'Hephaestus serves again.',
};

const CURRENT_STEP_INDEX: Readonly<Record<HephaestusRestartPhase, number>> = {
  checking:   0,
  restarting: 1,
  serving:    STEP_WORDS.length,
};

function hephaestusStartOf(forge: FleetDocumentForge): HephaestusStart {
  return { startedAt: forge.hephaestusStartedAt, serves: SERVING_CONDITIONS.has(forge.condition) };
}

/** The restart is over only once a Hephaestus that started after User asked serves; the one that answered the command is the old one. */
function phaseOf(startedAtWhenAsked: string | null, commandState: CommandState, hephaestus: HephaestusStart): HephaestusRestartPhase {
  if (commandState.onItsWay === 'forge-restart') return 'checking';
  const anotherHephaestusServes = hephaestus.serves && hephaestus.startedAt !== null && hephaestus.startedAt !== startedAtWhenAsked;
  return anotherHephaestusServes ? 'serving' : 'restarting';
}

function stepStatusOf(stepIndex: number, currentStepIndex: number): StepperStatus {
  if (stepIndex < currentStepIndex) return 'done';
  return stepIndex === currentStepIndex ? 'current' : 'upcoming';
}

function contentOf(project: string, phase: HephaestusRestartPhase): HephaestusRestartContent {
  const currentStepIndex = CURRENT_STEP_INDEX[phase];
  return {
    kicker:      project,
    title:       RESTART_TITLE,
    description: DESCRIPTIONS[phase],
    busyName:    phase === 'serving' ? null : `${project}: ${DESCRIPTIONS[phase]}`,
    steps:       STEP_WORDS.map((step, i) => ({ ...step, status: stepStatusOf(i, currentStepIndex) })),
  };
}

export const HephaestusRestartModel = {
  hephaestusStartOf,
  phaseOf,
  contentOf,
} as const;
