# Lines from 1.I to 1.J

Gaia's paths are from `apps/gaia/`. View mode is in `page/board/views/pipeline/view/`; its screen is `PipelineView.tsx`'s `view`
screen, picked by `PipelineViewModel.screenOf` whenever the record's applied version is `readable` and no setup record is open; an
`older` or `malformed` one lands on the setup, as an unreadable pipeline file does.

1. **"Edit pipeline" and "Continue editing"** (`view/PipelineViewMode.tsx`): the button sends today's `pipeline-update-start` and goes
   to `pipeline/edit`, today's edit mode, which opens the applied pipeline and never the draft. So it reads "Edit pipeline" even while
   a draft has changes; the footer's note still names the draft. Once edit mode reads the draft, take the label from
   `ViewModeModel.editLabelOf(draftChangeCount)` and point both at it: "Edit pipeline" opens a copy of the applied version,
   "Continue editing" the draft with its changes (decision 58; specification, "View mode"). Hand the view the way in as a prop, so
   `view/` keeps no knowledge of edit mode. Please count "Continue editing opens the draft with its changes" in 1.J's "Done when".
   The painted PV1 says "Edit pipeline" until then (`Screens.visual.spec.ts`).
2. **"More for this pipeline" in edit mode** is the same menu: `view/MoreForThisPipelineMenu.tsx` with `useVersionsReading`
   (`view/PipelineRecordReading.ts`). It opens upward by itself, since the library's `Menu` cannot yet. Hoist it, the reading and
   `PaintedViewModeContext` to the pipeline folder's root when edit mode reads them, and keep the earlier version's route
   (`ViewModeModel.earlierVersionRouteOf`): from edit mode an earlier version opens the same way, and the draft stays until a
   rollback discards it, which `rollbackCommandOf` already says with `discardsDraft`.
3. **The help panel** is mounted once in `PipelineView.tsx`, over every pipeline screen (view, an earlier version, edit mode and
   setup); edit mode needs nothing for it. It reads `PaintedViewModeContext`'s `helpIsOpen`, so hoist that with item 2.
4. **The painted screens** are `PIPELINE_VIEW_SCREENS` in `page/testing/ArtboardScreens.tsx`, painted through `screenMarkupOf`'s last
   argument, the view's state at mount; PE1, PE2, PE4 and PE7 can follow the same shape. `pipelineViewScreenDocumentOf` slides the help
   panel in place for a painted document.
5. **The fixtures** `view-mode`, `view-mode-with-draft`, `view-mode-review-off`, `view-mode-unreadable` and `view-mode-after-setup`,
   with `exampleRecordDefinition`, `fakePipelineRecordClient` (a number with no file is refused as the relay refuses it),
   `movingClockOf` and `renderViewMode` (its `showBoard` hands a newer board), are in `page/board/testing/PipelineFixture.ts`.
