/**
 * Apply's two stages on the Board: stage 1 refuses what is unsettled or moved, and waits for the commit of the setup draft's constitution;
 * stage 2 stores the draft as a version with the setup's billing and agent in the board settings and closes the record and its draft,
 * idempotent by setup and revision; and a view's Apply refusal is the one `requestApply` gives.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, refusalDetailOf }                      from '../../testing/BoardFixtures.ts';
import { EVERY_BILLING_MODE_OFFERED, EXAMPLE_PIPELINE_AGENT } from '../../testing/ExamplePipelineAgent.ts';
import { constitutionWrittenInto, copiesMadeInto }            from '../../testing/SetupDraftFixtures.ts';
import type { StoredPipelineRecords }                         from './@types/PipelineRecordReadings.ts';
import type {
  ApplyMainReading,
  MainConstitution,
  PipelineSetup,
  PipelineSetupOpening
} from './@types/PipelineSetup.ts';
import type { Board }             from './Board.ts';
import { PipelineDefinitionUtil } from './utils/PipelineDefinitionUtil.ts';

const AT = '2026-11-12T10:00:00+01:00';

const CONSTITUTION_TEXT = '# Example Agency\n\n## Rules\n- Keep the basket page fast.\n';

const MAIN_CONSTITUTION: MainConstitution = { path: 'forge/constitution.md', markdown: CONSTITUTION_TEXT, blob: 'c'.repeat(40) };

const FIRST_SETUP: PipelineSetupOpening = {
  agent:                      EXAMPLE_PIPELINE_AGENT,
  agentNotFound:              null,
  billing:                    { mode: 'subscription' },
  offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
  replacesUnreadablePipeline: false,
};

/** The revision the setup's draft stands at once its constitution and the agent's type check are in it. */
const DRAFT_REVISION_AT_APPLY = 2;

interface ApplyWorld {
  board:   Board;
  setupId: string;
}

function openSetupOf(board: Board): Readonly<PipelineSetup> {
  const setup = board.pipelineSetup();
  if (setup === null) throw new Error('no setup is open');
  return setup;
}

/** The agent's type check, run by the build gates. */
function proposedTypeCheck(board: Board): void {
  board.editPipelineDraft({
    by:       'pipeline-agent',
    through:  'command-line',
    revision: null,
    edits:    [{
      kind: 'define-gate',
      gate: {
        name: 'types', folder: null, command: 'bun run typecheck', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
      },
      placeInGateStep: 'build-gates',
    }],
  }, () => null, AT);
}

/** A setup at the apply step: a constitution drafted, and a draft that runs the type check in the build gates. */
function firstSetupAtApply(fixture: Parameters<typeof boardFixture>[0] = {}): ApplyWorld {
  const { board } = boardFixture(fixture);
  const { setupId } = board.openSetup(FIRST_SETUP, AT).setup;
  constitutionWrittenInto(board, CONSTITUTION_TEXT, AT);
  proposedTypeCheck(board);
  for (const step of ['research', 'constitution', 'pipeline'] as const) {
    board.suggestSetupStepReady(setupId, step, AT);
    board.continueSetupStep(setupId, step, () => null, AT);
  }
  return { board, setupId };
}

/** The pipeline records as the board's hold leaves them, so a second board reads what a cut-short hold stored. */
function storedRecordsOf(board: Board): StoredPipelineRecords {
  const draft = board.pipelineDraft();
  const boardSettings = board.boardSettings();
  return {
    versionsReading:      board.pipelineVersions().length === 0 ? { verdict: 'absent' } : { verdict: 'readable', versions: [...board.pipelineVersions()] },
    draftReading:         draft === null ? { verdict: 'absent' } : { verdict: 'readable', draft },
    boardSettingsReading: boardSettings === null ? { verdict: 'absent' } : { verdict: 'readable', boardSettings },
  };
}

