/**
 * "Edit step" for an agent step: its name, the agent that does its work, the plan's way on Plan, its Context, "A snapshot of the code" on
 * the reviewers, Delivers, its bound with the warning over 200 turns, and Re-review's threshold. Save sends one edit of the draft; a refusal
 * of the forge is drawn under the field it falls at, and the dialog stays open. A step has no remove.
 */
import { useId, useState, type ReactNode } from 'react';

import type { BoardPipelineChoicesDocument } from '../../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardHowThePlanIsMadeDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Button,
  Checkbox,
  ChoiceInput,
  ChoiceOption,
  NumberStepper,
  Tag,
  Text,
  TextField,
  Toggletip,
  View
} from '../../../../../lib/design-system/DesignSystemInterface.ts';
import type { PaintedStepDialog }                          from '../../PipelineRecordReading.ts';
import { MODEL_WORDS }                                     from '../../constants/ModelWords.ts';
import { BoardArtifactsPanelModel, type StepInstructions } from '../../panels/board-artifacts/BoardArtifactsPanelModel.ts';
import { ArtifactListControl }                             from '../../parts/ArtifactListControl.tsx';
import { DeliversField }                                   from '../../parts/DeliversField.tsx';
import { PipelineDialogFrame }                             from '../../parts/PipelineDialogFrame.tsx';
import { ADDED_BY_DEFAULT }                                from '../HookDialogModel.ts';
import { ModelEffortFields }                               from '../ModelEffortFields.tsx';
import {
  MANY_TURNS,
  type StepFieldRefusal,
  type StepForm,
  type StepFormField,
  StepDialogModel
} from './StepDialogModel.ts';

/** How the forge answered the dialog's edit: applied, refused with its sentence and the field it names, or not sent. */
export type StepEditAnswer =
  | { readonly verdict: 'applied' }
  | { readonly verdict: 'refused'; readonly refusal: string; readonly field: string | null }
  | { readonly verdict: 'not-sent' };

/** What the row "Instructions" does: each action hands the edit Save would send, which the dialog keeps as it is left. */
export interface StepInstructionsActions {
  /** The step's instructions as read; `null` while they are read. */
  readonly instructions:    StepInstructions | null;
  readonly onOpen:          (unsavedEdit: BoardPipelineDraftEditDocument) => void;
  readonly onCopyAndChange: (unsavedEdit: BoardPipelineDraftEditDocument) => void;
  readonly onBackToDefault: () => void;
}

export interface StepDialogProps {
  readonly stepKey:              BoardAgentStepKeyDocument;
  readonly definition:           BoardPipelineRecordDefinitionDocument;
  readonly choices:              BoardPipelineChoicesDocument;
  readonly onSend:               (edit: BoardPipelineDraftEditDocument) => Promise<StepEditAnswer>;
  readonly onClose:              () => void;
  readonly painted?:             PaintedStepDialog;
  readonly instructionsActions?: StepInstructionsActions;
  /** The form a dialog left for the editor held, as it opens again; else the step as defined. */
  readonly formAtMount?:         StepForm;
}

interface InstructionsRowProps {
  readonly name:    string;
  readonly actions: StepInstructionsActions;
  readonly editOf:  () => BoardPipelineDraftEditDocument;
}

/** "Builder instructions", its source tag, the source's link, and "Open"; the names carry the step for assistive technology. */
function InstructionsRow({ name, actions, editOf }: InstructionsRowProps) {
  const { instructions } = actions;
  const lowerName = name.trim().toLowerCase();
  return (
    <div className="board-pipeline-hook-dialog-instructions">
      <span className="board-pipeline-hook-dialog-instructions-name">{`${name.trim()} instructions`}</span>
      {instructions === null
        ? <Text typeRole="small" muted>Reading the instructions…</Text>
        : (
          <>
            <Tag tone="neutral" text={instructions.sourceText} />
            {instructions.source === 'board-copy'
              ? (
                <Button
                  label="Back to forge's default"
                  accessibleName={`Back to forge's default ${lowerName} instructions`}
                  compact
                  emphasis="ghost"
                  onPress={actions.onBackToDefault}
                />
              )
              : (
                <Button
                  label="Copy and change"
                  accessibleName={`Copy and change the ${lowerName} instructions`}
                  compact
                  emphasis="ghost"
                  onPress={() => actions.onCopyAndChange(editOf())}
                />
              )}
            <Button label="Open" accessibleName={`Open ${lowerName} instructions`} compact emphasis="ghost" onPress={() => actions.onOpen(editOf())} />
          </>
        )}
    </div>
  );
}

