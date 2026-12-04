# The cut of stage 4

The packages of stage 4, hooks done by a script and by an agent, each with its worktree, branch, dependencies, files and
checks, for the workflow that builds it (`workflows/context-pipeline-stages.js`). The packages and their goals are the
handoff's section 7, stage 4, with decision [183] (handoff section 3.9); the design they build on is
[`3A-hook-point-state.md`](3A-hook-point-state.md) section 8 and
[`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md) for a run's reads and hand-over. Section 1 of
[`cut-stage-0-1.md`](cut-stage-0-1.md), "How every package runs", binds this stage and is not repeated: worktrees and
branches, bringing in the run's branch before a merge with `--no-ff`, lines, "Every commit is green", "Add beside,
remove last", recordings one at a time, files with no owner. Where this cut and section 2 of
`docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected. Where this cut gives
a file a different owner from a note or the handoff, it says so and argues it (section 5).

## 1. What changed since the handoff was written

The handoff's stage 4 was written before stages 0 to 3 were built. The code on the run's branch at `73f27232b` (stage 3
closed) differs from it, and the cut follows the code:

- **The hook point exists and every list is empty.** 3.B built the state (`hookPoint` in `<data>/ticket-states/`),
  `HookPointMoves.ts` with the entry, the leave and the queue's exit, and the readers that answer empty:
  `HookPointStateUtil.hooksAtHookPointOf` (no hook yet, 4.A) and `RECORDED_HOOK_POINT_HOOKS.hooksPassedOf` (no hook
  passed yet, 4.D). Stage 4 fills them. `HookPointName` lives in `@types/HookPoint.ts`; `HookId` (`hook-<n>`) and the
  counter `IssuedIdentifiers.hooks` already exist in `@types/Pipeline.ts`, with no hook type that uses them.
- **Gates are defined once and placed by id** [172]. `GateDefinition` and `GateStep.placedGateIds` are in the record
  (1.B), and `AirlockMergeStep` is the merge train. The launches still read today's `PipelineGate[]`: `LaunchFacts.ts`
  makes the reviewer's `checksLine`, `HephaestusWording.ts` the builder's `{{gateList}}`, and Customs holds every gate
  but a `forgeOnly` one claimed on HEAD (`CustomsReportChecks.ts`). [183] replaces both with one function of the record.
- **The gates' placeholders are installed.** `{{gateList}}` is in the installed builder brief and `{{checksLine}}` in
  the reviewer's and re-reviewer's (`cli/adoption/FrozenClaudeInstall.json`), so [183] changes installed files and
  raises `INSTALL_VERSION` (54 today).
- **One composition root and one wording file carry every launch.** `cli/hephaestus/HephaestusWording.ts` dispatches
  every agent's first message (the document agents' through `DocumentLaunchText.ts`) and is wired into the pass by
  `HephaestusForeground.ts` through `@types/DrivePassRequest.ts`. Customs keeps one column per role (`Customs.ts`), and
  every report's schema is in `src/adapters/reports/ReportSchemas.ts`. An agent hook adds a role, a report and a launch
  to each of them; [183] changes the gates in each of them. So the two cannot be built side by side (section 2).
- **About two dozen files branch on the job kind** (the search `'document-agent'` and `'effect-reading'` at
  `73f27232b`), among them `@types/Job.ts`, `Jobs.ts`, `Playbook.ts`, `constants/JobStates.ts`,
  `utils/LaunchSlotUtil.ts`, `BoardState.ts`, `ChildEvents.ts`, `JobControlDelivery.ts`, `JobLiveFactsReader.ts`,
  `LaunchProfile.ts`, `AgentChildLaunch.ts`, `MonitorSnapshotAssembly.ts`, `PipelineFactsAssembly.ts`, the Customs
  files, the log's `LoggedJobKind` with `FrozenLogProblems.json`, and the recorded git flow of `src/testing/`. They are
  4.C's.
- **The CLI verb `hook` is taken.** `forge hook session-start` and `forge hook bash-domains` are Claude Code's entries
  (`.claude/rules/forge.md`, the deviations). The verbs that run a hook again and move a ticket past one go under
  `ticket`, never under `hook`.
