/**
 * The pipeline record at the routes, read from the store and commanded as a client: a client's update records `api`; the applied version
 * is the stored one; an unknown version or board document is 404; each edit answers its draft, and a refused one the row and field it
 * falls at, a refusal raised inside an edit and a refused "Update pipeline" too.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';
import type { ForgeBoardDocument } from 'forge-contracts/ForgeBoardDocument';
import type {
  PipelineDraftReadingDocument,
  PipelineRecordCommandResultDocument,
  PipelineVersionReadingDocument,
  PipelineVersionsDocument
} from 'forge-contracts/PipelineRecordDocuments';

import { PipelineRecordMappingUtil }                         from '../../../src/adapters/board-document/utils/PipelineRecordMappingUtil.ts';
import type { AgentHook, PipelineDefinition }                from '../../../src/domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                            from '../../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { HephaestusRoutes }                             from '../../../src/services/hephaestus/HephaestusServer.ts';
import { createUnreadableBoardFiles }                        from '../../../src/services/hephaestus/UnreadableBoardFiles.ts';
import type { BoardStore }                                   from '../../../src/services/store/BoardStore.ts';
import { requireWorkspace }                                  from '../../../src/services/tracker/Workspace.ts';
import { pipelineDefinitionFixture, pipelineVersionFixture } from '../../../src/testing/BoardFixtures.ts';
import { useRecordedGit }                                    from '../../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                            from '../../../src/testing/ScratchWorkspace.ts';
import { writePipelineVersion, writePipelineVersionText }    from '../../../src/testing/StoredPipelineRecords.ts';
import { talosChildReadingsWith }                            from '../../../src/testing/TalosChildReadings.ts';
import { describeWhenGitIsRecorded }                         from '../../../src/testing/ToolGuard.ts';
import { boardStoreIn }                                      from '../../BoardStoreOf.ts';
import { runCommandLine }                                    from '../../Main.ts';
import { createArgumentParser }                              from '../../arguments/ArgumentParser.ts';
import { createCapturedCommandContext }                      from '../../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }            from '../../testing/InitializedScratchRepository.ts';
import { hephaestusRoutesOf }                                from './HephaestusRoutes.ts';

const FROZEN_NOW = new Date('2026-12-02T10:00:00+01:00');

/** Version 1 runs no review phase, so turning it on is a change. */
const REVIEW_PHASE_ON = { kind: 'set-review-phase', enabled: true } as const;

const SCAN_SCRIPT_HOOK = {
  name:         'Example scan',
  workDoneBy:   'script',
  command:      'bun run scan',
  reads:        [],
  codeAccess:   'snapshot',
  delivers:     [],
  network:      { kind: 'does-not-reach' },
  boundMinutes: 1,
  secrets:      [],
  whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 },
} as const;

const SPEC = { kind: 'delivered-file', fileName: 'spec.md' } as const;

const TICKET = { kind: 'delivered-file', fileName: 'ticket.md' } as const;

const STAGING_SIGN_OFF_HOOK = {
  name: 'Example staging sign-off', workDoneBy: 'you', mustSignOff: [{ kind: 'the-code' }], alsoSee: [{ kind: 'constitution' }], showMe: 'the-whole-artifact',
} as const;

const recordedGit = useRecordedGit();
let repositoryDirectory = '';

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('pipeline-record-route', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

function routesOf(launchesHeld = false): { routes: HephaestusRoutes; boardStore: BoardStore } {
  const context    = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const workspace  = requireWorkspace(repositoryDirectory);
  const boardStore = boardStoreIn(context, workspace);
  const routes = hephaestusRoutesOf({
    commandArguments:     createArgumentParser([]),
    context,
    workspace,
    boardStore,
    boardChildren:        talosChildReadingsWith(context.platformPorts),
    token:                () => null,
    started:              () => true,
    broker:               () => null,
    monitorStream:        () => null,
    monitorFacts:         () => null,
    log:                  () => undefined,
    unreadableBoardFiles: createUnreadableBoardFiles(() => undefined),
    wake:                 () => undefined,
    launchesHeld:         () => launchesHeld,
    onRuntimeCommand:     () => Promise.resolve('done'),
    notices:              () => [],
    hephaestus:           () => ({
      state: 'serving', url: null, generation: 3, codeVersion: 'code-example', installVersion: 1, restartWarning: null, unreadableFiles: []
    }),
  });
  return { routes, boardStore };
}

/** A board whose first version the store holds, as an Apply leaves it. */
function routesWithVersionOne(launchesHeld = false): { routes: HephaestusRoutes; boardStore: BoardStore } {
  writePipelineVersion(requireWorkspace(repositoryDirectory), pipelineVersionFixture());
  return routesOf(launchesHeld);
}

/** A board whose builder delivers build notes that an agent hook after the build reads, so a refusal can fall inside an edit. */
function routesWithAHookReadingTheBuildNotes(): { routes: HephaestusRoutes; boardStore: BoardStore } {
  const definition: PipelineDefinition = pipelineDefinitionFixture();
  const architectureCheck: AgentHook = {
    hookId:  'hook-1',
    ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check'),
    context: [{ kind: 'delivered-file', fileName: 'build-notes.md' }],
  };
  definition.buildPhase.builder.delivers = [{ fileName: 'build-notes.md', expects: { kind: 'exactly-one' } }];
  definition.hookPoints['after-the-build'] = [architectureCheck];
  writePipelineVersion(requireWorkspace(repositoryDirectory), pipelineVersionFixture({ definition, identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } }));
  return routesOf();
}

