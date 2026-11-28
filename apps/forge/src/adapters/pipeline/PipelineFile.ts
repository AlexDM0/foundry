/**
 * `pipeline.json` beside the progress file, in its one format: a file that cannot be mapped whole is `malformed` and one of an earlier
 * version `older`, never a throw. A setup record's draft is read the same way but for the entities' set check, so it may hold refusals User
 * has not resolved yet.
 */
import { posix, win32 } from 'node:path';

import type { GatePhase }   from '../../domain/tracker-model/@types/GatePhase.ts';
import {
  type AgentStepSettings,
  type ConditionalReReview,
  type DocumentReadingRule,
  type EntityAgentRole,
  type EntityKey,
  type InstructionEntry,
  PIPELINE_FORMAT_VERSION,
  type Pipeline,
  type PipelineAgent,
  type PipelineAgentRole,
  type PipelineAirlock,
  type PipelineApproval,
  type PipelineBilling,
  type PipelineConstitution,
  type PipelineEntity,
  type PipelineEntityKind,
  type PipelineGate,
  type PipelinePhaseOrders,
  type PipelineReview,
  type PipelineStep,
  type PipelineTool,
  type PipelineTrackGates,
  TICKET_WRITING_ROUTES,
  type TicketWritingRoute
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }                           from '../../domain/tracker-model/@types/PipelineProblem.ts';
import { TICKET_DOCUMENT_KINDS, type TicketDocumentKind } from '../../domain/tracker-model/@types/TicketDocument.ts';
import {
  DEFAULT_DOCUMENTS_OF_ROLE,
  type DocumentReadingRole,
  FIXED_DOCUMENTS_OF_ROLE,
  RE_REVIEW_THRESHOLD_STEP_LINES
} from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { EntityValidationUtil } from '../../domain/tracker-model/utils/EntityValidationUtil.ts';
import { EpicUtil }             from '../../domain/tracker-model/utils/EpicUtil.ts';
import { VocabularyUtil }       from '../../domain/tracker-model/utils/VocabularyUtil.ts';
import { JsonRecordUtil }       from '../../lib/json-record/JsonRecordUtil.ts';
import { JsonTextUtil }         from '../../shared/utils/JsonTextUtil.ts';
import { PathNestingUtil }      from '../../shared/utils/PathNestingUtil.ts';
import { storedFileTextOf }     from '../StoredFileText.ts';
import { StoredValueUtil }      from '../utils/StoredValueUtil.ts';

/** Entities that are sound as stored but that this tracker cannot hold, which a refusal names instead of a repair. */
export type UnsupportedEntities = { kind: 'entities-in-a-folder'; projectPrefix: string };

export type PipelineReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; pipeline: Pipeline }
  | { verdict: 'older' }
  | { verdict: 'malformed'; problem: PipelineProblem; unsupportedEntities?: UnsupportedEntities };

/** A stored file the board cannot use, which nothing writes over. */
export type UnreadablePipelineReading = Extract<PipelineReading, { verdict: 'older' | 'malformed' }>;

const PIPELINE_KEYS = [
  'version',
  'prepare',
  'gates',
  'phases',
  'review',
  'airlock',
  'constitution',
  'agents',
  'approvals',
  'billing',
  'reach',
  'entities',
  'assistant',
  'agent',
  'tools',
  'ticketWriting',
  'tracks'
] as const satisfies readonly (keyof Pipeline)[];
const TRACK_GATES_KEYS = ['gates', 'phases'] as const satisfies readonly (keyof PipelineTrackGates)[];
const REQUIRED_KEYS = ['version', 'prepare', 'gates', 'phases'] as const;
/** Each entity holds its own steps, gates, constitution and reach, so beside `entities` the forge's own stay empty. */
const KEYS_EMPTY_BESIDE_ENTITIES = ['prepare', 'gates', 'constitution', 'reach'] as const satisfies readonly (keyof Pipeline)[];
const ENTITY_KEYS = [
  'kind',
  'home',
  'summary',
  'constitution',
  'prepare',
  'gates',
  'phases',
  'review',
  'agents',
  'whitelist',
  'reach',
  'dependsOn',
  'concurrency'
] as const satisfies readonly (keyof PipelineEntity)[];
const REQUIRED_ENTITY_KEYS = ['kind', 'home', 'prepare', 'gates', 'phases'] as const satisfies readonly (keyof PipelineEntity)[];
const ENTITY_KINDS         = ['app', 'package', 'root'] as const satisfies readonly PipelineEntityKind[];
const REPOSITORY_ROOT_HOME = '/';
const ENTITY_AGENT_ROLES   = ['builder', 'reviewer', 'reReviewer', 'conflictReReviewer'] as const satisfies readonly EntityAgentRole[];
const BILLING_KEYS         = ['mode', 'maxBudgetUsd'] as const;
const AGENT_KEYS           = ['vendor', 'program'] as const;
const AGENT_PROGRAM_CHOICES = ['follows', 'pinned'] as const;
const TOOL_KEYS            = ['name', 'path'] as const;
const APPROVALS            = ['tickets', 'merge', 'spec', 'plan'] as const satisfies readonly PipelineApproval[];
const STEP_KEYS            = ['name', 'run', 'in'] as const satisfies readonly (keyof PipelineStep)[];
const GATE_KEYS            = ['name', 'run', 'fix', 'in', 'definedBy', 'network', 'writes', 'forgeOnly'] as const satisfies readonly (keyof PipelineGate)[];
const PHASE_KEYS           = ['build', 'review', 'merge'] as const satisfies readonly GatePhase[];
const REVIEW_KEYS          = ['name', 'reReview'] as const;
const AIRLOCK_KEYS         = ['reReview'] as const;
const RE_REVIEW_KEYS       = ['thresholdLines'] as const;
const CONSTITUTION_KEYS    = ['path'] as const;
const AGENT_SETTING_KEYS   = ['model', 'effort', 'instructions'] as const;
const DOCUMENT_READING_AGENT_SETTING_KEYS = [...AGENT_SETTING_KEYS, 'documents'] as const;
const DOCUMENT_READING_RULES = ['always', 'if-person-approved', 'never'] as const satisfies readonly DocumentReadingRule[];
const INSTRUCTION_KINDS    = ['constitution', 'default-brief', 'file'] as const satisfies readonly InstructionEntry['kind'][];
const INSTRUCTION_KEYS_OF_KIND = {
  'constitution':  ['kind'],
  'default-brief': ['kind', 'role'],
  'file':          ['kind', 'path'],
} as const satisfies Record<InstructionEntry['kind'], readonly string[]>;
const AGENT_ROLES = [
  'productOwner',
  'specAgent',
  'planAgent',
  'builder',
  'reviewer',
  'reReviewer',
  'conflictReReviewer',
  'pipelineAgent',
  'assistant'
] as const satisfies readonly PipelineAgentRole[];