- **Decisions 174 to 183 against stage 4.** [174] (a dormant file name), [176] (a ticket's lists from its own version),
  [177] (a removed hook keeps its instructions) and [178] (an agent hook with no instructions is refused) are 4.A's;
  [181] (64 MiB) binds the hand-over of 4.B and 4.C; [182] (a held ticket starts no run) is 4.D's; [175] waits for 6.B;
  [179] has no case here; [180] (a hook done by User) is 5.A's and 5.B's: the record of stage 4 has hooks done by an
  agent and by a script only, as the handoff's rule "a type is built in the stage that runs it" says. [183] is 4.E's,
  with 4.H for the hook with "May change the code" (section 5).
- **No design note.** Every package of stage 4 is "build" in the handoff; 3A section 8 is the design of who builds
  what, and its parts are given below. No package writes a note first.

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged, from the run's branch as it is then; packages
that may run at the same time never own the same file. C4 is the run's branch at the commit of this cut; S4-X names the
run's branch after package 4.X is merged.

```
4.A ──► 4.D, 4.F
4.B ──► 4.D
4.C ──► 4.D, 4.E
4.D ──► 4.H, 4.I
4.E ──► 4.H
4.F ──► 4.G, 4.I
4.G ──► 4.J
4.I ──► 4.J
```

| Package | Depends on | Cut from | Checks after its merge, beyond typecheck and lint |
| --- | --- | --- | --- |
| 4.A Hooks in the record | none | C4 | `bun run verify:forge` |
| 4.B A script hook | none | C4 | `bun run verify:forge` |
| 4.C An agent hook | none | C4 | `bun run verify:forge` |
| 4.D Outcomes and counts, the end to end | 4.A, 4.B, 4.C | the run's branch after all three | `bun run verify:forge`; the end to end spec; the frozen route spec in twenty separate runs from `apps/forge` |
| 4.E The gates as each code agent's definition of done | 4.C | S4-C or later | `bun run verify:forge` |
| 4.F Contract and Gaia's server: hooks in the record | 4.A | S4-A or later | `bun run verify` |
| 4.G Gaia: hooks in edit mode | 4.F | S4-F or later | `bun run verify:gaia` |
| 4.H "May change the code" | 4.D, 4.E | after both | `bun run verify`; the end to end specs of stages 1 to 4; the frozen route spec in twenty separate runs |
| 4.I Contract and Gaia's server: hook runs and the wait | 4.D, 4.F | after both | `bun run verify` |
| 4.J Gaia: a ticket's hooks and a hook that could not run | 4.G, 4.I | after both | `bun run verify:gaia` |

The longest chains are four packages deep: 4.A, 4.B or 4.C, then 4.D, then 4.I and 4.J, or 4.H. Three packages start
at once (4.A, 4.B, 4.C); 4.F starts as soon as 4.A is in and 4.E as soon as 4.C is, so four build side by side while
4.D waits for the slowest of the first three; then 4.D, 4.E and 4.G build together, and 4.H, 4.I and 4.G or 4.J after
them. At the stage's end, after the last merge, `bun run verify` and `cd apps/forge && bun run
verify:integration` run unasked (`continuation.md` section 4), and a red spec is fixed before the stage closes.

**Why each edge, and why no shorter graph:**

- **4.A, 4.B and 4.C have no dependency.** 4.A changes the record and its draft; 4.B the line child of Talos; 4.C the
  agent child, the job kinds and the composition root. Their files are disjoint (section 3), and each is tested on its
  own: 4.A by the record's specs, 4.B on recorded lines with a launch request it defines, 4.C on a planted hook job.
- **4.D after 4.A, 4.B and 4.C.** Its Playbook reads the hooks of a version (4.A), starts the script hook's line (4.B)
  and the agent hook's job (4.C), and records their outcomes; its end to end drives all three. It takes 4.C's hot domain
  files (section 3). Splitting it into a domain part after 4.A alone and a drive part after all three was weighed and
  not taken: the drive part needs every member of the domain part, so the split would add a link to the chain, not
  remove one, while 4.A takes about as long as 4.B and 4.C.
- **4.E after 4.C, not beside it.** Both change `HephaestusWording.ts` (4.C the agent hook's first message, 4.E the
  gates of every code agent's), `HephaestusForeground.ts` with `@types/DrivePassRequest.ts` (4.C wires the hook's launch
  text, 4.E the resuming message's gates), `ReportSchemas.ts` (4.C the hook's verdict, 4.E a gate the agent could not
  run) and the Customs files (4.C the hook's column, 4.E the gate claims). 4.E beside 4.D costs nothing on the longest
  chain: 4.H waits for 4.D anyway.
- **4.F after 4.A only.** The contract maps the hooks of the record and the draft and the hook edits; nothing of 4.D is
  in it. So Gaia's edit mode (4.G) builds while 4.D does, where the handoff's single 4.F would have waited for 4.D.
- **4.I after 4.D and 4.F.** It maps the hook runs, the attention kind and the two commands 4.D builds, and takes the
  contract's files from 4.F.
- **4.H after 4.D and 4.E.** The hook that may change the code is launched by 4.C's sessions file in the ticket's
  worktree, re-gated through 4.D's Playbook and Board, and told its gates by 4.E's function.
- **4.J after 4.G and 4.I.** It reads 4.I's page types, and takes `pipeline.css`, `ArtboardScreens.tsx` and
  `PipelineFixture.ts` from 4.G.
- **Gaia's packages depend only on the contract package they read**: 4.G on 4.F, 4.J on 4.I (and on 4.G for the shared
  page files). Neither depends on a forge package.

**Lines between packages.** A package hands a line to the owner of the file it needs. Where that owner runs beside it,
the line goes to the first package that depends on both and owns the file next: lines among 4.A, 4.B and 4.C go to 4.D;
between 4.D and 4.E to 4.H; between 4.D and 4.F to 4.I; between 4.G and 4.I to 4.J. A line for a file no later package
of this stage owns goes in `lines/<package>-unowned.md` with the owner it proposes. Each taker's first commit names the
lines files it took. The lines already known are in each entry's "Takes" and "Hands".

**Rules a package may not make untrue.** `.claude/rules/forge.md`, `apps/forge/docs/cli.md` and
`apps/forge/docs/reference/refusals.md` have one owner at a time (section 3). A package that does not own them adds
beside: it changes no behaviour a sentence of them states, and writes the sentences of what it adds as lines to their
next owner, who takes them in its first commit. So no rule is untrue at any merge.

**Recordings, one at a time.** The workflow runs every `bun run record` and every scratch-forge recording one at a
time, and each package takes its recordings last, after it brought in the run's branch. One owner per stage at a time
for each (section 5). 4.F and 4.I take Gaia's forge recordings from a scratch forge of this checkout, each only those
its additions change; 9.C retakes them all at the run's end.

**The end to end spec.** 4.D owns it, with its integration twin and, in its time, `src/testing/DrivePassHarness.ts`:
`cli/hephaestus/HephaestusDrivePass.hooks.spec.ts` and `HephaestusDrivePass.hooks.integration.spec.ts`. A ticket
passes a script hook that says yes, is returned by an agent hook that says no and passes it on the next version, and
waits at a hook that could not run until it is run again (handoff, stage 4). It drives the merged work of 4.A, 4.B and
4.C on recorded Talos stages and recorded git. It must pass at S4-D and at the stage's end; 4.H, which takes
`DrivePassHarness.ts` and the drive's files after 4.D, keeps it green. With it, at S4-D and at the stage's end: the
frozen table of 0.C (`HephaestusBuildJob.frozenRoute.spec.ts` on `FrozenOneTicketRoute.json`, twenty separate runs,
never `--rerun-each`), which holds with no amendment since a board with no hook runs as before; and the end to end
specs of stages 1 and 2, `HephaestusDrivePass.pipelineRecord.spec.ts` and `HephaestusDrivePass.ticketArtifacts.spec.ts`.
Their twins run with `verify:integration` at the stage's end.

## 3. The stage's shared files and their owners in order

Paths from `apps/forge/` unless they start at the root. A file passes from one owner to the next only along a
dependency of section 2.

| Files | Owners in order |
| --- | --- |
| `src/domain/tracker-model/@types/Pipeline.ts`, `src/adapters/pipeline/PipelineFile.ts`, `PipelineProblemWording.ts`, `@types/PipelineProblem.ts`, `FrozenPipelineProblems.json`, the version and draft files' ingestion and writers in `src/adapters/pipeline/` | 4.A |
| The draft's edit files: `@types/PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `utils/PipelineDraftEditUtil.ts`, `utils/PipelineDefinitionEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`, `PipelineDraftMoves.ts` | 4.A |
| `utils/HookPointStateUtil.ts`, `utils/PipelineRunOrderUtil.ts` | 4.A, then 4.D |
| `Playbook.ts`, `Board.ts`, `Jobs.ts`, `@types/PlaybookStep.ts`, the log's types (`@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/` with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `src/testing/EveryBoardLogRecord.ts`) | 4.C, for the job kinds' branches only; then 4.D; then 4.H |
| The job kinds' other files (section 1's search), `src/adapters/progress/` and `src/adapters/job-start/` with their frozen tables, `src/testing/RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`, `FakeReportingSessions.ts`, `FakeAgentAdapter.ts` with `src/testing/fake-agent/` | 4.C; `ChildEvents.ts`, `JobControlDelivery.ts`, `JobLaunch.ts`, the testing files then 4.D, then 4.H; `MonitorSnapshotAssembly.ts` then 4.I |
| `cli/hephaestus/HephaestusWording.ts` with its specs, `HephaestusForeground.ts`, `src/services/hephaestus/@types/DrivePassRequest.ts`, `src/adapters/reports/`, the Customs files (`src/services/lifecycle/Customs*.ts`, `@types/CustomsSubject.ts`, `src/services/hephaestus/BuildJobCustoms.ts`) | 4.C, then 4.E, then 4.H |
| The command files (`src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`), `apps/forge/docs/cli.md`, `.claude/rules/forge.md`, `docs/reference/refusals.md`, `src/shared/OperationRefusal.ts`, `BoardRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts` with its specs | 4.D, then 4.H |
| `cli/constants/InstallVersion.ts`, `cli/FrozenInstalledSurface.json`, `cli/adoption/FrozenClaudeInstall.json`, `cli/adoption/constants/AgentInstall.ts`, the install recording (`InstallChangeWatch`) | 4.E, then 4.H |
| The frozen route and its drive (`cli/hephaestus/FrozenOneTicketRoute.json`, amended only with added records, each with its decision; `HephaestusBuildJob.frozenRoute.spec.ts`, `cli/testing/BuildJobDrive.ts`, `ReadyTicketFiling.ts`), `src/testing/DrivePassHarness.ts`, `BoundarySpecs.ts`, `FrozenRootTrackerGitCalls.json`, the git recording `src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`, `src/adapters/ticket-states/` with `FrozenTicketStateProblems.json` | 4.D, then 4.H |
| `src/domain/talos/constants/TalosProtocol.ts`, `src/domain/talos/FrozenTalosHandshake.json`, `src/lib/agent-launch/` | 4.C |
| `src/services/hephaestus/TalosChildren.ts`, `TalosLines.ts`, `JobLines.ts`, `LineSandbox.ts` | 4.B, then 4.D |
| The contract's files (`packages/forge-contracts/@types/`, `constants/`, `README.md`), `cli/hephaestus/routes/HephaestusRoutes.ts`, `CommandRoute.ts`, the route recording `cli__hephaestus__routes`, `docs/reference/hephaestus-api.md`, `bun.lock` for the contracts' version | 4.F, then 4.I |
| Gaia's server (`apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`, `src/adapters/page-api/BoardDocumentMapUtil.ts`, `src/lib/forge-client/HephaestusFetch.ts`), the page's contract types (`apps/gaia/page/@types/board/`, `page/board/api/`, `src/shared/constants/PageContractVersions.ts`), `.claude/rules/gaia.md`, Gaia's forge recordings, `apps/gaia/docs/contracts.md` | 4.F, then 4.I |
| `apps/gaia/page/styles/board/pipeline.css`, `page/testing/ArtboardScreens.tsx`, `page/board/testing/PipelineFixture.ts`, the design system under `page/lib/` | 4.G, then 4.J |

