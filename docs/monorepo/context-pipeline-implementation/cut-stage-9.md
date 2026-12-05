# The cut of stage 9

The packages of stage 9, closing, each with its worktree, branch, dependencies, files and checks, for the workflow that
builds it (`workflows/context-pipeline-stages.js`). A draft of this cut was written while stage 8 built, against
`80846e948`; this is the final cut, checked against the run's branch at stage 8's close (`e800d4741`, after 8.I's merge
`0e289243c`), with the items of [`stage-8-leftovers.md`](stage-8-leftovers.md) and every `lines/8-*` file taken in.
Section 8 records what the check found.

The packages and their goals are the handoff's section 7, stage 9 (9.A to 9.D), with decisions [174] to [183]. The
handoff marks 9.A, 9.B and 9.C "mechanical" and 9.D "review": no package of the stage is "design" or "design, then
build", so no package writes a note first, and no design note exists for the stage. The behaviour the stage still builds
is what the earlier stages handed to it (section 6); each such item rests on the decision its leftovers file names, and
a question no decision settles is a reading in [`run-readings.md`](run-readings.md), "The cut of stage 9". Section 1 of
[`cut-stage-0-1.md`](cut-stage-0-1.md), "How every package runs", binds this stage and is not repeated. Where this cut
and section 2 of `docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected.
Where this cut gives a file a different owner from the handoff, a note or a leftovers file, it says so and argues it
(section 5).

**The handoff's "one after the other" does not hold.** The handoff's table of hot files says that "stage 9 runs its
packages one after the other". User's instruction for this run is to run as much in parallel as the files allow. So the
handoff's four packages are cut into seventeen, and ten of them start at once (section 2). The handoff's goals stay:
9.A's removal is cut by layer (Gaia's page and server, the contract with forge's mappers, forge's record) and by the
behaviour the earlier stages handed to "9.A"; 9.B's documents by app; 9.C's recordings into forge's and the rest; 9.D's
by-eye pass into the pipeline page and the ticket's screens, with a closing package for the files both touch.

**Decision [183] in this stage.** No package of stage 9 adds an agent that works on the code. The agents of a file that
9.H gives moves (the Ticket step's agent, the editing agent of a hook's file) change their file through `document
propose`, never a commit; the pipeline agent that 9.Q tells of an ended benchmark changes no code; and no other launch
is added. So no launch of the stage gets gates of its own, and 4.E's function (`NextGateStepUtil.ts`,
`JobNextGateSteps.ts`, `cli/hephaestus/NextGatesText.ts`) keeps its shape. What changes is its input: 9.J reads the gate
steps of the version a ticket was filed under [176], so the gates each code agent is told as its definition of done
are its own ticket's version's placements, switches and order, and not the applied version's where the two differ
(`stage-6-leftovers.md` item 8, `lines/6-C-unowned.md` item 8). 9.J's specs hold it: a builder of a ticket filed under
version 1 is given version 1's Build gates after version 2 moved a gate, and its green is not judged stale by the sweep.
8.C's end to end already holds the first builder after Apply given version 1's Build gates; 9.N's closing end to end
holds the default case again on the whole route.

**The stage's "End to end" spec** (section 2, "The end to end"): the handoff names none for stage 9. This cut names
`cli/hephaestus/HephaestusDrivePass.closing.spec.ts` with its twin, one ticket on a scratch board from an empty board
through the setup's Apply and every step of the proposed pipeline to its landing; with it every earlier stage's end to
end spec and the frozen route. **9.N owns them, with their twins and `src/testing/DrivePassHarness.ts`, writes the new
one on the merged work of 9.H, 9.I, 9.J, 9.K and 9.Q, and they must pass at S9-N, at S9-A and at the stage's end.**

## 1. What the cut rests on

The handoff's stage 9 was written before stages 0 to 8 were built. This cut follows the code at `e800d4741`:

- **The old record is still read.** `Pipeline` (`src/domain/tracker-model/@types/Pipeline.ts`, line 130) is imported by
  `GatePipelineVerbs.ts`, `BoardPipelineMappingUtil.ts`, `PipelineFile.ts`, `PipelineChangeUtil.ts`,
  `PipelineDefinitionOfPipelineUtil.ts`, `PipelineFromDefinitionUtil.ts`, `PipelineUtil.ts`, `TicketWritingUtil.ts`,
  `InstructionFiles.ts`, the render service's `PipelineFactsAssembly.ts` and `PipelineFlowGraph.ts`, the testing helpers
  `AppliedPipelineBoard.ts`, `BoardFixtures.ts`, `PipelineRecordsOfPipeline.ts`, `StoredPipelineRecords.ts` and
  `testing/HookPointWorld.ts`, and 39 specs. 8.A dropped the setup's readers (`PipelineSetups.ts`,
  `PipelineSetupRecord.ts`, `PipelineSetupApplies.ts`, `PipelineSetupControls.ts`, `PipelineSetupFile.ts`,
  `PipelineAgentSessions.ts`); `PipelineSetupDraftEdits.ts` is gone. The setup record still serves its old `draft` in
  the old shape (`BoardPipelineMappingUtil.setupRecordOf`, `PipelineSetupFacts.draftPipeline`; `stage-8-leftovers.md`
  item 13).
- **The old documents are still served.** The board document carries `pipeline: BoardAppliedPipelineDocument` and
  `pipelineFlow: BoardPipelineFlowDocument | null` (`packages/forge-contracts/@types/ForgeBoardDocument.ts`, lines 103 and
  109), with `pipelineHistory`, `pipelineChoices` and `pipelineAgentDefaults` (lines 117 to 120), built by
  `src/services/render/PipelineFlowGraph.ts` and `PipelineFactsAssembly.ts` through `BoardPipelineMappingUtil.ts`,
  `BoardDocumentAssembly.ts`, `BoardState.ts` and `EventBroker.ts`, and mapped by Gaia's `PipelineMapUtil.ts` (into the
  page's `history`, `choices` and `agentDefaults`), `PipelineDocumentMapUtil.ts`, `VocabularyMapUtil.ts` and
  `BoardDocumentShapes.ts`. On the page, `history` is read only by `live/FlowActivityPanel.tsx` and `choices` only by
  `flow/PipelineFlowModel.ts`, both of the old view; `agentDefaults` is read by the setup's `BillingStepModel.ts` and
  stays.
- **Gaia's old pipeline view is still drawn.** `page/board/views/pipeline/flow/`, `editing/`, `live/` (but
  `ForgeSettings*`, `ForgeBillingModel*` and `PipelineFileDialog.tsx`, which 9.G checks for other readers),
  `apply/ApplyChangesDialog*` with `InFlightNote.tsx`, the old dialogs (`dialogs/AgentStepDialog*`,
  `ReviewStepDialog*`, `MergeStepDialog*`, `GateDialog*`, `ProfileBox.tsx`, `PipelineDialogs.tsx`,
  `PipelineAgentQuestionSender.ts`, which still sends the retired `pipeline-agent-advise`), the old gates area
  (`gates/GatesTable*`, `GatesAreaModel*`, `GateRow.tsx`), the update mode's agent parts
  (`agent-panel/PipelineAgentPanel*`, `AgentStrip.tsx`, `AgentMeter.tsx`, `SetupQuestionForm.tsx`), opened through
  `FlowWorkspace.tsx` and `PipelineView.tsx`'s `FlowScreen`. `PipelineViewModel.screenOf` draws them for a record of
  mode `update` (which forge refuses as retired since 8.A and no longer sends) and for a board with no applied version
  whose old pipeline file reads (`pipelineBoardStateOf('A5')`); no setup draws them since 8.I.
- **Retired kinds and values are kept, refused or entered by nothing**, by "Add beside, remove last": the command kinds
  `merge-accept`, `merge-update`, `ticket-document-*` (with `-approve` and `-effect-read`), `pipeline-agent-advise` (with
  the verb `advise`, `cli/pipeline/AdviseCommand.ts`), `pipeline-update-start`, `pipeline-draft-edit`, `-undo` and
  `-discard`; the values `merging-main` (the contract's `JOB_STATES`), `if-person-approved`, `out-of-date`,
  `plan-out-of-date`, `before-human-code-review` (`MergePlacement`) and the attention kind `merge-accept`; the ticket
  state's key `commit`; the monitor's `callBudget`; the setup's steps `agent` and `design`, its modes `update` and
  `advise`, `SetupEditDocument`, the sources' documents and `draftedFrom` in the contract
  (`BoardPipelineDocuments.ts`, lines 156 to 274); the refusal codes `assistant-`, `agent-`, `tools-` and
  `reach-without-pipeline` (`BoardRefusal.ts`, worded, raised by nothing), the `BoardRefusal` `constitution-moved` with
  its `setupId` (raised by nothing; the stored Apply reason and `ConstitutionCommits`'s refusal of that name stay),
  `command-replaced` and `setup-mode-retired`. Each is listed with its owner in section 6.
- **Gaia's interim documents route** (`src/features/page-server/routes/TicketDocumentsRoute.ts` with its spec, the
  relay `forgeTicketDocuments` in `PageServer.ts`, `src/adapters/page-api/TicketDocumentsDocumentMapUtil.ts`,
  `page/@types/board/TicketDocumentsDocument.ts`, `page/board/api/TicketDocumentsClient.ts`,
  `src/adapters/forge-api/testing/TicketDocumentsRecordings.ts` and the situations of `RecordedAnswers.ts`) still exists
  and has no page reader since 5.K (`lines/5-K-unowned.md` items 3 and 4). Forge's `documents` event
  (`EventBroker.announceTicketDocuments`, `TicketDocumentsAssembly.ts`) was not changed by stage 8.
- **The versions** at `e800d4741`: `@forge/contracts` 7.7.0, forge 7.7 with minimum 7.0, Gaia 4.20 with minimum 4.0,
  `SUPPORTED_FORGE_VERSION` 7.7, `INSTALL_VERSION` 58, `TALOS_PROTOCOL_VERSION` 2
  (`src/domain/talos/constants/TalosProtocol.ts`). Forge 7 is a major not yet released (`docs/reference/hephaestus-api.md`,
  "A major not yet released"), so a removal raises only the minor until the release fixes the numbers.
- **Recordings not retaken since they would differ**: the agent hook in the end to end (`stage-4-leftovers.md` items 1, 2
  and 4), the approval of the code's end to end cases and crash tests (`stage-5-leftovers.md` items 3, 4 and 16), the
  stage 6 shapes (`stage-6-leftovers.md` items 17 to 22), Gaia's recordings of filled forms (`lines/5-N-unowned.md`
  item 5, `lines/6-N-unowned.md` item 5), Gaia's recordings with two forge code-version stamps and the git recording
  retaken after 8.B but not committed (`stage-8-leftovers.md` item 9), and the boundaries with no darwin recording
  (`ToolGuard.ts`, `TrackerIsolation.ts`, `TestRunReport.ts`, item 10). Gaia's one authored recording is `path-chooser`,
  a dialog only a person can answer (`.claude/rules/gaia.md`, "Boundaries").
- **Decisions [174] to [183] against stage 9.** [174] to [182] are built in stages 1 to 6 and 8 and need no package
  here, but for the documents that state them (9.B, 9.F) and the retired readings they replace (9.A, 9.E, 9.G). [176]:
  a ticket's gate steps from its own version, 9.J. [177], [178]: no case beyond stages 4 and 6. [179]: the spec of a
  draft that holds a model for a fixed agent, 9.N (`stage-6-leftovers.md` item 22). [180] to [182]: no case. [183]:
  above.
- **No line is addressed to stage 9 by file name** but `lines/1-J-to-9-A.md`; the items of the leftovers files and the
  `lines/*-unowned.md` that name stage 9, one of its packages, or no owner, are in section 6.

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged, from the run's branch as it is then; packages that
may run at the same time never own the same file. C9 is the run's branch at stage 8's close with this cut committed;
S9-X names the run's branch after package 9.X is merged. A dependency is listed only where the package takes a file or
an input from that package; one it reaches through another is not repeated.

```
C9:  9.B  9.F  9.G  9.H  9.I  9.J  9.K  9.L  9.O  9.Q
9.G, 9.H, 9.I, 9.J, 9.K, 9.L, 9.O, 9.Q ──► 9.E
9.H, 9.I, 9.J, 9.K, 9.Q                ──► 9.N
9.E, 9.N                               ──► 9.A
9.E, 9.F                               ──► 9.D
9.E                                    ──► 9.M
9.A, 9.B, 9.F                          ──► 9.C
9.D, 9.M                               ──► 9.P
```

| Package | Effort | Depends on | Checks after its merge, beyond typecheck and lint |
| --- | --- | --- | --- |
| 9.B Forge's documents and the run's | medium | none | `bun run verify:forge` |
| 9.F Gaia's documents | medium | none | `bun run verify:gaia` |
| 9.G Gaia: the old pipeline view and its documents removed | high | none | `bun run verify:gaia`; every artboard paints in both themes |
| 9.H Forge: the agents of any file, and the moves by hand | high | none | `bun run verify:forge`; the end to end specs of stages 1 to 8; the frozen route in twenty separate runs |
| 9.I Forge: board documents, instructions and their copies | medium | none | `bun run verify:forge`; the end to end specs of stages 6 and 8 |
| 9.J Forge: gate steps by the ticket's version | high | none | `bun run verify:forge`; the end to end specs of stages 1 to 8; the frozen route in twenty separate runs |
| 9.K Forge: attention, red handoffs and retired internals | medium | none | `bun run verify:forge`; the end to end specs of stages 5 and 6 |
| 9.L Gaia: the inbox, the fleet and the settings | medium | none | `bun run verify:gaia` |
| 9.O Gaia: the interim documents route removed | medium | none | `bun run verify:gaia` |
| 9.Q Forge: the gate log, statistics, the asking job and an ended benchmark | medium | none | `bun run verify:forge`; the end to end specs of stages 6 and 8; the frozen route in twenty separate runs |
| 9.E Contract, forge's mappers and Gaia's server | high | 9.G, 9.H, 9.I, 9.J, 9.K, 9.L, 9.O, 9.Q | `bun run verify` |
| 9.N Forge's recordings and the end to end | high | 9.H, 9.I, 9.J, 9.K, 9.Q | `bun run verify:forge`; the stage's end to end and every earlier one, with their twins; the frozen route in twenty separate runs |
| 9.A Forge: the old record and the last retired values removed | high | 9.E, 9.N | `bun run verify`; the stage's end to end and every earlier one; the frozen route in twenty separate runs |
| 9.D The by-eye pass: the pipeline page and the setup | high | 9.E, 9.F | `bun run verify:gaia` |
| 9.M The by-eye pass: the ticket's screens, the shell and the fleet | medium | 9.E | `bun run verify:gaia` |
| 9.C Versions, Gaia's recordings and the last rule lines | medium | 9.A, 9.B, 9.F | `bun run verify` |
| 9.P The by-eye pass closed: the shared page files and the deviations | medium | 9.D, 9.M | `bun run verify:gaia` |

**What runs at once.** Ten packages start at C9. As soon as the six forge and Gaia code packages 9.E reads are in, 9.E
starts, and 9.N as soon as the five forge packages are in: two at a time, side by side. Then 9.A, 9.D and 9.M build
side by side; 9.C after 9.A, and 9.P after 9.D and 9.M, side by side again. Counted with a high package as one and a
half of a medium one, the longest chain is 9.H (or 9.J), 9.E, 9.A, 9.C (high, high, high, medium: five and a half);
9.H, 9.N, 9.A, 9.C is the same, and Gaia's, 9.G (or 9.H), 9.E, 9.D, 9.P, is five and a half too. At the stage's end,
after the last merge, `bun run verify` and `cd apps/forge && bun run verify:integration` run unasked
(`continuation.md` section 4), and a red spec is fixed before the stage closes.

**Why each edge, and why no shorter graph:**

- **Ten at C9.** Each owns a disjoint set of files (section 3): forge's documents (9.B), Gaia's documents (9.F), Gaia's
  old view with the Gaia half of the old documents (9.G), five forge packages cut by the files of the behaviour the
  earlier stages left to "9.A" (9.H, 9.I, 9.J, 9.K, 9.Q), Gaia's inbox, fleet and settings (9.L), and Gaia's interim
  documents route (9.O). None of them removes a contract type or a kind the contract mirrors, so none waits for another.
- **9.E after the eight code packages, not after 9.B or 9.F.** The contract package removes the old documents, the
  retired kinds and values from the contract, forge's `ControlCommand.ts`, forge's mappers, Gaia's server mirrors and
  the page's types at once, since `BoardVocabulary.parity.spec.ts` and `ForgeControlCommandKinds.spec.ts` fail on a value
  that one side lists and the other does not. A type leaves the contract only when no reader is left: Gaia stopped
  reading the old documents (9.G) and the interim route (9.O); forge stopped emitting `merge-accept` (9.K); the inbox and
  the settings stopped naming the old kinds and keys (9.L). The stage's contract additions come from 9.I (the author and
  time of a commit no version made), 9.J and 9.Q (a prepare step's statistics, `cannot-run` as a step's ending, the
  asking job) and 9.H (a move by hand the page shows), each as lines; and `Board.ts`, the refusals, the draft's edit
  files, the log's types, `PageContractVersions.ts`, `ContractVersions.ts` and Gaia's registry pass to it from them.
  The two documents packages own no file 9.E changes: the contract's documents are 9.E's from the start (it reads
  `stage-5-leftovers.md` items 13 and 15 itself), and the rule files' last pass after 9.E and 9.A is 9.C's.
- **9.N after the five forge code packages, beside 9.E.** Forge's recordings are retaken once, after every forge
  package that adds or removes a git or Talos call shape (9.I's main line reading of a copy and the author of a commit,
  9.H's turn of the Ticket step's agent, 9.Q's logged step endings), and the closing end to end drives their merged
  work. 9.N reads no contract type, and at `e800d4741` no file of its row names a document, kind or value 9.E removes,
  so it does not wait for 9.E.
- **9.A after 9.E and 9.N.** The old `Pipeline` type goes only once its last mapper readers, `PipelineFlowGraph.ts` and
  `PipelineFactsAssembly.ts` with the `pipeline` and `pipelineFlow` documents and the setup record's old `draft`, have
  gone in 9.E; and its testing readers (`BoardFixtures.ts`, the end to end specs) are 9.N's until 9.N is merged.
- **Gaia's packages depend only on the contract package they read.** 9.D and 9.M read 9.E's page types (the retired
  kinds gone, the new statistics, the author of a commit, `cannot-run`, the version an Apply stores); they reach 9.G's
  and 9.L's files through 9.E. 9.D also takes `pipeline.md` from 9.F. 9.F, 9.G, 9.L and 9.O depend on nothing.
- **9.C last of forge's chain.** It raises each release version once over the whole stage, retakes Gaia's forge
  recordings from a scratch forge driven past a run with the final forge, changes the installed files with the lines of
  9.A, 9.B and 9.Q, and writes the rule files' and `docs/cli.md`'s last lines (9.B's and 9.F's). It does not wait for
  9.D, 9.M or 9.P: they change no version, no recording, no rule file and no installed file.
- **9.P after 9.D and 9.M.** The two by-eye packages own disjoint files (section 3); 9.P takes the lines each wrote for
  the other's files and 9.M's deviations for `pipeline.md`, so no line is left to the stage's close.
- **No shorter graph was found.** 9.A's removal of the old record cannot run beside 9.E: the record's last readers are
  9.E's mappers until 9.E removes the documents. Splitting 9.E shortens nothing, since the contract's version, its
  registry and its parity specs are one owner's; what of it could move off the chain did (the Gaia half of the old
  documents to 9.G, the interim route to 9.O). 9.N cannot start sooner: a recording taken before 9.H, 9.I or 9.Q would
  be taken again. 9.C cannot run beside 9.A: the installed text names the verbs and options 9.A removes.

**Lines between packages.** A package hands a line to the owner of the file it needs. Where that owner runs beside it,
the line goes to the first package that depends on both and owns the file next: lines of the C9 code packages for the
contract, forge's mappers, Gaia's server, `Board.ts`, the command files, `docs/cli.md`, the refusals, the log's types,
`PageContractVersions.ts` and the rule files go to 9.E; lines of 9.E and 9.N for each other go to 9.A; lines for the
installed files and for the rule files' and `docs/cli.md`'s last pass go to 9.C; lines of 9.D and 9.M for each other's
files, and 9.M's deviations for `pipeline.md`, go to 9.P. A line for a file no later package of this stage owns goes in
`lines/<package>-unowned.md` with the owner it proposes. Each taker's first commit names the lines files it took.

**Rules a package may not make untrue.** `.claude/rules/forge.md` passes 9.E, then 9.A, then 9.C; `.claude/rules/gaia.md`
passes 9.E, then 9.C; `.claude/rules/skills.md` is 9.B's, then 9.C's. No package owns `forge.md` or `gaia.md` at C9: a
C9 package whose change makes one of their sentences untrue rewrites that sentence, and only that sentence, in the same
commit (the one exception to a file's single owner in this stage, so that no commit leaves a rule untrue; a conflict of
two such one-sentence edits is resolved in the merge), and writes the sentences of what it adds as lines to 9.E. 9.B's
corrections of `forge.md` and `skills.md` statements untrue at C9, and 9.F's of `gaia.md` rules 7 and 10, go as lines
to 9.C. 9.D, 9.M and 9.P change no rule file; a sentence they need goes to 9.C if it is still open, else in their
`lines/<package>-unowned.md`.

**Recordings, one at a time.** The workflow runs every `bun run record` and every scratch-forge recording one at a
time, and each package takes its recordings last, after it brought in the run's branch. Forge's git recording
(`src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`), `src/testing/RecordedGit.ts`, the recorded flow
(`RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`, `RecordedGitScenarios.ts`, `FrozenRootTrackerGitCalls.json`),
the Talos recordings with `RecordedTalosStages.ts`, and forge's boundaries with no darwin recording are 9.N's; a C9
package that needs a call shape the recording lacks builds on a spec over its port, keeps every recorded flow of stages
1 to 8 free of the new call (a reading only where the version lists what is read), and hands the shape to 9.N. The route
recording (`cli__hephaestus__routes`) and the Gaia recordings a contract change moves are 9.E's; 9.O removes the
recording of the route it removes. 9.E and 9.N record in the same window, so the workflow orders their recording steps.
9.A takes no recording; if its removal moves one, it retakes that one (it runs after 9.N, beside no recording package).
9.C retakes every Gaia recording and the install recording at the end, from a scratch forge driven past a run.

**The end to end.** 9.N owns, with their integration twins and `src/testing/DrivePassHarness.ts`: a new
`cli/hephaestus/HephaestusDrivePass.closing.spec.ts` with `HephaestusDrivePass.closing.integration.spec.ts`, which walks
one board from empty (no version, no setup record) through the setup's five steps and Apply to version 1, then one
ticket on the route "Spec, then plan" through the Ticket step's agent's turn and a proposal on `ticket.md`, Approve the
spec, Approve the plan, the builder (given version 1's Build gates as its definition of done), an agent hook after the
builder that says no and passes on the next version, a reviewer that fixes its own findings, Approve the code with a
bring-up, and the landing, with the fake agent (`src/testing/FakeAgentAdapter.ts`) on recorded Talos stages and recorded
git; and, beside it, the earlier stages' end to end specs (`HephaestusDrivePass.pipelineRecord.spec.ts`,
`.ticketArtifacts.spec.ts`, `.hooks.spec.ts`, `.approvals.spec.ts`, `.instructionsAndGates.spec.ts`, `.boardSetup.spec.ts`
and `.boardSetupResumed.spec.ts`) with the cases the earlier stages left to the recordings (section 6), and the frozen
table of 0.C (`HephaestusBuildJob.frozenRoute.spec.ts` on `FrozenOneTicketRoute.json`, twenty separate runs, never
`--rerun-each`), amended for the `code bring-up` variants with the reason, as `0C-frozen-table-plan.md` section 7 allows
for a stage that changes the route ("8, 9: None" holds for setup only). They drive the merged work of stages 1 to 8 and
of 9.H to 9.K and 9.Q and must pass at S9-N, at S9-A (9.A changes them for its removals only) and at the stage's end.
Their twins run with `verify:integration` at the stage's end. **9.N owns the stage's "End to end" specs, and they must
pass at the stage's end.**

## 3. The stage's shared files and their owners in order

Paths from `apps/forge/` unless they start at the root or at `apps/gaia/`. A file passes from one owner to the next only
along a dependency of section 2. Every path was checked at `e800d4741`; the column "Last before" names the stage 8
package that changed it last, or "none".

| Files | Owners in order | Last before |
| --- | --- | --- |
| `src/domain/tracker-model/Board.ts` | 9.H; then 9.E (the retired kinds' handling); then 9.A | 8.C |
| `src/domain/tracker-model/Playbook.ts`, `Decisions.ts`, `AnsweredQuestions.ts` | 9.Q (the asking job); then 9.A | 6.C |
| The log's types (`@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/` with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `FrozenHephaestusLogDetails.json`, `src/testing/EveryBoardLogRecord.ts`) | 9.Q; then 9.E (the retired kinds logged); then 9.A | 8.C |
| The record: `@types/Pipeline.ts`, `src/adapters/pipeline/PipelineFile.ts`, `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` with its frozen spec; `utils/PipelineUtil.ts`, `PipelineFromDefinitionUtil.ts`, `PipelineDefinitionOfPipelineUtil.ts`, `PipelineChangeUtil.ts`, `TicketWritingUtil.ts`, `AppliedPipelineUtil.ts` with their specs; `constants/PipelineDefaults.ts` for the old lists only | 9.A (`AppliedPipelineUtil.ts`: 9.J first if its gate reading needs it) | 8.A, 8.H |
| The draft's edit files (`@types/PipelineDraftEdit.ts`, `utils/PipelineDefinitionEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`, `src/domain/tracker-model/PipelineDraftMoves.ts`, `Drafts.ts`, `DraftContents.ts`, `cli/gates/GatePipelineVerbs.ts`); the setup's (`@types/PipelineSetup.ts`, `constants/PipelineSetupVocabulary.ts`, `src/adapters/pipeline/PipelineSetupFile.ts` with `FrozenPipelineSetupProblems.json`, `src/services/control/PipelineSetupControls.ts`, `SettingControls.ts`) | 9.I; then 9.E (the setup's retired values, the stored Apply reason); then 9.A | 8.A, 8.C |
| The command files (`src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`, `cli/constants/JobVerbs.ts`, `cli/pipeline/`), `src/services/control/ControlService.ts`, `docs/cli.md` | 9.E; then 9.A; then `docs/cli.md` 9.C | 8.C |
| The refusals (`src/shared/OperationRefusal.ts`, `src/domain/tracker-model/BoardRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts`, `RefusalDocumentUtil.ts` with their specs, `docs/reference/refusals.md`) | 9.H; then 9.E; then 9.A | 8.C |
| `.claude/rules/forge.md` | 9.E; then 9.A; then 9.C (a C9 package rewrites a sentence its change makes untrue, section 2) | 8.C |
| A file's agent: `src/services/hephaestus/HatchInbox.ts`, `src/services/control/Bouncer.ts`, `DocumentAgentControls.ts`, `src/domain/tracker-model/TicketDocuments.ts`, `Jobs.ts`, `BoardRecords.ts`, `MoveOffers.ts`, `JobControls.ts`, `ArtifactSessions.ts`, `CodeApprovalMoves.ts`, `TicketArtifactMoves.ts`, `@types/ArtifactSession.ts`, `utils/DocumentAgentJobUtil.ts`, `TicketHookPointViewUtil.ts`; `src/services/hephaestus/CodeApprovalAssembly.ts`, `CodeApprovalGitReads.ts`, `TicketArtifactsAssembly.ts`; `cli/tickets/TicketReadingSubcommands.ts`; the ticket's record format (`src/adapters/ticket-records/` and its frozen problems) | 9.H; `Bouncer.ts`, `TicketArtifactsAssembly.ts`, `TicketArtifactMoves.ts` and `DocumentAgentControls.ts` then 9.E; then 9.A for a last look | 8.A, 8.C |
| Board documents and instructions: `src/services/hephaestus/InstructionFiles.ts`, `BoardDocuments.ts` (`src/shared/constants/`), `AgentInstructions.ts`, `BoardDocumentVersions.ts`, `BoardDocumentsReading.ts`, `ConstitutionCommits.ts`, `ConstitutionCommitAirlock.ts`, `src/services/lifecycle/@types/CustomsVerdict.ts`, `src/adapters/instructions-read/InstructionsReadWriter.ts`, `src/domain/tracker-model/@types/BoardDocumentsView.ts`; the wording of `instructions-missing` (`src/shared/monitor/utils/NoticeWordingUtil.ts` with its spec, `cli/HephaestusNoticeWording.ts`, `src/services/hephaestus/@types/HephaestusStateDocument.ts`) | 9.I; `BoardDocumentsView.ts` then 9.E | 8.A, 8.C |
| Gates by the ticket's version: `src/services/hephaestus/JobGateRuns.ts`, `JobNextGateSteps.ts`, `StaleGreenRegates.ts`, `BuildJobPass.ts`'s gating, `GateSettlement.ts`, `AirlockLandings.ts`, `MergedTreeGating.ts`, `JobPreparation.ts`, `@types/JobGateRun.ts`, `@types/BuildJobObservation.ts`; `src/domain/tracker-model/MergeQueueMarks.ts`, `AirlockClaims.ts`, `utils/NextGateStepUtil.ts`; `src/lib/git/RepositoryRootWithoutGit.ts`; `src/adapters/gate-outcome/@types/MergedTreeGate.ts` and `src/shared/Environment.ts` (their "checks line" comments) | 9.J; then 9.A for removals only | 6.C, 6.H, 8.C |
| The gate log and statistics: `src/services/hephaestus/GateStatistics.ts`, `GateRun.ts`, `JobLines.ts`, `GateProfiling.ts`; `src/domain/tracker-model/@types/Job.ts` (`PipelineStepEnding`), `constants/JobStates.ts`, `@types/PipelineFacts.ts`; an ended benchmark's message (`src/shared/@types/ControlContext.ts`, `cli/PipelineAgentWording.ts`, `src/services/control/SetupAgentMessages.ts`) | 9.Q; `@types/PipelineFacts.ts` and `constants/JobStates.ts` then 9.E; then 9.A | 6.L, 8.A, 8.C |
| Attention and red handoffs: `src/shared/monitor/AttentionEntries.ts`, `src/adapters/red-handoff/RedHandoffIngestion.ts`, `src/services/hephaestus/RedHandoff.ts`, `JobResumption.ts`, `TargetCatchUps.ts`, `constants/BuildJobCauses.ts`, `src/services/artifact-storage/TicketCommitRefs.ts`, `src/lib/git/KeptCommitRefs.ts`, `constants/DecisionAndIncidentVocabulary.ts`, `src/adapters/report/ReportSchemas.ts`, `resources/prompts/RedHandoffMessage.md`, `cli/hephaestus/HephaestusWording.ts` | 9.K; then `AttentionEntries.ts` 9.E; `HephaestusWording.ts` 9.A | 8.B (`HephaestusWording.ts`) |
| The contract's files (`packages/forge-contracts/@types/`, `constants/`, `README.md`, `package.json`'s version), `cli/hephaestus/routes/` (`HephaestusRoutes.ts`, `CommandRoute.ts`, `BoardStateReader.ts`), `src/services/hephaestus/HephaestusServer.ts` with its specs, the route recording, `docs/reference/hephaestus-api.md`, `bun.lock` for the contracts' version, forge's mappers (`src/adapters/board-document/utils/`, `src/adapters/board-commands/utils/`, `BoardReadingMappingUtil.ts`), `BoardState.ts`, `BoardDocumentAssembly.ts`, `MonitorSnapshotAssembly.ts` with `testing/fixtures/monitor-v6.json`, `JobLiveFactsReader.ts`, `EventBroker.ts`, `TicketDocumentsAssembly.ts`, `src/services/render/` (`PipelineFlowGraph.ts` removed, `PipelineFactsAssembly.ts` cut), `PagePayloadAssembly.ts`, `src/shared/constants/HephaestusApiContracts.ts`, `BoardVocabulary.parity.spec.ts`, `src/testing/BoardCommandSamples.ts`, `cli/pipeline/AdviseCommand.ts` | 9.E; then the release's versions and `hephaestus-api.md`'s 9.C | 8.D, 8.C |
| Gaia's server's forge side: `apps/gaia/src/adapters/forge-api/` (`utils/PipelineMapUtil.ts`, `utils/VocabularyMapUtil.ts`, `constants/BoardDocumentShapes.ts` and the rest), `src/adapters/page-api/` (`PipelineDocumentMapUtil.ts`, `BoardDocumentMapUtil.ts` and the rest, with `testing/`), `src/shared/@types/board/` | 9.G for the old documents only; then 9.E; then 9.C for the recordings | 8.D |
| Gaia's page contract and versions: `apps/gaia/page/@types/board/`, `page/board/api/`, `src/shared/constants/PageContractVersions.ts`, `ContractVersions.ts`, `GaiaSystemVersions.ts`, `GaiaCompatibilityRegistry.ts`, `SupportedForgeVersions.ts`; `src/lib/forge-client/`; `src/features/page-server/` with `PageServer.ts`; Gaia's forge recordings with `src/testing/RecordedAnswers.ts`; `apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md` | the old documents' page types 9.G; the interim route's files, `PageServer.ts`, `RecordedAnswers.ts` and the registry 9.O; the settings' format in `ContractVersions.ts` and `page/@types/FleetDocument.ts` 9.L; then 9.E; then the versions and the recordings 9.C | 8.D |
| `.claude/rules/gaia.md` | 9.E; then 9.C (a C9 package rewrites a sentence its change makes untrue, section 2) | 8.I |
| Gaia's old pipeline view: `page/board/views/pipeline/flow/`, `editing/`, `live/` (what only the old view reads), `apply/ApplyChangesDialog*`, `apply/InFlightNote.tsx`, the old dialogs (`dialogs/AgentStepDialog*`, `ReviewStepDialog*`, `MergeStepDialog*`, `GateDialog*`, `ProfileBox.tsx`, `PipelineDialogs.tsx`, `PipelineAgentQuestionSender.ts`, and every other file of `dialogs/` only they read), `gates/GatesTable*`, `GatesAreaModel*`, `GateRow.tsx`, `agent-panel/PipelineAgentPanel*`, `AgentStrip.tsx`, `AgentMeter.tsx`, `SetupQuestionForm.tsx`, `agent/AgentChoiceModel.ts` (its start with an agent), `FlowWorkspace.tsx`, `PipelineView.tsx` and `PipelineViewModel.ts` (the `flow`, `editing` and `constitution-edit` screens, the `PIPELINE_SETUP_STEPS` alias), `view/ViewModeModel.ts` and `setup/SetupFrameModel.ts` (the day and month), `page/board/utils/TimeUtil.ts`, `page/board/utils/HookPointNameUtil.ts` (`hookOf`), `page/board/shell/BoardApp.dom.tsx`, `HeaderModel.ts` (the alias), `page/board/flint/FlintSlotHabitats.ts` (the `setup` habitat), `apps/gaia/architecture/CommentRuns.spec.ts` | 9.G; then the pipeline view's files 9.D; the shell's and Flint's 9.M | 8.I |
| Gaia's shared page files: `page/styles/board/pipeline.css`, `page/testing/ArtboardScreens.tsx`, `page/Screens.visual.spec.ts`, `page/testing/SetupArtboards.ts`, the new `page/testing/PipelineArtboards.tsx` and `page/PipelineScreens.visual.spec.ts` (section 4, 9.G), `page/board/testing/PipelineFixture.ts`, `BoardStateFixture.ts`, `page/board/shared/commands/ControlCommandSender.ts` | 9.G (the removal and the move); then 9.E (a removed type's entries); then `pipeline.css`, `PipelineArtboards.tsx`, `SetupArtboards.ts`, `PipelineScreens.visual.spec.ts`, `PipelineFixture.ts` and `ControlCommandSender.ts` 9.D, `ArtboardScreens.tsx`, `Screens.visual.spec.ts` and `BoardStateFixture.ts` 9.M; then all 9.P | 8.I |
| The inbox, the fleet and the settings: `page/board/shell/WaitingOnUserModel.ts` with its spec and `page/board/testing/WaitingOnUserFixture.ts`, `page/board/views/questions/panel/`, `page/views/attention/`, `page/views/fleet/`, `page/shared/utils/FleetDocumentUtil.ts`, `page/@types/FleetDocument.ts`, the settings (`src/shared/@types/GaiaSettings.ts`, `GaiaSettingsDefaults.ts`, `SettingsChoices.ts`, the settings file's adapter and format with `SettingsFile.spec.ts`, `SettingsWriter.spec.ts`, `SettingsFormatUtil.spec.ts`, `GaiaPanelModel.ts`), `src/adapters/page-api/FleetDocumentMapUtil.ts`, the fleet fixtures (`page/testing/fixtures/fleet-*.ts`, `src/adapters/page-api/testing/fleet-snapshot-*.ts`) | 9.L; then 9.E; then 9.M | 8.D, 8.E |
| The pipeline page by eye: `page/board/views/pipeline/` (all but what 9.G removed), `page/shell/GaiaApp.tsx` (Help), `page/lib/design-system/molecules/Menu.tsx` and `Menu.css` (under the library's `CONSTITUTION.md`), `apps/gaia/docs/design/pipeline.md` | 9.D, after 9.E and 9.F; `pipeline.md` then 9.P | 8.E, 8.F, 8.G, 8.I |
| The ticket's screens by eye: `page/board/views/ticket-artifacts/`, `detail-panel/` (`TicketHooksModel.ts`, `TicketOverviewModel.ts`, `TicketMovesByHandModel.ts`), `documents/`, `questions/`, `page/board/markdown-editor/`, `page/board/flint/`, `page/board/shell/` (but `BoardApp.dom.tsx`, 9.G's), `page/board/testing/HookWaitFixture.ts`, `TicketDocumentsFixture.ts`, `page/styles/board/` but `pipeline.css` (`artifacts.css`, `detail-panel.css`, `controls.css`, `shell.css`, `progress.css`, `documents.css`, `conversation.css`, `markdown-editor.css`), the artifact frame, `apps/gaia/docs/architecture.md` (the security review) | 9.M, after 9.E | 8.G, 8.I |
| Forge's documents: `apps/forge/docs/glossary.md`, `concepts/`, `operations/`, `figures/ticket-lifecycle/`, `research/compounding/data-and-improvements.md`, `apps/forge/README.md`; `.claude/rules/skills.md`; `docs/monorepo/context-pipeline.md` (sections 1 and 3 to 11), `hephaestus-talos.md`, `design.md`, `migration.md`, `entities-move.md`, `research/` | 9.B; `skills.md` then 9.C | 8.B (`skills.md`) |
| Gaia's documents: `apps/gaia/docs/design/pipeline.md`, `screens.md`, `board.md`, `tickets.md`, `agent-questions.md`, `apps/gaia/docs/README.md` (the row of `pipeline.md`) | 9.F; then `pipeline.md` 9.D, then 9.P | 8.I |
| Forge's recordings and the end to end: the git recording and the recorded flow (above), `src/testing/RecordedTalosStages.ts`, `src/services/hephaestus/testing/AirlockAnswerSets.ts`, `src/testing/FakeAgentAdapter.ts`, `ExamplePipelineAgent.ts`, `DrivePassHarness.ts`, `BoardFixtures.ts`, `BoundarySpecs.ts`, `src/lib/git/RecordedGitAnswers.integration.spec.ts`, `RecordedGitScenarios.integration.spec.ts`, every `cli/hephaestus/HephaestusDrivePass.*.spec.ts` with its twin, `src/services/hephaestus/CrashMatrix*.spec.ts`, `cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` with `FrozenOneTicketRoute.json`, the recordings of `ToolGuard.ts`, `TrackerIsolation.ts` and `TestRunReport.ts` | 9.N; then 9.A for its removals only | 8.C |
| Install and the release: `cli/constants/InstallVersion.ts`, `cli/FrozenInstalledSurface.json`, `cli/InstalledSurface.spec.ts`, `cli/adoption/` with `FrozenClaudeInstall.json`, `cli/InstalledFiles.ts`, the install recording, the installed text (`skills/`, `resources/templates/Reference.md` and every installed template); `src/domain/talos/constants/TalosProtocol.ts`; `packages/forge-contracts/constants/ForgeSystemVersions.ts` and the contract's `package.json` version for the release | 9.C | 8.B (install), 8.D (versions) |

## 4. The packages

Effort is opus at medium unless marked. Every package is "build" or, for 9.D, 9.M and 9.P, "review, then build what it
finds". Each package's "Owns" adds its own files to its rows of section 3; a file outside them that its change needs
goes, as a line, to the owner section 2 names.

### 9.B Forge's documents and the run's

- Worktree `.claude/worktrees/9-B`; branch `claude/forge-context-pipeline-eb2941-9-B`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (forge's documents). No code file.
- Builds: the handoff's 9.B for forge and the run: `glossary.md`, `concepts/`, `operations/`, the `docs/monorepo/`
  documents, made true against the code at C9, so that no statement that section 2 of the handoff lists as outdated for
  these files remains. In particular:
  - `glossary.md`: the entry "ticket" (a ticket's state and its text, `stage-3-leftovers.md` item 2,
    `lines/2-I-unowned.md` item 11); "Constitution" and "Constitution commit" at `forge/constitution.md`
    (`stage-2-leftovers.md` item 6, `lines/2-C-unowned.md` item 7); "installed brief", "instruction file" and "role
    brief" without `briefs/defaults/` (`stage-6-leftovers.md` item 23, `lines/6-M-unowned.md` item 1); the 60 minutes
    and "could not run" of a line (`lines/6-C-unowned.md` item 5); "checks line" retired, and the row of gate naming
    `NextGateStepUtil` and `{{nextGates}}` (`lines/4-E-unowned.md` item 1); `JobKind` with `agent-hook`, `script-hook`
    and `bring-up`, the outcomes `brought-up-to-date` and `bring-up-abandoned`, and no `merging-main`
    (`lines/5-G-unowned.md` item 5); merge approval, effect readings, call budgets and the gate's stop
    (`cut-stage-5.md`, `cut-stage-6.md` section 6); "merging main" (`stage-5-leftovers.md` item 13); the setup's entries
    for five steps, the pipeline agent beside a board document and Apply's commit (`cut-stage-8.md` section 6).
  - `operations/getting-started.md`, `running-a-board.md` (the constitution's path, the ticket's body sections, the
    setup's five steps) and `runbook.md` (no `RED_HANDOFF_RESUMES_BEFORE_PARKING`; `parked:gate-halts-for-you` and
    `parked:merge-gate-red` in the table of holds, `stage-6-leftovers.md` item 24, `lines/6-C-unowned.md` item 7);
    `concepts/ticket-lifecycle.md` with `figures/ticket-lifecycle/happy-path.png` and `ways-back.png` redrawn
    (`lines/2-E-unowned.md` item 9); `research/compounding/data-and-improvements.md` without `briefs/defaults/`
    (`lines/6-A-unowned.md` item 7).
  - The words of a script's own risks: its secret in its own event log, the line sandbox's network all or nothing, a
    main line copy as text (`stage-4-leftovers.md` item 13), in the glossary's or the operations documents' entry on a
    script hook.
  - `docs/monorepo/context-pipeline.md` sections 1 and 3 to 11 made true against section 2 (section 9's stage table
    with stages 7 and 8 as built, `cut-stage-8.md` section 6); `docs/monorepo/hephaestus-talos.md`: its opening and its
    "today", decisions 29, 36 and 37 against [143], and its storage paragraph against [173]; `design.md`,
    `migration.md`, `entities-move.md` and `research/monorepo-entities/strategy.md` marked as background where they
    contradict [139]; `research/context-pipeline/concept.html` marked older than section 2.
  - `.claude/rules/skills.md` made true at C9.
- Takes: none addressed by name.
- Hands: lines to 9.C for `docs/cli.md` (the documents endpoint and the unreadable session record,
  `lines/5-J-unowned.md` item 2, `stage-5-leftovers.md` item 13; "The pipeline agent" with the beside-document prompt,
  no setup facts and the next gate, prepare step and hook ids, `stage-8-leftovers.md` item 11, `lines/8-B-unowned.md`
  item 2), for `.claude/rules/forge.md`'s statements untrue at C9, and for the installed text
  (`resources/templates/Reference.md` and `FrozenClaudeInstall.json` that still mention merging main,
  `stage-5-leftovers.md` item 13). 9.C applies what 9.E and 9.A have not already made true.
- Decisions: [123], [139], [140], [143], [173], [174] to [183] as stated in the documents.
- Done when: no statement that section 2 of the handoff lists as outdated is still in a file of 9.B's row; the glossary
  and the operations documents name no `briefs/defaults/`, no checks line, no `CONSTITUTION.md` at the root, no merge
  accept, no `merging-main`, no 15 minutes, no sixth setup step; `bun run verify:forge` is green.
- Tests: the documents' own link checks where they exist.

### 9.F Gaia's documents

- Worktree `.claude/worktrees/9-F`; branch `claude/forge-context-pipeline-eb2941-9-F`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (Gaia's documents). No code file.
- Builds: the handoff's 9.B for Gaia's design documents. `pipeline.md`: its header no longer says "Nothing here is
  built" (`stage-5-leftovers.md` item 15), its "Built in" and "Held by" lines name the forge and Gaia versions that
  built each part, "Not built yet" removed, `review-dark.md` corrected to `dark-mapping.md`, "Held for the owner", and
  each answered open point taken out of "Open, for the owner" (its points 1 to 7, settled by [139], [163] and [171],
  handoff section 2); its Entities step (SU3, "Six steps"), level rail, entity and track levels and Mono screens as
  decision [139] leaves them (`lines/0-E-unowned.md` item 1, `stage-1-leftovers.md` item 9, `cut-stage-8.md` section
  6); the four dark colour points settled by [163] and [171] (`lines/1-H-unowned.md` item 1); the dark `--link` as
  built, `#ff914c`, an argued exception beside [171] (`lines/1-H-unowned.md` item 3; a reading); [58]'s "Editing a copy
  of version N" against the specification's "Draft · from version N" (`lines/1-J-unowned.md` item 1). `screens.md`
  (B1 "In setup" and the rail's row, checked after 8.I's rewrite), `board.md`, `tickets.md` and `agent-questions.md`
  made true, with the route by file name `documents/ticket/<id>/file/<fileName>` (`lines/5-K-unowned.md` item 2);
  `apps/gaia/docs/README.md`'s row of `pipeline.md`.
- Takes: none addressed by name.
- Hands: lines to 9.C for `.claude/rules/gaia.md` rules 7 and 10 (the handoff's numbers; at C9 rule 7, "The server binds
  `127.0.0.1` only", with its diagram, and rule 10, "Colour lives only in tokens"); lines to 9.D for a deviation the
  documents' pass finds in a painted screen.
- Decisions: [58], [82], [111], [139], [141], [155] to [157], [163], [171].
- Done when: no statement that section 2 of the handoff lists as outdated is in a file of 9.F's row; `pipeline.md` has
  no "Nothing here is built", no "Not built yet", no `review-dark.md`, no answered open point and no Entities step;
  `bun run verify:gaia` is green.
- Tests: none beyond verify, since no code changes.

### 9.G Gaia: the old pipeline view and its documents removed

- Worktree `.claude/worktrees/9-G`; branch `claude/forge-context-pipeline-eb2941-9-G`; cut from C9. Depends on nothing.
  Effort **high** (the old view across forty files, the page's and the server's old documents, the shared page files'
  move).
- Owns: its rows of section 3 (Gaia's old pipeline view); the shared page files first in the stage; Gaia's server's
  forge side and the page's types for the old documents only.
- Builds: the handoff's 9.A for Gaia:
  - **The old view goes** with everything only it reads: `flow/` (with `PipelineFlowEditSender.ts`, which sends
    `pipeline-update-start`), `editing/`, `live/`'s old flow (`LivePipelineModel`, `MinimalPipelineNote`,
    `FlowActivityPanel`, `LiveFooter`; `ForgeSettings*`, `ForgeBillingModel*` and `PipelineFileDialog.tsx` stay where
    another view reads them, moved beside their reader if `live/` empties), `apply/ApplyChangesDialog*` and
    `InFlightNote.tsx`, the old dialogs with `PipelineAgentQuestionSender.ts`, the old gates area, the update mode's
    agent parts (`PipelineAgentPanel*`, `AgentStrip.tsx`, `AgentMeter.tsx`, `SetupQuestionForm.tsx`) with
    `PIPELINE_AGENT_FLINT_LABEL` and `FLINT_SLOT_HABITATS.setup`, `AgentChoiceModel`'s start of a setup with an agent,
    `FlowWorkspace.tsx`, `PipelineView.tsx`'s `FlowScreen`, `screenOf`'s `flow`, `editing` and `constitution-edit`
    screens, the board shell's spec that expects the live flow and the boards of `pipelineBoardStateOf('A5')`
    (`lines/1-I-unowned.md` item 4), `HookPointNameUtil.hookOf` with its spec case (`lines/6-O-unowned.md` item 3), their
    classes in `pipeline.css`, their artboards, fixture entries and visual cases (`stage-8-leftovers.md` item 14,
    `lines/8-I-unowned.md` items 2 and 6, `lines/8-F-to-8-I.md` item 6, `lines/1-J-to-9-A.md`,
    `stage-1-leftovers.md` item 7, `stage-6-leftovers.md` item 29, `lines/6-I-unowned.md` item 1). A board with no
    applied version and no setup record opens the setup's welcome, whatever its old pipeline file holds. The edit mode's
    dialogs of `dialogs/steps/` and `dialogs/gates/`, `gates/GatesPanel*` and their classes stay
    (`lines/6-J-unowned.md` item 4); `apply/ChangeList*` with `ChangeListModel.draftChangeRowNamesOf` stays for 9.D
    (`stage-8-leftovers.md` item 16).
  - **The Gaia half of the old documents**: the page's types of the old applied `pipeline`, the flow documents,
    `history` and `choices` (`page/@types/board/BoardPipelineDocuments.ts`, `src/shared/@types/board/BoardPipeline.ts`)
    and Gaia's mapping of them (`PipelineMapUtil.ts`, `PipelineDocumentMapUtil.ts`, `VocabularyMapUtil.ts`'s
    `pipelineHistoryKind`, `BoardDocumentShapes.ts`), and the page's and the server's reading of the setup record's old
    `draft` (`stage-8-leftovers.md` item 13); `agentDefaults` stays (the setup's `BillingStepModel.ts`). Gaia stops
    reading what forge still serves; the contract keeps it until 9.E.
  - **Small removals of stage 8** (`stage-8-leftovers.md` item 15): the `PIPELINE_SETUP_STEPS` alias once
    `HeaderModel.ts` reads `SETUP_STEPS`; the day and month of a stamp once, as `TimeUtil.dayAndMonthTextOf`, read by
    `ViewModeModel.ts` and `SetupFrameModel.ts` (`lines/8-E-unowned.md` item 5, `lines/8-I-unowned.md` item 3);
    `CommentRuns.spec.ts`'s reference patterns widened to an artboard's mark of two letters (`SU0`, `ED8`, `PV1`) with
    `ArtboardScreens.tsx`'s "ED3 and ED7" docblock reworded (`lines/8-I-unowned.md` item 5).
  - **The shared page files split for the by-eye pass**: the pipeline's view and edit artboards
    (`PIPELINE_VIEW_SCREENS`, `PIPELINE_EDIT_SCREENS`, `BOARD_DOCUMENT_SCREENS` and their helpers) move from
    `ArtboardScreens.tsx` to `page/testing/PipelineArtboards.tsx`, beside `SetupArtboards.ts` and `TrackArtboards.tsx`,
    and their visual cases with the setup's from `Screens.visual.spec.ts` to `page/PipelineScreens.visual.spec.ts`, moved
    as they are, so that 9.D and 9.M own disjoint files (a reading).
- Takes: `lines/1-J-to-9-A.md` (named 9.A; the removal of Gaia's page is 9.G's, section 5).
- Hands: lines to 9.E naming each forge contract field and page kind no Gaia reader reads after 9.G (`pipeline`,
  `pipelineFlow`, `pipelineHistory`, `pipelineChoices`, the setup record's old `draft`, `pipeline-update-start`,
  `pipeline-agent-advise`), and the `gaiaBoard` page contract version to raise; the sentences of `gaia.md` it adds.
- Decisions: [46], [58], [92], [139].
- Done when: no file under `page/` imports a removed file; a search finds no `FlowScreen`, `FlowWorkspace`,
  `PipelineFlowModel`, `EditingAside`, `ApplyChangesDialog`, `FlowActivityPanel`, `AgentStepDialog`,
  `ReviewStepDialog`, `MergeStepDialog`, `GateDialog` (outside `dialogs/gates/`), `ProfileBox`, `GatesTable`,
  `GatesAreaModel`, `PipelineAgentQuestionSender`, `AgentStrip`, `pipelineBoardStateOf('A5')` or `PIPELINE_SETUP_STEPS`
  in `apps/gaia`; no Gaia file maps `pipelineFlow` or `pipelineHistory`; every artboard still paints in both themes from
  its new file; `bun run verify:gaia` is green.
- Tests: the board shell's spec on a board with no record; `PipelineViewModel.spec.ts`; the server's mapping specs; both
  visual specs.

### 9.H Forge: the agents of any file, and the moves by hand

- Worktree `.claude/worktrees/9-H`; branch `claude/forge-context-pipeline-eb2941-9-H`; cut from C9. Depends on nothing.
  Effort **high** (a file agent's moves, the record's format, the Hatch's hold, a moved approval).
- Owns: its row of section 3 (a file's agent); `Board.ts` and the refusals first in the stage.
- Builds:
  - **The agent of any file** (`stage-6-leftovers.md` item 1, `lines/6-P-unowned.md` items 1 to 3): `document propose`,
    `ready` and `ask` reach the agent of any markdown file of a ticket, the Ticket step's agent and the editing agent of
    a hook's file among them (`Jobs.liveDocumentAgentOf` reads `DocumentAgentJobUtil.isDocumentAgent`; `Bouncer.ts`'s
    `DOCUMENT_AGENT_ROLES` beyond the spec's and the plan's agents); the text of the file's versions is held as the
    spec's are (`BoardRecords`'s `documentTextsToRead`); an editing agent's edit is a version stamped `edit-session`;
    `HatchInbox.ts` holds any file agent's requests to its turn's end, so Customs judges its snapshot before a move
    applies; `MoveOffers.jobOffersOf` and `JobControls.refuseADocumentAgent` offer such an agent no job-level stop or
    message, with a refusal that names the file. Its words: one sentence per refusal in
    `OperationRefusalWordingUtil.ts` and `refusals.md`.
  - **A move by hand past Approve the spec or Approve the plan** (`stage-5-leftovers.md` item 5,
    `lines/5-I-unowned.md` item 7): a new entry kind of the ticket's record, read as the document's approval, with the
    record's format raised once and its frozen problems retaken; the rule of the offer moves from
    `CodeApprovalAssembly.ts` to `MoveOffers.ts`.
  - **The view's standings required, and `ticket show` prints the moves by hand** (`stage-5-leftovers.md` item 6):
    `TicketHookPointViewUtil.ts`'s `standings` is required; `TicketReadingSubcommands.ts` prints each move offered.
  - **A bring-up stopped with no session** ends `bring-up-abandoned` with cause `stopped-by-user`, its branch reset as
    an abandoned bring-up's (`stage-5-leftovers.md` item 8, `lines/5-G-unowned.md` item 9); its ticket is not held (a
    reading).
  - **The markdown predicate once** (`lines/5-J-unowned.md` item 7; `MARKDOWN_FILE_PATTERN` is still in both files):
    `ArtifactSessions.ts` exports it and `TicketArtifactsAssembly.ts` reads it. **`ArtifactSession.ts`'s docblock** of
    the message source `board` (`lines/5-L-unowned.md` item 3).
  - **`refusals.md`**: `delivery-still-read` and format 9's refusal added (`stage-5-leftovers.md` item 13), and every
    summary count made to match its table (`stage-8-leftovers.md` item 12); each later owner keeps the counts true.
- Takes: none addressed by name.
- Hands: lines to 9.E for the contract (a file agent's refusal reaches Gaia as forge's sentence, `ForgeRefusalDocument`,
  so no shape is expected; a new move kind in `movesByHand` if the page must show it; a log record of the new move if
  one is wanted), for `forge.md`'s new sentences and for `docs/cli.md` (`ticket show`, the new refusals); lines to 9.N for
  the closing spec's turn of the Ticket step's agent and for any git or Talos call shape the file agent's proposal
  makes.
- Decisions: [33], [109], [112], [128], [129], [149], [150], [180].
- Done when: the Ticket step's agent and a hook file's editing agent each propose a change of their file, mark it
  ready and ask a question, and are offered no job-level stop; a move by hand past Approve the spec is offered and
  recorded; `ticket show` prints the moves; a sessionless bring-up stopped by User ends `bring-up-abandoned`; the
  markdown predicate is defined once; the end to end specs of stages 1 to 8 and the frozen route stay green; `bun run
  verify:forge` is green.
- Tests: `DocumentAgentControls.spec.ts`, `Bouncer` and `HatchInbox` specs, `MoveOffers` and `JobControls` specs with a
  file agent and a sessionless bring-up, the ticket record's frozen problems, `TicketReadingSubcommands` spec.

### 9.I Forge: board documents, instructions and their copies

- Worktree `.claude/worktrees/9-I`; branch `claude/forge-context-pipeline-eb2941-9-I`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (board documents and instructions); the draft's edit files and the setup's files first in
  the stage; the git module it adds the author's `log` to.
- Builds:
  - **A copy read from the main line** (`stage-6-leftovers.md` item 3): `InstructionFiles.stepInstructionsReadingOf`
    reads a board's copy through the main line's reading (`MainLineReads`), as the constitution is read, so a copy
    committed while the main checkout is on another branch is read at the next launch. Only a step whose version lists a
    copy reads one, so no recorded flow of stages 1 to 8 makes a new call.
  - **One name for each fact** (`stage-6-leftovers.md` item 4): the six copies' file names once
    (`InstructionFiles.AGENT_INSTRUCTION_FILES` reads `BoardDocuments.INSTRUCTIONS_FILE_NAMES_OF_STEPS`);
    `CopyableAgentStep` only in `Pipeline.ts` (`AgentInstructions.ts` imports it; `Pipeline.ts` does not change);
    `BoardDocuments.hookInstructionsPathOf`'s old export removed.
  - **Copies** (`stage-6-leftovers.md` item 5, `lines/6-D-to-6-M.md`): a copy already on the main line is written as a
    change of it, and the draft's commit removes a returned copy through the commit's own staging
    (`ConstitutionCommits.ts`), not only through the recorded staging.
  - **Who applied a commit no version made** (`stage-6-leftovers.md` item 9, `lines/6-C-unowned.md` item 3,
    `lines/6-K-unowned.md` item 4): `BoardDocumentVersions.applierOf` serves `{by: 'commit', commit, author, at}`
    (`BoardDocumentsView.ts`) from `log -1 --format=%an%x00%ae%x00%cI <commit> --`, on a spec over the git port.
  - **`instruction-file-changed`** leaves `CustomsVerdict.ts` (`lines/6-A-unowned.md` item 3).
  - **A refusal inside an edit with its place** (`lines/5-E-unowned.md` item 2, `stage-5-leftovers.md` item 11's second
    half): `PipelineDefinitionEditUtil.definitionAfterEdit` returns the definition it made beside its refusal, so the
    route can place `delivery-still-read` inside a moved or saved hook.
  - **`instructions-missing` worded** as a launch refused for an instructions document, a constitution, or a main line
    git cannot read, in `NoticeWordingUtil.ts`, `cli/HephaestusNoticeWording.ts` (line 66) and
    `HephaestusStateDocument.ts`'s comment (line 23), with the spec planting no `briefs/defaults/`
    (`lines/6-A-unowned.md` item 6); `InstructionsReadWriter.ts`'s docblock names the full SHA-256 (item 5).
  - A last look at the stage 8 files of its rows that 8.A and 8.C took (`lines/8-A-unowned.md` item 2's
    `InstructionFiles.draftConstitutionOf` and `BoardDocumentsReading.ts`; `lines/8-C-unowned.md` items 2 and 3).
- Takes: none addressed by name.
- Hands: lines to 9.E for the contract's author and time of a commit no version made (and Gaia's "committed outside a
  version" with its author, which 9.D draws), for `CommandRoute.editedDefinitionOf`'s place, for the worded refusal of a
  board document's commit of no version (`unknown-board-document-version`, `stage-6-leftovers.md` item 10,
  `lines/6-K-unowned.md` item 5), and for `forge.md`; lines to 9.N for the git call shapes (the author's `log`, the main
  line's reading of a copy).
- Decisions: [112], [132], [134], [173], [177], [178].
- Done when: a copy committed while the main checkout is on another branch is read at the next launch; each named fact
  has one reference; a copy already on the main line can be written and a returned copy removed; `applierOf` names the
  author and the time; no file names `instruction-file-changed`; a refused hook edit carries the definition it made;
  `instructions-missing` names its three causes; `bun run verify:forge` is green, with the end to end specs of stages 6
  and 8.
- Tests: `InstructionFiles` and `BoardDocuments` specs, `ConstitutionCommits` specs, `BoardDocumentVersions.spec.ts` on
  the git port's answers, `PipelineDefinitionEditUtil.hooks.spec.ts`, `NoticeWordingUtil.spec.ts`.

### 9.J Forge: gate steps by the ticket's version

- Worktree `.claude/worktrees/9-J`; branch `claude/forge-context-pipeline-eb2941-9-J`; cut from C9. Depends on nothing.
  Effort **high** (two versions placing different gates, the green's phase hash, the sweep, every reader of the applied
  gates).
- Owns: its row of section 3 (gates by the ticket's version).
- Builds:
  - **A ticket's gate steps from its own version** [176] (`stage-6-leftovers.md` item 8, `lines/6-C-unowned.md` item 8):
    the switch, the gates a run runs, the green's phase hash, `greenIsCurrent` (`MergeQueueMarks.ts`), the run's
    manifest, the merge's and the landing's gates (`AirlockClaims.ts`, `GateSettlement.ts`, `AirlockLandings.ts`,
    `MergedTreeGating.ts`, `StaleGreenRegates.ts`, `BuildJobPass.ts`) and `NextGateStepUtil` read the version the ticket
    was filed under (`Board.pipelineOfTicket`, which exists), so a green of a ticket filed under another version is not
    judged stale every sweep, and each code agent's gates of [183] are its ticket's. Where the applied version places a
    gate the ticket's does not, the ticket's version decides (a reading). 9.J changes no caller of
    `JobNextGateSteps.nextGateStepOfJob` (`JobResumption.ts` is 9.K's) and no line of `Board.ts`: a facade method it
    lacks, or `Board.reviewIsSetFor`'s reading, is a line to 9.E.
  - The "checks line" comments of `MergedTreeGate.ts` and `src/shared/Environment.ts` read "gate line"
    (`lines/4-E-unowned.md` item 1).
  - `JobPreparation.worktreeGitFolderOf` moved behind the git boundary as
    `RepositoryRootWithoutGit.worktreeGitFolderWithoutGit` (`lines/6-H-unowned.md` item 4, still open at `e800d4741`).
- Takes: none addressed by name.
- Hands: lines to 9.E for `Board.ts` and `forge.md`; lines to 9.N for a crash or end to end case of a ticket filed
  under an older version.
- Decisions: [43], [52], [107], [172], [176], [183].
- Done when: a ticket filed under version 1 runs version 1's gate steps after version 2 changed them, its builder is
  told version 1's Build gates, and its green is not judged stale; no reader of a ticket's gates reads the applied
  version's in its place; the end to end specs of stages 1 to 8 and the frozen route stay green; `bun run verify:forge`
  is green.
- Tests: `NextGateStepUtil` and `JobNextGateSteps` specs over two versions; `StaleGreenRegates.spec.ts`;
  `MergeQueueMarks` and `AirlockClaims` specs over two versions.

### 9.K Forge: attention, red handoffs and retired internals

- Worktree `.claude/worktrees/9-K`; branch `claude/forge-context-pipeline-eb2941-9-K`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (attention and red handoffs); `HephaestusWording.ts` first in the stage.
- Builds:
  - **Attention** (`stage-5-leftovers.md` item 7, `lines/5-O-unowned.md` item 1): forge emits `code-asked-again` and
    `bring-up-stalled`, which the contract declares, and a ticket at Approve the code is the `sign-off` entry of the
    approval it waits for, not "Accept": `AttentionEntries.ts` no longer makes `merge-accept` (`mergeAcceptEntryOf`; a
    reading).
  - **Red handoffs** (`lines/4-H-unowned.md` item 4, `lines/5-G-unowned.md` items 2 and 3, `stage-4-leftovers.md`
    item 11, `stage-5-leftovers.md` item 14): `RedHandoffMessage.md`'s last sentence filled per job kind (a build or a
    review parks the ticket for User; a hook with "May change the code" could not run and the ticket waits at its hook
    point; a bring-up is abandoned), in ASD-STE100; the red handoff kind `merge-conflict`, written by nothing, leaves
    `RedHandoffIngestion.ts`, `RedHandoff.ts`, `JobResumption.ts` and `HephaestusWording.ts`, with the stored format's
    change; the stored `callBudget` of a red handoff, read by nothing, leaves `TargetCatchUps.ts` and the stored format
    (`stage-6-leftovers.md` item 13).
  - **Retired internals** read by nothing: `reReviewFailed` in `BuildJobCauses.ts` (`lines/5-G-unowned.md` item 4; the
    Airlock's own cause in `AirlockCauses.ts` stays); `TicketCommitRefs.keepUnkeptCommits` with its spec cases, and
    `KeptCommitRefs.keptRefsUnder` if nothing else reads it (`lines/5-I-unowned.md` item 8);
    `QUESTIONS_SECTION_HEADING` (`stage-2-leftovers.md` item 5); the unused effect-reading report schema in
    `ReportSchemas.ts` (`stage-5-leftovers.md` item 10).
- Takes: none addressed by name.
- Hands: lines to 9.E for `merge-accept` out of the contract's attention kinds and Gaia's (no forge value maps to it
  after 9.K), and for `forge.md`; lines to 9.N for the git shapes of the kept refs that go.
- Decisions: [53], [65], [116], [129], [130], [147].
- Done when: forge emits `code-asked-again` and `bring-up-stalled` where their cause holds and no `merge-accept`; the red
  handoff's message names each job kind's end; no file names `merge-conflict` as a red handoff kind, `reReviewFailed`
  in `BuildJobCauses.ts`, `keepUnkeptCommits`, `QUESTIONS_SECTION_HEADING` or a red handoff's `callBudget`; `bun run
  verify:forge` is green, with the end to end specs of stages 5 and 6.
- Tests: `AttentionEntries` specs; `HephaestusWording` spec of the red handoff per job kind; the red handoff's stored
  format spec; `JobResumption` specs.

### 9.Q Forge: the gate log, statistics, the asking job and an ended benchmark

- Worktree `.claude/worktrees/9-Q`; branch `claude/forge-context-pipeline-eb2941-9-Q`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (the gate log and statistics); the log's types and `Playbook.ts` first in the stage.
- Builds:
  - **A prepare step's typical time** (`stage-6-leftovers.md` item 6, `lines/6-L-unowned.md` item 2): `GateStatistics`
    counts the `pipeline-step-ran` records of `stepKind: 'prepare'` by the step's name, as gates are counted.
  - **One shape of a gate's statistics** (`lines/6-L-unowned.md` item 1): `GateStatistics.ts` names
    `GateStatisticsFacts` in place of its own `GateStatisticsOfGate`.
  - **The gate log** (`stage-6-leftovers.md` item 7): `pipeline-step-ran` names a gate by its id beside its run name, so
    a renamed gate's earlier runs count; a gate that could not run is logged with the ending `cannot-run`
    (`PipelineStepEnding` in `@types/Job.ts`, `constants/JobStates.ts`, `GateRun.stepRunsOf`, `JobLines.stepRunsOfLine`,
    `lines/6-C-unowned.md` item 4); the log's format raised once and its frozen tables retaken. Both are added fields
    and values, so the frozen route stays green without an amendment.
  - **The asking job** (`stage-5-leftovers.md` item 9, `lines/5-I-unowned.md` item 5): `decision-opened` and
    `incident-opened` name the job that asked, optional where Hephaestus opens one (`Decisions.ts`, `Playbook.ts`), so a
    ticket's answered questions name the asking job's kind after the job left the board.
  - **An ended benchmark told to the pipeline agent** (`stage-8-leftovers.md` item 2, `lines/8-B-unowned.md` item 1): a
    `profile-ended` message of the open setup (gate id, phase, ending, time) sent from the hold that ends a profile run
    (`GateProfiling.ts`, `SetupAgentMessages.ts`), typed in `ControlContext.ts`'s `SetupMessage` and worded in
    `cli/PipelineAgentWording.ts`. The start stays User's: the Bouncer still refuses `gate-profile-start` to the agent
    (8.B's reading stands).
- Takes: none addressed by name.
- Hands: lines to 9.E for the contract (a prepare step's statistics beside `gateStatistics`; `cannot-run` in the facts'
  `stepRunTimes`; the asking job's kind on an answered question if the page shows it), for `forge.md` and for
  `docs/cli.md`; lines to 9.C for the skill's sentence on the `profile-ended` message (installed text); lines to 9.N for
  the log's shapes in the closing spec.
- Decisions: [43], [90], [107], [143], [172].
- Done when: a prepare step has statistics; a renamed gate's runs are counted; a gate that could not run is logged
  `cannot-run`; an answered question names its asking job; the pipeline agent of an open setup is told when a profile
  run of its draft ends; the log's frozen tables are retaken with their reason; the end to end specs of stages 6 and 8
  and the frozen route stay green; `bun run verify:forge` is green.
- Tests: `GateStatistics.spec.ts`; the log's frozen tables; `Decisions` specs; `GateProfiling` and `SetupAgentMessages`
  specs of the message.

### 9.L Gaia: the inbox, the fleet and the settings

- Worktree `.claude/worktrees/9-L`; branch `claude/forge-context-pipeline-eb2941-9-L`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (the inbox, the fleet and the settings); `ContractVersions.ts` first in the stage for the
  settings' format.
- Builds: a waiting `sign-off` opens the approval, not the ticket's form (`WaitingOnUserModel.ts`,
  `ARTIFACTS_ROUTED_KINDS`, `stage-5-leftovers.md` item 19); the questions panel's Acceptance list marks a waiver User
  granted from `ticket.waivers` [150] (`QuestionBackgroundColumn.tsx`, `lines/5-M-unowned.md` item 4); the fleet's link
  of a `hook-wait` or a `ticket-held` opens the ticket's artifacts (`stage-4-leftovers.md` item 16,
  `lines/4-J-unowned.md` item 3); the setting `reviews-and-merge-accepts` renamed for what it holds, in Gaia's settings
  and the fleet document (`page/@types/FleetDocument.ts`, `FleetDocumentMapUtil.ts`), with Gaia's settings format raised
  once and an older one refused and set up again (`stage-5-leftovers.md` item 18, `lines/5-O-unowned.md` item 3; the
  root's "Stored formats before 1.0"); the waiting list's words of `merge-accept` removed where the kind is still
  listed (`lines/5-O-unowned.md` item 2; the kind itself 9.E's); `FleetDocumentUtil.reportsNoPipeline`, read by nothing,
  removed (`lines/8-E-unowned.md` item 3).
- Takes: none addressed by name.
- Hands: lines to 9.E for the `gaiaFleetDocument` page contract version to raise and the page kinds the inbox no longer
  names; lines to 9.M for the painted inbox and fleet.
- Decisions: [128], [150].
- Done when: a sign-off in the inbox opens the approval; a granted waiver is marked; a hook's wait in the fleet opens
  the ticket's artifacts; no file names `reviews-and-merge-accepts` or `reportsNoPipeline`; an older settings file is
  refused and set up again; `bun run verify:gaia` is green.
- Tests: `WaitingOnUserModel` spec; the questions panel's spec; the fleet's link spec; the settings' format specs.

### 9.O Gaia: the interim documents route removed

- Worktree `.claude/worktrees/9-O`; branch `claude/forge-context-pipeline-eb2941-9-O`; cut from C9. Depends on nothing.
- Owns: the interim route's files (section 1), `PageServer.ts`, `RecordedAnswers.ts`, `GaiaCompatibilityRegistry.ts` and
  `GaiaSystemVersions.ts` first in the stage, for the route's retirement only.
- Builds: Gaia's interim documents route goes (`stage-5-leftovers.md` item 17, `lines/5-J-unowned.md` item 4,
  `lines/5-K-unowned.md` items 3 and 4, `lines/5-N-unowned.md` item 3): `TicketDocumentsRoute.ts` with its spec, the
  relay `forgeTicketDocuments` and its reader in `PageServer.ts`, `TicketDocumentsDocumentMapUtil.ts`,
  `TicketDocumentsClient.ts` with its spec, `page/@types/board/TicketDocumentsDocument.ts` with the effect types and
  `outOfDate`; the editor's message, proposal, anchor and line-range types still read move to
  `page/@types/board/TicketArtifactsDocuments.ts`; the recording situations and their recording
  (`hephaestus-fetch-ticket-documents`, `TicketDocumentsRecordings.ts`, the situations of `RecordedAnswers.ts`) if no
  other fetch reads them; the route retired from Gaia's registry by its own procedure, raising Gaia's version if the
  registry asks it. The `gaiaTicketDocuments` key of `PageContractVersions.ts` is left for 9.E.
- Takes: none addressed by name.
- Hands: lines to 9.E for forge's `documents` event and `TicketDocumentsAssembly.ts` (no Gaia reader is left), for the
  `gaiaTicketDocuments` key, and for `gaia.md`'s sentence on the recording.
- Decisions: [128], [129], [173].
- Done when: a search over `apps/gaia` finds no `TicketDocumentsRoute`, `TicketDocumentsClient`,
  `GaiaTicketDocumentsDocument` or `forgeTicketDocuments`; the editor still reads its types; `bun run verify:gaia` is
  green.
- Tests: the page server's route specs; the registry's spec; the editor's specs.

### 9.E Contract, forge's mappers and Gaia's server

- Worktree `.claude/worktrees/9-E`; branch `claude/forge-context-pipeline-eb2941-9-E`; cut after 9.G, 9.H, 9.I, 9.J,
  9.K, 9.L, 9.O and 9.Q are merged. Effort **high** (three apps, the contract's parity, every retired kind and value).
- Owns: its rows of section 3 (the contract's files, Gaia's server, the page's contract types and versions); `Board.ts`,
  the command files, `docs/cli.md`, the refusals, the draft's edit files, the setup's files, the log's types, `forge.md`
  and `gaia.md` after the C9 packages; the page files a removed type or kind breaks, for that removal only (at least
  `page/board/shell/WaitingOnUserModel.ts`, `page/views/attention/AttentionModel.ts`,
  `page/board/views/documents/TicketDocumentCommands.ts`, `JobStateUtil.ts`, the fleet fixtures,
  `ArtboardScreens.tsx`, `PipelineArtboards.tsx`, `PipelineFixture.ts` and `BoardStateFixture.ts`).
- Builds: the handoff's 9.A for the contract, and the stage's contract additions.
  - **The old documents out**: the board document's `pipeline` (the old applied record), `pipelineFlow` with
    `PipelineFlowNodeDocument` and every type only they hold, `pipelineHistory` and `pipelineChoices`, and the setup
    record's old `draft` (`stage-8-leftovers.md` item 13, `lines/8-D-unowned.md` item 5), from the contract and forge's
    mappers (`BoardPipelineMappingUtil.ts`, `BoardDocumentAssembly.ts`, `EventBroker.ts`, `BoardState.ts`);
    `src/services/render/PipelineFlowGraph.ts` with its spec removed, and `PipelineFactsAssembly.ts` cut to what the
    record's facts still read (`stage-1-leftovers.md` item 2, `lines/1-F-unowned.md` item 5). `pipelineAgentDefaults`
    stays. Gaia stopped reading them in 9.G.
  - **The retired kinds out** of the contract, `ControlCommand.ts`, forge's command mappers and controls,
    `BoardCommandSamples.ts`, `HephaestusApiContracts.ts`, Gaia's server and the page's types: `merge-accept`,
    `merge-update`, `ticket-document-*` with `-approve` and `-effect-read` (`lines/5-L-unowned.md` item 1,
    `lines/5-M-unowned.md` item 1, `lines/5-O-unowned.md` item 7), `pipeline-agent-advise` with the verb `advise`
    (`cli/pipeline/AdviseCommand.ts`; no file installed at 58 names it, `stage-8-leftovers.md` item 1),
    `pipeline-update-start`, `pipeline-draft-edit`, `-undo`, `-discard` (`lines/1-D-to-1-F.md`), the setup's retired values (the steps
    `agent` and `design`, the modes `update` and `advise`, `SetupEditDocument`, the sources' documents and `draftedFrom`);
    `Board.ts`'s handling; `ticket-document-effect-read`'s Customs admission.
  - **The retired values out**: `merging-main` from `JOB_STATES` with Gaia's `JobStateUtil.ts`; `if-person-approved`
    from the vocabulary; `before-human-code-review` from `MergePlacement`; the attention kind `merge-accept`
    (`lines/5-N-unowned.md` item 4) from the board's and the monitor's kinds and Gaia's mirrors; the board document's and
    the page's ticket `commit` with `BoardModelLeaves.ts`' path check (`lines/5-N-unowned.md` item 2); the monitor's
    `callBudget` renamed for the job's bound in turns (`lines/6-G-to-6-N.md` item 1, `lines/6-N-unowned.md` item 1).
  - **The interim route's forge half**: forge's `documents` event with `TicketDocumentsAssembly.ts`, its fingerprints
    and `EventBroker.announceTicketDocuments` (`lines/5-J-unowned.md` item 6, `lines/5-L-unowned.md` item 5), and the
    `gaiaTicketDocuments` key (9.O's line).
  - **What the stage adds**: a prepare step's statistics, `cannot-run` and the asking job (9.Q's lines); the author and
    time of a commit no version made (9.I's); the worded refusal `unknown-board-document-version` in forge's
    `BoardRefusal.ts` with Gaia's ingestion of it in place of the bare 404 (`stage-6-leftovers.md` item 10, 9.I's
    line); a refused hook edit placed at its row (`CommandRoute.editedDefinitionOf`, 9.I's line); a move by hand the
    page shows (9.H's); the version an Apply stores served as `apply.versionNumber` (`stage-8-leftovers.md` item 5,
    `lines/8-D-unowned.md` item 2); Gaia's Apply refusal preview judging every board document of the draft
    (`PipelineFactsAssembly.applyRefusalOf` passes `otherBoardDocuments` as `PipelineSetupControls.otherBoardDocumentsOf`
    reads them, `stage-8-leftovers.md` item 6, `lines/8-C-unowned.md` item 8); `board-document-on-main` as a stored and
    served reason of an Apply refused in the Airlock, with the setup file's format raised once (item 7,
    `lines/8-C-unowned.md` item 9).
  - **The versions**: the contract's minor raised once, forge's `FORGE_SYSTEM_VERSIONS` and Gaia's system version and
    `SUPPORTED_FORGE_VERSION` with it, as 8.D did; the minimum supported raised so no retired document or kind is kept
    for an older client (a reading); the page contract versions the C9 packages' lines name. The documents of the
    contract: `hephaestus-api.md` (a hook done by User worded as `hook-wait`, `stage-5-leftovers.md` item 13),
    `apps/gaia/docs/contracts.md` (line 193, item 15) and `forge-requirements.md`, the contract's `README.md`.
  - The recorded answers' specs, `monitor-v6.json` and the two fixtures stage 8 took (`lines/8-D-unowned.md` items 3
    and 4, `lines/8-C-unowned.md` item 7), changed where its removals move them; the route recording and the Gaia
    recordings the change moves, retaken.
- Takes: the lines of 9.G, 9.H, 9.I, 9.J, 9.K, 9.L, 9.O and 9.Q to 9.E.
- Hands: lines to 9.A for the forge internals the removed kinds leave unread (`command-replaced`,
  `setup-mode-retired`, the old record's helpers, `PipelineSetupFacts.draftPipeline` if it stays) and for `docs/cli.md`
  and `forge.md`; lines to 9.D and 9.M for the page's new facts (a prepare step's time, `cannot-run`, the author of a
  commit no version made, the version an Apply stores) and the removed kinds' words; lines to 9.C for the recordings it
  did not retake and the versions it raised.
- Decisions: [46], [58], [92], [128] to [131], [134], [139], [173].
- Done when: a search over `apps/` and `packages/` finds no reader of a removed document, kind or value (the names
  above); `BoardVocabulary.parity.spec.ts` and `ForgeControlCommandKinds.spec.ts` hold; the added facts are served and
  mapped; the route recording and the Gaia recordings the change moves are retaken; `bun run verify` is green.
- Tests: the contract's specs, the mappers' specs, Gaia's ingestion and page-server specs, `HephaestusApi.integration.spec.ts`.

### 9.N Forge's recordings and the end to end

- Worktree `.claude/worktrees/9-N`; branch `claude/forge-context-pipeline-eb2941-9-N`; cut after 9.H, 9.I, 9.J, 9.K and
  9.Q are merged. Effort **high** (every recorded flow stage the run left, a new end to end over the whole route, the
  frozen route's amendment).
- Owns: its row of section 3 (forge's recordings and the end to end); `DrivePassHarness.ts`.
- Builds: the stage's end to end (section 2) and the forge part of the handoff's 9.C, with the cases the earlier stages
  left to the recordings:
  - the agent hook in the end to end: a hook that says no and passes on the next version, a hook with "May change the
    code" whose commits pass Build gates again, the worktree hook's calls and the snapshot's, and that an agent hook's
    environment holds no secret (`stage-4-leftovers.md` items 1 and 2, `lines/4-H-unowned.md` item 1);
  - after-the-merge hooks on a track board (`stage-4-leftovers.md` item 4), as a DrivePass case on a track board, not a
    frozen variant;
  - the approval of the code's cases: the accept of a branch with a person's commit, the review count over three
    reviews with one asked again, 5.H's case in the twin, 5.G's conflict resolved with `resolvedFiles`, a bring-up's
    launch in the crash matrix (`stage-5-leftovers.md` item 3, `lines/5-I-unowned.md` item 7); 5.I's crash tests
    (item 4); the landing after a new sign-off where the main line moved (`stage-6-leftovers.md` item 20,
    `lines/6-C-unowned.md` item 6, `AirlockAnswerSets.ts`);
  - the frozen route's two `merge update` variants (driven by an approval since stage 5, named for the retired verb)
    rewritten as `code bring-up` variants, with the `update-ref` and `rev-parse` records taken, as an amendment with its
    reason (`stage-5-leftovers.md` item 16);
  - a turn of the Ticket step's agent through the DrivePass, with the snapshot place `document-agent/001-ticket.md`
    recorded (`stage-6-leftovers.md` item 17, `lines/6-C-unowned.md` item 1), and 9.H's proposal on its file;
  - a constitution changed between a launch and its resume (`stage-6-leftovers.md` item 18, `lines/6-C-unowned.md`
    item 2); the [179] case of a draft holding a model for a fixed agent (item 22); a main line that moved before and
    during Apply (`stage-8-leftovers.md` item 8);
  - the new git call shapes: `git add -- <removed path>` with the missing blob, the code change's `git diff ...
    refs/heads/<target>...<commit> --`, the author of a commit no version made and the main line's reading of a copy
    (`stage-6-leftovers.md` item 19, 9.I's lines); the instruction-file scenarios that lost their V11 cases
    (`lines/6-A-unowned.md` item 4); the two shapes no code makes (`COMMITS_OF_A_PATH_TWO`,
    `COMMITS_OF_A_PATH_AT_NO_COMMIT`, `lines/5-J-unowned.md` item 5) and 9.K's kept refs removed; `RecordedGit.ts` and
    `RecordedTalosStages.ts` as the recording's own files (`stage-5-leftovers.md` item 12, `lines/5-H-unowned.md` item
    2, `lines/5-I-unowned.md` items 1 and 2); the git recording retaken and committed (`stage-8-leftovers.md` item 9);
  - the stage's twins under the Talos boundary in `BoundarySpecs.ts` (`lines/8-C-unowned.md` item 10), and a darwin
    recording of `ToolGuard.ts`, `TrackerIsolation.ts` and `TestRunReport.ts`, or the recorded reason one cannot be
    taken (`stage-8-leftovers.md` item 10);
  - `artifact-findings-send`'s end to end, if the closing spec reaches it (`stage-5-leftovers.md`, "Notes").
  The route recording is 9.E's and Gaia's recordings 9.C's; 9.N checks neither.
- Takes: the lines of 9.H, 9.I, 9.J, 9.K and 9.Q to 9.N.
- Hands: lines to 9.A for a spec of a removed kind that the new cases drive; lines to 9.C for a Talos protocol change.
- Decisions: [47], [51], [116], [128] to [131], [147], [176], [179], [183].
- Done when: the stage's end to end and every earlier one pass with their twins; the frozen route passes twenty
  separate runs with its amendment; every case named above is a spec or a recorded reason why it cannot be (a reading);
  no forge recording holds a call shape no code makes; `bun run verify:forge` is green.
- Tests: the specs it writes; `RecordedGitAnswers.integration.spec.ts`, `RecordedGitScenarios.integration.spec.ts`.

### 9.A Forge: the old record and the last retired values removed

- Worktree `.claude/worktrees/9-A`; branch `claude/forge-context-pipeline-eb2941-9-A`; cut after 9.E and 9.N are
  merged. Effort **high** (the old record across forty specs and helpers, the stored formats' retired values).
- Owns: its rows of section 3 (the record); `Board.ts`, `Playbook.ts`, the log's types, the draft's edit files, the
  setup's files, the command files, the refusals and `forge.md` after 9.E; the specs and testing helpers that import
  the old record, for that removal only; `HephaestusWording.ts` after 9.K; a last look at a file's agent's files after
  9.H.
- Builds: the handoff's 9.A for forge:
  - **The old record**: `Pipeline` and its part types, `PipelineFromDefinitionUtil.ts`,
    `PipelineDefinitionOfPipelineUtil.ts`, `PipelineUtil`'s old helpers (`contentHashOf` where it hashes the old record,
    `resolvedInstructionsOf`, `minimalPipelineOf`), `PipelineChangeUtil.ts` if only the old record reads it,
    `PipelineSetupFacts.draftPipeline` if 9.E left it; the specs' and helpers' fixtures (`AppliedPipelineBoard.ts`,
    `PipelineRecordsOfPipeline.ts`, `StoredPipelineRecords.ts`, `BoardFixtures.ts`, `testing/HookPointWorld.ts`) built
    from the definition (`stage-1-leftovers.md` item 2, `cut-stage-8.md` section 6).
  - **The old lists**: `InstructionEntry`, `DEFAULT_INSTRUCTIONS_OF_ROLE`, the reading rules (`DEFAULT_DOCUMENTS_OF_ROLE`,
    `FIXED_DOCUMENTS_OF_ROLE`, `agents.*.documents`, `PipelineFile.ts`'s `DOCUMENT_READING_RULES`),
    `TicketDocumentKind` beside 6.P's file name, `DISPATCH_PROTOCOL`'s call budgets and `BuildJobSessions.callBudgetOf`
    if no reader is left (`cut-stage-6.md` section 6, `lines/6-G-to-6-C.md`, `lines/6-A-unowned.md` item 3's "other
    values").
  - **Stored values read by nothing**: `out-of-date`, `plan-out-of-date` and `if-person-approved` in `PipelineFile.ts`
    and `Ticket.ts`; the ticket state's key `commit` with `ticket abandon --commit` and `ticket deliver --by-hand
    --commit`, `TicketStateFormat.ts`, `TicketStateFile.ts`, `TicketFrontmatter.commit` and
    `FrozenTicketStateProblems.json` retaken (`stage-5-leftovers.md` item 10, `lines/5-H-unowned.md` item 1,
    `lines/5-I-unowned.md` item 3); a stored `mergeAccepted` if any reader is left (none found at `e800d4741`); the
    retired sources file's path (`retiredConstitutionSourcesPath`, `removesConstitutionSources`) once no stored format
    can hold it (`lines/8-C-unowned.md` item 6).
  - **Refusal codes nothing raises**: `assistant-`, `agent-`, `tools-` and `reach-without-pipeline`, the `BoardRefusal`
    `constitution-moved` with its `setupId` (the stored Apply reason stays), and `command-replaced` and
    `setup-mode-retired` once 9.E's removals leave them unraised.
  - **A last look at the files stage 8 took** (`stage-8-leftovers.md` item 4, `lines/8-C-unowned.md` items 1 to 5 and
    12): `PipelineSetupControls.ts`, `SettingControls.ts`, `SetupAgentMessages.ts` (after 9.Q), `PipelineDraftEdit.ts`,
    `LocalStoreLayout.ts`, `LocalStoreFiles.ts`, `TicketArtifactMoves.ts`, `TicketArtifactsAssembly.ts`, the two specs'
    `requestApply`: each read for what the removals leave unread.
  - Every rule-file and `docs/cli.md` sentence its removals and 9.E's lines make untrue.
- Takes: the lines of 9.E and 9.N to 9.A, and the C9 packages' lines that 9.E did not take.
- Hands: lines to 9.C for each installed file that names a removed verb or option, and for `skills.md`.
- Decisions: [46], [92], [123], [132], [139], [176].
- Done when: a search finds no `interface Pipeline`, `PipelineFromDefinitionUtil`, `PipelineDefinitionOfPipelineUtil`,
  `minimalPipelineOf`, `resolvedInstructionsOf`, `InstructionEntry`, `DEFAULT_DOCUMENTS_OF_ROLE`, `if-person-approved`,
  `out-of-date`, `plan-out-of-date`, `assistant-without-pipeline` or a ticket state's `commit` in `apps/forge`; the
  stage's end to end, every earlier one and the frozen route pass; `bun run verify` is green.
- Tests: the frozen tables of the pipeline, the ticket state and the log; the specs it rewrites keep their cases.

### 9.D The by-eye pass: the pipeline page and the setup

- Worktree `.claude/worktrees/9-D`; branch `claude/forge-context-pipeline-eb2941-9-D`; cut after 9.E and 9.F are
  merged. Effort **high** (every pipeline and setup screen in both themes). Review, then build what it finds.
- Owns: its row of section 3 (the pipeline page by eye); of the shared page files `pipeline.css`,
  `PipelineArtboards.tsx`, `SetupArtboards.ts`, `PipelineScreens.visual.spec.ts`, `PipelineFixture.ts` and
  `ControlCommandSender.ts`; `pipeline.md` after 9.F.
- Builds: the handoff's 9.D for the Pipeline tab: paint every screen of view mode, edit mode, every step, hook, approval
  and gate dialog, the side panels, the help panel, the setup's five steps, the board documents' versions, in both
  themes, and compare each with its artboard (`pipeline.md` with `dark-mapping.md`); each difference built to the
  design or argued and listed under "Deviations from the guidelines". Screenshots and probes go to the main checkout's
  `.claude/.evidence/stage-9-9D/` (gitignored), never beside the repository. With it: "Help" in Gaia's top bar opening
  the pipeline's help panel (`stage-1-leftovers.md` item 6, `lines/1-I-unowned.md` item 1); the library's `Menu` with an
  upward placement and outside a dialog's scrolling body (`lines/1-I-unowned.md` item 3, `lines/5-F-unowned.md` item 1,
  `stage-5-leftovers.md` item 26); PD3's file-name help, the hint of "May change the code" when off, the bound
  stepper's unit (`stage-4-leftovers.md` item 17); the Ticket step's model and effort sent from its step dialog, against
  6.G's launch (`stage-6-leftovers.md` item 30); the page files changed only to compile in the pipeline's rows
  (`stage-6-leftovers.md` item 25); the Gates panel's "Typical time:" from a prepare step's statistics, a step that
  could not run, and a commit no version made named with its author (9.E's page types); Apply's "Becomes version N" from
  the served number (`stage-8-leftovers.md` item 5); the one draft's change list drawn where the specification draws it,
  or `ChangeList*` and `draftChangeRowNamesOf` removed (item 16); SU6c painted from forge's sentence for an Apply refused
  at once (item 17).
- Takes: the lines of 9.E and 9.F to 9.D, and 9.J's and 9.Q's lines through 9.E.
- Hands: lines to 9.P for `ArtboardScreens.tsx`, `Screens.visual.spec.ts` or `BoardStateFixture.ts`, if it needs them.
- Decisions: [61], [82], [90], [98], [111], [113], [141], [163], [171].
- Done when: every mark of the specification on the Pipeline tab and the setup has a painted screen in both themes;
  every difference is built or listed; `bun run verify:gaia` is green.
- Tests: `PipelineScreens.visual.spec.ts` in both themes; the `.dom.tsx` specs of the changed controls.

### 9.M The by-eye pass: the ticket's screens, the shell and the fleet

- Worktree `.claude/worktrees/9-M`; branch `claude/forge-context-pipeline-eb2941-9-M`; cut after 9.E is merged. Review,
  then build what it finds.
- Owns: its row of section 3 (the ticket's screens by eye); of the shared page files `ArtboardScreens.tsx`,
  `Screens.visual.spec.ts` and `BoardStateFixture.ts`; the inbox and fleet files after 9.L; the shell's and Flint's
  files after 9.G.
- Builds: the handoff's 9.D for every screen outside the Pipeline tab: paint the ticket's artifacts and approvals (TK1 to
  TK10), the ticket form, the editor, the questions panel, the inbox and the fleet, each in both themes, and compare
  each with its artboard. Screenshots and probes go to the main checkout's `.claude/.evidence/stage-9-9M/`
  (gitignored). With it: the board's popovers and veil on `--popover-surface`, 1px `--line-strong` and `--shadow-menu`
  (`stage-1-leftovers.md` item 8, `lines/1-H-unowned.md` item 2); the key caps of `.board-key-hint kbd`
  (`lines/1-I-unowned.md` item 2); "Open the ticket's folder" (`stage-2-leftovers.md` item 10); the artifact frame's
  navigation gap with the security review in `apps/gaia/docs/architecture.md` (item 11); TK1's previews, TK9's tag age
  and the status pill's clipped text (`stage-5-leftovers.md` item 26); the ticket form's hook points from the ticket's
  own lists through `TicketArtifactsClient.ts` (`stage-6-leftovers.md` item 26, `lines/6-O-unowned.md` item 1);
  `HookWaitFixture.ts`'s current step and pipeline at its hook point, and its no offering the red's accept, with
  `ArtboardScreens.tsx`'s TK8 correction removed once needless (`stage-6-leftovers.md` item 27, `lines/6-O-unowned.md`
  item 2, `lines/5-O-unowned.md` item 6); the page files changed only to compile in the ticket's rows
  (`stage-6-leftovers.md` item 25); the editor's gutter (`lines/6-J-unowned.md` item 2) and the Flint habitats
  (`stage-6-leftovers.md` item 31, `lines/6-F-unowned.md` item 2); `documents.css`, which 8.G styled (`stage-8-leftovers.md`
  item 18, `lines/8-G-unowned.md` item 2).
- Takes: the lines of 9.E and 9.L to 9.M.
- Hands: lines to 9.P for the deviations it lists for `pipeline.md`, and for `pipeline.css`, `PipelineArtboards.tsx`,
  `PipelineFixture.ts` or `ControlCommandSender.ts` if it needs them.
- Decisions: [61], [128], [141], [149], [150], [163], [171].
- Done when: every screen outside the Pipeline tab paints in both themes against its artboard; each difference is built
  or handed as a deviation; the popovers stand on the library's tokens; `bun run verify:gaia` is green.
- Tests: `Screens.visual.spec.ts` in both themes; the `.dom.tsx` specs of the changed controls.

### 9.P The by-eye pass closed: the shared page files and the deviations

- Worktree `.claude/worktrees/9-P`; branch `claude/forge-context-pipeline-eb2941-9-P`; cut after 9.D and 9.M are merged.
  Review, then build what the lines ask.
- Owns: the shared page files and `pipeline.md` after 9.D and 9.M.
- Builds: the lines 9.D and 9.M wrote for each other's files, and 9.M's deviations listed in `pipeline.md`, "Deviations
  from the guidelines", so the list is complete; each changed screen painted again in both themes (evidence in the main
  checkout's `.claude/.evidence/stage-9-9P/`).
- Takes: `lines/9-D-to-9-P.md`, `lines/9-M-to-9-P.md`.
- Hands: none known; what it cannot place goes in `lines/9-P-unowned.md`.
- Decisions: [61], [141], [163], [171].
- Done when: every line to 9.P is applied; the deviations list names every argued difference of 9.D and 9.M; both visual
  specs are green in both themes; `bun run verify:gaia` is green.
- Tests: both visual specs.

### 9.C Versions, Gaia's recordings and the last rule lines

- Worktree `.claude/worktrees/9-C`; branch `claude/forge-context-pipeline-eb2941-9-C`; cut after 9.A, 9.B and 9.F are
  merged.
- Owns: its row of section 3 (install and the release); Gaia's recordings, `gaia.md`, the release's versions and
  `hephaestus-api.md`'s after 9.E; `forge.md` and `docs/cli.md` after 9.A; `skills.md` after 9.B.
- Builds: the handoff's 9.C: the system version, `INSTALL_VERSION`, the Talos protocol, Gaia's versions; every Gaia
  recording retaken from a scratch forge driven past a run (a ticket at Approve the code, a move by hand, a red's
  accept, a hook's file, a version and a commit a run made, a bring-up's gates: `lines/5-N-unowned.md` item 5,
  `lines/6-N-unowned.md` item 5, `stage-2-leftovers.md` item 8, `stage-3-leftovers.md` item 12, `stage-8-leftovers.md`
  item 9), so each carries one forge code-version stamp; the installed text (9.B's, 9.A's and 9.Q's lines:
  `Reference.md` and `FrozenClaudeInstall.json` without merging main, the skills without a removed verb, the pipeline
  agent's skill on `profile-ended`) with `INSTALL_VERSION` raised once and the frozen tables and install recording
  retaken; the release's versions of the board and monitor endpoints and the registry (`stage-4-leftovers.md` item 19);
  the Talos protocol raised only if 9.N's lines say a message changed. The rule files' and `docs/cli.md`'s last lines:
  9.B's for `forge.md`, `skills.md` and `docs/cli.md`, 9.F's for `gaia.md` rules 7 and 10, applied where 9.E and 9.A
  have not already made them true.
- Takes: the lines of 9.A, 9.B, 9.E, 9.F, 9.N and 9.Q to 9.C.
- Hands: none known.
- Decisions: [46], [173], and the root's "Stored formats before 1.0".
- Done when: no forge recording is stamped `authored` (`path-chooser`, a dialog a person answers, stays as the
  warning the rules name; a reading); every recording's stamp is current; the supported-forge check gives no warning
  (`SUPPORTED_FORGE_VERSION` equals forge's current version); every line to 9.C is applied; `bun run verify` is green.
- Tests: `InstalledSurface.spec.ts`, the adoption's frozen table, the recording-stamp check, the supported-forge check.

## 5. Owners this cut gives or changes

**Changed from the handoff, the notes and the leftovers files, argued:**

- **Seventeen packages, not four in a row.** The handoff runs 9.A to 9.D one after the other; User's instruction is to
  run in parallel as far as the files allow. The handoff's goals are kept and each is cut by its files (section 2).
- **9.A's removal is three packages by layer: 9.G (Gaia's page and Gaia's reading of the old documents), 9.E (the
  contract with forge's mappers) and 9.A (forge's record).** A type leaves the contract only when its readers have gone,
  and forge's record only when the contract's mapper no longer reads it; one package would touch three apps and take as
  long. The draft left the page's types and Gaia's mapping of the old documents to 9.E; they move to 9.G, which runs at
  C9, since Gaia can stop reading a field forge still serves, and 9.E is on the longest chain.
- **The behaviour the earlier stages gave "9.A" is five forge packages at C9 (9.H, 9.I, 9.J, 9.K, 9.Q) and two Gaia
  packages (9.L, 9.O)**, cut by their files: a file's agent and the moves by hand; board documents and instructions;
  gates by the ticket's version; attention and red handoffs; the gate log, statistics and the asking job; the inbox,
  the fleet and the settings; the interim documents route. The draft's 9.J is split into 9.J and 9.Q, whose files are
  disjoint, to shorten the chain through 9.E; the interim route leaves 9.E for 9.O for the same reason.
- **`lines/1-J-to-9-A.md` goes to 9.G**, the package that removes Gaia's old view; 9.A is forge's in this cut.
- **The contract's retired values and kinds go in 9.E, not 9.C.** `cut-stage-8.md` section 6 and
  `stage-8-leftovers.md` (items 5 to 9) name 9.C for the contract. A removed value or an added fact is a contract
  change, made by the contract's owner with its mapper and Gaia's server in one commit; the version raise goes with it
  as a minor (forge 7 is not released). 9.C keeps the release's versions over the whole stage and every Gaia recording.
- **Stage 8's forge leftovers for "9.A" go by file**: the `advise` verb to 9.E with its kind (item 1); the ended
  benchmark's message to 9.Q, which owns `GateProfiling.ts` (item 2); a log record of a held or discarded proposal not
  built (item 3, a reading); a last look at 8.C's files to 9.A (item 4), and to 9.I for the board document files of its
  row. Stage 8's Gaia leftovers for "9.A" (items 13 to 15) go to 9.G, but `reportsNoPipeline` to 9.L, the fleet's
  owner; the one draft's change list and SU6c to 9.D (items 16, 17); `documents.css` to 9.M, which owns `documents/`
  and its other stylesheets, not to 9.D (item 18).
- **The Apply items stage 8 left to "9.C" go to 9.E** (items 5 to 7: the version an Apply stores, the refusal preview,
  the stored reason), since each is the contract or forge's mapper; item 8's spec to 9.N; item 9's recordings to 9.N
  (forge's), 9.E (the specs and fixtures 8.D took) and 9.C (Gaia's); item 10's boundaries to 9.N.
- **9.B is two packages: forge's documents (9.B) and Gaia's (9.F)**, both documents only. `contracts.md`,
  `forge-requirements.md` and `hephaestus-api.md` go to 9.E; `refusals.md` to 9.H, then 9.E, then 9.A; `docs/cli.md`
  from 9.E to 9.A to 9.C; the rule files' corrections of statements untrue today go from 9.B and 9.F as lines to 9.C. So
  neither documents package owns a file 9.E changes, and 9.E does not wait for them. The code wording the draft gave 9.B
  (`instructions-missing`, `InstructionsReadWriter.ts`'s docblock) goes to 9.I, which owns those files' code, and
  `Environment.ts`'s comment to 9.J with `MergedTreeGate.ts`'s, so that no file has two owners at C9.
- **`pipeline.md` passes 9.F, then 9.D, then 9.P**: 9.F corrects the specification, 9.D lists the deviations it finds,
  9.P adds 9.M's.
- **9.C is two packages: forge's recordings and the end to end (9.N), and the versions with Gaia's recordings (9.C).**
  Forge's recordings need only forge's final behaviour and run beside the contract (9.E); Gaia's recordings need the
  final contract and forge, and 9.C runs last.
- **9.D is three packages: the pipeline page and the setup (9.D), the ticket's screens, the shell and the fleet (9.M),
  and their close (9.P).** 9.G moves the pipeline's artboards and visual cases into their own files, as the setup's and
  the track's already are, so 9.D and 9.M share no file; 9.P takes what each needs of the other's and 9.M's deviations.
- **`RedHandoffMessage.md` goes to 9.K, not 9.B** (`lines/4-H-unowned.md` item 4, `lines/5-G-unowned.md` item 2): the
  fill per job kind is code in `HephaestusWording.ts`, which 9.K owns, and the prompt is not installed
  (`cli/InstalledFiles.ts` does not name it). `JobResumption.ts` goes to 9.K too: it reads the `merge-conflict` kind
  9.K removes, and 9.J changes no caller of the next gate step.
- **A bring-up's sessionless stop (`lines/5-G-unowned.md` item 9) goes to 9.H**, which owns `JobControls.ts`.
- **The worded refusal of a board document's commit of no version goes to 9.E** (`stage-6-leftovers.md` item 10 names
  9.A): forge's refusal and Gaia's ingestion of it change together, and 9.E owns both after 9.H.
- **The asking job in the log goes to 9.Q** (`stage-5-leftovers.md` item 9 names 9.A): `decision-opened` is emitted in
  `Decisions.ts` and `Playbook.ts` and typed in the log's schema, which 9.Q owns at C9.
- **The settings key `reviews-and-merge-accepts` goes to 9.L**, with the fleet document's key, both Gaia's own.
- **The track board's after-the-merge hooks are a DrivePass case of 9.N, not a frozen variant** (`stage-4-leftovers.md`
  item 4 names the frozen route's track-board variant): a new frozen variant would need a retake the frozen table
  forbids, and an amendment changes a case only where the route changed.
- **No package owns `forge.md` or `gaia.md` at C9**; a C9 package rewrites the one sentence its own change makes untrue
  in the same commit, and writes new sentences as lines to 9.E (section 2).

**The hot files in stage 9**, the handoff's table with a column for stage 9:

| Hot file | Stage 9 owner |
| --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | 9.A |
| `Playbook.ts` | 9.Q, then 9.A |
| `Board.ts` | 9.H, then 9.E, then 9.A |
| `PipelineSetup.ts`, `PipelineDraftEdit.ts`, `PipelineDefinitionEditUtil.ts`, `SetupPayloadSchemas.ts` (`PipelineSetupDraftEdits.ts` removed by 8.A; the handoff's `PipelineDraftEditUtil.ts` does not exist) | 9.I, then 9.E, then 9.A |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 9.E, then 9.A, then `cli.md` and `forge.md` 9.C |
| `LogRecord.ts`, `LogRecordSchema.ts` | 9.Q, then 9.E, then 9.A |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 9.C |
| The contract's files and `HephaestusRoutes.ts` | 9.E, then 9.C for the release's versions |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts` | 9.G (the old documents), then 9.E |
| `HephaestusFetch.ts`, Gaia's recordings | 9.E (9.O removes the interim route's recording), then 9.C |
| `.claude/rules/gaia.md` | 9.E, then 9.C |
| `pipeline.css` | 9.G, then 9.D, then 9.P |
| `ArtboardScreens.tsx` | 9.G, then 9.E (a removed type's entries), then 9.M, then 9.P |
| `PipelineFixture.ts`, `PipelineArtboards.tsx` (new) | 9.G, then 9.E, then 9.D, then 9.P |
| The git recording and the recorded flow | 9.N |
| `DrivePassHarness.ts` | 9.N, then 9.A for its removals only |
| The refusals (`BoardRefusal.ts`, its wording, `refusals.md`), not a hot file of the handoff | 9.H, then 9.E, then 9.A |

**The frozen tables and the recordings in stage 9**, each with one owner at a time, taken last in its package; a table
no change of its package moves is not retaken: `FrozenPipelineProblems.json` 9.A; the ticket record's frozen problems
9.H; `FrozenTicketStateProblems.json` 9.A; `FrozenLogProblems.json` and `FrozenHephaestusLogDetails.json` 9.Q, then 9.A;
`FrozenPipelineSetupProblems.json` 9.E (the stored Apply reason), then 9.A; the red handoff's stored format 9.K; Gaia's
settings format 9.L; `FrozenOneTicketRoute.json` 9.N (amended), then 9.A for its removals only; the git recording, the
recorded flow, the Talos recordings and forge's unrecorded boundaries 9.N; the route recording 9.E; Gaia's forge
recordings 9.O (the interim route's, removed), 9.E for what its change moves, then 9.C for all;
`FrozenInstalledSurface.json`, `FrozenClaudeInstall.json` and the install recording 9.C.

**Files earlier stages or notes name with no owner, the next change of each in stage 9:**

| File | Stage 9 |
| --- | --- |
| `HatchInbox.ts`, `Bouncer.ts` (`lines/6-P-unowned.md` item 1) | 9.H |
| `DocumentAgentControls.ts`, `TicketDocuments.ts`, `Jobs.ts`, `MoveOffers.ts`, `JobControls.ts` (`lines/6-P-unowned.md` items 2, 3) | 9.H |
| `CodeApprovalGitReads.ts` (`lines/6-N-unowned.md` item 2) | 9.H, with `CodeApprovalAssembly.ts` |
| `CustomsVerdict.ts` (`lines/6-A-unowned.md` item 3) | 9.I |
| `BoardDocumentsReading.ts`, `BoardDocumentVersions.ts` (`lines/6-K-unowned.md` item 4), `InstructionFiles.ts` (`lines/8-A-unowned.md` item 2) | 9.I |
| `@types/JobGateRun.ts`, `@types/BuildJobObservation.ts` (`lines/6-H-unowned.md` item 1), `RepositoryRootWithoutGit.ts` (item 4) | 9.J |
| `@types/PipelineFacts.ts` (`lines/6-L-unowned.md` item 1), `GateProfiling.ts`, `ControlContext.ts` (`lines/8-B-unowned.md` item 1) | 9.Q |
| `RedHandoffIngestion.ts`, `RedHandoff.ts`, `BuildJobCauses.ts` (`lines/5-G-unowned.md` items 3, 4), `TicketCommitRefs.ts` (`lines/5-I-unowned.md` item 8) | 9.K |
| `HephaestusServer.ts`, `JobLiveFactsReader.ts` (`lines/6-K-unowned.md`, `lines/6-N-unowned.md`), `monitor-v6.json` (`lines/8-D-unowned.md` item 4) | 9.E |
| `PipelineSetupControls.ts`, `SettingControls.ts`, `SetupAgentMessages.ts`, `LocalStoreLayout.ts` (`lines/8-C-unowned.md` items 1 to 6) | 9.I (`PipelineSetupControls.ts`, `SettingControls.ts`), 9.Q (`SetupAgentMessages.ts`), then 9.E, then 9.A for a last look |
| `src/testing/RecordedGit.ts`, `RecordedTalosStages.ts` (`lines/5-H-unowned.md` item 2, `lines/5-I-unowned.md` item 1), `BoundarySpecs.ts` (`lines/8-C-unowned.md` item 10) | 9.N |
| `src/testing/AppliedPipelineBoard.ts`, `PipelineRecordsOfPipeline.ts`, `StoredPipelineRecords.ts` (`lines/6-B-unowned.md` items 2, 3) | 9.A |
| `page/board/markdown-editor/MarkdownEditor.tsx`, `page/board/flint/` (`lines/6-J-unowned.md` item 2, `lines/6-F-unowned.md` item 2), `styles/board/documents.css` (`lines/8-G-unowned.md` item 2) | 9.M (`FlintSlotHabitats.ts`'s `setup` habitat 9.G first) |
| `page/shell/GaiaApp.tsx`, `lib/design-system/molecules/Menu.tsx` (`lines/1-I-unowned.md` items 1, 3) | 9.D |
| `page/board/shell/BoardApp.dom.tsx`, `page/testing/fixtures/storefront-board.ts` (`lines/1-I-unowned.md` item 4), `board/utils/TimeUtil.ts` (`lines/8-E-unowned.md` item 5), `architecture/CommentRuns.spec.ts` (`lines/8-I-unowned.md` item 5) | 9.G |
| `page/board/shell/WaitingOnUserModel.ts`, `views/questions/panel/QuestionBackgroundColumn.tsx`, the settings files (`lines/5-M-unowned.md` items 2, 4, `lines/5-O-unowned.md` items 2, 3), `shared/utils/FleetDocumentUtil.ts` (`lines/8-E-unowned.md` item 3) | 9.L |
| The fleet chain of the monitor's `pipeline` (`lines/8-D-unowned.md` item 1) | no change expected; 9.L, then 9.E, if one is needed |

**Left without an owner:** nothing that stage 9 is known to change. A file a package finds that this cut does not name
goes in `lines/<package>-unowned.md` with the owner it proposes, and is not changed until the workflow gives it one.

## 6. The earlier stages' leftovers, and what is left after the run

Items addressed to stage 9 or one of its packages, or with no owner and touched by it.

| Item | Owner |
| --- | --- |
| `stage-1-leftovers.md` 2, the old record not fully gone | 9.G (Gaia's reading), 9.E (the documents and the flow graph), 9.A (the type and its helpers) |
| `stage-1-leftovers.md` 6, "Help" in the top bar and the `Menu`'s upward placement (`lines/1-I-unowned.md` items 1, 3) | 9.D |
| `stage-1-leftovers.md` 7, today's flow editing (`lines/1-J-to-9-A.md`, `lines/1-I-unowned.md` item 4) | 9.G |
| `stage-1-leftovers.md` 8, the board's popovers and veil (`lines/1-H-unowned.md` item 2) | 9.M |
| `stage-1-leftovers.md` 9, the specification's points (`lines/0-E-unowned.md` item 1, point 6, `lines/1-H-unowned.md` items 1, 3, `lines/1-J-unowned.md` item 1) | 9.F; the key caps (`lines/1-I-unowned.md` item 2) 9.M |
| `stage-2-leftovers.md` 5, `QUESTIONS_SECTION_HEADING` | 9.K |
| `stage-2-leftovers.md` 6, forge's documents naming `CONSTITUTION.md` and the body's sections (`lines/2-C-unowned.md` item 7) | 9.B |
| `stage-2-leftovers.md` 8, recordings of a delivered file | 9.C |
| `stage-2-leftovers.md` 10, "Open the ticket's folder" | 9.M |
| `stage-2-leftovers.md` 11, the artifact frame's navigation gap | 9.M |
| `lines/2-E-unowned.md` item 9, the lifecycle figures | 9.B |
| `stage-3-leftovers.md` 2, the glossary's "ticket" (`lines/2-I-unowned.md` item 11) | 9.B |
| `stage-3-leftovers.md` 12, recordings not retaken in stage 3 | 9.N (forge's), 9.C (Gaia's) |
| `stage-4-leftovers.md` 1, 2, the agent hook in the end to end and its environment (`lines/4-H-unowned.md` item 1) | 9.N |
| `stage-4-leftovers.md` 4, after-the-merge hooks on a track board | 9.N (a DrivePass case; section 5) |
| `stage-4-leftovers.md` 11, `RedHandoffMessage.md` for a hook (`lines/4-H-unowned.md` item 4) | 9.K |
| `stage-4-leftovers.md` 13, a script's own risks, the documents' wording | 9.B |
| `stage-4-leftovers.md` 16, the fleet's link of a hook's wait (`lines/4-J-unowned.md` item 3) | 9.L |
| `stage-4-leftovers.md` 17, small painted points | 9.D |
| `stage-4-leftovers.md` 19, the release's versions of the endpoints and the registry | 9.C |
| `lines/4-E-unowned.md` item 1, the glossary's "checks line" and the comments | 9.B (glossary), 9.J (`MergedTreeGate.ts`, `Environment.ts`) |
| `stage-5-leftovers.md` 3, 4, the approval of the code's end to end cases and 5.I's crash tests (`lines/5-I-unowned.md` item 7) | 9.N |
| `stage-5-leftovers.md` 5, a move by hand past Approve the spec or the plan | 9.H |
| `stage-5-leftovers.md` 6, the view's `standings` and `ticket show`'s moves | 9.H |
| `stage-5-leftovers.md` 7, attention (`lines/5-O-unowned.md` item 1, `lines/5-N-unowned.md` item 4) | 9.K (forge's entries), 9.E (the kind out) |
| `stage-5-leftovers.md` 8, a sessionless bring-up's stop (`lines/5-G-unowned.md` item 9) | 9.H |
| `stage-5-leftovers.md` 9, the asking job in the log (`lines/5-I-unowned.md` item 5) | 9.Q |
| `stage-5-leftovers.md` 10, retired values and kinds | the state's `commit`, `out-of-date`, `plan-out-of-date`, `if-person-approved` in `PipelineFile.ts`: 9.A; `merge-accept`, `merge-update`, `ticket-document-approve`: 9.E; `mergeAccepted`: 9.A (no reader found at `e800d4741`); the effect-reading report schema: 9.K; `ArtifactSession.ts`'s docblock: 9.H |
| `stage-5-leftovers.md` 11, a refusal inside an edit with no place (`lines/5-E-unowned.md` item 2) | 9.I, with 9.E for the route |
| `stage-5-leftovers.md` 12, `RecordedGit.ts` (`lines/5-H-unowned.md` item 2) | 9.N |
| `stage-5-leftovers.md` 13, forge's documents lag | `refusals.md` 9.H; `docs/cli.md` 9.C (9.B's lines); `hephaestus-api.md` 9.E; `Reference.md` and `FrozenClaudeInstall.json` 9.C; `glossary.md` 9.B |
| `stage-5-leftovers.md` 14, `RedHandoffMessage.md` for a bring-up (`lines/5-G-unowned.md` item 2) | 9.K |
| `stage-5-leftovers.md` 15, Gaia's docs | `contracts.md` 9.E; `pipeline.md`'s header 9.F |
| `stage-5-leftovers.md` 16, the frozen route's `merge update` variants | 9.N |
| `stage-5-leftovers.md` 17, the interim documents route (`lines/5-J-unowned.md` item 4, `lines/5-K-unowned.md` items 3, 4, `lines/5-N-unowned.md` item 3) | 9.O (Gaia's), 9.E (forge's event) |
| `stage-5-leftovers.md` 18, the settings key (`lines/5-O-unowned.md` item 3) | 9.L |
| `stage-5-leftovers.md` 19, the inbox's `sign-off` and the questions panel's waivers (`lines/5-M-unowned.md` items 2, 4) | 9.L |
| `stage-5-leftovers.md` 26, painted points | the `Menu` 9.D; TK1, TK9 and the status pill 9.M |
| `stage-5-leftovers.md`, "Notes": `artifact-findings-send`'s end to end | 9.N, if the closing spec reaches it |
| `lines/5-G-unowned.md` items 3, 4, the red handoff kind `merge-conflict` and `reReviewFailed` | 9.K |
| `lines/5-G-unowned.md` item 5, the glossary's job kinds and outcomes | 9.B |
| `lines/5-I-unowned.md` items 1, 2, `RecordedTalosStages.ts` and the flow | 9.N |
| `lines/5-I-unowned.md` item 3, the state's `commit` | 9.A |
| `lines/5-I-unowned.md` item 8, `keepUnkeptCommits` | 9.K, with 9.N for the recording |
| `lines/5-J-unowned.md` item 5, two git shapes no code makes | 9.N |
| `lines/5-J-unowned.md` item 6, the `documents` event's fingerprints | 9.E, with the event's removal |
| `lines/5-J-unowned.md` item 7, one markdown predicate (still twice at `e800d4741`) | 9.H |
| `lines/5-K-unowned.md` item 2, two design pages on the route by file name | 9.F |
| `lines/5-L-unowned.md` items 1, 5, `ticket-document-approve` and `announceTicketDocuments` (still there at `e800d4741`) | 9.E |
| `lines/5-L-unowned.md` item 3, `ArtifactSession.ts`'s docblock | 9.H |
| `lines/5-M-unowned.md` item 1, the page kind `ticket-document-approve` | 9.E |
| `lines/5-N-unowned.md` item 2, `BoardModelLeaves.ts`' commit path | 9.E |
| `lines/5-N-unowned.md` item 5, `lines/6-N-unowned.md` item 5, Gaia's recordings of filled forms | 9.C |
| `lines/5-O-unowned.md` item 5, a bring-up's gates (TK10) | closed by 6.N and 6.O; the painted TK10 9.M |
| `lines/5-O-unowned.md` items 6, 7 | `HookWaitFixture.ts` 9.M; the page's `merge-accept` and `merge-update` 9.E |
| `stage-6-leftovers.md` 1, a file agent's moves (`lines/6-P-unowned.md` items 1 to 3) | 9.H |
| `stage-6-leftovers.md` 2, a relayed `pipeline write` (`lines/6-D-unowned.md` item 1) | closed by 8.A (`HatchInbox.ts`'s `mainBoardDocumentOf`) |
| `stage-6-leftovers.md` 3, 4, 5, copies and duplicated names (`lines/6-A-to-6-M.md` item 3, `lines/6-M-to-6-G.md`, `lines/6-D-to-6-M.md`) | 9.I; `GateStatisticsOfGate` 9.Q |
| `stage-6-leftovers.md` 6, 7, a prepare step's time, the gate log (`lines/6-L-unowned.md` item 2, `lines/6-C-unowned.md` item 4) | 9.Q, with 9.E for the contract |
| `stage-6-leftovers.md` 8, a ticket's gate steps from its own version (`lines/6-C-unowned.md` item 8) | 9.J |
| `stage-6-leftovers.md` 9, who applied a commit no version made (`lines/6-C-unowned.md` item 3, `lines/6-K-unowned.md` item 4) | 9.I, with 9.E (contract), 9.N (recording), 9.D (drawn) |
| `stage-6-leftovers.md` 10, the worded 404 (`lines/6-K-unowned.md` item 5); the row of a board document's change | 9.E (section 5); the row closed by 8.D |
| `stage-6-leftovers.md` 12, the pipeline agent beside a board document (`lines/6-J-unowned.md` item 6, `lines/6-K-unowned.md` item 6) | closed by 8.A, 8.B, 8.D and 8.G |
| `stage-6-leftovers.md` 13, the stored `callBudget` of a red handoff; the monitor's field name (`lines/6-G-to-6-N.md` item 1, `lines/6-N-unowned.md` item 1) | 9.K; 9.E |
| `stage-6-leftovers.md` 14, Board methods | closed by 8.C |
| `stage-6-leftovers.md` 15, smaller lines of 6.A (`lines/6-A-unowned.md` items 3 to 6) | 9.I (`instruction-file-changed`, the wording, the docblock); 9.N (git scenarios) |
| `stage-6-leftovers.md` 16, unowned files | section 5's table |
| `stage-6-leftovers.md` 17 to 22, recordings and end to end | 9.N; Gaia's `hephaestus-fetch-ticket-documents` 9.O (removed with the interim route) |
| `stage-6-leftovers.md` 23, 24, the glossary and the runbook (`lines/6-M-unowned.md` item 1, `lines/6-C-unowned.md` items 5, 7) | 9.B |
| `stage-6-leftovers.md` 25, page files changed only to compile | 9.D (the pipeline's rows), 9.M (the ticket's rows) |
| `stage-6-leftovers.md` 26, 27, the ticket form's hooks and `HookWaitFixture.ts` (`lines/6-O-unowned.md` items 1, 2) | 9.M |
| `stage-6-leftovers.md` 29, the old flow view's dialogs and gates area (`lines/6-I-unowned.md` item 1, `lines/6-J-unowned.md` item 4) | 9.G |
| `stage-6-leftovers.md` 30, the Ticket step's model and effort | 9.D |
| `stage-6-leftovers.md` 31, `MarkdownEditor.tsx` and the Flint habitats (`lines/6-F-unowned.md` item 2, `lines/6-J-unowned.md` item 2) | 9.M |
| `lines/6-O-unowned.md` item 3, `HookPointNameUtil.hookOf` | 9.G |
| `lines/6-L-unowned.md` item 4, the gates' statistics of the setup's draft | closed by 8.D |
| `lines/6-H-unowned.md` item 4, `worktreeGitFolderOf` behind the git boundary (still open at `e800d4741`) | 9.J |
| `lines/6-A-unowned.md` item 7, the documents naming `briefs/defaults/` | 9.B; the handoff's own descriptions stay as the run's history |
| `lines/0-E-unowned.md` item 2, the research and history documents | 9.B marks them as background where they contradict [139] |
| `cut-stage-8.md` section 6, "What stays for later stages" | the old record and Gaia's old documents 9.G, 9.E and 9.A; the retired command kinds 9.E; the refusal codes nothing raises 9.A; Gaia's flow editing 9.G; the contract's retired values 9.E, its release's versions 9.C; `pipeline.md`'s "Six steps", SU3, "Built in" and "Held by" 9.F; the glossary's and operations documents' setup entries and `context-pipeline.md` section 9 9.B; every recording 9.N and 9.C; `INSTALL_VERSION` and the versions 9.C; the setup's screens by eye 9.D |
| `stage-8-leftovers.md` 1, the `advise` verb (`lines/8-A-unowned.md` item 4, `lines/8-B-unowned.md` item 3) | 9.E, with its kind |
| `stage-8-leftovers.md` 2, a message to the pipeline agent when a benchmark ends (`lines/8-B-unowned.md` item 1) | 9.Q (the message); the start stays User's (8.B's reading) |
| `stage-8-leftovers.md` 3, a log record of a held or discarded proposal | not built (a reading of this cut) |
| `stage-8-leftovers.md` 4, the files 8.C took (`lines/8-C-unowned.md` items 1 to 6, 12) | 9.I, 9.Q and 9.E where their rows hold them; 9.A for a last look |
| `stage-8-leftovers.md` 5, 6, 7, the version an Apply stores, the refusal preview, the stored reason (`lines/8-D-unowned.md` item 2, `lines/8-C-unowned.md` items 8, 9) | 9.E; the drawn number 9.D |
| `stage-8-leftovers.md` 8, a main line that moved before or during Apply | 9.N |
| `stage-8-leftovers.md` 9, recordings, specs and fixtures (`lines/8-D-unowned.md` items 3, 4, `lines/8-C-unowned.md` items 7, 10) | 9.N (the git recording, `BoundarySpecs.ts`); 9.E (the specs, `monitor-v6.json`, the fixtures); 9.C (every Gaia recording) |
| `stage-8-leftovers.md` 10, boundaries with no darwin recording | 9.N |
| `stage-8-leftovers.md` 11, `docs/cli.md`'s "The pipeline agent" (`lines/8-B-unowned.md` item 2) | 9.B (the line), 9.C (the file) |
| `stage-8-leftovers.md` 12, `refusals.md`'s summary counts | 9.H |
| `stage-8-leftovers.md` 13, the setup record's old `draft` (`lines/8-D-unowned.md` item 5) | 9.G (Gaia's reading), 9.E (served), 9.A (the facts' field) |
| `stage-8-leftovers.md` 14, the retired update mode's flow (`lines/8-I-unowned.md` item 2, `lines/8-F-to-8-I.md` item 6) | 9.G |
| `stage-8-leftovers.md` 15, small removals (`lines/8-E-unowned.md` items 3, 5, `lines/8-I-unowned.md` items 3 to 6) | 9.G; `reportsNoPipeline` 9.L; `draftChangeRowNamesOf` 9.D |
| `stage-8-leftovers.md` 16, 17, the one draft's change list and SU6c | 9.D |
| `stage-8-leftovers.md` 18, `documents.css` (`lines/8-G-unowned.md` item 2) | 9.M (section 5) |
| `lines/8-D-unowned.md` item 1, the fleet chain of the monitor's `pipeline` | no change expected (section 5) |
| `lines/8-C-unowned.md` item 11, the relayed constitution write | closed by 8.C (held by `.boardSetup.spec.ts`) |

**What is left after the run** (stage 9 is the last stage, so each item is a later round's or a person's):

- The Entities step (SU3) and a pipeline per app and package: the monorepo round [139].
- An agent panel in edit mode over the whole draft (D11b): not built [163]. Rewinding (stage 7): parked [154]. The
  second review of the code and TK12: not built in this run.
- A domain enforced for a gate line's or a script hook's network (`stage-4-leftovers.md` item 13): a later round.
- "Open the diff" as a page of its own: an argued deviation (6.O); a forge route that serves the change's text
  (`lines/5-O-unowned.md` item 4): a later round's Gaia package.
- The pipeline agent starting a benchmark itself (`lines/8-B-unowned.md` item 1's second half): a later round; User
  starts each benchmark today.
- The network-outage session's recording (the owner's gate G1) and `path-chooser` (a dialog a person answers): a person.
- Removing the package worktrees and branches once every package is merged (`continuation.md`): the session, after the
  stage's close.

## 7. Readings of this cut

The behaviour and mechanics no decision settles are in [`run-readings.md`](run-readings.md), "The cut of stage 9":
seventeen packages, not four in a row; the removal by layer, with Gaia's reading of the old documents in 9.G; the
contract's retired values and stage 8's contract items in 9.E; the minimum supported version; the kind of a ticket's
attention entry at Approve the code; a sessionless bring-up's ticket when User stops it; two versions placing different
gates; the track board's after-the-merge hooks as a DrivePass case; the shared page files split for the by-eye pass,
with 9.P; the rule files with no owner at C9; the authored recording; the dark link; the research documents; an ended
benchmark told to the pipeline agent; and no log record of a held or discarded proposal.

## 8. What was checked at stage 8's close

The draft's claims that rested on stage 8, each checked at `e800d4741`:

1. `stage-8-leftovers.md` and every `lines/8-*` file were read; each item for stage 9, or with no owner and touched by
   it, has its owner in section 6.
2. The versions are as 8.B and 8.D left them: `INSTALL_VERSION` 58, `@forge/contracts` 7.7.0, forge 7.7 (minimum 7.0),
   Gaia 4.20 (minimum 4.0), `SUPPORTED_FORGE_VERSION` 7.7, `TALOS_PROTOCOL_VERSION` 2.
3. The setup's readers of the old record are gone (8.A) and `PipelineSetupDraftEdits.ts` is removed; the remaining
   readers of `Pipeline` are section 1's list, which 9.E and 9.A follow.
4. The contract keeps the setup's retired values beside (`BoardPipelineDocuments.ts`: the steps `agent` and `design`,
   the modes `update` and `advise`, `SetupEditDocument`, the sources' documents, `draftedFrom`); 9.E's list follows.
5. No setup draws the old dialogs (8.I); `AgentStep*`, `DesignStep*` and `SourceChoices.tsx` are removed;
   `PipelineDocumentArtboards.spec.tsx` is removed (8.I, `63969b997`), so 9.G no longer names it. A board with no
   record and no setup draws the live flow only while its old pipeline file reads, else the welcome; a record of mode
   `update` still draws the flow editing. 9.G's row follows, with stage 8's items 14 and 15.
6. `pipelineHistory` and `pipelineChoices` have no page reader outside the old view; `pipelineAgentDefaults` is read
   by the setup's Billing step and stays. 9.G stops reading the two, 9.E removes them.
7. The column "Last before" of section 3 is filled from stage 8's merges.
8. Stage 8's end to end specs (`HephaestusDrivePass.boardSetup.spec.ts`, `.boardSetupResumed.spec.ts`) exist with
   their twins and passed at the stage's close; 9.N's closing spec starts from their walk.
9. `stage-6-leftovers.md` item 12 and `lines/6-J-unowned.md` item 6 are closed by 8.A, 8.B, 8.D and 8.G; item 2 (the
   relayed `pipeline write`) by 8.A; item 14 by 8.C; `lines/6-L-unowned.md` item 4 by 8.D. `lines/6-H-unowned.md` item 4
   is still open (`JobPreparation.worktreeGitFolderOf`), 9.J's.
10. The refusal codes `assistant-`, `agent-`, `tools-` and `reach-without-pipeline` are worded but raised by nothing; the
    `BoardRefusal` `constitution-moved` is raised by nothing, while `ConstitutionCommits.ts` and the stored Apply reason
    still use the name. 9.A removes the refusals only.
11. Stage 8 did not touch `TicketDocumentsAssembly.ts`, the `documents` event or `HephaestusServer.ts`; 9.E's row stands.
12. Every path of section 3 exists at `e800d4741` but the new `PipelineArtboards.tsx` and
    `PipelineScreens.visual.spec.ts` (9.G's); `AirlockAnswerSets.ts` is at `src/services/hephaestus/testing/`; the
    handoff's `PipelineDraftEditUtil.ts` does not exist (the draft's edit util is `PipelineDefinitionEditUtil.ts`).
13. `0C-frozen-table-plan.md` still expects no amendment for setup ("8, 9: None"); the two `merge update` variants of the
    frozen route are driven by an approval, not by the retired verb, so 9.E's removal of `merge-update` breaks no
    variant; no file of 9.N's row names a document, kind or value 9.E removes.
