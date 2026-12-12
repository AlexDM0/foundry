---
title: A Jira connector beside Hestia
deck: How work from Jira enters a forge and how its progress goes back, on top of the remote-state design v4.
author: Draft for Alex de Mulder
date: 12 December 2026
---

Remote-state v4 gives every board one storage server, Hestia, which stores the board, streams its changes and relays between Gaia and the engines. It decides nothing about the board; the engines do. [[1]] This page proposes how a connector to Jira, or to Azure DevOps or Trello, fits that design: as an independent program that writes work into an intake inbox, follows the board's events, queries what it needs and keeps Jira in step, with no engine needed for any of it. Nothing on this page is built.

::: note
**How to read this.** Chapter 1 is the whole idea in one picture: click a part to read what it does. Chapters 2 to 9 build it up, chapter 10 checks it against v4's rules, and chapter 11 asks the decisions that are still open.
:::

## 1. The idea in one picture

::: widget connector-map full kind=diagram
Click a part of the picture. The connector is a client of Hestia, as an engine or Gaia is. It never sends a command and never touches the domain: it writes into the inbox and its own state, and reads what concerns its own tickets.

### Jira
@id: jira
**The company system the work comes from.** A team moves a ticket into a status such as "Ready for Forge". The connector finds it with a saved search. Later the connector creates a subtask per forge ticket, moves the tickets on as forge works them, and attaches the signed-off artifacts.

### Jira connector
@id: connector
**An independent program, a client of Hestia.** It runs in a deployment of its own in the cloud, or is started by the launcher on one machine. It holds its own Jira credential and its own credential for Hestia, scoped to its inbox and its own records. It keeps no state of its own: its cursor and bookkeeping live in Hestia, so it can restart anywhere. One connector can serve several boards, one Hestia each.

### Intake inbox
@id: inbox
**Requests from outside, waiting for an engine.** Each request carries its origin (the source and the outside key, for example `jira:JIRA-123`), its text and its pictures. Hestia checks only what a store checks: shape, size, that the origin is unique, and a quota per source. An engine judges the request when it claims its intake.

### Read model
@id: records
**The board as engines assembled it, readable with no engine running.** The connector queries its request by origin, the tickets it produced, each ticket's current body, and each ticket's artifacts. It sees its own origins and nothing else.

### Event log
@id: stream
**Every change, numbered, kept for a week.** The connector asks for the events of its origins after the number it last handled, and follows new ones live with the same call. Older than a week, Hestia answers "cursor expired" and the connector reconciles from the read model.

### Artifact storage
@id: artifacts
**The pipeline's artifact adapter, called only by Hestia.** The connector downloads a version of an artifact of its own tickets through Hestia, for example a signed-off `spec.md`, and uploads the ones its settings allow.

### Connector state
@id: state
**A small record per origin, stored in Hestia.** The cursor, which forge ticket became which Jira subtask, the last status set, and the hashes of the bodies and artifacts already written to Jira. Hestia stores it and never reads it.

### Engines
@id: engines
**Hephaestus with its Talos and agents: the whole domain.** An engine with room claims the intake of a waiting request, runs the product owner, and writes the outcome back onto the request. Engines write the read model and the public events as the board changes.

### Gaia
@id: gaia
**The Forge UI.** It shows waiting requests even when no engine runs, and User answers the product owner's questions there, as for any intake.
:::

## 2. What v4 already provides

The connector needs little that v4 does not have. [[1]]

- **Hestia stores, streams and relays, and decides nothing.** What a command means, and whether it is allowed, is the engine's to say.
- **Clients prove who they are.** A cloud engine uses its platform's workload identity, trusted by configuration on Hestia; on one machine Hestia hands out a token at each start. A connector is one more client, with fewer rights.
- **Engines claim one stage of a ticket at a time,** and Hestia lets the first claim win. Intake is a stage like the others.
- **A question to User survives a change of machine** through the continuation record.
- **Artifacts are stored through an adapter the pipeline chooses,** and only Hestia calls it. [[1]] [[2]]
- **Gaia reads documents engines assembled,** not raw records, so a board with no engine shows what its last engine left. That is v4's recommendation, and the connector's read model follows it.
- **Intake today** is a product owner job started with text and pictures. Its close submits the drafts it filed, or opens their spec and plan on the spec-then-plan route. [[3]]

v4 also leaves one decision open: how an outside system files its intake once the CLI verbs are gone. Its recommendation is that a connector sends an intake command through Hestia, as Gaia does, and tries again while no engine runs. [[1]] This page proposes a different answer.

## 3. The intake inbox

