# Lines from 2.C to 2.G

Paths are from `apps/forge/` for forge and from `apps/gaia/` for Gaia. 2.C moved the constitution to
`forge/constitution.md` at the tracker's own folder (`BOARD_CONSTITUTION_PATH` and `BOARD_DOCUMENTS_FOLDER` in
`src/shared/constants/BoardDocuments.ts`; the folder is `PRODUCT_NAMES.PROGRAM`). Take these before 2.G's merge.

1. **`src/services/render/PipelineFactsAssembly.ts`.** The two comments that name `CONSTITUTION.md` (the
   `mainConstitution` member of the main line texts, and the Apply refusal judged against main's constitution) name
   `forge/constitution.md`. No code change is needed: `mainConstitution()` with no path reads the board's constitution
   through `MainLineReads`, whose default is now `BOARD_CONSTITUTION_PATH`. Its spec, `PipelineFactsAssembly.spec.ts`,
   uses `CONSTITUTION.md` as data in five places; it passes as it is, and reads better with `BOARD_CONSTITUTION_PATH`.
2. **`src/testing/BoardCommandSamples.ts`.** The sample `{ target: 'constitution', value: { path: 'CONSTITUTION.md' } }`
   names `BOARD_CONSTITUTION_PATH`. Gaia's `src/adapters/forge-api/utils/PipelineMapUtil.spec.ts` (line 42) relays the
   same sample and moves with it.
3. **`src/services/hephaestus/BoardState.spec.ts`**: 2.C changed its two recorded `rev-parse` steps of the main line's
   constitution (`<tip>:forge/constitution.md`), since the state read asks for the board's constitution now. Keep them
   when S2-C comes in.
4. **`src/services/hephaestus/TicketDocumentsAssembly.spec.ts`** names `CONSTITUTION.md` as the tracked constitution in
   six places; the numbers of a constitution's versions are counted on `forge/constitution.md` now
   (`InstructionFiles.trackedConstitutionPathOf`). It passes as it is; name `BOARD_CONSTITUTION_PATH` where it stands
   for the board's.
5. **Which constitution is tracked.** `Board.constitutionIsTracked()` is true while the main checkout holds the
   tracker's `forge/constitution.md` (the store reads it, `BoardContents.constitutionInCheckout`); no longer once an
   Apply stored its sources. `HephaestusRoutes.ts` and `BoardState.ts` call
   `InstructionFiles.trackedConstitutionPathOf(board)` as before and get `forge/constitution.md` or `null`.
6. **`docs/reference/hephaestus-api.md`**, "Cost of a state read" (line 491): "main's `CONSTITUTION.md`" is main's
   `forge/constitution.md`.
7. **Forge sentences a Gaia recording holds.** The refusal `pipeline-draft-open` now reads "a draft with 1 change, and"
   (no "is"); `constitution-moved` and `main-constitution-unreadable` begin "The constitution forge/constitution.md on
   the main line". `src/testing/recordings/darwin/hephaestus-fetch-pipeline-draft.json` holds the old
   `pipeline-draft-open` sentence; it is right again once 2.G retakes Gaia's recordings from a scratch forge at S2-C.
8. **A new Customs refusal** `board-document-changed` (check V20) ends a build, review or Airlock agent job `failed`
   with that cause. Gaia shows a job's cause as forge words it; no mapping names Customs reasons today.
9. **A board document's versions**, if the contract needs them in this stage:
   `BoardDocumentVersions.versionsOf(projectDirectory, mainLine, path)` in
   `src/services/hephaestus/BoardDocumentVersions.ts` answers the commits of the main line that changed the file,
   newest first, or `unreadable`. Nothing serves it yet; 6.D and 6.E are its planned readers.
