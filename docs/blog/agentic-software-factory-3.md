---
title: Foundry: the first stages of an agentic software factory
deck: The software that runs the first stages of the factory: where it stands, where it goes next, and how it got here.
eyebrow: Part 2: the software
author: Alex de Mulder
date: 12 December 2026
---

The previous post described my ideal of an agentic software factory: a deterministic Workflow Loop runs the process, agents do the work inside it, and gates the agents cannot skip decide what moves on. That ideal keeps moving. [[1]]

Foundry is the software that runs the first stages of it: one factory, for one owner, on one machine. This post is about foundry itself: what it is today, the road ahead, and how it got here, from a progress tracker in September to the factory of December.

::: note
**How to read this.** Chapters 1 to 3 are foundry as it stands, chapter 4 is the road ahead and chapter 5 is its history. Chapter numbers of the concept post are named as such.
:::

## 1. Meet foundry

[foundry](https://github.com/AlexDM0/foundry) is the repository where the first stages of this concept run. It holds two apps. **forge** runs agents through the tickets of one repository and lands their work on main once code has checked it. **Gaia** shows every forge on the machine in one window: what waits on the owner, every agent at work, every forge's controls. [[9]]

The two are cleanly apart. A forge is headless: a loop of code runs the pipeline, a process supervisor commands every agent and gate process, and it serves no page. Gaia is the one interface, reached through a versioned API. This post says "foundry" for the whole and "a forge" for the factory of one repository; the code says forge. [[7]]

Most teams work in one repository, or a monorepo, so a team usually has one forge. A team with five repositories has five forges, each with its own pipeline, stack and constitution, and one Gaia over all of them.

The parts carry names, and the rest of this post uses them.

::: widget names wide kind=selector
The names in foundry. Select a name.

### Hephaestus
@tag: Built
The Workflow Loop. It runs a forge's pipeline as a state machine over the forge's data. Its pass launches every job and decides, one pass at a time, what happens next.

### The Playbook
@tag: Built
A pure function inside Hephaestus. It derives what runs next from the forge's state and what was observed: facts in, next steps out.

### Talos
@tag: Built
The process supervisor, one per forge. It runs every agent session, gate line and prepare line, and it outlives a restart of Hephaestus.

### The Hatch and the Bouncer
@tag: Built
The Hatch is a job's request folder: how an agent asks the loop for something. The Bouncer is the table that says which request each job role may make.

### Customs
@tag: Built
The check on what a session left behind, against git and the ticket. An agent's report is only its word until Customs has passed it.

### The Airlock
@tag: Built
The merge slot. It lets one merge at a time into a target and lands it.

### Gaia
@tag: Built
The interface: one window over every forge on the machine.

### Hestia
@tag: Built
The forge's data service: it owns a forge's data, answers queries on it, streams its changes and relays between Gaia and engines.

### An engine
@tag: Built
Hephaestus with its Talos: a state machine over the forge's data in Hestia. It holds the whole domain and claims one stage at a time.

### agent-bridge
@tag: Built
The tool Hephaestus hands to the sessions it launches, for their requests and their reads of the forge's state.
:::

::: screenshot gaia-attention-december
**Gaia, the attention list.** What waits on the owner across every forge on the machine.
:::

::: screenshot board-pipeline-december
**A forge's Pipeline view.** The four phases with their steps, gate steps and hook points.
:::

::: screenshot ticket-documents-december
**A ticket's documents.** The delivered files of a ticket, each with its versions and sign-offs.
:::

### One ticket, from intake to merged

In foundry an agent's report is only its word, and code decides. The phases are fixed in code, in this order: Ticket, Build, Review, Merge. A forge configures the steps inside them, in a versioned pipeline that a pipeline setup agent in Gaia proposes as a draft, which I apply and can roll back: per step the agent and what it reads and delivers, the gates and how often a red returns the work, the approvals, the prepare steps and the hooks at seven points. [[4]] [[5]]

Fixed phases fit a software factory: what a team configures is the pipeline inside them. The preconfigured parts can be switched off, except Ticket and Build, without which nothing gets done.

::: widget foundry-ticket-path wide kind=selector layout=rail
A ticket's path in foundry today. Select a step to see who moves it.

### Intake
@tag: The owner and an agent
The owner describes the work in Gaia, and an agent questions them and writes it down as a delivered file with numbered acceptance items. A forge chooses one of two routes. On "Single ticket", the default, a product owner agent delivers `ticket.md`. On "Spec, then plan" a Spec agent delivers `spec.md` and a Plan agent delivers `plan.md`, each followed by an approval.

### Approve
@tag: The owner
By default the owner approves each ticket before an agent picks it up, and on the longer route also the spec and the plan. A sign-off is stored per file and per version.

### Build
@tag: Hephaestus
Hephaestus starts a builder in a worktree of its own, after the forge's prepare steps. The builder commits, then reports. Customs checks the report against git, and the build gates run on the final commit. A red gate returns the work to the agent a set number of times, two by default, and then the ticket is parked for the owner. A gate step can instead halt for the owner at the first red.

### Review
@tag: Hephaestus
If the forge has review on, Hephaestus first brings the branch up to main and runs the build gates on the merged tree. A conflict or a red gate there goes back to the builder. Then a separate reviewer judges each acceptance item and commits its fixes, and the review gates run on its result. A re-review runs when the fixes change more lines than a threshold, 750 by default.

### Approve the code
@tag: The owner, if switched on
An optional step, off by default: the owner reads the code change in Gaia and signs it off. There are no pull requests.

### The Airlock
@tag: Hephaestus
One ticket at a time. Hephaestus merges the target into the ticket's branch, runs the merge gates on the merged tree, and fast-forwards the target only if it has not moved since.

### Done on main
@tag: Done
Done means merged.
:::

## 2. The architecture

Foundry's state lives in a data service of its own, apart from the loop that changes it. [[3]]

Four parts, each in charge of one thing:

- **Hestia serves the forge's state and owns its data,** one per forge. It is a data service and holds no behaviour.
- **Hephaestus runs the pipeline,** as a state machine over that data. The whole domain is here.
- **Talos runs the agents.** The agents reach Hephaestus through `agent-bridge`, never the data directly.
- **Gaia is the portal:** how a person sees the forge and acts on it. It writes nothing.

`forge` is only a launcher. Hephaestus with its Talos is an engine, and with no engine running there are no commands. On one machine the same programs run as in the cloud: Hestia on the loopback address, writing files on disk, and one engine. Local is a preset of settings, not another system. Two rules hold through it: an agent's output is only its word, and only the engine turns it into state; and Hestia owns the forge's data, while only an engine decides what changes in it.

::: widget architecture full kind=foundry-target
The architecture on one machine. Select a part, and stop the engine to see what Gaia still does.

### Hestia
@id: hestia
**The forge's data service, one per forge.** Hestia owns the forge's data: its tickets, epics and pipeline, and the specs and plans with their versions and resources. It knows the data's models and answers queries close to the data, so search, sorting and paging happen there, and no client pulls every ticket ever. Clients use its service contract, human readable, named after the data models and versioned per endpoint. Its storage adapter meets a data contract of its own, and Hestia translates between the two, so no client sees how or where anything is stored. Every change passes through it, so it keeps the change history: who changed what, and when. It keeps the measurements engines report, and a statistic is a query over them, so a new statistic also covers the past. It owns the protocol, live flows included, relays between Gaia and engines, and knows which engines are connected. It enforces who may write what: engines write the forge's state, and Gaia writes nothing. It holds no behaviour and no git.

### Gaia
@id: gaia
**Data driven, and it writes nothing.** Gaia keeps one store per domain, such as the tickets, the epics and the pipeline, filled from Hestia and updated by its events, and each view takes from them what it needs. Its models are its own: Hestia's responses and events pass a mapping layer into them, so a renamed field in Hestia changes only the mapper. There is no assembled document. Every change a person makes in Gaia, from readying a ticket to editing the constitution, is tunnelled through Hestia to an engine. Each change shows a loading state until the engine answers, and a modal explains what is happening when that takes longer than two seconds. So are the interactive sessions: the Assistant, intake, a document's edit session and the pipeline setup agent. Ticket and pipeline work runs as jobs started in Gaia, never from a plain Claude Code session.

### The engine
@id: engine
**Hephaestus with its Talos, and transient.** It holds the whole domain and a clone of the repository. An engine is started and stopped as the work needs, so whatever must outlive it goes to Hestia, or to git, when it happens. Its word is taken, because it is foundry's own code and not an agent. It only ever dials out.

### Hephaestus
@id: hephaestus
**A state machine over the data in Hestia.** The whole domain stays here: every command and its refusals, the Playbook, the Bouncer, Customs, the gates, the Airlock and git. It writes by updating Hestia's data models with what changed, such as ticket 12 approved, by whom and when. It writes the activity record, the events with a meaning only the state machine knows, such as a red gate that sent the work back to the builder. And it reports plain measurements as they happen: a gate run with its start, end and result, a job with its tokens and cost.

### Talos
@id: talos
**Unchanged, and free of domain.** It runs and watches the engine's child processes. It names no job or ticket.

### Agent sessions and agent-bridge
@id: agent-bridge
**Hephaestus's own tool for the sessions it launches.** It carries a session's requests and its reads of the forge's state to Hephaestus, never to Hestia's data directly: it writes a request into the job's Hatch folder, waits for the reply and prints the outcome. Hephaestus judges the request and writes the result to Hestia. The tool offers only the requests the job's role may make. An agent cannot reach a launcher verb: its tool has no start or stop to refuse.

### One storage adapter
@id: adapters
**All stored data goes through one adapter,** records and files alike, on one machine as files on disk. Only Hestia calls the adapter. Resources, the designs, screenshots and documents of chapter 3, are data here: a new or changed one makes a new version of its ticket or spec and cancels the sign-off. A picture sent in a chat becomes a resource when a person marks it as one; otherwise it is gone when the chat ends.

### forge, the launcher
@id: launcher
**start, stop, init, update.** The `forge` program keeps what no running engine can do for itself, with `version` and `help` beside them. The CLI is for starting things only: nobody runs a verb by hand, and Gaia is the one way a person acts on a forge. Creating a forge's data is the engine's work, and the engine has an entry program of its own. `forge start` starts Hestia, then the engine. `forge stop` stops the engine, and Hestia stays up until nothing uses it.

### The repository
@id: git
**Code changes are stored in git.** A code stage ends in at least one commit: one when the builder says it is done, and one more after each fix a failing gate sends back, so that another factory can pick up afterwards. The constitution and the agent briefs live in the repository too, or are taken from foundry's defaults, and git versions them.

### The engine runs
@id: mode-engine-running
Gaia shows the forge's state and sends commands. Each command goes through Hestia to the engine, and a refusal reads as the engine's own sentence. An engine is expected to run whenever someone is working.

### The engine is stopped
@id: mode-engine-stopped
Gaia shows that no engine is working and shows the state as of the last engine, with the work that was running marked accordingly. Every action is switched off, with the reason beside it, and Gaia offers to start an engine, ideally on the person's own machine. An engine started for one action comes up with launches held, applies that one command and stays held until the person resumes. Nothing is queued: a command is never accepted to be applied later.
:::

### What lives where

| What | Where |
| --- | --- |
| The forge's state: tickets, epics and the pipeline, specs and plans with their versions and resources, the change history and the measurements | Hestia |
| What only runs a stage: an artifact's scratch files, the Hatch, the job folders | Hephaestus, and it goes when the engine goes |
| Code, and the repository's own documents: the constitution and the agent briefs | Git |
| Transcripts and crash logs | Not kept. An agent's output is a live flow while it runs; a crash log comes from a file on disk. The conversation of an interactive session is kept, in Hestia: what the person wrote and what the agent answered |

### The conventions, applied to the factory

This architecture is my conventions applied to foundry itself, and the constitution of chapter 3 holds the rules it rests on. Its section on state says that a store belongs to a domain and never to a view, is filled from its endpoint and updated by events, and that no code assembles one state for all views: that is Gaia's stores, and the end of the assembled document. Its rules on a service the application calls say that the service's contract is mapped in by one mapper, even when the mapping is one to one, because the contract is not ours: that is Gaia's mapping layer in front of Hestia, and Hestia keeps its storage apart from its clients by the same idea. [[8]]

## 3. The conventions: making agents build my way

Agents that build a codebase need the same thing a new colleague needs: the rules of the house. In foundry those are my coding conventions, one file of 16 numbered sections that opens with "These are rules, not preferences." The repository's instructions name that file as the rules of all code, and each area has a rule file that holds only its own rules and its deviations from the conventions, each with its reason. [[8]]

A few of the rules, to show their kind:

- Code explains itself. Names are full and descriptive, and comments are for a *why* that would otherwise be lost.
- A feature never imports another feature. Code starts beside its only consumer and is hoisted only when a second consumer needs it.
- A function that decides for its caller returns a verdict, not a throw. When the machine cannot answer, it takes the safe verdict.
- "A clock gives no fact." Identity is a content hash, order is a sequence number.
- Each outside system sits behind one boundary. Only that boundary's specs touch the real system, and they record its answers.

Rules that a machine can read from the source are held by architecture tests, such as import direction, no cycles and file naming. Those run as a gate. On 26 November the code was reviewed against the conventions, and the findings were ranked into work packages that landed in the days after.

### From conventions to a constitution and briefs

In the first days of December the conventions became material for agents, in a repository of their own. It is not part of foundry yet.

- **A constitution.** The conventions rewritten for an agent: flat sections, each opening with one line of reason, so that an agent can decide a case no rule names.
- **Briefs per role.** Five recipes, for the spec agent, the plan agent, the ticket writer, the builder and the reviewer, are assembled from 18 shared fragments by a small compiler into one standalone brief each. The compiler warns when a sentence repeats the constitution.
- **Document checks.** Tools that check a spec, a plan or a ticket for its form.
- **Architecture tests** that another repository can adopt by editing one settings file.
- **A before and an after.** One task written as a spec and a plan under the old briefs and the new ones. The four documents exist. No score or verdict on them is recorded.

How this feeds the factory is written as a plan of seven parts: the constitution becomes a forge's `forge/constitution.md`, each brief becomes the instructions of its step, the document checks become a gate on a delivered document, and the architecture tests go into a repository's test gate. One part gives a spec and a ticket their resources: the designs, screenshots and documents that show what I mean, each with a description, so that a later agent reads the descriptions and opens a file only when it needs it. Chapter 2 makes them data in Hestia. Nothing of the plan is in foundry's code yet, and five points in it are open; it is taken up with compounding. It is chapter 7 of the concept post by hand: the constitution, the agent briefs and the gates are exactly the levers compounding is meant to propose changes to.

## 4. The road ahead

The road from foundry to the concept has eight stages. The order is a proposal, set by what each stage needs from the ones before it. [[2]]

::: widget roadmap wide kind=stage-road
Eight stages, each with where foundry stands on it. Select a stage.

### One trustworthy factory
@stage: 1
@state: built
@chapters: Chapters 3 to 5
@today: this is where it stands
The core loop in depth, for one owner on one machine: a deterministic loop, supervised agents, intake and a signed-off ticket, a constitution, gates run by the loop, agent review, a guarded merge, recovery, and one window.

### A configurable workflow
@stage: 2
@state: largely-built
@chapters: Chapters 3 and 4
@today: fixed phases, configurable steps, a versioned pipeline
The phases stay fixed and the steps are configurable. Two ticket routes, gate steps, hooks at seven points, agents per step, approvals with sign-offs and a versioned pipeline are built. Rewinding a ticket to a chosen step is parked.

### Company systems at the boundary
@stage: 3
@state: not-started
@chapters: Chapter 6
@today: a Jira connector and pull requests researched; nothing built
Here the boundary moves from the git repository to company-owned systems. A connector, such as one for Jira, is a client of Hestia: it feeds intake, keyed by origin, and keeps the Jira board in step with the factory, one way. Pull requests, or a published branch, and remote CI come in, so foundry's git code starts to fetch and push, and a developer reviews the branch any way they like. Landing stays a merge in git, by the Airlock or by the person whose review is required, and not necessarily on GitHub or GitLab. Agents gain MCP servers, so company knowledge enriches tickets, specs and plans; it can also be written into the constitution. Docs go to Confluence and notifications to Slack or Teams. Every adapter stays optional, so the local factory keeps working. [[3]] [[10]]

### Shared state, many machines
@stage: 4
@state: partly-built
@chapters: Chapter 3
@today: Hestia on one machine is built; beyond it is designed
Hestia as the forge's data service, Hephaestus as a state machine over its data, a data-driven Gaia that writes nothing, engines that claim stages, and the same programs on one machine as in the cloud. Chapter 2 describes it on one machine, and the milestones below are its steps.

### Insights
@stage: 5
@state: not-started
@chapters: Chapter 1
@today: tokens and cost are measured per job; no view yet
Gaia shows what the factory measures: token and credit burn per forge, gate runs and their failures, rework and duration. A statistic is a query over the measurements Hestia keeps, so it also covers past work. Compounding builds on it.

### Compounding
@stage: 6
@state: designed
@chapters: Chapter 7
@today: researched, no code
Measure finished work, propose improvements, optional replay experiments, and a human decides. It builds on insights and needs nothing beyond the machine. Deterministic metrics come first, figures are always available without a run, and in an experiment the user names which phase is compounded. What outlives a session for it, a transcript or a digest, is researched when it starts, and so is the plan of chapter 3 that turns the conventions into a constitution and briefs.

### Teams and the company
@stage: 7
@state: not-started
@chapters: Chapters 1, 6 and 7
@today: single owner by design
Identity and team members, and Gaia becomes each person's dashboard: one window over every forge they belong to, wherever its Hestia runs. The company whitelisting what a team controls. Governance above the factory, company-level monitoring, and an agent store where teams share versioned agents. Stage 4 gives it a start: Hestia, engine identity, and the least of a person's sign-in that a remote forge needs.

### Other workflows
@stage: 8
@state: not-started
@chapters: Chapter 1
@today: software only
Business analysis and design become factories of their own and feed the software factory through the company's systems.
:::

### The milestones of stage 4

Eight steps, ordered by what each needs. The first five change nothing outside one machine. Milestones 2 and 5 are done, with the part of milestone 1 they need: milestone 5 is the architecture of chapter 2. Milestones 3 and 4 wait for the work beyond one machine, which the last three are. [[3]]

| Milestone | State | What it adds | Needs |
| --- | --- | --- | --- |
| 1. Split the pass | Partly | No hold of the store spans a git call. A change is a transaction on the store, or an intent, a git step and an outcome. A write names the revisions it read | Nothing |
| 2. Split the program | Done | `forge` becomes the launcher and keeps start, stop, init, update, version and help. The engine gets an entry program of its own. `agent-bridge` ships with Hephaestus and carries the reads sessions make today too. The two skills' text moves into the prompts of the intake and pipeline jobs | Nothing |
| 3. Name the engine | Designed | An engine's identity and its published capacity. A claim names its holder | Nothing |
| 4. Continuation record | Designed | A question to the owner outlives a session and a machine | Nothing |
| 5. Hestia, on one machine | Done | Hestia on loopback and files, with its service contract, one storage adapter, the change history and the measurements. Hephaestus writes Hestia's data models and the activity record. Gaia moves to stores per domain fed by Hestia and its events, and the assembled document goes. Commands, sessions and live output are relayed. With the engine stopped Gaia still shows the state as of the last engine | 2, and part of 1 |
| 6. Hestia, remote | Designed | A database adapter or files on a volume, a private network, workload identity for cloud engines, enrolment by a person's sign-in for a laptop that builds | 5, and where Hestia may live and who may enrol an engine |
| 7. Branches travel | Designed | Fetch and push. Landing is a fast-forward push that origin refuses if main moved | Shares its code with stage 3 |
| 8. Several engines | Designed | The progress record, one for every ticket of a forge today, split per ticket first. Claims per stage as leases, one stored merge order, draining, a cap on engines | 3, 4, 6 and 7, and the rest of 1 |

Milestone 5 already pays on one machine: the forge's state, and Gaia's view of it, stay up while the engine restarts or updates.

### Beyond one machine

Stage 4 ends past the machine. The parts of chapter 2 stay as they are: where Hestia runs and which adapter it uses are independent choices. [[3]]

- **A remote Hestia.** Hestia moves off the machine and its adapter writes to a database or a volume. It sits in a private network that is never trusted by itself, because engines run agents, and agents run code a model wrote. Only Hestia holds the storage credential.
- **Engines that come and go.** An engine claims one stage of a ticket: an agentic step and the gates after it. Claims are leases and the first claim wins. There is no load balancer and no fleet manager.
- **Code between machines.** A ticket's branch leaves a machine only by a push to origin, and a merge is done when origin has it.
- **The continuation record.** A question to a person outlives the session and the machine that asked it.
- **Connectors.** A connector, such as one for Jira, is a client of Hestia that writes into its own inbox there, keyed by origin, keeps the Jira board in step one way, and sends no command to an engine.

Open: where Hestia may live, how people reach a remote one, who may add an engine, and what happens when a stage's engine is lost.

### What foundry brings that the concept should keep

Foundry spends most of its design on making one factory trustworthy, which the concept covers in a sentence or two. These should survive every stage: [[2]]

- **Customs.** Every agent's report is checked against git before it counts. Commits that touch gate definitions, the agent's configuration or the forge's documents are refused, changes must stay inside the project's folder and its reach, and expected deliveries are checked. [[6]]
- **Confinement.** On macOS and Linux, sessions and gates run confined.
- **Talos.** Process supervision with a lease, event logs and a clean quit.
- **Recovery.** A truthful record after a restart, and a checked handover between instances of Hephaestus.
- **A versioned pipeline.** One draft, apply and rollback, set up with an agent.
- **Waivers.** Only the owner can waive an acceptance item.

## 5. How it got here

Foundry was not designed top-down from the concept. It grew out of a progress tracker, and the written concept came after most of it. [[8]] [[9]]

::: widget history wide kind=timeline
From a progress tracker to foundry, 19 September to 12 December 2026. Select an event, or step through them.

### agent-progress
@date: 2026-09-19
@when: 19 September
@kind: milestone
A small tracker that shows what an orchestrator session and its agents are working on: tickets and a dashboard.

### It hands out the work
@date: 2026-09-20
@end: 2026-09-23
@when: 20 to 23 September
@kind: build
Within a week the tracker stops only watching. A dispatcher on the board hands out tickets to agents, with a cap on how many run at once.

### agent-dashboard
@date: 2026-10-21
@end: 2026-10-25
@when: 21 to 25 October
@kind: milestone
Every tracked repository on one page. The idea returns three weeks later as Gaia.

### Agents report, code decides
@date: 2026-10-27
@when: 27 October
@kind: milestone
A second version of agent-progress turns the idea around: an agent's report is only its word, and code decides what it is worth.

### forge
@date: 2026-11-09
@when: 9 November
@kind: milestone
The second version replaces the first and is renamed forge.

### Gaia
@date: 2026-11-12
@when: 12 November
@kind: milestone
One window over every forge on the machine, in a repository of its own.

### foundry
@date: 2026-11-15
@end: 2026-11-16
@when: 15 and 16 November
@kind: milestone
forge and Gaia move into one repository, which is renamed foundry the next day.

### Shared state, version 1
@date: 2026-11-16
@when: 16 November
@kind: research
The first research into a forge's state beyond one machine. Three more versions follow.

### Hephaestus and Talos
@date: 2026-11-17
@end: 2026-11-21
@when: 17 to 21 November
@kind: build
An agent-built run that gives every process one supervisor, Talos, and names the loop Hephaestus.

### The written concept
@date: 2026-11-21
@when: 21 November
@kind: milestone
The concept of the factory is written down for the first time, after most of foundry, together with the first blog post.

### Convention review
@date: 2026-11-26
@when: 26 November
@kind: build
The code is reviewed against my coding conventions, and the findings land as work packages in the days after.

### The context pipeline
@date: 2026-12-01
@end: 2026-12-12
@when: 1 to 12 December
@kind: build
A second agent-built run gives a forge its configurable pipeline: fixed phases with steps, routes, gate steps, approvals and hooks. Five leftovers rounds follow.

### Hestia
@date: 2026-12-12
@when: 12 December
@kind: research
Shared state reaches its fourth version, and with it the design of Hestia, the forge's data service.
:::

## Sources

1. *Designing an agentic software factory*, the concept post, 12 December 2026. It rests on *Agentic Software Factory: Structured Whitepaper v2*, [claude.ai/artifact/W6nLUqAF5UsteDbwB9vWnM](https://claude.ai/artifact/W6nLUqAF5UsteDbwB9vWnM).
2. *Foundry on the road to the factory*, the second tab of the concept document v2, 12 December 2026.
3. *Shared state and many machines*, versions 2, 3 and 4: `docs/research/remote-state/` in [github.com/AlexDM0/foundry](https://github.com/AlexDM0/foundry). Version 1: `apps/forge/docs/research/remote-state/findings.md`, same repository. The Jira connector research: `docs/research/connectors/jira-connector.md`.
4. `apps/forge/docs/concepts/overview.md` and `apps/forge/docs/glossary.md`, same repository.
5. `apps/forge/src/domain/tracker-model/@types/Pipeline.ts` and `HookPoint.ts`, and `constants/PipelineDefaults.ts`, same repository.
6. `apps/forge/src/services/lifecycle/Customs.ts`, same repository.
7. `docs/monorepo/hephaestus-talos.md` and `docs/monorepo/hephaestus-talos-implementation/`, same repository.
8. My coding conventions and the repository that compiles them into a constitution and briefs. Not public.
9. Git history and README of [github.com/AlexDM0/foundry](https://github.com/AlexDM0/foundry), [agent-progress](https://github.com/AlexDM0/agent-progress) and [agent-dashboard](https://github.com/AlexDM0/agent-dashboard).
10. *Pull requests*, research: `docs/research/code-host/pull-requests.md`, same repository.