An intake request is not a command and not board state. It is input from outside that nobody has judged yet, like a letter in a mailbox. Forge already works this way inside a job: a session writes a request into its Hatch folder, and Hephaestus judges it by the job's role when it reads it. [[1]] The inbox is a Hatch for the outside world.

| Who | Does |
| --- | --- |
| The connector | Appends a request: origin, text, pictures. Updates it while nobody has claimed it |
| Hestia | Checks shape, size, a unique origin and a quota per source, as a store would. Logs "request waiting" |
| An engine | Claims the intake of a waiting request, judges it, runs intake, and writes the outcome onto the request |
| Gaia | Shows waiting requests, with or without a running engine |

This keeps v4's rule that only an engine decides what becomes board state. The rule needs one change of wording: outside writers may append to the inbox, and only an engine turns a request into board state.

What the inbox gives:

- **No engine needed to file.** A request waits in the inbox while forge sleeps. Jira does not have to serve as the queue.
- **No duplicate intakes.** The origin is a unique key in storage. A request exists once, so it is claimed once, and two engines cannot each start an intake for JIRA-123.
- **A refusal arrives later.** A bad request is refused when an engine claims it, not when the connector sends it. The connector reads the refusal from the request or from the event log.

## 4. An independent client of Hestia

Hestia does not host the connector, start it or hold its credential. The connector is a client, as an engine or Gaia is.

- **Hestia stays as small as v4 wants it.** It holds no credential to an outside system and runs no code tied to one. A broken or slow Jira cannot touch the board.
- **The connector keeps no state of its own.** Its cursor and its bookkeeping per origin live in Hestia, so it can restart anywhere and carry on.
- **It is released on its own.** It updates without touching Hestia, and nothing ties it to Hestia's language or deployment.
- **One connector can serve several boards.** A Jira project maps to a board, each board has its own Hestia, and the connector connects to each.

What it needs in return:

- **An identity of its own, with few rights.** In the cloud, workload identity as an engine has, from a deployment that Hestia trusts by configuration with a connector's rights only. On one machine, a token Hestia issues for that connector; never the token in Hestia's file, which carries an engine's rights.
- **Something that starts it.** In the cloud its own deployment; on one machine the launcher, after Hestia.
- **Patience.** On one machine Hestia is not always running. The connector waits while it is away; Jira holds the work until then.

## 5. What the connector may do

| Part | What the connector may do |
| --- | --- |
| Inbox | Append a request; update its own request while nobody has claimed it |
| Events | Read the events of its own origins after a number, and follow new ones live |
| Read model | Query its requests, the tickets they produced, their bodies and their artifacts |
| Artifacts | Download a version of an artifact of its own tickets |
| State | Keep a small record per origin for its own bookkeeping |

It gets no board commands and no access to the store beyond these. "Its own" is decided from stored data, the link between a request and its tickets, which is a filter on storage and not a domain decision.

## 6. Events: numbered, kept for a week, public

A connector that runs on its own will be away sometimes: a restart, a deployment, an outage of Jira. So events have to be durable and queryable, not only pushed to whoever is connected.

- **Numbered.** Every event gets a number that only goes up. A connector asks for everything of its origins after number N; catching up and following live are the same call.
- **Kept for a week.** Asked for events older than that, Hestia answers "cursor expired" in so many words, never with an empty list. A connector that was away eight days must not conclude that nothing happened.
- **A public vocabulary.** The connector does not read the domain's internal log records, or every change to their format would break the sync. Engines write a small set of public events, versioned in `forge-contracts`, and every event about a ticket carries the ticket's origin.

| Event | Example |
| --- | --- |
| `intake-claimed` | An engine took JIRA-123's request |
| `intake-closed` | JIRA-123 produced T-42, T-43 and T-44, or was refused with a reason |
| `stage-entered` | T-42 entered Build, Review or Merge |
| `hook-point-reached` | A pipeline hook point fired for T-42 |
| `body-changed` | T-42's ticket body has a new version |
| `artifact-signed-off` | Version 2 of T-42's `spec.md` was signed off |
| `ticket-merged` | T-42 is merged, which is done when origin has it |

So "JIRA-123 went to building" is `stage-entered` with origin `jira:JIRA-123` and stage `build`, and the connector maps it to the Jira transition.

## 7. The read model: what is true now

Events say what changed; the read model says what is true now. With events kept for a week, the read model is what lets a connector that was away longer rebuild its view. Engines assemble it as the board changes, as they assemble Gaia's documents, so it is readable with no engine running.

