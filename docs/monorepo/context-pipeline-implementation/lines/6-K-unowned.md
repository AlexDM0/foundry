# Lines from 6.K for files no row of the cut gives it

Paths are from `apps/forge/` unless they start at `apps/gaia/`. Each was taken to keep every commit green, as 1.F and 6.L did; the
proposed owner reads it.

1. **The route table** (taken): `src/services/hephaestus/HephaestusServer.ts` and `HephaestusServer.spec.ts`: the three board document
   paths and their `PipelineRecordRequest` kinds. Proposed owner: the contract's next owner, 6.N.
2. **Gaia's relay** (taken): `apps/gaia/src/lib/forge-client/ForgeClient.ts` (three endpoints and calls),
   `src/adapters/forge-api/PipelineRecordIngestion.ts` (three readings and the bare 404), `src/features/page-server/PageServer.ts` and
   `routes/PipelineRecordRoutes.ts` with its spec (three routes), `src/features/page-server/@types/BoardRelayLogEntry.ts` (three parts),
   `src/shared/constants/GaiaSystemVersions.ts` and `GaiaCompatibilityRegistry.ts` (Gaia 4.18 and three entries). Proposed owner: 6.N,
   with Gaia's server.
3. **A board document's change names no kind and no row** (`lines/6-D-to-6-K.md` item 6, not done): the contract's edit kinds now hold
   `write-board-document`, `copy-instructions` and `return-instructions-to-default`, and `RowReferenceDocument` still names no board
   document. Recording them in a change is `PipelineDraftMoves.editedDraftOf` and `DRAFT_EDIT_KINDS` with the stored draft's format
   (6.C's files in this stage), then a row of a board document in the contract. Proposed owner: 8.D, with the contract of stage 8.
   Done since by 8.A, whose change records `write-board-document`, and 8.D, whose `DraftChangeRowDocument` names a board document.
4. **The author and time of a commit no version made**: `BoardDocumentsReading.ts` serves `{ by: 'commit', commit }` alone; reading
   the author needs a git call the git recording lacks (`lines/6-D-to-6-C.md`). Proposed owner: 6.C, with the git recording; the
   contract's next owner then adds the keys. Done since by 9.I (`CommitAuthorship.ts`): the applier names the author and time.
5. **A worded 404 for a board document's commit of no version**: forge answers `{ refusal: 'not-found' }`, which Gaia reads as its own
   `not-found`. A reason of its own (`unknown-board-document-version`) is `BoardRefusal.ts` and its wording, 6.C's files. Proposed
   owner: 6.C. Done since by 9.E: forge answers `unknown-board-document-version`.
6. **The pipeline agent beside a board document** ([112], [163] D11c): forge starts a `pipeline-agent` job only for a setup record
   (`src/services/control/PipelineSetupControls.ts`, `startedAgentOf`, through `Board.startPipelineAgent`), so no command starts the
   agent beside the constitution or a copy in edit mode, or sends it a message there, and the contract serves none. Its saves through
   `pipeline write` are served (`by: 'pipeline-agent'`). Needed: a control that launches it beside one board document of the draft,
   with that document's text as labelled data, and its command kind in the contract. Proposed owner: 6.C (the command and control
   files and `Board.ts` in this stage), then the contract's next owner, 6.N, with a line to 6.J. Done since by 8.A
   (`PipelineDocumentAgentControls.ts`).
7. **A forge spec of an Update that waits, at the route**: `CommandRoute.outcomeOf` answers the draft for a `pipeline-update` whose
   board documents differ from the main line; only Gaia's recording `hephaestus-fetch-board-documents` holds it, since a
   `write-board-document` at `HephaestusRoutes.pipelineRecord.spec.ts` asks git `symbolic-ref` and `show` of the main line, which the
   git recording does not answer. Proposed owner: 6.C, with the git recording, then a case in that spec. Still open after 6.C: proposed
   owner 9.C, which retakes the recordings.
