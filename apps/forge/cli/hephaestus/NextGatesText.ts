/**
 * The gates of the next gate step after a run, as every agent that changes the code is told them in its first and its resuming message:
 * its definition of done, which it runs before it reports, though Hephaestus runs each gate again itself.
 */
import type { PipelineGate } from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { GateStepKey }  from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { NextGateStep } from '../../src/domain/tracker-model/utils/NextGateStepUtil.ts';

/** The placeholder a launch message names the gates by; a launch message without it gets them after its text. */
const NEXT_GATES_PLACEHOLDER = '{{nextGates}}';

/** `claims-each-gate`: the builder, whose report claims each gate it ran with its commit. */
export type GateClaims = 'claims-each-gate' | 'claims-none';

const GATE_STEP_TITLE: Readonly<Record<GateStepKey, string>> = {
  'build-gates':   'Build gates',
  'review-gates':  'Review gates',
  'airlock-merge': 'Airlock merge',
};

const NOTHING_TO_PASS = 'Nothing must pass before you report.';

const EMPTY_CLAIMS = ' Your report\'s `gates` is empty.';

const GATES_NOT_RUN = 'If you cannot run a gate, because it needs the network or a tool that this machine does not have, give its name\n'
  + 'and the reason in your report\'s `gatesNotRun`. Hephaestus still runs it.';

function codeListOf(values: readonly string[]): string {
  return values.map((value) => `\`${value}\``).join(', ');
}

function gateEntryOf(gate: Readonly<PipelineGate>, position: number): string {
  const folder  = gate.in === undefined ? '' : ` (in \`${gate.in}\`)`;
  const domains = gate.network ?? [];
  return [
    `${position}. \`${gate.name}\`: \`${gate.run}\`${folder}`,
    ...(gate.fix === undefined ? [] : [`   Fix: \`${gate.fix}\`. Run it before you fix anything by hand.`]),
    `   Network: ${domains.length === 0 ? 'none' : codeListOf(domains)}.`,
  ].join('\n');
}

function noGateSentenceOf(nextGateStep: Readonly<NextGateStep> | null): string {
  if (nextGateStep === null) return 'No pipeline is applied, so no gate runs on your commits.';
  const title = GATE_STEP_TITLE[nextGateStep.gateStep];
  return nextGateStep.switchedOff ? `${title} is off, so no gate runs next on your commits.` : `${title} places no gate, so no gate runs next on your commits.`;
}

/** A gate only Hephaestus runs is named as Hephaestus's, never as one to run or claim. */
function nextGatesSectionOf(nextGateStep: Readonly<NextGateStep> | null, claims: GateClaims): string {
  const gates = nextGateStep?.gates ?? [];
  const agentGates = gates.filter((gate) => gate.forgeOnly !== true);
  const hephaestusGates = gates.filter((gate) => gate.forgeOnly === true);
  const hephaestusLines = hephaestusGates.length === 0 ? [] : ['', `Hephaestus alone runs ${codeListOf(hephaestusGates.map((gate) => gate.name))}: do not run or claim it.`];
  const emptyClaims = claims === 'claims-each-gate' ? EMPTY_CLAIMS : '';
  if (nextGateStep === null || agentGates.length === 0) {
    const noGate = hephaestusGates.length === 0 || nextGateStep === null ? noGateSentenceOf(nextGateStep) : `No gate of ${GATE_STEP_TITLE[nextGateStep.gateStep]} is yours to run.`;
    return [`${noGate} ${NOTHING_TO_PASS}${emptyClaims}`, ...hephaestusLines].join('\n');
  }
  const claimSentence = claims === 'claims-each-gate' ? ' Claim each gate in your report\'s `gates`, with the commit it passed on.' : '';
  return [
    `${GATE_STEP_TITLE[nextGateStep.gateStep]} runs next on your commits. Its gates are your definition of done: before you report, run each`,
    `gate on your last commit, in this order, and make it pass.${claimSentence} Hephaestus runs each gate again itself, and it accepts no claim`,
    'before it runs that gate.',
    '',
    ...agentGates.map((gate, index) => gateEntryOf(gate, index + 1)),
    ...hephaestusLines,
    '',
    GATES_NOT_RUN,
  ].join('\n');
}

/** A launch message with the placeholder where it does not name it, after its text, so each code agent is told the gates once. */
function instructionsNamingTheGatesOf(instructions: string): string {
  return instructions.includes(NEXT_GATES_PLACEHOLDER) ? instructions : `${instructions.trimEnd()}\n\n## The gates\n\n${NEXT_GATES_PLACEHOLDER}\n`;
}

/** What follows a resuming message: nothing for a job whose agent changes no code or while no pipeline is applied. */
function nextGatesLinesOf(nextGateStep: Readonly<NextGateStep> | null, claims: GateClaims): string {
  return nextGateStep === null ? '' : `\n\n${nextGatesSectionOf(nextGateStep, claims)}`;
}

export const NextGatesText = Object.freeze({
  instructionsNamingTheGatesOf,
  nextGatesLinesOf,
  nextGatesSectionOf,
});