type Mapped<Value> = { value: Value } | { problem: PipelineProblem };

function problemOf(problem: PipelineProblem): { problem: PipelineProblem } {
  return { problem };
}

/** `path` is the record's path, absent at the top level. */
function unknownKeyProblemOf(record: Record<string, unknown>, knownKeys: readonly string[], path?: string): PipelineProblem | null {
  const unknownKey = Object.keys(record).find((key) => !knownKeys.includes(key));
  if (unknownKey === undefined) return null;
  return {
    code: 'unknown-pipeline-key', ...(path === undefined ? {} : { field: path }), key: unknownKey, knownKeys
  };
}

function textIsPresent(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function textListOf(value: unknown, path: string): Mapped<string[] | undefined> {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value) || !value.every(textIsPresent)) return problemOf({ code: 'not-a-list-of-non-blank-texts', field: path });
  return { value: [...value] };
}

function optionalTextOf(value: unknown, path: string): Mapped<string | undefined> {
  if (value === undefined) return { value: undefined };
  return textIsPresent(value) ? { value } : problemOf({ code: 'present-and-not-a-non-blank-text', field: path });
}

function closedRecordOf(value: unknown, path: string, knownKeys: readonly string[]): Mapped<Record<string, unknown>> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const unknownKeyProblem = unknownKeyProblemOf(value, knownKeys, path);
  return unknownKeyProblem === null ? { value } : problemOf(unknownKeyProblem);
}

function namedRecordOf(value: unknown, path: string, knownKeys: readonly string[]): Mapped<Record<string, unknown>> {
  const record = closedRecordOf(value, path, knownKeys);
  if ('problem' in record) return record;
  if (!textIsPresent(record.value['name'])) return problemOf({ code: 'has-no-name', field: path });
  return record;
}

/** Relative to the repository root on every host: no root, drive, `~/` or `..` segment. */
function pathInsideRepositoryOf(value: unknown, path: string): Mapped<string> {
  if (!textIsPresent(value)) return problemOf({ code: 'not-a-non-blank-text', field: path });
  if (PathNestingUtil.wirePathIsWellFormed(value) || !PathNestingUtil.relativeWirePathStaysInside(value)) {
    return problemOf({ code: 'not-a-path-inside-the-repository', field: path });
  }
  return { value };
}

/** Relative to the project's folder, or to the repository's root when it leads with `/`: no drive, backslash or `..` segment. */
function optionalFolderInRepositoryOf(value: unknown, path: string): Mapped<string | undefined> {
  const folder = optionalTextOf(value, path);
  if ('problem' in folder || folder.value === undefined) return folder;
  return PathNestingUtil.projectWirePathStaysInside(folder.value) ? folder : problemOf({ code: 'not-a-folder-inside-the-repository', field: path });
}

/** Each a repository path leading with `/`, named once. */
function repositoryPathsOf(value: unknown, path: string): Mapped<string[] | undefined> {
  const paths = textListOf(value, path);
  if ('problem' in paths || paths.value === undefined) return paths;
  const repositoryPaths = paths.value;
  const outsideRepository = repositoryPaths.find((repositoryPath) => !PathNestingUtil.repositoryWirePathStaysInside(repositoryPath));
  if (outsideRepository !== undefined) return problemOf({ code: 'not-a-repository-path', field: path, path: outsideRepository });
  const repeated = repositoryPaths.find((repositoryPath, index) => repositoryPaths.indexOf(repositoryPath) !== index);
  return repeated === undefined ? paths : problemOf({ code: 'names-twice', field: path, name: repeated });
}

