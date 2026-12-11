# Lines from 6.K to 6.J

Gaia's paths are from `apps/gaia/`. Gaia 4.18 relays forge 7.5. The page types are in `page/@types/board/BoardArtifactsDocuments.ts`
(new) and `BoardPipelineRecordDocuments.ts`; the read client is `page/board/api/BoardArtifactsClient.ts` (new).

1. **The board artifacts.** `BoardArtifactsClient.create(trackerId).readArtifacts()` reads a `BoardArtifactsReadingDocument`:
   `readable` with `artifacts`, or `main-line-unreadable` with the `path` git could not answer for. `artifacts` holds:
   - `constitution`, a `BoardArtifactStateDocument`: `path` (`forge/constitution.md`), `onMainLine` (its `text`, `markdown` and
     `contentHash`, and `applier`: `version` with `versionNumber`, `appliedAt` and `commit`, `commit` for a change no version made, or
     `none`), `null` where the main line holds none, and `inDraft` (`change` `write`, `copy-from-default` or `remove`, with the `text` it
     leaves, `null` for a removal), `null` where the draft does not change it.
   - `stepInstructions`, the six in the order Spec, Ticket, Plan, Builder, Reviewer, Re-review: `forgeDefault` (its `path` under the
     data folder, such as `.forge/agents/planner.md`, and its `text`; ED2), `copy` (the state of `forge/agents/<name>.md`; ED1),
     `origin` (`draft` or `main-line` with its `text`, or `none`) and `defaultChangedSinceCopied` (ED1's notice). ED6 compares
     `forgeDefault.text` against `origin.text`; its toggle names the origin's version.
   - `hookInstructions`, each agent hook of the applied version and the draft by `hookId`, with the state of `forge/agents/<hookId>.md`
     under `artifact`.
   - `applied` and `draft`, `null` where no version or no draft is readable: `constitutionUsedBy` (each step and hook in use whose Context
     or Reads hold the constitution, in run order; the panel's "Used by") and `instructions`, each agent of the definition in run order,
     then the other route's steps: `agent` (`step` with `stepKey`, or `hook` with `hookId`), `name`, `inUse` (list only those in use in
     the panel), `source` (`forge-default`, `board-copy`, `hook-own`: "Forge's default", "Your copy", "This board's"), `path` ("Stored
     at"), `contentHash` (the version, `null` for a hook with no instructions yet: "No instructions yet" with "Write") and
     `deliveredNames` (the names under "What you deliver", `null` with no such section: show neither the "also name" nor the "do not
     name" line). Read `draft` in edit mode and `applied` in view mode.
2. **Earlier versions.** `readVersions(artifact)` lists a board artifact's commits, newest first, each with `contentHash` (`null` at
   the commit that removed it) and `applier` (`version` with `appliedAt`, or `commit`, which carries no time); `readVersion(artifact,
   commit)` reads its `text` there, read only. A commit of no version answers Gaia's `not-found`. `artifact` is a
   `BoardArtifactReferenceDocument`: `constitution`, `instructions-copy` with `agentStep`, `hook-instructions` with `hookId`.
3. **The edits.** Through `pipeline-edit`: `{ kind: 'write-board-document', document: <artifact>, markdown }` (each save of the editor;
   only the first counts as a change), `{ kind: 'copy-instructions', agentStep }` ("Copy and change") and `{ kind:
   'return-instructions-to-default', agentStep }` ("Back to forge's default"). `add-hook` takes `reservedHookId`, the id a left "Add a
   hook" was given, so instructions written on the way belong to the hook. Refusals: `instructions-already-copied`,
   `default-instructions-unread`, `instructions-of-forge-default` and `board-document-unread-on-the-main-line`, each with forge's sentence.
4. **The left dialogs.** `{ kind: 'pipeline-dialog-leave', dialog, unsavedEdit }`: `dialog` a `BoardLeftDialogOriginDocument`, or "Add a
   hook" with `reservedHookId: null` the first time it is left; `unsavedEdit` the edit its primary would send, with its `kind`. `{ kind:
   'pipeline-dialog-drop', dialog }` once it is saved, cancelled or closed. Each answers the draft; neither is a change. The draft's
   `leftDialogs` gives each back with its reserved hook id.
5. **The draft.** `artifactChanges` (each `{ artifact, change }`), `leftDialogs` and `updateRequest` (`through`, `state` `waiting`,
   `held` or `refused`, `reason`, `blockingFiles`, `gitFailure`; `null` while no update waits). A `pipeline-update` whose board
   artifacts differ from the main line answers `{ kind: 'pipeline-update', draft }` in place of the version: show "while the update is on
   its way" from `updateRequest`. A version's `boardDocumentsCommit` names the commit its update landed.
6. **The pipeline agent beside an editor** writes through its own `pipeline write`; its saves reach the draft as changes `by:
   'pipeline-agent'`, read anew with the draft. No command starts it, or sends it a message, beside a board document: forge launches
   the pipeline agent only for a setup record (`PipelineSetupControls.startedAgentOf`), and the contract has no such kind
   (`lines/6-K-unowned.md` item 6). Draw no control that starts or messages it until a line names that command. 8.A has since built
   that command (`PipelineDocumentAgentControls.ts`).
7. **Page files changed to compile** with the new required keys: `page/board/testing/PipelineFixture.ts`,
   `views/pipeline/edit/EditModeModel.spec.ts`, `views/pipeline/edit/PipelineEditMode.dom.tsx`,
   `views/pipeline/MoreForThisPipelineMenu.dom.tsx`, `views/pipeline/view/ViewModeModel.spec.ts`: empty `artifactChanges` and
   `leftDialogs`, `updateRequest: null`, `boardDocumentsCommit: null`. 6.J owns them next.
