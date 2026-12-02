# Lines from 2.C to 2.H

Paths are from `apps/gaia/`. The constitution is `forge/constitution.md` at the tracker's own folder, no longer
`CONSTITUTION.md` at the repository root. Forge commits it, and no branch may change it (Customs V20).

1. **The path Gaia shows.** The grep of handoff section 4.1 finds `CONSTITUTION.md` in these shipping files of
   `page/board`: `views/pipeline/apply/ApplyChangesDialogModel.ts`, `ApplyDialog.tsx`, `ApplyDialogModel.ts`,
   `ApplyPendingState.tsx`, `ApplyPendingStateModel.ts`, `ChangeListModel.ts`;
   `views/pipeline/live/LivePipelineModel.ts`; `views/pipeline/setup/ConstitutionStep.tsx`; and
   `testing/PipelineFixture.ts`. Each names `forge/constitution.md`, with their specs and `.dom.tsx` files
   (`ApplyChangesDialog.dom.tsx`, `ApplyDialog.dom.tsx`, `LiveFooter.dom.tsx`, `ConstitutionStep.dom.tsx`,
   `ResumeSummary.dom.tsx`, `dialogs/InstructionsEditorModel.spec.ts` and the model specs). A sentence that says the
   constitution is committed "to main" stays, with the new path.
2. **Forge's sentences Gaia shows** as forge words them: `constitution-moved` and `main-constitution-unreadable` begin
   "The constitution forge/constitution.md on the main line", and `pipeline-draft-open` reads "a draft with 1 change,
   and a board has one draft". A screen that quotes them takes the new words from 2.G's page types.
3. `docs/design/components.md` line 11 names the design system's own `CONSTITUTION.md`, which is another file and stays.
