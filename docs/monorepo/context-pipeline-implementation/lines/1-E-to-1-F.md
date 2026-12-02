# Lines from 1.E to 1.F

Paths are from `apps/forge/`. 1.F is merged, so these are what 1.E changed in 1.F's files, each because removing
`Board.pipeline()` or `BoardContents.pipelineReading` broke it.

| File | What changed |
| --- | --- |
| `cli/hephaestus/routes/CommandRoute.ts` | `gateVerbResultOf`: a `gate` verb's result answers `pipeline` in the setup draft's shape, as it always did, now that the Board returns `appliedPipeline` |
| `cli/hephaestus/routes/HephaestusRoutes.ts` | A ticket's documents read `board.pipelineOfTicket(ticketId)` (the review switches of the ticket's own version) and `InstructionFiles.trackedConstitutionPathOf(board)`, the constitution whose commits number a version |
| `cli/hephaestus/routes/PresenceReader.ts` | `readingBoardOf` takes the store's `pipelineRecords` |
| `src/services/hephaestus/BoardDocumentAssembly.ts` | The source's Board picks `pipelineOfTicket`, the route a draft's progress reads; `documentsSummaryOf` takes no pipeline (a version holds no reading rules) |

The members of `lines/1-F-to-1-E.md` item 2 are unchanged; `PipelineFromDefinitionUtil.appliedPipelineOf`, which none of
them called, is replaced by `setupShapeOf`.