const ABOUT_FILE_NAMES = 'The file it writes; * matches any characters, as in notes-*.md.';

const ABOUT_HOW_THE_PLAN_IS_MADE = 'Alone, the planner writes the plan and you read it once it is done. In a conversation, you lead and the planner drafts.';

const ABOUT_THE_FIRST_DELIVERY = 'The bound holds until the agent first delivers its file. After that the conversation has no bound: you compact or clear it.';

const PLAN_WAYS: readonly { readonly way: BoardHowThePlanIsMadeDocument; readonly label: string; readonly description: string }[] = [
  { way: 'the-planner-works-alone', label: 'The planner works alone', description: 'You read the plan when it is done' },
  { way: 'in-a-conversation-with-you', label: 'In a conversation with you', description: 'You lead; the planner drafts' },
];

function FieldRefusal({ refusal, elementId }: { readonly refusal: string | undefined; readonly elementId?: string }) {
  return refusal === undefined ? null : <p id={elementId} className="board-pipeline-delivers-refusal" role="alert">{refusal}</p>;
}

function Field({ label, about, children }: { readonly label: string; readonly about?: { readonly label: string; readonly text: string }; readonly children: ReactNode }) {
  return (
    <div className="board-pipeline-hook-dialog-field">
      {about === undefined
        ? <span className="board-pipeline-delivers-label">{label}</span>
        : (
          <span className="board-pipeline-delivers-head">
            <span className="board-pipeline-delivers-label">{label}</span>
            <Toggletip label={about.label}>{about.text}</Toggletip>
          </span>
        )}
      {children}
    </div>
  );
}

function HowThePlanIsMade({ way, onChoose }: { readonly way: BoardHowThePlanIsMadeDocument; readonly onChoose: (way: BoardHowThePlanIsMadeDocument) => void }) {
  const groupName = useId();
  return (
    <div className="board-pipeline-hook-dialog-work" role="radiogroup" aria-label="How the plan is made">
      {PLAN_WAYS.map((choice) => (
        <ChoiceOption
          key={choice.way}
          label={choice.label}
          description={choice.description}
          chosen={choice.way === way}
          variant="card"
          chosenLook="filled"
          input={<ChoiceInput type="radio" name={groupName} checked={choice.way === way} accessibleName={choice.label} onChange={() => onChoose(choice.way)} />}
        />
      ))}
    </div>
  );
}

