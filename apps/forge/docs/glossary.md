# Glossary

> **Question:** What does this word mean here, and which of its meanings is this?
> **Time:** about 10 minutes for the tables before A to Z; after that, look words up.
> **Read first:** nothing.
> **Next:** [Overview](concepts/overview.md), [Ticket lifecycle](concepts/ticket-lifecycle.md), [Docs index](README.md).

## In one screen

`forge` runs AI coding agents on a repository's [tickets](#ticket) and lands their work on the
[main line](#main-line). A [board](#board) is one repository's tickets and everything kept about them. Most of the
eleven capitalised names sit on one ticket's path, and the rest act beside it. Learn where each one sits and most other
words follow.

Most of the eleven names sit on one path from User to the main line. User works through a client of the API. Inside
Hephaestus the Pass runs the Playbook and has Talos run a session, whose requests pass the Hatch and the Bouncer and whose
result passes Customs and the Airlock. Beside that path the Assistant takes incidents, and the Hephaestus lock and
Regrouping act across Hephaestus restarts.

A [session](#session) never touches the board directly: what it sends through the Hatch passes the Bouncer, and what it
says in its event stream and final report is read by Hephaestus and checked by Customs. Gates and reviews are left out
of this path to keep it short.

Several words mean different things in different places: pass, slot, draft, hold and others. If a word could mean two
things, read [Words that mean several things](#words-that-mean-several-things). For anything else, go to
[A to Z](#a-to-z).

A definition here is short. Bounds and values are not repeated here.

## Reading names

Two programs exist: the released `agent-progress` and this build, `forge`. This build uses its own command,
folders and environment prefix, so both can be installed on one machine and neither touches the other's files.
`PRODUCT_NAMES` in `src/shared/constants/ProductNames.ts` is the one source. Documents use these names.

| Documents say | Means | `PRODUCT_NAMES` field |
| --- | --- | --- |
| `forge` | the program | `PROGRAM` |
| `<data>` | `.forge/`, in the repository root | `DATA_FOLDER` |
| `<worktrees>` | `.forge-worktrees/`, in the repository root | `WORKTREES_FOLDER` |
| `<monitor>` | `~/.forge-monitor/` | `MONITOR_FOLDER` |
| `<PREFIX>` | `FORGE_`, the start of every environment variable | `ENVIRONMENT_PREFIX` |
| `forge-po` | the [product owner](#product-owner) skill | `PRODUCT_OWNER_SKILL` |
| `forge-pipeline` | the pipeline setup skill the pipeline agent runs | `PIPELINE_SETUP_SKILL` |

Other files show the released spelling, listed in `ORIGINAL_PRODUCT_NAMES`, for three reasons:

- Source paths keep it: `agent-progress.ts`, `skills/agent-po/`, `skills/agent-pipeline/`.
- This repository's `CLAUDE.md` block and this checkout's own `.agent-progress/` folder belong to the released program,
  not to this code.
- Templates hold placeholders such as `{{program}}`, and an install fills them from `PRODUCT_NAMES`.

Ids in text and output have one of these forms.

| Identifier | Names |
| --- | --- |
| `#003` | a ticket, by its padded id |
| `J<n>` | a [job](#job) |
| `E<n>` | a [decision](#decision) |
| `I<n>` | an [incident](#incident) |
| `D<n>` | a [filing draft](#filing-draft) |

In a command or path, `<J>`, `<E>`, `<I>` and `<D>` stand for one such id, as in `job stop <J>`.

## Words that mean several things

Read the row that fits the context. Component names are capitalised, like the eleven under [In one screen](#in-one-screen).

| Word | Meaning | How to recognise it |
| --- | --- | --- |
| **pass** | the [Pass](#pass), Hephaestus's loop | capitalised; `runOnePass`, `passes` |
| | a [failed pass](#failed-pass), a bound on a ticket's jobs | only in "failed pass"; `FailedPassUtil`, `FAILED_PASSES_BEFORE_PARKING` |
| | a review pass, the same thing as a [review round](#review-round) | code comments, `reviewPassCount`; this documentation says review round |
| **phase** | a pipeline phase: Ticket, Build, Review or Merge, each a list of steps | the pipeline version's `ticketPhase` … `mergePhase` |
| | a [gate phase](#gate-phase): `build`, `review` or `merge` | a gate's `phases`, `greenPhase` on a row, `GatePhase` |
| | an Airlock phase, how far a merge or constitution commit job is | `airlock.phase`: `merge-in` … `landing`, `AirlockPhase` |
| | a setup step of a [setup record](#setup-record) | `stepStates`, `currentStep`: `billing` … `apply` |
| **draft** | a [filing draft](#filing-draft), `D<n>` | `draft` verbs; no status, no [row](#row) |
| | a [draft ticket](#draft-ticket), status `draft` | `#003`; a real ticket, not yet ready |
| **slot** | a [launch slot](#launch-slot) | `LaunchSlotUtil` counts build and review jobs; Hephaestus launches by this, and `status` and the [Next line](#next-line) print it |
| | an [Airlock slot](#airlock-slot), one per [target](#target) | `slotHolderOf`, `Job.airlock`; held by a merge or constitution commit job |
| | a [gate slot](#gate-slot), machine-wide | files in `<monitor>/gate-slots/` |
| | an [epic colour slot](#epic-colour-slot) | the stored `slot` field, set at `epic add`; a colour, no capacity |
| **orchestrator** | the session that drove the board in the first version; no orchestrator exists in this build | [the overview](concepts/overview.md); the only use in these documents |
| | the Assistant, in surviving comments | `UsageMarkerFile.ts`, `ControlCommand.ts`: read as "Assistant" |
| **dispatch** | launching jobs; no dispatcher exists in this build | surviving names: `cli/dispatch/concurrency/`, `DISPATCH_PROTOCOL`, `DispatchQueries`, `dispatchCapacity` |
| | a retired stored record | the `dispatcher-set` log kind, read so an older log stays readable |
| **fixer** | a review's move | `fixer` in `settleReviewPass`: job ends `does-not-hold`, the ticket goes back to a builder |
| **render** | assembling the page payload | `assemblePagePayload`; Hephaestus sends it inside `BoardState` |
| | no command | there is no `render` verb, and no command rebuilds a page |
| **page** | the payload of a client's board view; forge serves no page | `AssembledPagePayload`, the `page` field of `BoardState` |
| **claim** | a report claim | the [builder](#builder) report's `gates`, the [reviewer](#reviewer) report's `claims`; never trusted |
| | a `review-recorded` claim | `ReviewClaim` in the log; counted by `review-stats` |
| | a retired ticket claim | the `ticket claim` verb is unknown; `Board.claimTickets` remains (as built) |
| | a filing-draft claim | `DraftClaim`: who holds the draft |
| **alive** | a live Hephaestus lock | `HephaestusLockReading` verdict `live`: the newest generation names a running process |
| | a live child | `ChildLiveness`: `unlaunched` before Talos launched it, `live` while its child record says it runs, `ended` once Talos recorded its end, `lost` when its record cannot be read or says ended with no end |
| | an agent | no verdict of its own: read through its child, and `agent-crashed` or `talos-lost` says which died |
| **hold** | a [ticket hold](#ticket-hold) | the ticket state's `hold`, such as `parked:<cause>` |
| | a [lock hold](#lock-hold) | one write of the store's local adapter (one `writeTracker` run), as in "in the same hold" |
| | an [install hold](#install-hold) | the runtime state `held-by-install-change` |
| | a review that does not hold | job outcome `does-not-hold`: the review sent the build back; nothing is held |
| **finding** | a recorded review finding | `ReviewFinding`, in a `review-recorded` record |
| | a filed finding | a low ticket a job filed through its Hatch, waiting in `dependsOn` for the ticket that found it |
| **sweep** | Hephaestus's timed [wake](#wake) | `HEPHAESTUS_SWEEP_SECONDS`, `DataFolderWatch`; "silent sweeps" (`silentSweepsOf`) counts those a job's [cursor](#cursor) stood still for |
| | the [Airlock sweep](#airlock-sweep), a step inside a Pass | `airlocks.sweep` |
| **marker** | the [usage marker](#usage-marker) | `<monitor>/usage-limit.json` |
| | a delivery marker | `.sent` and `.delivered` files in a job folder; each says a line went out, written after Talos took it, so a Hephaestus that dies in between sends it again: at least once |
| | an [install marker](#install-marker) | `session-instructions.md`: its presence tells the version check an install exists |
| **request** | a Hatch request | `<worktrees>/hatch/J<n>/requests/<requestId>.json`, a session's file for Hephaestus |
| | a question request | one `AskUserQuestion` call; `requestId` on the decision or in the incident's facts |
| **settled** | a job | ended, and out of `progress.json`; "unsettled jobs" are the stored ones |
| | a ticket | `delivered` or `abandoned`, `SETTLED_TICKET_STATUSES` |
| | a dependency | `reviewed` or `delivered`, `TICKET_STATUSES_THAT_SETTLE_A_DEPENDENCY`; a missing ticket counts as unsettled |
| | a decision or incident | answered, withdrawn or defaulted, and off the board |
| | a [fingerprint](#settled-fingerprint) | the one kept from a Pass that left no unapplied events |
| **move** | an incident move | `IncidentMove`, named after its control command |
| | a ticket move | a status transition; `Board.moveTicket`, the named verbs |
| | a job move | `Jobs.moveJob`, a change of job state |
| | a review's move | what `settleReviewPass` picks: `fixer`, `fresh-reviewer`, `waiver` or `merge-queued` |

### Words often confused

These are different words for neighbouring things. Each row says what separates them.

| Words | Which is which | How to recognise it |
| --- | --- | --- |
| **gate**, **gate step** | a gate is one named check; a gate step (Build gates, Review gates, Airlock merge) places gates in its order and says what a red does | `PipelineGate`; a code agent is told its next gate step's gates as `{{nextGates}}` (`NextGateStepUtil`) |
| **job** | the board's unit of work; it can span child instances | `J<n>`; settled by a `job-ended` log record |
| **child instance** | one launch of a job's child under Talos; a resume launches the next | `child-<n>.json`, `Job.childInstance` |
| **session** | the conversation with Claude Code; it can span jobs | `sessionIdOf`; a build sent back by review resumes it under a further job |
| **attempt** | a fresh try at a build, numbered on the job | `Job.attempt` |
| **reviewed**, **delivered** | `reviewed` is not yet on the main line; a ticket that is `delivered` is on it | shown `Awaiting merge` and `Done`; a track ticket's `reviewed` is `Awaiting merge with main` |
| **handoff**, **red handoff** | a handoff is the moment a session ends and Hephaestus verifies what it left; a red handoff is one whose verification failed | `handoff-red`, and the same session is resumed |
| **landing**, **landed** | landing is any move onto a target; landed is that outcome on the main line only | `src/services/lifecycle/Landing.ts`; `LandingKind`, whose outcome on a track is `integrated` |

## Status words

The stored value is what `<data>/progress.json`, tickets, `status --json` and verbs use. The shown word is the one a
client's board view prints. Rules are in [Ticket lifecycle](concepts/ticket-lifecycle.md).

| Stored value | Stored on | A board view shows |
| --- | --- | --- |
| `draft` | ticket only | Draft |
| `committed` | ticket, row (none yet on a low-priority ticket) | To do |
| `in-progress` | ticket, row | In progress |
| `paused` | row only | Paused |
| `in-review` | ticket, row | Awaiting review |
| `reviewing` | not stored: derived | Reviewing |
| `re-review` | row only | Reviewing (round n) |
| `reviewed` | ticket, row | Awaiting merge; Awaiting merge with main for a ticket on a [track](#track) |
| `delivered` | ticket, its row; a closed [review bar](#review-bar), where it says only that the review ended | Done |
| `abandoned` | ticket, row | Abandoned |

`reviewing` is an `in-review` row of an `in-review` ticket with a review running.

> **Careful.** A ticket whose review passed stays `in-review` while it waits in the [merge queue](#merge-queue), so its
> badge reads Awaiting review, not Awaiting merge: see [reviewed](#reviewed). The four tracks in
> [Ticket lifecycle](concepts/ticket-lifecycle.md) show the status holding still while the ticket moves.

## A to Z

### Acceptance

The `## Acceptance` section of a ticket's text, or of its spec on "Spec, then plan", numbered `A1.`, `A2.` and so on. Home: [CLI reference](cli.md).

### admin folder

`.git/worktrees/<name>`, the folder in the shared `.git` where git keeps a linked [worktree](#worktree)'s `HEAD` and
index. A session is denied every other worktree's.

### agent

An AI coding session launched for a job, running one [role](#role). This documentation says [session](#session) when the
conversation itself matters.

### Airlock

The code that lets one merge at a time into a [target](#target) and lands it, `src/services/hephaestus/Airlocks.ts`.

### Airlock phase

`airlock.phase`, the step a job holding an [Airlock slot](#airlock-slot) is at: `merge-in`, `resolving`, `re-reviewing`,
`gating`, `fixing`, `committing` (a [constitution commit](#constitution-commit) only) or `landing`. The job state stays
`merging`.

### Airlock slot

The one place per [target](#target) in its [Airlock](#airlock), held by a merge or constitution commit job
through `Job.airlock`
(`slotHolderOf`).

### Airlock sweep

The Airlocks' step inside a [Pass](#pass), `airlocks.sweep`, which claims and advances merges. It differs from the timed
[sweep](#sweep).

### alive

Three different things share this word. See [Words that mean several things](#words-that-mean-several-things).

### AskUserQuestion

The vendor's tool through which a session asks a question. Calling it is a [question request](#request), which opens a
[decision](#decision) or an [incident](#incident) (`QuestionRouting`). Roles that may not ask have it removed through
`--disallowedTools`.

### architecture test

A spec in an `architecture/` folder that reads the real tree and fails when a structural rule is broken, proving first
that its scan found something. `bun run test:architecture` runs them, and `bun run verify` too. Home:
[Architecture tests and testing](development/architecture-tests-and-testing.md).

### Assistant

The agent session of the one long-lived job of kind `assistant`, which a board has while its switch is on
(`gate assistant on`; off by default). It receives [incidents](#incident) before User does.

### attempt

`Job.attempt`, from 1. On a build job, one fresh try at the ticket: a fresh agent runs one higher, except a replacement
after a [red handoff](#red-handoff) and a builder resumed after review, which keep it. A review job stores its
[review round](#review-round) here; merge and merge-agent jobs store their own launch count.

### auto mode

The vendor's permission mode, `--permission-mode auto`, under which a classifier approves most tool calls without a
prompt. Every session runs in it, inside the other confinement layers.

### board

One repository's work as one model: tickets, rows, jobs, decisions, incidents and the log, read into the `Board` class.
The [tracker](#tracker) is the same thing on disk.

### `Board` class

The class in `src/domain/tracker-model/Board.ts` that holds a [board](#board) in memory and owns its rules. A command
builds one for each [lock hold](#lock-hold); it never touches a file.

### Bouncer

The pure table of which command, sent through the [Hatch](#hatch), each job role may run,
`src/services/control/Bouncer.ts`. The role comes from the Hatch folder's job record, never from the request.

### bound

A `SCREAMING_CASE` constant that limits a count, such as `FAILED_PASSES_BEFORE_PARKING`, or a step's setting that does,
such as a gate step's count. A resume bound ends in a [park](#park), a replacement or an incident; a [turn
bound](#turn-bound) stops a step's agent, and the [call budget](#call-budget) an Assistant's turn.

### Brief

The `## Brief` section of a ticket's text, which is what its builder reads; on "Spec, then plan" the approved plan takes its place. Home: [CLI reference](cli.md).

### Bring main in

User's command that files a track's bring-main-in ticket (`trackMerge: bring-main-in`): its build merges the main
line's tip into the [track](#track) through a [line merge](#line-merge), and it lands on the track. Nothing else brings
the main line into a track. Home: [CLI reference](cli.md#tracks).

### bring-up

A job of [kind](#job-kind) `bring-up`, asked by User before Approve the code when the ticket's branch is behind the
main line ("Bring up to date first"); forge never runs one unasked. The agent that last had the code merges the main line
into the branch and clears up what that breaks, then the review's gates run again. It ends `brought-up-to-date`, or
`bring-up-abandoned` when a red gate passes its count or the agent cannot resolve a conflict; the approval then starts on
the branch as it was. A ticket that lands on its track has none.

### build job

A job of [kind](#job-kind) `build`, role `builder`, on one ticket's [worktree](#worktree).

### builder

The job role that does a ticket's work and reports.

### call

One top-level assistant turn of a session, however many tool calls it holds. `sessionReadingOf` counts distinct message
ids and leaves out subagents' turns. A [turn bound](#turn-bound) and the [call budget](#call-budget) count these.

### call budget

The [calls](#call) an [Assistant](#assistant) may spend in one turn (`ASSISTANT_TURN_CALL_BUDGET`); past it the turn
ends. The Assistant is no step of the pipeline, so its brief keeps this limit. No step's agent has a call budget, and no
prompt states one: a step's agent has a [turn bound](#turn-bound).

### candidate

A ticket that could start. A launch candidate is what the [Playbook](#playbook) keeps with `candidateOf` and sorts with
`candidateOrder`; a merge candidate is what `mergeCandidatesOf` derives for a [target](#target).

### change size

The bucket `review-stats` files a builder's change under (`CHANGE_SIZE_BUCKETS`), from the lines a review measured. It
differs from the ticket's `size` field, which is the filer's estimate.

### checks line

Retired. No launch, prompt or template names one: every agent that changes the code is told the gates of its next
[gate step](#gate-step) (`NextGateStepUtil`, `{{nextGates}}`). Say [gate](#gate) or gate step.

### child instance

One launch of a job's child under [Talos](#talos), numbered by `Job.childInstance`. Its files carry the number.

### child record

`child-<n>.json` in a child's folder, Talos's record of one child: who runs it, its working directory, its state, the
endings it recognised and its end (`exited`, `signalled`, `spawn-failed`, `paused`, `lease-ended` or `time-bound`) with
its run time. Talos replaces it atomically on each change; a reader gets a verdict, never a throw.

### claim

Five different things share this word. See [Words that mean several things](#words-that-mean-several-things).

### `claude` trap

A stub `claude` first on `PATH` during a test run, which records where it ran and exits non-zero, so no spec starts a
real session. One of the program traps, beside the `gpgconf` one (`src/testing/ProgramTraps.ts`). Home: [Architecture tests and
testing](development/architecture-tests-and-testing.md).

### clean quit

How [Talos](#talos) ends without losing work: it refuses new launches, stops every line at once, asks every agent to
quit at the end of its turn, stops what still runs after 10 seconds and records every end. Its agents' jobs are
interrupted `talos-paused` and resume by themselves; a line ended `paused` runs again, never judged.

### code version

A content hash of the program's shipping files (`CodeVersion.onDisk`). It differs from the [install
version](#install-version), which a person bumps.

### cohort

One group of agents summarised on a line of `usage`: `All`, plus the groups before and after the instant `--since` names
(`UsageCohortUtil.cohortSplitAt`).

### commit point

The atomic rename that lands `hold-journal.json` whole. Before it a [lock hold](#lock-hold) changed nothing; after it
the hold always completes, by replay if need be.

### concurrency limit

The stored number of build and review jobs that may run at once, set with `concurrency`. It sizes the [launch
slots](#launch-slot).

### conditional re-review

A re-review the [pipeline](#pipeline) asks for only past a size: the Re-review step grants one more review round, run by
a fresh `re-reviewer`, when the review's fixes changed more than its `thresholdLines` lines, and Airlock merge's
"Re-review after a conflict" runs a fresh `conflict-re-reviewer` on a conflict resolution of more lines, or one git
cannot measure. With the review phase off none runs.

### constitution

The repository's own rules, a board document: `forge/constitution.md` at the tracker's own folder, committed by Apply
or `pipeline update` and read from the [main line](#main-line) at each launch; where git confirms the main line holds
none, the installed default `<data>/default-constitution.md`. It reaches an agent whose Context names it, and the
pipeline agent, as data in its first message, never as its instructions. Home: [CLI reference](cli.md#board-documents).

### constitution commit

The job of kind `constitution-commit` that commits the board documents an Apply or a `pipeline update` changed
(`forge/constitution.md`, the copies under `forge/agents/`) to the [main line](#main-line) through its
[Airlock](#airlock), in one commit: no role, no agent, no gate, and no path but those files. It is the one write of the
program to the main line outside a ticket's [landing](#landing). Home: [CLI reference](cli.md#the-constitution-commit).

### context roll-over

The swap to a fresh [Assistant](#assistant): an idle one at `ASSISTANT_CONTEXT_TOKENS_BEFORE_FRESH` is stopped, and the
next delivery goes to a new one (`deliverIncidentsWhenIdle`).

> **As built.** A past usage marker skips it.

### control command

One typed change to a board, `ControlCommand` in `src/shared/@types/ControlCommand.ts`. A verb, a [relayed
command](#relayed-command) and Hephaestus's API all reach the same code through it. A control of a client of the API
sends one.

### crash bound

`CRASH_RESUMES_BEFORE_WAITING`, the number of [crash resumes](#crash-resume) a job gets, counted in `crashResumes`,
before the [Playbook](#playbook) leaves it waiting for User's resume. User's resume sets the count back to 0.

### crash resume

A [resume](#resume) after an interruption with a crash cause that User did not instruct. It adds one to the job's
`crashResumes`; other causes add nothing, and a resume User instructed sets the count to 0 and adds nothing.

### cursor

`Job.eventCursor`, the last event of the job's child Hephaestus applied, as instance and sequence, written in the [lock
hold](#lock-hold) that applied it. The job stream's transcript cursor is a separate value.

### Customs

The code that verifies what a session left, `src/services/lifecycle/Customs.ts`: it checks the [report](#report)'s
claims against git and the ticket body instead of believing them. A role's Customs column is the ordered list of
checks it owes (`CHECKS_OF_ROLE`).

### data folder

`.forge/` in the repository root (`DATA_FOLDER`), written `<data>` in these documents. It holds the
[tracker](#tracker).

### decider

A function that takes facts, returns a verdict and fails closed. It acts on nothing and words nothing.

### decision

A question for User, `E<n>`, stored in `progress.json` while open (`Decision`, `DecisionKind`).

### default move

The stored `defaultMove` of an [incident](#incident): the [move](#move) code takes if the Assistant settles nothing.

### delivered

The ticket status that means the work landed on the main line, shown as `Done`; the ticket's own row follows it. A
closed [review bar](#review-bar) also reads `delivered`, which says only that the review ended. Compare
[reviewed](#reviewed).

### dispatch

A surviving name for launching jobs. See [Words that mean several things](#words-that-mean-several-things).

### display state

What a row or ticket shows (`DisplayState`): its stored status, except for the derived `reviewing`. See [Status
words](#status-words).

### draft ticket

A ticket with status `draft`: filed, not yet ready, with no row. `ticket ready` moves it to `committed`. It differs from a
[filing draft](#filing-draft).

### epic

A named collection of tickets, `<data>/epics/<key>.md`. It has no lifecycle: its progress is a roll-up over the tickets
naming it (`EpicRollup`). An epic with a [track mark](#track-mark) is a [track](#track); every other epic only labels
its tickets.

### epic colour slot

The stored `slot` number on an epic, assigned once at `epic add`, which picks its colour (`EPIC_COLOUR_SLOT_COUNT`).

### escaped bug

A bug naming a delivered ticket in its [introducedBy](#introducedby) field, counted by `review-stats`
(`EscapedBugCounts`).

### event broker

`EventBroker`, one per Hephaestus generation, which holds the event ids and replay buffer of `GET /api/events`. Home:
[Hephaestus API](reference/hephaestus-api.md).

### event log

`<data>/jobs/J<n>/events-<instance>.ndjson`, the events one [child instance](#child-instance) wrote. It differs from
the board's [log](#log).

### failed pass

A job on a ticket that ended `failed` or `does-not-hold`, counted by `FailedPassUtil`; enough of them [park](#park) the
ticket. A review that does not hold stays with its reviewer, which fixes its own findings; only a review whose branch could not
be brought up to the target sends the build back, and that counts toward the [handoff cycle](#handoff-cycle).

### fake agent

`FakeAgentAdapter`, an [adapter](#vendor-seam) that scripts a session for specs. It lives in `src/testing/` yet ships,
because `agentAdapterOfThisProcess` chooses it when `fakeAgentIsOn`. Home: [Architecture tests and
testing](development/architecture-tests-and-testing.md).

### fence

`HoldFence.requireStillHeld`, checked before every write of a [lock hold](#lock-hold): it throws once the lock was taken
over, so a holder a platform misjudged as gone writes nothing further.

### filing draft

A working record `D<n>` in `<data>/filing-cabinet/` that a filing session builds tickets from. It is never a ticket: no
status, row or move (`src/domain/tracker-model/Drafts.ts`).

### finding

Something a review found, recorded with class, severity and outcome (`ReviewFinding`), or a low-priority ticket a job
filed through its Hatch, which waits in `dependsOn` for the ticket that found it. See [Words that mean several
things](#words-that-mean-several-things).

### fingerprint

A hash of what a [Pass](#pass) observes, never of time (`fingerprintOf`). An unchanged fingerprint skips the Pass.

### first message

The task a session starts from, `AgentLaunchRequest.firstMessage`. It travels on stdin, never in argv, and a resumed
instance never receives it again.

### fixer

One of a review's moves in build and review code: the ticket goes back to a builder. See [Words that mean several
things](#words-that-mean-several-things).

### forced Pass

A [Pass](#pass) that runs even when the [fingerprint](#fingerprint) is unchanged, because something that moved nothing
on disk woke it: `wake(true)`, as a restart or a quiet job does.

### former track

An epic with `mergedToMainAt`: its track merged to main, and it is a plain epic again. It cannot be a track again yet.

### foundInReview

The ticket state's field naming the ticket whose review found this one.

### frame

One JSON line on Talos's socket, in either direction (`ClientFrame`, `TalosFrame`). The first line of a connection is
`hello`, read by `helloFrameOf` alone and frozen (`FrozenTalosHandshake.json`); an acting frame, `launch`, `input`,
`stop`, `stop-lines` or `quit`, is answered `done`, and `state` tells a child's state and end.

### free-standing row

A [row](#row) with neither `ticket` nor `reviewOf`: tracked work that belongs to no ticket. Compare [own row](#own-row)
and [review bar](#review-bar).

### frozen track

A [track](#track) with an open merge-to-main ticket: nothing joins it, reopens on it or lands on its Airlock until that
ticket is delivered or abandoned (`track-is-merging-to-main`). Derived, never stored.

### gate

One named check in the [pipeline](#pipeline) (`PipelineGate`), placed in one or more [gate steps](#gate-step) and run
on a tree by `GateRun`. Its outcome is `passed`, `failed` or `cannot-run`: a line past Talos's hidden bound could not
run, never red.

### gate step

A step of the pipeline that Hephaestus runs: Build gates, Review gates or Airlock merge. It places gates in its order
and says what a red does, "When a gate fails": return the work, at most its count (2 by default), or halt for User,
which parks the ticket `parked:gate-halts-for-you`. A code agent is told the gates of its next gate step
(`NextGateStepUtil`).

### gate failure note

`gate-failure.md`, the note a [red handoff](#red-handoff) leaves in its job's folder for the resumed session
(`RedHandoff.ts`).

### gate phase

One of `build`, `review` and `merge`: which [gates](#gate) a tree runs at one place, the gates of Build gates, Review
gates and Airlock merge. `build` gates a builder's work and the [merge before review](#merge-before-review), `review` a
reviewer's work and a [bring-up](#bring-up), `merge` the [Airlock](#airlock)'s merged tree. A gate runs in one or more
phases.

### gate profile

One gate run once in one [gate phase](#gate-phase), on User's press only, in a fresh worktree of the main line, to
show how long it takes (`GateProfiling`, `P<n>`). It records no green.

### gate slot

One of the machine-wide files in `<monitor>/gate-slots/` that cap gate runs (`GateRunSlots`, `GATE_RUNS_AT_ONCE`).

### gate-ran

The [log](#log) record of one gate run on a tree, with `tree`, `outcome` and `cached`, and `cacheReports` once a gate
reported its cache. An Airlock reads the newest one to skip gating a
tree that already passed.

### generation

The number in a lock record `generation-<n>` or a [Hephaestus lock](#hephaestus-lock) file `lock-<n>.json`. Each is
created exclusively and never rewritten, so the newest number decides.

### guard hook

The `PreToolUse` hook `forge hook bash-domains`, which refuses network domains off the list that [auto
mode](#auto-mode)'s classifier would grant.

### Handoff

The moment a session ends and Hephaestus verifies what it left. Nothing is written into the ticket: a builder's
[report](#report) carries no hand-over text, and a file its step delivers is handed over from its job folder
(`artifact hand-over`).

### handoff cycle

How many times the same work has been resumed after its session ended, counted per job kind, ticket set and attempt
from the log (`handoffCycleResumesOf`). For a build, each review that sent the work back also counts.

### Hatch

The folder `<worktrees>/hatch/J<n>/` through which a confined session sends requests and reads replies.

### hold

Four different things share this word: a [ticket hold](#ticket-hold), a [lock hold](#lock-hold), an [install
hold](#install-hold) and a review that does not hold. See [Words that mean several
things](#words-that-mean-several-things).

### hold journal

`<data>/hold-journal.json`, the redo journal of a [lock hold](#lock-hold). The next lock holder replays a lock hold cut
short.

### hook

A board's own work at a [hook point](#hook-point), in the order listed: done by an agent (`agent-hook`), a script
(`script-hook`) or User (a sign-off). It declares what it reads, what it delivers and what its no does: never blocks,
returns the work at most its count, or halts for User. It runs once for each version of what it reads, and ends yes,
no or could not run. Home: [CLI reference](cli.md).

### hook point

One of seven places between steps where a ticket waits while its hooks run: after the spec (after the ticket step on
"Single ticket"), after the plan, after the ticket, after the build, after the review, after Approve the code and after
the merge. A ticket keeps the hooks it entered a hook point with. A hook point whose step is off is dormant and keeps its
hooks.

### incident

Operational trouble addressed to the Assistant, `I<n>`, with a default move if nobody settles it (`Incident`,
`IncidentKind`).

### install hold

The state in which a Hephaestus launches and resumes nothing because the [install version](#install-version) changed
under it, runtime state `held-by-install-change`. Its API answers most commands 423. A [restart](#restart) ends
it.

### install marker

`session-instructions.md`, whose presence tells the version check an install exists. See [Words that mean several
things](#words-that-mean-several-things).

### install version

`INSTALL_VERSION`, bumped by hand, stored in `<data>/version.json`. It states which CLI the installed files match.
Compare [code version](#code-version).

### installed brief

One of the six step agents' default instructions that `init` and `update` install into `<data>/agents/<file>.md`
(`spec-writer`, `ticket-writer`, `planner`, `builder`, `reviewer`, `re-reviewer`), replaced at each update and written by
no board. It differs from a ticket's [Brief](#brief).

### instruction file

The one document that tells an agent how to work, read whole at each launch by `InstructionFiles`: a step agent's
board copy `forge/agents/<file>.md` at the main line's tip, else forge's [installed brief](#installed-brief) under
`<data>/agents/`; a hook's agent its own `forge/agents/<hookId>.md`; the product owner, the pipeline agent and the
Assistant the program's own text, never installed. It is never read from a branch, a worktree or a draft. The
[constitution](#constitution) is context, not instructions. No branch lands a change under `forge/`: Customs V20
refuses it whatever the ticket names. V11 judges only gate definition files.

### intake

A [product owner](#product-owner)'s filing conversation, started by `forge intake -- <text>` or the
`intake-start` control command. Its close submits the complete draft tickets it filed for User's ticket review.

### integrated

The landing kind for a [track](#track) branch (`LandingKind`). A ticket that integrated is `reviewed`, awaiting merge
with main: it is delivered when its track merges to main.

### introducedBy

The ticket state's field on a bug naming the delivered ticket whose change introduced it.

### job

The board's unit of work, `J<n>`, stored in `progress.json` while unsettled (`src/domain/tracker-model/@types/Job.ts`). A
merge job runs no agent of its own.

### job kind

`JobKind`: `build`, `review`, `merge`, `merge-agent`, `constitution-commit`, `assistant`, `product-owner`,
`pipeline-agent`, `document-agent`, `agent-hook`, `script-hook` or `bring-up`. It differs from a job's [role](#role). The
retired `refresh` is read in old logs only.

### job state

`JobState`: `launching`, `preparing`, `running`, `waiting-for-answer`, `interrupted`, `awaiting-answer`, `in-customs`,
`gating`, `merging`, `landing` or `stopping`, and `ended` once it leaves the board.

### job outcome

How a job ended (`JobOutcome`): among them `built`, `reviewed`, `round-granted`, `does-not-hold`, `landed`,
`integrated`, `committed`, `failed`, `stopped`, a hook's `said-yes`, `said-no` and `could-not-run`, and a
[bring-up](#bring-up)'s `brought-up-to-date` or `bring-up-abandoned`. The retired `refreshed` is read in old logs only.

### landing

Moving a gated commit onto its [target](#target), `src/services/lifecycle/Landing.ts`. The word covers both targets; the
outcome `landed` means the main line and `integrated` a track branch.

### last worker

A ticket's newest ended build or review job, read from the log whatever the [pipeline](#pipeline) says now, and its
role: the builder, or the reviewer or re-reviewer. With none ended, the reviewer, or the builder with no review step.
It fixes the conflicts and red gates of the [Airlock](#airlock), and a [merge agent](#merge-agent) carries on its
session and its model and effort (`lastWorkerOf`).

### launch slot

Room for one more build or review job under the [concurrency limit](#concurrency-limit), counted from jobs by
`LaunchSlotUtil`: the Playbook's `freeSlotsOf`, `status`, the [Next line](#next-line) and the served board state all read
this one count. Hephaestus serves which jobs hold one as `launchSlots` in `BoardState`.

### line merge

Hephaestus's merge of the main line's tip into a track-merge ticket's fresh worktree when it prepares the job. A
conflicted one goes to the builder to resolve; Customs refuses a build whose HEAD lacks the recorded tip
(`main-not-merged-in`).

### liveness

The verdict on one [child instance](#child-instance) from its [child record](#child-record), `BoardChildren.livenessOf`:
`unlaunched`, `live`, `ended` or `lost`. It says nothing about the agent.

### lock hold

One write of the store's local adapter, a `writeTracker` run under the board's lock, holding every write of one
change: a command through the store's command face or a transaction through its transaction face.

### log

`<data>/log.jsonl`, the board's typed record of what happened, which the Playbook also reads back. It differs from an
[event log](#event-log). Kinds: [CLI reference](cli.md).

### main checkout

The checkout that holds the shared `.git` folder, where the [main line](#main-line) lands. Every [worktree](#worktree)
is linked to it.

### main line

The repository's main branch, the [target](#target) of every ticket on no [track](#track) and of a merge-to-main
ticket. A ticket on no track is on the main line (`TicketLine`).

### marker

A small file or text mark whose presence records a fact. See [Words that mean several
things](#words-that-mean-several-things).

### merge agent

A job of kind `merge-agent`, with the role of the ticket's [last worker](#last-worker), `builder`, `reviewer` or
`re-reviewer`, working under a merge job (`parentJobId`). It resolves a conflict or fixes a red merged tree in the
[Airlock](#airlock), and resumes that worker's session when it can. A `conflict-re-reviewer` is a merge agent too: a
fresh session that re-reviews a large conflict resolution as a [conditional re-review](#conditional-re-review) in the
Airlock.

### merge before review

The merge of the [target](#target)'s tip into a ticket's branch that a review job makes before its reviewer starts,
when the branch lacks that tip, followed by the build [gate phase](#gate-phase). A conflict or a red gate goes back to
the builder. Home: [CLI reference](cli.md#a-review-job).

### merge-behind-track

The refusal of a merge-to-main ticket whose branch lacks its [track](#track)'s tip, from `trackGapOf` before merge-in:
a `merge-refused` decision.

### merge job

A job of [kind](#job-kind) `merge`, with no role and no agent of its own, that carries one ticket through the
[Airlock](#airlock) phases. It holds the [Airlock slot](#airlock-slot) and may launch a [merge agent](#merge-agent).

### merge queue

The tickets whose review passed, waiting per target to land (`mergeQueued` on the row, `MergeQueueFacts`). They stay
`in-review` while they wait. With "You approve the code", a ticket waits at Approve the code in the queue, and the order
of approving is the order of merging; the code's sign-off is an entry of the ticket's `meta.json`.

### Merge to main

User's command that files a [track](#track)'s merge-to-main ticket (`trackMerge: merge-to-main`), once every ticket of
the track is settled. The ticket forks off the track, takes the main line in by a [line merge](#line-merge), runs the
board's gates and is reviewed; its landing on the main line delivers every ticket of the track and removes the mark.
Home: [CLI reference](cli.md#tracks).

### merged tree

The tree a [target](#target) would receive: the target's tip merged with the branch. An Airlock gates this, not the
branch.

### monitor folder

`~/.forge-monitor/`, written `<monitor>` in these documents: the machine-wide folder shared by every board.
It holds the registry, each board's Talos socket and secret, [gate slots](#gate-slot) and the [usage marker](#usage-marker).

### move

A named action. On an [incident](#incident) it is an `IncidentMove`, named after its [control
command](#control-command); on a ticket it is a status transition; a review's move is what `settleReviewPass` picks. See
[Words that mean several things](#words-that-mean-several-things).

### Next line

The last line a human-facing command prints, starting `Next:` (`NextLineUtil`). It reports [launch
slots](#launch-slot) and ready tickets. Home: [CLI reference](cli.md).

### notice

A warning Hephaestus shows and nobody answers (`HephaestusNotice`), such as `dirty-main-checkout`.

### orchestrator

Used only for the session that drove the board in the first version; this build has none. See [Words that mean
several things](#words-that-mean-several-things).

### OS sandbox

Confinement the operating system enforces on a process. The vendor's sandbox holds a session's Bash and its children;
[Seatbelt](#seatbelt) holds gate, prepare and install processes.

### Hephaestus

The one long-running process that owns a board, started by `forge start`. Its [Pass](#pass) launches every
job.

### Hephaestus lock

A file `<data>/hephaestus/lock-<n>.json` created exclusively at each Hephaestus start and never rewritten. The newest
[generation](#generation) decides: if it names a live process, that process is Hephaestus; if not, no Hephaestus is
running (`src/services/hephaestus/HephaestusLock.ts`). It is judged by its process whatever its version, so a live
Hephaestus of older code reads live; one that cannot be read is taken over and logged. The holder removes the
generations below its own. Only a stop releases it; at a [restart](#restart) the old Hephaestus exits with its file
still there, and the [successor](#successor) takes the next generation over the dead one.

### own row

The [row](#row) a ticket holds through its `ticket` key, its bar on the chart. Compare [review bar](#review-bar) and
[free-standing row](#free-standing-row).

### pace path

The dependency chain from the last [wave](#wave) back to the first. A board view's run order takes its
tickets first within a priority.

### park

To hold a ticket `parked:<cause>` and open a `parked` [decision](#decision) for User. A Playbook step and the `ticket
park` verb both do this.

### Pass

One turn of Hephaestus's loop, `runOnePass` in `src/services/hephaestus/DrivePass.ts`: observe, apply, run the
[Playbook](#playbook), then act.

### pending kind switch

A [track](#track)'s kind switch stored on its epic (`pendingTrackKind`, `pendingTrackKindAfter`), made in the hold that
lands the named ticket on the track, so no green of the other gate set lands.

### pipeline

The board's four phases with their steps, hooks, gates, prepare steps and their settings, stored as [pipeline
versions](#pipeline-version); the applied one is what runs. Today's readers still read it in the shape of the retired
`pipeline.json` (`Pipeline`), made from the applied version and the [board settings](#board-settings). Fields: [CLI
reference](cli.md).

### pipeline version

One applied pipeline, `<data>/pipeline-versions/<n>.json`, written once and never rewritten
(`PipelineVersionRecord`): its definition (`PipelineDefinition`), who applied it, how (`apply-pipeline`,
`update-pipeline`, `rollback`), through which channel and when. The highest number is the applied version. A ticket
keeps the version it was filed under (`pipelineVersion`).

### pipeline draft

The one draft of the pipeline, `<data>/pipeline-draft.json` (`PipelineDraftRecord`): a copy of the applied version that
`pipeline edit`, a client's edit mode and the `gate` verbs change, one change per command, and that `pipeline update`
applies as the next version. `pipeline discard` drops it.

### rollback

Applying an earlier [pipeline version](#pipeline-version)'s definition as the next version (`pipeline rollback`): the
history is never rewritten, an open draft is dropped and no board document changes.

### board settings

The forge's settings that no [pipeline version](#pipeline-version) holds, `<data>/board-settings.json`
(`BoardSettingsRecord`): billing, the agent's program, tools, the Assistant's switch and reach.

### pipeline agent

The job kind and role (`pipeline-agent`) of the session that reads a repository and designs its [pipeline](#pipeline)
and constitution with User, through a [setup record](#setup-record), or helps User beside one board document of the
edit draft (`pipeline document-agent`). It runs on forge's own model and effort, runs no script, files no ticket and
writes nothing but its relayed verbs.

### pipeline check

User's check of the gates a [setup record](#setup-record)'s draft changes or adds: the [twice-run](#twice-run) in a
fresh worktree of the main line, its result sent to the [pipeline agent](#pipeline-agent). It records no green.

### Playbook

The pure function that derives what runs next from the board and Hephaestus's observations,
`src/domain/tracker-model/Playbook.ts`. It reads no clock, file or process.

### pipeline-step-ran

The [log](#log) record of one pipeline step line that ran: its kind, name, phase, run time and ending, and a gate's
id, so a renamed gate keeps its runs. The ending may be `cannot-run`, when the line's exit says it could not run. It is
recorded and shown only, as the pipeline facts' `stepRunTimes`.

### prepare step

A step of the pipeline that sets a tree up before the gates run (`PrepareStep`, `prepare-<n>`; `PipelineStep` to today's readers).
Like a gate line it has no time limit in use: one that hangs past Talos's hidden bound could not run.

### processless state

A job state with no process behind it, `PROCESSLESS_JOB_STATES`: `interrupted` or `awaiting-answer`. A move from one
into `running` is a [resume](#resume).

### product owner

The job kind and role that runs a filing intake and writes draft tickets, and the skill `forge-po` it loads.

### projection

What a client's board view is: a view of one document replaced whole, never a store. Closing it loses no record.

### proto-track

A [track](#track) of kind `proto`. It runs the board's gates, as a normal track does, and needs a stored pipeline.

### publish

One complete re-read of the board sent to the browser, `publishState`, after every [Pass](#pass) that does not throw. It
differs from an event, and no publish depends on the one before.

### reach

One use of a process-wide API such as `process.env`. `CONFINED_REACHES` in `eslint.config.js` confines each to its
allowed files. Home: [Architecture tests and testing](development/architecture-tests-and-testing.md).

### readiness position

A ticket's place in the [log](#log): the position of its latest `ticket-committed` or `ticket-reopened` record. Among
ready tickets of one priority it sorts the earlier first (`readinessPositionByTicketId`).

### ready

As a verb, to move a [draft ticket](#draft-ticket) to `committed` with `ticket ready`, which checks its Acceptance and
Brief. As an adjective, a ticket `readyTicketIdsOf` lists, which may start now.

### recorded ticket

A ticket with at least one `review-recorded` log record, the only tickets `review-stats` counts.

### red handoff

A handoff whose gate or Customs check went red (`handoff-red`). The same session is resumed to fix it. Its note is
`gate-failure.md`, the [gate failure note](#gate-failure-note).

### refresh

Retired; read in old logs. A job kind and its outcome `refreshed` that merged the main line into a group branch.

### refusal

A deliberate no, carried as data: `OperationRefusal` with status `refused` or `unrepaired`, or a `BoardRefusal` for a
Board rule. Home: [Refusals](reference/refusals.md).

### Regrouping

What a starting Hephaestus does before its first Pass: it connects to its board's [Talos](#talos), or starts one, reads
each job's child from its [cursor](#cursor) on, and cleans up what died (`src/services/hephaestus/Regrouping.ts`).

### relayed command

A verb run inside a job that travels through the job's [Hatch](#hatch) and is applied by Hephaestus (`jobRouteOf`
answers `relayed`). The session never touches the board itself.

### released program

`agent-progress`, the program on `main`, as opposed to this build. See [Reading names](#reading-names).

### report

The JSON a session leaves as its result, checked against its role's schema (`src/adapters/reports/ReportSchemas.ts`).

### request

A session's file in its [Hatch](#hatch), or one [AskUserQuestion](#askuserquestion) call, each with a `requestId`. See
[Words that mean several things](#words-that-mean-several-things).

### restart

The checked restart of Hephaestus to the code on disk (`src/services/hephaestus/Restart.ts`), sent by `restart`, by the
last step of `update` or by the API command `hephaestus-restart`. First the serving Hephaestus runs the code on disk as
a preflight, `start --preflight`, which reads the board, the jobs, the child records and the install version and reports
in one line. A failed preflight refuses the restart `restart-failed`, and the old Hephaestus keeps driving. After a
passed one the old Hephaestus finishes a landing in progress, writes the ending `handed-over`, closes its listener,
starts its [successor](#successor) and exits, leaving its [Hephaestus lock](#hephaestus-lock) to die with its
process. The successor takes the next generation, so the generation rises by one across a restart. Talos and its
children are not touched. A second restart command while one runs is answered `done` and starts no second preflight.
Nothing takes the board back: a successor that fails leaves no Hephaestus on the board.

### result

The vendor's event that closes a session's turn (`AgentSessionEvent` kind `result`), carrying its [report](#report). On
a job that reports, it moves the job to `in-customs`.

### resume

A job's move into `running` from a [processless state](#processless-state): the next [child
instance](#child-instance) carries on the same [session](#session). It differs from a fresh job, which starts a new
one.

### review bar

A chart row of its own, not the ticket's [row](#row), carrying `reviewOf`, in which one review of a ticket runs
(`src/domain/tracker-model/ReviewBars.ts`).

### review pass

The label `review-stats` prints for one kept `review-recorded` line, one per ticket and [review round](#review-round).
Prose says review round.

### review round

One review of a ticket, numbered by `reviewBarRound` on its bar and by the round of its `review-recorded` record.

### reviewed

The ticket and row status shown as `Awaiting merge`. A [track](#track) ticket rests here on its track branch, shown
as `Awaiting merge with main`, until its track merges to main; a main-line ticket passes through it as the merge lands
(`landOnTheBoard`, `releaseTickets`).

### reviewer

The job role that reviews a ticket's change independently, from the ticket, its plan and test criteria, the
constitution and the code, and reports.

### rework

The code lines a reviewer's own fixes changed, counted by `ReworkCountUtil` from the review's start commit to its head.
It decides the [round verdict](#round-verdict), against the Re-review step's `thresholdLines`
(`REWORK_ROUND_THRESHOLD_LINES` only with no pipeline).

### role

`JobRole`, what an agent is in a job: `builder`, `reviewer`, `re-reviewer`, `conflict-re-reviewer`, `assistant`,
`product-owner`, `pipeline-agent`, `spec-agent`, `plan-agent`, `ticket-writer`, `editing-agent` or `hook-agent`. A
[merge agent](#merge-agent) or a [bring-up](#bring-up) takes its [last worker](#last-worker)'s role, or
`conflict-re-reviewer`; a `document-agent` job's role names its document.

### role brief

The [instruction file](#instruction-file) a step's agent reads: the board's copy `forge/agents/<file>.md` at the main
line's tip, else the [installed brief](#installed-brief) `<data>/agents/<file>.md`. A conflict re-reviewer reads
Re-review's. It differs from a ticket's [Brief](#brief).

### root override

The environment variable `FORGE_ROOT`, which names the repository to use with no walk up from the working
directory. Each program reads only its own. Variables: [CLI reference](cli.md). Home: [Architecture tests and
testing](development/architecture-tests-and-testing.md).

### round verdict

Whether another review round is granted (`RoundVerdictUtil.nextRoundVerdictOf`): rework must exceed its threshold, and
later rounds must also show the findings converging.

### row

One line of the progress chart, the `Task` record, numbered and stored in `progress.json`. A ticket gets one when
readied, except a low-priority ticket, which gets one when it starts or its priority is raised; a ticket without one
that is abandoned before it started stays without one. Code says `task`.

### scratch root

The canonical `tmpdir()`, the only place specs may work; `src/testing/TrackerIsolation.ts` refuses every way out of it.
Home: [Architecture tests and testing](development/architecture-tests-and-testing.md).

### script hook

A [hook](#hook) done by a script (`script-hook`), which Hephaestus runs as a line under [Talos](#talos), from the main
line or the machine, never from the ticket's branch, with a bound in time (one minute for a new one). It may get secrets
the board names, as environment variables of the machine; one that gets a secret reads artifacts only, never code. Its
own risks: a script that prints its secret puts it in its own event log, which forge cannot redact, since it never holds
the value; the line sandbox's network is all or nothing, so a hook given one domain can reach any; and a file of the
main line reaches it as a read-only text copy (`main-line/` in its hatch folder): it finds only the files its command's
words name, a word naming a folder is copied as git's tree listing, and a program run from its copy needs a shebang
(POSIX only).

### seam

The one place the core meets something a port may replace. Six exist, and only the [vendor seam](#vendor-seam) chooses
an implementation at one guarded point.

### Seatbelt

macOS's `sandbox-exec`. A profile from `LineSandbox` holds gate, prepare and install processes, which run
outside any session, a proposal's lines excepted. Where it cannot apply, they run unconfined. It differs from a [worker
profile](#worker-profile).

### serious finding

A finding of severity `would-ship-a-bug` or `acceptance-fails` (`SERIOUS_FINDING_SEVERITIES`).

### session

One conversation with the vendor's agent CLI, Claude Code, named by `sessionIdOf`. A build job sent back by its review
resumes its predecessor's session, so a session can outlive a job.

### session owner

The job whose [session](#session) a job carries on: an earlier builder for a build sent back by its review, otherwise
the job itself (`sessionOwnerJobIdOf`).

### settled

Finished, for good, and said of several things. See [Words that mean several things](#words-that-mean-several-things).

### settled fingerprint

The [fingerprint](#fingerprint) `runOnePass` kept from the last Pass that left no unapplied events (`lastFingerprint`).
A wake that observes the same one skips the Pass, unless forced.

### setup record

`<data>/pipeline-setup.json`, the one open setup of a board's first pipeline (`PipelineSetup`, `S<n>`): its five steps,
Billing, Research, Constitution, Pipeline and Apply, with the findings and questions, saved as each happens, beside the
setup's draft in `<data>/pipeline-draft.json`. Only User's Apply turns it into version 1, committing the board documents
in one [constitution commit](#constitution-commit) first; the record is then removed. The modes `update` and `advise`
are retired: an applied pipeline changes in edit mode.

### side-by-side build

This build under `PRODUCT_NAMES`, whose names differ from the [released program](#released-program)'s so both fit on one
machine. Each keeps its own data folder and ignores the other's, so both may track one repository.

### spec agent, plan agent

The `document-agent` jobs (roles `spec-agent` and `plan-agent`, the agents of the Spec and Plan steps) that
write a ticket's [ticket documents](#ticket-documents) in the spec-then-plan route, each in a read-only snapshot of the
main line of its own, through its relayed `document` verbs. The plan agent writes for one approved spec version, its
job's attempt.

### source mutant

One text rewritten in one module as Bun bundles it (`src/testing/SourceMutant.ts`), so a claim can be watched failing. A
text not found exactly once fails the build. Home: [Architecture tests and testing](development/architecture-tests-and-testing.md).

### stale lock

A lock or slot record whose process is gone, or whose process id now names another process (its start stamp or boot
differs from the one the record names), or that cannot be read at all. The next taker takes it over and logs one line.
Its age frees nothing: a live holder keeps the lock however long it holds, and where the platform cannot read a
process's identity the holder reads as alive. If a platform misjudges a running holder as gone, the [fence](#fence)
stops that holder's writes.

### standing reply

A rule that lets Talos answer a line on the session's stdout without Hephaestus (`StandingReply`). A line no
rule matches waits for Hephaestus.

### successor

The Hephaestus that follows another, on the code on disk: in a [restart](#restart), or after one died. The one a
restart starts runs `start --successor-of <generation>` on the same port. It first waits for the process of that
generation to end, then is a start like any other: start origin `successor`, the install check, the start gate and the
normal claim of the next generation of the [Hephaestus lock](#hephaestus-lock) over the dead one, then
[Regrouping](#regrouping). The `handed-over` ending of the generation it names classifies it `handover`.

### supervision lease

How long [Talos](#talos) lets the board's agents run without a Hephaestus: one minute, renewed every 15 seconds from
Hephaestus's main loop and only while its [Passes](#pass) make progress (`LeaseRenewal.ts`). When it ends, Talos asks
every agent to quit at the end of its turn and the jobs wait, interrupted `lease-ended`, for User's resume. After a gap
in Talos's ticks, such as a sleep, it ends no sooner than one renewal interval later. Lines are never stopped by it.

### sweep

Hephaestus's timed backstop [wake](#wake) (`HEPHAESTUS_SWEEP_SECONDS`). A job's silent sweeps count those its
[cursor](#cursor) stood still for. It differs from the [Airlock sweep](#airlock-sweep).

### Talos

The board's one detached supervisor of children, `talos.ts` and `talos/Talos.ts`, with a protocol version of its
own (`TALOS_PROTOCOL_VERSION`). Hephaestus starts it once per board and talks to it over a local socket in
[frames](#frame); it runs every agent session and every install, prepare, gate and merge line, records each in a [child
record](#child-record) and an event log, and outlives Hephaestus. It holds the [supervision
lease](#supervision-lease), bounds every install, prepare and gate line by a stop no screen shows and no board sets (60
minutes of awake time, `LINE_TIME_BOUND_MILLISECONDS`), past which the line could not run, never red, recognises an
agent's ending on a network outage, and ends by a [clean quit](#clean-quit). Its files are in `<data>/talos/`.

### target

`Job.target`: where the job's ticket lands, the main line or a `track-<key>` branch (`TicketLineUtil.targetBranchOf`).
A merge-to-main ticket's target is the main line, though its worktree forks off its track.

### task

The code's name for a [row](#row).

### ticket

A work item, known by its number such as `#003`. Its state is in the board store, `<data>/ticket-states/003.json`:
title, the filer's request, status, epics, hold, its place in the merge order and the version it was filed under. Its
text is its own document, `ticket.md`, or `spec.md` on "Spec, then plan", an artifact in its storage under
`<data>/tickets/003/` beside its record `meta.json`. Nothing is written into a ticket past its own step.

### ticket documents

A ticket's spec and plan in the spec-then-plan route: the files of the Spec and Plan steps, stored through the storage
port with their versions and sign-offs, and their edit session in `<data>/artifact-sessions/<number>.json`
(`src/domain/tracker-model/TicketDocuments.ts`). The approved spec holds the Acceptance and the approved plan takes the
place of the Brief; a ticket with documents is judged by them ever after. Home: [cli.md](cli.md#ticket-documents).

### ticket hold

The ticket state's field `hold`, whose presence stops launches on that ticket.

### track

An epic with a [track mark](#track-mark): its tickets fork off and land on its branch `track-<key>`, and reach the main
line together through [Merge to main](#merge-to-main). Home: [CLI reference](cli.md#tracks).

### track mark

The epic file keys `track`, `pendingTrackKind` and `pendingTrackKindAfter`; absent on a plain epic.

### tracker

The `<data>` folder and its files, the on-disk form of a [board](#board). Commands find it from the working directory.

### turn bound

The top-level [calls](#call) a step's or a hook's agent may spend, set on its step or hook in the pipeline (the builder
150, the reviewer and the second reviewer 75, a new agent hook 20). At the bound the agent gets the
[wind-down](#wind-down) message. The Spec, Ticket and Plan agents are bound only until they first deliver their
document (75).

### twice-run

Running the gates a draft [pipeline](#pipeline) changes or adds `PROPOSAL_RUN_COUNT` times on one folder
(`ProposalTwiceRun`), on User's [pipeline check](#pipeline-check), to catch a flaky gate and one that leans on what the
first run left.

### undriven gap

The moment in a [restart](#restart) when neither Hephaestus drives the board: from the old one closing its listener
until the [successor](#successor) claims the next [Hephaestus lock](#hephaestus-lock) and serves. Talos and its
children run through it, under the [supervision lease](#supervision-lease) the old one renewed until it exited.

### usage marker

`<monitor>/usage-limit.json`, machine-wide, which stops launches on every board until its `resetsAt`.

### User

The person running the board, written with a capital, matching the code. A document's reader is 'you', and the project's
owner is 'the owner'.

### vendor seam

The `AgentAdapter` interface in `src/lib/agent-launch/AgentAdapter.ts`, the one path from the launch and the session to the
vendor's agent CLI.

### verb

One `forge` command, an entry in `COMMAND_TABLE`, such as `ticket ready`. Home: [CLI reference](cli.md).

### view model

The pure data a client's view renders, derived from the board document by the client.

### waiver

Dropping an Acceptance item: a session proposes it and a `waiver` [decision](#decision) asks User. An item written
`A<n>. Waived: <reason>` is waived. Hephaestus's next [Pass](#pass) after User's answer applies it.

### wake

A request for a [Pass](#pass), `DrivePass.wake`. Wakes during a Pass add exactly one more. Unless
[forced](#forced-pass), the Pass stops at an unchanged [fingerprint](#fingerprint).

### Watcher

The retired name of the per-session process [Talos](#talos) replaced. Dated records still carry the word.

### wave

A board view's grouping of open tickets by the open dependencies in front of them. Drafts and committed
low-priority tickets enter no wave, yet still hold their dependents out of Now. It says nothing about readiness, which
the `Board` class decides. Home: [Running a board](operations/running-a-board.md).

### wind-down

The message that asks a session to finish and report, and the stop mode `wind-down` User can request.

### worker

A job role under the [Bouncer](#bouncer)'s worker rules, `WORKER_ROLES` in `src/services/control/Bouncer.ts`: `builder`
or `reviewer`.

### worker profile

`WorkerProfile`, a role's permissions as neutral data, from `profileOf`. An adapter renders it into vendor settings and
flags. It differs from a [Seatbelt](#seatbelt) profile.

### worktree

A linked git checkout of its own: `<worktrees>/ticket-<id>/` for a ticket, `<worktrees>/track-<key>/` for a
[track](#track).

### worktrees folder

`.forge-worktrees/` in the repository root, written `<worktrees>` in these documents. It holds
[worktrees](#worktree) and the [Hatch](#hatch) folders.

### write-set

What a [lock hold](#lock-hold) must write, the change lists `BoardRecords` keeps: `changedTicketRecords`,
`loggedRecords` and the like.

## In the code

| Concept | Path | Symbol | Spec that holds it |
| --- | --- | --- | --- |
| Product names | `src/shared/constants/ProductNames.ts` | `PRODUCT_NAMES`, `ORIGINAL_PRODUCT_NAMES` | `architecture/ProductNames.spec.ts` |
| Hard-coded product names | `src/shared/constants/ProductNames.ts` | `PRODUCT_NAMES` | `architecture/ProductNameLiterals.spec.ts` |
| Decided component names | every tracked file | `RETIRED_NAMES` | `architecture/ComponentNames.spec.ts` |
| Derived display state | `src/domain/tracker-model/DisplayQueries.ts` | `displayStateFor` | `src/domain/tracker-model/Board.displayQueries.spec.ts` |
