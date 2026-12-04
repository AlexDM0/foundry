# The cut of stage 3

The packages of stage 3, each with its worktree, branch, base, files and order, for the workflow that builds it: 2.I,
the move that 2.D did not build (`stage-2-leftovers.md` item 1), and 3.B, the state of a ticket at a hook point on
every path. The packages and their goals are the handoff's section 7, stage 3; the design is
[`3A-hook-point-state.md`](3A-hook-point-state.md) for 3.B and
[`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md) for 2.I.
Section 1 of [`cut-stage-0-1.md`](cut-stage-0-1.md), "How every package runs", binds this stage and is not
repeated: worktrees and branches, merging with `--no-ff` after the package brought in the run's branch, lines, "Every
commit is green", "Add beside, remove last", recordings one at a time, files with no owner. Where this cut and section 2
of `docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected. Where this cut
gives a file a different owner from a note or the handoff, it says so and argues it (section 5).

## 1. What changed since the handoff was written

The handoff's stage 3 was written before stages 0 to 2 were built. The code on the run's branch at `d0578e6bb` (stage 2
merged, S2-H `59c2d3b3b`, then its two fixes and the merged design notes) differs from it, and the cut follows the code:

- **3.A is designed and reviewed.** Its note, `3A-hook-point-state.md`, made the list by the handoff's search at
  `59c2d3b3b` and answered two adversarial review rounds; it came in from the design-ahead branch at `d0578e6bb`. 3.A is
  not run again. Its seventeen readings (its section 9) are recorded in [`run-readings.md`](run-readings.md) under
  "3.A" by this cut, and 3.B builds them.
- **The stages of a crossing ticket are gone** [139]. `moveTicketStage` finds nothing and `TicketStageRows.ts` does not
  exist; neither is in the list (3A section 5). `TargetCatchUps.ts` is in it through `moveTicket`.
- **The ticket's state is in the board store** (`<data>/ticket-states/<number>.json`, 2.D). The hook point is an
  optional key there, `hookPoint`, and `TicketStateFormat.ts` stays at format 1 (3A reading 9.1). No ticket file
  remains to carry it.
- **The move 2.D did not build reaches the same domain files as 3.B.** The spec and the plan are still
  `TicketDocument` records in `<data>/ticket-documents/`, read by `TicketDocuments.ts`, `Jobs.ts`, `Playbook.ts`,
  `Board.ts`, `DocumentAgentControls.ts` and the log's types, all of which 3.B changes. 3A cites
  `TicketDocuments.markReady`, `approve` and `readyWhenBothApproved` at `59c2d3b3b`; 2.I may move them. So 2.I runs and
  merges first (section 2), it hands 3.B where each of them lives after the move, and 3.B runs 3A's searches again at
  its own base before it builds.
- **The frozen table holds with no amendment.** The handoff's "with only added records" is the bound. 3A shows that no
  record is written with empty lists (reading 9.9), so the frozen table of 0.C holds as it is. An amendment that 3.B's
  code forces anyway is made with its decision, and only adds records (`0C-frozen-table-plan.md` section 7).
- **Decisions 174 to 182 against stage 3.** [176] gives the version a hook point reads in the Ticket phase: the
  ticket's own (3A reading 9.15). [182]'s held ticket is passed over by dispatch (`DispatchQueries.ts`,
  `ticket-record-held`); a ticket held at its hook point keeps that state until it is released, as a parked one does
  (section 4, 3.B). [180]'s sign-off at a hook point is 5.B's; [174], [177] and [178] are 4.A's; [175] waits for 6.B;
  [179] has no case here; [181]'s size check binds 2.I's hand-over of the document agents.
- **Decision 183 (2 December) is 4.E's, not stage 3's.** The gates of the next gate step, given to every agent that
  changes the code as its definition of done, are built in 4.E (handoff section 7, 4.E). Neither package of stage 3
  changes a launch message for it: 2.I adds no list of gates to a prompt it changes (`DocumentAgentPrompt.md`, the
  document agents' first message), and `{{gateList}}` of `BuildPrompt.md` and `{{checksLine}}` of `ReviewPrompt.md`
  stay as they are until 4.E replaces them. 3.B changes no prompt.
- **2.I was started and stopped.** Its builder was stopped on 2 December. Its worktree `.claude/worktrees/2-I` and its
  branch hold five commits on C3 (`8f3b23ab6`), every one through the pre-commit hook: the session record with its
  ingestion, writer and frozen problems (`63f8e4fc9`); the spec and the plan on the storage port, the documents'
  store gone (`8685eed84`); the log's hand-over record with `madeFrom` (`383fe8db0`); a run's context through
  `readFilesForRun` and the document agents' job folder and hand-over (`c29689796`); and the unfinished edits of
  `.claude/rules/forge.md`, `docs/cli.md` and `docs/reference/refusals.md` (`bb4a4310b`). No line file of 2.I exists
  yet, and `FrozenLogProblems.json` is not retaken. 2.I goes on from that branch and is not cut again (section 4).

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged; packages that may run at the same time never
own the same file. Stage 3 has two packages, and the second depends on the first, since both change the same files
(`Board.ts`, `TicketDocuments.ts`, `Jobs.ts`, `Playbook.ts`, `DocumentAgentControls.ts`, the log's types):

```
2.I (no dependency; goes on from its branch) ──► 3.B (end to end)
```

| Package | Depends on | Cut from | Merge, then verify |
| --- | --- | --- | --- |
| 2.I | none | C3, its existing branch | 2.I → S2-I; `bun run verify:forge`, then `bun run verify`; the frozen route spec in twenty separate runs |
| 3.B | 2.I | S2-I | 3.B → S3-B; `bun run verify`; the frozen route spec in twenty separate runs; then `cd apps/forge && bun run verify:integration`, run unasked |

C3 is the run's branch at the commit of this cut, `8f3b23ab6`; S2-I and S3-B name the run's branch after that package
is merged. 2.I brings in the run's branch before its merge, as every package does. After every merge, `bun run
typecheck` and `bun run lint` at the root are green (`cut-stage-0-1.md` section 1). No window of red specs is planned:
each package moves the specs its change breaks, and `bun run verify:forge` is green after each merge.
`verify:integration` runs at the stage's end without a question to User (User, 2 December, `continuation.md` section 4);
a red spec there is fixed before the stage closes. Where the rest of this cut says group 1 and group 2, it means the two
steps of this chain: 2.I, then 3.B.

**No more parallel work is possible in this stage**, and none is lost by it:

- **3.B cannot start beside 2.I.** Its first step runs 3A's searches again at S2-I, which must hold 2.I's moves; and
  its files are 2.I's shared files (section 3). Its two new files (`HookPointMoves.ts`, `HookPointStateUtil.ts`) are
  disjoint from 2.I's, but they call the Board, `TicketDocuments.ts`'s members after the move and the log's types,
  so a package of them alone would be built against names 2.I is changing.
- **3.B is not split.** Its entries, exits and choke points change the same domain files (`Board.ts`, `Jobs.ts`,
  `TicketMoves.ts`, `Playbook.ts`) and the same log types from the side of each path; a split by phase or by layer would
  put two owners on each of them, and the interleavings spec must hold every path at once.
- **2.I is not split.** It is five commits into its build; the rest of it is the docs, the lines, its "Done when" and
  its checks, all in its own files.
- The next stage's cut is drafted on its own branch while stage 3 builds (`continuation.md` section 5), so stage 4's
  first packages are cut as soon as S3-B is merged.

Why this order:

- **2.I before 3.B, not beside it.** Their files are not disjoint (above), so 3.B is cut from the commit after 2.I is
  merged. 2.I in the same group would put two owners on `Board.ts` and the log's types.
- **2.I is cut now, not later in the run.** Stage 2's "Done when" is open while it is not built, and stage 4's agent
  hook reads a run's context through `readFilesForRun`, which 2.I wires (`run-readings.md`, the close of stage 2).
- **3.B alone.** It changes the paths into every phase, the queue and the landing; alone, it owns every forge file its
  change breaks, as 2.D did in its group.

**Lines between the groups** go from 2.I to 3.B only (`lines/2-I-to-3-B.md`). 3.B takes them when it is cut, and its
first commit names the file.

**Recordings, one at a time**: in group 1, 2.I's (`cli__hephaestus__routes` if a route's answer changes; the git
recording if a call changes); in group 2, 3.B's (the git recording if a call changes, section 4). No Gaia recording is
taken: stage 3 changes no contract. Gaia's recordings are retaken by 9.C at the run's end.

**The end to end spec.** 3.B owns it, and in group 2 `DrivePassHarness.ts`. As the handoff says, no new spec is written:
the stage's end to end is the frozen table of 0.C, `apps/forge/cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` on
`FrozenOneTicketRoute.json` through `cli/testing/BuildJobDrive.ts`, run twenty separate times from `apps/forge` (never
`--rerun-each`; `run-readings.md`, 0.C). It must pass at S3-B, the stage's end, with no amendment (section 1). With it,
the end to end specs of the earlier stages pass there too: `HephaestusDrivePass.pipelineRecord.spec.ts` and
`HephaestusDrivePass.ticketArtifacts.spec.ts`. Their twins run with `verify:integration` at the stage's end, unasked.

## 3. The stage's shared forge files

The files that change in both groups pass from 2.I to 3.B at S2-I, as stage 2's passed from group to group
(`cut-stage-2.md` section 3). Paths from `apps/forge/`:

- `src/domain/tracker-model/Board.ts`, `Playbook.ts`, `BoardRefusal.ts`,
  `src/domain/tracker-model/testing/LifecycleWorld.ts`;
- the log's types: `src/domain/tracker-model/@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/`
  with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `src/testing/EveryBoardLogRecord.ts`;
- `src/shared/OperationRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts` with its specs,
  `src/adapters/utils/RefusalDocumentUtil.ts` with its spec;
- `src/services/lifecycle/Customs*.ts` with `@types/CustomsSubject.ts` and `@types/CustomsVerdict.ts`;
- `src/adapters/hatch/` (`@types/HatchFormat.ts`, `utils/HatchFormatUtil.ts`, `constants/HatchFormatVersion.ts`),
  `src/shared/@types/ControlContext.ts`;
- the command files: `src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`;
- the frozen route and its drive: `cli/hephaestus/FrozenOneTicketRoute.json` (amended, never retaken),
  `HephaestusBuildJob.frozenRoute.spec.ts`, `HephaestusBuildJob.spec.ts`, `cli/testing/BuildJobDrive.ts`,
  `cli/testing/ReadyTicketFiling.ts`; the drive pass specs `cli/hephaestus/HephaestusDrivePass*.spec.ts` with their
  twins; `src/testing/DrivePassHarness.ts`, `src/testing/BoundarySpecs.ts`; `FrozenRootTrackerGitCalls.json`; the git
  recording `src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`;
- the rule file and the references: `.claude/rules/forge.md`, `docs/cli.md`, `docs/reference/refusals.md`,
  `docs/development/architecture-tests-and-testing.md`.

| Group | Owner |
| --- | --- |
| 1 | 2.I |
| 2 | 3.B |

`cli/constants/InstallVersion.ts` with its row is 2.I's alone, and only if it changes an installed file (section 4).

## 4. The packages

Paths are from `apps/forge/` unless they start at the root. Effort is opus at medium unless marked: 3.B is high
(handoff 7); 2.I is high (section 5). No package of stage 3 writes a design note: 3.A's is done and reviewed, 2.A is
2.I's design, and both packages are "build".

### 3.A The state of a ticket at a hook point

- Designed and reviewed: [`3A-hook-point-state.md`](3A-hook-point-state.md). Not run again.
- Its readings: [`run-readings.md`](run-readings.md), "3.A", recorded by this cut. Its section 8 gives the later parts
  to 4.A, 4.B, 4.C, 4.D, 4.E, 4.F, 4.G, 5.A, 5.B, 5.C, 5.D, 5.G and 6.C; each of those packages names 3A as a design
  it builds on.

### 2.I The move 2.D did not build

- Worktree `.claude/worktrees/2-I`; branch `claude/forge-context-pipeline-eb2941-2-I`; cut from C3. Group 1, alone.
  Effort **high** (section 5). Build, on 2A sections 6.3 to 6.5, 8 and 12, 2.D's rows. Depends on nothing.
- **Goes on from its branch** (section 1): the builder enters the existing worktree, brings in the run's branch, and is
  not cut again. First it checks each item of "Done when" below against the branch as it is, item by item, and writes
  in its report which it found met and which it finished; then it finishes what is missing: the edits of `bb4a4310b`
  (the rule file, `docs/cli.md`, `docs/reference/refusals.md`) made true to the code, `FrozenLogProblems.json` retaken
  with its reason if the hand-over record moved it, `lines/2-I-to-3-B.md`, `lines/2-I-unowned.md` and, only if a part of
  the session record is left for 5.D, `lines/2-I-to-5-D.md`, the checks of section 2.
- Owns, in group 1:
  - the stage's shared forge files (section 3);
  - the documents: `src/domain/tracker-model/@types/TicketDocument.ts`, `TicketDocuments.ts` and their utils
    (`utils/TicketDocument*Util.ts`, `DocumentLineMergeUtil.ts`, `DocumentAgentJobUtil.ts`, `CommentAnchorUtil.ts`,
    `LineDiffUtil.ts`, `TicketWritingUtil.ts`, `DraftProgressUtil.ts`);
    `src/services/control/TicketDocumentMoveJudges.ts`, `TicketDocumentControls.ts`, `DocumentAgentControls.ts`;
    `cli/documents/`; `src/shared/@types/EffectReading.ts`, `src/services/hephaestus/EffectReadings.ts`;
  - the store: `src/services/tracker/` (`TicketDocumentStore.ts`, `TicketStore.ts`, `TrackerReader.ts`,
    `TrackerPipeline.ts`, `constants/LocalStoreFiles.ts`, `@types/BoardRecords.ts`),
    `src/domain/tracker-model/BoardRecords.ts`, `src/services/store/`, `architecture/StoreBoundary.spec.ts`,
    `architecture/ImportDirection.spec.ts` for a new folder's place; `src/adapters/tickets/` whole, with its frozen
    tables; the new `src/adapters/artifact-sessions/`; `src/adapters/progress/` where it names a document's types;
  - the port's forge side where the move needs it: `src/services/artifact-storage/`, `TicketArtifactMoves.ts`,
    `utils/ArtifactStepUtil.ts`, `utils/ExpectedArtifactsUtil.ts`;
  - the launch and a run's context: `src/services/hephaestus/JobLaunch.ts`, `JobTicketDocuments.ts`, `LaunchFacts.ts`,
    `@types/JobLaunchFacts.ts`, `BuildJobCustoms.ts`, `DocumentAgentSessions.ts`, `DocumentAgentWording.ts`,
    `HatchInbox.ts`, `AssistantSession.ts`, `cli/hephaestus/DocumentLaunchText.ts`,
    `cli/hephaestus/HephaestusWording.ts`, `src/adapters/job-start/` with `FrozenJobStartProblems.json`;
    `resources/prompts/DocumentAgentPrompt.md`;
  - the mapping of the old documents endpoint and of the board document's document fields, forge's side only:
    `src/services/hephaestus/TicketDocumentsAssembly.ts`, `BoardDocumentAssembly.ts`, `MonitorSnapshotAssembly.ts`,
    `src/adapters/board-document/utils/TicketDocumentsMappingUtil.ts`, `BoardPageMappingUtil.ts`,
    `BoardConversationMappingUtil.ts`, `src/adapters/board-commands/utils/BoardCommandMappingUtil.ts`,
    `cli/hephaestus/routes/HephaestusRoutes.ts` for a type's import only, and the recording `cli__hephaestus__routes`;
  - the document types where the record names them, for that only: `@types/Pipeline.ts`, `@types/Decision.ts`,
    `@types/Job.ts`, `@types/PlaybookStep.ts`, `Jobs.ts`, `AgentQuestions.ts`, `constants/PipelineDefaults.ts`,
    `utils/AppliedPipelineUtil.ts`, `utils/PipelineChangeUtil.ts`, `src/adapters/pipeline/PipelineFile.ts`;
  - `cli/constants/InstallVersion.ts` with `cli/FrozenInstalledSurface.json`, `cli/adoption/FrozenClaudeInstall.json`
    and the install recording, only if it changes an installed file (the Spec and Plan agents' briefs are installed;
    `DocumentAgentPrompt.md` is not); then one raise;
  - alone in its group, every further file of `apps/forge` that its change breaks, spec and fixture included, listed in
    `lines/2-I-unowned.md` with the owner this cut gives it in group 2, or none.
  - No file of `apps/gaia` or `packages/`: the documents endpoint and the board document keep their contract (2A
    section 6.4). A field it cannot fill from the new places is written in `lines/2-I-unowned.md` for 5.E, and the
    contract does not change in this stage.
- Builds (`stage-2-leftovers.md` item 1; `lines/2-D-unowned.md` item 8; `lines/2-E-unowned.md` items 9 and 10):
  - **The spec and the plan on the port.** Each is an artifact of its step, named by the Delivers of the ticket's
    `pipelineVersion` [176] (forge's defaults `spec.md` and `plan.md` [163]): each version a stored file with its
    `artifact-version` entry, each approval a `sign-off` entry of `meta.json`, both written through the write path of
    2A section 6.2, a held ticket refused [182]. `TicketDocument.ts`, `<data>/ticket-documents/`,
    `TicketDocumentStore.ts`, the documents' ingestion, writer and their two frozen tables go; a board that still holds
    `ticket-documents/` is refused as older, with `OLDER_FORMAT_ADVICE` [46].
  - **The session record** `<data>/artifact-sessions/<number>.json` (2A section 6.4): the messages, proposals, proposal
    mode, the version the agent called ready and the counters of each file, its ingestion and writer in
    `src/adapters/artifact-sessions/` with its frozen problems table, planted in `StoreBoundary.spec.ts`.
  - **The ticket's text as its own document.** The readers of the ticket's text (its readiness, the landing's
    Acceptance, the builder's and reviewer's `{{ticketBody}}`, the Assistant) read the current version of the own
    document once one is delivered (`spec.md` on "Spec, then plan", `ticket.md` on "Single ticket" through `artifact
    edit`), the request until then (2.D's reading). The Ticket step's agent stays 6.A's with 6.B
    (`stage-2-leftovers.md` item 2).
  - **A run's context through `readFilesForRun`** (2A section 6.3): the builder, the reviewer, the re-reviewers and the
    document agents (the plan's agent reads the spec) get their declared files as labelled data and any other file as
    the path of a read-only copy [19], [70], the constitution joined from 2.C's reading; a damaged file is named to the
    run, which starts without it; a name that matches nothing is in `unmatched`; a held record holds the ticket [182].
  - **The old documents endpoint** `tickets/{ticketId}/documents` and the board document's document fields mapped from
    the new places, with no change of contract (2A section 6.4).
  - **The document agents' hand-over** (`run-readings.md`, 2.E, "Document agents do not hand over in stage 2"): the
    job folder named in their first message, `artifact hand-over` for their row's other files with its answer and the
    size check [181], V21 in their Customs column; `DocumentAgentPrompt.md` names the folder; 6.A words the prompts.
  - **The log's hand-over record with `madeFrom`** (2A section 6.5): each file the run read with its version, and the
    main line's commit the run started from; written at each hand-over of an agent and at each version a document
    agent writes; the old endpoint's `constitutionCommit` and the plan's `onSpecNumber` read from it.
  - `BuildJobPass.ts`'s docblock (`lines/2-F-unowned.md` item 8), if its change reaches that file.
- Takes: no lines; its brief is this entry, 2A and `lines/2-D-unowned.md` item 8.
- Hands: to 3.B (`lines/2-I-to-3-B.md`): where the document's ready (`markReady`), User's approval of a document
  (`approve`), the commit of a "Spec, then plan" ticket (`readyWhenBothApproved`) and the document agent's turn live
  after the move, with their new names, and every other name 3A section 5 cites that it moved or renamed; the kind of
  the hand-over record. To 5.D (`lines/2-I-to-5-D.md`), only if a part of the session record is left for the edit
  session of any markdown artifact.
- Decisions: [19], [24], [33], [46], [62], [63], [64], [65], [66], [70], [74], [77], [78], [123], [127], [140], [142],
  [149], [150], [151], [163], [173], [176], [181], [182]. Not [183], which is 4.E's: 2.I adds no list of gates to a
  prompt it changes (section 1).
- Done when: 2.D's open items of its "Done when" (`cut-stage-2.md` section 4, 2.D): the ticket's text, the spec and the
  plan are read and written through 2.B's port, and a search of the shipping files of `apps/forge` finds no
  `TicketDocument` type, `ticket-documents` folder or `TicketDocumentStore`; the session record has its ingestion,
  writer and frozen table; a builder's and a reviewer's first message holds the declared context as labelled data and
  any other file as the path of a copy it can only read; a run with a damaged file and one with a name that matches
  nothing start as 2A section 6.3 says; a document agent hands over through its job folder, and V21 fails its run short
  of an expected file; the hand-over record carries `madeFrom`, with `FrozenLogProblems.json` retaken with its reason;
  the old documents endpoint answers its contract unchanged, `ForgeCompatibilityRegistry.spec.ts` passes and
  `bun run verify:gaia` is green with no file of Gaia changed; the frozen table of 0.C holds, amended only with added
  records, each with its decision; the end to end specs of stages 1 and 2 pass; `bun run verify` is green at S2-I.
- Tests: 2.D's left over: a run's context with a damaged file and a name that matches nothing; the spec and the plan
  through the port (versions, sign-offs, a comment anchored to a version, a proposal applied as a version, a ready
  version); the session record's ingestion, writer and frozen table; the old endpoint mapped from the new places; a
  document agent's hand-over; the hand-over record's `madeFrom`; a board holding `ticket-documents/` refused.

### 3.B The state on every path, with empty lists

- Worktree `.claude/worktrees/3-B`; branch `claude/forge-context-pipeline-eb2941-3-B`; cut from S2-I. Group 2, alone.
  Effort **high** (handoff 7). Build, on [`3A-hook-point-state.md`](3A-hook-point-state.md). Depends on 2.I: it is cut
  from S2-I, after 2.I is merged.
- First: run 3A's searches (its sections 5 and 6) again with `R` set to S2-I, and compare with 3A's list. A path the
  list lacks gets its check by 3A section 4's rules, and a line in 3.B's readings; a name 2.I moved is read from
  `lines/2-I-to-3-B.md`.
- Owns, in group 2:
  - the stage's shared forge files (section 3), with the stage's end to end (section 2) and `DrivePassHarness.ts`;
  - every file 3A sections 3 to 7 name: in `src/domain/tracker-model/`, `Jobs.ts`, `MergeQueueMarks.ts`,
    `TicketMoves.ts`, `TicketDocuments.ts` (or the files 2.I moved its members to), `TicketClaims.ts`, `Tracks.ts`,
    `Findings.ts`, `MoveOffers.ts`, `TicketForecasts.ts`, `AirlockClaims.ts`, `PlaybookMoves.ts`,
    `@types/PlaybookStep.ts`, `IncidentMoves.ts`, `IntakeCloses.ts`, `AgentQuestions.ts`, `@types/Ticket.ts`,
    `constants/DecisionAndIncidentVocabulary.ts`, `utils/ArtifactStepUtil.ts`, `TicketArtifactMoves.ts`;
    `src/adapters/ticket-states/` with `FrozenTicketStateProblems.json`; in `src/services/hephaestus/`,
    `GateSettlement.ts`, `MainMergeRounds.ts`, `StaleGreenRegates.ts`, `TargetCatchUps.ts`, `AirlockLandings.ts`,
    `AirlockAllocation.ts`, `AirlockAgents.ts`, `AirlockSlots.ts`, `Airlocks.ts`, `MergedTreeGating.ts`,
    `ConstitutionCommitAirlock.ts`, `BuildJobPass.ts`, `ChildEvents.ts`, `EffectReadings.ts`,
    `UnreadableJobFileIncident.ts`; `src/services/lifecycle/ReviewOutcome.ts`; in `src/services/control/`,
    `AirlockControls.ts`, `TicketControls.ts`, `TicketByHandControls.ts`, `DocumentAgentControls.ts`,
    `TicketDocumentControls.ts`, `IncidentControls.ts`, `ResumeControls.ts`, `JobControls.ts`, `TrackControls.ts`;
    `cli/tickets/TicketPark.ts`, `TicketMoveSubcommands.ts`;
  - new: `src/domain/tracker-model/HookPointMoves.ts`, `utils/HookPointStateUtil.ts`, with their specs, the
    interleavings spec and the crash spec;
  - the readers of `positionOf` and `TicketPipelineView`, for the call only:
    `src/services/artifact-storage/TicketArtifactListing.ts`, `src/services/render/BoardFacts.ts`;
    `src/services/hephaestus/MonitorSnapshotAssembly.ts` for the two new records' actor;
    `src/domain/tracker-model/DispatchQueries.ts` for the held ticket's leave;
  - `src/domain/tracker-model/Playbook.forecast.spec.ts` and the specs of these files;
  - alone in its group, every further forge file its change breaks, listed in `lines/3-B-unowned.md`. No file of
    `apps/gaia` or `packages/`: a person notices nothing.
- Builds: 3A section 7, whole: the state with its key and format 1; `HookPointMoves.ts` and `HookPointStateUtil.ts`
  with the entry, the leave, the clear and the queue's exit with the track's entry; the entries and exits of 3A section
  3, the six queue calls and the one move to `in-review` replaced by exits; the five choke points with
  `ticket-at-a-hook-point` and the state check in `claimTickets`; the readers of 3A section 4.2 with the step
  `leave-hook-point`; the records `hook-point-entered` and `hook-point-left` with every `how`; the position in
  `ArtifactStepUtil.positionOf` and `TicketPipelineView.hookPoints`; the forecast step. Also:
  - **A held ticket at a hook point** [182]: `leaveHookPointStepsOf` passes over a ticket whose record is held, as
    dispatch does, so it keeps its hook point until it is released (a reading of this cut).
  - **`handedOver` with no new git call.** Where a hold that enters a hook point does not already read the commit and
    the tree, 3.B takes them from what that hold reads or carries (the gate's settlement, the queue's record). A new
    call shape would be an amendment of the frozen table and a retake of the git recording; if one cannot be avoided,
    3.B makes it with its decision ([24]) and names it in its report.
  - `TargetCatchUps.ts`'s docblock at its `returnToBuilder` (`stage-2-leftovers.md` item 5): it says what the code does
    since 2.F (`lines/2-F-unowned.md` item 7, checked against the code).
  - The rule and the references: the state's key in `.claude/rules/forge.md`'s stored files and `docs/cli.md`, the
    refusal in `docs/reference/refusals.md`, the two records where `docs/cli.md` lists the log's records.
- Takes: 3A; `lines/2-I-to-3-B.md`; `lines/1-B-to-spine.md` (the run order and `hookPointIsDormant`, which it reads).
- Hands: to stage 4, as `lines/3-B-to-4-<package>.md`, only where what it built differs from 3A section 8: the readers
  that answer empty until 4.A (`hooksAtHookPointOf`) and 4.D (the hooks that passed), the Playbook's filters 4.D lifts
  (`documentAgentCandidatesOf`) and the state 4.F maps.
- Decisions: [6], [10], [11], [12], [24], [25], [26], [35], [36], [37], [38], [43], [47], [50], [53], [163] (C2, C8,
  D5, D17, D23d, D25e), [167], [169], [171], [176], [182]. Not [183], which is 4.E's: 3.B changes no launch message.
- Done when: the handoff's 3.B "Done when": the frozen table of 0.C holds, with no amendment (section 1), and in no case
  more than added records; no ticket reaches the merge queue or a next phase on a path that does not check the state,
  held by the interleavings spec; the searches run again at S2-I find no path the list lacks;
  `Playbook.forecast.spec.ts` still holds the forecast to the Playbook's first step; with empty lists every path runs
  through the entry and the leave in one change and writes no record; a crash between the entry's hold and the leave
  derives `leave-hook-point` again, and the exit happens once; `FrozenTicketStateProblems.json` and
  `FrozenLogProblems.json` are retaken with their reason; the end to end of section 2 passes at S3-B in twenty separate
  runs, with the end to end specs of stages 1 and 2; `bun run verify` is green at S3-B, and `cd apps/forge && bun run
  verify:integration` is green there, run unasked.
- Tests: 3A section 7's: an interleavings spec per hook point and per `entry`, with a list given by the spec, each path
  of 3A sections 5 and 6 refused or passing it by; the crash spec; a choke point spec per refusal with its allowed
  twin; an empty list per hook point and `entry` against today's records; a held ticket at a hook point that does not
  leave until released.

## 5. Owners this cut gives or changes

**Changed from the handoff or the notes, argued:**

- **2.I is a package of stage 3.** The handoff has no 2.I; the close of stage 2 made it (`run-readings.md`). It runs in
  its own group before 3.B, not beside it, since both change the same files (section 2).
- **2.I's effort is high.** The handoff marks none for 2.D. 2.I is the part of 2.D that three review rounds left open;
  it reaches about a hundred files, the document agents' flow and its stored records (comments anchored to versions,
  proposals applied as versions, the approvals' numbering on the old endpoint), each of which must keep working.
- **The shared forge files pass from 2.I to 3.B.** The handoff gives `Playbook.ts`, `Board.ts` and the log's types to
  3.B, and the command files, `docs/cli.md` and `.claude/rules/forge.md` to no package of stage 3. 2.I needs them all in
  group 1, as 2.D and 2.E had them in stage 2; and 3.B adds a refusal, a stored key and two records that
  `docs/cli.md`, `docs/reference/refusals.md` and the rule file's stored files name, and a change that makes a rule
  untrue updates the rule in the same change.
- **`Pipeline.ts` and `PipelineFile.ts`**: none in the handoff. 2.I changes them only where they name a document's type
  (2.D's in stage 2); 3.B does not change them, since it reads only `HookPointName` and the run order.
- **The contract and Gaia**: none, as the handoff says. 2.I's change of `HephaestusRoutes.ts` is a type's import; the
  endpoint keeps its contract.
- **`InstallVersion.ts` and the frozen tables of what is installed**: none in the handoff; 2.I's, only if it changes an
  installed file, so a raise in stage 3 has one owner.
- **`MonitorSnapshotAssembly.ts`**: 2.G's in stage 2; 2.I's in group 1 for the documents, 3.B's in group 2 for the two
  records' actor.

**The hot files in stage 3**, corrected from the handoff's table:

| Hot file | Stage 3 owner |
| --- | --- |
| `Pipeline.ts`, `PipelineFile.ts`, `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` | 2.I, for a document's type only; 3.B none |
| `Playbook.ts`, `Board.ts`, the log's types | 2.I, then 3.B |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | none |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 2.I, then 3.B |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 2.I, only if it changes an installed file |
| The contract's files and `HephaestusRoutes.ts` | none; `HephaestusRoutes.ts` 2.I for a type's import |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | none |
| `pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts` | none |

**The frozen tables and the recordings in stage 3**, each with one owner at a time, taken last in its package:
`FrozenTicketDocumentsProblems.json` and `FrozenTicketDocumentContentProblems.json` (removed with their modules), the
session record's new table, `FrozenJobStartProblems.json` if the start record changes, the store's tables 2.I;
`FrozenTicketStateProblems.json` 3.B; `FrozenLogProblems.json`, `FrozenOneTicketRoute.json` (amended only with added
records, each with its decision), `FrozenRootTrackerGitCalls.json` and the git recording, the shared forge files' owner
of each group; `cli__hephaestus__routes` 2.I; the install tables and recording 2.I, only with a raise. A table that no
change of its package moves is not retaken.

**Files stage 2 changed with no named owner** (`stage-2-leftovers.md` item 13). Each change stays with the package that
made it; the next change of each file in stage 3 goes to:

| File | Stage 3 |
| --- | --- |
| `HatchFormat.ts`, `HatchFormatUtil.ts`, `HatchFormatVersion.ts`, `ControlContext.ts`, `RefusalDocumentUtil.ts` with its spec, `OperationRefusalWordingUtil.boardRefusal.spec.ts` (`lines/2-E-unowned.md` 1, 2, 8, 11; `lines/2-D-unowned.md` 5) | the shared forge files: 2.I, then 3.B |
| `ControlService.ts` with its spec (`lines/2-E-unowned.md` 3) | 2.I where its move reaches it, else none |
| `TicketControls.ts` (`lines/2-E-unowned.md` 3) | 2.I where its move reaches it, then 3.B |
| `LaunchFacts.ts`, `@types/JobLaunchFacts.ts`, `BuildJobCustoms.ts`, `HephaestusWording.ts` (`lines/2-E-unowned.md` 4; `lines/2-D-unowned.md` 7) | 2.I; 6.A for the wording later |
| `cli/Main.ts`, `ControlContract.spec.ts`, `HelpText.flags.spec.ts`, `OptionNamesWithValues.ts`, `ReferenceCopies.spec.ts`, `InstalledFileGeneration.spec.ts` (`lines/2-E-unowned.md` 5) | the command files' owner: 2.I, then 3.B |
| `AppliedPipelineBoard.ts`, `BoardStore.contract.spec.ts`, `AssistantSession.spec.ts` (`lines/2-E-unowned.md` 6) | 2.I |
| `TicketArtifactMoves.ts` (`lines/2-E-unowned.md` 11) | 2.I, then 3.B |
| The specs that planted a ticket file or read the job-start fields (`lines/2-D-unowned.md` 1, 3) | 2.I where its change breaks them, else none |
| `PipelineRecordMappingUtil.ts`, `BoardCommandReadingUtil.ts`, `PagePayloadAssembly.ts` and their specs (`lines/2-D-unowned.md` 4) | 2.I for a document's field only; else the next contract package, 4.F |
| `InstalledArtifactStorages.ts`, `SettingControls.ts`, `TicketEdits.ts`, `AgentChildLaunch.ts`, `BoardStateReader.ts` (`lines/2-D-unowned.md` 7) | 2.I where its move reaches them, else none |
| `DraftEditPayloadSchemas.ts`, `PipelineDraftControls.ts`, `PipelineDraftMoves.ts` (`lines/2-D-unowned.md` 7) | none in stage 3; 4.A, the draft's edit files |
| `PlaybookMoves.ts`, `TrackControls.ts`, `DispatchQueries.ts`, `MonitorSnapshotAssembly.ts` (`lines/2-D-unowned.md` 7) | 2.I where its move reaches them, then 3.B |
| `architecture/ImportDirection.spec.ts` (`lines/2-B-unowned.md` 1) | 2.I, if `src/adapters/artifact-sessions/` needs a place |
| The git boundary's specs and test support, `BuildJobPass.retry.spec.ts` (`lines/2-C-unowned.md` 4, 8) | the git recording's owner: 2.I, then 3.B |
| Gaia's files of `lines/2-G-unowned.md` and `lines/2-H-unowned.md`; `bun.lock` | none in stage 3; the next Gaia package, 4.G; `bun.lock` the package that next raises a workspace's version |

**Left without an owner:** nothing that stage 3 is known to change. A file a package finds that this cut does not
name goes in `lines/<package>-unowned.md` with the owner it proposes; 2.I and 3.B, each alone in its group, own such a
file of `apps/forge` at once.

## 6. Stage 2's leftovers, and what stays for later stages

Each item of [`stage-2-leftovers.md`](stage-2-leftovers.md):

| Item | Owner |
| --- | --- |
| 1. The move 2.D did not build | 2.I |
| 2. The Ticket step's agent | 6.A with 6.B |
| 3. Serving `meta.json` to a run | 5.H |
| 4. The answered questions on the ticket | 5.E, then 5.F |
| 5. Names and docblocks of the old review | `TargetCatchUps.ts` 3.B; `FailedPassUtil.ts`, `ReviewBars.ts` 4.D; `BuildJobPass.ts` 2.I if its change reaches the file, else 4.D; `QUESTIONS_SECTION_HEADING` 9.A |
| 6. Forge's documents that name `CONSTITUTION.md` or the body's sections | 9.B |
| 7. `BoardDocumentVersions.versionsOf` with no caller | 6.D and 6.E |
| 8. Recordings of a delivered file | 9.C |
| 9. Gaia's Artifacts panel and ticket page | 4.A and 6.C (Context lists), 5.B (sign-offs), 6.F (step dialogs), 6.E then 6.F (a ticket's current step), 4.G (After the merge) |
| 10. "Open the ticket's folder" | 9.D |
| 11. The artifact frame's navigation gap | 9.D |
| 12. Readings open for review | as built, unless their review says otherwise |
| 13. Files changed outside a package's list | section 5 |

Also from stage 2's lines: the document agents' job folder, hand-over and V21 (`lines/2-E-unowned.md` item 9) and the
hand-over record with `madeFrom` (item 10) are 2.I's; the figures `docs/figures/ticket-lifecycle/happy-path.png` and
`ways-back.png` (item 9) are 9.B's; `lines/2-C-unowned.md` item 9 is settled by the reading "A root tracker's Airlock
work" (`run-readings.md`, 2.C); its item 7 is 9.B's, as item 6 above.

Stage 1's leftovers keep the owners of `cut-stage-2.md` section 6; none is stage 3's. Other lines that stay for later
stages: `lines/1-H-to-6-F.md` (6.F); `lines/1-J-to-9-A.md` and `lines/1-I-unowned.md` item 4 (9.A); the specification
points of `cut-stage-2.md` section 6 (9.B); `lines/1-H-unowned.md` item 2 (9.D). Decision [175]'s case waits for 6.B,
the gate profiles' re-key (`lines/1-C-unowned.md` item 6) for 6.C, 1.F's exception (`lines/1-F-unowned.md` item 5) for
8.A and 9.A. Decision [183], the gates of the next gate step as each code agent's definition of done, is 4.E's, with
5.G, 6.B and 6.C using its function (handoff section 7, 4.E).
