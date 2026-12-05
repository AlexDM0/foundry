/**
 * The board's command kinds of the contract a view sends to `POST /api/v3/commands`: `BOARD_COMMAND_CONTRACT_KINDS` names exactly the package's
 * kinds both ways, an applied kind answers 200, and a malformed body 400, writing nothing.
 */
import { readFileSync } from 'node:fs';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';
import type { ForgeArtifactSessionCommand, ForgeBoardCommand, ForgeTicketDocumentCommand } from 'forge-contracts/BoardCommand';
import type { ForgePipelineRecordCommand }                                                 from 'forge-contracts/PipelineRecordDocuments';

import type { PipelineSetup }                                                  from '../../../src/domain/tracker-model/@types/PipelineSetup.ts';
import { PipelineUtil }                                                        from '../../../src/domain/tracker-model/utils/PipelineUtil.ts';
import { installedArtifactStoragesFor }                                        from '../../../src/services/artifact-storage/InstalledArtifactStorages.ts';
import { localStoreLayoutOf }                                                  from '../../../src/services/tracker/LocalStoreLayout.ts';
import { ticketArtifactsOfContents }                                           from '../../../src/services/tracker/TrackerPipeline.ts';
import { requireTracker }                                                      from '../../../src/services/tracker/TrackerReader.ts';
import { requireWorkspace }                                                    from '../../../src/services/tracker/Workspace.ts';
import { BOARD_COMMAND_CONTRACT_KINDS, CONTROL_CONTRACT_KINDS }                from '../../../src/shared/constants/HephaestusApiContracts.ts';
import { fakeAgentAdapter }                                                    from '../../../src/testing/FakeAgentAdapter.ts';
import { useRecordedGit }                                                      from '../../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                                              from '../../../src/testing/ScratchWorkspace.ts';
import { pipelineVersionOf, writePipelineVersion }                             from '../../../src/testing/StoredPipelineRecords.ts';
import { describeWhenGitIsRecorded }                                           from '../../../src/testing/ToolGuard.ts';
import { boardStoreIn }                                                        from '../../BoardStoreOf.ts';
import { createArgumentParser }                                                from '../../arguments/ArgumentParser.ts';
import { createCapturedCommandContext }                                        from '../../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }                              from '../../testing/InitializedScratchRepository.ts';
import { MAIN_WITHOUT_A_CONSTITUTION }                                         from '../../testing/RecordedGitStages.ts';
import { COMMAND_ROUTE_KINDS, answerControlCommand, type CommandRouteRequest } from './CommandRoute.ts';

const FROZEN_NOW = new Date('2026-11-19T10:00:00+01:00');


type BoardCommandKind = (ForgeBoardCommand | ForgeTicketDocumentCommand | ForgeArtifactSessionCommand | ForgePipelineRecordCommand)['kind'];

type ListedBoardKind = (typeof BOARD_COMMAND_CONTRACT_KINDS)[number];

type KindsAreTheSame = [ListedBoardKind] extends [BoardCommandKind] ? ([BoardCommandKind] extends [ListedBoardKind] ? true : false) : false;

const LIST_COVERS_THE_CONTRACT_BOTH_WAYS: KindsAreTheSame = true;

