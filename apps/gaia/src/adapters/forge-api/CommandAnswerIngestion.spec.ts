/**
 * The forge's answers to a board command, as a scratch forge recorded them. What matters: an applied command keeps its outcome and what it
 * started or saved; a refusal keeps its code, fields and sentence unchanged; a held launch reads as held; a body at another control version,
 * or one that is no answer, is unreadable and names its keys.
 */
import { describe, expect, test } from 'bun:test';

import { CommandAnswerIngestion }                                       from './CommandAnswerIngestion.ts';
import { recordedCommandAnswerOf }                                      from './testing/BoardDocuments.ts';
import { recordedPipelineCommandAnswerOf }                              from './testing/PipelineRecordRecordings.ts';
import { recordedQuestionCommandAnswerOf, recordedSessionMoveAnswerOf } from './testing/TicketDocumentsRecordings.ts';

const INGESTION = new CommandAnswerIngestion();

describe('answerOf, on the recorded answers', () => {
  test('reads an applied command, which started no job', async () => {
    const { status, body } = await recordedCommandAnswerOf('board-command-applied');
    expect(INGESTION.answerOf(status, body)).toEqual({
      outcome: 'applied', applied: 'done', startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: null
    });
  });

  test('reads the Assistant\'s switch applied, off and on again, which started no job', async () => {
    for (const situation of ['assistant-switched-off', 'assistant-switched-on'] as const) {
      const { status, body } = await recordedCommandAnswerOf(situation);
      expect(INGESTION.answerOf(status, body)).toEqual({
        outcome: 'applied', applied: 'done', startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: null
      });
    }
  });

  test('names the product owner an applied intake started', async () => {
    const { status, body } = await recordedCommandAnswerOf('intake-conversation');
    expect(INGESTION.answerOf(status, body)).toEqual({
      outcome: 'applied', applied: 'done', startedJobId: 'J3', writtenVersionNumber: null, pipelineRecordResult: null
    });
  });

  test('names the version an edit session\'s save of the spec left at the head', async () => {
    const { status, body } = await recordedSessionMoveAnswerOf();
    expect(INGESTION.answerOf(status, body)).toEqual({
      outcome: 'applied', applied: 'done', startedJobId: null, writtenVersionNumber: 1, pipelineRecordResult: null
    });
  });

  test('keeps the refusal of a session move on a file that is no markdown, its code and sentence unchanged', async () => {
    const { status, body } = await recordedSessionMoveAnswerOf('ticket-documents-session-refused');
    expect(INGESTION.answerOf(status, body)).toMatchObject({ outcome: 'refused', status: 409, refusal: { code: 'artifact-not-markdown' } });
  });

  test('keeps the refusal of the recorded ticket-hold: its code, its fields and the forge\'s sentence unchanged', async () => {
    const { status, body } = await recordedCommandAnswerOf('board-command-refused');
    expect(INGESTION.answerOf(status, body)).toEqual({
      outcome: 'refused',
      status:  409,
      refusal: {
        code:     'no-readable-ticket',
        fields:   { reference: '999' },
        sentence: 'There is no readable ticket 999. Run `forge ticket list` to see what this tracker holds; a file that will not parse is reported there as malformed.',
      },
      draftRefusalPlace: null,
    });
  });

  test('keeps a spec\'s approval refused while its agent\'s question is open, and applies the answer to that question', async () => {
    const refused = await recordedQuestionCommandAnswerOf('ticket-documents-question-open', 'ticket-document-approve');
    expect(INGESTION.answerOf(refused.status, refused.body)).toMatchObject({
      outcome: 'refused',
      status:  409,
      refusal: { code: 'document-has-open-questions', fields: { ticketId: '001', document: 'spec', decisionIds: ['E1'] } },
    });
    const answered = await recordedQuestionCommandAnswerOf('ticket-documents-question-answered', 'decision-answer');
    expect(INGESTION.answerOf(answered.status, answered.body)).toMatchObject({ outcome: 'applied', applied: 'done' });
  });

  test('keeps the refusal of a command the forge does not know', async () => {
    const { status, body } = await recordedCommandAnswerOf('board-command-unknown-kind');
    expect(INGESTION.answerOf(status, body)).toMatchObject({ outcome: 'refused', status: 400, refusal: { code: 'malformed-body', fields: {} } });
  });

  test('reads a launch held for an install change as held, with its refusal', async () => {
    const { status, body } = await recordedCommandAnswerOf('board-install-held');
    expect(INGESTION.answerOf(status, body)).toEqual({
      outcome: 'install-held',
      refusal: { code: 'launches-held-by-install-change', fields: {}, sentence: 'The install version changed, so launches are held until the board is updated.' },
    });
  });
});

