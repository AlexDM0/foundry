# Lines from 4.F for files the cut of stage 4 gives another owner, or none

Paths are from the repository's root. 4.F changed each file below only where its change broke it.

1. `apps/forge/src/services/hephaestus/BoardDocumentAssembly.spec.ts` (4.I's `BoardDocumentAssembly.ts`): the board
   document's `pipelineRecord` gains `hookRules`, one key in the expected record. Proposed owner: 4.I.
2. `apps/gaia/page/board/testing/PipelineFixture.ts` and `BoardStateFixture.ts`: the page's definition takes
   `hookPoints` and the record `hookRules`. Proposed owner: 4.G (`lines/4-F-to-4-G.md` item 7).
3. `apps/gaia/src/features/page-server/PageServer.spec.ts`: Gaia's version 4.10 in the `/api/versions` claim. Proposed
   owner: the owner of Gaia's versions, 4.F then 4.I, as `lines/1-G-unowned.md` item 1 proposes for the routes.
4. `apps/gaia/src/testing/RecordedAnswers.ts` and `apps/gaia/src/lib/forge-client/ForgeClient.spec.ts`: two situations
   of the pipeline draft recording and their proven call shapes. Proposed owner: the owner of Gaia's forge recordings,
   4.F then 4.I (`lines/1-G-unowned.md` item 3).
5. `apps/gaia/docs/forge-requirements.md`: V21, met in forge 6.2. Proposed owner: as item 3.
