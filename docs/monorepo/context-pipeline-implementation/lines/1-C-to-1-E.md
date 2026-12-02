# Lines from 1.C to 1.E

1.C reads the pipeline from its version files and refuses `pipeline.json` as older; today's `Pipeline` is still what
every reader gets, made by the bridge (`PipelineFromDefinitionUtil.appliedPipelineOf`) from the applied version and the
board settings. Paths are from `apps/forge/`.

## The files that pass to 1.E at S1-C

Each keeps the old record; 1.E removes it there when the last reader has moved.

| File | What keeps the old record |
| --- | --- |
| `src/services/tracker/@types/BoardRecords.ts` | `BoardContents.pipelineReading` (today's `PipelineReading`), beside `pipelineRecords` |
| `src/services/tracker/TrackerReader.ts` | `storedPipelineReadingOf` and the filling of `pipelineReading` |
| `src/services/tracker/PipelineRecordStore.ts` | `bridgedPipelineReadingOf`, the one place the bridge reads the store |
| `src/services/store/BoardStore.ts`, `LocalFilesBoardStore.ts` | `readPipeline()` (the bridged reading) and `storedPipelineText()` |
| `src/domain/tracker-model/BoardRecords.ts` | `pipeline`, `pipelineChanged`, `mergeApprovalIsOn`, `ticketReviewIsOn`, `assistantIsOn` |
| `src/adapters/pipeline/utils/PipelineRecordsOfPipelineUtil.ts` with its spec | the mapping of a changed `Pipeline` into the record |
| `src/services/tracker/TrackerPipeline.ts` | `pipelineRecordWritesOfChangedPipeline`; through 1.D first (`lines/1-C-to-1-D.md`) |
| `src/testing/StoredPipelineRecords.ts` | `writeAppliedPipeline` and `pipelineVersionOf`, which take a `Pipeline` |

`BoardRecords.pipelineRecords` and `pipelineRecordWrites`, the readings and writes of the record, stay.

## The specs that are red at S1-C

Each writes or reads `pipeline.json` by hand, or drives a board that does. `src/testing/StoredPipelineRecords.ts` gives
`writeAppliedPipeline(workspace, pipeline)` for "write this `Pipeline` as the board's pipeline":

- `cli/hephaestus/HephaestusBuildJob.spec.ts` (17 cases) and `HephaestusBuildJob.frozenRoute.spec.ts` (2), through
  `cli/testing/BuildJobDrive.ts`, which edits `pipeline.json`.
- `cli/hephaestus/HephaestusDrivePass.apiBilling.spec.ts` (10): writes `billing` into `pipeline.json`; it belongs in
  `board-settings.json`.
- `cli/hephaestus/HephaestusDrivePass.spec.ts` (1): takes `assistant` out of `pipeline.json` by hand; it is in
  `board-settings.json`.
- `src/services/hephaestus/CrashMatrix.spec.ts` (5, "an Apply cut short"): cuts the hold after `pipeline.json`, which is
  now `pipeline-versions/1.json` and `board-settings.json`. A retried Apply compares the stored pipeline with the
  draft by `PipelineUtil.contentHashOf`; the bridge's pipeline carries `agents`, `approvals`, `ticketWriting` and
  `review` explicitly where the draft left them absent, so the hashes differ and the retry refuses `pipeline-moved`.
  This goes when 1.D applies the draft as a version and the check compares versions.
- `src/services/hephaestus/DrivePass.heldTargets.spec.ts` (1): the same hash in one hold: `requestApply` adds a gate and
  opens an update in the hold that stores the gate, so the record's base is today's raw `Pipeline` and the next read is
  the bridge's. Storing the pipeline first (`writeAppliedPipeline`, or a hold of its own) keeps the case as it means.

## The gate profiles' re-key

1.A section 8 has gate profile runs kept by `gateId` instead of the gate's name, and `fromDraft: boolean` instead of
`setupId`, a new format version of `gate-profiles.json`. 1.C left it (`run-readings.md`, 1.C): every reader finds the
gate by its name in today's `Pipeline`. 1.C proposes that `src/domain/tracker-model/@types/GateProfile.ts`,
`src/adapters/pipeline/GateProfilesFile.ts` and `FrozenGateProfilesProblems.json` pass to 1.E at S1-C, which re-keys
them when it moves `GateProfiles.ts` and the profiling runner to `GateId` (the profile command is 1.D's). The log's
`gate-profile-requested` and `-stopped` keep `gateName` and `setupId`.

## Readings 1.E can use

- `readPipelineVersion(number)` reads any version by its number, so a ticket's `pipelineVersion` finds its own.
- Every version is read at each read, so a damaged earlier version makes the whole pipeline malformed.
