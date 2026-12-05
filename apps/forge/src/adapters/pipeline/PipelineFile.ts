/**
 * A setup record's draft, a pipeline in the shape it keeps: a document that cannot be mapped whole is `malformed` and one of an earlier
 * version, or one that still holds entities or proto-track gate sets, `older`, never a throw. Beside it, the validation of the record: a
 * stored definition with its issued identifiers, and the board settings.
 */
import { posix, win32 } from 'node:path';

import { TICKET_DOCUMENT_KINDS, type TicketDocumentKind } from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { GatePhase }                                 from '../../domain/tracker-model/@types/GatePhase.ts';
import type { HookPointName }                             from '../../domain/tracker-model/@types/HookPoint.ts';
import {
  AGENT_HOOK_CODE_ACCESSES,
  APPROVAL_ENTRY_KINDS,
  type AgentHook,
  type AgentStep,
  type AgentStepSettings,
  type AirlockMergeStep,
  type ApprovalEntry,
  type ApprovalLists,
  type ApprovalStep,
  BOARD_SETTINGS_FORMAT_VERSION,
  type BoardSettingsRecord,
  type BuildPhase,
  type BuilderStep,
  CODE_APPROVERS,
  type CodeApprovalStep,
  CONTEXT_ENTRY_KINDS,
  type ContextEntry,
  DELIVERS_EXPECTATION_KINDS,
  type DeliversEntry,
  type DeliversExpectation,
  type DocumentAgentStep,
  GATE_FAILURE_ACTION_KINDS,
  type GateDefinition,
  type GateFailureAction,
  type GateId,
  type GateStep,
  HOOK_WORK_DONE_BY,
  HOW_THE_PLAN_IS_MADE_CHOICES,
  type HookAtAHookPoint,
  type HookPointLists,
  type IdentifierOfCounter,
  type IssuedIdentifiers,
  KEPT_BY_FORGE_FILES,
  type MergePhase,
  type NetworkReach,
  type PipelineDefinition,
  type PlanAgentStep,
  type PrepareStep,
  type ReReviewStep,
  type ReviewPhase,
  type ReviewerStep,
  SCRIPT_HOOK_CODE_ACCESSES,
  type ScriptHook,
  SHOW_ME_CHOICES,
  type SignOffHook,
  STEP_APPROVAL_ENTRY_KINDS,
  STEP_CONTEXT_ENTRY_KINDS,
  type StepApprovalEntry,
  type StepContextEntry,
  type SwitchableApprovalStep,
  type SwitchableGateStep,
  TICKET_ROUTES,
  type TicketArtifactStorageChoice,
  type TicketPhase,
  type ConditionalReReview,
  type DocumentReadingRule,
  type InstructionEntry,
  PIPELINE_FORMAT_VERSION,
  type Pipeline,
  type PipelineAgent,
  type PipelineAgentRole,
  type PipelineAirlock,
  type PipelineApproval,
  type PipelineBilling,
  type PipelineConstitution,
  type PipelineGate,
  type PipelinePhaseOrders,
  type PipelineReview,
  type PipelineStep,
  type PipelineTool,
  TICKET_WRITING_ROUTES,
  type TicketWritingRoute,
  WHEN_IT_SAYS_NO_KINDS,
  type WhenItSaysNo
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }    from '../../domain/tracker-model/@types/PipelineProblem.ts';
import { HOOK_POINT_NAMES }        from '../../domain/tracker-model/constants/HookPointVocabulary.ts';
import {
  DEFAULT_DOCUMENTS_OF_ROLE,
  type DocumentReadingRole,
  FIXED_DOCUMENTS_OF_ROLE,
  LOWEST_COUNT,
  RE_REVIEW_THRESHOLD_STEP_LINES
} from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { ApprovalRulesUtil }      from '../../domain/tracker-model/utils/ApprovalRulesUtil.ts';
import { DeliversMatchingUtil }   from '../../domain/tracker-model/utils/DeliversMatchingUtil.ts';
import { HookRulesUtil }          from '../../domain/tracker-model/utils/HookRulesUtil.ts';
import { PipelineDefinitionUtil } from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { VocabularyUtil }         from '../../domain/tracker-model/utils/VocabularyUtil.ts';
import { JsonRecordUtil }         from '../../lib/json-record/JsonRecordUtil.ts';
import { JsonTextUtil }           from '../../shared/utils/JsonTextUtil.ts';
import { PathNestingUtil }        from '../../shared/utils/PathNestingUtil.ts';

export type PipelineReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; pipeline: Pipeline }
  | { verdict: 'older' }
  | { verdict: 'malformed'; problem: PipelineProblem };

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
  'assistant',
  'agent',
  'tools',
  'ticketWriting'
] as const satisfies readonly (keyof Pipeline)[];
/** The keys an earlier pipeline of this version held for apps and packages and for the proto-tracks' own gates, which no release reads. */
const RETIRED_KEYS = ['entities', 'tracks'] as const;
const REQUIRED_KEYS = ['version', 'prepare', 'gates', 'phases'] as const;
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
/** A stored `if-person-approved` still reads, as `always`; no problem offers it. */
const OFFERED_DOCUMENT_READING_RULES = ['always', 'never'] as const satisfies readonly DocumentReadingRule[];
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
    if (!documentReadingRuleIsKnown(rule)) return problemOf({ code: 'not-one-of', field: `${path}.${document}`, choices: OFFERED_DOCUMENT_READING_RULES });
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

/** The prepare steps, gates and phases a pipeline runs, each path named under `keyPrefix`. */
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

function pipelineOf(document: Record<string, unknown>): Mapped<Pipeline> {
  const unknownKeyProblem = unknownKeyProblemOf(document, PIPELINE_KEYS);
  if (unknownKeyProblem !== null) return problemOf(unknownKeyProblem);
  const missingKey = REQUIRED_KEYS.find((key) => document[key] === undefined);
  if (missingKey !== undefined) return problemOf({ code: 'missing', field: missingKey });
  const ownSteps = ownStepsOf(document, '');
  if ('problem' in ownSteps) return ownSteps;
  const review       = reviewOf(document['review'], 'review');
  const airlock      = airlockOf(document['airlock']);
  const constitution = constitutionOf(document['constitution'], 'constitution');
  const agents       = agentsOf(document['agents'], 'agents', AGENT_ROLES);
  const approvals    = approvalsOf(document['approvals']);
  const billing      = billingOf(document['billing']);
  const reach        = repositoryPathsOf(document['reach'], 'reach');
  const assistant    = assistantOf(document['assistant']);
  const agent        = agentOf(document['agent']);
  const tools        = toolsOf(document['tools']);
  const ticketWriting = ticketWritingOf(document['ticketWriting']);
  if ('problem' in review) return review;
  if ('problem' in airlock) return airlock;
  if ('problem' in constitution) return constitution;
  if ('problem' in agents) return agents;
  if ('problem' in approvals) return approvals;
  if ('problem' in billing) return billing;
  if ('problem' in reach) return reach;
  if ('problem' in assistant) return assistant;
  if ('problem' in agent) return agent;
  if ('problem' in tools) return tools;
  if ('problem' in ticketWriting) return ticketWriting;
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
      ...(assistant.value === undefined ? {} : { assistant: assistant.value }),
      ...(agent.value === undefined ? {} : { agent: agent.value }),
      ...(tools.value === undefined ? {} : { tools: tools.value }),
      ...(ticketWriting.value === undefined ? {} : { ticketWriting: ticketWriting.value }),
    },
  };
}

