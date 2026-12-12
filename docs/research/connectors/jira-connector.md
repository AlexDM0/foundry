---
title: A Jira connector as a Hestia plugin
deck: How work from Jira enters a forge and how its progress goes back, on top of the remote-state design v4.
author: Draft for Alex de Mulder
date: 12 December 2026
---

Remote-state v4 gives every board one storage server, Hestia, which stores the board, streams its changes and relays between Gaia and the engines. It decides nothing about the board; the engines do. [[1]] This page proposes how a connector to Jira, or to Azure DevOps or Trello, fits that design: as a plugin of Hestia that writes work into an intake inbox and reports progress back, with no engine needed for either. Nothing on this page is built or decided.

::: note
**How to read this.** Chapter 1 is the whole idea in one picture: click a part to read what it does. Chapters 2 to 6 build it up, chapter 7 checks it against v4's rules, and chapter 8 asks the decisions that are still open.
:::

## 1. The idea in one picture

::: widget connector-map full kind=diagram
Click a part of the picture. The connector never sends a command and never touches the domain: it writes into the inbox and reads what concerns its own tickets.

### Jira
@id: jira
**The company system the work comes from.** A team moves a ticket into a status such as "Ready for Forge". The connector finds it with a saved search. Later the connector moves the same ticket on as forge works it, and attaches the signed-off spec and plan.

### Jira connector
@id: connector
**A plugin of Hestia, with a loop of its own.** Hestia's settings name it; Hestia starts it, supervises it, restarts it when it dies and holds its Jira credential. It polls Jira, appends requests to the inbox, and follows the stream for its own tickets. It runs apart from Hestia's write path, so a slow or broken Jira never holds up the board.

### Intake inbox
@id: inbox
**Requests from outside, waiting for an engine.** Each request carries its origin (the source and the outside key, for example JIRA-123), its text and its pictures. Hestia checks only what a store checks: shape, size, that the origin is unique, and a quota per source. An engine judges the request when it claims its intake.

### Records and documents
@id: records
**The board, as engines wrote it.** The tickets an intake produced carry the origin they came from, and the inbox request lists the tickets it produced. That stored link is what lets Hestia show a connector its own tickets and nothing else.

### Stream
@id: stream
**Every stored change, as numbered events.** This page proposes that engines also publish named events on it: a hook point reached, a status changed, an artifact delivered or signed off. The connector subscribes from a cursor, so after a restart it catches up instead of missing what happened.

### Artifact storage
@id: artifacts
**The pipeline's artifact adapter, called only by Hestia.** The connector reads the artifacts of its own tickets through Hestia, for example a signed-off `spec.md`, and uploads the ones its settings allow.

### Connector state
@id: state
**A small store per origin, for the connector's bookkeeping.** For example the cursor it read up to, the last Jira status it set for JIRA-123, and the hashes of what it already uploaded. Hestia stores it and never reads it.

### Engines
@id: engines
**Hephaestus with its Talos and agents: the whole domain.** An engine with room claims the intake of a waiting request, runs the product owner, and writes the outcome back onto the request: the tickets it produced, or a refusal with its reason.

### Gaia
@id: gaia
**The Forge UI.** It shows waiting requests even when no engine runs, and User answers the product owner's questions there, as for any intake.
:::

## 2. What v4 already provides

The connector needs little that v4 does not have. [[1]]

- **Hestia stores, streams and relays, and decides nothing.** What a command means, and whether it is allowed, is the engine's to say.
- **Adapters are configured, and their credentials live only where Hestia runs.** No engine or session holds them.
- **The artifact storage adapter can be written by the person who sets up a forge,** and the pipeline chooses it. [[2]] So Hestia already calls code a team wrote.
- **Engines claim one stage of a ticket at a time,** and Hestia lets the first claim win. Intake is a stage like the others.
- **A question to User survives a change of machine** through the continuation record.
- **Intake today** is a product owner job started with text and pictures. Its close submits the drafts it filed, or opens their spec and plan on the spec-then-plan route. [[3]]

v4 also leaves one decision open: how an outside system files its intake once the CLI verbs are gone. Its recommendation is that a connector sends an intake command through Hestia, as Gaia does, and tries again while no engine runs. [[1]] This page proposes a different answer.

## 3. The intake inbox

An intake request is not a command and not board state. It is input from outside that nobody has judged yet, like a letter in a mailbox. Forge already works this way inside a job: a session writes a request into its Hatch folder, and Hephaestus judges it by the job's role when it reads it. [[1]] The inbox is a Hatch for the outside world.

| Who | Does |
| --- | --- |
| The connector | Appends a request: origin, text, pictures. Updates it while nobody has claimed it |
| Hestia | Checks shape, size, a unique origin and a quota per source, as a store would. Streams "request waiting" |
| An engine | Claims the intake of a waiting request, judges it, runs intake, and writes the outcome onto the request |
| Gaia | Shows waiting requests, with or without a running engine |

