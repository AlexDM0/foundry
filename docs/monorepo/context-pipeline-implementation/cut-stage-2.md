# The cut of stage 2

The packages 2.B to 2.H, each with its worktree, branch, base, files and order, for the workflow that builds stage 2.
The packages and their goals are the handoff's section 7, stage 2; the design is
[`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md), whose three questions decisions 176, 181 and 182 answer.
Section 1 of [`cut-stage-0-1.md`](cut-stage-0-1.md), "How every package runs", binds this stage and is not repeated:
worktrees and branches, merging with `--no-ff` after the package brought in the run's branch, lines, "Every commit is
green", "Add beside, remove last", recordings one at a time, files with no owner. Where this cut and section 2 of
`docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected. Where this cut gives
a file a different owner from the note or the handoff, it says so and argues it (section 5).

## 1. What changed since the handoff was written

The handoff's stage 2 was written before stages 0 and 1 were built. The code at the commit that holds this cut differs
from it, and the cut follows the code:

- **0.E took the crossing ticket out** [139]. `PackageBuildPrompt.md`, `CrossingStageSettlement.ts`,
  `CrossingStages.ts`, `src/adapters/stage-statement/`, `testing/CrossingStageRun.ts`, `utils/EntityFoldersUtil.ts`,
  `EntityForgeScenarios.ts` and `EntityForgeFixture.ts` are gone; no package names them, and 2.E's "Done when" item
  about `PackageBuildPrompt.md` holds already.
- **Paths moved.** `InstructionFiles.ts` with `CONSTITUTION_FILE_PATH` is in `apps/forge/src/services/hephaestus/`;
  `TicketAcceptanceUtil.ts` is in `apps/forge/src/adapters/tickets/utils/`; `ReviewRecordFieldsUtil.ts` is in
  `apps/forge/src/adapters/log/utils/`; `TicketDocumentsAssembly.ts` is in `apps/forge/src/services/hephaestus/`.
  `TicketHandoffUtil.ts` does not exist: the hand-over section is read in `TicketBodyUtil.ts`.
- **The record has no Delivers, no storage and no code snapshot yet.** 1.B built stage 1's part of 1.A; 2.D adds
  Delivers, `ticketArtifactStorage` and their refusals and defaults, as the plan says ("a type and its refusals are
  built in the stage that runs them"). The reviewer's "A snapshot of the code" is no setting until 6.B: every reviewer
  of stage 2 has the code, so [147] holds for each and [175] has no case to run until 6.B adds the switch.
- **No board artifact is in the draft yet.** 6.D brings the board documents into the draft (`stage-1-leftovers.md`,
  item 1). In stage 2 only an Apply commits a board document, the constitution. 2.C builds the one commit of any set of
  changed board documents and holds it with two documents by its own spec; "Update pipeline" calls it from 6.D.
- **No script delivers in stage 2.** The hand-over's check at a run's end is one function; 2.E calls it at an agent's
  end, and 4.B calls it at a script hook's end.
- **The installed files.** `BuildPrompt.md`, `ReviewPrompt.md`, `ReReviewerBrief.md`, `ConflictReReviewerBrief.md`,
  `Reference.md`, `SessionInstructions.md`, `ProductOwnerPrompt.md` and the skills `agent-po` and `agent-pipeline` are
  installed (`cli/adoption/constants/AgentInstall.ts`), so `FrozenClaudeInstall.json` holds their text. Every change of
  stage 2 to them is made in one package, 2.E, with the one raise of `INSTALL_VERSION` (section 5).
- **Stage 1's leftovers** are in [`stage-1-leftovers.md`](stage-1-leftovers.md); each has an owner in section 6.

## 2. The order

Stage 2 runs in four groups. A group's packages run in parallel, each in its own worktree; the next group starts when
every package of the group is merged.

| Group | Packages, in parallel | Cut from | Merge order, then verify |
| --- | --- | --- | --- |
| 1 | 2.B, 2.F | C2 | 2.B → S2-B; 2.F → S2-F; `bun run verify:forge`, then `bun run verify` |
| 2 | 2.D | S2-F | 2.D → S2-D; `bun run verify` |
| 3 | 2.C, 2.G | S2-D | 2.C → S2-C; 2.G → S2-G; `bun run verify` |
| 4 | 2.E, 2.H | S2-G | 2.E → S2-E; 2.H → S2-H; `bun run verify`, and the question to User whether to run `cd apps/forge && bun run verify:integration`, run only on a yes |

C2 is the run's branch after this cut and the `README.md` are committed; S2-B and the rest name the run's branch after
that package is merged. After every merge, `bun run typecheck` and `bun run lint` at the root are green
(`cut-stage-0-1.md` section 1). Unlike stage 1, no window of red specs is planned: each package moves the specs its
change breaks in the files it owns, and `bun run verify:forge` is green after every forge package's merge.

Why this order:

- **2.F before 2.D.** Today forge writes into a ticket's body after its step (`## Handoff`, `## Review`, an answer
  under `## Questions`) and reads those sections back. 2.D takes the body away: the ticket's text becomes its own
  document, an artifact past its step. Were 2.D first, every writer of a section would need a place to write into
  that no longer exists. With 2.F first, the frozen ticket [123] is built on today's storage, and 2.D moves a text that
  nothing appends to any more. One writer stays: the waiver of an Acceptance item, which 2.F leaves in the body and
  2.D moves into `meta.json` [150], since `meta.json` is written through 2.D's write path.
- **2.B in group 1.** The port and forge's side of it stand alone, tested with stubs (2A section 12); 2.D wires them.
- **2.D alone in group 2.** It changes how a ticket is stored, which nearly every forge file reads. Alone, it owns
  every file its change breaks for its group (section 4, 2.D), as 0.E owned its list, and keeps `verify:forge` green.
- **2.C and 2.G in group 3.** 2.C stands apart from the tickets' artifacts; it waits only so that it does not share
  the stage's shared forge files (section 3) with 2.D. 2.G maps 2.D's model into the contract. 2.C merges first, so
  2.G takes its Gaia recordings after it brought in S2-C, which holds the constitution's new path.
- **2.E and 2.H in group 4.** 2.E builds the hand-over on 2.D's matching and closes the stage: the prompts, the verbs,
  the one raise of `INSTALL_VERSION` and the end to end spec. 2.H builds Gaia's screens on 2.G's page types.

**Lines inside a group** go only from the package that merges first to the one that merges after it: 2.B to 2.F,
2.C to 2.G, 2.E to 2.H. The taker takes them when it brings in the run's branch before its own merge, and its commit
names the lines file.

**Recordings, one at a time**: in group 1, 2.F's (the git recording if it changes); in group 2, 2.D's (any forge
recording its change makes stale); in group 3, 2.C's (the git recording if a call changes), then 2.G's
(`cli__hephaestus__routes`, then Gaia's from a scratch forge, after it brought in S2-C); in group 4, 2.E's (the install
recording, `cli__CommandTable.ts`, `cli__setup` if a setup verb changes). 2.H takes none: it changes no boundary.

**The end to end spec.** 2.E owns it, its twin and, in group 4, `DrivePassHarness.ts`. It is written after S2-D, on the
merged work of 2.B and 2.D, and it must pass at S2-E and at the stage's end, S2-H. The spec, a new file
`apps/forge/cli/hephaestus/HephaestusDrivePass.ticketArtifacts.spec.ts` with its twin
`HephaestusDrivePass.ticketArtifacts.integration.spec.ts`: a board whose Builder delivers `summary.md` and `risks.md`,
each "Exactly one", and `notes-*.md`, "Any number". The builder hands over `summary.md` and `notes-a.md`; the answer
names `risks.md` as missing. A later hand-over holds `summary.md` and `risks.md` and no `notes-a.md`, which is withdrawn
on record and whose version stays readable. The run ends with every expected file there, and the ticket lists
`summary.md` and `risks.md` as delivered with their versions, `notes-a.md` as withdrawn, and its own document
`ticket.md` as delivered by the Ticket step. The handoff's "End to end" line is corrected only in this: the builder
delivers nothing by default [124], so the spec's board lists the three names, and "a third is missing" is a file the
answer names while the run goes on, not at its end, where a missing expected file fails the pass [65].

## 3. The stage's shared forge files

Some forge files change in every group: the aggregate, the policy, the log, the refusals' wording, the rule file and
the reference, the frozen route and its drive. Each group's forge package that builds the most of the domain owns them
all for that group, and passes them on at its merge, as `pipeline.css` passed from 1.H to 1.I to 1.J:

| Group | Owner |
| --- | --- |
| 1 | 2.F |
| 2 | 2.D |
| 3 | 2.C |
| 4 | 2.E |

The shared forge files, paths from `apps/forge/`:

- `src/domain/tracker-model/Board.ts`, `Playbook.ts`, `BoardRefusal.ts`,
  `src/domain/tracker-model/testing/LifecycleWorld.ts`;
- the log's types: `src/domain/tracker-model/@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/`
  with `FrozenLogProblems.json` and `utils/ReviewRecordFieldsUtil.ts`, `src/adapters/utils/LogUtil.ts`,
  `src/testing/EveryBoardLogRecord.ts`;
- `src/shared/OperationRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts` with
  `OperationRefusalWordingUtil.apiEveryDetail.spec.ts`;
- `src/services/lifecycle/Customs*.ts` with `@types/CustomsSubject.ts` and `@types/CustomsVerdict.ts`;
- the frozen route and its drive: `cli/hephaestus/FrozenOneTicketRoute.json` (amended, never retaken, each amendment
  with its decision), `HephaestusBuildJob.frozenRoute.spec.ts`, `HephaestusBuildJob.spec.ts`,
  `cli/testing/BuildJobDrive.ts`, `cli/testing/ReadyTicketFiling.ts`; the drive pass specs
  `cli/hephaestus/HephaestusDrivePass.spec.ts`, `HephaestusDrivePass.pipelineRecord.spec.ts` with its twin;
  `src/testing/DrivePassHarness.ts`, `src/testing/BoundarySpecs.ts`; `FrozenRootTrackerGitCalls.json`; the git
  recording `src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`;
- the rule file and the references: `.claude/rules/forge.md`, `docs/cli.md`, `docs/reference/refusals.md`,
  `docs/development/architecture-tests-and-testing.md`.

Not among them: `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts` and `cli/constants/JobVerbs.ts`, which only 2.E
changes in this stage, and `InstallVersion.ts` with its row, 2.E's alone (section 5).

A package that is not its group's owner and makes a rule of `.claude/rules/forge.md` untrue, or a fact of
`docs/cli.md` wrong, hands the corrected lines to that owner. In group 1, 2.B hands them to 2.F, which merges after it
and takes them before its own merge. In group 3, 2.G merges after the owner, 2.C, so it should change no rule there:
the contract's rules are in `.claude/rules/gaia.md` and `docs/reference/hephaestus-api.md`, both its own. If it finds
one, it hands it to 2.E and names the window in its report. In group 4, 2.H changes nothing of forge.

The twenty runs of the frozen spec are twenty separate runs of
`bun test cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` from `apps/forge`, never `--rerun-each`
(`lines/0-C-unowned.md`, item 1; `run-readings.md`, 0.C).

## 4. The packages

Paths are from `apps/forge/` for forge and from `apps/gaia/` for Gaia, unless they start at the root. Effort is opus at
medium unless the handoff marks it: 2.C is high. No package of stage 2 writes a design note: 2.A's note is done and
reviewed, and every other package is "build".

### 2.B The storage port and the adapter on files

- Worktree `.claude/worktrees/2-B`; branch `claude/forge-context-pipeline-eb2941-2-B`; cut from C2. Group 1, merges
  first. Effort medium. Build.
- Owns: the new files of 2A sections 4 to 6 and 13 that 2A section 12 gives 2.B: the port `TicketArtifactStorage`
  with its contract spec, the files adapter and an in-memory one, the installed list and `installedStorages`, under
  `src/services/artifact-storage/` (`TicketArtifacts.ts`, `ReadCopyFolders.ts` among them); the record's ingestion,
  writer, seal, problems' wording and frozen table in `src/adapters/ticket-record/`; `@types/TicketRecord.ts` and
  `@types/TicketArtifact.ts` in `src/domain/tracker-model/`; `architecture/ArtifactStorageBoundary.spec.ts`; the bytes
  of `src/lib/atomic-file/`; and, in group 1, `architecture/StoreBoundary.spec.ts` for the entries of its own files.
  The folder of a ticket's files is `<data>/tickets/<ticket number>/` (2A section 3; `.forge/tickets/003/` on a board
  today).
- Builds: read, write, list, read at a version, read and write the ticket's record; the version as SHA-256; a damaged
  read as a verdict, never a throw; `readFilesForRun` for stored files with its `unmatched`, `damaged` and `heldBy`;
  `performArtifactWrites` with the size check of 64 MiB [181] and the standing check behind an injected function,
  tested with a stub; `locationOf`, `reachability`, `removeTicket`; the leftover record at filing as a function 2.D
  calls. Every entry kind of `meta.json` (versions, withdrawals, sign-offs, waivers, and room for 5.H's commits) is in
  the record's format from the start (2A section 5).
- Takes: nothing.
- Hands: to 2.F (`lines/2-B-to-2-F.md`), the rule of the port for `.claude/rules/forge.md` and the boundary spec's line
  for `architecture-tests-and-testing.md`, taken by 2.F before its merge; to 2.D (`lines/2-B-to-2-D.md`), the calls it
  wires: the standing function, `performArtifactWrites` after the Board's change, `readFilesForRun`, the leftover
  record at filing, and the boundary entries of `StoreBoundary.spec.ts`, which passes to 2.D.
- Decisions: [72], [73], [74], [75], [77], [78], [100], [133], [149], [151], [173], [181], [182].
- Done when: the handoff's 2.B "Done when": the contract spec passes for the files adapter and the in-memory one and
  would hold any other; content is bytes; the adapter holds no rule of the pipeline, has the ticket scope only and
  names no artifact of its own [173]; forge's side refuses a new version of a file the injected standing marks past
  its step, and one over 64 MiB [181]; a damaged file and a damaged record read as verdicts [182]; no code outside the
  adapter names a ticket's path (`ArtifactStorageBoundary.spec.ts`); `bun run verify:forge` is green.
- Tests: the contract spec; the record's ingestion and writer, and its frozen problems table; a damaged file and a
  damaged seal; the boundary spec.

### 2.F Forge's own steps deliver and receive: the frozen ticket

- Worktree `.claude/worktrees/2-F`; branch `claude/forge-context-pipeline-eb2941-2-F`; cut from C2. Group 1, merges
  after 2.B. Effort medium. Build.
- Owns: the stage's shared forge files in group 1 (section 3); `src/services/hephaestus/BuildReport.ts`,
  `src/services/lifecycle/ReviewOutcome.ts`, `src/services/hephaestus/GateSettlement.ts`,
  `src/domain/tracker-model/AgentQuestions.ts`, `TicketEdits.ts`, `src/services/hephaestus/MainMergeRounds.ts`,
  `src/adapters/utils/TicketBodyUtil.ts`, `src/services/hephaestus/JobResumption.ts`, `LaunchFacts.ts`,
  `@types/JobLaunchFacts.ts`, `AirlockLandings.ts`, `AirlockAgents.ts`, `JobTicketDocuments.ts`,
  `src/services/control/TaskControls.ts`, `TicketByHandControls.ts`; `src/services/lifecycle/Landing.ts`;
  `src/adapters/tickets/utils/TicketAcceptanceUtil.ts`; what holds `handoffContradicted` and the two report fields:
  `src/adapters/reports/ReportSchemas.ts`, `src/domain/tracker-model/@types/ReviewRecord.ts`, `ReviewStatistics.ts`,
  `cli/measurement/review-stats/`, `cli/hephaestus/HephaestusWording.ts`, `src/testing/FakeReportingSessions.ts`; the
  test support that writes or reads the two sections: `cli/testing/HephaestusTicketMoves.ts`,
  `cli/testing/AccountedTicketBody.ts`, `src/services/hephaestus/testing/AirlocksHarness.ts`; the specs of these files.
  At S2-F each passes to 2.D for group 2 where 2.D's change needs it (section 4, 2.D).
- Builds: the frozen ticket [123]: no code writes into a ticket's body after the ticket's own step, but the waiver,
  which 2.D moves; no code reads a `## Handoff` or a `## Review`: a reviewed ticket lands with each Acceptance item
  accounted for from the claims of the newest review record, a waiver still read from the body until 2.D; User's
  answer to a question that outlived its job goes into the log, shown on the ticket, and reaches the next agent of
  the step that asked in its first message or the message that resumes it [152], [163]; the two controls by hand
  take the review round from the log, as Hephaestus's launches do; a review that does not hold is fixed by its own
  reviewer in its own session, with its findings from its record, its commits pass the review's gates again, a fix
  over the re-review threshold gets a new reviewer [53], and no builder is resumed for it [147]; `handoffContradicted`
  leaves every report, record, statistic and measurement, and `review-stats` prints no line for it; the builder's
  `handoff` and the reviewer's `reviewText` leave the report schemas, so a report that holds either is refused as any
  report with a field its schema does not know [124], [126]; the refused merge after a conflict re-review that does
  not hold names the items that do not hold and the findings of that review's record; a session at its bound reports
  `wound-down` and is asked for no account.
- Not 2.F's in this stage: the prompts, briefs and templates, which still ask for the hand-over and the review account
  until 2.E changes them in group 4 (section 5); nobody runs this checkout's forge between, and the fake agents follow
  the schemas. The ticket or spec and the plan as delivered artifacts, a run's context through `readFilesForRun`, the
  request in the first step's first message, the waiver in `meta.json` and the job-start record's format 2 are 2.D's,
  since each needs the ticket's storage that 2.D builds (section 5).
- Takes: 2.B's lines for `.claude/rules/forge.md` and `architecture-tests-and-testing.md` (`lines/2-B-to-2-F.md`),
  before its merge.
- Hands: to 2.D (`lines/2-F-to-2-D.md`), the waiver's one remaining write into the body and its reader at the landing;
  to 2.E (`lines/2-F-to-2-E.md`), the lines for the prompts, briefs and templates: no `## Handoff`, no `## Review`, no
  `handoffContradicted`, no review that starts from the hand-over, no `handoff` and no `reviewText` asked of a report,
  no `## Handoff` section in a new ticket's body (`TicketBody.md`), and the placeholders `HephaestusWording.ts` still
  fills only for them; and the line for `HelpText.ts` if its `review-stats` help names the claim.
- Decisions: [16], [19], [20], [47], [53], [63], [70], [123], [124], [125], [126], [147], [152], [163], [175] (no case
  in stage 2, section 1).
- Done when: the handoff's 2.F "Done when" less what passes to 2.D: the search for `writtenBy: 'board'` finds no
  shipping caller but the waiver's; no shipping code reads a `## Handoff` or a `## Review`; the landing accounts for the
  Acceptance from the newest review record; the answer reaches the next agent from the log; the controls by hand take
  the round from the log; a review that does not hold is fixed by its reviewer [147]; `handoffContradicted`,
  `handoff` and `reviewText` are in no schema, record, statistic or measurement; the frozen table of 0.C holds, amended
  for each record that loses a field, with [124]; `FrozenLogProblems.json` is retaken with its reason; `bun run
  verify:forge` is green.
- Tests: the handoff's 2.F "Tests": a landing of a reviewed ticket with each verdict of the Acceptance (accounted for,
  unaccounted, waived) read from the record; the reviewer's own fix after a review that does not hold; the round of
  the two controls by hand after two reviews; a report with a `handoff` or a `reviewText` refused; the refused merge
  after a conflict re-review that does not hold; the answer in the log and in the next agent's first message.

### 2.D Artifacts in the model

- Worktree `.claude/worktrees/2-D`; branch `claude/forge-context-pipeline-eb2941-2-D`; cut from S2-F. Group 2, alone.
  Effort medium (the handoff marks none; it is the stage's largest package, so the workflow may split its readers by
  folder among subagents inside the one worktree; they commit nothing, and 2.D commits when the root typechecks and
  lints). Build.
- Owns, in group 2:
  - the stage's shared forge files (section 3);
  - `src/domain/tracker-model/@types/Pipeline.ts` with `PipelineFile.ts`, `PipelineProblemWording.ts`,
    `FrozenPipelineProblems.json`, `constants/PipelineDefaults.ts`, `utils/PipelineUtil.ts` and the record's utils,
    `@types/PipelineRecordReadings.ts`; the draft's edit files (`@types/PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`,
    `utils/PipelineDraftEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`) and
    `PipelineSetupApplies.ts`;
  - `@types/TicketDocument.ts`, `TicketDocuments.ts` and their utils (`DocumentLineMergeUtil.ts`,
    `TicketDocument*Util.ts`, `DocumentAgentJobUtil.ts`); `src/services/control/TicketDocumentMoveJudges.ts`;
    `src/services/tracker/TicketDocumentStore.ts`; `src/testing/TicketDocumentFixtures.ts`,
    `TicketDocumentRecordFixtures.ts`; `@types/Ticket.ts` and `src/adapters/tickets/` whole;
    `src/shared/@types/TicketFileProblem.ts`, `CommittedContentProblem.ts`, `UnreadableTicketProblem.ts`,
    `src/adapters/UnreadableRecordProblemWording.ts`;
  - the store: `src/services/tracker/` (`TicketStore.ts`, `LocalRecordAllocation.ts`, `LocalStoreLayout.ts`,
    `constants/LocalStoreFiles.ts`, `TrackerPipeline.ts`, `TrackerReader.ts`, `BoardTransaction.ts`,
    `BoardOfContents.ts`, `@types/BoardRecords.ts`), `src/domain/tracker-model/BoardRecords.ts`,
    `src/services/store/`, `architecture/StoreBoundary.spec.ts` from S2-B, `cli/BoardStoreOf.ts`,
    `cli/hephaestus/HephaestusForeground.ts`, `cli/testing/CutoverSmoke.ts`, `src/testing/StoredPipelineRecords.ts`,
    `AppliedPipelineBoard.ts`, `BoardFixtures.ts`;
  - the ticket's moves and filing: `TicketMoves.ts`, `Tracks.ts`, `IntakeCloses.ts`,
    `src/services/control/TicketControls.ts`;
  - the launch's reads of the ticket and the job-start record: `src/services/hephaestus/JobLaunch.ts`,
    `BuildJobCustoms.ts`, `DocumentAgentSessions.ts`, `PipelineAgentSessions.ts`, `src/adapters/job-start/` with
    `FrozenJobStartProblems.json`, `cli/hephaestus/DocumentLaunchText.ts`, `src/services/lifecycle/MergeRun.ts`;
  - from S2-F, every file of 2.F's that its change needs;
  - the readers of the ticket's old storage in files a later package owns, for the move only:
    `src/services/render/PagePayloadAssembly.ts`, `src/services/hephaestus/TicketDocumentsAssembly.ts`,
    `src/adapters/board-document/utils/TicketDocumentsMappingUtil.ts` (2.G's from S2-D),
    `cli/tickets/TicketReadingSubcommands.ts`, `src/adapters/utils/TicketJsonUtil.ts` and the specs of `cli/tickets/`
    (2.E's from S2-D);
  - alone in its group, every further file of `apps/forge` that reads the ticket file, a ticket's body, its
    `contentHash`, its committed content or its documents, and every spec and test fixture that its change breaks; it
    lists each such file in `lines/2-D-unowned.md` with the owner this cut gives it in a later group, or none.
- Builds (2A section 12, 2.D's rows, and what passes from 2.F): an artifact by file name and content hash; Delivers in
  the record with the matching of [63], [155], [157], letter case counting as one name, its counts, and forge's default
  names `ticket.md`, `spec.md`, `plan.md` and `test-criteria.md` [163]; the clash of two rows refused by "Update
  pipeline" with its example [156]; `ticketArtifactStorage` with its default `files`, the refusal of a storage id not
  installed, and the draft's edit kind that sets it [100]; withdrawal on record [151]; damaged content as TK6 [182];
  `ArtifactStepUtil` and the `TicketPipelineView`, an artifact past its step [127], [149] and every change to one
  refused with `artifact-not-at-its-step` in `BoardRefusal.ts` and its words in `OperationRefusalWordingUtil.ts`
  (2A section 8); the ticket's state and its session record in the board store, with their ingestion and writers, and
  the board store's format raised; the request; the ticket file and `committed-content/` gone; the ticket's text as
  its own document, written by its first step's agent; the spec and the plan onto the port; `TicketDocument.ts`
  removed; the storage and the own document's name read from the ticket's `pipelineVersion` [176]; the write path of
  2A section 6.2 with a held ticket and its `ticket-held` log entry [182]; `TicketArtifactListing.ts`; the log's
  `madeFrom`. From 2.F's goal: a granted waiver as an entry of `meta.json` [150], read at the landing; each agent's
  context through `readFilesForRun` as labelled data or the path of a read-only copy [19], [70], the constitution joined
  from today's reading (2.C moves it to `forge/constitution.md` in group 3); the request in the first step's first
  message; the job-start record's format 2 with the two Customs checks of the ticket's text and documents removed. The
  documents endpoint `tickets/{ticketId}/documents` keeps its contract, mapped from the new places, until stage 5.
  The placeholders of the prompts stay filled (the own document's text in `{{ticketBody}}`); 2.E changes the prompts.
- Takes: 2.B's lines (`lines/2-B-to-2-D.md`); 2.F's (`lines/2-F-to-2-D.md`).
- Hands: to 2.G (`lines/2-D-to-2-G.md`), the listing's types, the installed storages with their reachability, the
  held ticket's facts and the storage's edit kind; to 2.E (`lines/2-D-to-2-E.md`), the `artifact-edit` kind for
  `ControlCommand.ts`, `CommandTable.ts` and `HelpText.ts`, `ticket edit` without its body options, the Board's call
  that stores a hand-over's matched files, and what the prompts' placeholders now hold; to 2.C (`lines/2-D-to-2-C.md`),
  where the launch joins the constitution.
- Decisions: [24], [62], [63], [66], [69], [74], [77], [100], [127], [140], [149], [150], [151], [154], [155], [156],
  [157], [163], [173], [176], [182].
- Done when: the handoff's 2.D "Done when", with 2.F's items that pass here: a file an agent or a script hands over
  is an artifact only when it matches an entry, and the model has the second kind, one forge delivers and no entry
  names; each count of [157]; the first entry wins and a fully covered entry is refused [63], [155]; a clash of two
  rows refused by "Update pipeline" with its example, `meta.json` and `code-approval-notes-N.md` counting as forge's
  [156]; a name another step delivered refused at the hand-over [66]; a renamed entry delivers a new file and
  withdraws the old [151]; a withdrawn file's versions stay readable; a stored file whose content does not hash to
  its version reads as damaged and the ticket keeps its state; a damaged `meta.json` or a storage not installed or
  unreachable holds the ticket [182]; the ticket's text, the spec and the plan are read and written through 2.B's
  port, and no ticket file with frontmatter remains [140]; a ticket of each route lists the files of its steps as
  delivered artifacts with versions; every change to an artifact past its step is refused [149], [154]; a waiver is
  read from `meta.json` [150]; a builder's and a reviewer's first message holds the declared context as labelled data
  and any other file as the path of a copy it can only read; the search for `writtenBy: 'board'` finds no shipping
  caller; the frozen table of 0.C holds, its status read from the ticket's state, amended where a record changes with
  its decision; `bun run verify` is green at S2-D.
- Tests: the handoff's 2.D "Tests"; the board store's contract spec with the ticket's state and the request; the held
  ticket; the waiver in `meta.json`; a run's context with a damaged file and a name that matches nothing.

### 2.C The board's artifacts: `forge/`

- Worktree `.claude/worktrees/2-C`; branch `claude/forge-context-pipeline-eb2941-2-C`; cut from S2-D. Group 3, merges
  first. Effort **high** (the landing rule; handoff 7). Build.
- Owns: the stage's shared forge files in group 3 (section 3); `src/services/hephaestus/ConstitutionCommits.ts`,
  `ConstitutionCommitAirlock.ts`, `InstructionFiles.ts` (with `CONSTITUTION_FILE_PATH`), `MainLineReads.ts`;
  `src/domain/tracker-model/AirlockClaims.ts`, `@types/Job.ts`, and from S2-D `PipelineSetupApplies.ts` and
  `@types/PipelineSetup.ts` for the constitution's path; `src/services/control/PipelineSetupControls.ts`;
  `src/shared/@types/ControlContext.ts`; `cli/CommandControlContext.ts`, `cli/adoption/init/InitCommand.ts`;
  `src/adapters/pipeline/ConstitutionSourcesFile.ts` and, from S2-D, the store's lines that read and write the
  constitution's sources (`src/services/store/`, `src/services/tracker/TrackerReader.ts`, both `BoardRecords.ts`);
  the test support that names the path: `src/testing/RecordedGitFlow.ts`, `TwoTrackerFixture.ts`,
  `EchoedControlContext.ts`, `src/services/hephaestus/testing/ConstitutionCommitAnswers.ts`, `AirlocksHarness.ts`,
  `cli/testing/RecordedGitStages.ts`.
- Builds: forge alone writes `forge/`, at the tracker's own folder [139]; the constitution is `forge/constitution.md`;
  one commit for any set of changed board documents, which changes only their paths, held by its own spec with two
  documents, its one caller in this stage an Apply (section 1); a branch that changes a path under `forge/` never
  lands: a Customs check of the paths Customs already reads, so no landing asks git anything new and the frozen table
  of 0.C holds; a change that came by a pull or a merge is taken as the main line has it and makes no new version of
  the pipeline [132]; a board document's versions are the commits of its file on the main line [134], [173]; the
  constitution a run reads comes from `forge/constitution.md` at the main line's commit, in place of 1.E's reading
  through the constitution's stored sources (`stage-1-leftovers.md`, item 11); the `pipeline-draft-open` sentence's
  slip (item 5).
- Not 2.C's, against the handoff: `Landing.ts` (2.F's, then 2.D's: its one change is the Acceptance; the `forge/` rule
  is a Customs check); `InstallVersion.ts` with its row and `skills/agent-pipeline/SKILL.md` (2.E's, section 5);
  `BoardCommandSamples.ts` and `PipelineFactsAssembly.ts` (2.G's); `HelpText.ts` (2.E's).
- Takes: 2.D's line for where the launch joins the constitution (`lines/2-D-to-2-C.md`).
- Hands: to 2.G (`lines/2-C-to-2-G.md`), the constitution's path in `PipelineFactsAssembly.ts` and
  `BoardCommandSamples.ts`, taken by 2.G before its merge; to 2.E (`lines/2-C-to-2-E.md`), the path in `HelpText.ts` and
  in `skills/agent-pipeline/SKILL.md`; to 2.H (`lines/2-C-to-2-H.md`), the path Gaia shows.
- Decisions: [75], [76], [87], [92], [132], [134], [139], [153], [173].
- Done when: the handoff's 2.C "Done when", corrected: the constitution is `forge/constitution.md`, and the grep of
  handoff section 4.1 (`grep -rln "CONSTITUTION_FILE_PATH\|CONSTITUTION\.md" apps/forge/src apps/forge/cli
  apps/forge/skills apps/gaia/page/board`, without the specs) finds the old path in no file 2.C owns; the rest of the
  grep is in the lines to 2.G, 2.E and 2.H; one commit for two changed board documents changes only those paths; a
  branch that changes `forge/` never lands; the frozen table of 0.C holds with no amendment; `bun run verify` green.
- Tests: default specs on recorded git; a git boundary recording where a new call shape appears.

### 2.G Contract and Gaia's server

- Worktree `.claude/worktrees/2-G`; branch `claude/forge-context-pipeline-eb2941-2-G`; cut from S2-D. Group 3, merges
  after 2.C. Effort medium. Build.
- Owns: as 1.F and 1.G owned in stage 1. Forge: `packages/forge-contracts/`; `src/adapters/board-document/`,
  `src/adapters/board-commands/`; `cli/hephaestus/routes/` (`HephaestusRoutes.ts`, `BoardStateReader.ts`,
  `CommandRoute.ts`); `src/services/hephaestus/BoardDocumentAssembly.ts`, `BoardState.ts`,
  `testing/BoardStateFixture.ts`, `TicketDocumentsAssembly.ts`, `HephaestusServer.ts` with its specs;
  `src/services/render/PipelineFlowGraph.ts`, `PipelineFactsAssembly.ts`, `PagePayloadAssembly.ts`;
  `src/domain/tracker-model/@types/PipelineFacts.ts`; `src/shared/monitor/AttentionEntries.ts`;
  `src/shared/constants/HephaestusApiContracts.ts`; `src/testing/BoardCommandSamples.ts`;
  `docs/reference/hephaestus-api.md`; the recording `cli__hephaestus__routes`. Gaia: `src/lib/forge-client/`,
  `src/adapters/forge-api/`, `src/shared/@types/board/`, `src/adapters/page-api/`, `src/features/page-server/routes/`,
  `src/features/page-server/PageServer.ts` with its spec, `@types/BoardRelayLogEntry.ts`, `utils/BoardRelayLogUtil.ts`,
  `page/@types/board/`, `page/board/api/`, `src/shared/constants/`, `src/testing/recordings/`,
  `src/testing/BoundaryRecordings.ts`, `RecordedAnswers.ts`, `docs/contracts.md`, `docs/forge-requirements.md`,
  `.claude/rules/gaia.md`. A Gaia page file that an addition alone breaks (an exhaustive map over a union that grows)
  is 2.G's for the smallest change that compiles until S2-G, then 2.H's (`lines/2-G-to-2-H.md`).
- Adds: a ticket's artifacts as a document (each file delivered, not delivered yet, withdrawn or damaged, with its
  versions and who delivers it, the files forge keeps first); a file at a version, as bytes; the storages installed on
  the machine with their reachability, the board's choice and the ticket's folder; the draft's edit kind that sets the
  storage, relayed; the attention kind `ticket-held` in `BoardAttentionKind` and `MonitorAttentionKind`, with its entry
  in `AttentionEntries.ts` [182]. Each new endpoint is a route, a registry entry, a fetch, an ingestion, a page client
  and a recording. `CommandRoute.ts` sets the command's channel to `api`, so an update or a rollback from Gaia records
  "applied through the API" (`stage-1-leftovers.md`, item 4).
- Takes: 2.D's lines (`lines/2-D-to-2-G.md`); 2.C's lines for `PipelineFactsAssembly.ts` and `BoardCommandSamples.ts`
  (`lines/2-C-to-2-G.md`), before its merge.
- Hands: to 2.H (`lines/2-G-to-2-H.md`), the page types of a ticket's artifacts, the storages, the held ticket and the
  frame's bytes, and any page file it changed.
- Decisions: [58], [69], [77], [100], [110], [117], [118], [119], [138], [163], [173], [182]; the contract rules of
  the handoff's section 6.
- Done when: the handoff's 2.G "Done when": each new endpoint has its route, its registry entry and a recording spec in
  `src/lib/forge-client/`; a file's bytes pass Gaia's server unchanged; `PipelineFactsAssembly.ts` names the
  constitution's old path no more; Gaia's recordings are taken again from a scratch forge after S2-C is brought in, each
  named in `.claude/rules/gaia.md`; `SUPPORTED_FORGE_VERSION` is forge's; `ForgeCompatibilityRegistry.spec.ts` and the
  parity specs pass; a command from Gaia records `api`; `bun run verify` is green.
- Tests: the mappers' specs; a fetch and a recording spec per new endpoint; the bytes unchanged; the attention entry.

### 2.E The job folder, the hand-over and the stage's close

- Worktree `.claude/worktrees/2-E`; branch `claude/forge-context-pipeline-eb2941-2-E`; cut from S2-G. Group 4, merges
  first. Effort medium. Build.
- Owns: the stage's shared forge files in group 4 (section 3), the end to end spec, its twin and `DrivePassHarness.ts`
  among them; `src/services/hephaestus/HatchInbox.ts`, `src/services/control/Bouncer.ts`, a new folder for the verb
  under `cli/`, `src/services/hephaestus/WorkerProfiles.ts`; `src/shared/@types/ControlCommand.ts`,
  `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/constants/JobVerbs.ts` with `cli/HatchUnderJob.spec.ts`; from S2-D
  `cli/tickets/` and `src/adapters/utils/TicketJsonUtil.ts`;
  `src/testing/FakeAgentAdapter.ts`; every file of `resources/prompts/` and `resources/templates/` that stage 2
  changes (`BuildPrompt.md`, `ReviewPrompt.md`, `DocumentAgentPrompt.md`, `TicketDocumentsSection.md`,
  `BuiltInBriefReviewer.md`, `BuiltInBriefReReviewer.md`, `WindDownMessage.md`, `ReReviewerBrief.md`,
  `ConflictReReviewerBrief.md`, `TicketBody.md`, `Reference.md`, `SessionInstructions.md`, `ProductOwnerPrompt.md`);
  `skills/agent-po/SKILL.md`, `skills/agent-pipeline/SKILL.md`; `cli/constants/InstallVersion.ts` with
  `cli/FrozenInstalledSurface.json`, `cli/adoption/FrozenClaudeInstall.json`, the install recording
  (`src__services__hephaestus__InstallChangeWatch.ts`) and `cli__CommandTable.ts`. The briefs and templates are 6.A's
  in stage 6.
- Builds: a folder of the job outside the worktree, named in the first message; one relayed command with no name that
  hands over what the folder holds, read and hashed before the Board's change [64]; the answer with what is missing,
  empty or too large [65], [181]; a file that matches nothing ignored; at the run's end, a missing or too large
  expected file fails the pass (one function, which 4.B calls at a script's end); the `artifact-edit` kind and verb, and
  `ticket edit` without its body options, editing the title and the request (2A section 8); the prompts, briefs and
  templates on the lines of 2.F, 2.D and 2.C, with the placeholders `HephaestusWording.ts` filled only for them
  removed; the one raise of `INSTALL_VERSION` with both frozen tables of what is installed and the install recording.
- Takes: 2.F's lines (`lines/2-F-to-2-E.md`), 2.D's (`lines/2-D-to-2-E.md`), 2.C's (`lines/2-C-to-2-E.md`).
- Hands: to 2.H (`lines/2-E-to-2-H.md`), only if a sentence Gaia shows changes.
- Decisions: [64], [65], [123], [124], [125], [140], [181].
- Done when: the handoff's 2.E "Done when": a fake agent that writes two files and hands over gets both stored and a
  missing third named; a file that matches nothing is ignored; a missing or a too large expected file at the end is a
  failed pass [181]; a search of `resources/` finds no prompt, brief or template that tells an agent to read or write a
  `## Handoff` or a `## Review` section, or to write a `handoff` or a `reviewText` in its report, and `TicketBody.md`
  has no such section; no installed file names `ticket edit` for the body or `CONSTITUTION.md`; `INSTALL_VERSION` is
  raised once, with the two frozen tables and the install recording retaken with their reason; the end to end spec
  (section 2) passes at S2-E and at S2-H, with its twin, which runs to delivery (`stage-1-leftovers.md`, item 12); the
  frozen table of 0.C holds, amended with its decision where filing no longer edits a body; `bun run verify` is green.
- Tests: the end to end spec and its twin; the hand-over's answer for each case; `CommandTable.spec.ts`,
  `HelpText.spec.ts`, `InstalledSurface.spec.ts`, the frozen install tables.

### 2.H Gaia: a ticket's artifacts, the Artifacts panel, the storage dialog

- Worktree `.claude/worktrees/2-H`; branch `claude/forge-context-pipeline-eb2941-2-H`; cut from S2-G. Group 4, merges
  last. Effort medium. Build. It waited for D9 and A4; [165] and [163] settle both.
- Owns: a new folder for a ticket's artifacts under `page/board/views/` (TK2, TK5, TK6), reached from
  `page/board/views/detail-panel/`, which it owns in this stage; `page/board/views/pipeline/panels/` (new, PV3, PE8) and
  `page/board/views/pipeline/storage/` (new, PD15, PD16), since `dialogs/` holds the old tab's step dialog that 9.A
  removes; in this stage `page/board/views/pipeline/view/`, `edit/` and `parts/`, for the "Artifacts" button in their
  heads and the panel's place; `page/board/shell/WaitingOnUser*.ts(x)` for the held ticket [182]; a frame beside
  `page/diagram-frame/` for an HTML artifact, with its route beside `DiagramFrameRoute.ts` and its line in
  `PageServer.ts` from S2-G; `page/styles/board/pipeline.css`, `tokens.css`, `documents.css` and a new style file of
  its screens; `page/testing/ArtboardScreens.tsx`, `PipelineDocumentArtboards.tsx`, `page/Screens.visual.spec.ts`;
  `page/board/testing/` (`PipelineFixture.ts`, `BoardStateFixture.ts`, `WaitingOnUserFixture.ts`); Gaia's files that
  show the constitution's path (`page/board/views/pipeline/apply/`, `setup/ConstitutionStep*`,
  `live/LivePipelineModel.ts`); `architecture/StyleContract.spec.ts`, `docs/design/components.md` and the
  "Deviations" of `docs/design/pipeline.md` where its screens need them; `.claude/rules/gaia.md` from S2-G.
- Takes: 2.G's page types (`lines/2-G-to-2-H.md`); 1.H's two lines (`lines/1-H-to-2-H.md`): the answering state of a
  comment in an artifact's editor in `documents.css` (2.H lands before 6.F, so it writes the rule and 6.F reads it) and
  `--artifact-frame-ground` in `tokens.css` for the HTML frame; 2.C's path (`lines/2-C-to-2-H.md`).
- "Open" on a markdown artifact opens it read only in today's document preview; the editor that edits and signs off
  (ED3) is 5.D's and 6.F's (`run-readings.md`, the cut of stage 2).
- Decisions: [69], [70], [77], [79], [81], [100], [117], [118], [119], [120], [138], [163], [165], [182].
- Done when: the handoff's 2.H "Done when": each row state of spec: "A ticket's artifacts" is drawn from a fixture,
  TK6 with its `meta.json` and storage variants [182]; the Artifacts panel names who delivers each file, with the files
  forge keeps first, and in view mode a name in an open row folds that row's Details open [163]; the storage dialog
  asks once on a board that has tickets, and "Stored in" lists what is installed, today Files [163]; a held ticket is
  in what waits on User under its own kind [182]; an HTML artifact runs its scripts in a frame of its own that reaches
  nothing of Gaia, loads what it shows over https and makes no request of its own [165]; the grep of handoff 4.1 finds
  the constitution's old path in no shipping file of `page/board`; TK2, TK5, TK6, PV3, PE8, PD15 and PD16 are painted
  in both themes; `bun run verify` is green at the root.
- Tests: the frame's policy held by a spec, as the diagram frame's is; each row state of spec: "A ticket's artifacts";
  `.dom.tsx` specs per control; a security review of the frame, which names that a loaded address can carry data out
  in its own text [165].

## 5. Owners this cut gives or changes

**Changed from the handoff or the note, argued:**

- **2.F's goal is split with 2.D.** The handoff gives 2.F the delivered ticket, spec and plan, the context of each
  agent, the request in the first message and the waiver in `meta.json`, and 2A gives it the job-start record's format
  2. Each of these needs the ticket's storage, which 2.D builds, and 2.F must run before 2.D (section 2). So 2.D builds
  them, with the files they touch (`JobLaunch.ts`, `BuildJobCustoms.ts`, `DocumentAgentSessions.ts`,
  `PipelineAgentSessions.ts`, `src/adapters/job-start/`, `DocumentLaunchText.ts`; and from S2-F `JobTicketDocuments.ts`,
  `LaunchFacts.ts` and the rest of 2.F's files it needs). 2.F keeps the frozen ticket, the two report fields, the
  reviewer's fix, the answer in the log, the controls by hand and the landing's Acceptance.
- **The two Customs checks of the ticket's text and documents are 2.D's**, not 2.C's (2A section 12). They compare
  the ticket's content hash and its documents' heads, which 2.D removes, and the job-start fields they read go in the
  same change. `MergeRun.ts`, which fills those fields, is 2.D's for the same reason (2A: 2.C).
- **`Landing.ts` is 2.F's, then 2.D's**, not 2.C's. Its one change is the Acceptance from the review record and the
  waiver from `meta.json`; the refusal of a branch that changes `forge/` is a Customs check of the changed paths, which
  Customs already reads, so it adds no git call to a landing.
- **`InstallVersion.ts` with its row, and `skills/agent-pipeline/SKILL.md`, are 2.E's**, not 2.C's. Every change to an
  installed file of stage 2 is made by 2.E, on lines from 2.C, 2.F and 2.D, so `INSTALL_VERSION` rises once and the two
  frozen tables of what is installed are never red between packages. 2.E is the last forge package. So the prompts,
  briefs and templates that 2.F's change makes wrong are 2.E's too: they still ask for the hand-over and the review
  account between S2-F and S2-E, a window in which nothing runs this checkout's forge and the fake agents follow the
  schemas.
- **The stage's shared forge files** (section 3) pass from group to group, as `pipeline.css` passed in stage 1. The
  handoff's owner table gives `Playbook.ts` and the command files to 2.E and `Board.ts` and the log's types to 2.D for
  the whole stage, which two packages of the stage could not honour while the domain changes in every group. The
  command files (`ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`) stay 2.E's alone.
- **2.E closes the stage**: the stage's end to end spec, the frozen route's last amendments and the twin, as the
  handoff says, and in group 4 the shared forge files.
- **2.H's dialog** goes in a new `storage/` folder, not `dialogs/`, which holds the old tab's step dialog (1.J's in
  stage 1; 9.A removes it, 6.F builds the step dialogs).
- **Gaia's forge recordings** are taken by 2.G in group 3, before 2.E's raise of `INSTALL_VERSION` in group 4. 2.E
  changes no document, endpoint or command Gaia records, so they are not retaken for it; their stamp names the older
  install version until 9.C retakes every recording at the run's end. `ForgeRecordingsListed.spec.ts` compares the
  recordings' stamps among themselves, so it holds.

**The hot files in stage 2**, corrected from the handoff's table:

| Hot file | Stage 2 owner |
| --- | --- |
| `Pipeline.ts`, `PipelineFile.ts`, `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` | 2.D |
| `Playbook.ts`, `Board.ts`, the log's types, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | the shared forge files: 2.F, 2.D, 2.C, 2.E by group |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 2.D; `PipelineSetup.ts` to 2.C in group 3 for the constitution's path |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts` | 2.E |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 2.E |
| The contract's files and `HephaestusRoutes.ts` | 2.G |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, Gaia's recordings | 2.G |
| `.claude/rules/gaia.md` | 2.G, then 2.H from S2-G |
| `pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts` | 2.H |

**The frozen tables and the recordings in stage 2**, each with one owner at a time, taken last in its package:
`FrozenPipelineProblems.json`, `FrozenTicketProblems.json`, `FrozenCommittedContentProblems.json` (removed with its
module), `FrozenJobStartProblems.json` and the new frozen tables of the ticket's state 2.D; the record's new frozen
table 2.B; `FrozenLogProblems.json`, `FrozenOneTicketRoute.json` (amended), `FrozenRootTrackerGitCalls.json` and the
git recording, the shared forge files' owner of each group; both frozen tables of what is installed, the install
recording and `cli__CommandTable.ts` 2.E; `cli__hephaestus__routes` and Gaia's recordings 2.G. A table that no change
of its package moves is not retaken.

**Files that stage 1 changed with no named owner** (`stage-1-leftovers.md`, item 10). Each stays with the owner its
package proposed for stage 1, which the merges have made true, and has the stage 2 owner given here:

| File | Stage 1 | Stage 2 |
| --- | --- | --- |
| `src/services/tracker/BoardOfContents.ts`, `LocalRecordAllocation.ts`, `TrackerPipeline.ts`, `@types/PipelineRecordReadings.ts`, `src/testing/StoredPipelineRecords.ts`, `AppliedPipelineBoard.ts` (`lines/1-C-unowned.md` 1 to 5, `lines/1-D-unowned.md` 1, 8) | 1.C or 1.D, then 1.E | 2.D |
| `src/adapters/utils/OperationRefusalWordingUtil.ts` with its spec, `LogUtil.ts`, `EveryBoardLogRecord.ts` (`lines/1-D-unowned.md` 2, 3, 7) | 1.D | the shared forge files |
| `src/shared/@types/ControlContext.ts` | 1.D | 2.C |
| `src/shared/@types/TicketFileProblem.ts`, `cli/tickets/TicketCommand.edit.spec.ts`, `TicketCommand.introducedBy.spec.ts` (`lines/1-D-unowned.md` 4, 6) | 1.D | 2.D, then 2.E from S2-D for `cli/tickets/` |
| `cli/constants/JobVerbs.ts`, `cli/HatchUnderJob.spec.ts` (`lines/1-D-unowned.md` 5) | 1.D | 2.E |
| `src/services/hephaestus/MonitorSnapshotAssembly.ts` (`lines/1-D-unowned.md` 9) | 1.E | 2.G, if the held ticket's attention needs it |
| `cli/AgentCommandContext.ts`, `cli/merges/MergesCommand.ts`, `cli/tracks/TrackReadingSubcommands.ts`, `cli/tracking/status/StatusCommand.ts`, `src/services/control/SettingControls.ts`, `src/services/hephaestus/PassObservation.ts`, `src/services/tracker/BoardTransaction.ts` (`lines/1-E-unowned.md` 1 to 4) | 1.E | 2.D where its change reaches them, else no owner |
| `src/testing/BoundarySpecs.ts`, `src/domain/tracker-model/testing/LifecycleWorld.ts` (`lines/1-E-unowned.md` 5, 6) | 1.E | the shared forge files |
| `src/services/hephaestus/HephaestusServer.ts` with its specs, `src/testing/BoardCommandSamples.ts` (`lines/1-F-unowned.md` 1, 2) | 1.F | 2.G |
| `BoardState.spec.ts`, `PipelineFactsAssembly.spec.ts` (`lines/1-F-unowned.md` 3) | 1.F | 2.G |
| Gaia's `src/features/page-server/PageServer.ts` with its spec, the relay log entry and its utils, `src/testing/BoundaryRecordings.ts`, `RecordedAnswers.ts` (`lines/1-G-unowned.md` 1 to 3) | 1.G | 2.G; `PageServer.ts` to 2.H from S2-G for the frame's route |
| Gaia's `page/board/testing/BoardStateFixture.ts` (`lines/1-G-unowned.md` 4) | 1.I | 2.H |
| Gaia's `page/board/views/pipeline/view/` changes of 1.J (`lines/1-J-unowned.md` 2) | they pass with 1.J's merge; `view/` stays 1.I's | 2.H |

**1.F's exception** (`lines/1-F-unowned.md`, item 5) holds as that item words it: today's `Pipeline` stays in the
members `lines/1-F-to-1-E.md` names, for the setup's draft, the Pipeline view's flow and the old `pipeline`
document, until the draft leaves the setup record (8.A); 1.E's and 1.D's matching exceptions hold the same way. No
stage 2 package removes them.

**Left without an owner:** nothing that stage 2 is known to change. A file that a package finds and this cut does not
name goes in `lines/<package>-unowned.md` with the owner it proposes, as `cut-stage-0-1.md` section 1 says; 2.D, alone
in group 2, owns such a file of `apps/forge` at once (section 4, 2.D).

## 6. Stage 1's leftovers, and what stays for later stages

Each item of [`stage-1-leftovers.md`](stage-1-leftovers.md):

| Item | Owner |
| --- | --- |
| 1. The setup's draft in the setup record | 8.A, with 6.D for the board documents and 8.C for Apply's draft |
| 2. The old record not fully gone | with item 1, then 9.A |
| 3. Gate profiles keyed by the gate's id | 6.C |
| 4. The channel of a command (`CommandRoute.ts`) | 2.G; Apply's version 8.C |
| 5. The wording slip of `pipeline-draft-open` | 2.C, owner of `OperationRefusalWordingUtil.ts` in group 3 |
| 6. "Help" in Gaia's top bar and the `Menu`'s upward placement | 9.D (run-readings, cut of stage 2) |
| 7. Today's flow editing | 9.A |
| 8. The board's popovers and veil | 9.D |
| 9. Specification points | 9.B |
| 10. Files changed without a named owner | section 5 |
| 11. The constitution's reading | 2.C; 6.A for the instructions |
| 12. The integration twin of 1.E's spec | 2.E's twin runs to delivery; 1.E's stays as it is |

Other lines that stay for later stages: `lines/1-H-to-6-F.md` (6.F; its first item reads 2.H's rule);
`lines/1-J-to-9-A.md` and `lines/1-I-unowned.md` item 4 (9.A); `lines/1-H-unowned.md` items 1 and 3,
`lines/1-I-unowned.md` item 2, `lines/0-E-unowned.md` item 1 and `lines/1-J-unowned.md` item 1, decision [58]'s wording
"Editing a copy of version N" against the specification's "Draft · from version N" (9.B; 8.E builds the setup's five
steps); `lines/1-H-unowned.md` item 2 (9.D); `lines/0-C-unowned.md` item 2 and `lines/0-E-unowned.md` item 2 stay as
written, history of stage 0. Decision [175]'s case with no snapshot of the code waits for 6.B. The gate profiles'
re-key (`lines/1-C-unowned.md` item 6) is 6.C's.