export function StepDialog({
  stepKey, definition, choices, onSend, onClose, painted, instructionsActions, formAtMount
}: StepDialogProps) {
  const [form, setForm] = useState<StepForm>(() => StepDialogModel.paintedFormOf(formAtMount ?? StepDialogModel.formOf(stepKey, definition), painted));
  const [forgeRefusal, setForgeRefusal] = useState<StepFieldRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);
  const nameRefusalId = useId();
  const shape = StepDialogModel.shapeOf(stepKey);
  const boundUnitText = shape.boundsFirstDelivery ? 'turns until it first delivers' : 'turns';
  const local = StepDialogModel.localRefusalsOf(stepKey, form, definition);
  const refusalAt = (field: StepFormField): string | undefined => (forgeRefusal?.field === field ? forgeRefusal.text : undefined);
  const change = (field: StepFormField, changed: Partial<StepForm>): void => {
    setForm((before) => ({ ...before, ...changed }));
    if (forgeRefusal !== null && (forgeRefusal.field === field || forgeRefusal.field === 'step')) setForgeRefusal(null);
  };
  const reason = isSending ? 'Saving' : StepDialogModel.primaryReasonOf(form, local, forgeRefusal);
  const save = (): void => {
    if (reason !== undefined) return;
    setIsSending(true);
    void onSend(StepDialogModel.editOf(stepKey, form)).then((answer) => {
      setIsSending(false);
      if (answer.verdict === 'applied') onClose();
      if (answer.verdict === 'refused') setForgeRefusal(StepDialogModel.fieldRefusalOf(answer.refusal, answer.field));
    });
  };
  const listed = StepDialogModel.listedFilesOf(stepKey, definition);
  const contextNames = form.context.map(StepDialogModel.fileNameOfEntry);
  const sourceLineOf = (fileName: string): string => {
    const earlier = listed.before.find((file) => file.fileName === fileName);
    if (earlier !== undefined) return earlier.source === ADDED_BY_DEFAULT ? earlier.source : `Delivered by ${earlier.source}`;
    const later = listed.after.find((file) => file.fileName === fileName);
    return later === undefined ? 'Delivered by nothing on this route' : `Delivered by ${later.source}, after this step`;
  };
  const contextRefusal = refusalAt('context');
  const nameRefusal = local.name ?? refusalAt('name');
  return (
    <PipelineDialogFrame
      title="Edit step"
      subtitle={shape.subtitle}
      isOpen
      onDismiss={onClose}
      width="wide"
      primary={{ label: 'Save', onPress: save, ...(reason === undefined ? {} : { disabledReason: reason }) }}
    >
      <View gap="sixteen">
        <TextField
          label="Name"
          value={form.name}
          onChange={(name) => change('name', { name })}
          {...(nameRefusal === undefined ? {} : { invalid: true, describedBy: nameRefusalId })}
        />
        <FieldRefusal refusal={nameRefusal} elementId={nameRefusalId} />
        <Field label="Work done by"><Text>Agent</Text></Field>
        {shape.asksHowThePlanIsMade
          ? (
            <Field label="How the plan is made" about={{ label: 'About how the plan is made', text: ABOUT_HOW_THE_PLAN_IS_MADE }}>
              <HowThePlanIsMade way={form.howThePlanIsMade} onChoose={(howThePlanIsMade) => change('howThePlanIsMade', { howThePlanIsMade })} />
              <FieldRefusal refusal={refusalAt('howThePlanIsMade')} />
            </Field>
          )
          : null}
        {shape.hasThreshold
          ? (
            <Field label="Runs when">
              <span className="board-pipeline-stepper-line">
                <Text>a fix is over</Text>
                <NumberStepper
                  accessibleName="Runs when a fix is over, in lines"
                  value={form.thresholdLines}
                  step={1}
                  minimum={1}
                  unitText="lines"
                  lowerLabel="Lower the threshold"
                  raiseLabel="Raise the threshold"
                  onChange={(thresholdLines) => change('runsWhen', { thresholdLines })}
                />
                <Text>lines</Text>
              </span>
              <FieldRefusal refusal={refusalAt('runsWhen')} />
            </Field>
          )
          : null}
        {shape.choosesModel
          ? (
            <ModelEffortFields
              models={choices.models}
              efforts={choices.efforts}
              model={form.model}
              effort={form.effort}
              modelLabel="Model"
              effortLabel="Effort"
              effortHint={null}
              size="standard"
              onModel={(model) => change('work', { model })}
              onEffort={(effort) => change('work', { effort })}
            />
          )
          : <Field label="Model and effort"><Text>{`${MODEL_WORDS[form.model]} · ${form.effort}`}</Text></Field>}
        <FieldRefusal refusal={refusalAt('work')} />
        {instructionsActions === undefined
          ? null
          : (
            <Field label="Instructions">
              <InstructionsRow name={form.name} actions={instructionsActions} editOf={() => StepDialogModel.editOf(stepKey, form)} />
            </Field>
          )}
        <Field label="Context">
          <ArtifactListControl
            label="Context"
            entries={contextNames.map((fileName) => ({ fileName, deliveredBy: '', sourceLine: sourceLineOf(fileName) }))}
            onRemove={(fileName) => change('context', { context: form.context.filter((entry) => StepDialogModel.fileNameOfEntry(entry) !== fileName) })}
            menuLabel="Add context"
            before={listed.before.map((file) => ({ fileName: file.fileName, source: file.source, state: contextNames.includes(file.fileName) ? 'added' : 'add' }))}
            after={listed.after}
            onPick={(fileName) => {
              if (StepDialogModel.contextMayAdd(fileName, form.context, listed.before)) {
                change('context', { context: [...form.context, StepDialogModel.contextEntryOf(fileName)] });
              }
            }}
            emptyLine="Nothing earlier left to add"
            {...(painted?.contextMenuIsOpen === true ? { menuIsOpenAtMount: true } : {})}
          />
          <FieldRefusal refusal={contextRefusal} />
        </Field>
        {shape.offersTheCode
          ? (
            <>
              <Checkbox label="A snapshot of the code" checked={form.readsTheCode} onChange={(readsTheCode) => change('readsTheCode', { readsTheCode })} />
              <FieldRefusal refusal={refusalAt('readsTheCode')} />
            </>
          )
          : null}
        <DeliversField
          entries={form.delivers.map((file, index) => {
            const refusal = local.delivers[index] ?? (forgeRefusal?.field === 'delivers' && forgeRefusal.index === index ? forgeRefusal.text : undefined);
            return refusal === undefined ? file : { ...file, refusal };
          })}
          onChange={(index, entry) => {
            // The refusal drawn under a row is the dialog's to work out again, never part of the entry the form keeps.
            const { refusal: _shownRefusal, ...changed } = entry;
            change('delivers', { delivers: form.delivers.map((file, i) => (i === index ? changed : file)) });
          }}
          onAdd={() => change('delivers', { delivers: [...form.delivers, { fileName: '', expects: 'exactly-one' }] })}
          onAddNamed={(fileName) => change('delivers', { delivers: [...form.delivers, { fileName, expects: 'exactly-one' }] })}
          onRemove={(index) => change('delivers', { delivers: form.delivers.filter((_file, i) => i !== index) })}
          {...BoardArtifactsPanelModel.deliveryLinesOf(instructionsActions?.instructions?.deliveredNames ?? null, form.delivers.map((file) => file.fileName))}
          aboutFileNames={ABOUT_FILE_NAMES}
        />
        {forgeRefusal?.field === 'delivers' && forgeRefusal.index === null ? <FieldRefusal refusal={forgeRefusal.text} /> : null}
        <Field label="Bound" {...(shape.boundsFirstDelivery ? { about: { label: 'About the bound', text: ABOUT_THE_FIRST_DELIVERY } } : {})}>
          <span className="board-pipeline-stepper-line">
            <NumberStepper
              accessibleName="Bound in turns"
              value={form.boundTurns}
              step={1}
              minimum={1}
              unitText={boundUnitText}
              lowerLabel="Fewer turns"
              raiseLabel="More turns"
              onChange={(boundTurns) => change('bound', { boundTurns })}
            />
            <Text>{boundUnitText}</Text>
          </span>
          {form.boundTurns > MANY_TURNS
            ? <Text typeRole="small" muted>{`Over ${String(MANY_TURNS)} turns the context may be full, and every turn spends many tokens.`}</Text>
            : null}
          <FieldRefusal refusal={refusalAt('bound')} />
        </Field>
        {forgeRefusal?.field === 'step'
          ? <p className="board-pipeline-failure-box" role="alert"><span className="board-pipeline-failure-box-words">{forgeRefusal.text}</span></p>
          : null}
      </View>
    </PipelineDialogFrame>
  );
}
