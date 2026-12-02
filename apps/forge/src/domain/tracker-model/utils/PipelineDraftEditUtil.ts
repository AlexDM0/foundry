/**
 * The draft pipeline edited one addressed field at a time: an edit written into a copy of the draft, the field an edit names, and Undo,
 * which writes the base pipeline's value of one field back. Nothing here judges whether the result is a valid pipeline: the stored file's
 * validator does that before an Apply.
 */
import { GATE_PHASES, type GatePhase } from '../@types/GatePhase.ts';
import {
  type AgentStepSettings,
  PIPELINE_AGENT_ROLES,
  type Pipeline,
  type PipelineAgentRole,
  type PipelineApproval
} from '../@types/Pipeline.ts';
import type {
  PipelineDraftEdit,
  PipelineDraftField,
  PipelineStepsDraftEdit,
  PipelineStepsDraftField
} from '../@types/PipelineSetup.ts';

/** The gates and the run order of each phase, which a gate or phase order edit writes. */
type GatesAndPhases = Pick<Pipeline, 'gates' | 'phases'>;

const PIPELINE_APPROVALS: readonly PipelineApproval[] = ['tickets', 'merge', 'spec', 'plan'];

const NAMED_FIELD_PREFIXES = ['gate:', 'prepare:'] as const;

function phaseIsKnown(text: string): text is GatePhase {
  return (GATE_PHASES as readonly string[]).includes(text);
}

function roleIsKnown(text: string): text is PipelineAgentRole {
  return (PIPELINE_AGENT_ROLES as readonly string[]).includes(text);
}

function approvalIsKnown(text: string): text is PipelineApproval {
  return (PIPELINE_APPROVALS as readonly string[]).includes(text);
}

function stepsFieldOf(edit: PipelineStepsDraftEdit): PipelineStepsDraftField {
  switch (edit.target) {
    case 'gate':
      return `gate:${edit.name}`;
    case 'phase-order':
      return `phase-order:${edit.phase}`;
    case 'prepare':
      return `prepare:${edit.name}`;
    case 'prepare-order':
    case 'review':
    case 'constitution':
      return edit.target;
  }
}

function fieldOf(edit: PipelineDraftEdit): PipelineDraftField {
  switch (edit.target) {
    case 'role':
      return `role:${edit.role}`;
    case 'approval':
      return `approval:${edit.approval}`;
    case 'airlock':
    case 'tools':
    case 'ticket-writing':
      return edit.target;
    default:
      return stepsFieldOf(edit);
  }
}

/** A gate or prepare step names a non-blank name, a phase one of its own vocabulary. */
function stepsFieldIsWellFormed(text: string): text is PipelineStepsDraftField {
  if (text === 'prepare-order' || text === 'review' || text === 'constitution') return true;
  const namedPrefix = NAMED_FIELD_PREFIXES.find((prefix) => text.startsWith(prefix));
  if (namedPrefix !== undefined) return text.slice(namedPrefix.length).trim() !== '';
  const [kind, value = ''] = text.split(/:(.*)/su);
  return kind === 'phase-order' && phaseIsKnown(value);
}

/** A phase, role or approval names one of its own vocabulary. */
function fieldIsWellFormed(text: string): text is PipelineDraftField {
  if (stepsFieldIsWellFormed(text) || text === 'airlock' || text === 'tools' || text === 'ticket-writing') return true;
  const [kind, value = ''] = text.split(/:(.*)/su);
  if (kind === 'role') return roleIsKnown(value);
  if (kind === 'approval') return approvalIsKnown(value);
  return false;
}

function replacedOrAppended<Item extends { name: string }>(items: readonly Item[], name: string, replacement: Item): Item[] {
  return items.some((item) => item.name === name)
    ? items.map((item) => (item.name === name ? replacement : item))
    : [...items, replacement];
}

/** The steps the names list first, in that order, then every step the list leaves out, in its own order. */
function orderedByNames<Item extends { name: string }>(items: readonly Item[], names: readonly string[]): Item[] {
  const named = names.flatMap((name) => items.filter((item) => item.name === name));
  return [...named, ...items.filter((item) => !names.includes(item.name))];
}

/** Writes a gate or phase order edit; a removed gate also leaves every phase it ran in, so no phase names a gate that is gone. */
function writeGateOrPhaseEdit(steps: GatesAndPhases, edit: Extract<PipelineStepsDraftEdit, { target: 'gate' | 'phase-order' }>): void {
  if (edit.target === 'phase-order') {
    steps.phases[edit.phase] = [...edit.names];
    return;
  }
  if (edit.value === null) {
    steps.gates = steps.gates.filter((gate) => gate.name !== edit.name);
    for (const phase of GATE_PHASES) steps.phases[phase] = steps.phases[phase].filter((name) => name !== edit.name);
  } else {
    steps.gates = replacedOrAppended(steps.gates, edit.name, structuredClone(edit.value));
  }
}

function writeStepsEdit(steps: Pipeline, edit: PipelineStepsDraftEdit): void {
  switch (edit.target) {
    case 'gate':
    case 'phase-order':
      writeGateOrPhaseEdit(steps, edit);
      return;
    case 'prepare':
      steps.prepare = edit.value === null
        ? steps.prepare.filter((step) => step.name !== edit.name)
        : replacedOrAppended(steps.prepare, edit.name, structuredClone(edit.value));
      return;
    case 'prepare-order':
      steps.prepare = orderedByNames(steps.prepare, edit.names);
      return;
    case 'review':
    case 'constitution':
      if (edit.value === null) Reflect.deleteProperty(steps, edit.target);
      else Object.assign(steps, { [edit.target]: structuredClone(edit.value) });
  }
}

