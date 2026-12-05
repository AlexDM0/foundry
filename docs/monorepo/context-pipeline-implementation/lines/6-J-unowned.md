# Files 6.J changed that the cut names for no package, or for another

Paths are from `apps/gaia/`. Each was changed only for the work the cut gives 6.J; the readings are in `run-readings.md`, "6.J".

1. **The Pipeline tab's routes and painted screen** (taken): `page/board/views/pipeline/PipelineViewModel.ts` (edit mode at
   `edit/<place>`), `PipelineView.tsx` (the route back from the editor handed to view and edit mode) and `PipelineRecordReading.ts` (the
   painted screen's `boardArtifacts`, `boardArtifactsPanel`, `gatesPanel` and `gateDialogs`, as `lines/6-I-to-6-J.md` item 4 asks).
   Proposed owner: 6.O, with Gaia's shared page files, then 9.D.
2. **The board's markdown editor** (taken, as `lines/6-F-unowned.md` item 1 proposes): `page/board/markdown-editor/MarkdownEditor.tsx`,
   whose gutter's `onCommentLines` is optional, so Code shows line numbers and signs where nothing takes a comment. Proposed owner: the
   next package that changes the editor, 9.D by default.
3. **A hook's dialog** (taken, as `lines/6-F-to-6-J.md` item 2 asks for its Delivers): `page/board/views/pipeline/dialogs/HookDialog.tsx`
   and `views/pipeline/hooks/HookEditing.tsx`, the hook's own instructions with "Open" or "Write", the names they deliver beside
   Delivers, and the dialog left for the editor and opened again as left. Proposed owner: 6.O, with Gaia's shared page files.
4. **6.I's parts** (taken, as `lines/6-I-to-6-J.md` item 7 asks): classes on `views/pipeline/gates/GatesPanel.tsx`,
   `dialogs/gates/GateStepDialog.tsx` and `GateDefinitionDialog.tsx`. Proposed owner: 9.A, with the old gate dialog's removal
   (`lines/6-I-unowned.md` item 1).
5. **"Write" from "Add a hook"** (not built): leaving "Add a hook" for the editor with a reserved hook id (`pipeline-dialog-leave`
   with `reservedHookId: null`, `lines/6-K-to-6-J.md` items 3 and 4) needs a route back to that dialog with its hook point. Proposed
   owner: 8.E, with the pipeline's dialogs in setup, which reach "Add a hook" too.
6. **The pipeline agent beside a board document and its comments** (not built): wait for forge's command that starts it there
   (`lines/6-K-unowned.md` item 6). Proposed owner: the Gaia package after 6.C's command and 6.N's contract, 9.D by default.
