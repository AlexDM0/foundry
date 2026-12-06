/**
 * "Edit gate" and "New gate", and their prepare step twins: the folder beside the name, the command, a gate's fix command, the network, a
 * gate's folders outside the worktree, its defining files and where it runs. The primary sends one edit of the draft; a refusal of the
 * forge stands under the field it falls at. Remove asks nothing.
 */
import { useId, useState, type ReactNode } from 'react';

import type { BoardGateStepKeyDocument, BoardPipelineDraftEditDocument, BoardPipelineRecordDefinitionDocument } from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  ChipListField,
  Text,
  TextButton,
  TextField,
  Toggletip,
  View
} from '../../../../../lib/design-system/DesignSystemInterface.ts';
import { NetworkControl }      from '../../parts/NetworkControl.tsx';
import { PipelineDialogFrame } from '../../parts/PipelineDialogFrame.tsx';
import {
  type GateDefinitionField,
  type GateDefinitionFieldRefusal,
  type GateDefinitionForm,
  GateDefinitionDialogModel,
  type GateDefinitionTarget
} from './GateDefinitionDialogModel.ts';

/** How the forge answered the dialog's edit: applied, refused with its sentence and the field it names, or not sent. */
export type GateDefinitionEditAnswer =
  | { readonly verdict: 'applied' }
  | { readonly verdict: 'refused'; readonly refusal: string; readonly field: string | null }
  | { readonly verdict: 'not-sent' };

export interface GateDefinitionDialogProps {
  readonly target:       GateDefinitionTarget;
  readonly definition:   BoardPipelineRecordDefinitionDocument;
  readonly onSend:       (edit: BoardPipelineDraftEditDocument) => Promise<GateDefinitionEditAnswer>;
  readonly onClose:      () => void;
  /** "Change in Airlock merge": opens that gate step's dialog. */
  readonly onOpenStep:   (stepKey: BoardGateStepKeyDocument) => void;
  /** The form as a painted screen draws it at mount, such as the network on with no domain. */
  readonly paintedForm?: Partial<GateDefinitionForm>;
}

const ABOUT_THE_FOLDER = 'The folder the command runs in. Empty, the project\'s folder; a folder that starts with / is taken from the repository\'s root.';

const ABOUT_THE_FIX_COMMAND = 'A command that repairs what the gate finds, such as a formatter. Hephaestus never runs it; the agent that gets the red work back is given it.';

const ABOUT_THE_FILES_THAT_DEFINE_THE_GATE = 'The files that decide what the gate checks, such as its config. A ticket whose commits change one of them must name it.';

function FieldRefusal({ refusal, elementId }: { readonly refusal: string | undefined; readonly elementId?: string }) {
  return refusal === undefined ? null : <p id={elementId} className="board-pipeline-delivers-refusal" role="alert">{refusal}</p>;
}

function LabelledField({
  label, about, aside, children
}: { readonly label: string; readonly about?: readonly [string, string]; readonly aside?: string; readonly children: ReactNode }) {
  return (
    <div className="board-pipeline-hook-dialog-field">
      <span className="board-pipeline-delivers-head">
        <span className="board-pipeline-delivers-label">{label}</span>
        {aside === undefined ? null : <Text typeRole="small" muted>{aside}</Text>}
        {about === undefined ? null : <Toggletip label={about[0]}>{about[1]}</Toggletip>}
      </span>
      {children}
    </div>
  );
}

function withoutValue(values: readonly string[], value: string): string[] {
  return values.filter((candidate) => candidate !== value);
}

function withValue(values: readonly string[], value: string): string[] {
  const trimmed = value.trim();
  return trimmed === '' || values.includes(trimmed) ? [...values] : [...values, trimmed];
}

