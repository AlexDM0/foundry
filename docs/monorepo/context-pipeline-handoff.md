# Context pipeline: the handoff for the session that builds it

This file starts the session that implements forge's context pipeline: a pipeline a board can extend, with phases,
steps, hooks at hook points, approvals with a sign-off per file, gates and prepare steps, artifacts with a "Delivers"
list and declared receivers, a storage adapter for tickets' artifacts, board artifacts, and the setup of a board. It was
written on 30 November 2026 from the documents and the code of the worktree `markdown-review-interface-c2d4ee` under the
main checkout's `.claude/worktrees/` (branch `claude/agent-artifact-writing-61854f`, HEAD `fa0a99d79`).

It is a map, never an authority. It consolidates the decisions and surveys the code so that nothing is built from an
outdated page. Where it differs from `docs/monorepo/context-pipeline.md` section 2, that file is right, and this file is
corrected in the same change.

Conventions of this file:

- A number in square brackets is a decision of `docs/monorepo/context-pipeline.md` section 2: [48] is decision 48.
- "spec:" names a section of the screens' specification, `apps/gaia/docs/design/pipeline.md`.
- Every path is from the repository root. A path that starts with `.forge/` or `forge/` is a folder of a repository that
  a forge tracks; neither exists in this repository. A command is run at the repository root unless it is written with
  its folder (`cd apps/forge && ...`): the root has only `typecheck`, `lint`, `test:architecture`, `verify`,
  `verify:forge` and `verify:gaia`.
- "today" means the code at HEAD `fa0a99d79`.

## 0. The state of the worktree

Seven files that the work rests on were committed together, on the owner's word, this one among them: commit
`3949bda7f` of 30 November 2026 (late in the evening), settled further by `feb77846d` of 1 December. Both are on `main`;
the branch `claude/agent-artifact-writing-61854f` they were made on no longer exists (checked by 0.A on 1 December). Before that commit the decisions stopped at 61: decisions
62 to 131, and with them everything on what an artifact is, who gets it and where it is stored [62] to [78], the
screens' specification and this file are in that one commit. A checkout that does not hold that commit, the main line
before it is merged for one, has none of it.

| File | State |
| --- | --- |
| `docs/monorepo/context-pipeline.md` | decisions 62 to 131 are new in that commit |
| `apps/gaia/docs/design/pipeline.md` | new in that commit |
| `apps/gaia/docs/design/dark-mapping.md` | new in that commit |
| `apps/gaia/docs/design/README.md` | changed: one row for `pipeline.md`. The row is older than [110], [111] and [118]: it names "its Artifacts and Gates panels" and lacks the Board artifacts panel, the help panel, an earlier version and the rollback. Corrected by 0.A on 1 December |
| `docs/monorepo/hephaestus-talos.md` | changed: one paragraph on the storage adapter, which cites "decisions 72 to 78" and is narrowed by [100] (section 2) |
| `docs/research/remote-state/remote-state-v2.html` | changed |
| `docs/monorepo/context-pipeline-handoff.md` | new in that commit: this file |

Two things are the owner's. The session asks for both at the top of the questions that end its first turn (section
10). Nothing in that turn needs the answer: its two workflows read, run the root's verify and write in this worktree.
Until User answers, the session cuts no worktree and commits nothing, and the third workflow does not start.

1. **The checkout holds the seven files.** The session checks first that `git log` of its checkout shows them, and
   asks the owner where to work when it does not. A worktree under `.claude/worktrees/` starts from a commit, and
   one cut from a commit without these files has no decision after 61, no specification and no handoff.
2. **Commits inside the run.** The session never commits by itself (section 8). The parallel packages of section 7 need
   a commit on each package's own branch and a merge by the integrating step. The session asks User once for a standing
   yes for those commits, on the run's own branches only. Without that yes the packages of a stage run one after the
   other in this one tree, and nothing is committed until the owner asks.

## 1. Goal and scope

### What is to be built

One feature across both apps and the contract package:

- **In `apps/forge`:** the pipeline as a versioned record with a draft; hook points in a ticket's lifecycle and the
  hooks a board puts there, done by an agent, a script or the person; approvals as hooks and steps with a sign-off per
  file; artifacts with "Delivers" and declared receivers; a storage adapter for tickets' artifacts with one adapter on
  files; board artifacts under `forge/`; forge's default instructions under `.forge/agents/` and a board's copies under
  `forge/agents/`; gates and prepare steps as configured steps; the setup of a board in six steps; the commands, the CLI
  verbs, the log records and the refusals that go with them. Hephaestus runs the pipeline and every hook [51]; Talos
  launches each agent and each line, as it does today.
- **In `packages/forge-contracts`:** the documents and commands a client needs for all of it, under a new system
  version.
- **In `apps/gaia`:** the screens of `apps/gaia/docs/design/pipeline.md`: the Pipeline tab in view and edit mode, its
  three side panels and its help panel, an earlier version and a rollback, the dialogs, the markdown editor in its uses,
  a ticket at an approval, a ticket's artifacts, four states of a ticket or a setup that went wrong [117], and the setup
  of a board; in the light and the dark theme.

### What is explicitly not built

From `docs/monorepo/context-pipeline.md` section 10, "Left out on purpose":

- A phase that a board defines, and any other order of phases.
- A hook that is a conversation.
- A hook on the merged tree; only the merge gates see it.
- A hook that runs once for a release in place of once for a ticket.
- Two hooks of one hook point at the same time.
- A short lane for small tickets [11].
- A trigger outside forge [13].
- Identity, permissions and roles that are enforced [8], [49].

Section 10 also lists "a hook that changes code". That line is outdated: [116] lets a hook's agent change the code when
the hook says so. Its next sentence, "So a hook cannot commit a design record or a changelog, and a separate agent
cannot write tests before the build", is no longer certain; see question D7 in section 9.

Also out of scope:

- **A pipeline per app and package.** It is its own design round; until then a board has one pipeline [101]. This run
  takes today's entities out of forge, with the Entities step of setup, the level rail and a proto-track's own gate
  set; the monorepo round designs them again on the new pipeline [139].
- **Compounding.** It is named as a later user of the copy mechanism [85] and of the instructions document [87]; nothing
  of it is designed. The research page `apps/forge/docs/research/compounding/data-and-improvements.md` is background
  only.
- **A remote or shared store, a team, an allocator.** The storage adapter and decision [78] keep them possible; nothing
  of them is built.
- **A storage adapter other than the one on files** [72]. The screens show "Team database" and "Archive store" as
  example content.
- **The four dark colour points** E2, E6, E8 and E9 of `apps/gaia/docs/design/dark-mapping.md`, which are held for the
  owner. Build the values the mapping gives. Where those values go is not settled: the mapping names and values differ
  from the design-system library's tokens (section 4.3, "The dark mapping against the tokens that exist"; question D18).
- **A control in Gaia that picks the step to rewind to.** Rewinding gets no screen for now [127]: forge's command that
  reopens a ticket, `ticket reopen`, is all there is, and it stays as it is. The control, with the command behind it and
  what a rewind to a chosen step does to the later phases [15], is a later round (stage 7, question D17).
- **The second review by another person** [128]. It waits for people to have an identity: forge knows one user and
  cannot tell a second person from the first. The specification draws its switch and its screen TK12 for then; nothing
  of it is built, neither the flow nor the switch and its stored setting.

## 2. Where the truth is

### The order of authority

A later source never overrides an earlier one.

1. **`docs/monorepo/context-pipeline.md`, as it is in this worktree.** Its section 2 holds decisions 1 to 131, and from 132 on the owner's answers to this run's questions. A later
   decision wins over an earlier one where it says it changes it. Decisions 97 to 122 are the owner's answers of 30
   November 2026, and 123 to 131 of 1 December. Sections 3 to 11 of the same file were written before decisions 62 to
   131 and lose to section 2 wherever they disagree.

   The decisions of 1 December keep the system apart from its configuration. [123] and [127] to [131] are rules of the
   system: nothing is appended to a ticket; no step delivers what a step before it delivered, and an artifact past its
   step changes only by rewinding the pipeline to that step; the approval of the code is worked at by the person, keeps
   their notes, may be preceded by bringing the branch up to date, and is asked again when an agent's change at the
   merge is over a number of lines the board sets [130]; forge keeps the commit the code was on at each step [131].
   [124] to [126] are no rules of the system: they say how the pipeline that forge proposes is configured, which a board
   changes like any other setting. The second review by another person [128] is configuration too, off by default, and
   is not built now: it waits for people to have an identity.

   Not every decision is the owner's, and the file says which. Decisions 45 to 47 are the run's own. Decisions 79 to 84
   were drawn on the design board and are "not yet the owner's": each stands until the owner says otherwise. Decisions
   90 to 96 stand under a heading that calls them the run's own, from the review of the screens. Two of them are the
   owner's all the same: [91] says "(owner, 30 November)" in its own text, and [93] is the owner's since [97]. Parts of
   87, 110, 116, 118 and 129 to 131 are marked the run's own in their text: in [129] the count behind and the build's
   gates, in [130] the threshold's starting value and what is shown, and in [131] that the meta file is the ticket's
   `meta.json`, the start and the end of each step, and the commits kept reachable. [114] is the owner's now. All of
   them bind the build as written. Section 3 marks each where it states it, and section 9 B lists them for the owner to
   confirm.
2. **`apps/gaia/docs/design/pipeline.md`,** the build specification of Gaia's screens, with
   `apps/gaia/docs/design/dark-mapping.md` for the dark theme. It has its own "Open, for the owner" and "Deviations from
   the guidelines". A deviation the specification argues for itself does not override a decision: where the two differ,
   the decision is built and the difference is a question of section 9 C.
3. **The older documents:** `docs/monorepo/hephaestus-talos.md`, the other files under `docs/monorepo/`, and
   `apps/forge/docs/` and `apps/gaia/docs/`. They describe forge and Gaia as built or as planned earlier, and lose to 1
   and 2.
4. **The code,** which is the truth about what exists today.

The rule files (`CLAUDE.md`, `.claude/rules/*.md`) and the owner's conventions (`~/coding-conventions-new.md`) are not
sources of behaviour; they bind how the work is done (section 8). A rule file that states today's behaviour, such as the
`CONSTITUTION.md` commit in `.claude/rules/forge.md`, is updated in the change that makes it untrue. The rules that this
feature makes untrue are listed under "Outdated statements" below.

### The screen designs

The screens were drawn on a claude.ai design board, https://claude.ai/artifact/UKa2F35efA6dene9Q4Dhfx , page "Colour",
133 artboards. Local working copies are in
`/Users/alexdemulder/development/forge/.claude/.evidence/pipeline-artifacts-onboarding/project/`, an ignored folder of
the main checkout that may not exist later; beside them are the designers' working notes (`BRIEF.md`, `DECISIONS.md`,
`onboarding-flow.md`, `DARK-MAPPING.md`). None of it is tracked and none of it is an authority.
`apps/gaia/docs/design/pipeline.md` is the tracked description of the screens: build from it, cite it, and open an
artboard only for the by-eye pass.

No comment names an artboard (`apps/gaia/architecture/CommentRuns.spec.ts`,
`apps/forge/architecture/CommentRuns.spec.ts`). The visual harness does, and must:
`apps/gaia/page/testing/ArtboardScreens.tsx` keys every painted screen by its artboard's mark (the type `PageArtboard`,
today `A1` to `B4`) and keeps the design file's name, and `PipelineDocumentArtboards.tsx` (`PipelineDocumentArtboard`,
`'9'` and `'10'`) and `TrackArtboards.tsx` (`'T1'` to `'T7'`) beside it do the same for the board's screens. Today's
pipeline and setup screens are painted under `PageArtboard` `A1` and `B1`. The pipeline's painted screens are keyed by the specification's marks
(PV1, PD4, SU5, TK1, ED3), and a document cites a mark as `apps/gaia/docs/design/README.md` says.

The colour guidelines that [60], [61], [98] and the specification cite (FC2, FC7, FC15, "the token table" and "section
0.1") are no tracked file either. They are `FOUNDRY_UI_COLOR_DESIGN_GUIDELINES.md` in
`/Users/alexdemulder/development/forge/.claude/.evidence/pipeline-artifacts-onboarding/reference/`, beside the working
copies in the same ignored evidence folder. The tracked statement of Gaia's design rules, its tokens and its contrast
floors is `apps/gaia/docs/design/components.md`. Which document takes what [98] has "entered in the guidelines" is
question D19.

### Every document to read

| Document | What it is for | Trust |
| --- | --- | --- |
| `docs/monorepo/context-pipeline.md` section 2 | The decisions | Final word |
| `docs/monorepo/context-pipeline.md` sections 1, 3 to 11 | Shape, tables, stages, risks | Outdated in places; listed below |
| `apps/gaia/docs/design/pipeline.md` | Every screen, control, state, copy and rule | Second; its open points are section 9 here |
| `apps/gaia/docs/design/dark-mapping.md` | Dark tokens and component rules | Second; four points held |
| `CLAUDE.md`, `.claude/rules/forge.md`, `gaia.md`, `skills.md`, `design-system.md`, `flint.md` | The binding rules | Binding; the rules this feature makes untrue are listed below |
| `~/coding-conventions-new.md` | The owner's coding conventions | Binding |
| `apps/gaia/page/lib/design-system/CONSTITUTION.md` | The design-system library's rules | Binding for library changes |
| `packages/forge-contracts/README.md`, `packages/system-versions/README.md` | Contract and version rules | Binding, current |
| `apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md` | Gaia's version model; what Gaia asks of forge | Current for forge 5.0; this feature adds to both; two outdated points below |
| `apps/gaia/docs/architecture.md` | How a reading and a command travel | Current |
| `apps/gaia/docs/design/screens.md`, `components.md`, `board.md`, `tickets.md`, `agent-questions.md` | The screens as built | Current as built; the pipeline and setup parts are replaced |
| `apps/forge/docs/cli.md` | Commands, flags, file formats | Current as built; much of it changes |
| `apps/forge/docs/glossary.md`, `concepts/overview.md`, `concepts/ticket-lifecycle.md` | Words and the lifecycle as built | Current as built |
| `apps/forge/docs/reference/hephaestus-api.md`, `reference/refusals.md` | The API and the refusals as built | Current as built |
| `apps/forge/docs/development/architecture-tests-and-testing.md` | Which spec holds which rule | Current |
| `apps/forge/skills/agent-pipeline/SKILL.md`, `apps/forge/resources/prompts/PipelineAgent*.md` | What the pipeline agent works by today | Current as built; outdated points below; rewritten in 8.B |
| `docs/monorepo/hephaestus-talos.md` | The design of Hephaestus, Talos and Gaia apart | Older; built since; outdated points below |
| `docs/monorepo/hephaestus-talos-implementation/` | How the earlier run was organised | A model for this run's own notes, no source of behaviour |
| `docs/monorepo/research/context-pipeline/concept.html` | The design's arguments, as a page | Older; `context-pipeline.md` wins |
| `docs/research/remote-state/remote-state-v2.html` | The state forge of [78] | Background |
| `docs/monorepo/design.md`, `migration.md`, `entities-move.md`, `research/monorepo-entities/strategy.md` | The monorepo, trackers in a folder, entities | Older; background for questions D1 and D4 |

### Outdated statements, document by document

Nobody builds from these.

**`docs/monorepo/context-pipeline.md`, outside section 2.** The list is not exhaustive: section 2 wins over any line of
sections 1 and 3 to 11.

- The opening, "Nothing here is built", with a base of `e9b5d057` and a rework "live on `hephaestus-talos`". The rework
  has landed: Hephaestus, Talos, the store port and Gaia's own board exist. A spec-then-plan route also exists (section
  4.1), so [45] is met and section 5's "Needs in forge: a job kind and a role" is partly done.
- Section 1, the line diagram: it has no approval of the spec and one sign-off in the Ticket phase. The rows of 3.1
  replace it.
