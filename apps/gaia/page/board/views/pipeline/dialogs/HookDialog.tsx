/**
 * "Edit hook" for a placed hook and "Add a hook" for a new one: its name, who does its work, and the fields of that work, offered as the
 * forge's rules at its hook point allow. The primary sends one edit of the draft; a refusal of the forge is drawn under the field it falls
 * at, and the dialog stays open. "Remove hook" takes a placed hook out and asks nothing.
 */
import { useId, useState, type ReactNode } from 'react';

import type { BoardPipelineChoicesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardHookDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardHookRulesDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Button,
  Checkbox,
  ChipListField,
  ChoiceInput,
  ChoiceOption,
  Icon,
  NumberStepper,
  Switch,
  Tag,
  Text,
  TextField,
  Toggletip,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { HookPointModel }           from '../hooks/HookPointModel.ts';
import { BoardArtifactsPanelModel } from '../panels/board-artifacts/BoardArtifactsPanelModel.ts';
import { ArtifactListControl }      from '../parts/ArtifactListControl.tsx';
import { DeliversField }            from '../parts/DeliversField.tsx';
import { NetworkControl }           from '../parts/NetworkControl.tsx';
import { PipelineDialogFrame }      from '../parts/PipelineDialogFrame.tsx';
import { SignOffLists }             from '../parts/SignOffLists.tsx';
import { WhenItSaysNo }             from '../parts/WhenItSaysNo.tsx';
import {
  type HookFieldRefusal,
  type HookForm,
  type HookFormField,
  type HookWork,
  HookDialogModel,
  MANY_TURNS
} from './HookDialogModel.ts';
import { ModelEffortFields } from './ModelEffortFields.tsx';

/** How the forge answered the dialog's edit: applied, or refused with its sentence and the field it names. */
export type HookEditAnswer =
  | { readonly verdict: 'applied' }
  | { readonly verdict: 'refused'; readonly refusal: string; readonly field: string | null }
  /** Not sent, or no answer came: the footer behind the dialog says why. */
  | { readonly verdict: 'not-sent' };

export type HookDialogTarget =
  /** A new hook; the id a left "Add a hook" reserved once its instructions were written, `null` before. */
  | { readonly kind: 'add'; readonly hookPoint: BoardHookPointNameDocument; readonly reservedHookId: BoardHookIdDocument | null }
  | { readonly kind: 'edit'; readonly hookPoint: BoardHookPointNameDocument; readonly hook: BoardHookDocument };

/** An agent hook's own instructions: the names they deliver, and "Open" or "Write", which leaves the dialog with the edit its primary would send. */
export interface HookInstructionsActions {
  readonly hasText:        boolean;
  readonly deliveredNames: readonly string[] | null;
  readonly onOpen:         (unsavedEdit: BoardPipelineDraftEditDocument) => void;
}

export interface HookDialogProps {
  readonly target:        HookDialogTarget;
  readonly definition:    BoardPipelineRecordDefinitionDocument;
  readonly rules:         BoardHookRulesDocument;
  readonly choices:       BoardPipelineChoicesDocument;
  readonly onSend:        (edit: BoardPipelineDraftEditDocument) => Promise<HookEditAnswer>;
  readonly onClose:       () => void;
  /** The form as a painted screen draws it at mount: its work picked, or "May change the code" switched on. */
  readonly paintedForm?:  Partial<Pick<HookForm, 'workDoneBy' | 'changesTheCode' | 'getsTheCode'>>;
  /** Absent where the dialog cannot leave for the editor of the hook's instructions. */
  readonly instructions?: HookInstructionsActions;
  /** The form a dialog left for the editor held, as it opens again; else the hook as placed. */
  readonly formAtMount?:  HookForm;
}

const WORK_CARDS: readonly { readonly work: HookWork; readonly label: string; readonly icon: 'spark' | 'terminal' | 'person' }[] = [
  { work: 'agent', label: 'Agent', icon: 'spark' },
  { work: 'script', label: 'Command', icon: 'terminal' },
  { work: 'you', label: 'You', icon: 'person' },
];

const SIGN_OFF_FIELDS: readonly HookFormField[] = ['mustSignOff', 'alsoSee', 'showMe'];

const ABOUT_FILE_NAMES = 'The file it writes; * matches any characters, as in notes-*.md.';

const ABOUT_SAYING_NO = [
  'Never blocks: the ticket goes on.',
  'Returns the work: the work goes back to the agent that last worked on the code, at most the times set; past that the ticket is parked.',
  'Halts for you: the ticket waits until you decide.',
].join(' ');

const ABOUT_READS = 'Forge writes these files to a folder under .forge/tickets/ before the script starts and passes their paths as arguments.';

/** `{ [key]: refusal }` where a refusal stands, else nothing, for a part whose refusal prop is optional. */
function optionalRefusal<Key extends string>(key: Key, refusal: string | undefined): Partial<Record<Key, string>> {
  return refusal === undefined ? {} : { [key]: refusal } as Record<Key, string>;
}

function FieldRefusal({ refusal, elementId }: { readonly refusal: string | undefined; readonly elementId?: string }) {
  return refusal === undefined ? null : <p id={elementId} className="board-pipeline-delivers-refusal" role="alert">{refusal}</p>;
}

function Field({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="board-pipeline-hook-dialog-field">
      <span className="board-pipeline-delivers-label">{label}</span>
      {children}
    </div>
  );
}

interface WorkDoneByProps {
  readonly work:         HookWork;
  /** A hook done by User may not stand at this hook point. */
  readonly youAreBarred: boolean;
  readonly onChoose:     (work: HookWork) => void;
}

function WorkDoneBy({ work, youAreBarred, onChoose }: WorkDoneByProps) {
  const groupName = useId();
  return (
    <div className="board-pipeline-hook-dialog-work" role="radiogroup" aria-label="Work done by">
      {WORK_CARDS.map((card) => (
        <ChoiceOption
          key={card.work}
          label={card.label}
          chosen={card.work === work}
          variant="card"
          chosenLook="filled"
          marks={<span className="board-pipeline-hook-dialog-work-icon"><Icon name={card.icon} label={null} /></span>}
          input={(
            <ChoiceInput
              type="radio"
              name={groupName}
              checked={card.work === work}
              accessibleName={card.label}
              disabled={card.work === 'you' && youAreBarred && work !== 'you'}
              onChange={() => onChoose(card.work)}
            />
          )}
        />
      ))}
    </div>
  );
}

interface InstructionsRowProps {
  readonly name:    string;
  readonly hookId:  string | null;
  readonly actions: HookInstructionsActions | undefined;
  readonly editOf:  () => BoardPipelineDraftEditDocument;
}

/** The agent hook's instructions: its own document by its path, opened or written in the editor, a new hook's under the id its first "Write" reserves. */
function InstructionsRow({
  name, hookId, actions, editOf
}: InstructionsRowProps) {
  const shownName = name.trim() === '' ? 'Its' : name.trim();
  const hasText = actions?.hasText === true;
  return (
    <div className="board-pipeline-hook-dialog-instructions">
      <span className="board-pipeline-hook-dialog-instructions-name">{`${shownName} instructions`}</span>
      <Tag tone="neutral" text="This board's" />
      {hookId === null || !hasText ? <Text typeRole="small" muted>No instructions yet</Text> : null}
      {hookId === null ? null : <code className="board-pipeline-view-chip">{`forge/agents/${hookId}.md`}</code>}
      {actions === undefined
        ? null
        : (
          <Button
            label={hasText ? 'Open' : 'Write'}
            accessibleName={`${hasText ? 'Open' : 'Write'} ${shownName.toLowerCase()} instructions`}
            compact
            emphasis="ghost"
            onPress={() => actions.onOpen(editOf())}
          />
        )}
    </div>
  );
}

export function HookDialog({
  target, definition, rules, choices, onSend, onClose, paintedForm, instructions, formAtMount
}: HookDialogProps) {
  const placed = target.kind === 'edit' ? target.hook : null;
  const reservedHookId = target.kind === 'add' ? target.reservedHookId : null;
  const [form, setForm] = useState<HookForm>(() => ({ ...(formAtMount ?? HookDialogModel.formOf(placed, rules)), ...paintedForm }));
  const minutesWord = form.boundMinutes === 1 ? 'minute' : 'minutes';
  const [forgeRefusal, setForgeRefusal] = useState<HookFieldRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);
  const commandRefusalId = useId();
  const nameRefusalId = useId();
  const offers = HookPointModel.offersAt(target.hookPoint, rules);
  const local = HookDialogModel.localRefusalsOf(form, definition, placed?.hookId ?? null, placed === null);
  const refusalAt = (field: HookFormField): string | undefined => (forgeRefusal?.field === field ? forgeRefusal.text : undefined);
  const change = (field: HookFormField, changed: Partial<HookForm>): void => {
    setForm((before) => ({ ...before, ...changed }));
    if (forgeRefusal !== null && (forgeRefusal.field === field || forgeRefusal.field === 'hook')) setForgeRefusal(null);
  };
  const fields = HookDialogModel.fieldsOf(form);
  const reason = isSending ? 'Saving' : HookDialogModel.primaryReasonOf(form, local, forgeRefusal);
  const save = (): void => {
    if (reason !== undefined) return;
    setIsSending(true);
    void onSend(HookDialogModel.saveEditOf(fields, target.hookPoint, placed, reservedHookId)).then((answer) => {
      setIsSending(false);
      if (answer.verdict === 'applied') onClose();
      if (answer.verdict === 'refused') setForgeRefusal(HookDialogModel.fieldRefusalOf(answer.refusal, answer.field));
    });
  };
  const remove = (hook: BoardHookDocument): void => {
    void onSend({ kind: 'remove-hook', hookId: hook.hookId }).then((answer) => {
      if (answer.verdict === 'applied') onClose();
      if (answer.verdict === 'refused') setForgeRefusal(HookDialogModel.fieldRefusalOf(answer.refusal, null));
    });
  };
  const listed = HookDialogModel.listedFilesOf(definition, target.hookPoint, placed?.hookId ?? null);
  // An agent's Context and a script's Reads end with the files the forge keeps; neither ever starts with them.
  const offeredFiles = [...listed.before, ...HookDialogModel.keptByForgeFilesOf(offers.keptByForgeFiles)];
  const listOf = (field: 'context' | 'reads') => {
    const entries = form[field];
    const fileNames = entries.map(HookDialogModel.fileNameOfEntry);
    return (
      <>
        <ArtifactListControl
          label={field === 'context' ? 'Context' : 'Reads'}
          entries={entries.map((entry) => ({ fileName: HookDialogModel.fileNameOfEntry(entry), deliveredBy: '', sourceLine: HookDialogModel.sourceLineOf(entry, definition), }))}
          onRemove={(fileName) => change(field, { [field]: entries.filter((entry) => HookDialogModel.fileNameOfEntry(entry) !== fileName) })}
          menuLabel={field === 'context' ? 'Add context' : 'Choose an artifact'}
          before={offeredFiles.map((file) => ({ fileName: file.fileName, source: file.source, state: fileNames.includes(file.fileName) ? 'added' : 'add' }))}
          after={listed.after}
          onPick={(fileName) => {
            if (fileNames.includes(fileName) || !offeredFiles.some((file) => file.fileName === fileName)) return;
            change(field, { [field]: [...entries, HookDialogModel.contextEntryOf(fileName, offers.keptByForgeFiles)] });
          }}
          emptyLine="Nothing earlier left to add"
        />
        <FieldRefusal refusal={refusalAt(field)} />
      </>
    );
  };
  // Only an agent hook may change the code, so a script keeps no worktree an agent's form switched on.
  const worksInTheWorktree = form.workDoneBy === 'agent' && form.changesTheCode;
  const codeFields = (
    <>
      <Checkbox
        label={worksInTheWorktree ? 'The ticket\'s worktree' : 'A snapshot of the code'}
        checked={form.getsTheCode}
        disabled={worksInTheWorktree || (!offers.readsTheCode && !form.getsTheCode)}
        {...(offers.readsTheCode ? {} : { explanation: 'No code exists before the build.' })}
        onChange={(checked) => change('codeAccess', { getsTheCode: checked, changesTheCode: checked && form.changesTheCode })}
      />
      {form.workDoneBy === 'agent' && offers.changesTheCode
        ? (
          <div className="board-pipeline-hook-dialog-switch">
            <span className="board-pipeline-network-switch-line">
              <Switch
                accessibleName="May change the code"
                checked={form.changesTheCode}
                disabled={!form.getsTheCode}
                onToggle={() => change('codeAccess', { changesTheCode: !form.changesTheCode })}
              />
              <span className="board-pipeline-network-switch-label">May change the code</span>
            </span>
            {form.getsTheCode && !form.changesTheCode
              ? null
              : <Text typeRole="small" muted>{form.getsTheCode ? 'Its commits pass the gates again.' : 'Give it the code first'}</Text>}
          </div>
        )
        : null}
      <FieldRefusal refusal={refusalAt('codeAccess')} />
    </>
  );
  const unavailable = [
    ...(offers.returnsTheWork || form.saysNo === 'returns-the-work' ? [] : ['returns-the-work' as const]),
    ...(offers.haltsForYou || form.saysNo === 'halts-for-you' ? [] : ['halts-for-you' as const]),
  ];
  const signOffRefusals = forgeRefusal !== null && SIGN_OFF_FIELDS.includes(forgeRefusal.field) ? { [forgeRefusal.field]: forgeRefusal.text } : {};
  const workFields = form.workDoneBy === 'you'
    ? (
      <SignOffLists
        lists={form}
        offers={{ before: listed.before, after: listed.after, offersTheCode: offers.signsOffTheCode }}
        onChange={(lists) => {
          change('mustSignOff', lists);
          if (forgeRefusal !== null && SIGN_OFF_FIELDS.includes(forgeRefusal.field)) setForgeRefusal(null);
        }}
        refusals={signOffRefusals}
      />
    )
    : (
      <>
        {form.workDoneBy === 'agent'
          ? (
            <>
              <ModelEffortFields
                models={choices.models}
                efforts={choices.efforts}
                model={form.model}
                effort={form.effort}
                modelLabel="Model"
                effortLabel="Effort"
                effortHint={null}
                size="standard"
                onModel={(model) => change('hook', { model })}
                onEffort={(effort) => change('hook', { effort })}
              />
              <Field label="Instructions">
                <InstructionsRow
                  name={form.name}
                  hookId={placed?.hookId ?? reservedHookId}
                  actions={instructions}
                  editOf={() => HookDialogModel.saveEditOf(fields, target.hookPoint, placed, reservedHookId)}
                />
              </Field>
              <Field label="Context">{listOf('context')}</Field>
            </>
          )
          : (
            <>
              <TextField
                label="Command"
                mono
                value={form.command}
                onChange={(command) => change('command', { command })}
                {...(local.command === undefined ? {} : { invalid: true, describedBy: commandRefusalId })}
              />
              <FieldRefusal refusal={local.command ?? refusalAt('command')} elementId={commandRefusalId} />
              <div className="board-pipeline-hook-dialog-field">
                <span className="board-pipeline-delivers-head">
                  <span className="board-pipeline-delivers-label">Reads</span>
                  <Toggletip label="About how the script reads them">{ABOUT_READS}</Toggletip>
                </span>
                {listOf('reads')}
              </div>
            </>
          )}
        {codeFields}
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
          {...BoardArtifactsPanelModel.deliveryLinesOf(form.workDoneBy === 'agent' ? instructions?.deliveredNames ?? null : null, form.delivers.map((file) => file.fileName))}
          aboutFileNames={ABOUT_FILE_NAMES}
        />
        <NetworkControl
          reachesNetwork={form.reachesNetwork}
          domains={form.domains}
          onToggle={() => change('network', { reachesNetwork: !form.reachesNetwork })}
          onAddDomain={(domain) => change('network', { domains: form.domains.includes(domain) ? form.domains : [...form.domains, domain] })}
          onRemoveDomain={(domain) => change('network', { domains: form.domains.filter((other) => other !== domain) })}
          {...optionalRefusal('refusal', local.network ?? refusalAt('network'))}
        />
        <Field label="Bound">
          {form.workDoneBy === 'agent'
            ? (
              <span className="board-pipeline-stepper-line">
                <NumberStepper
                  accessibleName="Bound in turns"
                  value={form.boundTurns}
                  step={1}
                  minimum={1}
                  unitText="turns"
                  lowerLabel="Fewer turns"
                  raiseLabel="More turns"
                  onChange={(boundTurns) => change('bound', { boundTurns })}
                />
                <Text>turns</Text>
              </span>
            )
            : (
              <span className="board-pipeline-stepper-line">
                <NumberStepper
                  accessibleName="Bound in minutes"
                  value={form.boundMinutes}
                  step={1}
                  minimum={1}
                  unitText={minutesWord}
                  lowerLabel="Fewer minutes"
                  raiseLabel="More minutes"
                  onChange={(boundMinutes) => change('bound', { boundMinutes })}
                />
                <Text>{minutesWord}</Text>
              </span>
            )}
          {form.workDoneBy === 'agent' && form.boundTurns > MANY_TURNS
            ? <Text typeRole="small" muted>{`Over ${String(MANY_TURNS)} turns the context may be full, and every turn spends many tokens.`}</Text>
            : null}
          <FieldRefusal refusal={refusalAt('bound')} />
        </Field>
        {form.workDoneBy === 'script'
          ? (
            <Field label="Secrets">
              {form.getsTheCode
                ? (
                  <>
                    <span className="board-pipeline-view-chips">{form.secrets.map((secret) => <code key={secret} className="board-pipeline-view-chip">{secret}</code>)}</span>
                    <Text typeRole="small" muted>Not for a hook that gets the code.</Text>
                  </>
                )
                : (
                  <ChipListField
                    label="Secrets"
                    values={form.secrets}
                    onAdd={(secret) => change('secrets', { secrets: form.secrets.includes(secret) ? form.secrets : [...form.secrets, secret] })}
                    onRemove={(secret) => change('secrets', { secrets: form.secrets.filter((other) => other !== secret) })}
                    addLabel="Add a secret"
                    removeLabel={(secret) => `Remove ${secret}`}
                    fieldLabel="Secret"
                  />
                )}
              <FieldRefusal refusal={refusalAt('secrets')} />
            </Field>
          )
          : null}
        <WhenItSaysNo
          variant="hook"
          choice={form.saysNo}
          returnCount={form.returnCount}
          onChoose={(saysNo) => change('whenItSaysNo', { saysNo })}
          onReturnCount={(returnCount) => change('whenItSaysNo', { returnCount })}
          {...(unavailable.length === 0 ? {} : { unavailableChoices: { choices: unavailable, line: HookPointModel.saysNoLineOf(target.hookPoint) } })}
          {...optionalRefusal('returnCountRefusal', refusalAt('whenItSaysNo'))}
          aboutSayingNo={ABOUT_SAYING_NO}
        />
      </>
    );
  return (
    <PipelineDialogFrame
      title={placed === null ? 'Add a hook' : 'Edit hook'}
      subtitle={HookPointModel.subtitleOf(target.hookPoint, definition)}
      isOpen
      onDismiss={onClose}
      width="wide"
      {...(placed === null ? {} : { removeAction: { label: 'Remove hook', onPress: () => remove(placed) } })}
      primary={{ label: placed === null ? 'Add hook' : 'Save', onPress: save, ...(reason === undefined ? {} : { disabledReason: reason }) }}
    >
      <View gap="sixteen">
        <TextField
          label="Name"
          value={form.name}
          onChange={(name) => change('name', { name })}
          {...(local.name === undefined ? {} : { invalid: true, describedBy: nameRefusalId })}
        />
        <FieldRefusal refusal={local.name ?? refusalAt('name')} elementId={nameRefusalId} />
        <Field label="Work done by">
          <WorkDoneBy
            work={form.workDoneBy}
            youAreBarred={!offers.doneByYou}
            onChoose={(workDoneBy) => {
              change('hook', { workDoneBy });
              // Another kind of work draws other fields, so a refusal at a field of the old one would stand where nothing shows it.
              setForgeRefusal(null);
            }}
          />
          <FieldRefusal refusal={refusalAt('workDoneBy')} />
        </Field>
        {workFields}
        {forgeRefusal?.field === 'hook'
          ? <p className="board-pipeline-failure-box" role="alert"><span className="board-pipeline-failure-box-words">{forgeRefusal.text}</span></p>
          : null}
      </View>
    </PipelineDialogFrame>
  );
}