| Query | Answers |
| --- | --- |
| Request by origin | Waiting, claimed, refused with its reason, or closed, and the tickets it produced |
| Ticket | Title, stage, status, origin, the current body (`ticket.md` or `spec.md`) and its hash |
| Artifacts of a ticket | Each artifact's name, version, whether it is signed off, its hash and size |
| Artifact content | One version of one artifact, for upload |
| Events after N | The events of its origins, or "cursor expired" |

## 8. Keeping Jira in step

### One Jira ticket, several forge tickets

When the product owner splits JIRA-123 into T-42, T-43 and T-44:

- **One subtask per forge ticket,** created on `intake-closed`, with the ticket's title and its body as the description.
- **Bodies follow.** When a ticket's body hash changes, the connector updates its subtask's description. What adds to a ticket, a signed-off plan, a review summary, the merge, becomes a comment or an attachment, as configured.
- **Statuses follow.** Each subtask follows its forge ticket. The parent follows its subtasks: building with the first, done when all are merged. Where the team's Jira already rolls a parent up from its subtasks, the connector leaves the parent alone.
- **The subtask mirrors forge.** Its description is forge's: an edit made in Jira is shown to User, never read back as an instruction. Comments people add in Jira are theirs, and the connector leaves them.

With one forge ticket, the default, there is no subtask: the Jira ticket itself follows its forge ticket.

### Never twice

The connector creates a subtask in Jira, then records in Hestia which forge ticket it belongs to. A crash between the two would create the subtask again on retry. So every subtask the connector creates carries the forge ticket's id as a Jira label or property, and before creating one the connector searches Jira for it. The record in Hestia is a cache; Jira is the proof. An attachment carries the hash of its version the same way, so an upload repeated after a crash is recognised.

The connector stores its cursor only after the Jira update succeeded. A crash in between replays the event, so every update must be idempotent: setting "Building" on a ticket that is building changes nothing.

### Reconcile: the safety net

On boot, and whenever its cursor has expired, the connector walks its open origins:

1. Read the request, and the tickets it produced.
2. Make sure each ticket has its subtask: find it by its stamp, or create it.
3. Update every description whose body hash differs from the one recorded.
4. Set each subtask's status and the parent's. Where the Jira workflow forbids jumping, step through the statuses between.
5. Upload every allowed, signed-off artifact version whose hash is not recorded.
6. Carry on from the current event number.

Events make the connector fast; reconcile makes it right. A lost or expired event costs a delay, never a wrong Jira ticket.

### What may leave forge

- **Configured.** Uploading copies board content into another system. The connector's settings list what may go. By default only the signed-off version of each allowed artifact, and never continuation records or agent notes.
- **Only what Hestia stores.** A code diff and a document's history are read from git, which v4 serves from an engine through the relay. [[1]] A link to the ticket's branch or its merge can be built from origin once branches travel.
- **Observers, not gates.** The connector follows the flow; it cannot block it or change it. A team that wants forge to wait for an approval in Jira needs that answer to come back as input, which is a design of its own.
- **No echo.** The connector ignores changes in Jira made by its own Jira user, so its own updates never look like an edit after intake.

## 9. One Jira ticket, from start to end

::: widget ticket-journey wide kind=steps
Select a step. The connector acts in steps 2 and 8 to 10; an engine in steps 5 to 7; Hestia stores and logs throughout.

### Ready in Jira
@tag: 1
A team member moves JIRA-123 into "Ready for Forge". That move is the decision to hand the work to forge.

### The connector files it
@tag: 2
On its next poll the connector finds JIRA-123 with its saved search, turns the description into markdown and the attachments into pictures, and appends a request with origin `jira:JIRA-123`. Filing it again changes nothing: the origin is unique.

### Hestia stores it
@tag: 3
Hestia checks the request's shape, size and quota, stores it and logs "request waiting". No engine has to run.

### Gaia shows it
@tag: 4
Gaia lists the request as waiting. With no engine running, Gaia says so and offers Start on one machine.

### An engine claims the intake
@tag: 5
An engine with a free slot claims the intake of the request; the first claim wins. Now the domain judges it: it starts the product owner, or refuses the request and writes the reason onto it.

### The product owner asks
@tag: 6
If the product owner needs an answer, it stops on a question and writes a continuation record. User answers in Gaia, and any engine with room carries on from the record.

### The tickets exist
@tag: 7
The intake closes, here with three tickets: T-42, T-43 and T-44, each carrying the origin. The engine writes them onto the request and logs `intake-closed`. From here they are forge's tickets.

### Subtasks appear
@tag: 8
The connector reads `intake-closed`, finds no subtask stamped T-42, T-43 or T-44, and creates three, each with its ticket's body. It records the mapping in its state in Hestia.

