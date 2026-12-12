# Hestia, the state machine and data-driven Gaia on one machine: plan of attack

Rewritten on the afternoon of 12 December 2026 for a fresh orchestrating session. It replaces the plan written that
morning, whose target, protocol, decisions and stages were made for a design the owner has since changed. Only the
morning's findings from the code survive, in section 4, and they are extended. The session needs nothing but this
file, the files this file names, and the repository. The code was read at `1b1352b89` on `main`; findings F1 to F35
were read at `f0c23f502`, and the code under `apps/` and `packages/` differs between the two only in recorded git
flows and their recordings. Package 0.A checks every citation again before any code is written.

Updated on the evening of 12 December 2026 with the owner's answers to all eighteen open decisions and three
confirmed proposals (section 2.1), and with six findings of section 4 corrected against the code at `3f66004b6`.
Nothing waits on the owner before the run starts (section 2.2).

Sources, in the order they win when they disagree:

1. The owner's answers in section 2.1 of this file, and any answer the owner gives during the run (the run records
   those in `owner-answers.md` beside this file).
2. The section "The decisions" of `.claude/.evidence/factory-direction/direction-brief.md` in the **main checkout**
   (the folder is git-ignored, so a worktree does not have it: read it at
   `/Users/alexdemulder/development/forge/.claude/.evidence/factory-direction/`), with its part "The owner's answers
   to the plan's open decisions". It is the owner's word, but the part under "Claude's proposals", which is marked as
   a proposal wherever this plan builds on it.
3. `docs/research/remote-state/remote-state-v4.html`, the design page, for what the brief leaves to it: claims per
   stage, engine identity, the remote milestones. It is **untracked** on `main` and was being revised to the brief
   while this plan was written; where it still speaks of an assembled document, of stored documents and live facts,
   or of two adapters, the brief wins.
4. The modules the brief names for resources: `~/Documents/conventions/modules/spec-resources-and-acceptance.md` and
   part 6 of `~/Documents/conventions/forge-integration.md`.
5. This plan. Where the code contradicts it, the code is right and the plan is corrected (section 6, the status
   file).

One concept is on its way out. The owner dropped "board" as the name of a forge's state, and decided (decision D5)
that it is removed, not renamed: code keeps today's names (`Board`, `BoardTransaction`, `BoardStore`, `page/board/`)
until Gaia's data refactor is done, and the concept is then removed from the code at the end of run 2 (section
5.8). Nothing is renamed to a new umbrella word such as "forge state". This file uses the word only where it names
today's code; for the target it names the model, or says "the forge's state" in prose, which no type takes as a
name. **A rule of the run:** code that run 1 writes new (Hestia, its
contract, the adapter's formats, `agent-bridge`, Gaia's data layer and its Hestia boundary) introduces the word in no
name, path, field, wire name or sentence.

## Contents

0. The plan on one page
1. Purpose, scope, and what is out of scope
2. The owner's answers, and what still needs the owner
3. The target on one machine
4. Findings from the code
5. Stages and work packages
6. How the run works
7. Risks, and the order to retire them
8. Definition of done

---

## 0. The plan on one page

**What is built.** A forge on one machine becomes four programs with one owner of the data.

| Part | Is in charge of | Never does |
| --- | --- | --- |
| **Hestia**, one per forge | The data: typed models, queries, search, sorting and paging; the change history; measurements and statistics; versions of tickets, specs, plans and resources; who may write what; the protocol of live flows; the relay between Gaia and engines; the list of connected engines | Behaviour: no state machine, no rule about what may change to what, no git, no agent |
| **Hephaestus**, the engine | The whole domain, as a state machine over Hestia's models: it updates models, writes the activity record, reports measurements, does all git work | Keep state that must outlive it: that goes to Hestia or git when it happens |
| **Talos** | The child processes, free of domain, as today | |
| **Gaia** | Showing the forge and taking a person's actions: domain stores fed by Hestia's data and events, its own models behind one mapping layer; a clear loading state for every change until the engine's answer arrives, and a modal that explains the wait past two seconds | Write: every change is tunnelled to an engine. Compute an assembled document of any kind. Predict what the state machine will do next |
| `forge`, the launcher | `start`, `stop`, `init`, `update` | Read or write the forge's state |
| `agent-bridge` | The requests and reads of a session that Hephaestus launched | Reach the data directly |

**It is two runs, not one** (decision D1). The scope is roughly twice the morning's. Gaia's page alone is 704 files and
91,667 lines under `page/board/`, every one of them fed by the assembled document that the design removes (findings F51,
F52). The cut that keeps every stage shippable is:

- **Run 1, this plan in full: Hestia and the state machine.** Everything in `apps/forge` and the contracts; Gaia's
  server moved onto Hestia; Gaia's data layer founded and proven on one domain (tickets and epics), end to end, with
  no engine running. Until run 2 ends, the other views of Gaia still read the assembled document, which the engine
  answers through Hestia's relay and which therefore needs an engine. That document is marked transitional, held to
  a shrinking allowlist, and deleted by run 2.
- **Run 2, in outline: Gaia data driven.** Every remaining domain and view onto stores, the fleet views included;
  the no-engine state and the loading states everywhere; the transitional document and its assembly deleted; the
  sentences Gaia shows composed in Gaia; and, last, once nothing reads a document, the concept of a board removed
  from forge's and Gaia's code: dissolved into the data models, not renamed (decision D5).
- **Later runs:** the remote milestones of the design page. Nothing remote is built in runs 1 and 2.

**Run 1 renames nothing.** Today's code keeps its names; new code does not introduce the word "board".

**Run 1 in seven stages.**

| Stage | In one line | Retires |
| --- | --- | --- |
| 0 | Baseline, the owner's answers checked, eight design notes | Building on an assumed shape |
| 1 | The thin slice: tickets flow from Hephaestus through Hestia to a store in Gaia, beside today's path | The whole column: process, typed contract, query near the data, events into a store, the state with no engine |
| 2 | Split the program: the launcher, `agent-bridge`, the verbs go | A second writer beside the engine |
| 3 | Hestia holds all the data; the engine becomes a state machine over it; the old store is deleted | The write path of every command and of the pass |
| 4 | The relay, live flows and conversations; Gaia's server speaks to Hestia only; Hephaestus serves no port | Interactive sessions over three hops; three programs that start, stop and die |
| 5 | What the data model carries from the start: resources, a commit per handover, a start that is held, no transcripts or crash logs | Late changes to stored formats |
| 6 | Close: sandbox, versions, every recording retaken, docs, rules, the remote-readiness review | A choice that quietly assumes one machine |

---

## 1. Purpose, scope, and what is out of scope

**Purpose.** Make Hestia the owner of a forge's data, make Hephaestus a state machine over that data, and make Gaia
show the data instead of a document assembled for it, on one machine, in the shape the remote design needs: a remote
Hestia with a database adapter, engines on other machines that come and go, and claims per stage must later be a
matter of adding an adapter, identity and claims, and of nothing else.

**In scope of run 1**

- Hestia as a program: one per forge, on `127.0.0.1`, on files, behind one storage adapter that holds records and
  files. A service contract of typed models with reads, queries, search, sorting, paging, updates in transactions
  and events; the change history; measurements and statistics; versions of documents and resources; roles per
  client; live flows; the relay; the list of engines.
- Hephaestus as an engine: it dials Hestia, reads and writes only through the service contract, writes explicit
  state where it computes on each read today (decision D3), writes the activity record, reports
  measurements, does all git work, ends a code stage in a commit per handover, and serves no HTTP port.
- The programs: `forge` as a launcher; `agent-bridge`; every verb that writes the store removed; PO and pipeline
  work from a plain session removed.
- The data model from the start: resources per ticket, spec and draft, stored as files through Hestia's storage
  adapter; documents in the repository (the constitution, the briefs) apart from documents in the database
  (tickets, specs, plans); no transcript of an ended job and no crash log kept in Hestia or shown. A picture sent in
  a chat reaches the agent's context and is gone when the chat is done, unless User marks it as a resource of the
  ticket, spec or draft the chat is about; then it becomes part of that collection (decision D16).
- Gaia: its server talks to Hestia only; the data layer (zustand domain stores, Gaia's own models, one mapping
  layer, the stream class, the command path with its loading state) exists and carries the tickets and epics
  domains; a forge with no engine shows those domains as of the last engine, marked, with an offer to start one;
  every change User makes through a path this run builds or moves shows a loading state until the engine's answer
  arrives and a modal that explains the wait once it passes two seconds.
- No rename (decision D5). Today's code keeps its names; new code introduces no "board"; a guard holds the new
  folders to it.
- The contract and system versions, Gaia's supported versions, every forge recording of Gaia, the docs, the rule
  files, the backlog.

**In scope of run 2 (outline in section 5.8):** the rest of Gaia, then the removal of the concept of a board from
forge and Gaia.

**Out of scope of both runs: everything remote.** No database adapter, no second adapter of any kind, no TLS, no
engine identity or enrolment, no person's sign-in, no committed address in `forge/`, no fetch or push, no second
engine on a forge, no claims per stage, no merge order shared between engines, no scaler, no continuation record, no
connector and no intake inbox (the role a connector will hold exists in the contract; nothing fills it). Section 3.14
says, per design choice, what the remote future needs from it.

**Also out of scope:** compounding itself (run 1 only keeps the measurements and answers today's statistics as
queries); new views in Gaia for the change history or for statistics; the conventions work of
`forge-integration.md` other than part 6.

---

## 2. The owner's answers, and what still needs the owner

### 2.1 Answered

**The brief's answers to the morning plan.** The morning plan asked fifteen questions. The brief answers these.

| Morning question | The owner's answer (direction brief, "The decisions") |
| --- | --- |
| 1. What does Gaia show of a forge whose engine is not running? | The state as of the last engine, read from Hestia's data, marked as such, with running work marked accordingly, and an offer to start an engine, ideally on the person's own machine. No assembled document exists, stored or live |
| 2. With no engine, may User open a ticket's files, an ended job's transcript, a ticket's code change, a document's versions? | Tickets, specs, plans and their resources live in Hestia with their versions, so they open. A transcript is not kept at all: an agent's output is a live flow while it runs. A crash log is not kept in Hestia or shown. Content whose truth is git needs an engine (decision D3) |
| 10. How does an outside system file intake once the verbs go? | A connector is a client of Hestia that writes its inbox and its own bookkeeping. It is never "a command to an engine". Not built in these runs |
| (new) May a command wait for an engine? | No. No commands if no engine runs, the UI shows it, and nothing is queued |
| (new) How is an engine started for one action? | It comes up with launches held, applies that one command, and stays held until the person resumes |
| (new) How many storage adapters? | One, which holds files as well as records. The artifact storage adapter of 29 November is set aside |
| (new) Who keeps the history? | Hestia keeps the change history itself. Hephaestus writes the activity record: events with meaning |
| (new) Who answers statistics? | Hestia. Hephaestus reports plain measurements as they happen; a statistic is a query, so a new one covers the past |
| (new) Who owns the protocol of live flows? | Hestia. Gaia never sees a vendor's raw transcript format |
| (new) Who may write what? | Enforced by Hestia per client: engines write the forge's state, a connector its inbox and bookkeeping, Gaia nothing |
| (new) How does Gaia hold data? | zustand domain stores, never per view; its own models behind a mapping layer; a class with a subscription and an update hook for chat sessions; local React state for what one view needs briefly |
| (new) What ends a code stage? | At least one commit when the builder says it is done, and one more after each fix when a failing gate sent it back |
| (new) Is PO or pipeline work from a plain session supported? | No. Forge runs it as jobs started in Gaia |
| (new) Does the word "board" stay? | No, but it is not renamed away: code keeps it until Gaia's data refactor is done, and the concept is then removed (decision D5) |

Morning questions 3 to 9 and 11 to 15 that bound this run became decisions D1 to D18 below; 11 (a module first) and
12 (where the code lives) are mechanics and are decided in section 2.3.

**The owner's answers to decisions D1 to D18** (12 December 2026, evening; recorded in the brief under "The owner's
answers to the plan's open decisions"). They overrule anything else in this file.

| # | Question | The owner's answer | Where this plan carries it |
| --- | --- | --- | --- |
| D1 | Is this two runs? | Two runs. Run 1 as planned here; User merges it and uses it; run 2 moves the rest of Gaia's views | Sections 0 and 5.8 |
| D2 | Which domains and data models does Hestia serve? | The plan's list as it stands, with no changes: the forge's record and settings, tickets, tasks, epics, drafts, documents, resources, the pipeline, jobs, questions, conversations, notices, the landing queue, the activity record, measurements, the change history, engines | Section 3.3; note 0.D fixes the fields |
| D3 | Which values become explicit state, which are flows, and what is absent with no engine? | As the plan proposes (section 3.4). What a ticket waits on, whether it is ready and in what order, why it is held, what it accepts now, its steps to landing, which approval it waits at, notices, the landing order: written by the state machine when they change. A running agent's counters and last line, slots in use, usage, a merge forecast, a branch's commits and change: flows from a live engine, absent without one. The text and versions of the constitution and the briefs, and a ticket's code change: from an engine through the relay, with Hestia holding only the commit id. With no engine Gaia shows explicit state "as of the last engine" and flows and git content as "needs an engine", never as an old value | Sections 3.4 and 3.11; note 0.E; package 3.F |
| D4 | After an interactive session's agent ends, or the engine restarts, does Gaia still show the conversation? | Yes. What User wrote and what the agent answered to User are kept in Hestia as messages of a conversation. Transcripts are not: the working output (tool calls, thinking, progress lines) is a live flow and is gone when the agent ends. A message keeps no picture (decision D16) | The `conversation` model; package 4.C |
| D5 | The rename: which words, and how far in run 1? | In the owner's words: "the concept of board will be removed, so no ForgeState. While the refactor to gaia's stores is not done yet, keep board. When gaia's data refactor is done, remove the concept alltogether. Not solving that by renaming." So run 1 renames nothing and has no codemod stage; code keeps its "board" names until Gaia's data refactor is done in run 2, and the concept is then removed, not renamed. Documents written for people do not use the word for the target design | The rule of the run at the head of this file; the guards in 1.A and 1.F; run 2's stages G6 and G7 (section 5.8) |
| D6 | May Gaia's page reach Hestia only through Gaia's server? | Yes. The server holds the tokens, and later a person's sign-in; the page talks to its own server only. The server passes queries, events, flows and relayed requests through and maps them; it assembles nothing | Section 3.11; packages 1.G and 4.E |
| D7 | Are existing forges set up again after run 1? | Yes. A forge from before the run is refused and is set up again with `init`. Open tickets do not carry over | Section 3.12 says what the refusal says; package 3.H |
| D8 | What happens to decisions 72 to 78 of the context pipeline and to the pipeline's artifact storage setting? | 74 (every version is kept, so a signed-off version stays readable) and 77 (a ticket's document changes only through a command; bytes that do not match their hash are a damaged record) become Hestia's rules; 76 (only forge writes `forge/`, one commit per change) stays, in Hephaestus; 72, 73, 75 and 78 are set aside; the artifact storage setting leaves the pipeline definition, with "installed storages" and Gaia's storage choice | Section 3.7; package 3.G |
| D9 | When does a forge's Hestia run, and what does Stop stop? | Hestia outlives the engine and ends by itself when no engine and no reader has been connected for a while. Start starts Hestia, then the engine; Stop stops the engine and leaves Hestia. Gaia starts a forge's Hestia, without an engine, when it shows that forge; update and removing a forge stop it too | Sections 3.12 and 3.13; package 1.E |
| D10 | Hestia dies while the engine works. What happens? | Work waits: running agents and gates carry on to the end of their step and wait there; nothing lands and no ticket changes; the engine keeps no copy to write later. The engine (through the launcher, after a few failed tries) and Gaia (when it shows the forge) start Hestia again | Section 3.13; package 4.H |
| D11 | Which commands does the launcher keep besides `start`, `stop`, `init` and `update`? | `version` and the one-screen `help` stay. `machine` goes: the machine's agent limit is set through a running engine, and Gaia switches the control off, with the reason, when none runs | Packages 2.D and 2.F |
| D12 | Does any of the sixteen by-hand command kinds survive as an action in Gaia? | None. They go with their verbs. Package 0.C lists every other kind that no Gaia control sends, and the run stops and asks before it deletes the only way to something User still needs | Package 2.F |
| D13 | What else of the plain session goes? | All of it: the two skills as installed skills, the session-start hook, `.forge/session-instructions.md` and `.forge/reference.md`. `update` removes what an earlier install left. A plain session in a tracked repository gets nothing from forge | Package 2.C |
| D14 | May a second engine start on a local forge? | No. A local Hestia takes one engine and refuses a second with the reason. It records the forge version of the engine that works the forge; a restart or an update hands over, and that is the one moment the version moves | Sections 3.7 and 3.8 |
| D15 | What does "held" hold? | Every launch: no new job, no resume, no hook run, no Assistant. An agent that survived in Talos runs to the end of its step; what would follow waits. Commands are applied. Resume lifts it. Pause keeps today's meaning | Section 3.10; package 5.C |
| D16 | A picture User sends in a chat: whose resource is it? | Nobody's, unless User marks it. In the owner's words, it "is usually there to illustrate something. Unless a user EXPLICITLY places the image in the resources folder, it's lost after the chat is done (so only kept in the context of the agent)". A chat picture is not data in Hestia and not a resource by default; it reaches the agent's context and nothing more. A resource is only what User explicitly marks as one or adds to a collection. The pictures sent with an intake request are chat pictures by the same rule. **Refined later by the owner:** "when you mark a sent picture to be an actual ticket resource, it becomes part of the resources/ artifact, which needs a file storage adapter." So the explicit act is marking a picture that was sent in the chat as a resource of the ticket, spec or draft the chat is about; then it is stored as a file through Hestia's storage adapter and versioned with the collection. Asked whether file storage is an adapter of its own, the owner answered: "one adapter that has a way to handle files too". An unmarked picture is gone when the chat is done | Sections 3.3, 3.7, 3.9, 3.10 and 3.11 ("Pictures in a chat"); finding F45; packages 3.B, 3.G, 4.A, 4.C, 4.F and 5.A |
| D17 | Do the fleet views lose their assembled document too? | Yes, in run 2: they read the same domain stores, filled per forge by narrow queries. In run 1 Gaia's server fills the fleet document from Hestia's queries, and it is on the transitional list | Package 4.E; run 2's stage G3 |
| D18 | What may the run do by itself? | Commit on the run's branch and its package branches, never `main`, never a push. Take recordings (`bun run record <boundary>` in either app) and run `bun run verify:integration` in `apps/forge` at each stage's close, both under a scratch home with the fake agent only. One builder and one reviewer that fixes per package; a second review past about 400 changed lines and for anything that sets a contract, a stored format or recovery behaviour | Section 6 |

**Confirmed by the owner, no longer proposals:**

- **One event per transaction,** applied to Gaia's stores in one step (section 3.5).
- **A command about a running stage goes to the engine that holds it** (section 3.8).
- **Gaia interprets the data and never predicts what the state machine will do next** (section 3.4, rule 2). With it
  the owner added a requirement: **clear loading states while something is being changed, and a modal with an
  explanation when a change takes longer than two seconds** (section 3.11, "Changes and their wait").

### 2.2 Still needed before the run starts

Nothing. Every decision the run depends on is answered, and the two proposals of the brief that run 1 builds on
(explicit state, and content whose truth is git reached through the relay) are settled by decision D3; the brief's
other proposals concern the remote milestones, which are out of scope. The run still stops and asks the owner in the
cases section 6 lists, which can only arise during the run.

### 2.3 Mechanics this plan decided, with the reason

The owner decides behaviour; these are Claude's to decide, and a design note may refine one with its reason.

