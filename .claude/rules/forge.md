---
paths:
  - "apps/forge/**"
  - "packages/forge-contracts/**"
---

# forge

A Bun + TypeScript CLI that tracks an AI orchestrator's work per repository (Gantt rows, stateful markdown tickets,
a log, and the API its Hephaestus serves), and installs into each tracked repository
the skills and briefs its sessions run on.

forge is the app in `apps/forge/` of a Bun workspace. The repository root holds the workspace: its `package.json`,
the one `bun.lock`, `.bun-version`, `bunfig.toml`, `.gitattributes`, `.githooks/`, `turbo.json` and `.claude/`.
`bun install` runs at the root. The packages forge uses are in `packages/`. In this file, in `.claude/rules/` and in
`docs/`, a path names a file of forge from `apps/forge/`, and a file of the root or of a package from the
repository root (`packages/forge-contracts/…`).

## Verify

`bun run verify` (typecheck and lint at the same time, then the default suite, the architecture tests and the
recording stamp check) after any TypeScript change, before calling it done. It makes no real call: it runs no
real-system spec.
When you build or change a boundary of `src/testing/BoundarySpecs.ts`, run `bun run record <boundary>`. It runs the
real-system specs of that boundary and writes their recorded answers to `src/testing/recordings/<os>/`, stamped with
the system version and the OS. Commit the recording.
`bun run verify:integration` runs every `*.integration.spec.ts` file. Run it only when a person asks for it. To run
one spec, use `bun test --path-ignore-patterns='.claude/**' ./<path>`: a plain `bun test` finds no
`*.integration.spec.ts` file, also when its path is given.
`bun run test:architecture` runs the architecture tests alone: every spec in `architecture/` except its
`*.integration.spec.ts` files. At the repository root, `bun run verify` runs these tasks for every workspace through
Turborepo, and `bun run test:architecture` runs every workspace's architecture tests.
`.githooks/pre-commit` (wired by `setup.ts`) refuses a commit failing the root's lint or typecheck; never bypass it
with `--no-verify`.

## Rules

The owner's coding conventions (`~/coding-conventions-new.md`) hold for forge. This file holds only forge's own rules,
the architecture tests and specs that hold a convention, and the Deviations from it, each with why. A rule an
architecture test or a spec holds is one line naming that spec: the spec is the full statement. The architecture tests
are the specs in `architecture/`; `bun run test:architecture` runs them, and `bun run verify` runs them too.

### Files and naming

- A file is `PascalCase.ts`, named after its main export. An app-wide list is one global object, such as `LIMITS`.
- `architecture/UtilShape.spec.ts` holds that no exported `*Util` has fewer than two members.
- The lifecycle components carry the names the owner decided: Hephaestus, Talos, Pass, Playbook, Hatch, Customs,
  Airlock, Assistant, Hephaestus lock, Regrouping and Bouncer, in code, stored values, wording and docs alike;
  `architecture/ComponentNames.spec.ts` holds that no tracked file names one by its retired name.
- The role that designs a board's pipeline is the pipeline agent: `pipeline-agent` as a job kind and role,
  `pipelineAgent` as a role key of the board document's limits.
- The pipeline is written only through its one draft (`PipelineDraftMoves.ts`): an edit, Gaia's or a `gate` verb's,
  changes the draft, and an update, a `gate` verb or a rollback applies it as the next version file, written once and
  never rewritten. No move writes a version but through the draft: a setup's draft is the one draft of purpose `setup`,
  which only its Apply applies, and beside which a `gate` verb edits the draft and applies nothing (the setup's pipeline
  agent hears that edit as it hears `pipeline edit`); each version records who applied it and how, an Apply the channel
  its request was asked through. An Apply runs the checks of "Update pipeline" on the setup's draft and commits exactly
  the board documents that draft changes, in the one commit, or none where main holds every text already. A session
  applies no version: the `gate` verbs that
  apply one are never relayed from a job. Each kind of edit has a closed shape (`@types/PipelineDraftEdit.ts`,
  `DraftEditPayloadSchemas.ts`). A `gate` verb is refused over a draft that changes a board document, which only
  "Update pipeline" commits, and otherwise meets every check of "Update pipeline", an agent hook's instructions
  (`HookInstructionsCheck.ts`) last (`SettingControls.gateVerbProblemOf`); during a setup it meets only an edit's
  check, as Apply runs the rest.
- `eslint.config.js` holds one-letter names (`id-length`: only `i`, `a`, `b`) and inline magic numbers
  (`@typescript-eslint/no-magic-numbers`, its ignore list the arithmetic identities, off in specs, `testing/` and
  `constants/` folders); `architecture/LintRules.spec.ts` plants each mechanised rule's forms and exceptions.

### Imports

```
src/lib/  →  src/domain/  →  src/shared/  →  src/adapters/  →  src/services/ (artifact-storage → render → tracker → lifecycle → control → store → hephaestus)  →  cli/
packages/forge-contracts/, packages/system-versions/  →  src/shared/ and every layer above it (by name)
packages/forge-contracts/  →  src/adapters/board-document/ (the board document's mappers), src/adapters/board-commands/ (the commands')
talos.ts  →  talos/ (the Talos program)  →  src/domain/talos/ (its contract with Hephaestus), src/lib/
```

- `architecture/ImportDirection.spec.ts` holds the direction, cycles, barrels, sibling-command and command-set
  isolation, the bin shim, the `testing/` allowlist (`TESTING_FOLDER_IMPORTERS`), the declared "depends on" packages of
  a `src/lib/` or `src/domain/` package and the tracker model's isolation. What two commands share is hoisted to the
  level above both, or passed as a structurally typed parameter. No command set (a folder directly under `cli/` but its
  shared folders) imports another, and the `cli/` root imports a set only in `cli/CommandTable.ts`, which composes them,
  and in test code.
- `src/services/artifact-storage/` is the lowest service: it imports only `src/lib/`, `src/domain/`, `src/shared/`
  and `src/adapters/`, and every other service may import it, so the tracker's write reaches forge's side of the
  storage port.
- A `src/lib/` package is a building block and knows nothing about its callers: no forge names, file names, wording
  or exit codes. App values arrive as parameters; a refusal leaves as a verdict. `architecture/LibNamesNoCaller.spec.ts`
  holds that no shipping file of it names Hephaestus, a job, a ticket or a tracker.
- `src/domain/` holds forge's own models: the tracker model (`src/domain/tracker-model/`, the `Board`) and Talos's
  contract with Hephaestus (`src/domain/talos/`: its frames, records, launches, event log and files). A domain package
  imports `src/lib/` and the domain packages its main module declares.
- `talos/` is the Talos program, the second entry program beside `cli/`: only `talos.ts` imports it, and besides only
  the test code of `src/services/hephaestus/` (`TALOS_PROGRAM_SPEC_IMPORTERS`), to run its socket server against
  Hephaestus's client, and, through `talos/testing/`, the specs of `src/lib/local-endpoint/` and `src/testing/`, which
  hold the endpoint against Talos's idle socket (`TESTING_FOLDER_IMPORTERS`). `architecture/TalosClosure.spec.ts` holds
  what it reaches.
- A package in `packages/` imports no file of an app. forge imports a package only by its name and only when
  `package.json` declares it as a `workspace:^` dependency, never by a file path. Every declared package is one
  workspace-package layer, and it imports another package only when its own `package.json` declares it.
  `architecture/ImportDirection.spec.ts` holds this.

### Values and wording

- All command-line text (confirmations, usage, argument errors, help prose) lives in `cli/`, beside the command that
  prints it; command verbs are literals, so they grep.
- `src/adapters/` holds only translations: a refusal's detail and exit code to output, the domain model to an output
  format.
- A served contract document is built only by a typed mapper that names each field, never by spreading a model record
  into it, so a field the model gains reaches no client until a mapper names it. The model, the readings and the
  refusal wording stay in forge; `packages/forge-contracts/README.md` says what the contract holds.
- JSON output, stored files, a reason naming stored values, and a command the output suggests carry the values
  themselves, since the parser reads them back.
