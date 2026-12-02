# 6.A Instructions: the design note

The design of package 6.A of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 6).
It settles what an agent's instructions are, where forge's defaults and a board's copies live, how a launch reads
them, how a copy records its origin, how a hook's own instructions are named, how the constitution becomes context, and
how the installed files move from `<data>/briefs/defaults/`. It writes no code.

Decisions: [16], [19], [71], [83], [85], [87], [99], [112], [118], [124], [132], [134], [142], [148], [153], [163]
(D8b), [169], [173], [177], [178], [179]. It designs against 2.A's note (`2A-storage-and-artifacts.md`), not against
today's ticket file, and against 1.A's record (`1A-pipeline-record.md` sections 3.3, 3.4 and 3.6). Where this note and
`docs/monorepo/context-pipeline.md` section 2 or the specification (`apps/gaia/docs/design/pipeline.md`) differ, they
are right and this note is corrected.

`<data>` is `PRODUCT_NAMES.DATA_FOLDER` (`.forge` for this build) and `forge/` is `BOARD_DOCUMENTS_FOLDER`
(`apps/forge/src/shared/constants/BoardDocuments.ts:7`), as 2.A section 3 has them.

## 1. The choices, in short

- **One document per agent** [87]. An agent's instructions are exactly one markdown file: forge's default, a board's
  copy, or a hook's own. No list of files, no `InstructionEntry`, no `default-brief` entries, no
  `DEFAULT_INSTRUCTIONS_OF_ROLE`. The re-review's default holds the reviewer's text and its own in one file.
- **Six agents have a default a board may copy** [142]: Spec, Ticket, Plan, Builder, Reviewer, Re-review. Their
  defaults are installed as `<data>/agents/<file>.md` and are replaced at each update. They are not in git [85].
- **A board's copy is `forge/agents/<file>.md`**, a committed board artifact. The launch reads it in place of the
  default [85]. The copy's origin, the default's text it was copied from, is committed beside it as
  `forge/agents/copied-from/<file>.md` [85], [99].
- **A hook's own instructions are `forge/agents/<hookId>.md`** (`hook-3.md`) [163] (D8b). Removing the hook leaves
  the file [177]. "Update pipeline" refuses an agent hook whose file does not exist yet [178].
- **Three agents keep forge's fixed instructions**: the product owner, the pipeline agent and the Assistant [142]. Their
  text is read from the program's `resources/` at each launch, is not installed, and is shown nowhere. Their model
  and effort are forge's constants; no record holds them [179].
- **The instructions are the craft; forge's launch message is the job.** An instructions document says how the agent
  does its work. The job's facts (ticket, branch, gates, the hand-over command, the report's shape, confinement) are in
  forge's launch message, read from the program, which no board can change. Forge fills nothing in an instructions
  document at launch.
- **The constitution is context, not instructions** [87]. It leaves the instructions reading. It reaches an agent only
  through a Context entry `{ kind: 'constitution' }`, as labelled data in its first message [19], [20] (1.A section
  3.4, 2.A section 6.3).
- **Instructions come from the main line or from the machine, never from a ticket** [19], [85]. A copy or a hook's
  own file is read at the main line's tip with git; a default is read from `<data>/agents/`. A branch, a worktree or a
  draft never feeds a launch.
- **The file names an agent is told to write** are read from one section of its instructions, "What you deliver"
  [87] (spec: "Delivers").
- **The move**: `init` and `update` write `<data>/agents/` and `<data>/default-constitution.md`, remove the files they
  wrote under `<data>/briefs/defaults/`, and `INSTALL_VERSION` rises once in stage 6, with both frozen tables of what
  is installed and the install recording taken again.

## 2. Where the files live

```
forge/                                    committed, written by forge alone through git (2.C) [75], [173]
  constitution.md                         the board's constitution (2.C)
  agents/
    <file>.md                             a board's copy of one of the six defaults [85]
    copied-from/<file>.md                 the default's text the copy was made from [85], [99]; not a board artifact
    hook-<n>.md                           a hook's own instructions, named by its HookId [163] (D8b), [177]
<data>/agents/<file>.md                   forge's six defaults, installed, replaced at update, not in git [85]
<data>/default-constitution.md            the constitution an agent gets where the main line has no forge/constitution.md
```

The six files, by the step that uses them (`CopyableAgentStep`, 1.A section 3.6):