function stepOf(value: unknown, path: string): Mapped<PipelineStep> {
  const record = namedRecordOf(value, path, STEP_KEYS);
  if ('problem' in record) return record;
  const { name, run } = record.value;
  if (!textIsPresent(run)) return problemOf({ code: 'has-no-run-line', field: path });
  const folder = optionalFolderInRepositoryOf(record.value['in'], `${path}.in`);
  if ('problem' in folder) return folder;
  return { value: { name: String(name), run, ...(folder.value === undefined ? {} : { in: folder.value }) } };
}

function gateOf(value: unknown, path: string): Mapped<PipelineGate> {
  const record = namedRecordOf(value, path, GATE_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const { name, run, forgeOnly } = fields;
  if (!textIsPresent(run)) return problemOf({ code: 'has-no-run-line', field: path });
  if (forgeOnly !== undefined && forgeOnly !== true) return problemOf({ code: 'present-and-not-true', field: `${path}.forgeOnly` });
  const gate: PipelineGate = { name: String(name), run };
  const fix = optionalTextOf(fields['fix'], `${path}.fix`);
  if ('problem' in fix) return fix;
  if (fix.value !== undefined) gate.fix = fix.value;
  const folder = optionalFolderInRepositoryOf(fields['in'], `${path}.in`);
  if ('problem' in folder) return folder;
  if (folder.value !== undefined) gate.in = folder.value;
  for (const key of ['definedBy', 'network', 'writes'] as const) {
    const texts = textListOf(fields[key], `${path}.${key}`);
    if ('problem' in texts) return texts;
    if (texts.value !== undefined) gate[key] = texts.value;
  }
  // A relative folder would resolve against wherever Hephaestus runs.
  if (gate.writes !== undefined && !gate.writes.every(PathNestingUtil.wirePathIsWellFormed)) return problemOf({ code: 'holds-a-relative-folder', field: `${path}.writes` });
  if (forgeOnly === true) gate.forgeOnly = true;
  return { value: gate };
}

function listOf<Item>(value: unknown, path: string, itemOf: (item: unknown, itemPath: string) => Mapped<Item>): Mapped<Item[]> {
  if (!Array.isArray(value)) return problemOf({ code: 'not-a-list', field: path });
  const items: Item[] = [];
  for (const [index, item] of value.entries()) {
    const mapped = itemOf(item, `${path}[${index}]`);
    if ('problem' in mapped) return mapped;
    items.push(mapped.value);
  }
  return { value: items };
}

function namedListOf<Item extends { name: string }>(
  value: unknown,
  path: string,
  itemOf: (item: unknown, itemPath: string) => Mapped<Item>,
): Mapped<Item[]> {
  const items = listOf(value, path, itemOf);
  if ('problem' in items) return items;
  const names    = items.value.map((item) => item.name);
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  return repeated === undefined ? items : problemOf({ code: 'names-twice', field: path, name: repeated });
}

function phasesOf(value: unknown, gates: readonly PipelineGate[], keyPrefix: string): Mapped<PipelinePhaseOrders> {
  const record = closedRecordOf(value, `${keyPrefix}phases`, PHASE_KEYS);
  if ('problem' in record) return record;
  const gateNames = gates.map((gate) => gate.name);
  const phases: PipelinePhaseOrders = { build: [], review: [], merge: [] };
  for (const phase of PHASE_KEYS) {
    const names = record.value[phase];
    const phasePath = `${keyPrefix}phases.${phase}`;
    if (names === undefined) return problemOf({ code: 'missing', field: phasePath });
    if (!Array.isArray(names) || !names.every(textIsPresent)) return problemOf({ code: 'not-a-list-of-gate-names', field: phasePath });
    const unknownName = names.find((name) => !gateNames.includes(name));
    if (unknownName !== undefined) return problemOf({ code: 'names-no-gate', field: phasePath, name: unknownName });
    const repeated = names.find((name, index) => names.indexOf(name) !== index);
    if (repeated !== undefined) return problemOf({ code: 'names-twice', field: phasePath, name: repeated });
    phases[phase] = [...names];
  }
  const gateInNoPhase = gateNames.find((name) => PHASE_KEYS.every((phase) => !phases[phase].includes(name)));
  if (gateInNoPhase === undefined) return { value: phases };
  return problemOf({ code: 'gate-runs-in-no-phase', field: `${keyPrefix}gates`, gateName: gateInNoPhase });
}

function reReviewOf(value: unknown, path: string): Mapped<ConditionalReReview | undefined> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, path, RE_REVIEW_KEYS);
  if ('problem' in record) return record;
  const { thresholdLines } = record.value;
  if (typeof thresholdLines !== 'number' || !Number.isInteger(thresholdLines) || thresholdLines < RE_REVIEW_THRESHOLD_STEP_LINES) {
    return problemOf({ code: 'not-a-whole-number-of-at-least', field: `${path}.thresholdLines`, lowest: RE_REVIEW_THRESHOLD_STEP_LINES });
  }
  return { value: { thresholdLines } };
}

function reviewOf(value: unknown, path: string): Mapped<PipelineReview | undefined> {
  if (value === undefined) return { value: undefined };
  const record = namedRecordOf(value, path, REVIEW_KEYS);
  if ('problem' in record) return record;
  const reReview = reReviewOf(record.value['reReview'], `${path}.reReview`);
  if ('problem' in reReview) return reReview;
  return { value: { name: String(record.value['name']), ...(reReview.value === undefined ? {} : { reReview: reReview.value }) } };
}

