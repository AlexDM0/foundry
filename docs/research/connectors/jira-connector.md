---
title: A Jira connector beside Hestia
deck: How work from Jira enters a forge and how its progress goes back, on Hestia's contract as decided on 16 December 2026.
author: Draft for Alex de Mulder
date: 17 December 2026
---

Hestia is the forge's data service: it stores the forge's state, keeps its events and relays between Gaia and the engines. It decides nothing; the engines do. Its whole interface is one OpenAPI document that any client generates its code from, in any language. [[1]] This page proposes how a connector to Jira, or to Azure DevOps or Trello, fits that design: as an independent client that files ticket requests, follows Hestia's events, reads tickets and their artifacts, and keeps Jira in step if it wants to, with no engine needed for any of it. Nothing on this page is built: Hestia's run builds the models a connector uses, and no connector. [[1]]

::: note
**How to read this.** Chapter 1 is the whole idea in one picture: click a part to read what it does. Chapters 2 to 9 build it up, chapter 10 checks it against Hestia's rules, and chapter 11 asks the decisions that are still open. This page was rewritten on 17 December 2026 to the contract decided on 16 December; the earlier draft's intake inbox, read model, public event vocabulary and connector state in Hestia are gone.
:::

## 1. The idea in one picture

::: widget connector-map full kind=diagram
Click a part of the picture. The connector is a client of Hestia like any other. It never sends a command to an engine and never touches the domain: it files ticket requests, adds external references, and reads tickets, artifacts and events.

### Jira
@id: jira
**The company system the work comes from.** A team moves an issue into a status such as "Ready for Forge". The connector finds it with a saved search. Later the connector may create a subtask per forge ticket, move issues on as forge works them, and attach signed-off artifacts: all of that is the connector's own choice.

### Jira connector
@id: connector
**An independent program, a client of Hestia.** It generates its client from Hestia's OpenAPI document, in whatever language it is written in. It holds its own Jira credential. It is nearly stateless: it keeps one small record of its own, `{ lastSequence, lastActiveAt }`, and everything else it needs it reads from Hestia or Jira, so it can restart anywhere.

### Ticket requests
@id: requests
**Work from outside, waiting to be ingested.** A request has a title, a body, attachments, an opaque `context` whose contents the connector decides (the Jira epic, the issue key, its priority), and a status: `filed`, `picked-up`, `ingested` with the ticket it became, `rejected` with an optional reason, or `withdrawn`. After ingestion it is slimmed to its title, `context`, references and status, so the connector can tell it was processed.

### Tickets and artifacts
@id: records
**What is true now, readable with no engine running.** A ticket is its identity and metadata, its git facts, an append-only list of `stages` (ticketing, building, reviewing, merging) and a derived `state`. Its content lives in artifacts: documents with numbered versions, the first of them the `request` document holding the filer's words. The connector reads them over REST.

### Events
@id: stream
**Every transaction's event, numbered, kept for a week.** At least the newest 100 are kept whatever their age. The connector asks for the events after the number it last handled, filtered to the models it cares about, and follows new ones live with the same call. Before the kept range Hestia answers `resynchronise`, and the connector reconciles.

### External references
@id: references
**"This ticket is known over there."** Records of their own, `{ subject, system, url, data }`, attached to a ticket request or a ticket. The connector adds them; at ingestion the engine copies a request's references onto the new ticket. A connector may add one to any ticket, including one born in forge. They are how the connector finds its own tickets again without storing anything.

### Engines
@id: engines
**Hephaestus with its Talos and agents: the whole domain.** An engine ingests a ticket request when a person (now) or the pipeline's configuration (later) picks it up: the Forge PO turns it into a ticket. Engines are the only writers of tickets.

### Gaia
@id: gaia
**The Forge UI.** It shows tickets and their progress, with or without a running engine. A view of waiting ticket requests comes later.
:::

## 2. What Hestia provides

The connector needs nothing Hestia does not already plan to have. [[1]]

- **Hestia stores, keeps events and relays; it decides nothing** and checks no states. What a change means is the engine's to say.
- **One contract, in standards.** The models are declared as JSON Schema and published as one OpenAPI 3.1 document, served at `GET /api/openapi.json`. A connector in TypeScript, Python, Java or Go generates its client from it and never sees forge's code.
- **Hestia keeps no record of any client.** A connector is just a client; there is no connector registry, inbox or bookkeeping in Hestia.
- **Clients write data, never commands.** A connector files ticket requests and adds external references. Engines react to what is stored.
- **Engines are the only writers of tickets,** so a connector never races an engine on a ticket.
- **Every time is an ISO 8601 string in UTC with `Z`,** and every change has a sequence number.
- **Compatibility is part of the contract.** A field added to an answer breaks nothing; a field added to a write has a default; a new required field comes with a new endpoint version, and breaking changes are detected when Hestia is built.

