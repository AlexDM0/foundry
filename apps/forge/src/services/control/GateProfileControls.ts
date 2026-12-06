/**
 * User's gate profile kinds: a start queues one gate in one phase from the pipeline's one draft or the applied pipeline; a stop ends a queued
 * run or asks Hephaestus to end a running one. Only User's press sends them, and each field of the untrusted body is checked before the Board is touched.
 */
import type { GateProfileChanged }                  from '../../domain/tracker-model/@types/BoardChanges.ts';
import { GATE_PHASES, type GatePhase }              from '../../domain/tracker-model/@types/GatePhase.ts';
import type { ProfiledGate }                        from '../../domain/tracker-model/@types/GateProfile.ts';
import type { PipelineGate }                        from '../../domain/tracker-model/@types/Pipeline.ts';
import type { ControlCommandOf as CommandOf }       from '../../shared/@types/ControlCommand.ts';
import type { BoardTransaction }                    from '../tracker/BoardTransaction.ts';
import { refuseMalformedSetupCommand, textFieldOf } from './PipelineSetupControls.ts';
import { requireReadablePipeline }                  from './SettingControls.ts';

type GateProfileStartCommand = CommandOf<'gate-profile-start'>;

function phaseFieldOf(command: GateProfileStartCommand): GatePhase {
  const phase = GATE_PHASES.find((candidate) => candidate === command.phase);
  if (phase === undefined) refuseMalformedSetupCommand(command.kind, 'phase');
  return phase;
}

function fromDraftFieldOf(command: GateProfileStartCommand): boolean {
  const fromDraft = Object.hasOwn(command, 'fromDraft') ? command.fromDraft : undefined;
  if (typeof fromDraft !== 'boolean') refuseMalformedSetupCommand(command.kind, 'fromDraft');
  return fromDraft;
}

/** What a profile runs of the gate: never its `writes`, which a profile is not granted, nor its fix. */
function profiledGateOf(gate: Readonly<PipelineGate>): ProfiledGate {
  return {
    name: gate.name,
    run:  gate.run,
    ...(gate.in === undefined ? {} : { in: gate.in }),
    ...(gate.network === undefined ? {} : { network: [...gate.network] }),
  };
}

function startGateProfile(command: GateProfileStartCommand, change: BoardTransaction): GateProfileChanged {
  const fromDraft = fromDraftFieldOf(command);
  const gateName  = textFieldOf(command, 'gateName');
  const phase     = phaseFieldOf(command);
  if (!fromDraft) requireReadablePipeline(change);
  const source    = change.board.gateToProfileOf(fromDraft, gateName);
  return change.board.queueGateProfile({
    fromDraft,
    setupId: fromDraft ? change.board.pipelineSetup()?.setupId ?? null : null,
    gateId:  source.gateId,
    phase,
    gate:    profiledGateOf(source.gate),
    prepare: [...source.prepare],
  }, change.at);
}

function stopGateProfile(command: CommandOf<'gate-profile-stop'>, change: BoardTransaction): GateProfileChanged & { changed?: false } {
  return change.board.stopGateProfile(textFieldOf(command, 'profileRunId'), change.at);
}

export const GATE_PROFILE_CONTROLS = {
  'gate-profile-start': startGateProfile,
  'gate-profile-stop':  stopGateProfile,
} as const;

/** The kinds User sends about the gate profiles, each applied here. */
export type GateProfileCommandKind = keyof typeof GATE_PROFILE_CONTROLS;