- The Handoff and the Review as what Build and Review deliver. Section 1 ("build delivers the commits and the Handoff,
  review delivers the Review", and the diagram's "commits, Handoff" and "Review"), section 4's rows "After the build:
  The commits and the Handoff" and "After the review: The Review", section 8's row "Artifacts" ("the Handoff, each
  Review ... as records"), section 9's stage 1 ("The ticket, the Handoff and each Review as versioned records") and
  section 11's risk 2 ("A judging hook that reads the Handoff") all make them standard deliveries of forge. [123] ends
  the two sections in the ticket, and [124] gives the builder and the reviewers an empty "Delivers" in the pipeline
  forge proposes: neither file exists unless a board's instructions and "Delivers" make it.
- Section 1, "Ticket review and merge approval are two such sign-offs, and keep what they do today", after [22] and
  [51]. For merge approval only two things are kept: it waits in the merge queue, and the order of accepting is the
  order of merging. [128] to [130] replace the rest (3.5).
- Section 2's opening, "approvals are declared on artifacts", [39]'s "An approval of the plan is declared on the plan"
  and section 9's stage 4, "Approvals declared on artifacts and on the code". [67] declares who gets an artifact on the
  receiving side only: on the approval's two lists.
- Section 3's hook table: "Produces" speaks of "patterns of file names", and the table has no "May change the code". An
  entry is a file name ([63], its note of 30 November), and [116] adds the switch. Its "Reads" is "Context" for an agent
  [87].
- Section 3, "Sign-offs": the record of an accept "is for the audit trail and the board, and the flow does not read
  it", after [5]'s "That record steers nothing". Since [68] and [80] the flow reads the record: a ticket goes on when
  each file of "You must sign off" is signed off at its current version (3.5).
- Section 3, "Sign-offs": "sends findings to the builder" among what a person does before an accept. The sentence
  covers the human review of the code, and there [128] sends nothing back: nothing a person writes or does in the
  approval of the code calls a builder or a reviewer back. [95], findings only to the agent that made the work, still
  holds outside that approval: to the planner for the plan, and to the builder for the code where a hook halts for a
  person (3.5).
- Section 3's files tree shows `meta.json` with "sign-off hook"; that part agrees with [68].
- Section 4's table gives the hook point after the plan a "no" that returns to "the planner, or the plan's
  conversation". [53] wins: a no before any code exists returns the ticket to draft for User. What a count and parking
  mean there is question D3.
- Section 6's row "A person sends findings to the builder while a ticket is halted: Resumes the builder". [95] sends
  findings to the agent that made the work: the planner for the plan, the builder for the code. At the approval of the
  code the row does not apply: [128] gives that approval no return path, so the builder gets findings on the code only
  where a hook halts for a person.
- Section 7, "Where instructions come from: the main line, read at every launch and resume", after [19]. [85] installs
  forge's defaults in `.forge/agents/`, outside git; only a board's copy and a hook's own document are on the main line
  (3.8).
- Section 7 keeps "Groups, release tickets". Forge 5.0 replaced both with tracks
  (`packages/forge-contracts/constants/ForgeCompatibilityRegistry.ts`, `TRACKS_FORGE`). [37] has the same words. See
  question D5.
- Section 8, "Running a hook ... each on a snapshot". [116] lets a hook's agent work in the ticket's worktree.
- Section 8, "The plan phase ... L" and "Entities ... M": the plan route partly exists, and entities are out of scope
  [101].
- Section 9, "Stages": stage 0 names the rework as not landed, stage 5 treats the plan as new, stage 8 is entities.
  Section 7 of this file replaces it.
- Section 10: "a hook that changes code" is left out. [116] changes that.
- Section 11, risk 11: decisions 26, 30 and 36 "shape the most code" still holds; [30] is changed by [53].

**`apps/gaia/docs/design/pipeline.md`:** it is current, with seven known disagreements against the decisions; they are
questions C1 to C3 and C5 to C8 in section 9. Its own "Open, for the owner" is in section 9 too: its points 1 and 3 to 6
are A1 to A5, its point 2 is B2 to B5, and its point 7 is B15 and B16. One reference in it is dead: its open point 6
cites `review-dark.md`, which exists nowhere; it means `apps/gaia/docs/design/dark-mapping.md`, "Held for the owner".
9.B corrects the reference.

**`docs/monorepo/hephaestus-talos.md`:**

- Its opening, "Nothing here is built", and every "today" about the Overseer, the Watcher and the Bridge: all of it is
  built and renamed. Its own "As built since" paragraph corrects the Baton.
- Decisions 29, 36 and 37 there: a gate line and an install line are stopped after 15 minutes. [52] and [90] say a gate
  has no time limit of its own in use. The code still bounds every line
  (`apps/forge/src/shared/constants/HephaestusLimits.ts`, `LINE_TIME_BOUND_MILLISECONDS`). See question D2.
- Decision 48 there: a committed ticket's content is fixed and changes only by a return to draft. [15] and [41] let an
  accepted artifact be reopened until its ticket enters the merge queue, and [127] says how: the pipeline is rewound to
  the artifact's step. The context pipeline wins; the state of a rewound ticket is designed in 2.A (question D17).
  Rewinding gets no screen and no new command for now: `ticket reopen` is all there is [127] (stage 7).
- Decision 22 there: forge takes an edit of a ticket's content as a command, and "Gaia's screen for that edit comes
  after this run". That screen is still not built. The command `ticket-edit` exists on the CLI, and as a
  verb the product owner relays through the Hatch on its own drafts (`apps/forge/src/shared/@types/ControlCommand.ts`;
  `apps/forge/src/services/control/Bouncer.ts`); it is no kind of the contract, and nothing in `apps/gaia` names
  it. The editor Gaia has (`apps/gaia/page/board/views/documents/`) edits the spec and plan documents only, through the
  `ticket-document-*` kinds. So "User's edit in Gaia" of a ticket's artifact [77] needs a new command kind in the
  contract (section 6; question D4 for the ticket's body).
- Decision 44 there: "Continue and Apply are refused while any refusal stands." [94] sets Continue's rule: the pipeline
  agent has finished its work for the step and none of its questions about it is open. The specification enables "Apply
  pipeline" always but while it applies, and shows a refusal only after the attempt (spec: "When the primary buttons are
  enabled", "Apply"). Whether a refusal of the entities step still holds back Continue falls under A1: that step's
  second choice is not designed.
- Section 3.1: Hephaestus is started from "the forge's own login item". No forge starts at login
  (`.claude/rules/forge.md`, "Command surface").
- Section 3.5: "Pipeline setup has no skill today". It has one (`apps/forge/skills/agent-pipeline/SKILL.md`).
- Section 4: "`forge-contracts` already holds 9 command kinds"; the board and ticket documents "are not in it". Both are
  in it now (`packages/forge-contracts/README.md`).
- Section 4, the paragraph on the storage adapter (not committed; added with decisions 72 to 78): "the content of
  artifacts and their sign-offs get a storage adapter of their own, which a board selects". [100] narrows it: the
  choice is for tickets' artifacts only, and the board's artifacts stay under `forge/` whatever is selected. The rest of
  the paragraph holds. See question D13.

**`apps/forge/docs/cli.md`, `glossary.md`, `concepts/ticket-lifecycle.md`, `operations/runbook.md`** (current as built,
replaced by this feature):

- The constitution is the tracked file `CONSTITUTION.md` at the project's root, committed by Apply
  (`apps/forge/docs/cli.md`, "Pipeline setup" and "The constitution commit"). It becomes `forge/constitution.md` [75].
- `<data>/briefs/defaults/<role>.md` holds each role's default instructions, and a role's `instructions` is a list of
  entries with the constitution among them (`apps/forge/docs/cli.md`, "`<data>/pipeline.json`"). They become
  `.forge/agents/<name>.md` [85], one document per agent, with the constitution as context [87].
- `<data>/constitution-sources.json` and the SOURCES ticks. [89] removes sources.
- `<data>/ticket-documents/<ticketId>/` with `record.json`. [75] puts a ticket's artifacts in `.forge/tickets/<ticket
  number>/` with `meta.json`.
- "A red handoff ... up to `RED_HANDOFF_RESUMES_BEFORE_PARKING` (2) times" for every gate. [52] makes the count a
  setting of each gate step.
- "Every install, prepare and gate line is stopped after 15 minutes of awake time". See question D2.
- The setup steps `agent`, `billing`, `research`, `entities`, `constitution`, `design`, `apply`. [82] and [86] give
  Billing, Research, Entities, Constitution, Pipeline, Apply.
- The approvals as four switches (`tickets`, `merge`, `spec`, `plan`). They become approval steps with two lists of
  files [67], [102].

**`apps/forge/skills/agent-pipeline/SKILL.md` and `apps/forge/resources/prompts/PipelineAgent*.md`** (what the pipeline
agent works by today; 8.B rewrites them):

- The step names of `pipeline ready <step>`: "`research`, `entities`, `constitution` or `design`". The step is Pipeline
  [82], and there is no step for agents [86].
- "Apply commits it to the main line as `CONSTITUTION.md` in the project's folder." It becomes `forge/constitution.md`
  [75].
- "Use the sources that the SOURCES ticks of the setup record select", and the `sources` list. [89] removes sources.
- "The approvals are `tickets`, `merge`, `spec` and `plan`. Each one is `true` or `false`." They become approval steps
  with two lists of files [67], [102].

**The rule files** (binding for how the work is done; these statements of behaviour become untrue and change with the
code that makes them so):

- `.claude/rules/forge.md`, "Tickets": "Apply commits the constitutions to the main line ... `CONSTITUTION.md`". It
  becomes the one commit of the board artifacts under `forge/` [75], [92]. The same section has code write `##
  Handoff` into the ticket file; that ends, since a ticket is frozen [123], and nothing replaces it by default: forge's
  default instructions name no hand-over, so the builder delivers none unless a board adds one [124] (2.F, 6.A).
- `.claude/rules/skills.md`: the pipeline skill's "research, entities, constitution and design steps" [82];
  "Hephaestus's roles read the instruction files `pipeline.json` names, by default the ones `init` and `update` install
  in the data folder's `briefs/defaults/`", and the pipeline agent's brief `briefs/defaults/pipelineAgent.md` [85],
  [87]; "Call budgets are `DISPATCH_PROTOCOL` ... stated by Hephaestus's job prompts", where [55] binds an agent in
  turns.
- `.claude/rules/gaia.md`, rule 10: the style contract holds 4.5:1 on every text pair "and 3:1 on the primary button,
  the one exception". [98] keeps the orange number of a count pill at 2.65:1 as a second argued exception (spec:
  "Deviations from the guidelines"), so the rule and `apps/gaia/architecture/StyleContract.spec.ts` gain one.
- `.claude/rules/gaia.md`, rule 7: "The diagram frame's files alone carry a policy of their own". A frame for an HTML
  artifact that carries scripts and reaches neither Gaia nor the network [62], [70] is a second such frame (question
  D9).

**`apps/gaia/docs/design/screens.md`, `board.md`, `tickets.md`, `agent-questions.md`** (current as built, replaced in
part):

- `screens.md` B1, "In setup": the setup's compact stepper, in which "the agent step that starts a setup marks Agent
  current". The count "six in single mode and seven with the entities step" is the comment of
  `apps/gaia/page/board/shell/SetupStepBar.tsx`. The setup's steps and frame are now spec: "Setting up a board".
- `board.md`, "The pipeline flow: what a node opens" and "The pipeline artboards and their fixtures": the flow's nodes,
  its switches "Human ticket review" and "Human code review", and the artboards A0 to A7 and `Mono...`. The rows of
  spec: "Edit mode" replace them.
- `board.md`, "Agent-written HTML in a sandboxed frame": that frame runs no script and shares the page's origin. An HTML
  artifact carries its own scripts [62] and must reach neither Gaia nor the network [70]. See question D9.
- `agent-questions.md` and `tickets.md` describe the spec and plan documents; they stay true until stage 5 moves those
  documents onto artifacts and approvals.

**`apps/gaia/docs/contracts.md`, `apps/gaia/docs/forge-requirements.md`:** current for forge 5.0 and Gaia 4.6. Each new
document and endpoint of this feature is a new row and a new requirement there. Two requirements of
`forge-requirements.md` are outdated by [82] and [86]: V14, "The setup's steps run agent, billing, research, then the
rest", and V16, the monitor's `pipeline` reading, with "the number of steps it walks (six, or seven with the entities step)".
The steps are Billing, Research, Entities only where research finds several apps or packages, Constitution, Pipeline
and Apply: five or six, with the choice of agent behind Billing.

**`docs/monorepo/research/context-pipeline/concept.html`** (older; `docs/monorepo/context-pipeline.md` says of itself
that it wins where the two differ):

- "At six hook points". There are seven [50].
- "An approval is not a hook", "by these roles", and "Ticket review and merge approval, as two switches". A sign-off is
  a hook whose work you do, by User, with no roles [49], [51].
- "Named artifacts, each with the headings it must have". Forge checks no headings [62].
- "A hook never works in the ticket's worktree" and "A hook never is a person". [116] and [51] change both.
- "Instructions still come from the main line only" and "Instructions come from the main line only". [85] installs
  forge's defaults outside git (3.8).
- A no returns the work "to the phase before it". It goes to the agent with the most recent knowledge of the code [53].

**`docs/monorepo/design.md`, `migration.md`, `entities-move.md`, `research/monorepo-entities/strategy.md`:** background
for questions D1 and D4 only. `entities-move.md` plans a move from "two folder forges" that run in this repository; no
forge tracks this repository now (`CLAUDE.md`). The entities these pages design are today's code, which [101] sets aside
for a later round.

## 3. The behaviour to build, consolidated

These are the rules after every "changed by" among decisions 1 to 131. Where a decision may no longer hold, the text
says so and points at a question of section 9.

### 3.1 The shape of the pipeline

- The phases are forge's, in a fixed order: Ticket, Build, Review, Merge [1], [48]. The workflow stays fixed and
  programmed (`docs/monorepo/context-pipeline.md` section 1; `docs/monorepo/hephaestus-talos.md` decision 11).
- There is no Plan phase. On the route "Spec, then plan" the plan is made in the Ticket phase, and the sign-off of the
  plan and its test criteria belongs to Ticket [48].
- The Ticket phase has two routes (spec: "Edit mode"). "Single ticket": the steps Ticket and Approve the ticket. "Spec,
  then plan": Spec, Approve the spec, Plan, Approve the plan and test criteria. A route change applies to tickets
  committed afterwards [43].
- The rows, in order (spec: "Edit mode"; hook points in brackets):
  - Ticket, Spec then plan: Spec; [after the spec]; Approve the spec; Plan; [after the plan]; Approve the plan and test
    criteria.
  - Ticket, Single ticket: Ticket; [after the ticket step]; Approve the ticket; the hook point after the plan is
    dormant.
  - Between Ticket and Build: [after the ticket].
  - Build: Builder; Merge main into the tree; Builder fixes the merge; Build gates. Then [after the build].
  - Review: Merge main into the tree; Review gates; Reviewer; Re-review. Then [after the review].
  - Merge: Approve the code; [after Approve the code]; Airlock merge; Done on main. Then [after the merge].
- There are seven hook points, each named for what it follows: after the spec, after the plan, after the ticket, after
  the build, after the review, after your review, after the merge [50]. On a route without a spec, [50] calls the first
  one "after the ticket" as well, which gives the route "Single ticket" two hook points of that name; the screens call
  the first "after the ticket step" (question C8). The screens call the sixth "after Approve the code" (question C2).
- A ticket at a hook point is in a state of its own, which every path that starts a phase or queues a merge checks
  [26]. Today nothing holds a ticket between phases (4.1); 3.A and 3.B build it. A rule of the system.
- One thing happens to a ticket at a time [10]. Forge waits for each phase and each hook; nothing at a hook point runs
  beside the flow [6]. No ticket skips a phase or a hook [11]. A ticket that waits for a person holds no agent slot
  [12].
- An optional step can be switched off and stays in its place; a ticket passes it by. This includes the approvals of the
  spec and of the plan [93], [97]. A phase that is off shows as one line [97]. Build is always on; Review has a switch;
  Merge chooses "You approve the code" or "Airlock only" (spec: "Edit mode").
- A hook point whose step or phase is off is dormant, and its hooks are kept [38].
- A new board gets today's pipeline: the plan off, the approval of the ticket on, the approval of the code off, no hook
  [42]. With the plan off and no hook, forge behaves as it does today, held against a frozen table of the git calls and
  a ticket's status at each point; its log gains records and loses or changes none ([47], the run's own: B8).
- A board has one pipeline [101].
- The pipeline screen shows the definition, never a ticket's progress [59]. It shows what each step and hook delivers
  and where that is read or signed off [69].
- The pipeline page has a help panel, behind "Help" and "?", that says what a step, a hook, a hook point, an approval
  and a gate are, and gives the keys for moving a hook [111].
- How the screen looks is decided too, and the specification builds it: a phase as an area with a 4 px bar and a wash
  [60], [98]; selection in `--signal`, one primary button at a time and "Remove hook" in plain text [61]; empty hook
  points only in edit mode and the icon of who does the work [59]; a switch that is on in graphite and the orange
  number of a count pill as an argued deviation [98].

### 3.2 Versions and the draft

- The pipeline is edited as a draft, a copy of the applied version [58]. Everything changed in edit mode is one draft:
  steps, hooks, gates and their definitions, prepare steps, copies of instructions and their edits, the constitution's
  edits and where tickets' artifacts are stored [92], [118]. The draft is kept in the board's store and survives closing
  Gaia (spec: "Rules", "The draft").
- "Update pipeline" applies the draft as the next version and commits the changed board artifacts in one commit [92].
  "Discard changes" drops the draft [58]. One change is one saved dialog or one direct action: a switch, a move, an
  added or a removed hook [109].
- An earlier version can always be read. "Roll back to this version" applies it as the next version, and the changes of
  an open draft are discarded after a warning. There is no "Edit a copy of this version" [110]. That a rollback is
  recorded as a new version is the run's own (question B4).
- A ticket keeps the list of hooks it entered a hook point with. A change of hooks applies from a ticket's next hook
  point [43].
- Setting up works the same way: the draft is kept as the person goes, and nothing reaches the repository before "Apply
  pipeline", which makes version 1 [92], [89]. While a pipeline is applied, "Back" is disabled [122]. When the main line
  moved since the snapshot, forge applies on the new main line by itself (spec: "Apply").
- A version is independent of the content of the board artifacts [132]: it holds the pipeline itself, a rollback
  restores the pipeline only and changes no file under `forge/`, and a change of a board artifact by a pull makes no
  new version. "Update pipeline" still commits the changed board artifacts with the new version [92]. The constitution
  and a board's copies of instructions keep versions of their own, every one kept, known by content hash; forge's
  defaults cannot change [134].

### 3.3 Steps and their kinds

- A phase's steps are forge's and keep their order; a step cannot be moved or removed [52], [57], [58].
- A step is of one kind, given by the step and not chosen in its dialog [91]: done by an agent (Spec, Ticket, Plan,
  Builder, Builder fixes the merge, Reviewer, Re-review), a command that Hephaestus runs (Merge main into the tree,
  Build gates, Review gates, Airlock merge), or an approval (Approve the spec, the ticket, the plan and test criteria,
  the code). Nobody chooses who does a step's work: [91] replaces that part of [52]. Only a hook chooses, among an
  agent, a script and you, and a hook is never done by Hephaestus [52], [91].
- An agent of a forge step is configured like any other agent: model, effort, instructions, context, what it delivers
  and its bound [91], [56]. An agent is a configured part of a step or a hook, and no screen lists the agents [86].
- A phase names the artifacts it gets, beside its instructions. The builder and the reviewer get the plan where a board
  has one [20]. Since the preamble of 1 December and [125], who gets what is configuration: [20] is the default of the
  pipeline forge proposes, not a rule a board cannot change.
- The builder, the reviewer and the second reviewer have the same "Delivers" as the planner and a hook [124]. Whether
  a builder writes a hand-over or a reviewer an account is up to its instructions. Decided: forge's default
  instructions for the builder and the reviewers name no hand-over and no review account, so in the pipeline forge
  proposes their "Delivers" is empty (spec: "Agent steps"). A board that wants such a file writes it into its copy of
  the instructions and adds it to "Delivers"; the file is then an artifact of the ticket like any other. Forge itself
  needs no hand-over, so the builder's report loses its hand-over text, the reviewer's report loses the mark that a
  claim contradicted the hand-over, and the review statistic that counts those marks goes [124] (2.F).
- In the pipeline forge proposes, a review is independent [125]: the reviewer's Context is the plan, the test criteria,
  the constitution and the code, and the second reviewer's the same, with nothing the builder or an earlier reviewer
  delivered. That is configuration, not a rule: where a board has them deliver a file, "Add context" offers it like
  any file delivered before the step, and a board may add it. No code path special-cases a reviewer or a hand-over.
- [125]'s list holds no document of the ticket itself, and the screens give the builder `plan.md` and
  `constitution.md` only (spec: "Agent steps"). On the route "Single ticket", the route of a new board [42], there is
  no plan and no test criteria: built as written, the builder and the reviewers get the constitution and the code,
  and never `ticket.md`, since an agent gets only what it declares [16]. Today every builder and reviewer gets the
  ticket. Whether the proposed pipeline adds `ticket.md`, or `spec.md` on the other route, to their Context is
  question D20; 6.B and 8.B wait for it.
- An agent is bound in turns, a script in time [55]. A bound is at least 1 [96] and has no upper limit; over 200 turns
  the dialog warns and refuses nothing [106].
- A board chooses how the plan is made: by a planner that works alone, or in a conversation between the person and the
  planner. The planner reads the committed ticket and a snapshot of the target, and delivers the plan with the commit it
  was made against [39]. The screens give Spec and Ticket the same choice (question B5).
- Re-review runs when a fix is over a threshold in lines (spec: "Agent steps"); the new reviewer is then the agent with
  the most recent knowledge [53].
- Names of steps, hooks and gates may repeat; where a list shows a repeated name outside its phase, the phase is added
  [103].
- "Merge main into the tree" and "Builder fixes the merge" have no setting (spec: "Details").

### 3.4 Hooks, hook points, and what a hook may read and change

- A board fills a hook point with an ordered list of hooks [3]. Hephaestus runs every hook. A hook's work is done by an
  agent, which Talos launches with the context the hook declares; by a script, which Hephaestus runs; or by you, as a
  sign-off [51].
- A hook declares what it reads, whether its no blocks and what the no does, and what it delivers [4], [17], [63]. An
  agent hook also has instructions, a model and an effort [56]; its instructions are the board's own document [87].
- The hooks of a hook point run in the order listed, each after the one before it passed [25]. A hook can be moved to
  any hook point; a step cannot [57].
- A hook runs once for each version of what it reads. A hook that reads nothing runs once for each pass through its hook
  point. The version of an artifact is the hash of its content; of code, the commit handed over [24]. [24] also gives a
  ticket a version: "what a person wrote, not the sections code adds". That clause rests on today's ticket body, into
  which code writes `## Handoff` and `## Review`. [123] ends that: a ticket is frozen, nothing is appended to it, and
  only the ticket's own agent writes it, so a ticket's version is the version of its delivered ticket or spec file;
  whether the body becomes that file is question D4.
- A hook and a phase get what they declare and nothing else. What was said in a conversation reaches a later phase only
  when it is in an artifact [16].
- A hook that reads code gets a snapshot of the commit that was handed over, to use and throw away, and does not work in
  the ticket's worktree [17], unless "May change the code" is on for it.
- "May change the code" is set per hook done by an agent and is off by default. On, the hook works in the ticket's
  worktree and its commits pass the gates again [116]. It is not offered after the merge (the run's own, question B2).
  What it means before the build is question D7.
- A script hook's program comes from the main line or from the machine, never from the ticket's branch. A script hook
  may get secrets the board names; a hook that gets a secret reads artifacts only, never code. An agent hook never gets
  a secret [21]. A secret is the name of an environment variable of the machine, never its value (spec: "The fields of a
  step's and a hook's dialog").
- A script never fetches an artifact. Before it starts, forge writes the artifacts it reads to a folder under
  `.forge/tickets/` on disk and passes their paths in the launch arguments, whatever the storage is [115].
- A hook, a gate or a prepare step that may reach the network names at least one domain [107] (spec: "States without an
  artboard" for the dialogs that refuse it).
- A hook ends in one of three ways: yes, no, or could not run [28]. A script says no through its exit status, an agent
  through a verdict in its report (`docs/monorepo/context-pipeline.md` section 3).
- A hook's no does one of three things (spec: "When it says no"): never blocks; returns the work, at most its count;
  halts for you [4], [30], [54].
- A new agent hook has a bound of 20 turns (spec: "The fields of a step's and a hook's dialog"); a new script hook has
  one minute until the person changes it [105]. Every run carries an identity of its own, which a hook that reports to
  another system can use to report once [34].
- When the hooks of each hook point run: after the spec, when the ticket is submitted and before its review [35], [50].
  The ticket is committed once those hooks and the approval that follows them have passed [35]; the planner then reads
  the committed ticket [39], so on the route "Spec, then plan" the ticket is committed before the plan is made. After
  your review, after User accepted and before an Airlock takes the ticket; an Airlock takes the earliest accepted
  ticket whose hooks have passed, and work returned from there leaves the merge queue with its acceptance [36]. After
  the merge, when the ticket is delivered; such a hook holds no Airlock and never blocks [37], [23].
- What a hook after the merge delivers is an artifact of the ticket like any other, and a later hook after the merge may
  read it [119].
- Inside a phase or a hook, an agent may start subagents; forge sees one session and records their tokens and time [10].

### 3.5 Approvals and sign-offs

- A sign-off is a hook whose work you do: on an artifact, the code or the progress [51]. Every sign-off is by User; the
  first version names no roles [49]. One signature is enough [8].
- Ticket review and merge approval are two such sign-offs and keep what they do today: only a person readies a ticket
  and no agent relays it; the approval of the code waits in the merge queue, and the order of accepting is the order of
  merging [22], [51]. What the approval of the code does beyond that changes with [128] to [130], below.
- An approval has two lists: the files you must sign off and the files you also see. Each selects from what earlier
  steps and hooks deliver and can name nothing new [67]. A file is in one list or the other; picking a file that is in
  the other list moves it. An approval needs at least one file to sign off [102]. "Approve the code" has a fixed first
  row, "The code of the ticket" (spec: "Approvals").
- In the pipeline forge proposes, "Approve the code" shows the intent and the result: it signs off the code and also
  shows the ticket's own document, `spec.md`, or `ticket.md` on the single-ticket route [126]. Nothing uses a
  builder's hand-over or a reviewer's account and no approval shows one; a board's hook or approval may ask for one,
  and compounding may use them later. Like [125], this is the proposed pipeline's configuration.
- **The approval of the code [128], a rule of the system.** It is worked at until the person is satisfied. The review is
  not done in Gaia: the person reads the code, and changes it where they see fit, with their own tools on the ticket's
  branch. "Approve the code" takes the latest commit of that branch, so the person's own commits are what is signed off
  (spec: "A ticket at the approval of the code", the line "Approving takes the latest commit of this branch, your own
  changes included."). Nothing a person writes or does in this approval calls a builder or a reviewer back: there is no
  return path from it. After it the ticket goes on to Airlock merge as the pipeline has it (the main line merged in, the
  merge gates, the merge); [128] adds no step there.
- What follows from "takes the latest commit" and "calls nobody back". "Approve the code" is never disabled or refused
  for the state of the code (spec: the control's row, "Disabled: Never"): not for a green that the person's commit made
  stale, and not because git predicts a conflict with the main line. Such a conflict is resolved at the merge, and the
  code is then asked again where the agent's change is over the board's threshold [130]. A ticket that is at the
  approval of the code, or approved, is not gated again because the person committed, and no red there goes back to an
  agent: the person's commits meet the merge gates at the Airlock and no other gate. A red merge gate is the merge's own
  and is handled as that gate step says [52], [53]; where an agent then changes the code over that threshold, the code
  is asked again [130]. With "Run merge gates" off [114] the person's commits would meet no gate, which is question D22.
- Where the commit is read. It is the commit of the ticket's branch in the repository, as today's accept reads the
  branch's tree, and never a worktree's HEAD. The code "was changed at approval" when the commit taken is not the
  commit the review started at (spec: "Review 1 started at `3f8e20` · changed during it"). Where the person works,
  since git lets a branch be checked out in one worktree and forge's own ticket worktree holds it, and what approving
  does with uncommitted work there or with a branch that was rebased, amended or reset, is question D24.
- Beside "Approve the code" an optional field, "Notes, kept with the ticket". Nothing acts on the notes; they are a
  record for later sessions. On approval they are kept as the ticket's artifact `code-approval-notes-N.md`, N the number
  of that review (1 the first time the code is reviewed). Every later review shows the notes of the reviews before it
  under "Also available": the dialog's fixed row "Notes of earlier reviews" ("Always"), built in and not configured.
  Every review has its file, whether or not the person changed the code or wrote anything; an empty one is as good.
  Forge writes the file itself, from the text of the command that approves, as the person wrote it. No agent hands it
  over and no "Delivers" names it, so an empty one is not "missing or empty" by [65], and it never changes after the
  approval that made it [127]. It shows among the ticket's artifacts. No menu of a step, a hook or an approval offers
  it (spec: "The list control"); whether a hook may be given it, as it may the meta file, is part of question D26.
- A second review by another person, after the first one changed the code, is configuration, off unless a board switches
  it on [128]: a person working alone does not review their own work again. It is not built now: forge knows one user
  [8], [49] and cannot tell a second person from the first, so it waits for people to have an identity. The
  specification draws its switch, "A second person reviews when the code was changed at approval", and its screen TK12
  for then; nothing of it is built in this run, neither the flow nor the switch and its stored setting (section 1).
  Approving ends the approval.
- **Before the approval starts [129].** Where the branch is behind the main line, the person can have it brought up to
  date first: the agent that last had the code merges the main line into the branch, clears up what that breaks, and
  the review's gates run again. By [53] that agent is the builder where there was no review, the reviewer after a
  review, the new reviewer after a re-review, and the agent that changed the code at the merge where the code is asked
  again. It is the person's choice ("Bring up to date first" or "Review it as it is"); forge never does it unasked, so
  the merge of the main line that forge makes by itself today, after the review and before User's merge, ends (4.1).
  It is a step before the approval, not work returned from it: where the person asked for it, the approval has not
  started until the branch is up to date, and no approval bar is shown meanwhile ("Your review starts when the branch
  is up to date."). The count behind ("3 commits behind `main`") and the build's gates where the Review phase is off
  are the run's own (B15). Only the path on which the gates pass is decided. What a red gate, a conflict the agent
  does not resolve or a run that could not run does, against which count, whether "Re-review after a conflict" runs
  here, and what is merged for a ticket of a track, are question D25.
- **Asked again after the merge [130].** A sign-off of the code holds for the code signed off. Where the merge, after
  it, needed an agent to change the code (a conflict with the main line that an agent resolved), and that change is over
  a number of lines the board sets, the code is put before the person again, when the approval of the code is on; off,
  nothing is asked. That is the next review in [128]'s count. The number of lines is a setting of its own, "Asked again
  after the merge" in Approve the code's dialog (spec: "Approvals"), beside "Re-review after a conflict" on Airlock
  merge: that one is an agent's review of the fix, by its own threshold; this one is the person's sign-off, after the
  merge gates. That the setting starts at the value of Re-review's, and that the person is shown what changed since the
  sign-off, is the run's own (B16). Neither the decisions nor the screens say what happens around that second wait:
  whether the Airlock keeps the target's merge slot while the person is asked, and what follows the new sign-off when
  the main line moved meanwhile. That is question D23.
- A ticket at an approval asks for each file of "You must sign off" by itself, and one button signs all that are still
  open. The ticket goes on when each is signed off ([80], drawn and not yet the owner's: B10). A file whose version
  changed while the screen was open is not signed off (spec: "A ticket at an approval").
- A sign-off is recorded for each file and each sign-off hook, with the version it was given for and a user id, `USER`
  until people have an identity [68]. The flow reads that record: it passes an approval when every file of "You must
  sign off" has a sign-off at its current version [68], [80]. A sign-off holds only for the version it was given for
  [24], and a sign-off of a board artifact no longer holds once the main line changed the content [76]. [5]'s "That
  record steers nothing" is outdated: nobody builds an approval as one accept event that ignores the record.
- The code is signed off in the same record. Its version is the commit that "Approve the code" took [24], [128], so
  the sign-off of the code is an entry of the ticket's sign-off record [68], [75], with `USER` and the time, and not a
  mark in the board's store, which keeps only the ticket's place in the merge order [78]. The number of a review, N, is
  the count of the code's sign-offs of that ticket, this one included; a row of "Notes of earlier reviews" reads who
  wrote it and when from the sign-off of that review. The commit of [131] "after each approval of the code" is this
  same entry's commit, not a second place that could disagree (3.14).
- A ticket that waits on User (at an approval, at a hook that halts for you, at a hook that could not run) is in
  forge's one list of what waits on User, which the board and the monitor both show; that is how Hephaestus "notifies
  you" [51], [29].
- An approval is asked each time the flow reaches its step [24]. An artifact may need approval at more than one step
  [25]. An approval has no bound [34]. A person never says no: the ticket halts until accept
  (`docs/monorepo/context-pipeline.md` section 3).
- An approval shows what changed since the version that person accepted, what it was made from, why a hook was red, and
  how long the ticket has waited [33]. "Show me" chooses the changes or the whole artifact (spec: "Approvals").
- A person who does not accept a document edits it, alone or with the edit session's agent. The result is a new version,
  and the person who edited may accept it [14], [95]. Where a hook produced the artifact, the edit pins it [27] (3.6).
  The ticket is held until someone accepts, and no count bounds it [14]. Nothing is sent to a hook. Findings go only to
  the agent that made the work: the planner for the plan, the builder for the code [95]. At the approval of the code
  [128] takes the place of [95]'s second half: nothing is sent back from it, so the builder gets a person's findings
  on the code only where a hook halts for that person (D21).
- The edit session is a session forge hosts when a person asks for help with an artifact. It is neither a hook nor a
  phase, and it holds a slot only while a turn runs [40].
- A hook whose no halts for a person shows that person the hook's output and waits. Accepting continues the flow
  although the hook was red, needs a reason, and is recorded with who accepted which red. If the person changes the work
  first, the hook runs again on the new version [32].
- Where an approval is defined it is always followed, and no agent ever passes it. A person keeps a move by hand that
  pushes a ticket past one; it is recorded with who made it and why, and the ticket shows it [12].
- Everything a person does to a halted ticket is recorded: an accept, an edit, findings sent [33].

### 3.6 Artifacts, Delivers, receivers and withdrawal

- An artifact is one file, of any format. The format is the team's; forge neither defines nor checks it. What takes
  several files is several artifacts, so an HTML artifact carries its styles, scripts and pictures inside the file [62].
- An agent step and a hook have a "Delivers" list. An entry is a file name in which `*` may stand for any characters; it
  is no regular expression. Each entry says how many files it expects: "exactly one, at least one, or any number up to a
  limit the entry sets" [63]. The specification loosens that: "At least one" and "Any number" each take an optional "at
  most", and an empty one means no limit (spec: "Delivers"; question C7). A file belongs to the first entry it matches,
  so two entries of one list may match the same name [63]; the specification refuses that in the dialog, against [63]
  (question C6). A file that an agent or a script hands over is an artifact only when it matches an entry [63]. A name
  holds letters, digits, `.`, `-`, `_` and `*`, and no `/` (spec: "Names and limits"). The dialogs' fields for
  Delivers, Context and Reads, and a panel that edits none of them, are [79], drawn and not yet the owner's (B9).
- Two artifacts of a ticket are made by forge itself and match no entry of any "Delivers". They are built in, and they
  narrow [63]'s "nothing else makes one: not a sign-off": the notes of each review of the code,
  `code-approval-notes-N.md`, which the approval of the code makes [128] (3.5), and the ticket's meta file, which forge
  delivers and adds to as the steps pass [131] (3.14). Nothing else is an artifact without an entry.
- The agent chooses no path. Its first message names the folder it writes into: a folder of the job, outside the
  ticket's worktree, so a draft is never part of a commit [64].
- The agent hands its artifacts over with one command that takes no name, relayed through the Hatch. Hephaestus matches
  the folder against the entries, stores every file that matches and answers with what is missing or empty, so the agent
  can repair it. A file that matches nothing is ignored and shown nowhere. For a script, Hephaestus does the same when
  the script ends [65], [69].
- An expected artifact that is still missing when the run ends is a failed pass of a phase and "could not run" for a
  hook [65]. Forge checks no headings [62].
- An artifact is known by its file name, unique within a ticket: forge refuses a name that another step or hook of the
  ticket already delivers [66]. No two agents of a pipeline deliver the same name; [127] makes [66] the owner's. A
  file that a later hand-over no longer holds is withdrawn, on record, and its earlier versions stay readable [66].
- Who gets an artifact is declared on the receiving side only [67]. An agent's list is "Context"; a script's is "Reads"
  [87].
- An artifact that nothing reads and no sign-off names is still stored and shown on its ticket. A ticket shows what its
  steps will deliver before they ran, as not delivered yet [69]. A ticket lists what hooks after the merge deliver under
  "After the merge" [119].
- How an artifact is shown follows its extension: markdown is rendered, HTML is shown in a frame that reaches neither
  Gaia nor the network, any other file is opened as a file [70].
- An agent gets an artifact of text as labelled data in its first message, and again in the message that resumes it when
  the artifact changed. It gets any other artifact as the path of a copy it can only read [19], [70]. An artifact never
  joins the agent's instructions [19].
- Every markdown document is read, commented on and edited in the one editor the spec has: the constitution during
  setup, an agent's instructions and a ticket's artifact. Opening a ticket's markdown artifact leads there, and the
  editor can show what changed since the version a person signed off. In a dialog, an entry of "Delivers" is added as
  an artifact, by its file name [88].
- A ticket's artifact changes only through a command: an agent's hand-over, User's edit in Gaia, or the edit session. A
  stored artifact whose content no longer matches its recorded version is a damaged record, never an edit [77]. No
  command of the contract edits a ticket's content today (section 2, decision 22 of `hephaestus-talos.md`).
- A ticket is frozen [123]. Nothing is appended to it: no hand-over, no review, no section that an agent or forge adds
  afterwards. Only the ticket's own agent writes it (the ticket agent, or the spec and plan agents), and it has no area
  for a builder or a reviewer. New information goes into artifacts. Like any artifact it changes only at its own step
  [127].
- No step delivers an artifact that a step before it delivered: one name, one step [127], which makes [66] the owner's.
  So an artifact changes only where it is made: by the step that delivers it and, where an approval signs it off, until
  that approval has signed; until then a returned step may deliver it again and User may edit it, each as a new version.
  To change it afterwards the pipeline is rewound to that step, where it can be edited again; nothing later rewrites it.
  Reopening an accepted artifact [15], [41] is that rewind, possible until the ticket enters the merge queue. What is
  learned later without a rewind goes into a new artifact. Forge refuses a change to an artifact past its step unless
  the ticket is rewound to it, in every command that edits an artifact and on forge's side of the storage port, from
  2.D's model; an adapter holds no rule of the pipeline [73] and is never the one that refuses; and the editor opens such an artifact
  read only (spec: "A ticket's artifact"). The drawn TK2 links the signed-off `test-criteria.md` to the editor that
  edits; that editor is read only there unless the ticket is rewound, and the board is not redrawn.
- [127] defines the rewind in one sentence, and the rest is open (question D17): the rewind of an artifact that no
  approval accepted, which [15] and [41] do not cover; what it does to the artifacts and sign-offs of later steps and to
  a ticket that waits at a later hook or approval; what rewinding the ticket's own step does to a committed ticket; and
  how "rewound to that step" goes with [15]'s "an update and never a restart". The state of a rewound ticket is part of
  the model, designed in 2.A and built in 2.D, so that the refusals above can be tested against it. Rewinding gets no
  screen and no new command for now [127]: forge's `ticket reopen`, which returns a ticket to committed, is all there is
  and stays as it is; a control in Gaia that picks the step to rewind to, and what such a rewind does to the later
  phases, are a later round (section 1, stage 7). So nothing rewinds a ticket to a chosen step, and in use every change
  to an artifact past its step is refused.
- A person's edit pins an artifact a hook produced: the hook does not overwrite it. When the hook's inputs change, the
  person is asked again and may let the hook produce it anew [27].
- For the later round that picks the step [127], and not built in this run (stage 7): an accepted artifact can be
  reopened until its ticket enters the merge queue; after that a change is a new ticket [41]. The reopening is recorded.
  Every later phase that already finished evaluates its work again, in order, as an update and never a restart; hooks
  run again only where what they read changed [15], [24]. When a build is running, it stops at the end of the agent's
  turn and User chooses: the same builder resumes with the change, or the branch's work is discarded and a fresh builder
  starts from the target's tip [15].

### 3.7 The storage adapter, and where files live

- Artifacts are stored through a storage adapter, which has an id and a name. A pipeline selects one for the whole
  board. A person who sets up a forge can write one. Forge ships one, on files [72].
- The choice is for tickets' artifacts only. The board's artifacts stay in the repository under `forge/`, whatever is
  selected [100]. This narrows [72] and [73].
- An adapter does three things: it reads, writes and lists an artifact by its scope and its file name; it reads an
  artifact at a version; and it reads and writes the sign-off record of a scope. Content is bytes to it. What may be
  written and by whom, the version of an artifact and whether a sign-off still holds are forge's, so an adapter holds no
  rule of the pipeline. Forge ships a contract spec that an adapter must pass [73].
- [73] names two scopes, "the board, or one ticket". After [100] a selected adapter is never asked for the board's
  artifacts, and no decision says who then reads and writes `forge/` and the sign-off record in it: a board scope that
  only the adapter on files serves, or forge itself, outside the adapter's contract. That is question D13. Until it is
  answered, the port has the ticket scope only, and forge reads and writes `forge/` itself.
- Every version of an artifact is kept [74].
- The adapter on files keeps [75]:

```
forge/                             committed, written by forge alone
  constitution.md
  agents/<name>.md                 only the instructions this board changed [85]
  (a sign-off record beside them)
.forge/agents/<name>.md            forge's default instructions, replaced when forge updates [85]
.forge/tickets/<ticket number>/    ignored by git
  meta.json                        the sign-offs: file, version, user id, sign-off hook, time; and since [131]
                                   the commit at the start and the end of each step that can change the code
  <the artifact files and their earlier versions>
```

- Since [131] the ticket's meta file is two things: the record that the adapter's third call reads and writes, and an
  artifact that a hook may be given. That it is `meta.json` of [75] is the run's own (B17). The decisions say what a
  hook sees, the file as it stands at that moment, and that forge alone delivers it. They do not say how the rules of
  an artifact apply to a file that changes at every step. The owner settled two: its changes never make a hook run
  again, and a hook gets it as it stands when the flow reaches that hook [135]; its earlier states are not kept, only
  the latest [133]. The rest are mechanics that 2.A's note settles: which
  call of [73] serves it to a hook, how a damaged meta file is told [77], given that it holds the recorded versions
  itself, and what an adapter other than the one on files stores under the name `meta.json`, which is the name the
  pipeline and the hook's menu use whatever the storage is.

- Forge alone writes `forge/`. A landing that changes a path under `forge/` is refused. No agent depends on its
  worktree's copy of `forge/`, since it gets what it reads in its message. Where the main line changed a board artifact
  another way, by a pull or a merge, forge takes the file as the main line has it, and a sign-off for the earlier
  content no longer holds [76]. Edits made in the pipeline's edit mode are committed together by "Update
  pipeline" [92].
- The adapter holds content and sign-offs, never the board's state: a ticket's number, status, allocation and place in
  the merge order stay in the board store. Only the one writer of the board calls the adapter. An adapter's code is
  installed on the machine and the repository only selects it by id; what it needs to connect stays on the machine, out
  of reach of an agent's session [78], [100].
- When the storage changes, a ticket finishes in the storage it started in and new tickets use the new one; nothing is
  moved [100]. Choosing another storage on a board that has tickets asks once ([81], drawn and not yet the owner's:
  B11).

### 3.8 Board artifacts and instructions

- Some artifacts belong to the board and to no ticket: the constitution, the instructions a board changed or wrote, and
  what else a board adds [71], [85]. Any artifact, of a ticket or of the board, can need a sign-off [71]; how a board
  artifact is signed off is not designed (question D8).
- Forge's default instructions are installed as `.forge/agents/<name>.md` and replaced when forge updates. They are not
  in git and are no artifacts of the board [85].
- An agent works by the default until the board copies it to `forge/agents/<name>.md` and changes it there. That copy is
  a board artifact, committed, and the agent reads it in place of the default. Removing the copy puts the agent back on
  the default [85]. The file holds the instructions only; model and effort stay settings of the step [83].
- A copy records which default it was copied from, and Gaia shows when forge's default has changed since, with a
  comparison [85], [99].
- A step or hook done by an agent has two inputs that forge keeps apart: its instructions and its context. The
  instructions are one document: forge's default or the board's copy for a step of forge, the board's own for a hook.
  The context is the artifacts the agent gets as data. The constitution is context [87].
- Because forge knows which document is the instructions, it can read from them the file names the agent is told to
  write [87]; the dialog offers to add a name the instructions hold and Delivers lacks (spec: "Delivers").
- Instructions never come from a ticket, its branch or its worktree, so nothing a ticket or a branch contains can
  rewrite them [19]. They are read at every launch and resume from one of two places: a board's copy under
  `forge/agents/` and a hook's own document from the main line; forge's default from `.forge/agents/` on the machine,
  which is not in git [85]. [19]'s "from the main line only" is outdated for the defaults.
- Context documents are changed through the pipeline: the constitution and a board's instructions are part of the
  pipeline's draft, and "Update pipeline" commits them with the rest [118]. They are edited in forge's editor with an agent beside
  it, which the specification makes the pipeline agent; a document that cannot change, such as forge's default, has no
  agent beside it [112].
- A panel "Board artifacts" lists the artifacts the pipeline uses that are not part of a ticket's flow, with who uses
  each. The "Artifacts" panel lists tickets' artifacts only [118]. It names every step, hook and approval that gets a
  file [120]. The panel's name is the run's own (question B3).
- The constitution's draft has no setting for its sources, and no rule shows a source [89].

### 3.9 Gates and prepare steps

- The gates are steps that Hephaestus runs, and a board configures them [52]. A hook replaces no gate [22].
- A gate is one command wherever it runs; the word "check" is not used. It is defined once: name, command, fix command,
  folder, network, what it writes outside the worktree, the files that define it. It is placed in the gate steps of
  Build, Review and Merge [90].
- A gate step only places gates, orders them and says what a red one does: it returns the work at most a set number of
  times, to the last agent that worked on the code, or it halts for you [52], [90]. The gates of a step run in order and
  each must pass [52].
- A gate has no time limit of its own in use; only the benchmark has one, 120 seconds [90] (spec: "Words"). This
  disagrees with today's code (question D2).
- A "Gates" panel shows where each gate runs, its typical time and how often it was red over the last 30 runs; before
  any run it shows the pipeline agent's benchmark [90].
- The switch of a gate step reads "Run <phase> gates". The gates of the merge are a merge train, a part of Airlock
  merge, switched by "Run merge gates" [114], the owner's: the merge's gates run at the Airlock, which itself only gives
  out the merge slots; it is the gates that check.
- "Re-review after a conflict" of Airlock merge is off when the Review phase is off [121].
- A prepare step is a command that readies a worktree. It runs once per worktree, before the build gates, in the order
  shown; a board may have several [108].
- Gates keep their phases and their hashes, and the run on the merged tree (`docs/monorepo/context-pipeline.md` section
  7).

### 3.10 Returned work and its counts

- Returned work goes to the agent with the most recent knowledge of the code that may change it, resumed in its own
  session [53]. Before the review that is the builder. After the review the reviewer takes the work; a fix over the
  re-review threshold gets a second review by a new reviewer, who is then the most recent. A gate that fails after the
  review goes to the latest reviewer [53].
- One case of [53] may not hold as written: the reviewer's own "does not hold". Today it sends the ticket back to the
  builder, and by [53] the agent with the most recent knowledge is then the reviewer. Question D28 asks which is
  meant. As 2.F is written it keeps today's move: the builder is resumed, with that review's findings in the message
  that resumes it. The owner's answer may leave the work with the reviewer instead.
- A no before any code exists returns the ticket to draft for User [53]. That holds at the hook point after the plan
  too: the row of `docs/monorepo/context-pipeline.md` section 4 that returns it to the planner is outdated. What a count
  and parking mean for a return to draft is question D3.
- A hook's agent fixes its own findings only when "May change the code" is on; otherwise it is read-only and its
  findings go with the returned work [53], [116].
- Returned work passes every later phase and hook point again [30].
- Each hook that returns work has its own count, which User sets; two when nothing is set. Past the count the ticket is
  parked [54]. The count is read from the log; a person's findings do not count and give the tries back [31]. A count is
  at least 1: [96] refuses one under it, where [31] said forge refuses none.
- A gate step has its own count [52]; the screens draw 3.

### 3.11 Could not run

- An agent that ends without a verdict, a script that its bound stopped, and an expected artifact that is missing all
  count as "could not run" [28], [62], [65].
- "Could not run" is trouble with the run and never sends work back. Nothing runs the hook again by itself. A hook that
  neither blocks nor delivers is recorded and the flow continues. For any other hook the ticket waits, with the failure
  shown, until a person runs the hook again or pushes the ticket past it by hand [29].
- A hook that should deliver and could not run has a screen of its own, as have a damaged record, a withdrawn file and
  coming back to a setup that was not finished [117]. [117] gives no screen to a hook that neither blocks nor delivers;
  that one is only recorded [29].

### 3.12 Setting up a board

- Six steps, one question each: Billing, Research, Entities (only where research finds several apps or packages),
  Constitution, Pipeline, Apply [82]. There is no step for agents; they are set up in the pipeline step [86]. The choice
  of agent program sits behind Billing's "Change" (spec: "Billing"). What [82] says and no later decision changed is
  drawn and not yet the owner's (B12).
- The pipeline step is the pipeline's edit screen with the tag "Proposed" and the same dialogs [82]. The pipeline agent
  has a panel beside every step but Apply; its questions are messages in its conversation, not a list above it [82],
  [89].
- A step's Continue is enabled when the pipeline agent has finished its work for that step and none of its questions
  about that step is open [94].
- The setup's draft is kept as the person goes and survives closing Gaia; coming back opens the step where the person
  left off [92], [117].
- Apply names what it commits to the main line and where tickets are kept, then saves the pipeline as version 1; the
  pipeline agent has no part in it [82], [89]. The setup screens show no version tag beside the title [113]: no "Draft
  · from version N". The tag "Proposed" of [82] is no version tag and stays, as the specification draws it (spec:
  "Pipeline").
- During setup the pipeline agent proposes the route, hooks and gates, and User changes what the board needs [42].

### 3.13 Refusals

Forge refuses a pipeline, when it is stored, that holds any of these. A dialog refuses in place what it can see alone;
"Update pipeline" refuses what only shows across the whole pipeline, at the row it concerns [96].

| Refusal | Decision | Where it shows |
| --- | --- | --- |
| A hook, step or approval that reads something no earlier step or hook delivers. Not refused: `meta.json` in a hook's Context or Reads, which forge delivers [131]; and the fixed row "Notes of earlier reviews" of Approve the code [128]. A step or an approval that names `meta.json` is refused | [23], [67], [128], [131] | "Update pipeline", at the reader's row |
| A hook with a secret that reads code | [21], [23] | "Update pipeline"; the dialog disables Secrets |
| A blocking hook after the merge | [23] | "Update pipeline"; the dialog disables the choices |
| A hook set to return the work that reads nothing its phase delivered | [23] | "Update pipeline" |
| A move that places a hook after a sign-off of what the hook delivers | [57] | In place on the drop, a notice that leaves at the next action or by "Dismiss" [104] |
| A file name another step or hook already delivers | [66], [96] | The dialog |
| Two Delivers entries that match the same name | The specification only ("Names and limits"); within one list it is against [63], and [66] speaks of a name another step or hook delivered | Not built until question C6 is answered: within one list the first match wins [63] |
| An empty name or command; a bound, a return count, a threshold or "at most" under 1 | [96] | The dialog |
| Removing a Delivers entry that a later step uses or an approval names | [96] | The dialog |
| An approval without a file to sign off | [102] | The dialog |
| The network on without a domain | [107] | The dialog |
| A landing that changes a path under `forge/` | [76] | The landing |
| A second deliverer of a ticket's file name at hand-over | [66] | The hand-over's answer |

The exact words of each refusal are in spec: "Refusals: in a dialog, or by Update pipeline". Forge serves each refusal
as its reason code, its fields and its sentence, and Gaia shows the sentence (`.claude/rules/gaia.md`, rule 4).

### 3.14 The audit trail

The audit trail is forge's log. It gains a record for each hook run and its outcome, each sign-off, edit, reopening,
withdrawal and move by hand, and each names the version it concerns (`docs/monorepo/context-pipeline.md` section 6;
[15], [32], [33], [66]).

**The commits of a ticket [131], a rule of the system.** Forge keeps, for every ticket, the commit the code was on at
each step of the pipeline: where the builder left it, after the reviewer, after a second reviewer, after each approval
of the code by a person (the commit "Approve the code" took, [128]), after an agent's change at the merge [130], and
what was merged. It is for later analysis (what each step added: what a person changed at review, what the agents'
review caught) and for compounding; no screen needs it yet. The commits are kept in a meta file next to the ticket,
with its artifacts, and never in the board's store. The meta file is an artifact too: forge alone delivers it and adds
to it as the steps pass, which no agent's artifact does under [127]. A hook can be given it as an option, and reads
it as it stands at that moment; compounding may use it. All of that is the owner's.

How a hook is given it is the specification's, not the owner's: a hook's "Add context" or "Choose an artifact" menu
ends with one more entry, with the source "Kept by forge", which is never in a hook's list by default, and a step's
and an approval's menu do not offer it (spec: "The list control"). The entry is drawn as `meta.json`, a name that is
the run's own (B17).

Three parts of [131] are the run's own and bind until the owner says otherwise. The meta file is the ticket's
`meta.json` of [75], the file that also holds the sign-offs (B17). A commit is recorded at the start and the end of
each step that can change the code (B19). And forge keeps every recorded commit reachable in the repository after the
branch is merged or removed (B20). B19's rule reaches further than the owner's list. It also takes in the agent that
brings the branch up to date [129], a hook whose "May change the code" is on [116], "Builder fixes the merge", and each
round of returned work [53], since each of them can change the code. Where a step runs more than once, each run has
its own entry. What an entry holds is 5.H's design: at least the step or the hook, which run of it (the run's identity
of [34], the round of returned work or the number of the review), whether it is the start or the end, the commit and
the time, in the order written. The entry for an approval of the code is the sign-off of the code (3.5). How the rules
of an artifact apply to a file that forge changes at every step is in 3.7 and question D26.

### 3.15 Superseded

| Earlier decision | What it said | Replaced by |
| --- | --- | --- |
| 2 | Plan is a phase of its own | [48]: the plan is part of the Ticket phase |
| 5 | A board marks which roles approve | [49], [51]: every sign-off is by User, as a hook whose work you do |
| 5 | The record of an approval "steers nothing" | [68], [80]: the flow passes when each file is signed off at its current version |
| 5, 39 | An approval is declared on the artifact ("declared on the plan") | [67]: on the receiving side only, in the approval's two lists |
| 7 | Five hook points, and one after the plan | [50]: seven hook points |
| 9 | Storage stays replaceable | Made concrete by [72] to [78]; narrowed by [100] to tickets' artifacts |
| 15, 41 | An accepted artifact "can be reopened", with no word on how | [127]: reopening is a rewind of the pipeline to the artifact's step, still only until the ticket enters the merge queue; an artifact that no approval accepted changes after its step in the same way (question D17); for now forge's `ticket reopen` is the only rewind, with no screen |
| 17 | No hook works in the ticket's worktree; no hook can change the repository | [116]: "May change the code", per hook |
| 18 | A hook is never run by a person | [51]: a hook's work may be yours |
| 18 | Changing code belongs to build and review, and to a gate's `fix` line | [116]: a hook's agent may change the code where the hook says so |
| 19 | Instructions come from the main line only | [85]: forge's defaults are installed in `.forge/agents/`, outside git; a board's copy and a hook's own document are on the main line |
| 22, 51 | Merge approval keeps "the behaviour" it has today | [128] to [130]: approving takes the branch's latest commit, keeps notes, calls nobody back, may follow a bring-up-to-date and is asked again after an agent's change at the merge. Kept from [22]: the approval waits in the merge queue, and the order of accepting is the order of merging |
| 23, 67 | A hook reads only what an earlier phase or hook delivers | [131]: a hook may also be given the ticket's meta file, which forge delivers; [128]: Approve the code always shows the notes of earlier reviews, which no step delivers |
| 24 | The version of a ticket covers "what a person wrote, not the sections code adds" | [123]: code adds no section, so the version of a ticket is the version of its delivered file (question D4) |
| 25 | One accept from a person with any of the named roles | [49]: no roles; [80]: each file is signed by itself |
| 28 | A declared artifact that lacks its headings is "could not run" | [62]: forge checks no headings |
| 30 | Returned work goes to the phase of the hook point | [53]: to the agent with the most recent knowledge of the code |
| 31 | The count is the hook point's | [54]: each hook's own |
| 31 | Of the count, "forge refuses none" | [96]: a return count under one is refused |
| 34 | A hook has the bound of a gate line | [55]: an agent in turns, a script in time; [105], [106] |
| 42 | A new board has plan off; the agent proposes a plan phase | [48]: the plan is the route "Spec, then plan" |
| 44 | Each entity has its own hooks and plan setting | [101], [139]: one pipeline per board, and today's entities are taken out until the monorepo round |
| 52 | The word "check" for one command of a gate | [90]: "gate" everywhere |
| 52 | A step's work may be done by Hephaestus, an agent, a script or you, as a choice | [91]: a step is of one kind (a command forge runs, an agent, an approval), given by the step; only a hook chooses, among an agent, a script and you |
| 60 | The guidelines' token table and section 0.1 still need the phase bar and wash | [98]: their values are entered in the guidelines as drawn (question D19 for where) |
| 53, its open part | Whether a hook agent may fix its own findings | [116] |
| 63 | "Patterns" | Its own note of 30 November: a file name with `*`; the screens say "file name" |
| 63 | Nothing but a match in "Delivers" makes an artifact: "not a sign-off" | [128]: the approval of the code makes `code-approval-notes-N.md`; [131]: forge delivers the ticket's meta file. Both are built in; nothing else is an artifact without an entry |
| 66 | A name is unique within a ticket, as a refusal at the hand-over | [127]: the owner's, and wider: one name, one step, so no step of a pipeline delivers what a step before it delivered |
| 71 | The agent definitions are board artifacts | [85]: only the instructions a board changed |
| 72, 73 | A board selects the storage of all artifacts; an adapter serves the scope of the board and of a ticket | [100]: the choice is for tickets' artifacts only; the board's stay under `forge/` (question D13 for the board scope) |
| 76 | Each change of `forge/` is a commit of its own | [92]: one commit by "Update pipeline" for edits made in edit mode |
| 79 | "Reads"; one artifacts panel for everything | [87]: "Context" for an agent; [90], [118]: three panels, Artifacts, Board artifacts and Gates; Artifacts lists tickets' artifacts only |
| 81, its open parts | What happens when storage changes; where an adapter lives | [100] |
| 82 | The agent's open questions stand above its conversation; a panel beside every step | [89]: its questions are messages in its conversation, and it has no part in Apply; [94]: Continue's rule |
| 83 | An agent definition holds brief, model and effort | [85]: the instructions only |
| 84 | Open: a constitution per app and package | [101]: a later round |
| 85, its last part | The run's own: the notice that a default changed | [99]: the owner's |
| 93 | The run's own: optional steps | [97]: the owner's |
| 7 | Merge approval by a person "as today" | [128] to [130], as for 22 and 51 below |
| 18 | An approval is a halt with one event the flow knows, accept | [68], [80]: each file of "You must sign off" is signed off by itself, at its version |
| 20 | The builder and the reviewer get the plan, as a rule | The preamble of 1 December and [125]: who gets what is configuration; [20] is the proposed pipeline's default |
| 95, its second half | Findings on the code go to the builder | [128]: nothing is sent back from the approval of the code; [95] still sends findings to the planner for the plan, and to the builder where a hook halts for a person |
| 112, the first answer | No agent helps outside compounding | [112]: an agent helps in the editor |
| 118, the first answer | A place of their own for the board's documents | [118]: they are part of the pipeline's draft |
| Section 10, one line | A hook that changes code is left out | [116] |

## 4. What exists today

Read from the code at HEAD `fa0a99d79`. More exists than `docs/monorepo/context-pipeline.md` says: the route "spec, then
plan", versioned ticket documents with approvals and an editing agent, a setup record with a draft, gates defined once
and placed per phase, and a pipeline view in Gaia. None of the following exists anywhere in the code: a pipeline hook, a
hook point, a sign-off per file, a "Delivers" list, an artifact as a general record, a storage adapter, `forge/` or
`.forge/agents/`. A search of `apps/` and `packages/` finds these only in documents.

### 4.1 `apps/forge`

**The stored pipeline.**

- `apps/forge/src/domain/tracker-model/@types/Pipeline.ts`: the type `Pipeline` and `PIPELINE_FORMAT_VERSION = 5`. It
  holds `prepare` (steps with `name`, `run`, `in`), `gates` (each defined once: `name`, `run`, `fix`, `in`, `definedBy`,
  `network`, `writes`, `forgeOnly`), `phases` (the gate names of `build`, `review`, `merge` in run order), `review`
  (present means the phase is on; `reReview.thresholdLines`), `airlock` (`reReview.thresholdLines`),
  `constitution.path`, `agents` per role (`model`, `effort`, `instructions` as a list of entries, `documents` reading
  rules), `approvals` (four switches: `tickets`, `merge`, `spec`, `plan`), `ticketWriting` (`one-ticket` or
  `spec-then-plan`), `assistant` (the board's switch for the Assistant), `billing`, `agent`, `tools`, `reach`,
  `entities` and `tracks`.
- `apps/forge/src/domain/tracker-model/constants/PipelineDefaults.ts`: `DEFAULT_APPROVALS` (`tickets`, `spec` and `plan`
  on, `merge` off), `DEFAULT_TICKET_WRITING_ROUTE` (`one-ticket`), `DEFAULT_INSTRUCTIONS_OF_ROLE` (the constitution,
  then the role's default brief; the product owner and the Assistant read their own brief only, without the
  constitution; a re-reviewer reads the reviewer's brief and its own), `DEFAULT_DOCUMENTS_OF_ROLE`.
- `apps/forge/src/domain/tracker-model/utils/PipelineUtil.ts`: hashes (the phase hash that makes a green stale),
  `pipelineOfEntity`, resolved instructions.
- Forge validates a stored pipeline in the adapter, not in the domain.
  `apps/forge/src/adapters/pipeline/PipelineFile.ts` reads, checks and writes `pipeline.json` and is the one producer
  of a `PipelineProblem` (`apps/forge/src/domain/tracker-model/@types/PipelineProblem.ts`); `PipelineProblemWording.ts`
  beside it is an exhaustive switch over the problem's code; `FrozenPipelineProblems.json` and
  `PipelineProblems.frozen.spec.ts` in the same folder freeze the sentences. So each new refusal of a stored pipeline
  changes these three files. An older format is refused with its own wording
  (`apps/forge/cli/OlderPipelineRefusal.spec.ts`). A name that repeats in a list is refused today (`names-twice`), and
  a phase places a gate by its name. `names-twice` is no problem of the pipeline's own: it is a `StoredRecordProblem`
  (`apps/forge/src/domain/tracker-model/@types/StoredRecordProblem.ts`), worded in
  `apps/forge/src/adapters/pipeline/StoredRecordProblemWording.ts`, to which `PipelineProblemWording.ts` delegates, and
  the setup record, the gate profiles and Talos's parsing share it. The setup record has problems of its own
  (`@types/PipelineSetupProblem.ts`; `PipelineSetupProblemWording.ts`, `PipelineCheckProblemWording.ts` and
  `FrozenPipelineSetupProblems.json` with its frozen spec in `apps/forge/src/adapters/pipeline/`); [103] lets the names of steps, hooks and gates repeat, so 1.A's note says what
  identifies a gate in the record.
- The pipeline file is written by `apps/forge/src/services/tracker/TrackerPipeline.ts`, with the Board's
  `pipelineSetupWrite`, and read by `TrackerReader.ts` in the same folder.
- The type is read widely: 110 shipping files of `apps/forge` import `@types/Pipeline.ts`, among them `Board.ts`,
  `PipelineSetupChecks.ts`, `MergeQueueMarks.ts`, `TicketForecasts.ts`, `BuildJobPass.ts`, `JobGateRuns.ts`,
  `MergedTreeGating.ts`, `MainMergeRounds.ts`, `AgentChildLaunch.ts`, `WorkerProfiles.ts`, `JobSandbox.ts`,
  `Bouncer.ts`, `GateLineRun.ts`, `MergeRun.ts`, `ReviewOutcome.ts`, the render service and
  `apps/forge/src/adapters/gate-manifest/`. The list is `grep -rlE "@types/Pipeline\.ts'" apps/forge/src apps/forge/cli
  apps/forge/talos`, without the specs.
- Only the current pipeline is stored. An applied revision is a count of `pipeline-applied` log records
  (`apps/forge/src/domain/tracker-model/@types/PipelineFacts.ts`, `PipelineApplication.appliedRevision`); no earlier
  version can be read.
- **Must change:** a new format that holds the rows of section 3.1, the hooks per hook point, Delivers, Context and
  Reads, the approvals' lists, each gate step's count and red behaviour, bounds, the storage id; every applied version
  kept; a draft. Gates defined once and placed per phase already fit [90].

**The setup record and its draft.**

- `apps/forge/src/domain/tracker-model/@types/PipelineSetup.ts`: `PipelineSetup`, `PIPELINE_SETUP_FORMAT_VERSION = 4`,
  stored as `<data>/pipeline-setup.json`. Steps `agent`, `billing`, `research`, `entities`, `constitution`, `design`,
  `apply`; modes `setup`, `update`, `advise`; findings, questions with a subject, a constitution draft with
  `annotations` and `draftedFrom` (the sources), the draft `Pipeline` with typed `edits` and Undo, a pipeline check, an
  `applyRequest`.
- `apps/forge/src/domain/tracker-model/PipelineSetups.ts` (the walk), `PipelineSetupRecord.ts` (the open record as every
  part reaches it), `PipelineSetupApplies.ts` (Apply in two stages: it stores the pipeline, logs it and closes the
  record), `PipelineSetupChecks.ts`, `PipelineSetupDraftEdits.ts` (the draft's edits, Undo and discard),
  `PipelineSetupConstitutions.ts`, with `utils/PipelineDraftEditUtil.ts` and `utils/PipelineChangeUtil.ts`;
  `apps/forge/src/adapters/pipeline/PipelineSetupFile.ts`, `ConstitutionSourcesFile.ts`;
  `apps/forge/src/services/control/PipelineSetupControls.ts`, `PipelineAgentControls.ts`; `apps/forge/cli/pipeline/`
  (one file per verb).
- A draft and an edit mode exist already, inside this record: `pipeline update` opens a record in mode `update` on the
  stored pipeline, its edits land in the draft, and a later Apply replaces the stored pipeline
  (`apps/forge/cli/pipeline/PipelineUpdate.ts`). The "one draft" and "Update pipeline" of 3.2 are built from these
  files, in stage 1; stage 8 changes only what is the setup's own.
- `apps/forge/src/services/hephaestus/PipelineAgentSessions.ts`: the pipeline agent on one detached snapshot of the main
  line, Customs at each turn end. `apps/forge/src/services/hephaestus/GateProfiling.ts`: one timed run of one gate in a
  fresh worktree. `apps/forge/src/services/hephaestus/PipelineChecking.ts`: the changed gates run twice.
- **Must change:** six steps without `agent` [82], [86]; no sources [89]; the draft also holds instructions, the
  constitution outside setup and the storage choice [92], [118]; Continue by the rule of [94]; resume at the step left
  [117]; the same draft mechanism serves edit mode and setup [92]. The gate profile is the natural base of the benchmark
  [90].

**The constitution and its commit.**

- `apps/forge/src/services/hephaestus/ConstitutionCommits.ts` and `ConstitutionCommitAirlock.ts`: Apply's constitution
  is committed by an Airlock job of kind `constitution-commit` in a detached worktree, one commit that changes only the
  listed paths, landed by compare-and-swap, with Apply's second stage in the same hold. The path is `CONSTITUTION.md`
  (`apps/forge/src/services/hephaestus/InstructionFiles.ts`, `CONSTITUTION_FILE_PATH`).
- The path is named well outside these files, among others in `MainLineReads.ts`, `AirlockClaims.ts`,
  `PipelineSetupApplies.ts`, `PipelineFactsAssembly.ts`, `PipelineSetupControls.ts`,
  `apps/forge/cli/adoption/init/InitCommand.ts`, `apps/forge/cli/HelpText.ts`,
  `apps/forge/skills/agent-pipeline/SKILL.md`, and in Gaia `apps/gaia/page/board/views/pipeline/apply/`,
  `setup/ConstitutionStep*` and `live/`. The whole list is `grep -rln "CONSTITUTION_FILE_PATH\|CONSTITUTION\.md"
  apps/forge/src apps/forge/cli apps/forge/skills apps/gaia/page/board`, without the specs. The design-system library's
  own `CONSTITUTION.md` is another thing and stays.
- **Must change:** the same mechanism commits every changed board artifact under `forge/` in one commit on "Update
  pipeline" and "Apply pipeline" [92]; the constitution moves to `forge/constitution.md` [75].

**Instructions and briefs.**

- `apps/forge/src/services/hephaestus/InstructionFiles.ts`: resolves a role's instruction list to paths; a tracked file
  is read from the main line, a data-folder file from disk; defaults live in `<data>/briefs/defaults/<role>.md`
  (`INSTRUCTION_DEFAULTS_FOLDER`).
- `apps/forge/cli/InstalledFiles.ts`, `apps/forge/cli/adoption/TrackerRefresh.ts`, `InstalledFileGeneration.ts`: `init`
  and `update` write the ten defaults from `apps/forge/resources/templates/` and `apps/forge/resources/prompts/`.
  `apps/forge/resources/prompts/BuiltInBrief*.md` are the briefs the program carries for an empty list.
- `apps/forge/src/services/hephaestus/LaunchSettings.ts`: the model and effort a session launches on.
  `apps/forge/src/domain/tracker-model/constants/AgentSettings.ts`: the tiers `haiku`, `sonnet`, `opus`, `fable` and the
  efforts.
- **Must change:** defaults installed as `.forge/agents/<name>.md` [85]; one instructions document per agent, with the
  constitution as context [87]; a board's copy under `forge/agents/` with the default it was copied from [85]; reading
  the delivered file names out of the instructions [87]. Which of today's roles get a file, and under which name, is
  open ([83]; question D10): the pipeline has nine roles with instructions (`PIPELINE_AGENT_ROLES`), and a job has a
  tenth role, `effect-reader`, with a fixed prompt and no brief. An installed file that moves bumps `INSTALL_VERSION`
  (`apps/forge/cli/constants/InstallVersion.ts`, now 51).

**Ticket documents: the base of artifacts, sign-offs and the edit session.**

- `apps/forge/src/domain/tracker-model/@types/TicketDocument.ts`: a ticket's `spec` and `plan`, each with `versions`
  (known by content hash, a number for display), `approvals` (append-only, with the version and the main line's tip),
  `messages` (comments with anchors), `proposals` (an agent's line edits, `ask-first` or `auto-apply`).
  `TICKET_DOCUMENTS_FORMAT_VERSION = 1`.
- `apps/forge/src/domain/tracker-model/TicketDocuments.ts` (the moves), with the utils `TicketDocumentStandingUtil.ts`,
  `TicketDocumentReadinessUtil.ts`, `TicketDocumentReadingUtil.ts`, `TicketDocumentVersionUtil.ts` in
  `apps/forge/src/domain/tracker-model/utils/`.
- Storage: `apps/forge/src/services/tracker/TicketDocumentStore.ts` and
  `apps/forge/src/adapters/tickets/TicketDocumentsFileIngestion.ts`, `TicketDocumentsFileWriter.ts`,
  `TicketDocumentContentFile.ts`: `<data>/ticket-documents/<ticketId>/record.json` beside one `<contentHash>.md` per
  version; a file whose text does not hash to its name is unreadable (`text-hash-differs`).
- Agents: `apps/forge/src/services/hephaestus/DocumentAgentSessions.ts` (a spec or plan agent on a detached snapshot of
  the main line), `apps/forge/src/services/control/DocumentAgentControls.ts`, `TicketDocumentControls.ts`,
  `apps/forge/cli/documents/` (the agent's relayed verbs), the Playbook step `launch-document-agent`.
  `apps/forge/src/services/hephaestus/EffectReadings.ts`: an effect reading of a version.
- To a builder or reviewer: `apps/forge/src/services/hephaestus/JobTicketDocuments.ts` and
  `apps/forge/resources/prompts/TicketDocumentsSection.md` give the documents as labelled text in the first message, as
  [19] asks.
- **Must change:** this becomes the general artifact: any file name, any format, delivered by a step or a hook, stored
  through the adapter in `.forge/tickets/<ticket number>/` with `meta.json` [75]; an approval becomes a sign-off per
  file and per approval, with a user id [68]; the document agent becomes the edit session of [40] for any markdown
  artifact [88]. The reading rule `if-person-approved`, the plan's standing "out of date" and effect readings have no
  place in the decisions (question D11).

**A ticket and its lifecycle.**

- A ticket is `<data>/tickets/<id>-<slug>.md`: frontmatter and body
  (`apps/forge/src/adapters/tickets/TicketFileIngestion.ts`, `TicketFileWriter.ts`; `apps/forge/docs/cli.md`, "Files on
  disk"). A committed ticket's content is kept by hash in `<data>/committed-content/<hash>.json`
  (`apps/forge/src/adapters/tickets/CommittedContentFile.ts`). Statuses: `draft`, `ready-for-review`, `committed`,
  `in-progress`, `in-review`, `reviewed`, `delivered`, `abandoned`
  (`apps/forge/src/domain/tracker-model/constants/Statuses.ts`).
- Forge writes into a ticket's body after the ticket was written, in four ways, and each contradicts [123]. Every one
  is a call of `editTicket` with `writtenBy: 'board'`, and that search over the shipping files of `apps/forge` finds
  them all; each write also moves the ticket's content hash (`apps/forge/src/domain/tracker-model/TicketEdits.ts`).
  - `## Handoff`, from the builder's verified report (`apps/forge/src/services/hephaestus/BuildReport.ts`,
    `bodyWithBuildHandoffOf`, called by `settleBuilt` in `GateSettlement.ts`, which `settleGate` and, on the path of
    `merging-main`, `MainMergeRounds.ts` reach; a crossing ticket's parts by
    `CrossingStageSettlement.ts` and `apps/forge/src/adapters/tickets/utils/TicketHandoffUtil.ts`). A new ticket
    already holds the empty section: `apps/forge/resources/templates/TicketBody.md` gives it a `## Handoff` "filled in
    by the agent that implements this ticket", which is the area set aside that [123] forbids.
  - `## Review <round>`, from the reviewer's report (`apps/forge/src/services/lifecycle/ReviewOutcome.ts`,
    `reviewSectionOf` and `appendSection`).
  - A waiver. When User grants one, the Acceptance lines of the waived items are rewritten to `A<n>. Waived: <reason>`
    (`ReviewOutcome.ts`, `bodyWithWaivedItems`).
  - An answer. A question that outlived its job has User's answer written under the ticket's `## Questions`, for the
    next agent (`apps/forge/src/domain/tracker-model/AgentQuestions.ts`, in two places).

  No decision says where a waiver and an answer go once the ticket is frozen: question D27.
- Code reads the two sections back, in three places.
  - A landing. Every Airlock landing of a reviewed ticket is refused unless the latest `## Review` in the ticket's
    body accounts for each Acceptance item (`apps/forge/src/services/hephaestus/AirlockLandings.ts`, `runLanding`;
    `apps/forge/src/services/lifecycle/Landing.ts`, `ticketRefusalOf`;
    `apps/forge/src/adapters/tickets/utils/TicketAcceptanceUtil.ts`, `acceptanceVerdictOf` over
    `latestReviewLinesOf`). An item without a `holds` or `waived` line refuses the landing as
    `acceptance-unaccounted`. So the day forge stops writing `## Review`, no reviewed ticket lands, unless this check
    reads the review's claims from the log's review record instead.
  - A builder that takes a ticket back. A review whose claims do not hold ends `does-not-hold` and moves the ticket
    back to `in-progress`, and the builder's resumed session is sent the newest `## Review <round>` section
    (`apps/forge/src/services/hephaestus/LaunchFacts.ts`, `reviewFindingsOf`, through `JobResumption.ts`,
    `newestReviewSectionOf`).
  - Two controls by hand. `task-add --review-of` and `ticket-rereview` count the next round from the body
    (`apps/forge/src/adapters/utils/TicketBodyUtil.ts`, `nextReviewRoundOf`, called by
    `apps/forge/src/services/control/TaskControls.ts` and `TicketByHandControls.ts`). Its pattern matches a bare
    `## Review` heading and not the `## Review <round>` that forge writes, so it counts nothing forge wrote.
    Hephaestus's own review launches already count the round from the log (`Playbook.ts`, `nextReviewRoundOf`, over
    the `round-granted` endings), and `ReviewOutcome.ts` takes it from the job's attempt.
- The prompts tie the reviewer to the builder's hand-over, against [125]: `apps/forge/resources/prompts/ReviewPrompt.md`
  says "start from the ticket's `## Handoff` rather than redoing the work", asks for `handoffContradicted` on each
  claim and for `reviewText`, which "Hephaestus writes ... as the ticket's `## Review {{round}}`".
  `apps/forge/resources/prompts/BuildPrompt.md` says "Hephaestus writes your `handoff` as the ticket's `## Handoff`".
  The briefs and templates say the same: `apps/forge/resources/prompts/BuiltInBriefReviewer.md` ("Start from the
  `## Handoff` of the ticket"), `BuiltInBriefReReviewer.md` and `apps/forge/resources/templates/ReReviewerBrief.md`
  (read each `## Review`; "Your `reviewText` becomes the next `## Review` section"), and
  `apps/forge/resources/templates/Reference.md` (the body's sections; "A landing reads only the latest `## Review`").
- The two report fields behind the sections are required of every report, and reach further than the sections. Each
  builder's schema requires `handoff` and each reviewer's `reviewText` (`ReportSchemas.ts`: the builder, the package
  builder and the adapt builder; the reviewer and the package reviewer). `handoff` is read only by `BuildReport.ts`, for
  the section. `BuildPrompt.md` names it three times, and `apps/forge/resources/prompts/WindDownMessage.md` asks a
  session at its call budget to end with a `handoff` that nothing reads: a report that says `wound-down` opens an
  incident and ends the job (`apps/forge/src/services/hephaestus/BuildJobCustoms.ts`). `reviewText` has one reader
  beside `ReviewOutcome.ts` on a ticket of one entity: when a conflict re-review does not hold, it is the text of the
  refused merge (`apps/forge/src/services/hephaestus/AirlockAgents.ts`, `settleConflictReReview`), and
  `apps/forge/resources/templates/ConflictReReviewerBrief.md` says "Your `reviewText` tells User what the resolution
  changed". On a crossing ticket both fields carry work between the stages: `PackageBuildPrompt.md` has the package
  builder write in its `handoff` what it changed for the home's builder, and the package reviewer's `reviewText` is kept
  in a stage statement and quoted to the later stages (`CrossingStageSettlement.ts`, `CrossingStages.ts` beside it,
  `apps/forge/src/adapters/stage-statement/StageStatementIngestion.ts`,
  `apps/forge/cli/hephaestus/HephaestusWording.ts`).
- `handoffContradicted` is more than a field of the prompt. The report schema holds it
  (`apps/forge/src/adapters/reports/ReportSchemas.ts`), as do the type of a review's claim
  (`apps/forge/src/domain/tracker-model/@types/ReviewRecord.ts`), the check of the log's review record
  (`apps/forge/src/adapters/log/utils/ReviewRecordFieldsUtil.ts`, with stored cases in `FrozenLogProblems.json` of
  `apps/forge/src/adapters/log/`), the review statistics (`apps/forge/src/domain/tracker-model/ReviewStatistics.ts`,
  `handoffContradictedShare`) and the measurement `review-stats`, which prints "claims contradicting the handoff"
  (`apps/forge/cli/measurement/review-stats/ReviewStatsText.ts`). [124] decides that they go: forge needs no hand-over
  to work, so the builder's report loses `handoff`, the reviewer's report loses `handoffContradicted`, and the review
  statistic that counts it goes with it; a stored log that holds the field is an older format, refused and set up again
  (section 6).
- Nothing keeps an artifact to its step [127]. A spec or plan document is edited by the `ticket-document-*` kinds for
  as long as no agent picked the ticket up, in the statuses `draft`, `ready-for-review` and `committed`
  (`TicketDocuments.ts`, `editableDocumentOf`, with `TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP` of `Statuses.ts`): by the
  ticket's status, never by the document's step or its approval. The ticket's own content is closer to [127] already:
  a command's `ticket-edit` is refused from `committed` on (`content-of-a-committed-ticket`, `TicketEdits.ts`). What
  still changes a committed ticket is forge's own four writes above.
- The approval of the code today [128] to [130]. `merge-accept` (`acceptMerge` in
  `apps/forge/src/services/control/AirlockControls.ts`, offered by `apps/forge/src/domain/tracker-model/MoveOffers.ts`)
  carries only `ticketReference` (`apps/forge/src/shared/@types/ControlCommand.ts`): no notes. It accepts only a ticket
  waiting for merge whose green is current on its branch HEAD's tree
  (`AirlockClaims.refuseAMergeAcceptOfATicketNotWaiting`, `MergeQueueMarks.greenIsCurrent`), read from the branch in
  the repository and not from a worktree. It refuses when git predicts a conflict with the target
  (`merge-accept-would-conflict`), and the accept is not even offered then: `MoveOffers.ts` offers `merge-accept` only
  for a clean prediction. A person's own commit on the branch makes the green stale, so the accept is refused until
  `apps/forge/src/services/hephaestus/StaleGreenRegates.ts` gates the branch again, outside any slot, and a red there
  returns the work to the agent that made it: today's accept does not simply take the latest commit, and a red after
  the person's commit calls an agent back. Each of the three contradicts [128] to [130]: the refusal for a stale green,
  the refusal and the missing offer on a predicted conflict, and the regate with its return. The mark is
  `mergeAccepted` on the ticket's task row (`apps/forge/src/adapters/progress/@types/StoredProgressFile.ts`); there is
  no review count. Merge approval holds only a landing on the main line: a ticket that lands on its track waits for no
  accept (`AirlockClaims.ts`, `mergeCandidatesOf`).
- `apps/forge/src/domain/tracker-model/Playbook.ts`: pure; derives each pass's steps from the board and the log
  (`nextStepsOf`, `candidateOf`, `launchStepsOf`, `parkStepsOf`). The steps are the union `PlaybookStep`
  (`apps/forge/src/domain/tracker-model/@types/PlaybookStep.ts`). `apps/forge/src/services/hephaestus/DrivePass.ts` runs
  one pass in one hold.
- Job kinds and roles: `apps/forge/src/domain/tracker-model/@types/Job.ts` (`build`, `review`, `merge`, `merge-agent`,
  `constitution-commit`, `assistant`, `product-owner`, `pipeline-agent`, `document-agent`, `effect-reading`; roles
  `builder`, `reviewer`, `re-reviewer`, `conflict-re-reviewer`, `spec-agent`, `plan-agent` and others). The job state
  `merging-main` is no row of the specification: it is the merge of the target that forge makes by itself after the
  reviewer and the gates, before User's merge, when merge approval is on (see "Bringing a branch up to date today"
  below). The specification's row "Merge main into the tree" runs before the gates of Build and of Review; today's
  nearest thing is the catch-up of a review job, before its reviewer (`TargetCatchUps.ts`, `MergeIntoTree.ts`).
- Nothing holds a ticket between phases, as [26] says: the hold that records passed gates also starts the review or
  queues the merge (`apps/forge/src/services/hephaestus/GateSettlement.ts`). A merge is queued in more places than
  that one: `apps/forge/src/services/lifecycle/ReviewOutcome.ts` (twice),
  `apps/forge/src/services/hephaestus/StaleGreenRegates.ts` (twice) and `MainMergeRounds.ts` (`finishMainMerge`) all
  call `queueTicketForMerge` (`apps/forge/src/domain/tracker-model/MergeQueueMarks.ts`, through `Board.ts`).
  `CrossingStageSettlement.ts` moves a crossing ticket between its stages and to `in-review`; `MergedTreeGating.ts`
  parks from the Airlock; `PlaybookMoves.ts` applies every `launch-*` and `park` step. A fixed list of files misses
  some of these: the paths are found by search (3.A).
- The approvals today: ticket review is the status `ready-for-review` and User's `ticket-ready`
  (`apps/forge/src/domain/tracker-model/TicketMoves.ts`, applied by
  `apps/forge/src/services/control/TicketControls.ts`); merge approval is `merge-accept` on a queued ticket
  (`MergeQueueMarks.ts`, `setTicketMergeAccepted`, applied by `apps/forge/src/services/control/AirlockControls.ts`); the
  spec's and the plan's are `ticket-document-approve` (`TicketDocumentControls.ts`).
- What waits on User is one pure list, `apps/forge/src/shared/monitor/AttentionEntries.ts`: open decisions, draft
  tickets, filing drafts that wait on an answer, and tickets ready for review or for User's merge accept. The board
  document and the monitor snapshot share it, as the kinds `BoardAttentionKind` and `MonitorAttentionKind` of the
  contract, and Gaia's inbox reads it (`apps/gaia/page/board/shell/WaitingOnUserModel.ts`).
- A ticket's content is edited by the command `ticket-edit`, on the CLI, and relayed by the product owner on its own
  drafts
  (`apps/forge/src/shared/@types/ControlCommand.ts`); the contract has no such kind.
- Counts that park a ticket are read from the log (`Playbook.ts`, `handoffCycleResumesOf`;
  `apps/forge/src/domain/tracker-model/utils/FailedPassUtil.ts`) against constants
  (`apps/forge/src/shared/constants/LifecycleLimits.ts`: `RED_HANDOFF_RESUMES_BEFORE_PARKING` 2,
  `FAILED_PASSES_BEFORE_PARKING` 2).
- `apps/forge/src/domain/tracker-model/TicketForecasts.ts`: each open ticket's forecast steps, held to the Playbook's
  own first step.
- **Must change:** a state for a ticket at a hook point, which every path that starts a phase or queues a merge checks
  [26]; hook runs, sign-offs and their waits as Playbook steps; returns by [53] and counts by [54] and [52]; nothing
  written into a ticket after its own step [123], with the landing's Acceptance check, the builder's findings and the
  two controls by hand read from the log's review record; no hand-over and no review account by default, a file of
  the builder's or a reviewer's only where a board's Delivers lists it [124]; the approval of the code by [128] to
  [130], with forge's own merge of the main line before it turned into the person's choice; forecast steps for hooks
  and approvals;
  what waits on User gains a ticket at an approval, a hook that halts for you and a hook that could not run [51], [29].
  This is the largest and riskiest change (`docs/monorepo/context-pipeline.md` section 11, risk 9).

**Gates and the merge train.**

- `apps/forge/src/services/lifecycle/GateRun.ts`: the prepare steps, then each gate in run order, the first red stopping
  the rest, each a line child of Talos. `GateLineRun.ts`: one run with each gate judged on its own.
  `apps/forge/src/services/hephaestus/JobPreparation.ts`: the worktree, and the prepare steps as its install steps. So a
  prepare step runs when a job's worktree is made and again at the head of a gate run.
  `apps/forge/src/services/hephaestus/RedHandoff.ts`: the red-handoff note for the resumed session.
- Every line is bounded: `apps/forge/src/shared/constants/HephaestusLimits.ts`, `LINE_TIME_BOUND_MILLISECONDS =
  900_000`, set in `apps/forge/src/services/hephaestus/JobLines.ts` and applied directly by
  `apps/forge/src/services/lifecycle/GateRun.ts`.
- The Airlock: `apps/forge/src/services/hephaestus/Airlocks.ts`, `AirlockMergeIn.ts`, `MergedTreeGating.ts`,
  `AirlockLandings.ts`, `apps/forge/src/services/lifecycle/Landing.ts`. A conflict brings an agent of the ticket into
  the Airlock (`apps/forge/src/services/hephaestus/AirlockAgents.ts`), and `airlock.reReview` sets when the conflict
  re-reviewer reviews the fix.
- Bringing a branch up to date today [129]. Three mechanisms do it.
  - Forge, unasked. With merge approval on, a review that passes on a landing for the main line does not queue the
    ticket: its job moves to the state `merging-main` (`apps/forge/src/services/lifecycle/ReviewOutcome.ts`, the case
    `merge-queued`; `GateSettlement.ts`, `settleGate`, and for a gated build without a review phase
    `buildMergesMainFirst`). There `apps/forge/src/services/hephaestus/MainMergeRounds.ts` merges the target into the
    ticket's worktree (`MergeIntoTree.ts`), gates the tree in the job's own phase, sends a conflict back to the job's
    own session, the ticket's last worker, as a red handoff, has a resolution over `airlock.reReview.thresholdLines`
    reviewed by the conflict re-reviewer (`LaunchFacts.ts`, the placement `before-human-code-review`; the prompt
    `apps/forge/resources/prompts/HumanCodeReviewReReviewMessage.md`), merges again when the target moved meanwhile,
    and only then queues the ticket for User's merge (`finishMainMerge`). The flow that the old pipeline view draws
    has a node for it (`apps/forge/src/services/render/PipelineFlowGraph.ts`, `merge-before-human-code-review`). It is
    most of what [129] describes, the gates of the build where there is no review included (B15), with one
    difference that [129] rules out: forge does it unasked, every time. It becomes the person's "Bring up to date
    first".
  - User, without an agent. `merge-update` (`updateBranch` in `AirlockControls.ts`) merges the ticket's target into
    the ticket's worktree in the control process itself: clean, the green goes stale and `StaleGreenRegates.ts` gates
    the branch again (green queues it again, red returns it to its reviewer); a conflict is aborted and the ticket
    leaves the queue (`MergeQueueMarks.recordMergeUpdated`), which clears its accept, and its reviewer takes it back.
  - Before a review. A review job's catch-up, `apps/forge/src/services/hephaestus/TargetCatchUps.ts`, merges the
    target into the branch and gates the merged tree before its reviewer, and hands a conflict or a red gate back to
    the stage that owns it (`MergeIntoTree.ts`, `RedHandoff.ts`).

  In Gaia the ticket's detail panel offers Accept and "Update branch"
  (`apps/gaia/page/board/views/detail-panel/DetailControls.tsx` with `DetailControlsModel.ts`, `TicketMoves.tsx` and
  `TicketOverviewModel.ts`; `DetailPanel.dom.tsx` beside them is their spec). The waiting list offers Accept only
  (`apps/gaia/page/board/shell/WaitingOnUserModel.ts`), and two more files name the accept: the board's group "Waiting
  for User's accept" (`apps/gaia/page/board/views/kanban/KanbanModel.ts`) and the page's attention list
  (`apps/gaia/page/views/attention/AttentionModel.ts`).
- A conflict at the Airlock after the accept [130]. The ticket's last worker is resumed inside the slot for a conflict
  or a red merged tree (`AirlockAgents.ts`), the conflict re-reviewer runs over `airlock.reReview`, the merged tree is
  gated (`MergedTreeGating.ts`) and lands (`AirlockLandings.ts`); the accept is not cleared on this path, so the agent's
  change lands without User seeing it. Only an aborted or parked merge leaves the queue and clears the accept
  (`Airlocks.ts`, `MergedTreeGating.ts`, `MergeQueueMarks.setTicketMergeQueued`).
- The commits recorded today [131]. A builder's and a reviewer's report carry `headCommit`, the builder's also `gates`
  as `{ name, commit }`, and an Airlock agent's report `headCommit`
  (`apps/forge/src/adapters/reports/ReportSchemas.ts`). Most ends are in the log already, as the optional `commit` of
  `job-ended`: the build's and the review's (`apps/forge/src/services/hephaestus/GateSettlement.ts`, `settleBuilt`;
  `CrossingStageSettlement.ts`; `apps/forge/src/services/lifecycle/ReviewOutcome.ts`), an Airlock agent's fix and the
  conflict re-reviewer's review (`AirlockAgents.ts`, `MergedTreeGating.ts`), and the merge job's own
  (`AirlockLandings.ts`, the outcomes `integrated` and `landed`). A landing also logs `merge-landed` with the
  target's new commit (`apps/forge/src/domain/tracker-model/AirlockClaims.ts`, `recordMergeLanded`), a track
  `track-merged-to-main` (both in `apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts`). The start of a
  step is kept too, outside the log: every worktree job writes its `startCommit` to the file `start` of its job folder
  when its session is first launched (`apps/forge/src/services/hephaestus/JobLaunch.ts`, `recordJobStart`), and a
  review reads it back as its `reviewStartCommit`. One commit is kept per ticket: the move to `in-review` writes
  `branch` and `commit` into the ticket file's frontmatter (`settleBuilt` and `CrossingStageSettlement.ts`, through
  `TicketMoves.ts`;
  `apps/forge/src/domain/tracker-model/@types/Ticket.ts`). What is missing: the commit that a person's accept took,
  which nothing records; one record per ticket that gathers the rest, since the log holds the ends per job and the
  starts lie in the job folders; and a commit that stays reachable, since the log names hashes of branches that are
  removed after landing. The frontmatter's `commit` is state of the board in the ticket file, which question D4 moves;
  once [131]'s record exists it is a second copy of the build's end.
- `apps/forge/cli/gates/GatePipelineVerbs.ts`: the `gate` verbs write `pipeline.json` directly.
- **Must change:** the count and the red behaviour per gate step [52]; a switch per gate step [114]; no time limit in
  use [90] (question D2); the typical time and the red count over the last 30 runs [90]; prepare steps once per worktree
  [108] (question D12); the `gate` verbs against a versioned pipeline (a mechanic for the run).

**Talos, launches, confinement.**

- `apps/forge/talos/` is the Talos program; `apps/forge/src/domain/talos/` its contract (`ChildLaunch.ts`,
  `TalosFrames.ts`, `constants/TalosProtocol.ts` with `TALOS_PROTOCOL_VERSION = 2`). A launch is an agent or a line;
  only a line has `timeBoundMilliseconds`.
- `apps/forge/src/services/hephaestus/AgentChildLaunch.ts` (agents), `TalosLines.ts` and `JobLines.ts` (lines),
  `TalosChildren.ts` (`launchAgent` and `launchLine` build the launch);
  `apps/forge/src/lib/agent-launch/AgentAdapter.ts` (the agent port) with
  `apps/forge/src/lib/claude-code/ClaudeCodeAdapter.ts` its one adapter.
- The transport of a secret exists. A launch has `environmentFromTalos` (`apps/forge/src/domain/talos/ChildLaunch.ts`):
  "Child variable to the name of Talos's own variable it copies at spawn; no file holds the value."
  `apps/forge/talos/ChildSupervisor.ts` copies it. The Claude Code adapter uses it for the API key; a line launch sets
  it to `{}` in `launchLine`. That is the shape the specification gives a secret, the name of a variable of the machine
  and never its value, so a script hook's secrets need no change of the protocol.
- Confinement: `apps/forge/src/services/hephaestus/WorkerProfiles.ts`, `SessionConfinement.ts`, `JobSandbox.ts`,
  `LineSandbox.ts`; the network guard `apps/forge/cli/hooks/BashDomainsHook.ts`. The word "hook" in forge today means
  these agent-host hooks, not a pipeline hook.
- Budgets are counts of API calls stated in prompts (`apps/forge/src/shared/constants/DispatchProtocol.ts`: builder 150,
  reviewer 75), not turns.
- **Must change:** a script hook as a line child with its own bound and network, its secrets through
  `environmentFromTalos` of `launchLine`, and the files it reads written to a folder first [115]; an agent hook as an
  agent child on a snapshot, or in the worktree [116]; a bound in turns [55]; a job folder outside the worktree for an
  agent's files [64]. A change of a frame or the launch raises
  `TALOS_PROTOCOL_VERSION` by hand; the first frame never changes
  (`apps/forge/src/domain/talos/FrozenTalosHandshake.json`).

**Commands, the Hatch and the Bouncer.**

- `apps/forge/src/shared/@types/ControlCommand.ts`: every command kind.
  `apps/forge/src/services/control/ControlService.ts` applies one command to the Board in a hold: the one path a CLI
  verb, a relayed request and an API command share.
- `apps/forge/cli/HatchUnderJob.ts` and `apps/forge/src/services/hephaestus/HatchInbox.ts`: a session under a job relays
  a verb through its Hatch folder. `apps/forge/src/services/control/Bouncer.ts`: which kinds each role may relay.
- `apps/forge/cli/CommandTable.ts`, `apps/forge/cli/HelpText.ts`, `apps/forge/cli/ApplyCommandOfVerb.ts`: a new verb is
  an entry, a help block and a folder.
- **Must change:** new kinds (section 6), the hand-over as a relayed verb with no name [65], a Bouncer row for a hook's
  agent. Bouncer rows are keyed by `JobRole`, so a hook's agent is a role of `@types/Job.ts`, and every file that
  branches on the job kind (for `document-agent` about 15 shipping files, among them `Jobs.ts`, `constants/JobStates.ts`,
  `utils/LaunchSlotUtil.ts`, `ChildEvents.ts`, `JobControlDelivery.ts`, `MonitorSnapshotAssembly.ts`, `Customs.ts` and
  `CustomsReportChecks.ts`) learns it; a search for the kind's literal finds them. The folder `apps/forge/cli/hooks/` is
  taken by the agent-host hooks (`BashDomainsHook.ts`), so a verb of a pipeline hook lives in another folder.

**The store, the log and the API.**

- `apps/forge/src/services/store/BoardStore.ts` with its one adapter `LocalFilesBoardStore.ts` and
  `BoardStore.contract.spec.ts`; `apps/forge/src/services/tracker/LocalStoreLayout.ts` and
  `constants/LocalStoreFiles.ts` name every record path. `apps/forge/architecture/StoreBoundary.spec.ts` holds that
  no file outside its exact allowlist `STORE_ADAPTER_FILES` (15 files, among them `LocalFilesBoardStore.ts`,
  `TicketDocumentStore.ts`, `TrackerPipeline.ts` and `TrackerReader.ts`) and its two composition roots
  (`apps/forge/cli/BoardStoreOf.ts`, `apps/forge/cli/hephaestus/HephaestusForeground.ts`) names one; a new storage
  adapter joins that list. This is the pattern for the storage adapter's port and contract spec [73].
- The log: `apps/forge/src/domain/tracker-model/@types/LogRecord.ts`, `constants/LogRecordSchema.ts`, one `log(record)`
  over a typed union; `<data>/log.jsonl` is append-only.
- The API: `apps/forge/src/services/hephaestus/HephaestusServer.ts`; the route table and its readers in
  `apps/forge/cli/hephaestus/routes/` (`HephaestusRoutes.ts`, `BoardStateReader.ts`, `CommandRoute.ts`); the board
  document `apps/forge/src/services/hephaestus/BoardDocumentAssembly.ts` through the mappers in
  `apps/forge/src/adapters/board-document/utils/` (`BoardPipelineMappingUtil.ts`); a ticket's documents
  `TicketDocumentsAssembly.ts`; the contract kinds `apps/forge/src/shared/constants/HephaestusApiContracts.ts`. A new
  endpoint is a route here, a registry entry in the contract, and on Gaia's side a fetch with its recording, a route of
  the page server and a client of the page (4.3).
- The render service, `apps/forge/src/services/render/`: `PipelineFlowGraph.ts` builds the flow the pipeline view
  draws, as values (its nodes, edges, insert slots and gate rows, each with its mark), which the contract carries as
  `PipelineFlowNodeDocument` (`packages/forge-contracts/@types/BoardPipelineDocuments.ts`); `PipelineFactsAssembly.ts`
  derives the pipeline's facts, with the applied revision as a count of applications. The view and edit modes of the
  specification replace this flow, so both files are reshaped or removed with it (1.F, 9.A).

**Skills, prompts, templates.**

- `apps/forge/skills/agent-pipeline/SKILL.md` (pipeline setup) and `apps/forge/skills/agent-po/SKILL.md` (intake).
  `apps/forge/resources/prompts/PipelineAgent*.md` (one per step), `BuildPrompt.md`, `ReviewPrompt.md`,
  `DocumentAgentPrompt.md`. `apps/forge/resources/templates/*Brief.md`, `Constitution.md`.
- **Must change:** the pipeline agent proposes hooks, Delivers and approvals; each agent's first message names its job
  folder and the hand-over; new default instructions. The skill and the step prompts also state four things the
  decisions overturn: the step `design`, the commit of `CONSTITUTION.md`, the SOURCES ticks and the approvals as four
  switches (section 2, "Outdated statements"). New prompt and brief text is written in ASD-STE100
  (`.claude/rules/forge.md`); `.claude/rules/skills.md` changes with it.

**Test support that the new work stands on.**

- `apps/forge/src/testing/DrivePassHarness.ts`, `apps/forge/src/testing/fake-agent/`, the recorded git and process
  answers under `apps/forge/src/testing/recordings/`, the frozen tables
  `apps/forge/cli/hephaestus/FrozenRootTrackerGitCalls.json` (held by
  `apps/forge/cli/hephaestus/HephaestusBuildJob.spec.ts`), `apps/forge/cli/FrozenInstalledSurface.json`,
  `apps/forge/src/adapters/pipeline/FrozenPipelineProblems.json`.

### 4.2 `packages/forge-contracts` and `packages/system-versions`

- `packages/forge-contracts/constants/ForgeSystemVersions.ts`: `FORGE_SYSTEM_VERSIONS`, current 5.0, minimum supported
  5.0.
- `packages/forge-contracts/constants/ForgeCompatibilityRegistry.ts`: one entry per versioned endpoint: `identity` 1,
  `summary` 3, `monitor` 5, `monitor/events` 5, `commands` 3, `presence` 1, `crash-log` 1, `board` 5, `events` 4, the
  job and profile streams 1, `pictures` 1, `pictures/{pictureId}` 1,
  `tickets/{ticketId}/documents` 1. An entry not shipped yet is `authored`.
- `packages/forge-contracts/@types/BoardPipelineDocuments.ts`: the stored pipeline, the open setup record, the flow, the
  gates' runs, and `PipelineDraftEditDocument`. `TicketDocumentsDocument.ts`, `BoardCommand.ts` (with
  `ForgeTicketDocumentCommand`), `ForgeRefusalDocument.ts`, `constants/BoardVocabulary.ts`,
  `constants/ForgeControlCommandKinds.ts`, `constants/HephaestusContractVersions.ts` (`control` 3).
- What waits on User: `BoardAttentionKind` in `@types/BoardReadingDocuments.ts` and `MonitorAttentionKind` in
  `@types/MonitorSnapshotDocument.ts`, both `escalated-question`, `question`, `draft-ticket`, `filing-draft`, `review`
  and `merge-accept`; the second is served under the endpoint `monitor`. The monitor's document carries its own key,
  `HEPHAESTUS_CONTRACT_VERSIONS.monitor`, 6 today, beside the endpoint's path version 5: a new attention kind raises
  both.
- `packages/system-versions/utils/SystemVersionUtil.ts` and `CompatibilityRegistryUtil.ts`: the version model and the
  registry's logic. Unchanged by this feature.
- The rules: types, versions, the registry and value lists only; no mapping or check lives in the package
  (`packages/forge-contracts/README.md`); it names no client and imports nothing outside itself but `system-versions`
  (`packages/forge-contracts/architecture/PackageIsolation.spec.ts`). A change that only adds raises the minor; a
  removed or changed thing a supported client needs raises the major and is served at its next path version beside the
  old one (`packages/forge-contracts/README.md`, "Versions").
- **Must change:** the pipeline documents (definition, versions, draft, refusals at rows, gate statistics, board
  artifacts), a ticket's artifacts and sign-offs, the attention kinds of the new waits, the new command kinds, the new
  endpoints; a major system version
  (`docs/monorepo/context-pipeline.md` section 8, "Versions").

### 4.3 `apps/gaia`

**The server.**

- Reading: `apps/gaia/src/lib/forge-client/ForgeClient.ts` and `HephaestusFetch.ts`, with one recording spec per
  endpoint beside them (`HephaestusFetch.board.recording.spec.ts`, `HephaestusFetch.ticketDocuments.recording.spec.ts`
  and others); ingestion
  `apps/gaia/src/adapters/forge-api/BoardStateIngestion.ts`, `TicketDocumentsIngestion.ts`, with
  `utils/PipelineMapUtil.ts` and `constants/BoardDocumentShapes.ts`, into Gaia's model
  `apps/gaia/src/shared/@types/board/` (`BoardPipeline.ts`, `TicketDocuments.ts`).
- Serving: `apps/gaia/src/adapters/page-api/PipelineDocumentMapUtil.ts`, `BoardDocumentMapUtil.ts`,
  `TicketDocumentsDocumentMapUtil.ts`, `BoardCommandIngestion.ts`;
  `apps/gaia/src/adapters/forge-api/utils/BoardCommandMapUtil.ts`; the routes in
  `apps/gaia/src/features/page-server/routes/` (`BoardStateRoute.ts`, `BoardCommandRoute.ts`, `TicketDocumentsRoute.ts`,
  `BoardStreamRoutes.ts`).
- Versions: `apps/gaia/src/shared/constants/SupportedForgeVersions.ts` (`SUPPORTED_FORGE_VERSION` 5.0),
  `GaiaSystemVersions.ts` (`GAIA_SYSTEM_VERSION` 4.6, `GAIA_ENDPOINT_VERSIONS`), `GaiaCompatibilityRegistry.ts`,
  `ContractVersions.ts`, `PageContractVersions.ts`.
- Recordings: `apps/gaia/src/testing/ScratchForge.ts` runs this repository's forge under a scratch home; the forge
  recordings are under `apps/gaia/src/testing/recordings/` and are listed in `.claude/rules/gaia.md`, "Boundaries".
- **Must change:** every new forge document and command mapped in and out; for each new endpoint a fetch in
  `apps/gaia/src/lib/forge-client/` with its recording spec, a route in `apps/gaia/src/features/page-server/routes/`
  and a client in `apps/gaia/page/board/api/`; the supported forge version raised; each forge recording taken again.

**The page.**

- The page's contract: `apps/gaia/page/@types/board/` (`BoardPipelineDocuments.ts`, `TicketDocumentsDocument.ts`,
  `BoardCommandDocument.ts`). Clients: `apps/gaia/page/board/api/` (`BoardReadClient.ts`, `BoardCommandClient.ts`,
  `TicketDocumentsClient.ts`). Routes: `apps/gaia/page/shared/BoardRouter.ts`,
  `apps/gaia/page/board/shared/routing/DetailRoute.ts`; tabs in `apps/gaia/page/board/shell/BoardTabViews.tsx`.
- The existing Pipeline tab, `apps/gaia/page/board/views/pipeline/`: `PipelineView.tsx` and `PipelineViewModel.ts` pick
  the screen; `flow/` (`PipelineFlowModel.ts`, `PipelinePhaseModel.ts`, `StepCard.tsx`, `TicketWritingChoice.tsx`) draws
  four phases, three on an entity's level, in the "Focus" layout of `PipelinePage.tsx`, `FlowWorkspace.tsx` and
  `PipelinePanel.tsx` at the folder's root, with `PipelinePreferencesContext.ts` and `UseResizablePanelWidth.ts`; `dialogs/` (`AgentStepDialog.tsx`, `GateDialog.tsx`, `ReviewStepDialog.tsx`,
  `MergeStepDialog.tsx`, `InstructionsEditor.tsx`); `gates/`; `editing/` and `apply/` (the change list, the Apply
  dialogs); `setup/` (one file per step, `SourceChoices.tsx`, `ConstitutionEditor.tsx`, `DesignStep.tsx`);
  `agent-panel/`; `agent/`; `live/`; `entities/` and `tracks/` (levels of a forge over entities and of a proto-track).
  Styled by `apps/gaia/page/styles/board/pipeline.css`. Fixtures: `apps/gaia/page/board/testing/PipelineFixture.ts`.
- The editor: `apps/gaia/page/board/markdown-editor/MarkdownEditor.tsx` (one textarea over a styled mirror);
  `apps/gaia/page/board/views/documents/` (`TicketDocumentsView.tsx`, `DocumentPreview.tsx`, `DocumentCodeEditor.tsx`,
  `DocumentSplitView.tsx`, `DocumentChat.tsx`, `ProposalCard.tsx`, `CommentPopover.tsx`, `EffectPane.tsx`): Preview,
  Code and Split, comments, the agent's chat, proposed edits with ask-first and auto-apply. This is "the one editor the
  spec has" of [88].
- Frames: `apps/gaia/page/board/sandboxed-html/SandboxedHtmlFrame.tsx` (no script, the page's origin) and the diagram
  frame `apps/gaia/page/diagram-frame/` (scripts, an opaque origin, its own policy; `apps/gaia/docs/architecture.md`,
  "The diagram frame").
- The setup's frame: `apps/gaia/page/board/shell/SetupStepBar.tsx`, `apps/gaia/page/views/forge/ForgeLayout.tsx`,
  `apps/gaia/page/shell/RailModel.ts`.
- Tickets: `apps/gaia/page/board/views/tickets/` (segments) and
  `apps/gaia/page/board/views/detail-panel/TicketDetail.tsx` (a ticket opens as a detail over a tab,
  `tickets/ticket/<id>`). No full ticket page exists.
- What waits on User: `apps/gaia/page/board/shell/WaitingOnUserModel.ts`, `WaitingOnUserInbox.tsx` and
  `WaitingOnUserPill.tsx` show forge's attention entries; they know the kinds of today only.
- The design system: `apps/gaia/page/lib/design-system/` behind `DesignSystemInterface.ts` (`Dialog`, `Switch`,
  `SegmentedControl`, `ReorderableList`, `Popover`, `Tag`, `ConfirmStrip`, `Callout`, `Stepper`, `Tabs` and more),
  tokens in `styles/tokens.css`; the board's own tokens in `apps/gaia/page/styles/board/tokens.css`.
- The by-eye harness: `apps/gaia/page/testing/ArtboardScreens.tsx` and `apps/gaia/page/Screens.visual.spec.ts` paint
  each screen in light and dark, keyed by the artboard's mark (`PageArtboard`; `PipelineDocumentArtboards.tsx` and
  `TrackArtboards.tsx` hold the board's); `apps/gaia/architecture/StyleContract.spec.ts` holds the tokens and the
  contrast floors: 4.5:1 on every text pair, and 3:1 on the primary button as the one exception today.
- **Must change:** the Pipeline tab is rebuilt to spec: "View mode", "Edit mode", "The side panels", "Dialogs"; the
  editor gains its uses for instructions, the constitution and any ticket artifact, the changes toggle and the
  comparison of defaults; a ticket page with its approval and its artifacts is new; the setup is rebuilt to spec:
  "Setting up a board"; the phase bars and washes become tokens with the dark values of
  `apps/gaia/docs/design/dark-mapping.md`; the inbox of what waits on User shows the new waits. The level rail of
  entities and proto-tracks goes with them [139].

**The dark mapping against the tokens that exist.**

`apps/gaia/docs/design/dark-mapping.md` is written in the artboards' own token and class names. It is no list of new
tokens: most of its names exist in the design-system library (`apps/gaia/page/lib/design-system/styles/tokens.css`)
under the same or another name, with other dark values, and one name means something else there. `components.md`
section 2.4 already maps the design's names to the library's; this mapping joins it.

| The mapping's name | The repository's token | What differs |
| --- | --- | --- |
| `--bg`, `--surface` | `--bg`, `--surface` (library) | Dark: #202020 and #2f2f2f in the mapping, #101318 and #1a1d24 in the library |
| `--lane` | `--lane-bg` (library) | The name; dark #272727 against #15181e |
| `--raised` | No token of that value; `--surface-raised` is an alias of the wash | A dialog's ground, #363636 in dark |
| `--overlay` | `--overlay` (library) is the scrim behind a dialog: rgba(24,24,24,.32) light, rgba(0,0,0,.56) dark | The meaning: the mapping's is a popover's ground, #424242. Its `.scrim` is rgba(0,0,0,.42) |
| `--ink`, `--ink-muted`, `--ink-4`, `--ink-disabled`, `--line`, `--line-strong`, `--wash` | The same names (library) | Dark: from #ededed in the mapping, from #e8ebf1 in the library; dark `--line` .12 against .11, `--line-strong` .22 against .2, `--wash` .06 against .05 |
| `--signal`, `--button`, `--link-tint`, `--accent-edge` | The same names (library) | Dark `--link-tint` and `--accent-edge` are see-through oranges in the mapping, solid in the library |
| `--soft-signal` | None | New, dark only (#fa8c58); held point E2 |
| `--link` | `--link` (library) | Dark #ff7a2e against #ffa46e |
| `--info`, `--info-tint`, `--info-ink`, `--info-edge` | `--tone-info`, `--badge-info-tint`, `--badge-info-ink`, `--badge-info-edge` | Light `--info` #007d8d against #2196a7; the dark values agree |
| `--ok`, `--ok-ink`, `--ok-tint`, `--ok-edge` | `--tone-success`, `--badge-success-ink`, `--badge-success-tint`, `--badge-success-edge` | Dark: #72d699, #38463e and #5ea479 against #53bd7f, #193b26 and #2f7a4c |
| `--err`, `--err-ink`, `--err-tint`, `--err-edge` | `--err-fill`, `--err-ink`, `--err-tint`, `--err-edge` | Light `--err` #bd004f against #c00910, `--err-tint` #fedfe4 against rgba(255,194,183,.5) and `--err-edge` #ef98a8 against #f19a90; light failure text is `--err` #bd004f in the mapping and `--err-ink` #c00910 in the library; every dark value; held points E6 and E9 |
| `--ticket` | `--phase-ticket` (the board's `apps/gaia/page/styles/board/tokens.css`) | The mapping leaves it unused (Ticket is graphite), but the board's `--phase-ticket` draws today's phase dot and ring (`pipeline.css`; dark #feb073 against the mapping's var(--ink-4)): 1.H removes or keeps it |
| The phase washes | None | New |

The classes of the mapping's second table (`.dialog`, `.choice`, `.hookbox`, `.runner`, `.switch`, `.g`) are the
artboards' classes. In the page a part of the library keeps the library's class, and a part of the board has a class
that starts with `board-` (`.claude/rules/gaia.md`, rule 10); each rule of that table is carried to the part that draws
the thing.

So the mapping cannot be built as written without a choice the documents do not make: whether its dark greys, link,
success and failure values replace the library's dark theme for all of Gaia, or are scoped to the pipeline's screens
under names of the board's own. Gaia's own stylesheet may redefine no library token (rule 10), and a change of the
library goes by its `CONSTITUTION.md`. That choice is question D18, and it blocks 1.H.

## 5. The gap

| # | Behaviour (section 3) | Code today (section 4) | State |
| --- | --- | --- | --- |
| 1 | Four phases in a fixed order (3.1) | `GatePhase` holds three; Gaia's `PipelinePhaseModel.ts` draws four | Partly |
| 2 | Routes "Single ticket" and "Spec, then plan" (3.1) | `ticketWriting`: `one-ticket`, `spec-then-plan` | Exists |
| 3 | A switch per optional step and phase (3.1) | `review` present or absent; four approval switches; no gate-step switch | Partly |
| 4 | Seven hook points with ordered hooks (3.1, 3.4) | None | Missing |
| 5 | A ticket's state at a hook point (3.1) | None; one hold records gates and starts the next phase | Missing |
| 6 | Every applied version readable; rollback (3.2) | A count of `pipeline-applied` records only | Missing |
| 7 | One draft of everything (3.2) | `PipelineSetup.draft` with edits and Undo; no instructions or storage in it | Partly |
| 8 | "Update pipeline": next version and one commit (3.2) | Apply in two stages with the `constitution-commit` job | Partly |
| 9 | Step kinds; an agent configured per step (3.3) | `agents` per role: model, effort, instruction list | Partly |
| 10 | Bounds in turns for agents (3.3) | Call budgets in prompts | Missing |
| 11 | Script hooks (3.4) | Line children of Talos, confinement, a time bound | Missing; parts exist |
| 12 | Agent hooks on a snapshot (3.4) | Snapshots for document and pipeline agents | Missing; parts exist |
| 13 | "May change the code" (3.4) | None | Missing |
| 14 | Secrets for script hooks (3.4) | The transport: `ChildLaunch.environmentFromTalos`, used for the API key; a line launch passes none | Partly |
| 15 | Network per hook and gate, by domain (3.4) | A gate's `network`; a ticket's `network`; the bash-domains guard | Partly |
| 16 | Once per version of what a hook reads (3.4) | Content hashes for documents and tickets; commits | Missing; parts exist |
| 17 | Outcomes yes, no, could not run; its screen (3.4, 3.11) | Job outcomes, incidents, decisions | Missing |
| 18 | Approvals with two lists of files (3.5) | Four switches | Missing |
| 19 | A sign-off per file and approval, with version and user id (3.5) | `DocumentApproval` per document version | Partly |
| 20 | Ticket review and merge approval as approvals (3.5) | `ready-for-review` and `ticket-ready`; `merge-accept` | Exists, in another form |
| 21 | Halts for you: accept a red with a reason (3.5) | Nearest: a waiver decision | Missing |
| 22 | The edit session for any markdown artifact (3.5) | Document agents for `spec` and `plan` | Partly |
| 23 | Findings to the agent that made the work (3.5) | `job-message`; a review's findings resume the builder | Partly |
| 24 | Delivers, the job folder, the hand-over (3.6) | A report's `handoff` field; `## Handoff` and `## Review` in the body | Missing |
| 25 | Every version of an artifact kept by content hash (3.6) | `<contentHash>.md` for spec and plan | Partly |
| 26 | Withdrawn files; a damaged record (3.6) | `text-hash-differs` makes a version unreadable | Partly |
| 27 | Context and Reads as lists per step and hook (3.6) | `documents` reading rules for builder and reviewer | Partly |
| 28 | Artifacts to an agent as labelled data (3.6) | `TicketDocumentsSection.md` | Exists for spec and plan |
| 29 | Pins, and reopening only through `ticket reopen` (3.6) [127] | `ticket unready` for a ticket no agent took; `ticket reopen` returns a ticket to committed | Missing for pins; `ticket reopen` stays as it is, and a rewind to a chosen step is left out (section 1) |
| 30 | The storage adapter and its contract spec (3.7) | The pattern only: `BoardStore` and its contract spec | Missing |
| 31 | `.forge/tickets/<ticket number>/` with `meta.json` (3.7) | `<data>/ticket-documents/<ticketId>/record.json` | Missing |
| 32 | `forge/` written by forge alone; a landing refused (3.7) | `CONSTITUTION.md`; Customs checks on definition files | Partly |
| 33 | Defaults in `.forge/agents/`, copies in `forge/agents/` (3.8) | `<data>/briefs/defaults/`; `file` instruction entries | Partly |
| 34 | One instructions document; the constitution as context (3.8) | A list with the constitution in it | Missing |
| 35 | The comparison of a copy with a changed default (3.8) | None | Missing |
| 36 | Gates defined once and placed per phase (3.9) | `gates` and `phases` | Exists |
| 37 | A gate step's count and "halts for you" (3.9) | One constant, 2 | Partly |
| 38 | No time limit on a gate; a benchmark of 120 s (3.9) | A 15 minute bound on every line; gate profiles | Conflicts (D2) |
| 39 | Typical time and red count over 30 runs (3.9) | The gates' runs in the board document; gate profiles | Partly |
| 40 | Prepare steps, once per worktree (3.9) | `prepare`: run when a job's worktree is made and again at the head of a gate run | Partly (D12) |
| 41 | The merge train's switch; no re-review when Review is off (3.9) | `airlock.reReview` | Partly |
| 42 | Returned work to the most recent agent (3.10) | Builder and reviewer resumes; the conflict re-reviewer | Partly |
| 43 | A count per hook, read from the log (3.10) | Counts from the log against constants | Partly |
| 44 | Setup in six steps, resumed where left (3.12) | Seven steps; resume exists | Partly |
| 45 | The pipeline agent proposes hooks (3.12) | The skill proposes gates, roles and the constitution | Partly |
| 46 | The refusals of 3.13 | Pipeline problems and setup problems, frozen | Partly |
| 47 | Audit records for hooks, sign-offs, edits (3.14) | A typed log union | Partly |
| 48 | Gaia: view and edit mode, panels, dialogs | A pipeline view of another shape, drawn from forge's flow graph (`services/render/`) | Partly; rebuilt |
| 49 | Gaia: the editor's uses | The spec and plan editor | Partly |
| 50 | Gaia: a ticket at an approval; a ticket's artifacts | The documents page; the ticket detail | Missing |
| 51 | Gaia: an HTML artifact in a frame that reaches nothing | A frame without scripts on the page's origin; the diagram frame | Partly (D9) |
| 52 | Gaia: the setup screens | Setup steps of another shape | Partly; rebuilt |
| 53 | Gaia: phase colours and the tuned dark theme | Board tokens; no phase tokens; the library's dark values differ from the mapping's | Missing (D18) |
| 54 | What waits on User names an approval, a hook that halts and a hook that could not run (3.5, 3.11) | `AttentionEntries.ts` and the two attention kinds: `review` and `merge-accept` only; Gaia's inbox | Partly |
| 55 | User edits a ticket's artifact from Gaia (3.6) | `ticket-edit` on the CLI only; `ticket-document-save` for the spec and plan | Partly |
| 56 | A frozen ticket: nothing appended, only its own agent writes it [123] (3.6) | Forge writes into the body four ways: `## Handoff` (`BuildReport.ts`, with the empty section in `TicketBody.md`), `## Review <round>` and a waived Acceptance line (`ReviewOutcome.ts`), and an answer under `## Questions` (`AgentQuestions.ts`). Read back by the landing's Acceptance check (`AirlockLandings.ts`, `Landing.ts`, `TicketAcceptanceUtil.ts`), the builder's resume (`LaunchFacts.ts`, `JobResumption.ts`) and two controls by hand (`TicketBodyUtil.ts`) | Conflicts (D27 for the waiver and the answer) |
| 57 | Builder and reviewers with an ordinary Delivers; the review independent by default (3.3) [124], [125] | A report's `handoff` and `reviewText`, required of every builder and reviewer; `BuildPrompt.md` and `WindDownMessage.md` ask for `handoff`, `ReviewPrompt.md` and the reviewers' briefs for `reviewText`; `ReviewPrompt.md` and the reviewers' briefs start from `## Handoff`; `handoffContradicted` in the report, the log's review record, the review statistics and `review-stats`; a refused merge after a conflict re-review shows `reviewText` (`AirlockAgents.ts`); a crossing ticket's stages pass both fields on | Conflicts (2.F ends both fields, `handoff` with `handoffContradicted` and its statistic as [124] decides; a crossing ticket goes with entities [139]) |
| 58 | Approve the code shows the ticket's document by default (3.5) [126] | `merge-accept` on a queued ticket; Gaia shows the ticket | Missing |
| 59 | One name, one step; an artifact past its step changes only by a rewind to it (3.6) [127] | A command's `ticket-edit` is already refused from `committed` on; the `ticket-document-*` kinds edit a spec or plan by the ticket's status (until an agent picks it up), not by the document's step; forge's own writes still change a committed ticket; `ticket reopen`, which returns a ticket to committed, is the only rewind and stays so in this run [127] (D17) | Partly |
| 60 | Approving the code takes the branch's latest commit, the person's own commits included; never refused for the state of the code; no return path from the approval (3.5) [128] | `merge-accept` (`AirlockControls.ts`) accepts only a ticket whose green is current on its HEAD's tree (`AirlockClaims.ts`, `MergeQueueMarks.ts`) and refuses a predicted conflict, which `MoveOffers.ts` does not even offer; a person's commit makes the green stale, `StaleGreenRegates.ts` gates it again and a red calls the agent back | Conflicts (D22, D24) |
| 61 | The notes of a review kept as `code-approval-notes-N.md`, an artifact that forge makes, N the review's number; earlier notes shown at every later review (3.5, 3.6) [128] | `merge-accept` carries only `ticketReference` (`ControlCommand.ts`); the mark `mergeAccepted` holds no count (`StoredProgressFile.ts`) | Missing |
| 62 | A second review by another person, a switch off by default (3.5) [128] | None; forge has one user id, `USER` [68], so it cannot tell a second person from the first | Left out on purpose: not built now, its switch neither (section 1) |
| 63 | Bringing the branch up to date before the approval starts, only when the person asks, by the agent that last had the code, the review gates again (3.5) [129] | `MainMergeRounds.ts` does nearly this in the job state `merging-main`, but unasked, after every passing review with merge approval on; `merge-update` merges in the control process with no agent, regates by `StaleGreenRegates.ts`, a conflict leaves the queue for the reviewer; Gaia's "Update branch" in `DetailControls.tsx` | Conflicts for the unasked merge; partly (D25) |
| 64 | The code asked again when an agent's change at the merge is over the lines that Approve the code sets, a setting of its own beside Re-review's, as the next review (3.5) [130] | `AirlockAgents.ts`, `MergedTreeGating.ts`, `AirlockLandings.ts` resolve and land inside the slot with the accept kept; no such setting | Missing (D23) |
| 65 | The commit at each step of a ticket, kept in the ticket's meta file (3.14) [131] | The ends in the log as `job-ended.commit`: the build, the review, an Airlock agent's fix, the conflict re-review and the merge job (`GateSettlement.ts`, `ReviewOutcome.ts`, `AirlockAgents.ts`, `MergedTreeGating.ts`, `AirlockLandings.ts`), with `merge-landed.commit`; each job's `startCommit` in its job folder (`JobLaunch.ts`); the ticket's frontmatter `commit`. None for a person's accept; nothing gathered per ticket | Partly |
| 66 | The meta file as an artifact a hook or compounding may ask for (3.14) [131] | No meta file; the sign-off record does not exist [75] | Missing (D26) |
| 67 | Every recorded commit stays reachable after its branch is merged or removed (3.14) [131] | Nothing; branches are removed after landing | Missing |

## 6. Stored formats, contracts and versions

### The rules that bind every format

- **Before 1.0, a stored file of an older format is refused and set up again, never migrated** (`CLAUDE.md`, "Stored
  formats before 1.0"; [46]). This is the repository's deviation from `~/coding-conventions-new.md` section 6, which
  says "Old formats migrate on ingestion"; from 1.0 on, ingestion migrates. Forge refuses an older tracker with
  `OLDER_FORMAT_ADVICE` and an older `pipeline.json` with its own wording (`.claude/rules/forge.md`, "Stored files" and
  "Deviations"). The deviations that read an older value are listed there; add none without a reason of the same
  weight.
- **Every data model carries a version** (`.claude/rules/gaia.md`, rule 3). A stored file has a format version; a
  contract document its integer key.
- **A stored format is read by an ingestion class and written by a separate writer** (`~/coding-conventions-new.md`
  section 6). A malformed file is a verdict and a report, never a throw (`.claude/rules/forge.md`).
- **A served document is built by a typed mapper that names each field** (`.claude/rules/forge.md`, "Values and
  wording").
- **One system version for forge's API**, major.minor by interoperability. Endpoints are versioned by path,
  `/api/v<n>/<endpoint>`, side by side, each with a registry entry; `GET /api/versions` is never versioned and never
  removed (`packages/forge-contracts/README.md`).
- **Gaia supports exactly one forge version** and keeps no compatibility for another. It derives the endpoint versions
  it calls from forge's registry, and every forge fixture is a recording from a real forge (`.claude/rules/gaia.md`,
  rule 3 and "Boundaries").
- **Forge names no client.** Nothing in `apps/forge` or `packages/forge-contracts` names Gaia
  (`apps/forge/architecture/ClientNames.spec.ts`).
- **An installed file that moves, or a command an installed file names that changes, bumps `INSTALL_VERSION` by hand**
  in the same commit, with `cd apps/forge && bun run record src/services/hephaestus/InstallChangeWatch.ts`
  (`.claude/rules/forge.md`, "Generated and installed files"; the paths of that rule file are from `apps/forge/`).
- **A recording is taken in its app's folder; the root has no `record` script.** Forge: `cd apps/forge && bun run record
  <boundary>`, with the boundary's path from `apps/forge/`. Gaia's forge recordings: `cd apps/gaia &&
  GAIA_RECORDING_FORGE_PROGRAM=<this repository's apps/forge/agent-progress.ts> bun run record <name>`, which runs that
  forge through `apps/gaia/src/testing/ScratchForge.ts` under a scratch home (`.claude/rules/gaia.md`, "Boundaries").
- **A new endpoint is four things:** a route in `apps/forge/cli/hephaestus/routes/` with its registry entry; a fetch in
  `apps/gaia/src/lib/forge-client/HephaestusFetch.ts` with a recording spec of its own beside it; a route in
  `apps/gaia/src/features/page-server/routes/`; and a client in `apps/gaia/page/board/api/`.

### What the feature adds or changes

| Format or contract | Today | With this feature | Decisions |
| --- | --- | --- | --- |
| The pipeline record | `<data>/pipeline.json`, format 5, one version | A new format: the rows, hooks, lists, counts, bounds, the thresholds in lines (Re-review's, Airlock merge's after a conflict, and Approve the code's for asking again after the merge, a setting of that approval), the storage id; every applied version kept and readable | [58], [90], [91], [110], [130] |
| The draft | `<data>/pipeline-setup.json`, format 4 | One draft for edit mode and for setup: the pipeline, the board artifacts' edits, the storage choice; six setup steps; no sources | [82], [89], [92], [118] |
| `<data>/constitution-sources.json` | Format 1 | Removed | [89] |
| A ticket's artifacts | `<data>/ticket-documents/<ticketId>/record.json`, format 1, and `<hash>.md` | `.forge/tickets/<ticket number>/`: the files, their earlier versions, `meta.json` | [74], [75] |
| `meta.json` | None | Per sign-off: file or the code, version (for the code the commit taken), user id, sign-off hook, time. Per run of a step that can change the code, the commit at its start and its end (B19): the builder, "Builder fixes the merge", the reviewers, each round of returned work, a hook with "May change the code", the agent that brings the branch up to date, each approval of the code, an agent's change at the merge, and what was merged; the fields of an entry are 5.H's design (3.14). A format version. That the ticket's meta file is this file is the run's own (B17). It lies next to the ticket's artifacts, never in the board's store, and is an artifact a hook or compounding may ask for; forge alone delivers it and adds to it as the steps pass; a hook may be given it, never by default; only its latest state is kept, no earlier one [133] | [68], [75], [131] |
| Recorded commits kept reachable | None | A mechanic of the run's own, to be designed: a ref per recorded commit, so a hash in `meta.json` still names a commit after the branch is merged or removed (B20) | [131] |
| The board's sign-off record | None | A record beside the files in `forge/`; its name and shape are not designed | [75], D8 |
| A copy's origin | None | Which default a copy was made from; the file itself holds the instructions only | [83], [85] |
| The storage adapter | None | An interface with an id and a name; a contract spec; the adapter on files; how a machine lists what is installed | [72], [73], [78] |
| Board artifacts | `CONSTITUTION.md` at the project's root | `forge/constitution.md`, `forge/agents/<name>.md`, committed by forge alone | [75], [76], [85] |
| Installed defaults | `<data>/briefs/defaults/<role>.md` | `.forge/agents/<name>.md`; a higher `INSTALL_VERSION` | [85] |
| `code-approval-notes-N.md` | None | A ticket's artifact that forge writes at the approval of the code from the notes User gave, as written, N the number of that review; stored with the ticket's other artifacts through the same port; one per review, written or empty, with one version, since nothing changes it after its approval; matched by no "Delivers"; listed by every later review of the code | [63], [127], [128] |
| The sign-off of the code | `mergeAccepted: true` on the task row | An entry of the sign-off record in `meta.json`, one per review: the code, the commit taken as its version, the user id, the time. The review's number is the count of these entries. Whether the code must be asked again needs no mark of its own: [131]'s entry for an agent's change at the merge, later than the newest of these sign-offs, with the size of that change against Approve the code's threshold, says so. The board's store keeps only the ticket's place in the merge order | [24], [68], [78], [128], [130] |
| The ticket file | `<data>/tickets/<id>-<slug>.md` with frontmatter and body | Open: the body becomes a delivered artifact; the number, status and place stay in the board store | [78], D4 |
| `<data>/log.jsonl` | A typed union | New kinds: a hook run and its outcome, a sign-off, an accept on a red, an edit, a hand-over, a withdrawal, a move by hand, an update and a rollback of the pipeline, a bring-up-to-date and a code asked again. A claim of the review record loses `handoffContradicted` | 3.14, [125], [129], [130] |
| The Hatch | Relayed verbs per role | One more: the hand-over, with no name | [65] |
| Talos's launch | Protocol 2 | Raised by hand if a launch or a frame changes (a turn bound, a folder to write); a secret changes neither | [55], [64] |
| Command kinds | `ControlCommand.ts`, the contract's kinds | Sign off a file, sign off all, accept a red with a reason, edit an artifact, hand over, send findings (never from the approval of the code), run a hook again, move past a hook; no kind that rewinds, since `ticket reopen` stays the only rewind [127]; edit, update, discard and roll back the pipeline; set the storage | section 8 of `context-pipeline.md` |
| Approving the code | `merge-accept` and `merge-update` with `ticketReference` only | "Approve the code" with optional notes, taking the latest commit of the ticket's branch as the repository has it, and refused neither for a stale green nor for a predicted conflict; "Bring up to date first" and "Review it as it is" before the approval starts, the first run by an agent; no kind that sends anything back from this approval | [128], [129] |
| Editing a ticket's artifact from a client | `ticket-edit` exists on the CLI only; the contract has `ticket-document-save` for the spec and plan | A kind of the contract that edits any artifact of a ticket, which Gaia's editor sends | [77], [88], D4 |
| What waits on User | `BoardAttentionKind` and `MonitorAttentionKind`: six kinds, ending in `review` and `merge-accept` | Kinds for a ticket at an approval, a hook that halts for you and a hook that could not run; a changed value list is a new version of `board` and of `monitor` | [29], [32], [51] |
| Talos's secrets | `ChildLaunch.environmentFromTalos`, empty for a line | Filled for a script hook's line with the variables the hook names; no change of the protocol | [21] |
| The board document | `GET /api/v5/board` | Its pipeline part changes shape: a next path version | spec |
| A ticket's documents | `GET /api/v1/tickets/{ticketId}/documents` | A ticket's artifacts: the list with not delivered yet and withdrawn, the sign-offs, a file at a version, a file as bytes | [69], [70], [74] |
| New reads Gaia needs | None | The pipeline's versions and one version; the draft; the board artifacts with path, version and users; a default and the comparison with the copy's origin; gate statistics over 30 runs and the benchmark; the storages installed on the machine | [85], [90], [99], [110], [118] |
| The system version | Forge 5.0; Gaia 4.6 supports forge 5.0 | A major change for forge; Gaia raises `SUPPORTED_FORGE_VERSION`, its own versions and page contract versions, and records every forge answer again | `context-pipeline.md` section 8 |

Mechanics such as file names inside a folder, the place of the versions and the shape of a record are the run's to
decide (`docs/monorepo/hephaestus-talos.md` decision 34: the owner answers how the system behaves; the run decides the
migration). What a person can notice is the owner's: ask.

## 7. A build plan for an orchestrating session

`docs/monorepo/context-pipeline.md` section 9 gives nine stages. This plan keeps its order and corrects it for decisions
62 to 131 and for what the code already has: the rework has landed (old stage 0); a pipeline record with versions, a
draft and a rollback comes first [58], [92], [110]; storage joins the artifacts [72] to [78]; the plan is no stage of
its own, since the route exists [48]; forge's own steps, instructions and gates get a stage [85], [87], [90], [91];
entities are out [101].

Rules of the plan:

- Each stage ends with `bun run verify` green at the root, and each brings its own part of Gaia
  (`docs/monorepo/context-pipeline.md` section 9).
- "A forge that works end to end on a scratch board" is shown by a spec, not by hand. Each stage has one default spec,
  named under the stage as "End to end", that drives the stage's behaviour on a scratch tracker through
  `apps/forge/src/testing/DrivePassHarness.ts`, on recorded Talos stages and recorded git, as
  `apps/forge/cli/hephaestus/HephaestusDrivePass.spec.ts` and `HephaestusBuildJob.spec.ts` do. It is part of `bun run
  verify`. Its real-system twin, a `*.integration.spec.ts` that starts a scratch Talos and the fake agent
  (`apps/forge/src/testing/FakeAgentAdapter.ts`; the folder `fake-agent/` holds only its session and the wire
  recorder), is left out of verify. At a stage's end the session asks User whether to run `cd apps/forge && bun run
  verify:integration`, and runs it only on a yes (`.claude/rules/forge.md`, "Verify"). One package of the stage, named
  in the stage's "End to end" line, owns the spec, its twin and in that stage `DrivePassHarness.ts`. It writes them
  after the packages that the spec drives are merged, and the passing spec is part of its "Done when".
- Nothing that exists has to be kept [46]: stored formats change outright and boards are set up anew. So a stage is an
  inner milestone of one branch, and nothing is released between stages.
- The record's format is designed whole in stage 1. A later stage adds the parts that forge can run from that stage on;
  a dialog offers no setting that nothing runs yet. So a type and its refusals are built in the stage that runs them:
  hooks in 4.A, Delivers in 2.D, the approvals' lists in 5.A, bounds and counts in 6.B and 6.C.
- The decisions of 1 December are built as the system's means and the proposed pipeline's defaults. No code path
  special-cases a reviewer, a hand-over or a review account: the reviewers' Context, Approve the code's lists and the
  Delivers of the builder and the reviewers live in the pipeline that setup proposes (8.B) and in forge's default
  instructions (6.A). The rules of the system, the frozen ticket [123], one name one step and the rewind [127], and
  the approval of the code [128] to [130] and the commits of a ticket [131], are code. So are the two artifacts that
  forge makes itself, the notes of a review and the meta file (3.6).
- A package marked **design** produces a short tracked design note first, reviewed adversarially, before any code. A
  package marked **build** follows a settled design. A package marked **mechanical** needs no design.
- A package that depends on an open question of section 9 names it; the question is answered before the package starts,
  the design of a design package included.
- Every package has an "Owns" and a "Done when". A package changes only what it owns; what it needs in another
  package's file, it hands to that package as lines, and the owner's text names what it takes. A file that no package
  of the stage names has no owner yet: the session gives it one when it cuts the stage and writes that in the run's
  folder (0.D), before a package changes it.
- Verification of every package: the workspace's own scripts, `bun run verify:forge` or `bun run verify:gaia` at the
  root while working, `bun run verify` at the stage's end. No ad-hoc compiler flags.

### Where worktree isolation is needed

Packages of one stage run in parallel only when each has its own worktree under `.claude/worktrees/<stage>-<package>`
and its own file set. A worktree is cut from a commit that holds the files of section 0, each package commits on its
own branch, and an integrating step merges the branches in the order given and runs the root's verify. All of that
needs the owner's standing yes of section 0; without it the packages of a stage run one after the other in one tree.

These files are touched by many packages. One package per stage owns each, and the others hand it their lines:

| Hot file | Why |
| --- | --- |
| `apps/forge/src/domain/tracker-model/@types/Pipeline.ts`, `Playbook.ts`, `Board.ts` | The record, the policy and the aggregate of every stage |
| `apps/forge/src/adapters/pipeline/PipelineFile.ts`, `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` | Every refusal of a stored pipeline is checked, worded and frozen here |
| `apps/forge/src/domain/tracker-model/@types/PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `utils/PipelineDraftEditUtil.ts`, `apps/forge/src/adapters/pipeline-setup/SetupPayloadSchemas.ts` | Every kind of edit of the draft, and the closed shape of each edit that a verb or the contract relays |
| `apps/forge/src/shared/@types/ControlCommand.ts`, `apps/forge/cli/CommandTable.ts`, `apps/forge/cli/HelpText.ts` | Every new command and verb |
| `apps/forge/src/domain/tracker-model/@types/LogRecord.ts`, `constants/LogRecordSchema.ts` | Every new log record |
| `apps/forge/cli/constants/InstallVersion.ts`, the frozen tables of what is installed (`apps/forge/cli/FrozenInstalledSurface.json`, `apps/forge/cli/adoption/FrozenClaudeInstall.json`), the install recording | One number for every installed file that a stage makes wrong |
| `packages/forge-contracts/@types/BoardPipelineDocuments.ts`, `@types/BoardCommand.ts`, `@types/BoardReadingDocuments.ts`, `@types/MonitorSnapshotDocument.ts`, `@types/TicketDocumentsDocument.ts`, `constants/ForgeCompatibilityRegistry.ts` with its spec, `constants/ForgeSystemVersions.ts`, `constants/ForgeControlCommandKinds.ts` with its spec, `constants/HephaestusContractVersions.ts` with its spec, the package's `README.md`, `apps/forge/cli/hephaestus/routes/HephaestusRoutes.ts` | Every contract change, the version and every route |
| `apps/forge/docs/cli.md`, `.claude/rules/forge.md`, `.claude/rules/gaia.md` | One reference per fact; rules change with the code |
| `apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`, `apps/gaia/src/adapters/page-api/BoardDocumentMapUtil.ts`, `apps/gaia/src/lib/forge-client/HephaestusFetch.ts` | Every document fetched and mapped in and out |
| `apps/gaia/page/styles/board/pipeline.css`, `apps/gaia/page/testing/ArtboardScreens.tsx`, `apps/gaia/page/board/testing/PipelineFixture.ts` | Every screen's style, painted screen and fixture |
| The frozen tables and the recordings | Taken again by one package, last in the stage |

The owner of each, stage by stage. Stage 7 has no package in this run [127], and stage 9 runs its packages one after the
other.

| Hot file | 1 | 2 | 3 | 4 | 5 | 6 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `Pipeline.ts`, with `PipelineFile.ts`, `PipelineProblemWording.ts` and the frozen problems | 1.B | 2.D | none | 4.A | 5.A | 6.B | none |
| `Playbook.ts` | 1.E | 2.E | 3.B | 4.D | 5.B | 6.C | none |
| `Board.ts` | 1.D | 2.D | 3.B | 4.D | 5.B | 6.C | 8.A |
| `PipelineSetup.ts`, `PipelineSetupDraftEdits.ts`, `PipelineDraftEditUtil.ts`, `SetupPayloadSchemas.ts` | 1.D | 2.D | none | 4.A | 5.A | 6.D | 8.A |
| `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md` | 1.D | 2.E | none | 4.D | 5.B | 6.D | 8.A |
| `LogRecord.ts`, `LogRecordSchema.ts` | 1.D | 2.D | 3.B | 4.D | 5.B | 6.D | 8.C |
| `InstallVersion.ts`, the two frozen tables of what is installed, the install recording | 1.D | 2.C | none | 4.D | 5.B | 6.A | 8.B |
| The contract's files and `HephaestusRoutes.ts` | 1.F | 2.G | none | 4.F | 5.E | 6.E | 8.D |
| `BoardDocumentShapes.ts`, `BoardDocumentMapUtil.ts`, `HephaestusFetch.ts`, `.claude/rules/gaia.md`, Gaia's recordings | 1.G | 2.G | none | 4.F | 5.E | 6.E | 8.D |
| `pipeline.css` | 1.H, then 1.I, then 1.J | 2.H | none | 4.G | 5.F | 6.F, Steps | 8.E, the frame |
| `ArtboardScreens.tsx`, `PipelineFixture.ts` | 1.I, then 1.J | 2.H | none | 4.G | 5.F | 6.F, Steps | 8.E, the frame |

In the packages below, "the draft's edit files", "the command files" and "the log's types" are the files of those
rows, and a row binds also where a package's "Owns" does not repeat it. Only the owner of `InstallVersion.ts` raises the
number in its stage: a package that changes a command or a path an installed file names hands it that line (section 6).

A recording is never taken in two worktrees at once: a scratch forge uses a link under `/tmp/gaia-scratch-forges`
(`.claude/rules/gaia.md`, "Deviations"). Forge's frozen tables are retaken by the package that owns them, with the
reason; Gaia's forge recordings by the stage's contract package for Gaia, last in the stage.

### Stage 0. Base, baseline and the owner's answers

A person notices nothing.

**0.A Baseline and drift** (mechanical)

- Goal: prove the base and this handoff.
- Owns: no code. It corrects this handoff where the drift shows it wrong, and the row of
  `apps/gaia/docs/design/README.md` that section 0 names.
- Done when: `bun install --frozen-lockfile` and `bun run verify` are green at the starting commit; each path of section
  4 exists; each statement of section 4 that the code no longer supports is listed.
- Verify: the two commands at the root.

**0.B The owner's answers** (no code)

- Goal: settle section 9 before a design rests on it.
- Owns: `docs/monorepo/context-pipeline.md` section 2, where each answer is added as a new decision in the owner's
  meaning, with what it changes.
- Done when: the questions that block stage 1 and the design of stage 2 are answered (D2, D4, D8, D10, D13,
  D14, D16, D17, D18, D19, D26, D27); every other question is answered or tied to the stage that needs it. D28 is
  answered before 2.F starts, and D21 to D25 before 5.G's design.

**0.C The frozen table of [47]** (mechanical, small design)

- Goal: hold today's behaviour of a board with the plan off and no hook, which is all that [47] freezes.
- Owns: a frozen table beside `apps/forge/cli/hephaestus/FrozenRootTrackerGitCalls.json` and the spec that holds it: the
  git calls, a ticket's status at each point, and the log's record kinds, for the route "one ticket" with and without
  review and with and without merge approval.
- Not frozen: the route "spec, then plan". Stages 2 and 5 change it by design (a hook point after the plan, a sign-off
  per file in place of a document's approval, the spec and the plan as artifacts), so a table that fails on a changed
  status or record there would block them. Its behaviour is held by the specs of those stages.
- Decisions: [47].
- Done when: the spec fails on any changed or lost git call, status or record, and passes on an added record.
- Tests: the frozen spec; the table says how to retake it and is taken from this base, never from a later run.

**0.D The run's notes** (mechanical)

- Goal: one tracked place for design notes and status, as `docs/monorepo/hephaestus-talos-implementation/` was.
- Owns: the new folder `docs/monorepo/context-pipeline-implementation/`, made in the first workflow (section 10).
- Done when: the folder holds a `README.md` with one status line per package of this section, and each design note of a
  design package has a file there.

**0.E Take today's entities out** (build; effort high; before stage 1)

- Goal: [139]. Forge and Gaia without entities: no `Pipeline.entities` and no proto-track's own gate set
  (`Pipeline.tracks`), no ticket that crosses apps and packages in stages, no entity on a ticket, no Entities step of
  setup, no level rail in Gaia; a stored pipeline with entities refused as an older format. Tracks, a tracker in a
  folder and a gate that runs in a folder stay.
- Owns: every shipping file, spec and fixture that the search for entities and crossing stages finds in `apps/forge`,
  `apps/gaia` and `packages/forge-contracts` (`entities`, `entity`, `crossing`, `stage-statement`, `pipelineOfEntity`,
  `Pipeline.tracks`; 0.E makes the list by search and writes it in the run's folder before it changes a file), the
  frozen tables and recordings that change with them, and in this stage the hot files of section 7. A contract change
  raises forge's major system version, which 1.F's raise may absorb when both land before a release.
- Decisions: [46], [101], [139].
- Done when: the search finds no reader of an entity, a crossing stage or a proto-track's gate set; a stored pipeline
  with entities is refused with the older-pipeline wording; the frozen table of 0.C holds, since a root tracker without
  entities asks git what it asked before; `bun run verify` is green.

### Stage 1. The pipeline record, its versions and its draft

A person notices: the pipeline has versions, an edit is a draft, an earlier version can be read and rolled back to.

End to end: a default spec in which a board's pipeline is edited as a draft and updated to version 2, a ticket runs
from committed to delivered on it, and a rollback makes version 3 with version 1's content. 1.E owns it.

**1.A The record** (design; effort high; needs D2, D4, D10, D14, D16)

- Goal: the whole record of sections 3.1 to 3.9 as one format: phases, rows, hook points, hooks, approvals' lists,
  Delivers, Context, Reads, gates and their placement, prepare steps, counts, bounds, the storage id; the default
  pipeline of [42]; where versions and the draft are stored; what a version holds, which [132] settles.
- Owns: the design note, and no code. The note also holds three lists the build needs: every file that reads the type
  `Pipeline` (the grep of 4.1, 110 files today), each with the stage 1 package that owns it; every refusal of 3.13 with
  the fields it reads and the stage that builds it; and the kinds of edit of the draft.
- Done when: every row and field of spec: "Edit mode" and "Dialogs" maps to a field; every refusal of 3.13 names the
  fields it reads; a review finds no decision of [48] to [131] without a place; no file of the reader list is without
  an owner.

**1.B Model and validation** (build)

- Goal: the types, defaults and refusals of the record that stage 1 runs: the phases, the rows and their switches, the
  two routes, the gates and their placement, the prepare steps, and an agent per step as today. The types of hooks,
  Delivers, the approvals' lists, bounds and counts follow 1.A's note in the stages that run them.
- Owns: `apps/forge/src/domain/tracker-model/@types/Pipeline.ts` (its one owner in this stage),
  `@types/PipelineProblem.ts`, `constants/PipelineDefaults.ts`, `utils/PipelineUtil.ts` and new utils beside them; and
  in `apps/forge/src/adapters/pipeline/` the validation of a stored pipeline: `PipelineFile.ts`,
  `PipelineProblemWording.ts`, `FrozenPipelineProblems.json` with `PipelineProblems.frozen.spec.ts`; and
  `@types/StoredRecordProblem.ts` with `apps/forge/src/adapters/pipeline/StoredRecordProblemWording.ts`, which the setup
  record, the gate profiles and Talos's parsing share, so a change for [103] keeps their meaning for those.
- Decisions: [38], [42], [43], [48], [50], [90], [91], [93], [96] for an empty name or command, [97], [103], [108],
  [121]. Not in this package: the refusals of [23] and [57] (4.A), of [66] (2.D), of [67] and [102] (5.A), and of
  bounds, counts and the network [52], [96], [106], [107] (4.A, 6.B, 6.C).
- Done when: a spec states each refusal this package builds as a claim, and each default; names repeat as [103] says,
  with a gate identified as 1.A's note settles; the phase hash still makes a green stale only for what changes a gate
  run.
- Tests: one case per refusal and per allowed twin; the frozen problems table retaken with its reason.

**1.C Store: versions and the draft** (build)

- Goal: every applied version kept and readable; one draft; the older format refused.
- Owns: in `apps/forge/src/adapters/pipeline/` the files 1.B does not own (`PipelineSetupFile.ts` and the new records of
  the versions and the draft, each with its ingestion and writer); in `apps/forge/src/services/tracker/` the files
  `LocalStoreLayout.ts`, `constants/LocalStoreFiles.ts`, and `TrackerPipeline.ts` and `TrackerReader.ts`, which write
  and read the pipeline file; `apps/forge/src/services/store/`; `apps/forge/cli/OlderPipelineRefusal.spec.ts`.
- Decisions: [46], [58], [92], [110].
- Done when: `apps/forge/src/services/store/BoardStore.contract.spec.ts` covers reading a version, the draft's survival
  of a restart, and a refused older file; `apps/forge/architecture/StoreBoundary.spec.ts` still holds.
- Tests: ingestion and writer specs per record; `apps/forge/cli/OlderPipelineRefusal.spec.ts` extended.

**1.D The draft's moves, the commands and the CLI** (build)

- Goal: edit the draft, update, discard, roll back; one change counted as [109] says; the `gate` verbs and the
  `pipeline` verbs on the versioned record. Today's update record (4.1) is the base: its draft, edits and Apply become
  the one draft and "Update pipeline". In this stage an update stores the next version of the record; the one commit of
  the board artifacts joins it in 2.C and 6.D.
- Owns: the draft's domain files `apps/forge/src/domain/tracker-model/@types/PipelineSetup.ts`,
  `PipelineSetupRecord.ts`, `PipelineSetupDraftEdits.ts`, `PipelineSetupApplies.ts`, `utils/PipelineDraftEditUtil.ts`
  and `utils/PipelineChangeUtil.ts`; `apps/forge/src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, the closed shape
  of each edit that the `pipeline` verbs and the contract's command reader relay; `Board.ts`; `@types/LogRecord.ts` and
  `constants/LogRecordSchema.ts`; `apps/forge/src/shared/@types/ControlCommand.ts`,
  `apps/forge/src/services/control/`, `apps/forge/cli/pipeline/`, `apps/forge/cli/gates/`,
  `apps/forge/cli/CommandTable.ts`, `apps/forge/cli/HelpText.ts`, `apps/forge/docs/cli.md`, `.claude/rules/forge.md`;
  in this stage `apps/forge/cli/constants/InstallVersion.ts` with its row of the owner table. It takes 1.E's lines for
  `Board.ts` and `Bouncer.ts`.
- Decisions: [43], [58], [92], [109], [110]; needs D16.
- Done when: an update makes version N+1 and logs it; a rollback applies an earlier version as the next and discards the
  draft; a discard drops the draft and counts its changes as [109] says; a ticket in flight keeps what [43] says; each
  kind of edit has its closed shape; `INSTALL_VERSION` is raised if a verb that an installed file names changed.
- Tests: control specs per command; `apps/forge/cli/CommandTable.spec.ts` and `apps/forge/cli/HelpText.spec.ts`.

**1.E The readers of the pipeline** (build; the stage's spine)

- Goal: everything that reads `Pipeline` reads the new record, with behaviour unchanged.
- Owns: `apps/forge/src/domain/tracker-model/Playbook.ts`, and every file of 1.A's reader list that 1.B, 1.C, 1.D and
  1.F do not own. Among them: `apps/forge/src/services/hephaestus/LaunchSettings.ts`, `InstructionFiles.ts`,
  `JobPipelines.ts`, `Airlocks.ts`, `MergedTreeGating.ts`, `MainMergeRounds.ts`, `AgentChildLaunch.ts`,
  `WorkerProfiles.ts`, `JobSandbox.ts`, `apps/forge/src/services/lifecycle/GateRun.ts`, `GateLineRun.ts`,
  `ReviewOutcome.ts`, `apps/forge/src/domain/tracker-model/PipelineSetupChecks.ts`, `MergeQueueMarks.ts`,
  `TicketForecasts.ts`, `apps/forge/src/adapters/gate-manifest/`. For `Board.ts` and `Bouncer.ts` it hands its lines
  to 1.D. It also owns the stage's "End to end" spec, a new file beside
  `apps/forge/cli/hephaestus/HephaestusDrivePass.spec.ts`, with its twin and `DrivePassHarness.ts`.
- Decisions: [47].
- Done when: the frozen table of 0.C holds; the grep of 4.1 finds no reader of a field the new record no longer has;
  the stage's "End to end" spec passes on the merged work of 1.B, 1.C and 1.D.

**1.F Contract and forge's mappers** (build)

- Goal: the pipeline's definition, its versions, its draft and its row refusals as documents; the new command kinds; a
  major system version.
- Adds: the pipeline's definition in the board document, served at the board's next path version; an endpoint for the
  list of versions and one for a version; an endpoint for the draft, with its count of changes; the command kinds that
  edit the draft (as 1.A's note cuts them), update, discard and roll back.
- Owns: `packages/forge-contracts/`; `apps/forge/src/adapters/board-document/`,
  `apps/forge/src/adapters/board-commands/`; forge's routes `apps/forge/cli/hephaestus/routes/`
  (`HephaestusRoutes.ts`, `BoardStateReader.ts`, `CommandRoute.ts`);
  `apps/forge/src/services/hephaestus/BoardDocumentAssembly.ts`; the render service
  `apps/forge/src/services/render/PipelineFlowGraph.ts` and `PipelineFactsAssembly.ts`, whose flow and applied revision
  the new documents replace, with the revision's type `apps/forge/src/domain/tracker-model/@types/PipelineFacts.ts`;
  `apps/forge/src/shared/constants/HephaestusApiContracts.ts`; `apps/forge/docs/reference/hephaestus-api.md`.
- Done when: each new endpoint has a route and a registry entry at its version;
  `packages/forge-contracts/constants/ForgeCompatibilityRegistry.spec.ts` and the parity specs pass; the applied
  version is read from the stored versions, not counted from the log; no file names a client.

**1.G Gaia's server** (build; after 1.F)

- Goal: the new documents mapped into Gaia's model and out to the page; the commands relayed.
- Owns: `apps/gaia/src/lib/forge-client/` (a fetch and a recording spec per new endpoint),
  `apps/gaia/src/adapters/forge-api/`, `apps/gaia/src/shared/@types/board/`, `apps/gaia/src/adapters/page-api/`,
  `apps/gaia/src/features/page-server/routes/`, `apps/gaia/page/@types/board/`, `apps/gaia/page/board/api/`,
  `apps/gaia/src/shared/constants/`, `apps/gaia/src/testing/recordings/`, `apps/gaia/docs/contracts.md`,
  `apps/gaia/docs/forge-requirements.md`, `.claude/rules/gaia.md`. It takes 1.H's line for rule 10 of that rule file.
- Done when: `SUPPORTED_FORGE_VERSION` is forge's current version; every forge recording at the newest install version
  (the five `hephaestus-fetch-*` today) is taken again from a scratch forge, with the command of section 6; the list in
  `.claude/rules/gaia.md`, "Boundaries", names each, which `apps/gaia/architecture/ForgeRecordingsListed.spec.ts` holds;
  the four forge recordings of older install versions (`forge-program`, `forge-program-done`, `forge-program-refused`,
  `forge-registry`, under `apps/gaia/src/adapters/forge-program/` and `forge-registry/`) are taken again only where
  their boundary changes; the supported-forge check gives no warning.

**1.H The shared parts and the tokens** (design, then build; needs D18, D19)

- Goal: the parts of spec: "Shared parts" and the colours of `apps/gaia/docs/design/dark-mapping.md` as tokens: a row of
  the pipeline, Details, the dialog frame, the list control, Delivers, the network control, "When it says no", the side
  panel, the phase bar and wash. The design note maps each name of the dark mapping to a token of the repository (the
  table of 4.3) and each of its class rules to the part that draws the thing.
- Owns: `apps/gaia/page/styles/board/tokens.css`, `apps/gaia/page/styles/board/pipeline.css` until 1.I takes it, new
  part files under `apps/gaia/page/board/views/pipeline/`, `apps/gaia/docs/design/components.md` (the mapping of names,
  the phase tokens and the pairs), `apps/gaia/architecture/StyleContract.spec.ts`, and
  `apps/gaia/page/lib/design-system/` for a part the library's `CONSTITUTION.md` admits. It owns the library's
  `styles/tokens.css` only if D18 is answered with a change of the library's dark theme. For rule 10 of
  `.claude/rules/gaia.md` it hands 1.G the line that admits the count pill's orange number. [98] fixes that line, so
  1.G has it from the start.
- Decisions: [59], [60], [61], [98]; spec: "Deviations from the guidelines". The entry of the phase bar and wash values
  that [98] asks for is made here, in the document D19 names.
- Done when: `apps/gaia/architecture/StyleContract.spec.ts` holds every new pair in both themes, with the count pill's
  orange number admitted by name as the argued exception of [98] beside the primary button's; each part has a spec that
  reads its role, name and state; each part added to the library has a story; the argued deviations are listed in the
  design document.

**1.I View mode, an earlier version, the rollback, the help panel** (build; after 1.G, 1.H)

- Goal: PV1, PV2, PV5, PV6, PV8 and SU7's view.
- Owns: a `view` folder under `apps/gaia/page/board/views/pipeline/`; at that folder's root `PipelineView.tsx` and
  `PipelineViewModel.ts`, which pick the screen and stay at the root, and the layout `PipelinePage.tsx`,
  `FlowWorkspace.tsx`, `PipelinePanel.tsx`, `PipelinePreferencesContext.ts` and `UseResizablePanelWidth.ts`; after 1.H, `apps/gaia/page/styles/board/pipeline.css`;
  `apps/gaia/page/testing/ArtboardScreens.tsx`, where the painted screens are keyed by the specification's marks, in
  `PageArtboard` or in a type of their own beside it as `PipelineDocumentArtboards.tsx` has; and
  `apps/gaia/page/board/testing/PipelineFixture.ts`. All but the `view` folder pass to 1.J when 1.I is done.
- Decisions: [59], [69], [103], [110], [111].
- Done when: each control of spec: "View mode" does what its table says; each state without an artboard that belongs
  here is covered; the screens paint in light and dark.
- Tests: `.dom.tsx` specs per control; the painted screens added to `apps/gaia/page/testing/ArtboardScreens.tsx`.

**1.J Edit mode's frame** (build; after 1.I)

- Goal: PE1, PE2, PE4 without hooks, PE6's footer, PE7: the phase settings, the switches, "Discard changes", "Update
  pipeline" and when each is enabled.
- Owns: an `edit` folder under `apps/gaia/page/board/views/pipeline/`; after 1.I, what 1.I owned outside its `view`
  folder: `pipeline.css`, the two test files, the two files that pick the screen and the layout files at the root.
- Decisions: [58], [92], [97], [109]; spec: "When the primary buttons are enabled".
- Done when: each switch and phase setting of spec: "Edit mode" changes the draft by one command and shows the row's
  state; "Update pipeline" and "Discard changes" are enabled as the specification says; "Discard N changes?" counts as
  [109]; the draft is still there after a reload; no control is offered for a setting that stage 1 does not run.
- Tests: `.dom.tsx` specs per control; the painted screens PE1, PE2, PE4 and PE7 in both themes.

### Stage 2. Artifact storage and delivered artifacts

A person notices: a ticket lists its files, delivered or not yet, with their versions.

End to end: a default spec in which a builder hands over two files and a third is missing, the ticket lists the two as
delivered with their versions, and a later hand-over without one of them withdraws it. 2.E owns it.

**2.A Storage and artifacts** (design; effort high; needs D4, D8, D13, D14, D17, D26, D27)

- Goal: the adapter's interface and its contract; `meta.json`, as the sign-off record and as the artifact that [131]
  makes of it; where the ticket's record and its artifacts live; who reads and writes `forge/` and the sign-off record
  in it when another storage is selected (D13); how the files adapter is listed as installed. Also the model of an
  artifact's step [127]: when an artifact is past its step, and the state of a ticket that is rewound to a step, as D17
  settles it. No command rewinds to a chosen step in this run and rewinding has no screen [127]; this note gives only
  the state that 2.B's and 2.D's refusals read. And the artifacts that forge makes itself, which no "Delivers" names:
  the meta file, the notes of a review (built in 5.G), and what D27 adds.
- Owns: the design note.
- Done when: the design names every call of [73], every file of [75], what stays in the board store [78], and what [100]
  takes out of the adapter's scope; it names the one call of the port that serves a hook each file it names, an artifact
  that forge delivers such as the meta file among them, and says how a damaged meta file is told and what another
  adapter stores for it (3.7); it leaves `meta.json` room for the commits that 5.H adds; and it names the fields that
  mark an artifact past its step and a ticket rewound.

**2.B The storage port and the adapter on files** (build)

- Goal: read, write, list, read at a version, read and write the sign-off record, for a ticket.
- Owns: a new port with its contract spec and one adapter, shaped as `apps/forge/src/services/store/BoardStore.ts` is;
  the folder `.forge/tickets/<ticket number>/`.
- Decisions: [72], [73], [74], [75], [77], [78], [100].
- Done when: the contract spec passes for the adapter on files and would hold any other adapter; content is bytes; the
  adapter holds no rule of the pipeline; only the board's one writer calls it; the port refuses a new version of an
  artifact the record marks past its step, unless the ticket is rewound to it [127]. Which artifact is past its step,
  and whether the ticket is rewound, is 2.D's model, not the adapter's. Nothing rewinds a ticket to a chosen step in
  this run [127], so the spec sets the rewound state through the model.
- Tests: the contract spec; a damaged file reads as a verdict; a spec that no code outside the adapter names a path.

**2.C The board's artifacts: `forge/`** (build; effort high for the landing rule)

- Goal: forge alone writes `forge/`; one commit per update; a landing that changes a path under `forge/` is refused; a
  change that came by a pull or a merge is taken as the main line has it.
- Owns: `apps/forge/src/services/hephaestus/ConstitutionCommits.ts`, `ConstitutionCommitAirlock.ts`,
  `apps/forge/src/services/lifecycle/Customs*.ts`, `apps/forge/src/services/lifecycle/Landing.ts`; the constant
  `CONSTITUTION_FILE_PATH` in `InstructionFiles.ts`, which it owns in this stage; and each other file of `apps/forge`
  that the grep of 4.1 returns and no other package of this stage owns. Today those are `MainLineReads.ts` in
  `apps/forge/src/services/hephaestus/`; `AirlockClaims.ts`, `BoardRefusal.ts`, `PipelineSetupApplies.ts` and
  `@types/Job.ts` in `apps/forge/src/domain/tracker-model/`; `apps/forge/src/services/control/PipelineSetupControls.ts`;
  `OperationRefusal.ts`, `@types/ControlContext.ts` and `utils/EntityFoldersUtil.ts` in `apps/forge/src/shared/`;
  `apps/forge/src/adapters/utils/OperationRefusalWordingUtil.ts`; `apps/forge/cli/CommandControlContext.ts`,
  `apps/forge/cli/adoption/init/InitCommand.ts`; and `apps/forge/skills/agent-pipeline/SKILL.md`. In this stage it also
  owns `apps/forge/cli/constants/InstallVersion.ts` with its row of the owner table. The grep without the specs also
  returns test support that names the path: forge's (`apps/forge/src/testing/`, among them `RecordedGitFlow.ts`,
  `TwoTrackerFixture.ts`, `BoardCommandSamples.ts`, `EntityForgeScenarios.ts`, `EchoedControlContext.ts`,
  `EveryBoardLogRecord.ts` and `EntityForgeFixture.ts`; the git recording `src__lib__git__GitProcess.ts.json`;
  `apps/forge/src/services/hephaestus/testing/ConstitutionCommitAnswers.ts` and `AirlocksHarness.ts`;
  `apps/forge/cli/testing/RecordedGitStages.ts`) is 2.C's, and Gaia's (`apps/gaia/page/board/testing/`, the `.dom.tsx`
  files of `setup/` such as `ResumeSummary.dom.tsx`) is 2.H's.
- Hands over: the grep also returns three files of other packages. 2.C hands its lines for `@types/PipelineSetup.ts` to
  2.D, for `PipelineFactsAssembly.ts` to 2.G, and for `HelpText.ts` to 2.E, with its lines for `apps/forge/docs/cli.md`
  and `.claude/rules/forge.md`, which state the commit of `CONSTITUTION.md`. Gaia's files that show the path
  (`apps/gaia/page/board/views/pipeline/apply/`, `setup/ConstitutionStep*`, `live/`) are 2.H's in this stage.
- Takes: 2.F's lines for `Landing.ts`, where `ticketRefusalOf` accounts for the Acceptance from the log's review
  record in place of the ticket's body; and the lines of 2.E for `InstallVersion.ts`, for the briefs and templates
  that 2.E changes.
- Decisions: [75], [76], [92].
- Done when: the constitution is `forge/constitution.md`, and the grep of 4.1 finds the old path in no file that 2.C
  owns (the rest of the grep is in the text of 2.D, 2.E, 2.G and 2.H); an update with two changed board artifacts makes
  one commit that changes only those paths; a branch that changes `forge/` never lands; `INSTALL_VERSION` is raised for
  the changed skill file and for the briefs and templates of 2.E, with the install recording and
  `FrozenClaudeInstall.json`, which holds their text.
- Tests: default specs on recorded git; a git boundary recording where a new call shape appears.

**2.D Artifacts in the model** (build)

- Goal: an artifact by file name and content hash; Delivers in the record, matching with counts; withdrawal; the damaged
  record; the spec and plan documents moved onto it.
- Owns: `apps/forge/src/domain/tracker-model/@types/TicketDocument.ts`, `TicketDocuments.ts` and their utils
  (`DocumentLineMergeUtil.ts` among them); `apps/forge/src/services/control/TicketDocumentMoveJudges.ts`;
  `apps/forge/src/testing/TicketDocumentFixtures.ts` and `TicketDocumentRecordFixtures.ts`;
  `apps/forge/src/adapters/tickets/`; `apps/forge/src/services/tracker/TicketDocumentStore.ts`; in this stage
  `Pipeline.ts` with its validation, `Board.ts`, the log's types and the draft's edit files. It takes 2.C's lines for
  `PipelineSetup.ts`, after which the grep of 4.1 finds the constitution's old path there no more.
- Decisions: [24], [62], [63], [66], [69], [74], [77], [127].
- Done when: a file that an agent or a script hands over is an artifact only when it matches an entry, and the model
  has a second kind of artifact, one that forge delivers and no entry names, which 5.G and 5.H fill with the notes of
  a review and the meta file [128], [131]; within one list a file belongs to the first entry it matches [63]; a name
  another step or hook of the ticket delivered is refused [66]; a file a later hand-over no longer holds is withdrawn
  on record and its versions stay readable; a stored file whose content does not hash to its recorded version reads
  as damaged; the spec and the plan are read and written through 2.B's port; an artifact is marked past its step as
  [127] says, the ticket's record can hold that it is rewound to a step, as 2.A's note has it, and a change to an
  artifact past its step is refused unless the ticket is rewound to it. It takes 2.F's lines for
  `TicketAcceptanceUtil.ts`, `TicketHandoffUtil.ts` and the log's review record (`ReviewRecordFieldsUtil.ts`, with
  `FrozenLogProblems.json` retaken for the claim without `handoffContradicted`).
- Tests: matching within one list (the first entry wins, each count), uniqueness within a ticket across steps and
  hooks, a withdrawn file's versions stay readable. The specification's refusal of two entries of one dialog that match
  the same name is not built before question C6 is answered.

**2.E The job folder and the hand-over** (build)

- Goal: a folder of the job outside the worktree, named in the first message; one relayed command with no name; the
  answer with what is missing or empty; the same at a script's end.
- Owns: `apps/forge/src/services/hephaestus/HatchInbox.ts`, `apps/forge/src/services/control/Bouncer.ts`, a new folder
  for the verb under `apps/forge/cli/`, `apps/forge/src/services/hephaestus/WorkerProfiles.ts`; the prompts whose first
  message names the folder and the hand-over, `apps/forge/resources/prompts/BuildPrompt.md`, `ReviewPrompt.md` and
  `DocumentAgentPrompt.md`; in this stage also the prompts, briefs and templates that name the two sections or the two
  report fields behind them, `BuiltInBriefReviewer.md`, `BuiltInBriefReReviewer.md`, `WindDownMessage.md` and
  `PackageBuildPrompt.md` of that folder and `ReReviewerBrief.md`, `ConflictReReviewerBrief.md`, `TicketBody.md` and
  `Reference.md` of `apps/forge/resources/templates/` (the briefs and templates are 6.A's in stage 6), and no other file
  of the two folders; in this stage `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `Playbook.ts`,
  `apps/forge/docs/cli.md` and `.claude/rules/forge.md`; the stage's "End to end" spec with its twin and
  `DrivePassHarness.ts`. It takes 2.C's lines for `HelpText.ts`, `apps/forge/docs/cli.md` and `.claude/rules/forge.md`,
  after which none of the three names the constitution's old path. It takes 2.F's lines for the prompts, the briefs and
  the templates: no `## Handoff`, no `## Review`, no `handoffContradicted`, no review that starts from the hand-over, no
  `handoff` and no `reviewText` asked of a report, and no `## Handoff` section in a new ticket's body [123], [124],
  [125]; and 2.F's line for `Playbook.ts`, where the two controls by hand read the review round, and its line for
  `apps/forge/docs/cli.md`, whose table of `review-stats` loses "claims contradicting the handoff" [124]. It hands 2.C
  the line for `InstallVersion.ts`: these briefs and templates are installed files.
- Decisions: [64], [65], [123], [124], [125].
- Done when: a fake agent that writes two files and hands over gets both stored and a missing third named; a file that
  matches nothing is ignored; a missing expected file at the end is a failed pass; a search of
  `apps/forge/resources/` finds no prompt, brief or template that tells an agent to read or write a `## Handoff` or a
  `## Review` section of the ticket, or to write a `handoff` or a `reviewText` in its report, and `TicketBody.md` has
  no such section; `PackageBuildPrompt.md` is gone with the stages of a crossing ticket
  [139]; the stage's "End to end" spec passes on the merged work of 2.B and
  2.D.

**2.F Forge's own steps deliver and receive** (build; needs D14, D27, D28)

- Goal: the ticket or spec and the plan as delivered artifacts, and the builder's and the reviewers' files only where a
  board's Delivers lists them, none by default [124]; a frozen ticket, into which nothing is written after its own
  step [123]: today's `## Handoff` and `## Review` sections end and no default artifact takes their place, and the
  waiver and the answer that forge writes into the body go where D27 says; each agent gets its context as labelled
  data or as the path of a read-only copy.
- Owns: `apps/forge/src/services/hephaestus/BuildReport.ts`, `apps/forge/src/services/lifecycle/ReviewOutcome.ts`,
  `apps/forge/src/services/hephaestus/JobTicketDocuments.ts`, `apps/forge/resources/prompts/TicketDocumentsSection.md`;
  in this stage every other shipping file that the search for `writtenBy: 'board'` returns, which are
  `apps/forge/src/services/hephaestus/GateSettlement.ts`, `CrossingStageSettlement.ts` and
  `apps/forge/src/domain/tracker-model/AgentQuestions.ts`, and `TicketEdits.ts`, which holds the type of `writtenBy`;
  `MainMergeRounds.ts`, which reaches `settleBuilt` on the path of `merging-main` (5.G's in stage 5); the readers of the two sections,
  `apps/forge/src/adapters/utils/TicketBodyUtil.ts`, `apps/forge/src/services/hephaestus/JobResumption.ts`,
  `LaunchFacts.ts` and `AirlockLandings.ts` (5.G's in stage 5), `apps/forge/src/services/control/TaskControls.ts` and
  `TicketByHandControls.ts` (5.C's in stage 5); what holds `handoffContradicted`:
  `apps/forge/src/adapters/reports/ReportSchemas.ts`, `apps/forge/src/domain/tracker-model/@types/ReviewRecord.ts`,
  `ReviewStatistics.ts`, `apps/forge/cli/measurement/review-stats/` and the fixtures
  `apps/forge/src/testing/EveryBoardLogRecord.ts` and `FakeReportingSessions.ts`; and what reads the two report
  fields `handoff` and `reviewText` beside the files above (4.1): `apps/forge/src/services/hephaestus/AirlockAgents.ts`
  (5.G's in stage 5), `CrossingStages.ts` in the same folder, the folder `apps/forge/src/adapters/stage-statement/`
  with its frozen problems, `apps/forge/cli/hephaestus/HephaestusWording.ts` and the fixture
  `apps/forge/src/services/hephaestus/testing/CrossingStageRun.ts`.
- Hands over: its lines for `TicketAcceptanceUtil.ts`, `TicketHandoffUtil.ts` and the log's review record to 2.D; for
  `Landing.ts` to 2.C; for the prompts, the briefs and the templates, for `Playbook.ts` and for the `review-stats` table
  of `apps/forge/docs/cli.md`, to 2.E.
- Decisions: [16], [19], [20], [47], [53], [63], [70], [123], [124], [125], [126].
- A review that does not hold. Today it ends `does-not-hold`, the ticket goes back to `in-progress`, and the builder
  that takes it back is sent the newest `## Review` section. The frozen table of 0.C holds that move. With no section
  to read, the findings come from the log's review record of that review (its claims and its findings), in the
  message that resumes the builder, as the note of a red gate reaches it today
  (`apps/forge/src/services/hephaestus/RedHandoff.ts`). That is the returned work's own account, which [53] sends with
  it. It is no file, no artifact and no entry of anybody's Context, so [16], [124] and [125] are not touched: a
  reviewer's file reaches a builder only where a board's "Delivers" and Context say so. Whether the owner wants this
  message, or wants the reviewer to keep the work after its own no as [53] has it after a review, is question D28.
- Done when: a ticket of each route lists the files of its steps, under the names D14 settles, as delivered artifacts
  with versions; no code writes into a ticket's body after the ticket's own step, so the search for `writtenBy: 'board'`
  finds no shipping caller, and a new ticket's body has no `## Handoff`; no code reads a `## Handoff` or a `## Review`:
  a reviewed ticket lands with no `## Review` in its body, each Acceptance item accounted for from the claims of the
  newest review record, with a waiver read from where D27 puts it; the two controls by hand take the review round from
  the log, as Hephaestus's own launches do; a builder that takes back a review that does not hold gets that review's
  findings from its record; `handoffContradicted` is in no report, record, statistic or measurement, and `review-stats`
  prints no line for it; no report has a `handoff` or a `reviewText`, as the next point says; nothing in the code names
  a reviewer's or a builder's file; a builder's and a reviewer's first message holds the declared context as labelled
  data and any other file as the path of a copy it can only read; the frozen table of 0.C holds.
- The two report fields. [124] decides the builder's: forge needs no hand-over to work, so the builder's `handoff`
  leaves the schemas of `ReportSchemas.ts` and `BuildReport.ts` reads it no more; the reviewer's report loses
  `handoffContradicted`, and the review statistic that counts it goes (`ReviewRecord.ts`, `ReviewOutcome.ts`,
  `ReviewStatistics.ts`, `review-stats`, and on 2.F's lines 2.D's `ReviewRecordFieldsUtil.ts` and 2.E's
  `ReviewPrompt.md` and `apps/forge/docs/cli.md`). The reviewer's `reviewText` goes too, which no decision names: a
  field that every report must fill is a review account that forge asks for itself, whatever the instructions say, and
  with `## Review` gone nothing uses it, against [124] and [126]. No prompt, brief or template asks for either (2.E, on
  2.F's lines). A report keeps what forge itself acts on: the outcome, the commit, the Acceptance with its evidence, the
  gates, the claims and the findings. The refusal of a merge whose conflict re-review does not hold names the items that
  do not hold and the findings of that review's record, where it shows `reviewText` today (`AirlockAgents.ts`). A
  session at its bound is still told to commit what is green and to report `wound-down`; it is asked for no account of
  where it stopped, which nothing reads. On a crossing ticket the two fields carry work from one stage to the next; 0.E takes
  the stages out [139], and with them the package builder's and the adapt builder's `handoff`, the package reviewer's
  `reviewText` and the stage statement's copy of it.
- Tests: a landing of a reviewed ticket with each verdict of the Acceptance (accounted for, unaccounted, waived) read
  from the record; the builder's resume after a review that does not hold; the round of the two controls by hand
  after two reviews; a report that holds a `handoff` or a `reviewText` is refused as any report with a field its
  schema does not know; the refused merge after a conflict re-review that does not hold.

**2.G Contract and Gaia's server** (build)

- Adds: a ticket's artifacts as a document (each file delivered, not delivered yet, withdrawn or damaged, with its
  versions and who delivers it); a file at a version, as bytes; the storages installed on the machine and the board's
  choice; the command kind that sets the storage. The endpoint `tickets/{ticketId}/documents` keeps answering until
  stage 5 replaces the editor's documents.
- Owns: as 1.F and 1.G, in this stage, `apps/forge/src/adapters/board-document/utils/TicketDocumentsMappingUtil.ts` and
  `TicketDocumentsAssembly.ts` among them. It takes 2.C's line for `PipelineFactsAssembly.ts`.
- Done when: each new endpoint has its route, its registry entry and a recording spec in
  `apps/gaia/src/lib/forge-client/`; a file's bytes pass Gaia's server unchanged; `PipelineFactsAssembly.ts` names the
  constitution's old path no more; Gaia's recordings are taken again.

**2.H Gaia: a ticket's artifacts, the Artifacts panel, the storage dialog** (build; needs D9; A4 for the links of PV3)

- Goal: TK2, TK5, TK6; PV3, PE8; PD15, PD16; the frame for an HTML artifact.
- Owns: a ticket page under `apps/gaia/page/board/views/`, the `panels` and `dialogs` folders of the pipeline view, a
  frame beside `apps/gaia/page/diagram-frame/`; in this stage `pipeline.css`, `ArtboardScreens.tsx`,
  `PipelineFixture.ts` and Gaia's files that show the constitution's path.
- Decisions: [69], [70], [77], [79], [81], [100], [117], [118], [119], [120].
- Done when: each row state of spec: "A ticket's artifacts" is drawn from a fixture; the Artifacts panel names who
  delivers each file; the storage dialog asks once on a board that has tickets; an HTML artifact's frame makes no
  request to Gaia or the network; the grep of 4.1 finds the constitution's old path in no shipping file of
  `apps/gaia/page/board`.
- Tests: the frame's policy held by a spec, as the diagram frame's is; each row state of spec: "A ticket's artifacts".

### Stage 3. Hook points

A person notices nothing, and that is the test.

End to end: the frozen table of 0.C, with only added records. It is in 3.B's "Done when", and no new spec is written.

**3.A The state of a ticket at a hook point** (design; effort high)

- Goal: one state, and the list of every path that starts a phase, queues a merge, resumes, parks or lands, each with
  where it checks the state.
- Owns: the design note.
- Decisions: [26], [35], [36], [37], [38], [43].
- Done when: the list is made by search and not from memory, and a reviewer who repeats the search finds no path the
  list lacks. The search, over the shipping files of `apps/forge`: every caller of `queueTicketForMerge`, of
  `claimAirlock` (an Airlock takes a ticket, [36]) and of `recordMergeLanded` (a ticket lands, [37]); every `launch-*`,
  `resume-job` and `park` step of `apps/forge/src/domain/tracker-model/@types/PlaybookStep.ts` and where
  `PlaybookMoves.ts` applies it; every caller of `parkTicket` and every use of `PARKED_HOLD_PREFIX`, by which the
  services park a ticket themselves; every `moveTicket` to `in-review`; and every `moveTicketStage`.
- The search binds, and this handoff prints no list of its results: 3.A makes the list. As a check of a result, it holds
  among others `apps/forge/src/services/hephaestus/TargetCatchUps.ts`, where a review's catch-up moves a ticket back to
  its package build or to adapt, `apps/forge/src/domain/tracker-model/TicketStageRows.ts`, where the stage move is made
  and called again, and `AirlockAllocation.ts`, `AirlockLandings.ts` and `ConstitutionCommitAirlock.ts` (a caller of
  `recordMergeLanded`) in `apps/forge/src/services/hephaestus/`. It
  holds `Airlocks.ts` of that folder only for the parked hold that file reads; `Airlocks.ts` calls none of the moves.

**3.B The state on every path, with empty lists** (build; effort high)

- Owns: every file 3.A's list names; in this stage `Playbook.ts`, `Board.ts` and the log's types.
- Done when: the frozen table of 0.C holds with only added records; no ticket reaches the merge queue or a next phase
  on a path that does not check the state; `apps/forge/src/domain/tracker-model/Playbook.forecast.spec.ts` still holds
  the forecast to the Playbook's first step.
- Tests: an interleavings spec per hook point; a crash between two holds derives the same step again.

### Stage 4. Hooks done by a script and by an agent

A person notices: a board can add a check, a producer or a notifier.

End to end: a default spec in which a ticket passes a script hook that says yes, is returned by an agent hook that says
no and passes it on the next version, and waits at a hook that could not run until it is run again. 4.D owns it.

**4.A Hooks in the record** (build; after 1.B's format)

- Goal: the hooks of each hook point in the record and in the draft, with the fields of 3.4; adding, editing, moving
  and removing a hook as edits of the draft; the refusals of [23] and [57].
- Owns: in this stage `Pipeline.ts` with its validation (`PipelineFile.ts`, `PipelineProblem.ts`,
  `PipelineProblemWording.ts`, the frozen problems) and the draft's edit files.
- Decisions: [3], [4], [21], [23], [51], [54], [56], [57], [96], [105], [107], [116], [119]; needs D15 for the fourth
  refusal of [23].
- Done when: a spec states each hook refusal of 3.13 as a claim with its allowed twin (the two entries that 3.13 lets
  through, `meta.json` and the notes of earlier reviews, do not exist before stage 5, and 5.A adds them to this
  refusal); a hook point whose step or phase is off keeps its hooks [38]; a new script hook has one minute and a new
  agent hook 20 turns; the frozen problems table is retaken with its reason.

**4.B A script hook** (build; effort high for secrets)

- Goal: a line child of Talos with its bound, its domains and its secrets; the files it reads written to a folder under
  `.forge/tickets/` and their paths passed as arguments; its exit status as its verdict; its deliveries taken when it
  ends.
- Owns: `apps/forge/src/services/hephaestus/TalosLines.ts`, `JobLines.ts`, `LineSandbox.ts`, `TalosChildren.ts`
  (`launchLine`), new files beside them.
- Decisions: [21], [34], [55], [65], [105], [107], [115].
- A secret reuses `ChildLaunch.environmentFromTalos`, which the API key already travels by: `launchLine` fills it with
  the variables the hook names, where it passes `{}` today. Neither a frame nor the launch's shape changes, so
  `TALOS_PROTOCOL_VERSION` stays.
- Done when: a secret reaches only a hook that reads no code, as the value of a machine variable that no file holds; the
  program is read from the main line or the machine; each file of the hook's Reads is read when the hook starts,
  through the call that 2.A's note names, and by no path of the launch's own.
- Tests: default specs on recorded lines; a security review of the secret's path.

**4.C An agent hook** (build)

- Goal: an agent child on a snapshot of the commit handed over, with its instructions, context, model, effort and a
  bound in turns; a verdict from its report.
- Owns: `apps/forge/src/services/hephaestus/AgentChildLaunch.ts`, a new sessions file modelled on
  `DocumentAgentSessions.ts`, the agent port in `apps/forge/src/lib/agent-launch/` if a turn bound needs it, and
  `apps/forge/src/domain/talos/constants/TalosProtocol.ts`, which holds `TALOS_PROTOCOL_VERSION`; in this stage
  `apps/forge/src/services/control/Bouncer.ts`, `apps/forge/src/domain/tracker-model/@types/Job.ts` and every file
  that branches on the job kind, found by the search of 4.1 ("Commands, the Hatch and the Bouncer").
- Decisions: [17], [19], [51], [55], [56], [87].
- Done when: no agent hook gets a secret; nothing it writes reaches the worktree; each file of its Context is read
  when the hook starts, through the call that 2.A's note names; a changed launch raises `TALOS_PROTOCOL_VERSION`.

**4.D Outcomes and counts** (build; effort high)

- Goal: once per version of what a hook reads; yes, no, could not run; returns to the agent of [53]; a count per hook
  from the log; parking; run again; move past by hand; a run's identity; a hook that could not run among what waits on
  User.
- Owns: `apps/forge/src/domain/tracker-model/Playbook.ts`, `PlaybookMoves.ts`, `@types/PlaybookStep.ts`, `Board.ts`,
  the log's types, `apps/forge/src/shared/monitor/AttentionEntries.ts`, the control file of the two new commands, and
  in this stage `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `apps/forge/docs/cli.md`; the stage's "End to
  end" spec with its twin and `DrivePassHarness.ts`.
- Decisions: [24], [25], [28], [29], [30], [31], [32], [34], [53], [54], [62], [117]; needs D3, D5, D15.
- Done when: a hook runs once for each version of what it reads; a no at a hook point where no code exists returns the
  ticket to draft for User [53]; a count is read from the log and is the same after a restart; past it the ticket is
  parked; "run again" and "move past" are logged with who and why; a ticket whose hook could not run is an attention
  entry; the stage's "End to end" spec passes on the merged work of 4.A, 4.B and 4.C.
- Tests: every row of the two tables in `docs/monorepo/context-pipeline.md` section 3 as a case; counts survive a
  restart.

**4.E "May change the code"** (build; after 4.C and 4.D; needs D7, B2)

- Owns: the launch of 4.C's sessions file in the ticket's worktree, and the path that sends the hook's commits through
  the gates again, which 3.A's list names.
- Decisions: [53], [116].
- Done when: with the switch on, the hook works in the ticket's worktree and its commits pass the gates again; with it
  off, nothing the hook writes reaches the worktree; the switch is refused for a hook after the merge, by the refusal
  that 4.A built for [116].

**4.F Contract and Gaia's server** (build)

- Adds: the hooks of each hook point in the definition and the draft, with their fields and their refusals at rows; a
  ticket's hook runs with their outcomes, and the hook that could not run; the attention kind for a hook that could not
  run, in `BoardAttentionKind` and `MonitorAttentionKind`, with the next versions of `board` and `monitor`; the command
  kinds that add, edit, move and remove a hook, run a hook again and move a ticket past a hook.
- Owns: as 1.F and 1.G, in this stage; Gaia's `apps/gaia/page/board/shell/WaitingOnUser*` for the new kind.
- Done when: each addition has its mapper, its registry entry and its recording; Gaia's inbox names the new wait.

**4.G Gaia: hooks in edit mode** (build; needs A2)

- Goal: PD1 to PD3, PD25's frame, PD26 to PD29; PE3, PE5, PE10, PE11; PE6; TK8.
- Owns: a `hooks` folder under `apps/gaia/page/board/views/pipeline/` and the hook dialogs in its `dialogs` folder; in
  this stage `pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts`.
- Decisions: [57], [59], [61], [96], [104], [105], [106], [107], [115], [116], [117].
- Done when: each control of spec: "Hooks" and "Moving a hook" does what its table says; a refused move shows forge's
  sentence in place, leaves at the next action or by "Dismiss", and the hook it returned to carries the ring of [61]
  (question C3); the screen of a hook that could not run offers "run again" and "move past".
- Tests: moving by pointer and by keyboard with the status line of spec: "Moving a hook"; each refusal's words.

### Stage 5. Approvals and sign-offs

A person notices: a board can ask for a sign-off of any file at any approval.

End to end: a default spec in which a ticket waits at an approval for two files, goes on only when both are signed off,
and is asked again for the one whose version changed. 5.B owns it.

**5.A Approvals in the record** (build)

- Goal: an approval's two lists in the record and the draft; the two fixed rows of "Approve the code", "The code of the
  ticket" and "Notes of earlier reviews"; Approve the code's threshold in lines for asking again after the merge [130];
  `meta.json` as an entry a hook may name.
- Owns: in this stage `Pipeline.ts` with its validation and the draft's edit files. It takes 5.H's lines for
  `meta.json`. The threshold for asking again after the merge is its own: one setting of "Approve the code", a number of
  lines, beside Airlock merge's re-review threshold; 5.G reads it. The second review's switch is not built [128]
  (section 1).
- Decisions: [23], [67], [102], [128], [130], [131].
- Done when: each list selects only from what earlier steps and hooks deliver, and the two fixed rows of "Approve the
  code" are always there and cannot be removed [128]; the record and the draft hold the threshold of "Approve the code"
  for asking again after the merge, a whole number of at least 1 that starts at the value of Airlock merge's re-review
  threshold (B16), and no other approval has it; nothing holds a switch of a second review; picking a file that is in
  the other list moves it; an approval without a file to sign off is refused; a Delivers entry that an approval names
  cannot be removed [96]; the refusal of [23] and [67] that 4.A built lets a hook's Context or Reads name `meta.json`,
  which no step delivers [131], and still refuses it in a step's Context and in an approval's lists; a "Delivers" entry
  with one of the two names that forge delivers itself, `meta.json` or a `code-approval-notes-N.md`, is refused as a
  name another step delivers [66], [127] (how an entry with `*` is compared with them is part of question C6).

**5.B Sign-offs in the flow** (build; effort high)

- Goal: a ticket at an approval waits for each file; a sign-off is recorded per file and approval with the version and
  `USER`; ticket review, the spec's and the plan's approvals and merge approval run on this. Of what they do today,
  this is kept: only a person readies a ticket and no agent relays it; the approval of the code waits in the merge
  queue, and the order of accepting is the order of merging [22]. The rest of today's merge approval is not kept:
  [128] to [130] replace it, and 5.G designs that part.
- Owns: `apps/forge/src/domain/tracker-model/TicketMoves.ts`, `MergeQueueMarks.ts`, `AirlockClaims.ts`,
  `MoveOffers.ts`, `TicketDocuments.ts`, `apps/forge/src/services/control/TicketDocumentControls.ts`,
  `TicketControls.ts` (`ticket-ready`) and `AirlockControls.ts` (`merge-accept` and `merge-update`),
  `apps/forge/src/shared/monitor/AttentionEntries.ts`; in this stage `Playbook.ts`, `Board.ts`, the log's types and
  the command files; the stage's "End to end" spec with its twin and `DrivePassHarness.ts`.
- Takes: 5.C's lines for `Playbook.ts` and the command files; 5.G's lines for `AirlockControls.ts` (the accept and
  the update), `MergeQueueMarks.ts`, `AirlockClaims.ts` (`refuseAMergeAcceptOfATicketNotWaiting`), `MoveOffers.ts`
  (the offer of the accept), `Playbook.ts`, `Board.ts`, the log's types and the command files; 5.H's lines for the
  commit that the accept takes, for the log's types and for `Playbook.ts`, where the version of `meta.json` counts
  for the runs of a hook that names it, as D26 settles; 5.D's lines for `TicketDocuments.ts` and
  `TicketDocumentControls.ts`, where the command that edits an artifact refuses one past its step.
- Decisions: [5] as changed by [68] and [80], [12], [22] and [51] as changed by [128] to [130], [24], [25], [33], [49],
  [68], [80], [127].
- Done when: the flow passes an approval when every file of "You must sign off" has a sign-off at its current version,
  and not before; a file whose version changed is asked again; only a person readies a ticket and no agent relays it;
  the order of accepting is the order of merging; the accept of the code is refused neither for a stale green nor for
  a predicted conflict, and is offered in both cases, as 5.G's lines have it; the command that edits an artifact
  refuses one past its step unless the ticket is rewound to it [127]; a hook that names `meta.json` runs again as
  D26 settles, on 5.H's line for `Playbook.ts`; a waiting ticket holds no slot and is an attention entry; the stage's
  "End to end" spec passes on the merged work of 5.A, with the cases that 5.G and 5.H name.

**5.G The approval of the code** (design, then build; effort high; needs B15, B16 and D21 to D25)

- Goal: [128] to [130]. "Approve the code" takes the branch's latest commit and keeps optional notes as
  `code-approval-notes-N.md`; the review count; bringing the branch up to date before the approval starts, in place of
  the merge forge makes by itself today; asking again after an agent's change at the merge that is over the board's
  threshold in lines. No return path from this approval.
- The design note comes first, after the owner answered D22 to D25. It says, for each of the four parts, what today's
  code becomes: the accept (4.1, "The approval of the code today"), the state `merging-main` and `merge-update`
  (4.1, "Bringing a branch up to date today"), the stale-green regate, and the Airlock's conflict path (4.1, "A
  conflict at the Airlock after the accept").
- Owns: the design note; in this stage `apps/forge/src/services/hephaestus/MainMergeRounds.ts`, `MergeIntoTree.ts`,
  `TargetCatchUps.ts`, `LaunchFacts.ts`, `Airlocks.ts`, `AirlockAgents.ts`, `AirlockLandings.ts` and
  `StaleGreenRegates.ts`, the prompt `apps/forge/resources/prompts/HumanCodeReviewReReviewMessage.md`, and a new file
  beside `MergeQueueMarks.ts` that writes the notes artifact through 2.B's port. `MergedTreeGating.ts` is 6.C's in
  stage 6: in this stage 5.G owns it.
- Hands over: to 5.B its lines for `AirlockControls.ts` (`merge-accept`, `merge-update`), `MergeQueueMarks.ts`,
  `AirlockClaims.ts`, `MoveOffers.ts`, `Playbook.ts`, `Board.ts`, the log's types and the command files; to 5.H its
  lines for `GateSettlement.ts` and `ReviewOutcome.ts`, where a passing review or a gated build moves its job to
  `merging-main` today; to 5.E its line for the node `merge-before-human-code-review` of `PipelineFlowGraph.ts`, where
  1.F left that file standing. It takes 5.H's lines for `AirlockAgents.ts`, `AirlockLandings.ts` and
  `MergedTreeGating.ts`. The threshold for asking again in `Pipeline.ts` is 5.A's own, and 5.G only reads it.
- Decisions: [24], [53], [68], [121], [128], [129], [130].
- Done when:
  - Approving. It takes the latest commit of the ticket's branch as the repository has it, the person's own commits
    included, and records the sign-off of the code at that commit in the ticket's sign-off record (3.5). It is refused
    neither for a stale green nor for a predicted conflict, and it is offered in both cases. What it does with
    uncommitted work and with a rewritten branch is as D24 settles.
  - Nobody is called back. Nothing in the approval resumes or launches a builder or a reviewer. A ticket at the
    approval of the code, or approved, is never gated again by `StaleGreenRegates.ts` for a commit of the person's,
    and no red sends it to an agent; what gates those commits is as D22 settles.
  - The notes. Written or empty, they are stored as `code-approval-notes-N.md` with the right N, from the command's
    text as written, and every later review lists the earlier ones.
  - Bringing up to date. With the approval of the code on, a passing review, or a gated build without a review, never
    merges the main line in unasked: the ticket waits for the person, who chooses. "Bring up to date first" runs the
    agent that last had the code, then the review gates, or the build's gates where Review is off, and the approval
    starts only after them. A red gate, a conflict that is not resolved and a run that could not run end as D25
    settles. "Review it as it is" starts the approval on the branch as it is.
  - Asked again. With the approval of the code on, an agent's change at the merge that is over Approve the code's
    threshold in lines puts the code before User again as the next review, after the merge gates; a change at or under
    the threshold, or the approval off, asks nothing. What happens to the merge slot during that wait, and after the new
    sign-off when the main line moved, is as D23 settles.
  - No second review. Approving ends the approval; no path of a second review by another person is built [128].
- Tests: the review count over several reviews; an empty review's empty file; an accept of a branch whose green is stale
  and of one git predicts a conflict for; a person's commit that is not gated again; a passing review that merges
  nothing unasked; a bring-up-to-date with a clean merge, with a conflict, with a red gate and for a ticket of a track;
  a conflict fix at the Airlock over and under the threshold, with the approval on and off, and with the main line
  moving while User is asked again. The stage's "End to end" spec gains one case, the accept of a branch with a person's
  commit, which 5.B writes.

**5.H The commits of a ticket** (design, then build; needs B17, B19, B20, D26)

- Goal: [131]. The commit at the start and the end of each step that can change the code, written into the ticket's
  `meta.json` through 2.B's port; the meta file served to a hook that names it, as it stands at that moment; each
  recorded commit kept reachable, by a ref per commit or what the design note settles.
- The design note says what an entry holds (3.14), which of today's records it is built from (the `commit` of
  `job-ended`, each job's `startCommit` in its job folder, 4.1), in what order entries are written when a step runs
  more than once, and what becomes of the `commit` in the ticket file's frontmatter, which D4 moves.
- Owns: the design note; a new file for the record of a ticket's commits beside `TicketDocuments.ts`; a new file for the
  refs that keep commits reachable under `apps/forge/src/lib/git/`; in this stage the port of 2.B for the part of
  `meta.json` that holds commits and for the call of 2.A's note that serves a hook its files, where it answers
  `meta.json`; `apps/forge/src/services/hephaestus/JobLaunch.ts`, `GateSettlement.ts`, `CrossingStageSettlement.ts`
  and `ReviewOutcome.ts`. It takes 5.G's lines for `GateSettlement.ts` and `ReviewOutcome.ts`.
- A hook's launch does not change in this stage, and its files (4.B's and 4.C's) have no owner in it: since stage 4 a
  launch reads each file its hook names through that one call, when the hook starts. So "as it stands at that
  moment" [131] is the call's answer, which is 5.H's. Whether a hook that names `meta.json` runs again when the file
  has grown is not the launch's either: `Playbook.ts` decides a hook's runs by the versions of what it reads [24], and
  in this stage that file is 5.B's.
- Hands over: its lines for `AirlockAgents.ts`, `AirlockLandings.ts`, `MergedTreeGating.ts` and the bring-up-to-date
  to 5.G; for the commit that the accept takes, for the log's types and for `Playbook.ts`, where the version of
  `meta.json` counts for the runs of a hook that names it as D26 settles, to 5.B; for a hook that names `meta.json`
  in the record and its refusals to 5.A; for the entry `meta.json`, "Kept by forge", among what a hook's menu may add to
  5.E, which serves it, and to 5.F, which draws it.
- Decisions: [34], [53], [75], [116], [127], [128], [129], [130], [131].
- Done when: a ticket that is built, returned once by a gate, reviewed twice, brought up to date, approved with the
  person's own commit, fixed by an agent at the merge and merged has the start and the end of each of those runs in
  its `meta.json`, in order, with the step that made it; a hook whose "May change the code" is on and "Builder fixes
  the merge" have theirs; the call that serves a hook its files answers `meta.json` as it stands at the call, with
  every entry written before it; after the branch is removed each recorded commit still resolves; no step but forge
  writes the meta file. The stage's "End to end" spec gains one case, a hook that names `meta.json` and is launched
  with the entries written before its start, which 5.B writes.

**5.C Halts for you, and the move by hand** (build)

- Owns: `apps/forge/src/services/control/TicketByHandControls.ts` and a new control file for the accept on a red; its
  lines for `Playbook.ts` and the command files go to 5.B.
- Decisions: [12], [29], [32].
- Done when: a hook that halts shows its output and waits; an accept on a red needs a reason and is logged with who
  accepted which red; a change of the work first runs the hook again on the new version; a move by hand past an
  approval or a hook is logged with who and why and shows on the ticket.

**5.D The edit session, pins and findings** (build)

- Goal: the document agent becomes the edit session of any markdown artifact; a person's edit pins; findings go to the
  agent that made the work.
- Owns: `apps/forge/src/services/hephaestus/DocumentAgentSessions.ts`, `DocumentAgentWording.ts`,
  `apps/forge/src/services/control/DocumentAgentControls.ts`, `apps/forge/src/domain/tracker-model/utils/DocumentAgentJobUtil.ts`,
  `apps/forge/src/shared/@types/EffectReading.ts` (as D11 settles), and the prompts `DocumentAgentPrompt.md`,
  `DocumentConflictNotice.md`, `EffectReadingPrompt.md`, `BuiltInBriefSpecAgent.md` and `BuiltInBriefPlanAgent.md` of
  `apps/forge/resources/prompts/`, whose install version it hands to the stage's owner of `InstallVersion.ts`. For the command that edits an artifact, which lives in
  5.B's `TicketDocuments.ts` and `TicketDocumentControls.ts`, it hands 5.B its lines.
- Decisions: [14], [27], [40], [88], [95] as changed by [128], [127]; needs D11.
- Done when: the session opens for any markdown artifact of a ticket and holds a slot only while a turn runs; a
  person's edit of an artifact a hook produced pins it, and the hook does not overwrite it; when that hook's inputs
  change the person is asked again; findings resume only the agent that made the work, and no command sends findings
  from the approval of the code [128]; the edit session refuses an artifact past its step, unless the ticket is
  rewound to it [127], and 5.B's command refuses the same.

**5.E Contract and Gaia's server** (build)

- Adds: an approval's two lists in the definition and the draft; a ticket at an approval (each file with its version,
  its sign-off, what changed since the version signed off, and how long the ticket has waited); the attention kinds for
  a ticket at an approval and a hook that halts for you; the command kinds that sign off a file, sign off all, accept a
  red with a reason, edit an artifact of a ticket, send findings, and drive the edit session for any markdown artifact,
  in place of the `ticket-document-*` kinds; for the approval of the code the summary (branch, commits, files with their
  counts, how far behind the main line, the gates), the notes, the review's number, "Approve the code" with notes,
  "Bring up to date first", "Review it as it is" and the attention kind for a code asked again [128] to [130]; Approve
  the code's threshold for asking again after the merge in the approval's definition [130]; and `meta.json`, with the
  source "Kept by forge", among what a hook's Context or Reads may add, for which it takes 5.H's lines [131].
- Owns: as 1.F and 1.G, in this stage; Gaia's `apps/gaia/page/board/shell/WaitingOnUser*`.
- Done when: each addition has its mapper, its registry entry and its recording; the endpoint
  `tickets/{ticketId}/documents` is gone or serves nothing the artifacts endpoint lacks.

**5.F Gaia: approvals** (build)

- Goal: PD10, PD11, PD21, PD22, PD25; TK1, TK3, TK4, TK7, TK9 to TK11, TK13; ED3, ED7. PD22 has the field "Asked again
  after the merge" [130]. PD22's switch of the second review and TK12 are drawn for later and not built [128]: the
  dialog leaves the switch out until people have an identity.
- Owns: the ticket page's approval and the approval dialogs; the editor's use for a ticket's artifact under
  `apps/gaia/page/board/views/documents/`; the controls of today's merge accept and update, which move to the approval
  of the code: in `apps/gaia/page/board/views/detail-panel/` the files `DetailControls.tsx`, `DetailControlsModel.ts`,
  `TicketMoves.tsx` and `TicketOverviewModel.ts`, with their spec `DetailPanel.dom.tsx`, and the two files that name
  the accept, `apps/gaia/page/board/views/kanban/KanbanModel.ts` and `apps/gaia/page/views/attention/AttentionModel.ts`;
  the menu of the list control in a hook's dialog, which is 4.G's in stage 4, for 5.H's line; in this stage
  `pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts`. The waiting list's Accept is 5.E's, with
  `WaitingOnUser*`.
- Decisions: [33], [70], [80], [88], [95], [102], [117], [128], [129], [130], [131].
- Done when: each control of spec: "Approvals" and "A ticket at an approval" does what its table says; one button signs
  all files still open; a file whose version changed while the screen was open is shown as not signed off; the editor
  shows what changed since the version signed off, and opens an artifact past its step read only unless the ticket is
  rewound to it [127]; the approval of the code shows no approval bar before it starts, keeps the notes field
  optional, has one control that approves, which is never disabled, and offers "Bring up to date first" and "Review
  it as it is" only where the branch is behind (spec: "A ticket at the approval of the code"); no screen offers
  today's Accept or "Update branch" beside it; a hook's "Add context" and "Choose an artifact" menus end with
  `meta.json`, "Kept by forge", and a step's and an approval's menus do not (spec: "The list control").

### Stage 6. Forge's own steps, instructions and gates

A person notices: each step's agent, context and files can be set; a board can change an agent's instructions.

End to end: a default spec in which a board's copy of the builder's instructions reaches the builder's launch, a red
build gate returns the work at most its count, and a gate step set to halt waits for User. 6.C owns it.

**6.A Instructions** (design, then build; needs D10)

- Goal: defaults installed as `.forge/agents/<name>.md`; one document per agent; the constitution as context; a copy
  under `forge/agents/` with its origin; the comparison with a changed default; the file names read from the
  instructions.
- Owns: `apps/forge/src/services/hephaestus/InstructionFiles.ts`, `apps/forge/cli/InstalledFiles.ts`,
  `apps/forge/cli/adoption/`, `apps/forge/resources/templates/`, `apps/forge/resources/prompts/BuiltInBrief*.md`,
  `apps/forge/cli/constants/InstallVersion.ts`, `.claude/rules/skills.md`.
- Decisions: [19], [83], [85], [87], [99], [124]. The default instruction files it writes for the builder, the
  reviewer and the second reviewer name no hand-over and no review account, and ask for no file of their own [124].
- Done when: a launch reads a board's copy from the main line and forge's default from `.forge/agents/`, never from a
  ticket's branch or worktree; removing a copy puts the agent back on the default;
  `apps/forge/cli/InstalledSurface.spec.ts` holds the new surface; no default instruction file names a hand-over or
  a review file; the install recording is taken again.

**6.B Agent steps** (build; needs B5, A3, D20)

- Goal: Context, Delivers, the bound in turns, "How the plan is made", the re-review threshold, per step. From here
  on an agent of a step gets what its Context names and nothing else [16], so the default Context of the builder and
  the reviewers, with or without the ticket's own document, is as D20 settles.
- Owns: in this stage `Pipeline.ts` with its validation; `apps/forge/src/services/hephaestus/LaunchSettings.ts`,
  `AgentChildLaunch.ts`, `JobTicketDocuments.ts`, `apps/forge/src/shared/constants/DispatchProtocol.ts`. It takes 6.C's
  lines for `Pipeline.ts`.
- Decisions: [20], [39], [53], [55], [91], [96], [106].
- Done when: a step's agent launches with the model, effort, context and bound in turns that the record holds; no
  prompt states a budget of calls; a bound under 1 is refused and one over 200 only warns; the plan is made alone or in
  a conversation, as the board says.

**6.C Gate steps and prepare steps** (build; needs D2, D12)

- Goal: a switch per gate step; the count or "halts for you"; the merge train's switch; prepare steps; the typical time
  and red count over 30 runs; the benchmark.
- Owns: `apps/forge/src/services/lifecycle/GateRun.ts`, `apps/forge/src/services/hephaestus/GateSettlement.ts`,
  `MergedTreeGating.ts`, `GateProfiling.ts`, `JobPreparation.ts`, `apps/forge/src/shared/constants/LifecycleLimits.ts`,
  `HephaestusLimits.ts` beside it for D2, and `apps/forge/src/services/hephaestus/JobLines.ts` for the bound of a gate
  line;
  in this stage `Playbook.ts` and `Board.ts`; the stage's "End to end" spec with its twin and `DrivePassHarness.ts`.
  For `Pipeline.ts` it hands its lines to 6.B.
- Decisions: [52], [53], [90], [107], [108], [114], [121].
- Done when: each gate step has its switch and its count or "halts for you"; a red gate returns the work to the agent
  of [53]; the Gates panel's typical time and red count are read from the last 30 runs, and from the benchmark before
  any run; "Re-review after a conflict" is off when Review is off; a prepare step runs as D12 settles; the stage's
  "End to end" spec passes on the merged work of 6.A and 6.B.

**6.D Board artifacts in the draft** (build)

- Goal: the constitution and a board's instructions edited in the draft with the pipeline agent beside them, and
  committed by the update.
- Owns: `apps/forge/src/services/hephaestus/PipelineAgentSessions.ts`,
  `apps/forge/src/domain/tracker-model/PipelineSetupConstitutions.ts`; in this stage the draft's edit files, the
  command files and the log's types.
- Decisions: [92], [112], [118].
- Done when: an edit of the constitution or of a copy lives in the draft and reaches the repository only by "Update
  pipeline", in one commit with the new version; forge's default opens read only, with no agent beside it.

**6.E Contract and Gaia's server** (build)

- Adds: the list of a board document's versions and one version's content, read from the main line [134], [136]; an
  agent step's fields (context, Delivers, the bound); a default, a copy, the default it was copied from and
  the comparison of the two; the board artifacts with path, version and who uses each; the gates' statistics over 30
  runs and the benchmark; prepare steps; the command kinds that copy and remove instructions, edit a board artifact in
  the draft, and edit a gate step, a gate and a prepare step.
- Owns: as 1.F and 1.G, in this stage.
- Done when: each addition has its mapper, its registry entry and its recording.

**6.F Gaia: steps, gates, panels, editors** (build; three packages in parallel worktrees)

- Steps: PD4 to PD7, PD17 to PD20, PD30; Details and PE12. Owns `dialogs/steps/`, and in this stage the files all
  three need: `pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts` and the shared frame of `dialogs/`. The other
  two hand it their lines.
- Gates: PD8, PD9, PD12 to PD14, PD23, PD24, PD31 to PD33; the Gates panel PV4, PE9, PE13. Owns `dialogs/gates/` and
  `panels/gates/`.
- Board artifacts and editors: PV7, PE14, PE15; ED1, ED2, ED4, ED5, ED6, ED8; the earlier versions of a board
  document, read only, which no artboard draws (spec: "The editor bar") [136]. Owns `panels/board-artifacts/` and the
  editor's uses for instructions and the constitution under `apps/gaia/page/board/views/documents/`.
- Decisions: [85], [88], [90], [99], [108], [112], [114], [118], [120], [121].
- Done when, for each of the three: each control of its sections of the specification does what its table says, each
  of its states without an artboard is covered, and its screens paint in both themes.

### Stage 7. Reopening

Not built in this run. [127] gives rewinding no screen for now: forge's command that reopens a ticket, `ticket reopen`,
is all there is, and it stays as it is. A control in Gaia that picks the step to rewind to is a later round (section 1),
and with it go the command behind that control, what a rewind does to the later phases that update in order [15], the
halted build and User's choice between resuming and starting fresh, and the reopening of an accepted artifact until its
ticket enters the merge queue [41]. Stages 2 and 5 still build the refusals of a change past its step and the state of a
rewound ticket (2.A, 2.D, 2.B, 5.B, 5.D, 5.F), for that round to use; in this run nothing sets that state, and every
change to an artifact past its step is refused.

### Stage 8. Setting up a board

A person notices: a new board is set up in six steps and extended without editing a file.

End to end: a default spec that walks a setup from an empty board to "Apply pipeline", which makes one commit and
version 1, and one that comes back to a setup left at its third step. 8.C owns both.

**8.A The setup record** (build)

- Goal: six steps; Continue by [94]; coming back to the step left; the draft of [92]; the choice of agent behind
  Billing. The draft, its edits and "Update pipeline" are stage 1's; this package changes only what is the setup's own.
- Owns: `apps/forge/src/domain/tracker-model/PipelineSetups.ts`,
  `apps/forge/src/adapters/pipeline/PipelineSetupFile.ts`, `ConstitutionSourcesFile.ts`,
  `apps/forge/src/services/control/PipelineSetupControls.ts`; in this stage `Board.ts`, the command files and the
  draft's edit files, of which it changes the steps of `@types/PipelineSetup.ts` and the setup's payloads in
  `SetupPayloadSchemas.ts`; the setup record's problems, `@types/PipelineSetupProblem.ts`, and in
  `apps/forge/src/adapters/pipeline/` `PipelineSetupProblemWording.ts`, `PipelineCheckProblemWording.ts` and
  `FrozenPipelineSetupProblems.json` with its frozen spec (1.C's in stage 1).
- Decisions: [82], [86], [89], [92], [94], [113], [117]; needs D11 for the `advise` mode.
- Done when: the record walks Billing, Research, Entities only where research finds several apps or packages,
  Constitution, Pipeline and Apply; it has no step for agents and no sources; Continue follows [94]; an unfinished
  setup opens at the step it was left on.

**8.B The pipeline agent** (build; needs D20)

- Goal: the skill and the step prompts propose the route, gates, hooks, Delivers and approvals; the benchmark; its
  questions with a subject. They no longer state what section 2 lists as outdated: the step `design`, the commit of
  `CONSTITUTION.md`, the SOURCES ticks, the approvals as four switches.
- Owns: `apps/forge/skills/agent-pipeline/SKILL.md`, `apps/forge/resources/prompts/PipelineAgent*.md`,
  `.claude/rules/skills.md`, `apps/forge/cli/constants/InstallVersion.ts`, and in this stage
  `apps/forge/src/domain/tracker-model/constants/PipelineDefaults.ts`, which holds the pipeline a setup starts from.
- Decisions: [42], [67], [75], [82], [89], [90], [102], [124], [125], [126]. New text in ASD-STE100. The proposed
  pipeline carries the defaults of [124] to [126]: an empty Delivers for the builder, the reviewer and the second
  reviewer, the reviewers' Context without the builder's or an earlier reviewer's files, and Approve the code with
  the ticket's own document in "You also see". Whether the builder's and the reviewers' Context holds the ticket's
  own document is D20.
- Done when: the skill names the step Pipeline and `forge/constitution.md`, no source, and the approvals as lists of
  files; a spec over the pipeline that a setup starts from, on each route, finds an empty Delivers for the builder, the
  reviewer and the second reviewer, no file of the builder or of an earlier reviewer in a reviewer's Context, the
  ticket's own document in their Context as D20 settles, Approve the code's threshold for asking again after the merge
  at the value of Airlock merge's re-review threshold, and under "You also see" of Approve the code `spec.md`, or
  `ticket.md` on the route "Single ticket"; the skill tells the pipeline agent to propose none of these files unless
  User asks for one; `apps/forge/cli/InstalledSurface.spec.ts` holds; `INSTALL_VERSION` is raised and the install
  recording taken again.

**8.C Apply** (build)

- Goal: one commit of the listed files and version 1; the two refusals of spec: "Apply"; applying on a main line that
  moved.
- Owns: the setup's own part of `apps/forge/src/domain/tracker-model/PipelineSetupApplies.ts`; in this stage the log's
  types; the stage's two "End to end" specs with their twins and `DrivePassHarness.ts`.
- Decisions: [82], [89], [92], [122].
- Done when: Apply makes one commit of exactly the files it listed and stores version 1; each of the two refusals shows
  after the attempt; on a main line that moved, forge applies on the new main line by itself; the pipeline agent has no
  part in it; the stage's two "End to end" specs pass on the merged work of 8.A.

**8.D Contract and Gaia's server** (build)

- Adds: the setup record with its six steps, what holds back Continue, the step to come back to, and what Apply will
  commit and where tickets are kept; the monitor's `pipeline` reading with the new number of steps; the command kinds
  of the setup, with the choice of agent behind Billing.
- Owns: as 1.F and 1.G, in this stage; `apps/gaia/docs/forge-requirements.md`, V14 and V16, the monitor's
  requirement.
- Done when: each addition has its mapper, its registry entry and its recording.

**8.E Gaia: the setup** (build; two packages)

- The frame and steps 1 to 4: SU1 to SU4 and their states. Owns `apps/gaia/page/board/shell/SetupStepBar.tsx`,
  `apps/gaia/page/views/forge/`, `apps/gaia/page/board/shell/HeaderModel.ts` (`setupStepsOf`), the setup-step functions
  of `PipelineViewModel.ts` (`setupStepsOf`, `stepPositionTextOf`), the files of steps 1 to 4 in
  `apps/gaia/page/board/views/pipeline/setup/`, and in this
  stage `pipeline.css`, `ArtboardScreens.tsx`, `PipelineFixture.ts`, for which it takes the other package's lines.
- Steps 5 and 6: SU5 to SU6 and their states; SU7. Owns the files of steps 5 and 6 in the same folder, and hands the
  frame's package its lines for the three shared files.
- Decisions: [82], [86], [89], [94], [113], [117], [122]; no Entities step until the monorepo round [139].
- Done when: each control of spec: "Setting up a board" does what its table says; the pipeline step is the edit screen
  with the tag "Proposed" and no version tag; "Back" is disabled while a pipeline is applied; coming back to an
  unfinished setup opens the step left.

### Stage 9. Closing

**9.A Remove what was replaced** (mechanical): the older pipeline view with forge's flow graph behind it
(`apps/forge/src/services/render/PipelineFlowGraph.ts`, the flow documents of the contract and Gaia's `flow/` folder),
the sources, the older stores and defaults, and every type, command and fixture that nothing reads. Done when a search
finds no reader of a removed thing and `bun run verify` is green.

**9.B Documents and rules** (mechanical): `apps/forge/docs/cli.md`, `glossary.md`, `reference/hephaestus-api.md`,
`reference/refusals.md`, `concepts/`; `apps/gaia/docs/design/screens.md`, `board.md`, `README.md` (the row of
`pipeline.md`), `pipeline.md` (its "Built in" and "Held by" lines, "Not built yet" removed, `review-dark.md` corrected
to `dark-mapping.md`, and each open point the owner has answered taken out of "Open, for the owner"), `contracts.md`,
`forge-requirements.md`; `.claude/rules/forge.md`, `gaia.md` (rules 7 and 10), `skills.md`;
`docs/monorepo/context-pipeline.md` sections 1 and 3 to 11 and the storage paragraph of
`docs/monorepo/hephaestus-talos.md` made true. Done when no statement that section 2 of this handoff lists as outdated
is still in a tracked document.

**9.C Versions and recordings** (mechanical): the system version, `INSTALL_VERSION`, the Talos protocol, Gaia's
versions; every recording; the root's verify. Done when no recording is stamped `authored` and the supported-forge
check gives no warning.

**9.D The by-eye pass** (review): every painted screen in both themes against its artboard; each difference built to the
design or argued and listed under spec: "Deviations from the guidelines". Done when every mark of the specification has
a painted screen in both themes and the list of deviations is complete.

## 8. Rules of the house

An implementing session breaks these first. Each is binding.

**Verifying.**

- Verify at the root: `bun install --frozen-lockfile`, then `bun run verify`. The root never runs `bun test`. `bun run
  verify:forge` and `bun run verify:gaia` run one app and the packages it depends on (`CLAUDE.md`).
- After any TypeScript change run the project's own type-check script, never ad-hoc `tsc` flags. Never add to or change
  a `package.json` to make a check pass.
- The root has no `record` and no `verify:integration` script; both are an app's own. `cd apps/forge && bun run
  verify:integration` runs every `*.integration.spec.ts`, which `bun run verify` leaves out, and runs only when a
  person asks (`.claude/rules/forge.md`, "Verify").
- A changed boundary is recorded again in its app's folder, and the recording is part of the change: `cd apps/forge &&
  bun run record <boundary>`; for Gaia's forge recordings `cd apps/gaia && GAIA_RECORDING_FORGE_PROGRAM=<this
  repository's apps/forge/agent-progress.ts> bun run record <name>`, through `apps/gaia/src/testing/ScratchForge.ts`. A
  recording stamped `authored` fails verify (`.claude/rules/gaia.md`, "Boundaries").
- A workspace that imports another declares it in its `package.json` at `workspace:^`; a package imports nothing from
  `apps/` (`CLAUDE.md`).
- The turbo cache is one folder, turbo's default in the main checkout, which every worktree uses: no `cacheDir`,
  `--cache-dir` or `TURBO_CACHE_DIR`. A check that reads the machine belongs in the uncached `check` task (`CLAUDE.md`).
- No spec waits a fixed time, starts a real agent, opens a page or leaves anything behind.

**The real home and running forge.**

- Never read or write `~/.forge-monitor` or `~/.gaia`. Nobody runs a forge verb in this checkout or talks to a running
  forge. The CLI under development runs only in a scratch repository, and Gaia's recordings only through the scratch
  forge (`CLAUDE.md`; `.claude/rules/forge.md`, "Command surface").
- No forge tracks this repository: nobody runs `init`, `update` or `clear` here.

**Code.**

- The owner's conventions, `~/coding-conventions-new.md`, are the rules of all code. Read them and the rule file of an
  area before changing it.
- Every identifier has a full, descriptive name, with no abbreviation; only a loop index and a sort comparator's pair
  are one letter. Everything is English.
- Code documents itself: an inline comment is one or two lines, no comment runs past five, and none names a ticket, a
  question, a plan section or an artboard (`CommentRuns.spec.ts` in both apps). No TODO; agreed work that waits goes in
  a backlog document.
- Import direction, no barrels, hoisting only on a second consumer, one purpose per file, a util object with at least
  two members, no `new Error(` in shipping code, a verdict from a decider and a typed refusal from the Board
  (`.claude/rules/forge.md`).
- A new package is an architectural decision taken before the work; a builder never introduces one. No package for one
  consumer.
- Before changing code that wraps a library, read the pinned version's source or types in `node_modules`.
- Forge names no client: nothing in `apps/forge` or `packages/forge-contracts` says Gaia. The page imports no forge code
  and no `forge-contracts` type.
- User runs no command: a sentence the API or a screen shows names no command line, flag or client; Gaia shows a forge's
  refusal as the forge's own sentence.
- Colour lives only in tokens, in a light and a dark value; a variant is a `data-*` attribute; the board's classes are
  `board-`; Gaia's stylesheets redefine no library token. Text pairs hold 4.5:1, with the primary button at 3:1 as the
  one exception today (`.claude/rules/gaia.md`, rule 10); the count pill's orange number is the second, argued and
  accepted in [98]. It enters `apps/gaia/architecture/StyleContract.spec.ts` with 1.H, and the rule with 1.G on the
  line 1.H hands it.
- Every component the design-system library exports has a Storybook story:
  `apps/gaia/page/lib/design-system/architecture/StoryCoverage.spec.ts` holds a story per component of the interface
  file (`.claude/rules/design-system.md`). This binds any part 1.H adds to the library.
- New tickets, agent prompts, skills, briefs and templates are written in ASD-STE100; existing text is not rewritten.
- A change that makes a rule untrue updates the rule file in the same change.

**Design.**

- A screen is built to `apps/gaia/docs/design/pipeline.md`. A screen that differs from its design may stay only as a
  deviation that is argued and listed in that document.
- The design rules hold in both themes: orange is work, what waits on User and the one primary button of an area;
  crimson is a failure only; a dot, edge or tint stands beside its word (`.claude/rules/gaia.md`, rule 12), with the
  pipeline's own deviations of [60], [61] and [98].
- Low cognitive load: an overview first, details folded away, learn-once text in the help panel and not on the screens.
- In a design talk, argue and discuss first; draw only afterwards.

**Git.**

- Commit only when the owner asks. The one standing yes the run asks for is for commits on its own package branches
  (section 0); nothing else is committed without a new ask. One plain subject line, written as a person would, with no
  padded body.
- No AI attribution of any kind: no co-author line, no "generated with". Never `--no-verify`.
- Worktrees live in `.claude/worktrees/<name>`; evidence, screenshots and probes in `.claude/.evidence/` of the main
  checkout. Both are ignored by git; never a folder beside the repository.
- Never a bare `git stash`: the stash is shared with every worktree.

**Working with the owner.**

- The owner answers how the system behaves; the run decides the mechanics: where code lives, version numbers, stored
  formats, recordings. Ask only what changes the answer and is not already in the documents, and ask before committing
  to a recommendation.
- In a question, an option or a button, write "User" and "Claude", never "you" and "I".
- Say plainly when a comment's premise is wrong.
- Do exactly the requested step and stop; propose anything wider as a follow-up. When a message orders several steps,
  finish and confirm each before a summary or a handoff.

**Subagents.**

- Every subagent is `opus`, set explicitly on every call, also inside a workflow. Never `sonnet`. A model above `opus`
  only when the owner says so.
- Effort `medium` by default; `low` for a very simple task; `high` only for hard, calculation-heavy or subtle work,
  strategy and security review.
- `haiku` only for a simple lookup whose target is named.
- Delegate what gains from parallel work or a separate context; never repeat a subagent's research in the main thread;
  cap a report's length when a summary is enough.

## 9. Open questions and known contradictions

Every row below is open: a question for the owner, a reading that stands until the owner confirms it, or, in D21, a
contradiction in older text that is decided and still to be corrected there. Ask the owner; do not invent. What the
owner has settled has no row any more and is named in a line under its table, so that a reference to its number
still finds it; a part of a row that is settled says so in the row. "Blocks" names the first stage that cannot start
without the answer.

### A. Open in the specification (spec: "Open, for the owner")

| # | Question | Blocks |
| --- | --- | --- |
| A2 | The runner card "Script" of a hook: should it read "CLI" or "Command"? | 4 |
| A3 | "Add context" offers only artifacts delivered before the step: should it also offer a markdown file from the repository? | 6 |
| A4 | The names in an open Artifacts row in view mode are links, but view mode has no dialogs: do they open the dialog read only, fold open that row's Details, or become plain text? | 2 |
| A5 | Four dark colour points, E2, E6, E8, E9 (`apps/gaia/docs/design/dark-mapping.md`, "Held for the owner"; the specification's open point 6 cites `review-dark.md` for them, a file that does not exist) | none; build the mapping, once D18 says where |

### B. The run's own or drawn, to confirm with the owner

Each of these binds the build as written, and none is the owner's own decision yet (section 2, "The order of
authority").

| # | What stands until the owner says otherwise | Decision |
| --- | --- | --- |
| B2 | "May change the code" is not offered to a hook after the merge | [116] |
| B3 | The panel is named "Board artifacts"; the owner said "global artifacts" | [118] |
| B4 | A rollback is recorded as a new version | [110] |
| B5 | Spec and Ticket get "How the spec is made" and "How the ticket is made" | [39] names the plan only |
| B6 | Decisions 90 and 92 to 96 as a whole: one gate is one command defined once; one draft and one commit; Continue's rule; findings only to the maker, which since [128] leaves out the approval of the code, where nothing is sent back; refusals in place. Not asked: [91], the owner's by its own text, and [93], confirmed by [97] | [90], [92], [94], [95], [96] |
| B7 | "Reads" as the word for a script's list | [87] |
| B8 | Nothing that exists has to be kept; a board with the plan off and no hook is held against a frozen table of today's git calls and statuses | [46], [47] |
| B9 | A step's and a hook's dialog edit Delivers and what is read; an approval's dialog has "You must sign off" and "You also see"; the Artifacts panel edits none of it and links to the dialog that does; view mode shows the same, read only | [79], as changed by [87], [90], [118] |
| B10 | A ticket at an approval asks for each file of "You must sign off" by itself, one button signs all that are still open, and the ticket goes on when each is signed off. [102] confirms the two lists, not this | [80] |
| B11 | Where tickets' artifacts are stored is one setting, "Stored in", that lists what is installed on the machine; choosing another on a board that has tickets asks once. [100] answered its open parts | [81] |
| B12 | What [86], [89] and [94] left of the setup: six steps with one question each; the step names take the place of the forge's tabs; the pipeline step is the edit screen with the tag "Proposed"; the agent's panel beside every step but Apply; Apply names what it commits and where tickets are kept | [82] |
| B15 | The screen shows how far the branch is behind the main line ("3 commits behind `main`"); where the Review phase is off, bringing it up to date runs the build's gates | [129] |
| B16 | The threshold for asking again after the merge starts at the value of "Re-review after a conflict", and the person is shown what changed since their sign-off. Settled by [130]: the code is asked again only for a change over the lines the board sets, not for any change however small | [130] |
| B17 | The meta file of [131] is the ticket's `meta.json` of [75], the file that also holds the sign-offs | [131], [75] |
| B19 | A commit is recorded at the start and the end of each step that can change the code | [131] |
| B20 | Forge keeps every recorded commit reachable after the branch is merged or removed; the mechanic, a ref per recorded commit, is to be designed | [131] |

B1, B13, B14 and B18 are settled by the owner and gone: the merge's gates run at the Airlock under "Run merge gates"
[114]; every review of the code has its notes file, empty or not [128]; the second review by another person is not built
now, its switch included, and waits for people to have an identity [128]; and forge delivers a meta file next to the
ticket, adds to it as the steps pass, and a hook may be given it [131]. What [131] itself marks as the run's own stays
open in B17, B19 and B20.

Of the other drawn decisions, [83] is changed by [85] and its open part is question D10, and [84] is deferred by [101].

### C. Disagreements still on the screens

Where the screens and a decision differ, the decision is built until the owner answers (section 2, "The order of
authority").

| # | The screens | The decisions |
| --- | --- | --- |
| C1 | Spec and Ticket have "How it is made" (the designers' rule 11.3) | [39] names the plan only; the same as B5 |
| C2 | The hook point reads "after Approve the code" | [50]: "after your review" |
| C3 | The hook a refused move returned to carries a 2 px crimson ring, "the move failed", which the specification lists among its own deviations (spec: "Moving a hook", "Deviations from the guidelines"; `.hookbox.returned` in the dark mapping) | [61]: selection takes `--signal`, and names "the hook a refused move returned to". Build the orange of [61] until the owner answers |
| C5 | In view mode the names in an open Artifacts row are links to edit dialogs | View mode has no dialogs; the same as A4 |
| C6 | Two entries of Delivers "may not match the same name, in one dialog or across the pipeline", cited to [66]; the dialog refuses "`notes-final.md` also matches `notes-*.md`" (spec: "Names and limits", "Refusals") | [63]: "a file belongs to the first pattern it matches", so the entries of one list may overlap; [66] refuses only a name another step or hook delivered. Build [63] within one list. Also open: how two entries with `*` of different steps are compared, such as `*.md` of a hook against `plan.md`: at "Update pipeline", or only at the hand-over |
| C7 | "At least one" and "Any number" each take an optional "at most"; an empty one means no limit (spec: "Delivers") | [63]: "exactly one, at least one, or any number up to a limit the entry sets": a limit for "any number" only, and always one. The record can hold both forms; confirm the screens' |
| C8 | On the route "Single ticket" the first hook point is "after the ticket step" | [50]: on a route without a spec it is "after the ticket", the name the hook point before the build has too. Confirm the screens' name |

C4 is settled by the owner and gone: [124] to [126] agree with the screens, which draw no builder's or reviewer's
file at all and give Re-review's Context none.

### D. Found while this handoff was written

| # | The contradiction or gap | Blocks |
| --- | --- | --- |
| D2 | **A line's time limit.** [52] and [90] say a gate has no time limit of its own in use. [55] binds "a command in time" and exempts only a gate's checks, one by one. The code stops every install, prepare and gate line after 15 minutes (`LINE_TIME_BOUND_MILLISECONDS`), by decisions 29, 36 and 37 of `docs/monorepo/hephaestus-talos.md`. Three answers are needed, apart: is the stop of a gate line removed; may a gate step as a whole keep a bound, or a safety stop that no screen shows; and what bounds a prepare step, which [55] binds in time and no decision exempts ([108] names no bound) | 1 |
| D3 | **Counts at the Ticket phase's hook points.** A no where no code exists returns the ticket to draft for User [53]; that is settled, after the plan too. Open: what "returns the work, at most N times" and parking mean at the three hook points of the Ticket phase, where the return goes to User and to no agent | 4 |
| D4 | **Where a ticket lives.** Today a ticket is the file `.forge/tickets/<id>-<slug>.md`, frontmatter and body, and its documents are in `.forge/ticket-documents/`. [75] puts a ticket's artifacts in `.forge/tickets/<ticket number>/`; the screens have the Ticket step deliver `ticket.md`. Does the body become that artifact, with the rest in the board store [78]? [123] settles that nothing is appended to it and only its own agent writes it. Then [24]'s version of a ticket is that file's, and editing it from Gaia [77] is the new command of section 6. Also: `forge/` is "at the repository's root" [75]; where is it for a tracker in a folder, and for several trackers in one repository (`docs/monorepo/design.md`, Part B)? | 1 |
| D5 | **Groups.** [37] and section 7 speak of a group and its release. Forge has tracks. Read "delivered" as today's code has it: a track ticket is delivered when its track's Merge to main lands? | 4 |
| D7 | **"May change the code" before the build.** The switch is drawn for a hook after the plan, where no worktree and no commit exist. Is it offered only from "after the build" on? Section 10's "a separate agent cannot write tests before the build" would then still hold | 4 |
| D8 | **Board artifacts and sign-offs.** [71] lets a board artifact need a sign-off and [75] names a sign-off record in `forge/`; no screen and no decision says who asks for it or when. Also open from [83]: the file name of a hook's own instructions, when names may repeat [103] | 2 |
| D9 | **The frame for an HTML artifact.** [62] lets it carry scripts; [70] lets it reach neither Gaia nor the network. The existing frame runs no script and shares the page's origin. Is a frame like the diagram frame meant: scripts on, an opaque origin, a policy with no network? It would be the second frame with a policy of its own (`.claude/rules/gaia.md`, rule 7) | 2 |
| D10 | **Which agents get instructions, and under which name.** Today's nine roles with instructions are product owner, spec agent, plan agent, builder, reviewer, re-reviewer, conflict re-reviewer, pipeline agent and Assistant; a job has a tenth role, the effect reader, with a fixed prompt and no brief (D11 asks whether effect readings stay). The screens name Spec, Ticket, Plan, Builder, Reviewer and Re-review. The conflict re-reviewer of Airlock merge, the product owner's intake, the pipeline agent, the Assistant and the effect reader have no row | 1 |
| D11 | **Behaviour that exists and that no decision or screen names.** The reading rule `if-person-approved`; a plan that is "out of date" against its spec; effect readings; the approver `pipeline` when a review is off; the pipeline check that runs changed gates twice; Undo of one edit and the change list; "Resume the board" at Apply; the `advise` mode; "View stored pipeline". Kept, or removed? | 5, 8 |
| D12 | **"Once per worktree."** [108] runs a prepare step once per worktree. Today it runs when a job's worktree is made and again at the head of a gate run. What is meant for the merged tree in the Airlock? | 6 |
| D13 | **The board's artifacts and the storage adapter.** [73] gives an adapter two scopes, the board and one ticket, and [75] has the adapter on files keep `forge/`. [100] makes the choice of storage a choice for tickets' artifacts only. With another storage selected, who reads and writes `forge/` and the sign-off record in it: a board scope that only the adapter on files ever serves, or forge itself, with the adapter's contract holding the ticket scope alone? The answer says what a person who writes an adapter must build. Until then 2.B's port has the ticket scope only | 2 |
| D14 | **Forge's defaults.** The file names `spec.md`, `ticket.md`, `plan.md`, the bounds of 40 and 60 turns and a gate step's count of 3 are drawn as examples. Are they forge's defaults? The builder and the reviewers deliver no file by default [124]. Today's count is 2. How the machine lists installed storages [78] is not designed either; only "Files" is built | 1 |
| D15 | **Refusal 4 of [23] after [53].** "A hook set to return the work that reads nothing its phase delivered." The screens let a hook that reads the code land after the review. Does the code count as what Build and Review deliver? | 4 |
| D16 | **The CLI and versions.** The `gate` verbs write the pipeline directly today. Does each such write make a version, or go through the draft? A mechanic, but "Version N, applied by you" shows it | 1 |
| D17 | **Reopening is a rewind, and the rewind has no design.** [127] makes the reopening of an accepted artifact [15], [41] a rewind of the pipeline to the artifact's step, and makes that rewind the only way to change any artifact past its step, the ticket included [123]. Open, in the order the build needs them: (a) an artifact that no approval accepted, which [15] and [41] do not cover: is it rewound the same way, and until when; (b) what a rewind does to the artifacts that later steps delivered (are they at their step again, so that the step may deliver them anew, or withdrawn), to their sign-offs, and to a ticket that waits at a later hook or approval with no build running; (c) what rewinding the ticket's own step does to a committed ticket: today only `ticket unready` returns one to draft, and only before a job took it; (d) how "rewound to that step" goes with [15]'s later phases that update "and never a restart"; (e) is settled by [127]: rewinding gets no screen for now, and `ticket reopen` stays the only rewind. (a) to (c) shape the state that 2.A designs, (b) also for what `ticket reopen` does to it; (d) waits for the later round of a control that picks the step (section 1, stage 7) | 2 |
| D18 | **Where the dark mapping's values go.** `dark-mapping.md` gives dark values for tokens the design-system library already has, with other values (`--bg` #202020 against #101318, `--link` #ff7a2e against #ffa46e, the success and failure tones), a light `--err-tint` that differs, an `--overlay` that is a popover's ground where the library's is the scrim, and names the repository lacks (the table of 4.3). Do these values become the library's dark theme, for all of Gaia and every board view, or are they tokens of the pipeline's screens alone, beside a board that stays on the library's dark theme? | 1 |
| D19 | **The colour guidelines.** [60], [61] and [98] change "the colour guidelines" (FC2, the token table, section 0.1), and [98] has the phase bar and wash values "entered in the guidelines as drawn". The guidelines are an untracked file in the evidence folder (section 2). Does the owner want them tracked, or does `apps/gaia/docs/design/components.md` take the phase tokens, the change of FC2 and the count pill's exception? | 1 |
| D20 | **The ticket's own document in the Context of the builder and the reviewers.** [125] gives a reviewer the plan, the test criteria, the constitution and the code, and the screens give the builder `plan.md` and `constitution.md`. Neither names `ticket.md` or `spec.md`. On the route "Single ticket", the route of a new board [42], there is no plan and no test criteria, so by [16] the builder and the reviewers would get the constitution and the code only, while the reviewer accounts for the Acceptance. Today both get the ticket. Does the pipeline forge proposes put `ticket.md` in their Context on "Single ticket", and `spec.md` on "Spec, then plan"? | 6 |
| D21 | **The approval of the code against older text.** [128] says nothing a person does in it calls a builder or a reviewer back; [95] sends findings on the code to the builder, `context-pipeline.md` section 3 ("Sign-offs") lists "sends findings to the builder" among what a person does before accept, and [22] and [51] keep merge approval's behaviour of today, whose accept refuses a stale green and a predicted conflict. [128] to [130] are later and win; 3.15 lists what they replace, and the older text is to be corrected. What [128] to [130] leave undecided is D22 to D25 | 5 |
| D22 | **A person's commits and the gates.** Today a commit on a queued branch makes its green stale, the branch is gated again and a red goes back to an agent (`StaleGreenRegates.ts`). [128] calls nobody back and adds no step, so as written a ticket at the approval of the code, or approved, is not gated again for the person's commits: they meet the merge gates at the Airlock and no other. To confirm: that reading. To answer: with "Run merge gates" off [114], may a person's commit that no gate saw land on the main line, or does approving then gate the commit taken first, with which gates, and what does a red do when no agent is called? And what does a green that a change of the gates themselves made stale do to a ticket that waits at this approval? | 5 |
| D23 | **The wait when the code is asked again.** Today an agent's fix of a conflict lands inside the Airlock's slot. [130] puts the code before the person again after the merge gates, and that wait may take hours. Does the Airlock keep the target's merge slot meanwhile, which holds up the merge of every other ticket, or give it up, and where does the ticket then stand in the order of merging [22]? After the new sign-off: does the signed tree land as it is where the main line did not move; where it moved, is it merged and gated again, which can end in a conflict, an agent's fix and a third review? Does a person who changes the code at this review meet the merge gates again? Do the hooks "after your review" [36] run again? | 5 |
| D24 | **Where the person reviews, and what approving takes.** [128] has the person change the code "with their own tools, on the ticket's branch", and forge take the latest commit of that branch. Forge keeps the branch checked out in its own ticket worktree, and git checks a branch out in one worktree only. Does the person work in forge's worktree (the screens show the branch's name and no path), or does forge free the branch for the approval? What does approving do when that worktree holds uncommitted work, and when the branch was rebased, amended or reset, so that the commit taken does not descend from the commit the gates passed: refuse, warn or take it? | 5 |
| D25 | **The other outcomes of "Bring up to date first".** [129] and the screens give only the path on which the gates pass. Open: what a red gate after the agent's merge does, against which count (the gate step's [52] or another) and when the ticket parks; what happens when the agent does not resolve the conflict, and when the run could not run; whether the approval then starts on the branch as it was, or the ticket leaves the merge queue as it does today after a failed update; whether "Re-review after a conflict" judges the agent's resolution here, as it does today in `merging-main`; whether the bring-up counts as a review round; what is merged for a ticket of a track, whose target is its track's branch and which waits for no accept today; and which gates run where "Run review gates" is off | 5 |
| D26 | **The meta file and the notes as artifacts that forge makes.** [131] makes `meta.json` an artifact that changes at every step, and [128] makes the notes an artifact that no step delivers. It never makes a hook run again [135], and only its latest state is kept [133]. A hook after the approval of the code may be given `code-approval-notes-N.md` as it may `meta.json` [137]. Both are listed beside the ticket's own document, on the ticket and in the Artifacts panel [138]. Settled: D26 is closed by [133], [135], [137] and [138]. | 2 |
| D27 | **Forge's other writes into a ticket.** Beside `## Handoff` and `## Review`, forge writes two things into a ticket's body: User's answer to a question that outlived its job, under `## Questions`, for the next agent; and a granted waiver, as `A<n>. Waived: <reason>` in the Acceptance, which the landing's check and every reader of the ticket then see. [123] ends both. Where does each go: into an artifact that forge delivers, beside the notes and the meta file, which an agent then gets only through its Context [16]; or into the log alone, with the answer in the next agent's message, and the waiver read from the record at the landing and shown on the ticket? | 2 |
| D28 | **A review that does not hold.** Today a reviewer's "does not hold" sends the ticket back to the builder with the newest `## Review` section, and the frozen table of [47] holds that move. [123] removes the section; [124] gives the reviewer no file by default; [16] lets a later phase get only what is in an artifact; [53] gives returned work, with its findings, to the agent with the most recent knowledge of the code, which after a review is the reviewer. Does the builder still take the work back, with the findings in the message that resumes it, read from the log's review record, as 2.F has it; or does the reviewer keep the work after its own no? | 2 |

D1 and A1 are settled by the owner and gone: today's entities, the Entities step and a proto-track's own gate set are
taken out in this run, and the monorepo round designs them again [139]. D4's part on trackers in a folder is settled by
the same decision: `forge/` sits at the tracker's own folder.

D6 is settled by the owner and gone: a pipeline version is independent of the content of the constitution and the
instructions [132].

Notes that are no question:

- "foundry" in [52] and "FOUNDRY 0.3" in `apps/gaia/docs/design/dark-mapping.md` are an older name of forge. The ticket
  id "FRG-142" and every file name, command and time on the screens are example content (spec, opening); forge's ticket
  ids are numbers.
- When a ticket is committed is settled: once the hooks after the spec and the approval that follows them have passed
  [35], and before the plan is made, since the planner reads the committed ticket [39]. [50] gave [35]'s hook point the
  name "after the spec" and moved nothing behind the plan's sign-off.
- The setup's tag "Proposed" is no disagreement: [82] names it, [113] removes only a version tag, and the specification
  draws both. It stands with the rest of [82] (B12).

## 10. How to start

### The first prompt

The start takes two turns, because a design may not rest on a question nobody has answered (section 7, "Rules of the
plan"). The first turn checks the base and ends with the questions, the two of section 0 at their top. The second
starts only after User's answers are decisions, and designs.

Paste this into the new session, in a checkout that holds the commit of section 0:

```
Implement forge's context pipeline in this repository. Start by reading, in this order and in full:
docs/monorepo/context-pipeline-handoff.md, then docs/monorepo/context-pipeline.md (section 2 is the final
word), then apps/gaia/docs/design/pipeline.md with dark-mapping.md, then CLAUDE.md, .claude/rules/*.md and
~/coding-conventions-new.md.

Work by the handoff's section 7, one stage at a time, as workflows of opus subagents (effort medium; high only
where a package says so). Do not write feature code yet. In this turn run the first two workflows of the
handoff's section 10, then stop with: the baseline's result, the drift found against the handoff, and the
questions for User, each with options and Claude's recommendation. The two things of the handoff's section 0
come first: whether this checkout holds the commit with the seven files (check it with git log yourself);
and whether Claude has a standing yes for commits on the run's own package branches. The blocking questions
come next. Until User has answered those two, work in this worktree only, cut no worktree and commit
nothing. Design nothing in this turn. The third workflow starts in a later turn, after User has answered
the blocking questions and each answer is written into docs/monorepo/context-pipeline.md section 2 as a
decision.

Never commit unless User asks. Never run a forge verb here and never touch ~/.forge-monitor or ~/.gaia.
Where the handoff, the decisions, the specification and the code disagree, the order of authority in the
handoff's section 2 decides; where nothing decides, ask User.
```

### The first three workflows

The first two run in the first turn; the third in the turn after User's answers.

1. **Understand and verify the base.** Run `bun install --frozen-lockfile` and `bun run verify` at the root and keep the
   result. Make the run's folder, `docs/monorepo/context-pipeline-implementation/`, with its `README.md` (0.D). In
   parallel, one reader per area checks this handoff against the code and reports only drift, each under 300 words:
   forge's pipeline and setup; forge's lifecycle (the Playbook, gates, the Airlock); ticket documents and their agents;
   Talos, launches, the Hatch and the commands; the contract package and the versions; Gaia's server; Gaia's pipeline
   view, editor and setup; the design system and the style contract. One more reader checks section 3 against decisions
   1 to 131, decision by decision. Output: packages 0.A and 0.D done, a corrected handoff, and the corrected row of
   `apps/gaia/docs/design/README.md` (section 0).
2. **The owner's questions.** From section 0, section 9 and the drift, build one list. The two things of section 0 come
   first. The blocking questions come next: D2, D4, D10, D14, D16, D18 and D19 for stage 1, and D8, D13, D17,
   D26 and D27 for the design of 2.A, with D28 for 2.F. Then the disagreements that shape the record (C6, C7), then the
   questions of the approval of the code, which 5.G's design waits for (B15, B16, D21 to D25), then the rest. Each is a
   question of behaviour with two to four options, what each option costs, and a recommendation. The turn ends here,
   with the list: no subagent asks User, and nothing is designed before the answers. When User has answered, write each
   answer into `docs/monorepo/context-pipeline.md` section 2 as a new decision, saying what it changes. Output: package
   0.B done, once the answers are recorded. 3. **Design stage 1 and stage 2** (only after 0.B). Two design subagents at
   high effort write the notes of 1.A (the record, its versions and its draft, with its three lists) and 2.A (storage
   and artifacts); a third writes the frozen table's plan of 0.C. Then two adversarial reviewers per note: one holds it
   against every decision and the specification's dialogs, one against the code and the rules of section 6. A note is
   done when each finding is fixed or answered. Output: the notes in `docs/monorepo/context-pipeline-implementation/`,
   and the cut of stage 1 into packages with the hot files' owners as section 7 names them, in worktrees only where
   section 0's standing yes was given.
