# Files 8.G needs that the cut names for no package, or for another

Paths are from `apps/gaia/page/`. Readings are in `run-readings.md`, "8.G".

1. **`board/shell/BoardTabViews.tsx`** (not changed): the board's shell is the one place that may draw a documents view's part into the
   pipeline view, so `PipelineTabView` hands `SetupConstitutionEditor` (`board/views/documents/BoardDocumentView.tsx`) to `PipelineView`,
   which hands it to `ConstitutionStep` as `editor` (`lines/8-G-to-8-I.md` item 1). Proposed owner: 8.I, with the router.
2. **`styles/board/documents.css`** (taken): the editor's stylesheet had no owner in stage 8; the agent beside a board document emits new
   classes, which the style contract fails unstyled, so 8.G styled them there with the editor (`board/views/documents/`). Proposed owner:
   8.I for the painting.
3. **`styles/board/pipeline.css`** (8.I's, changed before 8.I): the classes 8.G's steps emit and stop emitting, styled and removed in the
   same commit so each commit is green; listed in `lines/8-G-to-8-I.md` item 3.
