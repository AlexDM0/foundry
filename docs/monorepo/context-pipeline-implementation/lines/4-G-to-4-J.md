# Lines from 4.G to 4.J

Paths are from `apps/gaia/`.

1. **A hook's row.** `page/board/views/pipeline/view/ViewModeModel.ts` gives each phase its `entries` (step rows and
   hook points in run order) and its `hookPointAfter`; a hook point is a `ViewHookPoint` with its `ViewHookRow`s, each
   carrying the hook and its Details. `page/board/views/pipeline/PipelinePhases.tsx` draws them, with `rowPartsOf` and
   `hookPointPartsOf` for what a caller adds; a ticket's hook point and hook runs can reuse `PipelineRow` and the
   failure box classes `board-pipeline-failure-box`, `-words` and `-title` in `page/styles/board/pipeline.css`.
2. **The hook points in words.** `page/board/views/pipeline/hooks/HookPointModel.ts`: `hookPointNameOf` ("after
   Approve the code", "after the ticket step" on Single ticket), `hookPointIsDormant`, `hookOf` and
   `hookPointOfHook`, for TK8's "Staging smoke could not run after Approve the code" and the like.
3. **The fixture's hooks.** `page/board/testing/ExampleHooksFixture.ts`: version 3's five hooks, `hook-1` Test criteria
   to `hook-5` Post to #storefront, with `STAGING_SMOKE_HOOK` (after Approve the code, halts for you) the hook of TK8.
   `PipelineFixture.ts` places them in version 3 and, without Changelog note, in version 2.
4. **The painted screens.** `page/testing/ArtboardScreens.tsx` adds the hook screens to `PIPELINE_EDIT_SCREENS`; the
   painted state of a screen takes `hookDialog`, `hookMove`, `refusedMove`, `updateRefusal` and
   `openDormantHookPoints` (`page/board/views/pipeline/PipelineRecordReading.ts`). `page/Screens.visual.spec.ts`
   claims each mark, as 4.J's TK8 will need.
5. **A refusal's place.** `useControlCommandSequence` takes `onRefusedHere(refusal, draftRefusalPlace)`
   (`page/board/shared/commands/ControlCommandSender.ts`), for a control that draws a refusal at its row.