function airlockOf(value: unknown): Mapped<PipelineAirlock | undefined> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, 'airlock', AIRLOCK_KEYS);
  if ('problem' in record) return record;
  const reReview = reReviewOf(record.value['reReview'], 'airlock.reReview');
  if ('problem' in reReview) return reReview;
  return { value: reReview.value === undefined ? {} : { reReview: reReview.value } };
}

function constitutionOf(value: unknown, path: string): Mapped<PipelineConstitution | undefined> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, path, CONSTITUTION_KEYS);
  if ('problem' in record) return record;
  const constitutionPath = pathInsideRepositoryOf(record.value['path'], `${path}.path`);
  return 'problem' in constitutionPath ? constitutionPath : { value: { path: constitutionPath.value } };
}

function roleIsKnown(value: unknown): value is PipelineAgentRole {
  return (AGENT_ROLES as readonly unknown[]).includes(value);
}

function instructionKindIsKnown(value: unknown): value is InstructionEntry['kind'] {
  return (INSTRUCTION_KINDS as readonly unknown[]).includes(value);
}

function instructionEntryOf(value: unknown, path: string): Mapped<InstructionEntry> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const entryKind = value['kind'];
  if (!instructionKindIsKnown(entryKind)) return problemOf({ code: 'not-one-of', field: `${path}.kind`, choices: INSTRUCTION_KINDS });
  const record = closedRecordOf(value, path, INSTRUCTION_KEYS_OF_KIND[entryKind]);
  if ('problem' in record) return record;
  if (entryKind === 'constitution') return { value: { kind: entryKind } };
  if (entryKind === 'default-brief') {
    const { role } = record.value;
    return roleIsKnown(role) ? { value: { kind: entryKind, role } } : problemOf({ code: 'not-one-of', field: `${path}.role`, choices: AGENT_ROLES });
  }
  const filePath = pathInsideRepositoryOf(record.value['path'], `${path}.path`);
  return 'problem' in filePath ? filePath : { value: { kind: entryKind, path: filePath.value } };
}

/** The constitution once, each default brief once and each file once: a list read top to bottom never repeats a text. */
function instructionsOf(value: unknown, path: string): Mapped<InstructionEntry[] | undefined> {
  if (value === undefined) return { value: undefined };
  const entries = listOf(value, path, instructionEntryOf);
  if ('problem' in entries) return entries;
  const identities = entries.value.map((entry) => JSON.stringify(entry));
  const repeated   = entries.value.find((_entry, index) => identities.indexOf(identities[index] ?? '') !== index);
  return repeated === undefined ? entries : problemOf({ code: 'lists-twice', field: path, entry: repeated });
}

function documentReadingRuleIsKnown(value: unknown): value is DocumentReadingRule {
  return (DOCUMENT_READING_RULES as readonly unknown[]).includes(value);
}

/** The builder's and the reviewer's rule per ticket document; the reviewer always reads the spec, so only `always` stands there. */
function documentsOf(value: unknown, path: string, role: DocumentReadingRole): Mapped<AgentStepSettings['documents']> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, path, TICKET_DOCUMENT_KINDS);
  if ('problem' in record) return record;
  const documents: Partial<Record<TicketDocumentKind, DocumentReadingRule>> = {};
  for (const document of TICKET_DOCUMENT_KINDS) {
    const rule = record.value[document];
    if (rule === undefined) continue;
    if (!documentReadingRuleIsKnown(rule)) return problemOf({ code: 'not-one-of', field: `${path}.${document}`, choices: DOCUMENT_READING_RULES });
    if (FIXED_DOCUMENTS_OF_ROLE[role].includes(document) && rule !== DEFAULT_DOCUMENTS_OF_ROLE[role][document]) {
      return problemOf({
        code: 'always-read-document', field: `${path}.${document}`, rule, role, document
      });
    }
    documents[document] = rule;
  }
  return { value: documents };
}

function documentReadingRoleOf(role: PipelineAgentRole): DocumentReadingRole | null {
  return role === 'builder' || role === 'reviewer' ? role : null;
}

function agentSettingsOf(value: unknown, path: string, role: PipelineAgentRole): Mapped<AgentStepSettings> {
  const documentReadingRole = documentReadingRoleOf(role);
  const record = closedRecordOf(value, path, documentReadingRole === null ? AGENT_SETTING_KEYS : DOCUMENT_READING_AGENT_SETTING_KEYS);
  if ('problem' in record) return record;
  const { model, effort } = record.value;
  if (model !== undefined && !(typeof model === 'string' && VocabularyUtil.agentModelIsKnown(model))) return problemOf({ code: 'not-a-known-model', field: `${path}.model` });
  if (effort !== undefined && !(typeof effort === 'string' && VocabularyUtil.agentEffortIsKnown(effort))) return problemOf({ code: 'not-a-known-effort', field: `${path}.effort` });
  const instructions = instructionsOf(record.value['instructions'], `${path}.instructions`);
  if ('problem' in instructions) return instructions;
  const documents = documentReadingRole === null ? { value: undefined } : documentsOf(record.value['documents'], `${path}.documents`, documentReadingRole);
  if ('problem' in documents) return documents;
  return {
    value: {
      ...(model === undefined ? {} : { model }),
      ...(effort === undefined ? {} : { effort }),
      ...(instructions.value === undefined ? {} : { instructions: instructions.value }),
      ...(documents.value === undefined ? {} : { documents: documents.value }),
    },
  };
}

