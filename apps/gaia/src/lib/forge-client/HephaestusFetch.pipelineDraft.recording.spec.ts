/**
 * The real-system spec of hephaestus-fetch against a pipeline's draft and its commands, run only by `GAIA_RECORDING_FORGE_PROGRAM=<program> bun
 * run record hephaestus-fetch-pipeline-draft`: Example Catalogue's draft and its commands, each edit applied and refused where it falls
 * (`PIPELINE_RECORD_SITUATIONS`), Update refused and applied, Discard, and a rollback refused beside a draft and one that discards it.
 */
import { readFileSync } from 'node:fs';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  test
} from 'bun:test';

import { SUPPORTED_FORGE_VERSION }           from '../../shared/constants/SupportedForgeVersions.ts';
import { recordAnswer, recordSystemVersion } from '../../testing/BoundaryRecordings.ts';
import {
  recordedFormOf,
  requestCallShapeOf,
  situationCallShapeOf,
  type PipelineRecordSituation
} from '../../testing/RecordedAnswers.ts';
import { createScratchForge, type ScratchForge }                              from '../../testing/ScratchForge.ts';
import { scratchRoot }                                                        from '../../testing/ScratchRoot.ts';
import { forgeEndpointPathOf }                                                from './ForgeClient.ts';
import { realHephaestusFetch, type HephaestusAnswer, type HephaestusRequest } from './HephaestusFetch.ts';

const RECORDING_NAME = 'hephaestus-fetch-pipeline-draft';
const CONFLICT_STATUS = 409;
const UNKNOWN_GATE_ID = 'gate-9';
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
const CATALOGUE = {
  root:              '/Users/alexexample/development/example-catalogue',
  trackerId:         'example-catalogue-5d20',
  hephaestusAddress: '127.0.0.1:4953',
  processId:         48_301,
} as const;

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer;
}

let scratchForge: ScratchForge;
let repository = '';
let hephaestusUrl = '';
let bearerToken = '';
const keptAnswers: KeptAnswer[] = [];

function requestOf(method: HephaestusRequest['method'], path: string, jsonBody: string | null = null): HephaestusRequest {
  return {
    hephaestusUrl, method, path, bearerToken, jsonBody, byteBody: null, answerAs: 'text', timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

async function kept(situation: PipelineRecordSituation, request: HephaestusRequest): Promise<HephaestusAnswer> {
  const answer = await realHephaestusFetch().request(request);
  keptAnswers.push({ callShape: situationCallShapeOf(situation, requestCallShapeOf(request)), answer });
  return answer;
}

async function keptDraft(situation: PipelineRecordSituation): Promise<HephaestusAnswer> {
  return kept(situation, requestOf('GET', forgeEndpointPathOf('pipelineDraft', SUPPORTED_FORGE_VERSION)));
}

async function keptBoard(situation: PipelineRecordSituation): Promise<HephaestusAnswer> {
  return kept(situation, requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION)));
}

async function keptCommand(situation: PipelineRecordSituation, command: Record<string, unknown>): Promise<HephaestusAnswer> {
  return kept(situation, requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(command)));
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/** The revision of the draft an applied command of the draft left. */
function draftRevisionOf(answer: HephaestusAnswer): number {
  return Number(recordOf(recordOf(bodyOf(answer)['result'])['draft'])['revision']);
}

/** An edit kept out of the recording, which only sets the draft up for the next kept command; the revision it left. */
async function unrecordedEdit(revisionAsRead: number, edits: readonly Record<string, unknown>[]): Promise<number> {
  const command = { kind: 'pipeline-edit', revision: revisionAsRead, edits };
  const answer = await realHephaestusFetch().request(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(command)));
  return draftRevisionOf(answer);
}

/** A draft opened on the applied version, which no draft is open on, with the review phase switched on. */
async function openADraftWithOneChange(): Promise<void> {
  const edit = { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] };
  await realHephaestusFetch().request(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(edit)));
}

const UNIT_GATE = {
  name:                  'unit',
  folder:                null,
  command:               'bun test',
  fixCommand:            null,
  network:               { kind: 'does-not-reach' },
  writesOutsideWorktree: [],
  definedBy:             [],
} as const;

/** What the builder reads in the pipeline forge proposes: the ticket's own document of both routes, the plan and the constitution. */
const BUILDER_CONTEXT = [
  { kind: 'delivered-file', fileName: 'ticket.md' },
  { kind: 'delivered-file', fileName: 'spec.md' },
  { kind: 'delivered-file', fileName: 'plan.md' },
  { kind: 'constitution' },
] as const;

const BUILDER_PAIR = { model: 'sonnet', effort: 'medium' } as const;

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

