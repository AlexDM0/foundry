# Lines from 1.F to 1.E

Paths are from `apps/forge/`.

1. No spec of 1.F waits on a file of 1.E's: the route, mapper and assembly specs pass on 1.F's branch.
2. Readers of today's `Pipeline` that 1.F leaves in its own files, since they serve documents the old Pipeline tab still
   reads (removed with it in 9.A) or the setup record, whose draft is still today's `Pipeline` (1.D's open item,
   `lines/1-D-unowned.md` item 10): `src/adapters/board-document/utils/BoardPipelineMappingUtil.ts` (`pipeline`,
   `pipelineSetup`, `pipelineFlow`), `src/services/render/PipelineFactsAssembly.ts` and `PipelineFlowGraph.ts`,
   `src/domain/tracker-model/@types/PipelineFacts.ts` (`AppliedPipelineFacts.pipeline`), the setup kinds of
   `src/adapters/board-commands/utils/BoardCommandMappingUtil.ts`, `src/adapters/board-document/utils/BoardAgentMappingUtil.ts`
   and `BoardReadingMappingUtil.ts` (the board settings' and limits' types that live in `Pipeline.ts`), and the fixture
   `src/services/hephaestus/testing/BoardStateFixture.ts`. When 1.E removes the old record before the setup's draft and
   the old tab are gone, these keep compiling only if the types they name stay: move `PipelineBilling`,
   `PipelineAgent`, `PipelineTool` and the role and instruction types out of the old record rather than delete them, or
   hand 1.F's successor (9.A) the removal of the old documents. The new documents (`PipelineRecordMappingUtil.ts`, the
   three endpoints, the board document's `pipelineRecord`, the command results) read only the new record.
3. `pipeline.application` in the board state is filled from `pipelineRecords.versionsReading` (the applied version's
   number and time), no longer counted from the log's `pipeline-applied` records.