| Mechanic | Decision | Why |
| --- | --- | --- |
| Where Hestia's code lives | `apps/forge/hestia.ts` and `apps/forge/hestia/`, a third program beside `forge.ts` and `talos.ts`, held apart by an architecture test as Talos is | It ships and updates with the forge install; no new workspace |
| Where the service contract lives | `packages/forge-contracts` (models, endpoint registry, `HESTIA_SYSTEM_VERSIONS`) | It has three consumers: Hestia, Hephaestus, Gaia's server. The package is forge's and names no client |
| A module first, a process second? | No. Stage 1 builds Hestia as a process at once. The engine's client has two bindings behind one interface: HTTP for the program, in process for specs | The slice must prove the process; the domain's specs must not start one |
| The transport | Plain HTTP for reads, queries and transactions; server-sent events for the data's events; one WebSocket that an engine dials and keeps, for its identity, the relay and its flows | Readable with `curl`; an engine only dials out, which is the remote shape |
| The adapter's data contract | Generic and small: collections of versioned records with declared index fields, append-only streams, files by content hash, an atomic commit with a sequence number, a query with filter, sort and page | The typed service is Hestia's own layer; a database adapter implements the same small contract with indexes. A generic store is ruled out as the clients' protocol, not as the adapter's |
| A second adapter for specs | None. Specs use the files adapter on a scratch folder | The owner said one adapter; an in-memory one would be an emulator (conventions, section 13) |
| How explicit state gets written | A derivation step in the engine: after a change, the same pure functions that the readers use today compute the derived fields of the models the change touched, and the fields that differ join the same transaction | One place, no second source of truth, and the three places where a reader and the Playbook disagree today (finding F38) end |
| What the engine holds of the data | A mirror in memory of the models the domain needs, kept current by its own commits and Hestia's events. In run 1 it holds every model, closed tickets included | The aggregate opens every ticket today (finding F62). Narrowing it is the first need of several engines and goes to the backlog |
| Staleness | Every model instance has an integer version that Hestia raises on each change; a transaction names the versions it read. Files are known by content hash. The forge has one sequence number that rises with every transaction | Conventions, section 8: staleness is a version, identity a hash, order a sequence number |
| How a file from Gaia reaches Hestia | A resource User adds, or a chat picture User marks as one: through the relay to an engine, which uploads the bytes by hash and adds the resource in one transaction | Gaia writes nothing, without exception |
| How a chat picture travels | Through the relay to the engine, which keeps the bytes in its own folder (the folder of the job the picture is sent to, passed on to a successor that replaces a lost session) until that job ends for good, then deletes them; uploaded to Hestia only when User marks it as a resource; one that no command names is deleted at the engine's next start | Decision D16; the engine needs the bytes while the job runs, to hand them to a fresh session that replaces a lost one, as today, and to upload them if User marks them |
| How a chat picture is marked as a resource | A command to the engine through the relay, like any change, with the change wait: it names the conversation's message, the picture, the collection (the ticket, spec or draft the chat is about), a file name and User's description. The engine uploads the bytes and, in one transaction, adds the resource (a new version of the collection, which cancels the sign-off of its document) and records the resource on the message. Possible only while the engine still holds the picture; the Assistant's and the pipeline setup agent's chats are about no ticket and offer no mark | The owner's refinement of D16. `resources.json` needs a description per file (the resources module), and only User knows what the picture was meant to show; the document agent may rewrite it later (part 6) |
| When a change's loading state ends | When the engine's answer has arrived and, for an applied command, Gaia's stores have applied the event of the transaction the answer names by its sequence number | Ending on the answer alone can show the old value for a moment, which reads as a failed change. The sequence number is data, so Gaia still predicts nothing |
| The two seconds | One named constant of the page's command path, `CHANGE_WAIT_EXPLANATION_DELAY_MILLISECONDS = 2_000`, replacing today's one-second `COMMAND_WAIT_PANEL_DELAY_MILLISECONDS` (`page/board/shared/commands/CommandWait.ts:9`) | The owner's requirement; conventions: no magic number |
| What an older forge's refusal says | A sentence of its own, apart from `OLDER_FORMAT_ADVICE`, that tells User to set the forge up again with `forge init` (its text in section 3.12); `init` moves the old stored files into `.forge/before-hestia/` and deletes nothing; `OLDER_FORMAT_ADVICE` stays for an older record inside the new layout | Decision D7. Today's advice sends User to `forge update` with an older release, which cannot help: no release reads the old layout into Hestia. Moving rather than deleting keeps User's old files without reading them |
| Names in run 1 | Today's code keeps its names. New code names nothing "board": `apps/forge/architecture/NoBoardInNewCode.spec.ts` and `apps/gaia/architecture/NoBoardInNewCode.spec.ts` hold the new folders to it (`hestia/`, `agent-bridge/`, the files of `packages/forge-contracts` that 0.D lists as Hestia's, `page/data/`, `src/lib/hestia-client/`, `src/adapters/hestia/`) | Decision D5: the concept is removed in run 2, not renamed; a new name with the word would be one more thing to remove |
| Who composes the sentences Gaia shows | Gaia, from typed values (run 2). A command's refusal stays the engine's own sentence, passed on verbatim | Wording belongs at the output boundary (conventions, section 6); Hestia holds values |
| Gaia's models and the mapping layer | One mapping layer, in Gaia's server (`src/adapters/hestia/`), from the contract's models into Gaia's models; Gaia's models are also the page's contract | Today there are two mappings and three sets of types (finding F55) |
| The store library | `zustand`, a dependency of `apps/gaia` | The owner named it |
| Hestia's folder | `.forge/hestia/`: `store/` for the adapter, the endpoint file and the start lock beside it | One folder with one owner |

---

## 3. The target on one machine

### 3.1 The programs

| Program | Entry file | Started by | Stopped by | Holds |
| --- | --- | --- | --- | --- |
| Launcher | `apps/forge/forge.ts` → `cli/` (the installed binary `launcher.ts` still wraps it, finding F61) | Gaia, setup, a person | exits when done | `start`, `stop`, `init`, `update` (and `version`, `help`, decision D11). It imports no state client, no control service and no model |
| Hestia | `apps/forge/hestia.ts` → `hestia/` | the launcher (`start`, `start --without-engine`, `init`), detached | `stop --all`, `update` when its code changed, itself when idle (decision D9) | The data and everything section 3.3 to 3.9 describes. No domain rule, no git, no agent |
| Hephaestus, the engine | `apps/forge/hephaestus.ts` → `hephaestus/` (moved from `cli/hephaestus/`) | the launcher (`start`, `start --held`), detached; itself for a restart (successor) | `stop`, a relayed stop command | The whole domain: commands, the Playbook, the Bouncer, Customs, gates, the Airlock, git. A mirror of the data, and what a stage needs to run |
| Talos | `apps/forge/talos.ts` → `talos/` | Hephaestus | its lease with Hephaestus, as today | The children. Unchanged |
| agent-bridge | `apps/forge/agent-bridge.ts` → `agent-bridge/` | a session inside a job | exits when done | The requests a job's role may make, the reads a session needs, the network guard |
| Gaia | `apps/gaia` | User | User | Every view. Its server talks to Hestia and to the launcher, nothing else of forge |

### 3.2 Files, discovery and tokens on loopback

- **Hestia's folder** `.forge/hestia/`. `store/` belongs to the files adapter, and only the adapter names a path
  inside it. Beside it: `endpoint.json` (written by a running Hestia: its URL, process id and start stamp, the
  tracker id, the system versions, the places of its token files) and the start lock.
- **The engine's folders** stay: `.forge/jobs/`, `.forge/hephaestus/` (presence, heartbeat, the lock record, crash
  logs as local files), `.forge/talos/`, `.forge/gate-profile-runs/`, `.forge-worktrees/` with the Hatch. All of it
  is what a stage needs to run; it goes when the engine's machine goes.
- **Installed files** stay: `.forge/agents/`, `.forge/version.json`.
- **The machine's registry** `~/.forge-monitor/projects.json` gains a `hestia` key per forge (URL, process id, start
  stamp, the place of the portal token) and keeps the engine's `presence`. Its `hephaestus` key with URL and token
  goes in stage 4. Its format version rises from 2.
- **The port** is derived from the tracker id, as Hephaestus's is today (`HephaestusPort.ts`), so a restarted Hestia
  normally answers at the same address. Nothing may depend on that: the endpoint file is the truth.
- **Finding Hestia.** The launcher starts Hestia, waits for its endpoint file and `/api/versions`, then starts the
  engine with the forge's folder; the engine reads the endpoint file itself, at start and after every lost
  connection. Gaia reads the registry.
- **The check after connecting.** Every client asks `/api/versions` first, then compares Hestia's tracker id with
  the forge it expects. A mismatch is refused, so a stale endpoint file cannot point an engine at another forge.
- **Tokens.** Hestia makes one token per role at every start, each 32 random bytes in a file only the user can
  read, under `~/.forge-monitor/private/<trackerId>/`: the **engine token** and the **portal token**. A connector's
  token is made only when a connector is configured, which no run here does. Gaia reads the portal token fresh
  before each use and never hands it to the page.
- **Guards.** Hestia binds `127.0.0.1` only and keeps today's guards from `HephaestusServer.ts`: the Host check, the
  Origin check, the refusal of `OPTIONS`, the timing-safe token comparison, the content policy on every answer.
  `/api/versions` and the identity need no token. A session gets no token: confinement denies the token files,
  Hestia's folder and, where the platform allows it, the network path to Hestia's port (package 6.A).

### 3.3 Hestia's service contract in outline

Design note 0.D fixes the fields, the paths and the frames before any code. This plan fixes the shape.

**Rules of the contract**

1. **It is named after the data models and readable by a person.** `GET /api/v1/tickets/12` answers ticket 12.
   `GET /api/v1/tickets?status=building&search=login&sort=priority&limit=50` answers one page.
2. **Versioning is per endpoint,** by the model the repository already has: each endpoint at `/api/v<n>/<endpoint>`,
   side by side; `GET /api/versions`, unversioned and never removed, answers `HESTIA_SYSTEM_VERSIONS` (current and
   minimum supported); a compatibility registry in `forge-contracts` says which endpoint versions each system
   version serves.
3. **The service contract is not the data contract.** No answer shows a path, a file name, a collection or how a
   record is stored. A client that works against the files adapter works unchanged against any other.
4. **Queries run next to the data.** Every list endpoint takes filters, a sort and a page (`after=<cursor>`,
   `limit`), with a largest page. No endpoint answers "everything". Search is a query parameter.
5. **Hestia checks shape and references, never a rule.** It refuses an update whose fields are of the wrong type,
   that names a model instance that does not exist, or that a role may not write. It never refuses a change because
   of what the change means.
6. **Hestia stores values, not sentences.** No field holds wording composed for a screen (a title, a request and a
   question's text are User's or an agent's own words, and are data).

**The domains and their models** (decision D2)

| Domain | Models | Holds, in short | Today |
| --- | --- | --- | --- |
| forge | `forge`, `forge-settings` | The project's name, the tracker id, the forge version that last wrote, whether launches are held or paused, the concurrency limit, the chart range, the branch namespace; billing, the agent program, tools, the Assistant, reach | `progress.json` top level, `board-settings.json` |
| tickets | `ticket` | The stored fields of today's ticket (finding F64) plus its explicit state (section 3.4) and the commit of each handover | `ticket-states/<n>.json` |
| tasks | `task` | The rows of the chart: status, start, end, tokens, review round, history | rows of `progress.json` |
| epics | `epic` | Key, description, colour slot, track kind and marks | `epics/<key>.md` |
| drafts | `draft` | A filing draft with its request, notes and questions | `filing-cabinet/D<n>.json` |
| documents | `document`, `document-version`, `sign-off`, `waiver` | A ticket's text, its spec, its plan and every other delivered file, each with numbered versions kept for good; a sign-off names the version it signed | `tickets/<n>/meta.json` and `artifacts/` through the artifact storage port |
| resources | `resource-collection`, `resource` | Per ticket, per spec and per draft: files with a file name and a description, which User added or marked (a chat picture) or the document agent added (part 6 of `forge-integration.md`); the bytes are files of the storage adapter; the collection has versions | new. Today's chat pictures (`pictures/<sha256>`) become resources only when User marks them (decision D16) |
| pipeline | `pipeline-version`, `pipeline-draft`, `pipeline-setup`, `gate-profile` | The applied versions, the one draft, the setup record, the newest profile of each gate; the commit id of the constitution and the briefs a version was applied with | `pipeline-versions/`, `pipeline-draft.json`, `pipeline-setup.json`, `gate-profiles.json` |
| jobs | `job` | Running and ended jobs: kind, state, attempt, the counts the Playbook needs, what it is about, how it ended | `jobs` in `progress.json`, and facts read from the log |
| questions | `decision`, `incident` | Open and closed, with their answers | `decisions`, `incidents` in `progress.json`, history from the log |
| conversations | `conversation`, `message` | The Assistant, an intake, a document's edit session, the pipeline setup agent: who said what to whom (decision D4), and whether a message was delivered. Where User sent pictures, a message holds per picture its file name and media type and, once User marked it, the reference to the resource it became; never the bytes of an unmarked picture (decision D16) | `assistant-chats.json` in a job folder, `artifact-sessions/`, `job-messaged` records |
| notices | `notice` | What the engine observed that User must know: kind, facts, since | the pass's memory |
| landing | `landing-queue` | Per target: the queued tickets in the order the Airlock will take them | computed on read, apart from the Airlock's own order |
| activity | `activity-entry` (append only) | Events with meaning, typed by kind, with their ids | `log.jsonl` |
| measurements | `measurement` (append only), statistics | A gate run, a step run, a job's run, a review, a profile run, a usage limit met | `log.jsonl`, job folders |
| history | `change` (append only, written by Hestia) | Who changed which fields of which model instance, when, in which transaction | nothing |
| engines | `engine` (live), `last-engine` (stored) | Who is connected, its versions and capacity; who was last, and how it left | the registry's presence |

**Per model: reads, queries, updates and events**

Every model has the same five things, so a new model is a row and not a design.

| | Shape |
| --- | --- |
| Read one | `GET /api/v<n>/<models>/<id>`: the instance with its version |
| Query | `GET /api/v<n>/<models>?<filter>&sort=<field>&after=<cursor>&limit=<n>`: one page, the next cursor, and the sequence number the page was read at. The filters and sorts of a model are declared in the contract. `search=<text>` where the model declares searched fields |
| Count | `GET /api/v<n>/<models>/counts?by=<field>&<filter>`: counts per value, for lanes, tabs and rollups |
| History, activity | `GET /api/v<n>/<models>/<id>/history` and `/activity`, paged |
| Update | Only inside a transaction (section 3.5): `create`, `update` with the fields that change, `remove`. In words: update ticket 12 `{status: approved, approver: alex, approvedAt: <ISO time>}` |
| Event | One event per transaction (section 3.5), which names each changed instance with its new version and value |

The queries the first clients need, which 0.D turns into declared filters and sorts:

| Model | Filters | Sorts | Search |
| --- | --- | --- | --- |
| ticket | status, display state, epic, priority, type, held, waits on (User, a ticket, an engine), ready, closed or open, filed by job, updated since | launch order, priority, number, updated, delivered | title, request, the current text of its documents |
| task | status, ticket, epic, range of dates | start, id | name |
| job | state (running, ended), kind, ticket | started, ended | |
| decision, incident | open, escalated, ticket, job | asked, answering order | question text |
| document | ticket, name, kind, waits for a sign-off | | text |
| activity-entry | ticket, job, kind, epic, after a sequence number | sequence | |
| measurement | kind, ticket, job, gate, step, pipeline version, range of time | time | |

**Files.** A document version and a resource are bytes. An engine uploads bytes by their hash
(`PUT /api/v1/files/<sha256>`) and then refers to the hash in a transaction; Hestia refuses a transaction that names
bytes it does not hold. Anyone with a read role downloads through the model's own endpoint
(`GET /api/v1/tickets/12/documents/spec.md/versions/3`, `GET /api/v1/tickets/12/resources/order-list-wanted.png`),
never by hash, so a role's reach is judged per model.

### 3.4 Explicit state, flows, and what Gaia arranges

This is the placement of everything the assembled document holds today (finding F36 and the table in section 4.2).
It was Claude's proposal in the brief, worked out here; decision D3 accepted it as it stands. Design note 0.E makes it
complete field by field.

| Kind | Rule | Examples |
| --- | --- | --- |
| **Stored state** | A field of a model, written by the command or the pass that changes it | A ticket's status, priority, hold, dependencies; a job's state; a decision's answer |
| **Explicit state** | A value Hephaestus works out on each read today. It becomes a field that the state machine writes, in the same transaction as the change that moved it | On a ticket: its display state; the tickets it waits on; `waitsOn` (User, with the reason: an approval and its files, a hook, a question, a held record; or a ticket; or an engine); whether it is ready and its place in the launch order; why it is held; the commands it accepts now; its steps to landing and the current one; the standing of its spec and plan; the standing of its code approval. On an epic: its track's state. On a job: its launch time, its counts, what stops it. The landing queue's order. Notices |
| **A count or a sum** | Never stored twice. A count query or a statistic in Hestia | Tickets per status of an epic; tokens of an epic; delivered today; a gate's typical time |
| **A flow** | An observation of a live engine. Published by the engine, relayed by Hestia, never stored | A running agent's calls, tokens so far, last line, silent sweeps; slots in use on the machine; usage windows; whether gates run confined; the agent program's checks; a merge forecast and its conflicts; a track's commits ahead and behind; a branch's commits, change and uncommitted paths at Approve the code; whether the main line moved under a pipeline setup |
| **Content whose truth is git** | A relayed request to an engine; Hestia holds only the commit id | The text and versions of the constitution and the briefs; a ticket's code change |
| **Gaia's arranging** | Done in Gaia from the models: order within a view, groups, lanes, folding, labels, the words | Kanban lanes, waves, the Gantt's rows, the dependency graph, row positions, the question panel's queue, every sentence |
| **Dropped** | Not kept and not shown | An ended job's transcript; a crash log; the whole log as sentences; a picture sent in a chat that User did not mark as a resource, once the job it was sent to ends (decision D16) |

Three rules follow.

1. **The state machine writes explicit state; nothing else computes it.** The engine's derivation step (section
   2.3) runs the same function the deciding code uses. Where a reader and the decider differ today (the launch
   order, what counts as held, the landing order: finding F38), the decider's answer is the state.
2. **Gaia interprets, it does not predict** (confirmed by the owner). It may know that `waitsOn.reason = approval`
   means a sign-off is wanted. It never works out what the state machine will do next; the steps to landing are a
   field. While a change is under way it shows that it waits, not what it expects (section 3.11, "Changes and their
   wait").
3. **No engine code decides from the activity record.** Where the Playbook, Customs, the Airlock or a session
   counts or looks up log records today (finding F40), the fact becomes a field of a model: a count on the job or
   the ticket, a delivered mark on a message, the trees a gate passed on the ticket. The activity record is then
   what it is meant to be: a record.

### 3.5 Transactions, staleness and events

- **A transaction** is one request from an engine: a transaction id; the engine's session; who acted (a person, a
  job, the engine itself: the engine's word is taken and stored as given); a list of operations (`create`, `update`,
  `remove` on a model instance, each naming the version it read or "absent"; `append` of activity entries and
  measurements; a document version or a resource that refers to uploaded bytes by hash).
- **All or nothing.** Hestia validates shape, references and the role, commits every operation or none, raises each
  touched instance's version, writes the change history, raises the forge's sequence number by one, and answers the
  new sequence number and versions.
- **Refusals:** `stale` with the instances whose version differs; `not-permitted` with the operation the role may
  not make; `malformed` with the field; `unknown-reference`; `missing-file`; `engine-not-current` when the session
  is not the forge's engine; `storage-failed`.
- **Safe to repeat.** A repeated transaction id answers what the first one answered, so a retry after a lost answer
  writes nothing twice.
- **One event per transaction** (confirmed by the owner): the sequence number, who acted, each changed instance with its
  new version and value (bytes never, only their reference), and the appended activity entries. A client applies it
  in one step. Events go to every connected engine and, as server-sent events on `GET /api/v1/events?after=<n>`, to
  every reader. A reader that asks for a sequence number Hestia no longer holds is answered `resynchronise` and
  queries again.
- **The engine's write path.** One queue in the engine's process serialises its writers (the pass, relayed
  commands, Hatch requests, start and stop). A writer opens the aggregate over the mirror, changes it, the
  derivation step adds the explicit state, the difference against the mirror becomes the operations of one
  transaction, and the mirror moves when Hestia answers. Nothing is held on Hestia while a writer runs, so a git
  call inside a writer holds no remote lock.
- **A `stale` refusal cannot happen with one engine.** If it happens it is a defect or a second writer: the write
  ends unrepaired, the engine reloads its mirror and regroups, as after a crash. Turning every git-writing step into
  intent, git, outcome, so that a stale write can be retried, is what several engines need; it goes to the backlog
  with design note 0.G's list.

### 3.6 The change history, the activity record, measurements and statistics

Today one log of 159 record kinds carries all four, and is working state besides (findings F40, F41).

| | Written by | Holds | Read by |
| --- | --- | --- | --- |
| **Change history** | Hestia, for every transaction, by itself | Per changed instance: the sequence number, the time, the client's role and session, who acted, the fields that changed with their new values | `…/<id>/history`; nobody decides from it |
| **Activity record** | Hephaestus, in the transaction of the change it describes | Typed entries with meaning: a ticket was filed, a gate went red and the work returned to the builder, a question was asked, a landing started. The contract holds the vocabulary; an entry holds ids and values, never a sentence | Gaia's activity and history lists, by query; a connector later |
| **Measurements** | Hephaestus, when the thing ends | A typed record per run: its kind, start, end and result; what it was about (ticket, job, gate, step, tree, pipeline version, where it ran); its numbers (milliseconds run and waited, exit code, tokens by kind, cost, turns, rework lines) | Statistics |
| **Statistics** | Nobody: a statistic is a named query over measurements | A definition names the measurement kind, the filter, the grouping and the aggregate (count, sum, mean, a percentile, the newest). `GET /api/v1/statistics/<name>?<filter>` | Gaia's figures; compounding later |

- **Adding a statistic is adding one definition file** in `hestia/statistics/` and its name to the contract. It
  covers the past, because it reads what is kept.
- **Run 1 defines the statistics the product shows today:** a gate's typical time and red count, step run times,
  review figures, tokens per ticket and per epic, delivered and tokens today. It also records, on each gate and job
  measurement, the facts the compounding research asks for that are known at the site (the job, the tickets, the
  tree, the exit code, the wait for a slot: G1 of `apps/forge/docs/research/compounding/data-and-improvements.md`).
  The rest of that list goes to the backlog.