describe('stage 1 refuses', () => {
  test('an open question, naming it', () => {
    const { board, setupId } = firstSetupAtApply();
    board.askSetupQuestion(setupId, {
      step: 'pipeline', subject: null, question: 'Run the type check in review too?', context: '', optionTexts: ['Yes', 'No'], recommendedLetters: ['a'], multiple: false
    }, AT);

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT)))
      .toEqual({ reason: 'setup-question-open', setupId, questionIds: ['Q1'] });
  });

  test('a step before Apply that needs a recheck', () => {
    const { board, setupId } = firstSetupAtApply();
    board.reopenSetupStep(setupId, 'research', AT);

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT)))
      .toEqual({ reason: 'setup-step-needs-recheck', setupId, steps: ['constitution', 'pipeline'] });
  });

  test('a snapshot a turn end found touched', () => {
    const { board, setupId } = firstSetupAtApply();
    board.recordSetupSnapshotTouched(setupId, { check: 'V4', reason: 'worktree-dirty' }, AT);

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT)))
      .toEqual({ reason: 'setup-snapshot-touched', setupId });
  });

  test('a revision other than the setup draft\'s', () => {
    const { board, setupId } = firstSetupAtApply();

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT))).toEqual({
      reason: 'pipeline-draft-stale', setupId, revision: 0, currentRevision: DRAFT_REVISION_AT_APPLY
    });
  });

  test('a version applied since the setup opened, which the setup\'s Apply would write over', () => {
    const world = firstSetupAtApply();
    const appliedMeanwhile = boardFixture({
      pipeline: {
        version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
      }
    }).board;
    const { board } = boardFixture({
      pipelineSetup:   { verdict: 'readable', setup: structuredClone(openSetupOf(world.board)) as PipelineSetup },
      pipelineRecords: { ...storedRecordsOf(world.board), versionsReading: { verdict: 'readable', versions: [...appliedMeanwhile.pipelineVersions()] } },
    });

    expect(refusalDetailOf(() => board.requestApply(world.setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT)))
      .toEqual({ reason: 'pipeline-moved', setupId: world.setupId, appliedVersionNumber: 1 });
  });

  test('a constitution main changed since the draft\'s change started on it, naming it, unless main holds the draft\'s text', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup(FIRST_SETUP, AT).setup;
    const draftRevision = constitutionWrittenInto(board, `${CONSTITUTION_TEXT}- Name things in full.\n`, AT, MAIN_CONSTITUTION);
    const changedOnMain = { ...MAIN_CONSTITUTION, markdown: '# Another text\n', blob: 'd'.repeat(40) };

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision, resumesBoard: false, mainConstitution: changedOnMain, through: 'command-line'
    }, () => null, AT))).toEqual({
      reason: 'board-document-on-main', setupId, document: { kind: 'constitution' }, baseBlob: MAIN_CONSTITUTION.blob, mainBlob: changedOnMain.blob
    });
    const committedByHand = { ...MAIN_CONSTITUTION, markdown: `${CONSTITUTION_TEXT}- Name things in full.\n`, blob: 'e'.repeat(40) };
    expect(board.requestApply(setupId, {
      draftRevision, resumesBoard: false, mainConstitution: committedByHand, through: 'command-line'
    }, () => null, AT).outcome).toBe('applied');
  });
});

