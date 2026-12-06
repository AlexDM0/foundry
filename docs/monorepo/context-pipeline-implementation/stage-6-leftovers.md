# Stage 6: what is left for later stages

Stage 6 is merged on the run's branch in the order of the cut's graph: 6.B, 6.A, 6.H, 6.E, 6.L, 6.F, 6.D, 6.P, 6.I,
6.M, 6.G, 6.K, 6.C, 6.N, 6.J and 6.O (the last merge `4ebbb84d7`). The packages' own reports name what they left; each
item below has the stage or package that owns it. An item that a later package of stage 6 closed is listed as closed,
so no one looks for it again. Where a package handed an item to a package of this stage that did not build it, the
owner is the one that package proposed, or the stage that owns the files next.

## The checks at the stage's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `4ebbb84d7`.
- `cd apps/forge && bun run verify:integration`, run at User's word: green at `4ebbb84d7`, 889 pass, 1 skip (the
  network-outage session, not recorded yet, the owner's gate G1), 0 fail, in 317 seconds. No fix was needed. The two
  runs went in parallel.

## Closed inside the stage

- 6.B's new fields with no reader: 6.G runs the agent steps' Context, bounds, plan mode and `readsTheCode`; 6.C runs
  the gate steps' switches and `whenAGateFails`.
- 6.B's line to 6.E: `CommandRoute` calls `uncheckedDefinitionAfterEdits`, and the mapping spec's
  `definitionTheContractCarries` helper is gone.
- 6.A's lines to 6.G: each step's Context in place of the constitution's fixed list, the constitution in the resuming
  message, the launch's bound in turns and the [179] launch spec. 6.P's Ticket agent maps to the `ticket` step in
  `INSTRUCTIONS_AGENT_OF_JOB_ROLE`.
- 6.A's plan Delivers (`illustration-*.html`, `notes-*.md`) and 6.G's line 9 of 6.A: applied by 6.C.
- `docs/cli.md`: no longer names `briefs/defaults/` but for install version 57's removal (6.M), and says 60 minutes
  and "could not run" (6.C).
- The rule-file sentences of 6.A, 6.B, 6.G, 6.H, 6.M and 6.P: written into `.claude/rules/forge.md` by 6.C.
- 6.G's line to 6.C item 1: `NextGateStepUtil` tells no next gate step where the step is off or the reviewer has no
  code.
- 6.D's line to 6.G: `Bouncer.ts` admits `pipeline-board-document-write` for the pipeline agent, and the agent's
  message carries the board documents in the draft (`BoardDocumentsInTheDraftSection.md`).
