# Lines from 6.F to 6.J

Gaia's paths are from `apps/gaia/`.

1. **The step dialogs' place for "Instructions' source".** "Edit step" is `page/board/views/pipeline/dialogs/steps/StepDialog.tsx`, with
   its pure model `StepDialogModel.ts` and the edit mode's wiring `StepEditing.tsx`. It draws no "Instructions" row yet: put the row
   (the step's "<Name> instructions", its source tag, "Copy and change" or "Back to forge's default", and "Open") between the model and
   effort fields and "Context", as the specification's field table orders it; the Ticket step's model and effort read as text there
   (`shape.choosesModel` false). Add the same "Instructions" entry to an agent step's Details in `view/ViewModeModel.ts`
   (`agentDetailsOf`), after "Work done by". A hook's dialog keeps its `InstructionsRow` with the path, no "Open" and no "Write".
2. **The Delivers field's place for the names the instructions deliver.** Both `StepDialog.tsx` and `dialogs/HookDialog.tsx` hand
   `DeliversField` `namedButMissing={[]}` and `listedButUnnamed={[]}`; fill both from 6.K's names its instructions deliver. The field
   already draws "The instructions also name …" with "Add it" and "The instructions do not name …" under a row.
3. **The fixture's steps.** `page/board/testing/PipelineFixture.ts`'s `exampleRecordDefinition` gives every agent step the forge's
   defaults (6.E's line item 5), and the Ticket step now delivers `ticket.md`. `page/testing/ArtboardScreens.tsx` paints PD4 to PD7,
   PD17 to PD20, PD30 and PE12 through the painted screen's `stepDialog` (`PipelineRecordReading.ts`); PD7's "Your copy" waits for item
   1, and the drawn Reviewer's Context holds the forge's default (the ticket's document, the plan and the constitution), not PD19's
   `test-criteria.md`.
4. **Gaia's shared page files after 6.F.** `pipeline.css` is unchanged by 6.F; `markdown-editor.css` gained the gutter's sign column
   (`.board-markdown-editor-sign`) and the added line's tint, `views/documents/` the Code and Split views' changes
   (`ChangedLineSignsModel.ts`, `changePartsOf` in `DocumentChangeMarks.tsx`), and `board/markdown-editor/MarkdownEditor.tsx` the
   gutter's `signOf`. `docs/design/pipeline.md`'s deviations name what waits on item 1.