async function resultOf(routes: HephaestusRoutes, body: unknown): Promise<PipelineRecordCommandResultDocument> {
  const answer = await routes.command(body);
  expect(answer.status).toBe(200);
  return (answer.body as { result: PipelineRecordCommandResultDocument }).result;
}

describeWhenGitIsRecorded('the pipeline record at the routes', () => {
  test('a board with no version answers no versions and no draft, and a version it does not hold is 404 unknown-pipeline-version', () => {
    const { routes } = routesOf();

    expect(routes.pipelineRecord({ kind: 'versions' })).toEqual({ status: 200, body: { readingVerdict: 'absent' } });
    expect(routes.pipelineRecord({ kind: 'draft' })).toEqual({ status: 200, body: { readingVerdict: 'absent' } });
    const unknownVersion = { refusal: 'unknown-pipeline-version', fields: { versionNumber: 1, versionNumbers: [] }, text: expect.any(String) };
    expect(routes.pipelineRecord({ kind: 'version', versionNumber: '1' })).toEqual({ status: 404, body: unknownVersion });
    expect(routes.pipelineRecord({ kind: 'version', versionNumber: 'first' })).toEqual({ status: 404, body: { refusal: 'not-found' } });
  });

  test('a board document a path does not name, a copy\'s file name or a step no board may copy, is 404 before git is asked', () => {
    const { routes } = routesOf();

    for (const boardDocument of ['planner', 'approve-the-code', 'copied-from']) {
      expect(routes.pipelineRecord({ kind: 'board-document-versions', boardDocument }), boardDocument).toEqual({ status: 404, body: { refusal: 'not-found' } });
      expect(routes.pipelineRecord({ kind: 'board-document-version', boardDocument, commit: 'a'.repeat(40) })).toEqual({ status: 404, body: { refusal: 'not-found' } });
    }
  });

  test('versions forge cannot read answer their verdict at every route, a number they may hold among them', () => {
    const { routes } = routesWithVersionOne();
    writePipelineVersionText(requireWorkspace(repositoryDirectory), 2, '{"formatVersion": 10, "versionNumber": "two"}\n');

    const malformed = { status: 200, body: { readingVerdict: 'malformed', reason: expect.any(String) } };
    expect(routes.pipelineRecord({ kind: 'versions' })).toEqual(malformed);
    expect(routes.pipelineRecord({ kind: 'version', versionNumber: '2' })).toEqual(malformed);
    expect(routes.pipelineRecord({ kind: 'version', versionNumber: '7' })).toEqual(malformed);
  });

  test('a client\'s edit opens the draft with one change through the API, which the draft route and the board document count', async () => {
    const { routes } = routesWithVersionOne();

    const edited = await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [REVIEW_PHASE_ON] });

    expect(edited).toMatchObject({
      kind:  'pipeline-edit',
      draft: {
        purpose: 'edit', baseVersionNumber: 1, revision: 1, changeCount: 1, differs: true, changes: [{ changeNumber: 1, through: 'api', editKinds: ['set-review-phase'] }]
      },
    });
    const draftReading = routes.pipelineRecord({ kind: 'draft' }).body as PipelineDraftReadingDocument;
    expect(draftReading.readingVerdict === 'readable' && draftReading.draft.definition.reviewPhase.enabled).toBe(true);
    const board = routes.board() as ForgeBoardDocument;
    expect(board.pipelineRecord.draft).toEqual({
      readingVerdict: 'readable',
      draft:          {
        purpose: 'edit', baseVersionNumber: 1, revision: 1, changeCount: 1, differs: true
      },
    });
    expect(board.pipelineRecord.appliedVersion).toMatchObject({ readingVerdict: 'readable', version: { versionNumber: 1, appliedThrough: 'command-line' } });
  });

  test('a check of edits answers the draft they would leave and stores nothing', async () => {
    const { routes } = routesWithVersionOne();

    const checked = await resultOf(routes, { kind: 'pipeline-edit-check', revision: 0, edits: [REVIEW_PHASE_ON] });

    expect(checked).toMatchObject({ kind: 'pipeline-edit-check', draft: { changeCount: 1, differs: true } });
    expect(routes.pipelineRecord({ kind: 'draft' }).body).toEqual({ readingVerdict: 'absent' });
  });

  test('a refused edit names the row and the field it falls at, by the gate\'s id', async () => {
    const { routes } = routesWithVersionOne();
    const gate = {
      name: 'Example tests', folder: '/../outside', command: 'bun test', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
    };

    for (const kind of ['pipeline-edit', 'pipeline-edit-check']) {
      const answer = await routes.command({ kind, revision: 0, edits: [{ kind: 'save-gate', gateId: 'gate-2', gate }] });
      expect(answer.status).toBe(409);
      expect(answer.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'gate', gateId: 'gate-2' }, field: 'folder' } } });
    }
  });

  test('a check is a read, answered while launches are held, where an edit is refused', async () => {
    const { routes } = routesWithVersionOne(true);

    expect(await resultOf(routes, { kind: 'pipeline-edit-check', revision: 0, edits: [REVIEW_PHASE_ON] })).toMatchObject({ kind: 'pipeline-edit-check' });
    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [REVIEW_PHASE_ON] })).status).toBe(423);
  });

  test('an update from a client records the API, a rollback copies version 1 as version 3, and the versions list them all', async () => {
    const { routes } = routesWithVersionOne();
    await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [REVIEW_PHASE_ON] });

    expect(await resultOf(routes, { kind: 'pipeline-update' })).toMatchObject({
      kind:    'pipeline-update',
      version: {
        versionNumber: 2, application: 'update-pipeline', appliedThrough: 'api', rolledBackTo: null
      }
    });
    expect(await resultOf(routes, { kind: 'pipeline-rollback', versionNumber: 1 })).toMatchObject({
      kind:    'pipeline-rollback',
      version: {
        versionNumber: 3, application: 'rollback', appliedThrough: 'api', rolledBackTo: 1
      }
    });

    const versions = routes.pipelineRecord({ kind: 'versions' }).body as PipelineVersionsDocument;
    expect(versions.readingVerdict === 'readable' && versions.versions.map((version) => version.versionNumber)).toEqual([1, 2, 3]);
    expect(versions).toMatchObject({ appliedVersionNumber: 3 });
    const versionTwo = routes.pipelineRecord({ kind: 'version', versionNumber: '2' });
    expect(versionTwo.status).toBe(200);
    const versionTwoReading = versionTwo.body as PipelineVersionReadingDocument;
    expect(versionTwoReading.readingVerdict === 'readable' && versionTwoReading.version.definition.reviewPhase.enabled).toBe(true);
    const board = routes.board() as ForgeBoardDocument;
    expect(board.pipelineRecord.appliedVersion).toMatchObject({ readingVerdict: 'readable', version: { versionNumber: 3 } });
    expect(board.pipelineRecord.draft).toEqual({ readingVerdict: 'absent' });
  });

  test('a discard drops the draft and answers none', async () => {
    const { routes } = routesWithVersionOne();
    await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [REVIEW_PHASE_ON] });

    expect(await resultOf(routes, { kind: 'pipeline-discard' })).toEqual({ kind: 'pipeline-discard', draft: null });
    expect(routes.pipelineRecord({ kind: 'draft' }).body).toEqual({ readingVerdict: 'absent' });
  });

  test('the same update run as `pipeline update` at the command line records command-line', async () => {
    const { routes } = routesWithVersionOne();
    await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [REVIEW_PHASE_ON] });

    const commandLineContext = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
    expect(await runCommandLine(['pipeline', 'update'], commandLineContext)).toBe(0);

    expect(routes.pipelineRecord({ kind: 'version', versionNumber: '2' }).body)
      .toMatchObject({ readingVerdict: 'readable', version: { versionNumber: 2, application: 'update-pipeline', appliedThrough: 'command-line' } });
  });

  test('each hook edit is relayed with the draft it left, its change naming the hook\'s row', async () => {
    const { routes } = routesWithVersionOne();

    const added = await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: SCAN_SCRIPT_HOOK }] });
    expect(added).toMatchObject({
      kind:  'pipeline-edit',
      draft: {
        revision:   1,
        changes:    [{ editKinds: ['add-hook'], rows: [{ kind: 'hook', hookId: 'hook-1' }] }],
        definition: { hookPoints: { 'after-the-build': [{ hookId: 'hook-1', ...SCAN_SCRIPT_HOOK }] } },
      },
    });

    const renamed = { kind: 'save-hook', hookId: 'hook-1', hook: { ...SCAN_SCRIPT_HOOK, name: 'Example licence scan' } };
    const saved = await resultOf(routes, { kind: 'pipeline-edit', revision: 1, edits: [renamed] });
    expect(saved).toMatchObject({ draft: { definition: { hookPoints: { 'after-the-build': [{ hookId: 'hook-1', name: 'Example licence scan' }] } } } });

    const moved = await resultOf(routes, { kind: 'pipeline-edit', revision: 2, edits: [{ kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-review' }] });
    expect(moved).toMatchObject({ draft: { definition: { hookPoints: { 'after-the-build': [], 'after-the-review': [{ hookId: 'hook-1' }] } } } });

    const removed = await resultOf(routes, { kind: 'pipeline-edit', revision: 3, edits: [{ kind: 'remove-hook', hookId: 'hook-1' }] });
    expect(removed).toMatchObject({ draft: { definition: { hookPoints: { 'after-the-review': [] } }, changes: [], differs: false } });
  });

  test('a refused hook edit names the hook\'s row by its id and the field it falls at, and an id the draft does not hold that hook\'s row', async () => {
    const { routes } = routesWithVersionOne();
    const readsTheCodeTooEarly = { kind: 'add-hook', hookPoint: 'after-the-plan', hook: SCAN_SCRIPT_HOOK };

    for (const kind of ['pipeline-edit', 'pipeline-edit-check']) {
      const answer = await routes.command({ kind, revision: 0, edits: [readsTheCodeTooEarly] });
      expect(answer.status).toBe(409);
      expect(answer.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'codeAccess' } } });
    }
    const unknownHook = await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'hook-9' }] });
    expect(unknownHook.body).toMatchObject({ fields: { place: { row: { kind: 'hook', hookId: 'hook-9' }, field: null } } });
    expect(routes.pipelineRecord({ kind: 'draft' }).body).toEqual({ readingVerdict: 'absent' });
  });

  test('a refused save names the hook\'s row and field, as does a move that places the hook before the code it reads', async () => {
    const { routes } = routesWithVersionOne();
    await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: SCAN_SCRIPT_HOOK }] });

    const secretBesideTheCode = { kind: 'save-hook', hookId: 'hook-1', hook: { ...SCAN_SCRIPT_HOOK, secrets: ['EXAMPLE_TOKEN'] } };
    const refusedSave = await routes.command({ kind: 'pipeline-edit', revision: 1, edits: [secretBesideTheCode] });
    expect(refusedSave.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'secrets' } } });

    const beforeTheCode = await routes.command({ kind: 'pipeline-edit-check', revision: 1, edits: [{ kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-plan' }] });
    expect(beforeTheCode.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'codeAccess' } } });
  });

  test('an approval\'s save is relayed with its lists, "Show me" and the threshold, an entry of the other list moved by forge', async () => {
    const { routes } = routesWithVersionOne();
    const save = {
      kind:                               'save-approval-step',
      stepKey:                            'approve-the-code',
      name:                               'Approve the code',
      mustSignOff:                        [SPEC],
      alsoSee:                            [SPEC, TICKET],
      showMe:                             'the-whole-artifact',
      askedAgainAfterMergeThresholdLines: 300,
    };

    const saved = await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [save] });

    expect(saved).toMatchObject({
      draft: {
        changes:    [{ editKinds: ['save-approval-step'], rows: [{ kind: 'step', stepKey: 'approve-the-code' }] }],
        definition: {
          mergePhase: {
            codeApproval: {
              name: 'Approve the code', mustSignOff: [SPEC], alsoSee: [TICKET], showMe: 'the-whole-artifact', askedAgainAfterMergeThresholdLines: 300
            }
          }
        },
      },
    });
  });

  test('a refused approval names its step\'s row and the entry or the field it falls at', async () => {
    const { routes } = routesWithVersionOne();
    const nothingToSignOff = {
      kind: 'save-approval-step', stepKey: 'approve-the-ticket', name: 'Approve the ticket', mustSignOff: []
    };
    const constitutionToSignOff = {
      kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec', mustSignOff: [SPEC, { kind: 'constitution' }]
    };
    const thresholdOfAnotherApproval = {
      kind: 'save-approval-step', stepKey: 'approve-the-spec', name: 'Approve the spec', askedAgainAfterMergeThresholdLines: 300
    };

    expect((await routes.command({ kind: 'pipeline-edit-check', revision: 0, edits: [nothingToSignOff] })).body)
      .toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'approve-the-ticket' }, field: 'mustSignOff' } } });
    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [constitutionToSignOff] })).body)
      .toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'approve-the-spec' }, field: 'mustSignOff[1]' } } });
    const thresholdPlace = { row: { kind: 'step', stepKey: 'approve-the-spec' }, field: 'askedAgainAfterMergeThresholdLines' };
    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [thresholdOfAnotherApproval] })).body)
      .toMatchObject({ refusal: 'draft-edit-field-not-of-its-step', fields: { place: thresholdPlace } });
    expect(routes.pipelineRecord({ kind: 'draft' }).body).toEqual({ readingVerdict: 'absent' });
  });

  test('a hook done by User is relayed with its lists, and one after the merge or naming the code before the build is refused at its field', async () => {
    const { routes } = routesWithVersionOne();

    const added = await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: STAGING_SIGN_OFF_HOOK }] });
    expect(added).toMatchObject({ draft: { definition: { hookPoints: { 'after-the-build': [{ hookId: 'hook-1', ...STAGING_SIGN_OFF_HOOK }] } } } });

    const afterTheMerge = await routes.command({ kind: 'pipeline-edit-check', revision: 1, edits: [{ kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-merge' }] });
    expect(afterTheMerge.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'workDoneBy' } } });
    const beforeTheCode = await routes.command({ kind: 'pipeline-edit-check', revision: 1, edits: [{ kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-plan' }] });
    expect(beforeTheCode.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'mustSignOff[0]' } } });
  });

  test('a hook given meta.json is relayed with it, and an update whose hook reads the notes of the reviews of the code before the approval is refused', async () => {
    const { routes } = routesWithVersionOne();
    const readsMetaJson = { ...SCAN_SCRIPT_HOOK, reads: [{ kind: 'kept-by-forge', file: 'meta.json' }] };
    const readsTheNotes = { ...SCAN_SCRIPT_HOOK, reads: [{ kind: 'kept-by-forge', file: 'code-approval-notes' }] };

    const added = await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: readsMetaJson }] });
    expect(added).toMatchObject({ draft: { definition: { hookPoints: { 'after-the-build': [{ reads: [{ kind: 'kept-by-forge', file: 'meta.json' }] }] } } } });
    await resultOf(routes, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'save-hook', hookId: 'hook-1', hook: readsTheNotes }] });

    const notesTooEarly = await routes.command({ kind: 'pipeline-update' });
    expect(notesTooEarly.body).toMatchObject({
      refusal: 'pipeline-draft-refused',
      fields:  { problem: { code: 'reads-what-nothing-earlier-delivers', field: 'definition.hookPoints.after-the-build[0].reads[0]', fileName: 'code-approval-notes-*.md' } },
    });
  });

  test('an agent step\'s Context, bounds and plan\'s way, and a gate step\'s count and switches, are relayed with the draft they left', async () => {
    const { routes } = routesWithVersionOne();
    const reviewer = {
      kind: 'save-agent-step', stepKey: 'reviewer', name: 'Reviewer', model: 'opus', effort: 'high', context: [{ kind: 'constitution' }], boundTurns: 90, readsTheCode: false
    };
    const plan = {
      kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', model: 'opus', effort: 'high', turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone'
    };
    const buildGates = {
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: ['gate-1'], whenAGateFails: { kind: 'halts-for-you' }
    };
    const switchesOff = [{ kind: 'set-step-switch', stepKey: 'review-gates', enabled: false }, { kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false }];
    const edits = [reviewer, plan, buildGates, ...switchesOff];

    const edited = await resultOf(routes, { kind: 'pipeline-edit', revision: 0, edits });

    expect(edited).toMatchObject({
      draft: {
        changes:    [{ editKinds: ['save-agent-step', 'save-gate-step', 'set-step-switch'] }],
        definition: {
          ticketPhase: { plan: { turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone' } },
          buildPhase:  { builder: { boundTurns: 150 }, buildGates: { enabled: true, whenAGateFails: { kind: 'halts-for-you' } } },
          reviewPhase: { reviewer: { context: [{ kind: 'constitution' }], boundTurns: 90, readsTheCode: false }, reviewGates: { enabled: false } },
          mergePhase:  { airlockMerge: { runMergeGates: false, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 2 } } },
        },
      },
    });
  });

  test('a refused step names its row and the field it falls at, a field of another step and a count under one among them', async () => {
    const { routes } = routesWithVersionOne();
    const boundOfTheSpec = {
      kind: 'save-agent-step', stepKey: 'spec', name: 'Spec', model: 'opus', effort: 'low', boundTurns: 20
    };
    const noTurnsForTheBuilder = {
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'low', boundTurns: 0
    };
    const noReturns = {
      kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], whenAGateFails: { kind: 'returns-the-work', atMostTimes: 0 }
    };

    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [boundOfTheSpec] })).body)
      .toMatchObject({ refusal: 'draft-edit-field-not-of-its-step', fields: { place: { row: { kind: 'step', stepKey: 'spec' }, field: 'boundTurns' } } });
    expect((await routes.command({ kind: 'pipeline-edit-check', revision: 0, edits: [noTurnsForTheBuilder] })).body)
      .toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'builder' }, field: 'boundTurns' } } });
    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [noReturns] })).body)
      .toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'review-gates' }, field: 'whenAGateFails' } } });
    expect(routes.pipelineRecord({ kind: 'draft' }).body).toEqual({ readingVerdict: 'absent' });
  });

  test('a refusal raised inside an edit, by a save that leaves a hook\'s file undelivered or a move of that hook, is placed at the hook', async () => {
    const { routes } = routesWithAHookReadingTheBuildNotes();
    const builderDeliversNothing = {
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'medium', delivers: []
    };
    const hookBeforeTheBuild = { kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-ticket' };
    const hookPlace = { row: { kind: 'hook', hookId: 'hook-1' }, field: 'context[0]' };

    for (const edits of [[builderDeliversNothing], [REVIEW_PHASE_ON, hookBeforeTheBuild]]) {
      for (const kind of ['pipeline-edit', 'pipeline-edit-check']) {
        const answer = await routes.command({ kind, revision: 0, edits });
        expect(answer.body).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { problem: { code: 'delivery-still-read' }, place: hookPlace } });
      }
    }
  });

  test('a refused "Update pipeline" names the row and the field of the stored draft it falls at', async () => {
    const { routes } = routesWithVersionOne();
    const builderContext = [...PipelineDefinitionUtil.defaultDefinitionOf().buildPhase.builder.context, { kind: 'delivered-file', fileName: 'design.md' }];
    await resultOf(routes, {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'medium', context: builderContext
      }]
    });

    const refused = await routes.command({ kind: 'pipeline-update' });

    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({
      refusal: 'pipeline-draft-refused',
      fields:  { problem: { code: 'reads-what-nothing-earlier-delivers' }, place: { row: { kind: 'step', stepKey: 'builder' }, field: 'context[4]' } },
    });
  });

  test('a secret sent to an agent hook is a malformed body, as is an edit of a kind forge does not know, and nothing is drafted', async () => {
    const { routes } = routesWithVersionOne();
    const agentHookWithASecret = { ...PipelineRecordMappingUtil.hookRulesOf().newAgentHook, name: 'Example review', secrets: ['EXAMPLE_TOKEN'] };
    const addedWithASecret = { kind: 'add-hook', hookPoint: 'after-the-build', hook: agentHookWithASecret };

    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [addedWithASecret] })).status).toBe(400);
    expect((await routes.command({ kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-widget' }] })).status).toBe(400);
    expect(routes.pipelineRecord({ kind: 'draft' }).body).toEqual({ readingVerdict: 'absent' });
  });
});