## 3. Ticket requests

A ticket request is input from outside that nobody has judged yet: the Jira issue as it stood when the team handed it to forge.

| Field | What |
| --- | --- |
| `title` | the issue's summary |
| `body` | the issue's description, as markdown |
| `attachments` | the issue's attachments, uploaded as files by their content hash |
| `context` | opaque JSON the connector fills: the Jira epic, the issue key and type, its priority, the reporter. Forge does not interpret it; whoever ingests the request reads it |
| `status` | `filed`, `picked-up`, `ingested` (with `ticketId`), `rejected` (with an optional `reason`), `withdrawn` |

| Who | Does |
| --- | --- |
| The connector | Files a request with its external reference (`system: jira`, the issue key in `data`, the issue's address in `url`). May change it, or withdraw it, while it waits |
| Hestia | Stores it, checks its shape against the contract, and records the event. Nothing more |
| An engine | When the request is picked up, by a person now or by the pipeline's configuration later, sets `picked-up`, runs the Forge PO, and on ingestion writes the ticket, copies the references, and slims the request |
| Gaia | Later, a view of waiting requests |

What ingestion does:

- **The body becomes the ticket's `request` document,** the filer's words kept as an artifact; the Forge PO writes the ticket document from it.
- **The attachments become the ticket's resources,** and the title its title, editable afterwards.
- **The request's external references are copied onto the ticket,** so the connector recognises it.
- **The request is slimmed** to its title, `context`, references and status. Undoing a request means deleting that slim record; the connector then files the issue again.

From ingestion on, the ticket is wholly forge's. Its content in forge may differ from the issue in Jira; the Jira body was only the first input.

## 4. An independent client of Hestia

Hestia does not host the connector, start it or hold its credential.

- **Hestia stays small.** It holds no credential to an outside system and runs no code tied to one. A broken or slow Jira cannot touch the forge.
- **The connector is nearly stateless.** It keeps `{ lastSequence, lastActiveAt }` in a small record of its own: a file, one parameter in its platform's store, one key. `lastSequence` tells Hestia where to replay from; `lastActiveAt` tells Jira what changed while the connector was down. The record is written after an event is handled, so a crash replays a few events and never skips one. If it is lost, the connector reconciles (chapter 8).
- **Everything else is read.** Which forge ticket belongs to which Jira issue is an external reference in Hestia, and a stamp on the Jira side; neither needs the connector to remember.
- **It is released on its own,** in any language, against a version of Hestia's document.
- **One connector can serve several forges,** one Hestia each.

What it needs in return: a token for Hestia and something that starts it. Both wait for the work on authentication and roles, which is deferred; until then Hestia's loopback tokens are the only ones.

## 5. What the connector may do

| Model | What the connector may do |
| --- | --- |
| Ticket request | File one; change or withdraw its own; read |
| External reference | Add, change or remove, on a request or on any ticket; read |
| Ticket, its stages and state | Read |
| Documents and resources | Read, and download a version's file |
| Events | Read after a sequence number, filtered by model, and follow live |

It sends no command to an engine and writes no ticket. Until roles exist this is a rule of the design, not something Hestia enforces.

## 6. Events: numbered, kept, filtered

A connector that runs on its own will be away sometimes: a restart, a deployment, an outage of Jira.

- **One event per transaction, numbered.** The number is the transaction's sequence number. The event carries the new value of every instance the transaction changed.
- **Kept for a week, and at least the newest 100,** whatever their age, persisted through restarts of Hestia.
- **Replay and live are one call:** `GET /api/v1/events?after=<sequence>&models=ticket,ticket-request,document`, as server-sent events whose `id` is the sequence number.
- **Before the kept range, `resynchronise`,** never an empty list: a connector that was away eight days must not conclude that nothing happened.

There is no separate public event vocabulary. The connector reads the models' own changes, which the contract versions like everything else:

| What the connector sees | What it means |
| --- | --- |
| Its request's `status` becomes `picked-up` | Someone started ingesting the issue |
| Its request becomes `ingested` with a `ticketId` | The issue became that ticket |
| Its request becomes `rejected` | Forge declined it, with the reason if one was given |
| A ticket it references gains a `stages` entry of type `building` | The ticket went to building |
| A stage entry ends with outcome `returned` | Review sent the work back |
| A document version is approved | A spec or plan was signed off |
| A `merging` entry ends with outcome `merged` | The ticket is merged |

So "JIRA-123 went to building" is a ticket event whose ticket carries an external reference with `system: jira` and key `JIRA-123`, and whose newest stage entry is `building`. The connector maps that to the Jira transition.

## 7. Reading what is true now

Events say what changed; the models say what is true now. With events kept for a week, reading the models is what lets a connector that was away longer rebuild its view.

| Query | Answers |
| --- | --- |
| Ticket requests with its references | Each request's status, and the ticket it became |
| Tickets with an external reference of `system: jira` | Every forge ticket the connector knows, with its `stages` and its derived `state` |
| A ticket's documents | Each document's kind, versions and approvals, and each version's file hash and size |
| A document version's file | The bytes, for an upload to Jira |
| Events after N | The changes since, or `resynchronise` |

Every list comes in one page envelope, `{ items, nextCursor, sequence }`, so the connector knows exactly which sequence number its reading stands at.

## 8. Keeping Jira in step

Syncing back is the connector's own business: forge requires none of it. What follows is how this connector would do it.

### One Jira issue, one or several forge tickets

With one forge ticket, the default, the Jira issue itself follows its forge ticket. When the Forge PO splits the work into several tickets, the connector may create one Jira subtask per forge ticket and add an external reference for each to its ticket. Whether one request can become several tickets is still open (chapter 11).

- **Statuses follow** a ticket's newest stage entry. The parent follows its subtasks: building with the first, done when all are merged. Where the team's Jira already rolls a parent up, the connector leaves it alone.
- **Updates are "set to X",** never "one step on", so replaying an event changes nothing the second time.
- **Edits in Jira after ingestion are Jira's.** Forge owns the ticket; the connector does not read an edit in Jira back into forge.

### Never twice

The connector creates a subtask in Jira, then adds the external reference in Hestia. A crash between the two would create the subtask again on retry. So every subtask the connector creates carries the forge ticket's id as a Jira label or property, and before creating one the connector searches Jira for it. An attachment carries the hash of its version the same way, so an upload repeated after a crash is recognised.

Before filing a request, the connector looks for a ticket request or ticket that already carries the issue's reference. A slim, ingested request says the issue was processed; no reference at all, after an undo, means it may be filed again.

### No echo

When Jira reports a change, the connector compares it with the ticket's current state in Hestia. If they already agree, the change came from forge, through the connector itself, and it ignores it.

### Reconcile: the safety net

On boot, and whenever Hestia answers `resynchronise` or the connector's record is lost, it walks what it knows:

1. Read every ticket request and ticket with an external reference of `system: jira`.
2. Ask Jira for issues updated since `lastActiveAt`, and for "Ready for Forge" issues with no forge reference, to catch webhooks it missed.
3. Make sure each ticket that should have a subtask has one: find it by its stamp, or create it.
4. Set each issue's status from its ticket's stages. Where the Jira workflow forbids jumping, step through the statuses between.
5. Upload every allowed, approved document version whose hash is not on the issue yet.
6. Carry on from the current sequence number.

Events make the connector fast; reconcile makes it right. A lost or expired event costs a delay, never a wrong Jira issue.

### What may leave forge

- **Configured.** Uploading copies forge's content into another system. The connector's settings list what may go. By default only the approved version of each allowed document, never agent notes.
- **Only what Hestia stores.** A code diff or a branch's commits live in git, which Hestia does not serve; an engine serves them through the relay to Gaia, not to clients.
- **Observers, not gates.** The connector follows the flow; it cannot block or change it. A team that wants forge to wait for an approval in Jira needs that answer to come back as input, which is a design of its own.

## 9. One Jira issue, from start to end

::: widget ticket-journey wide kind=steps
Select a step. The connector acts in steps 2 and 7 to 9; a person and an engine in steps 4 to 6; Hestia stores and records events throughout.

### Ready in Jira
@tag: 1
A team member moves JIRA-123 into "Ready for Forge". That move is the decision to hand the work to forge.

### The connector files it
@tag: 2
On its next poll the connector finds JIRA-123 with its saved search, sees no ticket request or ticket carrying its reference, turns the description into markdown and the attachments into files, and files a ticket request with its `context` and an external reference `system: jira`, key `JIRA-123`.

### Hestia stores it
@tag: 3
Hestia checks the request against the contract, stores it, and records the event. No engine has to run.

### Someone picks it up
@tag: 4
A person picks the request up now; later the pipeline's configuration may do it by itself. An engine sets the request to `picked-up` and starts the Forge PO with the body as its first prompt and the `context` beside it.

### The Forge PO asks
@tag: 5
If the Forge PO needs an answer, it stops on a question, and User answers in Gaia as for any intake.

### The ticket exists
@tag: 6
Ingestion writes T-42: its `request` document from the body, its resources from the attachments, its title, and a copy of the external reference. The request becomes `ingested` with `ticketId: T-42` and is slimmed. From here T-42 is forge's.

### The connector sees it
@tag: 7
The connector reads the events: its request is `ingested`, and T-42 carries its reference. If the Forge PO split the work, it creates a subtask per ticket and adds a reference for each.

### Progress goes back
@tag: 8
As T-42 gains stage entries, the connector sets JIRA-123 to building, in review, and so on. When the spec is approved, it downloads that version through Hestia and attaches it, if its settings allow.

### Done
@tag: 9
T-42's merging stage ends `merged`, and the connector sets JIRA-123 to "Done".
:::

## 10. How it fits Hestia's rules

| Hestia's rule | How the connector keeps it |
| --- | --- |
| Hestia stores and keeps events; it decides nothing and checks no states | Hestia checks a request's shape against the contract and stores it. Everything else is the engine's or the connector's |
| The domain lives in the engine | Only an engine turns a request into a ticket, and only an engine writes tickets |
| Hestia keeps no record of any client | The connector's cursor is its own; its mapping lives in external references, which are data about tickets, not about the connector |
| Clients write data, never commands | The connector files requests and adds references; it sends no command |
| One writing role per model | Requests and references are the connector's, tickets the engine's; the one shared moment, pickup, is a race the engine retries |
| One contract, generated clients | The connector generates its client from Hestia's OpenAPI document |

## 11. Decisions still open

::: question split-request
Can one ticket request become several forge tickets?

### Yes: `ingested` names a list of tickets
@recommended: yes
The Forge PO may split an issue; the request records every ticket it became, and the engine copies the references onto each.

### No: one request, one ticket
A split happens afterwards in forge, as for any ticket, and the connector learns of the other tickets only if it adds references to them itself.
:::

::: question duplicate-filing
How is the same Jira issue kept from being filed twice?

### The connector checks before filing
@recommended: yes
It looks for a request or ticket carrying the issue's reference, as chapter 8 says. Hestia checks nothing, so two connectors serving one forge could race; one connector per Jira project avoids that.

### Hestia keeps external references unique per system and key
A unique index is storage, not a state check, but it is a rule the decisions did not make.
:::

::: question local-lifetime
On one machine, does a running connector keep Hestia running?

### No; it waits while Hestia is away
@recommended: yes
A connector does not count as a reader. Hestia still ends when no engine and no person is connected, and Jira holds the work until it is back.

### Yes; it counts as a reader
Requests arrive at once, and Hestia never stops while a connector runs.
:::

::: question artifacts-out
Which documents go to Jira by default?

### The approved spec and plan
@recommended: yes
What a reader in Jira needs to know what will be built, once a person stood behind it.

### Nothing until configured
The safest, and a connector that only moves statuses until a team asks for more.

### Every delivered document
Everything as soon as it exists, including drafts.
:::

::: question attachment-versions
When version 3 of a spec is uploaded, what happens to version 2 on the Jira issue?

### The connector replaces its own older attachment
@recommended: yes
Only the latest version is attached, named with its version, so a reader in Jira is not faced with three specs. The history stays in forge.

### Every version stays
Jira holds the whole history, and a reader has to find the newest.
:::

Decided since the first draft, and no longer open: a request is ingested when a person picks it up now and by the pipeline's configuration later; an edit in Jira after ingestion is not fed back into forge. Deferred with Hestia's other deferred work: how a connector gets its token, and the view of waiting requests in Gaia.

## Sources

1. The Hestia plan of attack on branch `hestia-local`, `docs/monorepo/hestia/plan-of-attack.md`: decisions D19 to D35 of section 2.1, sections 3.3 to 3.9 (the contract, the ticket, events, who writes what), and package R.P of stage R (ticket requests and external references).
2. *Shared state and many machines*, remote-state roadmap v4, 12 December 2026: `docs/research/remote-state/remote-state-v4.html`, for Hestia's place beside the engines.
3. Intake in the code on main: `apps/forge/src/domain/tracker-model/IntakeCloses.ts`, `JobControls.ts` (startIntake, closeIntake).
