# Lines from 4.A to 4.D

Paths are from `apps/forge/`. 4.A took `lines/3-B-to-4-A.md` and `lines/1-B-to-spine.md`.

## The hook and its reader

1. **The hook's type** is in `src/domain/tracker-model/@types/Pipeline.ts`: `Hook = AgentHook | ScriptHook`, keyed by
   `workDoneBy` (`'agent'`, `'script'`). Both carry `hookId` (`hook-<n>`, issued from `IssuedIdentifiers.hooks`, never
   given again), `name`, `codeAccess`, `delivers`, `network` and `whenItSaysNo`
   (`never-blocks` | `returns-the-work` with `atMostTimes` | `halts-for-you`). An agent hook adds `model`, `effort`,
   `context` and `boundTurns`, and its `codeAccess` may be `worktree` ("May change the code"); a script hook adds
   `command`, `reads`, `boundMinutes` and `secrets` (names of machine variables), and its `codeAccess` is `none` or
   `snapshot`. `context` and `reads` hold `ContextEntry`: `delivered-file` (the exact text of an earlier Delivers entry)
   or `constitution`. `PipelineDefinition.hookPoints` holds each hook point's list in run order.
2. **The reader of a version's hooks** is `HookPointStateUtil.hooksAtHookPointOf(version, hookPoint)`: the version's
   hook ids in their order, none for a `null` version or a hook point dormant in it. It reads the version it is given;
   which version that is stays the caller's (`HookPointMoves`, [176]). A hook with its fields is found with
   `PipelineDefinitionUtil.placedHookOf(definition, hookId)` (`{ hook, hookPoint, index, field }`), and every hook in run
   order of its hook points with `placedHooksOf`.
3. **A hook's instructions** are `forge/agents/<hookId>.md` on the main line, named by
   `hookInstructionsPathOf` in `src/services/control/PipelineDraftControls.ts`, its only consumer today. 4.C's launch
   reads the same path: hoist it to `src/shared/constants/BoardDocuments.ts` when the second consumer arrives.
4. **Defaults** are in `constants/PipelineDefaults.ts`: `NEW_AGENT_HOOK_PAIR` (Sonnet, Medium),
   `NEW_AGENT_HOOK_BOUND_TURNS` (20), `NEW_SCRIPT_HOOK_BOUND_MINUTES` (1), `DEFAULT_HOOK_RETURN_COUNT` (2);
   `PipelineDefinitionUtil.newHookFieldsOf(workDoneBy, name)` builds a new hook's fields from them.

## For the files 4.D owns

5. **The gate verbs and [178].** `SettingControls.ts` applies a `gate` verb's draft as the next version with
   `definitionProblemOf`. 4.A made `PipelineDraftMoves.applyGateVerb` also run `HookRulesUtil.updateProblemOf`, but the
   check of an agent hook's instructions on the main line needs the control context, which only
   `PipelineDraftControls.updatePipeline` runs. A `gate` verb over a draft that holds an agent hook with no instructions
   applies it. Proposed: run `PipelineDraftControls`' instructions check in the gate verbs' controls too.
6. **`docs/cli.md`**, the `pipeline edit` row: add the kinds `add-hook` (`{ hookPoint, hook }`, appended under the next
   `hook-<n>`), `save-hook` (`{ hookId, hook }`, the whole hook, its kind of work may change), `move-hook`
   (`{ hookId, toHookPoint }`, placed last there, a dormant hook point too) and `remove-hook` (`{ hookId }`, its
   instructions left under `forge/agents/`); "a hook is named by its id (`hook-<n>`)". In "The pipeline's versions": "A
   version holds each hook point's hooks, a dormant hook point's too; an agent hook's instructions are
   `forge/agents/<hookId>.md` on the main line, no part of a version, and stay when the hook is removed." In the
   `pipeline update` row: "refused `pipeline-draft-refused` for an agent hook whose instructions are not on the main
   line (`has-no-instructions`, or `instructions-unreadable` when the main line cannot be read)."
7. **`docs/reference/refusals.md`**, under `pipeline-draft-refused`: its problems of a hook, each at the hook's field
   (`definition.hookPoints.<hook point>[<n>]`): `secret-to-an-agent-hook`, `secret-beside-code`, `not-a-variable-name`,
   `blocks-after-the-merge`, `returns-the-work-after-the-ticket` [167], `changes-code-at-this-hook-point` [116], [163],
   `reads-the-code-before-it-exists`, `reads-what-nothing-earlier-delivers` [23], [174],
   `returns-what-its-phase-cannot-change` [23], [163] D15, `moved-after-its-sign-off` [57], `names-no-hook` (an edit of
   a hook id the draft does not hold, at `hookId`), `has-no-instructions` and `instructions-unreadable` [178]. The last
   five are refused by "Update pipeline" or a move only; the rest also by a dialog's check.
8. **`.claude/rules/forge.md`**, the stored files: the pipeline definition's format is 8, raised for `hookPoints`; a
   version or a draft of format 7 is older and set up again.

## From 4.A's review

9. **The interleavings specs read their lists from a version.** The cut's 4.A "Done when" asks that the stage 3
   interleavings specs pass with a list read from a version. `HookPointMoves.interleavings.spec.ts` builds its board
   through `src/domain/tracker-model/testing/HookPointWorld.ts` (4.D's), whose `hookPointHooks.hooksAtHookPointOf`
   answers the spec's `lists` and ignores the version; its pipeline is the old `Pipeline`, so no version holds a hook.
   4.A proved the reader on a version in `HookPointMoves.versionLists.spec.ts` only. Proposed: `hookPointWorldOf`
   builds an applied version whose `definition.hookPoints` hold a hook for each id of `lists` (its fields from
   `PipelineDefinitionUtil.newHookFieldsOf`, `identifiersIssued.hooks` above the highest id), files the world's
   tickets under it, and passes `RECORDED_HOOK_POINT_HOOKS.hooksAtHookPointOf` with only `hooksPassedOf` its own; the
   interleavings specs then pass unchanged.