- **Of the 159 log kinds** (design note 0.E classes each): those with meaning become activity entries; those that
  only say a field changed are dropped, because the change history has them; `gate-ran`, `pipeline-step-ran`,
  `gate-profiled`, `agent-stopped`, `review-recorded` and `usage-limit-hit` become measurements; the plumbing kinds
  (`hatch-applied`, `job-messaged`, `ticket-document-message-queued`) become fields; the fifteen retired kinds are
  deleted.

### 3.7 Versions

- **Documents in the database:** a ticket's text, its spec, its plan and every other delivered file. Hestia numbers
  the versions of each (1, 2, 3), keeps every one, and knows each by the hash of its bytes. A sign-off names the
  document and the version number; a new version leaves the old sign-off on the old version, which is how a
  sign-off is cancelled today.
- **Resources:** per ticket, per spec and per draft, a collection of files, each with a `filename` and a
  `description`, as the resources module describes; the bytes are files of the storage adapter. Adding, replacing,
  removing or describing a resource, or marking a chat picture as one, makes a new version of the collection, and
  the state machine then cancels the sign-off of the document the collection belongs to. Hestia answers the
  collection as the text of `resources.json` for an agent's context.
- **Documents in the repository:** the constitution and the agent briefs under `forge/`, versioned by git, written
  only by Hephaestus, one commit per change. Hestia holds the commit id a pipeline version was applied with.
- **System versions:** `HESTIA_SYSTEM_VERSIONS` starts at 1.0. Forge's system version rises to 8.0 with what stage
  4 removes; the engine's endpoints that remain behind the relay keep their paths and versions. Gaia supports
  exactly one of each. Hestia records the forge version of the engine that works the forge (decision D14).
- **Stored formats:** every record the adapter writes carries a format version (finding F64: the log and epics
  carry none today).

### 3.8 Live flows, the relay and client roles

**The engine's link.** An engine dials one WebSocket and keeps it. Its first frame is a `hello`: the protocol
version, the tracker id, the engine's name and machine, its forge versions (system, install, code), its capacity.
The answer is a `welcome` with a session id and the sequence number, or a refusal: `protocol-version`,
`tracker-differs`, `engine-limit`, `forge-version-differs`. Hestia lists the engine while the link stands, and
writes `last-engine` when it goes: who it was, when, and whether it said goodbye.

**The relay.** Hestia passes these on and does not read them.

- **A relayed request.** A reader calls `POST /api/v1/engines/<engine>/requests` with a path of the engine and a body;
  `<engine>` is an engine's session id or `any`. Hestia adds who sent it (locally: "the portal token"), sends it down
  the link, and returns the engine's status and body unchanged. With no engine it answers `no-engine` at once; when the
  engine does not answer in time, `engine-did-not-answer`. Nothing is queued. Commands, a resource User adds, a chat
  picture (which the engine keeps itself and uploads only when User marks it, decision D16), the mark, and content from
  git travel this way. The engine's answer to an applied command names the sequence number of the transaction it
  committed, so Gaia can end its loading state once its stores hold that change (section 3.11).
- **A command about a running stage** goes to the engine that holds it, which is always the one engine here
  (confirmed by the owner).

**Flows.** Hestia owns the format; an engine has to produce it.

| Flow | Published by the engine | Format |
| --- | --- | --- |
| A session's output | per running job | Hestia's own event format: a text from the agent, a tool step (name, short input, outcome), a progress line, a message from User echoed, a state (thinking, waiting, ended). The mapping from a vendor's stream is the engine's agent adapter (`ClaudeStreamMapper.ts`); nothing of a vendor's format crosses the link |
| A job's live facts | per running job | calls, tokens so far, tool calls, subagents, last line |
| The engine's status | one | state, slots in use, usage windows, confinement, the agent program's checks |
| Git observations | on request, cached by the engine | a merge forecast per target, a branch reading per ticket |
| A gate profile's output | per running profile | lines |

A reader subscribes with `GET /api/v1/flows/<name>?…` as server-sent events. Hestia asks the engine to open the
flow, forwards its events with their ids, passes `Last-Event-ID` through on a reconnect, and closes it when either
side goes. A flow is not stored: when the engine goes, its flows end, and a reader is told so. Hestia batches a
flow's events per reader when they come faster than the reader takes them, so a fast agent cannot stall the link.

**Client roles.** Enforced by Hestia per token, by a table in the contract of (role, model, operation).

| Role | Reads | Writes |
| --- | --- | --- |
| `engine` | everything | every model of the forge's state, the activity record, measurements, files, flows, answers to relayed requests |
| `portal` (Gaia) | everything | nothing. It sends relayed requests and subscribes |
| `connector` (no run builds one) | what concerns its own origins | its inbox and its own bookkeeping, and nothing else |

### 3.9 The data contract of the storage adapter

Hestia's service layer knows the models. The adapter knows none of them. Design note 0.F fixes it. File storage is
part of it from run 1, in the owner's words "one adapter that has a way to handle files too": document versions and
resources, a marked chat picture among them, are files of this adapter, under the same data contract.

| The adapter offers | Meaning |
| --- | --- |
| Collections of records | `(collection, id) → record with a version`. The service declares, per collection, the fields the adapter must index for filters and sorts and the fields it must search |
| Append-only streams | activity, measurements, the change history: append, read a range by position, query by declared fields |
| Files | bytes by content hash: put, has, get, remove when nothing refers to them |
| One atomic commit | a set of record writes with expected versions, removals, appends and file references, applied all or not at all, with the next sequence number |
| Queries | filter, sort, page and count over a collection or a stream, by the declared fields; text search over the declared fields |
| Its own facts | the stored format version of each record, and a check of a file's bytes against its hash on read. No path leaves the adapter |

**The files adapter.** One process writes, so it needs: a write queue; atomic writes (the atomic-file package); one
lock at start so a second Hestia cannot open the folder; an intent record for a commit of several files, replayed at
start after a crash (the hold journal's idea, with one owner). Records are one JSON file each; streams are appended
to segment files, never rewritten whole (today the log is rewritten on every write, finding F40); files lie under
their hash. It builds its indexes in memory at start. A person can read the folder; nobody but the adapter writes
it. One contract spec, parameterised by adapter, holds all of the above; the database adapter later joins its
subject list.

### 3.10 Hephaestus: a state machine over the data

- **It decides, Hestia stores.** Commands, the Playbook, the Bouncer, Customs, the gates, the Airlock and git stay
  where they are. What changes is where the state lives and that every derived value is written, not recomputed.
- **What it keeps locally,** and loses with its machine: job folders with the Talos event logs and the pictures
  sent to a running job (deleted when the job ends, decision D16), the Hatch, worktrees and ticket branches until
  they are committed, gate runs and profile outputs (`gate-profile-runs/`), its own log, its crash logs, its
  presence and heartbeat, its lock record (which loses URL, port and token, finding F23), and the mirror in
  memory. A session's reads go through `agent-bridge`, never to Hestia and never to a file of the data.
- **What must outlive it goes to Hestia or git when it happens:** a delivered file is uploaded and versioned before
  the step counts as handed over; a job's tokens and cost are a measurement at its end (not read back from an event
  log, finding F43); a conversation's message is stored when it is said.
- **Code is in git, with a commit per handover.** A builder that reports `built` owes at least one commit since its
  last handover, at the first handover and at each one after a failing gate sent the work back. Customs checks it
  per handover (today it measures from the job's start, so a builder resumed after a red gate owes no new commit,
  finding F50). The ticket records the commit of each
  handover. Nothing is pushed in these runs.
- **Wake-ups.** Hestia's events replace the watch of the stored records and the nudge. The watch of the Hatch and of
  the job folders Talos writes stays, and so does the 30 second sweep (finding F10).
- **A start that is held.** `forge start --held` brings the engine up with `launches: held` written to the forge's
  record before the first pass (decision D15). Recovery reconciles as today and waits.

### 3.11 Gaia: the data layer and the server

**The page's data layer** lives in one folder, `apps/gaia/page/data/`, and is the only code of the page that knows
where data comes from.

| Part | What it is | Rule |
| --- | --- | --- |
| `models/` | Gaia's own data models, per domain. They may copy the contract's shape; they are Gaia's | The page imports no `forge-contracts` (held today by `PageImportDirection.spec.ts`) |
| `stores/` | One zustand store per **domain**: forges (Gaia's own list of forges and their connection), tickets, tasks, epics, drafts, documents, resources, pipeline, jobs, questions, conversations, notices, landing, activity, engines. Keyed by forge, since Gaia shows several | Never a store per view or page. A store holds instances by id and, per query a view asked, the ids of its pages. A view that shows torn state means a wrong slice: fix the slice |
| `connection/` | One connection per forge shown: it asks the queries a mounted view needs, follows the forge's events, and applies each event to every store it touches in one step. After a gap it resynchronises from the sequence number | The only writer of the stores |
| `streams/` | `SessionStream`: a plain class per live session with `subscribe`, a snapshot, batched appends and a bounded window, and a hook `useSessionStream` | High-throughput events never pass through a store (finding F54) |
| `commands/` | Sends a command, an upload or a git read as a relayed request, or a launcher action through Gaia's server, and reports the answer; holds each change's wait (below) | Gaia writes nothing. Every change goes through it, so every change shows its wait |

- **Views** select from stores with narrow selectors and keep their arranging in pure model files, as today. Search
  text, filters and the sort of a list are local state of the view that become the parameters of its query; an open
  panel, a fold, a draft of an input, a selection are local React state; a preference goes through
  `PreferenceStore`.
- **Parts stay hook-free.** A view is the hooked root that reads stores; the parts below it take props. Rule 10 of
  `.claude/rules/gaia.md` is rewritten to say so (finding F58).
- **With no engine** the stores hold what Hestia answered. The engines store says none is connected and who was
  last. A view marks its data "as of the last engine", marks a job that was running as "was running", shows flows
  and git content as "needs an engine", switches every action off with the reason, and offers to start an engine.
  For a single action it offers "start an engine for this": the launcher's `start --held`, then that one command,
  then a held engine with Resume beside it.

**Changes and their wait** (the owner's requirement, given with "Gaia interprets, never predicts").

- **A loading state for every change.** Every change User makes in Gaia (a command, a resource added, a picture sent or
  marked as a resource, Start, Stop, Update and every other launcher action) shows a clear loading state on the control
  that started it from the moment it is sent until its answer arrives: for a relayed command, until the engine's answer
  has arrived and the stores hold the transaction that answer names by its sequence number (section 3.8); for a launcher
  action, until the launcher's answer. The control cannot be sent twice meanwhile.
- **A modal past two seconds.** When a change has waited `CHANGE_WAIT_EXPLANATION_DELAY_MILLISECONDS` (2,000, one
  named constant in `page/data/commands/`), a modal explains what is happening: what User asked and what Gaia waits
  for (the engine to apply it, the launcher to start Hestia and the engine, a git read). The text is Gaia's, one per
  kind of change; it says what is under way, never what the state machine will do next. It closes by itself when
  the answer arrives.
- **How a wait ends:** applied (the control returns and the stores show the change), refused (the engine's own
  sentence beside the control), or `no-engine`, `engine-did-not-answer` or a lost answer, each said as such. Gaia
  never ends a wait by guessing at the outcome.
- **Built on today's code.** `page/board/shared/commands/CommandWait.ts` and `CommandWaitPanel.tsx` already show a
  busy ring at once and, past one second, a covering panel, but only where a control names an explanation. They move
  into `page/data/commands/`; the delay becomes the two-second constant for every control at once. Naming an
  explanation becomes required of every change sent through `page/data/commands/`: in run 1 every change path the
  run builds or moves, in run 2 every control of every view it moves; until then a transitional view's control keeps
  today's optional explanation. The panel stays a covering layer of the page's own, not a native dialog, for the
  reason its docblock gives (Flint's overlay).

**Pictures in a chat** (decision D16, with the owner's refinement).

- **Sent.** User attaches pictures to a chat message (intake, the Assistant, a document's edit session, the pipeline
  setup agent) as today. Gaia sends the bytes through the relay to the engine, which keeps them in the folder of the
  job they go to and hands them to the agent with the message. A job replaced by a fresh session (a lost intake)
  passes them to its successor, which gets the request's pictures again, as today. Hestia does not hold them.
- **Held for the life of the chat.** The engine holds a picture until the job it was sent to ends for good, then
  deletes it, unless User marked it. Only while the engine holds it can it be marked.
- **Marked.** In a chat about a ticket, a spec or a draft (a document's edit session: that ticket or its spec; an
  intake: the draft it files), Gaia offers beside each held picture "keep as a resource of" that ticket, spec or
  draft. Marking is a command to the engine like any change, with its loading state and, past two seconds, its
  explanation modal: User gives the file name and the description `resources.json` needs. The engine uploads the
  bytes to Hestia's storage adapter and, in one transaction, adds the resource (a new version of the collection,
  which cancels the sign-off of its document) and records the resource on the message. The Assistant's and the
  pipeline setup agent's chats are about no ticket and offer no mark. A ticket filed from a draft starts its own
  collection from the draft's, so a picture marked in an intake reaches the tickets it led to.
- **What the kept conversation shows** (decision D4). The message keeps its words and, per picture, its file name
  and media type. A marked picture also keeps the reference to the resource it became: Gaia shows it from Hestia,
  with or without an engine, and links to the resource in its collection. An unmarked picture shows itself while the
  engine holds it (read through the relay), with the mark offered. When its job is still running but no engine is
  connected, it shows "needs an engine" and no mark, since the picture is still on the engine's machine. Once the job
  has ended, an unmarked picture is a placeholder with its file name and the words that it went to the agent and was
  not kept, and the mark is gone. A picture is never shown "as of the last engine".
- **No other way in.** No agent can mark a picture or turn one into a resource: it holds the picture in its context
  only. User may still add any file to a collection through the resource controls (package 5.A).
- **A reopened conversation** sends only the pictures of the reopening message; earlier unmarked ones remain only in
  the agent's own session context, where the vendor resumes it.

**Gaia's server** holds the tokens and the connection to each forge's Hestia, and does four things: it discovers
forges (the registry) and starts and stops programs (the launcher); it passes queries through, mapped into Gaia's
models by the one mapping layer (`src/adapters/hestia/`); it passes events and flows through, mapped; it passes
relayed requests through. It keeps no model of a forge and combines nothing. Gaia's own domain (settings, its
update, the app's install) stays its own.

**In run 1** this is true of the tickets and epics domains. Every other view still receives the assembled document:
the engine's router answers it as a relayed request, Gaia's existing mappers and page contract carry it, and
`TransitionalDocument.spec.ts` holds the list of files that may still import it. Run 2 empties that list. A change
sent from a transitional view ends its wait when the engine's answer has arrived and the document has been read
again after it.

### 3.12 `forge start`, `stop`, `init` and `update`

- **`start`**: check the install; if no Hestia runs for the forge, start it detached and wait for its endpoint;
  start the engine detached; wait until Hestia lists the engine; answer `--json` as today, with Hestia's URL in
  place of Hephaestus's. A second `start` with an engine up is refused, as today.
- **`start --without-engine`**: the first half only. Gaia uses it to show a forge.
- **`start --held`**: as `start`, with launches held (section 3.10).
- **`stop`**: asks the engine to stop through the relay; if that fails, ends the engine's process after the identity
  check, as today. Hestia stays. `stop --now` keeps its meaning for the agents. **`stop --all`** stops the engine,
  then Hestia.
- **`init`**: lists and registers the tracker, starts Hestia on the new, empty folder, runs the engine program once
  in a mode that creates the forge's first records in one transaction, installs the files, writes the manifest
  last. Hestia is left running. The launcher writes no state (finding F20).
- **A forge from before the run** (decision D7) is told by the old stored files' presence (finding F34). `start`,
  `update` and Gaia refuse it with this sentence, written new and apart from `OLDER_FORMAT_ADVICE`: "This forge was
  set up by a release of forge from before Hestia. This release does not read it and does not carry it over: set it
  up again with `forge init`. Its open tickets do not carry over." `init` on such a forge moves the old stored files
  into `.forge/before-hestia/`, which nothing reads, and sets the forge up new; it deletes nothing. Today's
  `OLDER_FORMAT_ADVICE` ("run `forge update` with a release that still reads it") stays for an older record inside
  the new layout, where it is true.
- **`update`**: refreshes the installed files; removes what decision D13 retires; asks the engine to restart when
  its code or install version differs; restarts Hestia when Hestia's code differs (the engine first handed over or
  stopped, then Hestia, then the engine).
- **A restart of the engine** is a handover, as today: the successor dials Hestia naming its predecessor, Hestia
  moves "the forge's engine" from the old session to the new, the successor attaches to the running Talos. Hestia
  and Gaia's view stand throughout.

### 3.13 When a program dies or restarts

| What happens | Hestia | The engine | Talos and agents | Gaia shows |
| --- | --- | --- | --- | --- |
| The engine stops on purpose | Keeps the data; ends the engine's flows; writes `last-engine` with "stopped" | Writes its stop into the state first | As today: agents run on until the Talos lease lapses | The state as of that engine, actions off, the offer to start |
| The engine crashes | Sees the link close with no goodbye; writes `last-engine` with "lost" | Writes its crash log locally and its presence in the registry, as today | As today | The same, with "the engine was lost" and jobs marked "was running" |
| The engine hangs | The link's heartbeat lapses; the engine is listed as not answering | Still alive; the machine's Hephaestus lock refuses another start | The Talos lease lapses, as today | "The engine does not answer"; Stop ends it |
| The engine restarts | Moves the forge from the old session to the new | The successor attaches to Talos and reloads its mirror | Survive | A short "no engine" at most |
| Hestia crashes | At the next start: replays an unfinished intent record, takes its lock from the dead holder, makes new tokens | Its writers stop; it retries the link with a growing pause and reads the endpoint file again; decision D10 for who starts Hestia | Carry on to the end of their step | "The data is not reachable", the last data in its stores |
| Hestia restarts while the engine runs | As above | Reconnects, is the forge's engine again, compares the sequence number with its mirror and reloads on a difference | Unaffected | A short gap, then a resynchronisation |
| A transaction's answer is lost | Holds the outcome under the transaction id | Repeats the same transaction and gets the first answer | Unaffected | Nothing |
| The machine reboots | Not running (no login item) | Not running | Not running | Starts each shown forge's Hestia; engines stay stopped until User starts them |
| Gaia closes | Ends by itself when idle and no engine is connected (decision D9) | Unaffected | Unaffected | Nothing |

### 3.14 What the remote future needs from each choice

| Local choice | Why it is made this way | What the remote milestones add, without redesign |
| --- | --- | --- |
| A typed service contract apart from the adapter's data contract | Clients never see how anything is stored | A database adapter that passes the same adapter contract spec. No client changes |
| One adapter that holds records, streams and files | The owner's decision | The cloud adapter holds files in its own way (a bucket, a table); the service still answers them per model |
| Queries, search, sort and page in the contract, pushed to the adapter by declared fields | "All tickets ever" is never pulled | Indexes in the database. **Needs first:** the engine's mirror narrowed to open work, or a remote engine still loads everything (section 2.3) |
| A version per model instance, named by every write | One writer never conflicts, so it costs nothing now | Several engines: a stale write is refused per instance. **Needs first:** every git-writing step as intent, git, outcome (section 3.5) |
| Explicit state written by the state machine | Gaia needs no engine to show a forge | Any engine, on any machine, picks a ticket up from its state alone |
| No decision from the activity record; counts are fields | The state is the models | A stage that moves to another engine needs no log replay |
| Transaction ids make a retry safe | Loopback rarely loses an answer; a network does | Nothing |
| One sequence number per forge, one event per transaction | A client applies a change whole | Readers anywhere resume from a number |
| "The forge's engine" is one session in Hestia; every write names its session | It makes the engine single and gives the handover | A claim per stage is a finer key of the same kind: a lease with an expiry, the first claim wins. The stage's models name their holder |
| Roles per token, in a table of the contract | Two roles now | The engine token becomes a short-lived token from workload identity or enrolment; the portal token a person's sign-in; a connector is the third row, already written |
| Who acted is a field of every transaction, stored as the engine says it | The engine's word is taken | Hestia adds who sent a relayed request, from a person's sign-in |
| The engine only dials out, on one link; it serves no port | It is the remote shape | TLS on the same link |
| The relay addresses an engine by session, or `any` | One engine now | Gaia addresses the engine that holds a stage's claim |
| Flows are per engine and never stored | An observation belongs to the engine that makes it | Gaia shows the flows of every connected engine; git observations come from origin, the same for all |
| The engine's own folders are apart from Hestia's folder; no engine code reads a stored file | The two machines differ later | An engine on another machine works unchanged |
| A commit per handover, recorded on the ticket | Another factory can pick the work up | A push of that commit when a stage releases its claim |
| Measurements name where they ran | One machine now | Statistics per engine and per pool |
| Hestia records the forge's version and each engine's | One engine: recorded | "One forge version per forge" is a refusal on the same record |
| The endpoint file and the registry say where a local Hestia is | The local preset | The committed address in `forge/` is one more place an engine looks |
| The launcher starts Hestia and the engine as separate steps; `start --held` | Gaia can show a forge with no engine | A cloud engine is started by its deployment with an address; "spin one up locally" for a remote forge needs a clone and forge installed, and Gaia says so |
| Gaia's server is the only thing connected to Hestia | It holds the token | It holds the person's sign-in |
| Gaia's models behind one mapping layer | A renamed field changes one mapper | Gaia can support the previous Hestia version beside the next, in the mapper |

---

## 4. Findings from the code

Paths are from `apps/forge/` unless they start with `apps/gaia/`, `packages/` or `docs/`. F1 to F35 are the
morning's, as read at `f0c23f502`, kept because they were verified; the lines this plan leans on were checked again
at `1b1352b89`. F36 onward were read at `1b1352b89` for this plan. Where a finding names a design answer, it names
this plan's. The kept text names today's code by today's names, "the board document" among them.

### 4.1 Storage, the pass, the programs, the API (F1 to F35)

**Storage and the pass**

- **F1. The board document cannot be "written with each change".** `readBoardState`
  (`cli/hephaestus/routes/BoardStateReader.ts:160-226`) and `BoardDocumentAssembly.ts:162-199` read, besides records:
  live facts from every job's event log (`JobLiveFactsReader.ts:162-170,238-253`), the vendor's own session transcripts
  under the home folder (`:222-228`), the pass's memory (`silentSweeps`, notices, runtime state;
  `cli/hephaestus/HephaestusForeground.ts:675-684,697-707,726`), git on every read (merge forecasts
  `BoardStateReader.ts:84-119`, track counts `:125-136`, main-line texts `MainLineReads.ts:21-44`, code-approval
  readings `CodeApprovalGitReads.ts:110-131`), machine files under `~/.forge-monitor` (`:138-141`,
  `HephaestusForeground.ts:723-727`) and the clock (`BoardStateReader.ts:182`, `BoardDocumentAssembly.ts:165,192-195`).
  `publishState` assembles all of it again after every pass and every 30 second sweep
  (`HephaestusForeground.ts:815-838`, `DrivePass.ts:933,945`). The new design removes the document; section 4.2 places each part.
- **F2. The port carries the domain.** `BoardStore.commands.apply` runs the control service inside the adapter
  (`src/services/store/LocalFilesBoardStore.ts:134`); `transact` hands out a `BoardTransaction` with the `Board`
  (`src/services/store/BoardStore.ts:66-81`, `src/services/tracker/BoardTransaction.ts:9-24`). A server with no domain
  cannot implement this port. The port stays the engine's inner face; a new, smaller storage contract sits behind it.
- **F3. Git and file work inside the store's lock.** The landing fast-forward (`src/services/lifecycle/Landing.ts:122-139`
  from `src/services/hephaestus/AirlockLandings.ts:133-151`), with the repository's landing lock taken **inside** the
  store lock (`Landing.ts:146-186`); `update-ref` of the kept commits inside `writeTracker`
  (`src/services/tracker/TrackerPipeline.ts:280-281`, `KeptCommitRefs.ts:58`); relayed commands that run git
  (`AirlockControls.ts:42,127`, `TicketControls.ts:125,144`); Customs' git in `DrivePass.ts:639-654`; `rev-parse` of
  worktrees (`RunCommitEntries.ts:207-210`); the worktree-repair patch written outside the journal
  (`WorktreeRepair.ts:71-73`); machine slot files written in `~/.forge-monitor` (`DrivePass.ts:667-695`). Every
  Hephaestus `mutate` is synchronous (`@types/Airlocks.ts:22`) and none awaits Talos, which is what lets a
  transaction that names what it read replace the hold (section 3.5).
