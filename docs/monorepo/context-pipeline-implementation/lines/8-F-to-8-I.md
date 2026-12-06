# Lines from 8.F to 8.I

Paths are from `apps/gaia/page/board/views/pipeline/` unless they start at `apps/`. 8.F built the setup's Pipeline and Apply steps
(`setup/PipelineStep*`, `setup/ApplyStep*`), the draft editing they share with edit mode (`edit/DraftEditing.tsx`), the Gates panel in
setup reading the gates' statistics, "Write" from an unsaved "Add a hook", and a board document's row of a draft change. None is routed:
these lines are what 8.I wires and paints.

1. **The router.** `PipelineView.tsx` draws `setup/PipelineStep.tsx` for the shown step `pipeline` and `setup/ApplyStep.tsx` for `apply`,
   in place of today's `DesignStep` and the old `ApplyDialog` it opens:
   - `<PipelineStep facts setup followTranscript clock pipelineReturn agentPanel />`, with `pipelineReturn` from
     `BoardDocumentRoute.pipelineReturnOf(route.item)`.
   - `<ApplyStep setup ticketCount={facts.page.tickets.length} />`.
   - **The editor's way back in setup.** A board document opened from the Pipeline step returns to `pipeline/edit`,
     `pipeline/edit/hook/<hookId>`, `pipeline/edit/step/<stepKey>` or `pipeline/edit/board-artifacts`
     (`BoardDocumentRoute.pipelineReturnRouteOf`, called by `views/documents/BoardDocumentModel.ts`). While a setup is open,
     `PipelineViewModel.screenOf` gives such a route `setup-resume`; route it to the Pipeline step instead while the record's shown step is
     `pipeline`, so the dialog or panel it names opens again there. "Write" from an unsaved "Add a hook" comes back by
     `pipeline/edit/hook/<the reserved hook id>`, which opens "Add a hook" at its hook point as it was left.
   - **SU7.** Once Apply lands, forge closes the setup record and the router's `view` screen shows version 1 with "Version 1 · applied
     just now" (already built and specified: `view/PipelineViewMode.dom.tsx`). The forge's tabs and the rail row are the frame's (8.E).
2. **The agent's panel in the Pipeline step.** `PipelineStep`'s `agentPanel` is a render function given `PipelineAgentPanelTargets`:
   - `showSubject(subject)`: a `node` subject (a step key or a hook id) folds that row's Details open and brings it into view; a `gate`
     subject opens the Gates panel at that gate's row. Wire 8.E's subject link ("About" and its subject) to it.
   - `focusedQuestionId`: the question the Gates panel's "see the question" asked for; 8.E's panel scrolls to it.
   - Without `agentPanel` the step draws today's `PipelinePanel` with `PipelineAgentPanel` (step `pipeline`), its head from
     `PipelineStepModel.panelStatusOf`. Pass 8.E's panel and its head states.
   - The back button above a side panel reads `PipelineStepModel.agentStateTextOf` ("2 questions for you", "Proposal ready", "Working",
     "Not started", "Stopped", "Failed"). If 8.E's panel words its head from one function, have both read it, and keep one.
3. **The frame and the footer.** Each step draws its title row and its footer itself (`ActionBar` named "The setup's step"): Pipeline with
   "Back" (`move: 'open'` to Constitution), "Draft saved", the hold's words (`PipelineStepModel.holdTextOf`, from `continueHold`) and
   "Continue to apply"; Apply with "Back" (to Pipeline) and "Apply pipeline". If 8.E's `SetupFooter` and `SetupFrame` take these, move
   them over and keep one wording of the hold (8.E's and `holdTextOf` say the same words). While Apply applies
   (`ApplyStepModel.isApplyingOf`), the indicator's finished steps are plain text, not links: the frame reads that function.
4. **Styles for `apps/gaia/page/styles/board/pipeline.css`.** The steps emit only classes the stylesheets already style, and these
   attributes the design needs drawn:
   - `.board-pipeline-view[data-setup-step="pipeline" | "apply"]`: the step's two columns, the agent's panel (380 px, full height) at the
     right of the Pipeline step, and a side panel open in its place; Apply has one column.
   - `.board-pipeline-row[data-ring="selected"]` is the ring of a row an open question is about (the `--signal` ring, already drawn).
   - The Apply step's facts are a `FactList` of layout `table` under the title; "Commits" holds its count line and the paths in mono
     chips; "Stored in" its storage's name and the compact "Change".
   - The primary while applying is the design system's busy `Button` with a spinner `BusyIndicator` before "Applying"; the design asks
     it muted, ringless, at its place and width: style `[data-busy]` on the setup footer's primary if the library's busy look is not that.
   - A refusal stands above the footer in `.board-pipeline-failure-box` (`role="alert"`), its sentence in the title's span.
5. **Fixtures and artboards** (`page/board/testing/PipelineFixture.ts`, `page/testing/ArtboardScreens.tsx`, `page/Screens.visual.spec.ts`).
   The specs build their boards in place from `pipelineBoardStateOf('A2')`; the artboards need:
   - SU5: a setup at `pipeline`, the record's draft standing `{ purpose: 'setup', baseVersionNumber: null, revision, ... }` with the
     draft reading's definition, two open questions of step `pipeline` (subjects `node` `hook-2` and `gate` `gate-4`), `continueHold`
     `questions-open` 2. SU5d: one answered, hold 1. SU5e: both answered, `readyToContinue` with `pipeline`, hold `null`. SU5c: the
     agent's job gone and not ready (head "Failed", hold `agent-stopped`). The working state: hold `agent-proposing`.
   - SU5b: the Gates panel open (`PaintedPipelineScreen.gatesPanel`) with `gateStatistics` listing the draft's gates, one `benchmark`, and
     a `timed-out` profile run of `gate-4` for "Stopped" and "see the question". SU5f: the Artifacts panel open.
   - SU6: a setup at `apply` with `apply.committedPaths` of three files and `storageAdapterId` `files`, the storages read
     (`PaintedPipelineScreen.storages`). SU6b: the storage dialog open over it (the step holds its open state locally: add a painted
     entry, or open it by a click in the harness). SU6d: `applyState` `committing`. SU6c: `applyState` `refused`, or forge's sentence of a
     refused press, which only a click on "Apply pipeline" against a refusing control shows.
6. **Files no route reaches once the router draws these steps**, for 9.A to remove with the old flow view: `setup/DesignStep*`,
   `apply/ApplyDialog*` (only `DesignStep` opens it), `apply/ChangeList.tsx` and the old setup record's part of `apply/ChangeListModel.ts`
   (read by `DesignStep` and `editing/`), and `apply/ApplyChangesDialog*` and `apply/InFlightNote.tsx` with `editing/` (the retired
   `update` mode's flow). `apply/ApplyPendingStateModel.ts` stays: `ApplyStepModel` and `ResumeSummaryModel` read it.
7. **A board document's row** in a change of the one draft is worded by `ChangeListModel.draftChangeRowNamesOf` ("Constitution",
   "Builder instructions", "Architecture check instructions"). No screen of the spec draws the one draft's change list today (edit mode's
   "Discard 4 changes?" counts them); where 8.I or 9.A draws one, it reads this.
