/**
 * The pipeline record's three reads, as a scratch forge recorded them, and bodies that are none of them. What matters: each reading verdict
 * maps into the model with every value it carries; a version the forge holds no file of keeps the forge's refusal unchanged; a body of an
 * unknown verdict, a misshapen one, or any other status is unreadable and names its keys.
 */
import { describe, expect, test } from 'bun:test';

import { PipelineRecordIngestion }    from './PipelineRecordIngestion.ts';
import {
  RECORDED_VERSION_NUMBERS,
  recordedPipelineDraftAnswerOf,
  recordedPipelineVersionAnswerOf,
  recordedPipelineVersionsAnswerOf,
} from './testing/PipelineRecordRecordings.ts';

const INGESTION = new PipelineRecordIngestion();

describe('versionsOf, on the recorded answers', () => {
  test('reads no versions before one is applied', async () => {
    const { status, body } = await recordedPipelineVersionsAnswerOf('pipeline-versions-absent');
    expect(INGESTION.versionsOf(status, body)).toEqual({ verdict: 'read', reading: { readingVerdict: 'absent' } });
  });

  test('reads every applied version, lowest first, with how and through which channel it came', async () => {
    const { status, body } = await recordedPipelineVersionsAnswerOf('pipeline-versions-applied');
    const reading = INGESTION.versionsOf(status, body);
    if (reading.verdict !== 'read' || reading.reading.readingVerdict !== 'readable') throw new Error('the recorded versions do not read');
    expect(reading.reading.appliedVersionNumber).toBe(3);
    expect(reading.reading.versions.map(({
      versionNumber, application, appliedThrough, rolledBackTo
    }) => [versionNumber, application, appliedThrough, rolledBackTo]))
      .toEqual([[1, 'update-pipeline', 'command-line', null], [2, 'update-pipeline', 'api', null], [3, 'rollback', 'api', 1]]);
  });
});

describe('versionOf, on the recorded answers', () => {
  test('reads a version with its definition, its gate placed in each gate step and its prepare step in run order', async () => {
    const { status, body } = await recordedPipelineVersionAnswerOf('pipeline-version-readable');
    const reading = INGESTION.versionOf(status, body);
    if (reading.verdict !== 'read' || reading.reading.readingVerdict !== 'readable') throw new Error('the recorded version does not read');
    const { versionNumber, definition } = reading.reading.version;
    expect(versionNumber).toBe(RECORDED_VERSION_NUMBERS.readable);
    expect(definition.gates).toEqual([{
      gateId:                'gate-1',
      name:                  'unit',
      folder:                null,
      command:               'bun test',
      fixCommand:            null,
      network:               { kind: 'reaches', domains: ['registry.example.com'] },
      writesOutsideWorktree: [],
      definedBy:             [],
      forgeOnly:             false,
    }]);
    expect(definition.buildPhase.buildGates.placedGateIds).toEqual(['gate-1']);
    expect(definition.prepareSteps).toEqual([{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install', network: { kind: 'does-not-reach' }
    }]);
  });

  test('keeps the forge\'s refusal of a number no version file holds: its code, fields and sentence unchanged', async () => {
    const { status, body } = await recordedPipelineVersionAnswerOf('pipeline-version-unknown');
    const reading = INGESTION.versionOf(status, body);
    expect(reading).toMatchObject({ verdict: 'refused', refusal: { code: 'unknown-pipeline-version', fields: { versionNumber: RECORDED_VERSION_NUMBERS.unknown } } });
    expect(reading.verdict === 'refused' ? reading.refusal.sentence : null).toBe((body as { readonly text: string }).text);
  });
});

describe('draftOf, on the recorded answers', () => {
  test('reads no draft while none is open', async () => {
    const { status, body } = await recordedPipelineDraftAnswerOf('pipeline-draft-absent');
    expect(INGESTION.draftOf(status, body)).toEqual({ verdict: 'read', reading: { readingVerdict: 'absent' } });
  });

  test('reads the draft an edit opened, with its count of changes and the one change it made', async () => {
    const { status, body } = await recordedPipelineDraftAnswerOf('pipeline-draft-edited');
    const reading = INGESTION.draftOf(status, body);
    if (reading.verdict !== 'read' || reading.reading.readingVerdict !== 'readable') throw new Error('the recorded draft does not read');
    const { draft } = reading.reading;
    expect([draft.purpose, draft.baseVersionNumber, draft.revision, draft.changeCount, draft.differs]).toEqual(['edit', 1, 1, 1, true]);
    expect(draft.changes).toEqual([{
      changeNumber: 1,
      by:           'user',
      through:      'api',
      editKinds:    ['define-gate', 'set-step-switch'],
      rows:         expect.arrayContaining([{ kind: 'step', stepKey: 'approve-the-spec' }]),
      at:           expect.any(String),
    }]);
    expect(draft.definition.ticketPhase.specApproval.enabled).toBe(true);
  });
});

describe('a body that is none of the reads', () => {
  test('names the reading verdict of a body with none, or one no shape holds', () => {
    expect(INGESTION.draftOf(200, { draft: {} })).toEqual({ verdict: 'unreadable', invalidKeys: ['readingVerdict'] });
    expect(INGESTION.versionOf(200, { readingVerdict: 'absent' })).toEqual({ verdict: 'unreadable', invalidKeys: ['readingVerdict'] });
  });

  test('names the keys of a body that does not fit its verdict\'s shape, and the status of any other answer', () => {
    const wordedNumber = { readingVerdict: 'readable', versions: [], appliedVersionNumber: 'one' };
    expect(INGESTION.versionsOf(200, wordedNumber)).toEqual({ verdict: 'unreadable', invalidKeys: ['appliedVersionNumber'] });
    expect(INGESTION.versionsOf(200, { readingVerdict: 'malformed' })).toEqual({ verdict: 'unreadable', invalidKeys: ['reason'] });
    expect(INGESTION.draftOf(500, { readingVerdict: 'absent' })).toEqual({ verdict: 'unreadable', invalidKeys: ['status'] });
    expect(INGESTION.versionOf(404, { refusal: 'unknown-pipeline-version' })).toEqual({ verdict: 'unreadable', invalidKeys: ['fields', 'text'] });
  });

  test('reads a record of an earlier format as older, and a damaged one as malformed with the forge\'s reason', () => {
    expect(INGESTION.versionsOf(200, { readingVerdict: 'older' })).toEqual({ verdict: 'read', reading: { readingVerdict: 'older' } });
    const malformed = { readingVerdict: 'malformed', reason: 'Example reason.' } as const;
    expect(INGESTION.draftOf(200, malformed)).toEqual({ verdict: 'read', reading: malformed });
  });
});