describe('the board documents Apply commits', () => {
  const DEFAULT_TEXT = '# Builder\n\n- Compose before you add a part.\n';

  function setupWithNoDocumentAtApply(): ApplyWorld {
    const { board } = boardFixture();
    const { setupId } = board.openSetup(FIRST_SETUP, AT).setup;
    proposedTypeCheck(board);
    return { board, setupId };
  }

  test('a draft that changes no board document applies at once and commits nothing', () => {
    const { board, setupId } = setupWithNoDocumentAtApply();

    const applied = board.requestApply(setupId, {
      draftRevision: board.pipelineDraft()?.revision ?? 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    expect(applied.outcome).toBe('applied');
    expect(applied.logged.at(-1)).toMatchObject({ kind: 'pipeline-applied', fields: { constitutionCommit: null } });
    expect(board.pipelineVersions()).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline', appliedThrough: 'command-line' }]);
  });

  test('a constitution and two copies wait for the commit, even where main holds the constitution\'s text, as a copy brings its origin', () => {
    const { board, setupId } = setupWithNoDocumentAtApply();
    constitutionWrittenInto(board, CONSTITUTION_TEXT, AT);
    const draftRevision = copiesMadeInto(board, ['builder', 'reviewer'], DEFAULT_TEXT, AT);

    const requested = board.requestApply(setupId, {
      draftRevision, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line', otherBoardDocuments: [],
    }, () => null, AT);

    expect(requested.outcome).toBe('committing');
    expect(board.pipelineDraft()?.boardDocumentChanges.map(({ document }) => document)).toEqual([
      { kind: 'constitution' }, { kind: 'instructions-copy', agentStep: 'builder' }, { kind: 'instructions-copy', agentStep: 'reviewer' },
    ]);
    expect(board.pipelineVersions()).toEqual([]);
  });

  test('a hook removed in the setup\'s draft leaves no file: its instructions go with it, and the Apply commits nothing for it', () => {
    const { board, setupId } = setupWithNoDocumentAtApply();
    const edit = (edits: Parameters<Board['editPipelineDraft']>[0]['edits']): void => {
      board.editPipelineDraft({
        by: 'user', through: 'command-line', revision: null, edits, boardDocumentsOnTheMainLine: [{ document: { kind: 'hook-instructions', hookId: 'hook-1' }, onMainLine: null }],
      }, () => null, AT);
    };
    edit([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check') }]);
    edit([{ kind: 'write-board-document', document: { kind: 'hook-instructions', hookId: 'hook-1' }, markdown: '# Architecture check\n' }]);
    expect(board.pipelineDraft()?.boardDocumentChanges.map(({ document }) => document)).toEqual([{ kind: 'hook-instructions', hookId: 'hook-1' }]);

    edit([{ kind: 'remove-hook', hookId: 'hook-1' }]);
    const applied = board.requestApply(setupId, {
      draftRevision: board.pipelineDraft()?.revision ?? 0, resumesBoard: false, mainConstitution: null, through: 'command-line', otherBoardDocuments: [],
    }, () => null, AT);

    expect(applied.outcome).toBe('applied');
    expect(board.pipelineVersions()).toMatchObject([{ versionNumber: 1, boardDocumentsCommit: null }]);
  });

  test('a copy main holds already, which the setup did not start from, refuses board-document-on-main naming it; one not read is left to the commit', () => {
    const { board, setupId } = setupWithNoDocumentAtApply();
    const draftRevision = copiesMadeInto(board, ['builder'], DEFAULT_TEXT, AT);
    const builderCopy = { kind: 'instructions-copy', agentStep: 'builder' } as const;
    const requesting = {
      draftRevision, resumesBoard: false, mainConstitution: null, through: 'command-line',
    } as const;

    const copyOnMain = { document: builderCopy, onMainLine: { markdown: '# Builder of our own\n', blob: 'd'.repeat(40) } };

    expect(refusalDetailOf(() => board.requestApply(setupId, { ...requesting, otherBoardDocuments: [copyOnMain] }, () => null, AT))).toEqual({
      reason: 'board-document-on-main', setupId, document: builderCopy, baseBlob: null, mainBlob: 'd'.repeat(40)
    });
    expect(board.requestApply(setupId, requesting, () => null, AT).outcome).toBe('committing');
  });

  test('a constitution main no longer holds refuses board-document-on-main with no blob on main', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup(FIRST_SETUP, AT).setup;
    const draftRevision = constitutionWrittenInto(board, `${CONSTITUTION_TEXT}- Name things in full.\n`, AT, MAIN_CONSTITUTION);

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT))).toEqual({
      reason: 'board-document-on-main', setupId, document: { kind: 'constitution' }, baseBlob: MAIN_CONSTITUTION.blob, mainBlob: null
    });
  });

  test('the draft\'s checks of "Update pipeline" refuse at their row, a storage not installed among them, and nothing is written', () => {
    const { board, setupId } = firstSetupAtApply();
    const problem = {
      code: 'storage-not-installed', field: 'definition.ticketArtifactStorage.adapterId', adapterId: 'team-database', installedAdapterIds: ['files']
    } as const;

    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => problem, AT))).toEqual({ reason: 'pipeline-draft-refused', problem });
    expect(openSetupOf(board)).toMatchObject({ applyRequest: null, currentStep: 'apply' });
  });

  test('an Apply asked through the API records the API as its channel, at once or once its commit landed', () => {
    const atOnce = setupWithNoDocumentAtApply();
    atOnce.board.requestApply(atOnce.setupId, {
      draftRevision: atOnce.board.pipelineDraft()?.revision ?? 0, resumesBoard: false, mainConstitution: null, through: 'api'
    }, () => null, AT);
    const waiting = firstSetupAtApply();
    waiting.board.requestApply(waiting.setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'api'
    }, () => null, AT);
    const { through } = openSetupOf(waiting.board).applyRequest ?? { through: null };
    waiting.board.finishApply(waiting.setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: through ?? 'command-line', constitutionCommit: 'f'.repeat(40)
    }, AT);

    expect([atOnce.board.pipelineVersions()[0]?.appliedThrough, through, waiting.board.pipelineVersions()[0]?.appliedThrough]).toEqual(['api', 'api', 'api']);
  });

  test('an Apply removes a constitution-sources.json an older setup stored, in its hold', () => {
    const { board, setupId } = setupWithNoDocumentAtApply();

    board.requestApply(setupId, {
      draftRevision: board.pipelineDraft()?.revision ?? 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    expect(board.pipelineRecordWrites().removesConstitutionSources).toBe(true);
  });
});