/**
 * Only the one format is mapped; no release converts an earlier file, so one with no version, a lower one or a retired key is `older`, and a
 * higher one is malformed.
 */
function readingOf(document: unknown): PipelineReading {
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
  if (RETIRED_KEYS.some((key) => document[key] !== undefined)) return { verdict: 'older' };
  const pipeline = pipelineOf(document);
  return 'problem' in pipeline ? { verdict: 'malformed', problem: pipeline.problem } : { verdict: 'readable', pipeline: pipeline.value };
}

function documentReadingOf(document: unknown): PipelineReading {
  return readingOf(document);
}

/** The document the pipeline is stored as. */
function storedDocumentOf(pipeline: Readonly<Pipeline>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(pipeline)) as Record<string, unknown>;
}

/**
 * Mapped through the read, so `version` is written first and every key in the order the read lists them; the required keys are always
 * written, so an empty gate list stays the deliberate "no gates" it was set as, and an optional key only once set.
 */
function contentsOf(pipeline: Readonly<Pipeline>): string {
  const document = storedDocumentOf(pipeline);
  const reading  = readingOf(document);
  return JsonTextUtil.storedFileTextOf(reading.verdict === 'readable' ? reading.pipeline : document);
}

export type PipelineDefinitionReading =
  | { verdict: 'readable'; definition: PipelineDefinition }
  | { verdict: 'malformed'; problem: PipelineProblem };

export type BoardSettingsReading =
  | { verdict: 'readable'; boardSettings: BoardSettingsRecord }
  | { verdict: 'older' }
  | { verdict: 'malformed'; problem: PipelineProblem };

const DEFINITION_KEYS          = [
  'ticketPhase', 'buildPhase', 'reviewPhase', 'mergePhase', 'hookPoints', 'gates', 'prepareSteps', 'ticketArtifactStorage',
] as const satisfies readonly (keyof PipelineDefinition)[];
const AGENT_HOOK_KEYS          = [
  'hookId', 'name', 'workDoneBy', 'model', 'effort', 'context', 'codeAccess', 'delivers', 'network', 'boundTurns', 'whenItSaysNo',
] as const satisfies readonly (keyof AgentHook)[];
const SCRIPT_HOOK_KEYS         = [
  'hookId', 'name', 'workDoneBy', 'command', 'reads', 'codeAccess', 'delivers', 'network', 'boundMinutes', 'secrets', 'whenItSaysNo',
] as const satisfies readonly (keyof ScriptHook)[];
const SIGN_OFF_HOOK_KEYS       = ['hookId', 'name', 'workDoneBy', 'mustSignOff', 'alsoSee', 'showMe'] as const satisfies readonly (keyof SignOffHook)[];
const CONTEXT_ENTRY_KEYS_OF_KIND = {
  'delivered-file': ['kind', 'fileName'],
  'constitution':   ['kind'],
  'kept-by-forge':  ['kind', 'file'],
} as const satisfies Record<ContextEntry['kind'], readonly string[]>;
const APPROVAL_ENTRY_KEYS_OF_KIND = {
  'delivered-file': ['kind', 'fileName'],
  'constitution':   ['kind'],
  'the-code':       ['kind'],
} as const satisfies Record<ApprovalEntry['kind'], readonly string[]>;
const WHEN_IT_SAYS_NO_KEYS_OF_KIND = {
  'never-blocks':     ['kind'],
  'returns-the-work': ['kind', 'atMostTimes'],
  'halts-for-you':    ['kind'],
} as const satisfies Record<WhenItSaysNo['kind'], readonly string[]>;
/** A secret names a variable of the machine's environment, never its value. */
const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const TICKET_PHASE_KEYS        = ['route', 'spec', 'specApproval', 'plan', 'planApproval', 'ticket', 'ticketApproval'] as const satisfies readonly (keyof TicketPhase)[];
const BUILD_PHASE_KEYS         = ['builder', 'buildGates'] as const satisfies readonly (keyof BuildPhase)[];
const REVIEW_PHASE_KEYS        = ['enabled', 'reviewGates', 'reviewer', 'reReview'] as const satisfies readonly (keyof ReviewPhase)[];
const MERGE_PHASE_KEYS         = ['codeApprover', 'codeApproval', 'airlockMerge'] as const satisfies readonly (keyof MergePhase)[];
const AGENT_STEP_KEYS          = ['name', 'model', 'effort', 'context', 'delivers'] as const satisfies readonly (keyof AgentStep)[];
const DOCUMENT_AGENT_STEP_KEYS = [...AGENT_STEP_KEYS, 'turnsUntilFirstDelivery'] as const satisfies readonly (keyof DocumentAgentStep)[];
const PLAN_AGENT_STEP_KEYS     = [...DOCUMENT_AGENT_STEP_KEYS, 'howThePlanIsMade'] as const satisfies readonly (keyof PlanAgentStep)[];
const BUILDER_STEP_KEYS        = [...AGENT_STEP_KEYS, 'boundTurns'] as const satisfies readonly (keyof BuilderStep)[];
const REVIEWER_STEP_KEYS       = [...AGENT_STEP_KEYS, 'boundTurns', 'readsTheCode'] as const satisfies readonly (keyof ReviewerStep)[];
const STEP_CONTEXT_ENTRY_KEYS_OF_KIND = {
  'delivered-file': ['kind', 'fileName'],
  'constitution':   ['kind'],
} as const satisfies Record<StepContextEntry['kind'], readonly string[]>;
const GATE_FAILURE_ACTION_KEYS_OF_KIND = {
  'returns-the-work': ['kind', 'atMostTimes'],
  'halts-for-you':    ['kind'],
} as const satisfies Record<GateFailureAction['kind'], readonly string[]>;
const DELIVERS_ENTRY_KEYS      = ['fileName', 'expects'] as const satisfies readonly (keyof DeliversEntry)[];
const EXPECTATION_KEYS_OF_KIND = {
  'exactly-one':  ['kind'],
  'at-least-one': ['kind', 'atMost'],
  'any-number':   ['kind', 'atMost'],
} as const satisfies Record<DeliversExpectation['kind'], readonly string[]>;
const TICKET_ARTIFACT_STORAGE_KEYS = ['adapterId'] as const satisfies readonly (keyof TicketArtifactStorageChoice)[];
const RE_REVIEW_STEP_KEYS      = [...REVIEWER_STEP_KEYS, 'thresholdLines'] as const satisfies readonly (keyof ReReviewStep)[];
const APPROVAL_STEP_KEYS       = ['name', 'mustSignOff', 'alsoSee', 'showMe'] as const satisfies readonly (keyof ApprovalStep)[];
const SWITCHABLE_APPROVAL_KEYS = [...APPROVAL_STEP_KEYS, 'enabled'] as const satisfies readonly (keyof SwitchableApprovalStep)[];
const CODE_APPROVAL_KEYS       = [...APPROVAL_STEP_KEYS, 'askedAgainAfterMergeThresholdLines'] as const satisfies readonly (keyof CodeApprovalStep)[];
const GATE_STEP_KEYS           = ['name', 'placedGateIds', 'whenAGateFails'] as const satisfies readonly (keyof GateStep)[];
const SWITCHABLE_GATE_STEP_KEYS = [...GATE_STEP_KEYS, 'enabled'] as const satisfies readonly (keyof SwitchableGateStep)[];
const AIRLOCK_MERGE_KEYS       = [...GATE_STEP_KEYS, 'runMergeGates', 'reReviewAfterConflictThresholdLines'] as const satisfies readonly (keyof AirlockMergeStep)[];
const GATE_DEFINITION_KEYS     = [
  'gateId',
  'name',
  'folder',
  'command',
  'fixCommand',
  'network',
  'writesOutsideWorktree',
  'definedBy',
  'forgeOnly'
] as const satisfies readonly (keyof GateDefinition)[];
const PREPARE_STEP_KEYS        = ['prepareStepId', 'name', 'folder', 'command', 'network'] as const satisfies readonly (keyof PrepareStep)[];
const ISSUED_IDENTIFIER_KEYS   = ['hooks', 'gates', 'prepareSteps'] as const satisfies readonly (keyof IssuedIdentifiers)[];
const NETWORK_REACH_KINDS      = ['does-not-reach', 'reaches'] as const satisfies readonly NetworkReach['kind'][];
const NETWORK_REACH_KEYS_OF_KIND = {
  'does-not-reach': ['kind'],
  'reaches':        ['kind', 'domains'],
} as const satisfies Record<NetworkReach['kind'], readonly string[]>;
const BOARD_SETTINGS_KEYS      = ['formatVersion', 'billing', 'agent', 'tools', 'assistant', 'reach'] as const satisfies readonly (keyof BoardSettingsRecord)[];

