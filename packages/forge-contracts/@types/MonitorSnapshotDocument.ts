/**
 * The forge's `MonitorSnapshot`, from `GET /api/monitor` and each `monitor` event, at `monitorVersion: 6`, with the stream's handshake and
 * event: only the keys a reader checks, each string union in the wire's own spelling.
 */
import type { SystemVersion } from 'system-versions/VersionsDocument';

import type { MONITOR_INTERRUPTION_CAUSES }                                        from '../constants/MonitorInterruptionCauses.ts';
import type { BoardAppliedPipelineDocument, PipelineSetupMode, PipelineSetupStep } from './BoardPipelineDocuments.ts';
import type { BoardTarget }                                                        from './BoardReadingDocuments.ts';


/**
 * `ticket-held` from forge 6.1; `hook-wait`, a ticket that waits on User at a hook of its hook point, from forge 6.3; `sign-off`, a ticket
 * at an approval that waits for User's sign-off of its files, from forge 7.1; `code-asked-again`, a ticket whose code is put before User
 * again, and `bring-up-stalled`, a ticket whose bring-up's agent could not run, from forge 7.2.
 */
export type MonitorAttentionKind =
  | 'escalated-question'
  | 'question'
  | 'draft-ticket'
  | 'filing-draft'
  | 'review'
  | 'merge-accept'
  | 'ticket-held'
  | 'hook-wait'
  | 'sign-off'
  | 'code-asked-again'
  | 'bring-up-stalled';

/** `waiting since` from forge 7.1. */
export type MonitorAttentionStampWord = 'opened' | 'filed' | 'ready since' | 'reviewed' | 'held since' | 'waiting since';

export type MonitorAttentionActionLabel = 'Answer' | 'Ready' | 'Review' | 'Accept' | 'Open';

export type MonitorJobTurn = 'between-turns' | 'mid-turn';

export type MonitorInterruptionCause = typeof MONITOR_INTERRUPTION_CAUSES[number];

export type MonitorActivityCategory = 'needs-user' | 'landed' | 'agent' | 'forge';

export type MonitorHephaestusState = 'serving' | 'held-by-install-change' | 'restarting';

export interface MonitorHephaestusDocument {
  readonly state:       MonitorHephaestusState;
  readonly paused:      boolean;
  readonly url:         string;
  readonly processId:   number;
  readonly startedAt:   string;
  readonly codeVersion: string;
}

export interface MonitorConcurrencyDocument {
  readonly limit:                        number;
  readonly agentsInFlight:               number;
  readonly machineLimit:                 number | null;
  readonly machineAgentsInFlight:        number | null;
  readonly ticketsWaitingForMachineSlot: number | null;
}

export interface MonitorAttentionEntryDocument {
  readonly key:                     string;
  readonly kind:                    MonitorAttentionKind;
  readonly idText:                  string;
  readonly ticketIds:               readonly string[];
  readonly subject:                 string;
  readonly jobId:                   string | null;
  readonly askedBy:                 string | null;
  readonly decisionKind:            string | null;
  readonly escalatedFromIncidentId: string | null;
  readonly metaText:                string | null;
  readonly stamp:                   string;
  readonly stampWord:               MonitorAttentionStampWord;
  readonly actionLabel:             MonitorAttentionActionLabel;
  /** The thing the entry opens; a reader routes it to its own place for that subject. */
  readonly target:                  BoardTarget;
}

export interface MonitorJobDocument {
  readonly id:                  string;
  readonly kind:                string;
  readonly role:                string | null;
  readonly state:               string;
  readonly ticketIds:           readonly string[];
  readonly ticketTitle:         string | null;
  readonly attempt:             number;
  /** `''` when the forge lost the job's launch stamp. */
  readonly startedAt:           string;
  readonly calls:               number;
  readonly callBudget:          number | null;
  readonly tokens:              number;
  readonly toolCalls:           number;
  readonly lastToolCall:        string | null;
  readonly runningSubagents:    number;
  readonly silentSweeps:        number;
  readonly quiet:               boolean;
  readonly turn:                MonitorJobTurn | null;
  readonly messagesWaiting:     number;
  readonly lastLine:            string | null;
  readonly waitingOnDecisionId: string | null;
  /** The cause while the job is `interrupted`, from forge 1.19, absent from an older forge; `null` in every other state. */
  readonly interruption?:       MonitorInterruptionCause | null;
  readonly target:              BoardTarget;
}

/** A notice or a warning: the forge's kind and its own sentence. */
export interface MonitorNoticeDocument {
  readonly kind: string;
  readonly text: string;
}

export interface MonitorActivityEntryDocument {
  readonly logPosition: number;
  readonly at:          string;
  readonly category:    MonitorActivityCategory;
  readonly text:        string;
  /** `null` for an entry about the board's own. */
  readonly target:      BoardTarget | null;
}

export interface MonitorTodayDocument {
  readonly deliveredTickets: number;
  readonly tokens:           number;
}

/** The usage limit hit, both `null` when no limit was hit: the board summary's usage, and the monitor's under its current window. */
export interface UsageLimitDocument {
  readonly resetsAt: string | null;
  readonly window:   string | null;
}

/** The newest usage window a session of the board reported, under the limit or not, beside the limit hit; both `null` when none did. */
export interface MonitorUsageDocument extends UsageLimitDocument {
  readonly currentWindow:         string | null;
  readonly currentWindowResetsAt: string | null;
}

/** An open setup as the monitor names it: its mode, the step it stands at and how many steps it walks, 5 from forge 7.7. */
export interface MonitorPipelineSetupDocument {
  readonly mode:        PipelineSetupMode;
  readonly currentStep: PipelineSetupStep;
  readonly stepCount:   number;
}

/** Where the board's pipeline stands, so a reader of every forge words one with no pipeline without its board. From forge 7.7. */
export interface MonitorPipelineDocument {
  /** The applied pipeline's reading, as the board's `pipeline.readingVerdict`. */
  readonly readingVerdict: BoardAppliedPipelineDocument['readingVerdict'];
  /** `null` while no setup record is open. */
  readonly setup:          MonitorPipelineSetupDocument | null;
}

export interface MonitorSnapshotDocument {
  readonly monitorVersion: number;
  readonly trackerId:      string;
  readonly project:        string;
  readonly root:           string;
  readonly hephaestus:     MonitorHephaestusDocument;
  readonly concurrency:    MonitorConcurrencyDocument;
  readonly readyTicketIds: readonly string[];
  readonly openIncidents:  number;
  readonly attention:      readonly MonitorAttentionEntryDocument[];
  readonly jobs:           readonly MonitorJobDocument[];
  readonly notices:        readonly MonitorNoticeDocument[];
  /** The header's warnings: `restart-failed`, `assistant-down` and, from forge 4.5, `system-file-unreadable`. */
  readonly warnings:       readonly MonitorNoticeDocument[];
  readonly today:          MonitorTodayDocument;
  readonly usage:          MonitorUsageDocument;
  readonly activity:       readonly MonitorActivityEntryDocument[];
  /** From forge 7.7. */
  readonly pipeline:       MonitorPipelineDocument;
}

/** The first event of `GET /api/v5/monitor/events`, `event: handshake`, sent before any `monitor` event. */
export interface MonitorStreamHandshake {
  readonly systemVersion: SystemVersion;
}

/** Each `monitor` event of `GET /api/v5/monitor/events`: the whole snapshot, and beside its keys the forge's system version. */
export interface MonitorEventDocument extends MonitorSnapshotDocument {
  readonly systemVersion: SystemVersion;
}
