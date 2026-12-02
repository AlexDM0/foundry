# Lines from 1.F to 1.D

Paths are from `apps/forge/`.

1. 1.F calls two members of `src/domain/tracker-model/utils/PipelineChangeUtil.ts` on today's `Pipeline`, the setup's
   draft and the applied version made into that shape: `approvalIsOn` (`PipelineFactsAssembly.occupantsOf` for the live
   flow, and `PipelineFlowGraph.ts`) and `changesBetween` (the setup facts, `changeListOf` and `PipelineFlowGraph.ts`).
   Keep both, taking today's `Pipeline`, until the setup's draft leaves the setup record (`lines/1-D-unowned.md`, item
   10); the scoped exception is put to the workflow in `lines/1-F-unowned.md`, item 5. When that move lands, 1.F moves
   these callers to the definition and takes the change as lines.
