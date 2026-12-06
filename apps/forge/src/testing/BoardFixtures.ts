/**
 * A Board over synthetic records, with a logger that keeps every record in a list, for the Board's specs to assert reason codes, records
 * and changed tickets against. Test-only: nothing that ships may import `src/testing/`.
 */
import type { Draft }                 from '../domain/tracker-model/@types/Draft.ts';
import type { Epic, EpicFrontmatter } from '../domain/tracker-model/@types/Epic.ts';
import type { GateProfilesReading }   from '../domain/tracker-model/@types/GateProfile.ts';
import type { LogRecord }             from '../domain/tracker-model/@types/LogRecord.ts';
import {
  type BoardSettingsRecord,
  type GateDefinition,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  PIPELINE_DRAFT_FORMAT_VERSION,
  type PipelineDefinition,
  type PipelineDraftRecord,
  type PipelineVersionRecord,
  type PrepareStep
} from '../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords } from '../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { PipelineSetupReading }  from '../domain/tracker-model/@types/PipelineSetup.ts';
import type { Task }                  from '../domain/tracker-model/@types/Task.ts';
import type {
  RowedTicketStatus,
  Ticket,
  TicketFrontmatter,
  TicketStatus
} from '../domain/tracker-model/@types/Ticket.ts';
import type { TicketRecordReading }                     from '../domain/tracker-model/@types/TicketRecord.ts';
import type { TrackerProgress }                         from '../domain/tracker-model/@types/TrackerProgress.ts';
import { Board }                                        from '../domain/tracker-model/Board.ts';
import type { BoardRefusalDetail }                      from '../domain/tracker-model/BoardRefusal.ts';
import { refusalIsBoardRefusal }                        from '../domain/tracker-model/BoardRefusal.ts';
import type { HookPointHooks }                          from '../domain/tracker-model/HookPointMoves.ts';
import { createLogger }                                 from '../domain/tracker-model/Logger.ts';
import type { TicketPipelineView }                      from '../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { HookPointStateUtil }                           from '../domain/tracker-model/utils/HookPointStateUtil.ts';
import { PipelineDefinitionUtil }                       from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { type ExampleBoardSettings, pipelineRecordsOf } from './PipelineRecordsOfDefinition.ts';
import type { TicketDocumentsFixture }                  from './TicketDocumentFixtures.ts';

const FIXTURE_STARTED_AT = '2026-09-18T09:00:00+02:00';

export interface BoardFixture {
  board:    Board;
  progress: TrackerProgress;
  tickets:  Ticket[];
  records:  LogRecord[];
}

export function taskFixture(overrides: Partial<Task> = {}): Task {
  return {
    id:     1,
    name:   'Example storefront task',
    status: 'committed',
    start:  null,
    end:    null,
    owner:  'Alex Example',
    note:   '',
    ticket: null,
    tokens: null,
    ...overrides,
  };
}

export function ticketFixture(overrides: Partial<TicketFrontmatter> = {}): Ticket {
  const frontmatter: TicketFrontmatter = {
    id:          '001',
    title:       'Example checkout page',
    type:        'ticket',
    status:      'committed',
    filed:       FIXTURE_STARTED_AT,
    updated:     FIXTURE_STARTED_AT,
    started:     null,
    finished:    null,
    delivered:   null,
    abandonedAt: null,
    task:        null,
    ...overrides,
  };
  return { frontmatter, request: '' };
}

export function epicFixture(overrides: Partial<EpicFrontmatter> = {}): Epic {
  const frontmatter: EpicFrontmatter = {
    key:   'example-checkout',
    title: 'Example checkout redesign',
    slot:  1,
    extra: [],
    ...overrides,
  };
  return { frontmatter, body: '' };
}

/** A ticket's pipeline view of one definition, with no hooks at any hook point, as every view reads until hooks are in the record. */
export function ticketPipelineViewFixture(definition: PipelineDefinition = PipelineDefinitionUtil.defaultDefinitionOf()): TicketPipelineView {
  return { ...definition, hookPoints: HookPointStateUtil.byHookPoint(() => ({ pipelineVersion: null, hooks: [] })) };
}

