/**
 * One run of a script hook as a line child of Talos: the launch request a run of it is started from, the outcome of that launch, the
 * line's state between passes, and how the run ended.
 */
import type { FrameRefusalReason }        from '../../../domain/talos/@types/TalosFrame.ts';
import type { ChildEnd, ChildEndReason }  from '../../../domain/talos/ChildRecord.ts';
import type { TicketRecordFileName }      from '../../../domain/tracker-model/@types/TicketArtifact.ts';
import type { ExecutableRefusal }         from '../../../lib/executable-resolver/ExecutableResolver.ts';
import type { ConfinementUnavailability } from '../../../lib/gate-confinement/GateConfinement.ts';

export interface ScriptHookLaunchRequest {
  /** The run's own identity, its job's id: it names the run's folders and reaches the program, which may use it to report once. */
  runIdentity:           string;
  ticketNumber:          string;
  /** The command's first word: a path of the main line, an absolute path or a name on the machine's search path. */
  program:               string;
  arguments:             readonly string[];
  timeBoundMilliseconds: number;
  /** Empty for a hook that reaches no network. */
  networkDomains:        readonly string[];
  /** Names of the machine's environment variables; only a hook that reads no code may have one. */
  secretNames:           readonly string[];
  /** The delivered and kept files it reads, by name; `*` stands for any run of characters. */
  readNames:             readonly string[];
  /** The ticket's record, when its Reads name it: served as it stands when the run starts. */
  readsKeptByForge?:     readonly TicketRecordFileName[];
  readsConstitution:     boolean;
  /** The snapshot of the commit handed over, for a hook that reads code; null for one that reads none. */
  codeSnapshot:          string | null;
  /** The main line's commit the program and every file a word names are read at. */
  mainLineTip:           string;
}

/** Why a run of a script hook could not run: at its launch nothing started; at its end the line's end says why. */
export type ScriptHookFailure =
  | { cause: 'secret-to-a-hook-that-reads-code' }
  | { cause: 'secret-name-unusable'; secretName: string }
  | { cause: 'program-not-on-the-main-line'; program: string }
  | { cause: 'program-refused'; refusal: ExecutableRefusal }
  | { cause: 'main-line-copies-unwritable'; reason: string }
  | { cause: 'reads-unwritable'; reason: string }
  | { cause: 'deliveries-folder-unmade'; reason: string }
  | { cause: 'confinement-unavailable'; unavailability: ConfinementUnavailability }
  | { cause: 'launch-refused'; reason: FrameRefusalReason }
  | { cause: 'time-bound'; runMilliseconds: number }
  | { cause: 'spawn-failed'; detail: string | null }
  | { cause: 'stopped'; endReason: Extract<ChildEndReason, 'signalled' | 'lease-ended' | 'paused'>; signal: string | null }
  | { cause: 'line-lost' }
  | { cause: 'delivery-short'; missing: readonly string[]; tooLarge: readonly string[] };

/** `talos-unavailable` launches nothing and leaves the run due at the next pass; `ticket-held` waits until the ticket can be used. */
export type ScriptHookLaunchOutcome =
  | { verdict: 'launched'; instance: number; damaged: readonly string[]; unmatched: readonly string[] }
  | { verdict: 'already-launched' }
  | { verdict: 'ticket-held' }
  | { verdict: 'talos-unavailable' }
  | { verdict: 'could-not-run'; failure: ScriptHookFailure };

/** `due-again` follows a clean quit that paused the line, whose next instance runs it again under the same identity. */
export type ScriptHookLineState =
  | { state: 'unlaunched' }
  | { state: 'running' }
  | { state: 'due-again' }
  | { state: 'ended'; end: ChildEnd | 'lost'; output: string };

export type ScriptHookVerdict =
  | { verdict: 'yes' }
  | { verdict: 'no'; exitCode: number }
  | { verdict: 'could-not-run'; failure: ScriptHookFailure };
