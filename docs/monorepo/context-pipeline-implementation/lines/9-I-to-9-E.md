# Lines from 9.I to 9.E

Paths are from `apps/forge/` unless they start at the root or at `apps/gaia/`.

1. **The author and time of a commit no version made, in the contract.** `BoardDocumentApplier`
   (`src/domain/tracker-model/@types/BoardDocumentsView.ts`) now reads `{ by: 'commit'; commit; author: { name, email };
   at }`, `at` the commit's committer time in strict ISO 8601, read by `git log -1 --no-show-signature --format=%an%x00%ae%x00%cI --end-of-options <commit> --`
   (`src/lib/git/CommitAuthorship.ts`, through `BoardDocumentVersions.authorshipOf`). A commit whose author git cannot tell
   makes the reading `main-line-unreadable` with the document's path, as an unreadable main line does. Add `author` and `at`
   to `BoardDocumentApplierDocument`'s `commit` variant in `packages/forge-contracts/@types/BoardDocumentsDocuments.ts`
   (a minor), map them in `BoardDocumentsMappingUtil.versionApplierOf`, and then expect them in
   `BoardDocumentsMappingUtil.spec.ts` "a board document's versions", whose input fixture already carries them. Gaia's
   ingestion (`apps/gaia/src/adapters/forge-api/utils/BoardArtifactsMapUtil.ts`, `BoardArtifacts.ts`,
   `page-api/BoardArtifactsDocumentMapUtil.ts`) carries them to the page, where 9.D draws "committed outside a version"
   with its author.
2. **Taken to keep the commit green**: `cli/hephaestus/routes/HephaestusRoutes.ts` `boardDocumentReadsOf` gained one
   entry, `authorshipOf: (commit) => BoardDocumentVersions.authorshipOf(projectDirectory, commit)`, since
   `BoardDocumentReads` now asks for it; and `src/adapters/board-document/utils/BoardDocumentsMappingUtil.spec.ts`'s
   versions fixture gives its `commit` applier an author and a time while its expected document keeps `{ by, commit }`
   (item 1). Nothing else changed in either file.
3. **A refused hook edit's place** (`lines/5-E-unowned.md` item 2): nothing is left in forge's domain.
   `PipelineDefinitionEditUtil.definitionAfterEdit` returns the definition it made beside its `problem`, and
   `uncheckedDefinitionAfterEdits` stops with the first refused edit's definition, which `CommandRoute.editedDefinitionOf`
   already reads. `PipelineDefinitionEditUtil.hooks.spec.ts` now holds a save and a move of a hook refused
   `delivery-still-read` with the definition the field `definition.hookPoints.<hook point>[<n>].context[<n>]` indexes into.
   What is left is a route case: a `pipeline-edit` refused so at `HephaestusRoutes` answers the hook's row and field.
4. **The worded refusal of a board document's commit of no version** (`unknown-board-document-version`,
   `stage-6-leftovers.md` item 10, `lines/6-K-unowned.md` item 5): not started in 9.I; `BoardRefusal.ts` and Gaia's
   ingestion are 9.E's.
5. **`.claude/rules/forge.md`**, "Local rules", the board documents' paragraph: after "who applied a document is the
   version whose commit last changed it, else that commit (`BoardDocumentVersions.ts`)" add "with its author and the time
   it was committed, which git is asked only for such a commit". And the paragraph on every agent's instructions may say,
   after "a main line git cannot read refuses the launch `instructions-missing`, naming the copy", that the notice names
   its three causes: a missing instructions document, a missing constitution, a main line git cannot read.
6. **`docs/reference/hephaestus-api.md`** and `apps/gaia/docs/contracts.md`: the applier's new keys with the contract.
