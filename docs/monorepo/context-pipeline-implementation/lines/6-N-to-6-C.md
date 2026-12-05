# Lines from 6.N to 6.C

Paths are from `apps/forge/`.

1. **`src/services/hephaestus/JobGateRuns.ts`.** 6.N exported two path functions, `gateRunManifestFileOf` (existing) and
   `stepVerdictFileOf` (extracted from `stepVerdictOf`, which now calls it), for the board's read-only reader of a bring-up's gates
   (`BringUpGateReadings.ts`). Nothing else changed; keep both exported where the file changes.
2. **The git recording.** `CodeApprovalGitReads.ts` (`changeWithDiffOf`) asks git one new call shape, `git diff --no-color --no-renames
   --no-ext-diff --no-textconv --end-of-options refs/heads/<target>...<commit> --`, beside the `--numstat -z` form of the same range it
   asked already, and `rev-parse --verify --quiet --end-of-options refs/heads/<branch>^{commit}` through `GitProcess.resolvedCommitOf`.
   No spec reaches real git for it (the route's specs plant the git reads); record the diff form with the next retake of the git
   recording.
3. **`src/domain/tracker-model/Board.ts`.** The ticket's current step is read in `TicketArtifactsAssembly.ts` (`currentStepOf`) as
   the approval it waits at (`approvalWaitOf`), Airlock merge while it is queued after its review (`ticketIsMergeQueued`), else
   `standingOfTicketFile(ticketId, 'meta.json').positionRowId`, which names neither. A Board method naming the ticket's step in the flow
   would say it plainly; the assembly then calls it.