This keeps v4's rule that only an engine decides what becomes board state. The rule needs one change of wording: outside writers may append to the inbox, and only an engine turns a request into board state.

What the inbox gives:

- **No engine needed to file.** A request waits in the inbox while forge sleeps. Jira does not have to serve as the queue.
- **No duplicate intakes.** The origin is a unique key in storage. A request exists once, so it is claimed once, and two engines cannot each start an intake for JIRA-123.
- **A status the connector can read.** The outcome the engine writes onto the request is the connector's view of what became of its ticket.
- **A refusal arrives later.** A bad request is refused when an engine claims it, not when the connector sends it. The connector reads the refusal from the request or from the stream.

## 4. A plugin, but not inside Hestia's write path

Hestia already has plugins of a kind: its storage adapters. A connector belongs in the same model, named in Hestia's settings with its credential held where Hestia runs. It differs in one way that decides how it runs.

| | Storage adapter | Connector |
| --- | --- | --- |
| Who acts | Hestia calls it | It acts on its own: it polls Jira and follows the stream |
| On the write path | Yes, every write waits on it | No, nothing in forge waits on it |
| When it fails | Hestia cannot store, and should fail loudly | Jira is slow or down, and the board should not notice |

So: one plugin model, two kinds. Adapters are passive: Hestia calls them on its write path. Connectors are active: Hestia starts them under supervision, with an event loop of their own, as a Bun Worker or as a child process. Because the connector's interface is narrow, moving it from one to the other changes nothing in the connector.

The same program can also run on its own, started by hand and pointed at a Hestia with a credential issued to it. That is the road from a program on the side to an official connector without a rewrite.

## 5. The interface

A connector gets a context when Hestia starts it, and nothing else.

| Part | What the connector may do |
| --- | --- |
| `inbox` | Append a request; update its own request while nobody has claimed it |
| `records` | Read its own requests and the tickets they produced |
| `events` | Subscribe to changes for its own origins, from a cursor |
| `artifacts` | Read the artifacts of its own tickets, through Hestia's artifact adapter |
| `state` | Keep a small record per origin for its own bookkeeping |

It gets no board commands and no access to the store beyond these. "Its own" is decided from stored data, the link between a request and its tickets, which is a filter on storage and not a domain decision.

## 6. One Jira ticket, from start to end

::: widget ticket-journey wide kind=steps
Select a step. The connector acts in steps 2, 8 and 9; an engine in steps 5 to 7; Hestia stores and streams throughout.

### Ready in Jira
@tag: 1
A team member moves JIRA-123 into "Ready for Forge". That move is the decision to hand the work to forge.

### The connector files it
@tag: 2
On its next poll the connector finds JIRA-123 with its saved search, turns the description into markdown and the attachments into pictures, and appends a request with origin `jira:JIRA-123`. Filing it again changes nothing: the origin is unique.

### Hestia stores it
@tag: 3
Hestia checks the request's shape, size and quota, stores it and streams "request waiting". No engine has to run.

### Gaia shows it
@tag: 4
Gaia lists the request as waiting. With no engine running, Gaia says so and offers Start on one machine.

### An engine claims the intake
@tag: 5
An engine with a free slot claims the intake of the request; the first claim wins. Now the domain judges it: it starts the product owner, or refuses the request and writes the reason onto it.

### The product owner asks
@tag: 6
If the product owner needs an answer, it stops on a question and writes a continuation record. User answers in Gaia, and any engine with room carries on from the record.

### The ticket exists
@tag: 7
The intake closes with one ticket by default. The engine writes the ticket onto the request, and the ticket carries its origin. From here it is forge's ticket, and it goes through the pipeline like any other.

### Progress goes back
@tag: 8
As the ticket moves, the engine publishes named events. The connector maps them to Jira transitions, for example "In development" when the build starts, and comments with what it may share.

### Artifacts go back
@tag: 9
When the spec or the plan is signed off, the connector reads it through Hestia and attaches it to JIRA-123, if its settings allow that artifact. It records the upload's hash, so a repeated event uploads nothing twice.

### Done
@tag: 10
The ticket merges, which is done when origin has it. The connector moves JIRA-123 to "Done".
:::

## 7. Rules

- **Observers, not gates.** A connector follows the flow; it cannot block it or change it. A team that wants forge to wait for an approval in Jira needs that answer to come back as input, which is a design of its own and not part of this page.
- **At least once, so idempotent.** Events are numbered, and the connector resumes from the cursor it keeps in its state. So it may see an event twice: setting a status twice, or skipping an upload whose hash is already recorded, does no harm.
- **No echo.** When the connector moves a Jira ticket, its next poll sees that change. It ignores changes made by its own Jira user, so its own updates never look like an edit after intake.
- **What leaves forge is configured.** Uploading copies board content into another system. The connector's settings list what may go. By default only the signed-off version of each allowed artifact, and never continuation records or agent notes.
- **Only what Hestia stores.** A code diff and a document's history are read from git, which v4 serves only from an engine through the relay. [[1]] A connector uploads stored artifacts. A link to the ticket's branch or its merge can be built from origin once branches travel.
- **Its own, and nothing else.** A Jira connector never sees a ticket that came from Gaia or from another connector.

