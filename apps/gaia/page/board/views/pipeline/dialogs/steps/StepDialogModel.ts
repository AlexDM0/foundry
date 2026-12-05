/**
 * An agent step's dialog, pure: the fields each step has, the form it opens with, the one edit its Save sends, what it refuses in place by
 * itself, where a refusal of the forge falls in it, why its primary waits, and the files its Context may add before the step and after it.
 */
import type {
  BoardAgentStepKeyDocument,
  BoardHowThePlanIsMadeDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardStepContextEntryDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardAgentEffort, BoardAgentModel } from '../../../../../@types/board/BoardVocabulary.ts';
import { CONSTITUTION_FILE_NAME }                 from '../../constants/ArtifactFileNames.ts';
import type { DeliveredFile }                     from '../../parts/DeliversField.tsx';
import { HookDialogModel, type ListedFile }       from '../HookDialogModel.ts';

export interface StepForm {
  readonly name:             string;
  readonly model:            BoardAgentModel;
  readonly effort:           BoardAgentEffort;
  readonly context:          readonly BoardStepContextEntryDocument[];
  readonly delivers:         readonly DeliveredFile[];
  /** Turns until the first delivery for Spec, Ticket and Plan; the session's turns for the builder and the reviewers. */
  readonly boundTurns:       number;
  readonly howThePlanIsMade: BoardHowThePlanIsMadeDocument;
  /** "A snapshot of the code". */
  readonly readsTheCode:     boolean;
  /** Re-review's "a fix is over … lines". */
  readonly thresholdLines:   number;
}

/** What a step's dialog draws beside the fields every agent step has. */
export interface StepShape {
  readonly subtitle:             string;
  /** The Ticket step keeps the model and effort the forge stores for it, so its dialog shows them and changes neither. */
  readonly choosesModel:         boolean;
  /** Spec, Ticket and Plan are bound only until they first deliver. */
  readonly boundsFirstDelivery:  boolean;
  readonly asksHowThePlanIsMade: boolean;
  readonly offersTheCode:        boolean;
  readonly hasThreshold:         boolean;
}

/** The parts of the dialog a refusal falls under; `step` is the step as a whole. */
export type StepFormField = 'name' | 'work' | 'howThePlanIsMade' | 'context' | 'readsTheCode' | 'delivers' | 'bound' | 'runsWhen' | 'step';

/** A refusal of the forge in the dialog: the field it falls under, the entry of a list, and the forge's sentence. */
export interface StepFieldRefusal {
  readonly field: StepFormField;
  readonly index: number | null;
  readonly text:  string;
}

/** What the dialog refuses by itself, before it sends anything. */
export interface StepLocalRefusals {
  readonly name?:    string;
  /** Per Delivers entry, its refusal, `undefined` where it stands. */
  readonly delivers: readonly (string | undefined)[];
}

/** The bound above which an agent's context may fill, as the quiet line under the field says. */
export const MANY_TURNS = 200;

export const AGENT_STEP_KEYS: readonly BoardAgentStepKeyDocument[] = ['spec', 'ticket', 'plan', 'builder', 'reviewer', 're-review'];

const ON_THE_SPEC_ROUTE = 'Ticket phase, on the Spec, then plan route';

function shape(subtitle: string, changes: Partial<StepShape> = {}): StepShape {
  return {
    subtitle, choosesModel: true, boundsFirstDelivery: false, asksHowThePlanIsMade: false, offersTheCode: false, hasThreshold: false, ...changes,
  };
}

const SHAPES: Readonly<Record<BoardAgentStepKeyDocument, StepShape>> = {
  'spec':      shape(ON_THE_SPEC_ROUTE, { boundsFirstDelivery: true }),
  'ticket':    shape('Ticket phase, on the Single ticket route', { boundsFirstDelivery: true, choosesModel: false }),
  'plan':      shape(ON_THE_SPEC_ROUTE, { boundsFirstDelivery: true, asksHowThePlanIsMade: true }),
  'builder':   shape('Build phase'),
  'reviewer':  shape('Review phase', { offersTheCode: true }),
  're-review': shape('Review phase', { offersTheCode: true, hasThreshold: true }),
};

const FORGE_FIELDS: Readonly<Record<string, StepFormField>> = {
  name:                    'name',
  model:                   'work',
  effort:                  'work',
  howThePlanIsMade:        'howThePlanIsMade',
  context:                 'context',
  readsTheCode:            'readsTheCode',
  delivers:                'delivers',
  turnsUntilFirstDelivery: 'bound',
  boundTurns:              'bound',
  thresholdLines:          'runsWhen',
};

