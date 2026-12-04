# Lines from 3.B to 4.A

Paths are from `apps/forge/`. Where 3.B built otherwise than 3A section 8 says:

1. The list reader is `HookPointStateUtil.hooksAtHookPointOf(version, hookPoint)`, a version record or `null`, answering
   `[]`; `RECORDED_HOOK_POINT_HOOKS` in `src/domain/tracker-model/HookPointMoves.ts` names it, and the Board reads it
   unless `BoardInput.hookPointHooks` gives a spec's list. 4.A makes it read the version's hooks; a dormant hook point
   and a `null` version are read as no list before it is asked.
2. `HookPointName` lives in `src/domain/tracker-model/@types/HookPoint.ts`, which `@types/Pipeline.ts` imports, so a
   hook's own types in `Pipeline.ts` keep that import.