## 8. How it fits v4

| v4's rule | How the connector keeps it |
| --- | --- |
| Hestia stores and streams; it decides nothing | Hestia checks a request's shape, size and unique origin, and filters by a stored link. All storage |
| The domain lives in the engine | Only an engine turns a request into board state, when it claims the intake |
| No engine, no commands | The connector sends no command. Filing waits in the inbox; reporting reads what is stored |
| Every adapter's credential lives only where Hestia runs | The Jira credential lives there too, and never reaches an engine or a session |
| One claim per stage | The intake of a request is claimed once; its unique origin makes it exist once |

What it changes in v4:

- **The open decision on filing intake** gets this answer in place of a command through Hestia. The "one way in for every command" still holds: a request is not a command.
- **The third rule's wording:** outside writers may append to the inbox; only an engine decides what becomes board state.
- **Named events on the stream:** engines publish hook points, status changes and artifact sign-offs as events. That also answers v4's open question of whether a sync hook calls the outside system or notifies a subscriber: it notifies, and the Jira token never reaches an engine.
- **Two contracts in `forge-contracts`:** the inbox's format and the connector's interface, versioned as the API is.

## 9. Decisions still open

::: question connector-runtime
How does Hestia run a connector?

### A Worker, supervised by Hestia
@recommended: yes
Its own event loop inside Hestia's process, so a hanging Jira call cannot block a write. Simple to build. A crash or a memory blow-up in the connector can still take Hestia with it.

### A child process, supervised by Hestia
Survives anything the connector does, as Talos does for Hephaestus. Costs a process per connector and a local channel to it.

### In Hestia's process, like a storage adapter
The least work. A slow or broken Jira can then hold up the board, which is the one thing everything waits on.
:::

::: question connector-configuration
Where are a connector's settings kept?

### The mapping committed, the credential in launch settings
@recommended: yes
Which connectors run, the saved search, the status mapping and the artifacts that may leave are committed in `forge/`, with no secret, as v4's committed address of a remote board. The Jira credential is given where Hestia runs. A team changes the mapping with a commit.

### Everything in Hestia's launch settings
Nothing in the repository. Only whoever runs Hestia can change the mapping.

### Everything committed
One place to look, but a credential in a repository is not acceptable.
:::

::: question intake-start
What happens when a request arrives?

### Intake starts by itself; the ticket waits for User
@recommended: yes
Moving the ticket to "Ready for Forge" in Jira was already a person's decision, so an engine with room runs intake at once. The ticket it produces waits for User's approval, as ticket approval does today.

### User accepts each request in Gaia first
Nothing is spent on a request nobody looked at. Every Jira ticket waits for User twice: once to accept, once to approve the ticket.

### Fully automatic
Intake runs and its ticket is readied without User. The fastest, and the one where a badly written Jira ticket goes furthest.
:::

::: question edit-after-claim
What happens when the Jira ticket changes after its intake was claimed?

### Shown to User as a note
@recommended: yes
The connector updates the request; the engine shows the change beside the forge ticket, and User decides what to do with it.

### Ignored
Forge keeps what it took in. Simple, and a change in Jira silently goes nowhere.

### Fed into the ticket
The engine writes the change into the ticket. Changes a ticket that may already be built on.
:::

::: question artifacts-out
Which artifacts go to Jira by default?

### The signed-off spec and plan
@recommended: yes
What a reader in Jira needs to know what will be built, once a person stood behind it.

### Nothing until configured
The safest, and a connector that only moves statuses until a team asks for more.

### Every delivered artifact
Everything as soon as it exists, including drafts and agent notes.
:::

::: question split-tickets
When intake splits one Jira ticket into several forge tickets, how does the Jira ticket move?

### With the first and the last
@recommended: yes
"In development" when the first forge ticket starts building, "Done" when all are merged.

### A Jira sub-task per forge ticket
Each forge ticket moves its own sub-task. More to see in Jira, and the connector writes structure into Jira.
:::

## Sources

1. *Shared state and many machines*, remote-state roadmap v4, 12 December 2026: `docs/research/remote-state/remote-state-v4.html`, sections "The target" (its rules), "Hestia", "The programs", "Claims per stage", "Asking User, anywhere", "Input from outside" and "Decisions".
2. The context pipeline design, decisions 72 to 78 on artifact storage: `docs/monorepo/context-pipeline.md`.
3. Intake in the code on main: `apps/forge/src/domain/tracker-model/IntakeCloses.ts`, `JobControls.ts` (startIntake, closeIntake) and `apps/forge/src/shared/@types/ControlCommand.ts` (intake-start, intake-close).