describe('the Apply refusal a view reads', () => {
  test('is the refusal requestApply gives the current revision', () => {
    const { board, setupId } = firstSetupAtApply();
    board.recordSetupSnapshotTouched(setupId, { check: 'V4', reason: 'worktree-dirty' }, AT);
    const reading: ApplyMainReading = { mainConstitution: null };

    const refusal = board.applyRefusalOf(setupId, reading);

    expect(refusal).toEqual({ reason: 'setup-snapshot-touched', setupId });
    expect(refusal).toEqual(refusalDetailOf(() => board.requestApply(setupId, {
      ...reading, draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, through: 'command-line'
    }, () => null, AT)));
  });

  test('gives none where requestApply proceeds, where the revision already waits, and for a record that is not open', () => {
    const { board, setupId } = firstSetupAtApply();
    expect(board.applyRefusalOf(setupId, { mainConstitution: null })).toBeNull();
    expect(board.applyRefusalOf('S99', { mainConstitution: null })).toBeNull();
    expect(board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT).outcome).toBe('committing');
    expect(board.applyRefusalOf(setupId, { mainConstitution: null })).toBeNull();
  });
});

describe('stage 1 while main lacks the draft\'s text', () => {
  test('stores only the request, and every other setup move and gate verb refuses pipeline-apply-pending', () => {
    const { board, setupId } = firstSetupAtApply();

    const requested = board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    expect(requested.outcome).toBe('committing');
    expect(openSetupOf(board).applyRequest).toEqual({
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, through: 'command-line', commitJobId: null, state: 'committing', reason: null
    });
    expect(requested.logged).toEqual([{
      at: AT, kind: 'pipeline-apply-requested', setupId, fields: { revision: DRAFT_REVISION_AT_APPLY, resumesBoard: true }
    }]);
    expect(board.pipelineVersions()).toEqual([]);
    expect(refusalDetailOf(() => board.addGate({ name: 'lint', run: 'bun run lint' }, AT))).toEqual({ reason: 'pipeline-apply-pending', setupId });
    expect(refusalDetailOf(() => board.setNoGates(AT))).toEqual({ reason: 'pipeline-apply-pending', setupId });
    expect(refusalDetailOf(() => board.setAssistant(true, AT))).toEqual({ reason: 'pipeline-apply-pending', setupId });
  });

  test('the same revision again answers with the waiting request, and another revision refuses pipeline-apply-pending', () => {
    const { board, setupId } = firstSetupAtApply();
    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    expect(board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT))
      .toMatchObject({ outcome: 'committing', logged: [] });
    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: 7, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT)))
      .toEqual({ reason: 'pipeline-apply-pending', setupId });
  });

  test('a held and a refused commit keep the request, logging the files that block main and git\'s own text', () => {
    const { board, setupId } = firstSetupAtApply();
    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    expect(board.holdApply(setupId, { reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'] }, AT).logged).toEqual([{
      at: AT, kind: 'pipeline-apply-held', setupId, fields: { reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'] }
    }]);
    expect(openSetupOf(board).applyRequest).toMatchObject({ state: 'held', reason: 'dirty-checkout' });
    expect(board.refuseApply(setupId, { reason: 'constitution-commit-unsigned', gitFailure: 'error: gpg failed to sign the data' }, AT).logged).toEqual([{
      at: AT, kind: 'pipeline-apply-refused', setupId, fields: { reason: 'constitution-commit-unsigned', gitFailure: 'error: gpg failed to sign the data' }
    }]);
    expect(refusalDetailOf(() => board.holdApply(setupId, { reason: 'dirty-checkout', blockingFiles: [] }, AT))).toEqual({ reason: 'no-apply-pending', setupId });
  });

  test('User\'s resume lifts only a hold a start made interrupted: the request waits for its commit again, logged as when asked', () => {
    const { board, setupId } = firstSetupAtApply();
    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    board.holdApply(setupId, { reason: 'dirty-checkout', blockingFiles: [] }, AT);
    expect(board.liftInterruptedApply(AT).logged).toEqual([]);

    board.holdApply(setupId, { reason: 'interrupted', blockingFiles: [] }, AT);

    expect(board.liftInterruptedApply(AT).logged).toEqual([{
      at: AT, kind: 'pipeline-apply-requested', setupId, fields: { revision: DRAFT_REVISION_AT_APPLY, resumesBoard: true }
    }]);
    expect(openSetupOf(board).applyRequest).toMatchObject({ state: 'committing', reason: null, commitJobId: null });
  });

  test('a constitution commit job takes a waiting request, committing under it; its end without a landing leaves it waiting', () => {
    const { board, setupId } = firstSetupAtApply();
    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    const { job } = board.claimConstitutionCommitSlot({ setupId, target: 'main', targetTip: 'a'.repeat(40) }, AT);

    expect(openSetupOf(board).applyRequest).toMatchObject({ state: 'committing', reason: null, commitJobId: job.id });
    board.endConstitutionCommitJob(job.id, { outcome: 'stopped', cause: 'orphaned' }, AT);
    expect(openSetupOf(board).applyRequest).toMatchObject({ state: 'committing', commitJobId: null });
  });

  test('cancel clears the request at the Pipeline step, in progress, shown and editable, and with none pending refuses no-apply-pending', () => {
    const { board, setupId } = firstSetupAtApply();
    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);

    const cancelled = board.cancelApply(setupId, AT);

    expect(cancelled.logged).toEqual([{
      at: AT, kind: 'pipeline-apply-cancelled', setupId, fields: { revision: DRAFT_REVISION_AT_APPLY, state: 'committing' }
    }]);
    expect(openSetupOf(board)).toMatchObject({
      applyRequest: null, currentStep: 'pipeline', shownStep: 'pipeline', stepStates: { pipeline: 'in-progress', apply: 'not-started' }
    });
    expect(board.pipelineVersions()).toEqual([]);
    expect(refusalDetailOf(() => board.cancelApply(setupId, AT))).toEqual({ reason: 'no-apply-pending', setupId });
  });
});

