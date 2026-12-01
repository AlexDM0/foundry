# The cut of stage 0's rest and of stage 1

The packages 0.C, 0.E and 1.B to 1.J, each with its worktree, branch, base, files and order, ready for workflows 4 and 5
of the handoff's section 10. The packages and their goals are the handoff's section 7; the designs are
[`1A-pipeline-record.md`](1A-pipeline-record.md), [`0C-frozen-table-plan.md`](0C-frozen-table-plan.md) and, for what
stage 1 must leave room for, [`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md). 0.E's file list is
[`0E-entities-file-list.md`](0E-entities-file-list.md). Where this cut and section 2 of
`docs/monorepo/context-pipeline.md` or the specification differ, they win and the cut is corrected. Where this cut gives
a file a different owner from a note or the handoff, it says so and argues it (section 5).

## 1. How every package runs

**The run's branch** is `claude/forge-context-pipeline-eb2941`, in the worktree
`.claude/worktrees/forge-context-pipeline-eb2941`. The run continues there: `eb2941` was fast-forwarded to the earlier
branch `claude/forge-context-pipeline-6348af` at `2d0eb83b7`, the branch of the session that wrote the handoff, which
still names it. Every package branch is cut from `eb2941`. User's standing yes of 1 December covers commits on the
run's branch and its package branches, never `main`, never a push.

**Worktree and branch.** A package `<stage>.<package>` works in `.claude/worktrees/<stage>-<package>` of the main
checkout (for example `.claude/worktrees/1-B`) on the branch `claude/forge-context-pipeline-eb2941-<stage>-<package>`
(for example `claude/forge-context-pipeline-eb2941-1-B`). It commits only there.

**The commits a package is cut from.** Each is a commit of the run's branch:

| Name | The run's branch after |
| --- | --- |
| W3 | the notes of workflow 3 are committed: the three notes, this cut, the file list and the `README.md` |
| S0-C | 0.C is merged |
| S0 | 0.E is merged; stage 1 starts here |
| S1-B, S1-C, S1-D, S1-F, S1-E, S1-H, S1-G, S1-I, S1-J | that package is merged |

**Merging.** The integrating step merges a package's branch into the run's branch in the run's worktree, with a merge
commit (`git merge --no-ff`), in the order of the stage below, and runs the verification that the order names. Before
its merge, every package brings the run's branch, as it is then, into its own branch (`git merge` of the run's
branch), fixes its own files and commits green (below); it never rebases a branch another package has merged from.

**Lines.** A package changes only what it owns. What it needs in another package's file it writes as lines in
`docs/monorepo/context-pipeline-implementation/lines/<from>-to-<to>.md` (for example `lines/1-E-to-1-D.md`), one file
per pair, written only by the package that hands them, so parallel branches never conflict on it. The workflow gives the
file's text to the taker when the taker is cut or resumes; the taker's commit names the file it took. The lines this cut
already knows are in each entry's "Takes" and "Hands".

**Verifying.** The workspace's own scripts only: `bun run verify:forge` or `bun run verify:gaia` at the root while
working, `bun run typecheck` in the app, `bun test <files>` in the app for a package's own specs; `bun run verify` at the
root by the integrating step where the order says so, and at each stage's end. No ad-hoc compiler flags, no change to a
`package.json`.

**Every commit is green.** `core.hooksPath` points at `.githooks/`, whose `pre-commit` runs `bun run lint` and `bun run
typecheck` at the root and refuses the commit when either fails, and `--no-verify` is never used (handoff section 8).
So every commit of every package typechecks and lints at the root, Gaia and the packages included. A clean `git merge
--no-ff` runs no `pre-commit` (git runs only a `pre-merge-commit` hook, and the repository has none); a merge concluded
with `git commit` after a conflict does. So the integrating step runs `bun run typecheck` and `bun run lint` at the root
after every merge, and stops on red. Two rules keep it green:

- **Bring in before the merge.** A package brings in the run's branch before its merge (above). Its merge then adds
  nothing its last green commit did not hold.
- **Add beside, remove last.** A package removes or changes in place no export, type or value, that a file of another
  package reads. It adds the new beside the old under another name; each reader's owner moves the reader; the old
  export goes when no reader is left, removed by the package that takes its file for that (in stage 1, 1.E; section 5),
  or by 9.A for what Gaia's old Pipeline tab still reads.

**Stage 1: the old record beside the new.** 118 shipping files read the type `Pipeline` (1.A section 10), so it cannot
change in place. 1.B adds the new record's types to `Pipeline.ts` beside today's, under 1.A's names
(`PipelineDefinition`, `PipelineVersionRecord` and the rest; none is taken in that file), and leaves `Pipeline` and its
readers compiling. 1.C, 1.D and 1.F build on the new types and move their own readers. A reader of 1.E's that has not
moved yet still gets today's shape: 1.B adds a bridge, `utils/PipelineBridgeUtil.ts`, that makes a `Pipeline` from the
applied definition and the board settings (1.A section 6 read backwards); 1.C fills `BoardRecords.pipeline` with it, and
1.D's `Board.pipeline()` keeps returning it. 1.E moves every reader and then removes the old record: today's types in
`Pipeline.ts`, the bridge, today's reading of `pipeline.json` in `PipelineFile.ts` with its problems and wording, and
the old accessors in 1.C's and 1.D's files. It takes each of those files as its next owner when its package is merged,
as `pipeline.css` passes from 1.H to 1.I to 1.J: every file of 1.B at S1-B; the files 1.C and 1.D name in
`lines/1-C-to-1-E.md` and `lines/1-D-to-1-E.md` (at least `BoardRecords.ts`, `TrackerReader.ts`, `Board.ts`) at S1-C
and S1-D (section 5). Once the old type is gone, the typecheck finds any reader that 1.A's searches missed (1.A section
10). The other ways were worse: one package changing the type and all its readers would serialise the whole spine into
one commit; a red window cannot be committed at all.

**What may fail, and when.** Typecheck and lint never. The specs are not in the hook. From S1-C the store reads only the
version files and refuses `pipeline.json`, so a spec that sets up a board by writing `pipeline.json` fails until its
owner moves it. 1.C, 1.D and 1.F move their own in their package. 1.E's fail until S1-E, among them
`HephaestusDrivePass.spec.ts`, `HephaestusBuildJob.spec.ts`, `CrashMatrix.spec.ts` and 0.C's frozen route spec through
`BuildJobDrive.ts`. So **`bun run verify:forge` may fail at S1-C, S1-D and S1-F, in specs of files 1.E owns.** The
integrating step does not run it there; it runs it at S1-E, where it must be green, and with it the frozen table of 0.C.
In the window:

- A package's "Done when" holds: its own specs pass with `bun test <its specs>` in `apps/forge`, and every commit it
  makes has `bun run typecheck` and `bun run lint` green at the root. An own spec that can pass only on a file 1.E has
  not moved yet is named in the package's lines to 1.E, and 1.E makes it pass by S1-E.
- `bun run verify:gaia` stays green: Gaia reads the contract, and 1.F changes the contract additively (1.F).

**Recordings.** A recording is never taken in two worktrees at once: Gaia's scratch forge uses a link under
`/tmp/gaia-scratch-forges` (`.claude/rules/gaia.md`, "Deviations"), and forge's `bun run record` writes the
boundary's recording in the worktree it runs in. The workflow runs every `record` step one at a time, and each package
takes its recordings last in its own work, after it brought in the run's branch. Each frozen table and each recording
has one owner per stage (sections 2 and 4).

**Files with no owner.** A file that no package of a stage names gets its owner here before a package changes it
(handoff section 7). A package that finds another such file writes it, with the owner it proposes, in
`lines/<package>-unowned.md`, and does not change it until the workflow has given it an owner in this file.

**Effort.** Opus at medium, unless the handoff marks a package high: 0.E. A design package's note is reviewed by two
adversarial reviewers, as in workflow 3, before its code.

## 2. Stage 0: 0.C, then 0.E

Order: **0.C, then 0.E, never in parallel.** The table of 0.C is taken from the base before anything changes [47], and
0.E must hold that table. Workflow 4 runs them.

| Step | Cut from | Merge, then verify |
| --- | --- | --- |
| 0.C | W3 | merge into the run's branch → S0-C; `bun run verify` at the root |
| 0.E | S0-C | merge → S0; `bun run verify` at the root |

**The hot files in stage 0.** 0.E owns every hot file of the handoff's section 7 in stage 0 (handoff 7, 0.E "Owns").
0.C changes none of them: it hands 0.E its two lines for `.claude/rules/forge.md`. The git recording under
`apps/forge/src/testing/recordings/darwin/` is 0.C's for its own commit, since its spec cannot pass on a stale
recording; 0.E retakes it last in the stage if its change touches it. Gaia's forge recordings are 0.E's.

**0.E changes hot files that stage 1 owns.** It changes 25 of them by its search alone (`0E-entities-file-list.md`, the
files marked "hot"), and the version constants and `InstallVersion.ts` beside them: `Pipeline.ts`, `PipelineFile.ts`,
`PipelineProblemWording.ts`, `FrozenPipelineProblems.json` (1.B's in stage 1); `Playbook.ts` (1.E's); `Board.ts`,
`PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts`,
`ControlCommand.ts`, `HelpText.ts`, `LogRecord.ts`, `LogRecordSchema.ts`, both frozen tables of what is installed,
`InstallVersion.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` (1.D's); the contract's
`BoardPipelineDocuments.ts`, `BoardCommand.ts`, `MonitorSnapshotDocument.ts`, its `README.md` and version constants
(1.F's); `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts` and Gaia's recordings (1.G's); `pipeline.css` (1.H's);
`PipelineFixture.ts` (1.I's). So **every stage 1 package is cut from S0**, or from a later commit of stage 1, never from
an earlier one.

### 0.C The frozen table of [47]

- Worktree `.claude/worktrees/0-C`; branch `claude/forge-context-pipeline-eb2941-0-C`; cut from W3. Its shipping files of
  `apps/forge` and `packages` equal `feb77846d`, which the plan's base check needs (`0C-frozen-table-plan.md` section
  6, step 1): checked at `2d0eb83b7`, and the notes change no such file.
- Effort medium. Mechanical, with the small design done in the plan.
- Owns (the plan's section 6; given here as the plan asks):
  - new: `apps/forge/cli/hephaestus/FrozenOneTicketRoute.json`,
    `apps/forge/cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts`, `apps/forge/cli/testing/BuildJobDrive.ts`,
    `apps/forge/src/testing/FrozenRouteTable.ts` with `FrozenRouteTable.spec.ts`;
  - changed: `apps/forge/cli/hephaestus/HephaestusBuildJob.spec.ts`, `apps/forge/src/testing/GitCallLog.ts`,
    `apps/forge/src/testing/FakeReportingSessions.ts`, `apps/forge/src/testing/RecordedGitFlow.ts`,
    `apps/forge/src/lib/git/RecordedGitAnswers.integration.spec.ts`, the git recording
    `apps/forge/src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`,
    `apps/forge/docs/development/architecture-tests-and-testing.md` (a line naming the spec), and 0.C's status line in
    the run's `README.md`.
- Takes: nothing.
- Hands 0.E (`lines/0-C-to-0-E.md`): for `.claude/rules/forge.md`, "Trackers in a repository", beside the rule of
  `FrozenRootTrackerGitCalls.json`: a board with the plan off and no hook asks git, moves its ticket and logs as
  `FrozenOneTicketRoute.json` holds, and a change is an amendment with its decision; and one row in "Deviations": the
  table is amended, never retaken, because [47] holds the base of this run.
- Not changed: any shipping file of `apps/forge`, `FrozenRootTrackerGitCalls.json`, `DrivePassHarness.ts`.
- Decisions: [47], [124], [147], [163] (B8).
- Done when: the plan's section 8. The thirteen variants run on the recorded boundaries with the Assistant off; the spec
  fails on any changed or lost git call, status or record and passes on an added record or field, shown by the planted
  cases of `FrozenRouteTable.spec.ts`; the table says how it is retaken and was taken on a worktree that passes the
  base check; `bun test --rerun-each 20 cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` and `bun run verify`
  are green.
- Tests: the frozen spec; `FrozenRouteTable.spec.ts`; `HephaestusBuildJob.spec.ts` unchanged in its cases.
- The handoff's 0.C "Owns" names the route "one ticket" with and without review and merge approval, four variants. The
  plan holds thirteen, since [163] (B8) freezes every move but those of [124] and [147] (`0C-frozen-table-plan.md`,
  review 0C-D1, 0C-R1). The plan is the reviewed design and wins.

### 0.E Take today's entities out

- Worktree `.claude/worktrees/0-E`; branch `claude/forge-context-pipeline-eb2941-0-E`; cut from S0-C.
- Effort **high** (handoff 7).
- First step, before any file changes: run the commands of `0E-entities-file-list.md` again at S0-C and add what they
  find there and not in the list. The list was made at `2d0eb83b7`; 0.C adds no file named for entities.
- Every commit is green (section 1): a field leaves its type in the same commit as every reader of it, in forge, the
  contract and Gaia at once. So 0.E commits whole slices or once at its end; subagents that split the work by folder
  commit nothing, and the package commits when the root typechecks and lints.
- Owns:
  - every file of `0E-entities-file-list.md` (714 files);
  - in stage 0, every hot file of the handoff's section 7, and among them those the search does not find:
    `apps/forge/cli/CommandTable.ts`, `apps/forge/cli/constants/InstallVersion.ts` (it rises: the installed prompts and
    skills of the list change), `packages/forge-contracts/constants/ForgeSystemVersions.ts`,
    `ForgeCompatibilityRegistry.ts`, `ForgeControlCommandKinds.ts`, `HephaestusContractVersions.ts` with their specs,
    `packages/forge-contracts/@types/BoardReadingDocuments.ts`, `TicketDocumentsDocument.ts`,
    `apps/forge/cli/hephaestus/routes/HephaestusRoutes.ts`, `apps/gaia/src/lib/forge-client/HephaestusFetch.ts`,
    `apps/gaia/page/testing/ArtboardScreens.tsx`, `.claude/rules/forge.md`, `.claude/rules/gaia.md`;
  - given here, as no package names them: `.claude/rules/skills.md` (its line 16 names the setup's entities step),
    `apps/forge/src/domain/tracker-model/@types/Track.ts` (a proto-track's own gate set),
    `apps/gaia/src/shared/constants/SupportedForgeVersions.ts` (the supported forge version follows the raise);
  - the frozen tables and recordings that change with these files, retaken last in the package: forge's frozen problem
    tables of the list, both frozen tables of what is installed with the install recording
    (`src__services__hephaestus__InstallChangeWatch.ts.json`), the git recording if it changes, and Gaia's forge
    recordings (`hephaestus-fetch-board`, `hephaestus-fetch-ticket-documents` and any other the raise makes stale),
    taken from a scratch forge with the command of the handoff's section 8.
- Not 0.E's: `apps/gaia/docs/design/pipeline.md` (the specification; 9.B corrects its six steps), the research and
  history documents under `docs/monorepo/` and `apps/forge/docs/research/`.
- Takes: 0.C's two lines for `.claude/rules/forge.md` (`lines/0-C-to-0-E.md`).
- Hands: nothing in stage 0. It leaves the hot files changed for stage 1, which is cut from S0.
- The contract: removing the entity fields changes documents, so 0.E raises forge's major system version, and the path
  version of each changed document, with the registry entry and `SUPPORTED_FORGE_VERSION`. Nothing is released between
  0.E and stage 1, so 1.F raises no second major for the same unreleased line, and a document 0.E has already moved to
  a new path version keeps that number when 1.F changes it again (the "may absorb" of the handoff's 0.E).
- Decisions: [46], [101], [139]; spec: "Setting up a board" in five steps [139] for what 8.E builds later, not here.
- Done when: the commands of the list find no reader of an entity, a crossing stage or a proto-track's gate set, and
  each file they still find is under "Left unchanged" with its reason; a stored pipeline with `entities` or `tracks` is
  refused with the older-pipeline wording (`apps/forge/cli/OlderPipelineRefusal.spec.ts` gains the case); tracks, a
  tracker in a folder and a gate that runs in a folder still work; the frozen table of 0.C holds with no amendment (its
  stage 0.E row: none); `ForgeCompatibilityRegistry.spec.ts` and the parity specs pass; Gaia's supported-forge check
  gives no warning; `bun run verify` is green.
- Tests: the specs of the list, removed with their module or changed with it; the older-pipeline case; the frozen
  table of 0.C; the frozen problem tables retaken with their reason.

## 3. Stage 1: the order

Stage 1 runs on two lines that meet at 1.G. Forge's line is a spine: 1.B's types are read by every other forge package,
the store and the domain's records change together, and the commands need both. 1.E closes the spine: it moves the last
readers and removes the old record (section 1). Gaia's parts (1.H) do not touch forge and start at once.

| Group | Packages, in parallel | Cut from | When it starts |
| --- | --- | --- | --- |
| 1 | 1.B, 1.H | S0 | at once |
| 2 | 1.C, 1.E, 1.F | S1-B | when 1.B is merged (1.H goes on) |
| 3 | 1.D | S1-C | when 1.C is merged and 1.E's lines for `Board.ts` and `Bouncer.ts` are written (1.E and 1.F go on) |
| 4 | 1.G | S1-H | when 1.E, 1.F and 1.H are merged |
| 5 | 1.I | S1-G | when 1.G is merged |
| 6 | 1.J | S1-I | when 1.I is merged |

1.E and 1.F start in group 2 on 1.B's types alone. 1.F brings in the run's branch after S1-D to finish its endpoints
of versions and the draft and its command kinds. 1.E brings it in after S1-D for the drive and the end to end spec, and
again after S1-F, before it removes the old record, so no reader of 1.F's is left on it. 1.H's design note is written
and reviewed first, then its build.

**The integrating step merges in this order:** 1.B → S1-B; 1.C → S1-C; 1.D → S1-D; 1.F → S1-F; 1.E → S1-E, then `bun
run verify:forge` green (the specs that the store's change broke pass again); 1.H → S1-H, then `bun run verify:gaia`;
1.G → S1-G; 1.I → S1-I; 1.J → S1-J, then `bun run verify` at the root, and the question to User whether to run `cd
apps/forge && bun run verify:integration`, run only on a yes. After every merge, `bun run typecheck` and `bun run lint`
at the root are green (section 1). Each package brought in the run's branch just before its merge: 1.H brings in S1-E.

**Recordings in stage 1, one at a time:** 1.D's (the install recording with `InstallVersion.ts`, `cli__CommandTable.ts`,
`cli__setup` if a setup verb changes) while it is alone in group 3; then 1.F's (`cli__hephaestus__routes`), then 1.E's
(the git recording and `src__services__lifecycle__GateRun.ts` if they change), after each brought in S1-D; then 1.G's
Gaia recordings from a scratch forge, alone in group 4.

**What stage 1 leaves room for (2.A).** The format version is 6 for the whole run and later stages add fields under it
(1.A choice 10), so 1.B leaves no field of 2.D's out by a closed shape that a later field would break. Stage 2 builds on:
the ticket's `pipelineVersion` (1.D, in the ticket file; 2.D moves it into the ticket's state in the board store);
reading any version by its number, not only the applied one (1.C), since 2.D reads a ticket's storage and own
document from its version; the stable `StepKey` and the `HookId` and `GateId` counters (1.B), which `meta.json` names;
the default `ticketArtifactStorage: 'files'` of 1.A section 5.1 (2.D adds the field); and the store files of
`apps/forge/src/services/tracker/` that 1.C owns now and 2.D owns in stage 2.

**1.A's questions for User.** Stage 1 waits for none: it builds the recommendation of Question 3 (a ticket keeps the
route it started on; 1.D, 1.E) and of Question 6 (forge's fixed model and effort for the product owner, the pipeline
agent and the Assistant; 1.B, 1.D) until User answers. The other five block later stages only.

## 4. Stage 1: the packages

### 1.B Model and validation

- Worktree `.claude/worktrees/1-B`; branch `claude/forge-context-pipeline-eb2941-1-B`; cut from S0. Group 1. Effort
  medium. Build.
- Owns, until S1-B, when every file it owns passes to 1.E (section 1): `apps/forge/src/domain/tracker-model/@types/
  Pipeline.ts`, `@types/PipelineProblem.ts`, `constants/PipelineDefaults.ts`, `utils/PipelineUtil.ts` and new utils
  beside them (among them the one run-order util of 1.A section 9.1, which also derives a hook point's dormancy, and the
  bridge `utils/PipelineBridgeUtil.ts`); in `apps/forge/src/adapters/pipeline/`: `PipelineFile.ts` (it gains the
  validation of a `PipelineDefinition`; today's reading of `pipeline.json` stays for its readers until 1.E removes it),
  `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` with `PipelineProblems.frozen.spec.ts`;
  `@types/StoredRecordProblem.ts` with `apps/forge/src/adapters/pipeline/StoredRecordProblemWording.ts`;
  `apps/forge/src/testing/BoardFixtures.ts` (1.A section 10); the specs of these modules.
- Adds, beside today's `Pipeline` and its parts, which stay unchanged: the types of 1.A sections 3.1, 3.2, 3.5 and 3.6
  that stage 1 runs: `PipelineVersionRecord`, `PipelineDefinition`, `BoardSettingsRecord`, `PipelineDraftRecord` with
  `DraftChange` and `RowReference`, the phases, steps and `StepKey`, `GateDefinition`, `GateStep`, `PrepareStep`,
  `IssuedIdentifiers`; the defaults of 1.A section 5.1, the new refusals and the fixtures of the new record; the bridge,
  which makes today's `Pipeline` from a definition and the board settings. `entities` and `tracks` are gone already
  (0.E). Hooks, Delivers, the approvals' lists, bounds and counts follow in the stages that run them (1.A section 4).
  The new record is whole for stage 1 at S1-B: 1.C, 1.D and 1.F can change no file of 1.B's after it.
- Takes: nothing.
- Hands: to 1.C, 1.D, 1.E and 1.F, the list of new exports and the old exports each replaces
  (`lines/1-B-to-spine.md`), so their files follow; to 1.D, the new refusal codes that reach a command, for
  `apps/forge/docs/reference/refusals.md`.
- Decisions: [38], [42], [43], [48], [50], [90], [91], [93], [96] for an empty name or command and for both
  thresholds under 1, [97], [103], [107] for the network of gates and prepare steps, [108], [121], [163] (Question 6's
  recommendation), [172]. The thresholds' and the gates' network refusals correct the handoff's "Not in this package"
  (1.A section 9.2, 1A-C11).
- Done when: a spec states each refusal of 1.A sections 9.2 and 9.3 marked 1.B as a claim, with its allowed twin, and
  each default of 1.A section 5.1; names repeat as [103] says, a gate identified by its `GateId`; the phase hash still
  makes a green stale only for what changes a gate run; the bridge's spec maps each field as 1.A section 6
  says, backwards; `FrozenPipelineProblems.json` is retaken with its reason; every
  reader of `Pipeline` compiles unchanged; `bun run typecheck` and `bun run lint` green at the root on every commit
  (section 1).
- Tests: one case per refusal and per allowed twin; the defaults; the run-order util; the frozen problems table.

### 1.C Store: versions, the draft, the board settings

- Worktree `.claude/worktrees/1-C`; branch `claude/forge-context-pipeline-eb2941-1-C`; cut from S1-B. Group 2. Effort
  medium. Build.
- Owns: in `apps/forge/src/adapters/pipeline/` the files 1.B does not own, but for the setup record's (section 5):
  the new `PipelineVersionFileIngestion.ts`, `PipelineVersionFileWriter.ts`, `PipelineDraftFileIngestion.ts`,
  `PipelineDraftFileWriter.ts`, `BoardSettingsFileIngestion.ts`, `BoardSettingsFileWriter.ts`; `GateProfilesFile.ts`
  with `FrozenGateProfilesProblems.json` and `apps/forge/src/domain/tracker-model/@types/GateProfile.ts` (re-keyed by
  `gateId`, `fromDraft`, a new format of `gate-profiles.json`, 1.A section 8); `ConstitutionSourcesFile.ts`; in
  `apps/forge/src/services/tracker/`: `LocalStoreLayout.ts`, `constants/LocalStoreFiles.ts`, `TrackerPipeline.ts`,
  `TrackerReader.ts`, `@types/BoardRecords.ts`; `apps/forge/src/domain/tracker-model/BoardRecords.ts` (section 5);
  `apps/forge/src/services/store/`; `apps/forge/architecture/StoreBoundary.spec.ts`;
  `apps/forge/cli/OlderPipelineRefusal.spec.ts`; `apps/forge/cli/testing/CutoverSmoke.ts` (it writes `pipeline.json`
  by hand); `apps/forge/src/adapters/progress/ProgressFileProblemWording.ts`,
  `utils/ProgressFileValidationUtil.ts` and `FrozenProgressFileProblems.json`, whose words name `pipeline.json`. At
  S1-C, the files it names in `lines/1-C-to-1-E.md` pass to 1.E.
- The old record beside the new (section 1): `BoardRecords.ts` gains the versions, the draft and the board settings,
  and keeps `pipeline` of today's type, filled by 1.B's bridge from the applied version and the board settings.
- Takes: 1.B's export list (`lines/1-B-to-spine.md`).
- Hands: to 1.D (`lines/1-C-to-1-D.md`), the store's calls and the records' change flags that the moves write through:
  write version N+1 and remove the draft in one hold, write and remove the draft, write the board settings, and Apply's
  removal of `pipeline.json` and every version file over an unreadable pipeline (1.A section 2); to 1.F, the call that
  lists the versions and reads one by its number; to 1.E (`lines/1-C-to-1-E.md`), the files and lines that keep
  the old record (at least `BoardRecords.pipeline` and its filling in `TrackerReader.ts`), and its own specs that pass
  only once 1.E has moved a file.
- Decisions: [46], [58], [92], [110], [132]; 1.A section 2 and section 3.7 (every version stays readable while a ticket
  names it).
- Done when: `apps/forge/src/services/store/BoardStore.contract.spec.ts` covers reading the applied version (the highest
  number), reading an earlier version by its number, the draft's survival of a restart, the board settings, and a
  refused older file (`pipeline.json`, a version of a lower format, a draft of another definition format); a malformed
  version file is a verdict, never a throw; `StoreBoundary.spec.ts` holds with `pipeline-draft\.json`,
  `board-settings\.json`, `pipeline-versions` and the new ingestion classes; `bun run typecheck` and `bun run lint`
  green at the root on every commit (section 1).
- Tests: an ingestion spec and a writer spec per record; `OlderPipelineRefusal.spec.ts` extended; the gate profiles'
  frozen table retaken with its reason.

### 1.D The draft's moves, the commands and the CLI

- Worktree `.claude/worktrees/1-D`; branch `claude/forge-context-pipeline-eb2941-1-D`; cut from S1-C. Group 3. Effort
  medium. Build.
- Owns: `apps/forge/src/domain/tracker-model/@types/PipelineSetup.ts`, `PipelineSetupRecord.ts`,
  `PipelineSetupDraftEdits.ts`, `PipelineSetupApplies.ts`, `PipelineSetups.ts`, `utils/PipelineDraftEditUtil.ts`,
  `utils/PipelineChangeUtil.ts`, `utils/PipelineSetupUtil.ts`, `constants/PipelineSetupVocabulary.ts`,
  `@types/PipelineSetupProblem.ts`; `@types/BoardChanges.ts`; `Board.ts`; `BoardRefusal.ts` and its wording;
  `TrackerChanges.ts`; `@types/LogRecord.ts` and `constants/LogRecordSchema.ts` with
  `apps/forge/src/adapters/log/FrozenLogProblems.json`; `@types/Ticket.ts` and `apps/forge/src/adapters/tickets/`
  (`TicketFileWriter.ts`, `TicketFileIngestion.ts`, `TicketFileProblemWording.ts`, `FrozenTicketProblems.json`; 1.A
  section 3.7); `apps/forge/src/adapters/pipeline/PipelineSetupFile.ts` with `FrozenPipelineSetupProblems.json`
  (section 5); `apps/forge/src/adapters/pipeline-setup/SetupPayloadSchemas.ts`; `apps/forge/src/shared/@types/
  ControlCommand.ts`; `apps/forge/src/services/control/`; `apps/forge/cli/pipeline/`, `apps/forge/cli/gates/`,
  `apps/forge/cli/CommandTable.ts`, `apps/forge/cli/HelpText.ts`; `apps/forge/cli/constants/InstallVersion.ts` with
  `apps/forge/cli/FrozenInstalledSurface.json`, `apps/forge/cli/adoption/FrozenClaudeInstall.json` and the install
  recording; `apps/forge/src/testing/ExamplePipelineAgent.ts`; the installed files that name `pipeline.json` or a verb
  that changes (`apps/forge/resources/templates/Reference.md`, `PipelineAgentBrief.md`,
  `apps/forge/skills/agent-po/SKILL.md`, `apps/forge/skills/agent-pipeline/SKILL.md`); the documents
  `apps/forge/docs/cli.md`, `apps/forge/docs/reference/refusals.md`, `apps/forge/docs/glossary.md`,
  `apps/forge/docs/operations/getting-started.md`, `runbook.md`, `running-a-board.md`; `.claude/rules/forge.md`; the
  recordings `cli__CommandTable.ts`, `src__services__hephaestus__InstallChangeWatch.ts` and `cli__setup`. At S1-D,
  the files it names in `lines/1-D-to-1-E.md` pass to 1.E.
- The old record beside the new (section 1): `Board.ts` gains 1.E's accessors and keeps `pipeline()`, which returns
  the bridged `Pipeline`; an export of the setup record that a file of 1.E's reads (the draft's old fields) stays
  beside its replacement.
- Takes: 1.B's export list and refusal codes; 1.C's store calls (`lines/1-C-to-1-D.md`); 1.E's lines for `Board.ts` and
  `Bouncer.ts` (`lines/1-E-to-1-D.md`), written before 1.D is cut.
- Hands: to 1.F (`lines/1-D-to-1-F.md`), the closed shape of each edit kind of 1.A section 8 and the command kinds of
  `ControlCommand.ts` (edit, update, discard, roll back), which the contract's command reader relays; to 1.E
  (`lines/1-D-to-1-E.md`), the files and lines that keep the old record (at least `Board.pipeline()`), and its own
  specs that pass only once 1.E has moved a file.
- Decisions: [43], [58], [92], [109], [110], [132], [144], [163] (D11a: no Undo of one edit; D16), [164]; 1.A sections
  2, 3.6, 3.7 and 8; Question 3's recommendation.
- Done when: the handoff's 1.D "Done when": an update makes version N+1, records who applied it and how, and logs it; a
  rollback applies an earlier version as the next, drops the draft and changes no board artifact [132]; a discard drops
  the draft and counts its changes as [109] says; a `gate` verb edits the draft and applies it as the next version,
  recorded as applied from the command line, and no verb writes the applied pipeline directly [144]; a `gate` verb on a
  board with no version makes version 1 as 1.A section 2 says, so 0.C's variants still set up; a name more than one gate
  holds is refused (`names-more-than-one-gate`); a ticket records `pipelineVersion` at its filing and a ticket file
  without it is refused as older; each edit kind has its closed shape; the draft has left the setup record, whose
  format version rises; `INSTALL_VERSION` is raised and the install recording retaken; `bun run typecheck` and `bun run
  lint` green at the root on every commit (section 1).
- Tests: control specs per command and per edit kind; `apps/forge/cli/CommandTable.spec.ts`,
  `apps/forge/cli/HelpText.spec.ts`, `cli/InstalledSurface.spec.ts`; the ticket file's ingestion; the frozen tables of
  logs, tickets, the setup record and what is installed retaken with their reasons.

### 1.E The readers of the pipeline

- Worktree `.claude/worktrees/1-E`; branch `claude/forge-context-pipeline-eb2941-1-E`; cut from S1-B. Group 2. Effort
  medium (the handoff marks no effort; it is the stage's largest package, so the workflow may split its readers by
  folder among subagents inside the one worktree; they commit nothing, and 1.E commits when the root typechecks and
  lints). Build; the stage's spine, and the package that closes it (section 1).
- Owns: `apps/forge/src/domain/tracker-model/Playbook.ts`; every file of 1.A's reader list (section 10, both searches)
  with owner 1.E, 87 files, among them `LaunchSettings.ts`, `InstructionFiles.ts`, `JobPipelines.ts`, `Airlocks.ts`,
  `MergedTreeGating.ts`, `MainMergeRounds.ts`, `AgentChildLaunch.ts`, `WorkerProfiles.ts`, `JobSandbox.ts`,
  `GateRun.ts`, `GateLineRun.ts`, `ReviewOutcome.ts`, `PipelineSetupChecks.ts`, `MergeQueueMarks.ts`,
  `TicketForecasts.ts`, `apps/forge/src/adapters/gate-manifest/`; given here: `apps/forge/cli/StatusDocuments.ts`,
  `apps/forge/src/adapters/gate-outcome/UnreadablePipelineGate.ts` with the gate-outcome, gate-manifest and job-start
  frozen problem tables, `apps/forge/src/testing/RecordedGitScenarios.ts`; the stage's end to end spec, a new file
  beside `apps/forge/cli/hephaestus/HephaestusDrivePass.spec.ts`, with its `*.integration.spec.ts` twin and
  `apps/forge/src/testing/DrivePassHarness.ts`; `apps/forge/cli/testing/BuildJobDrive.ts`,
  `HephaestusBuildJob.frozenRoute.spec.ts`, `HephaestusBuildJob.spec.ts`, `FrozenOneTicketRoute.json` (amendments, none
  expected) and `FrozenRootTrackerGitCalls.json` (1.A section 10, CROSS-4); the git recording and
  `src__services__lifecycle__GateRun.ts` if they change;
  `apps/forge/docs/development/architecture-tests-and-testing.md` (names the end to end spec).
- Owns next, as each package before it is merged (section 1): from S1-B every file of 1.B, `Pipeline.ts` among them,
  with the bridge and `FrozenPipelineProblems.json`; from S1-C the files of 1.C named in `lines/1-C-to-1-E.md`; from
  S1-D the files of 1.D named in `lines/1-D-to-1-E.md`, `Board.ts` among them. It changes each only after its branch
  holds that commit.
- Takes: 1.B's export list; the lines of 1.C, 1.D and 1.F to 1.E; after S1-D and again after S1-F, the run's branch.
- Hands: to 1.D, its lines for `Board.ts` and `Bouncer.ts` (`lines/1-E-to-1-D.md`), first, before 1.D is cut: the
  accessors the readers call (the applied definition or none, a ticket's version by its `pipelineVersion` as 1.A
  section 3.7 reads it, the board settings).
- Decisions: [43], [47]; 1.A section 6 (today's fields in the new record) and section 3.7; Question 3's
  recommendation.
- Order inside the package: the lines to 1.D first; the readers on 1.B's types during group 2, as far as its branch
  lets them; after S1-D merged in, the readers on `Board.ts`'s new accessors, the drive of 0.C's variants through the
  draft (`set-review-phase`, `save-agent-step`, applied by `pipeline update`) and the Assistant through the board
  settings, and the specs that write `pipeline.json`; then the end to end spec; last, after S1-F merged in, the removal
  of the old record: today's types in `Pipeline.ts`, the bridge, today's reading of `pipeline.json` with its problems
  and wording (`FrozenPipelineProblems.json` retaken with its reason), `BoardRecords.pipeline`, `Board.pipeline()` and
  whatever else 1.C's and 1.D's lines name. Every commit green (section 1).
- Done when: the old record is gone, so the typecheck fails at any reader that kept it; the frozen table of 0.C holds
  with no amendment; both searches of 1.A section 10 find no file without an owner and no reader of a field the new
  record no longer has; the specs that the lines of 1.C, 1.D and 1.F name pass; the end to end spec passes on the merged work
  of 1.B, 1.C and 1.D: a board's pipeline edited as a draft and updated to version 2, a ticket from committed to
  delivered on it, and a rollback that makes version 3 with version 1's content; `bun run verify:forge` is green on its
  branch before the merge and at S1-E.
- Tests: the end to end spec and its twin; the readers' own specs; the frozen route table.

### 1.F Contract and forge's mappers

- Worktree `.claude/worktrees/1-F`; branch `claude/forge-context-pipeline-eb2941-1-F`; cut from S1-B. Group 2. Effort
  medium. Build.
- Owns: `packages/forge-contracts/`; `apps/forge/src/adapters/board-document/`,
  `apps/forge/src/adapters/board-commands/`; `apps/forge/cli/hephaestus/routes/` (`HephaestusRoutes.ts`,
  `BoardStateReader.ts`, `CommandRoute.ts`); `apps/forge/src/services/hephaestus/BoardDocumentAssembly.ts`,
  `apps/forge/src/services/hephaestus/BoardState.ts` (given here: it holds the stored pipeline's text),
  `apps/forge/src/services/hephaestus/testing/BoardStateFixture.ts`;
  `apps/forge/src/services/render/PipelineFlowGraph.ts`, `PipelineFactsAssembly.ts`; `apps/forge/src/domain/tracker-model/@types/PipelineFacts.ts`;
  `apps/forge/src/shared/constants/HephaestusApiContracts.ts`; `apps/forge/docs/reference/hephaestus-api.md`; the
  recording `cli__hephaestus__routes`.
- Adds: the pipeline's definition in the board document at the board's path version (0.E's, absorbed); an endpoint for
  the list of versions and one for a version; one for the draft with its count of changes; the command kinds that edit
  the draft (1.A section 8), update, discard and roll back.
- Additive, as Gaia reads the contract (section 1): every commit typechecks Gaia too, and Gaia's files are 1.G's,
  which starts at S1-H. So a document or field that Gaia reads keeps its type and is filled from the new record; the
  new ones come beside it; 9.A removes what is left. Its own mappers read only the new record, so 1.E can remove the
  old one. Where an addition alone breaks a Gaia file (an exhaustive map over a union that grows), 1.F writes the
  smallest change that compiles in that file, which is 1.F's until S1-F and 1.G's after, and names it in
  `lines/1-F-to-1-G.md`.
- Takes: 1.B's export list; 1.C's call for versions (`lines/1-C-to-1-F.md`); 1.D's edit shapes and command kinds
  (`lines/1-D-to-1-F.md`); after S1-D, the run's branch.
- Hands: to 1.G, the list of new and changed endpoints with their path versions, and any Gaia file it changed
  (`lines/1-F-to-1-G.md`); to 1.E (`lines/1-F-to-1-E.md`), its own specs that pass only once 1.E has moved a file.
- Decisions: [58], [92], [109], [110], [132]; the contract rules of the handoff's section 6.
- Order inside the package: the contract's types and the definition's mapping during group 2; the versions, the draft
  and the command kinds after S1-D.
- Done when: each new endpoint has a route and a registry entry at its version; `ForgeCompatibilityRegistry.spec.ts`
  and the parity specs pass; the applied version is read from the stored versions, not counted from the log; no file
  names a client; no file of its own reads today's `Pipeline`; `bun run verify:gaia` green; `bun run typecheck` and
  `bun run lint` green at the root on every commit (section 1).
- Tests: the mappers' specs; `BoardDocumentAssembly.spec.ts`; the routes' specs and recording.

### 1.G Gaia's server

- Worktree `.claude/worktrees/1-G`; branch `claude/forge-context-pipeline-eb2941-1-G`; cut from S1-H. Group 4. Effort
  medium. Build.
- Owns: `apps/gaia/src/lib/forge-client/`, `apps/gaia/src/adapters/forge-api/`, `apps/gaia/src/shared/@types/board/`,
  `apps/gaia/src/adapters/page-api/`, `apps/gaia/src/features/page-server/routes/`, `apps/gaia/page/@types/board/`,
  `apps/gaia/page/board/api/`, `apps/gaia/src/shared/constants/`, `apps/gaia/src/testing/recordings/`,
  `apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md`, `.claude/rules/gaia.md`; a Gaia file 1.F
  changed holds 1.F's change until S1-F (`lines/1-F-to-1-G.md`).
- Page types stay additive: every page type a view of today reads is kept, filled from the new documents, so the old
  Pipeline tab still compiles and paints until 1.I and 1.J replace it; 9.A removes what is left.
- Takes: 1.F's endpoint list; 1.H's line for rule 10 of `.claude/rules/gaia.md`, fixed by [98] and [171] and so known
  now: the count pill's orange number and white on the dark primary button at 3.86:1 are admitted beside the primary
  button's 3:1.
- Hands: to 1.I, the page types of the definition, the versions and the draft (`lines/1-G-to-1-I.md`).
- Decisions: [58], [110], [132], [98], [171] for the rule's line.
- Done when: the handoff's 1.G "Done when": `SUPPORTED_FORGE_VERSION` is forge's current version; every forge recording
  at the newest install version (the five `hephaestus-fetch-*`, and one per new endpoint) is taken again from a scratch
  forge; `.claude/rules/gaia.md`, "Boundaries", names each, which `apps/gaia/architecture/ForgeRecordingsListed.spec.ts`
  holds; the four recordings of older install versions are retaken only where their boundary changes; the
  supported-forge check gives no warning; `bun run verify:gaia` is green.
- Tests: a fetch and a recording spec per new endpoint; the mappers' specs.

### 1.H The shared parts and the tokens

- Worktree `.claude/worktrees/1-H`; branch `claude/forge-context-pipeline-eb2941-1-H`; cut from S0. Group 1. Effort
  medium. Design, then build: the note `1H-shared-parts-and-tokens.md`, reviewed adversarially, before any code. D19 is
  settled: the phase bar and wash values, the selection on `--signal` and the count pill's exception go into
  `apps/gaia/docs/design/components.md` [163].
- Owns: `apps/gaia/page/styles/board/tokens.css`; `apps/gaia/page/styles/board/pipeline.css` until 1.I takes it at S1-H;
  new part files under `apps/gaia/page/board/views/pipeline/` (a `parts/` folder, so 1.I's `view` and 1.J's `edit` never
  share a file with it); `apps/gaia/docs/design/components.md`; `apps/gaia/architecture/StyleContract.spec.ts`;
  `apps/gaia/page/lib/design-system/` for a part its `CONSTITUTION.md` admits, with its story, and its
  `styles/tokens.css`, whose dark theme becomes the dark mapping [141]; the "Deviations" of
  `apps/gaia/docs/design/pipeline.md` for the argued deviations of its parts (then 1.I's, then 1.J's).
- Takes: nothing.
- Hands: to 1.G, the line for rule 10 (above); to 1.I and 1.J, the parts and their props (`lines/1-H-to-1-I.md`).
- Decisions: [59], [60], [61], [98], [141], [163], [171]; spec: "Shared parts", "Deviations from the guidelines";
  `apps/gaia/docs/design/dark-mapping.md`.
- Done when: the handoff's 1.H "Done when": `StyleContract.spec.ts` holds every new pair in both themes, the count pill
  and the dark primary button admitted by name; every screen of Gaia paints with the new dark theme; each part has a
  spec that reads its role, name and state; each library part has a story; the argued deviations are listed;
  `bun run verify:gaia` is green.
- Tests: `.dom.tsx` specs per part; the stories; `StyleContract.spec.ts`.

### 1.I View mode, an earlier version, the rollback, the help panel

- Worktree `.claude/worktrees/1-I`; branch `claude/forge-context-pipeline-eb2941-1-I`; cut from S1-G. Group 5. Effort
  medium. Build.
- Owns: a `view` folder under `apps/gaia/page/board/views/pipeline/`; at that folder's root `PipelineView.tsx`,
  `PipelineViewModel.ts`, `PipelinePage.tsx`, `FlowWorkspace.tsx`, `PipelinePanel.tsx`, `PipelinePreferencesContext.ts`,
  `UseResizablePanelWidth.ts` and, given here, `ProfileLogFollowerContext.ts`, with their specs; given here, the old
  tab's `flow/` and `gates/` folders, which the view replaces; `apps/gaia/page/styles/board/pipeline.css` from S1-H;
  `apps/gaia/page/testing/ArtboardScreens.tsx`, `PipelineDocumentArtboards.tsx`, `apps/gaia/page/Screens.visual.spec.ts`;
  `apps/gaia/page/board/testing/PipelineFixture.ts`; the "Deviations" of `pipeline.md` from 1.H. All but `view`,
  `flow/` and `gates/` pass to 1.J at S1-I.
- Takes: 1.G's page types; 1.H's parts.
- Hands: nothing; 1.J takes the files.
- Decisions: [59], [69], [103], [110], [111], [132]: an earlier version shows that pipeline, not the documents as they
  were then.
- Done when: the handoff's 1.I "Done when": PV1, PV2, PV5, PV6, PV8 and SU7's view; each control of spec: "View mode"
  does what its table says; each state without an artboard that belongs here is covered; the screens paint in light
  and dark; `bun run verify:gaia` is green.
- Tests: `.dom.tsx` specs per control; the painted screens in `ArtboardScreens.tsx`, keyed by the specification's marks.

### 1.J Edit mode's frame

- Worktree `.claude/worktrees/1-J`; branch `claude/forge-context-pipeline-eb2941-1-J`; cut from S1-I. Group 6. Effort
  medium. Build.
- Owns: an `edit` folder under `apps/gaia/page/board/views/pipeline/`; from S1-I what 1.I owned outside `view`,
  `flow/` and `gates/`; given here, the old tab's `dialogs/` and `editing/` folders, which edit mode replaces.
- Not 1.J's, nor any stage 1 package's: `setup/`, `apply/`, `agent-panel/`, `agent/` and `live/` under the pipeline
  folder. 1.G keeps their page types, so they need no change; 8.E rebuilds the setup, 9.A removes what was replaced.
- Takes: 1.G's page types (through 1.I); 1.H's parts.
- Decisions: [58], [92], [97], [109]; spec: "When the primary buttons are enabled".
- Done when: the handoff's 1.J "Done when": PE1, PE2, PE4 without hooks, PE6's footer, PE7; each switch and phase setting
  changes the draft by one command and shows the row's state; "Update pipeline" and "Discard changes" are enabled as the
  specification says; "Discard N changes?" counts as [109]; the draft is still there after a reload; no control is
  offered for a setting that stage 1 does not run; `bun run verify` is green at the root.
- Tests: `.dom.tsx` specs per control; the painted screens PE1, PE2, PE4 and PE7 in both themes.

## 5. Owners this cut gives or changes

**Changed from a note or the handoff, argued:**

- `apps/forge/src/domain/tracker-model/BoardRecords.ts`: 1.C's, not 1.D's (1.A section 10 marked it 1.D "argued"). It
  holds the records the store reads and the flags by which a hold writes them (`pipelineChanged`,
  `pipelineSetupChanged`, `BoardRecords.ts:64-68`), and `TrackerReader.ts` builds it. 1.C runs before 1.D and adds the
  versions, the draft and the board settings there, so it must own it. 2.A section 12 already counts it among 1.C's
  files of stage 1.
- `apps/forge/src/adapters/pipeline/PipelineSetupFile.ts`, `FrozenPipelineSetupProblems.json` and
  `@types/PipelineSetupProblem.ts`: 1.D's, not 1.C's (the handoff's 1.C "Owns", 1.A section 10). The draft leaves the
  setup record in 1.D's domain change of `PipelineSetup.ts`, and the record's ingestion must follow its type in the same
  commit; 1.C runs first and would have to read a type that has not changed yet.
- The files that hold the old record pass to 1.E when their package is merged: every file of 1.B at S1-B,
  `Pipeline.ts` among them (the handoff names 1.B its one owner in stage 1); the files 1.C names in
  `lines/1-C-to-1-E.md` at S1-C; the files 1.D names in `lines/1-D-to-1-E.md` at S1-D, `Board.ts` among them (the
  handoff: 1.D). Each is a sequential owner, as `pipeline.css` passes from 1.H to 1.I to 1.J; no two packages own a
  file at once. The type cannot change in place, since every commit must typecheck (section 1); so the old record
  stays beside the new until its last reader moves, and 1.E moves the last readers.
- A Gaia file that 1.F's additive contract change still breaks: 1.F's until S1-F, then 1.G's (1.F).

**Given here, as no package of the handoff names them:** 0.E's `.claude/rules/skills.md`, `@types/Track.ts`,
`SupportedForgeVersions.ts` and the hot files the search does not find; 1.C's `CutoverSmoke.ts`,
the progress file's wording, validation and frozen table, `ConstitutionSourcesFile.ts`; 1.D's `BoardRefusal.ts`,
`@types/Ticket.ts`, `apps/forge/src/adapters/tickets/`, the installed files, the forge documents
listed in its entry and the recordings `cli__CommandTable.ts` and `cli__setup`; 1.E's `StatusDocuments.ts`,
`UnreadablePipelineGate.ts`, `RecordedGitScenarios.ts`, the build job drive and specs (1.A CROSS-4), the gate-outcome,
gate-manifest and job-start frozen tables, `architecture-tests-and-testing.md`; 1.F's `BoardState.ts`; 1.I's
`ProfileLogFollowerContext.ts`, `flow/`, `gates/`, `PipelineDocumentArtboards.tsx`, `Screens.visual.spec.ts`; 1.J's
`dialogs/` and `editing/`; the "Deviations" of `pipeline.md`, 1.H then 1.I then 1.J.

**1.A's reader list is whole.** Its 118 files of the first search and 27 of the second each have an owner: 1.B 5;
1.C 5 (4 and `TrackerPipeline.ts`, less `PipelineSetupFile.ts`, plus `BoardRecords.ts`); 1.D 28 (26, less
`BoardRecords.ts`, plus `PipelineSetupFile.ts`, `JobControls.ts`, `TicketControls.ts`); 1.E 87 (66 and 21); 1.F 10
(8 and 2); 0.E 10 (9 and 1), removed or handed on as 1.A section 10 says. A file marked "0.E first" that keeps another
import after 0.E stays with the owner 1.A names.

**The hot files in stage 1.** Each has the owner of the handoff's table, but where the old record passes to 1.E
(above): `Pipeline.ts` and its validation 1.B, then 1.E from S1-B; `Playbook.ts` 1.E; `Board.ts` 1.D, then 1.E from
S1-D; the draft's edit files, the command files, `apps/forge/docs/cli.md`, `.claude/rules/forge.md`, the log's types,
`InstallVersion.ts` with the two frozen tables of what is installed and the install recording 1.D (a draft's edit file
that keeps an old export for 1.E passes too, if 1.D's lines name it); the contract's files and `HephaestusRoutes.ts` 1.F; Gaia's document files, `.claude/rules/gaia.md`
and Gaia's recordings 1.G; `pipeline.css` 1.H, then 1.I, then 1.J; `ArtboardScreens.tsx` and `PipelineFixture.ts` 1.I,
then 1.J.

**The frozen tables and the recordings in stage 1**, each with one owner, taken last in its package: forge's
`FrozenPipelineProblems.json` 1.B, then 1.E when it removes today's problems; `FrozenGateProfilesProblems.json`,
`FrozenProgressFileProblems.json` 1.C;
`FrozenLogProblems.json`, `FrozenTicketProblems.json`, `FrozenPipelineSetupProblems.json`, the two of what is installed,
the install recording, `cli__CommandTable.ts`, `cli__setup` 1.D; `FrozenGateRunManifestProblems.json`,
`FrozenMergedTreeGateOutcomeProblems.json`, `FrozenJobStartProblems.json`, `FrozenStepVerdictProblems.json`,
`FrozenDraftProblems.json`, `FrozenOneTicketRoute.json`, `FrozenRootTrackerGitCalls.json`, the git recording,
`src__services__lifecycle__GateRun.ts` 1.E; `cli__hephaestus__routes` 1.F; Gaia's recordings 1.G. A table that no
change of its package moves is not retaken.

**Left without an owner:** nothing that stage 0 or stage 1 is known to change. The Gaia folders `setup/`, `apply/`,
`agent-panel/`, `agent/` and `live/` have no owner in stage 1 on purpose: no stage 1 package changes them.

## Review

- ORCH-1 blocking: the red window broke the pre-commit hook; fixed: 1.B adds the new record beside today's `Pipeline`
  with a bridge, every package adds beside and brings in the run's branch before its merge, and 1.E moves the last
  readers and removes the old record, taking 1.B's files at S1-B and the named files of 1.C and 1.D at S1-C and S1-D.