const EVERY_BOARD_KIND: Readonly<Record<BoardCommandKind, true>> = {
  'agent-look-again':                  true,
  'chart-range-set':                   true,
  'code-approve':                      true,
  'code-bring-up':                     true,
  'code-bring-up-abandon':             true,
  'code-review-as-it-is':              true,
  'decision-answer':                   true,
  'gate-profile-start':                true,
  'gate-profile-stop':                 true,
  'intake-close':                      true,
  'intake-start':                      true,
  'job-fresh':                         true,
  'job-message':                       true,
  'job-stop':                          true,
  'ticket-hook-move-past':             true,
  'ticket-hook-red-accept':            true,
  'ticket-hook-run-again':             true,
  'pipeline-agent-advise':             true,
  'pipeline-agent-set':                true,
  'pipeline-apply':                    true,
  'pipeline-apply-cancel':             true,
  'pipeline-assistant-set':            true,
  'pipeline-check':                    true,
  'pipeline-constitution-edit':        true,
  'pipeline-draft-discard':            true,
  'pipeline-draft-edit':               true,
  'pipeline-draft-undo':               true,
  'pipeline-setup-agent':              true,
  'pipeline-setup-answer':             true,
  'pipeline-setup-billing':            true,
  'pipeline-setup-resume':             true,
  'pipeline-setup-start':              true,
  'pipeline-setup-start-over':         true,
  'pipeline-setup-step':               true,
  'pipeline-tools-set':                true,
  'pipeline-update-start':             true,
  'pipeline-edit':                     true,
  'pipeline-edit-check':               true,
  'pipeline-update':                   true,
  'pipeline-discard':                  true,
  'pipeline-rollback':                 true,
  'pipeline-dialog-leave':             true,
  'pipeline-dialog-drop':              true,
  'ticket-approval-move-past':         true,
  'ticket-deliver-by-hand':            true,
  'ticket-hold':                       true,
  'ticket-network':                    true,
  'ticket-park':                       true,
  'ticket-priority':                   true,
  'ticket-ready':                      true,
  'ticket-sign-off':                   true,
  'ticket-unhold':                     true,
  'tracker-clear':                     true,
  'ticket-track-set':                  true,
  'track-merge-to-main':               true,
  'track-bring-main-in':               true,
  'track-kind-set':                    true,
  'track-kind-switch-cancel':          true,
  'ticket-document-approve':           true,
  'artifact-session-save':             true,
  'artifact-session-comment':          true,
  'artifact-session-comment-withdraw': true,
  'artifact-session-proposal-apply':   true,
  'artifact-session-proposal-discard': true,
  'artifact-session-mode-set':         true,
  'artifact-session-turn-stop':        true,
  'artifact-session-compact':          true,
  'artifact-session-clear':            true,
  'artifact-findings-send':            true,
};

const SPEC_TEXT = '## Outcome\n\nThe basket shows its items.\n\n## Acceptance\n\nA1. The basket shows two items.\n';

const MALFORMED_ANSWER = {
  status: 400,
  body:   {
    controlVersion: 3, refusal: 'malformed-body', fields: {}, text: expect.any(String)
  }
};