- 6.D's line to 6.K on an update that answers the waiting draft: `CommandRoute.resultOf` answers `{kind:
  'pipeline-update', draft}` when no version is written.
- 6.H's statistics reader in the contract and Gaia's server: served by 6.L.
- 6.B's and 6.D's contract lines (the new fields, the gate-step switch, `boardDocumentChanges`, `leftDialogs`,
  `boardDocumentsCommit`, the new commands and `write-board-document`): carried by 6.E and 6.K.
- 6.F's Instructions row and the names the instructions deliver, from 6.K's source: filled by 6.J.
- 6.I's screens connected to edit mode, view mode and the panel buttons, with their classes and artboards: 6.J.
- 6.N's page side (current step, the ticket's pipeline, `deliveringHookId`, `madeFrom`, the code change with commit
  makers and the diff, `bringUpGates`): built by 6.O. Stage 5's items 20 to 22 with it.

## Left open

### Forge

1. **A file agent other than the spec's and plan's** can read its file and answer but cannot change it: `document
   propose`, `ready` and `ask` are refused, `HatchInbox.ts` holds only the spec's and plan's agents' requests to the
   turn's end, `MoveOffers.ts` and `JobControls.ts` still offer it the job-level stop and message, and a hook's file
   text is not held by the board (6.P; `lines/6-P-unowned.md` items 1 to 3). Owner: **9.A**.
2. **A relayed `pipeline write` has no main line reading**: `HatchInbox.ts`'s relayed context has no
   `mainBoardDocumentOf`, so the write is refused (6.D, 6.G; `lines/6-D-unowned.md`). Owner: **9.A**.
3. **A copy committed while the main checkout is on another branch** is not read until the checkout shows it
   (`InstructionFiles.stepInstructionsReadingOf`; 6.A, 6.M; `lines/6-A-to-6-M.md` item 3, `lines/6-M-to-6-G.md`).
   Owner: **9.A**.
4. **Duplicated names**: the six copies' file names in `InstructionFiles.AGENT_INSTRUCTION_FILES` and
   `BoardDocuments.INSTRUCTIONS_FILE_NAMES_OF_STEPS`; `CopyableAgentStep` in `Pipeline.ts` and `AgentInstructions.ts`
   (keep `Pipeline.ts`'s); `GateStatistics.ts`'s own `GateStatisticsOfGate` beside the domain's
   `GateStatisticsFacts`; `BoardDocuments.hookInstructionsPathOf`'s old export (6.M, 6.L, 6.D). Owner: **9.A**.
5. **Copies (6.D's line to 6.M)**: a copy already on the main line cannot be written, and the commit cannot remove a
   file other than by the recorded staging 6.C took (`lines/6-D-to-6-M.md`). Owner: **9.A**.
6. **A prepare step's typical time**: `GateStatistics.ts` counts gates only; the Prepare section shows the step's
   newest run (6.L, 6.I; `lines/6-L-unowned.md` item 2). Owner: **9.A**.
7. **The log**: `pipeline-step-ran` names a gate by its run name, so a renamed gate's earlier runs are not counted
   (6.H); a gate that could not run is not logged `cannot-run`, a contract change (`lines/6-C-unowned.md` item 4); the
   log's other choices in `lines/6-H-to-6-C.md` items 4, 5 and 8 stay as they are. Owner: **9.A** with 9.C.
8. **A ticket's gate steps from its own version**: 6.C reads only the count and the halt from the ticket's pipeline;
   the switch, the gates a run runs, the green's phase hash and the next gate step are the applied version's
   (`lines/6-C-unowned.md` item 8). Owner: **9.A**, with the owner where two versions place different gates.
9. **Who applied a commit no version made**: `BoardDocumentVersions.applierOf` serves `{by: 'commit', commit}` with no
   author and no time; Gaia reads "committed outside a version" (6.D, 6.K, 6.N, 6.J; `lines/6-C-unowned.md` item 3).
   Owner: **9.A**, with the recording by 9.C.
10. **A board document's change in the draft** records no edit kind and no row (`lines/6-D-to-6-K.md` item 6), and an
    unknown board document or commit answers a bare 404 `not-found` with no refusal of its own
    (`lines/6-K-unowned.md` item 5). Owner: **8.D** for the row, **9.A** for the refusal.
11. **A left dialog's `unsavedEdit`** is stored as an unchecked object with a known edit kind, to avoid an import
    cycle (6.B, a recorded reading). No command keeps or drops a left dialog beyond 6.D's reserved hook id. Owner:
    **8.E**, with "Write" from an unsaved "Add a hook" (6.J; `lines/6-J-unowned.md` item 5).
12. **The pipeline agent beside a board document**: forge serves no command that starts or messages it there; Gaia
    shows "Not started" (6.K, 6.J; `lines/6-K-unowned.md` item 6, `lines/6-J-unowned.md` item 6). The agent's own
    instructions do not mention `pipeline write` (6.D). Owner: **8.B**.
13. **The stored `callBudget` of a red handoff** (`TargetCatchUps.ts`) is read by nothing; it stays in the stored
    format. The monitor's `callBudget` should read the job's bound in turns (`lines/6-G-to-6-N.md` item 1). Owner:
    **9.A**.
14. **Board methods**: a method that names a ticket's place in the flow, in place of
    `standingOfTicketFile(ticketId, 'meta.json').positionRowId`, and named methods in place of the two request fields
    (`lines/6-N-to-6-C.md` item 3, `lines/6-D-to-6-C.md` item 1). Keep `JobGateRuns.gateRunManifestFileOf` and
    `stepVerdictFileOf` when the file next changes. Owner: **8.A**.
15. **Smaller lines of 6.A** (`lines/6-A-unowned.md`): the unused `instruction-file-changed` Customs reason (9.A), the
    `NoticeWordingUtil` wording and the `InstructionsReadWriter` docblock (9.B), and the instruction-file git
    scenarios that lost their V11 cases (9.C).
16. **Unowned files 6.B, 6.H, 6.K and 6.N changed or need**: `TrackerPipeline.spec.ts` (proposed 6.D, not taken),
    `@types/JobGateRun.ts`, `@types/BuildJobObservation.ts`, `GateProfileVocabulary.ts` and the specs in
    `lines/6-H-unowned.md`; `HephaestusServer.ts`, `JobLiveFactsReader.ts`, `CodeApprovalGitReads.ts` and Gaia's server
    files in `lines/6-K-unowned.md` and `lines/6-N-unowned.md`. Owner: the file's next changer, else **9.A**.

### Recordings and end to end (9.C)

17. **A Ticket step agent's turn through the DrivePass**: the snapshot place `document-agent/001-ticket.md` is not
    recorded (6.P, `lines/6-C-unowned.md` item 1).
18. **A constitution changed between a launch and its resume**: a recorded flow stage (6.G, `lines/6-C-unowned.md`
    item 2); unit specs cover it.
19. **New git call shapes**: `git add -- <removed path>` with a removed path's missing blob as its own case (6.M); the
    code change's `git diff ... refs/heads/<target>...<commit> --` (6.N, `lines/6-N-to-6-C.md` item 2); the author of
    a commit no version made (item 9).
20. **The landing after a new sign-off where the main line moved** (`lines/5-I-unowned.md` item 7,
    `lines/6-C-unowned.md` item 6).
21. **Recordings not retaken** whose answers should be unchanged: `cli__hephaestus__routes` (6.E) and Gaia's
    `hephaestus-fetch-ticket-documents` (6.P). No recording runs a gate 30 times; the mapper specs cover it (6.L).
22. **The [179] case of a draft holding a model for a fixed agent** has no spec; no draft reaches the launch (6.G).

### Documents (9.B)

23. **`docs/glossary.md`** names `<data>/briefs/defaults/` in its "installed brief", "instruction file" and "role
    brief" entries, and says lines stop at 15 minutes; it is 60 since 6.H (6.M, 6.C).
24. **`docs/operations/runbook.md`** names `RED_HANDOFF_RESUMES_BEFORE_PARKING` and lacks
    `parked:gate-halts-for-you` (`lines/6-C-unowned.md` item 7).

### Gaia

25. **Page files changed only to compile** in other packages' rows, accepted by the merges that followed: 6.E's
    `PipelineFixture.ts`, `ViewModeModel.spec.ts`, `CodeApprovalModel.spec.ts`; 6.L's five fixtures and specs; 6.K's
    five; 6.F's `TicketArtifactsView.hookWait.dom.tsx` and the TK8-said-no state. Owner: **9.D** for a last look.
26. **The ticket form's "Hooks" block** (`TicketHooksModel.ts` with `TicketOverviewModel.ts` and
    `TicketMovesByHandModel.ts`) reads a passed hook point's list and names from the applied version (6.O;
    `lines/6-O-unowned.md` item 1). Owner: **9.D**.
27. **`HookWaitFixture.ts`** reports the wrong current step for a hook wait; `ArtboardScreens.tsx` corrects it for TK8
    and TK8-said-no (`lines/6-O-unowned.md` item 2). Owner: **9.D**.
28. **SU5b, the Gates panel in setup**, needs setup's record draft. Owner: **8.A** and **8.E**.
29. **The old flow view's files**: `AgentStepDialog`, `ReviewStepDialog` and `MergeStepDialog` stay in `dialogs/`
    while setup's design step draws them (6.F); the old gate dialog and gates area (`dialogs/GateDialog*`,
    `ProfileBox.tsx`, `gates/GatesTable*`, `gates/GatesAreaModel*`, `gates/GateRow.tsx`). Owner: **8.E** for the move,
    **9.A** for the removal (`lines/6-I-unowned.md` item 1).
30. **The Ticket step's model and effort** show as text in the step dialog; 6.G launches the Ticket agent with them,
    but Gaia does not yet send them. Owner: **9.D**, to confirm against 6.G's launch.
31. **Files 6.F took for stage 5's leftovers**: `MarkdownEditor.tsx` (next 6.J, taken) and
    `board/flint/FlintSlotHabitats.ts` with `FlintStripSlot.ts` (`lines/6-F-unowned.md`). Owner: **9.D**.

### Argued deviations and readings, no work

- A Delivers entry that a later row reads is refused on Save by forge, not under the row before Save (6.F).
- "Open the diff" folds open in place, not as a page of its own, since `BoardRouter.ts` has no owner (6.O).
- The pipeline agent writing beside an editor uses the existing `pipeline write` verb (6.K).
- The board document's commits carry only `authorName`; who made each commit comes from the code-change route (6.N).
- 6.H and 6.P needed no new git call shapes for their own work; 6.H took no recordings.
- 6.N's scratch clone of the old forge for the versions recording is outside the repository and can be deleted.
- 6.C's own close ran only the five end to end twins; the stage's full `verify:integration` is the one above.
