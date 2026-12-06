/**
 * What the log ingestion believes: every kind the Board logs passes, and every malformed id and field, swept from the schema, is refused
 * by name. A job kind or role `onboarder`, logged before the rename, reads as `pipeline-agent`, since the log is append-only and one
 * refused line would make the whole board unreadable.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join }                        from 'node:path';
import {
  describe,
  expect,
  onTestFinished,
  test
} from 'bun:test';

import type { LogRecord, LogRecordKind }                  from '../../domain/tracker-model/@types/LogRecord.ts';
import { DECISION_KINDS, INCIDENT_KINDS, INCIDENT_MOVES } from '../../domain/tracker-model/constants/DecisionAndIncidentVocabulary.ts';
import { START_KINDS }                                    from '../../domain/tracker-model/constants/JobStates.ts';
import { LOG_RECORD_SCHEMA, LOG_RECORD_SUBJECT_IDS }      from '../../domain/tracker-model/constants/LogRecordSchema.ts';
import { everyRecordKindTheBoardLogs }                    from '../../testing/EveryBoardLogRecord.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { OLDER_FORMAT_ADVICE }                            from '../constants/OlderFormatAdvice.ts';
import { LogFileIngestion }                               from './LogFileIngestion.ts';
import { LogFileProblemWording }                          from './LogFileProblemWording.ts';
import { logRecordProblemOf as recordProblemOf }          from './LogRecordProblem.ts';

/** A line's problem worded as the log's reader sees it after the file and line, so each case reads as that sentence. */
function logRecordProblemOf(value: unknown): string | null {
  const problem = recordProblemOf(value);
  return problem === null ? null : LogFileProblemWording.recordSentenceOf(problem);
}

const RECORDED_AT = '2026-09-18T21:30:54+02:00';

// The retired kinds nothing logs any more, as the retired `checks` verb stored them, so a log holding them is held to still read.
const RETIRED_RECORDS: readonly LogRecord[] = [
  { at: RECORDED_AT, kind: 'check-command-set', fields: { command: 'bun run example-checks' } },
  {
    at: RECORDED_AT, kind: 'ticket-check-command-restamped', ticketId: '001', fields: { command: 'bun run example-checks' }
  },
  { at: RECORDED_AT, kind: 'install-command-set', fields: { command: 'bun install --frozen-lockfile' } },
  { at: RECORDED_AT, kind: 'checks-definition-files-set', fields: { patterns: ['pyproject.toml'] } },
  { at: RECORDED_AT, kind: 'gate-key-command-set', fields: { command: 'bun --version' } },
  { at: RECORDED_AT, kind: 'gate-cache-paths-set', fields: { paths: ['~/.bun/install/cache'] } },
  { at: RECORDED_AT, kind: 'dispatcher-set', fields: { state: 'finished', runId: 'wf_example-run' } },
  {
    at: RECORDED_AT, kind: 'ticket-content-restored', ticketId: '001', fields: {}
  },
  // Groups and release tickets became tracks: their records and the refresh job's kind and outcome stay readable in an older log.
  {
    at: RECORDED_AT, kind: 'ticket-grouped', ticketId: '001', fields: { group: 'example-checkout' }
  },
  {
    at: RECORDED_AT, kind: 'ticket-release-marked', ticketId: '001', fields: { group: 'example-checkout' }
  },
  {
    at: RECORDED_AT, kind: 'ticket-release-cleared', ticketId: '001', fields: {}
  },
  {
    at:     RECORDED_AT,
    kind:   'job-launched',
    jobId:  'J9',
    fields: {
      kind: 'refresh', role: null, ticketIds: [], attempt: 1, target: 'group-example-checkout', parentJobId: null
    },
  },
  {
    at: RECORDED_AT, kind: 'job-ended', jobId: 'J9', fields: { outcome: 'refreshed', commit: 'a1b2c3d', deniedPermissions: [] }
  },
  // The setup record's own constitution and draft became the one draft, whose changes log `pipeline-draft-changed`.
  {
    at: RECORDED_AT, kind: 'pipeline-constitution-set', setupId: 'S1', fields: { by: 'agent', revision: 1 }
  },
  {
    at:      RECORDED_AT,
    kind:    'pipeline-draft-edited',
    setupId: 'S1',
    fields:  {
      by: 'agent', revision: 2, editIds: ['E1'], fields: ['review']
    }
  },
  {
    at: RECORDED_AT, kind: 'pipeline-draft-undone', setupId: 'S1', fields: { editId: 'E1', field: 'review', revision: 3 }
  },
  {
    at: RECORDED_AT, kind: 'pipeline-draft-discarded', setupId: 'S1', fields: { revision: 4 }
  },
];

