# Lines from 4.A to 4.F

Paths are from `apps/forge/`. The hook's type and its fields are in `lines/4-A-to-4-D.md` items 1 and 4.

1. **The record's hooks to map.** `PipelineDefinition.hookPoints` (every hook point, each list in run order, a dormant
   one's kept) in a version and in the draft. `PipelineRecordMappingUtil.definitionOf` leaves it out today, and its spec
   compares the definition without it; map it and drop the narrowing in the spec.
2. **The edits to relay**: `add-hook` `{ hookPoint, hook }`, `save-hook` `{ hookId, hook }`, `move-hook`
   `{ hookId, toHookPoint }`, `remove-hook` `{ hookId }`, `hook` being every field but `hookId`
   (`HookFields` in `@types/PipelineDraftEdit.ts`, read by `DraftEditPayloadSchemas.ts`). An agent hook's shape has no
   `secrets`, so a secret sent to one is malformed at `edits[<n>].hook.secrets`. Until the contract serves them,
   `BoardCommandReadingUtil.oneDraftEditsOf` refuses a hook edit as malformed (`editIsServed`) and
   `PipelineRecordMappingUtil.changeOf` leaves hook edit kinds and `{ kind: 'hook', hookId }` rows out of a change
   (`editKindIsServed`, `rowsOf`); 4.F takes both narrowings out.
3. **The problems at rows.** A refusal of a hook names its field as `definition.hookPoints.<hook point>[<n>]`, with
   `.secrets`, `.codeAccess`, `.whenItSaysNo`, `.boundTurns`, `.context[<n>]`, `.reads[<n>]` or `.delivers[<n>]` under
   it; `moved-after-its-sign-off`, `has-no-instructions` and `instructions-unreadable` name the hook itself, and
   `names-no-hook` names `hookId`. `PipelineDraftRefusalMappingUtil.problemPlaceOf` places none of them yet: a hook path
   is a row `{ kind: 'hook', hookId }` read against the edited draft, as a gate's index is. The codes are listed in
   `lines/4-A-to-4-D.md` item 7.
4. **What Gaia's dialog needs from forge**: a new hook's defaults (`PipelineDefinitionUtil.newHookFieldsOf`); "May
   change the code" only after the build and after the review (`HOOK_POINTS_WHERE_A_HOOK_MAY_CHANGE_THE_CODE`); no code
   before the build (`HOOK_POINTS_BEFORE_THE_CODE`); "Returns the work" not after the ticket and no block after the
   merge (`HookRulesUtil.placementProblemOf`). A drop line for a move can ask `pipeline-edit-check` with `move-hook`,
   which runs these and the sign-off check.
