# Lines from 1.F to 1.E

Paths are from `apps/forge/`.

1. No spec of 1.F waits on a file of 1.E's: the route, mapper and assembly specs pass on 1.F's branch.
2. No file of 1.F reads today's reading of `pipeline.json` any more: `BoardContents.pipelineReading`, `PipelineReading`
   and `PipelineFile.ts`'s reading are gone from `BoardState.ts`, `BoardStateReader.ts`, `PipelineFactsAssembly.ts` and
   the fixture. The stored pipeline's documents read `pipelineRecords` (the applied version and the board settings)
   and nothing else. What 1.F still maps in today's `Pipeline` shape is the setup record's draft and every view drawn
   in the draft's shape: the Pipeline view's flow, live or over a setup, and the old `pipeline` document, which is
   built from the applied version made into today's shape whether or not a setup is open. The flow draws the draft and
   the applied version in one shape to compare them, so it stays today's `Pipeline` while the setup's draft has not
   left the setup record (1.D's open item, `lines/1-D-unowned.md` item 10; put to the workflow in
   `lines/1-F-unowned.md`, item 5). These members, and no others:
   - `src/services/render/PipelineFactsAssembly.ts`: `storedPipelineOf` and `appliedPipelineOf` make the applied
     version into today's shape with `PipelineFromDefinitionUtil.pipelineOf`, on every publish, setup or not;
     `appliedPipelineOf` fills the old `pipeline` document's `pipeline` from it and hashes it with
     `PipelineUtil.contentHashOf`, the hash the setup's Apply compares (`PipelineSetupApplies.ts`, not 1.F's); the
     live flow draws it (below); the setup facts and `changeListOf` compare the setup's draft with it through
     `PipelineChangeUtil` and `PipelineUtil`.
   - `src/domain/tracker-model/@types/PipelineFacts.ts`: `AppliedPipelineFacts.pipeline: Pipeline`, and the setup facts.
   - `src/services/render/PipelineFlowGraph.ts`: the Pipeline view's flow. With no setup open (stage `live`) it draws
     the applied version made into today's shape, with its occupants and resolved instruction entries
     (`PipelineFactsAssembly.pipelineFlowOf`, `occupantsOf`, `resolvedEntriesOf`); over a setup it draws the draft,
     compared with the applied version in the same shape.
   - `src/adapters/board-document/utils/BoardPipelineMappingUtil.ts`: `pipelineDefinitionOf` and its helpers, which map
     the old `pipeline` document and the setup record's draft into the contract's old `PipelineDefinitionDocument`.
   - `src/adapters/board-commands/utils/BoardCommandMappingUtil.ts`: the setup record's commands (`PipelineStep`,
     `PipelineGate`, the role and instruction types).
   - `src/services/hephaestus/testing/BoardStateFixture.ts`: the setup's draft, made with `PipelineFromDefinitionUtil`.

   `PipelineAgent`, `PipelineTool` and `PipelineBilling` (`BoardAgentMappingUtil.ts`) are members of
   `BoardSettingsRecord`, so they belong to the new record and stay; `PipelineAgentRole` (`BoardReadingMappingUtil.ts`)
   names a job's role. So until the setup's draft moves, 1.E keeps `Pipeline`, its part types,
   `PipelineFromDefinitionUtil.pipelineOf` and, of `PipelineUtil`, `contentHashOf`, `resolvedInstructionsOf` (the
   setup facts' `rolesReadingOf` and the live flow's `resolvedEntriesOf`) and `minimalPipelineOf` (`changeListOf`).
   1.F also calls `PipelineChangeUtil.approvalIsOn` and `changesBetween` on today's `Pipeline` (`occupantsOf`, the
   setup facts, `changeListOf` and `PipelineFlowGraph.ts`); that file is 1.D's, which takes the same list in
   `lines/1-F-to-1-D.md`. 1.F calls no other member of the old record. The earlier request to move those types out of
   the old record is withdrawn.
3. `pipeline.application` in the board state is filled from `pipelineRecords.versionsReading` (the applied version's
   number and time), no longer counted from the log's `pipeline-applied` records; its `constitutionCommit` is the newest
   Apply's only when the applied version's `application` is `apply-pipeline`.