function agentsOf<Role extends PipelineAgentRole>(value: unknown, path: string, roles: readonly Role[]): Mapped<Partial<Record<Role, AgentStepSettings>> | undefined> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, path, roles);
  if ('problem' in record) return record;
  const agents: Partial<Record<Role, AgentStepSettings>> = {};
  for (const role of roles) {
    if (record.value[role] === undefined) continue;
    const settings = agentSettingsOf(record.value[role], `${path}.${role}`, role);
    if ('problem' in settings) return settings;
    agents[role] = settings.value;
  }
  return { value: agents };
}

function approvalsOf(value: unknown): Mapped<Pipeline['approvals']> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, 'approvals', APPROVALS);
  if ('problem' in record) return record;
  const approvals: Partial<Record<PipelineApproval, boolean>> = {};
  for (const approval of APPROVALS) {
    const switchValue = record.value[approval];
    if (switchValue === undefined) continue;
    if (typeof switchValue !== 'boolean') return problemOf({ code: 'not-true-or-false', field: `approvals.${approval}` });
    approvals[approval] = switchValue;
  }
  return { value: approvals };
}

/** Only a mode and a budget: a key, a key helper or any command stays out of the file, so no stored file can hold a credential. */
function billingOf(value: unknown): Mapped<PipelineBilling | undefined> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, 'billing', BILLING_KEYS);
  if ('problem' in record) return record;
  const { mode, maxBudgetUsd } = record.value;
  if (mode === 'subscription') {
    return maxBudgetUsd === undefined ? { value: { mode } } : problemOf({ code: 'budget-with-subscription', field: 'billing.maxBudgetUsd' });
  }
  if (mode !== 'api') return problemOf({ code: 'not-a-billing-mode', field: 'billing.mode' });
  if (maxBudgetUsd === undefined) return { value: { mode } };
  if (typeof maxBudgetUsd !== 'number' || !Number.isFinite(maxBudgetUsd) || maxBudgetUsd <= 0) return problemOf({ code: 'not-a-positive-number', field: 'billing.maxBudgetUsd' });
  return { value: { mode, maxBudgetUsd } };
}

/** A program is named by an absolute path of either platform's form, so a file read on another host is judged the same. */
function absolutePathOf(value: unknown, path: string): Mapped<string> {
  return typeof value === 'string' && (posix.isAbsolute(value) || win32.isAbsolute(value)) ? { value } : problemOf({ code: 'not-an-absolute-path', field: path });
}

/** A vendor and its program: `{follows: "machine"}`, or `{pinned: <absolute path>}`, never both. */
function agentOf(value: unknown): Mapped<PipelineAgent | undefined> {
  if (value === undefined) return { value: undefined };
  const record = closedRecordOf(value, 'agent', AGENT_KEYS);
  if ('problem' in record) return record;
  const { vendor, program } = record.value;
  if (typeof vendor !== 'string' || vendor.trim() === '') return problemOf({ code: 'not-a-name', field: 'agent.vendor' });
  const choice = closedRecordOf(program, 'agent.program', AGENT_PROGRAM_CHOICES);
  if ('problem' in choice) return choice;
  const { follows, pinned } = choice.value;
  if (follows !== undefined && pinned === undefined) {
    return follows === 'machine' ? { value: { vendor, program: { follows } } } : problemOf({ code: 'not-machine', field: 'agent.program.follows' });
  }
  if (follows !== undefined || pinned === undefined) return problemOf({ code: 'neither-follows-nor-pinned', field: 'agent.program' });
  const pinnedPath = absolutePathOf(pinned, 'agent.program.pinned');
  return 'problem' in pinnedPath ? pinnedPath : { value: { vendor, program: { pinned: pinnedPath.value } } };
}

/** Each tool once by its name, at the absolute path it was found at. */
function toolsOf(value: unknown): Mapped<PipelineTool[] | undefined> {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value)) return problemOf({ code: 'not-a-list', field: 'tools' });
  const tools: PipelineTool[] = [];
  for (const [index, tool] of value.entries()) {
    const record = closedRecordOf(tool, `tools[${index}]`, TOOL_KEYS);
    if ('problem' in record) return record;
    const { name } = record.value;
    if (typeof name !== 'string' || name.trim() === '') return problemOf({ code: 'not-a-name', field: `tools[${index}].name` });
    if (tools.some((known) => known.name === name)) return problemOf({ code: 'names-twice', field: 'tools', name });
    const toolPath = absolutePathOf(record.value['path'], `tools[${index}].path`);
    if ('problem' in toolPath) return toolPath;
    tools.push({ name, path: toolPath.value });
  }
  return { value: tools };
}

function sharedNameProblemOf(prepare: readonly PipelineStep[], gates: readonly PipelineGate[]): { problem: PipelineProblem } | null {
  const shared = prepare.find((step) => gates.some((gate) => gate.name === step.name));
  return shared === undefined ? null : problemOf({ code: 'step-and-gate-share-a-name', name: shared.name });
}

interface OwnSteps {
  prepare: PipelineStep[];
  gates:   PipelineGate[];
  phases:  PipelinePhaseOrders;
}

