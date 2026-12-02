/**
 * progress.json both ways: keys the tool does not know are the owner's and survive in the file's order, an optional key is written only
 * once set, so a file without it keeps its bytes, and a model property with no stored form never reaches the file. The retired
 * `stageCounters` survives as an unknown key, since the per-stage counts are now read from the log.
 */
import { describe, expect, test } from 'bun:test';

import { JsonTextUtil }               from '../../../shared/utils/JsonTextUtil.ts';
import { emptyProgress, fileRow }     from '../../../testing/ProgressFixtures.ts';
import type { StoredProgressFile }    from '../@types/StoredProgressFile.ts';
import { ProgressFileProblemWording } from '../ProgressFileProblemWording.ts';
import { ProgressFileMappingUtil }    from './ProgressFileMappingUtil.ts';
import { ProgressFileValidationUtil } from './ProgressFileValidationUtil.ts';

/** Written as the writer indents it, so a round trip can be compared byte for byte. */
function storedTextWithUnknownKeys(): string {
  const progress = emptyProgress();
  fileRow(progress, { name: 'Example build' });
  const [row] = progress.tasks;
  const document = {
    version:       3,
    trackerId:     progress.trackerId,
    unknownTopKey: 'kept',
    project:       progress.project,
    startedAt:     progress.startedAt,
    view:          progress.view,
    nextTaskId:    progress.nextTaskId,
    tasks:         [{
      unknownLeadingRowKey: 1, ...row, history: [{ status: 'in-progress', unknownPhaseKey: true, at: '2026-09-18T20:05:00+02:00' }], unknownRowKey: 'kept'
    }],
    trailingKey: { nested: true },
  };
  return JsonTextUtil.storedFileTextOf(document);
}

/** Parsed from text and validated, as the ingestion does, since a typed literal cannot hold a key the type does not know. */
function storedDocumentOf(text: string): StoredProgressFile {
  const reading = ProgressFileValidationUtil.readingOf(JSON.parse(text));
  if (reading.verdict === 'unreadable') throw new Error(ProgressFileProblemWording.sentenceOf(reading.problem));
  return reading.document;
}

function writtenTextOf(document: StoredProgressFile): string {
  return JsonTextUtil.storedFileTextOf(document);
}

test('every top-level key but version, unknown ones included, comes through in the file\'s order', () => {
  const progress = ProgressFileMappingUtil.progressOf(storedDocumentOf(storedTextWithUnknownKeys()));
  expect(Object.keys(progress), 'version 3').toEqual(['trackerId', 'unknownTopKey', 'project', 'startedAt', 'view', 'nextTaskId', 'tasks', 'trailingKey']);
});

test('a row and a phase keep a key the tool does not know, where the file had it', () => {
  const progress = ProgressFileMappingUtil.progressOf(storedDocumentOf(storedTextWithUnknownKeys()));
  const [row]    = progress.tasks;
  expect(Object.keys(row ?? {}).at(0)).toBe('unknownLeadingRowKey');
  expect(Object.keys(row ?? {}).at(-1)).toBe('unknownRowKey');
  expect(Object.keys(row?.history?.[0] ?? {})).toEqual(['status', 'unknownPhaseKey', 'at']);
});

test('the mapped progress is a new object, so the document handed in is not the one a command changes', () => {
  const document = storedDocumentOf(storedTextWithUnknownKeys());
  expect(ProgressFileMappingUtil.progressOf(document)).not.toBe(document);
});

test('a file with unknown keys at the top level, on rows and on phases is written back byte for byte', () => {
  const text   = storedTextWithUnknownKeys();
  const stored = ProgressFileMappingUtil.storedDocumentOf(ProgressFileMappingUtil.progressOf(storedDocumentOf(text)));
  expect(Object.keys(stored)).toEqual(['version', 'trackerId', 'unknownTopKey', 'project', 'startedAt', 'view', 'nextTaskId', 'tasks', 'trailingKey']);
  expect(writtenTextOf(stored)).toBe(text);
});

// The documented exception in `docs/cli.md`: JavaScript lists an integer-like key before every other key, so it moves to the front.
test('an unknown key whose name is an integer keeps its value but moves to the front of its object on a write', () => {
  const text = storedTextWithUnknownKeys()
    .replace('"unknownTopKey": "kept",', '"unknownTopKey": "kept",\n  "2024": "top note",')
    .replace('"unknownRowKey": "kept"', '"unknownRowKey": "kept",\n      "2024": "row note"');
  const stored = ProgressFileMappingUtil.storedDocumentOf(ProgressFileMappingUtil.progressOf(storedDocumentOf(text)));
  expect(Object.keys(stored).slice(0, 2)).toEqual(['2024', 'version']);
  expect(Object.keys(stored.tasks[0] ?? {}).at(0)).toBe('2024');
  expect(stored).toMatchObject({ '2024': 'top note', tasks: [{ '2024': 'row note', unknownRowKey: 'kept' }] });
  expect(writtenTextOf(stored)).not.toBe(text);
});

// The retired Workflow dispatcher stored its state and run id here; a board it ran on keeps both keys as the owner's, unread and never rewritten.
test('a stored dispatcherState and dispatcherRunId are unknown keys: kept in place byte for byte, also across a Hephaestus state change', () => {
  const progress = emptyProgress();
  const text     = JsonTextUtil.storedFileTextOf({
    version:         3,
    trackerId:       progress.trackerId,
    project:         progress.project,
    startedAt:       progress.startedAt,
    view:            progress.view,
    nextTaskId:      progress.nextTaskId,
    hephaestusState: 'running',
    dispatcherState: 'finished',
    dispatcherRunId: 'wf_example-run',
    tasks:           [],
  });
  const mapped = ProgressFileMappingUtil.progressOf(storedDocumentOf(text));
  expect(writtenTextOf(ProgressFileMappingUtil.storedDocumentOf(mapped))).toBe(text);

  mapped.hephaestusState = 'paused';
  expect(writtenTextOf(ProgressFileMappingUtil.storedDocumentOf(mapped))).toBe(text.replace('"running"', '"paused"'));
});

