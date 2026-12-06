# Lines from 4.A for files the cut of stage 4 gives another owner, or none

Paths are from `apps/forge/`. 4.A changed each file its change broke, only where it broke.

1. `src/adapters/board-document/utils/PipelineRecordMappingUtil.ts` with its spec and
   `src/adapters/board-commands/utils/BoardCommandReadingUtil.ts` (4.F's): the narrowing of the hook edits and rows,
   which the contract does not serve yet (`lines/4-A-to-4-F.md` item 2). Proposed owner: 4.F.
2. `src/domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts`: the old pipeline's definition copies its base's
   `hookPoints`, as the old record has none. Proposed owner: none; it goes with the old record.
3. `src/shared/@types/ControlContext.ts` and `cli/CommandControlContext.ts`: the optional `mainBoardDocumentOf`, the main
   line's reading of a board document for [178] through `InstructionFiles.mainConstitutionOf`, which reads any path. A
   context without it (`EchoedControlContext.ts`, the Hatch's) reads no instructions, so "Update pipeline" refuses an
   agent hook there as `instructions-unreadable`. The header of `cli/CommandControlContext.ts` still names only
   main's `forge/constitution.md`; add the board document an agent hook's instructions are read from. Proposed owner: 4.D,
   the command files' owner.
4. `cli/hephaestus/routes/HephaestusRoutes.pipelineRecord.spec.ts` (4.F's) and `src/services/tracker/TrackerPipeline.spec.ts`:
   a stored version's `formatVersion` 7 written as 8. Proposed owner: 4.F for the first, none for the second.
5. `src/domain/tracker-model/utils/DeliveringRowsUtil.ts` is not changed: a hook's Delivers are judged in
   `HookRulesUtil.ts` against every row, and the steps' check stays as it was. Whoever next takes the steps' check may
   join the two. Proposed owner: none in stage 4.
6. `src/services/control/SettingControls.ts` (with `TrackerChanges.applyGateVerb`): a `gate` verb applies the whole open
   draft as the next version, and `PipelineDraftMoves.applyGateVerb` holds its hooks to `HookRulesUtil.updateProblemOf`,
   but not to [178]: an agent hook whose instructions are not on the main line goes in through `forge gate add` and the
   other verbs. The verbs' `problemOf` there gets no `ControlContext`. Make the `gate` verbs' appliers take the context
   and join the instructions' check of `PipelineDraftControls.ts` (`instructionsProblemOf`, which 4.D exports) to their
   `problemOf`, with a spec of a verb refused over a draft that holds such a hook. Proposed owner: 4.D.
