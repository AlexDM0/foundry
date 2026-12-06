# Lines from 8.A to 8.C

Paths are from `apps/forge/`. 8.C owns Apply's commit, `Board.ts`, `TrackerPipeline.ts`, `PipelineDraftMoves.ts` and the
testing files after 8.A.

1. **The setup's draft.** Apply reads the one draft of purpose `setup` (`PipelineDraftMoves.setupDraft()`,
   `Board.pipelineSetupDraft()`); stage 2 calls `TrackerChanges.applySetupDraft(draft, { billing, agent }, at)`, which
   writes the next version only where the definition differs from the applied one, writes the record's billing and agent
   into `board-settings.json` beside the settings already there, and drops the draft.
2. **The files Apply commits.** They are the setup draft's `boardDocumentChanges`, as "Update pipeline" commits an edit
   draft's. `ConstitutionCommitAirlock.ts` (`setupConstitutionToCommitOf`, minimal, taken to keep it green) still
   commits the constitution alone; the copies and hook instructions a setup draft may change are 8.C's.
3. **`constitution-sources.json`.** Its path is gone from `LocalStoreLayout.ts`, `constants/LocalStoreFiles.ts` and
   `architecture/StoreBoundary.spec.ts` (17 record paths), and nothing reads or writes it. Removing a stored one at
   Apply needs the path again, in 8.C's change.
4. **`pipeline-moved`.** Its detail is `{ setupId, appliedVersionNumber }`: refused only when a version was applied
   since the draft's `baseVersionNumber` and not by this draft's own Apply
   (`PipelineSetupApplies.versionAppliedMeanwhile`).
5. **Files of 8.C taken to keep each commit green**: `src/services/hephaestus/ConstitutionCommitAirlock.ts`
   (`stageTwoRefusalOf(hold, setupId)`), `src/services/hephaestus/testing/ConstitutionCommitAnswers.ts`
   (`requestConstitutionApply`: a setup, a gate, then a write of the constitution),
   `Airlocks.constitutionCommit.spec.ts`, `TrackerPipeline.ts` and its spec, `src/testing/BoardFixtures.ts`, a new
   `src/testing/SetupDraftFixtures.ts`, `cli/hephaestus/HephaestusPipelineSetup.spec.ts` (rewritten on the five steps)
   and `cli/hephaestus/routes/BoardStateReader.applyRefusal.spec.ts`.
6. **The relayed constitution write.** The pipeline agent's `draft-constitution` and `pipeline write` read main's
   document in the Hephaestus hold (`HatchInbox.RELAYED_COMMAND_CONTEXT.mainBoardDocumentOf`, `lines/8-A-unowned.md`
   item 1); the stage's end to end specs record that git read.
7. **A setup over a readable version** (review 8.A-D3). 1A section 2 says "Apply pipeline" is refused while a readable
   version is applied, so it never writes beside a readable history; 8.A's reading ("What the setup's draft is made
   on") instead makes the draft on the applied version and refuses Apply `pipeline-moved` only when another version is
   applied meanwhile. Apply is 8.C's: keep the reading and say so in 1A section 2's place in `cli.md`, or refuse the
   start or the Apply beside a readable version as 1A says.
8. **A `gate` verb during a setup messages no agent** (review 8.A-D4). It edits the setup's draft
   (`PipelineDraftMoves.applyGateVerb`) but `SettingControls.ts` sends the pipeline agent no `setup-draft-changed`, as
   `pipeline edit` does (`PipelineDraftControls.messagedToTheSetupAgentOf`). `PipelineDraftControls.ts` and
   `PipelineSetupControls.ts` import `SettingControls.ts`, which cannot import their helper back without a cycle, so the
   message wants a helper outside the three.
