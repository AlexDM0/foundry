/**
 * The versions of a board document: the commits of the main line that changed its file, newest first, and who applied the newest. Forge
 * keeps no second store of them, so a change that came by a pull or a merge is a version as any of forge's own commits is, and makes no
 * version of the pipeline.
 */
import type { PipelineVersionRecord, UserId } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { GitRunFailure }                 from '../../lib/git/@types/GitProblem.ts';
import { GitProcess }                         from '../../lib/git/GitProcess.ts';
import { InstructionFiles }                   from './InstructionFiles.ts';

/** `commits` is empty for a document the main line never held; a main line git cannot read is `unreadable`, never an empty history. */
export type BoardDocumentVersionsReading =
  | { verdict: 'read'; commits: readonly string[] }
  | { verdict: 'unreadable'; problem: GitRunFailure };

/**
 * Who applied a board document as the main line holds it: the version whose "Update pipeline" commit last changed its file, or, for a
 * change no version made (a pull, a merge, a commit by hand), that commit, whose author is the only record left. `none`: never held.
 */
export type BoardDocumentApplier =
  | { by: 'version'; versionNumber: number; appliedBy: UserId; appliedAt: string; commit: string }
  | { by: 'commit'; commit: string }
  | { by: 'none' };

/** `documentPath` is the project's path of the document, such as the board's constitution; git runs at the repository's root. */
function versionsOf(projectDirectory: string, mainLine: string, documentPath: string): BoardDocumentVersionsReading {
  const { repositoryRoot, repositoryPath } = InstructionFiles.projectFileOf(projectDirectory, documentPath);
  const listArguments = ['rev-list', '--end-of-options', mainLine, '--', repositoryPath];
  const listed = GitProcess.run(repositoryRoot, listArguments);
  if (!GitProcess.succeeded(listed)) return { verdict: 'unreadable', problem: GitProcess.failureOf(listed, listArguments) };
  return { verdict: 'read', commits: listed.standardOutput.split('\n').filter((line) => line !== '') };
}

/** The newest of `commits`, newest first as `versionsOf` lists them, against the versions that record their board documents' commit. */
function applierOf(commits: readonly string[], versions: readonly PipelineVersionRecord[]): BoardDocumentApplier {
  const [newest] = commits;
  if (newest === undefined) return { by: 'none' };
  const version = versions.find((candidate) => candidate.boardDocumentsCommit === newest);
  if (version === undefined) return { by: 'commit', commit: newest };
  return {
    by: 'version', versionNumber: version.versionNumber, appliedBy: version.appliedBy, appliedAt: version.appliedAt, commit: newest
  };
}

export const BoardDocumentVersions = Object.freeze({ applierOf, versionsOf });