## 4. The packages

Effort is opus at medium unless marked. Every package is "build". Each package's "Owns" adds its own files to its rows
of section 3; a file outside them that its change needs goes, as a line, to the owner section 2 names.

### 4.A Hooks in the record

- Worktree `.claude/worktrees/4-A`; branch `claude/forge-context-pipeline-eb2941-4-A`; cut from C4. Depends on
  nothing. Effort medium.
- Owns: its rows of section 3; `constants/PipelineDefaults.ts` (a new script hook's one minute, a new agent hook's 20
  turns [148], [105], a count of 2); `utils/PipelineDefinitionUtil.ts`, `PipelineChangeUtil.ts`,
  `PipelineFromDefinitionUtil.ts` where a hook needs them; the specs of these files. Not the hook point's types
  (`@types/HookPoint.ts`, 4.D); a hook's types in `Pipeline.ts` import `HookPointName` from it.
- Builds: the hooks of each hook point, an ordered list, in the definition and the draft, with the fields of handoff
  3.4 and the specification's hook dialog: a stable `HookId` from `IssuedIdentifiers.hooks` [163]; the name; the work
  done by an agent (its instructions' name under `forge/agents/` [87], model, effort, a bound in turns) or by a script
  (its program from the main line or the machine, its arguments, a bound in time); what it reads (artifact names and
  whether it gets a snapshot of the code); whether its no blocks and what the no does (never; returns the work, at most
  its count; halts for User); what it delivers (2.D's Delivers); network and its domains; a script's secrets by name;
  "May change the code" for an agent hook. The draft's edits that add, edit, move and remove a hook, one change per
  command, with their closed shapes. `HookPointStateUtil.hooksAtHookPointOf` reads the ticket's version's list
  (`lines/3-B-to-4-A.md` item 1); a dormant hook point is read as no list before it is asked. The definition's and the
  draft's format rise by one. The refusals of handoff 3.13 for a hook, each worded at the hook's row: [23] with [163]'s
  fourth refusal (the code counts as delivered by every step that may change it), [57] (a move past an approval that
  signs off what the hook delivers), [96] (a count under 1), [107] (network with no domain), [21] (a secret to a hook
  that reads code; any secret to an agent hook), [116] with [163] ("May change the code" only at the hook points after
  the build and after the review), [167] ("Returns the work" after the ticket), [178] (an agent hook whose instructions
  are not on the main line, by 2.C's reading of the board's documents). Kept, not refused: a hook at a dormant hook
  point [38], a name in its Reads whose only deliverer is off or on the other route [174]. Removing a hook leaves its
  instructions [177]. No hook done by User: 5.A adds it.
- Takes: `lines/3-B-to-4-A.md`; `lines/1-B-to-spine.md` (the run order and `hookPointIsDormant`); `stage-3-leftovers.md`
  item 7 (`Pipeline.ts` and `PipelineRunOrderUtil.ts` import `HookPointName`).
- Hands: to 4.D (`lines/4-A-to-4-D.md`): the hook's type and fields, the reader of a version's hooks, the sentences of
  the new edits and refusals for `docs/cli.md`, `docs/reference/refusals.md` and the rule file's stored files. To 4.F
  (`lines/4-A-to-4-F.md`): the hook's fields, the edits' shapes and the problems at rows.
- Decisions: [3], [4], [21], [23], [38], [51], [54], [56], [57], [87], [96], [105], [107], [116], [119], [148], [163],
  [167], [174], [176], [177], [178].
- Done when: the handoff's 4.A "Done when": a spec states each hook refusal of handoff 3.13 as a claim with its allowed
  twin (the entries 3.13 lets through, `meta.json` and the notes of the reviews of the code, wait for 5.A); "Returns the
  work" is refused for a blocking hook after the ticket; "May change the code" is held at the hook points after the
  build and after the review only; each hook has a stable id; a hook point whose step or phase is off keeps its hooks; a
  new script hook has one minute and a new agent hook 20 turns; `FrozenPipelineProblems.json` and the draft's and
  version's frozen tables are retaken with their reason. Also: `hooksAtHookPointOf` answers a version's list, and the
  stage 3 interleavings specs pass with a list read from a version; [174], [177] and [178] each have a spec;
  `bun run verify:forge` is green.
- Tests: the refusals and their twins; each draft edit of a hook, with its refusal; a move to a dormant hook point; the
  version's list read for a ticket of an older version [176].

### 4.B A script hook

- Worktree `.claude/worktrees/4-B`; branch `claude/forge-context-pipeline-eb2941-4-B`; cut from C4. Depends on
  nothing. Effort **high** (handoff: secrets).
- Owns: `src/services/hephaestus/TalosChildren.ts` (`launchLine`), `TalosLines.ts`, `JobLines.ts`, `LineSandbox.ts`,
  and new files beside them: the script hook's line (its launch request, its reads folder, its ending), with their
  specs.
- Builds: a line child of Talos for one run of a script hook, from a launch request of its own (the hook's program and
  arguments, its bound, its domains, the names of its secrets, the files it reads, the run's identity, the ticket's
  folder): the program read from the main line (through `MainLineReads.ts`) or the machine, never from the ticket's
  branch [21]; each file of the hook's Reads read when the hook starts through `readFilesForRun` (2A section 6.3) and
  written to a folder under `.forge/tickets/<number>/`, its path passed as an argument [115], by no path of the launch's
  own; a secret as the value of a machine variable, filled into `ChildLaunch.environmentFromTalos` where `launchLine`
  passes `{}` today, only for a hook that reads no code, held in no file [21]; the bound in time as the line's
  `timeBoundMilliseconds`, the domains by `LineSandbox.ts` [107]; the run's identity given to the program [34]. Its
  ending: exit status 0 is yes, any other is no, the bound or a launch that failed is "could not run" [28]; its
  deliveries taken when it ends through 2.E's hand-over of a folder, with `ExpectedArtifactsUtil.shortfallAtRunEndOf`
  and the 64 MiB bound [181], a missing or too-large expected file making it "could not run" [65]. Neither a frame nor
  the launch's shape changes, so `TALOS_PROTOCOL_VERSION` stays. No job kind (4.C), no Playbook step (4.D).
- Takes: none.
- Hands: to 4.D (`lines/4-B-to-4-D.md`): the launch request, the line's start and its ending as a verdict with its
  deliveries, for the script hook's job; any git call shape it needs that the git recording lacks (it uses the main
  line's read as it is); the rule file's sentences on a script hook's secrets and reads.
- Decisions: [21], [28], [34], [55], [65], [105], [107], [115], [181].
- Done when: the handoff's 4.B "Done when": a secret reaches only a hook that reads no code, as the value of a machine
  variable that no file holds; the program is read from the main line or the machine; each file of the hook's Reads is
  read when the hook starts through `readFilesForRun` and by no path of the launch's own. Also: yes, no and could not
  run each come from a recorded line; a delivery short of an expected file is "could not run"; `bun run verify:forge` is
  green.
- Tests: default specs on recorded lines; a security review of the secret's path (the environment from Talos, the
  folder's files, the arguments, the child's own record and the log), written in its report and in `reviews/4-B.md`.

### 4.C An agent hook

- Worktree `.claude/worktrees/4-C`; branch `claude/forge-context-pipeline-eb2941-4-C`; cut from C4. Depends on
  nothing. Effort **high** (a new job kind in every file that branches on it, a launch of Talos and its protocol).
- Owns: its rows of section 3; `AgentChildLaunch.ts`, `@types/AgentLaunchRefusal.ts`, a new sessions file modelled on
  `DocumentAgentSessions.ts`, a new launch text beside `cli/hephaestus/DocumentLaunchText.ts` with its prompt
  `resources/prompts/HookAgentPrompt.md` (not installed; ASD-STE100); `src/services/control/Bouncer.ts`,
  `ArtifactControls.ts` for a hook's hand-over; `RunContextFiles.ts`, `cli/hephaestus/RunContextText.ts`,
  `DeliveredFilesText.ts`, `JobArtifactFolder.ts`, `HatchInbox.ts`, `PassObservation.ts`, `src/adapters/hatch/` where
  a hook's run reads or hands over through them; `WorkerProfiles.ts`, `JobSandbox.ts`, `SessionConfinement.ts` for the
  snapshot; `src/services/artifact-storage/` where a run's context needs it.
- Builds: the job kinds of a hook's run, `agent-hook` and `script-hook` (a reading of this cut: a script hook's run is a
  job outside the agent slots, as an effect reading is), with every branch on the job kind; for `script-hook` the
  branches only, its launch and ending are 4.D's join of 4.B's line. The agent hook's launch: an agent child on a
  read-only snapshot of the commit the hook point handed over (`handedOver` of the state) when it reads code, none when
  it does not [17]; its instructions the board's own document `forge/agents/<name>.md` at the main line [87]; each file
  of its Context read when it starts through `readFilesForRun` [19], [70]; its model and effort [56]; its bound in turns
  through the call budget the launch plan already carries [148]; no secret [21]; nothing it writes reaches the
  worktree [17]; its job folder and `artifact hand-over` for its Delivers, with the 64 MiB bound [181]; its verdict from
  its report, a schema of its own in `ReportSchemas.ts` and a column of its own in `Customs.ts`: yes, or no with its
  findings; a run with no verdict is "could not run" [28], [62]. The launch's first message from `HookAgentPrompt.md`;
  a changed launch raises `TALOS_PROTOCOL_VERSION` with the frozen handshake. The agent hook's gates for "May change
  the code" are 4.H's.