/** Every key of the closed shape is present and none other is. */
function wholeRecordOf(value: unknown, path: string, knownKeys: readonly string[]): Mapped<Record<string, unknown>> {
  const record = closedRecordOf(value, path, knownKeys);
  if ('problem' in record) return record;
  const missingKey = knownKeys.find((key) => record.value[key] === undefined);
  return missingKey === undefined ? record : problemOf({ code: 'missing', field: `${path}.${missingKey}` });
}

function stepNameOf(value: unknown, path: string): Mapped<string> {
  return typeof value === 'string' && textIsPresent(value) ? { value } : problemOf({ code: 'has-no-name', field: path });
}

function commandOf(value: unknown, path: string): Mapped<string> {
  return textIsPresent(value) ? { value } : problemOf({ code: 'has-no-command', field: path });
}

function switchOf(value: unknown, path: string): Mapped<boolean> {
  return typeof value === 'boolean' ? { value } : problemOf({ code: 'not-true-or-false', field: path });
}

function wordOf<Word extends string>(value: unknown, path: string, words: readonly Word[]): Mapped<Word> {
  const word = words.find((known) => known === value);
  return word === undefined ? problemOf({ code: 'not-one-of', field: path, choices: words }) : { value: word };
}

/** A threshold, bound or count: a whole number of at least one. */
function countOf(value: unknown, path: string): Mapped<number> {
  if (typeof value !== 'number' || !Number.isInteger(value)) return problemOf({ code: 'not-a-whole-number', field: path });
  return value < LOWEST_COUNT ? problemOf({ code: 'under-one', field: path }) : { value };
}

/** Null is the project's folder; a folder leading with `/` is from the repository's root. */
function nullableFolderOf(value: unknown, path: string): Mapped<string | null> {
  if (value === null) return { value: null };
  if (!textIsPresent(value) || !PathNestingUtil.projectWirePathStaysInside(value)) return problemOf({ code: 'not-a-folder-inside-the-repository', field: path });
  return { value };
}

function nullableCommandOf(value: unknown, path: string): Mapped<string | null> {
  if (value === null) return { value: null };
  return textIsPresent(value) ? { value } : problemOf({ code: 'not-a-non-blank-text', field: path });
}

function nonBlankTextsOf(value: unknown, path: string): Mapped<string[]> {
  if (!Array.isArray(value) || !value.every(textIsPresent)) return problemOf({ code: 'not-a-list-of-non-blank-texts', field: path });
  return { value: [...value] };
}

/** Reaching the network names at least one domain. */
function networkReachOf(value: unknown, path: string): Mapped<NetworkReach> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, NETWORK_REACH_KINDS);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, NETWORK_REACH_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value === 'does-not-reach') return { value: { kind: kind.value } };
  const domains = nonBlankTextsOf(record.value['domains'], `${path}.domains`);
  if ('problem' in domains) return domains;
  return domains.value.length === 0 ? problemOf({ code: 'reaches-no-domain', field: path }) : { value: { kind: kind.value, domains: domains.value } };
}

function identifierIsOfCounter<Counter extends keyof IssuedIdentifiers>(value: unknown, counter: Counter): value is IdentifierOfCounter[Counter] {
  return typeof value === 'string' && PipelineDefinitionUtil.numberOfIdentifier(value, counter) !== null;
}

function identifierOf<Counter extends keyof IssuedIdentifiers>(value: unknown, path: string, counter: Counter): Mapped<IdentifierOfCounter[Counter]> {
  return identifierIsOfCounter(value, counter) ? { value } : problemOf({ code: 'not-an-identifier', field: path, form: PipelineDefinitionUtil.identifierFormOf(counter) });
}

/** An `atMost` is a whole number of at least one, or `null` for no limit. */
function atMostOf(value: unknown, path: string): Mapped<number | null> {
  return value === null ? { value: null } : countOf(value, path);
}

function expectationOf(value: unknown, path: string): Mapped<DeliversExpectation> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, DELIVERS_EXPECTATION_KINDS);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, EXPECTATION_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value === 'exactly-one') return { value: { kind: kind.value } };
  const atMost = atMostOf(record.value['atMost'], `${path}.atMost`);
  return 'problem' in atMost ? atMost : { value: { kind: kind.value, atMost: atMost.value } };
}

function deliversEntryOf(value: unknown, path: string): Mapped<DeliversEntry> {
  const record = wholeRecordOf(value, path, DELIVERS_ENTRY_KEYS);
  if ('problem' in record) return record;
  const { fileName } = record.value;
  if (typeof fileName !== 'string' || !DeliversMatchingUtil.fileNameIsWellFormed(fileName)) return problemOf({ code: 'not-a-file-name', field: `${path}.fileName` });
  const expects = expectationOf(record.value['expects'], `${path}.expects`);
  return 'problem' in expects ? expects : { value: { fileName, expects: expects.value } };
}

/** A step reads only a file a row delivers, or the constitution; a file forge keeps is a hook's to read. */
function stepContextEntryOf(value: unknown, path: string): Mapped<StepContextEntry> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, STEP_CONTEXT_ENTRY_KINDS);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, STEP_CONTEXT_ENTRY_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value === 'constitution') return { value: { kind: kind.value } };
  const { fileName } = record.value;
  if (typeof fileName !== 'string' || !DeliversMatchingUtil.fileNameIsWellFormed(fileName)) return problemOf({ code: 'not-a-file-name', field: `${path}.fileName` });
  return { value: { kind: kind.value, fileName } };
}

