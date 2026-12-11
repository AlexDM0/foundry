# Review findings of L-D

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-D-D1 | minor | Item 12 removed `pipelineAgentDefaults`, the one caller of `LaunchSettings.defaultAgentPairOf`, which stayed exported with no reader and no spec (conventions sections 5 and 16) | fixed | the function and its `AgentPair` import removed |
| L-D-D2 | minor | Item 12 removed the draft change shape, the one reader of Gaia's `draftEditKind` value list (`DRAFT_EDIT_KIND` in `PipelineRecordMapUtil.ts`) and of `BoardPipelineDraftEditKind` in `src/shared/@types/board/BoardPipelineRecord.ts`; both stayed with no reader | fixed | both removed; the edits' own mapping still checks each kind |
| L-D-D3 | minor | Item 3's `RecordedCommitMakerDocument` documents a person's `approval` as the approval of the code's step key, but at a hook done by User the record's row is the hook's id (`Board.startPersonRunsAtSignOffHooks`), so the contract and `hephaestus-api.md` misstate what the key holds | fixed | the docblock and the API row say the key holds the hook's id there; the key keeps its name, since renaming it would need the board recording retaken |
| L-D-D4 | minor | With forge 7.10 serving no draft's `changes`, `apps/gaia/docs/contracts.md` still said Gaia reads the draft "with its changes" (the `gaiaPipelineRecord` row and the pipeline record's bullet) | fixed | both say the count of its changes |