- Takes: `stage-3-leftovers.md` item 6 (`lines/2-I-unowned.md` items 3 to 5, the run's context and the hand-over's
  files).
- Hands: to 4.D (`lines/4-C-to-4-D.md`): the job kinds and their states, the launch, the verdict and how a job of each
  kind ends; the Playbook's and the Board's branches it added; the rule file's sentences. To 4.E
  (`lines/4-C-to-4-E.md`): where the hook's launch and report sit in `HephaestusWording.ts`, `ReportSchemas.ts` and
  Customs.
- Decisions: [17], [19], [21], [28], [51], [55], [56], [62], [70], [87], [148], [162], [181].
- Done when: the handoff's 4.C "Done when": no agent hook gets a secret; nothing it writes reaches the worktree; each
  file of its Context is read when the hook starts through `readFilesForRun`; a changed launch raises
  `TALOS_PROTOCOL_VERSION`. Also: a planted `agent-hook` job launches, reports yes and no and ends with no verdict as
  "could not run"; the frozen tables of the progress, the job start and the log are retaken with their reason where
  the kinds moved them; `bun run verify:forge` is green.
- Tests: the launch on a snapshot and with no code; a write into the snapshot that never reaches the worktree; the
  Context read at start, with a damaged file and a name that matches nothing; each verdict through Customs; the turn
  bound; the Bouncer's answer to the hook's role.

### 4.D Outcomes and counts, and the stage's end to end

- Worktree `.claude/worktrees/4-D`; branch `claude/forge-context-pipeline-eb2941-4-D`; cut after 4.A, 4.B and 4.C are
  merged. Effort **high** (handoff).
- Owns: its rows of section 3; `PlaybookMoves.ts`, `HookPointMoves.ts`, `@types/HookPoint.ts`,
  `constants/HookPointVocabulary.ts`, `testing/HookPointWorld.ts`, `src/adapters/utils/HookPointPhraseUtil.ts`
  (`stage-3-leftovers.md` item 13); `TicketForecasts.ts`, `@types/TicketForecast.ts`, `MergeQueueMarks.ts`, `Tracks.ts`,
  `utils/FailedPassUtil.ts`, `ReviewBars.ts`, `utils/ArtifactStepUtil.ts`; `src/shared/monitor/AttentionEntries.ts`;
  `DrivePass.ts`, `AirlockLandings.ts`, `BuildJobPass.ts`; a new control file for running a hook again and moving a
  ticket past a hook; the new service that joins a `script-hook` job to 4.B's line; `src/testing/BoardFixtures.ts`; the
  end to end spec with its twin.
