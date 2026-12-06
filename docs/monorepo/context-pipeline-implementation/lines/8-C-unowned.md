# Lines from 8.C for files no row of the cut gives it

Paths are from `apps/forge/`. Items marked "taken" were changed by 8.C to keep every commit green or to build its
goal, with no stage 8 package owning the file after 8.A; the proposed owner reads them. The others are lines for a
file 8.C did not change.

1. **Apply's control** (taken): `src/services/control/PipelineSetupControls.ts` with its spec. Apply's stage 1 lives
   there (`applySetup`, `finishHalfAppliedSetup`); the cut's row gives the file to 8.A only. It now reads main's text
   of every board document the setup's draft changes and runs the checks of "Update pipeline". Proposed owner: 9.A.
2. **The Apply request's channel** (taken): `src/domain/tracker-model/@types/PipelineSetup.ts` (`ApplyRequest.through`,
   `ApplyMainReading.otherBoardDocuments`, `ApplyRequesting.through`, `ApplyFinishing.through`),
   `src/adapters/pipeline/PipelineSetupFile.ts` with its spec and `FrozenPipelineSetupProblems.json` (three stored rows
   gain `through`, their sentences unchanged; one row added for a channel outside the vocabulary),
   `PipelineSetups.spec.ts`, `PipelineSetups.agent.spec.ts`. The format stays 6 (`run-readings.md`, "8.C"). Proposed
   owner: 9.A.
3. **The update's checks and the channel in one place** (taken): `src/services/control/SettingControls.ts` (8.C's)
   now holds `draftUpdateProblemOf` and `commandChannelOf`, moved from `PipelineDraftControls.ts`, which
   `PipelineSetupControls.ts` cannot import without a cycle; `PipelineDraftControls.ts`, `PipelineAgentControls.ts`,
   `PipelineDocumentAgentControls.ts` import them from there. Proposed owner: 9.A.
4. **The setup agent's messages in one file** (taken): `src/services/control/SetupAgentMessages.ts` is new, with
   `messagedToTheSetupAgent`, `agentTakesAMessage` and `messagedToTheSetupAgentOf`, moved out of
   `PipelineSetupControls.ts` and `PipelineDraftControls.ts` so a `gate` verb in `SettingControls.ts` messages the
   setup's agent (`lines/8-A-to-8-C.md` item 8); `src/services/hephaestus/PipelineChecking.ts` imports from it.
   Proposed owner: 9.A.
5. **The Board methods of `stage-6-leftovers.md` item 14** (taken): `@types/PipelineDraftEdit.ts` loses `updateWait`
   and `leftDialogMove` (and `UpdateWaitMove`); `TicketArtifactMoves.flowPositionOf` is new for
   `Board.flowPositionOfTicket`, which `src/services/hephaestus/TicketArtifactsAssembly.ts` calls. Proposed owner: 9.A.
6. **The retired sources file's path** (taken): `src/services/tracker/LocalStoreLayout.ts` with its spec and
   `constants/LocalStoreFiles.ts` (`retiredConstitutionSourcesPath`, read by nothing), `@types/PipelineRecordReadings.ts`
   and `BoardRecords.ts` (`removesConstitutionSources`), as `lines/8-A-to-8-C.md` item 3 asked. Proposed owner: 9.A,
   which may drop the path once no board can hold the file.
7. **Two fixtures of 8.D's specs** (taken): `src/adapters/board-document/utils/BoardPipelineMappingUtil.spec.ts` and
   `src/services/render/PipelineFactsAssembly.spec.ts` give their stored Apply request a `through`; the mapping spec
   holds that the contract serves no channel. Proposed owner: 8.D's successor, 9.C.
8. **The Apply refusal a view reads judges the constitution alone**: `src/services/render/PipelineFactsAssembly.ts`
   (`applyRefusalOf`) passes main's constitution only, so a step's copy or a hook's instructions that main holds is
   refused `board-document-on-main` only once User presses Apply, not before. Passing `otherBoardDocuments` read as
   `PipelineSetupControls.otherBoardDocumentsOf` reads them would show it before the press. Proposed owner: 9.C.
9. **The stored reason of an Apply refused in the Airlock**: a listed document that changes on main between the
   request and the commit is stored `constitution-moved` (`ApplyRequestReason`, the contract's closed union), and the
   next Apply names the file (`board-document-on-main`). Adding `board-document-on-main` to the stored and served reasons
   is a change of the contract. Proposed owner: 9.C.
10. **The stage's twins under the Talos boundary** (taken): `src/testing/BoundarySpecs.ts` lists
    `HephaestusDrivePass.boardSetup.integration.spec.ts` and `.boardSetupResumed.integration.spec.ts` beside stage 6's
    twin, as `architecture/RealSystemSpecs.spec.ts` asks of every real-system spec. Proposed owner: 9.C, with the
    recordings it retakes.
11. **The relayed constitution write reads main** (`lines/8-A-unowned.md` item 1, proposed for 8.C): nothing changed;
    `HephaestusDrivePass.boardSetup.spec.ts` holds that the read is the recorded flow's
    `rev-parse --verify --quiet --end-of-options <main tip>:forge/constitution.md`.
12. **Two specs' calls of `requestApply`** (taken, review 8.C-D2): `src/services/control/ResumeControls.spec.ts` and
    `src/services/hephaestus/DrivePass.heldTargets.spec.ts` pass the request's `through` and a `problemOf`, as
    `Board.requestApply` now asks; nothing else changed. Proposed owner: 9.A.