const RECORDS_THE_BOARD_LOGS = [...everyRecordKindTheBoardLogs(RECORDED_AT), ...RETIRED_RECORDS];

// No field shape accepts an empty object, and an agent pair names its missing model.
const MALFORMED_VALUE = {};

function loggedRecordOf(kind: LogRecordKind): LogRecord {
  const record = RECORDS_THE_BOARD_LOGS.find((logged) => logged.kind === kind);
  if (record === undefined) throw new Error(`the Board logs no ${kind} record`);
  return record;
}

function withFields(kind: LogRecordKind, fields: Record<string, unknown>): Record<string, unknown> {
  const logged = loggedRecordOf(kind);
  return { ...logged, fields: { ...logged.fields, ...fields } };
}

function withKeys(kind: LogRecordKind, keys: Record<string, unknown>): Record<string, unknown> {
  return { ...loggedRecordOf(kind), ...keys };
}

const EXACT_REASONS: readonly (readonly [string, Record<string, unknown>, string])[] = [
  ['text', withFields('ticket-retitled', { to: null }), 'fields.to is not a string'],
  ['optional text', withFields('agent-stopped', { agentLabel: null }), 'fields.agentLabel is not a string'],
  ['priority', withFields('ticket-priority-changed', { to: 'urgent' }), 'fields.to is "urgent", which is not one of low, normal, high'],
  ['ticket size', withFields('ticket-size-changed', { to: 'm' }), 'fields.to is "m", which is not one of XS, S, M, L, XL, XXL'],
  ['optional ticket size', withFields('ticket-size-changed', { from: 'm' }), 'fields.from is "m", which is not one of XS, S, M, L, XL, XXL'],
  ['agent pair', withFields('ticket-agents-changed', { from: { model: 'gpt', effort: 'low' } }), 'fields.from.model is "gpt", which is not a known model'],
  ['agent pair effort', withFields('ticket-agents-changed', { to: { model: 'opus', effort: 'extreme' } }), 'fields.to.effort is "extreme", which is not a known effort'],
  ['ticket ids', withFields('ticket-dependencies-set', { dependsOn: ['001', 2] }), 'fields.dependsOn is not a list of ticket ids'],
  ['epic keys', withFields('ticket-epics-set', { epics: 'example-checkout' }), 'fields.epics is not a list of epic keys'],
  ['review round', withFields('ticket-rereviewed', { round: 1 }), 'fields.round is not a whole round of at least 2'],
  ['chart range', withFields('chart-range-set', { view: { kind: 'absolute', from: '-2h' } }), 'fields.view is not a chart range'],
  ['concurrency limit', withFields('concurrency-limit-set', { limit: 0 }), 'fields.limit is not a whole number of agents'],
  ['dispatcher state', withFields('dispatcher-set', { state: 'paused' }), 'fields.state is "paused", which is not one of running, finished, stopped'],
  ['dispatcher run id', withFields('dispatcher-set', { runId: '  ' }), 'fields.runId is neither null nor a run id'],
  ['check command', withFields('check-command-set', { command: ' ' }), 'fields.command is neither null nor a shell line that is not blank'],
  ['count', withFields('agent-stopped', { cacheReadInputTokens: -1 }), 'fields.cacheReadInputTokens is not a whole number of at least 0'],
  ['decision kind', withFields('decision-opened', { kind: 'first-run' }), `fields.kind is "first-run", which is not one of ${DECISION_KINDS.join(', ')}; ${OLDER_FORMAT_ADVICE}`],
  ['decision answer', withFields('decision-answered', { answer: { 'Ship it?': 1 } }), 'fields.answer is not an object of at least one answer keyed by its question'],
  ['empty decision answer', withFields('decision-answered', { answer: {} }), 'fields.answer is not an object of at least one answer keyed by its question'],
  ['incident kind', withFields('incident-opened', { kind: 'outage' }), `fields.kind is "outage", which is not one of ${INCIDENT_KINDS.join(', ')}`],
  ['incident move', withFields('incident-handled', { move: 'ticket-waive' }), `fields.move is "ticket-waive", which is not one of ${INCIDENT_MOVES.join(', ')}`],
  [
    'incident default cause',
    withFields('incident-defaulted', { cause: 'timeout' }),
    'fields.cause is "timeout", which is not one of turn-closed, turn-budget, no-assistant, assistant-off',
  ],
  ['optional ticket ids', withFields('hatch-applied', { ticketIds: ['001', 2] }), 'fields.ticketIds is not a list of ticket ids'],
  ['optional refusal status', withFields('hatch-applied', { status: 'denied' }), 'fields.status is "denied", which is not one of refused, unrepaired'],
  ['optional refusal detail', withFields('hatch-applied', { detail: { requestId: 'request-5' } }), 'fields.detail is not a refusal detail, an object naming its kind'],
  [
    'optional gate cache reports',
    withFields('gate-ran', { cacheReports: { phase: 'build', gates: [{ gateName: 'tests', cacheReport: 'warm' }] } }),
    'fields.cacheReports is not a gate run\'s cache reports, a phase and a list of gates each with a gateName and a cacheReport of hit, partial, miss or null',
  ],
  ['pipeline step kind', withFields('pipeline-step-ran', { stepKind: 'install' }), 'fields.stepKind is "install", which is not one of prepare, gate'],
  ['optional gate phase', withFields('pipeline-step-ran', { phase: 'deploy' }), 'fields.phase is "deploy", which is not one of build, review, merge'],
  ['pipeline step ending', withFields('pipeline-step-ran', { ending: 'cancelled' }), 'fields.ending is "cancelled", which is not one of passed, failed, cannot-run, time-bound'],
  ['start kind', withFields('start-classified', { kind: 'rebooted' }), `fields.kind is "rebooted", which is not one of ${START_KINDS.join(', ')}`],
  ['start origin', withFields('start-classified', { startOrigin: 'gaia' }), 'fields.startOrigin is "gaia", which is not one of user, successor'],
  ['decision id', withKeys('decision-answered', { decisionId: 7 }), 'decisionId is not a string'],
  ['incident id', withKeys('incident-escalated', { incidentId: null }), 'incidentId is not a string'],
  ['ticket id', withKeys('ticket-started', { ticketId: null }), 'ticketId is not a string'],
  ['epic key', withKeys('epic-edited', { epicKey: null }), 'epicKey is not a string'],
  ['task id', withKeys('review-bar-started', { taskId: 7.5 }), 'taskId is not a whole number'],
];