- Builds: handoff 4.D and 3A section 8's row of 4.D. The hooks of a hook point run in order, each after the one before
  passed [25]; a hook runs once for each version of what it reads (an artifact's hash, the code's handed-over commit),
  once per pass when it reads nothing, and `meta.json` never makes it run again [24], [135]; which hooks passed is read
  from the log (`hooksPassedOf`, `lines/3-B-to-4-D.md` item 1): yes, a hook that neither blocks nor delivers and could
  not run [29], a move past. Yes passes. A blocking no returns the work to the agent of [53], resumed in its session
  (before the review the builder, after it the reviewer, after User's review the latest reviewer, leaving the queue with
  its acceptance [36]), at most its count, past which the ticket is parked at its hook point and keeps it [54]; or halts
  for User. Before any code [167]: after the spec it returns the ticket to draft for User, after the plan it returns the
  work to the planner (the queued message to a document agent that returns its document), after the ticket it halts.
  Could not run: the ticket waits with the failure shown, as an attention entry, until a person runs the hook again or
  moves the ticket past it [29]; an agent hook's agent that could not run is the same [162]. "Run again" and "move past"
  as commands under `ticket`, each logged with who and why [12], and refused at a ticket not waiting there. A held
  ticket starts no run [182]. A ticket of a track: its hooks after the merge run when the track merges to the main line
  [163], its hooks after Approve the code before it lands on the track's branch [171]. The forecast steps of hooks after
  `at-hook-point` (`lines/3-B-to-4-D.md` item 5); the filters 3.B left (`documentAgentCandidatesOf`, item 2). The run's
  identity is its job's id [34]. The `script-hook` job launched through 4.B's line and ended by its verdict. Also: the
  names and docblocks of the old review in `FailedPassUtil.ts`, `ReviewBars.ts` and `BuildJobPass.ts`
  (`stage-2-leftovers.md` item 5, `stage-3-leftovers.md` item 3); the rule file, `docs/cli.md` and the refusals'
  reference for every line it takes.
