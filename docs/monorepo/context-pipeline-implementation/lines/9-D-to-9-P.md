# Lines from 9.D to 9.P

Paths are from `apps/gaia/` unless they start at `apps/forge/` or `docs/`.

1. **PV8 paints "Help" open.** `page/testing/ArtboardScreens.tsx`, `screenMarkupOf`: hand `GaiaShell` a `helpPanel` of
   `{ isOffered: true, isOpen: paintedPipelineScreen.helpIsOpen === true, ask: doNothing }`, so the painted PV8 says `aria-expanded="true"` on the bar's
   "Help" as its panel shows. Every pipeline and setup screen draws "Help" already, from its route.
2. **A board document's earlier versions with the author of a commit no version made** (9.M's
   `page/board/views/documents/BoardDocumentModel.ts`, `earlierItemsOf`): the applier `{ by: 'commit', authorName, committedAt }` is served
   since 9.E; read "`a71f` · committed outside a version by Alex Example, 2026-11-03 09:00" and change the deviation of
   `docs/design/pipeline.md` "An earlier version of a board document is listed by its version and the stamp it was applied at" so it no
   longer says the board serves no author or time.
3. **The page contract's unread facts** (`lines/9-G-to-9-D.md` item 4): no screen reads `pipeline.agentDefaults` or
   `pipeline.gateCacheMarks`, and the specification asks for neither (no cache mark is drawn; the Billing step reads no agent pair). Drop them
   from `page/@types/board/BoardPipelineDocuments.ts`, Gaia's model and `PipelineDocumentMapUtil.ts` with the fixtures
   (`PipelineFixture.ts`, `BoardStateFixture.ts`), or hand the contract part to 9.C, which owns the page contract's versions. The same
   holds for the draft's `changes` (`BoardPipelineDraftChangeDocument` with `BoardDraftChangeRowDocument`, in
   `page/@types/board/BoardPipelineRecordDocuments.ts`): since 9.D removed `ChangeListModel.ts`, no screen reads a change's rows, and the
   specification draws only their count (`changeCount`); forge's side of serving them is 9.A's (`stage-8-leftovers.md` item 16).
4. **Deviations 9.D listed** in `docs/design/pipeline.md`, "Deviations from the guidelines": the phases' 960 px column, Details as the
   library's fact grid, the fold's word "Details", "Forge settings" in "More for this pipeline", "Help" as a disclosure, a prepare step
   that could not run, a prepare step with no time before any run, and an Apply refused at once; and four words, not five, in the Gates
   panel's item. Keep them when 9.M's are added.