describe('answerOf, on the recorded commands of the pipeline\'s draft', () => {
  test('reads the draft an edit left and the draft a check would leave', async () => {
    for (const situation of ['pipeline-draft-edited', 'pipeline-draft-checked'] as const) {
      const { status, body } = await recordedPipelineCommandAnswerOf(situation);
      const answer = INGESTION.answerOf(status, body);
      if (answer.outcome !== 'applied' || answer.pipelineRecordResult === null || !('draft' in answer.pipelineRecordResult)) throw new Error(`${situation} reads no draft`);
      expect(answer.pipelineRecordResult.draft).toMatchObject({ purpose: 'edit', baseVersionNumber: 1, differs: true });
    }
  });

  test('reads the version Update and a rollback applied, and no draft after a discard', async () => {
    const updated = await recordedPipelineCommandAnswerOf('pipeline-draft-updated');
    const updatedVersion = { versionNumber: 2, application: 'update-pipeline', appliedThrough: 'api' };
    expect(INGESTION.answerOf(updated.status, updated.body)).toMatchObject({ outcome: 'applied', pipelineRecordResult: { kind: 'pipeline-update', version: updatedVersion } });
    const rolledBack = await recordedPipelineCommandAnswerOf('pipeline-rolled-back');
    const rolledBackVersion = { versionNumber: 3, application: 'rollback', rolledBackTo: 1 };
    const rollbackResult = { kind: 'pipeline-rollback', version: rolledBackVersion };
    expect(INGESTION.answerOf(rolledBack.status, rolledBack.body)).toMatchObject({ outcome: 'applied', pipelineRecordResult: rollbackResult });
    const discarded = await recordedPipelineCommandAnswerOf('pipeline-draft-discarded');
    expect(INGESTION.answerOf(discarded.status, discarded.body)).toMatchObject({ outcome: 'applied', pipelineRecordResult: { kind: 'pipeline-discard', draft: null } });
  });

  test('names the row a refused edit falls at, a hook\'s by its id, and no place for a refusal that names none', async () => {
    const refused = await recordedPipelineCommandAnswerOf('pipeline-draft-refused');
    const gateRow = { row: { kind: 'gate', gateId: 'gate-9' }, field: null };
    expect(INGESTION.answerOf(refused.status, refused.body)).toMatchObject({ outcome: 'refused', refusal: { code: 'unknown-gate-identifier' }, draftRefusalPlace: gateRow });
    const hookRefused = await recordedPipelineCommandAnswerOf('pipeline-draft-hook-refused');
    const hookRow = { row: { kind: 'hook', hookId: 'hook-2' }, field: 'codeAccess' };
    expect(INGESTION.answerOf(hookRefused.status, hookRefused.body)).toMatchObject({ outcome: 'refused', refusal: { code: 'pipeline-draft-refused' }, draftRefusalPlace: hookRow });
    const rollbackRefused = await recordedPipelineCommandAnswerOf('pipeline-rollback-refused');
    const draftOpen = { code: 'pipeline-draft-open', fields: { changeCount: 1 } };
    expect(INGESTION.answerOf(rollbackRefused.status, rollbackRefused.body)).toMatchObject({ outcome: 'refused', refusal: draftOpen, draftRefusalPlace: null });
  });

  test('reads the steps\' and gate steps\' fields a save left, and places a refused step, a refusal raised inside an edit and a refused Update', async () => {
    const saved = await recordedPipelineCommandAnswerOf('pipeline-draft-steps-saved');
    const savedDefinition = {
      ticketPhase: { plan: { turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone' } },
      buildPhase:  { buildGates: { enabled: true, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 3 } } },
      reviewPhase: { reviewer: { context: [{ kind: 'constitution' }], boundTurns: 90, readsTheCode: false }, reviewGates: { enabled: false } },
      mergePhase:  { airlockMerge: { runMergeGates: false } },
    };
    expect(INGESTION.answerOf(saved.status, saved.body)).toMatchObject({ outcome: 'applied', pipelineRecordResult: { draft: { definition: savedDefinition } } });
    const places = [
      ['pipeline-draft-steps-refused', { row: { kind: 'step', stepKey: 'builder' }, field: 'boundTurns' }],
      ['pipeline-draft-refused-inside-an-edit', { row: { kind: 'hook', hookId: 'hook-1' }, field: 'reads[0]' }],
      ['pipeline-update-refused', { row: { kind: 'step', stepKey: 'builder' }, field: 'context[4]' }],
    ] as const;
    for (const [situation, place] of places) {
      const refused = await recordedPipelineCommandAnswerOf(situation);
      expect(INGESTION.answerOf(refused.status, refused.body)).toMatchObject({ outcome: 'refused', refusal: { code: 'pipeline-draft-refused' }, draftRefusalPlace: place });
    }
  });

  test('reads the draft an Update leaves waiting for its board documents\' commit, a copy among them, and a dialog left under its reserved hook', async () => {
    const waiting = await recordedPipelineCommandAnswerOf('board-documents-update-waiting');
    const waitingDraft = { updateRequest: { through: 'api' }, artifactChanges: [{ artifact: { agentStep: 'builder' } }] };
    expect(INGESTION.answerOf(waiting.status, waiting.body)).toMatchObject({ outcome: 'applied', pipelineRecordResult: { kind: 'pipeline-update', draft: waitingDraft } });
    const left = await recordedPipelineCommandAnswerOf('pipeline-dialog-left');
    const reservedAddAHook = { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-1' };
    expect(INGESTION.answerOf(left.status, left.body)).toMatchObject({ outcome: 'applied', pipelineRecordResult: { draft: { leftDialogs: [{ dialog: reservedAddAHook }] } } });
    const refused = await recordedPipelineCommandAnswerOf('board-documents-copy-refused');
    const alreadyCopied = { code: 'instructions-already-copied', fields: { agentStep: 'builder' } };
    expect(INGESTION.answerOf(refused.status, refused.body)).toMatchObject({ outcome: 'refused', refusal: alreadyCopied });
  });

  test('names the keys of a misshapen result, an Update with neither version nor draft among them, and shows a place Gaia cannot read at the top', () => {
    const misshapen = { controlVersion: 3, outcome: 'done', result: { kind: 'pipeline-update', version: {} } };
    expect(INGESTION.answerOf(200, misshapen)).toMatchObject({ outcome: 'unreadable', invalidKeys: expect.arrayContaining(['result.version.versionNumber']) });
    const neither = { controlVersion: 3, outcome: 'done', result: { kind: 'pipeline-update' } };
    expect(INGESTION.answerOf(200, neither)).toMatchObject({ outcome: 'unreadable', invalidKeys: ['result.version'] });
    const refusal = {
      controlVersion: 3, refusal: 'pipeline-draft-refused', fields: { place: { row: 'gate-1' } }, text: 'Example.'
    };
    expect(INGESTION.answerOf(409, refusal)).toMatchObject({ outcome: 'refused', draftRefusalPlace: null });
  });
});

describe('answerOf, on a body that is no answer', () => {
  test('reads a body at another control version, or with none, as unreadable', () => {
    expect(INGESTION.answerOf(200, { controlVersion: 4, outcome: 'done' })).toEqual({ outcome: 'unreadable', status: 200, invalidKeys: ['controlVersion'] });
    expect(INGESTION.answerOf(409, { refusal: 'example', fields: {}, text: 'Example.' })).toEqual({ outcome: 'unreadable', status: 409, invalidKeys: ['controlVersion'] });
  });

  test('names the keys of an applied answer or a refusal that is malformed', () => {
    expect(INGESTION.answerOf(200, { controlVersion: 3, outcome: 'example-outcome' })).toEqual({ outcome: 'unreadable', status: 200, invalidKeys: ['outcome'] });
    expect(INGESTION.answerOf(409, { controlVersion: 3, refusal: 'example', text: 'Example.' })).toEqual({ outcome: 'unreadable', status: 409, invalidKeys: ['fields'] });
  });

  test('reads no job from a result that names none as a string', () => {
    const answer = INGESTION.answerOf(200, { controlVersion: 3, outcome: 'nothing-to-do', result: { job: { id: 4 } } });
    expect(answer).toEqual({
      outcome: 'applied', applied: 'nothing-to-do', startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: null
    });
  });

  test('reads no written version from a result whose version is no whole number above 0', () => {
    for (const versionNumber of ['3', 0, 2.5, -1]) {
      expect(INGESTION.answerOf(200, { controlVersion: 3, outcome: 'done', result: { versionNumber } })).toMatchObject({ writtenVersionNumber: null });
    }
  });
});
