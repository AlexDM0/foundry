# Lines from 1.C for files no package of stage 1 names

Paths are from `apps/forge/`. 1.C changed none of items 1 and 2. Items 4 and 5 are files 1.C created, which no entry
names; item 6 is a change of the cut that only the workflow can make.

1. `src/services/tracker/BoardOfContents.ts`: hand the Board the pipeline record as read,
   `pipelineRecords: contents.pipelineRecords`, beside `pipeline`. It needs `BoardInput.pipelineRecords` first.
   Proposed owner: 1.D, which adds that field to `BoardInput` in `Board.ts` and reads the records in its moves.
2. `src/services/tracker/LocalRecordAllocation.ts` and `src/services/tracker/@types/BoardRecords.ts`'s
   `RecordReference`: `locationOf({ record: 'pipeline' })` is still `pipeline.json`. A refusal over an older or damaged
   version file names that path, not the file judged. Either the refusals take the reading's `location` (lines to 1.D),
   or `RecordReference` gains `pipeline-draft` and `board-settings`. Proposed owner: 1.D, with the refusals.
3. `src/services/tracker/TrackerPipeline.ts` is 1.C's, but 1.D needs one line in it (`lines/1-C-to-1-D.md`). Proposed:
   it passes to 1.D at S1-C and to 1.E at S1-D, as `Board.ts` does.
4. `src/domain/tracker-model/@types/PipelineRecordReadings.ts`: the readings of the record and `PipelineRecordWrites`.
   Created by 1.C. Proposed owner: 1.C at creation; 1.D at S1-C, since its moves fill `PipelineRecordWrites`; 1.E at
   S1-D with the files that pass to it.
5. `src/testing/StoredPipelineRecords.ts`: stores a version, a version's text or a `Pipeline` as version 1 for specs.
   Created by 1.C. Proposed owner: 1.C at creation; 1.E at S1-C, which removes `writeAppliedPipeline` and
   `pipelineVersionOf` with the old record (`lines/1-C-to-1-E.md`).
6. The gate profiles' re-key by `gateId` with `fromDraft` (1.C's Owns, Done when and Tests; 1.A section 8) is not met.
   It needs `src/domain/tracker-model/GateProfiles.ts`, which makes every run and no package of stage 1 owns, and a
   draft whose gates carry ids, which 1.D builds. Proposed: the workflow moves `GateProfile.ts`, `GateProfilesFile.ts`,
   `FrozenGateProfilesProblems.json` and `GateProfiles.ts` to 1.E (after S1-D) in cut sections 4 and 5, or gives 1.C
   `GateProfiles.ts` and runs the re-key after S1-D. Until then 1.C's entry is not met on this item.