- **F4. The contract spec asserts what a remote adapter cannot give.** "A command waits for a transaction across an
  `await` inside it" (`src/services/store/BoardStore.contract.spec.ts:467`), and the serialisation clauses spy on the
  lock's retry sleep (`src/testing/LockRetryWaits.ts:10-25`). The port's own docblock says so
  (`BoardStore.ts:76-77`).
- **F5. The read side is synchronous and partly process memory.** Every read of `StoreReadFace` is synchronous
  (`BoardStore.ts:84-117`); `ticketRecordsAsLastWritten` and `documentTextsAsLastWritten` are this process's memory of
  its last write (`LocalFilesBoardStore.ts:112-149`). Hence the mirror.
- **F6. The revision covers three files, and `progress` is one record.** `revision()` hashes `progress.json`,
  `log.jsonl` and `gate-profiles.json` only (`LocalFilesBoardStore.ts:93-101`); the pass's fingerprint uses it
  (`PassObservation.ts:146`). Every ticket's row lives in the one `progress.json`, so a guard per record cannot
  separate two tickets until that record is split. Hestia's models end this: each ticket, task and job is a model of its own with
  its own version (section 3.4).
- **F7. Ticket records live in the artifact storage, and its writes run inside the lock.**
  `readStoredTicketRecord` and `writeTicketRecord` are methods of the artifact storage port
  (`src/services/artifact-storage/TicketArtifactStorage.ts:34-55`); `writeTracker` awaits them inside the hold
  (`TrackerPipeline.ts:244-278`). "Only Hestia calls either adapter" therefore moves the ticket record behind Hestia
  with the artifacts.
- **F8. The generation lock is not only the store's.** The repository landing lock (`Landing.ts:146-162`), the
  repository's tracker list (`RepositoryTrackerList.ts:84`) and the monitor registration (`MonitorRegistration.ts:199`)
  use the same `GenerationLock`. v4's "the generation lock shrinks" is true of `.forge/.lock` and the store's hold
  journal only. The library stays.
- **F9. The data folder mixes three owners.** `.forge/` holds the stored records, the engine's own files (job folders,
  `hephaestus/`, `talos/`, gate runs) and installed files (`agents/`, `version.json`). The hold journal confines its
  paths to the whole data folder (`HoldJournalIngestion.ts:24-37`). Hence Hestia's own folder, `.forge/hestia/`, and decision D7.
- **F10. The watch cannot go.** `DataFolderWatch.ts:40-82` also watches the Hatch root and, through the data folder,
  the job folders that Talos writes. Hestia's stream replaces the watch of the records and the nudge; the watch of the
  Hatch and the job folders stays, and so does the 30 second sweep.
- **F11. A second store write after every write.** `LocalFilesBoardStore` runs a second `writeTracker` to log
  commit-ref problems (`:116-128,136,147`).

**The programs**

- **F12. The engine lives in `cli/`.** The composition root and the routes are `cli/hephaestus/HephaestusForeground.ts`
  (1088 lines) and `cli/hephaestus/routes/`; `start --foreground`, `--preflight` and `--successor-of` are the engine's
  own entry points (`cli/HephaestusRemote.ts:242`, `HephaestusForeground.ts:397,445`). A launcher with no domain logic
  means the engine gets its own entry program and folder.
- **F13. More than four verbs have callers that stay.** Gaia runs `version --json` and `machine limit <n> --json`
  (`apps/gaia/src/adapters/forge-program/ForgeProgram.ts:69-78`); Hephaestus runs `version --json`
  (`src/services/hephaestus/InstallChangeWatch.ts:34,51`) and, as the network guard of a worker whose ticket has a `network` line,
  `hook bash-domains --allow …` (`WorkerProfiles.ts:323-334`, `JobSandbox.ts:50`; `GuardCommand.ts` refuses a program
  inside the tracked folder). Hence decision D11; the guard moves into `agent-bridge`.
- **F14. Verbs are the only way to sixteen command kinds.** `BY_HAND_VERB_OF_CONTROL_KIND`
  (`cli/constants/JobVerbs.ts:93-110`); `COMMAND_ROUTE_KINDS` leaves them out
  (`cli/hephaestus/routes/CommandRoute.ts:110-112`). Hence decision D12.
- **F15. The skills are the jobs' procedure.** Intake's first line is the skill line `/forge-po <text>`, built by
  `IntakeSessions.ts:41` from `PRODUCT_NAMES.PRODUCT_OWNER_SKILL` (`'forge-po'`,
  `src/shared/constants/ProductNames.ts:37`); the prompt names the skill only through a fill
  (`resources/prompts/ProductOwnerPrompt.md:1-2`, "runs the `{{skill}}` skill", filled with the same constant at
  `cli/hephaestus/HephaestusWording.ts:183`). The pipeline agent's first line is `/forge-pipeline`
  (`PipelineAgentSessions.ts:324`, from `PIPELINE_SETUP_SKILL`, `ProductNames.ts:38`), and its step prompts say "do the
  … step of the `{{pipelineSetupSkill}}` skill" (`PipelineAgentResearch.md:3`, `PipelineAgentConstitution.md:3`,
  `PipelineAgentPipeline.md:3`; `PipelineAgentDocumentPrompt.md:1` uses `{{skill}}`). `init` and `update` copy both
  skill folders into `.claude/skills/forge-po` and `.claude/skills/forge-pipeline`. "The skills go" means their text
  moves into the program's own prompts and their plain-session parts are deleted; the two skill names of `PRODUCT_NAMES`
  (`ProductNames.ts:33-38`) and the skill fills go with them (`{{skill}}`, `{{productOwnerSkill}}` and
  `{{pipelineSetupSkill}}`, `src/shared/FilledTemplate.ts:10-13`; `{{skillLine}}`,
  `cli/adoption/InstalledFileGeneration.ts:56`). The session-start hook (`hook session-start`) and the templates
  `resources/templates/SessionInstructions.md` and `Reference.md`, installed in lower case as
  `.forge/session-instructions.md` and `.forge/reference.md` (`cli/InstalledFiles.ts:9,11`), serve plain sessions too.
- **F16. Sessions read the stored state from disk.** The read verbs a job runs directly (`READ_ONLY_VERBS_UNDER_A_JOB`,
  `JobVerbs.ts:7-31`) open `.forge/` in the session's own process (`cli/BoardStoreOf.ts:23`), and the sandbox lets a
  session read the data folder (`WorkerProfiles.ts:188,221-238`). v4's `agent-bridge` only "writes a request". It also
  has to carry the reads, or a session stays tied to files beside it.
- **F17. Nothing puts the program in a session's reach on purpose.** A session's `PATH` is the tool folders, the agent
  program's folder and the system folders (`AgentChildLaunch.ts:114-122`); `forge` is found only because
  `~/.bun/bin` happens to be a tool folder. The prompts fill `{{program}}` with the bare word (`FilledTemplate.ts:10`),
  and the worker's allowed command prefixes do not include it (`WorkerProfiles.ts:82-89`). `agent-bridge` is placed
  deliberately by the launch that Hephaestus builds.
- **F18. A verb under a job that gets no reply in 5 seconds prints `queued` and exits 0**
  (`cli/HatchUnderJob.ts:26-45`, `HephaestusLimits.ts:7,9`). A read cannot end that way.
- **F19. A gate that runs a verb writes the store in its own process**, because a gate's environment drops the job
  variables (`GateRun.ts:147`; `docs/cli.md:220-221`). That path disappears with the verbs; say so in the docs.
- **F20. `init` writes the store.** `store.initialise` creates the tracker's records under the lock
  (`cli/adoption/init/InitCommand.ts:159`, `TrackerCreation.ts:13-31`). The launcher may not; hence the engine's
  one-shot creation in section 3.12.
- **F21. Sixty-three spec files build their state through verbs** (`runCommandLine`), and
  `cli/testing/InitializedScratchRepository.ts:62` runs `init` that way. The fake agent's recorded steps may name
  verbs too. Specs pin the verb surface: `cli/CommandTable.spec.ts:48`, `HelpText.spec.ts`, `HelpText.flags.spec.ts:210`,
  `ReferenceCopies.spec.ts:76`, `HatchUnderJob.spec.ts:264,311`, `ControlContract.spec.ts:159-176` ("every control kind
  has a verb"), `InstalledSurface.spec.ts:78` with `FrozenInstalledSurface.json`, `RetiredVerbs.spec.ts`.
- **F22. Sentences shown to User name verbs.** `src/adapters/utils/OperationRefusalWordingUtil.ts`,
  `src/adapters/constants/OlderFormatAdvice.ts`, `HookReturnWordingUtil.ts`, `cli/hephaestus/HephaestusWording.ts:103`.
  Gaia shows a forge's refusal verbatim (`.claude/rules/gaia.md`, rule 4).
- **F23. The Hephaestus lock record publishes the API.** `lock-<n>.json` holds the port, the URL and the token file
  (`HephaestusForeground.ts:787-797`); `stop` and `start` read it. It stays as the one-engine-per-checkout guard of a
  machine and loses those three fields.

**The API and Gaia**

- **F24. Routes act on the pass's memory.** `launchesHeld` answers 423 (`CommandRoute.ts:332-334`); runtime commands
  end the lifetime, run a preflight or quit Talos (`HephaestusForeground.ts:758-783`); two commands write
  `~/.forge-monitor` and run the agent program (`CommandRoute.ts:243-290,337-339`). All of this stays in the engine,
  behind the relay; none of it can move to Hestia.
- **F25. The event stream carries the internal `BoardState`,** not the contract's board document
  (`EventBroker.ts:149`), and its replay buffer and ids are per generation, in memory. Gaia uses board events as change
  signals only (`apps/gaia/src/features/page-server/routes/BoardStreamRoutes.ts:46-50`), so Hestia's `changed` events
  are enough.
- **F26. The job stream re-reads the whole event log** on every broker event and heartbeat
  (`HephaestusServer.ts:437-439`, `TalosChildren.ts:142-148`). It becomes a live channel as it is; do not make it
  worse.
- **F27. A dormant forge shows nothing of its state in Gaia today.** `canOpenInPlace` accepts only the `full` and `unreachable`
  fidelities (`apps/gaia/page/shared/utils/ForgeContractUtil.ts:8-10`); anything else is the `cannot-show` notice
  (`apps/gaia/page/views/forge/ForgeModel.ts:397-407`), and the relay refuses the rest
  (`apps/gaia/src/features/page-server/ForgeAccess.ts:54-57`). v4 reads "a banner and the last board it received";
  that is true only of a forge that was up in this Gaia session.
- **F28. Gaia's registry reading requires the `hephaestus` key whole** (`apps/gaia/src/adapters/forge-registry/utils/RegistryMapUtil.ts:34-46`)
  and takes its absence as dormant (`apps/gaia/src/services/ForgeWatch.ts:251-255,360`).
- **F29. Gaia has one adapter per route, no generic proxy** (`apps/gaia/src/features/page-server/PageServer.ts:160-241`,
  `GaiaCompatibilityRegistry.ts:37-54`), and `BoardStateRoute` also reads other forges' documents
  (`routes/BoardStateRoute.ts:45-50`). Each adapter is retargeted; the page's own contract can stay mostly as it is.
- **F30. Gaia's control carriers are split:** Start and Update run the program; Stop tries the API and falls back to
  the program; pause, restart, concurrency and resume are API only; the machine limit goes to any live API, else the
  program (`apps/gaia/src/features/forge-control/ForgeControl.ts:218-284`).
- **F31. Every forge recording pins today's shape.** Twenty-three recording files under
  `apps/gaia/src/testing/recordings/darwin/` (`RECORDED_BOUNDARIES`, `BoundaryRecordings.ts:34+`), about 22 specs that
  replay them, `apps/gaia/architecture/ForgeRecordingsListed.spec.ts` against the list in `.claude/rules/gaia.md`
  (lines 219-248), and `ScratchForge.ts`, which builds state through verbs (`ticket add`, `ticket ready`, `gate …`,
  `pipeline …`, `artifact edit`; `SupportedForgeRecording.ts:258-514`) and stops with `stop --now --json`
  (`ScratchForge.ts:229`). All forge recordings are retaken, and the tooling stops using verbs.
- **F32. Versions that pin today.** `FORGE_SYSTEM_VERSIONS` 7.10, minimum 7.10
  (`packages/forge-contracts/constants/ForgeSystemVersions.ts:11-14`); `SUPPORTED_FORGE_VERSION` 7.10
  (`apps/gaia/src/shared/constants/SupportedForgeVersions.ts:9`); 23 entries in `ForgeCompatibilityRegistry.ts:45-69`;
  `INSTALL_VERSION` 59 (`cli/constants/InstallVersion.ts`), whose bump needs
  `bun run record src/services/hephaestus/InstallChangeWatch.ts` in the same commit (`.claude/rules/forge.md`,
  "Generated and installed files"); `CONTRACT_VERSIONS.forgeRegistry` 2.
- **F33. Name guards.** `packages/system-versions/architecture/PackageIsolation.spec.ts:20` refuses the words forge,
  gaia, hephaestus and bridge, so "hestia" may not appear there either: add it to the list. `ClientNames.spec.ts:23`
  holds that forge names no client. `ComponentNames.spec.ts` holds retired names. `ForgeRunsByName.spec.ts` holds that
  no script runs `forge` by name.
- **F34. The pre-1.0 rule.** An older stored file is refused with `OLDER_FORMAT_ADVICE`
  (`.claude/rules/forge.md:125-127`, `cli/OlderTrackerRefusal.spec.ts`); `progress.json` and `log.jsonl` carry no
  version of their own. The new layout under `.forge/hestia/` is told from the old one by the old files' presence.
  `OLDER_FORMAT_ADVICE` (`src/adapters/constants/OlderFormatAdvice.ts:4-5`) tells User to "run `forge update` with a
  release that still reads it"; for the old layout after run 1 no release does, hence the sentence of its own in
  section 3.12 (decision D7).
- **F35. A small one:** `MonitorRegistration.ts:2` still names `~/.agent-progress-monitor` in its docblock.

### 4.2 Where each part of the assembled document goes

The contract's document is `ForgeBoardDocument` (`packages/forge-contracts/@types/ForgeBoardDocument.ts:78-124`),
built per request by `readBoardState` (`cli/hephaestus/routes/BoardStateReader.ts:160-226`),
`BoardStateAssembly.boardStateOf` (`src/services/hephaestus/BoardState.ts:291-335`) and
`BoardDocumentAssembly.boardDocumentOf` (`src/services/hephaestus/BoardDocumentAssembly.ts:162-199`). The summary
(`BoardState.ts:368-382`), the monitor (`MonitorSnapshotAssembly.ts:325-367`) and the presence document
(`PresenceDocumentAssembly.ts:115-140`) come from the same read. The kinds are those of section 3.4.

| Part of the document | Computed at | Today it is | It goes to |
| --- | --- | --- | --- |
| `project`, `hephaestus.paused`, `page.payload.progress` (start, view) | `BoardStateReader.ts:191,220`, `PagePayloadAssembly.ts:98` | stored | the `forge` model |
| `hephaestus.state`, `codeVersion`, `restartWarning` | `hephaestusFactsNow` in `HephaestusForeground.ts` | the pass's memory | the engine's entry in `engines`, and its status flow |
| `concurrency`, `launchSlots` | `DispatchQueries.ts:28-43` | derived from stored jobs | a count query over `job`; the limit is a field of `forge` |
| `confinement`, `usage`, `agent` | `BoardStateReader.ts:138-141,170,200-208` | the machine | the engine's status flow |
| `page.payload.progress.tasks` | `PagePayloadAssembly.ts:98` | stored | the `task` model |
| `page.payload.progress.log`: the whole log, every record as a sentence | `LogUtil.ts:658` | derived and worded | dropped as a list; the activity record by query, worded in Gaia |
| `epicDescriptions`, `draftRequests` | `PagePayloadAssembly.ts:103`, `BoardState.ts:303` | stored | `epic`, `draft` |
| `page.payload.limits`, `pictureLimits` | `PagePayloadAssembly.ts:43-61`, `BoardState.ts:327` | constants | the contract's constants; Gaia's own for the chart |
| `boardFacts.rows[].displayState`, `tickets[].displayState` | `services/render/BoardFacts.ts:28-40` | derived | explicit state on `task` and `ticket` |
| `boardFacts.tickets[].waitingOnTicketIds` | `TicketDependencyUtil.waitingOnOf` (`utils/TicketDependencyUtil.ts:33`) | derived | explicit state on `ticket` |
| `ownRowPosition`, `reviewBarPositions` | `BoardFacts.ts:14-39` | arrangement | Gaia |
| `boardFacts.epics[]` rollups (counts by status, tokens, span, unsettled tickets) | `Board.epicRollups()` (`Board.ts:1787`) | derived | count queries and a statistic; the track's state is explicit state on `epic` |
| A track's commits ahead and behind | `BoardStateReader.ts:125-136` | git | a git observation flow |
| `boardFacts.readyTickets` with `held` | `DispatchQueries.ts:50-96` | derived, by a reader apart from the Playbook | explicit state on `ticket`: ready, launch position, the reason it is held |
| `boardFacts.drafts` | `Board.openDraftSummaries()` (`Board.ts:1777`) | derived | explicit state on `draft` |
| `page.tickets[]` frontmatter | `PagePayloadAssembly.ts:74-82` | stored | `ticket` |
| `tickets[].bodyMarkdown`, `sections`, `acceptanceItems` | `PagePayloadAssembly.ts:63-82` | the text parsed, sent twice | the ticket's `document`, fetched when a ticket is opened; parsed in Gaia; waived items are `waiver` models |
| `tickets[].facts` (resolved priority, closed, review round) | `BoardReadingMappingUtil.ts:103-118` | derived | explicit state on `ticket` |
| `tickets[].offers`, `jobs[].offers`, track offers | `Board.ticketOffersOf` (`Board.ts:881`), `Board.jobOffersOf` | derived | explicit state: the commands the instance accepts now |
| `tickets[].documents` (standing of spec and plan, build held) | `TicketDocumentsAssembly.documentsSummaryOf` | derived | explicit state on `ticket` and `document` |
| `tickets[].draft` (stage, waits on User, since) | `DraftProgressReading.draftProgressOf` | derived | explicit state on `ticket` |
| `tickets[].hookPoint` | `BoardDocumentAssembly.ts:94-109` | derived, partly from the log | explicit state on `ticket` |
| `tickets[].approval` | `Board.approvalWaitOf` (`Board.ts:1479`) | derived | explicit state: `waitsOn` with the files to sign off |
| `tickets[].codeApproval` stage, offers, earlier notes | `CodeApprovalAssembly.ts` | derived | explicit state on `ticket` |
| `codeApproval.summary`, the branch reading | `CodeApprovalGitReads.ts` | git | a git observation, on request |
| `codeApproval.bringUpGates` | `HephaestusRoutes.ts:273-279` | a job folder | explicit state, written when a bring-up gate ends |
| `tickets[].waivers`, `answeredQuestions`, `movesByHand`, `recordedCommits` | `BoardDocumentAssembly.ts:149-153` | stored, or filtered from the log | `waiver`; `decision` by query; activity by query; the handover commits on `ticket` |
| `mergeQueue.queuedTicketIds`, the order, `targetMovedDecisionIds` | `BoardState.ts:151-209` (`MergeQueueUtil`) | derived, apart from the Airlock's own sort (`AirlockAllocation.ts:33-54`) | the `landing-queue` model, written by the Airlock |
| `mergeQueue.targets[]` forecast: conflicts, against the target | `BoardStateReader.ts:84-119` (`predictMerges`) | git, cached in memory | a git observation flow |
| `jobs[]`, `launchedAt`, `lostLine`, `stopHolds` | `BoardState.ts:256-316`, `JobStopHolds.ts:11` | stored, from the log, or worded | `job`, with the launch time and what stops it as fields; the words in Gaia |
| `jobs[].live` (calls, tokens, last line, silent sweeps) | `JobLiveFactsReader.ts:238-252`, `DrivePass.silentSweepsOf` | event logs, vendor transcripts, the pass's memory | the job's live-facts flow |
| `endedJobs` (the last 32) | `BoardState.ts:228-253` | from the log | `job` by query |
| `decisions`, `incidents`, `questionHistory` (scans the whole log) | `BoardState.ts:220-226,317-318` | stored, and from the log | `decision`, `incident` by query, open and closed; a decision's placement is explicit state |
| `ticketForecasts` | `TicketForecasts.ts:59-130` | derived ("a forecast, never a decision") | explicit state on `ticket`: the steps to landing and the current one |
| `pipelineRecord`, `boardSettings`, `profileRuns` | `PipelineFactsAssembly.ts:261-271` | stored | `pipeline-version`, `pipeline-draft`, `forge-settings`, `gate-profile` |
| `stepRunTimes`, `gateStatistics` | `BoardState.ts:341-348` | from the log | statistics |
| `pipelineSetup` (apply refusal, constitution, continue hold) | `PipelineFactsAssembly.ts:109-130` | stored, with git main-line reads and the environment | `pipeline-setup` with explicit state; "the main line moved" is a git observation |
| `notices`, `warnings` | `PassNotices.ts:22-50`, `NoticeWordingUtil` | the pass's memory, worded | the `notice` model; the words in Gaia |
| `attention`, `openDecisionIds`, `escalatedDecisionIds` | `shared/monitor/AttentionEntries.ts:270-283`, `OpenDecisionsUtil.ts` | derived and worded | a query: everything whose `waitsOn` is User; the order and the words in Gaia |
| `today` | `shared/monitor/TodayFigures.ts` | the clock | a statistic over a range of time |
| The monitor's `activity` (the newest 50, as sentences) | `MonitorSnapshotAssembly.ts:255-266` | from the log, worded | the activity record by query |
| The presence document: interrupted work, automatic restarts left, held merges | `PresenceDocumentAssembly.ts:77-140` | files of the engine, `Playbook.resumeWaitOf` | explicit state on `forge` and the tickets; the crash log is not shown |

The endpoints Hephaestus serves today (`HephaestusServer.ts:428-579`, versions in
`packages/forge-contracts/constants/ForgeCompatibilityRegistry.ts:45-69`):

| Endpoint | It becomes |
| --- | --- |
| `versions`, `identity` | Hestia's own; the engine's versions travel in its `hello` |
| `board`, `state`, `summary`, `monitor`, `monitor/events`, `events` | gone. In run 1 `board`, `summary` and `monitor` stay as relayed requests for the transitional views; run 2 deletes them |
| `presence`, `crash-log` | `engines` and `last-engine` in Hestia; the crash log is a local file |
| `commands` | a relayed request |
| `jobs/{id}/stream` | a session output flow, for a running job only |
| `jobs/{id}/files/{name}` | gone |
| `profiles/{id}/stream` | a flow |
| `pictures`, `pictures/{id}` | relayed requests to the engine, which holds a chat picture while the job it was sent to runs (decision D16); a picture User marks becomes a resource in Hestia |
| `pipeline/versions`, `versions/{n}`, `draft` | Hestia's `pipeline` models |
| `pipeline/board-documents` and its versions | relayed requests (git), path unchanged in run 1 |
| `tickets/{id}/artifacts` and a file | Hestia's `document` and `resource` models |
| `artifact-storages` | gone (decision D8) |
| `tickets/{id}/code-change` | a relayed request (git) |
| `nudge` | gone |

### 4.3 New findings (F36 onward)

**The assembled documents**

- **F36. The document is everything, every time.** It holds every ticket ever filed, delivered and abandoned
  included (`src/services/tracker/TicketStore.ts:45-70`), each with its body twice; every row; the whole log as
  sentences (`PagePayloadAssembly.ts:98`); and `questionHistory`, a scan of the whole log
  (`BoardState.ts:220-226`). Only `endedJobs` (32, `BoardState.ts:228`) and the monitor's activity (50,
  `MonitorSnapshotAssembly.ts:235`) are capped. No route takes a search, a filter, a sort or a page; the only query
  parameters are `after`, the crash-log number and an artifact version (`HephaestusServer.ts:429,448,487,512`).
  Every pass rebuilds it and pushes the internal `BoardState` as an event (`HephaestusForeground.ts:815-834`).