/** The prepare steps, gates and phases a pipeline or an entity runs, each path named under `keyPrefix`. */
function ownStepsOf(record: Record<string, unknown>, keyPrefix: string): Mapped<OwnSteps> {
  const prepare = namedListOf(record['prepare'], `${keyPrefix}prepare`, stepOf);
  if ('problem' in prepare) return prepare;
  const gates = namedListOf(record['gates'], `${keyPrefix}gates`, gateOf);
  if ('problem' in gates) return gates;
  const sharedNameProblem = sharedNameProblemOf(prepare.value, gates.value);
  if (sharedNameProblem !== null) return sharedNameProblem;
  const phases = phasesOf(record['phases'], gates.value, keyPrefix);
  return 'problem' in phases ? phases : { value: { prepare: prepare.value, gates: gates.value, phases: phases.value } };
}

function entityKindOf(value: unknown, path: string): Mapped<PipelineEntityKind> {
  const entityKind = ENTITY_KINDS.find((knownKind) => knownKind === value);
  return entityKind === undefined ? problemOf({ code: 'not-one-of', field: path, choices: ENTITY_KINDS }) : { value: entityKind };
}

function concurrencyOf(value: unknown, path: string): Mapped<number | undefined> {
  if (value === undefined) return { value: undefined };
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? { value } : problemOf({ code: 'not-a-positive-whole-number', field: path });
}

/** The root entity's home may be the repository's root alone, `/`, as a client writes it; any other home names folders below the root. */
function homeOf(value: unknown, path: string, entityKind: PipelineEntityKind): Mapped<string[]> {
  if (entityKind === 'root' && Array.isArray(value) && value.length === 1 && value[0] === REPOSITORY_ROOT_HOME) return { value: [REPOSITORY_ROOT_HOME] };
  const folders = repositoryPathsOf(value, path);
  if ('problem' in folders) return folders;
  return folders.value === undefined || folders.value.length === 0 ? problemOf({ code: 'names-no-folder', field: path }) : { value: folders.value };
}

function entityOf(value: unknown, entityKey: EntityKey): Mapped<PipelineEntity> {
  const path   = `entities.${entityKey}`;
  const record = closedRecordOf(value, path, ENTITY_KEYS);
  if ('problem' in record) return record;
  const fields     = record.value;
  const missingKey = REQUIRED_ENTITY_KEYS.find((key) => fields[key] === undefined);
  if (missingKey !== undefined) return problemOf({ code: 'missing', field: `${path}.${missingKey}` });
  const entityKind = entityKindOf(fields['kind'], `${path}.kind`);
  if ('problem' in entityKind) return entityKind;
  const home = homeOf(fields['home'], `${path}.home`, entityKind.value);
  if ('problem' in home) return home;
  const ownSteps = ownStepsOf(fields, `${path}.`);
  if ('problem' in ownSteps) return ownSteps;
  const summary      = optionalTextOf(fields['summary'], `${path}.summary`);
  const constitution = constitutionOf(fields['constitution'], `${path}.constitution`);
  const review       = reviewOf(fields['review'], `${path}.review`);
  const agents       = agentsOf(fields['agents'], `${path}.agents`, ENTITY_AGENT_ROLES);
  const whitelist    = textListOf(fields['whitelist'], `${path}.whitelist`);
  const reach        = repositoryPathsOf(fields['reach'], `${path}.reach`);
  const dependsOn    = textListOf(fields['dependsOn'], `${path}.dependsOn`);
  const concurrency  = concurrencyOf(fields['concurrency'], `${path}.concurrency`);
  if ('problem' in summary) return summary;
  if ('problem' in constitution) return constitution;
  if ('problem' in review) return review;
  if ('problem' in agents) return agents;
  if ('problem' in whitelist) return whitelist;
  if ('problem' in reach) return reach;
  if ('problem' in dependsOn) return dependsOn;
  if ('problem' in concurrency) return concurrency;
  return {
    value: {
      kind: entityKind.value,
      home: home.value,
      ...(summary.value === undefined ? {} : { summary: summary.value }),
      ...(constitution.value === undefined ? {} : { constitution: constitution.value }),
      ...ownSteps.value,
      ...(review.value === undefined ? {} : { review: review.value }),
      ...(agents.value === undefined ? {} : { agents: agents.value }),
      ...(whitelist.value === undefined ? {} : { whitelist: whitelist.value }),
      ...(reach.value === undefined ? {} : { reach: reach.value }),
      ...(dependsOn.value === undefined ? {} : { dependsOn: dependsOn.value }),
      ...(concurrency.value === undefined ? {} : { concurrency: concurrency.value }),
    },
  };
}

/** Each entity mapped on its own; whether the entities stand together is `entitySetProblemOf`'s. */
function entitiesOf(value: unknown): Mapped<Record<EntityKey, PipelineEntity> | undefined> {
  if (value === undefined) return { value: undefined };
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: 'entities' });
  const entities: Record<EntityKey, PipelineEntity> = {};
  for (const [entityKey, entityValue] of Object.entries(value)) {
    if (!textIsPresent(entityKey)) return problemOf({ code: 'holds-a-blank-key', field: 'entities' });
    const entity = entityOf(entityValue, entityKey);
    if ('problem' in entity) return entity;
    entities[entityKey] = entity.value;
  }
  return { value: entities };
}