- User runs no command. A sentence that the API, a monitor or an agent shows names no command line, no flag and no
  client. It names a neutral action, such as "update the board". `OperationRefusalWordingUtil.apiMessageOf` words a
  refusal for the API; `messageOf` words it for the command line, which keeps its commands.
- The Hephaestus API has one system version, `FORGE_SYSTEM_VERSIONS` in `packages/forge-contracts`. A review of a change
  to a route, a document, a command or a message asks two questions. Does the change only add? Then increase the
  minor. Does it remove or change a thing that a supported client needs? Then increase the major, and serve the
  endpoint at its next version beside the old one, with an entry in `FORGE_COMPATIBILITY_REGISTRY`.
  `docs/reference/hephaestus-api.md`, "System versions", has the rule.

### Stored files

- Before 1.0 (the root's `CLAUDE.md`), only the current stored format and command surface are read or answered. An
  older file is refused with `OLDER_FORMAT_ADVICE` (`src/adapters/constants/OlderFormatAdvice.ts`), held by
  `cli/OlderTrackerRefusal.spec.ts`. Nothing migrates yet; a retired verb, word or flag is unknown.
- A malformed stored file is a verdict and a report, never a throw that takes down `status`.
- `progress.json` keeps unknown keys, top level and on rows, in order; a write moves an integer-named key to the front
  (`docs/cli.md`). An optional key is written only once set, and a read never adds or rewrites one, so a file stays
  byte-identical.
- An epic is `.forge/epics/<key>.md`, known by its file name, its description kept byte for byte; the folder exists
  only once an epic was added. Its colour `slot` is stored at `epic add`, never derived; its track mark and
  `mergedToMainAt` only by the track's own moves.
- The Board logs ids and values through one `log(record)` over a typed record union (the vocabulary, no method per
  record); an adapter util words the records, the collector gathers them, the writer stores
  `.forge/log.jsonl`.
- The core reaches a stored record only through the store port, `BoardStore` in `src/services/store/BoardStore.ts`:
  commands through its command face, Hephaestus's pass through its transaction face, every read through its read side.
  Its one adapter, `LocalFilesBoardStore`, is the only code that names a record's path or judges a stored pipeline;
  `architecture/StoreBoundary.spec.ts` holds it, and `src/services/store/BoardStore.contract.spec.ts` is what any
  adapter must pass.
- A ticket's artifacts are stored through the storage port, `TicketArtifactStorage` in
  `src/services/artifact-storage/TicketArtifactStorage.ts`, with the ticket scope only: bytes by ticket number, file
  name and version, and the ticket's record `meta.json` as opaque bytes. An adapter holds no rule of the pipeline and
  names no artifact of its own. Forge's side, `TicketArtifacts.ts`, is its only caller: the version is the SHA-256 of
  the bytes, which version is current is the record's, a damaged file or record is a verdict, and a write is queued
  during a change and done after it, before the hold's own write. The files adapter, `FilesTicketArtifactStorage`,
  keeps a ticket's files in `<data>/tickets/<number>/`, and `ReadCopyFolders.ts` keeps forge's read-only copies for a
  run in `<data>/tickets/read-copies/`. `architecture/ArtifactStorageBoundary.spec.ts` holds it, and
  `src/services/artifact-storage/TicketArtifactStorage.contract.spec.ts` is what any adapter must pass. A write reads
  the record of every ticket neither delivered nor abandoned before the Board opens; a ticket whose record cannot be
  used, or whose storage is not installed or cannot be reached, is held: every change to its files is refused
  `ticket-record-unusable`, dispatch starts no run of it, and an answered waiver on it waits; at Approve the code
  `code approve`, `review-as-it-is`, `bring-up` and `bring-up-abandon` are refused alike and not offered, no pass starts
  its review or bring-up, and it is no merge candidate, its place in the queue kept
  (`CodeApprovalMoves.heldTicket.spec.ts`). Filing starts a ticket's record, and `clear --all` removes it after the
  hold's own write. A ticket's record `meta.json` is of format 2, raised for its `approval-moved-past` entry; a record
  of format 1 is older, and its ticket is held.
- A ticket's state is `<data>/ticket-states/<number>.json` in the board store (`src/adapters/ticket-states/`): its
  number, title, request, status and every other field the board keeps, never its content. The request is what the filer
  wrote; a `commit` key an earlier build wrote is read past and left out at the next write, as a ticket's commits are in
  its record. The ticket's text is its own document, the first Delivers entry of its route's first step in the version
  it was filed under (`ticket.md` or `spec.md`), once one is delivered, and its request until then. A board that still
  holds a ticket file of the older format under `<data>/tickets/`, a kept content under `<data>/committed-content/` or a
  `<data>/ticket-documents/` folder is refused whole as an older format. Its optional key `hookPoint` is written only
  while the ticket waits at a hook point (`HookPointMoves.ts`): each path enters where the step before ends and leaves,
  by the move it used to make, once the hooks it entered with passed, at once with no hooks; five choke points refuse a
  waiting ticket `ticket-at-a-hook-point`, and a move by hand back out of the flow clears the state first.
- The pipeline definition's format is 10, raised for the agent steps' and the gate steps' fields; a version or a draft
  of format 9 is older and set up again. The draft's own format is 3, raised for its `purpose` (`edit` or `setup`) and
  for a board document's change counted with its edit kind and row; a draft of format 2 is older, which `pipeline
  discard` drops. The setup record's format is 7, raised for its Apply request's reason `board-document-on-main`; a
  record of format 6 is set up again. Its steps are billing, research, constitution, pipeline and apply, and its
  pipeline and constitution are the setup's draft.
  Its Apply request keeps the channel it was asked through (`through`), which the version records.
  A version records its `boardDocumentsCommit`, null where it changed no board document; the draft
  holds `updateRequest` only while "Update pipeline" waits for the board documents' commit, or was refused it. Every
  agent step holds its Context (`context`: delivered files and
  the constitution, never a file forge keeps); Spec, Ticket and Plan their turns until the first delivery, Plan alone
  how the plan is made; the builder and the reviewers their bound in turns, the reviewers whether they read the code
  (`readsTheCode`). Build gates and Review gates hold their switch (`enabled`), Airlock merge "Run merge gates"
  (`runMergeGates`), and each gate step `whenAGateFails`: it returns the work at most a count, or halts for User. A
  bound, a count or the turns under one are refused, one of any height is stored. A step's Context names only files a
  row before it delivers on some route (a dormant deliverer counts), checked by "Update pipeline"
  (`ReaderRulesUtil.ts`). An edit that takes away the one deliverer of a file a step, an approval or a hook reads is
  refused in the draft (`delivery-still-read`); an edit's refusal of what it made comes beside the definition it made,
  so the refusal names its row there (`PipelineDefinitionEditUtil.uncheckedDefinitionAfterEdits`). A step's agent
  launches on its step in the pipeline its ticket runs on (`JobAgentStepUtil.ts`, `Board.ticketPipelineViewOfJob`):
  its model and effort, which its session's first launch records, its bound in turns, which its job's first launch
  records (`SessionBounds.ts`), so a pipeline edit changes neither for a running session, and its Context, read again
  at each launch and resume. A gate step runs its gates only with its switch on
  (`PipelineDefinitionUtil.gateStepRunsItsGates`): one switched off runs none and its green hash counts none, and with
  "Run merge gates" off a merged tree lands ungated, the agents' change at the merge still measured. A red gate returns
  the work to the last agent that worked on the code at most its gate step's count (`Board.redResumesAllowedOf`, read
  from the pipeline the ticket runs on), which the red handoff records and the Playbook, a bring-up, the Airlock, a
  stale green and a hook's commits read; past it the ticket waits for User, and a step that halts for User makes it
  wait at the first red (`gate-halts-for-you`; at the Airlock `merge-gate-red`), returning no work. The switch, the
  gates a run runs and their order are those of the version the ticket was filed under (`TicketGatePipelines.ts`), as
  its green's phase hash and its agents' next gate step are, so a later version leaves them as they were. A failed
  Customs or merge check, a review that does not hold and a red of the review's catch-up keep the lifecycle's own
  count, the catch-up parking at once where Build gates halt for User. Every install, prepare and gate line stops at the
  run's own stop, 60 minutes of awake time (`LINE_TIME_BOUND_MILLISECONDS`), which no screen shows and no board sets; a
  line past it could not run (`gate-cannot-run`, `gate-retry`), never red, and counts against nothing. A gate step as a
  whole has no limit. A prepare step runs once per worktree, kept in the worktree's own git folder as the hash of the
  steps it ran, and again before the gates of a run that follows a merge of the main line: the review's catch-up, a
  bring-up's, and each round of a track build whose line merge conflicted, which its builder merges; a track build's
  line merge that merged the main line in installs again. Any other job's own gate run runs no prepare step.
  Each approval holds "You must sign off" (`mustSignOff`), "You also see" (`alsoSee`) and `showMe`; no entry
  is in both lists, the constitution is never signed off, and every approval signs off at least one file, Approve the
  code's fixed rows (the code, and the notes of earlier reviews) counting, which no list stores. Approve the code alone
  holds `askedAgainAfterMergeThresholdLines`, a count that starts at Airlock merge's re-review threshold; nothing holds
  a switch of a second review. A list names only files a row before it delivers on some route (a dormant deliverer
  counts), checked by "Update pipeline" (`ApprovalRulesUtil.ts`). A hook done by User (`workDoneBy: you`, `SignOffHook`)
  holds the same lists, which may name the code from the build on, at every hook point but after the merge, where it
  would hold a ticket already on main; it runs no job, so `PipelineDefinitionUtil.placedHookOf` answers only a hook
  whose work runs, and a ticket waits at it. A hook's Context or Reads may name a file forge keeps (`kept-by-forge`):
  `meta.json` at every hook point, the notes of the reviews of the code only after Approve the code and after the merge;
  no step's or approval's list names either, and a Delivers entry that could deliver one is refused as a name forge
  delivers. A version holds each hook point's hooks; an agent hook's instructions are `forge/agents/<hookId>.md` on the
  main line, no part of a version, and "Update pipeline", Apply and every `gate` verb that applies a version refuse
  an agent hook whose instructions neither the draft writes nor the main line holds; removing a hook leaves its file.
  Which hooks of a ticket's wait passed is read from the log, never stored: each run is
  a job whose `job-launched` names its `hookId` and the version of what it reads (`readsVersion`), so a hook runs once
  for each version of what it reads, and its count of returns is read from `hook-point-left` `returned`
  (`HookRunUtil.ts`). A script hook's secret is the name of a machine variable that Talos copies into the child at the
  spawn, never a value in a frame, record, file or log, and only a hook that reads no code gets one; its program comes
  from the main line or the machine, never the ticket's branch. A hook's agent gets no secret, its instructions from the
  main line, its Context through `readFilesForRun`, and, when it reads code, a read-only detached checkout of the commit
  handed over in its session folder; nothing it writes reaches the ticket's worktree. With "May change the code"
  (`codeAccess: worktree`, only after the build and after the review) its agent works in the ticket's worktree instead,
  confined as a worker and judged by its own Customs column (`hook-agent-in-worktree`), and its commits pass its hook
  point's gates again by the gate run outside a slot (`HookCommitGates.ts`) while the ticket waits: a green hands them
  over (`handedOver`, and the run ends with their commit, so the hook is not due again on them), a red resumes the
  hook's agent with a red handoff until its resumes are spent, then it could not run. A worktree no run of its wait
  holds is put back at the commit handed over, so nothing ungated stays behind.
- The spec and the plan are artifacts of their steps on the storage port: each version an `artifact-version` entry of
  `meta.json`, each of User's approvals a `sign-off` entry, written at the file's step only. Their edit session (the
  messages, proposals, proposal mode, the version the agent called ready and the counters, by file) is
  `<data>/artifact-sessions/<number>.json` in the board store (`src/adapters/artifact-sessions/`); its being there opens
  the ticket's documents to their agents. Any markdown file of a ticket has its session there, known by the ticket and
  the file name; a record that holds only other files' sessions says `documentsOpened: false` and opens no document. A
  file and its session change only at the file's step. A message queued in the session of the spec, the plan, the
  ticket's own file in the route "Single ticket" or a markdown file a hook made starts a turn of that file's agent
  (`spec-agent`, `plan-agent`, `ticket-writer`, `editing-agent`), a job named by its file (`Job.fileName`) while the
  file stands at its step; a hook's offer is written as told to User and starts none. The turn stop, Compact and Clear
  of `artifact-session-*` act on that agent. The agent of a file that is no spec or plan proposes edits of it in its
  session (`document propose`, `ready`, `ask`, held to its turn end as a document agent's are): in ask-first they wait
  for User's Apply, in auto-apply they apply at once, each a version stamped `edit-session`, and User's answer to its
  question is its file's next message; it takes no job-level stop or message (`job-is-file-agent`). A plan the planner
  makes alone (`howThePlanIsMade`) takes each of the planner's edits as it comes; in a conversation they wait for User's
  Apply in ask-first. A write reads the texts of their versions through the port before the Board opens
  (`DocumentTextReads.ts`); the Board reads no file, and a Board that only reads without the lock takes the texts and
  records the store's newest write held (`documentTextsAsLastWritten`, `ticketRecordsAsLastWritten`).
- A run gets the ticket's files through `readFilesForRun` at its launch (`RunContextFiles.ts`): the files its step's
  Context names (`ArtifactStepUtil.namesReadByRowOf`), an entry only the route not taken delivers dormant and read by
  nothing; the editing agent of a hook's file reads what that hook's Context or Reads names, from the version its
  ticket's wait entered with; a file of text as labelled data and any other as the path of a read-only copy; a damaged
  file and a name that matches nothing are named to it, and a ticket whose record cannot be used does not start. The
  copies of the ticket's runs that are no longer live go when its next run reads its files, and all of them with the
  ticket.
  Each hand-over of a run, a document agent's version among them, is logged `artifact-handed-over` with `madeFrom`: the
  files the run read, with their versions, and the commit it started from.
- A ticket's `meta.json` records the commit at the start and the end of each round of a run that can change the code
  (`commit-recorded`, queued in the hold that settles the moment by `RunCommitEntries.ts` and the Airlock, and for a
  job a command's hold ended while Hephaestus runs, by its next hold): the builder, the reviewers, a bring-up, a hook
  with "May change the code", the Airlock's parts and User's own runs at Approve the code and at a hook done by User
  whose hook point holds the code (after the build, the review and Approve the code);
  an Airlock agent's end is recorded in a hold before its slot's reset. Each
  recorded commit is kept under `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`, made after the hold, never
  pushed and dropped with the record; a keep that fails is logged `recorded-commit-not-kept` and the sweep at
  Hephaestus's start and at the pass after keeps it. Customs never counts a kept ref, and a tracker still watches only
  its own refs. `meta.json` reaches a run only through a `kept-by-forge` entry of a hook's Context or Reads, as stored
  at the call.
- The pipeline record's agent steps hold their `delivers` and the definition its `ticketArtifactStorage`. A file
  belongs to the first entry of a row's Delivers it matches, letter case ignored and `*` any run of characters
  (`DeliversMatchingUtil`); an artifact changes only at its step (`ArtifactStepUtil`), and every other change is
  refused `artifact-not-at-its-step`.
- Every name the product goes by on a machine (program, data, worktrees and monitor folders, skills, storage and
  environment prefixes, Hephaestus port) is `PRODUCT_NAMES` in `src/shared/constants/ProductNames.ts`; every
  folder, marker, key and removal derives from it. The build is `forge` beside the released program; it keeps its own
  `.forge/` and ignores the released program's data folder.

### Errors and exit codes

- Library code throws `OperationRefusal` (`refused` or `unrepaired`), never writes to the terminal, never exits. A
  Board rule throws `BoardRefusal` (a reason code and facts), which the tracker pipeline wraps as `refused`.
- A refusal thrown from `src/` carries a wordless `detail`; only `cli/` builds one from words (the install-version
  mismatch is its one detail). Every printed refusal is worded by the one refusal-wording util in `src/adapters/`,
  which no service imports.
- `architecture/ErrorThrows.spec.ts` holds that no shipping code throws `new Error(` outside its exact allowlist.
- Exit codes: 0 done or nothing to do; 1 an actionable refusal or unknown command; 2 `unrepaired` or any other
  throw. `cli/Main.ts` maps them, in that one place, and `forge.ts` exits. Five deliberate exit-0
  failures are under Deviations.

### Runtime

- The core names a port for each OS-dependent capability and never a platform. A port and its adapters live in the
  `src/lib/` package of their capability; `platformPortsFor` in `src/lib/platform-ports/PlatformPortsFor.ts` builds
  the one frozen record, `CommandContext.platformPorts`, which services take as a parameter. Talos has no context,
  so `talos.ts` passes `process.platform` to `runTalos`. A platform with no adapter gets a port that
  refuses through its own values, so a command that needs no process still runs.
- Machine setup runs before a command context exists. `setup.sh` and `setup.ps1` only make sure that Bun exists, then
  start `setup.ts`. `setup.ts` gives `process.platform` to the `SetupPlatform` port in `cli/setup/`, and
  `cli/setup/BootstrapScripts.spec.ts` holds that no setup step is in a bootstrap script.
  `cli/setup/SetupImportGraph.spec.ts` holds that setup loads no installed package, so it starts on a fresh clone.
- Three selectors sit outside that record. `FileReplaceFor.ts` reads `process.platform` at call time, since lib writes
  have no context, and keeps its moves on a platform with no adapter, since every tracker write rests on them;
  `claudeCodeAdapterFor` selects `AgentHostFacts`, since the vendor stays in `src/lib/claude-code/`.
  `src/services/hephaestus/HeldSlotCreateFor.ts` reads `process.platform` at call time. The gate slots have no context,
  and they create through the `FileReplace` port. What lib may not read for itself reaches the record as
  `PLATFORM_HOST_FACTS` (`src/shared/PlatformHostFacts.ts`).
- `architecture/PlatformBoundary.spec.ts` holds that no shipping code outside the adapters reads the platform or names a
  platform primitive.
- `architecture/AgentBoundary.spec.ts` holds that no shipping code outside the agent port's adapter
  (`src/lib/claude-code/` and the fake agent's files), comments included, names the vendor, and that no testing helper
  names it but on its listed lines; `architecture/ImportDirection.spec.ts` holds that only `cli/CommandContext.ts` and
  the fake agent import it.
- Keep the adapter layer thin. A portable Bun or Node call stays in the core. Make an adapter only for code that is
  truly specific to a platform.
- `src/lib/platform-ports/PlatformPortsFor.spec.ts` holds that on darwin, linux and win32 each port is an adapter, and
  that an unknown platform gets the ports that refuse. `architecture/PlatformBoundary.spec.ts` also holds that a
  contract spec (`*.contract.spec.ts`) names each Linux, Windows and POSIX adapter and runs it on fakes; its list of
  exceptions is exact.
- Confinement: on macOS and Linux, no gate and no session runs unconfined, and `start` refuses where confinement is
  unavailable. On Windows, gates and sessions run unconfined by design, and no text says that a sandbox refuses
  something there.
- A document never says that a behaviour works on an OS where it never ran. `docs/development/platform-status.md`
  lists, per OS and per port, what never ran.
- The repository tooling is for the owner only, on macOS and Linux. `.claude/hooks/` is bash. `.readme-graphics/` is
  one Python script. It is not part of the product, and it needs no Windows form.
- `eslint.config.js` (`CONFINED_REACHES`, the clock selectors) holds `process.env` to `src/shared/Environment.ts`,
  `process.exit` to `forge.ts`, `talos.ts` and `setup.ts` (Deviations), `process.cwd`, `homedir()` and the
  clock in `src/`, `talos/` and `cli/` to `cli/CommandContext.ts` (`homedir()` also to `setup.ts`), `process.platform`
  and `chmodSync` in shipping code to the sites it names, and `process.chdir` to nowhere. The environment is read
  through documented getters; specs set it in a child process (one exception, Deviations). The product's own variables
  are named from `PRODUCT_NAMES.ENVIRONMENT_PREFIX`, never as literals.
- A command takes everything (directory, now, streams, stdin, prompt, platform, home) from its `CommandContext`.
- Every write of a file a reader may hold open goes through the atomic-file package.

### Generated and installed files

- Generated files stay out of the repository; `init` and `update` install no generated file, only filled templates
  and the skills.
- One manifest, `.forge/version.json` holding `INSTALL_VERSION`, versions everything installed; no file
  carries a stamp. It is written last, so a cut-short run leaves the old version; a fresh `init` writes
  `session-instructions.md` first, so a cut-short one reads as unversioned.
- Bump `INSTALL_VERSION` by hand, in the same commit, when an installed file becomes wrong against the new CLI: a
  command, flag, JSON field, stored state or exit code it names changes meaning or goes, the agent's session-start
  entry's command changes, a placeholder the launch fills in an installed brief is renamed, or an installed file moves
  or is added; worker command lines are runtime and never installed. Wording and `DISPATCH_PROTOCOL` numbers do not bump
  it.
  In the same commit, run `bun run record src/services/hephaestus/InstallChangeWatch.ts`: its recording has the
  install version as its stamp, and `bun run verify` fails on a stale stamp.
  `cli/InstalledSurface.spec.ts` holds the surface side against `cli/FrozenInstalledSurface.json`.
- The version check reads only the manifest; `update` and `init` refuse a newer one. `cli/InstallVersionVerdict.spec.ts`
  holds the verdicts: equal is current; anything else, a missing manifest beside `session-instructions.md`, or an
  unreadable one is a mismatch; missing with neither is current.
- `init` and `update` never write a repository's own instruction file: it holds a repository's conventions only. What
  an older install left there or beside it, they leave; its owner removes it by hand.

### Comments

- `architecture/CommentRuns.spec.ts` holds that no inline comment outside a docblock runs past two lines, that no
  comment, file headers and docblocks included, runs past five lines, and that no comment names a ticket, acceptance or
  question id, a plan section or an artboard; a short pointer to a tracked document under `docs/` may stay. Name
  files in backticks, by the path the head of this file sets. Agreed-and-not-done work lives in `docs/backlog.md`;
  `no-warning-comments` in `eslint.config.js` holds that no TODO does.

### TypeScript and lint

- Bun runs the TypeScript; `tsc` only type-checks, under `tsconfig.json`'s strict options. Write for them:
  `process.env['NAME']`, a written fallback, conditional objects instead of spreading `undefined`.
- `eslint.config.js` holds no `!` non-null assertion, type-only imports as `type` and LF on every platform.
- The root's `.gitattributes` keeps every text file LF on every checkout, held by
  `architecture/LineEndingPolicy.spec.ts`; the root's `.bun-version` pins Bun to the `@types/bun` version that
  `bun.lock` locks, held by `architecture/BunVersionPin.spec.ts`.
- ESLint 9 through `@reliquary/eslint-config`, extended in `eslint.config.js`; `bun run lint` is its statement. The
  testing folders may import devDependencies.

### Tests

- There are two suites. The default suite is every `*.spec.ts` file, and `bun run verify` runs it. The
  real-system suite is every `<Module>.integration.spec.ts` file; `bunfig.toml` keeps it out of `bun test`. The
  architecture tests in `architecture/` are default specs that `bunfig.toml` keeps out of `bun test` too:
  `bun run test:architecture` runs them, and `bun run verify` with them.
- `bun run verify` and the release run no real-system spec. `BOUNDARY_SPECS` in `src/testing/BoundarySpecs.ts`
  lists the real-system specs of each boundary, and `bun run record <boundary>` runs them (with the integration specs
  beside the boundary module) and writes the recording.
- The stamp check in `bun run verify` (`src/testing/CheckRecordingStamps.ts`) reads only the stamps and the installed
  versions. A stale stamp fails `verify`, and the check names the boundary and its record command.
  `SYSTEM_OF_BOUNDARY` in `src/testing/BoundaryRecordings.ts` gives the system of each boundary.
- A boundary with no recording for an OS is not finished for that OS. `bun run verify` lists each of them. Every
  boundary has its darwin recording, which `src/testing/RecordingStamps.spec.ts` holds.
- `architecture/RealSystemSpecs.spec.ts` holds that a default spec makes no real process, git or socket call, that its
  allowlist is exact, and that `BOUNDARY_SPECS` lists every real-system spec and every shipping call site.
- Real git runs only in the git boundary specs (`src/lib/git/*.integration.spec.ts`); every other spec and spec helper
  uses mocks of recorded git responses. `architecture/RealSystemSpecs.spec.ts` holds it, with an exact allowlist. A spec
  whose commands run in a folder with no repository uses `useRecordedGitOutsideAnyRepository`.
- A default spec gets its platform ports from `src/testing/DefaultSpecPlatformPorts.ts`. Its process table and its gate
  confinement give the recorded answers, not the answers of the real system. The preload
  `src/testing/RecordedBoundariesGuard.ts` fails a case of a default spec that starts git or a program of
  `src/testing/RecordedBoundaryPrograms.ts`, or that makes a call that has no recorded answer.
- A wait in a spec is on the state itself, through `src/testing/WaitUntil.ts` or an injected clock or event, never a
  fixed sleep before an assertion; `architecture/SpecSleeps.spec.ts` holds it, its allowlist exact. Every spec file runs
  on the one case deadline, through the preload `src/testing/SharedCaseDeadlinePreload.ts`.
  `docs/development/architecture-tests-and-testing.md` holds the audit.
- A test needing a tool the machine may lack skips through `src/testing/ToolGuard.ts`, its title saying what is
  missing; the preload `src/testing/TestRunReport.ts` counts and names every skip, and
  `EVERY_TOOL_REQUIRED_VARIABLE` (`src/shared/Environment.ts`, built from `ENVIRONMENT_PREFIX`) set to 1 fails them.
  End-to-end suites spawning the binary sit at the layer root.
- `architecture/SpecSkips.spec.ts` holds that no spec skips a test other than through `src/testing/ToolGuard.ts`, and
  holds the exact list of the specs that skip when the run is root.
- Tests never touch live data: every spec works under the scratch root, checked by `src/testing/TrackerIsolation.ts`;
  the binary is spawned only through `cli/testing/CliProcess.ts`.
- No spec starts a real agent session or reaches the host GnuPG: the preload `src/testing/ProgramTrapGuard.ts` puts a
  recording `claude` and a recording `gpgconf` first on the run's and every spawned binary's `PATH`, gives `Bun.which`
  and a spawn without `env` the current `PATH`, and fails the run naming the spec that reached one. Only a real-system
  spec that `BOUNDARY_SPECS` lists under a boundary of the `gpg` system removes the `gpgconf` trap, for its own file,
  through `releaseTrappedProgramForThisSpecFile` (`src/testing/ProgramTraps.ts`, held by its spec).
- A spec never opens a page, a tab or a window, and never makes the operating system act. When a run cannot get an
  answer without this action, write the answer from the documentation of that system and name the source in a comment.
  `architecture/SpecsOpenNoPage.spec.ts` holds that no spec or spec helper starts a program that opens the default
  browser (`open`, `xdg-open`, the Windows handler).
- `architecture/TestFileConventions.spec.ts` holds that no `.test.ts`, `.spec.tsx` or `.dom.tsx` file exists, since
  forge has no page and runs no DOM spec, and that no spec or test helper creates the real process context.

### Documentation and commits

- The root's `CLAUDE.md` holds the rules of the whole repository, and this file holds forge's. Another file in the
  root's `.claude/rules/` holds the rules of one area, and its `paths` list names the folders where it applies, from
  the repository root. A rule is in one file only. These files hold only rules, boundaries and decisions; a change
  that invalidates a rule updates it in the same change.
- forge's instructions are not in these files: they are `.forge/session-instructions.md`, installed from
  `resources/templates/SessionInstructions.md` and printed by the agent's session-start entry.
- `docs/backlog.md` is agreed and not started, with why it waits. `docs/cli.md` is the one reference for commands,
  flags, exit codes and file formats.
- `docs/README.md` is the documentation map.
- `architecture/ProseWrap.spec.ts` holds the 120-column wrap of this file, the files in `.claude/rules/`, `docs/cli.md`,
  `docs/backlog.md`, the skills, the templates under `resources/templates/` and the prompts under
  `resources/prompts/`.
- `architecture/ResearchCodeNames.spec.ts` holds that every `<Name>Util.<member>` and `<Name>Util.ts` the research
  under `docs/research/` and the root's `docs/research/` names is forge's; `architecture/DocumentFigures.spec.ts`
  holds that no figure source or figure alt text names a retired status or ticket kind, and that each figure source
  has its PNG beside it at the rendered size.
- Write new tickets, new agent prompts and new system md text (`CLAUDE.md`, skills, briefs, templates) in ASD-STE100.
  Do not use this rule for human-facing documentation. Do not rewrite existing text: the rule applies only to new text.

### Trackers in a repository

- A change to forge keeps forge's behaviour in every other project, or it is an opt-in feature or a versioned change.
  A need of this repository alone goes in the root's files, not in forge.
- A tracker at its repository's root with no branch namespace asks git exactly what it asked before a tracker could
  sit in a folder, but the keeps of a ticket's recorded commits, which follow the ticket wherever its tracker sits.
  `cli/hephaestus/HephaestusBuildJob.spec.ts` holds this against `cli/hephaestus/FrozenRootTrackerGitCalls.json`.
- A board with the plan off and no hook asks git, moves its ticket and logs as
  `cli/hephaestus/FrozenOneTicketRoute.json` holds. `cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` holds
  this. A change is an amendment in the table, with its package and its decision. An added record or field passes.
- `src/services/tracker/ProjectLocation.ts` gives the five names of a tracker's place: `repositoryRoot`,
  `projectDirectory`, `projectPrefix`, `worktreeRoot` and `projectDirectoryInWorktree`. Use these names in code and
  docs. `src/shared/utils/ProjectPathsUtil.ts` maps a project path to a repository path, which starts with `/`.
- Git runs at a toplevel only: `repositoryRoot` for the main line, `worktreeRoot` for a job. A session in a job's
  worktree starts at `worktreeRoot` and is told the project folder; any other session, a gate and a prepare step start
  in the project folder of their checkout. A resumed session starts where it first started when its agent finds it by
  that folder. `architecture/GitRunsAtAToplevel.spec.ts`, `src/services/hephaestus/SessionPlace.spec.ts` and
  `src/services/lifecycle/GateRun.projectFolder.spec.ts` hold this.
- A tracker in a folder has a branch namespace. It changes only its own folder and the paths of its `reach`, and it
  watches only its own refs; Customs holds both. The trackers of a repository meet in `<git common dir>/forge/`, and
  each file there carries a `version`. `docs/cli.md`, "Trackers in a repository", has the rule.

### Deviations

| Rule | Done instead | Why |
| --- | --- | --- |
| No work at module load. | `forge.ts` runs the command on import, `talos.ts` runs its Talos, `talos/SynchronousCallsThread.ts` answers Talos's synchronous calls as its worker's entry module, `launcher.ts` starts `forge.ts`, `setup.ts` runs the machine setup, the preload `src/testing/TestRunReport.ts` registers its report, the preload `src/testing/ProgramTrapGuard.ts` installs its program traps, the preload `src/testing/SharedCaseDeadlinePreload.ts` registers its loader plugin, the preload `src/testing/RecordedBoundariesGuard.ts` registers its case hooks and its spawn check, the preload `src/testing/TalosOfTheNextProtocolPreload.ts` registers its loader plugin in a Talos a spec spawns, the preload `cli/testing/OtherProductNamesPreload.ts` registers its name swap, the fake agent `src/testing/fake-agent/FakeAgentChild.ts` plays its scenario, `src/testing/CheckRecordingStamps.ts` checks the recording stamps, `src/testing/RecordBoundary.ts` records a boundary. | They are entry points. |
| Only `src/shared/Environment.ts` reads the environment. | `src/lib/git/GitProcess.ts` reads `Bun.env` to give the inherited environment, with the ceiling added, to git. | A `src/lib` package cannot import `src/shared/`. |
| Only `src/shared/Environment.ts` reads the environment. | `talos.ts` reads `SystemRoot` and gives it to `runTalos`, with a reader of any other variable, for the variables that a launch copies. | Talos imports nothing outside `talos/` and the packages it declares, so it cannot reach `src/shared/` (`architecture/TalosClosure.spec.ts`). |
| Specs never set the environment in-process. | `src/shared/Environment.integration.spec.ts` does, once; the preload `src/testing/ProgramTrapGuard.ts` prepends its traps to `PATH`; `src/services/hephaestus/GpgDirectories.integration.spec.ts` removes the `gpgconf` trap from `PATH` for its own file; the preload `src/testing/TestRunReport.ts` sets `TMPDIR` through `moveTemporaryFolderTo` (`src/shared/Environment.ts`, called from `src/testing/ScratchWorkspace.ts`). | It tests the getters themselves; the traps must lead every spawn's `PATH`; the real-system spec of gpgconf must reach the real gpgconf; the run and every child that it starts must use a temp folder of the run's own. |
| A frozen table comes from the previous implementation. | `cli/FrozenInstalledSurface.json` is taken from the installed files. | No previous implementation holds them. |
| A frozen table comes from the previous implementation and is retaken on a change. | `src/domain/talos/FrozenTalosHandshake.json` is never retaken: `src/domain/talos/TalosHandshake.frozen.spec.ts` holds that each frozen `hello` reads as itself, each frozen answer is written byte for byte, and the three frames' keys equal the table's. | The first frame of every Talos protocol is read by `helloFrameOf` alone and must never change, so a Hephaestus of any version can tell a Talos of another (design decision 6). |
| A frozen table comes from the previous implementation and is retaken on a change. | `cli/hephaestus/FrozenOneTicketRoute.json` is amended, never retaken: each change adds an amendment with its package and its decision, and the spec fails on a base that changed after it was taken. | Decision 47 holds the behaviour of the base of the context pipeline run; a later run's observation is not that behaviour. |
| External values are mapped into their type at the boundary. | Talos's `clientFrameOf` maps a `launch` frame with its launch left `unknown` (`ReceivedClientFrame`); `childLaunchOf(value, boardFolder)` maps it at the launch, and a malformed launch is answered `done` with the frame's own `frameId`. A launch names no endpoint, so it is checked against none. | A launch's folders are read against the board folder, which the frame parser does not know, and a frame whose launch is malformed still gets its answer. |
| An older file is refused with `OLDER_FORMAT_ADVICE`. | A `pipeline.json`, or a pipeline version of an earlier format, is refused with its own `older-pipeline` wording: set the pipeline up again (`cli/OlderPipelineRefusal.spec.ts`). A damaged version is set up again too, never repaired: a version is written once. | No release converts a pipeline, so `update` with an earlier program would not help. |
| Only the current stored format is read. | A stored `dispatcherState` `finished` reads as `stopped`. | Stored files are never rewritten; reading it as stopped fails closed. |
| Only the current stored format is read. | A stored open `pipeline-proposal` decision is read, and the Playbook withdraws it at the next pass. | Stored files are never rewritten. The one-shot proposal that the decision accepts is retired. |
| Only the current stored format is read. | A `log.jsonl` record with the job kind or role `onboarder` reads as `pipeline-agent`. | The log is append-only and is never rewritten. |
| Only the current stored format is read. | A `log.jsonl` record of a retired kind (`ticket-grouped`, `ticket-release-marked`, `ticket-release-cleared`), or of the job kind `refresh` or outcome `refreshed`, reads, and nothing logs it. | The log is append-only and is never rewritten. |
| Only the current stored format is read. | A ticket state of format 1 that holds the retired key `commit` reads, and the next write leaves the key out (`TICKET_STATE_FORMAT.RETIRED_KEYS`). | The format did not change, only a key nothing writes left it; refusing such a state as malformed would hold every abandoned or hand-delivered ticket an earlier build wrote. |
| Only the current stored format is read. | A lock or slot record (a lock generation, the Hephaestus lock, an agent slot, a gate run slot) of today's fields reads whatever its version, and is judged by the process it names; one whose process is gone, or that cannot be read, is taken over and logged (`docs/cli.md`, "Lock and slot records"). | Such a record is a holding by a live process, not stored data: refusing it would show a running Hephaestus as down, or stop every command until User removes it. Nothing is converted, so it is no migration. |
| Only `forge.ts` exits. | `talos.ts`, the Talos binary, exits with the code `runTalos` in `talos/` returns, and imports nothing else, held by `architecture/ImportDirection.spec.ts` and `architecture/TalosClosure.spec.ts`. `setup.ts` exits with the code `runSetup` in `cli/setup/` returns, and imports only `cli/`. | It is a second entry point: Hephaestus spawns it, detached, once per board. |
| Every write of a file a reader may hold open goes through the atomic-file package. | Talos appends a child's `events-<instance>.ndjson` in place, fsynced before the child's `end` is written. | An append-only log is never replaced; a reader ignores an unterminated last line. |
| Every write of a file a reader may hold open goes through the atomic-file package. | Hephaestus appends a gate profile's output to `<data>/gate-profile-runs/<P>.ndjson` in place, outside the hold, one line for each piece. | The output stream is append-only and is never replaced; a reader ignores an unterminated last line. |
| Every write of a file a reader may hold open goes through the atomic-file package. | Hephaestus appends `hephaestus.log` in place, one line per write. | A log someone tails is never replaced; an atomic rewrite would break the tail. |
| A service passes a typed problem on, and `src/adapters/` or `cli/` words it at the edge. | Three services take an injected wording port for a problem whose sentence they store: the Airlocks (`AirlocksContext` in `src/services/hephaestus/@types/Airlocks.ts`) for the note of a `merge-refused` decision (`mergeDecisionSentenceOf`, in `AirlockMergeIn.ts` and `AirlockAgents.ts`: a git problem, or an invalid report's problems beside Customs facts) and for the `gitFailure` of a refused Apply (`applyRefusalSentenceOf`, in `ConstitutionCommitAirlock.ts`), `src/services/hephaestus/PipelineChecking.ts` for a pipeline check's `cannot-run` reason (`checkReasonSentenceOf`), and `src/services/hephaestus/GateProfiling.ts` for a research finding's `value` (`findingSentenceOf`). `DrivePass` passes them on from `cli/hephaestus/HephaestusForeground.ts`, which gives the adapters' wording. | Each is a text field of a stored format (the board's decisions, its pipeline setup record and `log.jsonl`): storing the problem in its place changes that format, which this change leaves as it is. |
| A package leaves a refusal as a verdict. | The tracker model's `Board` throws `BoardRefusal`. | A domain class throws a typed domain error. |
| One reference per fact. | `resources/templates/Reference.md`, installed as `.forge/reference.md`, copies three `docs/cli.md` sections verbatim (a ticket's state file, the ticket moves and their rows, the exit codes); a change to either changes both, held by `cli/ReferenceCopies.spec.ts`. | Agents elsewhere cannot read `docs/cli.md`. |
| A failure exits non-zero. | `hook session-start` exits 0 whatever happens, printing nothing on failure and skipping the install check. | A failing session-start entry would reach every session in the repository. |
| A failure exits non-zero. | `hook bash-domains` exits 0 whatever happens, skipping the install check and answering deny through its JSON on any failure. | A hook that errors lets the call through; the deny is what keeps the network inside the ticket's line. |
| A failure exits non-zero. | A verb relayed under a job whose reply does not come within `HATCH_REPLY_TRIES` × `HATCH_REPLY_INTERVAL_MILLISECONDS` prints `queued <requestId>` and exits 0. | The request is written; Hephaestus applies it later, and the id is what a filed finding cites. |
| A clock measures real time. | A running build or review whose event log stands still for `QUIET_JOB_SWEEPS` Hephaestus sweeps opens `quiet-job` (`src/services/hephaestus/IncidentRouter.ts`). An Assistant that is quiet in a turn for the same number of sweeps is ended (`src/services/hephaestus/AssistantSession.ts`). The two watches count sweeps and read no clock. | The two watches are older than this rule. A running session must report in an actual time, so each watch becomes a time bound; this change is not done. |
| A failure exits non-zero. | A monitor registry (`~/.forge-monitor/projects.json`) that cannot be read or written, a newer version or a malformed one is reported on stderr and the command keeps its exit code. | The command's own work is done; the registry is only a pointer for a monitor. |
| Code starts beside its only consumer; never in anticipation. | `src/services/hephaestus/SessionConfinement.ts` wraps a session in forge's `GateConfinement` when its agent adapter declares `ownConfinement: 'none'`, though Claude Code, the one adapter, confines its sessions itself. | The owner's rule of 2026-11-18 makes a session's confinement the port's declaration, not an assumption about the vendor; the path is held by specs over a planted adapter and by the contract integration spec. |
| Code starts beside its only consumer and moves, generalised, on a second one. | The store port `BoardStore` (`src/services/store/BoardStore.ts`) has one adapter, `LocalFilesBoardStore`, and a contract spec, `src/services/store/BoardStore.contract.spec.ts`, that any adapter must pass; `architecture/StoreBoundary.spec.ts` holds that no shipping code outside the adapter names a record's path. | The forge keeps a remote store possible (`docs/monorepo/hephaestus-talos.md`, sections 4 and 5): the seam is fixed before a second adapter exists, and the contract is what a second adapter must pass. |
| Code names no agent vendor (`architecture/AgentBoundary.spec.ts`). | The model tiers `haiku`, `sonnet`, `opus` and `fable` and the efforts up to `max` are forge's tier words in the model, the pipeline and the views. | A pipeline names a tier and an effort; the agent adapter maps them to its own models (`src/domain/tracker-model/constants/AgentSettings.ts:5-7`). |

## Local rules

### Command surface

- No forge tracks this repository. Exercise the CLI under development only in a scratch repository: nobody runs the
  checkout's source here, and nobody runs `init`, `update` or `clear` here.
- The network guard (`hook bash-domains`) starts only from a program outside the tracked folder.
  `src/services/hephaestus/GuardCommand.ts` refuses a runtime or an entry script inside it, and the job's shell commands
  and web fetches are then denied. The owner keeps this guard as it is. Thus the installed forge
  is a second clone outside this repository, updated by pulling.
- Help is one screen, no per-command help; to stdout when asked, to stderr after an unknown command.
- Every command but `init`, `update`, `help`, `status` and `version` checks the install version first
  (`cli/Main.spec.ts`); `hook session-start` and `hook bash-domains` skip it; `stop`
  and `talos-restart` skip it, so a Hephaestus whose install changed can still be inspected, stopped and told to
  restart its Talos. `machine` skips it, because it writes no file of the install. `start` checks the
  repository that it starts.
- A forge never starts at login: no command writes an item that would start one, and after a login a board stays
  stopped until User starts it with `start` or from a client.
- The `--json` answers of `start`, `stop`, `init`, `update`, `version` and `machine` carry
  `answerVersion` (`cli/utils/ProgramAnswerUtil.ts`). With `--json`, a refusal of these commands is
  `{answerVersion, refusal, text}` on stdout at exit 1. A change of shape increases `answerVersion`.
- `architecture/TestFileConventions.spec.ts` holds that no spec starts a Hephaestus without `--port 0`.
- A new command is an entry in `cli/CommandTable.ts`, a block in `cli/HelpText.ts` and a folder in its set, held by
  `cli/CommandTable.spec.ts` and `cli/HelpText.spec.ts`.
- Every mutating command applies a `ControlCommand` through the store's command face (`cli/ApplyCommandOfVerb.ts`),
  whose local adapter runs `writeTracker` in `src/services/tracker/TrackerPipeline.ts` (lock, read into a Board, change,
  writes in `docs/cli.md`'s order, one lock hold; nothing renders), and `cli/RegisterWrittenTracker.ts` registers the
  tracker with the monitor after every write and at Hephaestus's start. A verb that changes the board and is never
  relayed applies a by-hand kind, which the command endpoint refuses. `init` creates a tracker;
  `update`, and `init` on an existing one, never touch its files; each removes a `progress.html` an older version
  left. `status` takes no lock.

### Tickets

- Nobody hand-edits a ticket's state: a ticket's title and request change through `ticket edit` (`ticket-edit`), each
  other field through its verb, and every change is a command the board accepts or refuses. A state holding a key the
  board does not know is unreadable.
- A ticket is its number, which names its state's file. Ticket and task numbers are never reused or gap-filled.
- Only a transition stamps `updated`. The named verbs enforce the legality matrix; `ticket status` skips it on purpose.
- `ticket add` files a draft ticket, `draft`, with no row at any priority; only `ticket ready`, after the readiness
  reading the landing shares (`TicketAcceptanceUtil`), moves it to `committed` and files its row. A track-merge ticket
  (`trackMerge`) is the one exception: Merge to main and Bring main in file it `committed` at once, with its row and
  forge's own text and no readiness reading (`docs/cli.md`, "Tracks"). Only `ticket unready`
  returns a committed ticket that no job has taken to `draft`; no other move does, not even `ticket status`. The filing
  cabinet's drafts are "filing drafts" in help and wording.
- A ticket's `epics` is an ordered list, the first its primary epic, written only when non-empty. An epic with a track
  mark is a track: it decides where its tickets land (`docs/cli.md`, "Tracks"); every other epic only labels its
  tickets.
- `ticket add --track`, `--new-track` and `ticket track` set a ticket's line while no agent has picked it up; a ticket
  is on one track at most.
- A row's `history` holds only what the tool watched.
- A ticket is frozen past its own step: no code writes into its text, a granted waiver is an entry of its record
  `meta.json`, and no code reads a `## Handoff`, a `## Review` or a `## Questions` from it. A report carries no
  hand-over and no review account; a landing accounts for each Acceptance item from the claims of the ticket's newest
  review record; User's answer to a question that outlived its build or review job stays in the log and reaches the
  ticket's next job of that kind in its first message (`docs/cli.md`, "A build job").
- A ticket's file changes only at its step: by its step's hand-over or by User's `artifact edit` (`artifact-edit`),
  never relayed from a job. A builder, a reviewer or a document agent hands over with `artifact hand-over`
  (`artifact-hand-over`), which names no file: Hephaestus lists the job folder `<hatch>/hand-over/` before its hold
  (`JobArtifactFolder.ts`), never following a link, and passes it to the applier through
  `ControlContext.handedOverFolder`; the applier reads and hashes only the files that match the step's Delivers, and the
  Board matches them. A resumed session's new folder gets the files of the folder it worked in at launch. The answer
  travels in the Hatch reply; a run that ends short of an expected file or with one too large fails Customs V21
  (`ExpectedArtifactsUtil.shortfallAtRunEndOf`, the function a script hook's end is to call too); a document agent's run
  ends at its `document ready`, refused `document-run-short-of-files` and failed while a file of its step is missing;
  while its ticket is held the ready is refused `ticket-record-unusable` and the job keeps running. While the ticket is
  held a worker's job waits in Customs; once the record is usable, a run that was held hands its folder over before it
  is judged. A spec or plan agent is bound in turns only until it first delivers its document; after that User manages
  its context: Compact ends it and its successor gets the conversation since User's newest Clear, Clear ends it and its
  successor starts with the document alone. A person's version of a file a hook made, or its edit session's, pins it:
  the hook's later hand-over keeps it, and one from changed inputs is offered in the file's session. An edit of the
  ticket's text at a hook point is a return that enters the hook point again.
- A ticket at an approval, or at a hook done by User, waits for each file of "You must sign off" that its record holds,
  and the code where the list names it, read from its own version (`ApprovalWaitUtil.ts`, `ApprovalSignOffs.ts`). Each
  sign-off is User's alone (`ticket sign-off`, `ticket ready` at ticket review, `code approve`),
  per file and version, a `sign-off` entry of `meta.json` with `USER` beside a `sign-off` log record; the approval
  passes once every file has a sign-off at its current version, and a file whose version changed after its sign-off is
  asked again. A hook done by User halts the ticket at its hook point, launches nothing and holds no slot, is listed
  among what waits on User, and passes on those sign-offs, which are the progress's, or on User's move past it. A held
  ticket's sign-off is refused. No board artifact asks for a sign-off.
- Every move User makes by hand at a hook or an approval says why and is logged with `USER` (`hook-moved-past`,
  `hook-red-accepted`, `approval-moved-past`), and `Board.movesByHandOf` reads each back for the ticket to show. A no
  that halts for User waits with its findings, a script's the tail of its output; it is passed only by User's accept of
  that red (`ticket accept-red`), which names the run whose no it let through, never by a move past, and holds for the
  version of what the hook read. A no that returns the work by itself has no red to accept until its count parks the
  ticket. Where User may run a hook again, move past it or accept its red is one list,
  `TicketHookPointViewUtil.STANDINGS_OF_MOVE`, which the Board's refusals and the view read. `ticket
  move-past-approval` passes ticket review, a hook done by User, Approve the code or the approval of a spec or a plan
  without a sign-off; past a spec or a plan it is an `approval-moved-past` entry of `meta.json`, which the document's
  next step reads as its approval (`MoveOffers.approvalMovePastIsOffered` is where it is offered).
- A review that does not hold stays with its reviewer: the ticket stays in review and the next review job of the round
  carries on that reviewer's session with the items and findings of its review record. The exception is a reviewer
  whose step has "A snapshot of the code" off (`readsTheCode`): it works in a folder of its own, its sandbox denies it
  the ticket's worktree (`LaunchProfile.ts`), it makes no fix and is told no gates, and its review that does not hold
  sends the ticket back in progress, the builder resumed in its session with the review's items and findings. Its
  review ends with `REVIEWED_WITHOUT_THE_CODE_CAUSE`, after which `JobResumption.lastWorkerOf` counts none of the
  reviews of its role since the last other worker, one that ended at its bound included, so such a reviewer never
  counts as the agent that last had the code and never gets a bring-up, while a reviewer of the other role that had the
  code still does. Work a blocking hook's no returns goes to the builder
  before the review and to the reviewer after it, and, before the code, to the agent of the spec, the ticket or the
  plan, whose step opens again, each in its own session, a review that held included, told the hook and its findings
  (`LaunchFacts.returnedWorkOf`). Only a review whose branch could not be brought up to the target, and one of a
  reviewer without the code, goes back to the builder. The two by-hand review bars take their round from the log:
  Hephaestus's count, or one past the highest round recorded, if that is more.
- Every agent that changes the code is told, in its first and its resuming message, the gates of the next gate step
  after its run, from the record (`NextGateStepUtil`), as its definition of done: Build gates after the builder,
  "Builder fixes the merge", returned work before the review and a hook with "May change the code" after the build;
  Review gates after a reviewer's fix, a merge of the main line in the review and such a hook after the review; Airlock
  merge after a conflict at the merge; the gates of the phase the ticket ends in before Approve the code after a
  bring-up: Review gates where it runs a review, Build gates where it does not; none where the step is off. No prompt or
  template lists gates of its own: the one placeholder `{{nextGates}}` names them, and a launch message without it
  gets them after its text. A gate the agent could not run is named in its report's `gatesNotRun`; Hephaestus still runs
  every gate.
- Nothing merges the main line into a reviewed or gated branch unasked: a passing review and a gated build end their
  job; User's "Bring up to date first" (`code bring-up`) launches a `bring-up` job, the ticket's last worker resumed in
  its session, which merges, then the gates of the phase the ticket ends in run, Review gates wherever the pipeline
  runs a review (`BringUps.gatePhaseOf`), whichever worker it resumed; a red past its count, `cannot-resolve` or User's
  stop abandon it, and its branch goes back to where the job started, never over uncommitted changes.
- Under merge approval a ticket that lands on the main line is queued whatever its green and waits at Approve the code;
  where it stands there is computed from the log since it was queued (`CodeApprovals.standingOf`), never stored. User's
  `code approve`, the one control there, signs off in one change each file of its list still open, the branch's commit
  and the review's notes as `code-approval-notes-N.md`, and
  the order of approving is the order of merging; a branch that moved since its approval is no candidate. A move by
  hand past Approve the code stands in for the approval in this pass: it counts no review, enters the hook point after
  Approve the code, and is a candidate in the order of its move whatever its branch did since, taken at the branch's
  commit when the Airlock claims it. The accept is refused neither for a stale green nor for a predicted conflict.
  `merge accept` and `merge update` are gone.
- A review row belongs to its ticket by `reviewOf` alone. A client reads which rows are bars from the Board facts,
  and a bar's name only to order a ticket's bars.
- Every agent's instructions are one document, its role brief, read whole at each launch and resume: a board's copy
  `forge/agents/<file>.md` at the main line's tip, else forge's default `<data>/agents/<file>.md`; a hook's own
  `forge/agents/<hookId>.md`; the product owner's, the pipeline agent's and the Assistant's the program's own text.
  Git is asked for a copy only where the main checkout shows one or a version committed the board's documents; a main
  line git cannot read refuses the launch `instructions-missing`, naming the copy; the notice names its three causes: a
  missing instructions document, a missing constitution, a main line git cannot read. Forge fills nothing in an
  instructions document; the job's facts are in the launch message. The constitution is no part of any instructions:
  it reaches a step's agent whose Context names it, and the pipeline agent, as data in its first message
  (`ConstitutionSection.md`), and again in the message that resumes it once it changed since the session was given it
  (`SessionLabelledData.ts`); the pipeline agent gets the board documents the edit draft changes the same way. Customs
  reads no list of instruction files: V20's guard of `forge/` refuses a change to a board document.
- The board's documents live in `forge/` at the tracker's own folder (`BOARD_DOCUMENTS_FOLDER` in
  `src/shared/constants/BoardDocuments.ts`, the program's name), the constitution as `forge/constitution.md`. Only forge
  writes them: any set of changed board documents is one commit, made by an Airlock job of kind `constitution-commit`
  (`ConstitutionCommits.ts`), whose callers are Apply and "Update pipeline". The constitution and an agent hook's own
  instructions change only in the pipeline's draft (`write-board-document`, by User or by the pipeline agent beside the
  editor, a document's first save its one change), and an update whose documents differ from the main line waits for
  that commit, its version written with the commit as `boardDocumentsCommit` in the hold that lands it
  (`ConstitutionCommitAirlock.ts`). A step's copy of its instructions is made in the draft by `copy-instructions` from
  forge's installed default, with its origin; "Update pipeline" commits `forge/agents/<file>.md` and
  `forge/agents/copied-from/<file>.md` in the one commit, and `return-instructions-to-default` removes both there. The
  origin's blob on the main line is not compared; the copy's own blob guards the pair (`ConstitutionCommits.ts`,
  `baseIsCompared: false`). Forge's default instructions are read only; a rollback changes no document; who
  applied a document is the version whose commit last changed it, else that commit (`BoardDocumentVersions.ts`), with
  its author and the time it was committed, which git is asked only for such a commit. Beside the empty first commit
  that a setup's pipeline agent gets on a main line with no commit (`PipelineAgentSessions.pinSnapshotCommit`), it is
  the one tracked write of the product to a tracked
  repository's main line outside a ticket's landing. The commit runs no gates, because it changes only those documents,
  and one that changes another path never lands. Customs V20 (`CustomsBoardDocumentsCheck.ts`) refuses a build's or a
  review's branch that, as a whole against its target, changes a path under `forge/`, whichever attempt committed it,
  and a folder tracker's Airlock work that does: a resolution, a red gate's fix and a conflict re-reviewer's fix, and a
  bring-up's merge and fixes. A
  root tracker's Airlock work is not judged by V20: its resolution by V10 alone, its fixes by nothing, as for the data
  folder, so there such work can land a change under `forge/`. A session reads the constitution from the main line once
  an Apply committed one or the main checkout shows one, and the installed default where git confirms the main line
  holds none; a change that came by a pull or a merge is read as the main line has it and makes no version of the
  pipeline. A board document's versions are the
  commits of its file on the main line (`BoardDocumentVersions.ts`) (`docs/cli.md`, "Board documents" and "The
  constitution commit").
