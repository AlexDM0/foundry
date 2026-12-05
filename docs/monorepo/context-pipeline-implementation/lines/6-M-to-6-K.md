# Lines from 6.M to 6.K

Paths are from `apps/forge/`.

1. **The commands.** Two more kinds of draft edit, carried by `pipeline-edit` beside `write-board-document`
   (`src/domain/tracker-model/@types/PipelineDraftEdit.ts`, `BoardDocumentDraftEdit`): `copy-instructions` and
   `return-instructions-to-default`, each `{ agentStep }`, one of the six `CopyableAgentStep`s; any other step is
   `malformed-setup-command` at `edits[<n>].agentStep`. Each is one change of the draft at the step's row
   (`rows: [{ kind: 'step', stepKey }]`) and adds no kind to `DraftChange.editKinds`, as `write-board-document` adds none:
   the contract's `editKinds` therefore needs no new word. Add both edits to the contract's draft edit, and relay them
   as `pipeline-edit`. A write of a copy is `write-board-document` of `{ kind: 'instructions-copy', agentStep }`.
2. **The refusals.** `instructions-already-copied` and `default-instructions-unread`, each `{ agentStep }`
   (`BoardRefusal.ts`, worded in `OperationRefusalWordingUtil.ts`); `instructions-of-forge-default` now also answers a
   return of a step on the default. Map them to the contract's refusal where it lists board refusals.
3. **The origin's reader.** `src/services/hephaestus/BoardDocumentVersions.ts`:
   `copyOriginOf(draft, agentStep, mainLineOrigin)` gives the origin the editor shows (`from: 'draft'` while the draft
   makes the copy, else `'main-line'` read through `mainLineOrigin`, else `'none'`, or `'unreadable'`), and
   `defaultChangedSinceCopied(origin, defaultContentHash)` the notice. Serve `mainLineOrigin` as
   `InstructionFiles.mainConstitutionOf(projectDirectory, mainLine, copiedFromPathOfStep(agentStep))`, and the default's
   hash from `InstructionFiles.defaultInstructionsReadingOf`. The comparison (ED6) is the default's text against the
   origin's `markdown`.
4. **Paths.** `src/shared/constants/BoardDocuments.ts` now holds `boardDocumentPathOf(document)` (the one path of each
   board document, a copy's included), `copiedFromPathOfStep(agentStep)` and `INSTRUCTIONS_FILE_NAMES_OF_STEPS`. Who
   applied a copy is `BoardDocumentVersions.applierOf` over `versionsOf(..., boardDocumentPathOf(copy))`.