describe('a well-formed record', () => {
  test('the Board logs a record of every kind the schema knows', () => {
    expect(new Set(RECORDS_THE_BOARD_LOGS.map((record) => record.kind))).toEqual(new Set(Object.keys(LOG_RECORD_SCHEMA) as LogRecordKind[]));
  });

  test('every record the Board logs passes', () => {
    for (const record of RECORDS_THE_BOARD_LOGS) expect(logRecordProblemOf(record), record.kind).toBeNull();
  });

  test('a dispatcher record with no run passes, because a stopped dispatcher has none', () => {
    expect(logRecordProblemOf(withFields('dispatcher-set', { state: 'stopped', runId: null }))).toBeNull();
  });

  test('a check command record with no command passes, because a cleared setting has none', () => {
    expect(logRecordProblemOf(withFields('check-command-set', { command: null }))).toBeNull();
  });

  test('an agent stop naming its workflow run and label passes', () => {
    expect(logRecordProblemOf(withFields('agent-stopped', { workflowRunId: 'wf_example', agentLabel: 'build #7' }))).toBeNull();
  });

  test('a refused relayed request\'s record carrying its reply\'s status and detail passes, and so does one from before it carried a reply', () => {
    const refused = { outcome: 'refused', status: 'refused', detail: { kind: 'hatch-identity-mismatch', requestId: 'request-5', jobId: 'J1' } };
    expect(logRecordProblemOf(withFields('hatch-applied', refused))).toBeNull();
    expect(logRecordProblemOf(withFields('hatch-applied', { ticketIds: undefined }))).toBeNull();
  });

  test('a gate run carrying its gates\' cache reports passes, a gate that reported nothing included', () => {
    const cacheReports = { phase: 'merge', gates: [{ gateName: 'verify', cacheReport: 'hit' }, { gateName: 'audit', cacheReport: null }] };
    expect(logRecordProblemOf(withFields('gate-ran', { cacheReports }))).toBeNull();
  });

  test('a review bar on task 0 passes, as a row with id 0 reads', () => {
    expect(logRecordProblemOf(withKeys('review-bar-started', { taskId: 0 }))).toBeNull();
  });

  test('keys no kind knows are no reason to refuse a record', () => {
    expect(logRecordProblemOf({ ...loggedRecordOf('note'), source: 'a newer build' })).toBeNull();
  });
});