export function GateDefinitionDialog({
  target, definition, onSend, onClose, onOpenStep, paintedForm
}: GateDefinitionDialogProps) {
  const words = GateDefinitionDialogModel.wordsOf(target);
  const [form, setForm] = useState<GateDefinitionForm>(() => ({ ...GateDefinitionDialogModel.formOf(target, definition), ...paintedForm }));
  const [forgeRefusal, setForgeRefusal] = useState<GateDefinitionFieldRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);
  const nameRefusalId = useId();
  const folderRefusalId = useId();
  const commandRefusalId = useId();
  const fixCommandRefusalId = useId();
  const writesOutsideRefusalId = useId();
  const definedByRefusalId = useId();
  const local = GateDefinitionDialogModel.localRefusalsOf(form, words.isNew);
  const refusalAt = (field: GateDefinitionField): string | undefined => (forgeRefusal?.field === field ? forgeRefusal.text : undefined);
  const change = (field: GateDefinitionField, changed: Partial<GateDefinitionForm>): void => {
    setForm((before) => ({ ...before, ...changed }));
    if (forgeRefusal !== null && (forgeRefusal.field === field || forgeRefusal.field === 'whole')) setForgeRefusal(null);
  };
  const answerWith = (answer: GateDefinitionEditAnswer): void => {
    setIsSending(false);
    if (answer.verdict === 'applied') onClose();
    if (answer.verdict === 'refused') setForgeRefusal(GateDefinitionDialogModel.fieldRefusalOf(answer.refusal, answer.field));
  };
  const reason = isSending ? 'Saving' : GateDefinitionDialogModel.primaryReasonOf(form, local, forgeRefusal);
  const save = (): void => {
    if (reason !== undefined) return;
    setIsSending(true);
    void onSend(GateDefinitionDialogModel.primaryEditOf(target, form)).then(answerWith);
  };
  const removeEdit = GateDefinitionDialogModel.removeEditOf(target);
  const runsIn = GateDefinitionDialogModel.runsInOf(target, definition);
  const removeNote = GateDefinitionDialogModel.removeNoteOf(runsIn);
  const removeAction = removeEdit === null || words.removeLabel === null
    ? {}
    : {
      removeAction: {
        label:   words.removeLabel,
        onPress: () => {
          if (isSending) return;
          setIsSending(true);
          void onSend(removeEdit).then(answerWith);
        },
      },
    };
  const invalidWhere = (refusal: string | undefined, elementId: string) => (refusal === undefined ? {} : { invalid: true, describedBy: elementId });
  const nameRefusal = local.name ?? refusalAt('name');
  const folderRefusal = local.folder ?? refusalAt('folder');
  const commandRefusal = local.command ?? refusalAt('command');
  const networkRefusal = local.network ?? refusalAt('network');
  const fixCommandRefusal = refusalAt('fixCommand');
  const writesOutsideRefusal = local.writesOutside ?? refusalAt('writesOutside');
  const definedByRefusal = refusalAt('definedBy');
  const describedWhere = (refusal: string | undefined, elementId: string) => (refusal === undefined ? {} : { describedBy: elementId });
  return (
    <PipelineDialogFrame
      title={words.title}
      subtitle={words.subtitle}
      isOpen
      onDismiss={onClose}
      width="wide"
      {...removeAction}
      primary={{ label: words.primaryLabel, onPress: save, ...(reason === undefined ? {} : { disabledReason: reason }) }}
    >
      <View gap="sixteen">
        <div className="board-pipeline-dialog-columns">
          <span>
            <TextField label="Name" mono value={form.name} onChange={(name) => change('name', { name })} {...invalidWhere(nameRefusal, nameRefusalId)} />
            <FieldRefusal refusal={nameRefusal} elementId={nameRefusalId} />
          </span>
          <LabelledField label="Folder" about={['About the folder', ABOUT_THE_FOLDER]}>
            <TextField
              label="Folder"
              labelHidden
              mono
              placeholder="The project's folder"
              value={form.folder}
              onChange={(folder) => change('folder', { folder })}
              {...invalidWhere(folderRefusal, folderRefusalId)}
            />
            <FieldRefusal refusal={folderRefusal} elementId={folderRefusalId} />
          </LabelledField>
        </div>
        <TextField label="Command" mono value={form.command} onChange={(command) => change('command', { command })} {...invalidWhere(commandRefusal, commandRefusalId)} />
        <FieldRefusal refusal={commandRefusal} elementId={commandRefusalId} />
        {words.isGate
          ? (
            <LabelledField label="Fix command" aside="Optional" about={['About the fix command', ABOUT_THE_FIX_COMMAND]}>
              <TextField
                label="Fix command"
                labelHidden
                mono
                value={form.fixCommand}
                onChange={(fixCommand) => change('fixCommand', { fixCommand })}
                {...invalidWhere(fixCommandRefusal, fixCommandRefusalId)}
              />
              <FieldRefusal refusal={fixCommandRefusal} elementId={fixCommandRefusalId} />
            </LabelledField>
          )
          : null}
        <NetworkControl
          reachesNetwork={form.reachesNetwork}
          domains={form.domains}
          onToggle={() => change('network', { reachesNetwork: !form.reachesNetwork })}
          onAddDomain={(domain) => change('network', { domains: withValue(form.domains, domain) })}
          onRemoveDomain={(domain) => change('network', { domains: withoutValue(form.domains, domain) })}
          {...(networkRefusal === undefined ? {} : { refusal: networkRefusal })}
        />
        {words.isGate
          ? (
            <>
              <LabelledField label="Writes outside the worktree" aside="Optional">
                <ChipListField
                  label="Folders it writes outside the worktree"
                  values={form.writesOutside}
                  onAdd={(folder) => change('writesOutside', { writesOutside: withValue(form.writesOutside, folder) })}
                  onRemove={(folder) => change('writesOutside', { writesOutside: withoutValue(form.writesOutside, folder) })}
                  addLabel="Add a folder"
                  removeLabel={(folder) => `Remove ${folder}`}
                  fieldLabel="Folder it writes"
                  {...describedWhere(writesOutsideRefusal, writesOutsideRefusalId)}
                />
                <FieldRefusal refusal={writesOutsideRefusal} elementId={writesOutsideRefusalId} />
              </LabelledField>
              <LabelledField label="Defined by" about={['About the files that define the gate', ABOUT_THE_FILES_THAT_DEFINE_THE_GATE]}>
                <ChipListField
                  label="Files that define the gate"
                  values={form.definedBy}
                  onAdd={(path) => change('definedBy', { definedBy: withValue(form.definedBy, path) })}
                  onRemove={(path) => change('definedBy', { definedBy: withoutValue(form.definedBy, path) })}
                  addLabel="Add a file"
                  removeLabel={(path) => `Remove ${path}`}
                  fieldLabel="File that defines the gate"
                  {...describedWhere(definedByRefusal, definedByRefusalId)}
                />
                <FieldRefusal refusal={definedByRefusal} elementId={definedByRefusalId} />
              </LabelledField>
              <LabelledField label="Runs in">
                <span className="board-pipeline-gate-runs-in">
                  {runsIn.kind === 'not-placed' ? <Text>Not placed yet</Text> : null}
                  {runsIn.kind === 'placed-on-add' ? <Text>{runsIn.phaseName}</Text> : null}
                  {runsIn.kind === 'placed'
                    ? runsIn.places.map((place) => (
                      <span key={place.stepKey} className="board-pipeline-artifacts-names">
                        <Text>{place.phaseName}</Text>
                        <TextButton label={place.linkText} onPress={() => onOpenStep(place.stepKey)} />
                      </span>
                    ))
                    : null}
                </span>
              </LabelledField>
            </>
          )
          : null}
        {removeNote === null ? null : <Text typeRole="small" muted>{removeNote}</Text>}
        {forgeRefusal?.field === 'whole'
          ? <p className="board-pipeline-failure-box" role="alert"><span className="board-pipeline-failure-box-words">{forgeRefusal.text}</span></p>
          : null}
      </View>
    </PipelineDialogFrame>
  );
}
