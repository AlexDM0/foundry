# Lines from 9.G to 9.E

Paths are from `apps/gaia/` unless they start at `apps/forge/` or `packages/`. 9.G took `lines/1-J-to-9-A.md`, `stage-1-leftovers.md`
item 7, `stage-6-leftovers.md` item 29, `stage-8-leftovers.md` items 13 to 15 (but `reportsNoPipeline`, 9.L's), `lines/1-I-unowned.md`
item 4, `lines/6-I-unowned.md` item 1, `lines/6-J-unowned.md` item 4, `lines/6-O-unowned.md` item 3 (a reading: `hookOf` stays),
`lines/8-E-unowned.md` item 5, `lines/8-F-to-8-I.md` item 6 and `lines/8-I-unowned.md` items 2, 3, 5 and 6. Readings are in
`run-readings.md`, "9.G".

1. **The documents no Gaia reader reads.** Gaia's server passes over `pipelineFlow`, `pipelineHistory` and the setup record's `draft`
   (`'passed-over'` in `src/adapters/forge-api/constants/BoardDocumentShapes.ts`), and maps none of them: Gaia's model
   (`src/shared/@types/board/BoardPipeline.ts`) and the page's board contract (`page/@types/board/BoardPipelineDocuments.ts`) hold no
   `applied`, `flow`, `history` or setup `draft`, and `VocabularyMapUtil.ts` no flow or history value list. Remove them from the contract
   (`ForgeBoardDocument.ts`, `BoardPipelineDocuments.ts`) and forge's mappers, and drop their three keys from `BOARD_DOCUMENT_SHAPE` and
   `SETUP_RECORD_SHAPE` with them.
2. **The old `pipeline` is read for two board settings only.** `PipelineMapUtil.storedBillingOf` reads `pipeline.pipeline.billing` into
   the model's and the page's `pipeline.storedBilling` (the forge settings' billing card, `ForgeBillingModel.ts`), and
   `BoardMapUtil.assistantIsOnIn` reads `pipeline.pipeline.assistant` into `assistantIsOn`. Both are the board settings forge stores
   beside the record (`TrackerChanges.applySetupDraft`), served nowhere else. Before `pipeline` leaves the contract, forge serves the
   board settings' billing and Assistant switch in a document of their own, or beside the agent, and Gaia's two reads move to it; the
   page's `storedBilling` then keeps its name and meaning.
3. **Page command kinds no page code sends since 9.G**: `pipeline-update-start` (`flow/PipelineFlowEditSender.ts` gone),
   `pipeline-agent-advise` (`PipelineAgentQuestionSender.ts` and `LivePipelineModel.ts` gone), `pipeline-draft-undo`,
   `pipeline-draft-discard`, `pipeline-check` (the old editing's), `pipeline-draft-edit` (the tool list's draft target and the flow's
   edits gone), `gate-profile-start` (the old gates area's and change list's benchmark; in the design only the pipeline agent benchmarks a
   gate) and `gate-profile-stop` (the old gate dialog's `ProfileBox.tsx`). The page's types and Gaia's ingestion of them
   (`page/@types/board/BoardCommandDocument.ts`, `src/adapters/page-api/BoardCommandIngestion.ts`) go with the contract's kinds; a kind
   the contract keeps for a later client stays out of Gaia, as Gaia supports one forge version.
4. **Facts the page maps but no page code reads now**: `pipeline.agentDefaults` (its one reader was the update mode's agent meter,
   `BillingStepModel.pipelineAgentMeterOf`, removed with `AgentMeter.tsx`) and `pipeline.gateCacheMarks` (read only by the old Gates
   steps). The cut keeps `agentDefaults`; drop either from the page's contract only if 9.D draws neither (`lines/9-G-to-9-D.md` item 4).
   `pipeline.choices` stays: edit mode's step dialog reads it (`edit/DraftEditing.tsx`).
5. **The `gaiaBoard` page contract version** (`src/shared/constants/PageContractVersions.ts`, 5 at C9) to raise once: the page's board
   document lost `pipeline.applied`, `pipeline.flow`, `pipeline.history` and the setup record's `draft`, and gained
   `pipeline.storedBilling`.
6. **`gaia.md`**: 9.G rewrote rule 12's sentence on the visual pass (the pipeline's and the setup's artboards in
   `page/testing/PipelineArtboards.tsx`, painted by `page/PipelineScreens.visual.spec.ts`); it adds no sentence.