test('an unknown key survives a change the Board makes to its row in place', () => {
  const progress = ProgressFileMappingUtil.progressOf(storedDocumentOf(storedTextWithUnknownKeys()));
  const [row]    = progress.tasks;
  if (row === undefined) throw new Error('the fixture files one row');
  Object.assign(row, { ...row, status: 'reviewed', reviewed: '2026-09-18T21:00:00+02:00' });
  const storedRow = ProgressFileMappingUtil.storedDocumentOf(progress).tasks[0];
  expect(Object.keys(storedRow ?? {})).toEqual([...Object.keys(row)]);
  expect(storedRow).toMatchObject({ unknownRowKey: 'kept', status: 'reviewed', reviewed: '2026-09-18T21:00:00+02:00' });
});

test('a property the model carries that is neither mapped nor read from the file never reaches the stored document', () => {
  const progress = ProgressFileMappingUtil.progressOf(storedDocumentOf(storedTextWithUnknownKeys()));
  const [row]    = progress.tasks;
  if (row === undefined) throw new Error('the fixture files one row');
  Object.assign(progress, { addedModelField: 'unmapped' });
  Object.assign(row, { addedModelField: 'unmapped' });
  Object.assign(row.history?.[0] ?? {}, { addedModelField: 'unmapped' });
  expect(writtenTextOf(ProgressFileMappingUtil.storedDocumentOf(progress))).toBe(storedTextWithUnknownKeys());
});

test('a progress built in memory, with no file behind it, is written with only the keys the mapper names', () => {
  const progress = emptyProgress();
  fileRow(progress, { name: 'Example build' });
  Object.assign(progress.tasks[0] ?? {}, { addedModelField: 'unmapped' });
  expect(JSON.stringify(ProgressFileMappingUtil.storedDocumentOf(progress))).not.toContain('addedModelField');
});

test('a row\'s greenPhase is written only once set: a row stored without it is written back byte for byte, and one with it keeps it', () => {
  const progress = emptyProgress();
  fileRow(progress, { name: 'Example build' });
  const [row]       = progress.tasks;
  const gatedRow    = { ...row, pipelineHash: '0f871814e52ef878', greenTree: '4b825dc642cb6eb9a060e54bf8d69288fbee4904' };
  const textOf      = (tasks: object[]): string => JsonTextUtil.storedFileTextOf({
    version: 3, trackerId: progress.trackerId, project: progress.project, startedAt: progress.startedAt, view: progress.view, nextTaskId: progress.nextTaskId, tasks,
  });
  const withoutPhase = textOf([gatedRow]);
  const withPhase    = textOf([{ ...gatedRow, greenPhase: 'review' }]);

  const mappedWithout = ProgressFileMappingUtil.progressOf(storedDocumentOf(withoutPhase));
  expect(Object.keys(mappedWithout.tasks[0] ?? {})).not.toContain('greenPhase');
  expect(writtenTextOf(ProgressFileMappingUtil.storedDocumentOf(mappedWithout))).toBe(withoutPhase);

  const mappedWith = ProgressFileMappingUtil.progressOf(storedDocumentOf(withPhase));
  expect(mappedWith.tasks[0]?.greenPhase).toBe('review');
  expect(writtenTextOf(ProgressFileMappingUtil.storedDocumentOf(mappedWith))).toBe(withPhase);
});

describe('a row\'s keys of an earlier build', () => {
  const RETIRED_ROW_KEYS = {
    pipelineHashes: { 'shop': '0f871814e52ef878', 'design-system': '9a1c2e7d3b4f5a60' },
    stage:          { name: 'package-review', entity: 'design-system', unknownStageKey: 'kept' },
    seals:          { 'design-system': '5d41402abc4b2a76' },
    packageReturns: 1,
  };

  function textOfRows(rows: object[]): string {
    const progress = emptyProgress();
    return JsonTextUtil.storedFileTextOf({
      version: 3, trackerId: progress.trackerId, project: progress.project, startedAt: progress.startedAt, view: progress.view, nextTaskId: 2, tasks: rows,
    });
  }

  function ticketRowOf(extraKeys: object = {}): object {
    const progress = emptyProgress();
    return { ...fileRow(progress, { name: 'Example build', ticket: '001' }), ...extraKeys };
  }

  test('are kept as unknown keys, byte for byte, whatever they hold', () => {
    const retiredCounters = [
      {
        'design-system/2': {
          redHandoffs: 1, failedPasses: 0, reviewRounds: 0, unknownCounterKey: 'kept'
        }
      },
      { 'shop/1': { redHandoffs: 0, failedPasses: -1 } },
      'not counts at all',
    ];
    for (const stageCounters of retiredCounters) {
      const stored  = textOfRows([ticketRowOf({ ...RETIRED_ROW_KEYS, stageCounters, trailingRowKey: 'kept' })]);
      const reading = ProgressFileValidationUtil.readingOf(JSON.parse(stored));
      const mapped  = ProgressFileMappingUtil.progressOf(storedDocumentOf(stored));

      expect(reading.verdict, JSON.stringify(stageCounters)).not.toBe('unreadable');
      expect(Reflect.get(mapped.tasks[0] ?? {}, 'stage')).toEqual(RETIRED_ROW_KEYS.stage);
      expect(writtenTextOf(ProgressFileMappingUtil.storedDocumentOf(mapped))).toBe(stored);
    }
  });
});
