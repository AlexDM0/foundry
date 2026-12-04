# The cut of stage 5, a draft

The packages of stage 5, approvals and sign-offs, each with its worktree, branch, dependencies, files and checks, for
the workflow that builds it (`workflows/context-pipeline-stages.js`). It is a draft, written on the branch
`claude/forge-context-pipeline-eb2941-cut-5` from the run's branch at `c690853ef` (the cut of stage 4 committed, no
package of stage 4 merged), while stage 4 builds. The final cut, `cut-stage-5.md`, is made from it once stage 4 is
merged.

The packages and their goals are the handoff's section 7, stage 5, with decisions [174] to [183]. The design they build
on is [`5G-approval-of-the-code.md`](5G-approval-of-the-code.md) and [`5H-commits-of-a-ticket.md`](5H-commits-of-a-ticket.md),
both written and reviewed in the design-ahead run, so neither note is written again; with
[`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md) for the record, the write path and `readFilesForRun`,
[`1A-pipeline-record.md`](1A-pipeline-record.md) section 3.2 for the approvals' types,
[`3A-hook-point-state.md`](3A-hook-point-state.md) section 8 for what stage 5 adds at a hook point, and
[`6A-instructions.md`](6A-instructions.md) readings 12 and 16 for 5.D. Section 1 of [`cut-stage-0-1.md`](cut-stage-0-1.md),
"How every package runs", binds this stage and is not repeated. Where this cut and section 2 of
`docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected. Where this cut gives
a file a different owner from a note or the handoff, it says so and argues it (section 5).

**The mark [S4].** A claim marked [S4] is about a file a package of stage 4 owns or may change (`cut-stage-4.md`
section 3). It is true at `c690853ef`; the final cut checks it against the run's branch after stage 4's last merge.
Section 8 lists every such check in one place.

## 1. What changed since the handoff was written

The handoff's stage 5 was written before stages 0 to 4 were built and before the notes of 5.G and 5.H. The cut follows
the code and the notes:

- **The two notes exist and are reviewed.** 5.G and 5.H are "design, then build" in the handoff; their design is done
  (`continuation.md` section 2, `d0578e6bb`), so both packages only build. Each note ends with a table of files "that no
  package of stage 5 names"; section 5 gives each an owner.
- **The two notes disagree in two places, and 5.G's is the later word.** (1) 5.H section 2 keeps `MainMergeRounds.ts`
  "for the bring-up alone"; 5.G section 6, after its review finding 5.G-N0-5, removes `MainMergeRounds.ts` with
  `merging-main`, and the bring-up is a job of its own. Built: 5.G's. (2) 5.H section 8's line to 5.B reads the accept's
  commit "before the hold"; 5.G section 4 step 2 (finding 5.G-N1-8) reads it in the applier, inside the change. Built:
  5.G's. 5.H's sites at `MainMergeRounds.ts` become sites at the bring-up's files.
- **A sign-off entry exists, and today's approvals do not use the record's lists.** `SignOffEntry` is in
  `@types/TicketRecord.ts` (2.B), queued by `TicketArtifactMoves.ts`. `ApprovalStep` in `@types/Pipeline.ts` holds only
  `name` (`SwitchableApprovalStep` adds `enabled`); `mustSignOff`, `alsoSee`, `showMe`,
  `askedAgainAfterMergeThresholdLines` and the `kept-by-forge` entries of 1.A section 3.2 do not exist yet [S4]. The
  approvals of the spec and the plan run on `ticket-document-approve`; the approval of the code on `merge-accept` and
  `merge-update` (`ControlCommand.ts:292`, `:294`, `:308` to `:333`) [S4].
- **The effect reader reaches far.** `EffectReadings.ts` and the `effect-reading` job kind are read by
  `DocumentLaunchText.ts`, `HephaestusForeground.ts`, `CommandRoute.ts`, `HephaestusRoutes.ts` (the old documents
  endpoint), `TicketDocumentsMappingUtil.ts`, `DocumentAgentControls.ts`, `JobLaunchFacts.ts`, `AgentChildLaunch.ts`,
  `ChildEvents.ts`, `DrivePass.ts`, `HatchInbox.ts`, `LaunchProfile.ts`, `TicketDocumentsAssembly.ts`,
  `ControlContext.ts`, `Jobs.ts`, `JobStates.ts`, `BoardState.ts`, `MonitorSnapshotAssembly.ts`, and the frozen tables
  `FrozenLogProblems.json`, `FrozenProgressFileProblems.json` and `FrozenHephaestusLogDetails.json` [S4]. It cannot go
  in one package beside the others; it goes in three steps (section 5).
- **`merging-main` reaches as far.** The state is named in `@types/Job.ts`, `JobStates.ts`, `JobMoveLegality.ts`,
  `TicketForecasts.ts`, `LifecycleWorld.ts`, `BuildJobObservation.ts`, `JobLaunchFacts.ts`, `BuildJobPass.ts`,
  `GateSettlement.ts`, `LaunchFacts.ts`, `MainMergeRounds.ts`, `MergeIntoTree.ts`, `ReviewOutcome.ts`,
  `PipelineFactsAssembly.ts`, `adapters/main-conflict/`, `adapters/main-resolution/`, `FrozenProgressFileProblems.json`,
  and the installed `reference.md` (`cli/adoption/FrozenClaudeInstall.json`) [S4].
- **What is installed changes.** The installed plan agent's brief names `forge document effect`, the installed reference
  names `merging-main`, and `cli/FrozenInstalledSurface.json` lists the agents' `document` verbs (`document effect`,
  `document propose`, `document ready`) [S4]. So 5.D and 5.G change installed files; `INSTALL_VERSION` is 54 at
  `c690853ef` and 4.E raises it to 55 [S4].
- **The contract maps every old command.** `BoardCommandMappingUtil.ts` and `BoardCommandReadingUtil.ts` map
  `merge-accept`, `ticket-document-approve` and the other `ticket-document-*` kinds to forge's control commands [S4].
  Removing a control command before its mapper is gone breaks the typecheck, so the old kinds go in stage 9 (section 5).
- **Few files switch on the job kind exhaustively.** `JobKind` is read through lists (`SESSION_JOB_KINDS` in
  `ChildEvents.ts` and `BoardState.ts`, `JOB_KINDS_LAUNCHED_AT_A_HOOK_POINT` in `Jobs.ts`) and partial records
  (`REPORT_SCHEMA_OF_JOB_KIND` in `AgentChildLaunch.ts`, `SESSION_CARRYING_OUTCOME` in `JobResumption.ts`), so a new
  kind, `bring-up`, touches only the files that give it a behaviour [S4: 4.C adds `agent-hook` and `script-hook`].
- **`meta.json` and a hook.** 4.D's cut already builds "`meta.json` never makes a hook run again" [24], [135] [S4]; 5.B
  checks it holds once 5.A lets a hook's Reads name the file.
- **Decisions 174 to 183 against stage 5.** [174] (a file nothing on the route delivers is dormant, and an approval does
  not ask for it) is 5.A's for the lists and 5.B's for the passing rule. [175] (a reviewer without the code gives the
  work to the builder) binds the bring-up's agent, 5.G, though every reviewer reads the code until 6.B. [176] (a ticket
  reads its lists from its own version) binds 5.B. [180] (a hook done by User halts the ticket, and its sign-off is the
  progress's) is 5.A's in the record and 5.B's in the flow. [181] (64 MiB) binds the edit session's hand-over, 5.D.
  [182] (a held ticket starts no run) binds the bring-up's launch (5.B's Playbook step) and the edit session's (5.D),
  and a sign-off of a held ticket is refused (5.B). [183] binds the bring-up's agent and the agent that resolves a
  conflict at the merge when the code is asked again (5.G, 5.I), through 4.E's function, with no list of their own [S4].
  [177], [178] and [179] have no case here.
- **No line is addressed to stage 5 yet.** No `lines/*-to-5-*.md` exists at `c690853ef`; stage 4's packages may write
  some [S4]. The items of `lines/*-unowned.md` and `stage-*-leftovers.md` that name stage 5 are in section 6.

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged, from the run's branch as it is then; packages
that may run at the same time never own the same file. C5 is the run's branch after stage 4's close and the final cut;
S5-X names the run's branch after package 5.X is merged.

```
5.A ──► 5.B, 5.E
5.D ──► 5.B, 5.J
5.G ──► 5.B
5.H ──► 5.I
5.B ──► 5.C, 5.L
5.C ──► 5.I, 5.N
5.E ──► 5.F, 5.J
5.F ──► 5.K
5.J ──► 5.K, 5.L
5.K ──► 5.M
5.L ──► 5.M, 5.N
5.M ──► 5.O
5.N ──► 5.O
```

| Package | Depends on | Cut from | Checks after its merge, beyond typecheck and lint |
| --- | --- | --- | --- |
| 5.A Approvals in the record | none | C5 | `bun run verify:forge` |
| 5.D The edit session, pins and findings | none | C5 | `bun run verify:forge` |
| 5.G The bring-up, and `merging-main` gone | none | C5 | `bun run verify:forge`; the frozen route spec in twenty separate runs from `apps/forge` |
| 5.H The commits of a ticket: the record, the refs, `meta.json` served | none | C5 | `bun run verify:forge` |
| 5.E Contract and Gaia's server: approvals in the record | 5.A | S5-A or later | `bun run verify` |
| 5.B Sign-offs in the flow, and the approval of the code's commands | 5.A, 5.D, 5.G | the run's branch after all three | `bun run verify:forge`; the end to end spec; the end to end specs of stages 1 to 4; the frozen route spec in twenty separate runs |
| 5.F Gaia: approvals in edit mode | 5.E | S5-E or later | `bun run verify:gaia` |
| 5.J Contract and Gaia's server: the edit session | 5.D, 5.E | after both | `bun run verify` |
| 5.C Halts for you, the accept on a red, the move by hand | 5.B | S5-B or later | `bun run verify:forge`; the end to end spec; the frozen route spec in twenty separate runs |
| 5.K Gaia: a ticket's artifact in the editor | 5.F, 5.J | after both | `bun run verify:gaia` |
| 5.L Contract and Gaia's server: a ticket at an approval | 5.B, 5.J | after both | `bun run verify` |
| 5.I The commits at every run, and the approval of the code at the Airlock | 5.C, 5.H | after both | `bun run verify`; the end to end specs of stages 1 to 5; the frozen route spec in twenty separate runs |
| 5.M Gaia: a ticket at an approval | 5.K, 5.L | after both | `bun run verify:gaia` |
| 5.N Contract and Gaia's server: the approval of the code, halts and moves by hand | 5.C, 5.L | after both | `bun run verify` |
| 5.O Gaia: the approval of the code | 5.M, 5.N | after both | `bun run verify:gaia` |

