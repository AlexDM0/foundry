# Lines from 9.G to 9.D

Paths are from `apps/gaia/page/board/views/pipeline/` unless they start at `apps/` or `page/`. Readings are in `run-readings.md`, "9.G".

1. **The forge's settings are reached from view mode's "More for this pipeline".** The live flow's footer was their only standing
   entry; 9.G added a last item "Forge settings" to `MoreForThisPipelineMenu.tsx` (with its case in `MoreForThisPipelineMenu.dom.tsx`).
   Judge its place in the by-eye pass and list it in `apps/gaia/docs/design/pipeline.md` as an argued deviation, or move it where the
   design puts the settings.
2. **No screen shows a gate profile's log, and none stops a running benchmark.** The old gate dialog's `ProfileBox.tsx` drew the log and
   sent `gate-profile-stop`. `PipelineView.tsx` still provides `ProfileLogFollowerContext` from the shell's `followProfileLog`, so a
   gate dialog of `dialogs/gates/` or the Gates panel can read it again; if neither should, the follower, `useProfileLogFollower` and
   the service go with the profile stream route (9.E's server side).
3. **The one draft's change list** (`stage-8-leftovers.md` item 16): `apply/ChangeListModel.ts` is cut to `draftChangeRowNamesOf`, which
   no screen reads yet; `apply/ChangeList.tsx` went with the old flow's change rows, which only `BoardPipelineChangeDocument` fed.
4. **`pipeline.agentDefaults` and `pipeline.gateCacheMarks`** reach the page and no screen reads them (`lines/9-G-to-9-E.md` item 4):
   draw the pipeline agent's pair or a gate's cache mark where the design asks for it, or tell 9.P so the page's contract drops them.
5. **`HookPointNameUtil.hookOf` stays** (`lines/6-O-unowned.md` item 3): edit mode, the hook editing, the Board artifacts panel, the
   Pipeline step, the board document's editor and the change rows read it, so its premise ("read by no code") no longer holds.
6. **Fixtures**: `page/board/testing/PipelineFixture.ts` holds no flow, no old applied pipeline and no setup `draft`; `A5` is
   `view-mode`, `A5-no-agent` is `view-mode-no-agent`, and the update mode's, the flow's and the profile's boards (`A2-spec-then-plan*`,
   `A3-constitution-removed`, `A3-fable-xhigh`, `A4*`, `A6*`, `A7*`, `flow-*`, `profile-*`) are gone, as is `A2-question-open`, whose
   one reader was the removed flow-node questions' spec. A view-mode board stores the
   billing `{ mode: 'subscription' }` (`storedBilling`).
7. **Words the old view's removal left untrue in 9.D's files**: `PipelinePage.tsx`'s docblock names "a stage's that draws the flow", and
   `SetupFrame.tsx` is now its one reader; `setup/SetupWelcome.dom.tsx`'s case "names an unreadable pipeline.json with its reason" reads
   `A0-unreadable`, which since 9.G is a record whose applied version cannot be read, not an old `pipeline.json`.