const recordedGit = useRecordedGit();
let repositoryDirectory = '';

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('board-contract', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

function routeRequest(): CommandRouteRequest {
  const context   = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const workspace = requireWorkspace(repositoryDirectory);
  return {
    commandArguments: createArgumentParser([]),
    context,
    workspace,
    boardStore:       boardStoreIn(context, workspace),
    launchesHeld:     () => false,
    onRuntimeCommand: () => Promise.resolve('done'),
    wake:             () => undefined,
  };
}

function progressText(): string {
  return readFileSync(localStoreLayoutOf(requireWorkspace(repositoryDirectory)).progressRecordPath, 'utf8');
}

function storedSetup(): PipelineSetup {
  return JSON.parse(readFileSync(localStoreLayoutOf(requireWorkspace(repositoryDirectory)).pipelineSetupRecordPath, 'utf8')) as PipelineSetup;
}

async function answerOf(body: unknown): Promise<{ status: number; body: unknown }> {
  return await answerControlCommand(body, routeRequest());
}

describeWhenGitIsRecorded('the board commands of the contract', () => {
  test('the listed kinds are exactly the contract\'s, both ways, each a kind the route takes and none a control contract kind', () => {
    expect(LIST_COVERS_THE_CONTRACT_BOTH_WAYS).toBe(true);
    const listedKinds: readonly string[] = [...BOARD_COMMAND_CONTRACT_KINDS].sort();
    expect(listedKinds).toEqual(Object.keys(EVERY_BOARD_KIND).sort());
    expect(BOARD_COMMAND_CONTRACT_KINDS.filter((kind) => !COMMAND_ROUTE_KINDS.includes(kind))).toEqual([]);
    expect(BOARD_COMMAND_CONTRACT_KINDS.filter((kind) => (CONTROL_CONTRACT_KINDS as readonly string[]).includes(kind))).toEqual([]);
  });

  test('a priority set on a filed ticket answers 200 with control version 3 and the outcome done', async () => {
    const filed = await answerOf({
      kind: 'ticket-add', title: 'Example ticket', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    });
    expect(filed.status).toBe(200);
    const body: ForgeBoardCommand = { kind: 'ticket-priority', ticketReference: '1', priority: 'high' };

    expect(await answerOf(body)).toEqual({ status: 200, body: { controlVersion: 3, outcome: 'done', result: expect.anything() } });
  });

  test('a hook\'s run again and move past of a ticket at no hook point answer 409 hook-not-waiting and write nothing; one with no reason 409 too', async () => {
    const filed = await answerOf({
      kind: 'ticket-add', title: 'Example ticket', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    });
    expect(filed.status).toBe(200);
    const progressBefore = progressText();
    for (const kind of ['ticket-hook-run-again', 'ticket-hook-move-past'] as const) {
      const body: ForgeBoardCommand = {
        kind, ticketReference: '1', hookId: 'hook-1', reason: 'The example service is back.'
      };
      expect(await answerOf(body)).toEqual({
        status: 409,
        body:   {
          controlVersion: 3, refusal: 'hook-not-waiting', fields: expect.objectContaining({ hookId: 'hook-1', hookPoint: null }), text: expect.any(String)
        },
      });
      expect((await answerOf({ ...body, reason: ' ' })).body).toMatchObject({ refusal: 'hook-move-without-reason' });
    }
    expect(progressText()).toBe(progressBefore);
  });

  test('a red\'s accept of a ticket at no hook point answers 409 hook-not-waiting, and a move past with no approval waiting 409 no-approval-waits', async () => {
    const filed = await answerOf({
      kind: 'ticket-add', title: 'Example ticket', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    });
    expect(filed.status).toBe(200);
    const progressBefore = progressText();
    const accept: ForgeBoardCommand = {
      kind: 'ticket-hook-red-accept', ticketReference: '1', hookId: 'hook-1', reason: 'The example check fails on an unrelated file.'
    };
    const movePast: ForgeBoardCommand = { kind: 'ticket-approval-move-past', ticketReference: '1', reason: 'Reviewed outside forge.' };

    expect((await answerOf(accept)).body).toMatchObject({ refusal: 'hook-not-waiting', fields: expect.objectContaining({ hookId: 'hook-1' }) });
    expect(await answerOf(movePast)).toEqual({
      status: 409,
      body:   {
        controlVersion: 3, refusal: 'no-approval-waits', fields: expect.objectContaining({ ticketId: '001' }), text: expect.any(String)
      }
    });
    expect(progressText()).toBe(progressBefore);
  });

  test('an approval of the code or a stalled bring-up\'s abandon that confirms a fact no list holds, or one twice, answers 400 and writes nothing', async () => {
    const progressBefore = progressText();

    expect(await answerOf({
      kind: 'code-approve', ticketReference: '1', notes: '', confirmed: ['stale-green']
    })).toEqual(MALFORMED_ANSWER);
    expect(await answerOf({
      kind: 'code-approve', ticketReference: '1', notes: '', confirmed: ['uncommitted-changes', 'uncommitted-changes']
    })).toEqual(MALFORMED_ANSWER);
    expect(await answerOf({ kind: 'code-approve', ticketReference: '1', confirmed: [] })).toEqual(MALFORMED_ANSWER);
    expect(await answerOf({ kind: 'code-bring-up-abandon', ticketReference: '1', confirmed: 'drops-uncommitted-changes' })).toEqual(MALFORMED_ANSWER);
    expect(progressText()).toBe(progressBefore);
  });

  test('a priority with no ticket answers 400 malformed-body and writes nothing', async () => {
    const progressBefore = progressText();

    expect(await answerOf({ kind: 'ticket-priority', priority: 'high' })).toEqual(MALFORMED_ANSWER);
    expect(progressText()).toBe(progressBefore);
  });

  test('a typed draft edit lands, a role edit keeps its document reading rules, and an edit written as a field string is malformed', async () => {
    const agent = { vendor: fakeAgentAdapter().vendor, program: { pinned: process.execPath } };
    const startBody: ForgeBoardCommand = {
      kind: 'pipeline-setup-start', agent, billing: { mode: 'subscription' }, replacesUnreadablePipeline: false
    };
    const started = await recordedGit.playStage(MAIN_WITHOUT_A_CONSTITUTION, async () => await answerOf(startBody));
    expect(started.status).toBe(200);
    const typedEdit: ForgeBoardCommand = {
      kind:          'pipeline-draft-edit',
      setupId:       'S1',
      draftRevision: 0,
      edits:         [
        { target: 'review', value: { name: 'Example review' } },
        { target: 'role', role: 'reviewer', value: { effort: 'high', documents: { plan: 'always' } } },
      ],
    };

    expect(await answerOf(typedEdit)).toEqual({ status: 200, body: { controlVersion: 3, outcome: 'done', result: expect.anything() } });
    expect(storedSetup().draft?.review).toEqual({ name: 'Example review' });
    expect(storedSetup().draft?.agents?.reviewer).toEqual({ effort: 'high', documents: { plan: 'always' } });
    const fieldStringEdit = {
      kind: 'pipeline-draft-edit', setupId: 'S1', draftRevision: 1, edits: [{ field: 'review', value: null }]
    };
    expect(await answerOf(fieldStringEdit)).toEqual(MALFORMED_ANSWER);
    expect(storedSetup().draft?.review).toEqual({ name: 'Example review' });
  });

  test('an edit session comment whose anchor holds a key it does not name answers 400 malformed-body and writes nothing', async () => {
    const progressBefore = progressText();
    const anchor = {
      view: 'preview', versionNumber: 1, lines: { from: 2, to: 2 }, sectionPath: ['Outcome'], surroundingLines: { from: 1, to: 3 }, rendered: '<p>'
    };

    expect(await answerOf({
      kind: 'artifact-session-comment', ticketReference: '1', fileName: 'spec.md', anchor, text: 'Name the page.'
    })).toEqual(MALFORMED_ANSWER);
    expect(progressText()).toBe(progressBefore);
  });

  test('a save of a spec on a ticket outside the spec-then-plan route answers 409 and writes nothing; on a draft of that route it answers 200', async () => {
    const filed = await answerOf({
      kind: 'ticket-add', title: 'Example ticket', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    });
    expect(filed.status).toBe(200);
    const save: ForgeArtifactSessionCommand = {
      kind: 'artifact-session-save', ticketReference: '1', fileName: 'spec.md', baseVersion: null, markdown: SPEC_TEXT
    };
    const progressBefore = progressText();

    expect(await answerOf(save)).toEqual({
      status: 409,
      body:   {
        controlVersion: 3, refusal: 'artifact-not-at-its-step', fields: { ticketId: '001', fileName: 'spec.md', standing: 'past-its-step' }, text: expect.any(String)
      },
    });
    expect(progressText()).toBe(progressBefore);
    const workspace = requireWorkspace(repositoryDirectory);
    writePipelineVersion(workspace, pipelineVersionOf({ ...PipelineUtil.minimalPipelineOf(), ticketWriting: 'spec-then-plan' }));
    await answerOf({
      kind: 'ticket-add', title: 'Example spec ticket', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null
    });

    expect(await answerOf({ ...save, ticketReference: '2' })).toEqual({ status: 200, body: { controlVersion: 3, outcome: 'done', result: expect.anything() } });
    const contents = requireTracker(workspace);
    const stored = await ticketArtifactsOfContents(installedArtifactStoragesFor(workspace), contents).readArtifact({ ticketNumber: '002', fileName: 'spec.md' });
    expect(stored.verdict === 'read' ? new TextDecoder().decode(stored.content) : stored.verdict).toBe(SPEC_TEXT);
  });
});
