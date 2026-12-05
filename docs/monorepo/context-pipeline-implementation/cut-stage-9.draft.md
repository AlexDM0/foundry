# The cut of stage 9, a draft

The packages of stage 9, closing, each with its worktree, branch, dependencies, files and checks, for the workflow that
builds it (`workflows/context-pipeline-stages.js`). This draft was written while stage 8 built, against the run's
branch at `80846e948` (stage 6 closed at `4ebbb84d7`, the cut of stage 8 made final, no package of stage 8 merged yet).
The final cut checks it against the run's branch at stage 8's close, takes in `stage-8-leftovers.md` and every
`lines/8-*` file, moves section 7's readings into [`run-readings.md`](run-readings.md), and removes this file.

**A claim marked (S8)** rests on a file or a fact that a package of stage 8 is cut to change (`cut-stage-8.md`, section
3). The final cut checks each one; section 8 lists them in order.

The packages and their goals are the handoff's section 7, stage 9 (9.A to 9.D), with decisions [174] to [183]. The
handoff marks 9.A, 9.B and 9.C "mechanical" and 9.D "review": no package of the stage is "design" or "design, then
build", so no package writes a note first, and no design note exists for the stage. The behaviour the stage still builds
is what the earlier stages handed to it (section 6); each such item rests on the decision its leftovers file names, and
a question no decision settles is a reading of section 7. Section 1 of [`cut-stage-0-1.md`](cut-stage-0-1.md), "How
every package runs", binds this stage and is not repeated. Where this cut and section 2 of
`docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected. Where this cut gives
a file a different owner from the handoff, a note or a leftovers file, it says so and argues it (section 5).

**The handoff's "one after the other" does not hold.** The handoff's table of hot files says that "stage 9 runs its
packages one after the other". User's instruction for this run is to run as much in parallel as the files allow
(`README.md`, "From 4 December"). So the handoff's four packages are cut into fourteen, and eight of them start at once
(section 2). The handoff's goals stay: 9.A's removal is cut by layer (Gaia's page, the contract, forge's record) and
by the behaviour the earlier stages handed to "9.A"; 9.B's documents by app; 9.C's recordings into forge's and the rest;
9.D's by-eye pass into the pipeline page and the ticket's screens.

**Decision [183] in this stage.** No package of stage 9 adds an agent that works on the code. The agents of a file that
9.H gives moves (the Ticket step's agent, the editing agent of a hook's file) change their file through `document
propose`, never a commit, and a pipeline agent's relayed `pipeline write` changes a board document of the draft. So no
launch of the stage gets gates of its own, and 4.E's function (`NextGateStepUtil.ts`, `JobNextGateSteps.ts`,
`cli/hephaestus/NextGatesText.ts`) keeps its shape. What changes is its input: 9.J reads the gate steps of the version a
ticket was filed under [176], so the gates each code agent is told as its definition of done are its own ticket's
version's placements, switches and order, and not the applied version's where the two differ
(`stage-6-leftovers.md` item 8, `lines/6-C-unowned.md` item 8). 9.J's specs hold it: a builder of a ticket filed under
version 1 is given version 1's Build gates after version 2 moved a gate, and its green is not judged stale by the sweep.
9.N's closing end to end spec holds the default case again on the whole route.

**The stage's "End to end" spec** (section 2, "The end to end"): the handoff names none for stage 9. This cut names
`cli/hephaestus/HephaestusDrivePass.closing.spec.ts` with its twin, one ticket on a scratch board from an empty board
through the setup's Apply and every step of the proposed pipeline to its landing; with it every earlier stage's end to
end spec and the frozen route. **9.N owns them, with their twins and `src/testing/DrivePassHarness.ts`, writes the new
one on the merged work of 9.H to 9.K, and they must pass at S9-N, at S9-A and at the stage's end.**

## 1. What the draft rests on

The handoff's stage 9 was written before stages 0 to 8 were built. This cut follows the code at `80846e948`, and stage
8's cut for what stage 8 changes:

- **The old record is still read.** `Pipeline` with its part types (`src/domain/tracker-model/@types/Pipeline.ts`, line
  130), `PipelineFromDefinitionUtil.ts` (`pipelineOf`, `setupShapeOf`), `PipelineDefinitionOfPipelineUtil.ts`,
  `PipelineUtil.ts` (`contentHashOf`, `resolvedInstructionsOf`, `minimalPipelineOf`) and `PipelineChangeUtil.ts` are read
  by the setup record (`PipelineSetups.ts`, `PipelineSetupRecord.ts`, `PipelineSetupApplies.ts`, `PipelineSetupControls.ts`,
  `PipelineSetupFile.ts`), `GatePipelineVerbs.ts`, `GateProfiles.ts`, `PipelineAgentSessions.ts`, `InstructionFiles.ts`,
  `TicketWritingUtil.ts`, `HephaestusWording.ts`, the render service's `PipelineFlowGraph.ts`, and about forty specs and
  testing helpers (`AppliedPipelineBoard.ts`, `PipelineRecordsOfPipeline.ts`, `StoredPipelineRecords.ts`, the Board's,
  `BuildJobPass`'s and `TicketDocuments`'s specs). 8.A moves the setup's draft out of the setup record and so drops the
  setup's readers (S8); the rest stays for this stage (`stage-1-leftovers.md` item 2, `cut-stage-8.md` section 6).
- **The old documents are still served.** The board document carries `pipeline: BoardAppliedPipelineDocument` and
  `pipelineFlow: BoardPipelineFlowDocument | null` (`packages/forge-contracts/@types/ForgeBoardDocument.ts`, lines 103 and
  109), built by `src/services/render/PipelineFlowGraph.ts` and `PipelineFactsAssembly.ts` through
  `BoardPipelineMappingUtil.ts`, `BoardDocumentAssembly.ts`, `BoardState.ts` and `EventBroker.ts`, and read by Gaia's
  `PipelineMapUtil.ts`, `PipelineDocumentMapUtil.ts`, `BoardDocumentShapes.ts` and the page's
  `@types/board/BoardPipelineDocuments.ts`. `pipelineHistory`, `pipelineChoices` and `pipelineAgentDefaults` beside them
  are to be checked for a reader other than the old view (section 8).
- **Gaia's old pipeline view is still drawn.** `page/board/views/pipeline/flow/`, `editing/`, `live/`,
  `apply/ApplyChangesDialog*`, the old dialogs (`dialogs/AgentStepDialog*`, `ReviewStepDialog*`, `MergeStepDialog*`,
  `GateDialog*`, `ProfileBox.tsx`, `PipelineDialogs.tsx`) and the old gates area (`gates/GatesTable*`,
  `GatesAreaModel*`, `GateRow.tsx`), opened through `FlowWorkspace.tsx` and `PipelineView.tsx`'s `FlowScreen`. Today a
  board with no record and a setup record of mode `update` draw them, and the setup's design step opens the old
  dialogs; after stage 8 no setup draws them (8.I) and `update` is refused as retired (8.A) (S8), so only a board with
  no record is left, which `lines/1-I-unowned.md` item 4 names (`BoardApp.dom.tsx`, `pipelineBoardStateOf('A5')`).
- **Retired kinds and values are kept, refused or entered by nothing**, by "Add beside, remove last": the command kinds
  `merge-accept`, `merge-update`, `ticket-document-*` (with `-approve` and `-effect-read`), `pipeline-agent-advise`,
  `pipeline-update-start`, `pipeline-draft-edit`, `-undo` and `-discard`; the values `merging-main` (the contract's
  `JOB_STATES`), `if-person-approved`, `out-of-date`, `plan-out-of-date`, `before-human-code-review` (`MergePlacement`) and
  the attention kind `merge-accept`; the ticket state's key `commit`; the monitor's `callBudget`; the refusal codes
  `assistant-`, `tools-`, `agent-`, `reach-without-pipeline` and `constitution-moved`; and after stage 8 the setup's
  steps `agent` and `design`, its modes `update` and `advise`, `SetupEditDocument` and the sources' documents in the
  contract (S8). Each is listed with its owner in section 6.
- **Gaia's interim documents route** (`src/features/page-server/routes/TicketDocumentsRoute.ts` with its spec, its
  composers, `page/board/api/TicketDocumentsClient.ts`, the page's effect types) still exists and has no reader since
  5.K (`lines/5-K-unowned.md` items 3 and 4).
- **The versions** at `80846e948`: `@forge/contracts` 7.6.0, forge 7.6 with minimum 7.0, Gaia's
  `SUPPORTED_FORGE_VERSION` 7.6, `INSTALL_VERSION` 57, `TALOS_PROTOCOL_VERSION` 2
  (`src/domain/talos/constants/TalosProtocol.ts`). Stage 8 raises them to contracts 7.7.0, forge 7.7, Gaia 4.20,
  supported 7.7 and install 58 (S8). Forge 7 is a major not yet released (`docs/reference/hephaestus-api.md`, "A major
  not yet released"), so a removal raises only the minor until the release fixes the numbers.
- **Recordings not retaken since they would differ**: the agent hook in the end to end (`stage-4-leftovers.md` items 1, 2
  and 4), the approval of the code's end to end cases and crash tests (`stage-5-leftovers.md` items 3, 4 and 16), the
  stage 6 shapes (`stage-6-leftovers.md` items 17 to 22), Gaia's recordings of filled forms (`lines/5-N-unowned.md`
  item 5, `lines/6-N-unowned.md` item 5). Gaia's one authored recording is `path-chooser`, a dialog only a person can
  answer (`.claude/rules/gaia.md`, "Boundaries").
- **Decisions [174] to [183] against stage 9.** [174] to [182] are built in stages 1 to 6 and 8 and need no package
  here, but for the documents that state them (9.B, 9.F) and the retired readings they replace (9.A). [176]: a ticket's
  gate steps from its own version, 9.J. [177], [178]: no case beyond stages 4 and 6. [179]: the spec of a draft that
  holds a model for a fixed agent, 9.N (`stage-6-leftovers.md` item 22). [180]: no case. [181]: no case. [182]: no case.
  [183]: above.
- **No line is addressed to stage 9 by file name** but `lines/1-J-to-9-A.md`; the items of the leftovers files and the
  `lines/*-unowned.md` that name stage 9, one of its packages, or no owner, are in section 6. Stage 8's are added by the
  final cut.

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged, from the run's branch as it is then; packages that
may run at the same time never own the same file. C9 is the run's branch at stage 8's close with the final cut
committed; S9-X names the run's branch after package 9.X is merged.

```
9.B, 9.F, 9.G, 9.H, 9.I, 9.J, 9.K, 9.L ──► 9.E
9.H, 9.I, 9.J, 9.K                     ──► 9.N
9.E, 9.N, 9.B                          ──► 9.A
9.E, 9.F, 9.G                          ──► 9.D
9.E, 9.L                               ──► 9.M
9.A, 9.B, 9.F                          ──► 9.C
```

| Package | Depends on | Cut from | Checks after its merge, beyond typecheck and lint |
| --- | --- | --- | --- |
| 9.B Forge's documents and the run's | none | C9 | `bun run verify:forge` |
| 9.F Gaia's documents and rules | none | C9 | `bun run verify:gaia` |
| 9.G Gaia: the old pipeline view removed | none | C9 | `bun run verify:gaia` |
| 9.H Forge: the agents of any file, and the moves by hand | none | C9 | `bun run verify:forge`; the end to end specs of stages 1 to 8; the frozen route in twenty separate runs |
| 9.I Forge: board documents, instructions and their copies | none | C9 | `bun run verify:forge`; the end to end specs of stages 6 and 8 |
| 9.J Forge: gate steps by the ticket's version, and the log | none | C9 | `bun run verify:forge`; the end to end specs of stages 1 to 8; the frozen route in twenty separate runs |
| 9.K Forge: attention, red handoffs and retired internals | none | C9 | `bun run verify:forge`; the end to end specs of stages 5 and 6 |
| 9.L Gaia: the inbox, the fleet and the settings | none | C9 | `bun run verify:gaia` |
| 9.E Contract, forge's mappers and Gaia's server | the eight above | after all eight | `bun run verify` |
| 9.N Forge's recordings and the end to end | 9.H, 9.I, 9.J, 9.K | after all four | `bun run verify:forge`; the stage's end to end and every earlier one, with their twins; the frozen route in twenty separate runs |
| 9.A Forge: the old record and the last retired values removed | 9.B, 9.E, 9.N | after all three | `bun run verify`; the stage's end to end and every earlier one; the frozen route in twenty separate runs |
| 9.D The by-eye pass: the pipeline page and the setup | 9.E, 9.F, 9.G | after all three | `bun run verify:gaia` |
| 9.M The by-eye pass: the ticket's screens, the shell and the fleet | 9.E, 9.L | after both | `bun run verify:gaia` |
| 9.C Versions and Gaia's recordings | 9.A, 9.B, 9.F | after all three | `bun run verify` |

**What runs at once.** Eight packages start at C9. As soon as all eight are in, 9.E starts, and 9.N as soon as 9.H to
9.K are in: two at a time. Then 9.A, 9.D and 9.M build side by side, and 9.C after 9.A. Counted with a high package as
one and a half of a medium one, the longest chains are 9.H (or 9.J), 9.E, 9.A, 9.C (high, high, high, medium: five and
a half) and 9.H, 9.N, 9.A, 9.C (the same); Gaia's is 9.H, 9.E, 9.D (four and a half). At the stage's end, after the
last merge, `bun run verify` and `cd apps/forge && bun run verify:integration` run unasked (`continuation.md` section
4), and a red spec is fixed before the stage closes.

**Why each edge, and why no shorter graph:**

- **Eight at C9.** Each owns a disjoint set of files (section 3): the forge documents (9.B), Gaia's documents (9.F),
  Gaia's old view (9.G), four forge packages cut by the files of the behaviour the earlier stages left to "9.A" (9.H,
  9.I, 9.J, 9.K), and Gaia's inbox, fleet and settings (9.L). None of them removes a contract type or a kind the
  contract mirrors, so none waits for another.
- **9.E after all eight.** The contract package removes the old documents, the retired kinds and values from the
  contract, forge's `ControlCommand.ts`, forge's mappers, Gaia's server and the page's types at once, since
  `BoardVocabulary.parity.spec.ts` and `ForgeControlCommandKinds.spec.ts` fail on a value that one side lists and the
  other does not. A type leaves the contract only when no reader is left: Gaia's page has stopped reading the old
  documents (9.G); forge stopped emitting `merge-accept` (9.K); and the inbox and the settings stopped naming the old
  kinds and keys (9.L). The stage's contract additions come from 9.I (the author and time of a commit no version made),
  9.J (a prepare step's statistics, `cannot-run` as a step's ending) and 9.H (a file agent's refusals, if the page must
  show more than forge's sentence), each as lines. 9.B and 9.F hand it their lines for `docs/reference/hephaestus-api.md`,
  `.claude/rules/forge.md` and `.claude/rules/gaia.md`, which pass from them to 9.E. All eight start at C9, so the edge
  costs only the wait for the slowest of them.
- **9.N after 9.H to 9.K, beside 9.E.** Forge's recordings are retaken once, after every forge package that adds or
  removes a git or Talos call shape (9.I's main line reading of a copy and the author of a commit, 9.K's kept refs that
  go, 9.H's turn of the Ticket step's agent), and the closing end to end drives their merged work. 9.N reads no contract
  type, so it does not wait for 9.E.
- **9.A after 9.E, 9.N and 9.B.** The old `Pipeline` type goes only once its last mapper reader, `PipelineFlowGraph.ts`
  with the `pipeline` and `pipelineFlow` documents, has gone in 9.E; and once 9.N has rewritten the frozen route's `merge
  update` variants as `code bring-up` variants (`stage-5-leftovers.md` item 16), so that 9.A's removal of the verb
  breaks no frozen variant. `Board.ts`, the command files, the refusals, the log's types and `.claude/rules/forge.md`
  pass to 9.A from 9.E; 9.B hands it the lines for `docs/cli.md`.
- **Gaia's packages depend only on the contract package they read.** 9.D and 9.M read 9.E's page types (the retired
  kinds gone, the new statistics, the author of a commit, `cannot-run`); 9.D also waits for 9.G, whose shared page
  files and removed folders it takes next, and for 9.F, whose `pipeline.md` it takes next for "Deviations from the
  guidelines"; 9.M waits for 9.L, whose inbox and fleet files it paints. 9.F, 9.G and 9.L depend on nothing.
- **9.C last.** It raises each version once over the whole stage, retakes Gaia's forge recordings from a scratch forge
  driven past a run with the final forge, and changes the installed files with the lines of 9.A and 9.B. It does not
  wait for 9.D or 9.M: they change no version, no recording and no installed file.
- **No shorter graph was found.** 9.A's removal of the old record cannot run beside 9.E: the record's last readers are
  9.E's mappers until 9.E removes the documents, and the two would share `Board.ts`, the command files and forty specs.
  Merged into one package they would take as long, with one review of three apps. Splitting 9.E shortens nothing, since
  the contract's version, its registry and its parity specs are one owner's. 9.N cannot start sooner: a recording taken
  before 9.H, 9.I or 9.K would be taken again. 9.C cannot run beside 9.A: Gaia's recordings hold forge's refusals of the
  kinds 9.A removes.

**Lines between packages.** A package hands a line to the owner of the file it needs. Where that owner runs beside it,
the line goes to the first package that depends on both and owns the file next: lines of the eight C9 packages for the
contract, forge's mappers, Gaia's server, `Board.ts`, the command files and the rule files go to 9.E, which depends on
all eight; lines of 9.E and 9.N for each other go to 9.A; lines for the installed files go to 9.C. Lines of 9.D and 9.M
for each other, and 9.M's lines for the shared page files (`ArtboardScreens.tsx`, `Screens.visual.spec.ts`,
`pipeline.md`'s "Deviations from the guidelines"), go to the stage's close (`lines/9-M-unowned.md`), since no package
depends on both. A line for a file no later package of this stage owns goes in `lines/<package>-unowned.md` with the
owner it proposes. Each taker's first commit names the lines files it took.

**Rules a package may not make untrue.** `.claude/rules/forge.md` passes 9.B (statements untrue today), then 9.E, then
9.A. `.claude/rules/gaia.md` passes 9.F (rules 7 and 10), then 9.E (the supported version and the recordings), then
9.C (the authored recording and the recordings' version). `.claude/rules/skills.md` passes 9.B, then 9.C. A package
that does not own a rule file adds beside: it changes no behaviour a sentence of the rule file states, and writes the
sentences of what it adds as lines to the rule file's next owner (9.H, 9.I, 9.J and 9.K to 9.E for `forge.md`). 9.D and
9.M change no rule file; a sentence they need goes to the stage's close.

**Recordings, one at a time.** The workflow runs every `bun run record` and every scratch-forge recording one at a
time, and each package takes its recordings last, after it brought in the run's branch. Forge's git recording
(`src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`), `src/testing/RecordedGit.ts`, the recorded flow
(`RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`, `RecordedGitScenarios.ts`, `FrozenRootTrackerGitCalls.json`) and
the Talos recordings with `RecordedTalosStages.ts` are 9.N's; a C9 package that needs a call shape the recording lacks
builds on a spec over its port and hands the shape to 9.N. The route recording (`cli__hephaestus__routes`) and the
Gaia recordings a contract change moves are 9.E's. 9.E and 9.N record in the same window, so the workflow orders their
recording steps. 9.A takes no recording; if its removal moves one, it retakes that one (it runs after 9.N, beside no
recording package). 9.C retakes every Gaia recording and the install recording at the end, from a scratch forge driven
past a run.

**The end to end.** 9.N owns, with their integration twins and `src/testing/DrivePassHarness.ts`: a new
`cli/hephaestus/HephaestusDrivePass.closing.spec.ts` with `HephaestusDrivePass.closing.integration.spec.ts`, which walks
one board from empty (no version, no setup record) through the setup's five steps and Apply to version 1, then one
ticket on the route "Spec, then plan" through the Ticket step's agent's turn and a proposal on `ticket.md`, Approve the
spec, Approve the plan, the builder (given version 1's Build gates as its definition of done), an agent hook after the
builder that says no and passes on the next version, a reviewer that fixes its own findings, Approve the code with a
bring-up, and the landing, with the fake agent (`src/testing/FakeAgentAdapter.ts`) on recorded Talos stages and recorded
git; and, beside it, the earlier stages' end to end specs (`HephaestusDrivePass.pipelineRecord.spec.ts`,
`.ticketArtifacts.spec.ts`, `.hooks.spec.ts`, `.approvals.spec.ts`, `.instructionsAndGates.spec.ts`, and stage 8's
`.boardSetup.spec.ts` and `.boardSetupResumed.spec.ts` (S8)) with the cases the earlier stages left to the recordings
(section 6), and the frozen table of 0.C (`HephaestusBuildJob.frozenRoute.spec.ts` on `FrozenOneTicketRoute.json`,
twenty separate runs, never `--rerun-each`), amended for the `code bring-up` variants with the reason, as
`0C-frozen-table-plan.md` section 7 allows for a stage that changes the route ("8, 9: None" holds for setup only). They
drive the merged work of stages 1 to 8 and 9.H to 9.K and must pass at S9-N, at S9-A (9.A changes them for its
removals only) and at the stage's end. Their twins run with `verify:integration` at the stage's end. **9.N owns the
stage's "End to end" specs, and they must pass at the stage's end.**

## 3. The stage's shared files and their owners in order

Paths from `apps/forge/` unless they start at the root or at `apps/gaia/`. A file passes from one owner to the next only
along a dependency of section 2. Every path was checked at `80846e948`; the column "Last before" names the stage 8
package that changes it last by its cut (S8).

| Files | Owners in order | Last before |
| --- | --- | --- |
| `src/domain/tracker-model/Board.ts` | 9.H; then 9.E (the retired kinds' handling); then 9.A | 8.C |
| `src/domain/tracker-model/Playbook.ts`, `Decisions.ts`, `AnsweredQuestions.ts` | 9.J (the asking job); then 9.A | 8.C if it needs it, else 6.C |
| The log's types (`@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/` with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `FrozenHephaestusLogDetails.json`, `src/testing/EveryBoardLogRecord.ts`) | 9.J; then 9.E if a removed kind is logged; then 9.A | 8.C |
| The record: `@types/Pipeline.ts`, `src/adapters/pipeline/PipelineFile.ts`, `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` with its frozen spec; `utils/PipelineUtil.ts`, `PipelineFromDefinitionUtil.ts`, `PipelineDefinitionOfPipelineUtil.ts`, `PipelineChangeUtil.ts`, `TicketWritingUtil.ts` with their specs; `constants/PipelineDefaults.ts` for the old lists only | 9.A | 8.A, 8.H |
| The draft's edit files (`@types/PipelineDraftEdit.ts`, `utils/PipelineDraftEditUtil.ts`, `utils/PipelineDefinitionEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`, `src/domain/tracker-model/PipelineDraftMoves.ts`, `Drafts.ts`, `DraftContents.ts`, `cli/gates/GatePipelineVerbs.ts`); `@types/PipelineSetup.ts` | 9.I; then 9.E (the setup's retired values); then 9.A | 8.A, 8.C |
| The command files (`src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`, `cli/constants/JobVerbs.ts`, `cli/pipeline/`), `src/services/control/ControlService.ts`, `docs/cli.md` | 9.B (`docs/cli.md`'s statements untrue today); then 9.E; then 9.A | 8.C |
| The refusals (`src/shared/OperationRefusal.ts`, `src/domain/tracker-model/BoardRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts`, `RefusalDocumentUtil.ts` with their specs, `docs/reference/refusals.md`) | 9.H; then 9.E; then 9.A | 8.C |
| `.claude/rules/forge.md` | 9.B; then 9.E; then 9.A | 8.C |
| A file's agent: `src/services/hephaestus/HatchInbox.ts`, `src/services/control/DocumentAgentControls.ts`, `src/domain/tracker-model/TicketDocuments.ts`, `BoardRecords.ts`, `MoveOffers.ts`, `JobControls.ts`, `ArtifactSessions.ts`, `@types/ArtifactSession.ts`, `utils/DocumentAgentJobUtil.ts`, `TicketHookPointViewUtil.ts`; `src/services/hephaestus/CodeApprovalAssembly.ts`, `CodeApprovalGitReads.ts`, `TicketArtifactsAssembly.ts` (the markdown predicate only); `cli/tickets/TicketReadingSubcommands.ts`; the ticket's record format (`src/adapters/ticket-records/` and its frozen problems) | 9.H; `TicketArtifactsAssembly.ts` then 9.E | 6.P, 6.N (none in stage 8 by its cut) |
| Board documents and instructions: `src/services/hephaestus/InstructionFiles.ts`, `BoardDocuments.ts`, `AgentInstructions.ts`, `BoardDocumentVersions.ts`, `BoardDocumentsReading.ts`, `ConstitutionCommits.ts`, `ConstitutionCommitAirlock.ts`, `src/services/lifecycle/@types/CustomsVerdict.ts`, `src/adapters/instructions-read/InstructionsReadWriter.ts` (code only; its docblock 9.B) | 9.I | 8.C (`ConstitutionCommits.ts`), 8.A (`BoardDocuments.ts` if the setup's constitution moves) |
| Gates: `src/services/hephaestus/GateStatistics.ts`, `JobGateRuns.ts`, `JobNextGateSteps.ts`, `JobLines.ts`, `GateRun.ts`, `StaleGreenRegates.ts`, `BuildJobPass.ts`'s gating, `@types/JobGateRun.ts`, `@types/BuildJobObservation.ts`; `src/domain/tracker-model/utils/NextGateStepUtil.ts`, `@types/Job.ts` (`PipelineStepEnding`), `constants/JobStates.ts`, `@types/PipelineFacts.ts`; `src/adapters/gate-outcome/@types/MergedTreeGate.ts` (its "checks line" comment) | 9.J; `@types/PipelineFacts.ts` then 9.E | 6.C, 6.H, 6.L |
| Attention and red handoffs: `src/shared/monitor/AttentionEntries.ts`, `src/adapters/red-handoff/RedHandoffIngestion.ts`, `src/services/hephaestus/RedHandoff.ts`, `TargetCatchUps.ts`, `constants/BuildJobCauses.ts`, `src/services/artifact-storage/TicketCommitRefs.ts`, `KeptCommitRefs.ts`, `constants/DecisionAndIncidentVocabulary.ts`, `src/adapters/report/ReportSchemas.ts`, `resources/prompts/RedHandoffMessage.md`, `cli/hephaestus/HephaestusWording.ts` | 9.K; then `AttentionEntries.ts` 9.E; `HephaestusWording.ts` 9.A | 8.B (`HephaestusWording.ts`'s pipeline agent part) |
| The contract's files (`packages/forge-contracts/@types/`, `constants/`, `package.json`'s version, `README.md`), `cli/hephaestus/routes/` (`HephaestusRoutes.ts`, `CommandRoute.ts`, `BoardStateReader.ts`), `src/services/hephaestus/HephaestusServer.ts` with its specs, the route recording, `docs/reference/hephaestus-api.md`, `bun.lock` for the contracts' version, forge's mappers (`src/adapters/board-document/utils/`, `src/adapters/board-commands/utils/`, `BoardReadingMappingUtil.ts`), `BoardState.ts`, `BoardDocumentAssembly.ts`, `MonitorSnapshotAssembly.ts`, `JobLiveFactsReader.ts`, `EventBroker.ts`, `TicketDocumentsAssembly.ts`, `src/services/render/` (`PipelineFlowGraph.ts` and `PipelineFactsAssembly.ts` removed or cut), `PagePayloadAssembly.ts`, `src/shared/constants/HephaestusApiContracts.ts`, `BoardVocabulary.parity.spec.ts`, `src/testing/BoardCommandSamples.ts` | 9.E; then the contract's version 9.C | 8.D |
| Gaia's server (`apps/gaia/src/adapters/forge-api/`, `src/adapters/page-api/` with `testing/`, `src/lib/forge-client/`, `src/features/page-server/` with `routes/TicketDocumentsRoute.ts` removed), the page's contract types (`apps/gaia/page/@types/board/`, `page/board/api/`, `src/shared/constants/PageContractVersions.ts`, `GaiaSystemVersions.ts`, `GaiaCompatibilityRegistry.ts`, `SupportedForgeVersions.ts`, `src/shared/@types/board/`), Gaia's forge recordings with `src/testing/RecordedAnswers.ts`, `apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md` | 9.E; then the versions and the recordings 9.C | 8.D |
| The page files a removed page type or kind breaks, for that removal only (at least `page/board/shell/WaitingOnUserModel.ts`, `page/views/attention/AttentionModel.ts`, `page/board/views/documents/TicketDocumentCommands.ts`, `JobStateUtil.ts`, the fleet fixtures under `page/testing/fixtures/`) | 9.L where it owns them; then 9.E; then 9.D or 9.M by section 4 | 8.I |
| Gaia's old pipeline view: `page/board/views/pipeline/flow/`, `editing/`, `live/`, `apply/ApplyChangesDialog*`, `dialogs/AgentStepDialog*`, `ReviewStepDialog*`, `MergeStepDialog*`, `GateDialog*`, `ProfileBox.tsx`, `PipelineDialogs.tsx` and every other file of `dialogs/` only they read, `gates/GatesTable*`, `GatesAreaModel*`, `GateRow.tsx`, `FlowWorkspace.tsx`, `PipelineView.tsx`'s `FlowScreen`, `page/board/shell/BoardApp.dom.tsx`, `page/testing/fixtures/storefront-board.ts`, `page/testing/PipelineDocumentArtboards.spec.tsx`, `page/board/utils/HookPointNameUtil.ts` (`hookOf`) | 9.G; then the pipeline view's files 9.D | 8.I (`FlowWorkspace.tsx`, `PipelineView.tsx`) |
| Gaia's shared page files: `page/styles/board/pipeline.css`, `page/testing/ArtboardScreens.tsx`, `page/Screens.visual.spec.ts`, `page/board/testing/PipelineFixture.ts`, `BoardStateFixture.ts`, `page/board/shared/commands/ControlCommandSender.ts` | 9.G (the removal); then 9.E (a removed type's entries); then 9.D | 8.I |
| The inbox, the fleet and the settings: `page/board/shell/WaitingOnUserModel.ts` with its spec, `page/board/views/questions/panel/`, `page/views/attention/`, `page/views/fleet/`, the settings (`src/shared/@types/GaiaSettings.ts`, `GaiaSettingsDefaults.ts`, `SettingsChoices.ts`, the settings file's adapter and format with `SettingsFile.spec.ts`, `SettingsWriter.spec.ts`, `SettingsFormatUtil.spec.ts`, `GaiaPanelModel.ts`), `src/adapters/page-api/FleetDocumentMapUtil.ts`, the fleet fixtures (`page/testing/fixtures/fleet-*.ts`, `src/adapters/page-api/testing/fleet-snapshot-*.ts`) | 9.L; then 9.E; then 9.M | none named |
| The pipeline page by eye: `page/board/views/pipeline/` (all but what 9.G removed), `page/shell/GaiaApp.tsx` (Help), `page/lib/design-system/molecules/Menu.tsx` and `Menu.css` (under the library's `CONSTITUTION.md`), `apps/gaia/docs/design/pipeline.md` ("Deviations from the guidelines" and what the pass finds) | 9.D, after 9.G, 9.E and 9.F | 8.E, 8.F, 8.G, 8.I |
| The ticket's screens by eye: `page/board/views/ticket-artifacts/`, `detail-panel/` (`TicketHooksModel.ts`, `TicketOverviewModel.ts`, `TicketMovesByHandModel.ts`), `documents/`, `questions/`, `page/board/markdown-editor/`, `page/board/flint/`, `page/board/shell/` (but `BoardApp.dom.tsx`, 9.G's), `page/board/testing/HookWaitFixture.ts`, `TicketDocumentsFixture.ts`, `page/styles/board/` but `pipeline.css` (`artifacts.css`, `detail-panel.css`, `controls.css`, `shell.css`, `progress.css`, `documents.css`, `conversation.css`, `markdown-editor.css`), the artifact frame, `apps/gaia/docs/architecture.md` (the security review) | 9.M, after 9.E and 9.L | 8.G (`documents/`) |
| Forge's documents: `apps/forge/docs/glossary.md`, `concepts/`, `operations/`, `figures/ticket-lifecycle/`, `research/compounding/data-and-improvements.md`, `README.md`; `src/shared/monitor/utils/NoticeWordingUtil.ts` with its spec, `cli/HephaestusNoticeWording.ts`, the comment of `src/services/hephaestus/@types/HephaestusStateDocument.ts`, `InstructionsReadWriter.ts`'s docblock, `src/shared/Environment.ts`'s comment; `.claude/rules/skills.md`; `docs/monorepo/context-pipeline.md` (sections 1 and 3 to 11), `hephaestus-talos.md`, `design.md`, `migration.md`, `entities-move.md`, `research/` | 9.B; `skills.md` then 9.C; `HephaestusStateDocument.ts` then 9.E | 8.B (`skills.md`) |
| Gaia's documents: `apps/gaia/docs/design/pipeline.md` (all but "Deviations from the guidelines"), `screens.md`, `board.md`, `tickets.md`, `agent-questions.md`, `apps/gaia/docs/README.md` (the row of `pipeline.md`), `.claude/rules/gaia.md` | 9.F; then `pipeline.md` 9.D; `gaia.md` 9.E, then 9.C | 8.I (`pipeline.md`'s "Deviations", `gaia.md`) |
| Forge's recordings and the end to end: the git recording and the recorded flow (above), `src/testing/RecordedTalosStages.ts`, `src/testing/AirlockAnswerSets.ts`, `FakeAgentAdapter.ts`, `ExamplePipelineAgent.ts`, `DrivePassHarness.ts`, `BoardFixtures.ts`, `src/lib/git/RecordedGitAnswers.integration.spec.ts`, `RecordedGitScenarios.integration.spec.ts`, every `cli/hephaestus/HephaestusDrivePass.*.spec.ts` with its twin, `CrashMatrix*.spec.ts`, `cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` with `FrozenOneTicketRoute.json` | 9.N; then 9.A for its removals only | 8.C |
| Install and the release: `cli/constants/InstallVersion.ts`, `cli/FrozenInstalledSurface.json`, `cli/InstalledSurface.spec.ts`, `cli/adoption/` with `FrozenClaudeInstall.json`, `cli/InstalledFiles.ts`, the install recording, the installed text (`skills/`, `resources/templates/Reference.md` and every installed template); `src/domain/talos/constants/TalosProtocol.ts`; `packages/forge-contracts/constants/ForgeSystemVersions.ts` and the contract's `package.json` version for the release | 9.C | 8.B (install), 8.D (versions) |

## 4. The packages

Effort is opus at medium unless marked. Every package is "build" or, for 9.D and 9.M, "review". Each package's "Owns"
adds its own files to its rows of section 3; a file outside them that its change needs goes, as a line, to the owner
section 2 names.

### 9.B Forge's documents and the run's

- Worktree `.claude/worktrees/9-B`; branch `claude/forge-context-pipeline-eb2941-9-B`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (forge's documents); `docs/cli.md` and `.claude/rules/forge.md` first in the stage, for
  statements untrue at C9 only.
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
    for five steps (`cut-stage-8.md` section 6).
  - `operations/getting-started.md`, `running-a-board.md` (the constitution's path, the ticket's body sections) and
    `runbook.md` (no `RED_HANDOFF_RESUMES_BEFORE_PARKING`; `parked:gate-halts-for-you` and `parked:merge-gate-red` in the
    table of holds, `stage-6-leftovers.md` item 24, `lines/6-C-unowned.md` item 7); `concepts/ticket-lifecycle.md`
    with `figures/ticket-lifecycle/happy-path.png` and `ways-back.png` redrawn (`lines/2-E-unowned.md` item 9);
    `research/compounding/data-and-improvements.md` without `briefs/defaults/` (`lines/6-A-unowned.md` item 7).
  - The words of a script's own risks: its secret in its own event log, the line sandbox's network all or nothing, a
    main line copy as text (`stage-4-leftovers.md` item 13), in the glossary's or the operations documents' entry on a
    script hook.
  - Code wording named for the documents: `NoticeWordingUtil.ts` with its spec, `cli/HephaestusNoticeWording.ts`
    (line 66) and `@types/HephaestusStateDocument.ts` (line 23) word `instructions-missing` as a launch refused for an
    instructions document, a constitution, or a main line git cannot read, with the spec planting no `briefs/defaults/`
    (`lines/6-A-unowned.md` item 6); `InstructionsReadWriter.ts`'s docblock names the full SHA-256 (item 5);
    `src/shared/Environment.ts`'s "checks line" reads "gate line" (`lines/4-E-unowned.md` item 1; the
    `MergedTreeGate.ts` comment is 9.J's).
  - `docs/monorepo/context-pipeline.md` sections 1 and 3 to 11 made true against section 2 (section 9's stage table
    with stages 7 and 8 as built, `cut-stage-8.md` section 6); `docs/monorepo/hephaestus-talos.md`: its opening and its
    "today", decisions 29, 36 and 37 against [143], and its storage paragraph against [173]; `design.md`,
    `migration.md`, `entities-move.md` and `research/monorepo-entities/strategy.md` marked as background where they
    contradict [139]; `research/context-pipeline/concept.html` marked older than section 2.
  - `docs/cli.md`'s statements untrue at C9 (the documents endpoint and the unreadable session record,
    `lines/5-J-unowned.md` item 2, `stage-5-leftovers.md` item 13); `.claude/rules/forge.md`'s.
- Takes: none addressed by name.
- Hands: lines to 9.E for `docs/reference/hephaestus-api.md` (a hook done by User worded as `hook-wait`,
  `stage-5-leftovers.md` item 13; anything else 9.B finds untrue there) and for `forge.md`'s sentences on what 9.E
  removes; lines to 9.H for `docs/reference/refusals.md` (`delivery-still-read` and format 9 missing); lines to 9.C for
  the installed text (`resources/templates/Reference.md` and `FrozenClaudeInstall.json` that still mention merging main,
  `stage-5-leftovers.md` item 13) and for `skills.md` after 9.A's removals; lines to 9.A for `docs/cli.md` on what 9.A
  removes.
- Decisions: [123], [139], [140], [143], [173], [174] to [183] as stated in the documents.
- Done when: no statement that section 2 of the handoff lists as outdated is still in a file of 9.B's row; the glossary
  and the operations documents name no `briefs/defaults/`, no checks line, no `CONSTITUTION.md` at the root, no merge
  accept, no `merging-main`, no 15 minutes; `bun run verify:forge` is green.
- Tests: `NoticeWordingUtil.spec.ts`; the documents' own link checks where they exist.

### 9.F Gaia's documents and rules

- Worktree `.claude/worktrees/9-F`; branch `claude/forge-context-pipeline-eb2941-9-F`; cut from C9. Depends on nothing.
- Owns: its row of section 3; `.claude/rules/gaia.md` first in the stage.
- Builds: the handoff's 9.B for Gaia, but `contracts.md` and `forge-requirements.md`, which go with the contract (9.E).
  `pipeline.md`: its header no longer says "Nothing here is built" (`stage-5-leftovers.md` item 15), its "Built in" and
  "Held by" lines name the forge and Gaia versions that built each part, "Not built yet" removed, `review-dark.md`
  corrected to `dark-mapping.md`, "Held for the owner", and each answered open point taken out of "Open, for the owner"
  (its points 1 to 7, settled by [139], [163] and [171], handoff section 2); its Entities step (SU3, "Six steps"), level
  rail, entity and track levels and Mono screens as decision [139] leaves them (`lines/0-E-unowned.md` item 1,
  `stage-1-leftovers.md` item 9); the four dark colour points settled by [163] and [171] (`lines/1-H-unowned.md` item
  1); the dark `--link` as built, `#ff914c`, an argued exception beside [171] (`lines/1-H-unowned.md` item 3; a reading,
  section 7); [58]'s "Editing a copy of version N" against the specification's "Draft · from version N"
  (`lines/1-J-unowned.md` item 1). `screens.md`, `board.md`, `tickets.md` and `agent-questions.md` made true, with the
  route by file name `documents/ticket/<id>/file/<fileName>` (`lines/5-K-unowned.md` item 2);
  `apps/gaia/docs/README.md`'s row of `pipeline.md`. `.claude/rules/gaia.md` rules 7 and 10 (the handoff's numbers;
  their text at C9 is rule 7, "The server binds `127.0.0.1` only", with its diagram, and rule 10, "Colour lives only in
  tokens"), made true.
- Takes: none addressed by name.
- Hands: lines to 9.E for `contracts.md`'s line 193 and anything else of the two contract documents
  (`stage-5-leftovers.md` item 15); lines to 9.D for a deviation the documents' pass finds in a painted screen.
- Decisions: [58], [82], [111], [139], [141], [155] to [157], [163], [171].
- Done when: no statement that section 2 of the handoff lists as outdated is in a file of 9.F's row; `pipeline.md` has
  no "Nothing here is built", no "Not built yet", no `review-dark.md`, no answered open point and no Entities step;
  `bun run verify:gaia` is green.
- Tests: none beyond verify, since no code changes.

### 9.G Gaia: the old pipeline view removed

- Worktree `.claude/worktrees/9-G`; branch `claude/forge-context-pipeline-eb2941-9-G`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (Gaia's old pipeline view); the shared page files first in the stage, for the removal.
- Builds: the handoff's 9.A for Gaia's page: the old pipeline view and everything only it reads go. `flow/` (with
  `PipelineFlowEditSender.ts`, which sends `pipeline-update-start`), `editing/`, `live/` (with `LivePipelineModel`,
  `MinimalPipelineNote`, `FlowActivityPanel`), `apply/ApplyChangesDialog*`, the old dialogs and the old gates area,
  `FlowWorkspace.tsx`, `PipelineView.tsx`'s `FlowScreen`, the board shell's spec that expects the live flow and the
  boards of `pipelineBoardStateOf('A5')` (`lines/1-I-unowned.md` item 4), `PipelineDocumentArtboards.spec.tsx`, their
  classes in `pipeline.css`, their artboards, fixture entries and visual cases, and `HookPointNameUtil.hookOf` with its
  spec case (`lines/6-O-unowned.md` item 3). A board with no applied version and no setup record opens the setup's
  welcome (8.E's, S8), not the live flow. The page's types of the old documents (`page/@types/board/BoardPipelineDocuments.ts`'s
  flow types) and the server's mapping stay: they are 9.E's, removed once nothing reads them. The edit mode's dialogs of
  `dialogs/steps/` and `dialogs/gates/`, `gates/GatesPanel*` and their classes stay (`lines/6-J-unowned.md` item 4).
- Takes: `lines/1-J-to-9-A.md` (named 9.A; the removal of Gaia's page is 9.G's, section 5); `stage-1-leftovers.md` item 7;
  `stage-6-leftovers.md` item 29 (the removal); `lines/6-I-unowned.md` item 1.
- Hands: lines to 9.E naming each page type and server mapping that has no reader after 9.G (the flow documents, the
  old applied `pipeline` document and, if only the old view read them, `pipelineHistory`, `pipelineChoices`,
  `pipelineAgentDefaults`), and the page kinds no view sends any more.
- Decisions: [46], [58], [92], [139].
- Done when: no file under `page/` imports a removed file; a search finds no `FlowScreen`, `FlowWorkspace`,
  `PipelineFlowModel`, `EditingAside`, `ApplyChangesDialog`, `FlowActivityPanel`, `AgentStepDialog`,
  `ReviewStepDialog`, `MergeStepDialog`, `GateDialog` (outside `dialogs/gates/`), `ProfileBox`, `GatesTable`,
  `GatesAreaModel` or `pipelineBoardStateOf('A5')`; every artboard still paints in both themes; `bun run verify:gaia`
  is green.
- Tests: the board shell's spec on a board with no record; the screens' visual spec.

### 9.H Forge: the agents of any file, and the moves by hand

- Worktree `.claude/worktrees/9-H`; branch `claude/forge-context-pipeline-eb2941-9-H`; cut from C9. Depends on nothing.
  Effort **high** (a file agent's moves, the record's format, the Hatch's hold, a moved approval).
- Owns: its row of section 3 (a file's agent); `Board.ts` and the refusals first in the stage.
- Builds:
  - **The agent of any file** (`stage-6-leftovers.md` item 1, `lines/6-P-unowned.md` items 1 to 3): `document propose`,
    `ready` and `ask` reach the agent of any markdown file of a ticket, the Ticket step's agent and the editing agent of
    a hook's file among them (`Board.liveDocumentAgentOf` reads `DocumentAgentJobUtil.isDocumentAgent`); the text of
    the file's versions is held as the spec's are (`BoardRecords`'s `documentTextsToRead`); an editing agent's edit is a
    version stamped `edit-session` (`ArtifactDeliverer`); `HatchInbox.ts` holds any file agent's requests to its turn's
    end, so Customs judges its snapshot before a move applies; `MoveOffers.jobOffersOf` and
    `JobControls.refuseADocumentAgent` offer such an agent no job-level stop or message, with a refusal that names the
    file. Its words: one sentence per refusal in `OperationRefusalWordingUtil.ts` and `refusals.md`.
  - **A relayed `pipeline write`** (`stage-6-leftovers.md` item 2, `lines/6-D-unowned.md` item 1):
    `RELAYED_COMMAND_CONTEXT` in `HatchInbox.ts` reads the main line's board document (`mainBoardDocumentOf`), so the
    write is served, not refused `board-document-unread-on-the-main-line`.
  - **A move by hand past Approve the spec or Approve the plan** (`stage-5-leftovers.md` item 5,
    `lines/5-I-unowned.md` item 7): a new entry kind of the ticket's record, read as the document's approval, with the
    record's format raised once and its frozen problems retaken; the rule of the offer moves from
    `CodeApprovalAssembly.ts` to `MoveOffers.ts`.
  - **The view's standings required, and `ticket show` prints the moves by hand** (`stage-5-leftovers.md` item 6):
    `TicketHookPointViewUtil.ts`'s `standings` is required; `TicketReadingSubcommands.ts` prints each move offered.
  - **A bring-up stopped with no session** ends `bring-up-abandoned` with cause `stopped-by-user`, its branch reset as
    an abandoned bring-up's (`stage-5-leftovers.md` item 8, `lines/5-G-unowned.md` item 9); whether its ticket is held:
    a reading (section 7).
  - **The markdown predicate once** (`lines/5-J-unowned.md` item 7): `ArtifactSessions.ts` exports it and
    `TicketArtifactsAssembly.ts` reads it. **`ArtifactSession.ts`'s docblock** of the message source `board`
    (`lines/5-L-unowned.md` item 3). **`refusals.md`** gains `delivery-still-read` and format 9's refusal
    (`stage-5-leftovers.md` item 13; 9.B's line, else 9.H reads the item itself).
- Takes: `lines/9-B-to-9-H.md` if written before 9.H's last commit.
- Hands: lines to 9.E for the contract (a file agent's refusal reaches Gaia as forge's sentence, `ForgeRefusalDocument`,
  so no shape is expected; a new move kind in `movesByHand` if the page must show it), for `forge.md`'s sentences and
  for `docs/cli.md` (`ticket show`, the new refusals); lines to 9.N for the closing spec's turn of the Ticket step's
  agent and for any git or Talos call shape the file agent's proposal makes.
- Decisions: [33], [109], [112], [128], [129], [149], [150], [180].
- Done when: the Ticket step's agent and a hook file's editing agent each propose a change of their file, mark it
  ready and ask a question, and are offered no job-level stop; a relayed `pipeline write` from the pipeline agent beside
  a board document is served; a move by hand past Approve the spec is offered and recorded; `ticket show` prints the
  moves; a sessionless bring-up stopped by User ends `bring-up-abandoned`; the end to end specs of stages 1 to 8 and the
  frozen route stay green; `bun run verify:forge` is green.
- Tests: `DocumentAgentControls.spec.ts`, `HatchInbox` specs, `MoveOffers` and `JobControls` specs with a file agent and
  a sessionless bring-up, the ticket record's frozen problems, `TicketReadingSubcommands` spec.

### 9.I Forge: board documents, instructions and their copies

- Worktree `.claude/worktrees/9-I`; branch `claude/forge-context-pipeline-eb2941-9-I`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (board documents and instructions); the draft's edit files and `@types/PipelineSetup.ts`
  first in the stage.
- Builds:
  - **A copy read from the main line** (`stage-6-leftovers.md` item 3): `InstructionFiles.stepInstructionsReadingOf`
    reads a board's copy through the main line's reading (`MainLineReads`), as the constitution is read, so a copy
    committed while the main checkout is on another branch is read at the next launch.
  - **One name for each fact** (`stage-6-leftovers.md` item 4): the six copies' file names once
    (`InstructionFiles.AGENT_INSTRUCTION_FILES` reads `BoardDocuments.INSTRUCTIONS_FILE_NAMES_OF_STEPS`);
    `CopyableAgentStep` only in `Pipeline.ts` (`AgentInstructions.ts` imports it; `Pipeline.ts` does not change);
    `BoardDocuments.hookInstructionsPathOf`'s old export removed.
  - **Copies** (`stage-6-leftovers.md` item 5, `lines/6-D-to-6-M.md`): a copy already on the main line is written as a
    change of it, and the draft's commit removes a returned copy through the commit's own staging
    (`ConstitutionCommits.ts`), not only through the recorded staging.
  - **Who applied a commit no version made** (`stage-6-leftovers.md` item 9, `lines/6-C-unowned.md` item 3,
    `lines/6-K-unowned.md` item 4): `BoardDocumentVersions.applierOf` serves `{by: 'commit', commit, author, at}` from
    `log -1 --format=%an%x00%ae%x00%cI <commit> --`, on a spec over the git port.
  - **`instruction-file-changed`** leaves `CustomsVerdict.ts` (`lines/6-A-unowned.md` item 3).
  - **A refusal inside an edit with its place** (`lines/5-E-unowned.md` item 2, `stage-5-leftovers.md` item 11's second
    half): `PipelineDefinitionEditUtil.definitionAfterEdit` returns the definition it made beside its refusal, so the
    route can place `delivery-still-read` inside a moved or saved hook.
- Takes: none addressed by name.
- Hands: lines to 9.E for the contract's author and time of a commit no version made (and Gaia's "committed outside a
  version" with its author, which 9.D draws), for `CommandRoute.editedDefinitionOf`'s place, for the worded refusal of a
  board document's commit of no version (`unknown-board-document-version`, `stage-6-leftovers.md` item 10,
  `lines/6-K-unowned.md` item 5), and for `forge.md`; lines to 9.N for the git call shapes (the author's `log`, the main
  line's `show` of a copy if the recording lacks it).
- Decisions: [112], [132], [134], [173], [177], [178].
- Done when: a copy committed while the main checkout is on another branch is read at the next launch; each named fact
  has one reference; a copy already on the main line can be written and a returned copy removed; `applierOf` names the
  author and the time; no file names `instruction-file-changed`; a refused hook edit carries the definition it made;
  `bun run verify:forge` is green, with the end to end specs of stages 6 and 8.
- Tests: `InstructionFiles` and `BoardDocuments` specs, `ConstitutionCommits` specs, `BoardDocumentVersions.spec.ts` on
  the git port's answers, `PipelineDefinitionEditUtil.hooks.spec.ts`.

### 9.J Forge: gate steps by the ticket's version, and the log

- Worktree `.claude/worktrees/9-J`; branch `claude/forge-context-pipeline-eb2941-9-J`; cut from C9. Depends on nothing.
  Effort **high** (two versions placing different gates, the green's phase hash, the sweep, the log's format).
- Owns: its row of section 3 (gates); the log's types and `Playbook.ts` first in the stage.
- Builds:
  - **A ticket's gate steps from its own version** [176] (`stage-6-leftovers.md` item 8, `lines/6-C-unowned.md` item 8):
    the switch, the gates a run runs, the green's phase hash, `greenIsCurrent`, the run's manifest and
    `NextGateStepUtil` read the version the ticket was filed under (`Board.pipelineOfTicket`, which exists, so 9.J needs
    no change of `Board.ts`; a method it lacks is a line to 9.E), so a green of a ticket filed under another version is
    not judged stale every sweep, and each code agent's gates of [183] are its ticket's. Where the applied version places
    a gate the ticket's does not: a reading (section 7).
  - **A prepare step's typical time** (`stage-6-leftovers.md` item 6, `lines/6-L-unowned.md` item 2): `GateStatistics`
    counts the `pipeline-step-ran` records of `stepKind: 'prepare'` by the step's name, as gates are counted.
  - **The gate log** (`stage-6-leftovers.md` item 7): `pipeline-step-ran` names a gate by its id beside its run name, so
    a renamed gate's earlier runs count; a gate that could not run is logged with the ending `cannot-run`
    (`PipelineStepEnding` in `@types/Job.ts`, `constants/JobStates.ts`, `GateRun.stepRunsOf`, `JobLines.stepRunsOfLine`,
    `lines/6-C-unowned.md` item 4); the log's format raised once and its frozen tables retaken.
  - **The asking job** (`stage-5-leftovers.md` item 9, `lines/5-I-unowned.md` item 5): `decision-opened` and
    `incident-opened` name the job that asked, optional where Hephaestus opens one (`Decisions.ts`, `Playbook.ts`), so a
    ticket's answered questions name the asking job's kind after the job left the board.
  - **One shape of a gate's statistics** (`lines/6-L-unowned.md` item 1): `GateStatistics.ts` names
    `GateStatisticsFacts` in place of its own `GateStatisticsOfGate`.
  - The "checks line" comment of `MergedTreeGate.ts` reads "gate line" (`lines/4-E-unowned.md` item 1).
  - If still open at C9: `JobPreparation.worktreeGitFolderOf` moved behind the git boundary (`lines/6-H-unowned.md`
    item 4).
- Takes: none addressed by name.
- Hands: lines to 9.E for the contract (a prepare step's statistics beside `gateStatistics`; `cannot-run` in the facts'
  `stepRunTimes`; the asking job's kind on an answered question if the page shows it), for `forge.md` and for
  `docs/cli.md`; lines to 9.D for the Gates panel's "Typical time:" on a prepare step (through 9.E's page type); lines to
  9.N for a crash or end to end case of a ticket filed under an older version.
- Decisions: [43], [52], [90], [107], [143], [172], [176], [183].
- Done when: a ticket filed under version 1 runs version 1's gate steps after version 2 changed them, its builder is
  told version 1's Build gates, and its green is not judged stale; a prepare step has statistics; a renamed gate's runs
  are counted; a gate that could not run is logged `cannot-run`; an answered question names its asking job; the end to
  end specs of stages 1 to 8 and the frozen route stay green; `bun run verify:forge` is green.
- Tests: `NextGateStepUtil` and `JobNextGateSteps` specs over two versions; `StaleGreenRegates.spec.ts`;
  `GateStatistics.spec.ts`; the log's frozen tables; `Decisions` specs.

### 9.K Forge: attention, red handoffs and retired internals

- Worktree `.claude/worktrees/9-K`; branch `claude/forge-context-pipeline-eb2941-9-K`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (attention and red handoffs); `HephaestusWording.ts` first in the stage.
- Builds:
  - **Attention** (`stage-5-leftovers.md` item 7, `lines/5-O-unowned.md` item 1): forge emits `code-asked-again` and
    `bring-up-stalled`, which the contract declares, and words a ticket at Approve the code as the approval it waits
    for, not "Accept": `AttentionEntries.ts` no longer makes `merge-accept` (`mergeAcceptEntryOf`; the kind it makes is a
    reading, section 7).
  - **Red handoffs** (`lines/4-H-unowned.md` item 4, `lines/5-G-unowned.md` items 2 and 3, `stage-4-leftovers.md`
    item 11, `stage-5-leftovers.md` item 14): `RedHandoffMessage.md`'s last sentence filled per job kind (a build or a
    review parks the ticket for User; a hook with "May change the code" could not run and the ticket waits at its hook
    point; a bring-up is abandoned), in ASD-STE100; the red handoff kind `merge-conflict`, written by nothing, leaves
    `RedHandoffIngestion.ts`, `RedHandoff.ts` and `HephaestusWording.ts`, with the stored format's change; the stored
    `callBudget` of a red handoff, read by nothing, leaves `TargetCatchUps.ts` and the stored format
    (`stage-6-leftovers.md` item 13).
  - **Retired internals** read by nothing: `reReviewFailed` in `BuildJobCauses.ts` (`lines/5-G-unowned.md` item 4; the
    Airlock's own cause in `AirlockCauses.ts` stays); `TicketCommitRefs.keepUnkeptCommits` with its spec cases, and
    `KeptCommitRefs.keptRefsUnder` if nothing else reads it (`lines/5-I-unowned.md` item 8); `QUESTIONS_SECTION_HEADING`
    (`stage-2-leftovers.md` item 5); the unused effect-reading report schema in `ReportSchemas.ts`
    (`stage-5-leftovers.md` item 10).
- Takes: none addressed by name.
- Hands: lines to 9.E for `merge-accept` out of the contract's attention kinds and Gaia's (no forge value maps to it
  after 9.K), and for `forge.md`; lines to 9.N for the git shapes of the kept refs that go.
- Decisions: [53], [65], [116], [129], [130], [147].
- Done when: forge emits `code-asked-again` and `bring-up-stalled` where their cause holds and no `merge-accept`; the red
  handoff's message names each job kind's end; no file names `merge-conflict` as a red handoff kind, `reReviewFailed`
  in `BuildJobCauses.ts`, `keepUnkeptCommits`, `QUESTIONS_SECTION_HEADING` or a red handoff's `callBudget`; `bun run
  verify:forge` is green, with the end to end specs of stages 5 and 6.
- Tests: `AttentionEntries` specs; `HephaestusWording` spec of the red handoff per job kind; the red handoff's stored
  format spec.

### 9.L Gaia: the inbox, the fleet and the settings

- Worktree `.claude/worktrees/9-L`; branch `claude/forge-context-pipeline-eb2941-9-L`; cut from C9. Depends on nothing.
- Owns: its row of section 3 (the inbox, the fleet and the settings).
- Builds: a waiting `sign-off` opens the approval, not the ticket's form (`WaitingOnUserModel.ts`,
  `ARTIFACTS_ROUTED_KINDS`, `stage-5-leftovers.md` item 19); the questions panel's Acceptance list marks a waiver User
  granted from `ticket.waivers` [150] (`QuestionBackgroundColumn.tsx`, `lines/5-M-unowned.md` item 4); the fleet's link
  of a `hook-wait` or a `ticket-held` opens the ticket's artifacts (`stage-4-leftovers.md` item 16,
  `lines/4-J-unowned.md` item 3); the setting `reviews-and-merge-accepts` renamed for what it holds, with Gaia's
  settings format raised once and an older one refused and set up again (`stage-5-leftovers.md` item 18,
  `lines/5-O-unowned.md` item 3; the root's "Stored formats before 1.0"); the waiting list's words of `merge-accept`
  removed where the kind is still listed (`lines/5-O-unowned.md` item 2; the kind itself 9.E's).
- Takes: none addressed by name.
- Hands: lines to 9.E for the fleet document's setting key and the page kinds the inbox no longer names; lines to 9.M
  for the painted inbox and fleet.
- Decisions: [128], [150].
- Done when: a sign-off in the inbox opens the approval; a granted waiver is marked; a hook's wait in the fleet opens
  the ticket's artifacts; no file names `reviews-and-merge-accepts`; `bun run verify:gaia` is green.
- Tests: `WaitingOnUserModel` spec; the questions panel's spec; the fleet's link spec; the settings' format specs.

### 9.E Contract, forge's mappers and Gaia's server

- Worktree `.claude/worktrees/9-E`; branch `claude/forge-context-pipeline-eb2941-9-E`; cut after the eight C9 packages
  are merged. Effort **high** (three apps, the contract's parity, every retired kind and value).
- Owns: its rows of section 3 (the contract's files, Gaia's server, the page's contract types); `Board.ts`, the command
  files, the refusals, the draft's edit files, `forge.md` and `gaia.md` after the C9 packages; the page files a removed
  type breaks, for that removal only; `PipelineFixture.ts` and `BoardStateFixture.ts` for that removal only.
- Builds: the handoff's 9.A for the contract, and the stage's contract additions.
  - **The old documents out**: the board document's `pipeline` (the old applied record) and `pipelineFlow` with
    `PipelineFlowNodeDocument` and every type only they hold, from the contract, forge's mappers
    (`BoardPipelineMappingUtil.ts`, `BoardDocumentAssembly.ts`, `EventBroker.ts`, `BoardState.ts`), Gaia's server
    (`PipelineMapUtil.ts`, `PipelineDocumentMapUtil.ts`, `BoardDocumentShapes.ts`) and the page's types;
    `src/services/render/PipelineFlowGraph.ts` with its spec removed, and `PipelineFactsAssembly.ts` cut to what the
    record's facts still read, or removed (`stage-1-leftovers.md` item 2, `lines/1-F-unowned.md` item 5).
    `pipelineHistory`, `pipelineChoices` and `pipelineAgentDefaults` go too if 9.G's lines say nothing else reads them.
  - **The retired kinds out** of the contract, `ControlCommand.ts`, forge's command mappers, `BoardCommandSamples.ts`,
    `HephaestusApiContracts.ts`, Gaia's server and the page's types: `merge-accept`, `merge-update`,
    `ticket-document-*` with `-approve` and `-effect-read` (`lines/5-L-unowned.md` item 1, `lines/5-M-unowned.md` item 1,
    `lines/5-O-unowned.md` item 7), `pipeline-agent-advise`, `pipeline-update-start`, `pipeline-draft-edit`, `-undo`,
    `-discard` (`lines/1-D-to-1-F.md`), the setup's retired values (the steps `agent` and `design`, the modes `update`
    and `advise`, `SetupEditDocument`, the sources' documents, `pipeline-constitution-edit`'s `draftedFrom`) (S8); their
    controls and `Board.ts`'s handling; `ticket-document-effect-read`'s Customs admission.
  - **The retired values out**: `merging-main` from `JOB_STATES` with Gaia's `JobStateUtil.ts`; `if-person-approved`
    from the vocabulary; `before-human-code-review` from `MergePlacement`; the attention kind `merge-accept`
    (`lines/5-N-unowned.md` item 4) from the board's and the monitor's kinds and Gaia's mirrors; the board document's and
    the page's ticket `commit` with `BoardModelLeaves.ts`' path check (`lines/5-N-unowned.md` item 2); the monitor's
    `callBudget` renamed for the job's bound in turns (`lines/6-G-to-6-N.md` item 1, `lines/6-N-unowned.md` item 1).
  - **Gaia's interim documents route out** (`stage-5-leftovers.md` item 17, `lines/5-J-unowned.md` item 4,
    `lines/5-K-unowned.md` items 3 and 4, `lines/5-N-unowned.md` item 3): `TicketDocumentsRoute.ts`, its composers,
    `TicketDocumentsClient.ts`, `GaiaTicketDocumentsDocument`, `gaiaTicketDocuments` in `PageContractVersions.ts`, the
    effect types and `outOfDate`, the editor's message, proposal, anchor and line-range types moved to
    `TicketArtifactsDocuments.ts`; forge's `documents` event with `TicketDocumentsAssembly.ts` if nothing reads them
    (`lines/5-J-unowned.md` item 6), and `EventBroker.announceTicketDocuments` (`lines/5-L-unowned.md` item 5).
  - **What the stage adds**: a prepare step's statistics and `cannot-run` (9.J's lines), the author and time of a
    commit no version made (9.I's), the worded refusal `unknown-board-document-version` in forge's `BoardRefusal.ts`
    with Gaia's ingestion of it in place of the bare 404 (`stage-6-leftovers.md` item 10, 9.I's line), a refused hook
    edit placed at its row (`CommandRoute.editedDefinitionOf`, 9.I's line), the asking job if 9.J asks it, the setting
    key of 9.L.
  - **The versions**: the contract's minor raised once, forge's `FORGE_SYSTEM_VERSIONS` and Gaia's system version and
    `SUPPORTED_FORGE_VERSION` with it, as 8.D did; the minimum supported raised so no retired document or kind is kept
    for an older client (a reading, section 7). The documents of the contract: `hephaestus-api.md` (9.B's lines),
    `apps/gaia/docs/contracts.md` and `forge-requirements.md` (9.F's lines), the contract's `README.md`.
- Takes: the lines of 9.B, 9.F, 9.G, 9.H, 9.I, 9.J, 9.K and 9.L to 9.E.
- Hands: lines to 9.A for the forge internals the removed kinds leave unread (the refusal `command-replaced` if no kind
  raises it, the old record's helpers) and for `docs/cli.md` and `forge.md`; lines to 9.D and 9.M for the page's new
  facts (a prepare step's time, `cannot-run`, the author of a commit no version made) and the removed kinds' words;
  lines to 9.C for the recordings it did not retake and the versions it raised.
- Decisions: [46], [58], [92], [128] to [131], [134], [139], [173].
- Done when: a search over `apps/` and `packages/` finds no reader of a removed document, kind or value (the names above);
  `BoardVocabulary.parity.spec.ts` and `ForgeControlCommandKinds.spec.ts` hold; the added facts are served and mapped;
  the route recording and the Gaia recordings the change moves are retaken; `bun run verify` is green.
- Tests: the contract's specs, the mappers' specs, Gaia's ingestion and page-server specs, `HephaestusApi.integration.spec.ts`.

### 9.N Forge's recordings and the end to end

- Worktree `.claude/worktrees/9-N`; branch `claude/forge-context-pipeline-eb2941-9-N`; cut after 9.H, 9.I, 9.J and 9.K
  are merged. Effort **high** (every recorded flow stage the run left, a new end to end over the whole route, the frozen
  route's amendment).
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
    `lines/6-C-unowned.md` item 6, `testing/AirlockAnswerSets.ts`);
  - the frozen route's two `merge update` variants rewritten as `code bring-up` variants, with the `update-ref` and
    `rev-parse` records taken, as an amendment with its reason (`stage-5-leftovers.md` item 16);
  - a turn of the Ticket step's agent through the DrivePass, with the snapshot place `document-agent/001-ticket.md`
    recorded (`stage-6-leftovers.md` item 17, `lines/6-C-unowned.md` item 1), and 9.H's proposal on its file;
  - a constitution changed between a launch and its resume (`stage-6-leftovers.md` item 18, `lines/6-C-unowned.md`
    item 2); the [179] case of a draft holding a model for a fixed agent (item 22);
  - the new git call shapes: `git add -- <removed path>` with the missing blob, the code change's `git diff ...
    refs/heads/<target>...<commit> --`, the author of a commit no version made (`stage-6-leftovers.md` item 19, 9.I's
    lines); the instruction-file scenarios that lost their V11 cases (`lines/6-A-unowned.md` item 4); the two shapes no
    code makes (`COMMITS_OF_A_PATH_TWO`, `COMMITS_OF_A_PATH_AT_NO_COMMIT`, `lines/5-J-unowned.md` item 5) and 9.K's kept
    refs removed; `RecordedGit.ts` and `RecordedTalosStages.ts` as the recording's own files (`stage-5-leftovers.md`
    item 12, `lines/5-H-unowned.md` item 2, `lines/5-I-unowned.md` items 1 and 2);
  - `artifact-findings-send`'s end to end, if the closing spec reaches it (`stage-5-leftovers.md`, "Notes").
  The route recording and Gaia's `hephaestus-fetch-ticket-documents` that `stage-6-leftovers.md` item 21 names are 9.E's
  and 9.C's; 9.N checks neither.
- Takes: the lines of 9.H, 9.I, 9.J and 9.K to 9.N.
- Hands: lines to 9.A for a spec of a removed kind that the new cases drive; lines to 9.C for a Talos protocol change.
- Decisions: [47], [51], [116], [128] to [131], [147], [176], [179], [183].
- Done when: the stage's end to end and every earlier one pass with their twins; the frozen route passes twenty
  separate runs with its amendment; every case named above is a spec or a recorded reason why it cannot be (a reading);
  no forge recording holds a call shape no code makes; `bun run verify:forge` is green.
- Tests: the specs it writes; `RecordedGitAnswers.integration.spec.ts`, `RecordedGitScenarios.integration.spec.ts`.

### 9.A Forge: the old record and the last retired values removed

- Worktree `.claude/worktrees/9-A`; branch `claude/forge-context-pipeline-eb2941-9-A`; cut after 9.B, 9.E and 9.N are
  merged. Effort **high** (the old record across forty specs and helpers, the stored formats' retired values).
- Owns: its rows of section 3 (the record); `Board.ts`, `Playbook.ts`, the log's types, the draft's edit files, the
  command files, the refusals and `forge.md` last in the stage; the specs and testing helpers that import the old
  record, for that removal only; `HephaestusWording.ts` after 9.K.
- Builds: the handoff's 9.A for forge:
  - **The old record**: `Pipeline` and its part types, `PipelineFromDefinitionUtil.ts`,
    `PipelineDefinitionOfPipelineUtil.ts`, `PipelineUtil`'s old helpers (`contentHashOf`, `resolvedInstructionsOf`,
    `minimalPipelineOf`), `PipelineChangeUtil.ts` if only the old record reads it; the specs' and helpers' fixtures
    (`AppliedPipelineBoard.ts`, `PipelineRecordsOfPipeline.ts`, `StoredPipelineRecords.ts`, `HookPointWorld.ts`) built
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
    `lines/5-I-unowned.md` item 3); a stored `mergeAccepted` if any reader is left (none found at `80846e948`).
  - **Refusal codes nothing raises**: `assistant-`, `tools-`, `agent-`, `reach-without-pipeline`, `constitution-moved`
    (`cut-stage-8.md` section 6) (S8), and `command-replaced` if 9.E leaves it unraised.
  - Every rule-file and `docs/cli.md` sentence the removals and the C9 packages' lines make untrue.
- Takes: the lines of 9.B, 9.E and 9.N to 9.A, and the C9 packages' lines that 9.E did not take.
- Hands: lines to 9.C for each installed file that names a removed verb or option, and for `skills.md`.
- Decisions: [46], [92], [123], [132], [139], [176].
- Done when: a search finds no `interface Pipeline`, `PipelineFromDefinitionUtil`, `PipelineDefinitionOfPipelineUtil`,
  `minimalPipelineOf`, `resolvedInstructionsOf`, `InstructionEntry`, `DEFAULT_DOCUMENTS_OF_ROLE`, `if-person-approved`,
  `out-of-date`, `plan-out-of-date` or a ticket state's `commit` in `apps/forge`; the stage's end to end, every earlier
  one and the frozen route pass; `bun run verify` is green.
- Tests: the frozen tables of the pipeline, the ticket state and the log; the specs it rewrites keep their cases.

### 9.D The by-eye pass: the pipeline page and the setup

- Worktree `.claude/worktrees/9-D`; branch `claude/forge-context-pipeline-eb2941-9-D`; cut after 9.E, 9.F and 9.G are
  merged. Effort **high** (every pipeline and setup screen in both themes). Review, then build what it finds.
- Owns: its row of section 3 (the pipeline page by eye); the shared page files last in the stage; `pipeline.md` after
  9.F.
- Builds: the handoff's 9.D for the Pipeline tab: view mode, edit mode, every step, hook, approval and gate dialog,
  the side panels, the help panel, the setup's five steps (S8), the board documents' versions; each painted screen in
  both themes against its artboard (`pipeline.md` with `dark-mapping.md`), each difference built to the design or argued
  and listed under "Deviations from the guidelines". With it: "Help" in Gaia's top bar opening the pipeline's help panel
  (`stage-1-leftovers.md` item 6, `lines/1-I-unowned.md` item 1); the library's `Menu` with an upward placement and
  outside a dialog's scrolling body (`lines/1-I-unowned.md` item 3, `lines/5-F-unowned.md` item 1,
  `stage-5-leftovers.md` item 26); PD3's file-name help, the hint of "May change the code" when off, the bound stepper's
  unit (`stage-4-leftovers.md` item 17); the Ticket step's model and effort sent from its step dialog, against 6.G's
  launch (`stage-6-leftovers.md` item 30); the page files changed only to compile in the pipeline's rows
  (`stage-6-leftovers.md` item 25); the Gates panel's "Typical time:" from a prepare step's statistics and a commit no
  version made named with its author (9.E's page types).
- Takes: the lines of 9.E, 9.F and 9.J to 9.D.
- Hands: lines to the stage's close for any deviation outside its screens.
- Decisions: [61], [82], [90], [98], [111], [113], [141], [163], [171].
- Done when: every mark of the specification on the Pipeline tab and the setup has a painted screen in both themes;
  every difference is built or listed; `bun run verify:gaia` is green.
- Tests: the screens' visual spec in both themes; the `.dom.tsx` specs of the changed controls.

### 9.M The by-eye pass: the ticket's screens, the shell and the fleet

- Worktree `.claude/worktrees/9-M`; branch `claude/forge-context-pipeline-eb2941-9-M`; cut after 9.E and 9.L are
  merged. Review, then build what it finds.
- Owns: its row of section 3 (the ticket's screens by eye); the inbox and fleet files after 9.L.
- Builds: the handoff's 9.D for every screen outside the Pipeline tab: the ticket's artifacts and approvals (TK1 to
  TK10), the ticket form, the editor, the questions panel, the inbox and the fleet, each in both themes against its
  artboard. With it: the board's popovers and veil on `--popover-surface`, 1px `--line-strong` and `--shadow-menu`
  (`stage-1-leftovers.md` item 8, `lines/1-H-unowned.md` item 2); the key caps of `.board-key-hint kbd`
  (`lines/1-I-unowned.md` item 2); "Open the ticket's folder" (`stage-2-leftovers.md` item 10); the artifact frame's
  navigation gap with the security review in `apps/gaia/docs/architecture.md` (item 11); TK1's previews, TK9's tag age
  and the status pill's clipped text (`stage-5-leftovers.md` item 26); the ticket form's hook points from the ticket's
  own lists through `TicketArtifactsClient.ts` (`stage-6-leftovers.md` item 26, `lines/6-O-unowned.md` item 1);
  `HookWaitFixture.ts`'s current step and pipeline at its hook point, and its no offering the red's accept
  (`stage-6-leftovers.md` item 27, `lines/6-O-unowned.md` item 2, `lines/5-O-unowned.md` item 6); the page files changed
  only to compile in the ticket's rows (`stage-6-leftovers.md` item 25); the editor's gutter (`lines/6-J-unowned.md`
  item 2) and the Flint habitats (`stage-6-leftovers.md` item 31, `lines/6-F-unowned.md` item 2).
- Takes: the lines of 9.E and 9.L to 9.M.
- Hands: lines to the stage's close (`lines/9-M-unowned.md`) for `ArtboardScreens.tsx` (the TK8 correction that the
  fixed fixture makes needless), `Screens.visual.spec.ts` and the deviations it lists for `pipeline.md`.
- Decisions: [61], [128], [141], [149], [150], [163], [171].
- Done when: every screen outside the Pipeline tab paints in both themes against its artboard; each difference is built
  or handed as a deviation; the popovers stand on the library's tokens; `bun run verify:gaia` is green.
- Tests: the screens' visual spec in both themes; the `.dom.tsx` specs of the changed controls.

### 9.C Versions and Gaia's recordings

- Worktree `.claude/worktrees/9-C`; branch `claude/forge-context-pipeline-eb2941-9-C`; cut after 9.A, 9.B and 9.F are
  merged.
- Owns: its row of section 3 (install and the release); Gaia's recordings and `gaia.md` after 9.E; `skills.md` after
  9.B; the contract's version after 9.E.
- Builds: the handoff's 9.C: the system version, `INSTALL_VERSION`, the Talos protocol, Gaia's versions; every Gaia
  recording retaken from a scratch forge driven past a run (a ticket at Approve the code, a move by hand, a red's
  accept, a hook's file, a version and a commit a run made, a bring-up's gates: `lines/5-N-unowned.md` item 5,
  `lines/6-N-unowned.md` item 5, `stage-2-leftovers.md` item 8, `stage-3-leftovers.md` item 12); the installed text
  (9.B's and 9.A's lines: `Reference.md` and `FrozenClaudeInstall.json` without merging main, the skills without a
  removed verb) with `INSTALL_VERSION` raised once and the frozen tables and install recording retaken; the release's
  versions of the board and monitor endpoints and the registry (`stage-4-leftovers.md` item 19); the Talos protocol
  raised only if 9.N's lines say a message changed.
- Takes: the lines of 9.A, 9.B, 9.E and 9.N to 9.C.
- Hands: none known.
- Decisions: [46], [173], and the root's "Stored formats before 1.0".
- Done when: no forge recording is stamped `authored` (`path-chooser`, a dialog a person answers, stays as the
  warning the rules name; a reading, section 7); every recording's stamp is current; the supported-forge check gives no
  warning (`SUPPORTED_FORGE_VERSION` equals forge's current version); `bun run verify` is green.
- Tests: `InstalledSurface.spec.ts`, the adoption's frozen table, the recording-stamp check, the supported-forge check.

## 5. Owners this cut gives or changes

**Changed from the handoff, the notes and the leftovers files, argued:**

- **Fourteen packages, not four in a row.** The handoff runs 9.A to 9.D one after the other; User's instruction is to
  run in parallel as far as the files allow. The handoff's goals are kept and each is cut by its files (section 2).
- **9.A's removal is three packages by layer: 9.G (Gaia's page), 9.E (the contract with forge's mappers and Gaia's
  server) and 9.A (forge's record).** A type leaves the contract only when its readers have gone, and forge's record
  only when the contract's mapper no longer reads it; one package would touch three apps and take as long.
- **The behaviour the earlier stages gave "9.A" is four forge packages at C9 (9.H, 9.I, 9.J, 9.K) and one Gaia
  package (9.L)**, cut by their files: a file's agent and the moves by hand; board documents and instructions; gates and
  the log; attention and red handoffs; the inbox, the fleet and the settings. The items keep their leftovers files'
  owner in name ("9.A") and get a package here (section 6).
- **`lines/1-J-to-9-A.md` goes to 9.G**, the package that removes Gaia's old view; 9.A is forge's in this cut.
- **The contract's retired values and kinds go in 9.E, not 9.C.** `cut-stage-8.md` section 6 names 9.C for the
  contract's retired values and its major bump. A removed value is a contract change, made by the contract's owner with
  its mapper and Gaia's server in one commit; the version raise goes with it as a minor (forge 7 is not released). 9.C
  keeps the release's versions over the whole stage.
- **9.B is two packages: forge's documents (9.B) and Gaia's (9.F).** The two apps' documents share no file.
  `contracts.md`, `forge-requirements.md` and `hephaestus-api.md` go to 9.E; `refusals.md` to 9.H, then 9.E, then 9.A;
  `docs/cli.md` from 9.B to 9.E to 9.A: each changes with the code it describes, as the stage 8 cut has it.
- **`pipeline.md` passes 9.F, then 9.D**: 9.F corrects the specification, 9.D lists the deviations it finds.
- **9.C is two packages: forge's recordings and the end to end (9.N), and the versions with Gaia's recordings (9.C).**
  Forge's recordings need only forge's final behaviour and run beside the contract (9.E); Gaia's recordings need the
  final contract and forge, and 9.C runs last.
- **9.D is two packages: the pipeline page and the setup (9.D), and the ticket's screens, the shell and the fleet
  (9.M).** Their files are disjoint but for the shared page files, which 9.D owns; 9.M hands its lines for them to the
  stage's close.
- **`RedHandoffMessage.md` goes to 9.K, not 9.B** (`lines/4-H-unowned.md` item 4, `lines/5-G-unowned.md` item 2): the
  fill per job kind is code in `HephaestusWording.ts`, which 9.K owns, and the prompt is not installed
  (`cli/InstalledFiles.ts` does not name it).
- **The code wording of `lines/6-A-unowned.md` items 5 and 6 and `Environment.ts`'s comment go to 9.B**, as proposed;
  `MergedTreeGate.ts`'s comment goes to 9.J, the gates' owner.
- **A bring-up's sessionless stop (`lines/5-G-unowned.md` item 9) goes to 9.H**, which owns `JobControls.ts`.
- **The worded refusal of a board document's commit of no version goes to 9.E** (`stage-6-leftovers.md` item 10 names
  9.A): forge's refusal and Gaia's ingestion of it change together, and 9.E owns both after 9.H.
- **The asking job in the log goes to 9.J** (`stage-5-leftovers.md` item 9 names 9.A): `decision-opened` is emitted in
  `Decisions.ts` and `Playbook.ts` and typed in the log's schema, which 9.J owns at C9.
- **The settings key `reviews-and-merge-accepts` goes to 9.L**, with the inbox; 9.E takes the fleet document's key after.
- **The track board's after-the-merge hooks are a DrivePass case of 9.N, not a frozen variant** (`stage-4-leftovers.md`
  item 4 names the frozen route's track-board variant): a new frozen variant would need a retake the frozen table
  forbids, and an amendment changes a case only where the route changed.

**The hot files in stage 9**, the handoff's table with a column for stage 9:

| Hot file | Stage 9 owner |
| --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | 9.A |
| `Playbook.ts` | 9.J, then 9.A |
| `Board.ts` | 9.H, then 9.E, then 9.A |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts` (removed by 8.A, S8), `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 9.I, then 9.E, then 9.A |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 9.B (`cli.md`, `forge.md` only), then 9.E, then 9.A |
| `LogRecord.ts`, `LogRecordSchema.ts` | 9.J, then 9.E, then 9.A |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 9.C |
| The contract's files and `HephaestusRoutes.ts` | 9.E, then 9.C for the release's versions |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | 9.E (`gaia.md` after 9.F); then `gaia.md` and the recordings 9.C |
| `pipeline.css` | 9.G, then 9.D |
| `ArtboardScreens.tsx`, `PipelineFixture.ts` | 9.G, then 9.E (a removed type's entries), then 9.D |
| The git recording and the recorded flow | 9.N |
| `DrivePassHarness.ts` | 9.N |
| The refusals (`BoardRefusal.ts`, its wording, `refusals.md`), not a hot file of the handoff | 9.H, then 9.E, then 9.A |

**The frozen tables and the recordings in stage 9**, each with one owner at a time, taken last in its package; a table
no change of its package moves is not retaken: `FrozenPipelineProblems.json` 9.A; the ticket record's frozen problems
9.H; `FrozenTicketStateProblems.json` 9.A; `FrozenLogProblems.json` and `FrozenHephaestusLogDetails.json` 9.J, then 9.A;
the red handoff's stored format 9.K; Gaia's settings format 9.L; `FrozenOneTicketRoute.json` 9.N (amended), then 9.A for
its removals only; the git recording, the recorded flow and the Talos recordings 9.N; the route recording 9.E; Gaia's
forge recordings 9.E for what its change moves, then 9.C for all; `FrozenInstalledSurface.json`,
`FrozenClaudeInstall.json` and the install recording 9.C.

**Files earlier stages or notes name with no owner, the next change of each in stage 9:**

| File | Stage 9 |
| --- | --- |
| `HatchInbox.ts` (`lines/6-P-unowned.md` item 1, `lines/6-D-unowned.md` item 1) | 9.H |
| `DocumentAgentControls.ts`, `TicketDocuments.ts`, `MoveOffers.ts`, `JobControls.ts` (`lines/6-P-unowned.md` items 2, 3) | 9.H |
| `CodeApprovalGitReads.ts` (`lines/6-N-unowned.md` item 2) | 9.H, with `CodeApprovalAssembly.ts` |
| `CustomsVerdict.ts` (`lines/6-A-unowned.md` item 3) | 9.I |
| `BoardDocumentsReading.ts`, `BoardDocumentVersions.ts` (`lines/6-K-unowned.md` item 4) | 9.I |
| `@types/JobGateRun.ts`, `@types/BuildJobObservation.ts` (`lines/6-H-unowned.md` item 1), `@types/PipelineFacts.ts` (`lines/6-L-unowned.md` item 1) | 9.J |
| `RedHandoffIngestion.ts`, `RedHandoff.ts`, `BuildJobCauses.ts` (`lines/5-G-unowned.md` items 3, 4), `TicketCommitRefs.ts` (`lines/5-I-unowned.md` item 8) | 9.K |
| `HephaestusServer.ts`, `JobLiveFactsReader.ts` (`lines/6-K-unowned.md`, `lines/6-N-unowned.md`) | 9.E |
| `src/testing/RecordedGit.ts`, `RecordedTalosStages.ts` (`lines/5-H-unowned.md` item 2, `lines/5-I-unowned.md` item 1) | 9.N |
| `src/testing/AppliedPipelineBoard.ts`, `PipelineRecordsOfPipeline.ts`, `StoredPipelineRecords.ts` (`lines/6-B-unowned.md` items 2, 3) | 9.A |
| `page/board/markdown-editor/MarkdownEditor.tsx`, `page/board/flint/` (`lines/6-J-unowned.md` item 2, `lines/6-F-unowned.md` item 2) | 9.M |
| `page/shell/GaiaApp.tsx`, `lib/design-system/molecules/Menu.tsx` (`lines/1-I-unowned.md` items 1, 3) | 9.D |
| `page/board/shell/BoardApp.dom.tsx`, `page/testing/fixtures/storefront-board.ts` (`lines/1-I-unowned.md` item 4) | 9.G |
| `page/board/shell/WaitingOnUserModel.ts`, `views/questions/panel/QuestionBackgroundColumn.tsx`, the settings files (`lines/5-M-unowned.md` items 2, 4, `lines/5-O-unowned.md` items 2, 3) | 9.L |

**Left without an owner:** nothing that stage 9 is known to change. A file a package finds that this cut does not name
goes in `lines/<package>-unowned.md` with the owner it proposes, and is not changed until the workflow gives it one.

## 6. The earlier stages' leftovers, and what is left after the run

Items addressed to stage 9 or one of its packages, or with no owner and touched by it. Stage 8's (`stage-8-leftovers.md`
and the `lines/8-*` files) are added by the final cut.

| Item | Owner |
| --- | --- |
| `stage-1-leftovers.md` 2, the old record not fully gone | 9.E (the documents and the flow graph), 9.A (the type and its helpers) |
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
| `lines/4-E-unowned.md` item 1, the glossary's "checks line" and the comments | 9.B (glossary, `Environment.ts`), 9.J (`MergedTreeGate.ts`) |
| `stage-5-leftovers.md` 3, 4, the approval of the code's end to end cases and 5.I's crash tests (`lines/5-I-unowned.md` item 7) | 9.N |
| `stage-5-leftovers.md` 5, a move by hand past Approve the spec or the plan | 9.H |
| `stage-5-leftovers.md` 6, the view's `standings` and `ticket show`'s moves | 9.H |
| `stage-5-leftovers.md` 7, attention (`lines/5-O-unowned.md` item 1, `lines/5-N-unowned.md` item 4) | 9.K (forge's entries), 9.E (the kind out) |
| `stage-5-leftovers.md` 8, a sessionless bring-up's stop (`lines/5-G-unowned.md` item 9) | 9.H |
| `stage-5-leftovers.md` 9, the asking job in the log (`lines/5-I-unowned.md` item 5) | 9.J |
| `stage-5-leftovers.md` 10, retired values and kinds | the state's `commit`, `out-of-date`, `plan-out-of-date`, `if-person-approved` in `PipelineFile.ts`: 9.A; `merge-accept`, `merge-update`, `ticket-document-approve`: 9.E; `mergeAccepted`: 9.A (no reader found at `80846e948`); the effect-reading report schema: 9.K; `ArtifactSession.ts`'s docblock: 9.H |
| `stage-5-leftovers.md` 11, a refusal inside an edit with no place (`lines/5-E-unowned.md` item 2) | 9.I, with 9.E for the route |
| `stage-5-leftovers.md` 12, `RecordedGit.ts` (`lines/5-H-unowned.md` item 2) | 9.N |
| `stage-5-leftovers.md` 13, forge's documents lag | `refusals.md` 9.H; `docs/cli.md` 9.B; `hephaestus-api.md` 9.E; `Reference.md` and `FrozenClaudeInstall.json` 9.C; `glossary.md` 9.B |
| `stage-5-leftovers.md` 14, `RedHandoffMessage.md` for a bring-up (`lines/5-G-unowned.md` item 2) | 9.K |
| `stage-5-leftovers.md` 15, Gaia's docs | `contracts.md` 9.E; `pipeline.md`'s header 9.F |
| `stage-5-leftovers.md` 16, the frozen route's `merge update` variants | 9.N |
| `stage-5-leftovers.md` 17, the interim documents route (`lines/5-J-unowned.md` item 4, `lines/5-K-unowned.md` items 3, 4, `lines/5-N-unowned.md` item 3) | 9.E |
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
| `lines/5-J-unowned.md` item 6, the `documents` event's fingerprints | 9.E, with the event's removal if nothing reads it |
| `lines/5-J-unowned.md` item 7, one markdown predicate (still twice at `80846e948`) | 9.H |
| `lines/5-K-unowned.md` item 2, two design pages on the route by file name | 9.F |
| `lines/5-L-unowned.md` items 1, 5, `ticket-document-approve` and `announceTicketDocuments` (still there at `80846e948`) | 9.E |
| `lines/5-L-unowned.md` item 3, `ArtifactSession.ts`'s docblock | 9.H |
| `lines/5-M-unowned.md` item 1, the page kind `ticket-document-approve` | 9.E |
| `lines/5-N-unowned.md` item 2, `BoardModelLeaves.ts`' commit path | 9.E |
| `lines/5-N-unowned.md` item 5, `lines/6-N-unowned.md` item 5, Gaia's recordings of filled forms | 9.C |
| `lines/5-O-unowned.md` item 5, a bring-up's gates (TK10) | closed by 6.N and 6.O (`bringUpGates`, `stage-6-leftovers.md`, "Closed inside the stage"); the painted TK10 9.M |
| `lines/5-O-unowned.md` items 6, 7 | `HookWaitFixture.ts` 9.M; the page's `merge-accept` and `merge-update` 9.E |
| `stage-6-leftovers.md` 1, 2, a file agent's moves and a relayed `pipeline write` (`lines/6-P-unowned.md` items 1 to 3, `lines/6-D-unowned.md` item 1) | 9.H |
| `stage-6-leftovers.md` 3, 4, 5, copies and duplicated names (`lines/6-A-to-6-M.md` item 3, `lines/6-M-to-6-G.md`, `lines/6-D-to-6-M.md`) | 9.I; `GateStatisticsOfGate` 9.J |
| `stage-6-leftovers.md` 6, 7, 8, a prepare step's time, the gate log, a ticket's gate steps from its own version (`lines/6-L-unowned.md` item 2, `lines/6-C-unowned.md` items 4, 8) | 9.J, with 9.E for the contract |
| `stage-6-leftovers.md` 9, who applied a commit no version made (`lines/6-C-unowned.md` item 3, `lines/6-K-unowned.md` item 4) | 9.I, with 9.E (contract), 9.N (recording), 9.D (drawn) |
| `stage-6-leftovers.md` 10, the worded 404 (`lines/6-K-unowned.md` item 5) | 9.E (section 5) |
| `stage-6-leftovers.md` 13, the stored `callBudget` of a red handoff; the monitor's field name (`lines/6-G-to-6-N.md` item 1, `lines/6-N-unowned.md` item 1) | 9.K; 9.E |
| `stage-6-leftovers.md` 15, smaller lines of 6.A (`lines/6-A-unowned.md` items 3 to 6) | 9.I (`instruction-file-changed`); 9.B (wording, docblock); 9.N (git scenarios) |
| `stage-6-leftovers.md` 16, unowned files | section 5's table; `lines/6-H-unowned.md` item 4 9.J if still open |
| `stage-6-leftovers.md` 17 to 22, recordings and end to end | 9.N; Gaia's `hephaestus-fetch-ticket-documents` 9.E with the interim route if it goes, else 9.C |
| `stage-6-leftovers.md` 23, 24, the glossary and the runbook (`lines/6-M-unowned.md` item 1, `lines/6-C-unowned.md` items 5, 7) | 9.B |
| `stage-6-leftovers.md` 25, page files changed only to compile | 9.D (the pipeline's rows), 9.M (the ticket's rows) |
| `stage-6-leftovers.md` 26, 27, the ticket form's hooks and `HookWaitFixture.ts` (`lines/6-O-unowned.md` items 1, 2) | 9.M |
| `stage-6-leftovers.md` 29, the old flow view's dialogs and gates area (`lines/6-I-unowned.md` item 1, `lines/6-J-unowned.md` item 4) | 9.G |
| `stage-6-leftovers.md` 30, the Ticket step's model and effort | 9.D |
| `stage-6-leftovers.md` 31, `MarkdownEditor.tsx` and the Flint habitats (`lines/6-F-unowned.md` item 2, `lines/6-J-unowned.md` item 2) | 9.M |
| `lines/6-O-unowned.md` item 3, `HookPointNameUtil.hookOf` | 9.G |
| `lines/6-J-unowned.md` item 6, the pipeline agent beside a board document and its comments | closed by 8.G if built (S8); else 9.D |
| `lines/6-A-unowned.md` item 7, the documents naming `briefs/defaults/` | 9.B; the handoff's own descriptions stay as the run's history |
| `lines/0-E-unowned.md` item 2, the research and history documents | 9.B marks them as background where they contradict [139] |
| `cut-stage-8.md` section 6, "What stays for later stages" (S8) | the old record and Gaia's old documents 9.E and 9.A; the retired command kinds 9.E; the refusal codes nothing raises 9.A; Gaia's flow editing 9.G; the contract's retired values 9.E, its release's versions 9.C; `pipeline.md`'s "Six steps", SU3, "Built in" and "Held by" 9.F; the glossary's and operations documents' setup entries and `context-pipeline.md` section 9 9.B; every recording 9.N and 9.C; `INSTALL_VERSION` and the versions 9.C; the setup's screens by eye 9.D |

**What is left after the run** (stage 9 is the last stage, so each item is a later round's or a person's):

- The Entities step (SU3) and a pipeline per app and package: the monorepo round [139].
- An agent panel in edit mode over the whole draft (D11b): not built [163]. Rewinding (stage 7): parked [154]. The
  second review of the code and TK12: not built in this run.
- A domain enforced for a gate line's or a script hook's network (`stage-4-leftovers.md` item 13): a later round.
- "Open the diff" as a page of its own: an argued deviation (6.O); a forge route that serves the change's text
  (`lines/5-O-unowned.md` item 4): a later round's Gaia package.
- The network-outage session's recording (the owner's gate G1) and `path-chooser` (a dialog a person answers): a person.
- Removing the package worktrees and branches once every package is merged (`continuation.md`): the session, after the
  stage's close.

## 7. Readings of this cut

For the final cut to move into [`run-readings.md`](run-readings.md), "The cut of stage 9", each with its package:

- **Fourteen packages, not four in a row (the cut).** Options: the handoff's 9.A to 9.D one after the other; cut by
  files. Built: cut by files, eight at C9. Why: User asked for as much in parallel as the files allow; the handoff's
  "one after the other" served one session, not the workflow.
- **The removal by layer (9.G, 9.E, 9.A).** Options: one removal package; Gaia's page, then the contract, then forge's
  record. Built: by layer. Why: "Add beside, remove last" orders the removal by reader, and the layers share no file.
- **The contract's retired values in 9.E (9.E).** Options: 9.C, as `cut-stage-8.md` names; the contract's owner. Built:
  9.E, raising the minor. Why: a removed value is a contract change made with its mapper; forge 7 is a major not yet
  released.
- **The minimum supported version (9.E).** Options: keep the minimum at 7.0; raise it to the stage's version. Built:
  raised, with no registry entry for a retired document or kind. Why: no released client reads forge 7 (the major is
  not released), so no older client of it is kept (`hephaestus-api.md`, "A major not yet released").
- **The kind of a ticket's attention entry at Approve the code (9.K).** Options: keep `merge-accept` worded "Approve";
  the `sign-off` kind of 5.L; a kind of its own. Built: `sign-off`, the waiting approval's kind, with the label "Open"
  and the meta text "waits for User's approval of the code on <target>". Why: Approve the code is an approval like the
  others since 5.I, Gaia already words and routes `sign-off`, and a new kind would be a contract change for one wording.
- **A sessionless bring-up's ticket when User stops it (9.H).** Options: held; not held. Built: not held; the ticket
  stays at Approve the code with the bring-up abandoned, as a bring-up that ran out of resumes. Why: User's stop is
  User's choice, and an abandoned bring-up leaves the code as it was signed off.
- **Two versions placing different gates (9.J).** Options: the ticket's version for everything; the applied version's
  gate definitions with the ticket's placements. Built: the ticket's version for the switch, the placements, the order
  and the definitions, as [176] gives a ticket its route. Why: [176] reads a ticket's rows from the version it was
  filed under, and a gate step is a row.
- **The track board's after-the-merge hooks as a DrivePass case (9.N).** Options: a frozen variant; a DrivePass case.
  Built: a DrivePass case. Why: the frozen table is never retaken; an amendment changes a route that changed.
- **9.M's deviations to the stage's close (9.M, 9.D).** Options: 9.D after 9.M; side by side, 9.M's lines for the
  shared files to the stage's close. Built: side by side. Why: their files are disjoint but for the shared page files,
  and User asked for parallel work.
- **The authored recording (9.C).** Options: the handoff's "no recording is stamped authored" for every recording; for
  every forge recording. Built: every forge recording; `path-chooser` stays authored with its warning. Why: a person
  answers its dialog (`.claude/rules/gaia.md`, "Boundaries"), and no package may stand in for that.
- **The dark link (9.F).** Options: [141]'s `#ff7a2e`; the built `#ff914c` as a third argued exception. Built: the
  built value, listed as an argued exception beside [171]. Why: at `#ff7a2e` a link on a hovered row reads under 4.5:1;
  [163] takes Claude's recommendation for a point that is not essential, so the point leaves "Open, for the owner".
- **The research documents (9.B).** Options: rewrite them; mark them as background. Built: marked where they contradict
  section 2. Why: they are the record of how the decisions were reached (`lines/0-E-unowned.md` item 2).

## 8. What the final cut checks

Each claim marked (S8), and each fact this draft took from `80846e948` that stage 8 may move, to check at stage 8's
close:

1. `stage-8-leftovers.md` and every `lines/8-*` file: each item for stage 9, or with no owner and touched by it, gets
   its owner in section 6.
2. The versions after 8.B and 8.D: `INSTALL_VERSION` (58 expected), `@forge/contracts` (7.7.0), forge (7.7), Gaia
   (4.20), `SUPPORTED_FORGE_VERSION` (7.7).
3. The setup's readers of the old record gone after 8.A (`PipelineSetups.ts`, `PipelineSetupRecord.ts`,
   `PipelineSetupApplies.ts`, `PipelineSetupControls.ts`, `PipelineSetupFile.ts`, `PipelineAgentSessions.ts`;
   `PipelineSetupDraftEdits.ts` removed); 9.A's list of the record's readers follows.
4. The contract's retired setup values kept beside by 8.D (the steps `agent` and `design`, the modes `update` and
   `advise`, `SetupEditDocument`, the sources' documents, `draftedFrom`); 9.E's list follows.
5. No setup draws the old dialogs and `FlowWorkspace.tsx` opens none for a setup (8.I); `AgentStep*`, `DesignStep*`
   and `SourceChoices.tsx` removed (8.G, 8.I); 9.G's row follows. What a board with no record and no setup draws.
6. `pipelineHistory`, `pipelineChoices` and `pipelineAgentDefaults`: their readers outside 9.G's scope.
7. The last owners of section 3's column "Last before": `Board.ts`, the command files, the log's types and `forge.md`
   8.C; the draft's edit files 8.A then 8.C; the contract and Gaia's server 8.D; the shared page files and `gaia.md`
   8.I; `skills.md` 8.B; the git recording 8.C.
8. Stage 8's end to end specs (`HephaestusDrivePass.boardSetup.spec.ts`, `.boardSetupResumed.spec.ts`) exist and pass;
   9.N's closing spec starts from their walk.
9. `stage-6-leftovers.md` item 12 (the pipeline agent beside a board document) and `lines/6-J-unowned.md` item 6:
   built by 8.A, 8.B, 8.D and 8.G, or still open (then 9.D for the page, 9.E for the contract).
10. The refusal codes `assistant-`, `tools-`, `agent-` and `reach-without-pipeline` dropped or left unraised by 8.A,
    and `constitution-moved` by 8.C; 9.A takes what is left.
11. Whether 8.C or 8.D touched `TicketDocumentsAssembly.ts`, the `documents` event or `HephaestusServer.ts` in a way
    that changes 9.E's row.
12. Whether stage 8 closed any item of section 6 (for example the Gates panel's statistics in setup,
    `lines/6-L-unowned.md` item 4, or `lines/6-H-unowned.md` item 4); a closed item is listed as closed.
13. Every path of section 3 exists at stage 8's close; a path that moved is corrected.
