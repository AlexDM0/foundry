/**
 * The pipeline agent beside a board document after version 1, behind the Talos boundary: forge's own pair, a snapshot of its own at version
 * 1's commit, version 1's constitution and the draft's known apart, "Ask first" and "Auto-apply" writes, a reopening with the draft as it
 * stands, Customs passing each turn end, and each closed session's snapshot removed.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join }                                   from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { PipelineDraftRecord }                            from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { jobFolderIn }                                         from '../../src/services/hephaestus/HephaestusFiles.ts';
import { PIPELINE_AGENT_SNAPSHOT_FOLDER }                      from '../../src/services/hephaestus/PipelineAgentSessions.ts';
import { localStoreLayoutOf }                                  from '../../src/services/tracker/LocalStoreLayout.ts';
import { readPipelineVersions }                                from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                    from '../../src/services/tracker/Workspace.ts';
import { DEFAULT_AGENT_PAIR_OF_ROLE }                          from '../../src/shared/constants/HephaestusLimits.ts';
import { PRODUCT_NAMES }                                       from '../../src/shared/constants/ProductNames.ts';
import { type FakeAgentStep, fakeResultLine, fakeStartedLine } from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                 from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                      from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_DOCUMENT_PIPELINE_AGENT_JOB_ID,
  RECORDED_FLOW_MAIN_LINE,
  RECORDED_FLOW_PLACEHOLDERS,
  REPLAYED_OBJECT_IDS
} from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                     from '../../src/testing/RecordedTalosStages.ts';
import { talosChildReadingsWith }                                     from '../../src/testing/TalosChildReadings.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }          from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                                        from '../testing/BuildJobDrive.ts';
import { writeAgentRequest }                                          from '../testing/DocumentSessionTurns.ts';
import { createSetupWalk, SETUP_CONSTITUTION_TEXT, setupWalkDriveOf } from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase, run } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);

const JOB_ID = RECORDED_FLOW_DOCUMENT_PIPELINE_AGENT_JOB_ID;

/** The rule User adds to the constitution in the edit draft before the agent starts. */
const USERS_RULE = '- Name every role in full.';

/** The rule the agent's one write adds. */
const AGENTS_RULE = '- Keep each total in cents.';

/** User's text as the command line takes it, which drops the closing line break. */
const USERS_DRAFT_TEXT = `${SETUP_CONSTITUTION_TEXT}${USERS_RULE}`;

const WRITE_AS_THE_AGENT = 'write the constitution as the pipeline agent';

const MESSAGES_A_SESSION_READS = 24;

const REOPENED_INSTANCE = 2;

/** Its first instance reads its opening line, writes the constitution once, ends its turn and then only reads. */
const SESSION_WRITING_ONCE: readonly FakeAgentStep[] = [
  { kind: 'print', line: fakeStartedLine('fake-document-pipeline-agent') },
  { kind: 'await-line' },
  { kind: 'shell', command: WRITE_AS_THE_AGENT },
  { kind: 'print', line: fakeResultLine(null) },
  ...Array.from({ length: MESSAGES_A_SESSION_READS }, () => ({ kind: 'await-line' as const })),
];

/** A reopened instance only reads its input, so the line that reopens it is read as Hephaestus wrote it. */
const SESSION_ONLY_READING: readonly FakeAgentStep[] = [
  { kind: 'print', line: fakeStartedLine('fake-document-pipeline-agent') },
  ...Array.from({ length: MESSAGES_A_SESSION_READS }, () => ({ kind: 'await-line' as const })),
];

const SNAPSHOT_TOUCHED_INCIDENT = 'setup-snapshot-touched';

const SNAPSHOT_START_FILE = 'pipeline-agent-start.json';

/** The constitution's text with the rules a case adds, in the order they were added. */
function constitutionWith(rules: readonly string[]): string {
  return `${SETUP_CONSTITUTION_TEXT}${rules.map((rule) => `${rule}\n`).join('')}`;
}

let agentsText = '';

