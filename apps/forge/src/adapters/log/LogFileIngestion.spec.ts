/**
 * The log is read strictly: a missing file is an empty log, and any line that is not a well-formed record makes the file unreadable,
 * naming its line and field, since a person repairs it by hand from that reason alone. A later optional field leaves older lines readable.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';
import { afterAll, expect, test }                 from 'bun:test';

import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { LogFileReading }                            from './@types/StoredLog.ts';
import { LogFileIngestion }                               from './LogFileIngestion.ts';
import { LogFileProblemWording }                          from './LogFileProblemWording.ts';

const FILED_AT   = '2026-09-18T20:30:00+02:00';
const STARTED_AT = '2026-09-18T20:40:00+02:00';

const FILED: LogRecord = {
  at:       FILED_AT,
  kind:     'ticket-filed',
  ticketId: '003',
  fields:   { title: 'Example checkout flow' },
};

const STARTED: LogRecord = {
  at:       STARTED_AT,
  kind:     'ticket-started',
  ticketId: '003',
  fields:   {},
};

const scratchDirectories: string[] = [];

afterAll(() => {
  for (const directory of scratchDirectories) removeScratchDirectory(directory);
});

function scratchLogFilePath(prefix: string): string {
  const directory = createScratchDirectory(prefix);
  scratchDirectories.push(directory);
  return join(directory, 'log.jsonl');
}

function readBack(prefix: string, text: string): { logFilePath: string; reading: LogFileReading } {
  const logFilePath = scratchLogFilePath(prefix);
  writeFileSync(logFilePath, text);
  return { logFilePath, reading: new LogFileIngestion(logFilePath).read() };
}

function reasonOf(reading: LogFileReading): string {
  return reading.verdict === 'unreadable' ? LogFileProblemWording.sentenceOf(reading.problem) : `a ${reading.verdict} log`;
}

test('a missing log.jsonl is absent, not unreadable', () => {
  expect(new LogFileIngestion(scratchLogFilePath('log-absent')).read()).toEqual({ verdict: 'absent' });
});

test('an empty file is a readable log with no records', () => {
  expect(readBack('log-empty', '').reading).toEqual({ verdict: 'readable', records: [] });
});

test('records come back in file order', () => {
  const { reading } = readBack('log-order', `${JSON.stringify(FILED)}\n${JSON.stringify(STARTED)}\n`);
  expect(reading).toEqual({ verdict: 'readable', records: [FILED, STARTED] });
});

test('blank and whitespace-only lines are skipped, and a last line without a newline still reads', () => {
  const { reading } = readBack('log-blank-lines', `\n${JSON.stringify(FILED)}\n   \n\t\n${JSON.stringify(STARTED)}`);
  expect(reading).toEqual({ verdict: 'readable', records: [FILED, STARTED] });
});

test('a malformed record makes the file unreadable, naming the file, its 1-based line and the field', () => {
  const malformed = JSON.stringify({ at: STARTED_AT, kind: 'note', fields: { text: 7 } });
  const { logFilePath, reading } = readBack('log-bad-field', `${JSON.stringify(FILED)}\n\n${malformed}\n`);
  expect(reading.verdict).toBe('unreadable');
  expect(reasonOf(reading)).toBe(`${logFilePath}, line 3: fields.text is not a string`);
});

test('a line that is not JSON makes the file unreadable and says so', () => {
  const { logFilePath, reading } = readBack('log-not-json', `${JSON.stringify(FILED)}\n{ this is not json\n`);
  expect(reasonOf(reading)).toStartWith(`${logFilePath}, line 2: it is not valid JSON (`);
});

test('a directory where the file should be is unreadable, never absent', () => {
  const logFilePath = scratchLogFilePath('log-directory');
  mkdirSync(logFilePath);
  const reading = new LogFileIngestion(logFilePath).read();
  expect(reading.verdict).toBe('unreadable');
  expect(reasonOf(reading)).toStartWith(`${logFilePath}: it could not be read (`);
});

test('a read leaves the file byte for byte, a hand-spaced line included', () => {
  const text = `${JSON.stringify(FILED, null, 1).replaceAll('\n', '')}\n\n`;
  const { logFilePath, reading } = readBack('log-read-only', text);
  expect(reading.verdict).toBe('readable');
  expect(readFileSync(logFilePath, 'utf8')).toBe(text);
});

test('a product-owner launch stored before intakeText existed still reads, and one stored with it reads it back', () => {
  const fields = {
    kind: 'product-owner', role: 'product-owner', ticketIds: [], attempt: 1, target: null, parentJobId: null
  } as const;
  const older: LogRecord    = {
    at: STARTED_AT, kind: 'job-launched', jobId: 'J3', fields: { ...fields, ticketIds: [] }
  };
  const withText: LogRecord = {
    at: STARTED_AT, kind: 'job-launched', jobId: 'J3', fields: { ...fields, ticketIds: [], intakeText: 'Alex Example asks for a basket.' }
  };
  const { reading } = readBack('log-intake-text', `${JSON.stringify(older)}\n${JSON.stringify(withText)}\n`);
  expect(reading).toEqual({ verdict: 'readable', records: [older, withText] });
});

test('a start classification and a resume instruction read back as stored, the start\'s optional fields only where written', () => {
  const firstStart: LogRecord = { at: STARTED_AT, kind: 'start-classified', fields: { kind: 'first-start', startOrigin: 'user' } };
  const suspectedCrash: LogRecord = {
    at:     STARTED_AT,
    kind:   'start-classified',
    fields: {
      kind: 'machine-went-down', startOrigin: 'successor', previousGeneration: 2, crashSuspected: true, crashLogNumber: 2
    }
  };
  const resumeInstructed: LogRecord = {
    at: STARTED_AT, kind: 'job-resume-instructed', jobId: 'J4', fields: { childInstance: 3 }
  };
  const text = `${[firstStart, suspectedCrash, resumeInstructed].map((record) => JSON.stringify(record)).join('\n')}\n`;
  const { logFilePath, reading } = readBack('log-start-and-resume', text);
  expect(reading).toEqual({ verdict: 'readable', records: [firstStart, suspectedCrash, resumeInstructed] });
  expect(readFileSync(logFilePath, 'utf8')).toBe(text);
  const firstFields = reading.verdict === 'readable' ? reading.records[0]?.fields : undefined;
  expect(Object.keys(firstFields ?? {})).toEqual(['kind', 'startOrigin']);
});

test('a stored review record whose claim still holds handoffContradicted reads back with the claim\'s item and result alone', () => {
  const fields = {
    round:                   1,
    verdict:                 'released',
    reviewStartCommit:       'abc1234',
    fixReworkedCodeLines:    0,
    rebaseReworkedCodeLines: 0,
    totalReworkedCodeLines:  0,
    builderChangedFiles:     1,
    builderInsertions:       1,
    builderDeletions:        0,
    findings:                [],
  } as const;
  const storedLine = JSON.stringify({
    at: STARTED_AT, kind: 'review-recorded', taskId: 4, ticketId: '003', fields: { ...fields, claims: [{ item: 'A1', result: 'holds', handoffContradicted: false }] }
  });
  const recorded: LogRecord = {
    at: STARTED_AT, kind: 'review-recorded', taskId: 4, ticketId: '003', fields: { ...fields, claims: [{ item: 'A1', result: 'holds' }] }
  };
  const { reading } = readBack('log-claim-handoff-contradicted', `${storedLine}\n`);
  expect(reading).toEqual({ verdict: 'readable', records: [recorded] });
  const claim = reading.verdict === 'readable' && reading.records[0]?.kind === 'review-recorded' ? reading.records[0].fields.claims[0] : undefined;
  expect(Object.keys(claim ?? {})).toEqual(['item', 'result']);
});
