/**
 * The gate dialog: a gate's command, fix command, folder, phases and network, with its profile box; empty it adds a gate, and its prepare
 * variant edits a prepare step. At a proto-track's level it names the track, shows the board's value with Use the board's, and offers Turn
 * off on this track. Nothing is sent on Esc, × or Cancel, and a gate with no phase ticked cannot be saved.
 */

import { useId, useState }                                                   from 'react';
import type { BoardGateProfileRunDocument, BoardPipelineDefinitionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { BOARD_GATE_PHASES, type BoardPipelineNodeMark }                     from '../../../../@types/board/BoardVocabulary.ts';
import {
  Button,
  Dialog,
  Switch,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { ProfileLogFollower }                                  from '../../../@types/BoardServices.ts';
import { entityKeyOfScope, trackKeyOfScope, useMonorepoLevelScope } from '../entities/MonorepoLevelContext.ts';
import type { PipelineFlowEditSender }                              from '../flow/PipelineFlowEditSender.ts';
import { GatesAreaModel }                                           from '../gates/GatesAreaModel.ts';

import {
  GateDialogModel,
  type GateDialogSubject,
  type GateDialogTrackContext,
  type GateForm
} from './GateDialogModel.ts';
import { ProfileBox }     from './ProfileBox.tsx';
import { StepDialogFoot } from './StepDialogFoot.tsx';

export interface GateDialogProps {
  readonly subject:       GateDialogSubject;
  readonly draft:         BoardPipelineDefinitionDocument | null;
  /** The gate's mark in the subject's phase, for the kicker. */
  readonly mark:          BoardPipelineNodeMark;
  readonly profileRuns:   readonly BoardGateProfileRunDocument[];
  /** The open setup record a profile runs for; null on a live board. */
  readonly setupId:       string | null;
  readonly editSender:    PipelineFlowEditSender;
  readonly followLog?:    ProfileLogFollower;
  readonly onClose:       () => void;
  /** Present at a proto-track's level; `draft` is then the track's set in place of the board's gates and phases. */
  readonly trackContext?: GateDialogTrackContext;
}

interface TextFieldProps {
  readonly label:       string;
  /** A quiet clause after the label, such as who runs the command. */
  readonly labelAside?: string;
  readonly value:       string;
  readonly placeholder: string;
  readonly isMono:      boolean;
  readonly onChange:    (value: string) => void;
}

function TextField({
  label, labelAside, value, placeholder, isMono, onChange
}: TextFieldProps) {
  const inputId = useId();
  return (
    <span className="board-pipeline-dialog-field">
      <label className="board-pipeline-dialog-label" htmlFor={inputId}>
        {label}
        {labelAside === undefined ? null : <span className="board-pipeline-dialog-label-aside">{` · ${labelAside}`}</span>}
      </label>
      <input
        id={inputId}
        className="board-pipeline-dialog-input"
        data-mono={isMono ? '' : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  );
}

export function GateDialog({
  subject, draft, mark, profileRuns, setupId, editSender, followLog, onClose, trackContext
}: GateDialogProps) {
  const [form, setForm] = useState<GateForm>(() => GateDialogModel.formOf(subject, draft));
  const scope = useMonorepoLevelScope();
  const profileEntity = entityKeyOfScope(scope);
  const profileTrack = trackKeyOfScope(scope);
  const kicker = GateDialogModel.kickerOf(subject, draft, mark);
  const turnOffEdits = GateDialogModel.turnOffEditsOf(subject, draft);
  const networkLabelId = useId();
  const isPrepare = subject.rowKind === 'prepare';
  const isNew = subject.name === null;
  const change = (changes: Partial<GateForm>): void => setForm({ ...form, ...changes });
  const removeLabel = isPrepare ? 'Remove prepare step' : 'Remove gate';
  const remove = (): void => editSender.sendEdits(GateDialogModel.removeEditsOf(subject));
  return (
    <Dialog
      title={GateDialogModel.titleOf(subject)}
      kicker={trackContext === undefined ? kicker : GateDialogModel.trackKickerOf(kicker, trackContext)}
      isOpen
      onDismiss={onClose}
      closeLabel="Close"
      width="widest"
      foot={(
        <StepDialogFoot
          start={isNew ? null : (
            <>
              <Button label={removeLabel} emphasis="danger" disabled={!editSender.enabled} onPress={remove} />
              {trackContext === undefined || turnOffEdits.length === 0
                ? null
                : <Button label="Turn off on this track" emphasis="quiet" disabled={!editSender.enabled} onPress={() => editSender.sendEdits(turnOffEdits)} />}
            </>
          )}
          saveLabel={isPrepare ? 'Save prepare step' : 'Save gate'}
          canSave={editSender.enabled && GateDialogModel.canSave(subject, form)}
          refusal={editSender.refusal}
          onCancel={onClose}
          onSave={() => editSender.sendEdits(GateDialogModel.saveEditsOf(subject, form, draft))}
        />
      )}
    >
      <View gap="eighteen">
        {trackContext === undefined || isPrepare
          ? null
          : (
            <span className="board-pipeline-dialog-board-value">
              <Text muted>{GateDialogModel.boardValueTextOf(trackContext)}</Text>
              {trackContext.boardGate === null || isNew
                ? null
                : (
                  <Button
                    label="Use the board's"
                    emphasis="quiet"
                    disabled={!editSender.enabled}
                    onPress={() => editSender.sendEdits(GateDialogModel.boardValueEditsOf(trackContext))}
                  />
                )}
            </span>
          )}
        {isNew ? <TextField label="Name" value={form.name} placeholder={isPrepare ? 'install' : 'typecheck'} isMono onChange={(name) => change({ name })} /> : null}
        <TextField label="Command" value={form.run} placeholder="bun run typecheck" isMono onChange={(run) => change({ run })} />
        {isPrepare
          ? null
          : (
            <>
              <div className="board-pipeline-dialog-columns">
                <TextField
                  label="Fix command"
                  labelAside="the builder runs it first"
                  value={form.fix}
                  placeholder="None"
                  isMono
                  onChange={(fix) => change({ fix })}
                />
                <TextField label="Runs in" value={form.runsIn} placeholder="The worktree root" isMono onChange={(runsIn) => change({ runsIn })} />
              </div>
              <div className="board-pipeline-dialog-columns">
                <fieldset className="board-pipeline-dialog-phases">
                  <legend className="board-pipeline-dialog-label">Phases</legend>
                  <span className="board-pipeline-dialog-checks">
                    {BOARD_GATE_PHASES.map((phase) => (
                      <label key={phase} className="board-pipeline-dialog-check">
                        <input
                          type="checkbox"
                          checked={form.phases[phase]}
                          onChange={() => change({ phases: { ...form.phases, [phase]: !form.phases[phase] } })}
                        />
                        {GateDialogModel.PHASE_WORDS[phase]}
                      </label>
                    ))}
                  </span>
                </fieldset>
                <span className="board-pipeline-dialog-field">
                  <span className="board-pipeline-dialog-label" id={networkLabelId}>Network</span>
                  <span className="board-pipeline-dialog-switch-line">
                    <Switch labelledBy={networkLabelId} accessibleName="Network" checked={form.networkIsOn} onToggle={() => change({ networkIsOn: !form.networkIsOn })} />
                    <Text muted>{GateDialogModel.networkHintOf(form.networkIsOn)}</Text>
                  </span>
                </span>
              </div>
              {form.networkIsOn
                ? (
                  <TextField
                    label="Domains the gate may reach"
                    value={form.networkText}
                    placeholder="registry.example.com"
                    isMono
                    onChange={(networkText) => change({ networkText })}
                  />
                )
                : null}
              {subject.name === null
                ? null
                : (
                  <ProfileBox
                    view={GateDialogModel.profileBoxViewOf(subject.name, subject.phase, profileRuns, profileTrack)}
                    lead={GateDialogModel.profileLeadOf(subject.phase, trackContext ?? null)}
                    startCommand={GatesAreaModel.profileStartCommandOf(setupId, subject.name, subject.phase, profileEntity, profileTrack)}
                    {...(followLog === undefined ? {} : { followLog })}
                  />
                )}
            </>
          )}
      </View>
    </Dialog>
  );
}
