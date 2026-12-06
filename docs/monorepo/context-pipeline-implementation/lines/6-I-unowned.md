# Lines from 6.I that no later package of stage 6 owns

Gaia's paths are from `apps/gaia/page/board/views/pipeline/` unless they start with `page/`, which is from `apps/gaia/`.

1. **The old gate dialog and gates area.** Proposed owner: 9.A. The cut has 6.I move `dialogs/GateDialog*` into `dialogs/gates/`; 6.I
   built the new dialogs there and left the old ones, which the old flow view still draws (`dialogs/PipelineDialogs.tsx`). Remove
   `dialogs/GateDialog*`, `dialogs/ProfileBox.tsx`, `gates/GatesTable*`, `gates/GatesAreaModel*` and `gates/GateRow.tsx` with the old
   flow view, once 6.J has wired `dialogs/gates/` and `gates/GatesPanel.tsx` into edit mode (`lines/6-I-to-6-J.md` items 1 and 3).
2. **A gate step's Save on Airlock merge.** Proposed owner: 6.K, which holds the page types next. The page's `save-gate-step` says
   "a `null` keeps the stored value" of `reReviewAfterConflictThresholdLines` (`page/@types/board/BoardPipelineRecordDocuments.ts`), but
   the forge refuses an `airlock-merge` Save without the threshold. Word it as the forge takes it: required on `airlock-merge`, `null`
   on the two other gate steps. `dialogs/gates/GateStepDialogModel.ts` always sends it on Airlock merge.