function bodyOf(answer: HephaestusAnswer): Record<string, unknown> {
  if (answer.verdict !== 'answered') throw new Error(`The forge answered ${JSON.stringify(answer)}`);
  return JSON.parse(answer.bodyText) as Record<string, unknown>;
}

function followTheLiveHephaestus(trackerId: string): void {
  const hephaestus = scratchForge.registryEntryOf(trackerId)?.['hephaestus'] as { url: string; processId: number; tokenPath: string } | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  scratchForge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: CATALOGUE.hephaestusAddress });
  scratchForge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${CATALOGUE.processId}` });
  scratchForge.exampleValueFor({ drawn: bearerToken, example: 'example-token' });
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME);
  repository = await scratchForge.createRepository('example-catalogue');
  scratchForge.exampleValueFor({ drawn: repository, example: CATALOGUE.root });
  const initialised = await scratchForge.runForDocument(repository, ['init', '--project', 'Example Catalogue', '--no-hooks', '--json']);
  const trackerId = String(initialised['trackerId']);
  scratchForge.exampleValueFor({ drawn: trackerId, example: CATALOGUE.trackerId });
  await scratchForge.runForDocument(repository, ['gate', 'none', '--json']);
  // A new board starts paused and launches nothing.
  await scratchForge.runForDocument(repository, ['start', '--json']);
  followTheLiveHephaestus(trackerId);
  const { installVersion, codeVersion } = await scratchForge.runForDocument(repository, ['version', '--json']);
  recordSystemVersion(RECORDING_NAME, `install version ${String(installVersion)}, code ${String(codeVersion)}`);
}, SETUP_TIMEOUT_MILLISECONDS);

afterAll(async () => {
  const recorded = keptAnswers.splice(0).map(({ callShape, answer }) => {
    const recordedAnswer = recordedFormOf(answer);
    if (recordedAnswer.verdict !== 'answered') return { callShape, answer: recordedAnswer };
    return { callShape, answer: { ...recordedAnswer, bodyText: scratchForge.exampleTextOf(recordedAnswer.bodyText) } };
  });
  const scratchPathsLeft = recorded.filter(({ answer }) => JSON.stringify(answer).includes(scratchRoot()));
  for (const { callShape, answer } of scratchPathsLeft.length === 0 ? recorded : []) recordAnswer(RECORDING_NAME, callShape, answer);
  await scratchForge.remove();
  if (scratchPathsLeft.length > 0) throw new Error(`A scratch path is left in ${scratchPathsLeft.map(({ callShape }) => callShape).join(', ')}: nothing is recorded.`);
}, SETUP_TIMEOUT_MILLISECONDS);

describe('Example Catalogue\'s pipeline draft and its commands, read as the relay reads them', () => {
  let revision = 0;

  test('answers no draft while none is open', async () => {
    expect(bodyOf(await keptDraft('pipeline-draft-absent'))).toEqual({ readingVerdict: 'absent' });
  });

  test('opens the draft with an edit through the API, which counts one change, and serves it and the board after it', async () => {
    const edits = [{ kind: 'define-gate', gate: UNIT_GATE, placeInGateStep: 'build-gates' }, { kind: 'set-step-switch', stepKey: 'approve-the-spec', enabled: true }];
    const edited = await keptCommand('pipeline-draft-edited', { kind: 'pipeline-edit', revision, edits });
    expect(bodyOf(edited)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-edit', draft: { changeCount: 1, differs: true } } });
    revision = draftRevisionOf(edited);
    expect(bodyOf(await keptDraft('pipeline-draft-edited'))).toMatchObject({
      readingVerdict: 'readable',
      draft:          { purpose: 'edit', baseVersionNumber: 1, changes: [{ changeNumber: 1, through: 'api', editKinds: ['define-gate', 'set-step-switch'] }] },
    });
    expect(bodyOf(await keptBoard('pipeline-draft-edited'))).toMatchObject({ pipelineRecord: { draft: { readingVerdict: 'readable', draft: { changeCount: 1, differs: true } } } });
  });

  test('checks an edit without storing it', async () => {
    const checked = await keptCommand('pipeline-draft-checked', { kind: 'pipeline-edit-check', revision, edits: [{ kind: 'set-review-phase', enabled: true }] });
    expect(bodyOf(checked)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-edit-check', draft: { definition: { reviewPhase: { enabled: true } } } } });
  });

  test('refuses an edit of a gate it never issued, at that gate\'s row', async () => {
    const refused = await keptCommand('pipeline-draft-refused', { kind: 'pipeline-edit', revision, edits: [{ kind: 'remove-gate', gateId: UNKNOWN_GATE_ID }] });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'unknown-gate-identifier', fields: { place: { row: { kind: 'gate', gateId: UNKNOWN_GATE_ID } } } });
  });

  test('adds a script hook after the build, which the draft holds by its id with the hook\'s row in its change', async () => {
    const addedAfterTheBuild = { kind: 'add-hook', hookPoint: 'after-the-build', hook: SCAN_SCRIPT_HOOK };
    const added = await keptCommand('pipeline-draft-hook-added', { kind: 'pipeline-edit', revision, edits: [addedAfterTheBuild] });
    expect(bodyOf(added)).toMatchObject({
      outcome: 'done',
      result:  { kind: 'pipeline-edit', draft: { definition: { hookPoints: { 'after-the-build': [{ hookId: 'hook-1', ...SCAN_SCRIPT_HOOK }] } } } },
    });
    revision = draftRevisionOf(added);
    expect(bodyOf(await keptDraft('pipeline-draft-hook-added'))).toMatchObject({ draft: { changes: [{}, { rows: [{ kind: 'hook', hookId: 'hook-1' }] }] } });
  });

  test('refuses a hook that reads the code before it exists, at the hook\'s row and field', async () => {
    const addedBeforeTheCode = { kind: 'add-hook', hookPoint: 'after-the-plan', hook: SCAN_SCRIPT_HOOK };
    const refused = await keptCommand('pipeline-draft-hook-refused', { kind: 'pipeline-edit', revision, edits: [addedBeforeTheCode] });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'hook', hookId: 'hook-2' }, field: 'codeAccess' } } });
  });

  test('saves Approve the code\'s lists, "Show me" and threshold, and refuses an approval with nothing to sign off at its field', async () => {
    const codeApproval = {
      kind:                               'save-approval-step',
      stepKey:                            'approve-the-code',
      name:                               'Approve the code',
      mustSignOff:                        [],
      alsoSee:                            [{ kind: 'delivered-file', fileName: 'ticket.md' }, { kind: 'delivered-file', fileName: 'spec.md' }],
      showMe:                             'the-whole-artifact',
      askedAgainAfterMergeThresholdLines: 300,
    };
    const saved = await keptCommand('pipeline-draft-approval-saved', { kind: 'pipeline-edit', revision, edits: [codeApproval] });
    expect(bodyOf(saved)).toMatchObject({
      outcome: 'done',
      result:  { kind: 'pipeline-edit', draft: { definition: { mergePhase: { codeApproval: { showMe: 'the-whole-artifact', askedAgainAfterMergeThresholdLines: 300 } } } } },
    });
    revision = draftRevisionOf(saved);
    const nothingToSignOff = {
      kind: 'save-approval-step', stepKey: 'approve-the-ticket', name: 'Approve the ticket', mustSignOff: []
    };
    const refused = await keptCommand('pipeline-draft-approval-refused', { kind: 'pipeline-edit', revision, edits: [nothingToSignOff] });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'approve-the-ticket' }, field: 'mustSignOff' } } });
  });

  test('adds a hook done by User that signs off the code, beside the script hook given meta.json, which forge keeps', async () => {
    const signOffHook = {
      name: 'Example staging sign-off', workDoneBy: 'you', mustSignOff: [{ kind: 'the-code' }], alsoSee: [{ kind: 'constitution' }], showMe: 'the-whole-artifact',
    };
    const readsMetaJson = { ...SCAN_SCRIPT_HOOK, reads: [{ kind: 'kept-by-forge', file: 'meta.json' }] };
    const edits = [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: signOffHook }, { kind: 'save-hook', hookId: 'hook-1', hook: readsMetaJson }];
    const added = await keptCommand('pipeline-draft-sign-off-hook-added', { kind: 'pipeline-edit', revision, edits });
    expect(bodyOf(added)).toMatchObject({
      outcome: 'done',
      result:  { kind: 'pipeline-edit', draft: { definition: { hookPoints: { 'after-the-build': [readsMetaJson, { hookId: 'hook-2', ...signOffHook }] } } } },
    });
    revision = draftRevisionOf(added);
    const offersAfterTheMerge = { doneByYou: false, keptByForgeFiles: ['meta.json', 'code-approval-notes'] };
    const board = bodyOf(await keptBoard('pipeline-draft-sign-off-hook-added'));
    expect(board).toMatchObject({ pipelineRecord: { hookRules: { offersAtHookPoint: { 'after-the-merge': offersAfterTheMerge } } } });
  });

  test('saves an agent step\'s Context and bounds, the plan\'s way, a gate step\'s count and the gate steps\' switches, Airlock merge\'s among them', async () => {
    const reviewer = {
      kind: 'save-agent-step', stepKey: 'reviewer', name: 'Reviewer', ...BUILDER_PAIR, context: [{ kind: 'constitution' }], boundTurns: 90, readsTheCode: false,
    };
    const plan = {
      kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', ...BUILDER_PAIR, turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone',
    };
    const buildGates = {
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: ['gate-1'], whenAGateFails: { kind: 'returns-the-work', atMostTimes: 3 },
    };
    const switches = [{ kind: 'set-step-switch', stepKey: 'review-gates', enabled: false }, { kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false }];
    const saved = await keptCommand('pipeline-draft-steps-saved', { kind: 'pipeline-edit', revision, edits: [reviewer, plan, buildGates, ...switches] });
    expect(bodyOf(saved)).toMatchObject({
      outcome: 'done',
      result:  {
        kind:  'pipeline-edit',
        draft: {
          definition: {
            ticketPhase: { plan: { turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone' } },
            buildPhase:  { buildGates: { enabled: true, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 3 } } },
            reviewPhase: { reviewer: { context: [{ kind: 'constitution' }], boundTurns: 90, readsTheCode: false }, reviewGates: { enabled: false } },
            mergePhase:  { airlockMerge: { runMergeGates: false } },
          },
        },
      },
    });
    revision = draftRevisionOf(saved);
  });

  test('refuses a builder bound under one turn at its field', async () => {
    const noTurns = {
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', ...BUILDER_PAIR, boundTurns: 0
    };
    const refused = await keptCommand('pipeline-draft-steps-refused', { kind: 'pipeline-edit', revision, edits: [noTurns] });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'builder' }, field: 'boundTurns' } } });
  });

  test('places a refusal raised inside an edit at the hook whose file a later save no longer delivers', async () => {
    const buildNotes = { fileName: 'build-notes.md', expects: { kind: 'exactly-one' } };
    const readsTheBuildNotes = { ...SCAN_SCRIPT_HOOK, reads: [{ kind: 'delivered-file', fileName: 'build-notes.md' }] };
    const edits = [
      {
        kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', ...BUILDER_PAIR, delivers: [buildNotes]
      },
      { kind: 'save-hook', hookId: 'hook-1', hook: readsTheBuildNotes },
      {
        kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', ...BUILDER_PAIR, delivers: []
      },
    ];
    const refused = await keptCommand('pipeline-draft-refused-inside-an-edit', { kind: 'pipeline-edit', revision, edits });
    expect(bodyOf(refused)).toMatchObject({
      refusal: 'pipeline-draft-refused',
      fields:  { problem: { code: 'delivery-still-read' }, place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'reads[0]' } },
    });
  });

  test('refuses Update while the builder reads a file nothing before it delivers, at the builder\'s Context entry', async () => {
    const readsTheDesign = [...BUILDER_CONTEXT, { kind: 'delivered-file', fileName: 'design.md' }];
    revision = await unrecordedEdit(revision, [{
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', ...BUILDER_PAIR, context: readsTheDesign
    }]);
    const refused = await keptCommand('pipeline-update-refused', { kind: 'pipeline-update' });
    expect(refused).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'pipeline-draft-refused', fields: { place: { row: { kind: 'step', stepKey: 'builder' }, field: 'context[4]' } } });
    revision = await unrecordedEdit(revision, [{
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', ...BUILDER_PAIR, context: BUILDER_CONTEXT
    }]);
  });

  test('applies the draft as the next version with Update', async () => {
    const updated = await keptCommand('pipeline-draft-updated', { kind: 'pipeline-update' });
    const updatedVersion = { versionNumber: 2, application: 'update-pipeline', appliedThrough: 'api' };
    expect(bodyOf(updated)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-update', version: updatedVersion } });
  });

  test('drops a draft with Discard', async () => {
    await openADraftWithOneChange();
    const discarded = await keptCommand('pipeline-draft-discarded', { kind: 'pipeline-discard' });
    expect(bodyOf(discarded)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-discard', draft: null } });
  });

  test('refuses a rollback beside a draft with changes, and rolls back once told the draft goes', async () => {
    await openADraftWithOneChange();
    const refused = await keptCommand('pipeline-rollback-refused', { kind: 'pipeline-rollback', versionNumber: 1 });
    expect(refused).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'pipeline-draft-open', fields: { changeCount: 1 } });
    const rolledBack = await keptCommand('pipeline-rolled-back', { kind: 'pipeline-rollback', versionNumber: 1, discardsDraft: true });
    expect(bodyOf(rolledBack)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-rollback', version: { versionNumber: 3, rolledBackTo: 1 } } });
  });
});
