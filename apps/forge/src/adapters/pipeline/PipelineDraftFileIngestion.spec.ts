/**
 * The draft is read whole or judged: a draft of another definition format holds a definition forge cannot read, so it is `older` as a
 * lower draft format is, and each damaged field of the envelope or a change is malformed with the field named. Never a throw. A pair for
 * the product owner, the pipeline agent or the Assistant has no key in a definition, so a draft holding one is malformed at it.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterAll,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocumentChange, DraftChange, LeftDialog } from '../../domain/tracker-model/@types/Pipeline.ts';
import { pipelineDraftFixture }                              from '../../testing/BoardFixtures.ts';
import { createScratchDirectory, removeScratchDirectory }    from '../../testing/ScratchWorkspace.ts';
import { PipelineDraftFileIngestion }                        from './PipelineDraftFileIngestion.ts';

const scratchDirectory = createScratchDirectory('pipeline-draft-ingestion');
afterAll(() => { removeScratchDirectory(scratchDirectory); });

let fileCount = 0;

function readingOfText(text: string): ReturnType<PipelineDraftFileIngestion['read']> {
  fileCount += 1;
  const folder = join(scratchDirectory, String(fileCount));
  mkdirSync(folder, { recursive: true });
  const filePath = join(folder, 'pipeline-draft.json');
  writeFileSync(filePath, text);
  return new PipelineDraftFileIngestion(filePath).read();
}

const EXAMPLE_CHANGE: DraftChange = {
  changeNumber: 1,
  by:           'user',
  through:      'api',
  editKinds:    ['set-review-phase', 'save-gate-step'],
  rows:         [
    { kind: 'phase', phase: 'review' },
    { kind: 'step', stepKey: 'review-gates' },
    { kind: 'gate', gateId: 'gate-2' },
    { kind: 'prepare-step', prepareStepId: 'prepare-1' },
  ],
  at: '2026-11-20T10:00:00+01:00',
};

const EXAMPLE_DOCUMENT_CHANGE: BoardDocumentChange = {
  document:            { kind: 'hook-instructions', hookId: 'hook-1' },
  change:              { kind: 'write', markdown: '# Example check\n' },
  mainBlobWhenStarted: null,
};

const EXAMPLE_COPY: BoardDocumentChange = {
  document: { kind: 'instructions-copy', agentStep: 'builder' },
  change:   {
    kind: 'copy-from-default', markdown: '# Builder\n', copiedFromDefaultMarkdown: '# Builder\n', copiedFromDefaultHash: 'a1b2c3d4'
  },
  mainBlobWhenStarted: '0123456789abcdef0123456789abcdef01234567',
};

const EXAMPLE_LEFT_DIALOG: LeftDialog = {
  dialog:      { kind: 'row', row: { kind: 'step', stepKey: 'builder' } },
  unsavedEdit: { kind: 'save-agent-step', stepKey: 'builder', name: 'Example builder' },
};

const README_ROW = { kind: 'board-document', document: { kind: 'readme' } };

const WAITING_UPDATE = {
  through: 'api', state: 'waiting', reason: null, blockingFiles: [], gitFailure: null
};

const STORED_DRAFT = JSON.parse(JSON.stringify(pipelineDraftFixture({ revision: 3, changes: [EXAMPLE_CHANGE] }))) as Record<string, unknown>;

function storedText(overrides: Record<string, unknown>): string {
  return `${JSON.stringify({ ...STORED_DRAFT, ...overrides })}\n`;
}

describe('a readable draft', () => {
  test('reads back as the record it holds, its changes with it', () => {
    expect(readingOfText(storedText({}))).toEqual({ verdict: 'readable', draft: pipelineDraftFixture({ revision: 3, changes: [EXAMPLE_CHANGE] }) });
  });

  test('a forge that stores no board document change and no left dialog reads both lists empty', () => {
    expect(readingOfText(storedText({}))).toMatchObject({ verdict: 'readable', draft: { boardDocumentChanges: [], leftDialogs: [] } });
  });

  test('a board document change of each kind and a left dialog of each kind read back as they were stored', () => {
    const boardDocumentChanges = [EXAMPLE_DOCUMENT_CHANGE, EXAMPLE_COPY, { document: { kind: 'constitution' }, change: { kind: 'remove' }, mainBlobWhenStarted: null }];
    const leftDialogs = [
      EXAMPLE_LEFT_DIALOG,
      { dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-3' }, unsavedEdit: { kind: 'add-hook' } },
      { dialog: { kind: 'new-gate', placeInGateStep: null }, unsavedEdit: { kind: 'define-gate' } },
      { dialog: { kind: 'new-gate', placeInGateStep: 'review-gates' }, unsavedEdit: { kind: 'define-gate' } },
      { dialog: { kind: 'add-a-prepare-step' }, unsavedEdit: { kind: 'add-prepare-step' } },
    ];
    expect(readingOfText(storedText({ boardDocumentChanges, leftDialogs }))).toMatchObject({ verdict: 'readable', draft: { boardDocumentChanges, leftDialogs } });
  });

  test.each([
    ['waiting', {
      through: 'api', state: 'waiting', reason: null, blockingFiles: [], gitFailure: null
    }],
    ['held', {
      through: 'command-line', state: 'held', reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'], gitFailure: null
    }],
    ['refused', {
      through: 'api', state: 'refused', reason: 'constitution-commit-unsigned', blockingFiles: [], gitFailure: 'error: gpg failed to sign the data'
    }],
  ])('an update %s for the board documents\' commit reads back as stored, and none is no key at all', (_state, updateRequest) => {
    expect(readingOfText(storedText({ updateRequest }))).toMatchObject({ verdict: 'readable', draft: { updateRequest } });
    expect(readingOfText(storedText({}))).toEqual({ verdict: 'readable', draft: expect.not.objectContaining({ updateRequest: expect.anything() }) });
  });

  test('a change\'s row naming a board document and the agent beside one read back as stored, and no agent is no key', () => {
    const documentChange = { ...EXAMPLE_CHANGE, editKinds: ['write-board-document'], rows: [{ kind: 'board-document', document: { kind: 'constitution' } }] };
    const documentAgent = {
      jobId: 'J4', document: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first', proposedEdit: { markdown: '# Builder\n', at: '2026-12-05T10:00:00+01:00' }
    };
    expect(readingOfText(storedText({ changes: [documentChange], documentAgent }))).toMatchObject({ verdict: 'readable', draft: { changes: [documentChange], documentAgent } });
    expect(readingOfText(storedText({}))).toEqual({ verdict: 'readable', draft: expect.not.objectContaining({ documentAgent: expect.anything() }) });
  });

  test('a draft of a board with no version reads with no base', () => {
    expect(readingOfText(storedText({ baseVersionNumber: null }))).toMatchObject({ verdict: 'readable', draft: { baseVersionNumber: null } });
  });

  test('no draft is absent', () => {
    expect(new PipelineDraftFileIngestion(join(scratchDirectory, 'nowhere.json')).read()).toEqual({ verdict: 'absent' });
  });
});

describe('an older draft', () => {
  test.each([
    ['no format version', { formatVersion: undefined }],
    ['a definition of the format of pipeline.json', { definitionFormatVersion: 5 }],
    ['a definition of the format before Delivers', { definitionFormatVersion: 6 }],
    ['a definition of the format before hooks', { definitionFormatVersion: 7 }],
    ['a definition of the format before the approvals\' lists', { definitionFormatVersion: 8 }],
    ['a definition of the format before the steps\' Context, bounds and gate steps\' switches', { definitionFormatVersion: 9 }],
    ['a draft of the format before its board documents and left dialogs', { formatVersion: 1 }],
    ['a draft of the format before a board document\'s change named its kind and row', { formatVersion: 2 }],
    ['a definition of a later format', { definitionFormatVersion: 11 }],
    ['no definition format', { definitionFormatVersion: undefined }],
  ])('%s is older', (_case, overrides) => {
    expect(readingOfText(storedText(overrides))).toMatchObject({ verdict: 'older' });
  });
});

const OUTSIDE_THE_SIX = { kind: 'instructions-copy', agentStep: 'assistant' };
const NEW_GATE_IN_NO_GATE_STEP = { kind: 'new-gate', placeInGateStep: 'builder' };
const NOT_A_GIT_NAME_PROBLEM = { code: 'not-a-git-object-name', field: 'boardDocumentChanges[0].mainBlobWhenStarted' };

function documentChangeWith(fields: Record<string, unknown>): Record<string, unknown> {
  return { boardDocumentChanges: [{ ...EXAMPLE_DOCUMENT_CHANGE, ...fields }] };
}

function leftDialogWith(fields: Record<string, unknown>): Record<string, unknown> {
  return { leftDialogs: [{ ...EXAMPLE_LEFT_DIALOG, ...fields }] };
}

function problemAt(field: string): unknown {
  return { code: 'not-one-of', field };
}

const GATE_ROW_BY_NAME         = { kind: 'gate', gateId: 'Example lint' };
const GATE_ROW_BY_NAME_PROBLEM = { code: 'not-an-identifier', field: 'changes[0].rows[0].gateId', form: 'gate-<number>' };

describe('a malformed draft', () => {
  test.each<[string, Record<string, unknown>, unknown]>([
    ['a higher draft format', { formatVersion: 4 }, { code: 'newer-format', field: 'formatVersion', storedVersion: 4 }],
    ['a definition format that is no number', { definitionFormatVersion: 'six' }, { code: 'not-a-whole-number', field: 'definitionFormatVersion' }],
    ['an unknown key', { undoneChanges: [] }, { code: 'unknown-pipeline-key', key: 'undoneChanges' }],
    ['no board document changes', { boardDocumentChanges: undefined }, { code: 'missing', field: 'boardDocumentChanges' }],
    ['a change of a document forge does not know', documentChangeWith({ document: { kind: 'readme' } }), problemAt('boardDocumentChanges[0].document.kind')],
    ['a copy of an agent outside the six', documentChangeWith({ document: OUTSIDE_THE_SIX }), problemAt('boardDocumentChanges[0].document.agentStep')],
    ['a main blob that is no git name', documentChangeWith({ mainBlobWhenStarted: 'HEAD' }), NOT_A_GIT_NAME_PROBLEM],
    ['a left dialog of an unknown kind of edit', leftDialogWith({ unsavedEdit: { kind: 'add-entity' } }), problemAt('leftDialogs[0].unsavedEdit.kind')],
    ['a left dialog of a new gate placed in no gate step', leftDialogWith({ dialog: NEW_GATE_IN_NO_GATE_STEP }), problemAt('leftDialogs[0].dialog.placeInGateStep')],
    ['an update in an unknown state', { updateRequest: { ...WAITING_UPDATE, state: 'landing' } }, { code: 'not-one-of', field: 'updateRequest.state' }],
    ['a held update with no reason', { updateRequest: { ...WAITING_UPDATE, state: 'held' } }, { code: 'not-one-of', field: 'updateRequest.reason' }],
    ['an update with a key of its own', { updateRequest: { ...WAITING_UPDATE, commitJobId: 'J1' } }, { code: 'unknown-pipeline-key', field: 'updateRequest', key: 'commitJobId' }],
    ['an unknown purpose', { purpose: 'review' }, { code: 'not-one-of', field: 'purpose' }],
    ['an agent beside a document writing in an unknown way', {
      documentAgent: {
        jobId: 'J4', document: { kind: 'constitution' }, writes: 'sometimes', proposedEdit: null
      }
    }, { code: 'not-one-of', field: 'documentAgent.writes' }],
    ['a row of a board document forge does not know', { changes: [{ ...EXAMPLE_CHANGE, rows: [README_ROW] }] }, problemAt('changes[0].rows[0].document.kind')],
    ['a base under one', { baseVersionNumber: 0 }, { code: 'not-a-whole-number-of-at-least', field: 'baseVersionNumber', lowest: 1 }],
    ['a negative revision', { revision: -1 }, { code: 'not-a-whole-number-of-at-least', field: 'revision', lowest: 0 }],
    ['no changes', { changes: undefined }, { code: 'missing', field: 'changes' }],
    ['changes that are no list', { changes: {} }, { code: 'not-a-list', field: 'changes' }],
    ['a change by someone unknown', { changes: [{ ...EXAMPLE_CHANGE, by: 'assistant' }] }, { code: 'not-one-of', field: 'changes[0].by' }],
    ['a change of an unknown kind', { changes: [{ ...EXAMPLE_CHANGE, editKinds: ['add-entity'] }] }, { code: 'not-one-of', field: 'changes[0].editKinds[0]' }],
    ['a row of an unknown step', { changes: [{ ...EXAMPLE_CHANGE, rows: [{ kind: 'step', stepKey: 'tester' }] }] }, { code: 'not-one-of', field: 'changes[0].rows[0].stepKey' }],
    ['a row naming a gate by its name', { changes: [{ ...EXAMPLE_CHANGE, rows: [GATE_ROW_BY_NAME] }] }, GATE_ROW_BY_NAME_PROBLEM],
    ['a change with an unknown key', { changes: [{ ...EXAMPLE_CHANGE, undone: true }] }, { code: 'unknown-pipeline-key', field: 'changes[0]', key: 'undone' }],
  ])('%s is malformed, never a throw', (_case, overrides, problem) => {
    expect(readingOfText(storedText(overrides))).toMatchObject({ verdict: 'malformed', problem });
  });
});

describe('a draft holding a model for an agent forge runs on its fixed settings', () => {
  const FIXED_PAIR = { model: 'haiku', effort: 'low' };
  const definition = STORED_DRAFT['definition'] as Record<string, Record<string, unknown>>;

  test.each(['productOwner', 'pipelineAgent', 'assistant'])('a definition whose ticket phase holds the %s\'s pair is malformed at that key', (agent) => {
    const ticketPhase = { ...definition['ticketPhase'], [agent]: FIXED_PAIR };
    const reading = readingOfText(storedText({ definition: { ...definition, ticketPhase } }));
    expect(reading).toMatchObject({ verdict: 'malformed', problem: { code: 'unknown-pipeline-key', key: agent } });
  });

  test('a definition holding a pair for the fixed agents beside its phases is malformed at that key', () => {
    const fixedAgents = { productOwner: FIXED_PAIR, pipelineAgent: FIXED_PAIR, assistant: FIXED_PAIR };
    const reading = readingOfText(storedText({ definition: { ...definition, fixedAgents } }));
    expect(reading).toMatchObject({ verdict: 'malformed', problem: { code: 'unknown-pipeline-key', key: 'fixedAgents' } });
  });
});
