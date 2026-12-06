# Lines from 6.H for files no row of the cut gives it

Paths are from `apps/forge/`. Each was taken to keep every commit green; the proposed owner reads it.

1. **`src/services/hephaestus/@types/JobGateRun.ts`** and **`@types/BuildJobObservation.ts`**: the types of 6.H's own
   files (`JobGateRuns.ts`, `BuildJobPass.ts`); `GateRunPlace.preparesFirst` and the setup verdict
   `install-cannot-run` were added. Proposed owner: 6.C, with the files they type.
2. **`src/domain/tracker-model/constants/GateProfileVocabulary.ts`**: the profiles' format version raised to 2.
   Proposed owner: 6.H's profile row (taken).
3. **Specs of behaviour 6.H changed**: `cli/hephaestus/HephaestusBuildJob.spec.ts` and its integration twin (no
   `gate-prepare` in the build's own run), `src/services/hephaestus/MergedTreeGateRun.spec.ts` (one added case),
   `CrashMatrix.spec.ts`, `src/services/render/PipelineFactsAssembly.spec.ts`, `src/services/tracker/TrackerPipeline.spec.ts`,
   `cli/hephaestus/HephaestusApi.integration.spec.ts` (profile fixtures in format 2), `src/services/hephaestus/StaleGreenRegates.spec.ts`
   (a stale green's regate that could not run). Proposed owner: 6.C.
4. **`src/lib/git/RepositoryRootWithoutGit.ts`** (no row of the cut): `JobPreparation.worktreeGitFolderOf` reads a linked
   worktree's `.git` file and its `gitdir:` line itself, a git convention outside the git boundary (conventions section
   13). Move it beside `repositoryRootFromGitFile` as an exported `worktreeGitFolderWithoutGit(worktree)` and call it
   from `JobPreparation.ts`. Proposed owner: 6.C, which takes `JobPreparation.ts` next.
5. **`.claude/rules/forge.md`** (6.C's last in the stage, closed): the prepare step's sentence named no gate run of a
   job's own that prepares; after the stage's close, a track build whose line merge conflicted prepares first in each
   round of its own gate run, so the sentence was made true in the same change. Proposed owner: the next package that
   takes `forge.md`.