- **F37. Search, sort and filter happen only in the page,** over the whole document:
  `apps/gaia/page/board/utils/SearchMatchUtil.ts:11-30`, `views/tickets/TicketsModel.ts:40-45`,
  `ChipFilterUtil.ts`, `ActiveTicketsModel.ts:99`; the kanban, waves and documents views filter in 19, 18 and 27
  places.
- **F38. Three decisions are computed twice, by different code.** The launch order: the reader's
  `DispatchQueries.readyTickets` (`src/domain/tracker-model/DispatchQueries.ts:50-55`) orders by priority,
  readiness position and id; the Playbook's `candidateOrder` (`Playbook.ts:703-712`) adds a work-phase rank, and it
  is the Playbook that launches. Held: the reader's `heldTicketIds` (`DispatchQueries.ts:96`) knows a hold and two
  derived holds; the Playbook's `ticketIsHeld` (`Playbook.ts:449-461`) also counts a queued merge, a hook wait,
  holding decisions, incidents and tickets that touch the agent configuration, none of which the document shows as
  held. The landing order: the reader's `MergeQueueUtil.orderOf` (`BoardState.ts:184`) and the Airlock's own sort
  (`AirlockAllocation.ts:33-54`). Explicit state written by the decider ends all three.
- **F39. Forge composes sentences that Gaia shows as they are:** the worded log, `notices[].sentence`,
  `warnings[].sentence`, `attention[].metaText` with its stamp word and action label
  (`shared/monitor/AttentionEntries.ts:239-254`), `jobs[].stopHolds`, `jobs[].notLaunched.sentence`
  (`BoardJobMappingUtil.ts:75`), the agent program's check sentence, a track offer's refusal text, an incident's
  worded facts, the monitor's activity texts. A data service holds none of these; Gaia words them from values in
  run 2. A command's refusal (`{refusal, fields, text}`, `HephaestusRoutes.ts:70-117`) stays the engine's sentence.

**The log**

- **F40. The log is working state.** `job-messaged` is the queue of messages to deliver
  (`JobControlDelivery.ts:64-80`); `hatch-applied` stops a relayed request being applied twice
  (`src/domain/tracker-model/constants/LogRecordSchema.ts:575-582`); `gate-ran` is the cache of trees that passed
  (`MergedTreeGating.ts:48`); the Playbook counts crash resumes, rounds, red resumes and attempts from it
  (`Playbook.ts:250-502`); Customs counts failed build attempts (`src/services/lifecycle/CustomsHistoryChecks.ts:52`);
  `RunCommitEntries.ts:58` reads recorded heads; which hooks passed is read from it; the picture sweep reads it
  (`src/services/tracker/PictureStore.ts:112-127`). And `LogFileWriter.ts:1` rewrites the whole file on every write.
  Hence rule 3 of section 3.4 and package 3.F.
- **F41. One union, four meanings.** `LOG_RECORD_SCHEMA` (`LogRecordSchema.ts:121-608`) has 159 kinds, 15 of them
  retired (`:612`). By reading: about a hundred are events with meaning; about thirty only say a field was set
  (`ticket-retitled`, `ticket-priority-changed`, `concurrency-limit-set`, the `pipeline-*-set` kinds); seven carry
  measurements (`gate-ran`, `pipeline-step-ran`, `gate-profiled`, `agent-stopped`, `review-recorded`,
  `usage-limit-hit`, and `flint-brain-ended`, which has no writer); the rest are plumbing. The classes are this
  plan's reading, not forge's: design note 0.E fixes each kind. `hephaestus.log` (about 80 diagnostic kinds,
  `src/adapters/@types/HephaestusLogRecord.ts:68`) is the engine's own and stays local.
- **F42. Measurements have gaps today.** `pipeline-step-ran` names no job and no tree (`LogRecordSchema.ts:461-471`);
  cost is in `agent-stopped` and in no served document; a job's tokens are read back from its event log at its end
  (`EndedJobTokens.ts:110`); the red-handoff file in a job folder is overwritten by the next red.

**Transcripts, crash logs, conversations**

- **F43. An ended job's transcript and a running one's are the same route** (`JobTranscript.ts`, served at
  `jobs/{id}/stream`, `HephaestusServer.ts:428-441`), fed from the Talos event logs in the job folder. Not keeping
  transcripts removes the history replay for an ended job, the job files route (`HephaestusServer.ts:178`), and
  the reads of event logs for tokens (`EndedJobTokens`). `BuildJobSessions` and `JobLiveFactsReader` read the same
  logs while a job runs; that stays, inside the engine. The agent adapter also reads the vendor's own subagent files
  on disk (`AgentTranscripts.ts`, `ClaudeSessionSubagents.ts`); Gaia never sees a vendor's format, only
  `TranscriptEntry` (`src/shared/@types/TranscriptEntry.ts:1-3`, mapped in `src/lib/claude-code/ClaudeStreamMapper.ts`).
  Crash logs: written by `CrashLog.writeOnce` (`CrashLog.ts:151`), served at `crash-log`, shown by Gaia through
  `apps/gaia/src/features/page-server/routes/ForgeCrashLogRoute.ts`, `apps/gaia/page/views/forge/CrashLogRequest.ts`
  and `ForgePresenceModel.ts:38-150`. The crashed presence in the registry (`StartGateAdmission.ts:77-81`) and
  Gaia's alert from it stay.
- **F44. A conversation has no home that outlives a job.** The Assistant's chat history is `assistant-chats.json`
  inside its job folder (`AssistantSession.ts:58`). An intake's earlier messages reach Gaia as the `history` event
  of the job's transcript (`apps/gaia/page/board/api/TranscriptStreamClient.ts:75-84`); what User sent is in
  `job-messaged` records. A document's edit session keeps its messages in `artifact-sessions/<n>.json`
  (`src/domain/tracker-model/@types/ArtifactSession.ts:116-136`). Hence decision D4 and the `conversation` model.

**Pictures, resources, documents**

- **F45. Pictures belong to jobs and messages, not to tickets.** Every place a picture is stored, carried or served
  today, and what decision D16 makes of it:

  | Today | What happens to it |
  | --- | --- |
  | The store `.forge/pictures/<sha256>.<ext>` (`src/services/tracker/PictureStore.ts:36-64`), written by `POST /api/pictures` (`HephaestusServer.ts:312-316,540`, `cli/hephaestus/routes/HephaestusRoutes.ts:104-111,328-331`) | Goes. The engine keeps a picture in the folder of the job it is sent to (passed on to a successor that replaces a lost session) and deletes it when the job ends for good, unless User marked it, which uploads it to Hestia's storage adapter as a resource; the upload arrives as a relayed request (package 4.A) |
  | `GET /api/pictures/{id}` (`HephaestusServer.ts:179,320-326,495-496`), which Gaia shows a sent picture from (`apps/gaia/src/features/page-server/routes/BoardPictureRoutes.ts`, `page/board/views/intake/SentPicture.tsx`) | A relayed read, answered while the engine still holds the picture; otherwise Gaia shows the placeholder of section 3.11 (package 4.F) |
  | `PictureReference` (`@types/Job.ts:164-167`) in `JobIntake.pictures` (`:177-178`), the intake's pictures, sent again to a fresh session after a replaced one (`IntakeSessions.ts`, `firstMessagePicturesOf`) | The intake job's pictures, by the same rule: in the job's folder while it runs, a resource of the draft (and so of the tickets filed from it) only when User marks it |
  | The commands `job-message` and `intake-start` with `pictures` (`src/shared/@types/ControlCommand.ts:195-198`) | Stay, naming pictures the engine holds |
  | The log records `job-launched`, `job-messaged` and `job-reopened` (`LogRecordSchema.ts:505,530,536`), read for delivery (`JobControlDelivery.ts:84,94`) and for a reopening (`JobResumption.ts:87-88,466,491`) | The message model of the conversation holds each picture's file name and media type and, once marked, the reference to its resource (package 4.C); delivery reads the job's folder |
  | The sweep at the engine's start, inside the hold, from the log's references (`cli/hephaestus/HephaestusForeground.ts:862-863`, `PictureStore.ts:112-127`) | Goes; a picture no command named is deleted at the engine's next start |
  | The bytes into the agent's input: the chat line with image blocks (`src/lib/claude-code/ClaudeStreamLines.ts:36-41`), carried to the child in Talos's frames (`src/domain/talos/constants/TalosProtocol.ts:10`) | Unchanged: this is how a picture reaches the agent's context, and the only place it lives on |
  | The transcript's entries name a picture by its hash and User's name for it (`JobTranscript.ts:130-141,223-235`), and the assembled document carries the picture limits (`BoardState.ts:327-328`, `BoardConversationMappingUtil.ts:89-90`) | The transcript goes (package 4.D); the limits become the contract's constants, and whether the agent takes pictures is part of the engine's status |
  | `clear --all` deletes the pictures (`cli/tracking/clear/ClearCommand.ts:29`) | Goes with the verbs (package 2.F) |

  No ticket and no draft has a picture field, and none gets one: a picture becomes a resource only when User marks
  it as one while the engine still holds it, or adds the file through the resource controls (package 5.A).
- **F46. Nothing is called resources today.** A step's `Delivers` and `Context` name files
  (`@types/Pipeline.ts:176,187`; defaults in `constants/PipelineDefaults.ts:76-148`: `ticket.md`, `spec.md`,
  `plan.md`, `illustration-*.html`, `notes-*.md`). A `resources` entry of a step's Context, and the collection
  itself, are new.
- **F47. The artifact record is a sealed, append-only file per ticket.** `tickets/<n>/meta.json`
  (`@types/TicketRecord.ts:13-58`): version entries, sign-offs that repeat a version's hash, waivers, recorded
  commits, withdrawals; sealed by the hash of its text (`TicketRecordTextUtil.ts:26-35`). A version is the SHA-256
  of the bytes. Each ticket uses the storage its pipeline version names (`TrackerPipeline.ts:187-198`,
  `Pipeline.ts:462`, default `'files'` at `PipelineDefaults.ts:73`); readers of the setting are
  `SettingControls.ts:42`, `PipelineFactsAssembly.ts:228` and `TicketArtifactsAssembly.ts:52,226`. With Hestia the
  entries become models (`document-version`, `sign-off`, `waiver`), the seal's job passes to the adapter's hash
  check, and the setting leaves the pipeline definition, whose format rises from 10.
- **F48. Repository documents are read and written through git.** Text by `git show main:path`
  (`InstructionFiles.ts:143,321`), versions by `git rev-list -- path` (`BoardDocumentVersions.ts:37`), an edit by a
  commit from a detached worktree (`ConstitutionCommits.ts:116-152`), recorded as `boardDocumentsCommit`
  (`Pipeline.ts:490`). All of it stays in the engine; Gaia reads it through the relay.

**Holding, commits**

- **F49. There is no start that is held, and pause leaks.** Pause is the stored `hephaestusState: 'paused'`
  (`@types/TrackerProgress.ts:13`); `newWorkIsHeld` (`Playbook.ts:946`) holds launches, hook runs and bring-ups but
  not a resume after a red gate, an answer or a usage limit, an instructed resume, or the Assistant's boot
  (`Playbook.ts:959`). The install hold is the pass's memory (`DrivePass.ts:852`). `start` has no flag for it
  (`cli/hephaestus/StartCommand.ts:21-31`). Hence decision D15.
- **F50. A commit is owed per job, not per handover.** `aCommitSinceTheStart` (V3,
  `src/services/lifecycle/CustomsHistoryChecks.ts:37-44`) measures from the job's start commit, or from the start of the
  unbroken run of failed build jobs it retries (`workStartCommit`,
  `src/services/hephaestus/BuildJobCustoms.ts:49-50,70`). A red gate resumes the same session (`Playbook.ts:596-599`),
  so the fixing builder is judged by the same job's start, and its first handover's commit already passes V3: no code
  asks for a commit made after the red gate. No branch special-cases the fix either; V4 (`worktreeIsClean`, `:59-64`)
  refuses uncommitted changes at every handover, so a fix left uncommitted is refused, but a `built` report after a red
  gate with no new commit and a clean worktree passes. A reviewer that changed nothing gets an empty commit from forge
  (`ReviewOutcome.ts:82-87`).

**Gaia**

- **F51. The page has no store.** `apps/gaia/page/board/shell/BoardApp.tsx:98-140` keeps the whole document in one
  `useState` (`:105`), reads it again on every `board-changed` event, replaces it whole (`BoardStateUpdate.ts`),
  derives with `useMemo`, and passes `board` down as a prop: to the tab views through `TabView` (`:251`), to the
  detail panel (`:259`) and to the question panel (`:321`). The fourteen context providers around them
  (`:249-313`) carry the tracker id, navigation, the clock, filters, the detail route and other surroundings, not
  the document. Moving a view onto the stores therefore replaces one prop at the view's root.
  Events carry no data: `board-changed` or `part-changed` with a name
  (`apps/gaia/page/@types/board/BoardEventDocument.ts:8-19`). 38 shipping files call `createContext`. `zustand` is
  no dependency and appears nowhere.
- **F52. The size of the page.** `page/board/` is 704 files and 91,667 lines: views 441 files and 64,920 lines
  (pipeline 165 and 22,379; documents 43 and 8,551; detail panel 44 and 6,845; artifacts 23 and 5,388; progress 34
  and 3,666; kanban 15 and 3,621; agents 26 and 3,283; intake 27 and 2,629; questions 13 and 2,501; epics 20 and
  1,720; tickets 14 and 1,525; waves 6 and 1,222; assistant 4 and 1,005). The tickets view is the smallest that
  shows the whole column, which is why it is the slice.
- **F53. Each view reads many parts of the one document.** For example kanban reads tickets, facts, progress,
  limits, decisions, the merge queue, concurrency and the pipeline; agents reads jobs, ended jobs, decisions,
  incidents, launch slots, ready tickets and the engine's state. Domain stores serve this; a store per view would
  not.
- **F54. A session's output is rendered one state update per message.** `TranscriptStreamClient.ts:75-84` delivers
  a `history` event and then a `message` per entry; `conversation/TranscriptLog.tsx:36-58` appends with a new array
  each time, at seven call sites; `views/agents/TranscriptPanel.tsx:40-55` does the same; nothing is batched or
  windowed.
- **F55. Gaia has two mapping layers and three sets of types today.** `forge-contracts` → Gaia's model in
  `apps/gaia/src/shared/@types/board/` (21 files, 2,914 lines; mapped in `src/adapters/forge-api/`,
  `BoardDocumentMapUtil.ts` alone 685 lines) → the page contract in `apps/gaia/page/@types/board/` (18 files, 368
  exported `Board*` types; mapped in `src/adapters/page-api/`).
