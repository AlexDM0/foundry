# Lines from 8.I for files the cut names for no package, or for another

Paths are from `apps/gaia/` unless they start at the root. 8.I took the lines of `8-D-to-8-I.md`, `8-E-to-8-I.md`, `8-F-to-8-I.md` and
`8-G-to-8-I.md`, and the items of `8-E-unowned.md` and `8-G-unowned.md` proposed for it. Readings are in `run-readings.md`, "8.I".

1. **Taken from finished packages' files, for the wiring alone**: `page/board/shell/BoardApp.tsx` (the setup's menu items,
   `8-E-unowned.md` item 1), `shell/BoardTabViews.tsx` (the constitution's editor, `8-G-unowned.md` item 1), `shell/HeaderModel.ts` and
   `SetupStepBar.tsx` (8.E's: the agent step's progress gone, the check's mark), `views/pipeline/agent-panel/` (8.E's: the chip as a
   subject or a comment, the focused question, a subject's name), `views/documents/DocumentAgentPanel*` (8.G's: the comment's message
   hoisted to `page/board/utils/DocumentCommentUtil.ts`), `views/pipeline/agent/AgentNotLaunched.dom.tsx` (8.G's, renamed from
   `AgentLaunchAndTools.dom.tsx` once the design step's tools went), `views/pipeline/view/PipelineViewMode.dom.tsx` (8.F's, the retired
   `setup/agent` route), `apps/gaia/docs/design/screens.md` (B1 "In setup" and the rail's row, `8-E-unowned.md` item 4),
   `shell/AgentNotice.tsx`, `AgentNoticeModel.ts` and `views/pipeline/agent/NotLaunchedJob.tsx` (the fix of a job not launched opens Billing by its move, `reviews/8-I.md` 8.I-D1).
2. **The retired update mode's flow** (proposed owner: 9.A, with the old flow view and `live/`): `views/pipeline/editing/`,
   `apply/ApplyChangesDialog*`, `apply/ChangeList.tsx`, `apply/InFlightNote.tsx`, `agent-panel/PipelineAgentPanel.tsx`, `AgentStrip.tsx`,
   `AgentMeter.tsx`, `SetupQuestionForm.tsx` and `FlowWorkspace.tsx` are drawn only by a record of mode `update`, which forge no longer
   sends; `PipelineViewModel.screenOf`'s `flow`/`editing` and `constitution-edit` screens go with them. `AgentChoiceModel`'s start of a setup
   with an agent has no caller since the welcome starts with none.
3. **`board/utils/TimeUtil.ts`, a stamp's day and month** (proposed owner: 9.A): `8-E-unowned.md` item 5 still stands.
4. **`ChangeListModel.draftChangeRowNamesOf`** (proposed owner: 9.A): no screen draws the one draft's change list yet (`8-F-to-8-I.md`
   item 7).
5. **`apps/gaia/architecture/CommentRuns.spec.ts`, an artboard's mark of two letters** (proposed owner: 9.A): its reference patterns
   catch `A4` and `A2Proposal` but not `SU0`, `ED8` or `PV1`, so a comment naming one of those artboards passes rule 13 of `gaia.md`
   (`reviews/8-I.md` 8.I-C1). `page/testing/ArtboardScreens.tsx` still names "ED3 and ED7" in the ticket document artboards' docblock,
   which a wider pattern would flag first.
6. **`page/board/flint/FlintSlotHabitats.ts`, the `setup` habitat** (proposed owner: 9.A): with Billing's "Meet Flint" gone no screen
   draws `FLINT_SLOT_HABITATS.setup` (`setup-slot`); it, and `PIPELINE_AGENT_FLINT_LABEL`'s export, which only `AgentStrip.tsx` reads,
   go with the retired flow (`reviews/8-I.md` 8.I-C4).