/** The fields every agent step holds, read from a record whose keys its kind of step has already judged. */
function agentStepFieldsOf(record: Record<string, unknown>, path: string): Mapped<AgentStep> {
  const { model, effort } = record;
  const name = stepNameOf(record['name'], path);
  if ('problem' in name) return name;
  if (!(typeof model === 'string' && VocabularyUtil.agentModelIsKnown(model))) return problemOf({ code: 'not-a-known-model', field: `${path}.model` });
  if (!(typeof effort === 'string' && VocabularyUtil.agentEffortIsKnown(effort))) return problemOf({ code: 'not-a-known-effort', field: `${path}.effort` });
  const context = listOf(record['context'], `${path}.context`, stepContextEntryOf);
  if ('problem' in context) return context;
  const delivers = listOf(record['delivers'], `${path}.delivers`, deliversEntryOf);
  if ('problem' in delivers) return delivers;
  return {
    value: {
      name: name.value, model, effort, context: context.value, delivers: delivers.value
    },
  };
}

/** Spec and Ticket: bound in turns until their first delivery. A bound of any height is stored; only one under one is refused. */
function documentAgentStepOf(value: unknown, path: string): Mapped<DocumentAgentStep> {
  const record = wholeRecordOf(value, path, DOCUMENT_AGENT_STEP_KEYS);
  if ('problem' in record) return record;
  const agentStep = agentStepFieldsOf(record.value, path);
  if ('problem' in agentStep) return agentStep;
  const turnsUntilFirstDelivery = countOf(record.value['turnsUntilFirstDelivery'], `${path}.turnsUntilFirstDelivery`);
  return 'problem' in turnsUntilFirstDelivery ? turnsUntilFirstDelivery : { value: { ...agentStep.value, turnsUntilFirstDelivery: turnsUntilFirstDelivery.value } };
}

function planAgentStepOf(value: unknown, path: string): Mapped<PlanAgentStep> {
  const record = wholeRecordOf(value, path, PLAN_AGENT_STEP_KEYS);
  if ('problem' in record) return record;
  const { howThePlanIsMade: storedHowThePlanIsMade, ...documentAgentFields } = record.value;
  const documentAgentStep = documentAgentStepOf(documentAgentFields, path);
  if ('problem' in documentAgentStep) return documentAgentStep;
  const howThePlanIsMade = wordOf(storedHowThePlanIsMade, `${path}.howThePlanIsMade`, HOW_THE_PLAN_IS_MADE_CHOICES);
  return 'problem' in howThePlanIsMade ? howThePlanIsMade : { value: { ...documentAgentStep.value, howThePlanIsMade: howThePlanIsMade.value } };
}

function builderStepOf(value: unknown, path: string): Mapped<BuilderStep> {
  const record = wholeRecordOf(value, path, BUILDER_STEP_KEYS);
  if ('problem' in record) return record;
  const agentStep = agentStepFieldsOf(record.value, path);
  if ('problem' in agentStep) return agentStep;
  const boundTurns = countOf(record.value['boundTurns'], `${path}.boundTurns`);
  return 'problem' in boundTurns ? boundTurns : { value: { ...agentStep.value, boundTurns: boundTurns.value } };
}

/** The reviewer's fields, read from a record whose keys the reviewer or Re-review has already judged. */
function reviewerStepFieldsOf(record: Record<string, unknown>, path: string): Mapped<ReviewerStep> {
  const agentStep = agentStepFieldsOf(record, path);
  if ('problem' in agentStep) return agentStep;
  const boundTurns = countOf(record['boundTurns'], `${path}.boundTurns`);
  if ('problem' in boundTurns) return boundTurns;
  const readsTheCode = switchOf(record['readsTheCode'], `${path}.readsTheCode`);
  return 'problem' in readsTheCode ? readsTheCode : { value: { ...agentStep.value, boundTurns: boundTurns.value, readsTheCode: readsTheCode.value } };
}

function reviewerStepOf(value: unknown, path: string): Mapped<ReviewerStep> {
  const record = wholeRecordOf(value, path, REVIEWER_STEP_KEYS);
  return 'problem' in record ? record : reviewerStepFieldsOf(record.value, path);
}

/** The storage's id is any name; whether it is installed on this machine is judged where a version is stored, never where one is read. */
function ticketArtifactStorageOf(value: unknown, path: string): Mapped<TicketArtifactStorageChoice> {
  const record = wholeRecordOf(value, path, TICKET_ARTIFACT_STORAGE_KEYS);
  if ('problem' in record) return record;
  const { adapterId } = record.value;
  return textIsPresent(adapterId) ? { value: { adapterId } } : problemOf({ code: 'not-a-non-blank-text', field: `${path}.adapterId` });
}

function reReviewStepOf(value: unknown, path: string): Mapped<ReReviewStep> {
  const record = wholeRecordOf(value, path, RE_REVIEW_STEP_KEYS);
  if ('problem' in record) return record;
  const reviewerStep = reviewerStepFieldsOf(record.value, path);
  if ('problem' in reviewerStep) return reviewerStep;
  const threshold = countOf(record.value['thresholdLines'], `${path}.thresholdLines`);
  return 'problem' in threshold ? threshold : { value: { ...reviewerStep.value, thresholdLines: threshold.value } };
}

function approvalEntryOf<Kind extends ApprovalEntry['kind']>(value: unknown, path: string, kinds: readonly Kind[]): Mapped<Extract<ApprovalEntry, { kind: Kind }>> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, kinds);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, APPROVAL_ENTRY_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value !== 'delivered-file') return { value: { kind: kind.value } as Extract<ApprovalEntry, { kind: Kind }> };
  const { fileName } = record.value;
  if (typeof fileName !== 'string' || !DeliversMatchingUtil.fileNameIsWellFormed(fileName)) return problemOf({ code: 'not-a-file-name', field: `${path}.fileName` });
  return { value: { kind: kind.value, fileName } as Extract<ApprovalEntry, { kind: Kind }> };
}

/** Both lists and "Show me", refused where the constitution is to be signed off, an entry is in both lists, or nothing is to be signed off. */
function approvalListsOf<Kind extends ApprovalEntry['kind']>(
  record: Record<string, unknown>,
  path: string,
  options: { kinds: readonly Kind[]; signsOffAFixedRow: boolean },
): Mapped<ApprovalLists<Extract<ApprovalEntry, { kind: Kind }>>> {
  const entryOf = (item: unknown, itemPath: string): Mapped<Extract<ApprovalEntry, { kind: Kind }>> => approvalEntryOf(item, itemPath, options.kinds);
  const mustSignOff = listOf(record['mustSignOff'], `${path}.mustSignOff`, entryOf);
  if ('problem' in mustSignOff) return mustSignOff;
  const alsoSee = listOf(record['alsoSee'], `${path}.alsoSee`, entryOf);
  if ('problem' in alsoSee) return alsoSee;
  const showMe = wordOf(record['showMe'], `${path}.showMe`, SHOW_ME_CHOICES);
  if ('problem' in showMe) return showMe;
  const lists = { mustSignOff: mustSignOff.value, alsoSee: alsoSee.value, showMe: showMe.value };
  const problem = ApprovalRulesUtil.listsProblemOf(lists, path, { signsOffAFixedRow: options.signsOffAFixedRow });
  return problem === null ? { value: lists } : problemOf(problem);
}

function stepApprovalListsOf(record: Record<string, unknown>, path: string, signsOffAFixedRow: boolean): Mapped<ApprovalLists<StepApprovalEntry>> {
  return approvalListsOf(record, path, { kinds: STEP_APPROVAL_ENTRY_KINDS, signsOffAFixedRow });
}