- **F56. The fleet document is assembled too.** `apps/gaia/src/services/ForgeWatch.ts` reads every forge's monitor
  and summary and `src/features/fleet/FleetAssembly.ts` combines them for the fleet views (`page/views/`: attention,
  activity, agents, forge, forges). `routes/BoardStateRoute.ts` also reads other forges' documents to count the
  forges that follow one agent program (`MachineProgramFollowers.ts`). Hence decision D17.
- **F57. The specs are built on the document.** 97 `.dom.tsx` specs under `page/board/`, 68 of which import a
  fixture; 39 fixture files and 5,976 lines in `page/board/testing/` (`BoardStateFixture.ts` is imported by 63
  files); 157 `.spec.ts` files beside them. 23 recording files in `apps/gaia/src/testing/recordings/darwin/`, 27
  specs that replay them, none of them a page spec.
- **F58. Rules of Gaia that the design contradicts** (`.claude/rules/gaia.md`): line 10 ("talks only to forges");
  rule 3 (one supported forge version, `PAGE_CONTRACT_VERSIONS` with "the board's"); rule 5 (`forge start --json`);
  rule 10 ("Gaia's parts take no hooks", "the page's specs have no document at all", the `.dom.tsx` exception for
  `page/board/`, the `board-` class and keyframe prefix, the three places that may reach browser storage); rule 11
  (Flint only from `page/board/`); the Map's lines on `src/shared/@types/board/`, `page/@types/board/` and
  `page/board/`; the Boundaries table (`HephaestusFetch.ts`, "A forge's board, relayed"); the recordings list; the
  first Deviations row. Architecture specs that pin the same: `apps/gaia/architecture/PageImportDirection.spec.ts`
  (`BOARD_FOLDER_PREFIX` at `:18`, the allowed breaks at `:242`, Flint at `:477-491`),
  `StyleContract.spec.ts` (`:30`, `:730-750`, `:775-798`, `:820-827`), `page/testing/BoardStyleChecks.ts`,
  `ReadmePanelBoard.spec.ts`, `ForgeRecordingsListed.spec.ts`.

**The word, for run 2's removal of the concept** (run 1 renames nothing, decision D5)

- **F59. The size of the word,** counted over tracked files, other meanings (artboard 711, keyboard 278, dashboard
  116, onboarding 57, clipboard 10, "Kanban board" 2) taken out: 55,091 uses in 2,334 files.

  | Where | Uses | Note |
  | --- | --- | --- |
  | `apps/forge/src` | 18,000 in 756 files | `Board` 1,288, `boardFixture` 658, `BoardTransaction` 506, `BoardRefusal` 502, `boardFolder` 323; `Board.ts` itself is 2,372 lines and 187 files import it, `BoardTransaction.ts` 97, `BoardStore.ts` 26 |
  | `apps/forge/cli` | 1,862 in 188 files | most of it goes with the verbs |
  | `apps/forge` resources, skills, docs, architecture | 1,388 | about 230 sentences a person or an agent reads |
  | `packages/forge-contracts` | 589 in 26 files | 12 files named `Board*`; every use is a wire name |
  | `apps/gaia/page` | 18,673 in 715 files | 757 paths; 961 `.board-*` classes in 22 stylesheets, 22 keyframes, 2,342 class strings in 269 files |
  | `apps/gaia/src`, `architecture`, `docs` | 7,345 | 1,291 distinct identifiers in Gaia in all |
  | `docs/` at the root | 6,850 | 5,956 of them in the two dated implementation folders |
  | `.claude/rules`, root files | 197 | |

- **F60. Names on the wire and on disk that carry the word:** the endpoints `board` and `pipeline/board-documents`
  with its `{boardDocument}` parameter (`ForgeCompatibilityRegistry.ts:26,53,65-67`); the contract fields
  `boardSettings`, `boardDocumentsCommit`, `boardDocumentChanges`, `resumesBoard`, `boardChoice`, `boardFacts`; the
  enum values `'board-document-on-main'`, `'board-copy'`, `'write-board-document'` and the message sender
  `'board'`; the stored file `board-settings.json` (`src/services/tracker/constants/LocalStoreFiles.ts:8`); the
  stored fields of `Pipeline.ts:490,507,697` and `PipelineSetup.ts:119,281,287,297`; the engine's log kinds
  `board-file-unreadable` and `board-state-unreadable-for-event-stream` (`HephaestusLogRecord.ts:79,121`); the job
  kind `'pipeline-board-document-write'`. No verb, flag, environment variable or control command kind carries it.
  In run 1 the stored ones are replaced, not renamed: the adapter's formats and Hestia's contract are written new and
  carry the word nowhere (`board-settings.json` becomes the `forge-settings` model of decision D2). The engine's
  relayed endpoints, the command contract's fields, the engine's own log kinds and the job kind keep their names
  until run 2.
- **F61. Guards that the concept's removal in run 2 meets:** `architecture/ComponentNames.spec.ts:48,66` (owner-decided
  retired names); `architecture/StoreBoundary.spec.ts:26-147` (file names of the store); the design system's
  `apps/gaia/page/lib/design-system/architecture/PackageIsolation.spec.ts:37-38`, which forbids the host words `board`
  and `boards` and needs its host words changed when the page's folder changes; the frozen tables
  `FrozenHephaestusLogDetails.json` (48 uses), `FrozenPipelineProblems.json` (26), `FrozenClaudeInstall.json` (8). And a
  name that is taken: `apps/forge/launcher.ts` is already the compiled installed command that starts `forge.ts`; "the
  launcher" in this plan is the command set of `forge.ts`, and package 2.F names the two apart in the docs.

**Stored formats**

- **F62. The aggregate opens everything.** One write reads the whole store, opens `Board` over it, runs `mutate`,
  and writes a file plan in a fixed order (`TrackerPipeline.ts:139-184,237-288`): `progress.json` always, then
  pipeline records, changed ticket states, epics, sessions, drafts, gate profiles, removals, `log.jsonl`,
  `pipeline-setup.json` last. `progress.json` holds the rows and also `jobs`, `decisions` and `incidents`
  (`@types/TrackerProgress.ts:15`). The engine's state client keeps the aggregate and replaces the file plan with a
  difference of models.
- **F63. Assistant chats and bring-up gate standings live in job folders, gate profile outputs beside them,** outside
  the store port: a job's files under `.forge/jobs/<J>/` (`HephaestusFiles.ts:33-36`), `assistant-chats.json` among them
  (`AssistantSession.ts:58`); a profile run's output in `.forge/gate-profile-runs/<P>.ndjson`
  (`GateProfiling.ts:36,179,283-285`). What of them must show with no engine moves into a model (the conversation, the
  bring-up standing); the outputs are flows.
- **F64. Format versions today:** `progress.json` 3, ticket state 1, pipeline definition 10, pipeline draft 3, settings
  1, pipeline setup 7, gate profiles 2, ticket record 2, artifact session 1, hold journal 1, drafts 1
  (`src/adapters/drafts/constants/DraftFileVersions.ts:2`); `log.jsonl` and epics carry none. The ticket's stored keys
  are at `src/adapters/ticket-states/constants/TicketStateFormat.ts:4-37`, the row's at `@types/Task.ts:21-64`.

### 4.4 Where the brief is hard to build, and what this plan does

Nothing in the brief is unbuildable. These are the places where two of its sentences pull apart, or where the code
makes one cost more than it reads.

| The brief says | The difficulty | This plan |
| --- | --- | --- |
| Transcripts are not kept; interactive sessions are essential | A conversation's earlier messages come from the transcript today (F44) | A `conversation` model for what User and the agent said to each other; decision D4 |
| No assembled document; every stage shippable | 91,667 lines of page read the document (F52) | The document is answered through the relay, transitional and on a shrinking list, until run 2 ends; decision D1 |
| Gaia writes nothing | A resource User adds, or a chat picture User marks, is bytes that must reach Hestia | The bytes travel through the relay to an engine, which uploads them. A chat picture stops at the engine unless User marks it (decision D16) |
| "All tickets ever" is never pulled | The engine's aggregate opens every ticket (F62) | True for Gaia from the slice on. The engine's mirror holds everything in run 1; narrowing it is named in the backlog as the first need of several engines |
| Explicit state for what is worked out on each read (decision D3) | Three of those values are worked out twice, differently (F38); many are read from the log (F40) | The decider's value is the state; counts become fields; package 3.F |
| Hestia holds no behaviour | Search, statistics and validation look like logic | They are logic about data: shape, references, generic aggregates. No rule about what may change to what |
| The state as of the last engine | Flows and git content have no last value | They show "needs an engine"; decision D3 |
| Pictures fold into resources | A picture in a chat belongs to no ticket (F45) | Not by themselves: a chat picture reaches the agent's context and is deleted when its job ends, unless User marks it as a resource of the ticket, spec or draft the chat is about while the engine holds it; then it is a file of the collection in Hestia; decision D16 |
| Versioning per endpoint | Gaia's rule 3 speaks of one system version per system | Both hold: the repository's model already versions each endpoint's path and adds a system version on top |
| The word goes altogether | 55,091 uses (F59), and the concept is woven through the engine's aggregate and Gaia's document | Not by renaming (decision D5): run 1 keeps today's names and writes no new one with the word; run 2 removes the concept after Gaia's data refactor, when the aggregate and the document it fed can dissolve into the models (section 5.8); dated records keep the word |
| Hestia versions tickets, specs and plans | Their versions and sign-offs live in a sealed file behind the artifact port (F47) | The entries become models; the port, the seal and the setting go; decision D8 |
| One event per transaction (confirmed) | A transaction can touch many tickets through the derivation step | The event carries values, never bytes; a reader that falls behind resynchronises |

---

## 5. Stages and work packages

Run 1 has seven stages, 0 to 6. After each one `bun install --frozen-lockfile` and `bun run verify` pass at the root, a
scratch forge with the fake agent takes a ticket from intake to merged, Gaia shows it, and the stage's own
end-to-end check holds. Packages joined by ∥ in a stage's order line run side by side and touch no file in common.
Every package updates, in its own commit, the rule line and the doc line it makes untrue (conventions, section 14).

**What no package may do:** change Talos's role or its protocol; change what the Playbook decides (where a reader
and the decider differ, the decider wins and the package says so); change what git is asked on the frozen routes
(`cli/hephaestus/FrozenOneTicketRoute.json`, `FrozenRootTrackerGitCalls.json`, `FrozenFolderTrackerGitCalls.json`)
unless the package's row says so and amends the table with its reason; add a second adapter, a bind beyond
`127.0.0.1`, a fetch or a push; name a client in forge's shipped source; put a rule about what may change into
`hestia/`; rename today's code (decision D5); use the word "board" in anything it writes new (section 2.3, "Names
in run 1"); end a change's wait in Gaia by anything but its answer (section 3.11).

**Verification of every package:** its own specs in its workspace folder; `bun run test:architecture` in that
workspace; at the root `bun install --frozen-lockfile`, then `bun run verify` (the root never runs `bun test`). A
package that builds or changes a boundary runs `bun run record <boundary>` in its app and commits the recording
(decision D18). All of Gaia's forge recordings are retaken in 4.F and again at the close, in 6.C.

### 5.1 Stage 0. Base, answers and design notes

No product code. The notes are the contract the later stages build on. Each is written by one agent and attacked by
a second at high effort before stage 1 starts. All live beside this file.

Order: 0.A, then 0.B, then 0.C ∥ 0.D ∥ 0.E ∥ 0.G ∥ 0.H ∥ 0.I, then 0.F (needs 0.D and 0.E).

| Id | What it does | Acceptance |
| --- | --- | --- |
| 0.A | Cut the run's branch; run the baseline; check every path and line of sections 3 and 4 against the branch tip and correct this file where the code moved | `bun run verify` green, its task count recorded in `status.md`; a drift list, even if empty |
| 0.B | Check section 2.1 against the brief's "The owner's answers to the plan's open decisions"; start `owner-answers.md` for answers the owner gives during the run | Every one of D1 to D18 and the three confirmed proposals read the same in both; a difference stops the run and goes to the owner |
| 0.C | `0C-verbs-and-kinds.md`: every verb of `cli/CommandTable.ts` (44 today) with its fate (launcher, agent-bridge request, agent-bridge read, deleted) and every caller in prompts, templates, skills, wording, specs and Gaia; every one of the 133 control command kinds with who sends it after the run (a Gaia control, an agent role, nobody) | A table a builder can delete from; the kinds nobody sends listed for the owner (decision D12) |
| 0.D | `0D-service-contract.md`: every model of section 3.3 with its fields and types; per model its filters, sorts, searched fields and counts; the endpoint list with paths and versions; the transaction's operations and refusals; the event; the role table; the link's frames; the relay, with the sequence number an applied command's answer names; each flow's format; a message's picture names and media types and the reference of a marked one, and the command that marks a picture (decision D16); the two version registries | An "Interfaces introduced" section that stages 1, 3 and 4 cite; the reviewer tried to break it with section 3.13 and with one screen of Gaia per domain ("can this view be drawn from these queries alone?") |
| 0.E | `0E-state-placement.md`: every field of the four assembled documents placed by the kinds of section 3.4, starting from the table in section 4.2; every one of the 159 log kinds classed (activity, dropped for the change history, measurement, a field, deleted); every reader of the log (finding F40) with its new source; the list of explicit-state fields with the function that computes each and the change that can move it | No field and no kind left unplaced; every explicit field names its one function; each flow says what Gaia shows without it |
| 0.F | `0F-data-contract.md`: the adapter's interface; per model its collection, key, indexed and searched fields; file storage as part of the one adapter (bytes by hash, referenced from records, removed when nothing refers to them); the files adapter's layout, format versions, intent record and start lock; what the contract spec claims | A database adapter could be written from the note alone; the reviewer checked that no model's query needs something the contract lacks |
| 0.G | `0G-pass-and-git.md`: every git call, file write and process call inside a `mutate` or inside `writeTracker` (finding F3), classed as a read, an idempotent write, or a side effect that restart must reconcile; which of them stage 3 moves; the engine's write queue and mirror | Covers every line of F3 and what else the reading finds; names what goes to the backlog for several engines |
| 0.H | `0H-processes.md`: the sequences of `start`, `start --held`, `stop`, `init`, `update`, handover and the idle end; every file each program writes; section 3.13 as testable cases | Each case names the spec that will hold it |
| 0.I | `0I-gaia-data-layer.md`: Gaia's models for the tickets and epics domains; the stores' shape (instances by id, query pages, per forge); the connection's steps; `SessionStream`; the mapping layer; the spec strategy (fixtures per domain, a store helper, what a `.dom.tsx` spec mounts); the rules of `.claude/rules/gaia.md` to rewrite and the architecture tests to add; the change wait of section 3.11 (`page/data/commands/`, every kind of change Gaia sends with the explanation its modal shows, the hold until the stores reach the answer's sequence number); the placeholder of a chat picture that is no longer held; the run 2 order of domains and views | The slice's builders need nothing else; the reviewer drew the tickets view from it, and found no change kind without its explanation |

### 5.2 Stage 1. The thin slice: tickets, end to end, beside today's path

One domain travels the whole column while everything else stays as it is: Hephaestus writes ticket and epic models
into a running Hestia; Hestia stores them, keeps their change history, answers queries with search, sort and paging,
and emits events; Gaia's server passes them on, mapped; a zustand store holds them; the Tickets view reads the store;
with the engine stopped the view still shows them, marked. Today's store is still the truth: the engine projects
from it. This retires the largest risk first, that the typed contract, the explicit state and the event-fed store
do not add up to a view, and it retires the process risks with it.

Order: 1.A ∥ 1.B ∥ 1.F, then 1.C, then 1.D ∥ 1.E ∥ 1.G, then 1.H, then 1.I.

| Id | Changes | Acceptance | Specs and architecture tests |
| --- | --- | --- | --- |
| 1.A Hestia's program | New `hestia.ts`, `hestia/` (server, start lock, tokens per role, the endpoint file, `/api/versions`, the identity, today's request guards); `packages/forge-contracts`: `HestiaSystemVersions`, `HestiaCompatibilityRegistry`; the name guard of `packages/system-versions/architecture/PackageIsolation.spec.ts` (finding F33); the import diagram in `.claude/rules/forge.md`; the rule of the run on names (section 2.3) in `.claude/rules/forge.md` | A Hestia started on a scratch folder answers its versions and identity, refuses a wrong Host and a missing token, refuses a second Hestia on the same folder, and takes the folder from a dead holder | New `HestiaClosure.spec.ts`: `hestia/` reaches no control service, no Playbook, no git, no agent launch and no tracker model; `ImportDirection.spec.ts`; new `NoBoardInNewCode.spec.ts` with a planted case, over the folders of section 2.3 (later packages add theirs); a `hestia` process boundary in `src/testing/BoundarySpecs.ts` with its recording |
| 1.B The adapter, first cut | `hestia/storage/`: the adapter's interface as 0.F fixed it and the files adapter for records, one stream, the atomic commit with the sequence number, the intent record, queries by declared fields | A commit of several records is all or nothing; a stale version is refused naming the instances; a crash between intent and apply is replayed at the next start; a query pages in a stable order | New `StorageAdapter.contract.spec.ts` through the port-contract helper, with a subject list a database adapter can join |
| 1.C The tickets and epics service | `hestia/models/tickets/`, `epics/`: read, query (filters, sorts, search, page), counts, the transaction endpoint, the change history, the event stream; the models and endpoints in `forge-contracts` | Every query of section 3.3 for `ticket` answers a page and a cursor; a search finds a ticket by a word of its title; an update of two tickets is one event; `tickets/12/history` names who changed which field | Service specs on a scratch folder; the role table's first rows; `packages/forge-contracts/architecture/PackageIsolation.spec.ts` |
| 1.D The engine's link and the projection | A new module under `src/services/hephaestus/`: dial, `hello`, the session, reconnect with a growing pause, reading the endpoint file again. After each pass the engine sends, as one transaction, the ticket and epic models that differ from what it last sent, explicit state included, computed by today's reader functions | With Hestia up, Hestia lists the engine; a ticket changed by a command or by a verb in another process is in Hestia after the next pass; with Hestia gone the engine keeps passing and catches up when it is back | Link specs on an injected clock and an in-memory socket, no fixed sleep; a spec that the projection of a recorded scenario equals what the readers answer |
| 1.E The launcher's order | `cli/hephaestus/StartCommand.ts`, `HephaestusStop.ts`, `cli/HephaestusRemote.ts`: `start` starts Hestia first; `start --without-engine`; `stop` leaves Hestia; `stop --all`; the registry gains the `hestia` key beside what it has | The `--json` answers keep their shape but for added keys; `answerVersion` rises if a key changes meaning | `StartCommand.*.spec.ts`; the launcher's process recordings |
| 1.F Gaia's data layer, founded | `zustand` added to `apps/gaia/package.json` and the lockfile; `page/data/` with `models/` for tickets and epics, `stores/TicketsStore.ts`, `EpicsStore.ts`, `EnginesStore.ts`, `connection/`, the store helper for specs; `commands/` with the change wait of section 3.11: `CommandWait.ts` and `CommandWaitPanel.tsx` moved there from `page/board/shared/commands/`, the delay as `CHANGE_WAIT_EXPLANATION_DELAY_MILLISECONDS` (2,000), an explanation required of every change sent through it, the wait held until the stores reach the answer's sequence number; rule 10 and the Map of `.claude/rules/gaia.md` | A store filled by the helper answers a selector; an event applied to two stores is one render; on the injected clock a change shows its loading state at once, no modal at 1,999 ms and its explanation modal at 2,000 ms, and the wait ends only once its answer arrived and the store reached the answer's sequence number; every existing command control waits two seconds before its panel | New `DataLayerBoundaries.spec.ts`: `zustand` is imported only under `page/data/stores/`; only `page/data/connection/` writes a store; a store imports no view; no file under `page/data/` is named after a view; `apps/gaia/architecture/NoBoardInNewCode.spec.ts` over `page/data/`, `src/lib/hestia-client/` and `src/adapters/hestia/`; the existing `CommandButton.dom.tsx` and `ControlCommandSender.dom.tsx` on the new delay |
| 1.G Gaia's server, the Hestia side | New `apps/gaia/src/lib/hestia-client/` (the one HTTP boundary to a Hestia); `src/adapters/hestia/` (the mapping layer); pass-through routes for ticket and epic queries and for the forge's events; the registry's `hestia` key; `start --without-engine` when a forge is shown | With the engine stopped Gaia's server answers a ticket query and the engines list; no token reaches the page | Replaying specs on a new recording `hestia-tickets`; new `ContractAtTheBoundary.spec.ts`: Hestia's contract models are imported only by `src/lib/hestia-client/` and `src/adapters/hestia/` |
| 1.H The Tickets view on the store | `page/board/views/tickets/` reads `TicketsStore` and `EpicsStore`; its search, filters and sort become query parameters; its fixtures become ticket models; "as of the last engine" and the offer to start | With the engine stopped the Tickets tab lists, searches and pages; a ticket delivered while the tab is open moves without a reload; the offer to start an engine shows its loading state at once and its explanation modal past two seconds, and ends when the engines store lists the engine; the other tabs behave as before | The view's `.dom.tsx` specs on the store helper; `StyleContract.spec.ts` |
| 1.I The slice, end to end | One integration spec on a scratch forge with the fake agent: start, file a ticket, watch it reach the store's query, kill the engine (Hestia still answers), start it again, kill Hestia (the engine waits and catches up) | The cases of 0.H that the slice can show | A `*.integration.spec.ts`, listed in `BOUNDARY_SPECS` |

