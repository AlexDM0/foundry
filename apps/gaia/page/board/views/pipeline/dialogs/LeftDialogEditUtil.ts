/**
 * The edit a dialog left for the editor of its instructions, as the forge keeps it: the forge checks only its kind, so a field is read only
 * where it holds a value of its type, and a record in another shape opens the dialog as the pipeline defines it.
 */
import type {
  BoardAgentStepKeyDocument,
  BoardDeliversEntryDocument,
  BoardHookFieldsDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardHookRulesDocument,
  BoardHowThePlanIsMadeDocument,
  BoardPipelineDraftEditDocument,
  BoardStepContextEntryDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardAgentEffort, BoardAgentModel } from '../../../../@types/board/BoardVocabulary.ts';

type LeftEdit = Readonly<Record<string, unknown>>;

type AgentStepSave = Extract<BoardPipelineDraftEditDocument, { readonly kind: 'save-agent-step' }>;

/** The fields of a left "Save" of an agent step that hold a value of their type; a field that does not is left out. */
export type LeftAgentStepFields = Partial<{ -readonly [Field in keyof Omit<AgentStepSave, 'kind' | 'stepKey'>]: NonNullable<AgentStepSave[Field]> }>;

function holdsARecord(value: unknown): value is LeftEdit {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function holdsText(value: unknown): value is string {
  return typeof value === 'string';
}

function holdsAWholeNumber(value: unknown): value is number {
  return Number.isInteger(value);
}

/** An entry of a Context, Reads or sign-off list, or a choice such as a network: a record named by its kind. */
function holdsAKindedRecord(value: unknown): value is LeftEdit {
  return holdsARecord(value) && holdsText(value['kind']);
}

function holdsADeliversEntry(value: unknown): boolean {
  return holdsARecord(value) && holdsText(value['fileName']) && holdsAKindedRecord(value['expects']);
}

function holdsAListOf(value: unknown, holdsAnEntry: (entry: unknown) => boolean): value is readonly unknown[] {
  return Array.isArray(value) && value.every(holdsAnEntry);
}

function agentStepFieldsOf(unsavedEdit: LeftEdit, stepKey: BoardAgentStepKeyDocument): LeftAgentStepFields {
  if (unsavedEdit['kind'] !== 'save-agent-step' || unsavedEdit['stepKey'] !== stepKey) return {};
  const {
    name, model, effort, thresholdLines, turnsUntilFirstDelivery, howThePlanIsMade, boundTurns, readsTheCode, context, delivers
  } = unsavedEdit;
  const fields: LeftAgentStepFields = {};
  if (holdsText(name)) fields.name = name;
  // The forge judges a model, an effort and the plan's way when Save sends them, so the dialog shows each as it was left.
  if (holdsText(model)) fields.model = model as BoardAgentModel;
  if (holdsText(effort)) fields.effort = effort as BoardAgentEffort;
  if (holdsText(howThePlanIsMade)) fields.howThePlanIsMade = howThePlanIsMade as BoardHowThePlanIsMadeDocument;
  if (holdsAWholeNumber(thresholdLines)) fields.thresholdLines = thresholdLines;
  if (holdsAWholeNumber(turnsUntilFirstDelivery)) fields.turnsUntilFirstDelivery = turnsUntilFirstDelivery;
  if (holdsAWholeNumber(boundTurns)) fields.boundTurns = boundTurns;
  if (typeof readsTheCode === 'boolean') fields.readsTheCode = readsTheCode;
  if (holdsAListOf(context, holdsAKindedRecord)) fields.context = context as readonly BoardStepContextEntryDocument[];
  if (holdsAListOf(delivers, holdsADeliversEntry)) fields.delivers = delivers as readonly BoardDeliversEntryDocument[];
  return fields;
}

/** A value of the kind the rules' new hook holds in that field: a list of such entries, a record named by its kind, or the same type. */
function holdsTheKindOf(field: string, template: unknown, value: unknown): boolean {
  if (Array.isArray(template)) {
    if (field === 'delivers') return holdsAListOf(value, holdsADeliversEntry);
    return holdsAListOf(value, field === 'secrets' || field === 'domains' ? holdsText : holdsAKindedRecord);
  }
  if (!holdsARecord(template)) return typeof value === typeof template;
  // A network that reaches lists its domains, which the dialog draws.
  return holdsAKindedRecord(value) && (value['kind'] !== 'reaches' || holdsAListOf(value['domains'], holdsText));
}

/** A left hook's fields, when it has every field its kind of work has in the forge's rules; `null` otherwise. */
function wholeHookOf(hook: unknown, rules: BoardHookRulesDocument): BoardHookFieldsDocument | null {
  if (!holdsARecord(hook) || !holdsText(hook['name'])) return null;
  const templates: Readonly<Record<string, object>> = { agent: rules.newAgentHook, script: rules.newScriptHook, you: rules.newSignOffHook };
  const { workDoneBy } = hook;
  const template = holdsText(workDoneBy) && Object.hasOwn(templates, workDoneBy) ? templates[workDoneBy] : undefined;
  if (template === undefined) return null;
  const holdsEveryField = Object.entries(template).every(([field, value]) => Object.hasOwn(hook, field) && holdsTheKindOf(field, value, hook[field]));
  return holdsEveryField ? hook as unknown as BoardHookFieldsDocument : null;
}

/** The hook a left "Save" of the placed hook holds, when it has every field its kind of work has in the forge's rules; `null` otherwise. */
function hookFieldsOf(unsavedEdit: LeftEdit, hookId: BoardHookIdDocument, rules: BoardHookRulesDocument): BoardHookFieldsDocument | null {
  if (unsavedEdit['kind'] !== 'save-hook' || unsavedEdit['hookId'] !== hookId) return null;
  return wholeHookOf(unsavedEdit['hook'], rules);
}

/** The new hook a left "Add a hook" holds at its hook point, as `hookFieldsOf` reads a placed one's. */
function addedHookFieldsOf(unsavedEdit: LeftEdit, hookPoint: BoardHookPointNameDocument, rules: BoardHookRulesDocument): BoardHookFieldsDocument | null {
  if (unsavedEdit['kind'] !== 'add-hook' || unsavedEdit['hookPoint'] !== hookPoint) return null;
  return wholeHookOf(unsavedEdit['hook'], rules);
}

export const LeftDialogEditUtil = Object.freeze({
  agentStepFieldsOf,
  hookFieldsOf,
  addedHookFieldsOf,
});