### Progress and artifacts go back
@tag: 9
As each ticket moves, `stage-entered` moves its subtask, and the parent goes to building with the first. When a spec or plan is signed off, the connector downloads that version through Hestia and attaches it, if its settings allow, and records the hash.

### Done
@tag: 10
Each ticket merges, which is done when origin has it, and `ticket-merged` closes its subtask. When the last one merges, JIRA-123 goes to "Done".
:::

## 10. How it fits v4

| v4's rule | How the connector keeps it |
| --- | --- |
| Hestia stores and streams; it decides nothing | Hestia checks a request's shape, size and unique origin, numbers and keeps events, and filters by a stored link. All storage |
| The domain lives in the engine | Only an engine turns a request into board state, when it claims the intake. Engines write the public events and the read model |
| No engine, no commands | The connector sends no command. Filing waits in the inbox; events and the read model are stored |
| Every connection carries a credential; nothing in the network is trusted for being there | The connector has its own, scoped to its inbox and its own origins |
| One claim per stage | The intake of a request is claimed once; its unique origin makes it exist once |

What it changes in v4:

- **The open decision on filing intake** gets this answer in place of a command through Hestia. The "one way in for every command" still holds: a request is not a command.
- **The third rule's wording:** outside writers may append to the inbox; only an engine decides what becomes board state.
- **Events become a log:** numbered, kept for a week, queryable by origin, with "cursor expired" past the week.
- **Public events and a read model by origin,** written by engines beside Gaia's documents. That also answers v4's open question of whether a sync hook calls the outside system or notifies a subscriber: it notifies, and the Jira credential never reaches an engine.
- **A third kind of client:** next to engines and people, a connector with a scoped credential.
- **Three contracts in `forge-contracts`:** the inbox's format, the public events and the read model, versioned as the API is.

## 11. Decisions still open

::: question connector-credential
How does a connector get its credential for Hestia?

### Registered by a person with write permission
@recommended: yes
As v4 recommends for trusting an engine deployment: a person with write permission on the repository registers the connector's deployment, or on one machine issues it a token, with a connector's rights only.

### Any client in the private network
No registration. Every test and install script on an engine is then a connector too.
:::

::: question local-lifetime
On one machine, does a running connector keep Hestia running?

### No; it waits while Hestia is away
@recommended: yes
A connector does not count as a reader. Hestia still ends when no engine and no person is connected, and Jira holds the work until it is back.

### Yes; it counts as a reader
Requests reach the inbox at once, and Hestia never stops while a connector runs.
:::

::: question intake-start
What happens when a request arrives?

### Intake starts by itself; the ticket waits for User
@recommended: yes
Moving the ticket to "Ready for Forge" in Jira was already a person's decision, so an engine with room runs intake at once. The ticket it produces waits for User's approval, as ticket approval does by default today.

### User accepts each request in Gaia first
Nothing is spent on a request nobody looked at. Every Jira ticket waits for User twice: once to accept, once to approve the ticket.

### Fully automatic
Intake runs and its ticket is readied without User. The fastest, and the one where a badly written Jira ticket goes furthest.
:::

::: question edit-after-claim
What happens when the Jira ticket or one of its subtasks is edited in Jira after intake was claimed?

### Shown to User as a note
@recommended: yes
The connector notices the edit and the engine shows it beside the forge ticket. User decides what to do with it. A subtask's description is restored to forge's at the next sync.

### Ignored
Forge keeps what it took in, and overwrites subtask descriptions silently.

### Fed into the ticket
The engine writes the change into the ticket. It changes a ticket that may already be built on.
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

::: question attachment-versions
When version 3 of a spec is uploaded, what happens to version 2 on the Jira ticket?

### The connector replaces its own older attachment
@recommended: yes
Only the latest version is attached, named with its version, so a reader in Jira is not faced with three specs. The history stays in forge.

### Every version stays
Jira holds the whole history, and a reader has to find the newest.
:::

## Sources

1. *Shared state and many machines*, remote-state roadmap v4, 12 December 2026: `docs/research/remote-state/remote-state-v4.html`, sections "The target" (its rules), "Hestia", "Engines and their identity", "The programs", "Claims per stage", "Asking User, anywhere", "Input from outside" and "Decisions".
2. The context pipeline design, decisions 72 to 78 on artifact storage: `docs/monorepo/context-pipeline.md`.
3. Intake in the code on main: `apps/forge/src/domain/tracker-model/IntakeCloses.ts`, `JobControls.ts` (startIntake, closeIntake) and `apps/forge/src/shared/@types/ControlCommand.ts` (intake-start, intake-close).
