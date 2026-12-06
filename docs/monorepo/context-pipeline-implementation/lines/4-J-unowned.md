# Files 4.J changed that the cut names for no package

Paths are from `apps/gaia/`.

1. `page/board/views/pipeline/hooks/HookPointModel.ts` and its callers in `views/pipeline/` (`panels/ArtifactsPanelModel.ts`,
   `edit/EditModeModel.ts`, `hooks/HookEditing.tsx`, `view/ViewModeModel.ts`, `dialogs/HookDialogModel.ts`): the hook points' run
   order, names, dormancy and `hookOf` moved to `page/board/utils/HookPointNameUtil.ts`; nothing else changed. Proposed owner: the
   pipeline view's next owner, 6.F.
2. `page/styles/board/artifacts.css` and `page/styles/board/detail-panel.css`: the classes of a hook's alert, its reason row and the
   form's hook points. Proposed owner: the owner of the ticket's views, 5.C next (every move by hand shown on the ticket).
3. The fleet's link of a hook's wait still opens the ticket's served place, not its artifacts (`run-readings.md`, 4.I, "The fleet's
   link of a ticket's failure"): reading the ticket from the entry's target is the fleet's attention files' next owner's. Proposed
   owner: 9.A.
