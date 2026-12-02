# Lines from 1.E for files no package of stage 1 names

Paths are from `apps/forge/`. 1.E changed each file below, since removing the old reading broke it; each names the owner
1.E proposes. The workflow gives them their owner in the cut's section 5.

1. `cli/AgentCommandContext.ts`, `cli/merges/MergesCommand.ts`, `cli/tracks/TrackReadingSubcommands.ts`,
   `cli/tracking/status/StatusCommand.ts`: read the store's `pipelineRecords` or `readAppliedPipeline()` where they read
   `pipelineReading` or `readPipeline()`. Proposed: 1.E, as readers of the pipeline.
2. `src/services/control/SettingControls.ts`: a refusal of an unreadable pipeline names the location its reading carries.
   Proposed: 1.E, with `BoardTransaction.unreadablePipeline`.
3. `src/services/hephaestus/PassObservation.ts`: observes the build jobs on `readAppliedPipeline()`. Proposed: 1.E.
4. `src/domain/tracker-model/@types/GateProfile.ts` (1.C's, `lines/1-C-unowned.md` item 6): `GateToProfile` holds the
   profile's prepare steps and gate, no longer a whole `Pipeline`. Proposed: whoever takes the gate profiles' re-key.
5. `src/testing/BoundarySpecs.ts`: the twin of the end to end spec listed under `talos/Talos.ts`. Proposed: 1.E, with
   the spec; the boundary list has no owner of its own.
6. `src/domain/tracker-model/testing/LifecycleWorld.ts`: its board gets `pipelineRecords`. Proposed: 1.E, with
   `Playbook.ts`.
