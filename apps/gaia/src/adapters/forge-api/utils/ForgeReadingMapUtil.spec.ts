/**
 * The reading mapper against its own contract, on documents its ingestions have checked: Hephaestus's state and pause to a condition, a
 * contract left out to `null`, warnings and notices, usage, interruption causes, a monitor target to its place on Gaia's board, and a newer
 * contract's reading with no fact of any document. The whole mappings are held by the ingestion specs.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardTarget }                                           from 'forge-contracts/BoardReadingDocuments';
import type { BoardSummaryDocument, SummaryHephaestusState }          from 'forge-contracts/BoardSummaryDocument';
import type { MonitorActivityEntryDocument, MonitorSnapshotDocument } from 'forge-contracts/MonitorSnapshotDocument';
import { FORGE_NOTICE_KINDS }                                         from '../../../shared/constants/ForgeNoticeKinds.ts';
import type { ForgeIdentity, ForgeRegistryFacts }                     from '../@types/ForgeDocumentReading.ts';
import { ForgeReadingMapUtil }                                        from './ForgeReadingMapUtil.ts';

const REGISTRY_FACTS: ForgeRegistryFacts = {
  trackerId:           'example-agency-1a2b',
  project:             'Example Agency',
  root:                '/Users/alexexample/development/example-agency',
  hephaestusUrl:       'http://127.0.0.1:4987/',
  hephaestusProcessId: 4242,
  program:             '/Users/alexexample/.bun/bin/forge',
  lastCommand:         'ticket ready',
  lastChangedAt:       '2026-11-12T08:00:00.000Z',
};

const IDENTITY: ForgeIdentity = {
  trackerId:      REGISTRY_FACTS.trackerId,
  project:        'Example Agency',
  codeVersion:    '3f9a2c1',
  installVersion: 27,
  processId:      4242,
  contracts:      null,
};

function summaryAt(state: SummaryHephaestusState, paused: boolean): BoardSummaryDocument {
  return {
    summaryVersion: 3,
    project:        'Example Agency',
    hephaestus:     { state, paused, url: null },
    readyTicketIds: [],
    jobs:           [],
    openDecisions:  0,
    openIncidents:  0,
    usage:          { resetsAt: null, window: null },
  };
}

describe('the condition of a forge', () => {
  test('follows Hephaestus\'s state, a held launch outranking a pause and a serving Hephaestus paused or live', () => {
    const conditions = ([
      ['serving', false],
      ['serving', true],
      ['held-by-install-change', true],
      ['restarting', false],
      ['down', false],
    ] as const).map(([state, paused]) => ForgeReadingMapUtil.countsOnlyReadingOf(summaryAt(state, paused), REGISTRY_FACTS, IDENTITY, 'stamp').condition);
    expect(conditions).toEqual(['live', 'paused', 'held', 'restarting', 'dormant']);
  });
});

function snapshotWith(changes: Partial<MonitorSnapshotDocument>): MonitorSnapshotDocument {
  return {
    monitorVersion: 6,
    trackerId:      REGISTRY_FACTS.trackerId,
    project:        'Example Agency',
    root:           REGISTRY_FACTS.root,
    hephaestus:     {
      state:       'serving',
      paused:      false,
      url:         REGISTRY_FACTS.hephaestusUrl,
      processId:   4242,
      startedAt:   '2026-11-12T08:00:00.000Z',
      codeVersion: '3f9a2c1',
    },
    concurrency: {
      limit:                        2,
      agentsInFlight:               0,
      machineLimit:                 null,
      machineAgentsInFlight:        null,
      ticketsWaitingForMachineSlot: null,
    },
    readyTicketIds: [],
    openIncidents:  0,
    attention:      [],
    jobs:           [],
    notices:        [],
    warnings:       [],
    today:          { deliveredTickets: 0, tokens: 0 },
    usage:          {
      resetsAt:              null,
      window:                null,
      currentWindow:         null,
      currentWindowResetsAt: null,
    },
    activity: [],
    pipeline: { readingVerdict: 'readable', setup: null },
    ...changes,
  };
}

describe('the warnings and notices of a snapshot read in full', () => {
  test('read a warning that an Assistant cannot come up as a notice, after the forge\'s own, and keep every other warning with its kind', () => {
    const newCode = { kind: 'new-code', text: 'new code is on disk: restart Hephaestus to run it' };
    const assistantDown = { kind: FORGE_NOTICE_KINDS.assistantDown, text: 'no Assistant can come up: open incidents take their defaults' };
    const restartFailed = { kind: 'restart-failed', text: 'the restart to code example-code failed at preflight: Example error; this Hephaestus keeps driving' };
    const reading = ForgeReadingMapUtil.fullReadingOf(snapshotWith({ notices: [newCode], warnings: [assistantDown, restartFailed] }), REGISTRY_FACTS, IDENTITY, 'stamp');
    expect([reading.notices, reading.warnings]).toEqual([[newCode, assistantDown], [restartFailed]]);
  });

  test('carry the current usage window beside the limit hit', () => {
    const usage = {
      resetsAt:              null,
      window:                null,
      currentWindow:         'five_hour',
      currentWindowResetsAt: '2026-11-12T15:00:00.000Z',
    };
    expect(ForgeReadingMapUtil.fullReadingOf(snapshotWith({ usage }), REGISTRY_FACTS, IDENTITY, 'stamp').usage).toEqual(usage);
  });
});

const INTERRUPTED_MONITOR_JOB = {
  id:                  'J4',
  kind:                'build',
  role:                'builder',
  state:               'interrupted',
  ticketIds:           ['004'],
  ticketTitle:         'Example checkout flow',
  attempt:             1,
  startedAt:           '2026-11-12T08:00:00.000Z',
  calls:               3,
  callBudget:          null,
  tokens:              1200,
  toolCalls:           2,
  lastToolCall:        null,
  runningSubagents:    0,
  silentSweeps:        0,
  quiet:               false,
  turn:                null,
  messagesWaiting:     0,
  lastLine:            null,
  waitingOnDecisionId: null,
  interruption:        'network-outage',
  target:              { subject: 'job', id: 'J4' },
} as const satisfies MonitorSnapshotDocument['jobs'][number];

describe('the pipeline of a snapshot read in full', () => {
  test('words every forge from the monitor alone: no pipeline and no record, a setup at its step of five, and an unreadable pipeline', () => {
    const pipelineOf = (pipeline: MonitorSnapshotDocument['pipeline']): unknown => {
      return ForgeReadingMapUtil.fullReadingOf(snapshotWith({ pipeline }), REGISTRY_FACTS, IDENTITY, 'stamp').pipeline;
    };
    expect(pipelineOf({ readingVerdict: 'absent', setup: null })).toEqual({ readingVerdict: 'absent', setup: null });
    expect(pipelineOf({ readingVerdict: 'absent', setup: { mode: 'setup', currentStep: 'constitution', stepCount: 5 } }))
      .toEqual({ readingVerdict: 'absent', setup: { mode: 'setup', currentStep: 'constitution', stepCount: 5 } });
    expect(pipelineOf({ readingVerdict: 'malformed', setup: null })).toEqual({ readingVerdict: 'malformed', setup: null });
  });

  test('reads an earlier forge\'s design step as the Pipeline step', () => {
    const earlierSetup = { mode: 'setup', currentStep: 'design', stepCount: 6 } as const;
    const reading = ForgeReadingMapUtil.fullReadingOf(snapshotWith({ pipeline: { readingVerdict: 'absent', setup: earlierSetup } }), REGISTRY_FACTS, IDENTITY, 'stamp');
    expect(reading.pipeline?.setup?.currentStep).toBe('pipeline');
  });

  test('is none for a forge read through its summary', () => {
    expect(ForgeReadingMapUtil.countsOnlyReadingOf(summaryAt('serving', false), REGISTRY_FACTS, IDENTITY, 'stamp').pipeline).toBeNull();
  });
});

describe('the interruption of a job', () => {
  test('is the monitor job\'s cause on its agent row, and null on the row of a summary\'s job, which carries none', () => {
    const fullReading = ForgeReadingMapUtil.fullReadingOf(snapshotWith({ jobs: [INTERRUPTED_MONITOR_JOB] }), REGISTRY_FACTS, IDENTITY, 'stamp');
    expect(fullReading.agents.map(({ jobId, interruption }) => [jobId, interruption])).toEqual([['J4', 'network-outage']]);
    const summaryJob = {
      id: 'J4', kind: 'build', role: 'builder', state: 'interrupted', ticketIds: ['004'], tokens: 1200
    };
    const summary = { ...summaryAt('serving', false), jobs: [summaryJob] };
    expect(ForgeReadingMapUtil.countsOnlyReadingOf(summary, REGISTRY_FACTS, IDENTITY, 'stamp').agents.map(({ interruption }) => interruption)).toEqual([null]);
  });
});

describe('the board routes of a snapshot read in full', () => {
  test('open each subject\'s place: a question, a ticket or a draft on the Kanban, a job, the Assistant for an incident, and none without a target', () => {
    const entryAt = (logPosition: number, target: BoardTarget | null): MonitorActivityEntryDocument => ({
      logPosition, at: '2026-11-12T08:00:00.000Z', category: 'landed', text: 'Ticket 001 landed', target,
    });
    const targets: readonly (BoardTarget | null)[] = [
      { subject: 'ticket', id: '001' }, { subject: 'draft', id: 'D2' }, { subject: 'decision', id: 'E2' }, { subject: 'job', id: 'J4' }, { subject: 'incident', id: 'I1' }, null,
    ];
    const reading = ForgeReadingMapUtil.fullReadingOf(snapshotWith({ activity: targets.map((target, i) => entryAt(i, target)) }), REGISTRY_FACTS, IDENTITY, 'stamp');
    expect(reading.activity.map(({ boardRoute }) => boardRoute)).toEqual([
      { tab: 'tickets', item: 'ticket/001' },
      { tab: 'tickets', item: 'draft/D2' },
      { tab: 'questions', item: 'E2' },
      { tab: 'agents', item: 'J4' },
      { tab: 'assistant', item: null },
      null,
    ]);
  });

  test('carry a job\'s target to its agent row', () => {
    const reading = ForgeReadingMapUtil.fullReadingOf(snapshotWith({ jobs: [INTERRUPTED_MONITOR_JOB] }), REGISTRY_FACTS, IDENTITY, 'stamp');
    expect(reading.agents.map(({ boardRoute }) => boardRoute)).toEqual([{ tab: 'agents', item: 'J4' }]);
  });
});

describe('the usage of a forge read through its summary', () => {
  test('is the limit hit and no current window, which a summary does not report', () => {
    expect(ForgeReadingMapUtil.countsOnlyReadingOf(summaryAt('serving', false), REGISTRY_FACTS, IDENTITY, 'stamp').usage).toEqual({
      resetsAt:              null,
      window:                null,
      currentWindow:         null,
      currentWindowResetsAt: null,
    });
  });
});

describe('identityOf', () => {
  test('reads a contract the identity leaves out as null', () => {
    const document = {
      identityVersion: 1,
      application:     'forge',
      trackerId:       REGISTRY_FACTS.trackerId,
      project:         'Example Agency',
      codeVersion:     '3f9a2c1',
      installVersion:  27,
      processId:       4242,
    } as const;
    expect(ForgeReadingMapUtil.identityOf({ ...document, contracts: { summary: 3, monitor: 1 } }).contracts).toEqual({
      summary: 3,
      monitor: 1,
      control: null,
    });
  });
});

describe('contractsWith', () => {
  test('sets the contract just read to the number its document carries, over what the identity names', () => {
    const identity = {
      ...IDENTITY,
      contracts: {
        summary: 3,
        monitor: 1,
        control: 1,
      },
    };
    expect(ForgeReadingMapUtil.contractsWith(identity, { monitor: 3 })).toEqual({
      summary: 3,
      monitor: 3,
      control: 1,
    });
    expect(ForgeReadingMapUtil.contractsWith(null, { summary: 3 })).toEqual({
      summary: 3,
      monitor: null,
      control: null,
    });
  });
});

describe('newerContractReadingOf', () => {
  test('takes the process id from the registry when the identity itself was not read', () => {
    const reading = ForgeReadingMapUtil.newerContractReadingOf(REGISTRY_FACTS, null, ForgeReadingMapUtil.contractsWith(null, {}));
    expect([reading.fidelity, reading.condition, reading.processId, reading.codeVersion, reading.lastReportedAt]).toEqual(['newer-contract', 'unreadable', 4242, null, null]);
  });
});
