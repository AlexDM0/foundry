# Stage 1: what is left for later stages

Stage 1 is merged on the run's branch (S1-J, `5741334c7`, then `3c12fb764`). `bun run verify` is green at the root
(19 of 19), and `cd apps/forge && bun run verify:integration` passed at S1-J (863 pass, 1 skip for the network-outage
session that is not recorded yet). The packages' own reports name what they left. Each item below gets an owner in the
next stage's cut, or in the stage the item names.

1. **The setup's draft is still in the setup record** (1.D's "Done when", review finding 1.D-R3-1, left open). Edit mode,
   the `gate` verbs and the Pipeline tab use the one draft `pipeline-draft.json`; the setup walk, the pipeline agent and
   Gaia's old setup still edit the draft inside `pipeline-setup.json`, through keys no definition holds (tools, the
   constitution's path, each role's instructions). The run's reading: this moves with the setup record in 8.A, which
   owns it, and with 6.D, which brings the board documents into the draft. Until then `pipeline-setup.json`'s format
   does not rise.
2. **The old record is not fully gone** (1.E, by `lines/1-F-unowned.md` item 5): `Pipeline`, its part types,
   `PipelineFromDefinitionUtil.pipelineOf` and `setupShapeOf`, `PipelineDefinitionOfPipelineUtil`, and
   `PipelineUtil.contentHashOf`, `resolvedInstructionsOf` and `minimalPipelineOf` stay for the setup record, Gaia's old
   documents (`pipeline`, `pipelineSetup`, `pipelineFlow`), `PipelineFlowGraph.ts` and `PipelineFactsAssembly.ts`.
   They go with item 1 and with 9.A.
3. **Gate profiles keyed by the gate's id** (`lines/1-C-unowned.md` item 6): not built; gates are still found by name in
   the profiles. Owner: 6.C, which owns gate steps.
4. **The channel of a command**: `cli/hephaestus/routes/CommandRoute.ts` does not set `commandChannel = 'api'`, so an
   update or rollback from Gaia records "applied from the command line". Apply's version records it too (8.C).
5. **A wording slip**: the `pipeline-draft-open` sentence in `OperationRefusalWordingUtil.ts` reads "a draft with 1
   change is, and a board has one draft" (`lines/1-G-unowned.md` item 5).
6. **"Help" in Gaia's top bar** (`page/shell/GaiaApp.tsx`) and an upward placement for the library's `Menu`
   (`lines/1-I-unowned.md` items 1 and 3): only "?" opens the help panel today.
7. **Today's flow editing** (`FlowScreen`, `editing/`, `apply/ApplyChangesDialog`, `dialogs/`, `views/pipeline/live/`)
   is still drawn for a setup record of mode `update` and a board with no record (`lines/1-J-to-9-A.md`,
   `lines/1-I-unowned.md` item 4). Owner: 9.A.
8. **The board's popovers and veil** in `controls.css`, `shell.css`, `progress.css` and `documents.css` still read
   `--surface`, `--shadow-popover` and `--overlay` (`lines/1-H-unowned.md`). Owner: 9.D.
9. **Specification points for 9.B**: `pipeline.md`'s Entities step, level rail and Mono screens (`lines/0-E-unowned.md`),
   its "Open, for the owner" point 6, the key caps of `.board-key-hint kbd` (`lines/1-I-unowned.md` item 2).
10. **Files changed without a named owner**: `lines/1-*-unowned.md` list them with proposed owners. The stage 2 cut
    confirms each owner in its section on owners.
11. **The constitution's reading** (1.E, `run-readings.md`): `CONSTITUTION.md` once an Apply stored its sources is a
    reading; 2.C (`forge/constitution.md`) and 6.A replace it.
12. **The integration twin of 1.E's end to end spec** stops at the reviewer's launch; delivery is held by the default
    spec only.
