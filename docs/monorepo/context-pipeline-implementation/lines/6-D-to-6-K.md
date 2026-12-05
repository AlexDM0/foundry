# Lines from 6.D to 6.K

Paths are from `apps/forge/`.

1. **The commands' kinds and payloads.** `pipeline-board-document-write` (`{ document, markdown }`, a `BoardDocument`
   of kind `constitution` or `hook-instructions`), `pipeline-dialog-leave` (`{ move: { kind: 'leave', dialog,
   unsavedEdit } }`, "Add a hook" sent with no `reservedHookId` the first time) and `pipeline-dialog-drop`
   (`{ move: { kind: 'drop', dialog } }`), the last two client-only (`cli/constants/JobVerbs.ts`). The edit kind
   `write-board-document` (`{ document, markdown }`) and `add-hook`'s optional `reservedHookId`:
   `BoardCommandReadingUtil.oneDraftEditsOf` reads edits with `DraftEditPayloadSchemas.draftEditReadingOf`, which refuses
   a write of a board document at its kind; switch it to `anyDraftEditReadingOf` once the contract carries the kind.
2. **"Update pipeline" may answer the draft.** `PipelineDraftControls.updatePipeline` returns a `PipelineDraftChanged`
   (the draft with `updateRequest` `waiting`) where the draft's board documents differ from the main line, else the
   version. `cli/hephaestus/routes/CommandRoute.resultOf` maps every `pipeline-update` result as a version, so a Gaia
   update of a draft a `pipeline write` changed fails its answer (the board is written). Map the waiting outcome as the
   draft, and serve `updateRequest` (`through`, `state`, `reason`, `blockingFiles`, `gitFailure`) for "while the update
   is on its way".
3. **The draft and the version.** Serve the draft's `boardDocumentChanges` and `leftDialogs`, and the version's
   `boardDocumentsCommit`.
4. **The versions and who applied.** `BoardDocumentVersions.versionsOf` lists a document's commits, newest first, and
   `BoardDocumentVersions.applierOf(commits, versions)` answers `{ by: 'version', versionNumber, appliedBy, appliedAt,
   commit }`, `{ by: 'commit', commit }` (no version made it; its author is the record left, read through a call the
   git recording lacks: `lines/6-D-to-6-C.md`) or `{ by: 'none' }`. No board document asks for a sign-off.
5. **A log kind of the update's wait.** None is logged: the job's `job-launched`, `merge-landed` and `job-ended` tell
   it. A kind such as `pipeline-update-held` needs the monitor's activity table (`MonitorSnapshotAssembly.ts`) beside the
   log's types.
6. **A document's change names no kind and no row.** The change a first save of a board document makes is stored with
   `editKinds: []` and `rows: []`, since the contract's `draftEditKind` vocabulary and `RowReference` hold neither
   `write-board-document` nor a board document (1.A section 3.6 and section 8 name both). Once the contract carries
   them, add `write-board-document` to `DRAFT_EDIT_KINDS`, record it in the change
   (`PipelineDraftMoves.editedDraftOf`, which skips it today) with a row of the document, and serve both, so "Discard N
   changes?" can say which document a change wrote.
