# Lines from 1.C for files no package of stage 1 names

Paths are from `apps/forge/`. 1.C changed none of them.

1. `src/services/tracker/BoardOfContents.ts`: hand the Board the pipeline record as read,
   `pipelineRecords: contents.pipelineRecords`, beside `pipeline`. It needs `BoardInput.pipelineRecords` first.
   Proposed owner: 1.D, which adds that field to `BoardInput` in `Board.ts` and reads the records in its moves.
2. `src/services/tracker/LocalRecordAllocation.ts` and `src/services/tracker/@types/BoardRecords.ts`'s
   `RecordReference`: `locationOf({ record: 'pipeline' })` is still `pipeline.json`. A refusal over an older or damaged
   version file names that path, not the file judged. Either the refusals take the reading's `location` (lines to 1.D),
   or `RecordReference` gains `pipeline-draft` and `board-settings`. Proposed owner: 1.D, with the refusals.
3. `src/services/tracker/TrackerPipeline.ts` is 1.C's, but 1.D needs one line in it (`lines/1-C-to-1-D.md`). Proposed:
   it passes to 1.D at S1-C and to 1.E at S1-D, as `Board.ts` does.
