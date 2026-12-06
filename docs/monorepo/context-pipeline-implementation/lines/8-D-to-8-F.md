# Lines from 8.D to 8.F

Paths are from `apps/gaia/`. 8.D serves forge 7.7's setup in Gaia 4.20; these are the page types the Pipeline step and Apply read.

1. **What Apply commits and where tickets are kept.** `BoardPipelineSetupDocument.apply` (`page/@types/board/BoardPipelineDocuments.ts`):
   `committedPaths`, each repository path the one commit to the main line writes or removes, the setup draft's board artifacts in their
   order (empty when Apply commits nothing), and `storageAdapterId`, the storage the setup's draft names, `null` while no setup's draft
   can be read. "Stored in" names it from the installed storages (`forgeArtifactStorages`, `description` such as "On this machine, in
   `.forge/tickets/`"), and the "Change" of SU6b edits the draft's `set-ticket-artifact-storage` as edit mode does.
2. **The version Apply stores** is not served: forge stores version 1, or over an unreadable pipeline one above the highest removed, which
   is 8.C's (`lines/8-D-unowned.md` item 2). Until a key serves it, "Becomes version N" reads the highest version of
   `pipeline.record.versions` plus one, 1 with none.
3. **The Gates panel in setup (SU5b).** The board's `pipeline.record.gateStatistics.gates` lists, after the applied version's gates, each
   gate of the setup's draft the applied version lacks, by its id, with its benchmark (`source: 'benchmark'`) or `none`. The panel reads a
   draft gate's benchmark there by its gate id; its reading from `profileRuns` by a gate's name goes (`lines/6-L-to-6-I.md` item 6).
   A profile of a draft's gate is `gate-profile-start` with the `setupId` (forge maps it to `fromDraft`).
4. **A board artifact's change and its row.** A draft change's `rows` are `BoardDraftChangeRowDocument`s
   (`page/@types/board/BoardPipelineRecordDocuments.ts`): a row of the definition, or `{ kind: 'artifact', artifact }` for a write, a copy
   or a return to forge's default, whose `editKinds` name `write-board-document`, `copy-instructions` or `return-instructions-to-default`.
   The change list (`views/pipeline/apply/ChangeListModel*`) names that row.
5. **The Pipeline step's draft** is the one draft of purpose `setup` (`pipeline.record.draft`, `purpose: 'setup'`), which `pipeline-edit`
   at its revision edits as edit mode does; the setup record's own `draft`, `edits` and `constitution` stay for the design step until 8.I
   and are empty or null otherwise. The hold of "Continue to apply" is `continueHold` (`agent-proposing`, `questions-open`, ...).
6. **Page files 8.D touched for the type change only**: `views/pipeline/edit/EditModeModel.spec.ts` and `edit/PipelineEditMode.dom.tsx`
   (the draft's `artifactAgent: null`).