const REFUSED_FIELD_REASONS: Readonly<Record<StepFormField, string>> = {
  name:             'Change the refused name to save',
  work:             'Change the refused model to save',
  howThePlanIsMade: 'Change the refused choice to save',
  context:          'Change the refused context to save',
  readsTheCode:     'Change the refused access to the code to save',
  delivers:         'Change the refused file name to save',
  bound:            'Change the refused bound to save',
  runsWhen:         'Change the refused threshold to save',
  step:             'Change the step to save',
};

/** A form of a step that holds no such field: the plan's way, the code and the threshold at their forge defaults, never sent. */
const UNHELD_FIELDS = { howThePlanIsMade: 'in-a-conversation-with-you', readsTheCode: false, thresholdLines: 1 } as const;

/** The form as a painted screen draws it: a bound typed, or a Delivers entry renamed. */
function paintedFormOf(
  form: StepForm,
  painted: { readonly boundTurns?: number; readonly renamedDelivery?: { readonly index: number; readonly fileName: string } } | undefined,
): StepForm {
  const renamed = painted?.renamedDelivery;
  return {
    ...form,
    ...(painted?.boundTurns === undefined ? {} : { boundTurns: painted.boundTurns }),
    ...(renamed === undefined ? {} : { delivers: form.delivers.map((file, i) => (i === renamed.index ? { ...file, fileName: renamed.fileName } : file)) }),
  };
}

function isAgentStepKey(rowKey: string): rowKey is BoardAgentStepKeyDocument {
  return (AGENT_STEP_KEYS as readonly string[]).includes(rowKey);
}

function shapeOf(stepKey: BoardAgentStepKeyDocument): StepShape {
  return SHAPES[stepKey];
}

function formOf(stepKey: BoardAgentStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument): StepForm {
  const { ticketPhase, buildPhase, reviewPhase } = definition;
  const shared = (step: (typeof ticketPhase)['spec'] | (typeof buildPhase)['builder']) => ({
    name: step.name, model: step.model, effort: step.effort, context: step.context, delivers: step.delivers.map(HookDialogModel.deliveredFileOf),
  });
  switch (stepKey) {
    case 'spec':
    case 'ticket':
      return { ...shared(ticketPhase[stepKey]), ...UNHELD_FIELDS, boundTurns: ticketPhase[stepKey].turnsUntilFirstDelivery };
    case 'plan':
      return {
        ...shared(ticketPhase.plan), ...UNHELD_FIELDS, boundTurns: ticketPhase.plan.turnsUntilFirstDelivery, howThePlanIsMade: ticketPhase.plan.howThePlanIsMade,
      };
    case 'builder':
      return { ...shared(buildPhase.builder), ...UNHELD_FIELDS, boundTurns: buildPhase.builder.boundTurns };
    case 'reviewer':
      return {
        ...shared(reviewPhase.reviewer), ...UNHELD_FIELDS, boundTurns: reviewPhase.reviewer.boundTurns, readsTheCode: reviewPhase.reviewer.readsTheCode,
      };
    default: {
      const { reReview } = reviewPhase;
      return {
        ...shared(reReview),
        boundTurns:       reReview.boundTurns,
        howThePlanIsMade: UNHELD_FIELDS.howThePlanIsMade,
        readsTheCode:     reReview.readsTheCode,
        thresholdLines:   reReview.thresholdLines,
      };
    }
  }
}

type AgentStepSave = Extract<BoardPipelineDraftEditDocument, { readonly kind: 'save-agent-step' }>;

/** The form a dialog left for the editor of its instructions held: the edit its Save would have sent, else the step as defined. */
function formOfLeftEdit(stepKey: BoardAgentStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument, unsavedEdit: Readonly<Record<string, unknown>>): StepForm {
  const form = formOf(stepKey, definition);
  if (unsavedEdit['kind'] !== 'save-agent-step' || unsavedEdit['stepKey'] !== stepKey) return form;
  // The forge kept the edit this dialog sent as it left, so it has the shape of a Save of this step.
  const left = unsavedEdit as unknown as AgentStepSave;
  return {
    ...form,
    name:       left.name,
    ...(left.context === null ? {} : { context: left.context }),
    ...(left.delivers === null ? {} : { delivers: left.delivers.map(HookDialogModel.deliveredFileOf) }),
    ...(left.model === null ? {} : { model: left.model }),
    ...(left.effort === null ? {} : { effort: left.effort }),
    ...(left.thresholdLines === null ? {} : { thresholdLines: left.thresholdLines }),
    ...(left.howThePlanIsMade === null ? {} : { howThePlanIsMade: left.howThePlanIsMade }),
    ...(left.readsTheCode === null ? {} : { readsTheCode: left.readsTheCode }),
    boundTurns: left.turnsUntilFirstDelivery ?? left.boundTurns ?? form.boundTurns,
  };
}

