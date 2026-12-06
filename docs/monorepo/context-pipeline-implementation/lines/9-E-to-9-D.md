# Lines from 9.E to 9.D

Paths are from `apps/gaia/` unless they start at `apps/forge/` or `packages/`. 9.E serves and maps these facts to the page; the page's
types carry them, and no view draws them yet but where named.

1. **A prepare step's typical time.** `pipeline.record.prepareStepStatistics` (`page/@types/board/BoardPipelineRecordDocuments.ts`):
   each prepare step of the applied version in its order, `{ prepareStepId, source ('runs' or 'none'), typicalMilliseconds,
   failedCount, runsCounted }` over its newest runs, a job's install included. The Gates panel's "Typical time:" of a prepare step
   reads it in place of the step's newest run.
2. **`cannot-run`.** A step run's `ending` (`BoardStepEnding`) holds `cannot-run`: the step's exit says it could not run (no shell, no
   command, a signal). It is never red; word it as "could not run".
3. **The author of a commit no version made.** A board artifact's applier `{ by: 'commit', commit, authorName, authorEmail,
   committedAt }` (`page/@types/board/BoardArtifactsDocuments.ts`): draw "committed outside a version" with its author and time.
4. **The version an Apply makes.** The setup's `apply.versionNumber`: the number the Apply will store, `null` while no draft is open;
   the same number as the applied one where the draft changes no definition. Apply can read "Becomes version N".
5. **`board-document-on-main`.** An Apply the Airlock refused because a board document the draft changes moved on the main line is
   `pipeline.record`'s reason `board-document-on-main`; `ApplyPendingStateModel.ts` and `EditModeModel.ts` word it now ("a board
   artifact the draft changes moved on the main line"). Check the words in the by-eye pass.
6. **The board's settings.** `pipeline.storedBilling` and `assistantIsOn` now come from forge's `boardSettings`; the page's names and
   meanings are unchanged, and the old flow, history, setup `mode`, `constitution`, `edits`, `annotations` and `readByRoles` are gone
   from its types.
7. **The removed kinds' words.** The page sends none of `pipeline-agent-advise`, `pipeline-update-start`, `pipeline-draft-edit`,
   `-undo`, `-discard` or `pipeline-constitution-edit`; any label or help text still naming advice, an update's start or the setup
   draft's undo is stale.