Must not change: where the forge's state is stored; any answer the other views read; the verbs.

### 5.3 Stage 2. Split the program

After this stage the engine's process is the only writer, `forge` is a launcher, and agents use `agent-bridge`.
Packages 2.A to 2.D may run beside stage 1; 2.E waits for 1.E.

Order: 2.A ∥ 2.B ∥ 2.D, then 2.C ∥ 2.E, then 2.F, then 2.G.

| Id | Changes | Acceptance | Specs and architecture tests |
| --- | --- | --- | --- |
| 2.A Specs off the verbs | A spec helper that applies a command through the control service on a scratch forge; the 63 spec files that build their state with `runCommandLine` move to it, folder by folder (sub-packages per `cli/` set may run side by side); `cli/testing/InitializedScratchRepository.ts` | No spec outside a verb's own spec file runs a verb that 0.C marks deleted; the suite's cases and claims are unchanged | `ImportDirection.spec.ts` (`TESTING_FOLDER_IMPORTERS`) |
| 2.B agent-bridge | New `agent-bridge.ts`, `agent-bridge/`: the requests of each role (the Bouncer's lists in `src/services/control/Bouncer.ts:54-202` stay the judge), reads answered by the engine through the Hatch, the wait for a reply, the network guard moved from `hook bash-domains`. The Hatch format rises with a read request and an offer file the engine writes per job. `AgentChildLaunch.ts`, `WorkerProfiles.ts`, `JobSandbox.ts`, `GuardCommand.ts`: the launch puts the tool in the session's reach; `FilledTemplate.ts`; `HatchInbox.ts`; the fake agent's steps | A session under a job files a ticket, asks a question, hands a file over and reads a ticket through `agent-bridge`; a request outside its role's offer is refused by the tool and, if forged, by the Bouncer; outside a job the tool refuses; a read never ends as `queued` (finding F18) | New `AgentBridgeClosure.spec.ts`: it reaches the Hatch adapter and nothing of the state, the control service or the tracker model; `HatchInbox` specs; the fake agent's recording |
| 2.C The procedures move into the program | The text of `skills/forge-po/` and `skills/forge-pipeline/` becomes program prompts under `resources/prompts/`, without the plain-session parts; `IntakeSessions.ts:41` and `PipelineAgentSessions.ts:324` stop sending a skill line; `init` and `update` stop installing the skills, the session-start hook, `.forge/session-instructions.md` and `.forge/reference.md` (the templates `SessionInstructions.md` and `Reference.md` and `cli/InstalledFiles.ts` with them), and `update` removes what an earlier install left (decision D13); `ProductNames.ts`; `INSTALL_VERSION` rises, with its recording; `.claude/rules/skills.md` rewritten | Intake and the pipeline setup agent run the same procedure as before, started in Gaia; a tracked repository holds no forge skill and no forge hook after `update` | `InstalledSurface.spec.ts` with `FrozenInstalledSurface.json`; `InstalledFiles.spec.ts`; `ProseWrap.spec.ts`; the wording specs of both agents |
| 2.D Gaia's scratch forge off the verbs | `apps/gaia/src/testing/ScratchForge.ts`, `SupportedForgeRecording.ts` and the recording specs build their state through the command endpoint; `ForgeProgram.ts` drops `machine limit`; `ForgeControl.ts` sends the limit to an engine only (decision D11) | The recordings the change touches are retaken and their replaying specs pass; the machine limit control is off, with the reason, when no engine runs, and shows the change wait of section 3.11 when one does | `RealProgramRuns.spec.ts`; `ForgeRecordingsListed.spec.ts` and the list in `.claude/rules/gaia.md` |
| 2.E The engine's own program | New `hephaestus.ts` and `hephaestus/`: `cli/hephaestus/` moves there with its specs; the foreground, preflight and successor modes become the engine program's own arguments; the launcher spawns it. `cli/` and `hephaestus/` are two top layers that never import each other | Start, restart with handover, preflight and stop behave as before; the frozen tables are byte-identical | `ImportDirection.spec.ts`; `TalosClosure.spec.ts` importer lists; `RealSystemSpecs.spec.ts` lists |
| 2.F Delete the verbs | `cli/CommandTable.ts` to the launcher's commands; delete every other command set under `cli/`, `cli/constants/JobVerbs.ts`, `HatchUnderJob.ts`, `ApplyCommandOfVerb.ts`, `BoardStoreOf.ts`, `RegisterWrittenTracker.ts` as a verb's step, the `nudge` route; delete the by-hand kinds from `ControlCommand` and the contracts (decision D12); reword every sentence that names a deleted verb (finding F22); `docs/cli.md` becomes the launcher's and agent-bridge's reference, and says which file is "the launcher" (finding F61) | `forge help` shows the launcher only; no shipped sentence tells User to run a deleted verb; a gate that runs `forge ticket …` gets "unknown command" | `CommandTable.spec.ts`, `HelpText*.spec.ts`, `ReferenceCopies.spec.ts`, `ControlContract.spec.ts` (every kind has a sender, per 0.C), `RetiredVerbs.spec.ts`; new `LauncherHoldsNoState.spec.ts` |
| 2.G Close of the stage | The projection of 1.D no longer needs to see another process's writes; the stage's end-to-end check | Root verify; a scratch forge runs a ticket to merged with agents on `agent-bridge` | The slice's integration spec |

Must not change: the store, its lock, any document Gaia reads.

### 5.4 Stage 3. Hestia holds the data

The engine stops being the owner of files and becomes a state machine over Hestia's models. User sees nothing new;
that is the test. The engine's client is built against the in-process binding first, under the domain's existing
specs and the frozen routes, and switched to HTTP in 3.H.

Order: 3.A, then 3.B ∥ 3.C ∥ 3.D, then 3.E, then 3.F ∥ 3.G, then 3.H, then 3.I.

| Id | Changes | Acceptance | Specs and architecture tests |
| --- | --- | --- | --- |
| 3.A The contract, complete | `packages/forge-contracts`: every model, endpoint, operation, refusal, event and role of `0D-service-contract.md`; the activity vocabulary and the measurement kinds of 0.E; the registry | The contract compiles alone and names no client and no storage; no name of it carries the word "board" | `PackageIsolation.spec.ts`; its Hestia files listed in `NoBoardInNewCode.spec.ts`; a spec that every endpoint of the registry has a model and every model its five shapes |
| 3.B The adapter, complete | `hestia/storage/`: every stream as segment files, files by hash with a hash check on read, removal of files nothing refers to, text search, counts, format versions on every record | Everything `0F-data-contract.md` claims; an append never rewrites a segment; bytes that do not match their hash are answered as damaged | `StorageAdapter.contract.spec.ts` complete; the crash spec moved from `cli/HoldJournalCrash.integration.spec.ts` |
| 3.C The models' services | `hestia/models/<domain>/` for every domain of section 3.3 beyond the slice (sub-packages per domain run side by side): validation of shape and references, queries, counts | Each model's queries of 0.D answer; a write by the portal role is refused for every model | Service specs per domain; the role table spec, exact both ways |
| 3.D History, activity, measurements, statistics | `hestia/history/`, `hestia/activity/`, `hestia/measurements/`, `hestia/statistics/` with one definition file per statistic of section 3.6 | The change history of a transaction names each changed field; a statistic added as one file answers over measurements written before it existed | Specs per part; a spec that `hestia/statistics/` holds one file per statistic the contract names |
| 3.E The engine's state client | `src/services/store/` rewritten as the state client: the mirror, synchronous reads from it, one in-process write queue, the aggregate opened over the mirror, the difference turned into operations with the versions read, the transaction id, the mirror moved on the answer; the file plan of `TrackerPipeline.ts:139-184` mapped to models; the in-process binding | Every clause of the store's contract spec that is about the state holds over the new client; the two lock-coupled clauses (finding F4) are restated as "two writers in one engine never interleave" | The store contract spec re-parameterised; `src/testing/DrivePassHarness.ts` and the scenario helpers |
| 3.F Explicit state and the end of deciding from the log | The derivation step with one function per explicit field of 0.E; the three deciders become the one source (finding F38); the log union split into activity entries, measurements and fields; every reader of finding F40 moved to a model field; a job's tokens and cost measured at its end | A recorded scenario's explicit state equals what the old readers answered, except the three fields of F38, where it equals the decider; no file under `hephaestus/` or `src/services/` reads the activity record to decide | New `ActivityIsNotState.spec.ts`: only the listed readers (lists for Gaia, none that decide) import the activity reader; the Playbook's specs on models |
| 3.G Documents, sign-offs and files | Ticket artifacts become `document` versions with numbers; `sign-off`, `waiver` and the recorded commits become models; the sealed `meta.json` and the artifact storage port go; the pipeline's storage setting leaves the definition, whose format rises to 11 (decision D8); the picture store `.forge/pictures/` and its sweep go: a chat picture lives in the engine's folder of the job it is sent to, passes to a successor that replaces a lost session, and is deleted when the job ends for good unless User marked it (decision D16, every row of finding F45) | Everything the artifact storage's contract spec claims about versions and sign-offs holds on the models; a signed-off version stays readable after a newer one; a picture sent with an intake is in the job's folder while the job runs and gone once it ended; Hestia holds no unmarked picture | `ArtifactStorageBoundary.spec.ts` replaced by "only Hestia's adapter names a stored file"; the pipeline ingestion specs; `FrozenPipelineProblems.json` retaken |
| 3.H Switch and delete | The engine's composition root uses the state client over HTTP; the projection of 1.D is deleted; delete `LocalFilesBoardStore.ts`, the store's use of `TrackerLock.ts` and `.forge/.lock`, the store-side hold journal, the second write round (finding F11), the `tracker-lock-held` refusal and `cli/StaleLockWording.ts`; the kept-commit refs are written after the commit; `DataFolderWatch.ts` watches the Hatch and the job folders only and the pass wakes on events; `init` creates the state through the engine's one-shot mode; a forge in the old layout is refused with the sentence of section 3.12, and `init` on it moves the old stored files into `.forge/before-hestia/` (decision D7). The engine still answers the assembled document, from its mirror, through one module, `TransitionalDocumentInputs` | A scratch forge runs a ticket to merged; the engine holds no open file under `.forge/hestia/`; a forge in the old layout is refused by `start`, `update` and Gaia with the sentence of section 3.12, and `init` sets it up new with nothing deleted; `GenerationLock` still guards the landing, the tracker list and the registry (finding F8) | `StoreBoundary.spec.ts` retargeted: only `hestia/storage/` names a record's path; new `EngineReadsNoStoredFile.spec.ts`; `OlderTrackerRefusal.spec.ts` with the layout refusal beside today's advice; new `TransitionalDocument.spec.ts` with its allowlist |
| 3.I The pass without a hold | What 0.G marks for this stage: a `stale` refusal ends the write unrepaired and the engine reloads; each git side effect that restart must reconcile has a case; a lost answer is repeated with the same transaction id | The frozen routes are unchanged; the crash matrix passes | `CrashMatrix.integration.spec.ts`; the frozen route specs |

Must not change: any answer the transitional views read; the launcher's answers.

### 5.5 Stage 4. The relay, flows and conversations; Hephaestus serves no port

Order: 4.A ∥ 4.C, then 4.B, then 4.D, then 4.E, then 4.F, then 4.G, then 4.H.

| Id | Changes | Acceptance | Specs and architecture tests |
| --- | --- | --- | --- |
| 4.A The relay | `hestia/relay/`; in the engine, `HephaestusServer.ts` split into a transport-free router and the `Bun.serve` shell, so the same router answers a relayed request; uploads from a reader travel as relayed requests (a resource User adds is uploaded by the engine; a chat picture stays with the engine until User marks it, decision D16); an applied command's answer names the sequence number of its transaction | Through Hestia a command is applied and answered with the engine's own refusal sentence, or with the sequence number of its transaction; a chat picture sent through the relay is held by the engine and reaches Hestia only when marked; with no engine the answer is `no-engine` at once; a request the engine does not answer in time is `engine-did-not-answer` | Relay specs with a fake engine; the router's specs unchanged in behaviour |
| 4.B Flows | `hestia/flows/` and the flow formats of the contract; the engine publishes a session's output in Hestia's format (the agent adapter maps into it), a job's live facts, its own status, git observations on request, a profile's output; batching per reader | A session's output arrives in order and resumes from `Last-Event-ID`; a flow ends with a stated reason when the engine goes; nothing of a vendor's format crosses the link | Flow specs with a link that fails where a real one fails; new `VendorFormatStaysInTheEngine.spec.ts` |
| 4.C Conversations | The `conversation` and `message` models in use: the Assistant, intake, a document's edit session and the pipeline setup agent store what User and the agent say (decision D4); delivery is a field of the message; a message records the file name and media type of each picture sent with it and, once marked, the reference to its resource, never the bytes of an unmarked one (decision D16); `assistant-chats.json` and the artifact-session messages move | A conversation reads the same after the engine restarts and after its job ended; a message is delivered once; a message that carried an unmarked picture reads back after its job ended with the picture's name and no picture; one that carried a marked picture reads back with the resource's reference | Session specs; the fake agent's recording |
| 4.D Transcripts and crash logs go | No history replay for an ended job; the job files route, `job show` and `job attach` leftovers, the `crash-log` endpoint and `start-classified`'s crash-log number deleted; the crash log stays a local file | An ended job has an activity list and a measurement, and no transcript; a crashed engine is still shown as lost, from the registry | The route specs; `FrozenCrashLogProblems.json` if it changes |
| 4.E Gaia's server on Hestia | `apps/gaia/src/lib/forge-client/` talks to Hestia only (`hestia-client` becomes the one boundary; `HephaestusFetch.ts` goes); `ForgeWatch.ts` follows Hestia's versions, identity, engines and events, and fills the fleet document from Hestia's queries (decision D17); `ForgeAccess.ts` lets a read through with no engine and a relayed call only with one; `BoardStreams.ts` on flows; the removed routes (crash logs, pictures, storages); `ForgeControl.ts`: Start, Stop, `start --without-engine`; `SUPPORTED_FORGE_VERSION` and a supported Hestia version; rules 3 and 5 and the Boundaries table of `.claude/rules/gaia.md` | With the engine stopped Gaia's server answers the slice's queries and refuses a relayed call with the reason; with Hestia gone it says so; every change it passes on (a relayed command, Start, Stop, Update) answers the page in a shape the change wait of section 3.11 ends on: the engine's answer with its sequence number, a refusal, or the launcher's answer | The replaying specs on new answer sets; `RealProgramRuns.spec.ts`; `WorkspaceDependencies.spec.ts` |
| 4.F Gaia's page and the recordings | The no-engine state of a transitional view: one banner, "needs an engine", the offer to start; the job panel without a transcript for an ended job; the crash-log panel removed; chat pictures sent through the relay to the engine, shown while the engine holds them, as "needs an engine" while their job runs with no engine connected, and as the placeholder of section 3.11 after; every change control this stage builds or moves (the offer to start, Start, Stop, the transitional views' relayed commands) names its explanation for the change wait. `ScratchForge.ts` starts Hestia and the engine; every forge recording retaken and renamed for Hestia, the no-engine and engine-lost situations added, the list in `.claude/rules/gaia.md` rewritten | A forge whose engine is stopped opens: Tickets and Epics read, the other tabs say what they need; Start brings them back without a reload; Start and a relayed command show their loading state at once and their explanation modal past two seconds; an ended intake shows its unmarked pictures as placeholders with their names; `check` passes with no stale stamp | `test:dom` specs; `ForgeRecordingsListed.spec.ts`; `CheckRecordingStamps.ts` |
| 4.G Hephaestus serves no port | Delete the `Bun.serve` shell, the engine's token, `HephaestusPort.ts` for the engine, the registry's `hephaestus` key, the HTTP of `HephaestusRemote.ts`; `stop` asks through the relay; the lock record loses URL, port and token | No process but Hestia listens for a forge; `lsof` on a scratch forge shows one port | `TestFileConventions.spec.ts`: the `--port 0` rule restated for Hestia |
| 4.H The failure matrix | Section 3.13 and 0.H as one integration matrix on a scratch forge with the fake agent | Every row holds; no ticket is lost and no request is applied twice | A `*.integration.spec.ts` in `BOUNDARY_SPECS` |

Must not change: the design of any view beyond the states this stage names.

### 5.6 Stage 5. What the data model carries from the start

The four packages touch different files and run side by side after stage 4.

Order: 5.A ∥ 5.B ∥ 5.C ∥ 5.D.

