# Lines from 6.D for files the cut of stage 6 gives no owner

Paths are from `apps/forge/`.

1. **`src/services/hephaestus/HatchInbox.ts`**: its `RELAYED_COMMAND_CONTEXT` reads no board document of the main line
   (`mainBoardDocumentOf`), so a relayed `pipeline write` is refused `board-document-unread-on-the-main-line`
   (`lines/6-D-to-6-G.md` item 4). Proposed owner: 6.G, which admits the relayed write.
2. **`cli/pipeline/`** (`PipelineCommand.ts`, `PipelineEdit.ts`, `PipelineWrite.ts` added, `PipelineUpdate.ts`, `PipelineCommand.spec.ts`, `constants/PipelineUsage.ts`)
   and **`cli/HatchUnderJob.spec.ts`**: 6.D took them as the command files of the verbs it changed (the cut's row of
   command files names `CommandTable.ts`, `HelpText.ts`, `Main.ts` and `JobVerbs.ts`, not these). Proposed owner: as
   the command files, 6.M, then 6.C.
3. **`src/domain/tracker-model/@types/BoardChanges.ts`**: `PipelineVersionApplied` has no form for an update that
   waits, so the update control answers a `PipelineDraftChanged` instead. No change proposed.
