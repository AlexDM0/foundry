# Lines from 6.D to 6.M

Paths are from `apps/forge/`.

1. **A copy's path.** `src/services/control/BoardDocumentsOnTheMainLine.ts` `boardDocumentPathOf` answers `null` for an
   `instructions-copy`: the command then reads it as no file on the main line, the Airlock lists it under no path, and
   its commit is refused `constitution-commit-unexpected-paths`. Map it to 6.A's `boardCopyPathOf(<file name>)`, and
   read the main line's copy there.
2. **A write of a copy.** `utils/BoardDocumentChangesUtil.ts` refuses a write of a step agent's instructions the draft
   holds no copy of (`instructions-of-forge-default`). A copy the main line holds already is the board's: allow its
   write once 1 reads it, keeping its main blob; a later write of a `copy-from-default` change keeps its origin (the
   util keeps `copiedFromDefaultHash`; add `copiedFromDefaultMarkdown` beside it, 6A section 5).
3. **The commit and its removal.** `ConstitutionCommits.commitBoardDocuments` writes texts only; a `remove` change is
   listed under no path by `ConstitutionCommitAirlock.waitingUpdateOf`, so it is refused today. Add the removal (and the
   `copied-from/` file beside each copy) to the one commit, and to the Airlock's check that the commit holds the
   update's texts (`worktreeHoldsTheTexts`, which reads the job's worktree).
4. **`hookInstructionsPathOf`.** `PipelineDraftControls.hookInstructionsPathOf` now delegates to 6.A's
   `BoardDocuments.hookInstructionsPathOf`, which 6.D's new files read; move its remaining readers there and remove the
   old export (`stage-4-leftovers.md` item 6).
5. **A copy only in the draft is the board's at "Update pipeline".** `PipelineDraftControls.draftDocumentsAreOnTheMainLine`
   counts only `write` changes as possibly on the main line; a `copy-from-default` change always waits for the commit.
6. **`boardDocumentPathOf`'s home.** It maps a `BoardDocument` to its project path, pure and app-specific, and lives in
   `src/services/control/BoardDocumentsOnTheMainLine.ts`, while `ConstitutionCommitAirlock.ts` and
   `PipelineAgentSessions.ts` under `src/services/hephaestus/` read it too. With item 1's copy path, move it beside the
   paths it maps to in `src/shared/constants/BoardDocuments.ts` (6.A's, then 6.M's), and point its three readers there
   (conventions section 4: a second consumer hoists app-specific code to `shared/`).