function switchableApprovalStepOf(value: unknown, path: string): Mapped<SwitchableApprovalStep> {
  const record = wholeRecordOf(value, path, SWITCHABLE_APPROVAL_KEYS);
  if ('problem' in record) return record;
  const name = stepNameOf(record.value['name'], path);
  if ('problem' in name) return name;
  const enabled = switchOf(record.value['enabled'], `${path}.enabled`);
  if ('problem' in enabled) return enabled;
  const lists = stepApprovalListsOf(record.value, path, false);
  return 'problem' in lists ? lists : { value: { name: name.value, enabled: enabled.value, ...lists.value } };
}

/** Its fixed row, the code, is always signed off, so its own list may be empty; its threshold for asking again is a count. */
function codeApprovalStepOf(value: unknown, path: string): Mapped<CodeApprovalStep> {
  const record = wholeRecordOf(value, path, CODE_APPROVAL_KEYS);
  if ('problem' in record) return record;
  const name = stepNameOf(record.value['name'], path);
  if ('problem' in name) return name;
  const lists = stepApprovalListsOf(record.value, path, true);
  if ('problem' in lists) return lists;
  const threshold = countOf(record.value['askedAgainAfterMergeThresholdLines'], `${path}.askedAgainAfterMergeThresholdLines`);
  return 'problem' in threshold ? threshold : { value: { name: name.value, ...lists.value, askedAgainAfterMergeThresholdLines: threshold.value } };
}

/** Each placed id names a defined gate, once in the step; the same gate may be placed in other steps. */
function placedGateIdsOf(value: unknown, path: string, gateIds: readonly GateId[]): Mapped<GateId[]> {
  if (!Array.isArray(value)) return problemOf({ code: 'not-a-list', field: path });
  const placed: GateId[] = [];
  for (const [index, placedValue] of value.entries()) {
    const identifier = identifierOf(placedValue, `${path}[${index}]`, 'gates');
    if ('problem' in identifier) return identifier;
    const gateId = identifier.value;
    if (!gateIds.includes(gateId)) return problemOf({ code: 'names-no-gate', field: path, name: gateId });
    if (placed.includes(gateId)) return problemOf({ code: 'names-twice', field: path, name: gateId });
    placed.push(gateId);
  }
  return { value: placed };
}

/** A red returns the work at most a count of times, or waits for User. */
function gateFailureActionOf(value: unknown, path: string): Mapped<GateFailureAction> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, GATE_FAILURE_ACTION_KINDS);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, GATE_FAILURE_ACTION_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value === 'halts-for-you') return { value: { kind: kind.value } };
  const atMostTimes = countOf(record.value['atMostTimes'], `${path}.atMostTimes`);
  return 'problem' in atMostTimes ? atMostTimes : { value: { kind: kind.value, atMostTimes: atMostTimes.value } };
}

/** The fields every gate step holds, read from a record whose keys its kind of step has already judged. */
function gateStepFieldsOf(record: Record<string, unknown>, path: string, gateIds: readonly GateId[]): Mapped<GateStep> {
  const name = stepNameOf(record['name'], path);
  if ('problem' in name) return name;
  const placedGateIds = placedGateIdsOf(record['placedGateIds'], `${path}.placedGateIds`, gateIds);
  if ('problem' in placedGateIds) return placedGateIds;
  const whenAGateFails = gateFailureActionOf(record['whenAGateFails'], `${path}.whenAGateFails`);
  return 'problem' in whenAGateFails ? whenAGateFails : { value: { name: name.value, placedGateIds: placedGateIds.value, whenAGateFails: whenAGateFails.value } };
}

function gateStepOf(value: unknown, path: string, gateIds: readonly GateId[]): Mapped<SwitchableGateStep> {
  const record = wholeRecordOf(value, path, SWITCHABLE_GATE_STEP_KEYS);
  if ('problem' in record) return record;
  const gateStep = gateStepFieldsOf(record.value, path, gateIds);
  if ('problem' in gateStep) return gateStep;
  const enabled = switchOf(record.value['enabled'], `${path}.enabled`);
  return 'problem' in enabled ? enabled : { value: { ...gateStep.value, enabled: enabled.value } };
}

function airlockMergeStepOf(value: unknown, path: string, gateIds: readonly GateId[]): Mapped<AirlockMergeStep> {
  const record = wholeRecordOf(value, path, AIRLOCK_MERGE_KEYS);
  if ('problem' in record) return record;
  const gateStep = gateStepFieldsOf(record.value, path, gateIds);
  if ('problem' in gateStep) return gateStep;
  const runMergeGates = switchOf(record.value['runMergeGates'], `${path}.runMergeGates`);
  if ('problem' in runMergeGates) return runMergeGates;
  const threshold = countOf(record.value['reReviewAfterConflictThresholdLines'], `${path}.reReviewAfterConflictThresholdLines`);
  return 'problem' in threshold ? threshold : { value: { ...gateStep.value, runMergeGates: runMergeGates.value, reReviewAfterConflictThresholdLines: threshold.value } };
}

function definedGateOf(value: unknown, path: string): Mapped<GateDefinition> {
  const record = wholeRecordOf(value, path, GATE_DEFINITION_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const gateId = identifierOf(fields['gateId'], `${path}.gateId`, 'gates');
  if ('problem' in gateId) return gateId;
  const name = stepNameOf(fields['name'], path);
  if ('problem' in name) return name;
  const folder = nullableFolderOf(fields['folder'], `${path}.folder`);
  if ('problem' in folder) return folder;
  const command = commandOf(fields['command'], path);
  if ('problem' in command) return command;
  const fixCommand = nullableCommandOf(fields['fixCommand'], `${path}.fixCommand`);
  if ('problem' in fixCommand) return fixCommand;
  const network = networkReachOf(fields['network'], `${path}.network`);
  if ('problem' in network) return network;
  const writesOutsideWorktree = nonBlankTextsOf(fields['writesOutsideWorktree'], `${path}.writesOutsideWorktree`);
  if ('problem' in writesOutsideWorktree) return writesOutsideWorktree;
  // A relative folder would resolve against wherever Hephaestus runs.
  if (!writesOutsideWorktree.value.every(PathNestingUtil.wirePathIsWellFormed)) return problemOf({ code: 'holds-a-relative-folder', field: `${path}.writesOutsideWorktree` });
  const definedBy = nonBlankTextsOf(fields['definedBy'], `${path}.definedBy`);
  if ('problem' in definedBy) return definedBy;
  const forgeOnly = switchOf(fields['forgeOnly'], `${path}.forgeOnly`);
  if ('problem' in forgeOnly) return forgeOnly;
  return {
    value: {
      gateId:                gateId.value,
      name:                  name.value,
      folder:                folder.value,
      command:               command.value,
      fixCommand:            fixCommand.value,
      network:               network.value,
      writesOutsideWorktree: writesOutsideWorktree.value,
      definedBy:             definedBy.value,
      forgeOnly:             forgeOnly.value,
    },
  };
}

function prepareStepOf(value: unknown, path: string): Mapped<PrepareStep> {
  const record = wholeRecordOf(value, path, PREPARE_STEP_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const prepareStepId = identifierOf(fields['prepareStepId'], `${path}.prepareStepId`, 'prepareSteps');
  if ('problem' in prepareStepId) return prepareStepId;
  const name = stepNameOf(fields['name'], path);
  if ('problem' in name) return name;
  const folder = nullableFolderOf(fields['folder'], `${path}.folder`);
  if ('problem' in folder) return folder;
  const command = commandOf(fields['command'], path);
  if ('problem' in command) return command;
  const network = networkReachOf(fields['network'], `${path}.network`);
  if ('problem' in network) return network;
  return {
    value: {
      prepareStepId: prepareStepId.value, name: name.value, folder: folder.value, command: command.value, network: network.value,
    },
  };
}

function contextEntryOf(value: unknown, path: string): Mapped<ContextEntry> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, CONTEXT_ENTRY_KINDS);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, CONTEXT_ENTRY_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value === 'constitution') return { value: { kind: kind.value } };
  if (kind.value === 'kept-by-forge') {
    const file = wordOf(record.value['file'], `${path}.file`, KEPT_BY_FORGE_FILES);
    return 'problem' in file ? file : { value: { kind: kind.value, file: file.value } };
  }
  const { fileName } = record.value;
  if (typeof fileName !== 'string' || !DeliversMatchingUtil.fileNameIsWellFormed(fileName)) return problemOf({ code: 'not-a-file-name', field: `${path}.fileName` });
  return { value: { kind: kind.value, fileName } };
}