| Id | Changes | Acceptance | Specs and architecture tests |
| --- | --- | --- | --- |
| 5.A Resources | The resource collection of a ticket, a spec and a draft in use: commands to add, replace, remove and describe a resource (User through Gaia's relay and the resource controls; the document agent through `agent-bridge`, as part 6 of `forge-integration.md` has it); marking a chat picture as a resource of the ticket, spec or draft the chat is about, while the engine holds it (decision D16, section 3.11): the engine uploads it and adds the resource and the message's reference in one transaction; a ticket filed from a draft starts its collection from the draft's; a `resources` entry of a step's Context, on by default for the plan agent, the builder, the reviewers and a verifying hook; the text of `resources.json` in the prompt and the files readable in the job's read copy; a changed collection is a new version and cancels the sign-off of its document | A builder job of a ticket with one resource has the text of `resources.json` in its prompt and not the file, and can read the file; replacing the resource cancels the ticket's sign-off; adding a resource or marking a picture in Gaia shows the change wait of section 3.11; a picture sent in the ticket's edit session is not in its collection until User marks it, and once marked it is, with a new version and the sign-off cancelled; the mark is not offered after the job ended or in the Assistant's chat; the marked picture shows in the kept conversation with no engine | The prompt specs; the pipeline definition's ingestion; the fake agent's recording |
| 5.B A commit per handover | Customs: V3 measures from the commit recorded at the ticket's last handover instead of from the job's start (finding F50), so a commit is owed at the first `built` report and again after each return for a red gate; the ticket's model records each handover's commit; the frozen routes are amended with the reason | A builder resumed after a red gate that reports `built` with no new commit is sent back to commit, as V3 does today for a first handover (today it passes on its first commit); the ticket lists one commit per handover | `CustomsHistoryChecks` specs; the frozen route tables, retaken as their headers say |
| 5.C A start that is held | `forge start --held`; `launches: held` on the forge's record, written before the first pass; the Playbook holds every launch under it (decision D15); Resume lifts it | A scratch forge started held with an interrupted job and a ready ticket launches nothing; one relayed command is applied; Resume starts the work | Playbook specs; `StartCommand.*.spec.ts`; the launcher's recordings |
| 5.D Measurements, complete | The measurement of a gate run, a step run and a job names what section 3.6 lists; every statistic the product shows today is answered by Hestia; the readers that computed them from the log are deleted | The Gates panel's figures through the transitional document equal the statistics' answers on a recorded scenario | Statistic specs |

### 5.7 Stage 6. Close of run 1

Order: 6.A ∥ 6.B, then 6.C, then 6.D, then 6.E.

| Id | Changes | Acceptance |
| --- | --- | --- |
| 6.A The sandbox | Confinement denies a session and a gate the token files, `.forge/hestia/` and, where the platform allows it, the network path to Hestia's port; `docs/development/platform-status.md` says what never ran on Linux and Windows | A fake session's read of a token and its call to Hestia's port are refused on macOS; the profile recordings are retaken |
| 6.B Versions | Forge's system version to 8.0 by the rules of `packages/forge-contracts/README.md`; `HESTIA_SYSTEM_VERSIONS` 1.0; both registries; the registry file's format; `INSTALL_VERSION` with its recording; the `--json` answers' `answerVersion`; Gaia's `SUPPORTED_FORGE_VERSION`, its supported Hestia version and `CONTRACT_VERSIONS` | `CheckSupportedForgeVersion` quiet; Gaia refuses an older forge with today's sentence |
| 6.C Recordings and the whole run | Every forge recording of Gaia retaken from this run's forge; root verify; `verify:integration`; a scratch forge through its whole life with each row of section 3.13 provoked once; the leak check | All green; no recording stamped `authored` but the path chooser's; nothing left under the scratch root or the home |
| 6.D Docs, rules, backlog | `apps/forge/docs/`: `concepts/overview.md`, `glossary.md` (Hestia, engine, launcher, agent-bridge, model, explicit state, flow, activity record, change history, measurement, resource), `cli.md`, `operations/`, `reference/` (Hestia's reference replaces `hephaestus-api.md`); `apps/gaia/docs/` (architecture, contracts, forge requirements); the root `CLAUDE.md` table; `.claude/rules/forge.md`, `gaia.md`, `skills.md`; the backlogs gain what waits and why: run 2, the remote milestones, the mirror narrowed to open work, intent-git-outcome for every git-writing step, the rest of the compounding measurements, the connector | `ProseWrap.spec.ts`, `ResearchCodeNames.spec.ts`, `DocumentFigures.spec.ts`, `DocumentSpecCitations.spec.ts`; no document written for people uses "board" for the target design (decision D5); both `NoBoardInNewCode.spec.ts` hold |
| 6.E The remote-readiness review | One reviewer at high effort checks every row of section 3.14 against the code and writes `remote-readiness.md` beside this file and, where it is work, into the backlog | Each row is "holds", with the spec that holds it, or a named gap the owner sees |

### 5.8 Run 2 in outline: Gaia data driven, then the concept removed

Planned in full by its own plan of attack, written after run 1 from `0I-gaia-data-layer.md` and what run 1 learned.
Its order is the owner's (decision D5): the data refactor first, with today's names kept; the concept of a board
removed last, when nothing reads a document any more. No stage renames the concept to another word.

| Stage | What it does |
| --- | --- |
| G1 | The data layer for every domain: models, stores, the connection's queries, the mapping layer, fixtures per domain; `SessionStream` and the conversation views on it |
| G2 | The views, side by side, one package per view in the order 0.I fixed: kanban, waves, progress, epics and tracks, questions, agents, the Assistant, intake, the pipeline, documents, resources (the artifacts view), the detail panel, the landing queue. Each leaves `TransitionalDocument.spec.ts`'s allowlist, and each brings every change control it holds onto the change wait of section 3.11: a loading state until the engine's answer arrives and the stores hold it, and the explanation modal past `CHANGE_WAIT_EXPLANATION_DELAY_MILLISECONDS`. A view's acceptance names its change kinds and their explanations |
| G3 | The fleet views on the same stores; `ForgeWatch`'s assembly and the fleet document deleted; their controls on the change wait as in G2 |
| G4 | The no-engine state everywhere; "start an engine for this action", with its wait across both steps (the launcher's `start --held`, then the command); resources shown at their `####` heading in a spec or a ticket, with User's swap in and out of the preview |
| G5 | The sentences: notices, attention, the activity record and stop holds worded in Gaia from values |
| G6 | Deletion: the transitional document, `TransitionalDocumentInputs`, the assembly (`BoardStateReader`, `BoardDocumentAssembly`, `BoardState.ts`, `services/render/BoardFacts.ts`, `adapters/board-document/`, `adapters/@types/BoardStateParts.ts`, the monitor and summary assembly), the contract's document types (the twelve `Board*Document` files, `ForgeBoardDocument`, `BoardVocabulary`, `BoardStreamHandshake`), Gaia's `src/shared/@types/board/` and `page/@types/board/` and the `src/adapters/forge-api/` and `src/adapters/page-api/` mappers of the document; the activity vocabulary loses the kinds only the document needed; forge 9.0 |
| G7 | **The concept of a board removed**, in forge and in Gaia (below). Not a codemod: each part dissolves into the data models or into what it really is, by its own package, under the existing specs |
| G8 | Every recording retaken; rules, docs, the glossary, the deviations table; a guard that the word names nothing in `apps/` and `packages/` but other meanings and dated records; the definition of done of the brief's Gaia section |

**What "remove the concept" means in the code (G7), as far as the code says today.** The concept is the idea that
a forge's state is one object, the board, that code opens, changes and passes around whole. After G6 nothing outside
the engine reads such an object, so it can dissolve. A part is removed, not renamed, when no type or module of the
whole state takes its place; what remains is named after the model or the job it has.

| Today | What replaces it |
| --- | --- |
| `Board` (`src/domain/tracker-model/Board.ts`, 2,372 lines, about 350 methods, imported by 187 files): the aggregate, a facade whose methods hand each rule to a module beside it (`Jobs.ts`, `JobControls.ts`, the Playbook's inputs and the rest) | No aggregate. A command handler, the Playbook and the derivation step call the rule module of their domain directly, over the models the change touches (tickets, tasks, jobs, decisions and incidents, epics, drafts, the pipeline models, documents). The queries that existed for the document (`epicRollups`, `openDraftSummaries`, `ticketOffersOf`, `approvalWaitOf` and the others section 4.2 names) are by then explicit-state functions (package 3.F) or Gaia's arranging, and are deleted from the facade with it |
| `BoardRecords` (`src/domain/tracker-model/BoardRecords.ts`: the rows and tickets one board changes in place), `services/tracker/@types/BoardRecords.ts`, `BoardOfContents.ts`, `@types/BoardChanges.ts` | The state client's change set: the model instances one write read, with their versions, and the instances it changed, which become the operations of its transaction (section 3.5). Already what the mirror holds after package 3.E; the board-shaped wrapper goes |
| `BoardTransaction` (`src/services/tracker/BoardTransaction.ts`, 97 importers: "the Board inside one exclusive hold") | The write handle of the engine's write queue: the change set, who acted, the time, and the side effects a writer records. It carries no aggregate, so there is nothing to call a board |
| `BoardRefusal` (`src/domain/tracker-model/BoardRefusal.ts`, 502 uses: why the Board refused a change, a reason code and facts) | The refusal of the rule module that refused, a reason code and facts as today, collected in the command contract's refusal union that a relayed answer already carries |
| `BoardStore` and `StoreReadFace` (`src/services/store/BoardStore.ts`), `LocalFilesBoardStore.ts` (gone in package 3.H) | The state client of package 3.E, read per model from the mirror; no read answers "the board" |
| `BoardSettings`, `BoardSettingsUtil.ts`, the board-settings readers (`board-settings.json` itself is gone in run 1) | The contract's `forge-settings` model (decision D2), read and written as any model |
| The "board documents": `shared/constants/BoardDocuments.ts`, `BoardDocumentVersions.ts`, `BoardDocumentsReading.ts`, `BoardDocumentsOnTheMainLine.ts`, `BoardDocumentChangesUtil.ts`, the endpoint `pipeline/board-documents`, the fields `boardDocumentsCommit` and `boardDocumentChanges` | No collective. The constitution and the agent briefs are named as what they are, files of the repository read through git; a pipeline version records the commit they were applied with |
| `BoardCommand` (contract) and `adapters/board-commands/` | The engine's command contract: the body of a relayed request, per command kind, which it already is |
| Names that use the word only as an owner: `BoardChildren.ts` (the engine's port to its children in Talos), `BoardLifetimeControls.ts`, `BoardRegistration.ts`, `boardFolder`, `boardFixture` | They follow from the above: with no board to own them they name the engine, the forge's folder or the model they serve. This is the one place where G7 changes a name without changing a structure, and it comes last, after the structures are gone |
| Gaia: `page/board/shell/BoardApp.tsx` holding the document in `useState` and passing `board` to every view (finding F51), `BoardStateUpdate.ts`, `BoardServices`, `BoardRouter` | Each view reads its domain stores (G2), so the shell holds no state of the forge: it is the frame and tab routing of one forge's views, fed by the connection of `page/data/` |
| Gaia: the folder `page/board/`, the `board-` class and keyframe prefix (961 classes, 22 keyframes), `BoardStyleChecks.ts`, `PageImportDirection.spec.ts`'s `BOARD_FOLDER_PREFIX`, the design system's host words, rule 10 and 11 and the Map of `.claude/rules/gaia.md` | The views are placed by domain beside the fleet views, and their styles take the prefix of the place they move to; the rules and architecture tests follow the new places. Run 2's plan fixes the places from what G2 leaves |

### 5.9 Later runs in outline

In the order of the design page's milestones, each its own plan: name the engine and publish its capacity; the
continuation record; Hestia remote (a database adapter that passes `StorageAdapter.contract.spec.ts`, TLS, engine
identity by workload identity and enrolment, a person's sign-in, the committed address, the connector role in use);
branches travel (fetch, push, a merge done when origin has it); several engines (claims per stage as leases, the
mirror narrowed, intent-git-outcome, the landing order shared).

### 5.10 What run 1 deletes, in one list

The verbs of `cli/` but the launcher's; `cli/constants/JobVerbs.ts`, `HatchUnderJob.ts`, `ApplyCommandOfVerb.ts`,
`BoardStoreOf.ts`; the sixteen by-hand command kinds; `POST /api/nudge`; `skills/forge-po/` and
`skills/forge-pipeline/` as installed skills, the session-start hook, `.forge/session-instructions.md` and
`.forge/reference.md` with their templates;
`LocalFilesBoardStore.ts`, the `BoardStore` port as a file store, `.forge/.lock` and the store's use of
`TrackerLock.ts`, the store-side hold journal, the `tracker-lock-held` refusal; `progress.json`, `log.jsonl`,
`ticket-states/`, `filing-cabinet/`, `artifact-sessions/`, `pipeline-versions/`, the three pipeline files,
`gate-profiles.json` and `board-settings.json` as stored files; the artifact storage port, its files adapter, the
sealed `meta.json`, the installed storages and the pipeline's storage setting; the picture store `.forge/pictures/`,
its sweep and Hephaestus's picture routes (a chat picture lives in its job's folder while the job runs); the
history of an ended job's transcript, the job files route, the crash-log endpoint and Gaia's crash-log panel;
Hephaestus's HTTP server, its port and its token; the registry's `hephaestus` key; Gaia's `HephaestusFetch.ts` and
its `machine limit` run; the fifteen retired log kinds and the log kinds that only say a field changed. Run 1
renames nothing: every `Board*` name that is not in this list stays until run 2's G7.

---

## 6. How the run works

**Branch and worktrees.** One run branch, `hestia-local`, cut from `main` when the run starts, in the worktree
`.claude/worktrees/hestia-local`. Each package builds on its own branch `hestia-local-<stage>-<letter>` in
`.claude/worktrees/hestia-<stage>-<letter>`, cut from the run branch's tip after the packages it depends on are
merged. Packages that ran side by side merge one after the other; the second merges the run branch first and runs
its checks again. A worktree is removed once its package is merged. Nothing is pushed. `main` is never touched;
whether and how the run branch reaches `main` is the owner's act at the end. Evidence (screenshots, probes) goes to
`.claude/.evidence/` of the main checkout, never beside the repository.

**A package.** One builder and one reviewer that fixes what it finds (decision D18, the owner's default, which the
owner may change). The builder's brief names this file, `owner-answers.md`, the design notes its package cites, its
package's row, and the rule files of what it changes; it does that package and nothing of another, finishes on the
package's checks and reports their output. The reviewer did not build it: it reads the diff against the package's
row, runs the checks itself and the root's verify, tries to show the acceptance does not hold, fixes what it finds,
and records its findings in `reviews/<package>.md`. A second, independent review follows when the package passes
about 400 changed lines of other than mechanical change, and always for a package that sets a contract, a stored
format or recovery behaviour: every note of stage 0, and 1.B, 1.C, 1.D, 2.B, 3.A, 3.B, 3.E, 3.F, 3.G, 3.H, 3.I, 4.A,
4.B, 4.C, 4.H, 5.B and 5.C. Two failed rounds on one package stop the run.

**Models.** Every subagent is `opus`, set explicitly on every `Agent` and Workflow `agent()` call. Effort: `low` for
a mechanical move (2.A's batches, 2.E's move), `medium` by default, `high` for the packages listed above, for
every second review and for 6.E. `haiku` only for a lookup whose target is named. Never Fable, also when the
orchestrating session runs on it.

**Rules every agent is bound by.** The owner's conventions (`~/coding-conventions-new.md`), the root `CLAUDE.md` and
the rule file of what it changes (`.claude/rules/forge.md`, `gaia.md`, `skills.md`, `design-system.md`, `flint.md`),
read before the first edit. Full names, no abbreviations; comments only for a why; no TODO, the backlog instead.
Verify at the root: `bun install --frozen-lockfile`, then `bun run verify`; the root never runs `bun test`.
TypeScript is checked with the project's own scripts; no `package.json` is changed to make a check pass (1.F's
`zustand` is the package's stated work). Never read or write `~/.forge-monitor` or `~/.gaia`; never run a forge
program in this checkout outside a scratch forge under a scratch home; never talk to a running forge; never start a
vendor session. A commit is one plain subject line, no attribution of any kind, hooks never skipped. New prompts and
templates are written in ASD-STE100 (`.claude/rules/forge.md`, "Documentation and commits"). Before changing code
that wraps a library (zustand, React), read the pinned version's types in `node_modules`.

**The status file.** `docs/monorepo/hestia/status.md`, created by 0.A and changed after every package and every
stop, in a commit of its own. It opens with "Where the run stands" in a few lines, then one line per package:

```
| 3.E | merged | <commit> | <one clause the next package must know> |
```

States: `waiting`, `running`, `merged`, `blocked`, `owner`. Below the table: every place where the code differed
from this plan and what was done about it, every reading the run built where no answer settled the behaviour, the
allowlist that must shrink (`TransitionalDocument.spec.ts`) with its count, and what each
stage left over, with the package that owns it. A session that starts fresh reads the status file and goes on from
the first row not merged. The workflow scripts the run writes go in `workflows/` beside it.

**The run stops and asks the owner when**

- an answer of section 2.1 turns out not to settle what a package needs;
- a question comes up about how the system behaves for User that neither `owner-answers.md` nor the brief settles
  (a mechanic is never such a question);
- a design note's reviewer finds a model, an explicit-state field or a flow that section 3 did not foresee and that
  changes what User sees with no engine;
- 0.C finds a verb that is the only way to something no Gaia control does, beyond the sixteen of decision D12;
- a frozen route or a frozen git-call table would have to change outside 5.B;
- the Playbook would have to decide differently, beyond the three places of finding F38;
- a package fails its review twice, or the root's verify is red on the run branch after a merge;
- finishing would need the real home, a running forge, a vendor session, a push or a change on `main`.

**The run may never** push; commit on or merge into `main`; touch `~/.forge-monitor`, `~/.gaia` or the installed
clone; run `init`, `update`, `start` or `stop` in this checkout; stop a process it did not start; bypass a hook with
`--no-verify`; add AI attribution to a commit or a comment; change a rule file to make a check pass without the
change being the package's stated work.

---

## 7. Risks, and the order to retire them

| # | Risk | Why it is high | Retired by |
| --- | --- | --- | --- |
| 1 | The typed contract, the explicit state and the event-fed stores do not add up to a view: a view needs something no query answers, or shows torn state | It is the heart of the new design and nothing like it exists in the code (F36, F51) | 0.D's review against one screen per domain; stage 1, the slice, before anything else is built on it |
| 2 | The engine's write path changes for every command and the pass at once, and the Playbook's inputs move from the log to fields | 187 files import the aggregate; the log is working state in eight places (F40, F62) | Stage 3 against the in-process binding, under the existing contract spec, the Playbook's specs and the frozen routes, before the switch in 3.H; 3.F reviewed twice |
| 3 | Explicit state is wrong or stale for a field, and a forge with no engine shows something false | The values are derived today, three of them two ways (F38) | 0.E, one function per field; 3.F's comparison with the old readers on recorded scenarios; the derivation step in the same transaction |
| 4 | The relay cannot carry interactive sessions well: page, Gaia's server, Hestia, engine, with resume and back-pressure | Interactive sessions are essential; today's job stream reads its whole log again per event (F26) and the page renders per message (F54) | 4.A and 4.B with a link that fails where a real one fails; batching per reader; `SessionStream` in run 2 |
| 5 | Three programs with handover, crash and idle end are harder to start and stop than two | Every row of section 3.13 is a failure mode | 0.H's cases, 1.E and 1.I early; the full matrix in 4.H |
| 6 | The transitional document outlives its purpose | Run 1 ends with it in place | `TransitionalDocument.spec.ts`'s allowlist, counted in the status file; run 2's definition of done is an empty list |
| 7 | Deleting the verbs breaks the spec base and the agents' procedure | 63 spec files, two skills that are job procedures, a frozen installed surface (F15, F21) | 2.A and 2.B first; the deletion (2.F) only when nothing calls a verb |
| 8 | New code borrows today's word while the old names stand, so the concept grows before run 2 removes it | Run 1 writes thousands of lines beside code full of `Board*` names, and copying a neighbour's name is the easy way | The rule of section 2.3, "Names in run 1"; both `NoBoardInNewCode.spec.ts` from 1.A and 1.F; each reviewer checks the names of the package |
| 9 | The recordings cannot be retaken by the run | They need a real scratch forge and the fake agent | Decision D18 allows it; 2.D and 1.G prove the tooling early, so 4.F and 6.C are repetition |
| 10 | A choice quietly assumes one machine | The owner builds the remote design on this | The architecture tests of 1.A, 3.H and 4.B; 6.E's review of section 3.14 |
| 11 | The run is too large to finish | Seven stages and about fifty packages, before run 2 | Every stage shippable; the status file; the owner can stop after any stage and still have a working forge |
| 12 | Scope creep toward several engines, a second adapter, or Gaia's other views | Each looks close once Hestia exists | Section 1's out-of-scope list; the stop conditions |
| 13 | A change's wait in Gaia never ends, or ends before the change shows | It ends on the stores' sequence number, which a lost event or a dead Hestia can leave behind | After a gap the connection resynchronises (section 3.5) and the wait ends on the resynchronised stores; with Hestia gone the wait ends with "the data is not reachable"; 1.F's specs on the injected clock; a row of 4.H's matrix |

The order of the stages is the order of retirement: the whole column thin (stage 1), the one writer (stage 2), the
data and the state machine (stage 3), the relay and the processes (stage 4), the model's late arrivals (stage 5).

---

## 8. Definition of done

Run 1 is done when all of this holds on the run branch.

1. `bun install --frozen-lockfile` and `bun run verify` pass at the root, and `bun run verify:integration` passes in
   `apps/forge` (on the owner's word, decision D18).
2. A scratch forge with the fake agent goes from `init` through intake, a ticket, build, review and merge with:
   exactly one listening port per forge, Hestia's; no file under `.forge/hestia/` opened by any process but Hestia;
   no engine write that does not name the versions it read; one commit per handover on the ticket.
3. Hestia answers every model of section 3.3 by read, query and count, with search, sort and paging; no endpoint
   answers an unbounded list; every change is in the change history; every statistic the product shows is a query
   over measurements; a write by the portal role is refused for every model.
4. No engine code reads a stored file of the state or decides from the activity record. Every value of section 3.4
   marked explicit state is a field written in the transaction that moved it.
5. With the engine stopped, Gaia shows that forge's tickets and epics from its stores, marked as of the last engine,
   searches and pages them, opens a ticket's documents and resources, shows every other view as needing an engine,
   and offers to start one. Start brings the controls back without a reload. Restarting or updating the engine
   leaves the forge on screen. Every change sent through a path run 1 built or moved shows its loading state until
   its answer arrives and the stores hold it, and its explanation modal once it waited
   `CHANGE_WAIT_EXPLANATION_DELAY_MILLISECONDS` (two seconds); every command control waits that long before its
   panel.
6. `forge help` lists the launcher's commands only. `forge start --held` launches nothing until Resume. A session
   under a job reaches the state only through `agent-bridge`. A tracked repository holds no forge skill, session
   hook or session instructions after `update`.
7. A conversation reads the same after its agent ended and after the engine restarted. No transcript of an ended job
   and no crash log is kept in Hestia or shown. A picture sent in a chat reached the agent and lives in the engine's
   folder of its job only while that job runs; marked by User in that time, it is a resource in Hestia and the
   conversation refers to it; unmarked and gone, Gaia shows its placeholder with its file name.
8. A ticket, a spec and a draft carry resources; a builder's prompt holds the text of `resources.json`; a changed
   resource is a new version and cancels the sign-off. A resource is only what User placed in a collection or the
   document agent added, or a chat picture User marked, all stored as files of the one storage adapter; no picture
   store exists and no unmarked chat picture became a resource.
9. Every row of the failure table (section 3.13) is held by a spec, and no row loses a ticket or applies a request
   twice.
10. Deleted: everything in section 5.10.
11. Nothing was renamed (decision D5), and nothing run 1 wrote new carries the word "board": no new stored format,
    no name or wire name of Hestia's contract, no folder of section 2.3 ("Names in run 1"), both
    `NoBoardInNewCode.spec.ts` hold, and no document written for people uses the word for the target design. A forge
    from before the run is refused with the sentence of section 3.12 and set up again with `init`.
12. Versions: forge's system version and Hestia's are set by the registry rules; Gaia supports exactly one of each;
    every forge recording is retaken from this run's forge and `check` is clean; `INSTALL_VERSION` and its recording
    match.
13. The architecture tests hold the boundaries: Hestia has no domain and no git; the launcher holds no state;
    agent-bridge reaches only the Hatch; the engine reads no stored file; only Hestia's adapter names a stored path;
    a vendor's format stays in the engine; the contract's models stop at Gaia's boundary; zustand lives only in
    Gaia's stores; forge names no client.
14. The docs, the glossary and the rule files describe the system as built; the backlogs name what waits and why;
    `remote-readiness.md` answers every row of section 3.14.
15. `status.md` says where the run ended, what it left over, the count of `TransitionalDocument.spec.ts`'s
    allowlist for run 2, and what only the owner can do next: merge the run branch into `main`, push, pull the
    installed clone and run its setup, set each forge up again (decision D7), and remove the run's worktrees.

The whole design is done when run 2's list is empty too: no assembled document of any kind, no view that needs an
engine to show stored state, every change in Gaia on the change wait, and the concept of a board removed from forge
and Gaia (run 2's G7), not renamed.
