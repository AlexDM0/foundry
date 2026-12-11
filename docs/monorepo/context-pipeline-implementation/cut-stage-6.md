# The cut of stage 6

The packages of stage 6, forge's own steps, instructions and gates, each with its worktree, branch, dependencies, files
and checks, for the workflow that builds it (`workflows/context-pipeline-stages.js`). It was drafted on the branch
`claude/forge-context-pipeline-eb2941-cut-6` while stage 5 built, and made final on the run's branch after stage 5
closed (`edc29a19b`): every claim the draft marked as resting on stage 5 was checked against the code there (section 8),
and the items of `stage-5-leftovers.md` and `lines/5-*-unowned.md` addressed to stage 6 have owners (section 6).

The packages and their goals are the handoff's section 7, stage 6, with decisions [174] to [183]. The design they build
on is [`6A-instructions.md`](6A-instructions.md), written and reviewed in the design-ahead run (its section 13), so it
is not written again; with [`1A-pipeline-record.md`](1A-pipeline-record.md) sections 3.3 to 3.6, 4 and 9 for the
record's fields, the draft's edits and the refusals, [`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md)
sections 3 and 6 for the board's documents and a run's context, [`3A-hook-point-state.md`](3A-hook-point-state.md)
section 8 for what stage 6 adds at a hook point, and [`5G-approval-of-the-code.md`](5G-approval-of-the-code.md) sections
9 and 11 for what the bring-up reads once the gate steps have their switches. No package of the stage is design only,
and none writes a note first: the handoff marks 6.A "design, then build" and its note exists and is reviewed; it marks
every other package "build", and 6.P, which this cut adds for stage 5's leftover, builds on 6A reading 12 and the lines
that name it. Section 1 of [`cut-stage-0-1.md`](cut-stage-0-1.md), "How every package runs", binds this stage and is not
repeated. Where this cut and section 2 of `docs/monorepo/context-pipeline.md` or the specification differ, they win and
the cut is corrected. Where this cut gives a file a different owner from a note, the handoff or a leftovers file, it
says so and argues it (section 5).

**Decision [183] in this stage.** A code agent gets the gates of its next gate step as its definition of done through
4.E's function (`NextGateStepUtil.ts`, `JobNextGateSteps.ts`, `cli/hephaestus/NextGatesText.ts`), in its first and its
resuming message; stage 5 added the run `bring-up` and kept `conflict-at-the-merge` (checked at `edc29a19b`). Stage 6
adds no list of its own and changes three of the function's inputs. (1) A gate step's switch: "none where that step is
switched off" reads the record's `GateStep.enabled` and `AirlockMergeStep.runMergeGates` (6.B's fields, read by 6.C in
the function), so a builder whose Build gates are off is told none, and a bring-up is told none where its phase's gate
step is off. (2) The instructions: from 6.A on an instructions document holds the craft only and is the session's role
brief; the gates stay in forge's launch message, filled through `{{nextGates}}` or appended after a launch message that
lacks it, so no board's copy can drop them (6A reading 2). (3) Returned work: a reviewer whose "A snapshot of the code"
is off makes no fix [175], so it is told no gates, and the builder resumed in its place is told the Review gates, as a
reviewer's fix would be (6.G's line to 6.C for the function). The count with which a gate step returns the work (6.C)
changes how many rounds there are, not what each round is told. The document agents, the Ticket step's agent of 6.P
among them, change no code and are told no gates.

**The stage's "End to end" spec** (handoff, stage 6): a board's copy of the builder's instructions reaches the builder's
launch, a red build gate returns the work at most its count, and a gate step set to halt waits for User. **6.C owns it,
with its integration twin and `DrivePassHarness.ts`, and writes it on the merged work of 6.A, 6.G, 6.H, 6.M and 6.P; it
must pass at S6-C and at the stage's end** (section 2).

## 1. What changed since the handoff was written

The handoff's stage 6 was written before stages 0 to 5 were built. The cut follows the code on the run's branch at stage
5's close (`edc29a19b`) and the notes:

- **6.A's note exists and is reviewed.** It settles where instructions live, the six defaults and their names
  (`spec-writer`, `ticket-writer`, `planner`, `builder`, `reviewer`, `re-reviewer`, reading 1), one document per agent,
  the fixed three, the copy's origin under `forge/agents/copied-from/`, a hook's own file, the constitution as context,
  the names read under "What you deliver", and the move from `<data>/briefs/defaults/`. Its section 11 names a package
  for each part; this cut follows it but in five places, argued in section 5: the launch's instructions slot is 6.A's
  own, not 6.B's; the constitution reaches the agents as labelled data from 6.A on, through a fixed list until 6.G reads
  each step's Context; the domain's `InstructionEntry` and its defaults stay, read by no launch, until 9.A; the copies'
  commands are a package of their own, 6.M; and the Ticket step's agent as a run, which the note gave 5.D, is 6.P's.
- **The installed builder and reviewer defaults are today's job prompts.** `AGENT_INSTALL`
  (`cli/adoption/constants/AgentInstall.ts`) installs `prompts/BuildPrompt.md` and `prompts/ReviewPrompt.md` as
  `<data>/briefs/defaults/builder.md` and `reviewer.md`, and `InstructionFiles.readingFor` reads them, with the
  constitution before them (`DEFAULT_INSTRUCTIONS_OF_ROLE` in `constants/PipelineDefaults.ts`), as the text that
  `HephaestusWording.ts` fills (`{{ticketId}}`, `{{nextGates}}`, `{{callBudget}}`) and puts in the first message; a role
  with no entries reads its `BuiltInBrief<Role>.md` (`builtInBriefPathOf`). So the move of the installed files, the
  split of the craft from the job and the switch of the launch's instructions slot to the role brief cannot land apart:
  one package does all three (6.A, section 5). Stage 5 left these files as the draft found them, but for
  `HumanCodeReviewReReviewMessage.md` and `MainMergeConflictMessage.md`, gone with 5.G, and the effect reader's role and
  files, gone with 5.B.
- **The Ticket step's agent has no run.** 5.D wrote its text, `resources/prompts/BuiltInBriefTicketAgent.md`, but no
  `JobRole` reads it: `JobRole` has `spec-agent` and `plan-agent` and no ticket agent. A session's job is typed by
  `TicketDocumentKind` (`'spec' | 'plan'`, `DocumentAgentJobUtil.ts`), so a message queued for `ticket.md` or a hook's
  markdown file starts no turn, and Compact, Clear and the turn stop answer `changed: false` (`stage-5-leftovers.md`
  item 1, `lines/5-B-to-5-C.md` item 5, `lines/5-C-unowned.md` item 4). `ArtifactSessions.documentKindOf` finds the spec
  only among opened documents (item 2). This cut gives both to a new package, 6.P.
- **The record holds none of the stage's fields.** `AgentStep` (`@types/Pipeline.ts`) holds `name`, `model`, `effort`
  and `delivers`; `ReReviewStep` adds `thresholdLines`; `GateStep` holds `name` and `placedGateIds`; `AirlockMergeStep`
  adds `reReviewAfterConflictThresholdLines`. `context`, `boundTurns`, `turnsUntilFirstDelivery`, `howThePlanIsMade`,
  `readsTheCode`, `GateStep.enabled`, `runMergeGates` and `whenAGateFails` of 1.A section 3.3 do not exist, nor do the
  draft's `boardDocumentChanges` and `leftDialogs` (1.A section 3.6). The definition's format is 9
  (`PIPELINE_DEFINITION_FORMAT_VERSION`, raised by 5.A) and the draft's 1 (`PIPELINE_DRAFT_FORMAT_VERSION`).
- **The runtime reads the old record through a bridge.** `PipelineFromDefinitionUtil.pipelineOf` turns a definition into
  the old `Pipeline` that a gate run, the launch settings and the setup read: gate steps become phase orders, agent
  steps an `agents` map of model and effort. A step's run reads every Delivers entry of the rows before it
  (`ArtifactStepUtil.namesReadByRowOf`, "until a step's own Context list names them"), and the builder and the reviewer
  read the spec and the plan by `DEFAULT_DOCUMENTS_OF_ROLE` (`TicketWritingUtil.ts`, `TicketDocumentReadingUtil.ts`,
  `JobTicketDocuments.ts`). `if-person-approved` is still read by `PipelineFile.ts` and `TicketDocumentReadingUtil.ts`
  (the draft expected 5.B to leave it unread); `stage-5-leftovers.md` item 10 gives its removal to 9.A, and 6.G stops
  reading `DEFAULT_DOCUMENTS_OF_ROLE` for a launch.
- **Gates.** A gate line and a prepare step stop at `LINE_TIME_BOUND_MILLISECONDS`, 15 minutes
  (`src/shared/constants/HephaestusLimits.ts`), read by `JobLines.ts` and `GateRun.ts`; a gate that never judged the
  tree is `cannot-run` and opens the incident `gate-cannot-run`, whose moves are `gate-retry` and the incident's park
  (`IncidentMoves.ts`, `BuildJobHold.ts`, `MergedTreeGating.ts`, `StaleGreenRegates.ts`, `GateSettlement.ts`,
  `TargetCatchUps.ts`). A red returns the work at most `LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING` (2), read
  by `Playbook.ts`, `BuildJobHold.ts`, `DrivePass.ts`, `LaunchFacts.ts`, `TargetCatchUps.ts` and, since 5.G,
  `BringUps.ts` (`redResumesAreSpent`). Gate profiles are found by the gate's name (`GateProfiles.ts`,
  `lines/1-C-unowned.md` item 6). Prepare steps run once per worktree through `JobPreparation.ts`, called from
  `BuildJobPass.ts` and `TargetCatchUps.ts`; the bring-up's merge (`BringUps.ts`, which `BuildJobPass.ts` asks for its
  gate run) prepares nothing again. 5.G's line to 6.C (`lines/5-G-unowned.md` item 1) names where the bring-up and the
  merged tree read the switches and the count.
- **Board documents.** The constitution's draft lives in the setup record (`ConstitutionDraft` in
  `@types/PipelineSetup.ts`, `PipelineSetupConstitutions.ts`); `ConstitutionCommits.commitBoardDocuments` has one
  caller, Apply, as `.claude/rules/forge.md` states; `BoardDocumentVersions.versionsOf` has no shipping caller
  (`stage-2-leftovers.md` item 7). A hook's own file is read at `forge/agents/<hookId>.md` on the main line
  (`PipelineDraftControls.hookInstructionsPathOf`), and "Update pipeline" refuses an agent hook whose file the main line
  lacks [178], but no `write-board-document` exists, so stage 4's end to end commits the file itself (`run-readings.md`,
  "The cut of stage 4").
- **Call budgets.** `DISPATCH_PROTOCOL.BUILDER_API_CALL_BUDGET` (150) and `REVIEWER_API_CALL_BUDGET` (75) are stated by
  `BuildPrompt.md`, `ReviewPrompt.md`, `AirlockReReviewMessage.md`, `AirlockReportMessage.md`,
  `BringUpToDateMessage.md`, `RedHandoffMessage.md` and the `BuiltInBrief*.md` of the builder and the reviewers through
  `{{callBudget}}`; `HephaestusWording.ts`, `BuildJobSessions.callBudgetOf` (a bring-up's budget is its role's),
  `TargetCatchUps.ts`, `AirlockAgents.ts` through `AirlockLimits.ts`, and the monitor snapshot's `callBudget` read them.
  `.claude/rules/skills.md` says the roles read their instruction files under `briefs/defaults/`. [148] makes them
  bounds in turns that no prompt states. The Spec, Ticket and Plan agents' bound before their first delivery is
  `DOCUMENT_AGENT_BOUND_TURNS_BEFORE_DELIVERY` (75) in `DocumentAgentSessions.ts`.
- **The rule files.** `.claude/rules/forge.md` states the definition's format (9), that `ConstitutionCommits.ts`'s one
  caller is Apply, that a review that does not hold stays with its reviewer, and the [183] sentence, which after 5.G
  still ends "No prompt or template lists gates of its own: the one placeholder `{{nextGates}}` names them, and an
  instruction file without it gets them after its text". `.claude/rules/skills.md` states that Hephaestus's roles read
  the instruction files `pipeline.json` names, by default under `briefs/defaults/`. 6.B, 6.D, 6.G and 6.A make sentences
  of them untrue, and each owns the file it changes in turn (section 2).
- **Install.** `INSTALL_VERSION` is 56 (5.D's raise; no later stage 5 owner removed a name). 6.A removes the installed
  briefs, so it raises once more, to 57.
- **The contract.** `@forge/contracts` is 7.2.0, forge 7.2 with minimum 7.0, Gaia 4.15 (5.N); the board and monitor
  endpoints stay at v6 until 9.C (`stage-4-leftovers.md` item 19).
- **Gaia.** The pipeline's dialogs are flat in `apps/gaia/page/board/views/pipeline/dialogs/` (`AgentStepDialog*`,
  `GateDialog*`, `HookDialog*`, `MergeStepDialog*`, 5.F's `ApprovalDialog*`, and `InstructionsEditor*`, the hook's
  "Write"); the Gates panel is `views/pipeline/gates/`; the Artifacts panel `views/pipeline/panels/`; the editor of a
  ticket's artifact `views/documents/` (5.K's: `DocumentCodeEditor`, `DocumentSplitView`, `DocumentPreview`,
  `DocumentChangeMarks`); a ticket's artifacts page with the approvals and the approval of the code
  `views/ticket-artifacts/` with `page/styles/board/artifacts.css` (5.M, 5.O). The folders the handoff names,
  `dialogs/steps/`, `dialogs/gates/`, `panels/gates/` and `panels/board-artifacts/`, do not exist; their packages make
  them. `views/pipeline/hooks/HookPointModel.ts`'s callers wait for 6.F (`lines/4-J-unowned.md` item 1). The dark
  mapping's answering state of a comment is in `documents.css` already (`lines/1-H-to-6-F.md` item 1);
  `.gate-cell-absent` is not (item 2).
- **Decisions 174 to 183 against stage 6.** [174] (a list entry whose only deliverer is off or on the route not taken is
  dormant, not refused) binds a step's Context: 6.B. [175] (a reviewer without the code gives the work to the builder)
  is 6.B's field `readsTheCode` and 6.G's launch and return; `cut-stage-5.md` section 6 gives it to stage 6. [176] (a
  ticket reads its lists from its own version) binds 6.G for a step's Context and bound, 6.C for its gate steps and 6.N
  for what the board serves of a ticket. [177] (a removed hook leaves its own instructions) and [178] (no agent hook
  without instructions at "Update pipeline") bind 6.D, which brings a hook's file into the draft and makes the `gate`
  verbs check [178] (`stage-4-leftovers.md` item 5). [179] (the fixed three run on forge's model and effort) is 6.A's
  for their instructions and 6.G's spec of the launch. [183] is above. [180], [181] and [182] have no case here beyond
  what stages 2 to 5 built: a held ticket starts no run, which 6.G's and 6.P's launches keep.
- **One line is addressed to stage 6 by name**, `lines/1-H-to-6-F.md`; no `lines/5-*-to-6-*.md` exists. The items of
  `stage-5-leftovers.md`, `lines/*-unowned.md` and the earlier leftovers files that name stage 6 or a package of it are
  in section 6. `stage-5-leftovers.md` names its owners by the handoff's letters (6.B, 6.D, 6.E, 6.F); section 6 maps
  each to this cut's package.

## 2. The order: a dependency graph

Each package starts as soon as every package it depends on is merged, from the run's branch as it is then; packages that
may run at the same time never own the same file. C6 is the run's branch at `edc29a19b` with this cut committed; S6-X
names the run's branch after package 6.X is merged.

```
6.A ──► 6.M, 6.P
6.B ──► 6.D, 6.E
6.H ──► 6.L, 6.P
6.D ──► 6.G, 6.M
6.P ──► 6.G
6.E ──► 6.F, 6.L
6.G ──► 6.C, 6.N
6.M ──► 6.C, 6.K
6.L ──► 6.I, 6.K
6.F ──► 6.J
6.I ──► 6.J
6.K ──► 6.J, 6.N
6.J ──► 6.O
6.N ──► 6.O
```

Each package lists only the packages it needs directly; what those need is merged before them.

| Package | Depends on | Cut from | Checks after its merge, beyond typecheck and lint |
| --- | --- | --- | --- |
| 6.A Instructions | none | C6 | `bun run verify:forge`; the frozen route spec in twenty separate runs from `apps/forge` |
| 6.B Steps and gate steps in the record and the draft | none | C6 | `bun run verify:forge` |
| 6.H A gate line that hangs, prepare steps, and the gates' statistics | none | C6 | `bun run verify:forge`; the frozen route spec in twenty separate runs |
| 6.D Board documents in the draft | 6.B | S6-B or later | `bun run verify:forge` |
| 6.E Contract and Gaia's server: steps and gate steps in the record | 6.B | S6-B or later | `bun run verify` |
| 6.P The Ticket step's agent and a session of any markdown file | 6.A, 6.H | after both | `bun run verify:forge`; the end to end specs of stages 1 to 5; the frozen route spec in twenty separate runs |
| 6.F Gaia: the steps | 6.E | S6-E or later | `bun run verify:gaia` |
| 6.L Contract and Gaia's server: the gates' statistics | 6.E, 6.H | after both | `bun run verify` |
| 6.M Copies of instructions in the draft | 6.A, 6.D | after both | `bun run verify:forge` |
| 6.G Agent steps at launch | 6.D, 6.P | after both | `bun run verify:forge`; the end to end specs of stages 1 to 5; the frozen route spec in twenty separate runs |
| 6.I Gaia: the gates | 6.L | S6-L or later | `bun run verify:gaia` |
| 6.K Contract and Gaia's server: instructions and board documents | 6.L, 6.M | after both | `bun run verify` |
| 6.C Gate steps in the flow, and the stage's end to end | 6.G, 6.M | after both | `bun run verify`; the end to end spec; the end to end specs of stages 1 to 5; the frozen route spec in twenty separate runs |
| 6.N Contract and Gaia's server: a ticket's artifacts by its own version | 6.G, 6.K | after both | `bun run verify` |
| 6.J Gaia: board documents, the editors and the Board artifacts panel | 6.F, 6.I, 6.K | after all three | `bun run verify:gaia` |
| 6.O Gaia: a ticket's artifacts by its own version | 6.J, 6.N | after both | `bun run verify:gaia` |

**What runs at once.** Three packages start at C6 (6.A, 6.B, 6.H). As soon as 6.B is in, 6.D and 6.E start beside 6.A
and 6.H; then 6.F after 6.E, and 6.L after 6.E and 6.H: five packages build side by side while 6.A, the largest, builds.
After 6.A, 6.P starts (6.H is in by then) beside 6.D, 6.F and 6.L, and 6.M once 6.D is in too; after 6.L, 6.I; after
6.M, 6.K; after 6.P, 6.G; then 6.C beside 6.K or 6.J, and 6.N beside 6.J. Up to six packages build at one time. Counted
with a high package as one and a half of a medium one, the longest chain is Gaia's, 6.B, 6.D, 6.M, 6.K, 6.J, 6.O
(medium, high, medium, medium, high, medium: seven); forge's is 6.A, 6.P, 6.G, 6.C (all high: six), and 6.B, 6.D, 6.G,
6.C beside it. The stage's tail is 6.J and 6.O on Gaia's side and 6.C on forge's. At the stage's end, after the last
merge, `bun run verify` and `cd apps/forge && bun run verify:integration` run unasked (`continuation.md` section 4), and
a red spec is fixed before the stage closes.

**Why each edge, and why no shorter graph:**

- **Three packages need nothing of the stage.** 6.A changes the instructions' reading, the installed files, the launch's
  instructions slot and Customs' list of instruction files; 6.B the record, its validation and the draft's edits; 6.H
  the gate line's stop, the prepare steps' runs and the gates' statistics. Their files are disjoint (section 3), and
  each is tested on its own: 6.A by the launch texts and the install, 6.B by the record's and the draft's specs, 6.H by
  the gate runs and the profiles.
- **The record is one package, 6.B, and runs first.** The handoff's 6.B, 6.C and 6.D each need `@types/Pipeline.ts` and
  the draft's edit files: the agent steps' fields, the gate steps' fields and the board documents' changes, each with
  its edit. One owner adds every field of the stage, its refusals and its edits in one raise of the definition's format,
  as 5.A did for the approvals; the packages that run the fields (6.G, 6.C) and the contract (6.E) start from it. 1.A
  section 4 already names the type of the gate steps' fields as 6.B's "from 6.C".
- **6.H is cut off 6.C.** The hidden stop [143], the prepare steps after a merge of the main line [163] (D12) and the
  gates' statistics need no field of the record, so they run at C6; what needs the switches and the count (6.C) waits
  for 6.B and for the launch's files. Split, the statistics reach the contract (6.L) and the Gates panel (6.I) without
  waiting for the flow.
- **6.D after 6.B.** The board documents' changes live in the draft record and its edits, which 6.B owns first, and in
  the rule file, whose sentence on `ConstitutionCommits.ts` 6.D makes untrue.
- **The copies are cut off 6.D, as 6.M, after 6.A.** "Copy and change" reads forge's default from `<data>/agents/`, its
  path and its hash, which 6.A installs and reads; the constitution's and a hook's file in the draft, the commit at
  "Update pipeline", the versions and the pipeline agent beside a document do not. Split, 6.D runs beside 6.A, and only
  the copies wait for both.
- **6.P after 6.A and 6.H, before 6.G.** The Ticket step's agent reads `ticket-writer.md` through 6.A's
  `InstructionFiles.ts` and launches through 6.A's `DocumentLaunchText.ts`; a session typed by its file reaches
  `Board.ts` (`documentKindOf`'s caller), which 6.H owns first. 6.G then launches every step's agent, the Ticket step's
  among them, on the record's fields, and takes the document agents' files (the bound before the first delivery, the
  plan's mode) after 6.P. 6.P runs beside 6.D, which 6.G waits for anyway; folding it into 6.G would make the largest
  forge package larger, and putting it after 6.G would put it before 6.C on the stage's tail.
- **6.G after 6.D and 6.P** (6.A and 6.B through them). 6.G launches each step's agent on the record's fields (6.B),
  replaces 6.A's fixed list of the constitution with the step's Context entry and takes 6.A's launch files and
  `.claude/rules/skills.md` next; it takes `.claude/rules/forge.md`, the bridge and `PipelineDefaults.ts` after 6.D,
  since both change them ([175]; the commit's caller), and the session and job files after 6.P.
- **6.C after 6.G and 6.M** (6.H through 6.P). 6.C's count and halt reach `LaunchFacts.ts`, `HephaestusWording.ts`,
  `DrivePass.ts` and the rule file (6.G's), `Playbook.ts` and `Board.ts` (6.P's and 6.G's), `TargetCatchUps.ts`,
  `BuildJobPass.ts`, `BringUps.ts` and the limits (6.H's), and the command files, the log's types and the install's
  tables (6.M's). The end to end spec needs 6.A's launch and 6.H's gate runs. So 6.C is forge's last package, and takes
  every forge line of the stage.
- **The contract and Gaia in four pairs.** The handoff's single 6.E waited for every forge package. Split by what each
  maps: the record's steps and gate steps (6.E, Gaia 6.F) after 6.B alone; the gates' statistics (6.L, Gaia 6.I) after
  6.H; instructions and board documents (6.K, Gaia 6.J) after 6.M; a ticket's artifacts by its own version and stage 5's
  data a ticket's page lacks (6.N, Gaia 6.O) after 6.G, whose `ArtifactStepUtil.ts` names a file's deliverer. The
  contract's files pass 6.E, 6.L, 6.K, 6.N, each along a dependency.
- **Gaia's packages depend only on the contract package they read**, and on the Gaia package before them for the shared
  page files: 6.F on 6.E; 6.I on 6.L; 6.J on 6.K and on 6.F and 6.I; 6.O on 6.N and 6.J. None depends on a forge
  package.
- **6.I beside 6.F, not after it.** The Gates panel and the gate dialogs are folders of their own, but their paint is in
  the shared files (`pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts`, `Screens.visual.spec.ts`, which
  `.claude/rules/gaia.md` names as the one place every artboard is painted), and 6.F owns them while 6.I runs. Putting
  6.I after 6.F was weighed: it makes Gaia's chain 6.E, 6.F, 6.I, 6.J, as long as the forge chain to 6.K. Built: 6.I
  builds its controls and their `.dom.tsx` specs in its own folders and hands its classes, fixture entries, artboard
  entries and the gate step row's switch as lines to 6.J, which paints them; 6.I's "painted in both themes" is met at
  S6-J (a reading, section 7).
- **6.O after 6.J.** A ticket's artifacts page is painted through the same `ArtboardScreens.tsx` and fixtures. 6.O is
  small; folding it into 6.J would make 6.J wait for 6.N.
- **No shorter graph was found.** The contract's files are one chain (the contracts' version, the registry, the route
  recording and Gaia's server files change with every addition), and 6.K's place in it waits for 6.M, which waits for
  6.D's draft writes: the longest chain is set by the board documents reaching Gaia. Splitting 6.K by the board
  documents' versions and the copies, or folding 6.M into 6.D, was weighed: each makes 6.J wait as long or longer.

**Lines between packages.** A package hands a line to the owner of the file it needs. Where that owner runs beside it,
the line goes to the first package that depends on both and owns the file next: lines of 6.A, 6.B, 6.D and 6.P to each
other go to 6.G or 6.M by the file; lines of 6.G, 6.H, 6.M and 6.P for forge's shared flow files go to 6.C; 6.E's for
files 6.L, 6.K or 6.N owns go along the contract's chain; 6.I's for the shared page files go to 6.J. A line for a file
no later package of this stage owns goes in `lines/<package>-unowned.md` with the owner it proposes. Each taker's first
commit names the lines files it took.

**Rules a package may not make untrue.** `.claude/rules/forge.md` has one owner at a time: 6.B (the definition's
format), then 6.D (the board documents' commit and its callers), then 6.G ([175], the review that does not hold), then
6.C. `.claude/rules/skills.md` has two: 6.A (where Hephaestus's roles read their instructions), then 6.G (call budgets
become bounds in turns no prompt states). `apps/forge/docs/cli.md` and `apps/forge/docs/reference/refusals.md` pass with
the command files: 6.D, 6.M, 6.C. A package that does not own the rule file adds beside: it changes no behaviour a
sentence of the rule file states, and writes the sentences of what it adds as lines to the rule file's next owner, who
takes them in its first commit. 6.A, 6.H, 6.M and 6.P run beside an owner of `forge.md`; checked at `edc29a19b`, 6.H's,
6.M's and 6.P's changes make no sentence untrue (the stop and the gate profiles are stated nowhere; a copy is one more
board document in the one commit; "Any markdown file of a ticket has its session there" already holds, and a turn in it
adds a sentence, 6.P's line to 6.G). 6.A's switch changes the meaning of the [183] sentence's "an instruction file
without it gets them after its text": the gates move with the job into forge's launch message, which holds
`{{nextGates}}`, and a launch message without it still gets them after its text. The behaviour the sentence states
holds; 6.A hands its rewording ("a launch message" for "an instruction file") to 6.G (a reading, section 7).
`.claude/rules/gaia.md` passes along the contract's chain.

**Recordings, one at a time.** The workflow runs every `bun run record` and every scratch-forge recording one at a time,
and each package takes its recordings last, after it brought in the run's branch. The git recording
(`src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json`) and the recorded flow (`RecordedGitFlow.ts`,
`RecordedGitScenarioCalls.ts`, `FrozenRootTrackerGitCalls.json`) are 6.C's alone in this stage: 6.A, 6.D, 6.G, 6.H, 6.M
and 6.P use the call shapes they hold (the recording holds `show <branch>:<path>` with the path on the branch and not on
it, which a copy's reading at the main line's tip uses), and a new shape is a line to 6.C. The install recording is
6.A's, then 6.M's and 6.C's. The route recording and Gaia's forge recordings are 6.E's, 6.L's, 6.K's and 6.N's, each
only those its additions change; 9.C retakes them all at the run's end.

**The end to end spec.** 6.C owns it, with its integration twin and, in its time, `src/testing/DrivePassHarness.ts`:
`cli/hephaestus/HephaestusDrivePass.instructionsAndGates.spec.ts` and
`HephaestusDrivePass.instructionsAndGates.integration.spec.ts`. A board's copy of the builder's instructions, committed
as `forge/agents/builder.md` on the main line by the spec, reaches the builder's launch as its role brief; a red build
gate returns the work to the builder at most the Build gates' count; and a gate step set to "halts for you" waits for
User at its first red (handoff, stage 6). It drives the merged work of 6.A, 6.G, 6.H, 6.M and 6.P on recorded Talos
stages and recorded git, and must pass at S6-C and at the stage's end. With it, at S6-C and at the stage's end: the
frozen table of 0.C (`HephaestusBuildJob.frozenRoute.spec.ts` on `FrozenOneTicketRoute.json`, twenty separate runs,
never `--rerun-each`), which stage 6 does not amend (`0C-frozen-table-plan.md`, review finding 0C-D2: "stage 6 expects
none"); and the end to end specs of stages 1 to 5 (`HephaestusDrivePass.pipelineRecord.spec.ts`,
`HephaestusDrivePass.ticketArtifacts.spec.ts`, `HephaestusDrivePass.hooks.spec.ts`,
`HephaestusDrivePass.approvals.spec.ts`). Their twins run with `verify:integration` at the stage's end, where the crash
matrix's twin (`CrashMatrix.integration.spec.ts`) runs too. **6.C owns the stage's "End to end" spec, and it must pass
at the stage's end.**

## 3. The stage's shared files and their owners in order

Paths from `apps/forge/` unless they start at the root or at `apps/gaia/`. A file passes from one owner to the next only
along a dependency of section 2. Every path was checked at `edc29a19b`.

| Files | Owners in order |
| --- | --- |
| `src/domain/tracker-model/@types/Pipeline.ts`, `src/adapters/pipeline/PipelineFile.ts`, `PipelineProblemWording.ts`, `@types/PipelineProblem.ts`, `FrozenPipelineProblems.json`, the version and draft files' ingestion and writers (`PipelineDraftFileIngestion.ts`, `PipelineVersionFileIngestion.ts` and their neighbours) with their frozen tables, `utils/PipelineDefinitionUtil.ts`, `PipelineChangeUtil.ts`, `utils/HookRulesUtil.ts`, `utils/DeliveringRowsUtil.ts` | 6.B; then 6.D; then 6.M |
| `constants/PipelineDefaults.ts`, `utils/PipelineFromDefinitionUtil.ts` (the bridge) | 6.B; then 6.D; then 6.G; then 6.C |
| The draft's edit files: `@types/PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `@types/PipelineDraftEdit.ts`, `utils/PipelineDraftEditUtil.ts`, `utils/PipelineDefinitionEditUtil.ts`, `src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`, `src/domain/tracker-model/PipelineDraftMoves.ts`, `Drafts.ts`, `DraftContents.ts` | 6.B; then 6.D; then 6.M |
| `.claude/rules/forge.md` | 6.B; then 6.D; then 6.G; then 6.C |
| `.claude/rules/skills.md` | 6.A; then 6.G |
| The command files (`src/shared/@types/ControlCommand.ts`, `cli/CommandTable.ts`, `cli/HelpText.ts`, `cli/Main.ts`, `cli/constants/JobVerbs.ts`), `src/services/control/ControlService.ts`, `docs/cli.md`, `docs/reference/refusals.md`, `src/shared/OperationRefusal.ts`, `src/domain/tracker-model/BoardRefusal.ts`, `src/adapters/utils/OperationRefusalWordingUtil.ts`, `RefusalDocumentUtil.ts` with their specs | 6.D; then 6.M; then 6.C |
| The log's types (`@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, `src/adapters/log/` with `FrozenLogProblems.json`, `src/adapters/utils/LogUtil.ts`, `FrozenHephaestusLogDetails.json`, `src/testing/EveryBoardLogRecord.ts`) | 6.D; then 6.M; then 6.C |
| `cli/constants/InstallVersion.ts`, `cli/FrozenInstalledSurface.json`, `cli/InstalledSurface.spec.ts`, `cli/adoption/` with `FrozenClaudeInstall.json` and `constants/AgentInstall.ts`, `cli/InstalledFiles.ts`, `cli/testing/InstalledSurfaceScan.ts`, `resources/templates/`, the install recording (`InstallChangeWatch`) | 6.A; then 6.M; then 6.C |
| `src/services/hephaestus/InstructionFiles.ts` | 6.A; then 6.P; then 6.G |
| `src/shared/constants/BoardDocuments.ts` | 6.A; then 6.M |
| `cli/hephaestus/DocumentLaunchText.ts`, `resources/prompts/DocumentAgentPrompt.md`, `BuiltInBriefTicketAgent.md` (moved by 6.A into `templates/TicketWriterInstructions.md`) | 6.A; then 6.P; then 6.G; then 6.C |
| The other launch files: `cli/hephaestus/HephaestusWording.ts` with its specs, `RunContextText.ts`, `src/services/hephaestus/AgentChildLaunch.ts`, `LaunchFacts.ts`, `@types/JobLaunchFacts.ts`, `@types/DrivePassRequest.ts`, the launch messages under `resources/prompts/` (`BuildPrompt.md`, `ReviewPrompt.md`, `AirlockReReviewMessage.md`, `AirlockReportMessage.md`, `BringUpToDateMessage.md`, `RunContextSection.md`, `ResumeMessage.md`, `WindDownMessage.md`), the other `resources/prompts/BuiltInBrief*.md` (removed) | 6.A; then 6.G; then 6.C |
| Customs' list of instruction files: `BuildJobCustoms.ts`, `src/services/lifecycle/@types/CustomsSubject.ts`, `CustomsDefinitionFilesCheck.ts` | 6.A |
| The sessions of a ticket's files and the document agents: `src/domain/tracker-model/ArtifactSessions.ts`, `@types/ArtifactSession.ts`, `utils/DocumentAgentJobUtil.ts`, `utils/ExpectedArtifactsUtil.ts`, `src/services/hephaestus/DocumentAgentSessions.ts`, `DocumentAgentWording.ts`, `src/services/control/ArtifactSessionControls.ts`, `ArtifactControls.ts`, `Bouncer.ts` | 6.P; then 6.G; then 6.C |
| The job kinds' files (`@types/Job.ts`, `Jobs.ts`, `constants/JobStates.ts`, `ChildEvents.ts`, `LaunchProfile.ts`), `src/services/hephaestus/LaunchSettings.ts`, `Playbook.ts`, `@types/PlaybookStep.ts` | 6.P; then 6.G; then 6.C |
| `src/domain/tracker-model/Board.ts` | 6.H; then 6.P; then 6.G; then 6.C |
| The agents' readings and budgets: `JobResumption.ts`, `RunContextFiles.ts`, `JobTicketDocuments.ts`, `utils/TicketWritingUtil.ts`, `utils/TicketDocumentReadingUtil.ts`, `src/shared/constants/DispatchProtocol.ts`, `AirlockLimits.ts`, `BuildJobSessions.ts`, `AirlockAgents.ts`, `resources/prompts/RedHandoffMessage.md`, `src/services/lifecycle/ReviewOutcome.ts`, the plan's mode in `TicketDocuments.ts` and `TicketDocumentControls.ts` | 6.G; then 6.C |
| `utils/ArtifactStepUtil.ts` | 6.G; then 6.N |
| `src/services/hephaestus/DrivePass.ts` | 6.G; then 6.C |
| The gate line and prepare files: `src/shared/constants/HephaestusLimits.ts`, `JobLines.ts`, `src/services/lifecycle/GateRun.ts`, `GateLineRun.ts`, `JobPreparation.ts`, `BuildJobPass.ts`, `TargetCatchUps.ts`, `BringUps.ts`, `JobGateRuns.ts` | 6.H; then 6.C |
| The gate profiles and statistics: `src/domain/tracker-model/GateProfiles.ts`, `@types/GateProfile.ts`, `GateProfilesFile.ts`, `FrozenGateProfilesProblems.json`, `GateProfiling.ts`, `src/services/control/GateProfileControls.ts`, a new reader of the gates' statistics | 6.H |
| `PlaybookMoves.ts`, `GateSettlement.ts`, `MergedTreeGating.ts`, `StaleGreenRegates.ts`, `BuildJobHold.ts`, `IncidentMoves.ts`, the Airlock's merge-in and landing (`AirlockMergeIn.ts`, `AirlockLandings.ts`, `AirlockAgentHistory.ts`, `CrashMatrix.merges.spec.ts`), `src/shared/constants/LifecycleLimits.ts` with its type, the next gate step (`utils/NextGateStepUtil.ts`, `JobNextGateSteps.ts`, `cli/hephaestus/NextGatesText.ts`), `src/shared/monitor/AttentionEntries.ts`, `src/services/hephaestus/@types/ScriptHookRun.ts` | 6.C |
| The board documents' services: `ConstitutionCommits.ts`, `ConstitutionCommitAirlock.ts`, `BoardDocumentVersions.ts`, `PipelineAgentSessions.ts`, `PipelineSetupConstitutions.ts`, `src/services/control/SettingControls.ts`, `TrackerChanges.ts`, `src/shared/@types/ControlContext.ts`, `cli/CommandControlContext.ts` | 6.D; then `ConstitutionCommits.ts`, `ConstitutionCommitAirlock.ts` 6.M; `BoardDocumentVersions.ts` 6.M, then 6.K |
| `AgentHookSessions.ts` (only the import of a hook's path) | 6.M |
| The frozen route and its drive (`cli/hephaestus/FrozenOneTicketRoute.json`, not amended; `HephaestusBuildJob.frozenRoute.spec.ts`, `cli/testing/BuildJobDrive.ts`), `src/testing/RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts`, `FrozenRootTrackerGitCalls.json`, the git recording, `src/testing/DrivePassHarness.ts`, `BoardFixtures.ts`, the end to end spec with its twin | 6.C |
| The contract's files (`packages/forge-contracts/@types/`, `constants/`, `package.json`'s version, `README.md`), `cli/hephaestus/routes/HephaestusRoutes.ts`, `CommandRoute.ts`, `BoardStateReader.ts`, the route recording, `docs/reference/hephaestus-api.md`, `bun.lock` for the contracts' version, forge's mappers (`src/adapters/board-document/utils/`, `src/adapters/board-commands/utils/`, `BoardCommandSamples.ts`), `BoardState.ts`, `BoardDocumentAssembly.ts`, `MonitorSnapshotAssembly.ts`, `src/services/render/PagePayloadAssembly.ts`, `PipelineFactsAssembly.ts`, `src/shared/constants/HephaestusApiContracts.ts`, `BoardVocabulary.parity.spec.ts` | 6.E; then 6.L; then 6.K; then 6.N |
| `src/services/hephaestus/TicketArtifactsAssembly.ts` | 6.P; then 6.N |
| `src/domain/tracker-model/TicketArtifactMoves.ts`, `src/services/artifact-storage/TicketArtifactListing.ts`, `CodeApprovalAssembly.ts` where it serves a ticket's version or its commits | 6.N |
| Gaia's server (`apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`, `src/adapters/page-api/BoardDocumentMapUtil.ts`, `src/lib/forge-client/HephaestusFetch.ts`, `src/adapters/forge-api/utils/`, `src/adapters/page-api/`), the page's contract types (`apps/gaia/page/@types/board/`, `page/board/api/`, `src/shared/constants/PageContractVersions.ts`, `src/shared/@types/board/`), `.claude/rules/gaia.md`, Gaia's forge recordings with `src/testing/RecordedAnswers.ts`, `src/lib/forge-client/ForgeClient.spec.ts` and `src/features/page-server/PageServer.spec.ts`, `apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md` | 6.E; then 6.L; then 6.K; then 6.N |
| Gaia's shared page files: `apps/gaia/page/styles/board/pipeline.css`, `page/testing/ArtboardScreens.tsx`, `page/Screens.visual.spec.ts`, `page/board/testing/PipelineFixture.ts`, `BoardStateFixture.ts`, `page/board/shared/commands/ControlCommandSender.ts`, `apps/gaia/docs/design/pipeline.md`, the dialogs' shared frame (`views/pipeline/parts/`, the shared models of `views/pipeline/dialogs/`), `views/pipeline/edit/`, `view/`, `panels/ArtifactsPanel*` | 6.F; then 6.J; then 6.O |
| `apps/gaia/page/board/views/pipeline/dialogs/steps/` (new; `AgentStepDialog*` moved in), `views/pipeline/hooks/`, `dialogs/HookDialog*`, `dialogs/InstructionsEditor*`, `page/board/utils/HookRunWordsUtil.ts`, `page/views/attention/AttentionModel.ts`, `page/board/testing/HookWaitFixture.ts`, `HookRulesFixture.ts` | 6.F; then `dialogs/steps/` and `InstructionsEditor*` 6.J for "Instructions' source" and the editor |
| `apps/gaia/page/board/views/documents/`, `page/styles/board/documents.css`, `markdown-editor.css` | 6.F (the Code and Split views' changes); then 6.J |
| `apps/gaia/page/board/views/pipeline/dialogs/gates/` (new; `GateDialog*` moved in), `views/pipeline/gates/` (the Gates panel) | 6.I |
| `apps/gaia/page/board/views/pipeline/panels/board-artifacts/` (new), `views/pipeline/agent-panel/` | 6.J |
| `apps/gaia/page/board/views/ticket-artifacts/` (with `HookWaitAlertModel.ts`, `CodeApproval*`, `TicketApproval*`), `page/styles/board/artifacts.css`, `page/board/testing/TicketArtifactsFixture.ts`, `CodeApprovalFixture.ts`, `TicketApprovalFixture.ts` | 6.O |

## 4. The packages

Effort is opus at medium unless marked. Every package is "build"; 6.A builds its reviewed note and writes no note first.
Each package's "Owns" adds its own files to its rows of section 3; a file outside them that its change needs goes, as a
line, to the owner section 2 names.

### 6.A Instructions

- Worktree `.claude/worktrees/6-A`; branch `claude/forge-context-pipeline-eb2941-6-A`; cut from C6. Depends on nothing.
  Effort **high** (the install's move, six defaults written in ASD-STE100, the switch of every agent's instructions
  slot, Customs).
- Owns: its rows of section 3 (first in the stage for the install, the launch's files and `skills.md`); new
  `src/domain/tracker-model/utils/InstructionNamesUtil.ts` with its spec; the six new or renamed templates of 6A section
  2 (`SpecWriterInstructions.md`, `TicketWriterInstructions.md`, `PlannerInstructions.md`, `BuilderInstructions.md`,
  `ReviewerInstructions.md`, `ReReviewerInstructions.md`); `SpecAgentBrief.md`, `PlanAgentBrief.md`,
  `ReReviewerBrief.md`, `ConflictReReviewerBrief.md` and nine of the ten `BuiltInBrief*.md`, removed; the tenth, 5.D's
  `BuiltInBriefTicketAgent.md`, moved into `TicketWriterInstructions.md`.
- Builds: 6A sections 1 to 10, as the note's section 11 gives them to 6.A, and the launch's half the note proposed for
  6.B (section 5). `AGENT_INSTRUCTION_FILES` and `InstructionsSource` in `InstructionFiles.ts`: a step of the six reads
  `forge/agents/<file>.md` at the main line's tip, else `<data>/agents/<file>.md` where git confirms the tip holds none,
  and is refused `main-line-unreadable` naming the copy's path where git cannot answer; never a branch, a worktree or a
  draft [19], [85], [118]; a conflict re-review reads Re-review's document, and `AirlockReReviewMessage.md` takes what
  `ConflictReReviewerBrief.md` adds [142] (`HumanCodeReviewReReviewMessage.md` is gone with 5.G); the fixed three read
  the program's `ProductOwnerPrompt.md`, `PipelineAgentBrief.md` and `AssistantBrief.md`, no longer installed [142],
  [179]; every reading records its path and the content hash in the launch's log record. The instructions document is
  the session's role brief for every agent (6A reading 10): the builder and the reviewer move to it from the first
  message in the three places of 6A section 4 (the Airlock agent's message, the ordinary launch and
  `conflictReReviewMessageOf`, all three still in `HephaestusWording.ts`); `BuildPrompt.md` and `ReviewPrompt.md` keep
  the job and lose the craft, which moves into `BuilderInstructions.md` and `ReviewerInstructions.md`; forge fills
  nothing in an instructions document, so a `{{...}}` in a copy reaches the agent as written (reading 2). The six
  defaults carry "What you deliver" with exactly the proposed Delivers (`spec.md`; `ticket.md`; `plan.md`,
  `illustration-*.html`, `notes-*.md`) and the Builder, Reviewer and Re-review none; they name no hand-over and no
  review account, ask for no file of their own and state no budget of calls [124], [148].
  `InstructionNamesUtil.deliveredNamesOf(markdown)` (6A section 8), with a spec that each proposed step's Delivers equal
  it for its default. **The constitution leaves the instructions [87]**: an agent whose reading held it at C6 (the Spec,
  Ticket and Plan agents, the builder, the reviewer, the re-reviewers and the pipeline agent; the Ticket agent has no
  run until 6.P, which gives it the same) gets `constitution.md` as labelled data in its first message instead, read as
  today (the main line's, the installed default where git confirms none, a refusal naming the board's file where git
  cannot answer; the pipeline agent's from the setup's draft, as `draftConstitutionOf` reads it); the product owner and
  the Assistant get none. This list is fixed in 6.A, and 6.G replaces it by each step's Context entry (section 5). The
  install: `InstalledFilePaths` and `AGENT_INSTALL` of 6A section 10; `<data>/default-constitution.md`; `update` removes
  the files it wrote under `<data>/briefs/defaults/` by their known names, then the folders if empty, and names a file
  it does not know; `init` writes only the new layout; `INSTALL_VERSION` rises once, from 56 to 57, with both frozen
  tables and the install recording retaken with their reason. `.claude/rules/skills.md` states the six step agents' one
  document each, the fixed agents' resources, and no `pipeline.json` or `briefs/defaults/`. Customs:
  `trackedInstructionPathsOf` goes with its callers, `BuildJobCustoms.ts`'s, `CustomsSubject.instructionFiles` and the
  part of `CustomsDefinitionFilesCheck.ts` that reads it; 2.C's landing rule on `forge/` refuses what it refused (6A
  section 7). `BoardDocuments.ts` gains the paths of a copy, its origin and a hook's file, the hook's beside
  `PipelineDraftControls.hookInstructionsPathOf`, which 6.M removes once its readers moved (`stage-4-leftovers.md` item
  6). A spec holds that no `JobRole` lacks an instructions source, the `effect-reader` role being gone with 5.B (6A
  reading 16); the `ticket` step's source exists for 6.P to read, and no launch reads it before S6-P.
- Takes: `stage-4-leftovers.md` item 6 (the path added beside); `lines/2-E-unowned.md` item 4 (the job folder named in
  the launch messages it splits: the hand-over and the job folder stay in the job's launch message, never in an
  instructions document); `stage-2-leftovers.md` item 2 and `cut-stage-5.md` section 6 (the Ticket step's agent's text
  installed as `ticket-writer.md`); `stage-1-leftovers.md` item 11 (the constitution's reading). No
  `lines/5-*-to-6-A.md` exists.
- Hands: to 6.G (`lines/6-A-to-6-G.md`): the fixed list of the agents that get the constitution, to replace by each
  step's Context entry, and the resuming message's constitution when it changed [19]; `{{callBudget}}` in
  `BuildPrompt.md`, `ReviewPrompt.md`, `AirlockReReviewMessage.md` and `AirlockReportMessage.md`; the [179] spec of the
  launch; the rewording of the rule file's [183] sentence (section 2); the sentences of what it adds for
  `.claude/rules/forge.md`. To 6.P (`lines/6-A-to-6-P.md`): the `ticket` step's `InstructionsSource` and the Ticket
  agent's place in the fixed list of the constitution. To 6.M (`lines/6-A-to-6-M.md`): the paths of `BoardDocuments.ts`,
  the reading of a default's text and its hash for "Copy and change", and the readers of `hookInstructionsPathOf` to
  move. To 6.K (`lines/6-A-to-6-K.md`): `InstructionsSource`, `deliveredNamesOf`, the content hash's form (its first
  four hex digits on the screens). To 6.C (`lines/6-A-to-6-C.md`): a git call shape the reading of a copy needs that the
  recording lacks.
- Decisions: [16], [19], [71], [83], [85], [87], [99], [112], [118], [124], [132], [134], [142], [148], [153], [163],
  [169], [173], [177], [178], [179], [183].
- Done when: the handoff's 6.A "Done when": a launch reads a board's copy from the main line and forge's default from
  `.forge/agents/`, never from a ticket's branch or worktree; only the six agents of [142] are read from a copy (a file
  for any other agent is never looked for; the command that copies is 6.M's); with no copy on the main line the agent
  reads the default again; a renamed hook keeps its own instructions [163]; `apps/forge/cli/InstalledSurface.spec.ts`
  holds the new surface; no default instruction file names a hand-over or a review file; the install recording is taken
  again. Also: the instructions document is every agent's role brief and no first message holds it; the constitution
  reaches the agents of the fixed list as labelled data and is in no instructions reading; `update` moves an installed
  data folder from `briefs/defaults/` and names a file it does not know; `deliveredNamesOf` and the defaults' Delivers
  agree; Customs reads no list of instruction files; no sentence of `.claude/rules/forge.md` is untrue; the frozen route
  holds in twenty separate runs; `bun run verify:forge` is green.
- Tests: each source (a copy, no copy confirmed by git, git that cannot answer) for each of the six; a conflict
  re-review on Re-review's document; the fixed three on the program's text whatever a draft holds; a `{{...}}` in a copy
  sent as written; the role brief and the first message of each agent kind; `deliveredNamesOf` with no section, a nested
  heading, a name with `/`, a repeated name; `update` over a data folder of stage 5's layout with one file it did not
  write.

### 6.B Steps and gate steps in the record and the draft

- Worktree `.claude/worktrees/6-B`; branch `claude/forge-context-pipeline-eb2941-6-B`; cut from C6. Depends on nothing.
  Effort medium. The record's half of the handoff's 6.B and 6.C, and the draft's edits of 6.D "from 6.B" and "from 6.C"
  (1.A section 4).
- Owns: its rows of section 3; `.claude/rules/forge.md` first in the stage, for the format it raises.
- Builds: 1.A section 3.3's agent steps: `context` on every agent step [16], [20], [87] (entries `delivered-file` and
  `constitution`; "Add context" offers artifacts only in this run [163] (A3)); `turnsUntilFirstDelivery` on Spec, Ticket
  and Plan, starting at 75 [170]; `howThePlanIsMade` on Plan only, `the-planner-works-alone` or
  `in-a-conversation-with-you` [39], [163] (C1); `boundTurns` on Builder (150), Reviewer (75) and Re-review (75) [148];
  `readsTheCode` on Reviewer and Re-review, on by default [175]. The gate steps: `GateStep.enabled` ("Run build gates",
  "Run review gates") [114], `AirlockMergeStep.runMergeGates` ("Run merge gates") [159], and `whenAGateFails` on each,
  `returns-the-work` with `atMostTimes`, 2 by default [145], or `halts-for-you`. The definition forge starts from (1.A
  section 5.1): every agent step's Context holds the constitution, "Added by default"; Builder, Reviewer and Re-review
  hold the ticket's own document of both routes, `ticket.md` and `spec.md`, the one of the route not taken dormant
  [174], and `plan.md` [125], [163] (D20); Plan holds `spec.md`. The refusals, each at its row and each with its allowed
  twin: a step's Context entry that no earlier row delivers, or that only a later row delivers
  (`reads-what-nothing-earlier-delivers`), kept dormant where its only deliverer is off or on the route not taken [23],
  [174]; a Delivers entry a later step's Context names (`delivery-still-read`) [96]; a bound or
  `turnsUntilFirstDelivery` under 1, and an `atMostTimes` under 1 [96]; a bound over 200 is stored, not refused [106]
  (the dialog's warning is Gaia's, 6.F). The draft's edits: `save-agent-step` with the new fields, `save-gate-step` with
  `whenAGateFails`, `set-step-switch` on a gate step (`enabled`; on Airlock merge `runMergeGates`). In the same raise,
  the shapes 6.D fills: the draft's `boardDocumentChanges` and `leftDialogs` (1.A section 3.6), stored empty, and the
  version's `boardDocumentsCommit`, stored null (section 5). The definition's format rises once, from 9 to 10, and the
  draft's own format once, from 1 to 2, for its two new keys; the rule file states both; the frozen tables of the
  record, the version and the draft retaken with their reason. Nothing reads the new fields yet: 6.G runs the agent
  steps' fields, 6.C the gate steps'. No step holds anything for the product owner, the pipeline agent or the Assistant
  [179]. Stage 5's two gaps in the draft's refusals (`stage-5-leftovers.md` item 11): `delivery-still-read` covers a
  hook reader's Context and Reads in the draft as it covers an approval's lists and a hook done by User, not only at
  "Update pipeline"; and a refusal raised inside a hook's move or save carries its row and field, since
  `PipelineDefinitionEditUtil.definitionAfterEdit` returns the definition it made beside the refusal
  (`lines/5-E-unowned.md` item 2), so `CommandRoute.editedDefinitionOf` places it (a line to 6.E for the route), and a
  refusal from `pipeline-update` carries its `place`.
- Takes: 1.A section 4's rows for `context`, the bounds, `howThePlanIsMade`, `readsTheCode`, `GateStep.enabled`,
  `runMergeGates`, `whenAGateFails`, `boardDocumentChanges` and `leftDialogs`; `stage-5-leftovers.md` item 11 with
  `lines/5-E-unowned.md` item 2. No `lines/5-*-to-6-B.md` exists.
- Hands: to 6.D (`lines/6-B-to-6-D.md`): the shapes of `boardDocumentChanges`, `leftDialogs` and `boardDocumentsCommit`;
  the rule file, which 6.D owns next. To 6.E (`lines/6-B-to-6-E.md`): the fields, the edits' shapes, the problems at
  rows and the place of a refusal raised inside an edit. To 6.G (`lines/6-B-to-6-G.md`): the readers of a step's
  Context, bound, `turnsUntilFirstDelivery`, `howThePlanIsMade` and `readsTheCode` for a ticket's version [176]. To 6.C
  (`lines/6-B-to-6-C.md`): the readers of a gate step's switch, `runMergeGates` and `whenAGateFails`.
- Decisions: [16], [20], [23], [39], [87], [91], [96], [106], [114], [125], [145], [148], [159], [163], [170], [172],
  [174], [175], [176], [179].
- Done when: the record's part of the handoff's 6.B and 6.C "Done when": each agent step holds its Context, its model,
  effort and bound, with the defaults 150, 75 and 75, and 75 until the first delivery; only Plan has "How the plan is
  made"; each gate step holds its switch and its count, 2 by default, or "halts for you"; Airlock merge holds "Run merge
  gates". Also: each refusal with its allowed twin, [174]'s dormant Context entry kept; each draft edit of the new
  fields; the defaults of the definition forge starts from; the formats raised with the rule file's sentence; the frozen
  tables retaken with their reason; a hook reader's `delivery-still-read` refused in the draft, and a refusal inside a
  hook's move or save placed at its row; `bun run verify:forge` is green.
- Tests: each field's bounds and defaults; each refusal and its twin; each edit; a draft of the earlier format refused;
  [174] over both routes and a step switched off; a hook's Reads naming a file whose deliverer is removed, refused at
  the edit with its row; a `pipeline-update` refusal with its place.

### 6.H A gate line that hangs, prepare steps, and the gates' statistics

- Worktree `.claude/worktrees/6-H`; branch `claude/forge-context-pipeline-eb2941-6-H`; cut from C6. Depends on nothing.
  Effort medium. The half of the handoff's 6.C that needs no field of the record.
- Owns: its rows of section 3 (first in the stage for the gate line and prepare files, the gate profiles and
  `Board.ts`); a new reader of the gates' statistics beside `GateProfiling.ts`.
- Builds: [143]: a gate line or a prepare step that runs past a stop no screen shows and no board sets, 60 minutes
  (`LINE_TIME_BOUND_MILLISECONDS`, kept a constant of the program), ends as "could not run" (`cannot-run`), never red;
  it returns no work and counts against nothing (no failed pass, no red handoff, no return of a gate step's count), and
  the ticket waits with the failure shown until User runs it again (`gate-retry`) or moves it past (the incident's park,
  or `ticket-deliver-by-hand` where it is offered: no move by hand of 5.C moves a ticket past a gate that could not run,
  checked at `edc29a19b`); this holds for the build's and the review's gates, the merged tree's and a stale green's
  regate, and a prepare step, which today ends `setup-failed`; a gate step as a whole has no limit. [163] (D12), [108]:
  a prepare step runs once per worktree and again after every merge of the main line into it: the review's catch-up
  (`TargetCatchUps.ts`), the build's merge before "Builder fixes the merge", and the bring-up's merge (`BringUps.ts`,
  before its gates run through `BuildJobPass.ts`); the Airlock's tree is a worktree of its own and prepares once. The
  gate profiles keyed by the gate's id, with `fromDraft` (`lines/1-C-unowned.md` item 6; 1.A section 8), their stored
  format raised with its frozen table retaken. The gates' statistics: for each gate, its typical time and its red count
  over its last 30 runs, and before any run the benchmark's, read from the gate profile [163]; the reader is the service
  6.L serves. `stage-4-leftovers.md` item 13 (a script's own risks) as a reading: no domain is enforced for a line in
  this run (section 7).
- Takes: `lines/1-C-unowned.md` item 6; `stage-1-leftovers.md` item 3; `stage-4-leftovers.md` item 13; the bring-up's
  merge of 5.G section 9 (no line of 5.G names the prepare step).
- Hands: to 6.L (`lines/6-H-to-6-L.md`): the statistics' reader and its shape, the profiles' new key. To 6.C
  (`lines/6-H-to-6-C.md`): what its change needs in `Playbook.ts`, `DrivePass.ts`, `LaunchFacts.ts`, the log's types or
  the attention entries; a git call shape the recording lacks; the sentences of what it adds for the rule file.
- Decisions: [29], [52], [90], [107], [108], [143], [163], [172].
- Done when: the handoff's 6.C "Done when" for these parts: a gate line or a prepare step that hangs past the hidden
  stop (60 minutes) ends as "could not run", never red, returns no work, counts against nothing, and the ticket waits
  until User runs it again or moves it past; a gate step as a whole has no limit; a prepare step runs once per worktree
  and again after every merge of the main line into it; the Gates panel's typical time and red count are read from the
  last 30 runs, and from the benchmark before any run. Also: the gate profiles found by the gate's id; their frozen
  table retaken; the frozen route holds in twenty separate runs; `bun run verify:forge` is green.
- Tests: a gate line, a prepare step, a merged tree's gate and a stale green's regate stopped at the bound, each "could
  not run" with no count spent; `gate-retry` after it; a prepare step after each kind of merge, and none again without
  one; the statistics with no run, fewer than 30, and more; a profile of a renamed gate.

### 6.D Board documents in the draft

- Worktree `.claude/worktrees/6-D`; branch `claude/forge-context-pipeline-eb2941-6-D`; cut after 6.B is merged. Effort
  **high** (a write of the repository's main line from "Update pipeline", the draft's documents, the pipeline agent
  beside a document).
- Owns: its rows of section 3; the board documents' services row first.
- Builds: handoff 6.D. The constitution and a hook's own instructions are edited in the draft (`write-board-document`:
  the first save of a document makes the change, by User or by the pipeline agent beside the editor; later saves change
  no count [109], [112], [163] (D11c)), and reach the repository only by "Update pipeline", in one commit with the new
  version (`ConstitutionCommits.commitBoardDocuments`, whose callers are now Apply and "Update pipeline"; the version
  records the commit as `boardDocumentsCommit`) [92], [118], [164]. The draft differs while a change leaves a document
  unlike the main line; "Discard changes" drops it; a rollback changes no document [132]; a document that arrives by a
  pull or a merge is read as the main line has it and makes no version. Forge's default opens read only, with no agent
  beside it: an edit of a default is refused at the command. A board document shows its version, the commit of its file
  on the main line [134], [173], and who applied it, the applier of the version whose `boardDocumentsCommit` last
  changed the file, else the commit's author (6A reading 15); it asks for no sign-off [153]. The pipeline agent helps
  beside a board document in edit mode, its edits joining the draft as its own ([112], [163] (D11c);
  `PipelineAgentSessions.ts`), and gets that document's draft text as labelled data. The draft's `leftDialogs` where a
  dialog leads to the editor ("Open" on Instructions, "Write" in "Add a hook"). [178] reads the draft's file of a hook
  and the main line, and the `gate` verbs check it too (`stage-4-leftovers.md` item 5:
  `PipelineDraftControls.instructionsProblemOf` moved to a file of its own under `src/services/control/` and joined to
  `SettingControls.definitionProblemOf`, with `ControlContext.mainBoardDocumentOf`). [177]: removing a hook leaves its
  file, and a spec holds it. The setup's own constitution draft stays in `pipeline-setup.json` until 8.A
  (`stage-1-leftovers.md` item 1).
- Takes: `lines/6-B-to-6-D.md`; `stage-4-leftovers.md` item 5 with `lines/4-A-unowned.md` items 3 and 6 and
  `lines/4-H-unowned.md` item 2; `stage-2-leftovers.md` item 7 (the versions' first reader); `stage-1-leftovers.md` item
  1 for the edit draft.
- Hands: to 6.M (`lines/6-D-to-6-M.md`): the write path, the commit and its removal case, the draft's change of a copy.
  To 6.G (`lines/6-D-to-6-G.md`): the rule file, which 6.G owns next. To 6.K (`lines/6-D-to-6-K.md`): the commands'
  kinds and payloads, the versions' reader, who applied, `leftDialogs`. To 6.C (`lines/6-D-to-6-C.md`): what its change
  needs in `Board.ts`, `Playbook.ts` or the git recording.
- Decisions: [71] as narrowed by [153], [75], [92], [109], [110], [112], [118], [132], [134], [153], [163], [164],
  [173], [177], [178].
- Done when: the handoff's 6.D "Done when": an edit of the constitution or of a hook's own instructions lives in the
  draft and reaches the repository only by "Update pipeline", in one commit with the new version (a copy's at S6-M);
  forge's default opens read only, with no agent beside it; a board document shows its version and who applied it, and
  asks for no sign-off. Also: a `gate` verb refuses a draft that holds an agent hook with no instructions in the draft
  or on the main line; a rollback leaves the documents; the draft's and the log's frozen tables retaken with their
  reason; the rule file names "Update pipeline" as the commit's caller; `bun run verify:forge` is green.
- Tests: a write by User and by the pipeline agent counted once; the commit at update with a constitution and a hook's
  file, and none when no document changed; discard; rollback; a document changed by a pull; an edit of a default
  refused; who applied, by a version and by a commit no version made; a `gate` verb over a hook with no file.

### 6.M Copies of instructions in the draft

- Worktree `.claude/worktrees/6-M`; branch `claude/forge-context-pipeline-eb2941-6-M`; cut after 6.A and 6.D are merged.
  Effort medium. The copies' half of 6A section 11's 6.D row.
- Owns: its rows of section 3 (after 6.D and 6.A); `AgentHookSessions.ts` and `PipelineDraftControls.ts` for the readers
  of a hook's path.
- Builds: `copy-instructions` of a `CopyableAgentStep` only [142], a copy of any other agent refused at the command (1.A
  section 9.3); its draft change holds the copy and its origin, `copiedFromDefaultMarkdown` beside
  `copiedFromDefaultHash`, which a later `write` of the copy keeps (6A section 5); `return-instructions-to-default`
  takes both out of the draft; "Update pipeline" commits `forge/agents/<file>.md` and
  `forge/agents/copied-from/<file>.md` in the one commit, and removes both on a return, so the agent reads the default
  again [85], [99]; the origin of the document shown (the draft's, else `copied-from/` on the main line) and the
  default's hash, for the notice and the comparison 6.K serves; a copy that arrives by a pull or a merge makes no
  version [132]. `hookInstructionsPathOf`'s readers move to `BoardDocuments.ts`, and the old export goes
  (`stage-4-leftovers.md` item 6). The install's tables retaken at 6.A's number where a verb or an installed text it
  changes moves them.
- Takes: `lines/6-A-to-6-M.md`, `lines/6-D-to-6-M.md`; `stage-4-leftovers.md` item 6.
- Hands: to 6.K (`lines/6-M-to-6-K.md`): the commands, the origin's reader and `BoardDocumentVersions.ts`. To 6.C
  (`lines/6-M-to-6-C.md`): the rule file's sentences on copies; any line for `Board.ts` or the git recording.
- Decisions: [83], [85], [92], [99], [112], [118], [132], [134], [142], [153], [164].
- Done when: of the handoff's 6.A and 6.D "Done when": only the six agents of [142] can be copied; removing a copy puts
  the agent back on the default; an edit of a copy lives in the draft and reaches the repository only by "Update
  pipeline", in one commit with the new version. Also: a copy's origin survives its later writes and an update; no file
  names `PipelineDraftControls.hookInstructionsPathOf`; `bun run verify:forge` is green.
- Tests: copy, write, update, return and update again, each commit's paths; a copy of the product owner refused; a copy
  only in the draft when forge's default changes.

### 6.P The Ticket step's agent and a session of any markdown file

- Worktree `.claude/worktrees/6-P`; branch `claude/forge-context-pipeline-eb2941-6-P`; cut after 6.A and 6.H are merged.
  Effort **high** (a session's job typed by its file across the Playbook, the Board and the controls; a new role). Stage
  5's leftover that no package of it built (`stage-5-leftovers.md` items 1 and 2), and the Ticket step's agent as a run,
  which 6A reading 12 gave 5.D.
- Owns: its rows of section 3: the sessions of a ticket's files and the document agents first; the job kinds' files,
  `LaunchSettings.ts`, `Playbook.ts` and `@types/PlaybookStep.ts` first; `Board.ts` after 6.H; `InstructionFiles.ts`,
  `DocumentLaunchText.ts` and `DocumentAgentPrompt.md` after 6.A; `TicketArtifactsAssembly.ts` first.
- Builds: a document agent's job named by the file its session is on, beside `TicketDocumentKind`, which stays for the
  readers of the spec's and the plan's standing ("Add beside, remove last"; its removal is 9.A's): the Playbook step
  `launch-document-agent` by file name, `DocumentAgentSessions.ts`, `DocumentAgentJobUtil.ts` and
  `DocumentLaunchText.ts`. A message queued in the session of `ticket.md` or of a hook's markdown file starts a turn of
  that file's agent; Compact, Clear and the turn stop of `ArtifactSessionControls.ts` act on it and answer `changed:
  true`; a hook's offer (`ArtifactSessions.offerHookVersion`) is addressed to User and starts no turn; the board fills
  `agentJobId` for any file's session, not the spec's and the plan's only (`TicketArtifactsAssembly.ts`). The Ticket
  step's agent runs as its own role, `ticket-writer`, on `ticket.md` in the route "Single ticket", as the Spec agent
  runs on `spec.md` in the other: its instructions are the `ticket` step's of 6.A (`ticket-writer.md`), it gets the
  constitution as the Spec agent does on 6.A's fixed list, and it launches on the Spec agent's model and effort until
  6.G reads the Ticket step's own from the record. `ArtifactSessions.documentKindOf` finds the spec and the plan by the
  ticket's own steps (the first Delivers entry of the Spec and Plan steps), not among opened documents, so the first
  save of `spec.md` on a draft filed by `ticket add` goes to `TicketDocuments.save` and opens the documents
  (`lines/5-J-unowned.md` item 1); the documents recording's planted opened record goes where the recording no longer
  needs it. The new role reaches no stored format: a job's role is read as the stored job file has it, and the progress
  file's frozen table is retaken only if a stored field changes.
- Takes: `stage-5-leftovers.md` items 1 and 2, with `lines/5-B-to-5-C.md` item 5, `lines/5-C-unowned.md` item 4 and
  `lines/5-J-unowned.md` item 1; 6A reading 12; `lines/6-A-to-6-P.md`.
- Hands: to 6.G (`lines/6-P-to-6-G.md`): the Ticket step's model, effort, Context and bound before its first delivery,
  to read from the record like every step's; the sentence of a turn in any file's session for `.claude/rules/forge.md`;
  the session files, which 6.G owns next. To 6.N (`lines/6-P-to-6-N.md`): `agentJobId` and the session's file in the
  mappers, where the contract's types need them. To 6.C (`lines/6-P-to-6-C.md`): what its change needs in the command
  files, the log's types or the git recording.
- Decisions: [16], [87], [142], [163], [170], [179].
- Done when: a message queued in the session of `ticket.md` and of a hook's markdown file starts that file's agent's
  turn, and Compact, Clear and the turn stop act on it; a hook's offer starts no turn; the Ticket step's agent launches
  as `ticket-writer` reading the `ticket` step's instructions from the main line's copy or forge's default; `agentJobId`
  is filled for any file's session; the first save of `spec.md` on a draft filed by `ticket add` opens the documents;
  the end to end specs of stages 1 to 5 pass; the frozen route holds in twenty separate runs; `bun run verify:forge` is
  green.
- Tests: a turn on `ticket.md` and on a hook's markdown file; Compact, Clear and the turn stop on each; a hook's offer
  with no turn; the Ticket agent's launch with a copy and with the default; the first save of `spec.md` on a ticket
  filed by `ticket add`; a held ticket's message starts no turn.

### 6.G Agent steps at launch

- Worktree `.claude/worktrees/6-G`; branch `claude/forge-context-pipeline-eb2941-6-G`; cut after 6.D and 6.P are merged
  (6.A and 6.B through them). Effort **high** (handoff: every agent's launch, its context and its bound).
- Owns: its rows of section 3 (after 6.A for the launch's files and `skills.md`; after 6.P for `InstructionFiles.ts`,
  `DocumentLaunchText.ts`, the sessions' and the job kinds' files, `LaunchSettings.ts`, `Playbook.ts` and `Board.ts`
  where a launch needs them; after 6.D for the bridge, `PipelineDefaults.ts` and `forge.md`).
- Builds: the launch's half of the handoff's 6.B. A step's agent launches with the model, effort, Context and bound in
  turns of the ticket's own version [176]: from here on it gets what its Context names and nothing else [16]
  (`ArtifactStepUtil.namesReadByRowOf` reads the step's Context; `DEFAULT_DOCUMENTS_OF_ROLE`, `FIXED_DOCUMENTS_OF_ROLE`
  and a pipeline's `agents.*.documents` are read by no launch, and the types stay until 9.A, section 5); the
  constitution reaches a step's agent only by its Context entry, in place of 6.A's fixed list, and again in the message
  that resumes it when it changed [19]. The bounds: Builder 150, Reviewer and Re-review 75 by default [148], read from
  the record; Spec, Ticket and Plan bound only until they first deliver their document, then none [170]
  (`DOCUMENT_AGENT_BOUND_TURNS_BEFORE_DELIVERY` in `DocumentAgentSessions.ts` replaced by the step's
  `turnsUntilFirstDelivery`); the Ticket step's agent on its own model and effort (6.P's line); no prompt states a
  budget of calls (`{{callBudget}}` gone from every launch message: `BuildPrompt.md`, `ReviewPrompt.md`,
  `AirlockReReviewMessage.md`, `AirlockReportMessage.md`, `BringUpToDateMessage.md` and `RedHandoffMessage.md`;
  `HephaestusWording.ts`, `BuildJobSessions.callBudgetOf`, `TargetCatchUps.ts`' launch and `AirlockAgents.ts` read the
  job's bound in turns instead of `DISPATCH_PROTOCOL`'s and `AirlockLimits.ts`' budgets; the wind-down at the bound)
  [148]; the Assistant's own limit per turn stays, as it is no step [179]; `.claude/rules/skills.md` states it. The plan
  is made alone or in a conversation, as the ticket's version says, and the Spec and Ticket steps have no such choice
  [39], [163]. [175]: a reviewer whose "A snapshot of the code" is off gets no code, and its review that does not hold
  returns the work to the builder, resumed in its session; such a reviewer never gets the bring-up
  (`JobResumption.lastWorkerOf`, read by `BringUps.ts` and `AirlockAgentHistory.ts`); the rule file's sentence on a
  review that does not hold names the exception. [179]: a spec holds that a version or a draft holding any model for the
  product owner, the pipeline agent or the Assistant changes no launch. `RunContextSection.md`'s wording with the
  constitution among the Context (`lines/2-I-unowned.md` item 5). The rule file's [183] sentence reworded on 6.A's line.
- Takes: `lines/6-A-to-6-G.md`, `lines/6-B-to-6-G.md`, `lines/6-D-to-6-G.md`, `lines/6-P-to-6-G.md`;
  `lines/2-I-unowned.md` item 5; `cut-stage-5.md` section 6 (the reviewer with no snapshot under [175]).
- Hands: to 6.C (`lines/6-G-to-6-C.md`): `NextGateStepUtil.ts` for the builder resumed by [175] (Review gates, section
  "Decision [183] in this stage"); what its change needs in the gate files; a git call shape the recording lacks; the
  rule file, which 6.C owns next. To 6.N (`lines/6-G-to-6-N.md`): the monitor snapshot's `callBudget` read from the
  job's bound in turns.
- Decisions: [16], [19], [20], [39], [53], [55], [87], [91], [106], [125], [148], [163], [170], [175], [176], [179],
  [183].
- Done when: the handoff's 6.B "Done when": a step's agent launches with the model, effort, context and bound in turns
  that the record holds; the defaults are 150 turns for the builder and 75 for the reviewer and the second reviewer; the
  Spec, Ticket and Plan agents are bound in turns only until they first deliver their document (the run's own: 75) and
  not after it; no prompt states a budget of calls; a bound under 1 is refused and one over 200 only warns (6.B's
  record, 6.F's dialog); the plan is made alone or in a conversation, as the board says, and the Spec and Ticket steps
  have no such choice. Also: an agent reads no file its Context does not name; the constitution reaches it only through
  its Context, at launch and at a resume after it changed; [175] and [179] have their specs; both rule files are true;
  the end to end specs of stages 1 to 5 pass; the frozen route holds in twenty separate runs; `bun run verify:forge` is
  green.
- Tests: a builder whose Context names `plan.md` and not `spec.md`; a reviewer with the constitution taken out; a
  constitution changed between a launch and its resume; the bound of each step, before and after a first delivery; the
  Ticket step's agent on its own model; a bring-up and an Airlock agent told no budget of calls; a reviewer without the
  code whose review does not hold; the plan made each way; a draft holding a model for the Assistant.

### 6.C Gate steps in the flow, and the stage's end to end

- Worktree `.claude/worktrees/6-C`; branch `claude/forge-context-pipeline-eb2941-6-C`; cut after 6.G and 6.M are merged
  (6.H and 6.P through 6.G). Effort **high** (every red and every placement of a gate step, the bring-up's reads, the
  end to end spec).
- Owns: its rows of section 3 (after 6.G for the launch's files, `DrivePass.ts`, `Playbook.ts`, `Board.ts`, the
  sessions' and the job kinds' files and `forge.md`; after 6.H for the gate line files; after 6.M for the command files,
  the log's types and the install's tables); the end to end spec with its twin.
- Builds: the flow's half of the handoff's 6.C, and the end to end. Each gate step runs only with its switch on [114];
  with "Run merge gates" off the merged tree lands ungated, the board's choice [159]; "Re-review after a conflict" is
  off when Review is off [121]; a ticket reads its gate steps from its own version [176]. A red gate returns the work to
  the last agent that worked on the code [53], [147], at most the gate step's count, 2 by default [145], and past it the
  ticket waits for User as a red past its count does today; "halts for you" makes the ticket wait for User at the first
  red, with the gate's output, and returns no work. The same at the Airlock and after a stale green, with Airlock
  merge's count (3A section 8). The bring-up reads the switches and the count: the review's gates where the Review phase
  is on and "Run review gates" is on, none where it is off [163] (D25f), the build's where the Review phase is off; its
  count is that gate step's in place of `RED_HANDOFF_RESUMES_BEFORE_PARKING` (`BringUps.redResumesAreSpent`), and "halts
  for you" abandons it at the first red (5.G section 9 and reading 6, `lines/5-G-unowned.md` item 1); with "Run merge
  gates" off, `MergedTreeGating.ts` measures the agents' change with no gate run. [183]: `NextGateStepUtil` tells "none"
  where the next gate step is off, and Review gates to the builder resumed by [175] (6.G's line).
  `RED_HANDOFF_RESUMES_BEFORE_PARKING` is read by no gate step and stays for what else reads it. The stage's end to end
  spec (section 2), and the lines of 6.G, 6.H, 6.M and 6.P for the files it owns. Stage 5's Airlock specs with the next
  owner of `MergedTreeGating.ts`' neighbours (`lines/5-I-unowned.md` items 6, 7 and 9): an agent's change at the merge
  measured over and under Approve the code's threshold, the landing after a new sign-off (no gate run where `main` did
  not move, merged and gated again where it moved), and the landing's refusal of a head git cannot read
  (`AirlockLandings.ts`, `git-failed`), on recorded answers of the diffs `CodeApprovalGitReadings.integration.spec.ts`
  records, retaken with the git recording. A script hook's Reads that name `meta.json` get the record
  (`ScriptHookRun.readsKeptByForge`, `lines/5-I-unowned.md` item 4), with the next change of a script hook's launch.
- Takes: `lines/6-A-to-6-C.md`, `lines/6-B-to-6-C.md`, `lines/6-D-to-6-C.md`, `lines/6-G-to-6-C.md`,
  `lines/6-H-to-6-C.md`, `lines/6-M-to-6-C.md`, `lines/6-P-to-6-C.md`; `lines/5-G-unowned.md` item 1 (5.G section 9);
  `lines/5-I-unowned.md` items 4, 6, the Airlock's part of 7, and 9; 3A section 8's row "Gate steps' `whenAGateFails` on
  a red at the Airlock and after a stale green".
- Hands: none known. A line for the contract or Gaia (a new attention kind, if "halts for you" needs one) goes to
  `lines/6-C-unowned.md` with 8.D proposed.
- Decisions: [52], [53], [90], [107], [114], [121], [143], [145], [147], [159], [163], [172], [176], [183].
- Done when: the handoff's 6.C "Done when" not met by 6.H: each gate step has its switch and its count, 2 by default, or
  "halts for you"; a red gate returns the work to the last agent that worked on the code; "Re-review after a conflict"
  is off when Review is off; the stage's "End to end" spec passes on the merged work of 6.A, 6.G, 6.H, 6.M and 6.P.
  Also: the bring-up and the Airlock read the switches and the counts; the Airlock's specs of stage 5's lines pass; a
  code agent is told no gates where its next gate step is off; the end to end specs of stages 1 to 5 pass; the frozen
  route holds, unamended, in twenty separate runs; the frozen tables it moves are retaken with their reason; `bun run
  verify` is green.
- Tests: each gate step switched off, Airlock merge with "Run merge gates" off; a red returned twice and then waiting; a
  count of 1 and of 3; "halts for you" in each gate step, at the Airlock and in a bring-up; the next gate step told
  "none"; a bring-up with "Run review gates" off; an agent's change at the merge over and under the threshold; a landing
  over a head git cannot read.

### 6.E Contract and Gaia's server: steps and gate steps in the record

- Worktree `.claude/worktrees/6-E`; branch `claude/forge-context-pipeline-eb2941-6-E`; cut after 6.B is merged. Effort
  medium. The record's part of handoff 6.E.
- Owns: its rows of section 3, first in the stage.
- Builds: an agent step's fields (Context, the bound, `turnsUntilFirstDelivery`, `howThePlanIsMade`, `readsTheCode`) and
  a gate step's (its switch, its count or "halts for you", "Run merge gates") in the definition and the draft; the
  command kinds that edit an agent step and a gate step, relayed as the draft's edits; the problems at rows. Each with
  its mapper, its registry entry and its recording; the versions raised.
- Takes: `lines/6-B-to-6-E.md` (with the place of a refusal raised inside a hook's move or save, which
  `CommandRoute.editedDefinitionOf` serves, `lines/5-E-unowned.md` item 2); `lines/1-F-unowned.md` and
  `lines/1-G-unowned.md` (a route's registry entry and recording).
- Hands: to 6.F (`lines/6-E-to-6-F.md`): the page types and the edits.
- Decisions: [16], [39], [106], [114], [145], [148], [159], [163], [170], [175].
- Done when: the handoff's 6.E "Done when" for these additions: each has its mapper, its registry entry and its
  recording; `bun run verify` is green with no supported-forge warning.
- Tests: each field mapped both ways; each edit relayed with its answer and its refusal.

### 6.L Contract and Gaia's server: the gates' statistics

- Worktree `.claude/worktrees/6-L`; branch `claude/forge-context-pipeline-eb2941-6-L`; cut after 6.E and 6.H are merged.
  Effort medium.
- Owns: its rows of section 3 (after 6.E).
- Builds: for each gate, its typical time and red count over its last 30 runs, and the benchmark's before any run; the
  gate profiles by the gate's id; prepare steps as the record has them, with the fact that each runs once per worktree
  and after a merge of the main line [108], [163]. Each with its mapper, registry entry and recording.
- Takes: `lines/6-H-to-6-L.md`.
- Hands: to 6.I (`lines/6-L-to-6-I.md`): the page types.
- Decisions: [90], [108], [143], [163], [172].
- Done when: each addition has its mapper, its registry entry and its recording; `bun run verify` is green with no
  supported-forge warning.
- Tests: the statistics with no run, a benchmark only, and 30 runs; a profile served by the gate's id.

### 6.K Contract and Gaia's server: instructions and board documents

- Worktree `.claude/worktrees/6-K`; branch `claude/forge-context-pipeline-eb2941-6-K`; cut after 6.L and 6.M are merged.
  Effort medium. The board documents' part of handoff 6.E, and 6A section 11's 6.E row.
- Owns: its rows of section 3 (after 6.L); `BoardDocumentVersions.ts` (after 6.M).
- Builds: the list of a board document's versions and one version's content, read from the main line [134], [136]; for
  each of the six agents, its default, a board's copy, the default it was copied from and the comparison of the two, by
  6A section 5's rule; who applied a copy (reading 15); the names its instructions deliver
  (`InstructionNamesUtil.deliveredNamesOf`); the source tag, the path, and a hook's name for a hook's own document
  (reading 14); the board artifacts with their path, version and who uses each, for the panel "Board artifacts" [171];
  the command kinds that copy instructions, return them to the default and write a board document in the draft, with the
  pipeline agent beside it; the draft's `leftDialogs`. Each with its mapper, registry entry and recording.
- Takes: `lines/6-A-to-6-K.md`, `lines/6-D-to-6-K.md`, `lines/6-M-to-6-K.md`; `stage-2-leftovers.md` item 7 (the
  versions served).
- Hands: to 6.J (`lines/6-K-to-6-J.md`): the page types and commands.
- Decisions: [85], [99], [112], [118], [132], [134], [136], [142], [153], [163], [171], [173].
- Done when: each addition has its mapper, its registry entry and its recording; `bun run verify` is green with no
  supported-forge warning.
- Tests: each mapper; each command relayed with its answer and its refusal; an earlier version's content.

### 6.N Contract and Gaia's server: a ticket's artifacts by its own version

- Worktree `.claude/worktrees/6-N`; branch `claude/forge-context-pipeline-eb2941-6-N`; cut after 6.G and 6.K are merged.
  Effort **high** (a ticket's version on the board, a diff and a bring-up's gates served, the commits' makers).
- Owns: its rows of section 3 (after 6.K; `ArtifactStepUtil.ts` after 6.G).
- Builds: a passed hook point's list read from the ticket's own `TicketPipelineView.hookPoints` through the artifacts
  endpoint (`stage-4-leftovers.md` item 14); a hook named as the deliverer of a file (`deliveringRowId` beside flow
  rows, item 15); the ticket's current step in the board document (`stage-2-leftovers.md` item 9, `lines/3-B-unowned.md`
  item 4); the monitor snapshot's `callBudget` filled from the job's bound in turns, the field's name kept until 9.A
  (6.G's line); `agentJobId` and the session's file for any file's session (6.P's line). Stage 5's data a ticket's page
  lacks (`stage-5-leftovers.md` items 20 to 22, which name the handoff's 6.E): the ticket's own pipeline version and the
  main line's commit an approval was made from, for "Made from: ticket version … · main at …", and "Also available" read
  from the ticket's own version [33], [176] (`lines/5-M-unowned.md` item 3); who made each commit of Approve the code
  mapped to the run by 5.H's entries, not git's author name; the diff of the code User approves ("Open the diff", TK9)
  and the gates a bring-up ran (TK10's per-gate list). Each with its mapper, registry entry and recording.
- Takes: `lines/6-G-to-6-N.md`, `lines/6-P-to-6-N.md`; `stage-4-leftovers.md` items 14, 15 and 21
  (`TicketArtifactMoves.ts`); `lines/3-B-unowned.md` item 4; `lines/4-I-to-4-J.md`'s note on
  `TicketPipelineView.hookPoints`; `stage-5-leftovers.md` items 20, 21 and 22's data, with `lines/5-M-unowned.md` item
  3.
- Hands: to 6.O (`lines/6-N-to-6-O.md`): the page types.
- Decisions: [33], [120], [138], [163], [174], [176].
- Done when: each addition has its mapper, its registry entry and its recording; `bun run verify` is green with no
  supported-forge warning.
- Tests: a ticket past a hook point that a later version changed; a hook's undelivered file; the current step at each
  phase; an approval of a ticket filed under an earlier version; a commit made by an agent and one by a person; the diff
  of a branch with a merge commit; a bring-up's gates.

### 6.F Gaia: the steps

- Worktree `.claude/worktrees/6-F`; branch `claude/forge-context-pipeline-eb2941-6-F`; cut after 6.E is merged. Effort
  medium. The Steps package of handoff 6.F.
- Owns: its rows of section 3: `dialogs/steps/` and `views/pipeline/hooks/`, and first in the stage Gaia's shared page
  files, the dialogs' shared frame, `edit/`, `view/` and the Artifacts panel.
- Builds: PD4 to PD7, PD17 to PD20, PD30; Details and PE12; no "How it is made" in the Spec and Ticket dialogs [163]
  (C1); the Context field, whose "Add context" offers artifacts only [163] (A3); the bound, with the warning over 200
  turns [106]; "A snapshot of the code" on Reviewer and Re-review [175]; the Re-review's threshold in its dialog;
  "Compact" and "Clear" in the panel of the Spec, Ticket and Plan agents [170] (5.K placed them in the editor's chat,
  `DocumentChat.tsx`; 6.F adds them only where the spec draws them elsewhere); the Artifacts panel's "Used by" read from
  the steps' Context, and the names in an open row folding that row's Details open in view mode [163] (A4)
  (`stage-2-leftovers.md` item 9); `HookPointModel.ts`'s callers moved to `page/board/utils/HookPointNameUtil.ts`
  (`lines/4-J-unowned.md` item 1). Stage 5's page leftovers (`stage-5-leftovers.md` items 23 to 25): the editor's Code
  and Split views draw the changes as Preview does, which 5.K recorded as a deviation (`views/documents/`); a hook's
  session gets a Flint habitat of its own, not the spec agent's; `HookWaitFixture`'s Staging smoke no longer offers
  "Move past" at a no, which forge 7.2 makes the red's accept; and 6.F owns the next change of the page files 5.E edited
  to compile (`lines/5-E-unowned.md` item 1: `HookRunWordsUtil.ts`, `HookPointModel.ts`, `ArtifactsPanelModel.ts`,
  `ViewModeModel.ts`, `HookDialogModel.ts` and their fixtures and specs; `HookWaitAlertModel.ts` is 6.O's) and of
  `page/views/attention/AttentionModel.ts` (`lines/5-L-unowned.md` item 2). Each screen painted in both themes.
- Takes: `lines/6-E-to-6-F.md`; `lines/4-J-unowned.md` item 1; `stage-2-leftovers.md` item 9's parts above;
  `stage-5-leftovers.md` items 23, 24 and 25 with `lines/5-E-unowned.md` item 1 and `lines/5-L-unowned.md` item 2.
- Hands: to 6.J (`lines/6-F-to-6-J.md`): the step dialogs' place for "Instructions' source", the Delivers field's place
  for the names its instructions deliver, the fixture's steps.
- Decisions: [16], [39], [85], [88], [106], [120], [163], [170], [175].
- Done when: each control of spec: "Agent steps" and "Details" does what its table says; each of its states without an
  artboard is covered; PD4 to PD7, PD17 to PD20, PD30 and PE12 paint in both themes; each control has its `.dom.tsx`
  spec; `bun run verify:gaia` is green.
- Tests: each dialog's controls and refusals; the warning at 201 turns; "Add context" offering delivered files and
  nothing else; a change drawn in the Code and the Split view; a hook's session in its own habitat.

### 6.I Gaia: the gates

- Worktree `.claude/worktrees/6-I`; branch `claude/forge-context-pipeline-eb2941-6-I`; cut after 6.L is merged. Effort
  medium. The Gates package of handoff 6.F.
- Owns: its rows of section 3: `dialogs/gates/` (new, with `GateDialog*` moved in) and `views/pipeline/gates/`. It
  changes no shared page file (section 2).
- Builds: PD8, PD9, PD12 to PD14, PD23, PD24, PD31 to PD33; the Gates panel PV4, PE9, PE13, with each gate's typical
  time and red count over 30 runs and the benchmark before any run; a gate defined once and placed in any gate step in
  its own order [172]; each gate step's switch and its count or "halts for you" [114], [145]; "Re-review after a
  conflict" off, with its reason, when Review is off [121]; a prepare step's "runs once per worktree" [108]. Its classes
  (with the dark mapping's `.gate-cell-absent`, `lines/1-H-to-6-F.md` item 2), fixture entries, artboard entries and the
  gate step row's switch in `edit/` go as lines to 6.J, which paints them.
- Takes: `lines/6-L-to-6-I.md`; `lines/1-H-to-6-F.md` item 2.
- Hands: to 6.J (`lines/6-I-to-6-J.md`): the paint above.
- Decisions: [90], [107], [108], [114], [121], [145], [159], [163], [172].
- Done when: each control of spec: "Gate steps", "Edit gate and New gate", "Edit prepare step and Add a prepare step"
  and "The Gates panel" does what its table says; each of its states without an artboard is covered; each control has
  its `.dom.tsx` spec; `bun run verify:gaia` is green. Its screens paint in both themes at S6-J.
- Tests: each dialog's controls and refusals; a gate placed in three gate steps in different orders; the panel before
  any run.

### 6.J Gaia: board documents, the editors and the Board artifacts panel

- Worktree `.claude/worktrees/6-J`; branch `claude/forge-context-pipeline-eb2941-6-J`; cut after 6.F, 6.I and 6.K are
  merged. Effort **high** (six editor screens, the panel, the dialogs' instructions, and 6.I's paint).
- Owns: its rows of section 3: `panels/board-artifacts/` (new), the editor's uses for instructions and the constitution
  under `views/documents/` (5.K's editor), `views/pipeline/agent-panel/`; after 6.F, `views/documents/` with
  `documents.css` and `markdown-editor.css`, `dialogs/steps/` and `InstructionsEditor*` for "Instructions' source" and
  the editor, and Gaia's shared page files.
- Builds: PV7, PE14, PE15; ED1, ED2, ED4, ED5, ED6, ED8; the earlier versions of a board document, read only, which no
  artboard draws (spec: "The editor bar") [136]; the panel named "Board artifacts" [171], whose names in an open row
  fold that row's Details open in view mode [163]; the version of a board document and who applied it, with no sign-off
  [153]; "Instructions' source" in each step's dialog with "Open", "Copy and change" and "Back to forge's default"; the
  Delivers field's "The instructions also name …" with "Add it", and "The instructions do not name …" (6A section 8); a
  hook's own document by its name in the editor bar and its path in "Stored at", an argued deviation (6A reading 14); a
  removed hook's file listed nowhere (reading 13); forge's default read only with no agent beside it; the pipeline agent
  beside the constitution and a copy; the answering state of a comment in these editors as the dark mapping has it
  (`lines/1-H-to-6-F.md` item 1, in `documents.css` already). 6.I's screens painted from its lines. Each screen painted
  in both themes.
- Takes: `lines/6-K-to-6-J.md`, `lines/6-F-to-6-J.md`, `lines/6-I-to-6-J.md`; `lines/1-H-to-6-F.md` item 1.
- Hands: to 6.O (`lines/6-J-to-6-O.md`): the fixture's ticket artifacts.
- Decisions: [85], [88], [99], [112], [118], [120], [132], [134], [136], [142], [153], [163], [171], [177], [178].
- Done when: each control of spec: "The Board artifacts panel", "The editor bar" and "The markdown editor" (ED1, ED2,
  ED4 to ED6, ED8) does what its table says; each of its states without an artboard is covered; its screens and 6.I's
  paint in both themes; each control has its `.dom.tsx` spec; `bun run verify:gaia` is green.
- Tests: copy, edit, back to the default, each through the draft; the notice and the comparison; an earlier version read
  only; "Open" on a hook's own instructions in view and edit mode.

### 6.O Gaia: a ticket's artifacts by its own version

- Worktree `.claude/worktrees/6-O`; branch `claude/forge-context-pipeline-eb2941-6-O`; cut after 6.J and 6.N are merged.
  Effort **high** (the ticket's page by its own version, and the approval of the code's diff, gates and commits).
- Owns: its rows of section 3 (`views/ticket-artifacts/` with `artifacts.css` and its fixtures, 5.M's and 5.O's in stage
  5); Gaia's shared page files after 6.J.
- Builds: the ticket's artifacts page headed by the ticket's current step (`stage-2-leftovers.md` item 9); a passed hook
  point's list from the ticket's own version (`stage-4-leftovers.md` item 14); a hook's undelivered file shown under its
  hook (item 15). Stage 5's page leftovers on 6.N's data (`stage-5-leftovers.md` items 20 to 22): "Made from: ticket
  version … · main at …" and "Also available" from the ticket's own version on an approval (TK3, TK4); who made each
  commit on the code's row; "Open the diff" (TK9) and TK10's per-gate list of a bring-up, which `pipeline.md`'s
  deviations list as not built, struck from that list. Painted in both themes.
- Takes: `lines/6-N-to-6-O.md`, `lines/6-J-to-6-O.md`; `stage-5-leftovers.md` items 20, 21 and 22's page part.
- Hands: none known.
- Decisions: [33], [120], [138], [163], [174], [176].
- Done when: each control of spec: "A ticket's artifacts" and the approval of the code (TK9, TK10) that these change
  does what its table says; its screens paint in both themes; `bun run verify:gaia` is green.
- Tests: the heading at each phase; a passed hook point after the pipeline changed; a hook's file not yet delivered;
  "Made from" on an approval of a ticket filed under an earlier version; the diff opened from TK9; a bring-up's gates
  listed.


## 5. Owners this cut gives or changes

**Changed from the handoff, the note and the leftovers files, argued:**

- **6.B holds every record field of the stage and the draft's edits first.** The handoff gives `Pipeline.ts` to 6.B, the
  draft's edit files to 6.D, and has 6.C hand its fields to 6.B. One record package, as 5.A in stage 5, raises the
  formats once, and lets 6.D, 6.E, 6.G and 6.C start from a record that holds every field. The record's own work is
  small beside the runs, so 6.B runs first and alone in its files.
- **The handoff's 6.B is cut in two: the record (6.B) and the launch (6.G).** The launch needs 6.A's files (the
  instructions slot, the constitution's fixed list) and 6.B's fields; the record needs neither.
- **The handoff's 6.C is cut in three: 6.B's fields, 6.H's runs that need no field, 6.C's flow.** The stop, the prepare
  steps and the statistics run at C6; the switches and the counts need the record and the launch's files.
- **The handoff's 6.D is cut in two: the board documents (6.D) and the copies (6.M).** The copies need 6.A's defaults;
  the rest does not.
- **6.A takes the launch's instructions slot, not 6.G.** 6A section 11 proposes `HephaestusWording.ts`,
  `DocumentLaunchText.ts` and the prompts' split for 6.B. The installed builder and reviewer defaults are today's job
  prompts (section 1), so the install's move, the craft split and the role brief land together or the builder's launch
  loses its job between two merges. 6.G takes the files next.
- **The constitution as context in two steps.** 6.A takes it out of every instructions reading and gives it, as labelled
  data, to exactly the agents that read it at C6; 6.G replaces that list by each step's Context entry, which 6.B's
  record holds. So no agent loses or gains the constitution between merges, and [87] holds from S6-A.
- **The old instruction lists stay, read by no launch, until 9.A.** 6A section 11 asks 6.B to remove `InstructionEntry`,
  `DEFAULT_INSTRUCTIONS_OF_ROLE` and `PipelineUtil.resolvedInstructionsOf`. They are the old record's
  (`stage-1-leftovers.md` item 2), read by the setup record, `PipelineFactsAssembly.ts`, `PipelineFlowGraph.ts`, forge's
  and Gaia's mappers and the contract's `InstructionEntryDocument` and `defaultInstructionsOfRole`, whose owners run
  beside the record's. By "Add beside, remove last", 6.A stops reading them for a launch and 9.A removes them with the
  old record; the contract's removal is 9.C's major bump. `DEFAULT_DOCUMENTS_OF_ROLE` and `agents.*.documents` the same
  after 6.G.
- **The Ticket step's agent and a session of any markdown file are 6.P's.** 6A reading 12 gave the Ticket agent's run to
  5.D, which wrote only its text; `stage-5-leftovers.md` item 1 names "6.F with 6.B's roles" in the handoff's letters,
  where 6.F is Gaia's; item 2 names 6.D, "which owns the board's artifacts next", but `ArtifactSessions.ts` is a
  ticket's sessions, not a board document's. Both change the same files (the sessions, the Playbook step that launches a
  document agent, `Board.ts`'s caller of `documentKindOf`), which none of 6.D's files touch, so one package does both,
  after 6.A (the `ticket` step's instructions and `DocumentLaunchText.ts`) and 6.H (`Board.ts`), and before 6.G, which
  then launches the Ticket step's agent on the record like every step's.
- **The rule file passes 6.B, 6.D, 6.G, 6.C; `skills.md` 6.A, 6.G.** Each of those packages makes a sentence untrue
  (section 2), and each takes the file along a dependency.
- **`Board.ts` with 6.H first, then 6.P, 6.G and 6.C.** The gate profiles are reached through the Board; 6.P changes
  `documentKindOf`'s caller; 6.D and 6.M need no change there that is known, and hand one to 6.C.
- **`Playbook.ts` with 6.P first, then 6.G and 6.C.** The handoff gives it to 6.C alone; 6.P's Playbook step by file
  name comes first along the forge chain, and 6.C takes it last.
- **The Customs files with 6.A.** 6A section 7 proposes 6.A; nothing else in the stage changes them.
- **The contract and Gaia in four pairs** (section 2): 6.E with 6.F, 6.L with 6.I, 6.K with 6.J, 6.N with 6.O. The
  handoff's 6.F is three packages already; this cut keeps them, makes 6.I paint through 6.J (a reading), and adds 6.O
  for a ticket's artifacts, which `stage-2-leftovers.md` item 9 and `stage-4-leftovers.md` items 14 and 15 give to "6.E,
  then 6.F". `stage-5-leftovers.md` items 20 to 22 name the handoff's 6.E and 6.F for a ticket's version, the commits'
  makers, the diff and a bring-up's gates: they are a ticket's data and its page, so 6.N and 6.O.
- **`TicketArtifactMoves.ts` with 6.N** (`stage-4-leftovers.md` item 21 names 6.E): the contract package that serves a
  ticket's artifacts by its own version.
- **The gate verbs and [178] with 6.D** (`stage-4-leftovers.md` item 5 names 6.B "which owns the setup's controls
  next"): in this cut 6.D owns `PipelineDraftControls.ts`, `SettingControls.ts` and `TrackerChanges.ts` after 6.B, and
  changes the [178] check to read the draft's file of a hook.
- **The end to end spec with 6.C, as the handoff says**, now after 6.G: 6.C is forge's last package.
- **The install's number.** `INSTALL_VERSION` with both frozen tables and the install recording passes 6.A, 6.M, 6.C. It
  rises once, in 6.A, from 56 to 57, since 6.A removes names of the frozen surface; a later owner retakes the tables at
  57 unless its change removes a name.
- **Stage 5's Airlock lines with 6.C.** `lines/5-I-unowned.md` items 6, 7 and 9 give the Airlock's specs and files to
  "6.C, the next owner of `MergedTreeGating.ts`"; this cut keeps that, and adds `AirlockLandings.ts`,
  `AirlockAgentHistory.ts` and `CrashMatrix.merges.spec.ts` to 6.C's row.

**The hot files in stage 6**, from the handoff's table, corrected:

| Hot file | Handoff | Stage 6 owner |
| --- | --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | 6.B | 6.B, then 6.D, then 6.M |
| `Playbook.ts` | 6.C | 6.P, then 6.G, then 6.C |
| `Board.ts` | 6.C | 6.H, then 6.P, then 6.G, then 6.C |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 6.D | 6.B, then 6.D, then 6.M |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md` | 6.D | 6.D, then 6.M, then 6.C |
| `.claude/rules/forge.md` | 6.D | 6.B, then 6.D, then 6.G, then 6.C |
| `LogRecord.ts`, `LogRecordSchema.ts` | 6.D | 6.D, then 6.M, then 6.C |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 6.A | 6.A, then 6.M, then 6.C |
| `LaunchSettings.ts`, `AgentChildLaunch.ts`, `JobTicketDocuments.ts`, `DispatchProtocol.ts` | 6.B | `LaunchSettings.ts` 6.P, then 6.G, then 6.C; `AgentChildLaunch.ts` 6.A, then 6.G, then 6.C; `JobTicketDocuments.ts`, `DispatchProtocol.ts` 6.G, then 6.C |
| The contract's files and `HephaestusRoutes.ts` | 6.E | 6.E, then 6.L, then 6.K, then 6.N |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | 6.E | 6.E, then 6.L, then 6.K, then 6.N |
| `pipeline.css` | 6.F, Steps | 6.F, then 6.J, then 6.O |
| `ArtboardScreens.tsx`, `PipelineFixture.ts` | 6.F, Steps | 6.F, then 6.J, then 6.O |

**The frozen tables and the recordings in stage 6**, each with one owner at a time, taken last in its package; a table
that no change of its package moves is not retaken: `FrozenPipelineProblems.json` and the version's and draft's tables
6.B, then 6.D and 6.M where their changes move them; `FrozenGateProfilesProblems.json` 6.H; `FrozenLogProblems.json` and
`FrozenHephaestusLogDetails.json` 6.D, then 6.M, then 6.C; `FrozenProgressFileProblems.json` 6.P, then 6.G, then 6.C, if
a job's stored fields change; `FrozenInstalledSurface.json`, `FrozenClaudeInstall.json` and the install recording 6.A,
then 6.M, 6.C; `FrozenOneTicketRoute.json` not amended (0.C: "stage 6 expects none"; if a change would amend it, a
reading records why, since User asked for no more questions); `FrozenRootTrackerGitCalls.json`, the recorded flow and
the git recording 6.C; the route recording and Gaia's forge recordings 6.E, then 6.L, 6.K, 6.N.

**Files the note names with no owner** (6A section 11, "owner at the cut"):

| File | Stage 6 |
| --- | --- |
| `BuildJobCustoms.ts`, `CustomsSubject.ts`, `CustomsDefinitionFilesCheck.ts` | 6.A (as proposed) |
| `resources/prompts/` launch messages, `HephaestusWording.ts`, `DocumentLaunchText.ts` | 6.A, then 6.G (proposed 6.B; argued above); `DocumentLaunchText.ts` through 6.P |
| `PipelineDefaults.ts`, `PipelineFactsAssembly.ts` | `PipelineDefaults.ts` 6.B, 6.D, 6.G, 6.C; `PipelineFactsAssembly.ts` with the contract's chain, unchanged for instructions until 9.A |
| `ConstitutionCommits.ts` | 6.D, then 6.M (as proposed) |
| `LaunchSettings.ts` (the [179] spec) | 6.G, after 6.P |
| The Ticket step's agent as a run (proposed 5.D, reading 12) | 6.P |

**Files earlier stages changed with no named owner**, the next change of each in stage 6:

| File | Stage 6 |
| --- | --- |
| `@types/MadeFrom.ts`, `MadeFromFieldsUtil.ts`, `RunContextSection.md` (`lines/2-I-unowned.md` item 5) | 6.G for the wording of the section; the other two none |
| `LaunchFacts.ts`, `@types/JobLaunchFacts.ts`, `HephaestusWording.ts` (`lines/2-E-unowned.md` item 4) | 6.A, then 6.G, then 6.C |
| `ControlContext.ts`, `CommandControlContext.ts` (`lines/4-A-unowned.md` item 3) | 6.D |
| `SettingControls.ts`, `TrackerChanges.ts` (`lines/4-A-unowned.md` item 6) | 6.D |
| `TicketArtifactsAssembly.ts` (`lines/3-B-unowned.md` item 4), `TicketArtifactMoves.ts` (`stage-4-leftovers.md` item 21) | 6.P, then 6.N; `TicketArtifactMoves.ts` 6.N |
| `views/pipeline/hooks/HookPointModel.ts` and its callers (`lines/4-J-unowned.md` item 1) | 6.F |
| `GateProfiles.ts`, `GateProfile.ts`, `GateProfilesFile.ts` (`lines/1-C-unowned.md` item 6) | 6.H |
| `BoardFixtures.ts` and the fixtures (`lines/3-B-unowned.md` item 5) | 6.C; the other packages add fixtures in files of their own |
| `AirlockAgentHistory.ts`, `BuildJobSessions.ts`, `JobGateRuns.ts`, `CrashMatrix.merges.spec.ts` (`lines/5-I-unowned.md` item 6) | `BuildJobSessions.ts` 6.G, then 6.C; `JobGateRuns.ts` 6.H, then 6.C; the other two 6.C |
| `@types/ScriptHookRun.ts` (`lines/5-I-unowned.md` item 4), `AirlockLandings.ts` (item 9) | 6.C |
| Gaia's page files 5.E edited to compile (`lines/5-E-unowned.md` item 1), `page/views/attention/AttentionModel.ts` (`lines/5-L-unowned.md` item 2) | 6.F; `HookWaitAlertModel.ts` 6.O |

**Left without an owner:** nothing that stage 6 is known to change. A file a package finds that this cut does not name
goes in `lines/<package>-unowned.md` with the owner it proposes, and is not changed until the workflow gives it one.

## 6. The earlier stages' leftovers, and what stays for later stages

Items addressed to stage 6, or with no owner and touched by it:

| Item | Owner |
| --- | --- |
| `stage-1-leftovers.md` 1, the setup's draft in the setup record | 6.D for the edit draft's board documents; the setup's draft stays with 8.A |
| `stage-1-leftovers.md` 3, gate profiles keyed by the gate's id (`lines/1-C-unowned.md` item 6) | 6.H |
| `stage-1-leftovers.md` 11, the constitution's reading | 6.A, then 6.G (closed by 6.G) |
| `stage-2-leftovers.md` 2, the Ticket step's agent | 6.A installs its text as `ticket-writer.md`; 6.P runs it |
| `stage-2-leftovers.md` 7, `BoardDocumentVersions.versionsOf` with no shipping caller | 6.D (who applied), 6.K (served) |
| `stage-2-leftovers.md` 9, "Used by" from the Context lists; names folding Details open; the ticket's current step | 6.F; 6.F and 6.J; 6.N, then 6.O |
| `stage-3-leftovers.md` 6 with `lines/2-I-unowned.md` item 5 and `lines/2-E-unowned.md` item 4 | section 5 |
| `lines/2-E-unowned.md` item 9, the docs and the lifecycle figures | 9.B (documents only; the draft's part on `DocumentAgentPrompt.md` was not in the item) |
| `stage-4-leftovers.md` 5, the gate verbs and [178] (`lines/4-A-unowned.md` item 6, `lines/4-H-unowned.md` item 2) | 6.D |
| `lines/4-A-unowned.md` item 3, `mainBoardDocumentOf` | 6.D |
| `stage-4-leftovers.md` 6, `hookInstructionsPathOf` moved to `BoardDocuments.ts` | 6.A adds beside; 6.M moves the readers and removes the old |
| `stage-4-leftovers.md` 13, a script's own risks | 6.H, as a reading (section 7); the documents' wording 9.B |
| `stage-4-leftovers.md` 14 and 15, a passed hook point's list and a hook as a file's deliverer | 6.N, then 6.O |
| `stage-4-leftovers.md` 18, the step dialogs, the instructions editor and "Write" | 6.F, 6.J |
| `stage-4-leftovers.md` 21, `TicketArtifactMoves.ts` | 6.N |
| `lines/4-J-unowned.md` item 1, `HookPointModel.ts` | 6.F |
| `lines/1-H-to-6-F.md` items 1 and 2 | 6.J (checked, already in `documents.css`); 6.I through 6.J |
| `lines/1-F-unowned.md`, `lines/1-G-unowned.md`, a route's registry entry and recording | 6.E, then 6.L, 6.K, 6.N |
| `lines/3-B-unowned.md` item 4, `TicketArtifactsAssembly.ts` with the ticket's current step | 6.N |
| `cut-stage-5.md` section 6: the switches and the count a bring-up and the merge's gates read (`lines/5-G-unowned.md` item 1) | 6.C |
| `cut-stage-5.md` section 6: the reviewer with no snapshot under [175] | 6.B (the field), 6.G (the launch and the return) |
| `cut-stage-5.md` section 6: the Ticket step's agent's text moved to `TicketWriterInstructions.md` and installed | 6.A |
| `cut-stage-5.md` section 6: the gate profiles' re-key | 6.H |
| `stage-5-leftovers.md` 1, a session of any markdown file and the Ticket step's agent (`lines/5-B-to-5-C.md` item 5, `lines/5-C-unowned.md` item 4) | 6.P (named "6.F with 6.B's roles"; section 5) |
| `stage-5-leftovers.md` 2, `documentKindOf` among opened documents (`lines/5-J-unowned.md` item 1) | 6.P (named 6.D; section 5) |
| `stage-5-leftovers.md` 11, `delivery-still-read` for a hook reader in the draft, and a refusal inside an edit with no place (`lines/5-E-unowned.md` item 2) | 6.B, with its line to 6.E for the route |
| `stage-5-leftovers.md` 20, "Made from" and "Also available" from the ticket's own version (`lines/5-M-unowned.md` item 3) | 6.N, then 6.O (named 6.E) |
| `stage-5-leftovers.md` 21, who made each commit | 6.N, then 6.O (named 6.E) |
| `stage-5-leftovers.md` 22, "Open the diff" (TK9) and TK10's per-gate list | 6.N for the data, then 6.O (named 6.E, then 6.F) |
| `stage-5-leftovers.md` 23, the Code and Split views' changes; a hook's own Flint habitat | 6.F |
| `stage-5-leftovers.md` 24, `HookWaitFixture`'s Staging smoke | 6.F |
| `stage-5-leftovers.md` 25, the page files 5.E edited and `AttentionModel.ts`'s text (`lines/5-E-unowned.md` item 1, `lines/5-L-unowned.md` item 2) | 6.F; `HookWaitAlertModel.ts` 6.O |
| `lines/5-G-unowned.md` item 1, the bring-up's and the merged tree's switches and count | 6.C |
| `lines/5-I-unowned.md` item 4, a script hook's Reads of `meta.json` | 6.C |
| `lines/5-I-unowned.md` items 6, 7 (the Airlock's specs) and 9, the Airlock's files and specs | 6.C |
| 6A readings 1 to 15 | 6.A (1 to 8, 10, 11), 6.D and 6.M (4, 9's extension, 15), 6.P (12), 6.J (13, 14) |

**What stays for later stages:**

- The old record's instruction lists (`InstructionEntry`, `DEFAULT_INSTRUCTIONS_OF_ROLE`,
  `PipelineUtil.resolvedInstructionsOf`), the reading rules (`DEFAULT_DOCUMENTS_OF_ROLE`, `FIXED_DOCUMENTS_OF_ROLE`,
  `agents.*.documents`), `TicketDocumentKind` beside 6.P's file name, `DISPATCH_PROTOCOL`'s call budgets where a reader
  is left, and the monitor's field name `callBudget`: 9.A, with the contract's major bump in 9.C.
- The setup's draft, its per-role instruction and model keys, and the pipeline agent's `advise` mode on an applied
  pipeline: 8.A. The pipeline agent's own text: 8.B. The setup's proposal of Context lists, test criteria included: 8.B.
- The agent hook in the end to end of stage 4 (`stage-4-leftovers.md` items 1, 2 and 4) and Gaia's recordings with the
  stage's additions: 9.C, unless 6.C's retake of the git recording takes a flow stage with a file under `forge/agents/`
  on the main line for the end to end's copy, which then holds the hook's file too.
- A domain enforced for a gate line's or a script hook's network (`stage-4-leftovers.md` item 13): a later round; the
  documents' wording 9.B.
- The glossary's, the operations documents' and the security review's entries on instructions, briefs, call budgets and
  the gate's stop: 9.B. The by-eye pass of the stage's screens: 9.D.
- `stage-5-leftovers.md` items 3 to 10, 12 to 19 and 26, each with the stage 9 package it names (9.A, 9.B, 9.C, 9.D);
  `lines/5-I-unowned.md` item 7's view standings (9.A, as `stage-5-leftovers.md` item 6 gives them, not 6.C as the line
  proposed: no change of stage 6 makes them required) and its move by hand past an approval (9.A, item 5, not 6.A: 6.A
  changes no ticket record).
- Rewinding (stage 7) and a second review by a person [128]: not built in this run.

## 7. Readings of this cut

Behaviour or mechanics no decision settles are in `run-readings.md` under "The cut of stage 6", in the run's form
(package, question, options, reading built, why): the record in one package; the launch's instructions slot in 6.A; the
constitution in two steps; the rule file's [183] sentence after 6.A; the old instruction lists until 9.A; the draft's
board documents and the version's commit in 6.B's raise; who applied a copy, mechanically; the proposed Context naming
both routes' own documents; "halts for you" as today's wait at the first red; the stop's line in a gate's output; which
merges prepare again; a script's own risks; 6.I painting through 6.J; a ticket's artifacts as a pair of its own; the
monitor's `callBudget`; the Ticket step's agent in a package of its own before 6.G; the Ticket agent on the Spec agent's
model until 6.G; a session's file beside `TicketDocumentKind`; stage 5's data for a ticket's page in 6.N and 6.O; the
Assistant's limit per turn kept; 6.O kept one package.

## 8. What was checked at stage 5's close

The draft's claims that rested on stage 5, each checked against the run's branch at `edc29a19b`, with what the cut
changed for it:

1. `INSTALL_VERSION` is 56 (5.D's raise); no later stage 5 owner removed a name. 6.A raises it to 57.
2. The pipeline definition's format is 9 (`PIPELINE_DEFINITION_FORMAT_VERSION`, 5.A) and the draft's 1. 6.B raises them
   to 10 and 2; the rule file states the definition's 9 today.
3. `.claude/rules/forge.md`'s [183] sentence after 5.G names the bring-up's gates ("the gates of the phase the ticket
   ends in before Approve the code after a bring-up") and still says "an instruction file without it gets them after its
   text". 6.A's switch makes no other sentence untrue, so 6.B keeps the rule file at C6 and 6.G rewords the sentence on
   6.A's line.
4. `HephaestusWording.ts` still fills the builder's and the reviewer's first message from the instructions reading in
   the three places of 6A section 4; `HumanCodeReviewReReviewMessage.md` and `MainMergeConflictMessage.md` are gone
   (5.G); `EFFECT_READER_*` and the `effect-reader` role are gone (5.B).
5. 5.D's text of the Ticket step's agent is `resources/prompts/BuiltInBriefTicketAgent.md`, and no role runs it:
   `JobRole` has no ticket agent and `builtInBriefPathOf` is read by role. This is `stage-5-leftovers.md` item 1; the
   cut adds 6.P.
6. 5.D's bound before the first delivery is `DOCUMENT_AGENT_BOUND_TURNS_BEFORE_DELIVERY` (75) in
   `DocumentAgentSessions.ts`; 6.G replaces it by `turnsUntilFirstDelivery`.
7. The bring-up's files are `BringUps.ts` (its merge, its gating through `BuildJobPass.ts`, `redResumesAreSpent` over
   `RED_HANDOFF_RESUMES_BEFORE_PARKING`) and `BringUpToDateMessage.md`, with `JobGateRuns.gatePhaseOfJob` (5.I) for its
   phase; `lines/5-G-unowned.md` item 1 is 6.C's. 6.H prepares again after its merge; 6.C reads the switches and the
   count there.
8. `TargetCatchUps.ts`, `BuildJobPass.ts`, `GateSettlement.ts`, `MergedTreeGating.ts`, `StaleGreenRegates.ts`,
   `DrivePass.ts`, `LaunchFacts.ts` and `JobResumption.ts` exist and are still the sites of section 1's reads of the red
   count and of the prepare steps; `JobPreparation.ts` is called from `BuildJobPass.ts` and `TargetCatchUps.ts` only.
9. `if-person-approved` is still read by `PipelineFile.ts` and `TicketDocumentReadingUtil.ts`, not "by nothing" as the
   draft expected; `stage-5-leftovers.md` item 10 gives it to 9.A. `DEFAULT_DOCUMENTS_OF_ROLE` is read by
   `TicketWritingUtil.ts`, `PipelineFile.ts` and `BoardReadingMappingUtil.ts`; 6.G stops reading it for a launch.
10. 5.C's moves by hand move a ticket past an approval or Approve the code, not past a gate that could not run: the
    incident `gate-cannot-run` is answered by `gate-retry` or the incident's park, and `ticket-deliver-by-hand` where it
    is offered. 6.H's "moves it past" reads those.
11. Gaia's folders after 5.F, 5.K, 5.M and 5.O: the approval dialogs are flat in `views/pipeline/dialogs/`; the editor
    is `views/documents/`, with Compact and Clear in `DocumentChat.tsx`; a ticket's artifacts page, the approvals and
    the approval of the code are `views/ticket-artifacts/` with `artifacts.css`. Section 3's rows for 6.F, 6.J and 6.O
    follow them.
12. The contracts are 7.2.0 (forge 7.2, minimum 7.0, Gaia 4.15, 5.N); the board and monitor endpoints stay at v6.
    `TicketArtifactMoves.ts` was 5.I's and has no later owner in stage 5: 6.N.
13. The git recording holds `show <branch>:<path>` with the path on the branch and not on it, which a copy's reading at
    the main line's tip uses; it holds no flow stage with a file under `forge/agents/` committed on the main line, which
    6.C's end to end needs: 6.C takes the recording with a scheduled recording step.
14. `stage-5-leftovers.md`, every `lines/5-*-unowned.md` and `lines/5-*-to-*.md`: no `lines/5-*-to-6-*.md` exists; each
    item addressed to stage 6 has its owner in section 6, and each the leftovers file gives to stage 9 stays there.
15. Every path of section 3 exists at `edc29a19b`; the files stage 5 added beside them (`BringUps.ts`,
    `JobGateRuns.ts`'s bring-up, `AirlockLandings.ts`, `CodeApprovalAssembly.ts`, `views/ticket-artifacts/CodeApproval*`
    and `TicketApproval*`, `dialogs/ApprovalDialog*`) are named in the row they join.

## 9. The cut kept at the restart of 6 December

The restart that sent stages 3 to 5 again cut stage 6 again. This cut is kept as it was made final (`5ca98df1b`): the
draft cut's branch was merged before (`26269f9c0`) and its draft file removed then, every branch
`claude/forge-context-pipeline-eb2941-6-A` to `-6-P` is fully merged, and the stage closed at `4ebbb84d7` with
`stage-6-leftovers.md`. Checked against the run's branch at `924f87497`:

1. Decision [183] holds as the paragraph above section 1 states it: `NextGateStepUtil.ts` gives a gate step switched
   off, by its phase or its own switch ("Run build gates", "Run review gates", "Run merge gates"), no gates, and
   `JobNextGateSteps.ts` and `NextGatesText.ts` carry them into the launch and the resuming message. No package changes.
2. The dependency graph of section 2 is unchanged: no package's files or inputs changed, so no edge can be removed and
   no package split. Three packages start at C6, up to six build at one time, and 6.C owns the stage's end to end spec
   (`HephaestusDrivePass.instructionsAndGates.spec.ts` with its twin), which must pass at the stage's end.
3. `stage-5-leftovers.md` items 27 to 33, from stage 5's second pass, address no package of stage 6: items 27 to 29 go
   to stage 9's close, 30 and 31 changed no owner, 32 is the run's clean-up and 33 is stage 9. No new
   `lines/*-to-6-*.md` exists beside `lines/1-H-to-6-F.md`, which section 6 gives its owner.