function whenItSaysNoOf(value: unknown, path: string): Mapped<WhenItSaysNo> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const kind = wordOf(value['kind'], `${path}.kind`, WHEN_IT_SAYS_NO_KINDS);
  if ('problem' in kind) return kind;
  const record = wholeRecordOf(value, path, WHEN_IT_SAYS_NO_KEYS_OF_KIND[kind.value]);
  if ('problem' in record) return record;
  if (kind.value !== 'returns-the-work') return { value: { kind: kind.value } };
  const atMostTimes = countOf(record.value['atMostTimes'], `${path}.atMostTimes`);
  return 'problem' in atMostTimes ? atMostTimes : { value: { kind: kind.value, atMostTimes: atMostTimes.value } };
}

/** Each a variable name, named once. */
function secretsOf(value: unknown, path: string): Mapped<string[]> {
  const names = nonBlankTextsOf(value, path);
  if ('problem' in names) return names;
  const notAName = names.value.find((name) => !VARIABLE_NAME_PATTERN.test(name));
  if (notAName !== undefined) return problemOf({ code: 'not-a-variable-name', field: path, name: notAName });
  const repeated = names.value.find((name, index) => names.value.indexOf(name) !== index);
  return repeated === undefined ? names : problemOf({ code: 'names-twice', field: path, name: repeated });
}

function agentHookOf(record: Record<string, unknown>, path: string, shared: Pick<AgentHook, 'hookId' | 'name' | 'delivers' | 'network' | 'whenItSaysNo'>): Mapped<AgentHook> {
  const { model, effort } = record;
  if (!(typeof model === 'string' && VocabularyUtil.agentModelIsKnown(model))) return problemOf({ code: 'not-a-known-model', field: `${path}.model` });
  if (!(typeof effort === 'string' && VocabularyUtil.agentEffortIsKnown(effort))) return problemOf({ code: 'not-a-known-effort', field: `${path}.effort` });
  const context = listOf(record['context'], `${path}.context`, contextEntryOf);
  if ('problem' in context) return context;
  const codeAccess = wordOf(record['codeAccess'], `${path}.codeAccess`, AGENT_HOOK_CODE_ACCESSES);
  if ('problem' in codeAccess) return codeAccess;
  const boundTurns = countOf(record['boundTurns'], `${path}.boundTurns`);
  if ('problem' in boundTurns) return boundTurns;
  return {
    value: {
      hookId:       shared.hookId,
      name:         shared.name,
      workDoneBy:   'agent',
      model,
      effort,
      context:      context.value,
      codeAccess:   codeAccess.value,
      delivers:     shared.delivers,
      network:      shared.network,
      boundTurns:   boundTurns.value,
      whenItSaysNo: shared.whenItSaysNo,
    },
  };
}

function scriptHookOf(record: Record<string, unknown>, path: string, shared: Pick<ScriptHook, 'hookId' | 'name' | 'delivers' | 'network' | 'whenItSaysNo'>): Mapped<ScriptHook> {
  const command = commandOf(record['command'], path);
  if ('problem' in command) return command;
  const reads = listOf(record['reads'], `${path}.reads`, contextEntryOf);
  if ('problem' in reads) return reads;
  const codeAccess = wordOf(record['codeAccess'], `${path}.codeAccess`, SCRIPT_HOOK_CODE_ACCESSES);
  if ('problem' in codeAccess) return codeAccess;
  const boundMinutes = countOf(record['boundMinutes'], `${path}.boundMinutes`);
  if ('problem' in boundMinutes) return boundMinutes;
  const secrets = secretsOf(record['secrets'], `${path}.secrets`);
  if ('problem' in secrets) return secrets;
  return {
    value: {
      hookId:       shared.hookId,
      name:         shared.name,
      workDoneBy:   'script',
      command:      command.value,
      reads:        reads.value,
      codeAccess:   codeAccess.value,
      delivers:     shared.delivers,
      network:      shared.network,
      boundMinutes: boundMinutes.value,
      secrets:      secrets.value,
      whenItSaysNo: shared.whenItSaysNo,
    },
  };
}

/** A hook done by User: an approval's lists, which may also name the code. */
function signOffHookOf(value: Record<string, unknown>, path: string): Mapped<SignOffHook> {
  const record = wholeRecordOf(value, path, SIGN_OFF_HOOK_KEYS);
  if ('problem' in record) return record;
  const hookId = identifierOf(record.value['hookId'], `${path}.hookId`, 'hooks');
  if ('problem' in hookId) return hookId;
  const name = stepNameOf(record.value['name'], path);
  if ('problem' in name) return name;
  const lists = approvalListsOf(record.value, path, { kinds: APPROVAL_ENTRY_KINDS, signsOffAFixedRow: false });
  return 'problem' in lists ? lists : {
    value: {
      hookId: hookId.value, name: name.value, workDoneBy: 'you', ...lists.value,
    },
  };
}