/** The last role removed removes the whole map. */
function writeRoleEdit(holder: Pipeline, role: PipelineAgentRole, value: AgentStepSettings | null): void {
  const agents: Partial<Record<PipelineAgentRole, AgentStepSettings>> = { ...holder.agents };
  if (value === null) Reflect.deleteProperty(agents, role);
  else agents[role] = structuredClone(value);
  if (Object.keys(agents).length === 0) Reflect.deleteProperty(holder, 'agents');
  else holder.agents = agents;
}

/** The draft with one field written. */
function pipelineWithEdit(pipeline: Readonly<Pipeline>, edit: PipelineDraftEdit): Pipeline {
  const draft = structuredClone(pipeline) as Pipeline;
  switch (edit.target) {
    case 'role':
      writeRoleEdit(draft, edit.role, edit.value);
      return draft;
    case 'approval': {
      const approvals = { ...draft.approvals };
      if (edit.value === null) Reflect.deleteProperty(approvals, edit.approval);
      else approvals[edit.approval] = edit.value;
      if (Object.keys(approvals).length === 0) Reflect.deleteProperty(draft, 'approvals');
      else draft.approvals = approvals;
      return draft;
    }
    case 'airlock':
      if (edit.value === null) Reflect.deleteProperty(draft, 'airlock');
      else draft.airlock = structuredClone(edit.value);
      return draft;
    case 'tools':
      if (edit.value === null) Reflect.deleteProperty(draft, 'tools');
      else draft.tools = edit.value.map((tool) => ({ name: tool.name, path: tool.path }));
      return draft;
    case 'ticket-writing':
      if (edit.value === null) Reflect.deleteProperty(draft, 'ticketWriting');
      else draft.ticketWriting = edit.value;
      return draft;
    default:
      writeStepsEdit(draft, edit);
      return draft;
  }
}

/** Back where the base has it: a gate Undo restores into no phase would leave a gate no phase runs. */
function restoreGatePlaces(base: Readonly<GatesAndPhases>, draft: GatesAndPhases, gateName: string): void {
  const runsInNoPhase = GATE_PHASES.every((phase) => !draft.phases[phase].includes(gateName));
  if (!runsInNoPhase) return;
  const restoredGate = draft.gates.find((gate) => gate.name === gateName);
  const baseIndex    = base.gates.findIndex((gate) => gate.name === gateName);
  if (restoredGate !== undefined) {
    draft.gates = draft.gates.filter((gate) => gate !== restoredGate);
    draft.gates.splice(Math.min(baseIndex, draft.gates.length), 0, restoredGate);
  }
  for (const phase of GATE_PHASES) {
    const phaseIndex = base.phases[phase].indexOf(gateName);
    if (phaseIndex !== -1) draft.phases[phase].splice(Math.min(phaseIndex, draft.phases[phase].length), 0, gateName);
  }
}

/** The edit that writes the base's value of a steps field over the draft's; null for a field that is not one. */
function stepsBaseEditOf(base: Readonly<Pipeline>, draft: Readonly<Pipeline>, field: string): PipelineStepsDraftEdit | null {
  if (field === 'prepare-order') {
    const baseNames = base.prepare.map((step) => step.name);
    return { target: 'prepare-order', names: orderedByNames(draft.prepare, baseNames).map((step) => step.name) };
  }
  if (field === 'review') return { target: 'review', value: base.review ?? null };
  if (field === 'constitution') return { target: 'constitution', value: base.constitution ?? null };
  const [kind = '', name = ''] = field.split(/:(.*)/su);
  if (kind === 'gate') return { target: 'gate', name, value: base.gates.find((gate) => gate.name === name) ?? null };
  if (kind === 'prepare') return { target: 'prepare', name, value: base.prepare.find((step) => step.name === name) ?? null };
  if (kind === 'phase-order' && phaseIsKnown(name)) return { target: 'phase-order', phase: name, names: [...base.phases[name]] };
  return null;
}

/** The edit that writes the base's value of `field` over the draft's, which is what Undo does. */
function baseEditOf(base: Readonly<Pipeline>, draft: Readonly<Pipeline>, field: PipelineDraftField): PipelineDraftEdit {
  const stepsEdit = stepsBaseEditOf(base, draft, field);
  if (stepsEdit !== null) return stepsEdit;
  if (field === 'airlock') return { target: 'airlock', value: base.airlock ?? null };
  if (field === 'tools') return { target: 'tools', value: base.tools ?? null };
  if (field === 'ticket-writing') return { target: 'ticket-writing', value: base.ticketWriting ?? null };
  const [kind = '', name = ''] = field.split(/:(.*)/su);
  if (kind === 'role' && roleIsKnown(name)) return { target: 'role', role: name, value: base.agents?.[name] ?? null };
  if (kind === 'approval' && approvalIsKnown(name)) return { target: 'approval', approval: name, value: base.approvals?.[name] ?? null };
  throw new Error(`${field} is not a draft field.`);
}

function pipelineWithBaseValueOf(base: Readonly<Pipeline>, draft: Readonly<Pipeline>, field: PipelineDraftField): Pipeline {
  const edit     = baseEditOf(base, draft, field);
  const restored = pipelineWithEdit(draft, edit);
  if (edit.target === 'gate' && edit.value !== null) restoreGatePlaces(base, restored, edit.name);
  return restored;
}

export const PipelineDraftEditUtil = Object.freeze({
  fieldIsWellFormed,
  fieldOf,
  pipelineWithBaseValueOf,
  pipelineWithEdit,
});