/** The next task id is one past the highest row handed in, as a tracker that filed those rows itself would hold. */
export function boardFixture(contents: {
  tasks?:                        Task[];
  tickets?:                      Ticket[];
  epics?:                        Epic[];
  drafts?:                       Draft[];
  concurrencyLimit?:             number;
  /** Stored as version 1, as Apply stores it, with `boardSettings`. */
  definition?:                   PipelineDefinition;
  boardSettings?:                ExampleBoardSettings;
  /** The stored versions, draft and settings; absent, those of `definition`. */
  pipelineRecords?:              StoredPipelineRecords;
  pipelineSetup?:                PipelineSetupReading;
  gateProfiles?:                 GateProfilesReading;
  ticketDocuments?:              readonly TicketDocumentsFixture[];
  unreadableArtifactSessionIds?: readonly string[];
  ticketRecordReadings?:         ReadonlyMap<string, TicketRecordReading>;
  hookPointHooks?:               HookPointHooks;
  storedLogRecords?:             readonly LogRecord[];
} = {}): BoardFixture {
  const tasks      = contents.tasks ?? [];
  const tickets    = contents.tickets ?? [];
  const epics      = contents.epics ?? [];
  const records: LogRecord[] = [];
  const progress: TrackerProgress = {
    trackerId:  'example-tracker-id',
    project:    'Example Agency',
    startedAt:  FIXTURE_STARTED_AT,
    view:       { kind: 'auto' },
    nextTaskId: Math.max(0, ...tasks.map((task) => task.id)) + 1,
    ...(contents.concurrencyLimit === undefined ? {} : { concurrencyLimit: contents.concurrencyLimit }),
    tasks,
  };
  const board = new Board({
    progress,
    tickets,
    epics,
    drafts:                 contents.drafts ?? [],
    logger:                 createLogger((record) => records.push(record)),
    ...(contents.pipelineRecords !== undefined ? { pipelineRecords: contents.pipelineRecords } : {}),
    ...(contents.pipelineRecords === undefined && contents.definition !== undefined ? { pipelineRecords: pipelineRecordsOf(contents.definition, contents.boardSettings) } : {}),
    ...(contents.pipelineSetup === undefined ? {} : { pipelineSetup: contents.pipelineSetup }),
    ...(contents.gateProfiles === undefined ? {} : { gateProfiles: contents.gateProfiles }),
    artifactSessionRecords: (contents.ticketDocuments ?? []).map((fixture) => fixture.sessionRecord),
    ...(contents.unreadableArtifactSessionIds === undefined ? {} : { unreadableArtifactSessionIds: contents.unreadableArtifactSessionIds }),
    ...(contents.hookPointHooks === undefined ? {} : { hookPointHooks: contents.hookPointHooks }),
    ...(contents.storedLogRecords === undefined ? {} : { storedLogRecords: contents.storedLogRecords }),
    ticketRecordReadings:   new Map([
      ...(contents.ticketDocuments ?? []).map((fixture) => [fixture.sessionRecord.ticketNumber, fixture.ticketRecordReading] as const),
      ...(contents.ticketRecordReadings ?? new Map<string, TicketRecordReading>()),
    ]),
  });
  board.holdDocumentTexts((contents.ticketDocuments ?? []).flatMap((fixture) => fixture.texts));
  return {
    board,
    progress,
    tickets,
    records,
  };
}

/** The detail of the Board refusal the change throws; any other error is rethrown, and a change that is not refused fails. */
export function refusalDetailOf(change: () => unknown): BoardRefusalDetail {
  try {
    change();
  } catch (error) {
    if (refusalIsBoardRefusal(error)) return error.detail;
    throw error;
  }
  throw new Error('The change was not refused.');
}

/** A ticket has a row once readied: filing and the filer's close file none. */
function statusHasARow(status: TicketStatus): status is RowedTicketStatus {
  return status !== 'draft' && status !== 'ready-for-review';
}

/** One ticket `001` in the status, held or not, with its row where the status has one, and no job on it. */
export function ticketInStatusFixture(status: TicketStatus, hold: string | null, contents: { definition?: PipelineDefinition } = {}): BoardFixture {
  const hasARow = statusHasARow(status);
  const ticket  = ticketFixture({ status, task: hasARow ? 1 : null, ...(hold === null ? {} : { hold }) });
  return boardFixture({
    ...contents,
    tickets: [ticket],
    tasks:   hasARow ? [taskFixture({ ticket: '001', status })] : [],
  });
}

export function gateDefinitionFixture(overrides: Partial<GateDefinition> = {}): GateDefinition {
  return {
    gateId:                'gate-1',
    name:                  'Example lint',
    folder:                null,
    command:               'bun run lint',
    fixCommand:            null,
    network:               { kind: 'does-not-reach' },
    writesOutsideWorktree: [],
    definedBy:             [],
    forgeOnly:             false,
    ...overrides,
  };
}

export function prepareStepFixture(overrides: Partial<PrepareStep> = {}): PrepareStep {
  return {
    prepareStepId: 'prepare-1',
    name:          'Example install',
    folder:        null,
    command:       'bun install --frozen-lockfile',
    network:       { kind: 'does-not-reach' },
    ...overrides,
  };
}

/** The default definition with one prepare step and two gates, the first placed in every gate step and the second at the merge only. */
export function pipelineDefinitionFixture(): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.prepareSteps = [prepareStepFixture()];
  definition.gates = [
    gateDefinitionFixture(),
    gateDefinitionFixture({
      gateId: 'gate-2', name: 'Example tests', command: 'bun test', folder: '/apps/example', network: { kind: 'reaches', domains: ['registry.example.com'] },
    }),
  ];
  definition.buildPhase.buildGates.placedGateIds = ['gate-1'];
  definition.reviewPhase.reviewGates.placedGateIds = ['gate-1'];
  definition.mergePhase.airlockMerge.placedGateIds = ['gate-1', 'gate-2'];
  return definition;
}

export function pipelineVersionFixture(overrides: Partial<PipelineVersionRecord> = {}): PipelineVersionRecord {
  return {
    formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
    versionNumber:        1,
    appliedAt:            FIXTURE_STARTED_AT,
    appliedBy:            'USER',
    application:          'apply-pipeline',
    appliedThrough:       'command-line',
    identifiersIssued:    { hooks: 0, gates: 2, prepareSteps: 1 },
    definition:           pipelineDefinitionFixture(),
    boardDocumentsCommit: null,
    ...overrides,
  };
}

export function boardSettingsFixture(overrides: Partial<BoardSettingsRecord> = {}): BoardSettingsRecord {
  return { formatVersion: 1, ...overrides };
}

export function pipelineDraftFixture(overrides: Partial<PipelineDraftRecord> = {}): PipelineDraftRecord {
  return {
    formatVersion:           PIPELINE_DRAFT_FORMAT_VERSION,
    definitionFormatVersion: PIPELINE_DEFINITION_FORMAT_VERSION,
    purpose:                 'edit',
    baseVersionNumber:       1,
    revision:                0,
    identifiersIssued:       { hooks: 0, gates: 2, prepareSteps: 1 },
    definition:              pipelineDefinitionFixture(),
    changes:                 [],
    boardDocumentChanges:    [],
    leftDialogs:             [],
    ...overrides,
  };
}