| Agent | `CopyableAgentStep` | `<file>` | Installed from |
| --- | --- | --- | --- |
| Spec | `spec` | `spec-writer` | `resources/templates/SpecWriterInstructions.md` |
| Ticket | `ticket` | `ticket-writer` | `resources/templates/TicketWriterInstructions.md` (new) |
| Plan | `plan` | `planner` | `resources/templates/PlannerInstructions.md` |
| Builder | `builder` | `builder` | `resources/templates/BuilderInstructions.md` |
| Reviewer | `reviewer` | `reviewer` | `resources/templates/ReviewerInstructions.md` |
| Re-review | `re-review` | `re-reviewer` | `resources/templates/ReReviewerInstructions.md` |

The default constitution is installed from `resources/templates/Constitution.md`, as today. The fixed three are read at
launch from `resources/prompts/` (section 4). One constant table, `AGENT_INSTRUCTION_FILES` in `InstructionFiles.ts`,
maps a `CopyableAgentStep` to its `<file>`; every path above is made from it and from `BOARD_DOCUMENTS_FOLDER` and
`PRODUCT_NAMES.DATA_FOLDER`, never written out.

A `HookId` is `hook-<n>` and no `<file>` starts with `hook-`, so a hook's file never meets a copy's. `copied-from/` is a
folder, and a `HookId` and a `<file>` hold no `/`, so no document name meets it.

## 3. Which document an agent reads

```ts
/** The one document that is an agent's instructions, before it is read. */
type InstructionsSource =
  | { kind: 'default'; agentStep: CopyableAgentStep }      // `<data>/agents/<file>.md`
  | { kind: 'board-copy'; agentStep: CopyableAgentStep }   // `forge/agents/<file>.md` on the main line
  | { kind: 'hook'; hookId: HookId }                       // `forge/agents/<hookId>.md` on the main line
  | { kind: 'fixed'; agent: FixedAgent };                  // the program's `resources/prompts/`

type FixedAgent = 'product-owner' | 'pipeline-agent' | 'assistant';

type InstructionsReading =
  | { verdict: 'read'; source: InstructionsSource; path: string; markdown: string; contentHash: string }
  | { verdict: 'instructions-missing'; path: string }      // today's refusal, naming the file
  | { verdict: 'main-line-unreadable'; path: string };     // git could not answer; the launch is refused
```

- **A step of the six:** the launch asks git for `forge/agents/<file>.md` at the main line's tip, as 2.C reads the
  constitution (`InstructionFiles.mainConstitutionAt`). Present: the copy is the instructions. Absent, which git
  confirms: the default at `<data>/agents/<file>.md`. Git that cannot answer: `main-line-unreadable`, and the launch is
  refused naming the copy's path. It never falls back to the default without a word (2.C's reading of the constitution,
  `run-readings.md`, 2.C).
- **A re-review after a conflict at Airlock merge** reads Re-review's document. Its first message holds
  `resources/prompts/ConflictFixReReviewMessage.md`, which says it judges a conflict fix [142]. The job role
  `conflictReReviewer` stays for the launch settings and the log; it has no document of its own.
- **An agent hook** reads `forge/agents/<hookId>.md` at the main line's tip. Absent: `instructions-missing`, which
  [178] makes rare, since "Update pipeline" refuses such a hook; a file removed by hand on the main line still meets it.
- **A fixed agent** reads its resource from the program, filled with the product's names at launch. Missing: the
  program is broken, `instructions-missing` naming the resource, as `builtInBriefReadingOf` does today.
- **At every launch and every resume** the document is read whole again [19], [85]. A changed copy or a new default
  reaches the next launch or resume of a running ticket. The reading records the path and the content hash in the
  launch's log record, as `InstructionFileRead` does today, so a run names the version it ran on.
- **The draft never feeds a launch.** A copy, a hook's file or a constitution changed in the draft reaches agents only
  once "Update pipeline" commits it (6.D) [118].

The full SHA-256 of the bytes is the content hash, as 2.A's artifact version is; the screens show its first four hex
digits (`e85a`). A board document's versions stay the commits of its file on the main line [134], [173].

## 4. What an instructions document holds, and what forge sends

Today the installed builder default is `BuildPrompt.md` itself: the job's facts are placeholders (`{{ticketId}}`,
`{{gateList}}`, `{{checksLine}}`, `{{callBudget}}`, `{{ticketBody}}`) that `HephaestusWording.ts` fills at launch. A
board's copy of that file could drop the gates, the report's shape or the confinement, and a `{{...}}` it adds would be
filled with forge's facts. The split:

