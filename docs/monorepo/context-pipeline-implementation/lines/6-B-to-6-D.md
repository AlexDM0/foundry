# Lines from 6.B to 6.D

Paths are from `apps/forge/`. The types are in `src/domain/tracker-model/@types/Pipeline.ts`.

1. **The shapes 6.D fills.** The draft (`PipelineDraftRecord`, format 2) holds `boardDocumentChanges:
   BoardDocumentChange[]` and `leftDialogs: LeftDialog[]`; the version (`PipelineVersionRecord`) holds
   `boardDocumentsCommit: string | null`. Forge writes both lists empty (`PipelineDraftMoves.openedDraft`) and the commit
   null at every update, rollback, `gate` verb and Apply (`PipelineDraftMoves.ts`, `TrackerChanges.applyPipeline`). A
   `BoardDocumentChange` is `{ document, change, mainBlobWhenStarted }`: `document` is `{ kind: 'constitution' }`,
   `{ kind: 'instructions-copy', agentStep }` (`CopyableAgentStep`, the six of `COPYABLE_AGENT_STEPS`) or
   `{ kind: 'hook-instructions', hookId }`; `change` is `{ kind: 'write', markdown }`, `{ kind: 'copy-from-default',
   markdown, copiedFromDefaultHash }` or `{ kind: 'remove' }`; `mainBlobWhenStarted` is a git object's name or null. A
   `LeftDialog` is `{ dialog, unsavedEdit }`: `dialog` is `{ kind: 'row', row }`, `{ kind: 'add-a-hook', hookPoint,
   reservedHookId }`, `{ kind: 'new-gate', placeInGateStep }` or `{ kind: 'add-a-prepare-step' }`; `unsavedEdit` is the
   edit as its primary would send it, an object whose `kind` is a kind of edit, checked only when it is sent (a reading,
   `run-readings.md`, "6.B"). The ingestion reads all of it (`PipelineDraftFileIngestion.ts`, `PipelineVersionFileIngestion.ts`,
   `PipelineRecordFileUtil.gitObjectNameOrNullOf`); the commit and the blob must be forty or sixty-four hex digits
   (`not-a-git-object-name`). Nothing reads or writes a non-empty list yet: "The draft differs" and "Update pipeline"
   ignore them, and no command keeps or drops a left dialog.
2. **The rule file**, `.claude/rules/forge.md`, is 6.D's next. Its sentence on the formats says forge stores the two lists
   empty and the commit null "until the board documents are edited in the draft": 6.D rewords it when it fills them.
3. **Files of 6.D's 6.B changed to compile.** `src/domain/tracker-model/TrackerChanges.ts` (`applyPipeline` writes
   `boardDocumentsCommit: null`) and `src/services/control/SettingControls.spec.ts` (its draft literal holds the two empty
   lists). Nothing else of them changed.
4. **`delivery-still-read` and the update's checks.** `PipelineDraftControls.updatePipeline` now also runs
   `ReaderRulesUtil.updateProblemOf` (a step's Context nothing earlier delivers), and so does a `gate` verb
   (`PipelineDraftMoves.applyGateVerb`). When 6.D moves `instructionsProblemOf` into `SettingControls.definitionProblemOf`,
   keep the order: the update's checks, the hooks', the approvals', the steps' Context, then the instructions.
