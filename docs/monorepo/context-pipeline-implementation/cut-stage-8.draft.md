# The cut of stage 8, draft

The packages of stage 8, setting up a board, each with its worktree, branch, dependencies, files and checks, for the
workflow that builds it (`workflows/context-pipeline-stages.js`). Stage 7 has no package in this run (decision [154]).
This draft was written on the branch `claude/forge-context-pipeline-eb2941-cut-8` while stage 6 builds, against the
run's branch at `5ca98df1b` (C6 of `cut-stage-6.md`, no stage 6 package merged yet). It is made final at stage 6's
close: every claim marked *(stage 6)* rests on a file a stage 6 package may still change, and section 8 lists them so
the final cut checks them fast.

The packages and their goals are the handoff's section 7, stage 8, with decisions [174] to [183]. The design they build
on is [`1A-pipeline-record.md`](1A-pipeline-record.md): section 2 for the setup record and Apply's store writes, section
3.6 for the one draft of purpose `setup`, section 5 for the defaults; with
[`6A-instructions.md`](6A-instructions.md) section 11 for the setup record's per-role keys and the pipeline agent's text,
and [`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md) section 6 for the board's documents that Apply commits.
The screens are `apps/gaia/docs/design/pipeline.md`, "Setting up a board (SU0 to SU7)", "The agent's panel" and "Rules",
with `dark-mapping.md`. No package of the stage is design only, and none writes a note first: the handoff marks every
package of stage 8 "build", and its questions are settled by [139] (five steps), [163] (D11 for the `advise` mode, D20
for the proposed Context) and [174] to [183]. Section 1 of [`cut-stage-0-1.md`](cut-stage-0-1.md), "How every package
runs", binds this stage and is not repeated. Where this cut and section 2 of `docs/monorepo/context-pipeline.md` or the
specification differ, they win and the cut is corrected. Where this cut gives a file a different owner from a note, the
handoff or a leftovers file, it says so and argues it (section 5).

**Decision [183] in this stage.** No package of stage 8 adds an agent that works on the code. The pipeline agent reads
a detached snapshot of the main line, and Customs refuses any change it makes there (`PipelineAgentSessions.ts`,
`Customs.pipelineAgent.spec.ts`); Apply's commit is an Airlock job of kind `constitution-commit` with no agent
(`ConstitutionCommitAirlock.ts`). So no launch of the stage is given gates, and 4.E's function (`NextGateStepUtil.ts`,
`JobNextGateSteps.ts`, `cli/hephaestus/NextGatesText.ts`) is unchanged. What the stage changes is its input: a gate
step's switch and its placements edited in the setup's draft reach no agent until Apply stores version 1, and from then
4.E's function reads version 1's placements like any version's (*(stage 6)*: 6.C reads the switches there). The
pipeline agent's benchmark and `pipeline check` run gates to measure them, never as a definition of done.

**The stage's "End to end" specs** (handoff, stage 8): a default spec that walks a setup from an empty board to "Apply
pipeline", which makes one commit and version 1, and one that comes back to a setup left at its third step. **8.C owns
both, with their integration twins and `DrivePassHarness.ts`, writes them on the merged work of 8.A, and they must pass
at S8-C and at the stage's end** (section 2).

## 1. What changed since the handoff was written

The handoff's stage 8 was written before stages 0 to 6 were built. This draft follows the code at `5ca98df1b`:

- **The setup record is today's, unchanged since stage 0.** `<data>/pipeline-setup.json`,
  `PIPELINE_SETUP_FORMAT_VERSION` 5 (`src/domain/tracker-model/@types/PipelineSetup.ts`), with the steps `agent`,
  `billing`, `research`, `constitution`, `design` and `apply` (0.E took `entities` out), the modes `setup`, `update` and
  `advise`, the agent chosen before the billing (Gaia's requirement V14, met in forge 4.3), the findings and the
  questions with a subject, `readyToContinue` as the agent's suggestion that "never moves a step", a constitution draft
  (`ConstitutionDraft`) with its SOURCES ticks (`draftedFrom`) and `<data>/constitution-sources.json`
  (`ConstitutionSourcesFile.ts`, `FrozenConstitutionSourcesProblems.json`), and **the setup's draft**: `draft: Pipeline
  | null` (today's old record), its typed `edits` with Undo and `draftRevision`.
- **The setup's draft has not left the setup record** (`stage-1-leftovers.md` item 1, `lines/1-D-unowned.md` item 10,
  `reviews/1-D.md` 1.D-R3-1). The one draft `<data>/pipeline-draft.json` already has `purpose: 'edit' | 'setup'`
  (`PipelineDraftPurpose`, `@types/Pipeline.ts`; the contract's `PipelineDraftPurposeDocument`), but nothing writes a
  draft of purpose `setup` outside a spec fixture. Edit mode, the `gate` verbs and the Pipeline tab use the one draft; a
  `gate` verb beside an open setup record applies a version, and the setup's Apply then refuses `pipeline-moved`
  (`run-readings.md`, 1.D). So the old `Pipeline` type, `PipelineFromDefinitionUtil.pipelineOf`, `setupShapeOf` and
  `PipelineUtil.minimalPipelineOf` still serve the setup record (`stage-1-leftovers.md` item 2,
  `lines/1-F-unowned.md` item 5).
- **The setup's own payloads** (`src/adapters/pipeline-setup/SetupPayloadSchemas.ts`): `pipeline propose` takes
  `{edits: [{field, value, summary}]}` on the old record's fields (gates, phase orders, prepare steps, the review, the
  constitution's path, the role pairs and their instructions); `pipeline draft-constitution` takes `{markdown,
  sources}`; `pipeline ready <step>` names `research`, `constitution` or `design`.
- **Apply** (`PipelineSetupApplies.ts`) runs in two stages through an Airlock job: `requestApply` refuses
  `setup-question-open`, `setup-step-needs-recheck`, `setup-snapshot-touched`, `constitution-moved`, `constitution-empty`
  and `pipeline-moved`; the second stage commits the constitution (`ConstitutionCommits.commitBoardDocuments`,
  `ConstitutionCommitAirlock.ts`), stores the pipeline through the hold's mapping and records `command-line`
  (`run-readings.md`, 1.D, "The channel a version records"; `stage-1-leftovers.md` item 4). The board document serves
  `applyRefusal`, the verdict `requestApply` would give (`BoardStateReader.applyRefusal.spec.ts`).
- **The board settings before a first version.** `TrackerChanges.ts` still refuses `assistant-`, `tools-`, `agent-` and
  `reach-without-pipeline` while no version is applied (1A section 2: "8.A ... drops them with the setup's walk");
  `PipelineSetups.agent.spec.ts` holds that the open setup record alone takes the agent then.
- **The pipeline agent.** `skills/agent-pipeline/SKILL.md` names the steps `research`, `constitution` and `design`, the
  SOURCES ticks, `advise`, and the `pipeline propose` payload above. Its prompts are
  `resources/prompts/PipelineAgentPrompt.md`, `PipelineAgentResearch.md`, `PipelineAgentConstitution.md`,
  `PipelineAgentDesign.md`, `PipelineAgentCheck.md`, `PipelineAgentMainMoved.md` and `PipelineAgentAdvise.md`, filled by
  `cli/PipelineAgentWording.ts` and the pipeline agent's part of `cli/hephaestus/HephaestusWording.ts` (its `advise`
  branch). `.claude/rules/skills.md` says "Only `pipeline setup`, `pipeline update` and `advise` start one".
  *(stage 6)*: 6.A moves the pipeline agent's brief out of the install (`PipelineAgentBrief.md`, `BuiltInBrief*.md`),
  6.D adds the pipeline agent beside a board document in edit mode (`PipelineAgentSessions.ts`), and 6.G owns
  `skills.md` last.
- **The defaults.** `PipelineDefinitionUtil.defaultDefinitionOf()` is the default of 1A section 5.1 and the base a
  setup's draft starts from; `constants/PipelineDefaults.ts` holds its constants. *(stage 6)*: 6.B adds each agent
  step's Context with the constitution, the ticket's own document of both routes ([174] keeps the one of the route not
  taken dormant) and `plan.md`, the bounds, `readsTheCode` on by default, and the gate steps' switches and counts, 2 by
  default; so most of the handoff's 8.B spec over the proposed pipeline may already hold at stage 6's close.
- **Install.** `INSTALL_VERSION` is 56; *(stage 6)*: 6.A raises it to 57 and 6.M and 6.C retake the tables at 57.
- **The contract.** `@forge/contracts` 7.2.0, forge 7.2, minimum 7.0 (*(stage 6)*: 6.E, 6.L, 6.K and 6.N raise it). The
  board document's `pipelineSetup` (`BoardPipelineSetupDocument` in `@types/BoardPipelineDocuments.ts`) carries the
  record with the six steps, the three modes, `readyToContinue`, the questions, the `edits` and the summary; the command
  kinds `pipeline-setup-start` (the agent required), `-billing`, `-agent`, `-step` (`move: 'continue'` only),
  `-start-over`, `-resume`, `-answer`, `pipeline-constitution-edit` (with `draftedFrom`), `pipeline-update-start`,
  `pipeline-draft-edit`, `-undo`, `-discard` and `pipeline-apply`. The monitor snapshot carries no `pipeline` reading:
  Gaia's requirement V16 is open ("Should"), and the rail knows a setup's step only for the forge it shows.
- **Gaia.** The setup's screens are `apps/gaia/page/board/views/pipeline/setup/` (`AgentStep*`, `BillingStep*`,
  `ResearchStep*`, `ResearchLayers.tsx`, `ScriptRows.tsx`, `ConstitutionStep*`, `ConstitutionEditor*`,
  `SourceChoices.tsx`, `DesignStep*`, `ResumeSummary*`, `SetupWelcome*`, `SetupIntro.tsx`), the agent's choice in
  `views/pipeline/agent/`, the panel in `views/pipeline/agent-panel/`, the step bar `page/board/shell/SetupStepBar.tsx`
  with `HeaderModel.ts` and `PipelineViewModel.ts` (`setupStepsOf`, `stepPositionTextOf`), the rail
  `page/shell/RailModel.ts` with `page/shared/@types/SetupProgress.ts`, and the router `views/pipeline/PipelineView.tsx`.
  The design step opens today's flow editing through `FlowWorkspace.tsx` and `dialogs/` (`lines/1-J-to-9-A.md`).
  *(stage 6)*: 6.J owns `agent-panel/`, the editors and the Board artifacts panel; 6.I the Gates panel; 6.F, 6.J and
  6.O the shared page files and `views/pipeline/edit/`.
- **Decisions 174 to 183 against stage 8.** [174]: the proposed Context names both routes' own documents, the one not
  taken dormant: 8.H's spec. [175]: the proposed reviewers read the code (`readsTheCode` on): 8.H's spec. [176]: a ticket
  keeps its route; no ticket exists before version 1, and a setup again over an unreadable pipeline keeps 1A section 2's
  rule: 8.C. [177]: Apply commits only the files it listed, and a hook removed in the setup's draft leaves no file:
  8.C. [178]: Apply runs the draft's checks of "Update pipeline", an agent hook with no instructions among them: 8.C.
  [179]: the pipeline agent runs on forge's fixed model and effort, and the setup record's per-role model keys go: 8.A.
  [180] to [182]: no case beyond stages 2 to 5. [183]: above.
- **No line is addressed to stage 8 by file name**: no `lines/*-to-8-*.md` exists at `5ca98df1b`. The items of the
  leftovers files and the `lines/*-unowned.md` that name stage 8 or one of its packages are in section 6.

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged, from the run's branch as it is then; packages that
may run at the same time never own the same file. C8 is the run's branch at stage 6's close with the final cut
committed; S8-X names the run's branch after package 8.X is merged.

```
8.A ──► 8.B, 8.C, 8.D
8.D ──► 8.E, 8.F, 8.G
8.E ──► 8.I
8.F ──► 8.I
8.G ──► 8.I
8.H (alone)
```

| Package | Depends on | Cut from | Checks after its merge, beyond typecheck and lint |
| --- | --- | --- | --- |
| 8.A The setup record | none | C8 | `bun run verify:forge`; the end to end specs of stages 1 to 6; the frozen route spec in twenty separate runs |
| 8.H The pipeline a setup starts from | none | C8 | `bun run verify:forge`; the frozen route spec in twenty separate runs |
| 8.B The pipeline agent's text | 8.A | S8-A or later | `bun run verify:forge` |
| 8.C Apply, and the stage's end to end | 8.A | S8-A or later | `bun run verify`; the stage's two end to end specs; the end to end specs of stages 1 to 6; the frozen route spec in twenty separate runs |
| 8.D Contract and Gaia's server | 8.A | S8-A or later | `bun run verify` |
| 8.E Gaia: the setup's frame and the agent's panel | 8.D | S8-D or later | `bun run verify:gaia` |
| 8.F Gaia: Pipeline and Apply | 8.D | S8-D or later | `bun run verify:gaia` |
| 8.G Gaia: Billing, Research and Constitution | 8.D | S8-D or later | `bun run verify:gaia` |
| 8.I Gaia: the setup wired and painted | 8.E, 8.F, 8.G | after all three | `bun run verify` |

**What runs at once.** Two packages start at C8 (8.A, 8.H). As soon as 8.A is in, 8.B, 8.C and 8.D start side by side;
as soon as 8.D is in, 8.E, 8.F and 8.G start beside 8.B and 8.C: up to five packages build at one time. Counted with a
high package as one and a half of a medium one, the longest chain is Gaia's, 8.A, 8.D, 8.E, 8.I (high, medium, high,
high: five and a half); forge's is 8.A, 8.C (high, high: three). At the stage's end, after the last merge, `bun run
verify` and `cd apps/forge && bun run verify:integration` run unasked (`continuation.md` section 4), and a red spec is
fixed before the stage closes.

**Why each edge, and why no shorter graph:**

- **8.A first and alone among the setup's files.** The handoff's 8.A owns the setup record, its file, its problems, its
  controls, `Board.ts`, the command files and the draft's edit files in this stage. Moving the setup's draft into the
  one draft (`stage-1-leftovers.md` item 1), the five steps, Continue by [94], the step left, the agent behind Billing,
  no `advise`, no sources and the board settings before a version all change `@types/PipelineSetup.ts`,
  `PipelineSetupFile.ts` with its one format raise, `PipelineSetups.ts`, `PipelineSetupControls.ts` and
  `SetupPayloadSchemas.ts` together. Split, two packages would raise the record's format twice and run one after the
  other on the same files; one package raises it once (as 5.A and 6.B did for the definition).
- **8.H runs at C8.** The pipeline a setup starts from is `defaultDefinitionOf()` with `PipelineDefaults.ts`; no file of
  8.A's changes it, and its spec needs nothing of 8.A's walk. Cut off the handoff's 8.B, it runs beside 8.A and takes
  nothing off the stage's tail.
- **8.B after 8.A.** The skill and the prompts describe 8.A's verbs and payloads (`pipeline propose` on the draft's edit
  kinds, `pipeline ready pipeline`, no `advise`, no sources), and `cli/PipelineAgentWording.ts`,
  `HephaestusWording.ts`'s pipeline agent part and `.claude/rules/skills.md` pass from 8.A to 8.B: 8.A removes the
  `advise` branch and the sentence that names it; 8.B rewrites the text.
- **8.C after 8.A.** Apply reads the setup's draft from the one draft (8.A), commits the files 8.A's list names, and
  takes `Board.ts`, the command files and the log's types after 8.A. The end to end specs drive 8.A's walk and 8.C's
  Apply; they need neither the pipeline agent's text (8.B: the fake agent sends the verbs) nor the contract (8.D).
- **8.D after 8.A only, not after 8.C.** What Gaia shows of Apply (the files it will commit, where tickets are kept, the
  storage) is the setup's draft as 8.A leaves it: 8.A writes the list of the files Apply commits as a function of the
  draft, and 8.C commits exactly that list. Apply's refusals reach Gaia as forge's sentence in the refusal document,
  whose code is a string (`ForgeRefusalDocument`), so 8.C changes no contract shape. 8.D then runs beside 8.B and 8.C.
- **Gaia's packages depend only on the contract package they read.** 8.E, 8.F and 8.G read 8.D's page types and depend
  on nothing else of the stage; 8.I depends on the three Gaia packages before it for the files it wires and paints.
- **Gaia in three side by side, then one that paints.** The handoff's 8.E is two packages: the frame with the steps
  before Pipeline, and Pipeline with Apply, which hands the frame's package its lines for the three shared files. The
  three shared files (`pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts`) and `Screens.visual.spec.ts`, which
  `.claude/rules/gaia.md` names as the one place every artboard is painted, would make the two run one after the other.
  This cut splits the frame (8.E) from the steps before Pipeline (8.G) and from Pipeline and Apply (8.F); each builds its
  controls with their `.dom.tsx` specs in its own files and hands its classes, fixture entries, artboard entries and its
  place in the router as lines to 8.I, which routes the steps in the frame and paints every setup screen in both themes.
  Each Gaia package's "painted in both themes" is met at S8-I, as 6.I's was met at S6-J (a reading, section 7). With
  8.E running after 8.F, the chain would be 8.A, 8.D, 8.F, 8.E (five and a half too), with one package fewer at a time
  and no painted screen before the last merge either way; three at once is the shorter wall time.
- **No shorter graph was found.** Every Gaia package needs 8.D's page types (the five steps with `pipeline`, what holds
  back Continue, the step left and when, the files Apply commits, the agent behind Billing, the API key's presence), and
  8.D maps 8.A's record. Starting Gaia before 8.D would need page types no server fills, which the contract's rule ("a
  change is a mapper, a registry entry and a recording") does not allow. Splitting 8.A shortens nothing, since its parts
  share the record's files (above).

**Lines between packages.** A package hands a line to the owner of the file it needs. Where that owner runs beside it,
the line goes to the first package that depends on both and owns the file next: lines of 8.B and 8.C to each other go
to the stage's close (`lines/<package>-unowned.md`, owner 9.A or 9.B as the file's next owner), since no later forge
package of the stage depends on both; lines of 8.E, 8.F and 8.G for the shared page files, the router and each other's
files go to 8.I; a line of 8.C for 8.D's files goes to 8.D only if 8.D is not yet cut, else to `lines/8-C-unowned.md`
with 9.C proposed. A line for a file no later package of this stage owns goes in `lines/<package>-unowned.md` with the
owner it proposes. Each taker's first commit names the lines files it took.

**Rules a package may not make untrue.** `.claude/rules/forge.md` has one owner at a time: 8.A (its sentence "No move
writes a version but through the draft, but a setup's Apply, whose draft is still the setup record's own"), then 8.C
(Apply's commit and its channel). `.claude/rules/skills.md` has two: 8.A (the sentence that names `pipeline update` and
`advise` as what starts a pipeline agent), then 8.B (the skill's steps and verbs). `.claude/rules/gaia.md` has 8.D (rule
10's recordings), then 8.I. `apps/forge/docs/cli.md` and `apps/forge/docs/reference/refusals.md` pass with the command
files: 8.A, then 8.C. `apps/forge/docs/reference/hephaestus-api.md` is 8.D's. A package that does not own a rule file
adds beside: it changes no behaviour a sentence of the rule file states, and writes the sentences of what it adds as
lines to the rule file's next owner. 8.H changes no sentence of a rule file: the defaults are stated in none (checked at
`5ca98df1b`).

**Recordings, one at a time.** The workflow runs every `bun run record` and every scratch-forge recording one at a
time, and each package takes its recordings last, after it brought in the run's branch. The git recording
(`src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`) and the recorded flow (`RecordedGitFlow.ts`,
`RecordedGitScenarioCalls.ts`, `FrozenRootTrackerGitCalls.json`) are 8.C's alone in this stage: Apply's commit on a main
line that moved and a board document already on the main line need call shapes the recording may lack; 8.A uses the
shapes the recording holds (the pipeline agent's snapshot, `show <branch>:<path>`), and a new shape is a line to 8.C.
The install recording and both frozen tables of what is installed are 8.B's alone. The route recording and Gaia's forge
recordings are 8.D's, taken from a scratch forge at S8-A or later; 9.C retakes them all at the run's end. 8.B, 8.C and
8.D record in the same window, so the workflow orders their recording steps.

**The end to end specs.** 8.C owns them, with their integration twins and, in its time, `src/testing/DrivePassHarness.ts`:
`cli/hephaestus/HephaestusDrivePass.boardSetup.spec.ts` with `HephaestusDrivePass.boardSetup.integration.spec.ts`, and
`HephaestusDrivePass.boardSetupResumed.spec.ts` with `HephaestusDrivePass.boardSetupResumed.integration.spec.ts`. The
first walks a setup from an empty board (no version, no setup record) through Billing, Research, Constitution, Pipeline
and Apply, with the fake agent (`src/testing/FakeAgentAdapter.ts`, `src/testing/ExamplePipelineAgent.ts`) sending the
pipeline agent's verbs on recorded Talos stages and recorded git: one commit on the main line of exactly the files Apply
listed, version 1 with `application: 'apply-pipeline'` and its channel, the setup record closed, the board resumed. The
second stops at the third step, Constitution, with an open question, stops Hephaestus, starts it again, and finds the
setup at that step with the question open and Continue held back, then walks on to Apply. They drive the merged work of
8.A and 8.C and must pass at S8-C and at the stage's end. With them, at S8-C and at the stage's end: the frozen table of
0.C (`HephaestusBuildJob.frozenRoute.spec.ts` on `FrozenOneTicketRoute.json`, twenty separate runs, never
`--rerun-each`), which stage 8 does not amend (`0C-frozen-table-plan.md` section 7: "8, 9: None: setup is outside the
capture"); and the end to end specs of stages 1 to 6 (`HephaestusDrivePass.pipelineRecord.spec.ts`,
`.ticketArtifacts.spec.ts`, `.hooks.spec.ts`, `.approvals.spec.ts`, *(stage 6)* `.instructionsAndGates.spec.ts`). Their
twins run with `verify:integration` at the stage's end. **8.C owns the stage's "End to end" specs, and they must pass at
the stage's end.**

## 3. The stage's shared files and their owners in order

Paths from `apps/forge/` unless they start at the root or at `apps/gaia/`. A file passes from one owner to the next only
along a dependency of section 2. Every path was checked at `5ca98df1b`; the column "At C6" names its stage 6 owners,
whose changes the final cut checks.

| Files | Owners in order | At C6 |
| --- | --- | --- |
| The setup record: `src/domain/tracker-model/@types/PipelineSetup.ts`, `@types/PipelineSetupProblem.ts`, `PipelineSetups.ts` with `PipelineSetups.spec.ts` and `.agent.spec.ts`, `PipelineSetupRecord.ts`, `PipelineSetupChecks.ts`, `PipelineSetupConstitutions.ts`, `PipelineSetupDraftEdits.ts` (removed), `constants/PipelineSetupVocabulary.ts`, `utils/PipelineSetupUtil.ts`; `src/adapters/pipeline/PipelineSetupFile.ts`, `PipelineSetupProblemWording.ts`, `PipelineCheckProblemWording.ts`, `FrozenPipelineSetupProblems.json` with its frozen spec; `ConstitutionSourcesFile.ts`, `FrozenConstitutionSourcesProblems.json` with its frozen spec (removed) | 8.A | `PipelineSetup.ts` and `PipelineSetupDraftEdits.ts` 6.B, 6.D, 6.M; `PipelineSetupConstitutions.ts` 6.D |
| The draft's edit files: `@types/PipelineDraftEdit.ts`, `utils/PipelineDraftEditUtil.ts`, `utils/PipelineDefinitionEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`, `src/domain/tracker-model/PipelineDraftMoves.ts`, `Drafts.ts`, `DraftContents.ts`, `cli/gates/GatePipelineVerbs.ts` | 8.A; then `SetupPayloadSchemas.ts` and `PipelineDraftMoves.ts` 8.C for Apply's payload and Apply's draft | 6.B, 6.D, 6.M |
| `src/services/control/PipelineSetupControls.ts`, `PipelineAgentControls.ts`, `src/services/hephaestus/PipelineAgentSessions.ts`, `PipelineChecking.ts`, the gate profile of a draft's gate (`GateProfileControls.ts`, `GateProfiling.ts`, `@types/GateProfile.ts`, `GateProfilesFile.ts`, `FrozenGateProfilesProblems.json`) | 8.A | `PipelineAgentSessions.ts` 6.D; the gate profiles 6.H |
| `src/domain/tracker-model/TrackerChanges.ts`, `src/services/control/SettingControls.ts`, `src/shared/@types/ControlContext.ts`, `cli/CommandControlContext.ts` | 8.A; then 8.C for Apply's write of the board settings | 6.D |
| `src/services/tracker/TrackerPipeline.ts`, `src/services/tracker/LocalStoreLayout.ts`, `src/services/tracker/constants/LocalStoreFiles.ts`, `architecture/StoreBoundary.spec.ts` | 8.A; then `TrackerPipeline.ts` 8.C | none named |
| `src/domain/tracker-model/Board.ts` | 8.A; then 8.C | 6.H, 6.P, 6.G, 6.C |
| `src/domain/tracker-model/PipelineSetupApplies.ts` with its spec | 8.A (the draft's read and the list of the files Apply commits); then 8.C | none named |
| The command files (`src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`, `cli/constants/JobVerbs.ts`, `cli/pipeline/`), `src/services/control/ControlService.ts`, `docs/cli.md`, `docs/reference/refusals.md`, `src/shared/OperationRefusal.ts`, `src/domain/tracker-model/BoardRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts`, `RefusalDocumentUtil.ts` with their specs | 8.A; then 8.C | 6.D, 6.M, 6.C |
| `.claude/rules/forge.md` | 8.A; then 8.C | 6.B, 6.D, 6.G, 6.C |
| The log's types (`@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/` with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `FrozenHephaestusLogDetails.json`, `src/testing/EveryBoardLogRecord.ts`) | 8.A; then 8.C | 6.D, 6.M, 6.C |
| The pipeline agent's launch: `cli/PipelineAgentWording.ts` with its spec, the pipeline agent's part of `cli/hephaestus/HephaestusWording.ts` with `HephaestusWording.pipelineAgent.spec.ts`; `resources/prompts/PipelineAgentAdvise.md` (removed) | 8.A; then 8.B (`PipelineAgentAdvise.md` 8.A's alone) | `HephaestusWording.ts` 6.A, 6.G, 6.C |
| `.claude/rules/skills.md` | 8.A; then 8.B | 6.A, 6.G |
| The pipeline agent's text: `skills/agent-pipeline/SKILL.md`, `resources/prompts/PipelineAgent*.md` but the advise prompt, the pipeline agent's brief (*(stage 6)*: where 6.A leaves it), `resources/templates/Reference.md` | 8.B | 6.A |
| `cli/constants/InstallVersion.ts`, `cli/FrozenInstalledSurface.json`, `cli/InstalledSurface.spec.ts`, `cli/adoption/` with `FrozenClaudeInstall.json`, `cli/InstalledFiles.ts`, `cli/testing/InstalledSurfaceScan.ts`, the install recording (`InstallChangeWatch`) | 8.B | 6.A, 6.M, 6.C |
| `src/domain/tracker-model/constants/PipelineDefaults.ts`, `defaultDefinitionOf` in `utils/PipelineDefinitionUtil.ts`, a new `constants/PipelineDefaults.spec.ts` | 8.H | 6.B, 6.D, 6.G, 6.C (`PipelineDefaults.ts`); 6.B, 6.D, 6.M (`PipelineDefinitionUtil.ts`) |
| The files the setup record's removed fields break, for that removal only: `src/services/render/PipelineFactsAssembly.ts` with its spec, `src/services/render/PipelineFlowGraph.ts`, `cli/hephaestus/routes/BoardStateReader.applyRefusal.spec.ts`, `cli/hephaestus/HephaestusPipelineSetup.spec.ts`, `src/testing/ExamplePipelineAgent.ts`, `src/testing/BoardCommandSamples.ts` | 8.A; then `PipelineFactsAssembly.ts` and `BoardCommandSamples.ts` 8.D; `BoardStateReader.applyRefusal.spec.ts`, `HephaestusPipelineSetup.spec.ts` and `ExamplePipelineAgent.ts` 8.C; `PipelineFlowGraph.ts` 9.A | the contract's chain (6.E, 6.L, 6.K, 6.N); 6.C (the testing files) |
| Apply's commit: `src/services/hephaestus/ConstitutionCommits.ts`, `ConstitutionCommitAirlock.ts`; `src/testing/DrivePassHarness.ts`, `BoardFixtures.ts`, the git recording, `RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`, `FrozenRootTrackerGitCalls.json`; the stage's end to end specs with their twins | 8.C | `ConstitutionCommits.ts` 6.D, 6.M; the rest 6.C |
| The contract's files (`packages/forge-contracts/@types/`, `constants/`, `package.json`'s version, `README.md`), `cli/hephaestus/routes/HephaestusRoutes.ts`, `CommandRoute.ts`, `BoardStateReader.ts`, `src/services/hephaestus/HephaestusServer.ts` with its specs, the route recording, `docs/reference/hephaestus-api.md`, `bun.lock` for the contracts' version, forge's mappers (`src/adapters/board-document/utils/`, `src/adapters/board-commands/utils/`), `BoardState.ts`, `BoardDocumentAssembly.ts`, `MonitorSnapshotAssembly.ts`, `src/services/render/PagePayloadAssembly.ts`, `src/shared/constants/HephaestusApiContracts.ts`, `BoardVocabulary.parity.spec.ts` | 8.D | 6.E, 6.L, 6.K, 6.N |
| Gaia's server (`apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`, `src/adapters/forge-api/utils/` with `PipelineMapUtil.ts`, `BoardCommandMapUtil.ts`, `VocabularyMapUtil.ts`, `MonitorSnapshotIngestion.ts`, `src/adapters/page-api/` with `BoardDocumentMapUtil.ts`, `PipelineDocumentMapUtil.ts`, `src/lib/forge-client/HephaestusFetch.ts`), the page's contract types (`apps/gaia/page/@types/board/`, `page/board/api/`, `src/shared/constants/PageContractVersions.ts`, `src/shared/@types/board/`), `.claude/rules/gaia.md`, Gaia's forge recordings with `src/testing/RecordedAnswers.ts`, `ForgeClient.spec.ts`, `PageServer.spec.ts`, `apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md` | 8.D; then `.claude/rules/gaia.md` 8.I | 6.E, 6.L, 6.K, 6.N |
| The page files a page type's change breaks, for that change only (at least `views/pipeline/PipelineView.tsx`'s choice of a step) | 8.D; then 8.I | 6.F, 6.J, 6.O |
| The setup's frame: `apps/gaia/page/board/shell/SetupStepBar.tsx` with its `.dom.tsx`, `HeaderModel.ts` (`setupStepsOf`) with its spec, the setup functions of `views/pipeline/PipelineViewModel.ts` (`setupStepsOf`, `stepPositionTextOf`), `page/views/forge/`, `page/shell/RailModel.ts` with `RailModel.setup.spec.ts`, `page/shared/@types/SetupProgress.ts`, `page/board/shared/BoardSetupHead.ts`, `views/pipeline/setup/SetupIntro.tsx`, `SetupWelcome*`, `ResumeSummary*`, a new `setup/SetupFrame*` and `setup/SetupFooter*`; `views/pipeline/agent-panel/`, `dialogs/PipelineAgentQuestionSender.ts` | 8.E | 6.J (`agent-panel/`); none named (the rest) |
| The steps before Pipeline: `views/pipeline/setup/BillingStep*`, `ResearchStep*`, `ResearchLayers.tsx`, `ScriptRows.tsx`, `ConstitutionStep*`, `ConstitutionEditor*`, `SourceChoices.tsx` (removed); `views/pipeline/agent/` (the agent's choice behind Billing) | 8.G | none named |
| Pipeline and Apply: new `views/pipeline/setup/PipelineStep*` and `ApplyStep*`; `views/pipeline/edit/` and `view/` for the setup's variant and SU7; the side panels' head for the back button "Pipeline agent" (`panels/ArtifactsPanel*`, `panels/board-artifacts/`, `gates/`); `views/pipeline/apply/ApplyDialog*`, `ApplyPendingState*`, `InFlightNote.tsx` where Apply's step reuses them; `views/pipeline/storage/` for SU6b | 8.F | 6.F, 6.J, 6.O (`edit/`, `view/`, `panels/ArtifactsPanel*`); 6.J (`panels/board-artifacts/`); 6.I (`gates/`) |
| Gaia's shared page files: `apps/gaia/page/styles/board/pipeline.css`, `page/testing/ArtboardScreens.tsx`, `page/Screens.visual.spec.ts`, `page/board/testing/PipelineFixture.ts`, `BoardStateFixture.ts`, `page/testing/fixtures/fleet-storefront-in-setup.ts`, `page/board/shared/commands/ControlCommandSender.ts`, `apps/gaia/docs/design/pipeline.md` ("Deviations from the guidelines" only); the router `views/pipeline/PipelineView.tsx` and `FlowWorkspace.tsx`'s setup part; `setup/AgentStep*` and `setup/DesignStep*` (removed) | 8.I | 6.F, 6.J, 6.O |

## 4. The packages

Effort is opus at medium unless marked. Every package is "build". Each package's "Owns" adds its own files to its rows
of section 3; a file outside them that its change needs goes, as a line, to the owner section 2 names.

### 8.A The setup record

- Worktree `.claude/worktrees/8-A`; branch `claude/forge-context-pipeline-eb2941-8-A`; cut from C8. Depends on nothing.
  Effort **high** (the setup's draft into the one draft, a record format raise, the walk, two retired modes, the
  sources and the board settings before a version).
- Owns: its rows of section 3, first in the stage for every row it is named in.
- Builds: the handoff's 8.A, with the setup's draft moved out of the setup record (`stage-1-leftovers.md` item 1,
  `lines/1-D-unowned.md` item 10) and the board settings before a version (1A section 2).
  - **Five steps** [82], [139]: `billing`, `research`, `constitution`, `pipeline`, `apply`; no `agent` step [86] and no
    `entities`; the record's `design` becomes `pipeline`. The agent is chosen behind Billing: `pipeline-setup-start`
    carries the agent optionally, forge finds the machine's agent program when it carries none (as `--agent machine`
    does today), and the record opens at Billing with the agent found or with no agent and its reason
    (`pipeline-setup-agent` changes it there, as today); Billing's Continue starts the pipeline agent, as today.
  - **Continue by [94]**: `pipeline-setup-step` `continue` is refused while the step's work is not done or one of its
    questions is open, with one reason (`setup-continue-held`) whose `hold` is one of `agent-not-started`,
    `agent-reading`, `agent-writing`, `agent-proposing`, `questions-open` with their count, `agent-stopped`, and on
    Billing `no-agent-program`, `api-key-not-set`, `cap-invalid`; the record serves the same hold for a client to show
    before a press. "The agent finished its work for this step" is its `pipeline ready <step>`; a later finding, edit or
    question of that step takes it back. The API key's presence is read from Hephaestus's environment by the variable
    the vendor's billing option names, never its value.
  - **The step left** [117]: "Back" and a finished step's link are a move (`pipeline-setup-step` with `move: 'open'`),
    recorded as the step shown and the time it was left (`shownStep`, `leftAt`), so coming back on any client opens the
    step left, as it was left, with the agent's open questions; a change on an earlier step keeps the later steps'
    drafts and marks them `needs-recheck` as today, and the agent is told what changed.
  - **The setup's draft is the one draft** (1A section 3.6): opening a setup opens `pipeline-draft.json` with `purpose:
    'setup'` from the default definition (or, over an unreadable pipeline, as 1A section 2 says), refused
    `pipeline-draft-open` beside an edit draft with changes as today; the pipeline agent's proposals and User's edits are
    the draft's closed edit kinds, each a `DraftChange` with `by: 'pipeline-agent'` or `'user'` [109]; the setup's
    constitution is the draft's board document change of `forge/constitution.md` (*(stage 6)*: 6.D's
    `write-board-document`), the setup's copies of instructions 6.M's; a `gate` verb during a setup edits that draft and
    applies nothing (1A section 3.6; `run-readings.md` 1.D, "The `gate` verbs beside an open setup record"); edit mode,
    `pipeline update` and a rollback are refused while it is open, as 1A says. The setup record keeps only what is the
    setup's own: the steps and their states, the step shown and when, billing and agent, the agent's job and snapshot,
    the findings, the questions, the check and the Apply request. Its `draft`, `draftRevision`, `edits` with Undo, the
    constitution draft with `draftedFrom`, the per-role instruction and model keys [179] (6A section 11) and
    `baseContentHash` go; `PIPELINE_SETUP_FORMAT_VERSION` rises once, 5 to 6, and a record of format 5 is refused as
    older and set up again [46]. `PipelineSetupDraftEdits.ts` goes with its Undo [163] (D11a). The setup record no
    longer reads the old `Pipeline` type: `setupShapeOf` and the setup's use of `PipelineFromDefinitionUtil.pipelineOf`
    and `minimalPipelineOf` go; their other readers stay for 9.A.
  - **The agent's verbs on the draft**: `pipeline propose` takes `{edits: DraftEdit[]}`, the closed kinds of
    `@types/PipelineDraftEdit.ts`, checked by `DraftEditPayloadSchemas.ts` and refused at the row as `pipeline-edit`'s
    are; `pipeline draft-constitution` takes `{markdown}` and writes the draft's constitution; `pipeline ready <step>`
    names `research`, `constitution` or `pipeline`; a question's `step` is one of the same three. The profile of a
    draft's gate (`gate-profile-start`) and `pipeline check` read the setup's draft from the one draft (1A section 8:
    `setupId` gives way to `fromDraft`, *(stage 6)* unless 6.H's re-key by `gateId` already did).
  - **No sources** [89]: `constitution-sources.json` is no longer read or written (`ConstitutionSourcesFile.ts`, its
    problems and frozen table removed; `StoreBoundary.spec.ts` and `LocalStoreFiles.ts` without it); a stored one is left
    for Apply to remove (8.C).
  - **No `advise` mode and no `update` mode** [163] (D11): `advise` and `pipeline-agent-advise` go with their refusal
    (`OperationRefusalWordingUtil.ts`'s "nothing to advise on") and their prompt (`PipelineAgentAdvise.md`, the `advise`
    branch of `HephaestusWording.ts` and `PipelineAgentWording.ts`); `pipeline-update-start` opens nothing, since an
    update record has no draft once the draft left the record, and edit mode replaced it. Both kinds stay in the contract
    until 9.A and 9.C, and forge refuses either with `setup-mode-retired`, whose sentence names edit mode and `pipeline
    edit`. The setup draft's old kinds `pipeline-draft-edit`, `-undo` and `-discard`, and `pipeline-constitution-edit`
    with `draftedFrom`, are refused the same way (a reading, section 7). The pipeline agent beside a board document in
    edit mode stays [112], [163] (D11c) (*(stage 6)*: 6.D's).
  - **The board settings before a version** (1A section 2): `assistant-`, `tools-`, `agent-` and
    `reach-without-pipeline` are no longer raised; their commands write `board-settings.json` on a board with no
    version. The codes stay, raised by nothing, for 9.A.
  - **The list of the files Apply commits**: a function of the setup's draft (its board document changes, *(stage 6)*
    as 6.D's and 6.M's "Update pipeline" lists them), which 8.D serves and 8.C commits.
  - The log: `pipeline-setup-opened` without the retired modes; one record of a step opened or left (`move: 'open'`);
    the frozen tables retaken with their reason.
- Takes: `stage-1-leftovers.md` items 1 and 2 (the setup's part); `lines/1-D-unowned.md` item 10; `lines/1-F-unowned.md`
  item 5 (the setup's draft leaves the exception); `run-readings.md` 1.D, "The `gate` verbs beside an open setup
  record"; 1A section 2's four refusals; 6A section 11's row for the setup record's per-role keys; `cut-stage-6.md`
  section 6, "The setup's draft, its per-role instruction and model keys, and the pipeline agent's `advise` mode".
  *(stage 6)*: any `lines/6-*-to-8-A.md` and the `lines/6-*-unowned.md` items section 6 gives it.
- Hands: to 8.B (`lines/8-A-to-8-B.md`): the verbs and their payloads, the step names, the holds Continue serves, what
  the agent is told when an earlier step changes, and the installed files whose text 8.A made untrue (`SKILL.md`,
  `Reference.md`), whose number only 8.B raises. To 8.C (`lines/8-A-to-8-C.md`): the setup's draft and its reading, the
  list of the files Apply commits, the settings Apply writes, a git call shape the recording lacks, the sentences of the
  rule file Apply makes true. To 8.D (`lines/8-A-to-8-D.md`): the record's new and removed fields, the holds,
  `shownStep` and `leftAt`, the list of the files Apply commits, the API key's presence, the agent behind Billing, the
  refusal `setup-mode-retired`, and what the monitor's `pipeline` reading takes (the mode, the step, the number of
  steps).
- Decisions: [46], [82], [86], [89], [92], [94], [109], [112], [113], [117], [139], [144], [163] (D11, D11a, D11c),
  [164], [179].
- Done when: the handoff's 8.A "Done when": the record walks Billing, Research, Constitution, Pipeline and Apply, with no
  Entities step until the monorepo round [139]; it has no step for agents, no sources and no `advise` mode; Continue
  follows [94]; an unfinished setup opens at the step it was left on. Also: the setup's draft is the one draft of
  purpose `setup` and the setup record holds none, its format raised with the rule file's sentence; a `gate` verb during
  a setup edits that draft; the four settings refusals are not raised; `update` and `advise` are refused as retired;
  no file of the setup record reads the old `Pipeline` type; the frozen tables it moves are retaken with their reason;
  the end to end specs of stages 1 to 6 pass; the frozen route holds in twenty separate runs; `bun run verify:forge` is
  green.
- Tests: the walk over five steps; Continue refused for each hold, and allowed after `ready` with no open question; a
  later finding taking `ready` back; Back and a link opening a finished step, the later steps `needs-recheck`, and the
  step left found after a restart; the agent found, not found and changed; the API key set and not set; a proposal of
  each draft edit kind, and one refused at its row; a `gate` verb during a setup; edit mode, `pipeline update` and a
  rollback refused during a setup; a record of format 5 refused as older; `advise`, `pipeline-update-start` and the old
  draft kinds refused as retired; each board setting written with no version.

### 8.H The pipeline a setup starts from

- Worktree `.claude/worktrees/8-H`; branch `claude/forge-context-pipeline-eb2941-8-H`; cut from C8. Depends on nothing.
  Effort medium. The defaults' half of the handoff's 8.B.
- Owns: its row of section 3.
- Builds: a spec over `defaultDefinitionOf()` on each route ("Single ticket" and "Spec, then plan", by the route switch
  of the draft), and the constants it finds missing, as 1A section 5 gives them: an empty Delivers for the Builder, the
  Reviewer and Re-review [124]; no file the builder or an earlier reviewer delivers in a reviewer's Context [125]; the
  ticket's own document in the Context of the Builder and both reviewers, the one of the route not taken dormant [163]
  (D20), [174]; `readsTheCode` on for both reviewers [175]; each gate step's count at 2 [145]; Approve the code's
  threshold for asking again after the merge at Airlock merge's re-review threshold [163] (B16a); under "You also see"
  of Approve the code `spec.md`, or `ticket.md` on "Single ticket" [126]; the drawn names `spec.md`, `ticket.md`,
  `plan.md` and `test-criteria.md` as forge's defaults [163] (D14a). The default stays what a board reads before any
  version (1A section 5.1): the review phase off and the plan off, so the frozen route holds unamended; what setup
  proposes beyond it is the pipeline agent's proposal (8.B's text). *(stage 6)*: 6.B builds most of these; 8.H adds only
  what the spec finds missing, and states in its report which held already.
- Takes: the handoff's 8.B "Done when" items on the proposed pipeline.
- Hands: to 8.B (`lines/8-H-to-8-B.md`, taken by 8.B if 8.H is merged before 8.B is cut, else by the stage's close): the
  defaults the skill must not propose again, and the files the skill tells the agent to propose only on User's ask.
- Decisions: [42], [124], [125], [126], [145], [163] (B16a, D14a, D20), [174], [175].
- Done when: a spec over the pipeline a setup starts from, on each route, finds an empty Delivers for the builder, the
  reviewer and the second reviewer, no file of the builder or of an earlier reviewer in a reviewer's Context, the
  ticket's own document in the Context of the builder and both reviewers [163], each gate step's count at 2 [145],
  Approve the code's threshold for asking again after the merge at the value of Airlock merge's re-review threshold,
  and under "You also see" of Approve the code `spec.md`, or `ticket.md` on the route "Single ticket"; the frozen route
  holds in twenty separate runs; `bun run verify:forge` is green.
- Tests: the spec above on each route; a reviewer's Context after the route switches.

### 8.B The pipeline agent's text

- Worktree `.claude/worktrees/8-B`; branch `claude/forge-context-pipeline-eb2941-8-B`; cut after 8.A is merged. Effort
  medium. The handoff's 8.B but the defaults (8.H).
- Owns: its rows of section 3 (the pipeline agent's launch files and `skills.md` after 8.A; the text and the install
  first in the stage).
- Builds: the skill and the step prompts propose the route, the gates, the hooks, the Delivers and the approvals as
  draft edits, run the benchmark (`pipeline profile`, decision [90]: a gate the benchmark could not finish within its
  bound is asked about, as SU5's `e2e`), and ask their questions with a subject (a row, a gate, a rule or a finding).
  They name the step Pipeline and `forge/constitution.md`, no source [89], no Entities step and no track's level
  [139], the approvals as lists of files [82], and no `advise` [163]; they no longer state what the handoff's section
  2 lists as outdated (the step `design`, the commit of `CONSTITUTION.md`, the SOURCES ticks, the approvals as four
  switches). The skill tells the agent to propose the review phase on, to copy an instruction document only with its
  reason told in the conversation [85], and to propose none of the files 8.H's spec keeps out of a reviewer's Context
  and no `test-criteria.md` unless User asks for one; `test-criteria.md`, when asked for, comes with the hook that
  delivers it and Approve the plan's list (`run-readings.md`, "The proposed Context names both routes' own documents").
  `PipelineAgentDesign.md` becomes `PipelineAgentPipeline.md`; `PipelineAgentMainMoved.md` stays for the agent's
  snapshot. New text in ASD-STE100. `INSTALL_VERSION` rises once (*(stage 6)*: from 57 to 58), with both frozen tables
  and the install recording retaken with their reason; the installed `Reference.md` takes 8.A's payloads.
  `.claude/rules/skills.md` states the skill's steps, its verbs and what starts a pipeline agent.
- Takes: `lines/8-A-to-8-B.md`, `lines/8-H-to-8-B.md` if 8.H is merged; `cut-stage-6.md` section 6, "The pipeline
  agent's own text: 8.B. The setup's proposal of Context lists, test criteria included: 8.B"; 6A section 11's row for
  the pipeline agent's text.
- Hands: none known; a line for 8.C's files goes to `lines/8-B-unowned.md` with the file's next owner proposed.
- Decisions: [42], [67], [75], [82], [85], [89], [90], [102], [124], [125], [126], [139], [145], [163], [172].
- Done when: the handoff's 8.B "Done when" but the spec over the defaults (8.H's): the skill names the step Pipeline and
  `forge/constitution.md`, no source, no Entities step [139], and the approvals as lists of files; the skill tells the
  pipeline agent to propose none of the files 8.H's spec keeps out unless User asks for one; no prompt of the `advise`
  mode remains [163], nor one of the Entities step or a track's level; `apps/forge/cli/InstalledSurface.spec.ts` holds;
  `INSTALL_VERSION` is raised and the install recording taken again; `HephaestusWording.pipelineAgent.spec.ts` holds the
  prompt of each step; `bun run verify:forge` is green.
- Tests: each step's prompt filled for a setup at that step; the main line moved; the installed surface.

### 8.C Apply, and the stage's end to end

- Worktree `.claude/worktrees/8-C`; branch `claude/forge-context-pipeline-eb2941-8-C`; cut after 8.A is merged. Effort
  **high** (Apply's one commit on a main line that moved, its refusals, the two end to end specs on recorded git).
- Owns: its rows of section 3 (after 8.A for `Board.ts`, `PipelineSetupApplies.ts`, the command files, `forge.md`, the
  log's types, `TrackerPipeline.ts`, `TrackerChanges.ts` and `SettingControls.ts`, Apply's payload and draft, and the
  specs 8.A fixed); the stage's end to end specs with their twins and `DrivePassHarness.ts`.
- Builds: the handoff's 8.C. "Apply pipeline" makes one commit on the main line of exactly the files 8.A's list names
  (the constitution and the copies of instructions the setup's draft holds, *(stage 6)* through 6.D's and 6.M's
  `commitBoardDocuments`) and stores version 1 (or, over an unreadable pipeline, one above the highest removed, 1A
  section 2) with `application: 'apply-pipeline'`, its channel from the request (`stage-1-leftovers.md` item 4), the
  setup's billing and agent written into `board-settings.json` beside the settings already there, the setup's draft and
  record closed and a stored `constitution-sources.json` removed in the same hold. Before it, Apply runs the checks of
  "Update pipeline" on the draft ([178] among them, at the row) and refuses, after the attempt and with the step left
  as it was: a file it would write that the main line already holds and the setup did not start from (SU6c,
  `board-document-on-main`, naming the path; it replaces `constitution-moved`), and a storage not installed on this
  machine (SU6c, `storage-not-installed`, 1A section 9.2); `pipeline-moved` stays for a version applied meanwhile. On a
  main line that moved otherwise, forge applies on the new tip by itself (SU6d). The pipeline agent has no part in
  Apply [89]; the line that says how waiting tickets start stays [163] (D11a). `ConstitutionCommits.ts`'s caller of
  Apply moves to the draft's list.
- Takes: `lines/8-A-to-8-C.md`; `stage-1-leftovers.md` item 4 (Apply's channel); 1A section 9.2's rows of Apply.
- Hands: a refusal's fields Gaia needs beyond forge's sentence: to 8.D (`lines/8-C-to-8-D.md`) only if 8.D is not yet
  cut, else to `lines/8-C-unowned.md` with 9.C proposed.
- Decisions: [46], [82], [89], [92], [118], [122], [163] (D11a), [176], [177], [178].
- Done when: the handoff's 8.C "Done when": Apply makes one commit of exactly the files it listed and stores version 1;
  each of the two refusals shows after the attempt; on a main line that moved, forge applies on the new main line by
  itself; the pipeline agent has no part in it; the line that says how waiting tickets start stays [163]; the stage's two
  "End to end" specs pass on the merged work of 8.A. Also: version 1 records its channel; a setup again over an
  unreadable pipeline numbers its version as 1A section 2 says; the end to end specs of stages 1 to 6 pass; the frozen
  route holds, unamended, in twenty separate runs; the frozen tables it moves and the git recording are retaken with
  their reason; `bun run verify` is green.
- Tests: Apply with a constitution only, with a constitution and two copies, and with nothing to commit; each refusal
  with its allowed twin; the main line moved before and during Apply; a version applied meanwhile; an agent hook with no
  instructions refused at its row; the channel of a command-line and of an API Apply; the two end to end specs.

### 8.D Contract and Gaia's server

- Worktree `.claude/worktrees/8-D`; branch `claude/forge-context-pipeline-eb2941-8-D`; cut after 8.A is merged. Effort
  medium.
- Owns: its rows of section 3, as 1.F and 1.G in this stage; `apps/gaia/docs/forge-requirements.md`, V14 and V16, the
  monitor's requirement.
- Builds: the handoff's 8.D, each addition by "Add beside, remove last". The setup record with its five steps [139]: the
  step value `pipeline` beside `design`, with `agent`, `design`, `update` and `advise` kept in the unions, which forge no
  longer sends, until 9.C's major (a reading, section 7); what holds back Continue (the hold and its count); the step to
  come back to and when it was left (`shownStep`, `leftAt`); the agent behind Billing with the API key's presence; what
  Apply will commit (the files' paths) and where tickets are kept (the storage and its place); the monitor's `pipeline`
  reading (V16: the reading verdict and, while a setup is open, its mode, its step and its number of steps, 5); the
  command kinds of the setup, `pipeline-setup-start` with the agent optional and `pipeline-setup-step` with `move:
  'open'`; the refusal `setup-mode-retired` through forge's sentence. The setup record's `edits` are served empty and
  its old draft fields null, as 8.A leaves them. Forge's system version rises in its minor (*(stage 6)*: from the
  version stage 6 leaves), Gaia's with it, `SUPPORTED_FORGE_VERSION` follows; each addition has its mapper, its registry
  entry and its recording: `hephaestus-fetch-board` with a setup at its Constitution step with an open question, and
  `hephaestus-fetch-supported-forge` with a forge with no pipeline and no record and one with a setup at its research
  step (V16's acceptance), taken from a scratch forge one at a time. V14 is reworded to the agent behind Billing; V16 is
  met. The page files a page type's change breaks are fixed for that change only (section 3), the router choosing
  today's design step for `pipeline` until 8.I.
- Takes: `lines/8-A-to-8-D.md`, `lines/8-C-to-8-D.md` if 8.C wrote one before 8.D was cut; `lines/1-F-unowned.md` item 1
  and `lines/1-G-unowned.md` (a route's table entry and recording with the contract's owner); *(stage 6)*:
  `lines/6-C-unowned.md`'s contract line for "halts for you", if 6.C wrote one (`cut-stage-6.md`, 6.C "Hands").
- Hands: to 8.E, 8.F and 8.G (`lines/8-D-to-8-E.md`, `8-D-to-8-F.md`, `8-D-to-8-G.md`): the page types each reads; to
  8.I (`lines/8-D-to-8-I.md`): the router's interim choice to undo and the recordings' fixtures.
- Decisions: [82], [89], [94], [113], [117], [122], [139], [163].
- Done when: the handoff's 8.D "Done when": each addition has its mapper, its registry entry and its recording. Also:
  V16 is met and the rail can word every forge from the monitor alone; no shape is removed; `bun run verify` is green
  with no supported-forge warning.
- Tests: each mapper; the monitor's `pipeline` with no record, with a setup at each step, and an unreadable pipeline; the
  commands relayed with their refusals.

### 8.E Gaia: the setup's frame and the agent's panel

- Worktree `.claude/worktrees/8-E`; branch `claude/forge-context-pipeline-eb2941-8-E`; cut after 8.D is merged. Effort
  **high** (the frame, the rail, the agent's panel in every setup state).
- Owns: its row of section 3 (the setup's frame; `agent-panel/` after stage 6's 6.J).
- Builds: spec: "The setup's frame" and "The agent's panel" for steps 1 to 5. The forge bar's step indicator in place of
  the tabs, a `nav` named "Setting up the pipeline", five step names with no numbers, a finished step a link with the
  green check ("Done:" for assistive technology), the current step `aria-current="step"`, a later step muted; "More for
  this forge" with "Stop the setup" and "Start over" (asking in the danger strip); the rail naming the forge "Setting
  up", and every forge with no pipeline worded from the monitor's `pipeline` ("Not set up yet", "Setting up · step 3 of
  5"), with no use of `checks-not-set` for this (V16). The main column's title with "?" ("About <step>") and no version
  tag [113]; the footer with "Back" (absent on Billing), "Draft saved", the hold's words ("The agent is still reading",
  "The agent is still writing", "The agent is still proposing", "Answer 1 question to continue", "Answer 2 questions to
  continue", "Start the agent again to continue", and Billing's three) and the one primary, all from forge's hold
  [94]; "Back" and a finished step's link send `move: 'open'`. Coming back: the step left, with the line "You left off
  here on <date>." under the title, `role="status"`, and no "Start over" there [117]. The agent's panel: each head state
  ("Not started", "Working", "N questions for you", "Proposal ready", "Stopped", "Failed"), the questions above the
  conversation with "About" and its subject link, "Answer", the answered group with the follow-up, the activity line,
  the failure with "Start again", the composer with a chip naming what a message is about ("About e2e", "Remove About
  e2e"). Apply has no panel [89]. SU0, the first screen of a board with no pipeline, where `SetupWelcome` draws it.
- Takes: `lines/8-D-to-8-E.md`; `1H-shared-parts-and-tokens.md`'s "the agent's panel as 8.E's".
- Hands: to 8.I (`lines/8-E-to-8-I.md`): the frame's classes, fixture entries and artboard entries; the frame's place
  in the router; the panel's subject link and chip for 8.F's and 8.G's steps.
- Decisions: [82], [94], [113], [117], [122], [139].
- Done when: each control of spec: "The setup's frame" does what its table says, and the agent's panel shows each state
  of spec: "The agent's panel" a setup reaches; coming back to an unfinished setup opens the step left; the rail words
  every forge from the monitor; each control has its `.dom.tsx` spec; `bun run verify:gaia` is green. Painted in both
  themes at S8-I.
- Tests: the indicator at each step; "Back" and a link; each hold's words; the resume line; "Stop the setup" and "Start
  over" asking; the rail with no record, a setup at step 3 and an unreadable pipeline; each panel state.

### 8.F Gaia: Pipeline and Apply

- Worktree `.claude/worktrees/8-F`; branch `claude/forge-context-pipeline-eb2941-8-F`; cut after 8.D is merged. Effort
  **high** (edit mode as the setup's step, the side panels' back button, Apply's facts and states, SU7).
- Owns: its row of section 3.
- Builds: spec: "Pipeline (SU5 to SU5f)", "Apply (SU6, SU6b, SU6c, SU6d)" and "After setup (SU7)". The Pipeline step is
  edit mode with its dialogs [82] reading the draft of purpose `setup`: the title "Is this how every ticket should
  travel?" with the tag "Proposed" and no "Draft · from version N"; "Artifacts", "Board artifacts" and "Gates" in the
  title row; a footer of "Back", "Draft saved", the hold and "Continue to apply", with no "Update pipeline", no "Discard
  changes" and no menu; the right column the agent's panel (8.E's), and a side panel opened in its place with the back
  button "Pipeline agent" (SU5b, SU5f); the `--signal` ring on a row a question is about; rows appear as the agent
  proposes them. Apply: "Apply this pipeline?" with its facts open ("Commits" with the files and "as one commit to
  `main`", "Pipeline" "Becomes version 1" or a setup again's own number, "Tickets" with where they are kept, "Stored in"
  with "Change", which opens the storage dialog over the step, SU6b); "Apply pipeline"; while applying, the primary
  muted, `aria-disabled`, `aria-busy`, "Applying" after the ringless working icon, "Back" and "Change" disabled [122]
  and the indicator's links plain text; a refusal above the footer in the failure style, `role="alert"`, "Not applied:
  " with forge's sentence, the step as it was and the primary enabled again (SU6c). SU7: view mode at version 1 with
  "Version 1 · applied just now", the forge's tabs back, the rail row back.
- Takes: `lines/8-D-to-8-F.md`.
- Hands: to 8.I (`lines/8-F-to-8-I.md`): the steps' classes, fixtures and artboards, their places in the router, the
  subject link's target (a row, the Gates panel), and the old `DesignStep*` and `apply/` files no route reaches any more.
- Decisions: [82], [86], [89], [113], [118], [122], [163] (D14).
- Done when: each control of SU5 to SU7 does what its table says; the pipeline step is the edit screen with the tag
  "Proposed" and no version tag; "Back" is disabled while a pipeline is applied; each control has its `.dom.tsx` spec;
  `bun run verify:gaia` is green. Painted in both themes at S8-I.
- Tests: the Pipeline step's title, footer and panels; a question's ring; Continue held and enabled; Apply's facts with
  one and three files; "Change" of Stored in; applying; each refusal; SU7's footer note.

### 8.G Gaia: Billing, Research and Constitution

- Worktree `.claude/worktrees/8-G`; branch `claude/forge-context-pipeline-eb2941-8-G`; cut after 8.D is merged. Effort
  medium.
- Owns: its row of section 3.
- Builds: spec: "Billing (SU1, SU1b to SU1d)", "Research (SU2, SU2b, SU2c)" and "Constitution (SU4, SU4b, SU4c)".
  Billing: "How are your agents paid for?", the fact line "Agent" with the tag "Found" and "Change" ("Change the
  agent", which opens the vendor and program choice in a dialog, from `views/pipeline/agent/`), the radio group with
  "Subscription" (tag "Default") and "API key" with "Cap per launch"; SU1b (no agent program found), SU1c (the key not
  set: the crimson tag "Not set" and its line) and SU1d (an invalid cap with `aria-invalid`), each from forge's hold.
  Research: the six layers with their counts and summaries, a finding's verdict tag and needs, "Not right" putting the
  chip in the composer (8.E's), "Rechecking" until the agent records the corrected finding, the running state with
  "Still reading". Constitution: the editor on the draft's `forge/constitution.md` (*(stage 6)*: 6.J's editor and the
  draft's board document of 6.K), with no sources and no "Read by" [89]; the comments' states; before the first draft
  (SU4b) the bar's "Drafting", the view switch disabled and "Writing the first draft". `SourceChoices.tsx` goes with its
  last reader.
- Takes: `lines/8-D-to-8-G.md`.
- Hands: to 8.I (`lines/8-G-to-8-I.md`): the steps' classes, fixtures and artboards, their places in the router, the
  chip's request to 8.E's composer, and the old `AgentStep*` no route reaches any more.
- Decisions: [82], [86], [89], [94], [112], [113], [117], [139].
- Done when: each control of SU1, SU2 and SU4 does what its table says, with each state; no source and no "Read by"
  appear; each control has its `.dom.tsx` spec; `bun run verify:gaia` is green. Painted in both themes at S8-I.
- Tests: each billing state; "Change the agent"; a finding's "Not right" and its recheck; Research running; the
  constitution before and after its first draft, with each comment state.

### 8.I Gaia: the setup wired and painted

- Worktree `.claude/worktrees/8-I`; branch `claude/forge-context-pipeline-eb2941-8-I`; cut after 8.E, 8.F and 8.G are
  merged. Effort **high** (every setup screen in both themes, the router, the removal of the old steps).
- Owns: its row of section 3, the shared page files first in the stage; `.claude/rules/gaia.md` after 8.D.
- Builds: the router (`PipelineView.tsx`) chooses the frame and the five steps by the record's shown step; the old
  `AgentStep*` and `DesignStep*` and their fixtures go, and `FlowWorkspace.tsx` no longer opens `dialogs/` for a setup
  (its flow editing and `live/` stay for 9.A, `lines/1-J-to-9-A.md`); the chip, the subject link and the ring are wired
  between the panel and the steps. Every setup screen is painted in both themes, each with its artboard and its states
  (SU0 where drawn, SU1 to SU1d, SU2 to SU2c, SU4 to SU4c, SU5 to SU5f, SU6 to SU6d, SU7); SU3 is not built [139]. A
  screen that differs from its artboard is built to the design or argued and listed under spec: "Deviations from the
  guidelines".
- Takes: `lines/8-E-to-8-I.md`, `lines/8-F-to-8-I.md`, `lines/8-G-to-8-I.md`, `lines/8-D-to-8-I.md`.
- Hands: none known.
- Decisions: [82], [86], [89], [94], [113], [117], [122], [139].
- Done when: the handoff's 8.E "Done when": each control of spec: "Setting up a board" does what its table says; the
  pipeline step is the edit screen with the tag "Proposed" and no version tag; "Back" is disabled while a pipeline is
  applied; coming back to an unfinished setup opens the step left. Also: every setup screen paints in both themes; no
  file names `AgentStep` or `DesignStep`; `bun run verify` is green.
- Tests: the route at each step and after a reload; the screens' visual spec in both themes.

## 5. Owners this cut gives or changes

**Changed from the handoff, the notes and the leftovers files, argued:**

- **8.A takes the setup's draft out of the setup record.** `stage-1-leftovers.md` item 1 and `lines/1-D-unowned.md` item
  10 give it to 8.A, with 6.D for the edit draft's documents and 8.C for Apply's draft. 6.D keeps the setup's
  constitution in `pipeline-setup.json` "until 8.A" (`cut-stage-6.md`, 6.D). So 8.A moves the draft, the constitution
  with it, and 8.C reads it at Apply.
- **8.A takes the board settings before a version** (1A section 2: "8.A, which owns setup's billing step, drops them").
  A package of its own beside 8.A was weighed: the agent's setting is the setup's agent before a version
  (`PipelineSetups.agent.spec.ts`), so the two share their files and specs.
- **8.A takes `update` with `advise`.** The handoff names `advise`; `update` has no draft once the draft leaves the
  setup record, and edit mode (1.J) replaced it. Their command kinds stay in the contract until 9.A and 9.C.
- **The handoff's 8.B is cut in two: the defaults (8.H) and the text (8.B).** The defaults need nothing of 8.A and run at
  C8; the text describes 8.A's verbs and runs after it. `PipelineDefaults.ts` goes to 8.H with `defaultDefinitionOf`.
- **`.claude/rules/skills.md` with 8.A, then 8.B**, not 8.B alone: 8.A's removal of `advise` and `update` makes its
  sentence on what starts a pipeline agent untrue.
- **The pipeline agent's launch files with 8.A, then 8.B**: 8.A removes the `advise` branch; 8.B renames the design
  prompt.
- **The log's types with 8.A, then 8.C**, not 8.C alone: 8.A's walk changes the setup's records (the opened record's
  mode, the step opened), and 8.C runs after it.
- **`Board.ts`, the command files and `forge.md` with 8.A, then 8.C**: Apply's refusals, its channel and its commit's
  caller change them after 8.A.
- **`PipelineSetupApplies.ts` with 8.A, then 8.C**: the handoff gives 8.C "the setup's own part"; 8.A's move of the
  draft changes its read of the draft in the same commit, or the commit is red.
- **The contract and Gaia's server in one package after 8.A only.** 8.A writes the list of the files Apply commits, so
  8.D need not wait for 8.C.
- **The handoff's 8.E is four packages: 8.E, 8.F, 8.G and 8.I** (section 2). The handoff's "frame" package owned the
  three shared files and took the other's lines; here 8.I owns them after the three that build side by side.
- **The specs 8.A's removed fields break** (section 3's row) pass from 8.A to their next owner along a dependency, so no
  commit is red and no file has two owners at once.

**The hot files in stage 8**, from the handoff's table, corrected:

| Hot file | Handoff | Stage 8 owner |
| --- | --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | none | none known (the draft's purpose `setup` exists); if 8.A needs it, 8.A, then 8.C |
| `Playbook.ts` | none | none known; if 8.A needs it for the pipeline agent's resume, 8.A, then 8.C |
| `Board.ts` | 8.A | 8.A, then 8.C |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 8.A | 8.A (`PipelineSetupDraftEdits.ts` removed); then `SetupPayloadSchemas.ts` 8.C |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 8.A | 8.A, then 8.C |
| `LogRecord.ts`, `LogRecordSchema.ts` | 8.C | 8.A, then 8.C |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 8.B | 8.B |
| `PipelineDefaults.ts` | 8.B | 8.H |
| `.claude/rules/skills.md` | 8.B | 8.A, then 8.B |
| The contract's files and `HephaestusRoutes.ts` | 8.D | 8.D |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | 8.D | 8.D; then `gaia.md` 8.I |
| `pipeline.css` | 8.E, the frame | 8.I |
| `ArtboardScreens.tsx`, `PipelineFixture.ts` | 8.E, the frame | 8.I |
| The git recording and the recorded flow | none | 8.C |
| `DrivePassHarness.ts` | 8.C | 8.C |

**The frozen tables and the recordings in stage 8**, each with one owner at a time, taken last in its package; a table
that no change of its package moves is not retaken: `FrozenPipelineSetupProblems.json` 8.A;
`FrozenConstitutionSourcesProblems.json` removed by 8.A; `FrozenGateProfilesProblems.json` 8.A if the profile's
`fromDraft` moves it; `FrozenLogProblems.json` and `FrozenHephaestusLogDetails.json` 8.A, then 8.C;
`FrozenPipelineProblems.json` and the version's and draft's tables not expected to move (8.A, then 8.C if they do);
`FrozenInstalledSurface.json`, `FrozenClaudeInstall.json` and the install recording 8.B; `FrozenOneTicketRoute.json`
not amended (0.C: "8, 9: None: setup is outside the capture"; if a change would amend it, a reading records why);
`FrozenRootTrackerGitCalls.json`, the recorded flow and the git recording 8.C; the route recording and Gaia's forge
recordings 8.D.

**Files earlier stages or notes name with no owner, the next change of each in stage 8:**

| File | Stage 8 |
| --- | --- |
| `HephaestusServer.ts` with its specs (`lines/1-F-unowned.md` item 1), a route's recording (`lines/1-G-unowned.md`) | 8.D |
| `BoardCommandSamples.ts` (`lines/1-F-unowned.md` item 2) | 8.A for the removed kinds' samples, then 8.D |
| `PipelineFactsAssembly.ts` with its spec (`lines/1-F-unowned.md` item 3) | 8.A for the removed fields, then 8.D |
| `TrackerChanges.ts`, `SettingControls.ts` (`lines/4-A-unowned.md` item 6, 6.D's in stage 6) | 8.A, then 8.C |
| `PipelineAgentSessions.ts`, `PipelineSetupConstitutions.ts` (6.D's in stage 6) | 8.A |
| The gate profiles' files (6.H's in stage 6) | 8.A, for the profile of a draft's gate only |
| `views/pipeline/agent-panel/` (6.J's in stage 6; `1H-shared-parts-and-tokens.md`: "8.E's") | 8.E |
| `views/pipeline/edit/`, `view/`, the side panels (6.F, 6.J, 6.O, 6.I in stage 6) | 8.F |

**Left without an owner:** nothing that stage 8 is known to change. A file a package finds that this cut does not name
goes in `lines/<package>-unowned.md` with the owner it proposes, and is not changed until the workflow gives it one.

## 6. The earlier stages' leftovers, and what stays for later stages

Items addressed to stage 8, or with no owner and touched by it:

| Item | Owner |
| --- | --- |
| `stage-1-leftovers.md` 1, the setup's draft in the setup record (`lines/1-D-unowned.md` item 10, `reviews/1-D.md` 1.D-R3-1) | 8.A; 8.C for Apply's draft |
| `stage-1-leftovers.md` 2, the old record, for the setup's part (`setupShapeOf`, the setup's `pipelineOf` and `minimalPipelineOf`) | 8.A; the rest 9.A |
| `stage-1-leftovers.md` 4, Apply's version records its channel | 8.C |
| `lines/1-F-unowned.md` item 5, the exception for the setup's draft | 8.A ends it for the setup's draft; the Pipeline view's flow and the old `pipeline` document stay for 9.A |
| `lines/1-F-unowned.md` items 1 to 3, `lines/1-G-unowned.md` on a route's table and recording | 8.D (8.A first for items 2's and 3's removed fields) |
| `lines/0-E-unowned.md` item 1, the five steps built | 8.E, 8.F, 8.G and 8.I; the document 9.B |
| `run-readings.md` 1.D, the `gate` verbs beside an open setup record | 8.A (they edit the setup's draft) |
| `run-readings.md` 1.D, an Apply's channel | 8.C |
| 1A section 2, the four `*-without-pipeline` refusals | 8.A |
| 1A section 2, the setup record's format raised when its steps change | 8.A |
| 1A section 8, a profile's `setupId` giving way to `fromDraft` | 8.A, *(stage 6)* unless 6.H did it with the re-key |
| 6A section 11, the setup record's per-role instruction and model keys; the pipeline agent's text | 8.A; 8.B |
| `cut-stage-6.md` section 6, "The setup's draft, its per-role instruction and model keys, and the pipeline agent's `advise` mode: 8.A. The pipeline agent's own text: 8.B. The setup's proposal of Context lists, test criteria included: 8.B" | 8.A; 8.B; the defaults 8.H |
| `run-readings.md`, "The proposed Context names both routes' own documents" (8.B proposes `test-criteria.md` with its hook) | 8.B |
| `1H-shared-parts-and-tokens.md`, "the agent's panel as 8.E's" | 8.E |
| `cut-stage-6.md`, 6.C "Hands": a contract line for "halts for you" in `lines/6-C-unowned.md` with 8.D proposed | 8.D, *(stage 6)* if 6.C wrote one |
| *(stage 6)* `stage-6-leftovers.md`, `lines/6-*-to-8-*.md` and `lines/6-*-unowned.md` | not yet written; the final cut gives each item addressed to stage 8 an owner here |

**What stays for later stages:**

- The old record's `Pipeline` type, its part types and `PipelineUtil`'s old helpers still read by Gaia's old documents
  (`pipeline`, `pipelineFlow`), `PipelineFlowGraph.ts` and `PipelineFactsAssembly.ts`; the retired command kinds
  (`pipeline-agent-advise`, `pipeline-update-start`, `pipeline-draft-edit`, `-undo`, `-discard`) and
  `pipeline-constitution-edit`'s `draftedFrom`; the refusal codes nothing raises (`assistant-`, `tools-`, `agent-`,
  `reach-without-pipeline`, `constitution-moved`); Gaia's flow editing (`FlowScreen`, `editing/`,
  `apply/ApplyChangesDialog`, the old `dialogs/`, `live/`, `lines/1-J-to-9-A.md`): 9.A. The contract's retired values
  (the steps `agent` and `design`, the modes `update` and `advise`, `SetupEditDocument`, the sources' documents) and
  its major bump: 9.C.
- `apps/gaia/docs/design/pipeline.md`'s "Six steps", SU3 and the Entities step's text, its "Built in" and "Held by"
  lines; the glossary's and the operations documents' setup entries; `docs/monorepo/context-pipeline.md` section 9's
  stage table: 9.B.
- Every recording retaken, `INSTALL_VERSION` and the versions at the run's end: 9.C. The by-eye pass of the setup's
  screens: 9.D.
- The Entities step (SU3) and a pipeline per app and package: the monorepo round [139]. An agent panel in edit mode
  over the whole draft (D11b): not built [163]. Rewinding (stage 7): not built in this run [154].
- `stage-1-leftovers.md` items 6 to 9, the items of `stage-2-leftovers.md` to `stage-5-leftovers.md` not named above,
  and what `cut-stage-6.md` section 6 names for later stages: each keeps the stage 9 package it names.

## 7. Readings of this cut

Behaviour or mechanics no decision settles, in the run's form; the final cut moves them into `run-readings.md` under
"The cut of stage 8".

- **The agent's proposals on the one draft (8.A).** Options: keep `pipeline propose`'s field edits and map them into the
  draft; take the draft's closed edit kinds. Built: the draft's kinds, each a change by `pipeline-agent`. Why: one
  draft, one set of edits [92], [164]; a second vocabulary would need its own refusals at the row.
- **`update` goes with `advise` (8.A).** Options: keep an update record with its own draft; refuse it as retired. Built:
  refused as retired (`setup-mode-retired`). Why: the draft left the setup record, edit mode replaced the update record
  (1.J), and a second draft would break [92].
- **The retired kinds answered, not removed (8.A, 8.D).** Options: remove them from forge and the contract now; refuse
  them until 9.A and 9.C. Built: refuse. Why: "Add beside, remove last"; a removed kind is the contract's major bump.
- **The step left is a move (8.A).** Options: Gaia remembers the step it shows; forge records it. Built: forge records
  the step shown and when (`move: 'open'`). Why: [117] asks for the step left on coming back, the setup survives
  closing Gaia on any client, and the resume line's date needs `leftAt`.
- **Continue's hold served, worded by Gaia (8.A, 8.D, 8.E).** Options: Gaia derives the hold from the questions and
  `readyToContinue`; forge serves it. Built: forge serves the hold and its count; Gaia words it. Why: [94] is forge's
  rule, and no rule of forge is copied into Gaia.
- **The agent behind Billing (8.A).** Options: keep the agent required at the start; find it. Built: optional at the
  start, found on the machine when absent, a missing program a hold of Billing. Why: SU1 shows the agent as "Found"
  with "Change", and SU1b is a state of Billing, not a refusal of the start.
- **A stored `constitution-sources.json` (8.A, 8.C).** Options: refuse a board that holds one; leave it unread; remove
  it at Apply. Built: unread, removed by the next Apply in its hold. Why: it holds no setting anyone reads, and Apply
  already removes `pipeline.json` the same way.
- **Apply's refusals (8.C).** Options: keep `constitution-moved` for any move of the main line; refuse only a file Apply
  would write that the main line now holds. Built: the second, with the draft's own checks and `pipeline-moved`. Why:
  SU6d applies on a main line that moved by itself, and SU6c's refusal names a file already on the main line.
- **The settings Apply writes (8.C).** Options: Apply writes the board settings whole; it writes the setup's billing and
  agent beside the settings already written. Built: beside. Why: since 8.A a setting may be written before a version,
  and Apply must not undo it.
- **The defaults cut off the pipeline agent's text (8.H, 8.B).** Options: one package after 8.A; two. Built: two. Why:
  the defaults need nothing of 8.A, and User asked for as much in parallel as the files allow.
- **The contract's step value (8.D).** Options: rename `design` to `pipeline` in place; add `pipeline` beside. Built:
  beside, the old values kept until 9.C. Why: a rename is a major bump; forge stops sending the old values.
- **Gaia painted by one package after three (8.E, 8.F, 8.G, 8.I).** Options: the handoff's two packages, one after the
  other on the shared files; three side by side with a fourth that wires and paints. Built: the second; each package's
  "painted in both themes" is met at S8-I. Why: section 2.
- **The old setup step files removed in the stage (8.G, 8.I).** Options: leave `AgentStep*`, `DesignStep*` and
  `SourceChoices.tsx` for 9.A; remove them when their last route goes. Built: remove in the stage. Why: they are the
  setup's own and the stage replaces them; the flow editing they shared stays for 9.A.

## 8. What the final cut checks at stage 6's close

Each claim this draft marks *(stage 6)*, to check against the run's branch at stage 6's close:

1. `INSTALL_VERSION` (56 here; 6.A's cut raises it to 57); 8.B raises it once from the value stage 6 leaves.
2. The contracts' version (7.2.0 here), forge's and Gaia's system versions and `SUPPORTED_FORGE_VERSION` after 6.E,
   6.L, 6.K and 6.N; 8.D raises the minor from there.
3. Where 6.A leaves the pipeline agent's brief (`resources/templates/PipelineAgentBrief.md`, the program's
   `PipelineAgentBrief.md`, `BuiltInBriefPipelineAgent.md`), and whether the skill or a prompt names an installed brief;
   section 3's row of the pipeline agent's text follows it.
4. 6.D's `write-board-document` and its list of the documents "Update pipeline" commits, and 6.M's copies, which 8.A's
   setup draft and its list of the files Apply commits reuse; `ConstitutionCommits.commitBoardDocuments`' callers.
5. Whether 6.D left the setup's constitution draft in `pipeline-setup.json` (`PipelineSetupConstitutions.ts`), as its
   cut says, and `PipelineAgentSessions.ts`' agent beside a board document.
6. Whether 6.H's re-key of the gate profiles by `gateId` gave `setupId` way to `fromDraft`.
7. The defaults 6.B built in `PipelineDefaults.ts` and `defaultDefinitionOf` (Context, bounds, `readsTheCode`,
   `whenAGateFails`), against 8.H's list; 8.H's Builds narrows to what is missing.
8. `.claude/rules/forge.md`'s setup sentence and `.claude/rules/skills.md`'s sentence on what starts a pipeline agent
   after 6.C and 6.G, which 8.A rewords.
9. The stage 6 end to end spec's name (`HephaestusDrivePass.instructionsAndGates.spec.ts`) and that it passes.
10. Gaia's folders after 6.F, 6.I, 6.J and 6.O: `agent-panel/`, `edit/`, `view/`, `panels/board-artifacts/`, `gates/`,
    `dialogs/steps/`, `dialogs/gates/`, the editor; section 3's rows for 8.E, 8.F and 8.G follow them.
11. 6.K's page types for the draft's board documents and the write command, which 8.G's Constitution step reads.
12. `stage-6-leftovers.md`, every `lines/6-*-unowned.md` and `lines/6-*-to-*.md`: each item addressed to stage 8, or with
    no owner and touched by it, gets an owner in section 6; `lines/6-C-unowned.md`'s contract line goes to 8.D.
13. Every path of section 3 exists at stage 6's close; a file stage 6 added beside them is named in the row it joins.
14. `0C-frozen-table-plan.md` still expects no amendment for stage 8, and the frozen route holds at stage 6's close.