describe('stage 2 when main already holds the draft\'s text', () => {
  test('stores the setup\'s draft as version 1 with its billing and agent, withdraws checks-not-set, resumes, logs, and closes the record and its draft', () => {
    const { board, setupId } = firstSetupAtApply();
    board.setHephaestusState('paused', AT);
    board.setAssistant(true, AT);
    board.openDecision({
      kind:      'checks-not-set',
      ticketIds: [],
      jobId:     null,
      askedBy:   'hephaestus',
      requestId: null,
      questions: [{
        question: 'Set the gates?', header: 'Gates', multiSelect: false, options: [{ label: 'Later', description: 'Wait', isRecommended: false }]
      }],
      context: '',
    }, AT);

    const applied = board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, mainConstitution: MAIN_CONSTITUTION, through: 'command-line'
    }, () => null, AT);

    expect(applied.outcome).toBe('applied');
    const [version] = board.pipelineVersions();
    expect(version).toMatchObject({ versionNumber: 1, application: 'apply-pipeline' });
    expect(version?.definition.gates.map((gate) => gate.name)).toEqual(['types']);
    expect(board.boardSettings()).toMatchObject({ billing: { mode: 'subscription' }, agent: EXAMPLE_PIPELINE_AGENT, assistant: true });
    expect(board.constitutionIsTracked()).toBe(true);
    expect(board.decisions()).toEqual([]);
    expect(board.hephaestusState()).toBe('running');
    expect(applied.logged.map((record) => record.kind)).toEqual(['decision-withdrawn', 'hephaestus-set', 'pipeline-applied']);
    expect(applied.logged.at(-1)).toMatchObject({
      kind:   'pipeline-applied',
      setupId,
      fields: {
        revision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, newFields: [], removedFields: [], constitutionCommit: null
      },
    });
    expect([board.pipelineSetup(), board.pipelineSetupWrite(), board.pipelineDraft()]).toEqual([null, { write: 'removed' }, null]);
  });

  test('a setup with no constitution written and a main with none applies the draft as it is', () => {
    const { board } = boardFixture();
    const { setupId } = board.openSetup(FIRST_SETUP, AT).setup;

    expect(board.requestApply(setupId, {
      draftRevision: 0, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT).outcome).toBe('applied');
    expect(board.pipelineVersions()).toMatchObject([{ versionNumber: 1, application: 'apply-pipeline' }]);
  });

  test('a setup made on an applied version applies the next number', () => {
    const { board, setupId } = firstSetupAtApply({
      pipeline: {
        version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
      }
    });

    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line'
    }, () => null, AT);

    expect(board.pipelineVersions().map((version) => version.versionNumber)).toEqual([1, 2]);
  });
});