/** The one edit Save sends: every field the step holds, and `null` for each it does not. */
function editOf(stepKey: BoardAgentStepKeyDocument, form: StepForm): BoardPipelineDraftEditDocument {
  const stepShape = shapeOf(stepKey);
  return {
    kind:                    'save-agent-step',
    stepKey,
    name:                    form.name.trim(),
    model:                   stepShape.choosesModel ? form.model : null,
    effort:                  stepShape.choosesModel ? form.effort : null,
    thresholdLines:          stepShape.hasThreshold ? form.thresholdLines : null,
    context:                 form.context,
    delivers:                form.delivers.map(HookDialogModel.deliversEntryOf),
    turnsUntilFirstDelivery: stepShape.boundsFirstDelivery ? form.boundTurns : null,
    howThePlanIsMade:        stepShape.asksHowThePlanIsMade ? form.howThePlanIsMade : null,
    boundTurns:              stepShape.boundsFirstDelivery ? null : form.boundTurns,
    readsTheCode:            stepShape.offersTheCode ? form.readsTheCode : null,
  };
}

function localRefusalsOf(stepKey: BoardAgentStepKeyDocument, form: StepForm, definition: BoardPipelineRecordDefinitionDocument): StepLocalRefusals {
  const deliverers = HookDialogModel.deliverersOf(definition, null, stepKey);
  return {
    ...(form.name.trim() === '' ? { name: 'A name is needed.' } : {}),
    delivers: form.delivers.map((file, index) => HookDialogModel.deliversRefusalOf(file, index, form.delivers, deliverers)),
  };
}

/** Why the primary waits, in the words before "Cancel"; `undefined` while it may save. */
function primaryReasonOf(form: StepForm, local: StepLocalRefusals, forgeRefusal: StepFieldRefusal | null): string | undefined {
  if (local.name !== undefined) return REFUSED_FIELD_REASONS.name;
  const deliversIsRefused = local.delivers.some((refusal) => refusal !== undefined) || form.delivers.some((file) => file.refusedAtMostText !== undefined);
  if (deliversIsRefused) return REFUSED_FIELD_REASONS.delivers;
  return forgeRefusal === null ? undefined : REFUSED_FIELD_REASONS[forgeRefusal.field];
}

/** Where a refusal of the forge falls: `context[1]` under the second Context entry, `null` or an unknown field at the step itself. */
function fieldRefusalOf(text: string, forgeField: string | null): StepFieldRefusal {
  const [, fieldName = '', indexText] = /^([A-Za-z]+)(?:\[(\d+)\])?$/.exec(forgeField ?? '') ?? [];
  const field = Object.hasOwn(FORGE_FIELDS, fieldName) ? FORGE_FIELDS[fieldName] ?? 'step' : 'step';
  return { field, index: indexText === undefined ? null : Number(indexText), text };
}

/** The files "Add context" offers, delivered before the step with the constitution added by default, and those delivered after it. */
function listedFilesOf(stepKey: BoardAgentStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument) {
  return HookDialogModel.listedFilesAt(definition, { kind: 'step', stepKey });
}

function fileNameOfEntry(entry: BoardStepContextEntryDocument): string {
  return entry.kind === 'constitution' ? CONSTITUTION_FILE_NAME : entry.fileName;
}

/** The entry a picked name adds: the constitution, or a delivered file by the exact text of its entry. */
function contextEntryOf(fileName: string): BoardStepContextEntryDocument {
  return fileName === CONSTITUTION_FILE_NAME ? { kind: 'constitution' } : { kind: 'delivered-file', fileName };
}

/** Whether a picked name may join the Context: a file delivered before the step that the list does not hold yet. */
function contextMayAdd(fileName: string, context: readonly BoardStepContextEntryDocument[], before: readonly ListedFile[]): boolean {
  return before.some((file) => file.fileName === fileName) && !context.some((entry) => fileNameOfEntry(entry) === fileName);
}

export const StepDialogModel = Object.freeze({
  isAgentStepKey,
  shapeOf,
  formOf,
  formOfLeftEdit,
  paintedFormOf,
  editOf,
  localRefusalsOf,
  primaryReasonOf,
  fieldRefusalOf,
  listedFilesOf,
  fileNameOfEntry,
  contextEntryOf,
  contextMayAdd,
});