beforeEach(async () => {
  await drive.reset();
  world.scriptShell(WRITE_AS_THE_AGENT, () => {
    writeAgentRequest(buildCase.repositoryDirectory, JOB_ID, { kind: 'pipeline-board-document-write', document: { kind: 'constitution' }, markdown: agentsText });
  });
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

/** The setup walked and applied as version 1, its pass stopped, and the main line standing at version 1's commit. */
async function versionOneApplied(): Promise<void> {
  await walk.startAtBilling();
  await walk.walkResearch();
  await walk.walkConstitution();
  await walk.walkPipeline();
  await walk.applyAndLand();
  await walk.stop();
  recordedGit.enterFlowStage('document pipeline agent ready', buildCase.repositoryDirectory);
}

function editDraft(): PipelineDraftRecord {
  return JSON.parse(readFileSync(localStoreLayoutOf(requireWorkspace(buildCase.repositoryDirectory)).pipelineDraftRecordPath, 'utf8')) as PipelineDraftRecord;
}

function draftConstitutionText(): string | undefined {
  const held = editDraft().boardDocumentChanges.find((change) => change.document.kind === 'constitution');
  return held?.change.kind === 'write' ? held.change.markdown : undefined;
}

/** The snapshot's folder as the recorded git calls name it. */
const RECORDED_SNAPSHOT_FOLDER = join(RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, PRODUCT_NAMES.WORKTREES_FOLDER, PIPELINE_AGENT_SNAPSHOT_FOLDER, JOB_ID);

function snapshotFolder(): string {
  return join(realpathSync(buildCase.repositoryDirectory), PRODUCT_NAMES.WORKTREES_FOLDER, PIPELINE_AGENT_SNAPSHOT_FOLDER, JOB_ID);
}

function agentLaunches(): typeof buildCase.launchRequests {
  return buildCase.launchRequests.filter((request) => request.launchFilesDirectory === drive.jobFolderOf(JOB_ID));
}

function agentEndings(): Record<string, unknown>[] {
  return drive.loggedEntries('job-ended').filter((entry) => entry.jobId === JOB_ID).map((entry) => entry.fields);
}

function snapshotTouchedIncidents(): unknown[] {
  return drive.loggedEntries('incident-opened').filter((entry) => entry.fields['kind'] === SNAPSHOT_TOUCHED_INCIDENT);
}

/** Each detached snapshot the agent's launches added, as git was asked: its folder and the revision it was added at. */
function snapshotsAdded(): string[][] {
  return recordedGit.flowCalls().filter((call) => call[0] === 'worktree' && call[1] === 'add' && (call[4] ?? '').includes(join(PIPELINE_AGENT_SNAPSHOT_FOLDER, JOB_ID)))
    .map((call) => call.slice(4));
}

function snapshotStartCommit(): unknown {
  const { trackerDirectory } = requireWorkspace(buildCase.repositoryDirectory);
  return (JSON.parse(readFileSync(join(jobFolderIn(trackerDirectory, JOB_ID), SNAPSHOT_START_FILE), 'utf8')) as { startCommit?: unknown }).startCommit;
}

function versionOneCommit(): unknown {
  const versions = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
  return versions.verdict === 'readable' ? versions.versions.map((version) => version.boardDocumentsCommit) : versions.verdict;
}

/** Two blank lines part a first message's sections, so a heading inside a document's text does not end one. */
const SECTION_BREAK = '\n\n\n## ';

/** The labelled section of a first message under `heading`, up to the next section. */
function sectionOf(message: string, heading: string): string {
  const start = message.indexOf(`## ${heading}`);
  if (start === -1) return '';
  const next = message.indexOf(SECTION_BREAK, start);
  return message.slice(start, next === -1 ? undefined : next);
}

/** The lines written to the input of the agent's instance `instance`. */
function linesWrittenTo(instance: number): string[] {
  const { trackerDirectory } = requireWorkspace(buildCase.repositoryDirectory);
  const entries = talosChildReadingsWith(buildCase.ports, trackerDirectory).eventsAfter(drive.jobFolderOf(JOB_ID), instance, 0);
  if (entries === 'malformed') return [];
  return entries.filter((entry) => entry.origin === 'client').map((entry) => JSON.parse(entry.line) as { act: string; line?: string })
    .flatMap((input) => (input.act === 'write-line' && input.line !== undefined ? [input.line] : []));
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the pipeline agent beside a board document once version 1 is applied', () => {
  test('it reads its own snapshot at version 1\'s commit, knows version 1\'s constitution and the draft\'s apart, and its write waits for User\'s word', async () => {
    agentsText = constitutionWith([USERS_RULE, AGENTS_RULE]);
    await versionOneApplied();

    await run(['pipeline', 'write', 'constitution', '--', USERS_DRAFT_TEXT]);
    await run(['pipeline', 'document-agent', 'constitution']);
    const pass = await drive.drivePassPlaying(SESSION_WRITING_ONCE);
    try {
      await drive.passUntil(pass, () => (editDraft().documentAgent?.proposedEdit ?? null) !== null, 'the agent\'s write held');

      const [launch] = agentLaunches();
      expect(snapshotsAdded()).toEqual([[RECORDED_SNAPSHOT_FOLDER, RECORDED_FLOW_MAIN_LINE]]);
      expect(launch?.workingDirectory).toBe(snapshotFolder());
      expect(snapshotStartCommit()).toBe(REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP]);
      expect(versionOneCommit()).toEqual([REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP]]);
      expect({ model: launch?.model, effort: launch?.effort }).toEqual(DEFAULT_AGENT_PAIR_OF_ROLE.pipelineAgent);
      const firstMessage = launch?.firstMessage ?? '';
      const appliedSection = sectionOf(firstMessage, 'The constitution of the board');
      const besideSection = sectionOf(firstMessage, 'The board document you work beside');
      expect(appliedSection).toContain(SETUP_CONSTITUTION_TEXT.trim());
      expect(appliedSection).not.toContain(USERS_RULE);
      expect(besideSection).toContain(USERS_DRAFT_TEXT);
      expect(besideSection).toContain('Each write waits for User.');
      expect(editDraft()).toMatchObject({ purpose: 'edit', baseVersionNumber: 1 });
      expect(editDraft().documentAgent?.proposedEdit?.markdown).toBe(agentsText);
      expect(draftConstitutionText()).toBe(USERS_DRAFT_TEXT);

      await run(['pipeline', 'document-agent-proposal', 'apply']);
      await drive.passUntil(pass, () => agentEndings().length > 0 && !existsSync(snapshotFolder()), 'the idle agent closed and its snapshot removed');

      expect(draftConstitutionText()).toBe(agentsText);
      expect(editDraft().documentAgent?.proposedEdit).toBeNull();
      expect(agentEndings()).toEqual([expect.objectContaining({ outcome: 'closed' })]);
      expect(snapshotTouchedIncidents()).toEqual([]);
    } finally {
      await pass.stop();
    }
  });

  test('under "Auto-apply" its write lands at once, and User\'s message after it closed opens it on a fresh snapshot with the draft as it stands', async () => {
    agentsText = constitutionWith([AGENTS_RULE]);
    await versionOneApplied();

    await run(['pipeline', 'document-agent', 'constitution', '--writes', 'auto-apply']);
    const pass = await drive.drivePassPlaying(SESSION_WRITING_ONCE);
    try {
      await drive.passUntil(pass, () => agentEndings().length > 0 && !existsSync(snapshotFolder()), 'the idle agent closed and its snapshot removed');

      const [launch] = agentLaunches();
      expect(sectionOf(launch?.firstMessage ?? '', 'The board documents in the draft')).toBe('');
      expect(sectionOf(launch?.firstMessage ?? '', 'The board document you work beside')).toContain(SETUP_CONSTITUTION_TEXT.trim());
      expect(draftConstitutionText()).toBe(agentsText);
      expect(editDraft().documentAgent?.proposedEdit).toBeNull();
      expect(editDraft().changes.map((change) => change.by)).toEqual(['pipeline-agent']);

      buildCase.sessionStepsOfReportTitle = { '': SESSION_ONLY_READING };
      await run(['pipeline', 'document-agent-message', '--', 'Say why totals are kept in cents.']);
      await drive.passUntil(pass, () => linesWrittenTo(REOPENED_INSTANCE).length > 0, 'the line that opens the agent again');

      const [, reopened] = agentLaunches();
      expect(reopened?.sessionId).toBe(launch?.sessionId);
      expect(reopened?.workingDirectory).toBe(snapshotFolder());
      expect(snapshotsAdded()).toEqual([[RECORDED_SNAPSHOT_FOLDER, RECORDED_FLOW_MAIN_LINE], [RECORDED_SNAPSHOT_FOLDER, RECORDED_FLOW_MAIN_LINE]]);
      const [reopeningLine = ''] = linesWrittenTo(REOPENED_INSTANCE);
      expect(reopeningLine).toContain('Say why totals are kept in cents.');
      expect(reopeningLine).toContain(AGENTS_RULE);
      expect(snapshotTouchedIncidents()).toEqual([]);
    } finally {
      await pass.stop();
    }
  });
});
