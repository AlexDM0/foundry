/**
 * The versions of a board document: the commits of the main line that changed its file, newest first, and who applied the newest, a version
 * or a commit's author; and the origin of a step's copy, the default's text it was made from. Forge keeps no second store of them, so a
 * change that came by a pull or a merge is a version as any of forge's own commits is, and makes no version of the pipeline.
 */
import type { BoardDocumentApplier }                                          from '../../domain/tracker-model/@types/BoardDocumentsView.ts';
import type { CopyableAgentStep, PipelineDraftRecord, PipelineVersionRecord } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionProblem, MainConstitutionReading }              from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { GitRunFailure }                                                 from '../../lib/git/@types/GitProblem.ts';
import { type CommitAuthorshipReading, readCommitAuthorship }                 from '../../lib/git/CommitAuthorship.ts';
import { GitProcess }                                                         from '../../lib/git/GitProcess.ts';
import { projectLocationOf }                                                  from '../tracker/ProjectLocation.ts';
import { InstructionFiles }                                                   from './InstructionFiles.ts';

/** `commits` is empty for a document the main line never held; a main line git cannot read is `unreadable`, never an empty history. */
export type BoardDocumentVersionsReading =
  | { verdict: 'read'; commits: readonly string[] }
  | { verdict: 'unreadable'; problem: GitRunFailure };

/** Who applied a document, or why git could not tell who made the commit no version made. */
export type BoardDocumentApplierReading = { verdict: 'read'; applier: BoardDocumentApplier } | { verdict: 'unreadable'; problem: GitRunFailure };

export type CommitApplierReading = { verdict: 'read'; applier: Exclude<BoardDocumentApplier, { by: 'none' }> } | { verdict: 'unreadable'; problem: GitRunFailure };

/**
 * The origin of the copy the editor shows: the draft's where the draft makes the copy from the default, else the main line's
 * `copied-from/` file, which `mainLineOrigin` reads. `none` where the board holds no copy with an origin, as a copy the draft takes out.
 */
export type CopyOrigin =
  | { from: 'draft' | 'main-line'; markdown: string; contentHash: string }
  | { from: 'none' }
  | { from: 'unreadable'; problem: MainConstitutionProblem };

/** `documentPath` is the project's path of the document, such as the board's constitution; git runs at the repository's root. */
function versionsOf(projectDirectory: string, mainLine: string, documentPath: string): BoardDocumentVersionsReading {
  const { repositoryRoot, repositoryPath } = InstructionFiles.projectFileOf(projectDirectory, documentPath);
  const listArguments = ['rev-list', '--end-of-options', mainLine, '--', repositoryPath];
  const listed = GitProcess.run(repositoryRoot, listArguments);
  if (!GitProcess.succeeded(listed)) return { verdict: 'unreadable', problem: GitProcess.failureOf(listed, listArguments) };
  return { verdict: 'read', commits: listed.standardOutput.split('\n').filter((line) => line !== '') };
}

/** Git is asked at the repository's root, where the commits of a project's documents live. */
function authorshipOf(projectDirectory: string, commit: string): CommitAuthorshipReading {
  return readCommitAuthorship(projectLocationOf(projectDirectory).repositoryRoot, commit);
}

/** Who applied one commit of a document: the version that records it as its board documents' commit, else the commit's author, asked of git. */
function applierOfCommit(
  commit: string, versions: readonly PipelineVersionRecord[], authorshipOfCommit: (commit: string) => CommitAuthorshipReading,
): CommitApplierReading {
  const version = versions.find((candidate) => candidate.boardDocumentsCommit === commit);
  if (version !== undefined) {
    return {
      verdict: 'read',
      applier: {
        by: 'version', versionNumber: version.versionNumber, appliedBy: version.appliedBy, appliedAt: version.appliedAt, commit
      }
    };
  }
  const reading = authorshipOfCommit(commit);
  if (reading.verdict === 'unreadable') return reading;
  const { authorName, authorEmail, committedAt } = reading.authorship;
  return {
    verdict: 'read',
    applier: {
      by: 'commit', commit, author: { name: authorName, email: authorEmail }, at: committedAt
    }
  };
}

/** The applier of the newest of `commits`, newest first as `versionsOf` lists them; no one for a document the main line never held. */
function applierOf(
  commits: readonly string[], versions: readonly PipelineVersionRecord[], authorshipOfCommit: (commit: string) => CommitAuthorshipReading,
): BoardDocumentApplierReading {
  const [newest] = commits;
  return newest === undefined ? { verdict: 'read', applier: { by: 'none' } } : applierOfCommit(newest, versions, authorshipOfCommit);
}

function copyOriginOf(draft: Readonly<PipelineDraftRecord> | null, agentStep: CopyableAgentStep, mainLineOrigin: () => MainConstitutionReading): CopyOrigin {
  const held = draft?.boardDocumentChanges.find(({ document }) => document.kind === 'instructions-copy' && document.agentStep === agentStep);
  if (held?.change.kind === 'copy-from-default') {
    return { from: 'draft', markdown: held.change.copiedFromDefaultMarkdown, contentHash: held.change.copiedFromDefaultHash };
  }
  if (held?.change.kind === 'remove') return { from: 'none' };
  const reading = mainLineOrigin();
  if (reading.verdict === 'unreadable') return { from: 'unreadable', problem: reading.problem };
  if (reading.verdict === 'absent') return { from: 'none' };
  const { markdown } = reading.constitution;
  return { from: 'main-line', markdown, contentHash: InstructionFiles.contentHashOf(markdown) };
}

/** "Forge's default changed since you copied it": the installed default's hash differs from the origin's; never where no origin is known. */
function defaultChangedSinceCopied(origin: Readonly<CopyOrigin>, defaultContentHash: string): boolean {
  return (origin.from === 'draft' || origin.from === 'main-line') && origin.contentHash !== defaultContentHash;
}

export const BoardDocumentVersions = Object.freeze({
  applierOf, applierOfCommit, authorshipOf, copyOriginOf, defaultChangedSinceCopied, versionsOf
});