/** The first refusal of the entities checked together by the validator the entities draft shares, which a stored pipeline must pass. */
function entitySetProblemOf(entities: Readonly<Record<EntityKey, PipelineEntity>> | undefined): { problem: PipelineProblem } | null {
  const firstRefusal = entities === undefined ? undefined : EntityValidationUtil.refusalsOf(entities)[0];
  return firstRefusal === undefined ? null : problemOf({ code: 'entities-refused', refusal: firstRefusal });
}

/** Beside entities the forge's own steps, gates, constitution and reach stay empty. */
function entitiesProblemOf(document: Record<string, unknown>): { problem: PipelineProblem } | null {
  if (document['entities'] === undefined) return null;
  const keyNotEmpty = KEYS_EMPTY_BESIDE_ENTITIES.find((key) => {
    const keyValue = document[key];
    return keyValue !== undefined && !(Array.isArray(keyValue) && keyValue.length === 0);
  });
  return keyNotEmpty === undefined ? null : problemOf({ code: 'not-empty-beside-entities', field: keyNotEmpty });
}

function trackGatesOf(value: unknown, epicKey: string): Mapped<PipelineTrackGates> {
  const path   = `tracks.${epicKey}`;
  const record = closedRecordOf(value, path, TRACK_GATES_KEYS);
  if ('problem' in record) return record;
  const missingKey = TRACK_GATES_KEYS.find((key) => record.value[key] === undefined);
  if (missingKey !== undefined) return problemOf({ code: 'missing', field: `${path}.${missingKey}` });
  const gates = namedListOf(record.value['gates'], `${path}.gates`, gateOf);
  if ('problem' in gates) return gates;
  const phases = phasesOf(record.value['phases'], gates.value, `${path}.`);
  return 'problem' in phases ? phases : { value: { gates: gates.value, phases: phases.value } };
}

/** Each proto-track's set, checked like the top level's gates and phases; whether its epic is a proto-track is the Board's to say. */
function tracksOf(value: unknown): Mapped<Record<string, PipelineTrackGates> | undefined> {
  if (value === undefined) return { value: undefined };
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: 'tracks' });
  const tracks: Record<string, PipelineTrackGates> = {};
  for (const [epicKey, trackValue] of Object.entries(value)) {
    if (!EpicUtil.epicKeyIsWellFormed(epicKey)) return problemOf({ code: 'track-key-not-an-epic-key', key: epicKey });
    const trackGates = trackGatesOf(trackValue, epicKey);
    if ('problem' in trackGates) return trackGates;
    tracks[epicKey] = trackGates.value;
  }
  return { value: tracks };
}

/**
 * `stored`: the pipeline a board runs, whose entities must stand together. `draft`: a setup record's unfinished draft, whose entities are
 * mapped each on its own and may hold refusals while User works on them.
 */
type PipelineReadingPurpose = 'stored' | 'draft';

function ticketWritingOf(value: unknown): Mapped<TicketWritingRoute | undefined> {
  if (value === undefined) return { value: undefined };
  const route = TICKET_WRITING_ROUTES.find((knownRoute) => knownRoute === value);
  return route === undefined ? problemOf({ code: 'not-one-of', field: 'ticketWriting', choices: TICKET_WRITING_ROUTES }) : { value: route };
}

/** The Assistant's switch is on while the key is present, so the file holds `true` or no key, never `false`. */
function assistantOf(value: unknown): Mapped<true | undefined> {
  if (value === undefined || value === true) return { value };
  return problemOf({ code: 'present-and-not-true', field: 'assistant' });
}

function pipelineOf(document: Record<string, unknown>, purpose: PipelineReadingPurpose): Mapped<Pipeline> {
  const unknownKeyProblem = unknownKeyProblemOf(document, PIPELINE_KEYS);
  if (unknownKeyProblem !== null) return problemOf(unknownKeyProblem);
  const missingKey = REQUIRED_KEYS.find((key) => document[key] === undefined);
  if (missingKey !== undefined) return problemOf({ code: 'missing', field: missingKey });
  const entitiesProblem = entitiesProblemOf(document);
  if (entitiesProblem !== null) return entitiesProblem;
  const ownSteps = ownStepsOf(document, '');
  if ('problem' in ownSteps) return ownSteps;
  const review       = reviewOf(document['review'], 'review');
  const airlock      = airlockOf(document['airlock']);
  const constitution = constitutionOf(document['constitution'], 'constitution');
  const agents       = agentsOf(document['agents'], 'agents', AGENT_ROLES);
  const approvals    = approvalsOf(document['approvals']);
  const billing      = billingOf(document['billing']);
  const reach        = repositoryPathsOf(document['reach'], 'reach');
  const entities     = entitiesOf(document['entities']);
  const assistant    = assistantOf(document['assistant']);
  const agent        = agentOf(document['agent']);
  const tools        = toolsOf(document['tools']);
  const ticketWriting = ticketWritingOf(document['ticketWriting']);
  const tracks       = tracksOf(document['tracks']);
  if ('problem' in review) return review;
  if ('problem' in airlock) return airlock;
  if ('problem' in constitution) return constitution;
  if ('problem' in agents) return agents;
  if ('problem' in approvals) return approvals;
  if ('problem' in billing) return billing;
  if ('problem' in reach) return reach;
  if ('problem' in entities) return entities;
  if ('problem' in assistant) return assistant;
  if ('problem' in agent) return agent;
  if ('problem' in tools) return tools;
  if ('problem' in ticketWriting) return ticketWriting;
  if ('problem' in tracks) return tracks;
  // A draft may add entities beside the proto-tracks it copied: Apply refuses that with its own reason, so only a stored file is refused here.
  if (purpose === 'stored' && tracks.value !== undefined && entities.value !== undefined) return problemOf({ code: 'tracks-beside-entities' });
  const entitySetProblem = purpose === 'stored' ? entitySetProblemOf(entities.value) : null;
  if (entitySetProblem !== null) return entitySetProblem;
  return {
    value: {
      version: PIPELINE_FORMAT_VERSION,
      ...ownSteps.value,
      ...(review.value === undefined ? {} : { review: review.value }),
      ...(airlock.value === undefined ? {} : { airlock: airlock.value }),
      ...(constitution.value === undefined ? {} : { constitution: constitution.value }),
      ...(agents.value === undefined ? {} : { agents: agents.value }),
      ...(approvals.value === undefined ? {} : { approvals: approvals.value }),
      ...(billing.value === undefined ? {} : { billing: billing.value }),
      ...(reach.value === undefined ? {} : { reach: reach.value }),
      ...(entities.value === undefined ? {} : { entities: entities.value }),
      ...(assistant.value === undefined ? {} : { assistant: assistant.value }),
      ...(agent.value === undefined ? {} : { agent: agent.value }),
      ...(tools.value === undefined ? {} : { tools: tools.value }),
      ...(ticketWriting.value === undefined ? {} : { ticketWriting: ticketWriting.value }),
      ...(tracks.value === undefined ? {} : { tracks: tracks.value }),
    },
  };
}