**What runs at once.** Four packages start at C5 (5.A, 5.D, 5.G, 5.H). 5.E starts as soon as 5.A is in, then 5.F and
5.J, so Gaia's edit mode and the edit session's contract build while 5.B waits for the slowest of 5.A, 5.D and 5.G. Up
to five packages build side by side (5.B with 5.H, 5.F and 5.J; then 5.C with 5.K and 5.L; then 5.I with 5.M, 5.N and
5.O). The longest chains are five packages deep: the slowest of 5.A, 5.D and 5.G, then 5.B, then 5.C or 5.L, then 5.N,
then 5.O; and 5.B, 5.C, 5.I. At the stage's end, after the last merge, `bun run verify` and `cd apps/forge && bun run
verify:integration` run unasked (`continuation.md` section 4), and a red spec is fixed before the stage closes.

**Why each edge, and why no shorter graph:**

- **The domain's shared files force one chain, 5.D, 5.B, 5.C, 5.I.** `Playbook.ts`, `Board.ts`, the log's types, the
  command files with `docs/cli.md` and `.claude/rules/forge.md`, and the install's tables are needed by 5.B, 5.C, 5.D,
  5.I and the approval of the code; two packages that own them cannot run at once. So the work in those files is one
  chain, and everything else is cut off it into packages that run beside it: the record (5.A), the bring-up and its
  job (5.G), the commit record and its refs (5.H), and the six contract and Gaia packages. Each package beside the
  chain hands what it needs in the chain's files as lines.
- **5.A, 5.D, 5.G and 5.H have no dependency.** 5.A changes the record and its draft; 5.D the document agent, its
  session and the chain's files first; 5.G the job kinds, the Hephaestus services of the build and review jobs and the
  log's types; 5.H the ticket's record, a library and a service of its own. Their files are disjoint (section 3), and
  each is tested on its own: 5.A by the record's specs, 5.D by the session's, 5.G on a planted `bring-up` job (as 4.C
  tested a planted hook job), 5.H by its entries, its refs and `readFilesForRun`.
- **5.B after 5.A, 5.D and 5.G, not after 5.H.** 5.B reads the approvals' lists (5.A), takes the chain's files from 5.D,
  and wires the approval of the code onto 5.G's standing, job kind and log kinds. 5.H's lines that need its code
  (`Board.recordCommit`, the log record `recorded-commit-not-kept`, the by-hand entries of `TicketControls.ts`) go to
  5.I, which owns those files after 5.C, so 5.B does not wait for 5.H. 5.H's line for `Playbook.ts` [135] is in 4.D's
  cut already [S4], and 5.B only checks it.
- **5.C after 5.B.** Its move by hand past an approval needs the wait at an approval (5.B), and it owns the chain's
  files next. Folding it into 5.B was weighed: it would remove one link from the chain 5.B, 5.C, 5.I, but 5.N and 5.I
  wait for 5.C's commands either way, and 5.C is small.
- **5.I after 5.C and 5.H.** It writes 5.H's entries at every site, which needs `TicketCommits.ts` (5.H) and
  `Board.recordCommit` (its own, on 5.H's line), and it takes the Airlock's services and the chain's files last. It
  runs beside 5.N, 5.M and 5.O, so it is on a longest chain only if it takes longer than they do.
- **The contract and Gaia in four pairs.** The handoff's single 5.E and 5.F waited for every forge package. Split by
  what each half maps: the record's approvals (5.E, 5.F) after 5.A alone; the edit session (5.J, 5.K) after 5.D and
  5.E; a ticket at an approval (5.L, 5.M) after 5.B; the approval of the code with halts and moves by hand (5.N, 5.O)
  after 5.C. The contract's files pass 5.E, 5.J, 5.L, 5.N and Gaia's shared page files 5.F, 5.K, 5.M, 5.O, each along a
  dependency.
- **Gaia's packages depend only on the contract package they read**, and on the Gaia package before them for the shared
  page files: 5.F on 5.E, 5.K on 5.J and 5.F, 5.M on 5.L and 5.K, 5.O on 5.N and 5.M. None depends on a forge package.
- **5.L and 5.N do not wait for 5.I.** The attention kind of a code asked again and the records the resolution is
  served from are 5.B's and 5.G's; 5.I only makes the Airlock ask. 5.N maps them from planted records.

**Lines between packages.** A package hands a line to the owner of the file it needs. Where that owner runs beside it,
the line goes to the first package that depends on both and owns the file next: lines of 5.A, 5.D and 5.G to each
other go to 5.B; 5.H's to 5.I; 5.E's for files 5.J or 5.L owns go along the contract's chain. A line for a file no
later package of this stage owns goes in `lines/<package>-unowned.md` with the owner it proposes. Each taker's first
commit names the lines files it took. The lines the notes already hold (5.G section 9, 5.H section 8) are taken from
the notes: they need no build of the giver, only of the file's code, and where they do need it the taker depends on the
giver.

**Rules a package may not make untrue.** `.claude/rules/forge.md`, `apps/forge/docs/cli.md` and
`apps/forge/docs/reference/refusals.md` have one owner at a time: 5.D, 5.B, 5.C, 5.I (section 3). A package beside the
chain adds beside: it makes no sentence of the rule file untrue, and writes the sentences of what it adds as lines to
the chain's next owner. 5.G removes `merging-main`, which `docs/cli.md` describes and which no sentence of the rule
file states [S4]; its corrections of `docs/cli.md` and `refusals.md` are lines to 5.B, and the reference documents lag
one merge (a reading, section 7). `.claude/rules/gaia.md` passes along the contract's chain.

**Recordings, one at a time.** The workflow runs every `bun run record` and every scratch-forge recording one at a
time, and each package takes its recordings last, after it brought in the run's branch. The git recording
(`src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`) is 5.H's, then 5.B's, then 5.C's, then 5.I's; the
recorded flow (`RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`) 5.G's, then 5.B's, 5.C's and 5.I's; 5.D and 5.A use
the call shapes the recordings hold, and a new shape is a line to 5.B. The route recording and Gaia's forge recordings
are 5.E's, 5.J's, 5.L's and 5.N's, each only those its additions change; 9.C retakes them all at the run's end.

**The end to end spec.** 5.B owns it, with its integration twin and, in its time, `src/testing/DrivePassHarness.ts`:
`cli/hephaestus/HephaestusDrivePass.approvals.spec.ts` and `HephaestusDrivePass.approvals.integration.spec.ts`. A
ticket waits at an approval for two files, goes on only when both are signed off, and is asked again for the one whose
version changed (handoff, stage 5); 5.B adds 5.G's case, the accept of a branch with a person's commit. It drives the
merged work of 5.A, 5.D and 5.G on recorded Talos stages and recorded git, and must pass at S5-B. 5.C takes the spec and
the harness next and keeps it green; 5.I takes them last, adds 5.H's case (a hook that names `meta.json` is launched
with the entries written before its start), and the spec must pass at S5-I and at the stage's end. With it, at S5-B and
at the stage's end: the frozen table of 0.C (`HephaestusBuildJob.frozenRoute.spec.ts` on `FrozenOneTicketRoute.json`,
twenty separate runs, never `--rerun-each`), amended with 5.G's and 5.H's records as 0.C section 7 row 5 and the notes
say; and the end to end specs of stages 1 to 4 (`HephaestusDrivePass.pipelineRecord.spec.ts`,
`HephaestusDrivePass.ticketArtifacts.spec.ts`, `HephaestusDrivePass.hooks.spec.ts`) [S4]. Their twins run with
`verify:integration` at the stage's end.

## 3. The stage's shared files and their owners in order

Paths from `apps/forge/` unless they start at the root or at `apps/gaia/`. A file passes from one owner to the next only
along a dependency of section 2.

| Files | Owners in order |
| --- | --- |
| `src/domain/tracker-model/@types/Pipeline.ts`, `src/adapters/pipeline/PipelineFile.ts`, `PipelineProblemWording.ts`, `@types/PipelineProblem.ts`, `FrozenPipelineProblems.json`, the version and draft files' ingestion and writers, `constants/PipelineDefaults.ts`, `utils/PipelineDefinitionUtil.ts`, `PipelineChangeUtil.ts`, `PipelineFromDefinitionUtil.ts` | 5.A; then 5.B for the reading rule `if-person-approved` only |
| The draft's edit files: `@types/PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `utils/PipelineDraftEditUtil.ts`, `utils/PipelineDefinitionEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`, `PipelineDraftMoves.ts` | 5.A |
| `Playbook.ts`, `PlaybookMoves.ts`, `@types/PlaybookStep.ts`, `Board.ts`, `TicketArtifactMoves.ts`, `TicketMoves.ts`, `HookPointMoves.ts` | 5.D; then 5.B; then 5.C; then 5.I |
| The command files (`src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`, `cli/constants/JobVerbs.ts`), `docs/cli.md`, `.claude/rules/forge.md`, `docs/reference/refusals.md`, `src/shared/OperationRefusal.ts`, `BoardRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts`, `RefusalDocumentUtil.ts` with their specs | 5.D; then 5.B; then 5.C; then 5.I |
| `cli/constants/InstallVersion.ts`, `cli/FrozenInstalledSurface.json`, `cli/adoption/FrozenClaudeInstall.json`, `cli/adoption/constants/AgentInstall.ts`, the install recording (`InstallChangeWatch`) | 5.D; then 5.B; then 5.C; then 5.I |
| The log's types (`@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/` with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `FrozenHephaestusLogDetails.json`, `src/testing/EveryBoardLogRecord.ts`) | 5.G; then 5.B; then 5.C; then 5.I |
| The job kinds' files (`@types/Job.ts`, `Jobs.ts`, `constants/JobStates.ts`, `JobMoveLegality.ts`, `TicketForecasts.ts`, `WorktreeJobs.ts`, `AgentChildLaunch.ts`, `LaunchProfile.ts`, `ChildEvents.ts`, `Bouncer.ts`), `src/adapters/progress/` with `FrozenProgressFileProblems.json`, `@types/BuildJobObservation.ts` | 5.G; then 5.B |
| `cli/hephaestus/HephaestusWording.ts` with its specs, `HephaestusForeground.ts`, `src/services/hephaestus/@types/DrivePassRequest.ts` | 5.G; then 5.B; then 5.C; then 5.I |
| `BuildJobPass.ts`, `BuildJobHold.ts`, `GateSettlement.ts`, `src/services/lifecycle/ReviewOutcome.ts`, `JobResumption.ts`, `LaunchFacts.ts`, `@types/JobLaunchFacts.ts`, `@types/PipelineFacts.ts`, `src/services/render/PipelineFactsAssembly.ts`, `MergeRun.ts` | 5.G; then 5.I (`JobLaunchFacts.ts` 5.B between them, for the effect reader) |
| `BoardState.ts`, `BoardDocumentAssembly.ts`, `MonitorSnapshotAssembly.ts` | 5.G (the job kind and log kinds only); then 5.B; then 5.L; then 5.N |
| `MergeQueueMarks.ts`, `AirlockClaims.ts`, `MoveOffers.ts`, `src/services/control/AirlockControls.ts`, `TicketControls.ts`, `src/shared/monitor/AttentionEntries.ts`, `src/domain/tracker-model/testing/LifecycleWorld.ts` | 5.B; then 5.C; then 5.I (`LifecycleWorld.ts` 5.G first, for `merging-main`) |
| `CodeApprovals.ts` (new, beside `MergeQueueMarks.ts`) | 5.G (the standing); then 5.B (the moves); then 5.C (the move by hand) |
| The Airlock's services (`Airlocks.ts`, `@types/Airlocks.ts`, `@types/AirlockParts.ts`, `AirlockSlots.ts`, `AirlockAgents.ts`, `AirlockLandings.ts`, `AirlockMergeIn.ts`, `AirlockAllocation.ts`, `MergedTreeGating.ts`, `StaleGreenRegates.ts`), `TargetCatchUps.ts`, `JobLaunch.ts`, `DrivePass.ts` | 5.I (`DrivePass.ts` and `AirlockAllocation.ts` 5.B first: the effect reader's launch, and `BranchCommitOf` for the candidates) |
| The frozen route and its drive (`cli/hephaestus/FrozenOneTicketRoute.json`, amended only with added records, each with its decision, and the records 5.G's note names as gone; `HephaestusBuildJob.frozenRoute.spec.ts`, `cli/testing/BuildJobDrive.ts`, `ReadyTicketFiling.ts`), `src/testing/RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`, `FrozenRootTrackerGitCalls.json` | 5.G; then 5.B; then 5.C; then 5.I |
| `src/testing/DrivePassHarness.ts`, `BoardFixtures.ts`, the end to end spec with its twin | 5.B; then 5.C; then 5.I |
| The ticket's record (`@types/TicketRecord.ts`, `src/adapters/ticket-record/` with `FrozenTicketRecordProblems.json`), `@types/TicketArtifact.ts`, `src/services/artifact-storage/TicketArtifacts.ts`, `src/services/tracker/TrackerPipeline.ts`, `src/services/lifecycle/CustomsRefMovesCheck.ts`, `src/testing/BoundarySpecs.ts` | 5.H; then 5.I |
| The git recording `src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json` | 5.H; then 5.B; then 5.C; then 5.I |
| The document agent's files (`DocumentAgentSessions.ts`, `DocumentAgentWording.ts`, `src/services/control/DocumentAgentControls.ts`, `utils/DocumentAgentJobUtil.ts`, `cli/hephaestus/DocumentLaunchText.ts`, `JobTicketDocuments.ts`, `TicketDocuments.ts`, `TicketDocumentControls.ts`, `TicketDocumentMoveJudges.ts`, `ArtifactControls.ts`, `src/services/tracker/ArtifactSessionStore.ts`, `DocumentTextReads.ts`, `@types/EditedDocument.ts`, `utils/EditedDocumentUtil.ts`, `src/adapters/artifact-sessions/`, `LaunchSettings.ts`) | 5.D; then 5.B for the effect reader's removal |
| The contract's files (`packages/forge-contracts/@types/`, `constants/`, `README.md`), `cli/hephaestus/routes/HephaestusRoutes.ts`, `CommandRoute.ts`, `BoardStateReader.ts`, the route recording `cli__hephaestus__routes`, `docs/reference/hephaestus-api.md`, `bun.lock` for the contracts' version, forge's mappers (`src/adapters/board-document/utils/`, `src/adapters/board-commands/utils/`, `BoardCommandSamples.ts`), `TicketDocumentsAssembly.ts`, `TicketArtifactsAssembly.ts`, `src/services/render/PagePayloadAssembly.ts`, `PipelineFlowGraph.ts` | 5.E; then 5.J; then 5.L; then 5.N |
| Gaia's server (`apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`, `src/adapters/page-api/BoardDocumentMapUtil.ts`, `src/lib/forge-client/HephaestusFetch.ts`, `src/adapters/forge-api/utils/BoardMapUtil.ts`), the page's contract types (`apps/gaia/page/@types/board/`, `page/board/api/`, `src/shared/constants/PageContractVersions.ts`, `src/shared/@types/board/`), `page/board/shell/WaitingOnUser*`, the fleet's attention files (`src/shared/@types/AttentionItem.ts`, `page/@types/FleetDocument.ts`), `.claude/rules/gaia.md`, Gaia's forge recordings, `apps/gaia/docs/contracts.md` | 5.E; then 5.J; then 5.L; then 5.N |
| `apps/gaia/page/styles/board/pipeline.css`, `page/testing/ArtboardScreens.tsx`, `page/board/testing/PipelineFixture.ts`, the design system under `page/lib/` | 5.F; then 5.K; then 5.M; then 5.O |
| `apps/gaia/page/board/views/detail-panel/`, `page/board/views/ticket-artifacts/`, `detail-panel.css`, `artifacts.css` | 5.M; then 5.O |
| `apps/gaia/page/views/attention/AttentionModel.ts`, `page/board/views/kanban/` | 5.O |

## 4. The packages

Effort is opus at medium unless marked. 5.G and 5.H build their reviewed notes and write no note first; every other
package is "build". Each package's "Owns" adds its own files to its rows of section 3; a file outside them that its
change needs goes, as a line, to the owner section 2 names.

### 5.A Approvals in the record

- Worktree `.claude/worktrees/5-A`; branch `claude/forge-context-pipeline-eb2941-5-A`; cut from C5. Depends on
  nothing. Effort medium.
- Owns: its rows of section 3, and the specs of these files.
- Builds: handoff 5.A, on 1.A section 3.2 and its refusals table. An approval's two lists, `mustSignOff` and `alsoSee`,
  and `showMe`, on every approval step, in the definition and the draft [67], [102]; "Approve the code" with its two
  fixed rows, "The code of the ticket" (`the-code`) and "Notes of earlier reviews", which are always there and cannot
  be removed [128], and `askedAgainAfterMergeThresholdLines`, a whole number of at least 1 that starts at Airlock merge's
  re-review threshold [130], [163] (B16), on Approve the code only. A hook done by User, `SignOffHook`, with its own
  "You must sign off" and "Also see" [51], [180], at every hook point but after the ticket [167]: the hook that 4.A
  left out (`cut-stage-4.md` 4.A). The `kept-by-forge` entries of a hook's Context or Reads, `meta.json` at every hook
  point and the notes of the reviews of the code at the hook points after Approve the code and after the merge [131],
  [137], on 5.H's line (5.H section 8). The draft's `save-approval-step` with the lists and the threshold, and the
  edits of a hook done by User beside 4.A's hook edits [S4]. The definition's and the draft's format rise by one. The
  refusals, each at its row: an approval without a file to sign off, Approve the code's fixed row counting
  (`nothing-to-sign-off`) [102]; a file in both lists, refused in a stored file and moved by the dialog [102]; the
  constitution in "You must sign off" [153]; a Delivers entry an approval names (`delivery-still-read`) [96]; a reader
  of something no earlier row delivers, which lets a hook name `meta.json` and the notes where [131] and [137] allow and
  still refuses both in a step's Context and in an approval's lists [23], [67]; a Delivers entry that could deliver
  `meta.json` or a `code-approval-notes-N.md`, `*` included, as a name forge delivers [66], [127], [156]. Kept, not
  refused: a list entry whose only deliverer is off or on the other route [174]. No switch of a second review [128].
- Takes: 5.H's line to 5.A (5.H section 8, "the refusal's exception for `meta.json`"); 4.A's lines to 5.A, if any
  [S4].
- Hands: to 5.B (`lines/5-A-to-5-B.md`): the lists' types and the reader of a version's lists for a ticket, the
  threshold's reader, `SignOffHook`; the sentences of the new edits and refusals for `docs/cli.md`, `refusals.md` and the
  rule file's stored files; the reading rule `if-person-approved`, which 5.B removes once 5.D no longer reads it. To 5.E
  (`lines/5-A-to-5-E.md`): the fields, the edits' shapes and the problems at rows.
- Decisions: [23], [51], [66], [67], [96], [102], [127], [128], [130], [131], [137], [153], [156], [163], [167],
  [174], [180].
- Done when: the handoff's 5.A "Done when": each list selects only from what earlier steps and hooks deliver; the two
  fixed rows of Approve the code are always there and cannot be removed; the record and the draft hold the threshold
  for asking again after the merge, a whole number of at least 1 that starts at Airlock merge's re-review threshold, and
  no other approval has it; nothing holds a switch of a second review; picking a file that is in the other list moves
  it; an approval without a file to sign off is refused; a Delivers entry that an approval names cannot be removed; a
  hook's Context or Reads may name `meta.json`, and the notes where the hook is after Approve the code or after the
  merge, and both stay refused in a step's Context and an approval's lists; a Delivers entry that could deliver
  `meta.json` or a `code-approval-notes-N.md` is refused. Also: a hook done by User at each hook point it is offered at,
  with its lists; [174] has a spec for an approval's list; `FrozenPipelineProblems.json` and the draft's and version's
  frozen tables are retaken with their reason; `bun run verify:forge` is green.
- Tests: each refusal with its allowed twin; each draft edit of an approval and of a hook done by User; the threshold's
  start value and its bounds.

### 5.D The edit session, pins and findings

- Worktree `.claude/worktrees/5-D`; branch `claude/forge-context-pipeline-eb2941-5-D`; cut from C5. Depends on
  nothing. Effort **high** (the chain's files first, an agent's session for any markdown artifact, and removals that
  cross other packages' files).
- Owns: its rows of section 3; the prompts `DocumentAgentPrompt.md`, `DocumentConflictNotice.md`,
  `BuiltInBriefSpecAgent.md`, `BuiltInBriefPlanAgent.md` and a new text for the Ticket step's agent beside them
  (6A reading 12; ASD-STE100).
- Builds: handoff 5.D. The document agent becomes the edit session of any markdown artifact of a ticket, addressed by
  the ticket and the file name, and holds a slot only while a turn runs [40], [88]; a question about a spec, a ticket
  or a plan ends in a new version of that artifact, at its step, by its own agent [152]; the Ticket step's agent runs
  as the Spec agent of the other route, with its built-in text (6A reading 12). The Spec, Ticket and Plan agents are
  bound in turns only until their first delivery, then "Compact" shortens the conversation and "Clear" starts the agent
  again with the artifact at its current version [170]. A person's edit of an artifact a hook produced pins it, and the
  hook's later hand-over does not overwrite it; when that hook's inputs change the person is asked again [95]. Findings
  resume only the agent that made the work, and no command sends findings from the approval of the code [128]. The
  edit session and the command that edits an artifact (`TicketDocuments.ts`, `TicketDocumentControls.ts`) refuse an
  artifact past its step [127], [149]; the handoff's line from 5.D to 5.B for these two files is 5.D's own work, since
  5.D owns them first. A ticket's text edited while it waits at a hook point is a return that enters the hook point
  again (`stage-3-leftovers.md` item 10). The edit session's hand-over keeps the 64 MiB bound [181], and a held ticket
  starts no session turn [182]. The new control commands of the session sit beside the `ticket-document-*` kinds, which
  stay mapped for the contract until 9.A (section 5). Nothing asks for an effect reading any more [169]: the verb
  `document effect`, the command `ticket-document-agent-effect-read` and the plan agent's brief line go, and
  `ticket-document-effect-read` is refused with a sentence that effect readings are gone; `EffectReadings.ts`, its job
  kind and its launch go in 5.B, and its type with the old endpoint in 5.J and 5.L (section 5). The reading rule
  `if-person-approved` and a plan "out of date" are no longer read [163] (`Playbook.ts`, `EditedDocument.ts`); 5.B
  removes the rule from the record. The installed briefs change: `INSTALL_VERSION` rises once, with both frozen tables
  and the install recording retaken with their reason.
- Takes: `lines/2-I-unowned.md` items 3 and 5 for `ArtifactControls.ts` and the session's files; `stage-3-leftovers.md`
  item 10; 4.D's and 4.H's lines to 5.D, if any [S4].
- Hands: to 5.B (`lines/5-D-to-5-B.md`): the removal of `EffectReadings.ts`, `EffectReadingPrompt.md`, the
  `effect-reading` job kind and its branches, its launch in `DrivePass.ts`, `AgentChildLaunch.ts`, `ChildEvents.ts`,
  `LaunchProfile.ts`, `HatchInbox.ts`, `JobLaunchFacts.ts` and `HephaestusForeground.ts`, and the `effect-reader` role
  with `EFFECT_READER_MODEL`, `EFFECT_READER_EFFORT` and `EFFECT_READER_SETTINGS` (6A reading 16); any line for a file
  5.G owns (the composition root's wiring of the session, `Bouncer.ts`). To 5.J (`lines/5-D-to-5-J.md`): the session's
  commands and their payloads, the artifact addressed by file name, and the effect reading's fields that the old
  endpoint still serves.
- Decisions: [14], [27], [40], [88], [95] as changed by [128], [127], [140], [149], [152], [163], [169], [170], [181],
  [182].
- Done when: the handoff's 5.D "Done when": the session opens for any markdown artifact of a ticket and holds a slot
  only while a turn runs; a person's edit of an artifact a hook produced pins it, and the hook does not overwrite it;
  when that hook's inputs change the person is asked again; findings resume only the agent that made the work, and no
  command sends findings from the approval of the code; a question about a spec, a ticket or a plan ends in a new
  version of that artifact, at its step, by its own agent; the Spec, Ticket and Plan agents have no turn bound after
  their first delivery, and "Compact" and "Clear" do what [170] says; the edit session refuses an artifact past its
  step, and so does the command that edits an artifact; nothing asks for an effect reading, and the reading rule
  `if-person-approved` and a plan "out of date" are not read. Also: `INSTALL_VERSION` raised once with both frozen tables
  and the install recording retaken; `bun run verify:forge` is green. The service of the effect reader is gone at S5-B
  (5.B's "Done when").
- Tests: a session on a hook's markdown artifact and on `ticket.md`; a pin kept over a hook's next hand-over; "Compact"
  and "Clear"; a turn bound before and none after the first delivery; an edit of an artifact past its step, refused by
  both paths; findings that resume the builder, the reviewer and a document agent, each the one that made the work.

### 5.G The bring-up, and `merging-main` gone

- Worktree `.claude/worktrees/5-G`; branch `claude/forge-context-pipeline-eb2941-5-G`; cut from C5. Depends on
  nothing. Effort **high** (handoff: a job kind, a state removed from every path, and the frozen route).
- Owns: its rows of section 3; new `CodeApprovals.ts` (the standing, 5.G section 2) and
  `src/services/lifecycle/CodeApprovalReadings.ts` (section 2), with their default specs; the prompt
  `BringUpToDateMessage.md` (new; ASD-STE100); the removal of `MainMergeRounds.ts` with its specs,
  `src/adapters/main-conflict/`, `src/adapters/main-resolution/` (their frozen specs and problems),
  `src/adapters/@types/UnreadableFileProblem.ts`'s entries for them, `MainMergeConflictMessage.md` and
  `HumanCodeReviewReReviewMessage.md`; `MergeIntoTree.ts`; `BuildJobPass.*.spec.ts` (the `mergingMain` spec goes).
- Builds: the half of 5.G's note that needs no wiring of the flow. Nothing merges unasked [129]: a passing review
  (`ReviewOutcome.ts`, the `merge-queued` case) and a gated build without a review (`GateSettlement.ts`,
  `buildMergesMainFirst` removed) end their job and queue the ticket, and where the approval of the code applies they
  queue it whatever its green [159] (5.G section 4, "The queue"). With no way into it, the state `merging-main` goes from
  every file of section 1, with `MainMergeRounds.ts` and the conflict re-review before User's review (D25c), the
  placement `before-human-code-review` of the launch facts, and the stored files of the main merge (5.G section 6). The
  job kind `bring-up`, a worktree job holding the ticket's worktree and no Airlock slot, one at a time per ticket,
  observed and driven by `BuildJobPass.ts`; its agent the one [53] gives returned work to, through
  `JobResumption.lastWorkerOf`, which also counts a `bring-up` job and, by its session owner, a `merge-agent` whose slot
  was released keeping the branch [53], [175]; its launch through `AgentChildLaunch.ts` with `BringUpToDateMessage.md`,
  whose first and resuming message name the gates of the next gate step through 4.E's function [183] [S4]; its rounds:
  `resolved` checked (the head descends from the asked tip, a clean worktree, a sound resolution), then the review's
  gates where the Review phase is on and the build's where it is off; a red back to the same session at most
  `RED_HANDOFF_RESUMES_BEFORE_PARKING`, past which, or on `cannot-resolve`, the job ends `bring-up-abandoned`; green or
  no gates, `brought-up-to-date`; an agent that could not run ends `failed` with its cause [161], [162] (5.G section
  6). The abandon's reset with `MergeRun.restoreBranchTip`, never over uncommitted paths nobody confirmed dropping
  (reading 1 of the note); `MergeRun`'s count of the lines after the merge commit (reading 4). The standing of a ticket
  at Approve the code as a pure function of the values handed in (5.G section 2), with its spec over every stage. The
  log's new kinds `code-review-started`, `code-bring-up-asked`, `code-bring-up-abandoned` and `code-asked-again`, the job
  kind and its two outcomes, each in the log's types with `FrozenLogProblems.json` retaken; `merge-acceptance-set` and
  `merge-updated` stay until 5.B removes their writers. The frozen route amended with 5.G's records for the variants
  with merge approval (the merge of the main line before User's merge gone), named `5.G` with [128], [129], [161],
  [163], [168]. Tested on planted `bring-up` jobs: no command or Playbook step launches one before 5.B.
- Takes: 4.E's and 4.H's lines to 5.G, if any [S4] (the gates of the bring-up, `JobResumption.ts`, `TargetCatchUps.ts`).
- Hands: to 5.B (`lines/5-G-to-5-B.md`): every line of 5.G section 9 addressed to 5.B; the commands' and the Playbook
  steps' needs of the bring-up (`code-bring-up`, `launch-bring-up`, `start-code-review`); the installed reference's and
  `docs/cli.md`'s sentences on `merging-main`, `merge update` and the job's states; `refusals.md`'s rows; the git call
  shapes the default specs lack. To 5.I (`lines/5-G-to-5-I.md`): section 7 of the note (asked again in the Airlock,
  `releaseSlotKeepingTheBranch`, the landing of the judged tree), section 8 (the sweep), the abandon's recovery by a
  later pass in `DrivePass.ts`, and the integration spec of `CodeApprovalReadings.ts` with its recording. To 6.C
  (`lines/5-G-unowned.md`): the switches and the count a bring-up reads once they exist (note section 9).
- Decisions: [24], [53], [68], [121], [128], [129], [130], [158], [159], [160], [161], [162], [163], [168], [175],
  [183].
- Done when: a passing review, or a gated build without a review, never merges the main line unasked, and a ticket the
  approval applies to is queued whatever its green; no file names `merging-main`; a planted `bring-up` job resumes the
  last worker's session, makes the merge, runs the gates of the Review phase or of the Build phase, and ends
  `brought-up-to-date`, `bring-up-abandoned` (a red past its count, `cannot-resolve`) or `failed`; an abandoned
  bring-up's worktree is reset to its start, and not reset over uncommitted paths; the standing answers each stage of
  the note's section 2 from its inputs; the frozen route holds, amended, in twenty separate runs; the progress, log and
  Hephaestus log frozen tables are retaken with their reason; `bun run verify:forge` is green.
- Tests: the note's tests that need no command: a passing review that merges nothing; a reviewed ticket whose gate run
  read a changed pipeline, queued all the same; a bring-up merged clean, with a conflict resolved, with a red past its
  count, with `cannot-resolve`, and with an agent that could not run; the abandon's reset and its refusal over
  uncommitted paths; `lastWorkerOf` with an Airlock agent run as a fresh session; the standing over every stage.

### 5.H The commits of a ticket: the record, the refs, `meta.json` served

- Worktree `.claude/worktrees/5-H`; branch `claude/forge-context-pipeline-eb2941-5-H`; cut from C5. Depends on
  nothing. Effort **high** (refs in the person's repository that must never be pushed, a recording, Customs).
- Owns: its rows of section 3; new `TicketCommits.ts` (the moves, beside `TicketDocuments.ts`, with its spec built on
  `BoardRecords` as `TicketArtifactMoves.ts`'s is), `src/lib/git/KeptCommitRefs.ts` with
  `KeptCommitRefs.integration.spec.ts`, `src/services/artifact-storage/TicketCommitRefs.ts` with its spec.
- Builds: the half of 5.H's note that needs no site of a run: the entry `commit-recorded` in the record's union, its
  ingestion, its writer's key order and its refusals with the new code `not-a-commit`, frozen beside 2.B's cases, the
  format staying 1 (note section 3); `TicketCommits.recordCommit` with its dedupe (section 4.1), not yet called by the
  Board; the refs `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`, made after the hold for every commit entry
  and code sign-off a write appended, dropped after the hold for removed and refiled tickets, and the sweep that keeps a
  recorded commit with no ref (section 5); a keep that fails leaves the flow going and returns its problem, which 5.I
  logs; the Customs exemption of `refs/<program>/kept/` (section 5.4); `keptByForge` in `FilesForRunRequest` and
  `meta.json` answered by `readFilesForRun` with the record's bytes at the call, `version: null`, never through
  `namedFiles` (section 6). The integration spec listed in `BOUNDARY_SPECS` and recorded with `bun run record
  src/lib/git/GitProcess.ts`.
- Takes: `stage-2-leftovers.md` item 3 (serving `meta.json`); 4.B's and 4.C's lines to 5.H, if any [S4].
- Hands: to 5.I (`lines/5-H-to-5-I.md`): every line of 5.H section 8 that needs a site, read with section 1's two
  corrections: `Board.recordCommit`; the log record `recorded-commit-not-kept`; the sites of the builder, the reviewers,
  their rounds, returned work in a new job and a replaced job (`GateSettlement.ts`, `ReviewOutcome.ts`,
  `BuildJobHold.ts`, `JobResumption.ts`, `JobLaunch.ts`, `DrivePass.ts`); the sites of 5.G's files (the bring-up's
  files in place of `MainMergeRounds.ts`, `TargetCatchUps.ts`, `AirlockMergeIn.ts`, `AirlockAgents.ts`,
  `AirlockLandings.ts`, `MergedTreeGating.ts`, `Airlocks.ts`); the person's start and end at Approve the code and at a
  hook done by User; the `by-hand` entries of `TicketControls.ts` and their refusal; the sweep's call at Hephaestus's
  start; the callers that fill `keptByForge` from a run's Context or Reads; `ticket show`'s last recorded commit; the
  frozen route's `update-ref --stdin` and `rev-parse` records; the end to end case. To 5.L (`lines/5-H-to-5-L.md`):
  `meta.json` "Kept by forge" in a ticket's artifacts, and the board document's `commit` removed. To 5.E: the menu entry
  `meta.json` (on the note's line, taken by 5.E). To 9.A (`lines/5-H-unowned.md`): the state's key `commit` (section
  5).
- Decisions: [34], [75], [127], [131], [133], [135], [137], [140], [166].
- Done when: of the handoff's 5.H "Done when", what needs no site: the call that serves a hook its files answers
  `meta.json` as it stands at the call, with every entry written before it, and no earlier state of it is kept; after
  the branch is removed each recorded commit still resolves, no recorded commit is pushed, and removing the ticket's
  record drops them; no step but forge writes the meta file. Also: the integration spec shows a kept commit resolving
  after `git branch -D` and `git gc --prune=now`, absent from `git push --dry-run --all`, and gone after the drop; the
  recording and `FrozenTicketRecordProblems.json` are retaken with their reason; `bun run verify:forge` is green. The
  entries of every run are 5.I's "Done when".
- Tests: the entry's refusals; the dedupe of a replayed hold; refs kept, swept after a failed keep, dropped by `clear`
  and at a number's next filing; two trackers of one repository with the same ticket number; a job of another ticket
  not refused by Customs when a kept ref appears in its turn; `readFilesForRun` with `meta.json`, and a `*` that leaves
  it out.

### 5.E Contract and Gaia's server: approvals in the record

- Worktree `.claude/worktrees/5-E`; branch `claude/forge-context-pipeline-eb2941-5-E`; cut after 5.A is merged.
  Effort medium. The record's part of handoff 5.E.
- Owns: its rows of section 3; forge's `PipelineRecordMappingUtil.ts`, `BoardCommandReadingUtil.ts` and
  `BoardCommandMappingUtil.ts` for the draft's edits; Gaia's ingestion, fetch and page client of the pipeline record.
- Builds: an approval's two lists and `showMe` in the definition and the draft; Approve the code's fixed rows and its
  threshold for asking again after the merge [130]; a hook done by User with its lists [51], [180]; `meta.json` and the
  notes of the reviews of the code, with the source "Kept by forge", among what a hook's Context or Reads may add [131],
  [137], [138], on 5.H's line; the draft's edits of an approval and of a hook done by User relayed as the pipeline
  record's commands, with a refused edit's row and field; each with its mapper, its registry entry and its recording;
  the next minor version of forge's system version and Gaia's, with `SUPPORTED_FORGE_VERSION` and the contracts' version
  in `bun.lock`, as `packages/forge-contracts/README.md` asks.
- Takes: `lines/5-A-to-5-E.md`; 5.H section 8's line to 5.E for the menu; `lines/1-F-unowned.md` and
  `lines/1-G-unowned.md` (a route's registry entry and recording); 4.I's lines to 5.E, if any [S4].
- Hands: to 5.F (`lines/5-E-to-5-F.md`): the page types of an approval, a hook done by User, the menus' entries, and a
  refusal's row.
- Decisions: [51], [67], [102], [128], [130], [131], [137], [138], [153], [156], [163], [174], [180].
- Done when: each addition has its mapper, its registry entry and its recording; `ForgeCompatibilityRegistry.spec.ts`
  passes; `bun run verify` is green with no supported-forge warning.
- Tests: each mapper both ways; each edit relayed with its answer and its refusal.

### 5.B Sign-offs in the flow, and the approval of the code's commands

- Worktree `.claude/worktrees/5-B`; branch `claude/forge-context-pipeline-eb2941-5-B`; cut after 5.A, 5.D and 5.G are
  merged. Effort **high** (handoff).
- Owns: its rows of section 3; `TicketDocuments.ts`, `TicketDocumentControls.ts` and `DocumentAgentControls.ts` for the
  effect reader's removal only; `cli/merges/MergeCommand.ts`, `MergesCommand.ts`; `architecture/GitRunsAtAToplevel.spec.ts`;
  `src/adapters/progress/@types/StoredProgressFile.ts` and its ingestion; `@types/Task.ts`, `utils/TaskRecordUtil.ts`;
  `src/adapters/MergeUpdateProblemWording.ts` and `src/shared/@types/MergeUpdateProblem.ts`, removed; `EffectReadings.ts`,
  `EffectReadingPrompt.md`, removed; `HatchInbox.ts`, `ControlContext.ts` where the effect reader's removal reaches them.
- Builds: handoff 5.B. A ticket at an approval waits for each file of "You must sign off" of its version [176], and
  for nothing that no row on its route delivers [174]; a sign-off is recorded per file and approval with the version and
  `USER`, in `meta.json` and the log (`sign-off`) [5] as changed by [68] and [80]; the flow passes when every file has a
  sign-off at its current version, and a file whose version changed is asked again [24]; ticket review, the spec's and
  the plan's approvals run on it [33], [49]; a hook done by User halts the ticket at its hook point until its files, or
  the code, are signed off, and that sign-off is the progress's [51], [180]; a waiting ticket holds no slot and is an
  attention entry; only a person readies a ticket and no agent relays it [80]; no board artifact asks for a sign-off
  [153]; a sign-off of a held ticket is refused [182]; the command that edits an artifact addresses it by its ticket
  and its file name, the ticket's own document included [140], [151], as 5.D left it. The approval of the code on 5.G's
  lines (5.G section 9, "Lines 5.G hands. To 5.B"): `code-approve` with its notes and confirms, `code-bring-up`,
  `code-review-as-it-is`, `code-bring-up-abandon`, their refusals and words, the verbs `code approve`, `code bring-up`,
  `code review-as-it-is` and `code bring-up-abandon`; the sign-off of the code and the notes file in one change, entering
  `after-approve-the-code` [36], [128], [138], [168]; the offers; the candidates and their order [22], [160]; the
  Playbook steps `start-code-review` and `launch-bring-up`, the bring-up's launch respecting a held ticket [182]; the
  attention entries of the note's section 2; `Board.ts`'s delegation to `CodeApprovals.ts`; `mergeAccepted`,
  `setTicketMergeAccepted`, `merge-acceptance-set`, `merge-updated`, `updateBranch` and the verbs `merge accept` and
  `merge update` removed, with the board store's format raised; the control kinds `merge-accept` and `merge-update` kept
  for the contract's mapper until 9.A, each refused with a sentence that names its replacement (a reading, section 7).
  The accept is refused neither for a stale green nor for a predicted conflict, and is offered in both cases [159],
  [163]. The effect reader's service, job kind, launch, prompt and role go (5.D's line); the reading rule
  `if-person-approved` leaves the record (5.A's line). `INSTALL_VERSION` and the tables are retaken where the verbs and
  the installed reference moved them. The end to end spec and its twin.
- Takes: `lines/5-A-to-5-B.md`, `lines/5-D-to-5-B.md`, `lines/5-G-to-5-B.md`; 5.G section 9's lines to 5.B; 4.D's,
  4.H's and 4.I's lines to 5.B, if any [S4].
- Hands: to 5.C (`lines/5-B-to-5-C.md`): where the move by hand past an approval enters the wait, and the candidacy's
  place for 5.C's move (5.G section 9, "To 5.C"). To 5.L (`lines/5-B-to-5-L.md`): a ticket at an approval with each
  file's version, sign-off, what changed and how long it waited; the commands' kinds and payloads; the attention kinds;
  the standing with N, the review's start, how far behind, an abandoned bring-up's reason, a stall's ending; the old
  kinds the contract still maps.
- Decisions: [5] as changed by [68] and [80], [12], [22] and [51] as changed by [128] to [130], [24], [25], [33], [36],
  [49], [68], [80], [127], [128], [135], [138], [140], [149], [150], [151], [153], [159], [160], [163], [168], [169],
  [174], [176], [180], [182].
- Done when: the handoff's 5.B "Done when": the flow passes an approval when every file of "You must sign off" has a
  sign-off at its current version, and not before; a file whose version changed is asked again; only a person readies
  a ticket and no agent relays it; the order of accepting is the order of merging; the accept of the code is refused
  neither for a stale green nor for a predicted conflict, and is offered in both cases; the command that edits an
  artifact addresses it by its ticket and its file name, the ticket's own document included, and refuses one past its
  step; a hook that names `meta.json` never runs again because the file grew [S4: 4.D builds the rule]; a waiver is kept
  in `meta.json`; no board artifact asks for a sign-off; a waiting ticket holds no slot and is an attention entry; the
  stage's end to end spec passes on the merged work of 5.A, 5.D and 5.G, with 5.G's case. Also: the notes stored with
  the right N from the command's text as written; the frozen route holds, amended, in twenty separate runs; the end to
  end specs of stages 1 to 4 pass; the frozen tables of the log, the progress and the install are retaken with their
  reason; no file names the effect reader's service; `bun run verify:forge` is green.
- Tests: 5.G's tests that need a command (the review count over three reviews, one asked again; an empty review's
  empty file from the CLI; the accept of a stale green and of a predicted conflict; each confirm; a hook after Approve
  the code that runs again only where what it reads changed; a hook done by User that signs off the code, counting for
  neither N nor the order; a ticket returned from a hook after Approve the code; "Bring up to date first", "Review it as
  it is", "Run again" and "Review it as it was before" at a stall; no approval and no bring-up for a ticket that lands
  on its track); a sign-off at each approval; a file changed after its sign-off; a held ticket's sign-off refused.

### 5.F Gaia: approvals in edit mode

- Worktree `.claude/worktrees/5-F`; branch `claude/forge-context-pipeline-eb2941-5-F`; cut after 5.E is merged.
  Effort medium. The edit mode's part of handoff 5.F.
- Owns: its row of section 3; the approval dialogs under `apps/gaia/page/board/views/pipeline/dialogs/`; the list
  control's menu in a hook's dialog (4.G's in stage 4 [S4]); `views/pipeline/edit/`, `view/`, `parts/` and `panels/`
  where an approval's row and the Artifacts panel need them.
- Builds: PD10, PD11, PD21, PD22 with the field "Asked again after the merge" [130] and no switch of a second review
  [128], PD25 (a hook done by you, with its lists). A step's and an approval's "Add context" and "Choose an artifact"
  menus offer neither `meta.json` nor the notes; a hook's end with `meta.json`, "Kept by forge", and those of a hook
  after Approve the code or after the merge also with the notes [137] (spec: "The list control"). The Artifacts panel's
  "Signed off at" read from the approvals' lists (`stage-2-leftovers.md` item 9). Each screen painted in both themes.
- Takes: `lines/5-E-to-5-F.md`; 4.G's and 4.J's lines to 5.F, if any [S4].
- Hands: to 5.K (`lines/5-F-to-5-K.md`): the fixture's approvals and lists, and the parts the ticket's screens reuse.
- Decisions: [70], [102], [117], [128], [130], [137], [153], [163], [180].
- Done when: each control of spec: "Approvals" does what its table says; picking a file that is in the other list moves
  it; the menus as above; PD10, PD11, PD21, PD22 and PD25 are painted in both themes; each control has its `.dom.tsx`
  spec; `bun run verify:gaia` is green.
- Tests: each dialog's controls and refusals; the menus of a step, an approval and a hook at each hook point.

### 5.J Contract and Gaia's server: the edit session

- Worktree `.claude/worktrees/5-J`; branch `claude/forge-context-pipeline-eb2941-5-J`; cut after 5.D and 5.E are
  merged. Effort medium.
- Owns: its rows of section 3; `TicketDocumentsAssembly.ts`, `TicketDocumentsMappingUtil.ts` (removed with the
  endpoint).
- Builds: the command kinds that drive the edit session for any markdown artifact of a ticket, with "Compact" and
  "Clear" for the Spec, Ticket and Plan agents [170], in place of the `ticket-document-*` kinds, and no kind that asks
  for an effect reading [169]; the edit of an artifact by its ticket and its file name [140], [151]; the session's state
  and an artifact read only past its step [127], [149] in the ticket's artifacts. The endpoint
  `tickets/{ticketId}/documents` goes, or serves nothing the artifacts endpoint lacks: built as gone, with the editor
  fed by the artifacts endpoint (a reading, section 7); with it an approval's `constitutionCommit` of
  `lines/2-I-unowned.md` item 13 goes, since the version's maker is what the record holds (`stage-3-leftovers.md` item
  1). Each with its mapper, registry entry and recording; the versions raised again.
- Takes: `lines/5-D-to-5-J.md`; `lines/2-I-unowned.md` items 8 and 13; `stage-3-leftovers.md` item 1.
- Hands: to 5.K (`lines/5-J-to-5-K.md`): the page types of the session and its commands. To 5.L
  (`lines/5-J-to-5-L.md`): the effect reading's type, whose last contract reader this package removes, for 5.L to
  delete with `ControlContext.ts`'s field once 5.B's removal is in (section 5).
- Decisions: [127], [140], [149], [151], [169], [170].
- Done when: each addition has its mapper, its registry entry and its recording; the endpoint
  `tickets/{ticketId}/documents` is gone; `bun run verify` is green with no supported-forge warning.
- Tests: each command relayed with its answer and its refusal; an artifact past its step served read only.

### 5.C Halts for you, the accept on a red, the move by hand

- Worktree `.claude/worktrees/5-C`; branch `claude/forge-context-pipeline-eb2941-5-C`; cut after 5.B is merged. Effort
  medium.
- Owns: its rows of section 3; `src/services/control/TicketByHandControls.ts`; a new control file for the accept on a
  red.
- Builds: handoff 5.C. A hook that halts for you shows its output and waits; an accept on a red needs a reason and is
  logged with who accepted which red; a change of the work first runs the hook again on the new version [12], [29],
  [32]. A move by hand past an approval, Approve the code included, is logged with who and why and enters the hook point
  after it, as 3.A has every move past a step do; every move by hand, past a hook (4.D's [S4]) or an approval, shows on
  the ticket. The move by hand past Approve the code stands in for the sign-off in the candidacy and the order, and is
  taken at the branch's commit when the Airlock claims it (5.G section 4, reading 13); the standing's `moved-by-hand`.
  5.H's `person` start where a hook done by User halts the ticket, and its `person` end where a move by hand leaves an
  approval or such a hook without a sign-off of the code, are 5.I's, since `recordCommit` is (section 5).
- Takes: `lines/5-B-to-5-C.md`; 5.G section 9's line to 5.C.
- Hands: to 5.I (`lines/5-C-to-5-I.md`): the moves where 5.H's person entries go. To 5.N (`lines/5-C-to-5-N.md`): the
  accept on a red's kind and payload, the attention kind of a hook that halts for you, the moves by hand on the ticket.
- Decisions: [12], [29], [32], [36], [130], [163].
- Done when: the handoff's 5.C "Done when": a hook that halts shows its output and waits; an accept on a red needs a
  reason and is logged with who accepted which red; a change of the work first runs the hook again on the new version; a
  move by hand past an approval or a hook is logged with who and why and shows on the ticket. Also: a ticket moved by
  hand past Approve the code is a candidate in the order of its move and is never asked again; the end to end spec and
  the frozen route hold; `bun run verify:forge` is green.
- Tests: each move by hand with its log; the accept on a red with and without a reason; a halt's output; the moved
  ticket's place in the order.

### 5.K Gaia: a ticket's artifact in the editor

- Worktree `.claude/worktrees/5-K`; branch `claude/forge-context-pipeline-eb2941-5-K`; cut after 5.F and 5.J are
  merged. Effort medium.
- Owns: its row of section 3; `apps/gaia/page/board/views/documents/` (the editor's use for a ticket's artifact),
  `documents.css`, `markdown-editor.css`; `EffectPane.tsx`, `EffectPane.dom.tsx` and `EffectTreeModel.ts`, removed.
- Builds: ED3 and ED7; the editor opens any markdown artifact of a ticket, shows what changed since the version signed
  off with its toggle, opens an artifact past its step read only [127], [149], drives the edit session with "Compact"
  and "Clear" for the Spec, Ticket and Plan agents [170], and shows no effect pane [169]. Painted in both themes.
- Takes: `lines/5-F-to-5-K.md`, `lines/5-J-to-5-K.md`.
- Hands: to 5.M (`lines/5-K-to-5-M.md`): the editor's entry from a ticket's approval and the fixture's artifacts.
- Decisions: [88], [95], [127], [149], [169], [170].
- Done when: the editor's part of the handoff's 5.F "Done when": the editor shows what changed since the version signed
  off, opens an artifact past its step read only, and shows no effect pane; ED3 and ED7 are painted in both themes; each
  control has its `.dom.tsx` spec; `bun run verify:gaia` is green.
- Tests: each control's command and refusal; the changes toggle; a read-only artifact.

### 5.L Contract and Gaia's server: a ticket at an approval

- Worktree `.claude/worktrees/5-L`; branch `claude/forge-context-pipeline-eb2941-5-L`; cut after 5.B and 5.J are
  merged. Effort medium.
- Owns: its rows of section 3; `src/shared/@types/EffectReading.ts`, removed, with `ControlContext.ts`'s field.
- Builds: a ticket at an approval: each file with its version, its sign-off, what changed since the version signed off,
  and how long the ticket has waited; the attention kind of a ticket at an approval, in `BoardAttentionKind` and
  `MonitorAttentionKind`, with the next versions of `board` and `monitor`; the command kinds that sign off a file and
  sign off all, and send findings; a granted waiver from `meta.json` [150]; `meta.json` and the notes of the reviews of
  the code beside the ticket's own document in a ticket's artifacts, "Kept by forge" [131], [137], [138]; a ticket's
  answered questions with the question and the job kind that asked (`stage-2-leftovers.md` item 4); the board
  document's and the contract's `commit` gone (5.H reading 2). Each with its mapper, registry entry and recording; Gaia's
  inbox names the new wait; the versions raised again.
- Takes: `lines/5-B-to-5-L.md`, `lines/5-H-to-5-L.md`, `lines/5-J-to-5-L.md`; `lines/2-F-unowned.md` item 5.
- Hands: to 5.M (`lines/5-L-to-5-M.md`): the page types of a ticket at an approval and its commands. To 5.N: nothing
  but the files it passes on.
- Decisions: [33], [80], [102], [117], [131], [137], [138], [150], [152].
- Done when: each addition has its mapper, its registry entry and its recording; Gaia's inbox names the new wait; no
  file names the effect reading; `bun run verify` is green with no supported-forge warning.
- Tests: each mapper; the attention kind in the board's and the monitor's documents; each command relayed with its
  refusal.

### 5.I The commits at every run, and the approval of the code at the Airlock

- Worktree `.claude/worktrees/5-I`; branch `claude/forge-context-pipeline-eb2941-5-I`; cut after 5.C and 5.H are
  merged. Effort **high** (entries at every site in the order the note gives, a crash between an entry and its ref, the
  slot released keeping the branch).
- Owns: its rows of section 3; `cli/tickets/TicketReadingSubcommands.ts`; `CodeApprovalReadings.integration.spec.ts`.
- Builds: 5.H's entries at every run of the note's section 2, through `Board.recordCommit` (added here on 5.H's line),
  in the order of section 4.3, with the starts read before the transaction and the ends read where `job-ended` has none
  (no `''` and no tree is written); the person's start and end at Approve the code and at a hook done by User; the
  `by-hand` entries of `ticket abandon --commit` and `ticket deliver-by-hand --commit`, a commit that does not resolve
  refused; `settleBuilt` passes no commit to the ticket's state; the log record `recorded-commit-not-kept` and the sweep
  at Hephaestus's start; the callers that fill `keptByForge`; `ticket show` prints the ticket's text with its request
  and its last recorded commit (`stage-3-leftovers.md` item 5, 5.H reading 2). 5.G's sections 7 and 8: after a merged
  tree's gates pass, an agent's change at the merge over Approve the code's threshold, or not measurable, asks the code
  again as one hold and one release (`releaseSlotKeepingTheBranch`), the merged tree's green recorded and the ticket's
  place kept; under it, with the approval off or for a ticket moved by hand, the tree lands [130], [160]; the landing
  lands only the judged tree, and a head that differs asks again; the sweep leaves out every ticket the approval applies
  to and asks again a signed ticket whose branch moved [159], [163]; the abandon's order (5.H's end and its ref before
  the reset) and its recovery by a later pass. The integration spec of `CodeApprovalReadings.ts`, listed and recorded.
  The frozen route amended with 5.H's records, named `5.H` with [131] and [166], and with the ask again where a variant
  has one. 5.H's case of the end to end spec.
- Takes: `lines/5-H-to-5-I.md`, `lines/5-G-to-5-I.md`, `lines/5-C-to-5-I.md`; 4.H's lines to 5.I, if any [S4].
- Hands: none known.
- Decisions: [24], [34], [53], [121], [129], [130], [131], [133], [140], [158], [159], [160], [161], [163], [166],
  [183].
- Done when: the handoff's 5.H "Done when" for the runs: a ticket that is built, returned once by a gate, reviewed
  twice, brought up to date, approved with the person's own commit, fixed by an agent at the merge and merged has the
  start and the end of each of those runs in its `meta.json`, in order, with the step that made it; a hook whose "May
  change the code" is on and "Builder fixes the merge" have theirs [S4: 4.H]. The handoff's 5.G "Done when" for "Asked
  again" and "Nobody is called back". Also: the end to end spec with 5.H's case, and the end to end specs of stages 1 to
  4, pass at S5-I; the frozen route holds, amended, in twenty separate runs; `bun run verify` is green.
- Tests: the note's example (5.H section 4.6) on the build job drive, its entries compared in order; a crash between a
  start and its hold, and between an end's hold and its ref; a keep that fails at the landing; a held ticket's round
  settled once it is usable; at the Airlock a change over and under the threshold, the approval on and off, the slot
  given up, the place kept, landing with no gate run where `main` did not move, merged and gated again where it moved;
  a commit after the sign-off asked again; a commit in the worktree during the slot not landed; a crash after an
  abandon's hold, the reset done by the next pass.

### 5.M Gaia: a ticket at an approval

- Worktree `.claude/worktrees/5-M`; branch `claude/forge-context-pipeline-eb2941-5-M`; cut after 5.K and 5.L are
  merged. Effort medium.
- Owns: its rows of section 3; the ticket page's approval.
- Builds: TK1, TK3, TK4, TK7; one button signs all files still open; a file whose version changed while the screen was
  open is shown as not signed off; the meta file and the notes of each review stand right after the ticket's own
  document, marked "Kept by forge", and first in the Artifacts panel under "With the ticket" [138]; a ticket's answered
  questions (`stage-2-leftovers.md` item 4); the detail panel's "commit" fact gone, and the deliver-by-hand dialog
  shows the refusal of a commit that does not resolve (5.H section 8). Painted in both themes.
- Takes: `lines/5-K-to-5-M.md`, `lines/5-L-to-5-M.md`.
- Hands: to 5.O (`lines/5-M-to-5-O.md`): the approval's parts the approval of the code reuses.
- Decisions: [33], [102], [117], [131], [137], [138], [150], [152].
- Done when: each control of spec: "A ticket at an approval" does what its table says; one button signs all files still
  open; a changed file is shown as not signed off; TK1, TK3, TK4 and TK7 are painted in both themes; each control has
  its `.dom.tsx` spec; `bun run verify:gaia` is green.
- Tests: each control's command and refusal; a file changed while open; a withdrawn file.

### 5.N Contract and Gaia's server: the approval of the code, halts and moves by hand

- Worktree `.claude/worktrees/5-N`; branch `claude/forge-context-pipeline-eb2941-5-N`; cut after 5.C and 5.L are
  merged. Effort medium.
- Owns: its rows of section 3.
- Builds: for the approval of the code the summary (branch, commits, files with their counts, how far behind the main
  line, the gates), uncommitted changes in forge's worktree of the ticket and a commit that does not descend from the
  review's start [163], [168], the notes, the review's number, "Approve the code" with notes and its confirms, "Bring up
  to date first", "Review it as it is", "Review it as it was before" at a stall, an abandoned bring-up's reason with the
  commits taken off and the paths dropped; the attention kinds of a code asked again, an agent of a bring-up that could
  not run [162] and a hook that halts for you; the agent's resolution shown when the code is asked again, with the
  whole change one step away [163]; the accept on a red with its reason, and the moves by hand on the ticket; the
  contract's `merge-accept` and `merge-update` kinds and their mappers gone; the node `merge-before-human-code-review` of
  `PipelineFlowGraph.ts` gone (5.G section 9). Each with its mapper, registry entry and recording; the versions raised
  again.
- Takes: `lines/5-C-to-5-N.md`; 5.G section 9's line to 5.E (the standing, the node), addressed to the contract package
  of the approval of the code.
- Hands: to 5.O (`lines/5-N-to-5-O.md`): the page types and commands.
- Decisions: [12], [29], [32], [128], [129], [130], [158], [160], [161], [162], [163], [168].
- Done when: each addition has its mapper, its registry entry and its recording; Gaia's inbox names each new wait; no
  contract kind names `merge-accept` or `merge-update`; `bun run verify` is green with no supported-forge warning.
- Tests: each mapper; each command relayed with its answer, its confirm and its refusal.

### 5.O Gaia: the approval of the code

- Worktree `.claude/worktrees/5-O`; branch `claude/forge-context-pipeline-eb2941-5-O`; cut after 5.M and 5.N are
  merged. Effort medium.
- Owns: its rows of section 3; in `detail-panel/` `DetailControls.tsx`, `DetailControlsModel.ts`, `TicketMoves.tsx`,
  `TicketOverviewModel.ts` and `DetailPanel.dom.tsx`; `kanban/KanbanModel.ts`; `views/attention/AttentionModel.ts`.
- Builds: TK9, TK10, TK11, TK13 (TK12 is drawn for later and not built [128]); the approval of the code shows no
  approval bar before it starts, shows how far the branch is behind, keeps the notes optional, has one control that
  approves, never disabled, and offers "Bring up to date first" and "Review it as it is" only where the branch is behind
  (spec: "A ticket at the approval of the code"); approving with uncommitted changes says they are not part of what is
  signed off and asks one confirm [168]; a commit that does not descend from the review's start warns once [163]; "Could
  not bring up to date: …" with "Run again" and "Review it as it was before"; a code asked again shows the agent's
  resolution, with the whole change one step away [163]; no screen offers today's Accept or "Update branch"; the accept
  on a red with its reason and every move by hand on the ticket (5.C). Painted in both themes.
- Takes: `lines/5-M-to-5-O.md`, `lines/5-N-to-5-O.md`.
- Hands: none known.
- Decisions: [12], [128], [129], [130], [158], [161], [162], [163], [168].
- Done when: the code's part of the handoff's 5.F "Done when", as above; TK9, TK10, TK11 and TK13 are painted in both
  themes; each control has its `.dom.tsx` spec; `bun run verify:gaia` is green.
- Tests: each control's command, confirm and refusal; a branch behind and one up to date; a stall.

## 5. Owners this cut gives or changes

**Changed from the handoff, argued:**

- **5.G is cut in two: the bring-up and `merging-main` gone (5.G), the Airlock's ask again and the sweep (5.I).** The
  handoff gives all of 5.G to one package and its commands to 5.B. The bring-up, the queue and the end of `merging-main`
  need no wiring of the flow and are tested on planted jobs, so they run beside 5.A, 5.D and 5.H; the ask again needs
  5.B's moves and log kinds, so it waits. The note's own table (section 9) already gives the commands to 5.B.
- **5.H is cut in two: the record, the refs and `meta.json` served (5.H), the entries at every run (5.I).** Every site
  needs `Board.recordCommit`, which lives in `Board.ts`, the chain's file. The record, the library, the refs and the
  answer of `readFilesForRun` need none of it and run at C5. 5.I takes both notes' remaining halves, since the sites of
  the two notes are the same files (`GateSettlement.ts`, `ReviewOutcome.ts`, `JobResumption.ts`, `DrivePass.ts`, the
  Airlock's), and one owner writes the order of section 5.2 of 5.H's note (the end, the ref, then the reset).
- **The contract and Gaia in four pairs** (section 2): 5.E and 5.F for the record; 5.J and 5.K for the edit session;
  5.L and 5.M for a ticket at an approval; 5.N and 5.O for the approval of the code, halts and moves by hand.
  `WaitingOnUser*` passes 5.E, 5.J, 5.L, 5.N with the contract, as 4.I held it with the contract in stage 4.
- **5.D holds the chain's files first**, not 5.B. The handoff gives them to 5.B, which takes 5.D's lines for
  `TicketDocuments.ts` and `TicketDocumentControls.ts`. 5.D runs at C5 and needs them (the session's commands, the pins
  in `TicketArtifactMoves.ts`, findings and the Ticket step's agent in `Playbook.ts`); 5.B waits for 5.A anyway. The
  refusal of an artifact past its step in the edit command is then 5.D's own work.
- **5.G holds the log's types first.** Its job kind and outcomes change `FrozenLogProblems.json`, and its standing reads
  the four new kinds; 5.D needs no new log kind (a reading, section 7).
- **The effect reader goes in three steps** [169] (6A reading 16): 5.D removes everything that asks for one; 5.B removes
  the service, the job kind, its launch, its prompt and its role, once 5.D's commands and 5.G's job-kind files are in;
  5.J removes the old endpoint's fields and 5.L the type. 5.D's "Done when" holds at S5-B.
- **Old control kinds kept until 9.A.** `ticket-document-*`, `merge-accept` and `merge-update` stay in
  `ControlCommand.ts` while a contract mapper names them, and 9.A removes them, by "Add beside, remove last": the
  mappers go in 5.J and 5.N, which run beside the chain's owners of `ControlCommand.ts`. The verbs go in 5.D and 5.B.
- **The state's key `commit` stays until 9.A.** 5.I stops writing it and `ticket show` reads the record; 5.L removes the
  board document's field; the key in `TicketStateFormat.ts`, `TicketStateFile.ts`, `@types/Ticket.ts` and the frozen
  state problems goes in 9.A, since the mapper that reads it (5.L's) and the writer (5.I's) run side by side.
- **`ticket show` is 5.I's**, not 5.E's (`stage-3-leftovers.md` item 5): 5.I owns `TicketReadingSubcommands.ts` for the
  last recorded commit, and the verb shows the ticket's text with its request there.
- **`constitutionCommit` of the old endpoint is 5.J's** (`stage-3-leftovers.md` item 1): 5.J removes the endpoint.
- **The install's number.** `INSTALL_VERSION` with both frozen tables and the install recording passes 5.D, 5.B, 5.C,
  5.I. It rises once, in 5.D; a later owner whose change moves a table retakes it at the same number, since nothing is
  released between stages [46] (a reading, section 7; section 8 checks the frozen spec allows it).

**The hot files in stage 5**, from the handoff's table, corrected:

| Hot file | Stage 5 owner |
| --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | 5.A, then 5.B for the reading rule only |
| `Playbook.ts` | 5.D, then 5.B, then 5.C, then 5.I |
| `Board.ts` | 5.D, then 5.B, then 5.C, then 5.I |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 5.A |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 5.D, then 5.B, then 5.C, then 5.I |
| `LogRecord.ts`, `LogRecordSchema.ts` | 5.G, then 5.B, then 5.C, then 5.I |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 5.D, then 5.B, then 5.C, then 5.I |
| The contract's files and `HephaestusRoutes.ts` | 5.E, then 5.J, then 5.L, then 5.N |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | 5.E, then 5.J, then 5.L, then 5.N |
| `pipeline.css` | 5.F, then 5.K, then 5.M, then 5.O |
| `ArtboardScreens.tsx`, `PipelineFixture.ts` | 5.F, then 5.K, then 5.M, then 5.O |

**The frozen tables and the recordings in stage 5**, each with one owner at a time, taken last in its package; a table
that no change of its package moves is not retaken: `FrozenPipelineProblems.json` and the draft's and version's tables
5.A; `FrozenTicketRecordProblems.json` 5.H; `FrozenLogProblems.json`, `FrozenProgressFileProblems.json` and
`FrozenHephaestusLogDetails.json` 5.G, then 5.B (then 5.C and 5.I for the log's); `FrozenOneTicketRoute.json` (added
records with their decision, and the records 5.G's note names as gone), `FrozenRootTrackerGitCalls.json` and the
recorded flow 5.G, then 5.B, 5.C, 5.I; the git recording 5.H, then 5.B, 5.C, 5.I; `FrozenInstalledSurface.json`,
`FrozenClaudeInstall.json` and the install recording 5.D, then 5.B, 5.C, 5.I; the route recording and Gaia's forge
recordings 5.E, then 5.J, 5.L, 5.N. `FrozenTicketStateProblems.json` is not retaken (the key `commit` stays, above).

**Files that the notes of 5.G and 5.H name with no owner** (5.G section 9, 5.H section 8):

| File | Stage 5 |
| --- | --- |
| `@types/Job.ts`, `JobStates.ts`, `JobMoveLegality.ts`, `TicketForecasts.ts`, `WorktreeJobs.ts`, `BuildJobPass.ts`, `AgentChildLaunch.ts`, `HephaestusWording.ts`, `@types/BuildJobObservation.ts`, `@types/PipelineFacts.ts`, `@types/JobLaunchFacts.ts`, `PipelineFactsAssembly.ts`, `MergeRun.ts`, `adapters/main-conflict/`, `adapters/main-resolution/`, `UnreadableFileProblem.ts` | 5.G (as 5.G proposes) |
| `JobResumption.ts` | 5.G (`lastWorkerOf`), then 5.I (5.H's `lastEndedPredecessorOf` and the replaced job); both notes proposed it for themselves |
| `AirlockSlots.ts`, `@types/AirlockParts.ts`, `@types/Airlocks.ts`, `AirlockAllocation.ts` | 5.I (5.G proposed 5.G; the ask again is 5.I's); `AirlockAllocation.ts` 5.B first, for `BranchCommitOf` |
| `BoardState.ts`, `BoardDocumentAssembly.ts` | 5.G for the job kind, then 5.B for the approvals and readings handed to the standing and the offers, then 5.L, 5.N |
| `LifecycleWorld.ts` | 5.G, then 5.B, 5.C, 5.I |
| `architecture/GitRunsAtAToplevel.spec.ts`, `StoredProgressFile.ts` | 5.B (as 5.G proposes) |
| `DrivePass.ts` | 5.B (the effect reader's launch), then 5.I (5.H's starts, 5.G's readings and recovery) |
| `@types/TicketRecord.ts`, `adapters/ticket-record/`, `@types/TicketArtifact.ts`, `TicketArtifacts.ts`, `TrackerPipeline.ts`, `CustomsRefMovesCheck.ts`, `BoundarySpecs.ts`, the git recording | 5.H (as 5.H proposes), then 5.I |
| `BuildJobHold.ts` | 5.G (the bring-up's report), then 5.I (5.H's red rounds) |
| `AirlockMergeIn.ts` | 5.I |
| `TicketStateFormat.ts`, `TicketStateFile.ts`, `FrozenTicketStateProblems.json`, `@types/Ticket.ts`, `TicketMoves.ts`'s `commit` | 9.A for the key; 5.I for the write in `GateSettlement.ts` |
| `TicketReadingSubcommands.ts` | 5.I |
| `RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts` | 5.G, then 5.B, 5.C, 5.I |
| Stage 4's hook outcome and launch files (4.C, 4.D, 4.E, 4.H) [S4] | 5.I for 5.H's hook entries, as the owner of the files after 5.C; the launch does not change |
| `CrossingStageSettlement.ts` | gone since 0.E [139]; nothing |

**Files earlier stages changed with no named owner** (`stage-3-leftovers.md` item 6, `lines/2-I-unowned.md`), the next
change of each in stage 5:

| File | Stage 5 |
| --- | --- |
| `ArtifactControls.ts` (item 3) | 5.D |
| `Bouncer.ts` (item 3) | 5.G for the job kind; 5.D's line to 5.B |
| `AgentChildLaunch.ts`, `HatchInbox.ts`, `JobArtifactFolder.ts`, `PassObservation.ts` (item 4) | 5.G, then 5.B for `AgentChildLaunch.ts`; 5.B for `HatchInbox.ts`; none for the other two |
| `ArtifactSessionStore.ts`, `DocumentTextReads.ts`, `@types/EditedDocument.ts`, `utils/EditedDocumentUtil.ts` (item 5) | 5.D |
| `@types/MadeFrom.ts`, `MadeFromFieldsUtil.ts`, `RunContextSection.md` (item 5) | none; 6.A for the wording |
| `Landing.ts`, `PagePayloadAssembly.ts`, `DraftProgressReading.ts`, `HephaestusServer.ts`, `BoardStateReader.ts` (items 6, 14) | none, but the contract's chain (5.E, 5.J, 5.L, 5.N) where a ticket's approval reaches the page payload |
| `HephaestusRoutes.ts` (item 8) | 5.J for the documents endpoint, on the contract's chain |
| `TicketArtifactsAssembly.ts` (`lines/3-B-unowned.md` 4) | the contract's chain where `meta.json` and the notes are listed (5.L); 6.E for the current step |
| `BoardFixtures.ts` and the fixtures (`lines/3-B-unowned.md` 5) | 5.B, then 5.C, 5.I; 5.A, 5.D, 5.G and 5.H add fixtures in files of their own |

**Left without an owner:** nothing that stage 5 is known to change. A file a package finds that this cut does not name
goes in `lines/<package>-unowned.md` with the owner it proposes, and is not changed until the workflow gives it one.

## 6. The earlier stages' leftovers, and what stays for later stages

Items addressed to stage 5, or with no owner and touched by it:

| Item | Owner |
| --- | --- |
| `stage-2-leftovers.md` 3, serving `meta.json` to a run | 5.H |
| `stage-2-leftovers.md` 4, the answered questions on the ticket (`lines/2-F-unowned.md` item 5) | 5.L, then 5.M |
| `stage-2-leftovers.md` 9, "Signed off at" in the Artifacts panel | 5.F; the sign-offs on the ticket's page 5.M |
| `stage-3-leftovers.md` 1, `constitutionCommit` (`lines/2-I-unowned.md` item 13) | 5.J |
| `stage-3-leftovers.md` 5, `ticket show` prints the request (`lines/2-I-unowned.md` item 15) | 5.I |
| `stage-3-leftovers.md` 6, the other files 2.I changed | section 5 |
| `stage-3-leftovers.md` 10, a ticket's text edited while it waits at a hook point | 5.D |
| `lines/1-F-unowned.md`, `lines/1-G-unowned.md`, a route's registry entry and recording | 5.E, then 5.J, 5.L, 5.N |
| `lines/2-I-unowned.md` 3, 5 (the session's files), 8 (the documents endpoint) | 5.D; 5.J |
| `cut-stage-4.md` section 6, "What stays for later stages": a hook done by User and its sign-off; `meta.json` and the notes in a hook's Reads; the move past an approval and every move by hand on the ticket; a person's edit or findings at a hook point; the approval of the code and the bring-up's gates through 4.E's function | 5.A and 5.B; 5.A; 5.C; 5.D; 5.G and 5.I |
| 6A readings 12 and 16 (the Ticket step's agent, the `effect-reader` role) | 5.D, with 5.B for the role |
| Every `lines/4-*-to-5-*.md` and `lines/4-*-unowned.md` that stage 4 writes [S4] | the final cut gives each an owner |

The other items of `stage-1-leftovers.md`, `stage-2-leftovers.md` and `stage-3-leftovers.md` keep the owners of
`cut-stage-2.md`, `cut-stage-3.md` and `cut-stage-4.md` section 6; none of them is stage 5's.

**What stays for later stages:**

- The old control kinds `ticket-document-*`, `merge-accept` and `merge-update`, and the ticket state's key `commit`:
  9.A. The glossary's and the operations documents' entries on merge approval, `merging-main` and effect readings: 9.B.
  The contract's major bump for a removed field: 9.C. Gaia's recordings with sign-offs and an ask again that ran: 9.C.
- The switches and the count a bring-up and the merge's gates read ("Run review gates", "Run build gates", "Run merge
  gates", `whenAGateFails.atMostTimes`, "halts for you" abandoning at the first red): 6.C, on 5.G's lines. The reviewer
  with no snapshot under [175], who then never gets the bring-up: 6.B.
- The Ticket step's agent's text moved to `resources/templates/TicketWriterInstructions.md` and installed: 6.A.
- The second review of the code and TK12 [128]: not built in this run.
- `lines/1-H-to-6-F.md` (6.F); `lines/1-J-to-9-A.md` and `lines/1-I-unowned.md` item 4 (9.A); `lines/1-F-unowned.md`
  item 5 (8.A and 9.A); the gate profiles' re-key (6.C); the setup's draft (8.A).

## 7. Readings of this cut, for `run-readings.md`

Behaviour or mechanics no decision settles. The final cut carries each into `run-readings.md` under "The cut of stage
5", in the run's form (package, question, options, reading built, why).

- **The approval of the code's half without wiring runs beside the domain.** Options: 5.G whole after 5.B, as its note
  hands its commands to 5.B; 5.G's job and services at C5 and its ask again with 5.I. Built: the split. Why: the bring-up,
  the queue and `merging-main`'s end need no command and no Playbook step, so they leave the longest chain.
- **The commit record's sites with the Airlock's ask again, in 5.I.** Options: 5.H's sites in 5.H after 5.B; a package
  of their own beside 5.G's Airlock work; one package. Built: one, 5.I. Why: both notes' sites are the same files, and
  the order "the end, the ref, then the reset" spans them.
- **5.D holds the chain's files first.** Options: 5.B first, as the handoff's table says; 5.D first. Built: 5.D. Why:
  5.B waits for 5.A's lists anyway, and 5.D needs the files for its commands, pins and findings.
- **5.D keeps the log kinds `ticket-document-*`.** Options: new log kinds for the session of any artifact; the old kinds
  with `document` holding the file's name. Built: the old kinds. Why: the log's types are 5.G's at C5; renaming a kind
  is 9.A's, and the field is text.
- **The effect reader in three steps.** Options: 5.D alone, as the handoff says; three owners. Built: three (section 5).
  Why: its service sits in 5.G's job-kind files and its type in the contract's mapper, which run beside 5.D.
- **Old control kinds until 9.A.** Options: removed by the package that adds the new; kept while a mapper names them.
  Built: kept, each refused with a sentence that names its replacement; 9.A removes them. Why: "Add beside, remove
  last", and the mappers and `ControlCommand.ts` have owners that run side by side.
- **The documents endpoint gone, not emptied.** Options: gone; kept serving what the artifacts endpoint serves. Built:
  gone, in 5.J. Why: the handoff allows either, and a second route to the same data is a second contract to keep.
- **The reference documents may lag one merge.** Options: 5.G owns `docs/cli.md` and `refusals.md` at C5 and 5.D hands
  its sentences; 5.D owns them and 5.G hands. Built: 5.D owns them, 5.G hands its lines to 5.B. Why: 5.D adds and
  removes verbs, which the reference must name; no sentence of the rule file states `merging-main` [S4], so no rule is
  untrue at any merge, and the job's states in `docs/cli.md` are right again at 5.B's first commit.
- **One raise of `INSTALL_VERSION` in the stage.** Options: each owner that changes an installed file raises it; the
  first raises and later owners retake at the same number. Built: the second, unless the frozen spec refuses a second
  retake at one number (section 8). Why: nothing is released between stages [46].
- **The state's key `commit` until 9.A.** Options: removed in 5.I; removed in 5.L; kept unwritten until 9.A. Built: kept
  unwritten. Why: its writer and its last reader change in packages that run side by side.
- **`ticket show` in 5.I.** Options: the contract package, as `stage-3-leftovers.md` says; 5.I. Built: 5.I. Why: 5.I
  owns the verb's file for the last recorded commit, and one owner changes it once.

## 8. What the final cut checks

Every [S4] claim, against the run's branch after stage 4's last merge:

1. `INSTALL_VERSION` after 4.E (55 expected), and whether `InstalledSurface.spec.ts` lets a second retake at one number
   (section 7); if not, each owner that moves a table raises it.
2. The job-kind files after 4.C's `agent-hook` and `script-hook`: whether a new kind still needs no exhaustive branch in
   `Playbook.ts`, `Board.ts` or `ChildEvents.ts`, and whether `LaunchProfile.ts` and `Bouncer.ts` need 5.G or 5.D.
3. `HephaestusWording.ts`, `HephaestusForeground.ts`, `DrivePassRequest.ts`, `ReportSchemas.ts` and the Customs files
   after 4.C, 4.E and 4.H: whether 5.G's bring-up launch and 5.D's session reach them, and which of the two owns each.
4. 4.E's function of the next gate step: its name and how a launch reads it, for `BringUpToDateMessage.md` and the
   resolution at the merge.
5. 4.D's rule that `meta.json` never makes a hook run again, and 4.D's `hooksPassedOf`, for 5.B and 5.C.
6. 4.A's hook types and refusals in `Pipeline.ts` and the draft's edits, for 5.A's `SignOffHook` and `kept-by-forge`
   entries; the formats' numbers after 4.A.
7. 4.H's changes to `GateSettlement.ts`, `StaleGreenRegates.ts`, `MergedTreeGating.ts`, `MergedTreeGateRun*.ts` and
   `handedOver`, against 5.G's and 5.I's owners.
8. 4.D's `ControlCommand.ts`, `CommandTable.ts`, `docs/cli.md` and rule file, for the `ticket` verbs 5.C extends.
9. 4.F's and 4.I's contract version, `WaitingOnUser*` and the attention kinds, for 5.E's next minor version.
10. 4.G's and 4.J's hook dialogs and the list control, for 5.F; `pipeline.css`, `ArtboardScreens.tsx` and
    `PipelineFixture.ts` after 4.J.
11. The recorded flow and the git recording after 4.D and 4.H: which call shapes 5.G's and 5.D's specs can use.
12. The frozen route after 4.D and 4.H, before 5.G amends it.
13. Every `lines/4-*-to-5-*.md` and `lines/4-*-unowned.md`, each given an owner in section 6.
14. That `.claude/rules/forge.md` states no format number 5.A raises and no `merging-main` behaviour 5.G removes; if it
    does, that package takes the rule file first and the chain's order moves with it.
