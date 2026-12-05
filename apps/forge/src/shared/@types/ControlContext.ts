/**
 * What the control service takes from its caller besides the command and the hold: the message wording, which lives in `cli/`, the reading
 * of main's `forge/constitution.md`, which Hephaestus's instruction files own, and the live Hephaestus of a board, which only the caller's
 * process can judge.
 */
import type { GatePhase }            from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateProfileRunEnding } from '../../domain/tracker-model/@types/GateProfile.ts';
import type {
  AppliedThrough,
  CopyableAgentStep,
  DraftEditKind,
  GateId,
  RowReference
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DefaultInstructions } from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type {
  BillingKeyReadingOf,
  MainConstitutionReading,
  OfferedBillingModesOf,
  PipelineCheck,
  PipelineSetupStep,
  SetupQuestionReply
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { HandedOverFolder }        from './ArtifactHandOver.ts';
import type { TrackMergeTicketWording } from './TrackMergeTicketWording.ts';

/**
 * A User move on the setup record or its draft that the pipeline agent must hear about, or the end of User's check or benchmark, as values. The agent
 * has no read of the record, so a change of the draft carries the kinds and rows it changed, and the constitution's text where it changed.
 */
export type SetupMessage =
  | { kind: 'question-answered'; setupId: string; questionId: string; reply: SetupQuestionReply }
  | { kind: 'step-continued'; setupId: string; step: PipelineSetupStep; currentStep: PipelineSetupStep }
  | {
    kind:          'setup-draft-changed';
    setupId:       string;
    draftRevision: number;
    editKinds:     readonly DraftEditKind[];
    rows:          readonly RowReference[];
    /** The constitution's whole text where the change wrote it; null where it did not. */
    constitution:  string | null;
  }
  | { kind: 'setup-resumed'; setupId: string; mainMovedByCommits: number; changedPaths: readonly string[] }
  | { kind: 'check-requested'; setupId: string; draftRevision: number; gateNames: readonly string[] }
  /** Hephaestus's, once the check ended `checked` or `cannot-run`. */
  | { kind: 'check-ended'; setupId: string; check: Readonly<PipelineCheck> }
  /** Hephaestus's, once a benchmark of a gate of the setup's draft ended by itself; User started it, and the agent may ask about it. */
  | {
    kind:                'profile-ended';
    setupId:             string;
    gateId:              GateId;
    gateName:            string;
    phase:               GatePhase;
    ending:              GateProfileRunEnding;
    elapsedMilliseconds: number;
  };

/** The live Hephaestus a by-hand delivery is refused for: where it serves, and the Hephaestus lock that names it. */
export interface LiveHephaestus {
  url:                    string;
  hephaestusLockFilePath: string;
}

export interface ControlContext {
  setupMessageWordingOf:    (message: SetupMessage) => string;
  /** Main's `forge/constitution.md` in the repository at `rootDirectory`, as git answers for it on the main line. */
  mainConstitutionOf:       (rootDirectory: string) => MainConstitutionReading;
  /** A board document on the main line, by its project path; absent where no update of the pipeline applies, which then reads none. */
  mainBoardDocumentOf?:     (rootDirectory: string, documentPath: string) => MainConstitutionReading;
  /** Forge's installed default of a step, which "Copy and change" copies; `null` where it is not installed, or no copy applies. */
  defaultInstructionsOf?:   (rootDirectory: string, agentStep: CopyableAgentStep) => DefaultInstructions | null;
  /**
   * The live Hephaestus that owns the lifecycle of the board in this data folder; `null` where the applier runs inside it, which applies its
   * own commands in its own hold.
   */
  liveHephaestusOf:         (dataFolder: string) => LiveHephaestus | null;
  /** The ways a vendor's agent bills, through this process's agent adapter: a billing and an agent change are judged by it. */
  offeredBillingModesOf:    OfferedBillingModesOf;
  /** Whether a billing's API key is set in this process's environment, by the variable its billing option names; absent reads every key as set. */
  billingKeyReadingOf?:     BillingKeyReadingOf;
  /** Words the ticket a track's Merge to main or Bring main in files; absent where no track command applies (a relayed request). */
  trackMergeTicketWording?: TrackMergeTicketWording;
  /** Where the command came from, which a pipeline version records; absent is the command line, a relayed verb's too. */
  commandChannel?:          AppliedThrough;
  /** A relayed hand-over's job folder, listed before the hold; absent everywhere else, where a hand-over is refused. */
  handedOverFolder?:        HandedOverFolder;
}
