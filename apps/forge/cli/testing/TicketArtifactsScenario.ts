/**
 * The stage's end to end scenario of a ticket's artifacts, shared by the drive pass spec and its twin on the real Talos: a board whose
 * builder delivers `summary.md` and `risks.md`, each exactly one, and any number of `build-notes-*.md`; User's `ticket.md` at the Ticket step;
 * and two hand-overs from the builder's job folder, run as the session runs the verb, under its job.
 */
import { rmSync, writeFileSync } from 'node:fs';
import { join }                  from 'node:path';

import { expect } from 'bun:test';

import type { TicketArtifactDocument }                               from 'forge-contracts/TicketArtifactsDocuments';
import type { DraftEdit }                                            from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { PlatformPorts }                                        from '../../src/lib/platform-ports/PlatformPortsFor.ts';
import { HatchInbox }                                                from '../../src/services/hephaestus/HatchInbox.ts';
import { JobArtifactFolder }                                         from '../../src/services/hephaestus/JobArtifactFolder.ts';
import { TicketArtifactsAssembly }                                   from '../../src/services/hephaestus/TicketArtifactsAssembly.ts';
import { createLocalFilesBoardStore }                                from '../../src/services/store/LocalFilesBoardStore.ts';
import { requireWorkspace }                                          from '../../src/services/tracker/Workspace.ts';
import { ArtifactVersionUtil }                                       from '../../src/shared/utils/ArtifactVersionUtil.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                                   from '../../src/testing/LockTakers.ts';
import { appliedAgentStepNameOf }                                    from '../../src/testing/StoredPipelineRecords.ts';
import { runCommandLine }                                            from '../Main.ts';
import { type CapturedCommandContext, createCapturedCommandContext } from './CapturedCommandContext.ts';

export const SCENARIO_TICKET_ID = '001';

export const TICKET_DOCUMENT_TEXT = [
  '# Export the example roles\n\nExport each role of the example as a row of the sheet.\n',
  '## Acceptance\n\nA1. The sheet holds a row for each role.\n',
  '## Brief\n\nWrite the sheet from the example roles.\n',
].join('\n');

export const HANDED_OVER_TEXTS = {
  summary: '# Summary\n\nThe roles export as rows.\n',
  notes:   '# Notes\n\nThe sheet keeps the role order.\n',
  risks:   '# Risks\n\nA role with a comma in its name.\n',
  scratch: 'A working note the step does not deliver.\n',
} as const;

/** The builder's Delivers, through the draft; the builder keeps its name and forge's default pair. */
export function builderDeliversEdits(repositoryDirectory: string): DraftEdit[] {
  return [{
    kind:     'save-agent-step',
    stepKey:  'builder',
    name:     appliedAgentStepNameOf(requireWorkspace(repositoryDirectory), 'builder'),
    model:    'opus',
    effort:   'medium',
    delivers: [
      { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
      { fileName: 'risks.md', expects: { kind: 'exactly-one' } },
      { fileName: 'build-notes-*.md', expects: { kind: 'any-number', atMost: null } },
    ],
  }];
}

export function artifactFolderOfJob(repositoryDirectory: string, jobId: string): string {
  return JobArtifactFolder.artifactFolderOf(HatchInbox.hatchDirectoryOf(repositoryDirectory, jobId));
}

/** The folder as the builder leaves it: each named file written, each other file removed. */
export function leaveInFolder(folder: string, files: Readonly<Record<string, string>>, removed: readonly string[] = []): void {
  for (const fileName of removed) rmSync(join(folder, fileName), { force: true });
  for (const [fileName, text] of Object.entries(files)) writeFileSync(join(folder, fileName), text);
}

/** `artifact hand-over` as the job's session runs it: relayed through its Hatch, answered while Hephaestus passes. */
export async function handOverUnderJob(
  repositoryDirectory: string, jobId: string, platformPorts: PlatformPorts, now: () => Date,
): Promise<CapturedCommandContext> {
  const context: CapturedCommandContext = {
    ...createCapturedCommandContext({ currentDirectory: repositoryDirectory, now, platformPorts }),
    job: {
      jobId, hatchDirectory: HatchInbox.hatchDirectoryOf(repositoryDirectory, jobId), replyTries: 2_000, replyIntervalMilliseconds: 10
    },
  };
  const exitCode = await runCommandLine(['artifact', 'hand-over'], context);
  expect(exitCode, `\`artifact hand-over\` failed: ${context.errorText()}`).toBe(0);
  return context;
}

/** The ticket's files as Hephaestus serves them. */
export async function listedArtifactsOf(repositoryDirectory: string, now: () => Date): Promise<readonly TicketArtifactDocument[]> {
  const store = createLocalFilesBoardStore({ workspace: requireWorkspace(repositoryDirectory), now, lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  const document = await TicketArtifactsAssembly.ticketArtifactsOf(store.reads, SCENARIO_TICKET_ID);
  if (document?.listing.verdict !== 'listed') throw new Error(`ticket ${SCENARIO_TICKET_ID} lists no artifacts: ${JSON.stringify(document)}`);
  return document.listing.artifacts;
}

/** What the run leaves: the two expected files delivered at their versions, the note withdrawn and still readable, and `ticket.md` User's. */
export async function expectTheDeliveredArtifacts(repositoryDirectory: string, now: () => Date): Promise<void> {
  const artifacts = await listedArtifactsOf(repositoryDirectory, now);
  const fileOf = (fileName: string): TicketArtifactDocument | undefined => artifacts.find((artifact) => artifact.fileName === fileName);
  const ticketDocumentVersion = { version: ArtifactVersionUtil.versionOfText(TICKET_DOCUMENT_TEXT), deliveredBy: { kind: 'person', rowId: 'ticket' } };
  expect(fileOf('ticket.md')).toMatchObject({ standing: 'delivered', deliveringRowId: 'ticket', currentVersion: ticketDocumentVersion });
  const summaryVersion = { version: ArtifactVersionUtil.versionOfText(HANDED_OVER_TEXTS.summary), deliveredBy: { kind: 'agent', rowId: 'builder' } };
  expect(fileOf('summary.md')).toMatchObject({ standing: 'delivered', deliveringRowId: 'builder', currentVersion: summaryVersion });
  expect(fileOf('risks.md')).toMatchObject({ standing: 'delivered', currentVersion: { version: ArtifactVersionUtil.versionOfText(HANDED_OVER_TEXTS.risks) } });
  expect(fileOf('build-notes-a.md')).toMatchObject({ standing: 'withdrawn', currentVersion: null });
  expect(fileOf('build-notes-a.md')?.earlierVersions.map((version) => version.version)).toEqual([ArtifactVersionUtil.versionOfText(HANDED_OVER_TEXTS.notes)]);
  expect(fileOf('scratch.txt')).toBeUndefined();

  const store = createLocalFilesBoardStore({ workspace: requireWorkspace(repositoryDirectory), now, lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  const notesVersion = ArtifactVersionUtil.versionOfText(HANDED_OVER_TEXTS.notes);
  const withdrawnReading = await TicketArtifactsAssembly.ticketArtifactFileOf(store.reads, SCENARIO_TICKET_ID, 'build-notes-a.md', notesVersion);
  expect(withdrawnReading.verdict === 'read' ? new TextDecoder().decode(withdrawnReading.content) : withdrawnReading.verdict).toBe(HANDED_OVER_TEXTS.notes);
}