describe('a malformed record', () => {
  test('every id and every field of every kind is refused by name when malformed', () => {
    let checkedCount = 0;
    for (const record of RECORDS_THE_BOARD_LOGS) {
      const { subject, fields } = LOG_RECORD_SCHEMA[record.kind];
      for (const idKey of Object.keys(LOG_RECORD_SUBJECT_IDS[subject])) {
        expect(logRecordProblemOf(withKeys(record.kind, { [idKey]: MALFORMED_VALUE })), `${record.kind} ${idKey}`).toStartWith(`${idKey} is `);
        checkedCount += 1;
      }
      for (const name of Object.keys(fields)) {
        const reason = logRecordProblemOf(withFields(record.kind, { [name]: MALFORMED_VALUE }));
        expect(reason, `${record.kind} ${name}`).toMatch(new RegExp(`^fields\\.${name}[ .]`));
        checkedCount += 1;
      }
    }
    expect(checkedCount).toBeGreaterThan(RECORDS_THE_BOARD_LOGS.length);
  });

  test.each(EXACT_REASONS)('a malformed %s is refused with its own reason', (_shape, record, reason) => {
    expect(logRecordProblemOf(record)).toBe(reason);
  });

  test('a value that is not an object is refused', () => {
    expect(logRecordProblemOf(['note'])).toBe('it is not an object');
    expect(logRecordProblemOf(null)).toBe('it is not an object');
    expect(logRecordProblemOf('Example note')).toBe('it is not an object');
  });

  test('a record without a timestamp is refused naming at', () => {
    expect(logRecordProblemOf(withKeys('note', { at: 1_700_000_000 }))).toBe('at is not a string');
  });

  test('an unknown kind is refused as an earlier release\'s, and so is constructor, which every object carries', () => {
    expect(logRecordProblemOf(withKeys('note', { kind: 'ticket-done' }))).toBe(`kind is "ticket-done", which is not a kind of log record; ${OLDER_FORMAT_ADVICE}`);
    expect(logRecordProblemOf(withKeys('note', { kind: 'constructor' }))).toBe(`kind is "constructor", which is not a kind of log record; ${OLDER_FORMAT_ADVICE}`);
    expect(logRecordProblemOf(withKeys('note', { kind: undefined }))).toBe(`kind is undefined, which is not a kind of log record; ${OLDER_FORMAT_ADVICE}`);
  });

  test('a record a forge with entities logged is refused as an earlier release\'s', () => {
    expect(logRecordProblemOf(withKeys('note', { kind: 'entity-assigned' })))
      .toBe(`kind is "entity-assigned", which is not a kind of log record; ${OLDER_FORMAT_ADVICE}`);
    expect(logRecordProblemOf(withFields('decision-opened', { kind: 'need-for-root' })))
      .toBe(`fields.kind is "need-for-root", which is not one of ${DECISION_KINDS.join(', ')}; ${OLDER_FORMAT_ADVICE}`);
  });

  test('a record whose fields are missing or not an object is refused naming fields', () => {
    expect(logRecordProblemOf(withKeys('note', { fields: undefined }))).toBe('fields is not an object');
    expect(logRecordProblemOf(withKeys('tracker-cleared', { fields: [] }))).toBe('fields is not an object');
  });
});

describe('a record an earlier release logged for the retired job kind and role onboarder', () => {
  // The shape this repository's own board logged for one of its jobs before the rename.
  const OLDER_PIPELINE_AGENT_LAUNCH = '{"at":"2026-11-11T09:22:16+01:00","kind":"job-launched","jobId":"J2","fields":{"kind":"onboarder",'
    + '"role":"onboarder","ticketIds":[],"attempt":1,"target":null,"parentJobId":null}}\n';
  test('reads as a pipeline-agent launch, and the read leaves the log byte-identical', () => {
    const scratchDirectory = createScratchDirectory('log-older-pipeline-agent');
    onTestFinished(() => removeScratchDirectory(scratchDirectory));
    const logFilePath = join(scratchDirectory, 'log.jsonl');
    writeFileSync(logFilePath, OLDER_PIPELINE_AGENT_LAUNCH);
    expect(logRecordProblemOf(JSON.parse(OLDER_PIPELINE_AGENT_LAUNCH))).toBeNull();
    expect(new LogFileIngestion(logFilePath).read()).toEqual({
      verdict: 'readable',
      records: [{
        at:     '2026-11-11T09:22:16+01:00',
        kind:   'job-launched',
        jobId:  'J2',
        fields: {
          kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], attempt: 1, target: null, parentJobId: null
        },
      }],
    });
    expect(readFileSync(logFilePath, 'utf8')).toBe(OLDER_PIPELINE_AGENT_LAUNCH);
  });

  test('no other unknown job kind or role reads', () => {
    expect(logRecordProblemOf(withFields('job-launched', { kind: 'pipelineAgent' }))).toStartWith('fields.kind is "pipelineAgent"');
    expect(logRecordProblemOf(withFields('job-launched', { role: 'tester' }))).toStartWith('fields.role is "tester"');
  });
});