/** A hook of its kind of work, judged where it stands; an agent hook that holds secrets is refused by name, as none ever reaches it. */
function hookOf(value: unknown, path: string, hookPoint: HookPointName): Mapped<HookAtAHookPoint> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return problemOf({ code: 'not-an-object', field: path });
  const workDoneBy = wordOf(value['workDoneBy'], `${path}.workDoneBy`, HOOK_WORK_DONE_BY);
  if ('problem' in workDoneBy) return workDoneBy;
  if (workDoneBy.value === 'you') {
    const signOffHook = signOffHookOf(value, path);
    if ('problem' in signOffHook) return signOffHook;
    const signOffPlacementProblem = HookRulesUtil.placementProblemOf(signOffHook.value, hookPoint, path);
    return signOffPlacementProblem === null ? signOffHook : problemOf(signOffPlacementProblem);
  }
  if (workDoneBy.value === 'agent' && Object.hasOwn(value, 'secrets')) return problemOf({ code: 'secret-to-an-agent-hook', field: `${path}.secrets` });
  const record = wholeRecordOf(value, path, workDoneBy.value === 'agent' ? AGENT_HOOK_KEYS : SCRIPT_HOOK_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const hookId = identifierOf(fields['hookId'], `${path}.hookId`, 'hooks');
  if ('problem' in hookId) return hookId;
  const name = stepNameOf(fields['name'], path);
  if ('problem' in name) return name;
  const delivers = listOf(fields['delivers'], `${path}.delivers`, deliversEntryOf);
  if ('problem' in delivers) return delivers;
  const network = networkReachOf(fields['network'], `${path}.network`);
  if ('problem' in network) return network;
  const whenItSaysNo = whenItSaysNoOf(fields['whenItSaysNo'], `${path}.whenItSaysNo`);
  if ('problem' in whenItSaysNo) return whenItSaysNo;
  const shared = {
    hookId: hookId.value, name: name.value, delivers: delivers.value, network: network.value, whenItSaysNo: whenItSaysNo.value,
  };
  const hook = workDoneBy.value === 'agent' ? agentHookOf(fields, path, shared) : scriptHookOf(fields, path, shared);
  if ('problem' in hook) return hook;
  const placementProblem = HookRulesUtil.placementProblemOf(hook.value, hookPoint, path);
  return placementProblem === null ? hook : problemOf(placementProblem);
}

/** Every hook point's list, a dormant one's too; an identifier names one hook across all of them. */
function hookPointsOf(value: unknown, path: string): Mapped<HookPointLists> {
  const record = wholeRecordOf(value, path, HOOK_POINT_NAMES);
  if ('problem' in record) return record;
  const lists: Partial<HookPointLists> = {};
  for (const hookPoint of HOOK_POINT_NAMES) {
    const hooks = listOf(record.value[hookPoint], `${path}.${hookPoint}`, (item, itemPath) => hookOf(item, itemPath, hookPoint));
    if ('problem' in hooks) return hooks;
    lists[hookPoint] = hooks.value;
  }
  const complete = lists as HookPointLists;
  const identifiers = HOOK_POINT_NAMES.flatMap((hookPoint) => complete[hookPoint].map((hook) => hook.hookId));
  const repeated = identifiers.find((identifier, index) => identifiers.indexOf(identifier) !== index);
  return repeated === undefined ? { value: complete } : problemOf({ code: 'holds-an-identifier-twice', field: path, identifier: repeated });
}

/** Names may repeat; an identifier names one row. */
function identifiedListOf<Item>(value: unknown, path: string, itemOf: (item: unknown, itemPath: string) => Mapped<Item>, identifierOfItem: (item: Item) => string): Mapped<Item[]> {
  const items = listOf(value, path, itemOf);
  if ('problem' in items) return items;
  const identifiers = items.value.map(identifierOfItem);
  const repeated    = identifiers.find((identifier, index) => identifiers.indexOf(identifier) !== index);
  return repeated === undefined ? items : problemOf({ code: 'holds-an-identifier-twice', field: path, identifier: repeated });
}

