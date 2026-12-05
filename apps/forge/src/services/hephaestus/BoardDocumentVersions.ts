/**
 * The versions of a board document: the commits of the main line that changed its file, newest first, and who applied the newest; and the
 * origin of a step's copy, the default's text it was made from. Forge keeps no second store of them, so a change that came by a pull or a
 * merge is a version as any of forge's own commits is, and makes no version of the pipeline.
 */
import type {
  CopyableAgentStep,
  PipelineDraftRecord,
  PipelineVersionRecord,
  UserId
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionProblem, MainConstitutionReading } from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { GitRunFailure }                                    from '../../lib/git/@types/GitProblem.ts';
import { GitProcess }                                            from '../../lib/git/GitProcess.ts';
import { InstructionFiles }                                      from './InstructionFiles.ts';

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
  applierOf, copyOriginOf, defaultChangedSinceCopied, versionsOf
});