- **The instructions document** says how the agent does its work: what a good plan, build or review is, what to check,
  how to write the delivered file. It names the files the agent delivers under "What you deliver" (section 8). It
  holds no placeholder of the job. The defaults are filled with the product's names when installed, as today; forge
  fills nothing in an instructions document at launch, and a `{{...}}` in a board's copy reaches the agent as written.
- **Forge's launch message** is the program's, one per kind of job, in `resources/prompts/`: the ticket, the job, the
  branch and worktree, the gates and the checks line, the hand-over command and the folder of the job (2.E), the
  report's shape, the confinement, the bound in turns where a prompt must say it, and the request for the first step
  (2.A section 8). It is the first message, followed by the Context as labelled data [19], and its text is filled at
  launch as today.
- **The defaults name no hand-over and no review account, ask for no file of their own, and state no budget of calls**
  [124], [148]. The reviewer's default keeps the finding class `handoff-claim-false` in the sense "a claim of the
  builder's commits or report that the code does not hold" (`run-readings.md`, 2.F).
- **The instructions document is the session's role brief**, the slot the agent adapter gives a role's text
  (`JobLaunchText.roleBrief`), for every agent: the document agents and the product owner use it today
  (`DocumentLaunchText.ts:57`, `HephaestusWording.ts:188`); the builder and the reviewer move to it from the first
  message (`HephaestusWording.ts:305`). So instructions and data never share a message [19].

What today's `BuildPrompt.md` and `ReviewPrompt.md` hold splits along that line: the craft goes to
`BuilderInstructions.md` and `ReviewerInstructions.md`; the job stays in `BuildPrompt.md` and `ReviewPrompt.md`, which
are no longer installed. The nine `BuiltInBrief*.md` go: with one document per agent no list is empty, and their text
joins the six defaults and the three fixed files.

## 5. A board's copy and its origin