function ticketPhaseOf(value: unknown, path: string): Mapped<TicketPhase> {
  const record = wholeRecordOf(value, path, TICKET_PHASE_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const route = wordOf(fields['route'], `${path}.route`, TICKET_ROUTES);
  if ('problem' in route) return route;
  const spec = documentAgentStepOf(fields['spec'], `${path}.spec`);
  if ('problem' in spec) return spec;
  const specApproval = switchableApprovalStepOf(fields['specApproval'], `${path}.specApproval`);
  if ('problem' in specApproval) return specApproval;
  const plan = planAgentStepOf(fields['plan'], `${path}.plan`);
  if ('problem' in plan) return plan;
  const planApproval = switchableApprovalStepOf(fields['planApproval'], `${path}.planApproval`);
  if ('problem' in planApproval) return planApproval;
  const ticket = documentAgentStepOf(fields['ticket'], `${path}.ticket`);
  if ('problem' in ticket) return ticket;
  const ticketApproval = switchableApprovalStepOf(fields['ticketApproval'], `${path}.ticketApproval`);
  if ('problem' in ticketApproval) return ticketApproval;
  return {
    value: {
      route:          route.value,
      spec:           spec.value,
      specApproval:   specApproval.value,
      plan:           plan.value,
      planApproval:   planApproval.value,
      ticket:         ticket.value,
      ticketApproval: ticketApproval.value,
    },
  };
}

function buildPhaseOf(value: unknown, path: string, gateIds: readonly GateId[]): Mapped<BuildPhase> {
  const record = wholeRecordOf(value, path, BUILD_PHASE_KEYS);
  if ('problem' in record) return record;
  const builder = builderStepOf(record.value['builder'], `${path}.builder`);
  if ('problem' in builder) return builder;
  const buildGates = gateStepOf(record.value['buildGates'], `${path}.buildGates`, gateIds);
  return 'problem' in buildGates ? buildGates : { value: { builder: builder.value, buildGates: buildGates.value } };
}

function reviewPhaseOf(value: unknown, path: string, gateIds: readonly GateId[]): Mapped<ReviewPhase> {
  const record = wholeRecordOf(value, path, REVIEW_PHASE_KEYS);
  if ('problem' in record) return record;
  const enabled = switchOf(record.value['enabled'], `${path}.enabled`);
  if ('problem' in enabled) return enabled;
  const reviewGates = gateStepOf(record.value['reviewGates'], `${path}.reviewGates`, gateIds);
  if ('problem' in reviewGates) return reviewGates;
  const reviewer = reviewerStepOf(record.value['reviewer'], `${path}.reviewer`);
  if ('problem' in reviewer) return reviewer;
  const reReview = reReviewStepOf(record.value['reReview'], `${path}.reReview`);
  if ('problem' in reReview) return reReview;
  return {
    value: {
      enabled: enabled.value, reviewGates: reviewGates.value, reviewer: reviewer.value, reReview: reReview.value,
    },
  };
}

function mergePhaseOf(value: unknown, path: string, gateIds: readonly GateId[]): Mapped<MergePhase> {
  const record = wholeRecordOf(value, path, MERGE_PHASE_KEYS);
  if ('problem' in record) return record;
  const codeApprover = wordOf(record.value['codeApprover'], `${path}.codeApprover`, CODE_APPROVERS);
  if ('problem' in codeApprover) return codeApprover;
  const codeApproval = codeApprovalStepOf(record.value['codeApproval'], `${path}.codeApproval`);
  if ('problem' in codeApproval) return codeApproval;
  const airlockMerge = airlockMergeStepOf(record.value['airlockMerge'], `${path}.airlockMerge`, gateIds);
  if ('problem' in airlockMerge) return airlockMerge;
  return { value: { codeApprover: codeApprover.value, codeApproval: codeApproval.value, airlockMerge: airlockMerge.value } };
}

function definitionOf(value: unknown, path: string): Mapped<PipelineDefinition> {
  const record = wholeRecordOf(value, path, DEFINITION_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const gates = identifiedListOf(fields['gates'], `${path}.gates`, definedGateOf, (gate) => gate.gateId);
  if ('problem' in gates) return gates;
  const prepareSteps = identifiedListOf(fields['prepareSteps'], `${path}.prepareSteps`, prepareStepOf, (step) => step.prepareStepId);
  if ('problem' in prepareSteps) return prepareSteps;
  const gateIds = gates.value.map((gate) => gate.gateId);
  const ticketPhase = ticketPhaseOf(fields['ticketPhase'], `${path}.ticketPhase`);
  if ('problem' in ticketPhase) return ticketPhase;
  const buildPhase = buildPhaseOf(fields['buildPhase'], `${path}.buildPhase`, gateIds);
  if ('problem' in buildPhase) return buildPhase;
  const reviewPhase = reviewPhaseOf(fields['reviewPhase'], `${path}.reviewPhase`, gateIds);
  if ('problem' in reviewPhase) return reviewPhase;
  const mergePhase = mergePhaseOf(fields['mergePhase'], `${path}.mergePhase`, gateIds);
  if ('problem' in mergePhase) return mergePhase;
  const hookPoints = hookPointsOf(fields['hookPoints'], `${path}.hookPoints`);
  if ('problem' in hookPoints) return hookPoints;
  const ticketArtifactStorage = ticketArtifactStorageOf(fields['ticketArtifactStorage'], `${path}.ticketArtifactStorage`);
  if ('problem' in ticketArtifactStorage) return ticketArtifactStorage;
  const definition: PipelineDefinition = {
    ticketPhase:           ticketPhase.value,
    buildPhase:            buildPhase.value,
    reviewPhase:           reviewPhase.value,
    mergePhase:            mergePhase.value,
    hookPoints:            hookPoints.value,
    gates:                 gates.value,
    prepareSteps:          prepareSteps.value,
    ticketArtifactStorage: ticketArtifactStorage.value,
  };
  const hookDeliversProblem = HookRulesUtil.deliversProblemOf(definition);
  return hookDeliversProblem === null ? { value: definition } : problemOf(hookDeliversProblem);
}

/**
 * A stored definition, of a version or of the draft, mapped whole or refused with its first problem; `path` names the key that holds it,
 * so each problem names its field in the stored file.
 */
function definitionReadingOf(value: unknown, path: string): PipelineDefinitionReading {
  const definition = definitionOf(value, path);
  return 'problem' in definition ? { verdict: 'malformed', problem: definition.problem } : { verdict: 'readable', definition: definition.value };
}

function issuedCountOf(value: unknown, path: string): Mapped<number> {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return problemOf({ code: 'not-a-whole-number-of-at-least', field: path, lowest: 0 });
  return { value };
}

/** The counters cover every identifier the definition holds, so the next one issued is given to nothing yet. */
function identifiersIssuedOf(value: unknown, path: string, definition: Readonly<PipelineDefinition>): Mapped<IssuedIdentifiers> {
  const record = wholeRecordOf(value, path, ISSUED_IDENTIFIER_KEYS);
  if ('problem' in record) return record;
  const hooks = issuedCountOf(record.value['hooks'], `${path}.hooks`);
  if ('problem' in hooks) return hooks;
  const gates = issuedCountOf(record.value['gates'], `${path}.gates`);
  if ('problem' in gates) return gates;
  const prepareSteps = issuedCountOf(record.value['prepareSteps'], `${path}.prepareSteps`);
  if ('problem' in prepareSteps) return prepareSteps;
  const issued: IssuedIdentifiers = { hooks: hooks.value, gates: gates.value, prepareSteps: prepareSteps.value };
  const held: [keyof IssuedIdentifiers, string][] = [
    ...definition.gates.map((gate): [keyof IssuedIdentifiers, string] => ['gates', gate.gateId]),
    ...definition.prepareSteps.map((step): [keyof IssuedIdentifiers, string] => ['prepareSteps', step.prepareStepId]),
    ...HOOK_POINT_NAMES.flatMap((hookPoint) => definition.hookPoints[hookPoint].map((hook): [keyof IssuedIdentifiers, string] => ['hooks', hook.hookId])),
  ];
  const notIssued = held.find(([counter, identifier]) => (PipelineDefinitionUtil.numberOfIdentifier(identifier, counter) ?? 0) > issued[counter]);
  if (notIssued === undefined) return { value: issued };
  const [counter, identifier] = notIssued;
  return problemOf({
    code: 'identifier-not-issued', field: `${path}.${counter}`, identifier, issuedNumber: issued[counter]
  });
}

/** The counters of a version or the draft, read against the definition stored beside them. */
function identifiersIssuedReadingOf(
  value: unknown, path: string, definition: Readonly<PipelineDefinition>,
): { verdict: 'readable'; identifiersIssued: IssuedIdentifiers } | { verdict: 'malformed'; problem: PipelineProblem } {
  const issued = identifiersIssuedOf(value, path, definition);
  return 'problem' in issued ? { verdict: 'malformed', problem: issued.problem } : { verdict: 'readable', identifiersIssued: issued.value };
}

/** One of a lower format is `older`, a higher one malformed; the settings keep the checks they had in `pipeline.json`. */
function boardSettingsReadingOf(document: unknown): BoardSettingsReading {
  if (!JsonRecordUtil.valueIsAPlainObject(document)) return { verdict: 'malformed', problem: { code: 'not-a-json-object' } };
  const { formatVersion } = document;
  if (formatVersion === undefined) return { verdict: 'older' };
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion)) return { verdict: 'malformed', problem: { code: 'not-a-whole-number', field: 'formatVersion' } };
  if (formatVersion < BOARD_SETTINGS_FORMAT_VERSION) return { verdict: 'older' };
  if (formatVersion > BOARD_SETTINGS_FORMAT_VERSION) {
    return {
      verdict: 'malformed',
      problem: {
        code: 'newer-format', field: 'formatVersion', storedVersion: formatVersion, readVersion: BOARD_SETTINGS_FORMAT_VERSION
      },
    };
  }
  const unknownKey = Object.keys(document).find((key) => !(BOARD_SETTINGS_KEYS as readonly string[]).includes(key));
  if (unknownKey !== undefined) return { verdict: 'malformed', problem: { code: 'unknown-board-settings-key', key: unknownKey, knownKeys: BOARD_SETTINGS_KEYS } };
  const billing = billingOf(document['billing']);
  if ('problem' in billing) return { verdict: 'malformed', problem: billing.problem };
  const agent = agentOf(document['agent']);
  if ('problem' in agent) return { verdict: 'malformed', problem: agent.problem };
  const tools = toolsOf(document['tools']);
  if ('problem' in tools) return { verdict: 'malformed', problem: tools.problem };
  const assistant = assistantOf(document['assistant']);
  if ('problem' in assistant) return { verdict: 'malformed', problem: assistant.problem };
  const reach = repositoryPathsOf(document['reach'], 'reach');
  if ('problem' in reach) return { verdict: 'malformed', problem: reach.problem };
  return {
    verdict:       'readable',
    boardSettings: {
      formatVersion: BOARD_SETTINGS_FORMAT_VERSION,
      ...(billing.value === undefined ? {} : { billing: billing.value }),
      ...(agent.value === undefined ? {} : { agent: agent.value }),
      ...(tools.value === undefined ? {} : { tools: tools.value }),
      ...(assistant.value === undefined ? {} : { assistant: assistant.value }),
      ...(reach.value === undefined ? {} : { reach: reach.value }),
    },
  };
}

export const PipelineFile = Object.freeze({
  contentsOf,
  documentReadingOf,
  storedDocumentOf,
  billingOf,
  agentOf,
  definitionReadingOf,
  identifiersIssuedReadingOf,
  boardSettingsReadingOf,
});