describe('the record\'s pipeline agent once Apply lands', () => {
  function withRunningAgent(world: ApplyWorld): string {
    const { job } = world.board.startPipelineAgent(AT);
    world.board.attachSetupAgent(world.setupId, job.id, 'a'.repeat(40));
    world.board.moveJob(job.id, 'running', AT);
    return job.id;
  }

  test('a running agent is stopped in the hold of a stage 2 that runs at once, after the record\'s close', () => {
    const world = firstSetupAtApply();
    const agentJobId = withRunningAgent(world);

    const applied = world.board.requestApply(world.setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line'
    }, () => null, AT);

    expect(world.board.jobById(agentJobId)?.state).toBe('stopping');
    expect(applied.logged.map((record) => record.kind)).toEqual(['pipeline-applied', 'job-stop-requested']);
  });

  test('stage 2 in the hold of the constitution commit\'s landing stops it too, and a stage 1 that only waits stops nothing', () => {
    const world = firstSetupAtApply();
    const agentJobId = withRunningAgent(world);

    world.board.requestApply(world.setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    expect(world.board.jobById(agentJobId)?.state).toBe('running');

    world.board.finishApply(world.setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line', constitutionCommit: 'd'.repeat(40)
    }, AT);
    expect(world.board.jobById(agentJobId)?.state).toBe('stopping');
  });
});

describe('idempotent by setup and revision', () => {
  test('an Apply of a revision the log already holds as applied changes nothing', () => {
    const { board, setupId } = firstSetupAtApply();
    board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line'
    }, () => null, AT);

    expect(board.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line'
    }, () => null, AT))
      .toEqual({ outcome: 'already-applied', setup: null, logged: [] });
    expect(refusalDetailOf(() => board.requestApply(setupId, {
      draftRevision: 7, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT)))
      .toEqual({ reason: 'no-setup-open', setupId });
  });

  test('Hephaestus\'s start finishes an open record whose Apply stored its version and was cut short, resuming only as its request asked', () => {
    const { board: first, setupId } = firstSetupAtApply();
    first.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    const setup = structuredClone(openSetupOf(first)) as PipelineSetup;
    first.finishApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: true, mainConstitution: MAIN_CONSTITUTION, through: 'command-line', constitutionCommit: 'd'.repeat(40)
    }, AT);
    const { board } = boardFixture({ pipelineRecords: storedRecordsOf(first), pipelineSetup: { verdict: 'readable', setup } });
    board.setHephaestusState('paused', AT);

    const finished = board.finishHalfAppliedSetup({ mainConstitution: MAIN_CONSTITUTION }, AT);

    expect(finished?.outcome).toBe('applied');
    expect(board.hephaestusState()).toBe('running');
    expect(board.pipelineSetup()).toBeNull();
    expect(board.pipelineVersions()).toHaveLength(1);
  });

  test('Hephaestus\'s start leaves alone a record whose stored draft cannot be read, rather than fail its start', () => {
    const { board: first, setupId } = firstSetupAtApply();
    first.requestApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: null, through: 'command-line'
    }, () => null, AT);
    const setup = structuredClone(openSetupOf(first)) as PipelineSetup;
    first.finishApply(setupId, {
      draftRevision: DRAFT_REVISION_AT_APPLY, resumesBoard: false, mainConstitution: MAIN_CONSTITUTION, through: 'command-line', constitutionCommit: 'd'.repeat(40)
    }, AT);
    const { board } = boardFixture({
      pipelineRecords: {
        ...storedRecordsOf(first),
        draftReading: { verdict: 'malformed', location: 'pipeline-draft.json', problem: { code: 'not-an-object', field: 'definition' } },
      },
      pipelineSetup: { verdict: 'readable', setup },
    });

    expect(board.finishHalfAppliedSetup({ mainConstitution: MAIN_CONSTITUTION }, AT)).toBeNull();
    expect(board.pipelineSetup()?.setupId).toBe(setupId);
  });

  test('Hephaestus\'s start leaves alone a record whose Apply stored nothing yet', () => {
    const { board, setupId } = firstSetupAtApply();

    expect(board.finishHalfAppliedSetup({ mainConstitution: MAIN_CONSTITUTION }, AT)).toBeNull();
    expect(board.pipelineSetup()?.setupId).toBe(setupId);
  });
});