- Takes: `lines/3-B-to-4-D.md`; `lines/4-A-to-4-D.md`, `lines/4-B-to-4-D.md`, `lines/4-C-to-4-D.md`.
- Hands: to 4.H (`lines/4-D-to-4-H.md`): the return's message to the agent of [53], which names the gates of the next
  gate step (4.E's function), and any line for a file 4.E owns. To 4.I (`lines/4-D-to-4-I.md`): the hook runs and their
  outcomes as the Board reads them, the attention kind, the two commands' kinds and payloads, the forecast steps.
- Decisions: [6], [10], [12], [24], [25], [28], [29], [30], [31], [32], [34], [36], [53], [54], [62], [117], [135],
  [162], [163], [167], [171], [182].
- Done when: the handoff's 4.D "Done when": a hook runs once for each version of what it reads; before any code exists a
  blocking hook's no returns the ticket to draft for User after the spec, returns the work to the planner after the
  plan, at most its count, and halts for User after the ticket; a count is read from the log and is the same after a
  restart; past it the ticket is parked; "run again" and "move past" are logged with who and why; a ticket whose hook
  could not run, or whose hook's agent could not run, is an attention entry; the hooks after the merge of a ticket of a
  track run when its track merges to the main line, and its hooks after Approve the code before it lands on its
  track's branch; the stage's end to end spec passes on the merged work of 4.A, 4.B and 4.C (section 2). Also: the
  frozen table of 0.C holds, amended only with added records, each with its decision, twenty separate runs; the end to
  end specs of stages 1 and 2 pass; `FrozenLogProblems.json` and `FrozenTicketStateProblems.json` are retaken with their
  reason where they moved; `bun run verify:forge` is green.
- Tests: every row of the two tables in `docs/monorepo/context-pipeline.md` section 3 as a case; every hook point's
  "a no returns the work to" of its section 4; counts that survive a restart; a crash between a hook's verdict and its
  record, which runs it once.

### 4.E The gates as each code agent's definition of done

- Worktree `.claude/worktrees/4-E`; branch `claude/forge-context-pipeline-eb2941-4-E`; cut after 4.C is merged.
  Effort medium. Builds decision [183] (handoff 3.9 and 4.E's second part).
- Owns: its rows of section 3; a new util of the record beside `PipelineRunOrderUtil.ts`
  (`utils/NextGateStepUtil.ts`) with its spec; `LaunchFacts.ts`, `@types/JobLaunchFacts.ts`, `JobResumption.ts`,
  `RedHandoff.ts`, `TargetCatchUps.ts`, `AirlockAgents.ts`, `MainMergeRounds.ts` where a launch's gates are read; the
  launch prompts and messages under `resources/prompts/` that name gates (`BuildPrompt.md`, `ReviewPrompt.md`,
  `BuiltInBriefBuilder.md`, `BuiltInBriefReviewer.md`, `BuiltInBriefReReviewer.md`, `BuiltInBriefConflictReReviewer.md`,
  `ResumeMessage.md`, `RedHandoffMessage.md`, `AirlockConflictMessage.md`, `MainMergeConflictMessage.md`,
  `TargetConflictMessage.md`, `LineMergeConflictMessage.md`, `AirlockReReviewMessage.md`,
  `HumanCodeReviewReReviewMessage.md`).
- Builds: the function of the record that answers the next gate step after a run: from 1.B's run order and the
  placements of [172], the gates of the gate step that runs next on that run's commits, in their order, each with its
  command, folder and network [107]; Build gates after the builder, "Builder fixes the merge" and returned work before
  the review; Review gates after a reviewer's fix [147]; the merge's gates after a conflict resolved at the Airlock
  [130]; none where that step is switched off, and no gate of a later step. Its use in the first and the resuming
  message of every launch that may change the code: the builder, "Builder fixes the merge", the reviewer that fixes its
  own findings, each round of returned work, the conflict fixer at the Airlock. One placeholder, filled from the
  function, replaces `{{gateList}}` and `{{checksLine}}`; no prompt or template under `resources/` lists gates of its
  own. The report names a gate the agent could not run (the network or a tool the machine lacks); Customs takes it as
  named, not as a missing claim, and Hephaestus still runs every gate itself and trusts no claim [52]. The installed
  briefs change: `INSTALL_VERSION` rises to 55 once, with both frozen tables and the install recording retaken with
  their reason. 5.G's bring-up agent and asked-again resolution, and 6.B's and 6.C's agent and gate steps, use the
  function later and add no list of their own; the hook with "May change the code" uses it in 4.H.
- Takes: `lines/4-C-to-4-E.md`.
- Hands: to 4.H (`lines/4-E-to-4-H.md`): the function's name, how a launch reads it, and the sentences of the rule
  file, `docs/cli.md` and the refusals' reference that it would change (4.E does not own them). To 9.B
  (`lines/4-E-unowned.md`): the glossary's "checks line" (`apps/forge/docs/glossary.md`).
- Decisions: [52], [53], [107], [116], [129], [130], [147], [172], [183].
- Done when: handoff 4.E's "Done when, for [183]": a spec per launch kind shows the first message and the resuming
  message naming exactly the gates of the next gate step after that run, in order (no gate of a later step; a step
  switched off naming none); a gate the agent reports it could not run is named in its report and changes nothing
  Hephaestus runs; no prompt or template under `apps/forge/resources/` lists gates of its own. Also: `INSTALL_VERSION`
  55 with both frozen tables and the install recording retaken; `bun run verify:forge` is green.
- Tests: the function over every gate step on and off and each run kind; each launch kind's first and resuming
  message; a report naming a gate it could not run, and one that claims a gate falsely.

### 4.F Contract and Gaia's server: hooks in the record

- Worktree `.claude/worktrees/4-F`; branch `claude/forge-context-pipeline-eb2941-4-F`; cut after 4.A is merged.
  Effort medium. The first half of handoff 4.F.
- Owns: its rows of section 3; forge's mappers of the record and the draft,
  `src/adapters/board-document/utils/PipelineRecordMappingUtil.ts`, `src/adapters/board-commands/`
  (`BoardCommandReadingUtil.ts`, `BoardCommandMappingUtil.ts`) with `BoardCommandSamples.ts`; Gaia's ingestion, fetch
  and page client of the pipeline record (`page/board/api/PipelineRecordClient.ts`).
- Builds: the hooks of each hook point in the definition and the draft, with their fields and their refusals at rows;
  the draft's hook edits (add, edit, move, remove) relayed as the pipeline record's commands, with the draft or version
  they leave and a refused edit's row and field; each addition with its mapper, its registry entry and its recording;
  the next minor version of forge's system version and Gaia's, with `SUPPORTED_FORGE_VERSION` and the contracts'
  package version in `bun.lock`, as `packages/forge-contracts/README.md` asks.
- Takes: `lines/4-A-to-4-F.md`; `lines/1-F-unowned.md` and `lines/1-G-unowned.md` (a route's registry entry and
  recording); `lines/2-D-unowned.md` item 4 for `PipelineRecordMappingUtil.ts` and `BoardCommandReadingUtil.ts`.
- Hands: to 4.G (`lines/4-F-to-4-G.md`): the page types of a hook and its edits, and a refusal's row. To 4.I: nothing
  but the files it passes on.
- Decisions: [3], [4], [21], [23], [56], [57], [105], [107], [116], [163], [167], [178].
- Done when: each addition has its mapper, its registry entry and its recording; `ForgeCompatibilityRegistry.spec.ts`
  passes; `bun run verify` is green with no supported-forge warning.
- Tests: each mapper both ways; each hook edit relayed with its answer and its refusal.

### 4.G Gaia: hooks in edit mode

- Worktree `.claude/worktrees/4-G`; branch `claude/forge-context-pipeline-eb2941-4-G`; cut after 4.F is merged.
  Effort medium. Handoff 4.G without TK8 (4.J).
- Owns: its row of section 3; a `hooks` folder under `apps/gaia/page/board/views/pipeline/` and the hook dialogs in its
  `dialogs` folder; `views/pipeline/edit/`, `view/`, `parts/` and `panels/` where a hook's row and the Artifacts panel
  need them; the Gaia files of `lines/2-G-unowned.md` and `lines/2-H-unowned.md` that edit mode reaches.
- Builds: PD1 to PD3, PD25's frame (no "done by you" until 5.A), PD26 to PD29; PE3, PE5, PE10, PE11; PE6. A hook's row
  in view and edit mode; adding, editing, moving (by pointer and by keyboard, with the status line of spec: "Moving a
  hook") and removing a hook, each one `pipeline-edit` command; the hook points named "after Approve the code" and, on
  "Single ticket", "after the ticket step" [163]; "May change the code" offered only after the build and after the
  review, "Returns the work" not after the ticket; the script runner card reads "Command" [163]; a refused move shows
  forge's sentence in place, leaves at the next action or by "Dismiss", and the hook it returned to carries the orange
  ring of [61]. An agent hook with no instructions shows the refusal's sentence at its row; the "Write" control waits
  for 6.F's editor (a reading of this cut). The Artifacts panel reads a hook's Reads for "Used by" and draws the After
  the merge group (`stage-2-leftovers.md` item 9). Each screen painted in both themes.
- Takes: `lines/4-F-to-4-G.md`.
- Hands: to 4.J (`lines/4-G-to-4-J.md`): the hook's row and parts it reuses, and the fixture's hooks.
- Decisions: [57], [59], [61], [96], [104], [105], [106], [107], [115], [116], [117], [163], [167], [178].
- Done when: each control of spec: "Hooks" and "Moving a hook" does what its table says; the hook points' names, the
  offered switches and the refused move as above; each control has its `.dom.tsx` spec; PD1 to PD3, PD25's frame, PD26
  to PD29, PE3, PE5, PE6, PE10 and PE11 are painted in both themes; `bun run verify:gaia` is green.
- Tests: moving by pointer and by keyboard with the status line; each refusal's words.

### 4.H "May change the code"

- Worktree `.claude/worktrees/4-H`; branch `claude/forge-context-pipeline-eb2941-4-H`; cut after 4.D and 4.E are
  merged. Effort **high** (the gates again while a ticket waits, the commit handed over, a crash between them). The
  first part of handoff 4.E.
- Owns: its rows of section 3; 4.C's sessions file for the launch in the ticket's worktree; `StaleGreenRegates.ts`,
  `MergedTreeGating.ts`, `MergedTreeGateRun.ts`, `MergedTreeGateRuns.ts`, `GateSettlement.ts` for the path that sends a
  hook's commits through the gates again.
- Builds: with the switch on, an agent hook works in the ticket's worktree; its commits pass the gates again while the
  ticket stays at its hook point, by the gate run outside a slot that `StaleGreenRegates.ts` uses (`mergedTreeGateOf` in
  the hook point's phase: Build gates after the build, Review gates after the review); a green updates `handedOver`
  with its commit and tree (`lines/3-B-to-4-E.md`, `stage-3-leftovers.md` item 8); a red returns the work to the last
  agent that worked on the code, the hook's agent [147]. Off, nothing the hook writes reaches the worktree (4.C). Its
  first and resuming message, and the returned work of any blocking hook, name the gates of the next gate step through
  4.E's function [183]. The rule file, `docs/cli.md` and the refusals' reference for the lines of 4.D and 4.E.
- Takes: `lines/3-B-to-4-E.md` (addressed to 4.E before this cut split it); `lines/4-D-to-4-H.md`,
  `lines/4-E-to-4-H.md`.
- Hands: none known.
- Decisions: [17], [53], [116], [147], [163], [183].
- Done when: handoff 4.E's "Done when": with the switch on, the hook works in the ticket's worktree and its commits pass
  the gates again; with it off, nothing the hook writes reaches the worktree; the switch is offered only at the hook
  points after the build and after the review, and refused at every other hook point by 4.A's refusal. Also: a spec
  per launch kind of a hook (first, resuming, returned work) names exactly the next gate step's gates; a crash between
  the hook's green and `handedOver` gates again once; the stage's end to end and the frozen table of 0.C pass, twenty
  separate runs; `bun run verify` is green.
- Tests: on and off; a green and a red re-gate at each of the two hook points; the crash.

### 4.I Contract and Gaia's server: hook runs and the wait

- Worktree `.claude/worktrees/4-I`; branch `claude/forge-context-pipeline-eb2941-4-I`; cut after 4.D and 4.F are
  merged. Effort medium. The second half of handoff 4.F.
- Owns: its rows of section 3; `MonitorSnapshotAssembly.ts`, `BoardDocumentAssembly.ts`,
  `src/adapters/board-document/utils/BoardJobMappingUtil.ts`, `src/services/render/PagePayloadAssembly.ts`,
  `DraftProgressReading.ts`, `cli/hephaestus/routes/BoardStateReader.ts`, `HephaestusServer.ts` where a ticket's hooks
  reach the page payload; Gaia's `page/board/shell/WaitingOnUser*`; the fleet's attention files
  (`apps/gaia/src/shared/@types/AttentionItem.ts`, `page/@types/FleetDocument.ts`,
  `page/views/attention/AttentionModel.ts`).
- Builds: a ticket's hook point and its hook runs with their outcomes in the board document, with the forecast's
  `at-hook-point` step and the hooks' steps (`lines/3-B-to-4-F.md` item 1, `stage-3-leftovers.md` item 9), "Approve the
  spec" hidden at its hook point (3A section 8); the records' activity (item 2); the attention kind of a hook that could
  not run in `BoardAttentionKind` and `MonitorAttentionKind`, with the next versions of `board` and `monitor`; the
  command kinds that run a hook again and move a ticket past one; each with its mapper, registry entry and recording;
  Gaia's inbox names the new wait, and the fleet's attention view words it; the versions raised again as the contracts'
  README asks.
- Takes: `lines/3-B-to-4-F.md` (addressed to 4.F before this cut split it); `lines/4-D-to-4-I.md`;
  `lines/2-I-unowned.md` items 6 and 14.
- Hands: to 4.J (`lines/4-I-to-4-J.md`): the page types of a ticket's hook runs and the two commands; item 3 of
  `lines/3-B-to-4-F.md`, where a passed hook point's list is drawn.
- Decisions: [12], [28], [29], [34], [117], [162], [163].
- Done when: the handoff's 4.F "Done when" for these additions: each has its mapper, its registry entry and its
  recording; Gaia's inbox names the new wait; `bun run verify` is green with no supported-forge warning.
- Tests: each mapper; the attention kind in the board's and the monitor's documents; the two commands relayed with
  their refusal.

### 4.J Gaia: a ticket's hooks and a hook that could not run

- Worktree `.claude/worktrees/4-J`; branch `claude/forge-context-pipeline-eb2941-4-J`; cut after 4.G and 4.I are
  merged. Effort medium. TK8 of handoff 4.G.
- Owns: its row of section 3; the ticket's views that show its hook point and hook runs
  (`page/board/views/detail-panel/`, `page/board/views/tickets/`, `page/board/views/ticket-artifacts/` where they reach
  them).
- Builds: TK8: a ticket whose hook could not run, with the failure shown, "run again" and "move past" (asking why
  [12]); a ticket's hook point and its hook runs with their outcomes; a passed hook point's list placed as
  `lines/3-B-to-4-F.md` item 3 says; painted in both themes.
- Takes: `lines/4-G-to-4-J.md`, `lines/4-I-to-4-J.md`.
- Hands: none known.
- Decisions: [12], [29], [117], [162].
- Done when: the screen of a hook that could not run offers "run again" and "move past", each sending its command and
  showing forge's refusal in place; TK8 is painted in both themes; each control has its `.dom.tsx` spec;
  `bun run verify:gaia` is green.
- Tests: each control's command and refusal; the ticket's hook runs in each outcome.

## 5. Owners this cut gives or changes

**Changed from the handoff, argued:**

- **4.E is split: [183] stays 4.E, "May change the code" is 4.H.** The task gives [183] to 4.E, and the handoff puts
  4.E after 4.C and 4.D only for the hook's launch in the worktree. [183] reaches every code agent's launch, which
  exists today; it needs 4.C's files (section 2), not 4.D's. Split, [183] runs beside 4.D, and 4.H, which needs both,
  is no later than 4.E would have been. The line `lines/3-B-to-4-E.md` and `stage-3-leftovers.md` item 8 are 4.H's.
- **4.F and 4.G are split: the record's hooks (4.F, 4.G) and the ticket's hook runs (4.I, 4.J).** The record's half
  needs only 4.A, so Gaia's edit mode builds while 4.D does; the handoff's single 4.F waited for 4.D. The second half
  takes the contract's files from 4.F by dependency, and `WaitingOnUser*` with it. `lines/3-B-to-4-F.md` and
  `stage-3-leftovers.md` item 9 are 4.I's; item 3 of that line is drawn by 4.J.
- **4.C owns the composition root, the wording file, the reports' schemas and the Customs files in its group**, which
  the handoff gives to no package of stage 4; 4.E takes them after it, then 4.H. And 4.C owns `Playbook.ts`, `Board.ts`,
  `Jobs.ts` and the log's types for the job kinds' branches only, before 4.D: the handoff gives 4.C "every file that
  branches on the job kind", and adding a kind breaks the typecheck of each of them.
- **4.B, not 4.C, owns `TalosChildren.ts`** in its group (the handoff names `launchLine`); 4.C's turn bound uses the
  call budget the launch plan already carries, so `launchAgent` does not change. A line it needs there goes to 4.D.
- **The command files, `docs/cli.md`, the rule file and the refusals' reference: 4.D, then 4.H**, as the handoff's
  table says for 4.D; 4.A, 4.B, 4.C and 4.E add beside and hand their sentences (section 2).
- **`InstallVersion.ts` with the two frozen tables and the install recording: 4.E, then 4.H**, not 4.D. 4.E is the one
  package of stage 4 that changes an installed file (the briefs' gate placeholders); a hook's instructions are the
  board's own document, and a new command makes no installed file wrong. One raise, to 55.
- **The move past a hook by hand is 4.D's**, as the handoff's 4.D, 4.F and 4.G say, not 5.C's as 3A section 8 says
  (a reading of this cut). 5.C adds the move past an approval and shows each move by hand on the ticket.
- **4.C's effort is high** (the handoff marks none): a new job kind in about two dozen files, a launch of Talos with its
  protocol, and a sandbox that must keep a hook's writes out of the worktree.

**The hot files in stage 4**, from the handoff's table, corrected:

| Hot file | Stage 4 owner |
| --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | 4.A |
| `Playbook.ts` | 4.C for the job kinds, then 4.D, then 4.H |
| `Board.ts` | 4.C for the job kinds, then 4.D, then 4.H |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 4.A |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 4.D, then 4.H |
| `LogRecord.ts`, `LogRecordSchema.ts` | 4.C for the job kinds, then 4.D, then 4.H |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 4.E, then 4.H |
| The contract's files and `HephaestusRoutes.ts` | 4.F, then 4.I |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | 4.F, then 4.I |
| `pipeline.css` | 4.G, then 4.J |
| `ArtboardScreens.tsx`, `PipelineFixture.ts` | 4.G, then 4.J |

**The frozen tables and the recordings in stage 4**, each with one owner at a time, taken last in its package; a table
that no change of its package moves is not retaken: `FrozenPipelineProblems.json` and the draft's and version's tables
4.A; `FrozenTalosHandshake.json`, the progress's and the job start's tables 4.C; `FrozenLogProblems.json` 4.C, then
4.D, then 4.H; `FrozenTicketStateProblems.json`, `FrozenOneTicketRoute.json` (added records only),
`FrozenRootTrackerGitCalls.json` and the git recording 4.D, then 4.H (4.B and 4.C use the call shapes the recording
holds; a new shape is a line to 4.D); `FrozenInstalledSurface.json`, `FrozenClaudeInstall.json` and the install
recording 4.E, then 4.H; the route recording `cli__hephaestus__routes` and Gaia's forge recordings 4.F, then 4.I.

**Files earlier stages changed with no named owner** (`stage-2-leftovers.md` item 13, `stage-3-leftovers.md` items 6
and 13). Each change stays with the package that made it; the next change of each in stage 4 goes to:

| File | Stage 4 |
| --- | --- |
| `ArtifactControls.ts`, `Bouncer.ts` (`lines/2-I-unowned.md` 3) | 4.C; else 5.D for `ArtifactControls.ts` |
| `AgentChildLaunch.ts`, `@types/AgentLaunchRefusal.ts`, `HatchInbox.ts`, `JobArtifactFolder.ts`, `PassObservation.ts` (item 4) | 4.C |
| `DrivePass.ts` (item 4) | 4.D, then 4.H |
| `RunContextFiles.ts`, `RunContextText.ts`, `DeliveredFilesText.ts` (item 5) | 4.C; 4.B reads them and hands lines to 4.D |
| `ArtifactSessionStore.ts`, `DocumentTextReads.ts`, `@types/EditedDocument.ts`, `utils/EditedDocumentUtil.ts` (item 5) | none in stage 4; 5.D |
| `@types/MadeFrom.ts`, `MadeFromFieldsUtil.ts` (item 5) | 4.C where a hook's hand-over writes it, else none |
| `RunContextSection.md` (item 5) | none; 6.A for the wording |
| `PagePayloadAssembly.ts`, `DraftProgressReading.ts`, `HephaestusServer.ts`, `BoardStateReader.ts` (items 6, 14) | 4.I |
| `Landing.ts` (item 6) | none |
| `ApplyCommandOfVerb.ts`, `HephaestusBoardWrites.ts`, `StatusCommand.ts`, `OutputUtil.ts`, `TicketJsonUtil.ts` (item 7) | the command files' owner, 4.D, where its commands reach them; `CommandRoute.ts` 4.F, then 4.I; `HephaestusForeground.ts` section 3 |
| `HephaestusRoutes.ts` (item 8) | 4.F, then 4.I; 5.E for the documents endpoint |
| `UnreadableRecordProblem*.ts`, `BoardVocabulary.parity.spec.ts`, `ErrorThrows.spec.ts` (item 9) | none |
| `BoardFixtures.ts`, `FixtureRecordAllocation.ts`, `StoredPipelineRecords.ts`, the scenario and filing fixtures (item 10; `lines/3-B-unowned.md` 5) | 4.D; 4.A and 4.C add fixtures in files of their own |
| `TicketArtifactsAssembly.ts` (`lines/3-B-unowned.md` 4) | none in stage 4; 6.E |
| `@types/HookPoint.ts`, `HookPointVocabulary.ts`, `HookPointWorld.ts`, `HookPointPhraseUtil.ts` (`lines/3-B-unowned.md` 2) | 4.D, then 4.H |
| `@types/TicketForecast.ts`, `BoardJobMappingUtil.ts` (`lines/3-B-unowned.md` 3) | 4.D for the type, 4.I for the mapping |
| `DraftEditPayloadSchemas.ts`, `PipelineDraftControls.ts`, `PipelineDraftMoves.ts` (`lines/2-D-unowned.md` 7) | 4.A |
| `PipelineRecordMappingUtil.ts`, `BoardCommandReadingUtil.ts` (`lines/2-D-unowned.md` 4) | 4.F, then 4.I |
| Gaia's files of `lines/2-G-unowned.md` (attention: 4.I; `bun.lock`: 4.F, then 4.I) and `lines/2-H-unowned.md` (4.G where edit mode reaches them, else 4.J) | as named |

**Left without an owner:** nothing that stage 4 is known to change. A file a package finds that this cut does not name
goes in `lines/<package>-unowned.md` with the owner it proposes, and is not changed until the workflow gives it one.

## 6. The earlier stages' leftovers, and what stays for later stages

Each item of [`stage-3-leftovers.md`](stage-3-leftovers.md):

| Item | Owner |
| --- | --- |
| 1. An approval's `constitutionCommit` on the old documents endpoint | 5.E |
| 2. The glossary's "ticket" entry | 9.B |
| 3. `BuildJobPass.ts`'s docblock | 4.D |
| 4. `verify:integration` after 3.B | closed |
| 5. `ticket show` prints the request | 5.E |
| 6. The other files 2.I changed | section 5 |
| 7. `HookPointName` in `@types/HookPoint.ts` | 4.A for `Pipeline.ts` and `PipelineRunOrderUtil.ts`; 4.D for `HookPoint.ts` |
| 8. `HandedOverCode.commit` and `tree` may be null | 4.H |
| 9. The forecast's `at-hook-point` step out of the board document | 4.I |
| 10. A ticket's text edited while it waits at a hook point | 5.D |
| 11. `DispatchQueries.ts` and `BoardFacts.ts` not changed | closed |
| 12. No recording retaken in stage 3 | 9.C for the run's retake; stage 4's own retakes as section 5 |
| 13. 3.B's other lines and new files | 4.A, 4.D, 4.H and 4.I by their lines; 6.E for `TicketArtifactsAssembly.ts`; 4.D for `BoardFixtures.ts` |

From [`stage-2-leftovers.md`](stage-2-leftovers.md), which keeps the owners of `cut-stage-3.md` section 6: item 5's
`FailedPassUtil.ts` and `ReviewBars.ts` are 4.D's; item 9's "Used by" from a hook's Reads and the After-the-merge
group are 4.G's, with Context lists of agent steps 6.C's, sign-offs 5.B's, the step dialogs 6.F's and a ticket's current
step 6.E's then 6.F's. Stage 1's leftovers keep the owners of `cut-stage-2.md` section 6.

**What stays for later stages:**

- A hook done by User and its sign-off [51], [180]: 5.A and 5.B; `meta.json` and the notes of the reviews of the code
  in a hook's Reads and their refusal entries: 5.A; the move past an approval and every move by hand shown on the
  ticket: 5.C; a person's edit or findings while a ticket waits at a hook point, and the hooks then due again: 5.D;
  the approval of the code and the bring-up's gates through 4.E's function: 5.G.
- An agent hook's instructions written from Gaia ("Write") and the board's documents in the draft: 6.D and 6.F; the
  agent steps' Context lists and their gates through 4.E's function: 6.B and 6.C; gate steps' `whenAGateFails` on a red
  at the Airlock and after a stale green: 6.C; decision [175]'s reviewer with no snapshot: 6.B.
- The glossary's "checks line" and every document that still names a checks line: 9.B; Gaia's recordings with hooks
  that ran: 9.C.
- `lines/1-H-to-6-F.md` (6.F); `lines/1-J-to-9-A.md` and `lines/1-I-unowned.md` item 4 (9.A); `lines/1-F-unowned.md`
  item 5 (8.A and 9.A); the gate profiles' re-key (`lines/1-C-unowned.md` item 6, 6.C); the setup's draft
  (`stage-1-leftovers.md` item 1, 8.A).