- **"Copy and change"** (6.D's `copy-instructions`) puts into the draft the copy, whose text is today's default, and
  its origin, the same text. The origin is kept apart from the copy's later writes, so 1.A's `BoardDocumentChange` of
  kind `copy-from-default` carries `copiedFromDefaultMarkdown` beside `copiedFromDefaultHash`, and a later `write` of
  the same document keeps both (a line to 6.D, which owns the draft's edit files in stage 6).
- **"Update pipeline"** commits `forge/agents/<file>.md` and `forge/agents/copied-from/<file>.md` in the one commit of
  the board documents (2.C's `ConstitutionCommits.commitBoardDocuments`) with the new version [92], [118].
- **The notice** "Forge's default changed since you copied it." shows where the hash of `<data>/agents/<file>.md`
  differs from the hash of `copied-from/<file>.md` on the main line [85], [99]. **The comparison** (ED6) is today's
  default against the origin's text, "Changes since `a71f`".
- **"Back to forge's default"** (`return-instructions-to-default`) takes both files out of the draft; "Update pipeline"
  removes both in its one commit, so the agent reads the default again [85]. 2.C's commit takes a removal (a line to
  the stage's owner of `ConstitutionCommits.ts`, proposed 6.D).
- **A rollback** changes no board document, so it neither adds nor removes a copy [132]. A copy that arrives by a pull
  or a merge is read as the main line has it and makes no version [132].
- **Only the six may be copied** [142]: `CopyableAgentStep` is the type, and a copy of any other agent is refused at the
  command (1.A section 9.3, 6.D). Forge's defaults are never written by a board [112], [134].
- **No sign-off**: a copy shows its version and who applied it [153]. `copied-from/` is forge's bookkeeping: the Board
  artifacts panel does not list it, no editor opens it, and 2.C's landing rule protects it with the rest of `forge/`.

## 6. A hook's own instructions

- **The name** is `forge/agents/<hookId>.md`, given by forge's stable `HookId` [163] (D8b), so a rename keeps the file.
  User sees the hook's name, never the id. Its source tag is "This board's" from the start (spec: "Instructions'
  source").
- **"Write"** on a new hook opens a new document named by the hook's reserved id (1.A section 3.6, `reservedHookId`),
  which starts with the heading "What you deliver" and nothing under it, so the names of section 8 have a place.
- **Removing a hook leaves its file** under `forge/agents/` [177], so a rollback to a version that held the hook brings
  it back whole and changes no board document [132]. A `HookId` is never issued again (1.A section 3.6), so a left file
  never becomes another hook's. The Board artifacts panel lists only the documents of the rows of the pipeline in view.
- **"Update pipeline" refuses an agent hook with no instructions yet** [178], at the hook's row, with "Write": the
  draft does not write `forge/agents/<hookId>.md` and the main line's tip does not hold it. The check reads the main
  line once per update, for every agent hook of the draft.

## 7. The constitution as context

- The constitution leaves the instructions reading: no agent's instructions include it, and `InstructionEntry`'s
  `constitution` kind goes with the list [87].
- A step's or hook's Context entry `{ kind: 'constitution' }` (1.A section 3.4), "Added by default" in the pipeline
  forge proposes, gives the agent `constitution.md` as labelled data in its first message and in the message that
  resumes it when it changed [19]. The launch reads it as 2.C does: `forge/constitution.md` at the main line's tip; the
  installed `<data>/default-constitution.md` only where git confirms the tip holds none; a refusal naming the board's
  file where git cannot answer. Either way it is labelled `constitution.md`.
- A step whose Context does not name it gets no constitution [16]. This changes today's lists, where every agent but
  the product owner and the Assistant read it.
- **The fixed agents**: the pipeline agent gets the setup's draft constitution, or the main line's, as labelled data in
  its first message, as its instructions hold it today (`draftConstitutionOf`); the product owner and the Assistant get
  none, as today.
- **Checks-definition**: `trackedInstructionPathsOf`, which Customs reads to refuse a ticket that changes an instruction
  file, is replaced by 2.C's landing rule on `forge/`, which already refuses any change under it. It goes.

## 8. The file names read from the instructions

Forge knows which document is the instructions, so it reads from it the file names the agent is told to write [87].
The dialog shows "The instructions also name `risks.md`." with "Add it" for a name Delivers lacks, and "The instructions
do not name `<file name>`." under a Delivers entry the instructions never name (spec: "Delivers").

- **Where:** the section under the heading "What you deliver", at any level, up to the next heading of the same or a
  higher level. Only that section is read.
- **What:** each inline code span in it whose text is a valid Delivers name (letters, digits, `.`, `-`, `_`, `*`; no
  `/`; spec: "Names and limits"), each once, in the order written.
- **No section:** no names; a document without the section shows neither the "also name" nor the "do not name" line.
- **For which document:** the one the step's agent would read now: in edit mode, the draft's copy or hook file where
  the draft changed it, else the main line's copy, else the default.

One pure function, `InstructionNamesUtil.deliveredNamesOf(markdown)`, in `apps/forge/src/domain/tracker-model/utils/`,
answers it; 6.E serves its answer with the step's instructions, and Gaia compares it with Delivers.

## 9. The model and effort of the fixed agents

The product owner, the pipeline agent and the Assistant run on forge's fixed model and effort [179]: today's
`DEFAULT_AGENT_PAIR_OF_ROLE` entries, read by `LaunchSettings.defaultLaunchSettingsOf`. The record has no step for them
(1.A), so no version sets them, and the setup record's per-role keys go with it (8.A, `stage-1-leftovers.md` item 1). A
spec in stage 6 states it: a version and a draft that hold any model for them change no launch.

## 10. The install, its version and the move

- **`InstalledFilePaths`** (`cli/InstalledFiles.ts`) holds `reference`, `defaultConstitution`, the six
  `<step>Instructions` paths under `<data>/agents/`, `sessionInstructions` and `installManifest`. The entries
  `reReviewerDefault`, `conflictReReviewerDefault`, `productOwnerDefault`, `pipelineAgentDefault` and
  `assistantDefault` go.
- **`AGENT_INSTALL`** (`cli/adoption/constants/AgentInstall.ts`) installs those files from `resources/templates/`.
  `BuildPrompt.md`, `ReviewPrompt.md`, `ProductOwnerPrompt.md` and the briefs of the fixed agents are no longer
  installed; the program reads them.
- **The move:** `update` writes the new files, then removes each file it wrote under `<data>/briefs/defaults/` by its
  known name, then the folders `defaults/` and `briefs/` if they are empty. A file it does not know stays, and the
  report names it. `init` writes only the new layout. The data folder is git-ignored as a whole by `init`
  (`InitCommand.ts:156`), so `<data>/agents/` is not in git [85].
- **`INSTALL_VERSION`** rises once in stage 6, by 6.A, for the files that moved and were added: one above the number
  stage 6 starts from. 6.A takes the lines of 6.B, 6.C and 6.D for any installed file their changes make wrong. In the
  same commit: `cli/FrozenInstalledSurface.json` and `cli/adoption/FrozenClaudeInstall.json` taken again with their
  reason, and `bun run record src/services/hephaestus/InstallChangeWatch.ts`. `cli/InstalledSurface.spec.ts` holds the
  new surface.
- **The rules:** `.claude/rules/skills.md` says that Hephaestus's six step agents read one document each, a board's
  copy under `forge/agents/` or the default under `<data>/agents/`, that the fixed agents read the program's resources,
  and no longer names `pipeline.json` or `briefs/defaults/`.

## 11. Who builds what

| Part | Package |
| --- | --- |
| `InstructionFiles.ts`: `AGENT_INSTRUCTION_FILES`, `InstructionsSource`, the reading of section 3 from the main line or `<data>/agents/`, the fixed agents' resources, the content hash in the launch record; the constitution out of the reading; `INSTRUCTION_DEFAULTS_FOLDER`, `CONSTITUTION_DEFAULT_PATH` (now `<data>/default-constitution.md`), `trackedInstructionPathsOf` and `builtInBriefPathOf` gone | 6.A |
| `InstructionNamesUtil.deliveredNamesOf` (section 8) | 6.A |
| The six defaults, `TicketWriterInstructions.md` new, the craft split out of `BuildPrompt.md` and `ReviewPrompt.md`, `ConflictFixReReviewMessage.md`, the nine `BuiltInBrief*.md` removed, the defaults of [124] and [148] | 6.A, with 5.D's text of `BuiltInBriefSpecAgent.md` and `BuiltInBriefPlanAgent.md` as stage 5 left it |
| `InstalledFiles.ts`, `AgentInstall.ts`, `update`'s removal of `<data>/briefs/defaults/`, `INSTALL_VERSION` with both frozen tables and the install recording, `InstalledSurface.spec.ts`, `.claude/rules/skills.md` | 6.A |
| `InstructionEntry`, `DEFAULT_INSTRUCTIONS_OF_ROLE` and `PipelineUtil.resolvedInstructionsOf` gone from the domain | 6.A's lines to 6.B, which owns `Pipeline.ts` in stage 6; `PipelineDefaults.ts` and `PipelineFactsAssembly.ts` need an owner at the cut (proposed 6.B) |
| The constitution delivered through the Context entry at launch and resume; the instructions document as the role brief for the six; the launch messages without the craft (`HephaestusWording.ts`, `DocumentLaunchText.ts`, owner at the cut, proposed 6.B); the spec of [179] in `LaunchSettings.ts` | 6.B |
| `copy-instructions`, `return-instructions-to-default` and `write-board-document` for copies, with `copiedFromDefaultMarkdown`; the commit of a copy with its origin and of their removal (`ConstitutionCommits.ts`, owner at the cut, proposed 6.D); the pipeline agent's constitution as labelled data (`PipelineAgentSessions.ts`) | 6.D |
| A default, a copy, its origin and the comparison, the names of section 8, the source tag and the path served, the commands that copy and remove | 6.E |
| "Instructions' source", ED1, ED2, ED6, the "also name" and "do not name" lines, the Board artifacts panel's group "Instructions" | 6.F |
| `forge/agents/<hookId>.md` read at an agent hook's launch (section 3) | 4.C, on this note |
| The refusal of [178] at "Update pipeline", and the draft's `write-board-document` for a hook's own file with its commit | 4.A, on this note (reading 9) |
| The Ticket step's agent as a run, reading `ticket-writer.md` | 5.D (reading 12) |
| The setup record's per-role instruction keys and model keys gone; the pipeline agent's text | 8.A; 8.B |

## 12. Readings the run builds

No decision settles these. Each is Claude's recommendation, for the stage's cut to carry into `run-readings.md`.

1. **The six files' names.** Options: the step keys (`spec.md`, `ticket.md`, `plan.md`, `re-review.md`); the agents'
   nouns (`spec-writer.md`, `ticket-writer.md`, `planner.md`, `builder.md`, `reviewer.md`, `re-reviewer.md`).
   Reading: the nouns. Why: `spec.md`, `ticket.md` and `plan.md` are also the names of the files these agents deliver,
   so the step keys would put two different `plan.md` before the agent and User; the spec draws `forge/agents/builder.md`
   and `.forge/agents/planner.md` (ED1, ED2), which are nouns.
2. **What an instructions document may hold.** Options: the whole job prompt with forge's placeholders, as today's
   installed `BuildPrompt.md`; the craft only, with the job in forge's launch message. Reading: the craft only, and
   forge fills nothing in it at launch. Why: a board's copy can then never remove the gates, the report's shape or the
   confinement, a `{{...}}` a board writes is not a channel into forge's facts, and the document a person edits reads
   as instructions, not as a template.
3. **Where the fixed agents' instructions live.** Options: installed under `<data>/agents/` like the six; read from the
   program. Reading: the program. Why: no board may change or see them [142], so installing them adds files with no
   reader but the launch, and a file in the data folder looks editable.
4. **Where a copy's origin is kept.** Options: its hash only, in the copy's frontmatter; its hash, with forge keeping
   every earlier default on the machine; the default's text committed as `forge/agents/copied-from/<file>.md`.
   Reading: the committed text. Why: the comparison (ED6) needs the text the copy was made from, which an update
   replaces; frontmatter puts more than instructions in the copy against [83]; a store on the machine is gone on another
   clone or after a fresh `init`.
5. **How the names an agent writes are read.** Options: every code span of the document that looks like a file name;
   the code spans under one heading, "What you deliver". Reading: the heading. Why: instructions name files they read
   (`constitution.md`, `package.json`) as often as files they write, and a quiet "also name `package.json`" on every
   dialog teaches User to ignore the line.
6. **The default constitution.** Options: none, so a board without `forge/constitution.md` gives its agents none; one
   installed at `<data>/default-constitution.md`, read only where git confirms the main line has none. Reading: the
   second. Why: it keeps 2.C's reading and today's behaviour for a board whose Apply wrote no constitution, and moves
   only the path.
7. **What happens to `<data>/briefs/defaults/`.** Options: leave it; remove the files forge wrote, by name. Reading:
   remove by name, and the folders when empty. Why: they are forge's own files in its own folder, and a left
   `builder.md` there would look like the instructions in use.
8. **The Reviewer and the Re-review.** Options: the Re-review's document adds to the Reviewer's at launch; each is one
   whole document. Reading: one whole document each; the Re-review's default holds the reviewer's text and its own.
   Why: [87] makes the instructions one document, and the spec lets a board copy either alone; a board that copies
   the Reviewer and wants the same in the re-review copies the Re-review too.
9. **A hook's own file before stage 6.** Options: 6.D builds every board document in the draft, so stage 4 applies no
   agent hook; 4.A builds `write-board-document` for a hook's own file, with 2.C's commit, and 6.D extends it to the
   constitution and the copies. Reading: the second. Why: [178] refuses an agent hook with no instructions, so without
   it no agent hook of stage 4 or 5 could be applied or tested end to end.
10. **Which slot carries the instructions.** Options: the first message, as the builder and the reviewer have it today;
    the role brief for every agent. Reading: the role brief, read again at every launch and resume. Why: [19] keeps
    instructions and data apart, and the role brief is the slot the agent adapter already gives a role's text.
11. **Instructions that cannot be read.** Options: fall back to the default; refuse the launch naming the file.
    Reading: refuse, with `main-line-unreadable` where git cannot answer and `instructions-missing` where the file is
    gone. Why: an agent that silently runs on the default where the board copied and changed it does work the board
    did not ask for, as 2.C reads the constitution.
12. **Who runs the Ticket step's agent.** No package of the handoff names its run (`run-readings.md`, 1.B and 2.D).
    Options: 5.D, which makes the document agent the edit session of the Spec, Ticket and Plan agents; 6.B, which owns
    the agent launches. Reading: 5.D, with the built-in text of `TicketWriterInstructions.md` written in stage 5 and
    moved to `<data>/agents/ticket-writer.md` by 6.A. Why: [170] already gives 5.D the three agents that work with User
    on an artifact, and the Ticket agent is the Spec agent of the other route.
13. **A removed hook's left file.** Options: list it in the Board artifacts panel; list nothing. Reading: list nothing;
    it shows again with its hook after a rollback. Why: the panel lists what the pipeline uses [118], and a left file is
    used by no row.

## 13. Review

Not reviewed yet.
