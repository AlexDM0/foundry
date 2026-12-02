# Lines from 1.E to 1.D

Paths are from `apps/forge/`. 1.D is merged, so these are what 1.E changed in 1.D's files, each because removing
`Board.pipeline()`, `BoardContents.pipelineReading` or `StoreReadFace.readPipeline()` broke it, for the next owner to
take as read.

| File | What changed |
| --- | --- |
| `cli/gates/GatePipelineVerbs.ts` | The verbs print the applied version and the board settings in the setup draft's shape, as before; `gate list` reads `readAppliedPipeline()` and names the file its verdict judged; the phase hashes are `AppliedPipelineUtil`'s |
| `src/domain/tracker-model/@types/BoardChanges.ts` | `PipelineChanged` carries `appliedPipeline` in place of today's `pipeline` |
| `src/domain/tracker-model/@types/PipelineRecordReadings.ts` | `AppliedPipelineReading` added (`lines/1-C-unowned.md`, item 4) |
| `src/domain/tracker-model/PipelineDraftMoves.ts` | One line removed: an applied version no longer refreshes a `records.pipeline`; `versions()` reads `BoardRecords.pipelineVersionsSoFar()`, and `versionOfTicket` moved to `BoardRecords.pipelineVersionOfTicket`, which `Board.pipelineVersionOfTicket` and the Ticket phase's readers share |
| `src/domain/tracker-model/PipelineSetupRecord.ts`, `PipelineSetups.ts` | The stored pipeline the setup starts from and compares with is `PipelineFromDefinitionUtil.setupShapeOf(records.appliedPipeline())`; its billing and agent are the board settings' |
| `src/services/control/AgentTools.ts` | `ToolNamingSteps` is its own interface (the setup's draft still fits it); `toolNamingStepsOf` and `appliedToolNamingStepsOf` make it of the applied pipeline |
| `src/services/control/GateProfileControls.ts` | A profile's prepare steps come from `GateToProfile.prepare` |
| `src/services/control/JobControls.ts`, `PipelineSetupControls.ts` | The stored billing and agent from the applied pipeline; the intake's close hands the Board the readiness check of each route, and the Board reads each draft's route from the draft's own version |
| `cli/FrozenInstalledSurface.json` | `pipelineVersion` under 53: the installed `Reference.md` names it and `status --json` shows it, and `InstalledSurface.status.spec.ts` was red at S1-F without it |

Still on today's `Pipeline`, by the exception of `lines/1-F-unowned.md` item 5: the setup's draft and its Apply
(`TrackerChanges.applyPipeline` now writes the next version and the board settings itself, with the rules of the hold's
old mapping), `PipelineChangeUtil`, `PipelineDraftEditUtil` and `TicketWritingUtil`'s members that read it. When the
draft leaves the setup record (`lines/1-D-unowned.md`, item 10), `Pipeline`, its part types but `PipelineGate` and
`PipelineStep` (a gate run's own shape), `PipelineFromDefinitionUtil.pipelineOf` and `setupShapeOf`, and
`PipelineDefinitionOfPipelineUtil` can go.
