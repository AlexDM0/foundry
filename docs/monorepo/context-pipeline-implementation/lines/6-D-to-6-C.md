# Lines from 6.D to 6.C

Paths are from `apps/forge/`.

1. **`Board.ts`.** 6.D changed no line of it: the update's wait and the left dialogs pass through
   `Board.editPipelineDraft` with a request that carries the move in place of edits (`PipelineDraftEditRequest.updateWait`,
   `.leftDialogMove`), and the update's version through `Board.updatePipeline` with `DraftApplication.boardDocuments`
   (`run-readings.md`, "6.D"). Proposed when 6.C takes the file: named methods (`askPipelineUpdate`, `holdPipelineUpdate`,
   `refusePipelineUpdate`, `leaveDraftDialog`, `dropDraftDialog`) delegating to `PipelineDraftMoves`, and the two
   request fields removed. `ConstitutionCommitAirlock.claimUpdateCommitSlot` launches the update's job through the
   Board's `launchJob`, `moveJob` and `setJobSlot`, as `AirlockClaims.claimConstitutionCommitSlot` does for Apply, whose
   claim refuses a board with no Apply waiting; a `Board.claimConstitutionCommitSlot` that takes either request would
   join them.
2. **The git recording.** The author of a board document's last commit, for who applied a commit no version made
   (`BoardDocumentVersions.applierOf`'s `by: 'commit'`), needs a call shape the recording does not hold, such as
   `log -1 --format=%an%x00%ae <commit> --`. Record it and read it beside `versionsOf`.
3. **`Playbook.ts`.** No change of 6.D.
