# Lines from 5.E for files it does not own

Paths are from the repository's root.

1. **Gaia's page files that read a hook or a Context entry.** The page types gained a hook done by User and a `kept-by-forge`
   entry, which widens the unions the views read, so these did not compile; 5.E made the smallest change that compiles and
   keeps the specs green: `apps/gaia/page/board/utils/HookRunWordsUtil.ts`,
   `page/board/views/ticket-artifacts/HookWaitAlertModel.ts`, `page/board/views/pipeline/hooks/HookPointModel.ts`
   (`hookFitsOffers` reads `doneByYou` for a hook done by User), `views/pipeline/panels/ArtifactsPanelModel.ts`,
   `views/pipeline/view/ViewModeModel.ts`, `views/pipeline/dialogs/HookDialogModel.ts`, and the fixtures and specs that
   build an approval or the rules of a new hook (`page/board/testing/PipelineFixture.ts`, `HookRulesFixture.ts`,
   `HookDialog.dom.tsx`, `PipelineEditMode.dom.tsx`, `ArtifactsPanelModel.spec.ts`, `ViewModeModel.spec.ts`). The fixture's
   approvals hold the lists of the design's table. Proposed owner: 5.F, which builds those views next
   (`lines/5-E-to-5-F.md` item 6).
2. **A `delivery-still-read` refused inside an edit has no place.** `PipelineDefinitionEditUtil.definitionAfterEdit` (5.A's)
   throws `delivery-still-read` before it returns the edited definition, so `CommandRoute.editedDefinitionOf` cannot make the
   draft again, and a path into a hook (`definition.hookPoints.<hook point>[<n>].alsoSee[<n>]`) after a move or a save of
   that hook is served with `{ row: null, field: null }`. An approval's path is placed, since it names its step. Proposed:
   the edit returns the definition it made beside the refusal, or `pipelineDraftAfterEdits` with no checks skips this one,
   so the route can index into it. Proposed owner: the next owner of the draft's edit files (`cut-stage-5.md` section 3,
   5.A's row), or 9.A.
