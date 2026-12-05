# Lines from 6.B for files no package of the stage names

Paths are from `apps/forge/`.

1. **`src/services/tracker/TrackerPipeline.spec.ts`** wrote a malformed version and read an applied one at the
   definition's format 9, which is older from 6.B on; 6.B raised both literals to 10 and changed nothing else. Proposed
   owner: the next owner of the version files, 6.D.
2. **The record's neighbours 6.B took** (a reading, `run-readings.md`, "6.B"): `src/domain/tracker-model/utils/ApprovalRulesUtil.ts`
   with its spec (its `deliveryStillReadProblemOf` moved to the new `ReaderRulesUtil.ts`),
   `utils/PipelineDefinitionOfPipelineUtil.ts` (an agent step keeps every field today's pipeline does not say) and
   `src/testing/PipelineRecordsOfPipeline.ts` (the version's `boardDocumentsCommit`). `RunPositionsUtil.ts` is read and
   unchanged. Proposed owner after 6.B: 6.D, then 6.M, as section 3's first row.
3. **`src/testing/StoredPipelineRecords.ts`** (`writeNextPipelineVersion`, used by `cli/testing/BuildJobDrive.ts`)
   checked an edit by the throw `definitionAfterEdit` made; since that function returns the edit's refusal as `problem`,
   the helper wrote a version `pipeline update` refuses. The review of 6.B made it throw on `edited.problem` too, and
   changed nothing else. Proposed owner: 6.D, as item 2.
