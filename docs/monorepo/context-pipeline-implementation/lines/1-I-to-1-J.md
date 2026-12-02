# Lines from 1.I to 1.J

Gaia's paths are from `apps/gaia/`. View mode is in `page/board/views/pipeline/view/`; its screen is `PipelineView.tsx`'s `view`
screen, picked by `PipelineViewModel.screenOf` whenever the record's applied version is not `absent` and no setup record is open.

1. **"Edit pipeline" and "Continue editing"** (`view/PipelineViewMode.tsx`) still send today's `pipeline-update-start` and go to
   `pipeline/edit`, today's edit mode. Once edit mode reads the draft, point both at it: "Edit pipeline" opens a copy of the applied
   version, "Continue editing" the draft with changes (`ViewModeModel.draftChangeCountOf`). Hand the view the way in as a prop, so
   `view/` keeps no knowledge of edit mode.
2. **"More for this pipeline" in edit mode** is the same menu: `view/MoreForThisPipelineMenu.tsx` with `useVersionsReading`
   (`view/PipelineRecordReading.ts`). It opens upward by itself, since the library's `Menu` cannot yet. Hoist it, the reading and
   `PaintedViewModeContext` to the pipeline folder's root when edit mode reads them, and keep the earlier version's route
   (`ViewModeModel.earlierVersionRouteOf`): from edit mode an earlier version opens the same way, and the draft stays until a
   rollback discards it, which `rollbackCommandOf` already says with `discardsDraft`.
3. **The help panel in edit mode and in setup** is `view/PipelineHelpPanel.tsx` with `useHelpPanel`; hoist both with item 2 and mount
   them on edit mode's screen, so "?" opens it on every pipeline screen.
4. **The painted screens** are `PIPELINE_VIEW_SCREENS` in `page/testing/ArtboardScreens.tsx`, painted through `screenMarkupOf`'s last
   argument, the view's state at mount; PE1, PE2, PE4 and PE7 can follow the same shape. `pipelineViewScreenDocumentOf` slides the help
   panel in place for a painted document.
5. **The fixtures** `view-mode`, `view-mode-with-draft`, `view-mode-review-off`, `view-mode-unreadable` and `view-mode-after-setup`,
   with `exampleRecordDefinition`, `fakePipelineRecordClient` and `renderViewMode`, are in `page/board/testing/PipelineFixture.ts`.