/** Only the one format is mapped; no release converts an earlier file, so one with no version or a lower one is `older`, and a higher one is malformed. */
function readingOf(document: unknown, purpose: PipelineReadingPurpose): PipelineReading {
  if (!JsonRecordUtil.valueIsAPlainObject(document)) return { verdict: 'malformed', problem: { code: 'not-a-json-object' } };
  const { version } = document;
  if (version === undefined) return { verdict: 'older' };
  if (typeof version !== 'number' || !Number.isInteger(version)) return { verdict: 'malformed', problem: { code: 'not-a-whole-number', field: 'version' } };
  if (version < PIPELINE_FORMAT_VERSION) return { verdict: 'older' };
  if (version > PIPELINE_FORMAT_VERSION) {
    return {
      verdict: 'malformed',
      problem: {
        code: 'newer-format', field: 'version', storedVersion: version, readVersion: PIPELINE_FORMAT_VERSION
      }
    };
  }
  const pipeline = pipelineOf(document, purpose);
  return 'problem' in pipeline ? { verdict: 'malformed', problem: pipeline.problem } : { verdict: 'readable', pipeline: pipeline.value };
}

function documentReadingOf(document: unknown): PipelineReading {
  return readingOf(document, 'stored');
}

/** A setup record's draft, read as a stored pipeline is but for the entities' set check, so a draft with refused entities is kept. */
function draftReadingOf(document: unknown): PipelineReading {
  return readingOf(document, 'draft');
}

/** A stored pipeline with entities in a tracker in a folder, which the board cannot use, as any malformed one. */
function entitiesInAFolderReadingOf(projectPrefix: string): PipelineReading {
  return {
    verdict:             'malformed',
    problem:             { code: 'entities-in-a-folder', projectPrefix },
    unsupportedEntities: { kind: 'entities-in-a-folder', projectPrefix },
  };
}

function read(pipelineFilePath: string): PipelineReading {
  const storedText = storedFileTextOf(pipelineFilePath);
  if (storedText.verdict === 'absent') return storedText;
  if (storedText.verdict === 'unreadable') return { verdict: 'malformed', problem: storedText.problem };
  const parsedJson = StoredValueUtil.parsedJsonOf(storedText.text);
  if (parsedJson.verdict === 'unparseable') return { verdict: 'malformed', problem: parsedJson.problem };
  return documentReadingOf(parsedJson.value);
}

/** The document the pipeline is stored as. */
function storedDocumentOf(pipeline: Readonly<Pipeline>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(pipeline)) as Record<string, unknown>;
}

/**
 * Mapped through the read, so `version` is written first and every key in the order the read lists them; the required keys are always
 * written, so an empty gate list stays the deliberate "no gates" it was set as, and an optional key only once set.
 */
function textOf(pipeline: Readonly<Pipeline>, purpose: PipelineReadingPurpose): string {
  const document = storedDocumentOf(pipeline);
  const reading  = readingOf(document, purpose);
  return JsonTextUtil.storedFileTextOf(reading.verdict === 'readable' ? reading.pipeline : document);
}

function contentsOf(pipeline: Readonly<Pipeline>): string {
  return textOf(pipeline, 'stored');
}

/** A setup record's draft as its record stores it, mapped through the draft's read, refused entities included. */
function draftContentsOf(pipeline: Readonly<Pipeline>): string {
  return textOf(pipeline, 'draft');
}

export const PipelineFile = Object.freeze({
  read, contentsOf, documentReadingOf, draftReadingOf, draftContentsOf, entitiesInAFolderReadingOf, storedDocumentOf, billingOf, agentOf
});
