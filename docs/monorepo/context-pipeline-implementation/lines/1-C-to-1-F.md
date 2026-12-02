# Lines from 1.C to 1.F

Paths are from `apps/forge/`.

## The calls that list the versions and read one

`StoreReadFace` in `src/services/store/BoardStore.ts`:

- `readPipelineVersions(): PipelineVersionsReading`: `absent` while no version is applied; `readable` with every
  version, lowest number first, the applied one last; `older` or `malformed` with the `location` of the file judged
  (and the `problem` of a malformed one). One unreadable file makes the whole list unreadable.
- `readPipelineVersion(versionNumber): PipelineVersionReading`: one version, `absent` where no file holds the number.
- `readPipelineDraft()` and `readBoardSettings()`: the draft and the board settings, each `absent`, `readable`,
  `older` or `malformed`.

The types are in `src/domain/tracker-model/@types/PipelineRecordReadings.ts`; `BoardContents.pipelineRecords` holds
the same three readings as one read of the board.

`storedPipelineText()` now answers an older board's `pipeline.json` while one is stored, else the applied version's
file.

## A spec that is red at S1-C

`cli/hephaestus/routes/BoardStateReader.applyRefusal.spec.ts` (1 case) writes `pipeline.json` by hand; the board then
reads as older. `src/testing/StoredPipelineRecords.ts` gives `writeAppliedPipeline(workspace, pipeline)`. If the file is
not 1.F's, this line goes to its owner.
