# Statistics and velocity: what forge logs

The result of the brainstorm of 17 December 2026. Start with [`README.md`](README.md), which says how this plan, the
data model and the dashboards fit together. Each point is marked **Decided** (User settled it) or **Proposed**
(Claude's elaboration, not confirmed by User: build it as written unless User decides otherwise). Points marked
*(inferred)* were read from a short "agreed" or from an example, not stated in words. D20 to D27 were added on 23
December 2026, from the dashboards drawn for this data ("What the dashboards add").

## Goal

Forge logs enough facts, at the moment they happen, to answer later questions about insights, team composition and
compounding: tokens, turns and time per agentic task, waits on people, review findings, back and forth, conflicts,
gate timings and velocity. This plan decides **what is logged**, and why. [`data-model.md`](data-model.md) designs how
it is stored and answered. Calendars and the compounding process are analysis over that log and come later.

The design must work in the target of remote-state v4 (`docs/research/remote-state/remote-state-v4.html`): Hestia
owns the data and holds no git, engines are transient, and code travels only through git.

## Principles

| # | Principle | Status |
| --- | --- | --- |
| P1 | Log facts with their timestamps when they happen. Durations, working days, sizes and attributions are computed by the analysis, never stored. One exception: the line counts of a change are stored, since Hestia holds no git (`data-model.md`, section 3.2). | Decided |
| P2 | Log only from forge's own records and its Report contract (the structured result Customs checks). Never depend on what an agent's instructions ask it to write: the instructions belong to the Board's Pipeline. | Decided |
| P3 | What must outlive an engine goes to Hestia or to git when it happens (remote-state v4). Code and commits go to git, never into Hestia. | Decided |
| P4 | Hephaestus writes the facts, Hestia answers statistics as named queries, Gaia shows them (`docs/monorepo/hestia/plan-of-attack.md`, section 3.6). | Decided (existing design) |

## Decisions

### People and capacity

**D1. Team composition means human review capacity.** Decided. The question is whether a Board has enough people
for the reviews its agents produce. A long time from "needs review" to "merged" is a signal, but only the part spent
waiting on a person says anything about staffing.

**D2. A wait figure per kind of wait.** Decided *(inferred)*. Spec approval, Plan approval, readying a Draft ticket,
Approve the code, Decisions and hook sign-offs are separate kinds, so the analysis can show where the queue builds
up. The derived figures (time to approval, wait per version, number of revisions) are analysis.

**D3. Waits on a person are computed after the fact.** Decided. Logging guarantees an explicit start and end of
every wait, sharing the same subject. The start of a Spec or Plan review is the start of its hook-point phase (D7).
A wait passed by hand or cleared by a reset ends with its cause.

**D4. Working days are analysis.** Decided. Logging stores wall-clock timestamps only; a working calendar is applied
when a statistic is queried.

### Phases and agentic tasks

**D7. Phases.** Decided.

- They are called **Phases**, not stages. The Hestia contract plan's `stages` (ticketing, building, reviewing,
  merging) take this name.
- A **hook point is a phase of its own**. Every phase logs its start, end and outcome. The tokens and turns of a phase
  are added up from its launches.
- One phase per hook point, not per hook: the ticket waits until all its hooks settle. Each hook run is a timed
  record inside it. Decided *(inferred)*.
- A phase entry carries the phase it belongs to, so a Ticket phase cut by hook points still adds up to one pass;
  pass counts (review rounds, loops) look only at the four phase types. Decided *(inferred)*.

**D8. The breakdown inside a phase is separate timed records** (Jobs, launches, gate runs, waits) that point at the
phase. They are not called phases. Decided *(inferred)*.

**D6. Tokens and turns per agentic task.** Decided. The agentic task is a **Job** (an Intake, a Spec or Plan agent, a
build, a review, an agent hook). Figures are recorded **per launch**, so the cost of a Red handoff's rework stays
visible; the Job total is their sum.

**D9. Wall-clock time per launch.** Decided. Each launch records wall-clock time, the vendor's API time and the time
held (waiting for User's answer, or for a gate in a handoff), so a slow vendor or a slow gate is not blamed on the
agent. Interruptions already end a launch, so their gaps fall outside it.

**D17. The session digest, written when the Job ends.** Decided.

- Written per launch through a new capability of the agent Port, "measurements of a session": only the agent
  Adapter reads the vendor's stream.
- Holds: tokens by kind (input, cache read, cache creation, output, thinking), totals per model, turns, wall-clock
  time, vendor API time, held time, peak context, the cost the vendor reports, and per tool the number of calls and
  their time.
- Tokens always come with the exact model that used them, for the agent and for each of its subagents. Cache creation is
  split into short and long, by how long the cache keeps it. Decided on 23 December 2026.
- Per-path detail (reads and writes per file) is not kept. In remote-state v4 an engine's raw logs go with the
  engine, so that detail is lost on remote engines.

**Session id.** Decided. The launch always returns the session id that took effect, read from the agent's first
event, and forge logs it under a vendor-neutral name with the launch's subagent sessions. An Adapter whose vendor
accepts a chosen id (Claude Code, through `--session-id`) still passes the id forge derives from the tracker id and
the owning Job (`claudeSessionIdOf` in `apps/forge/src/lib/claude-code/ClaudeCodeAdapter.ts`), so a session stays
findable after a crash before its id was recorded.

**D16. The configuration of each Job.** The version of the Constitution a Job used is kept. Decided. Each launch
already records the content hash of every instruction file it read, the Constitution's included, but not the content;
keeping the content by that hash closes it. The rest of the fingerprint, the Pipeline's content hash per Job and the
real model id with the vendor's version beside the tier, is Proposed.

### Review, back and forth, and your changes

**D5. Back and forth** is the number of times an existing agent is brought back because a gate is red: a Red handoff,
or the Merge agent on a red Merged tree. Decided. A Re-reviewer is a fresh agent and does not count. Each return
logs its cause (gate, Customs check or a hook's no), the gate's or Customs check's id and the resume count. The exit
code is on the gate's own record (D14). Decided *(inferred)*.

**D10. Findings per reviewer** are a count of the review record's findings list, which holds severity, class and
outcome (fixed or filed). Decided. Counting per severity and class is analysis. A "rule a finding cites" is not
logged: only an instruction could ask for it (P2).

**D11. Your changes before a ticket lands.** Decided. Your own commits on a ticket's branch at Approve the code, or at
a hook done by you, are measured against the agents' work through git. Comparing them to the agents' diff and
charging them to a reviewer is analysis.

**D15. Your diffs stay available for later analysis by agents.** Decided: logging only, compounding reads what is
logged. The ingredients are already recorded and linked by ticket: the start and end commits of each User run and of
each worker's round, the Spec or Plan versions each run read (`madeFrom`), and the review record. On a forge that
pushes to origin, the kept refs of a ticket's recorded commits are pushed with its branch, so they survive a squash
and the engine. Decided *(inferred)*.

### Conflicts and velocity

**D12. Conflicts show whether the ticket split and its dependencies are clean.** Decided. Per Airlock attempt that
conflicts, log the conflicting files and the other ticket or tickets that landed on the Target since the branch's
base and touched them. Proposed. Whether the pair shared an Intake or Epic and was ordered is read from the tickets
later. The analysis tells three causes apart: an unclean split, landing out of dependency order (for example
through User's approval order), and plain parallelism.

**D13. Velocity.** Decided: size measured after the fact from the delivered diff and the tokens spent, time per
ticket, and time per ticket per T-shirt class. A ticket's size (XS to XXL) already exists as an optional field;
it becomes required when a ticket is readied. Decided *(inferred)*.

### Gates

**D14. Each gate item's record** carries its Job, ticket and tree; where it ran (handoff, review catch-up, merge
before User's accept, the Airlock's Merged tree); start and end timestamps beside its awake run time; its exit code,
with "could not run" kept apart from red; its wait for a gate slot; and for a red item, the tail of its output,
capped in size. Decided.

### What the dashboards add

The dashboards of 23 December 2026 were compared with this plan and with the `hestia-local` branch. Most of what they
show is covered above. D20 and D21 add two facts, and D22 to D24 settle three points further. D25 says how people are
counted once several share a forge, D26 what Gaia shows beside each forge, and D27 where prices come from.

**D20. Readings of a usage limit over time.** Each reading that differs from the one before is kept: the window, the
share used, the reset and the time of the reading. Today `usage-windows.json` keeps only the newest, and the Hestia plan
makes it a flow that is never stored. Without the history the pace since the window began can be shown, but not the line
over the week.

- **A person's usage stays private to them.** Decided on 23 December 2026. The limit belongs to a subscription, and on
  a shared forge each person's engine may run on their own. The share used also holds that person's use outside forge,
  so neither a reading nor its share goes to Hestia. The team sees only that an engine is held, and until when (D21).
- **The readings stay on the machine whose engine took them.** Proposed. The engine appends to a list in its monitor
  folder where it overwrites today, and Gaia on that machine reads the list. A second machine on the same subscription
  shows the right share, with gaps for the time its own engines did not run.
- **A reading names its subscription,** so two subscriptions on one machine are never drawn as one. Proposed. Whether
  the agent's program tells which one it runs on is to be checked.
- **The share is never split over forges,** since it holds use outside them. Proposed.

This is an exception to P3: the readings do not outlive the machine, on purpose.

**D21. Why a ready ticket did not launch, from when until when.** Decided on 23 December 2026, but for the points
marked. Each hold logs its start, its end and its cause, in Hestia. There are two kinds:

- **A hold of the ticket,** which keeps it from every engine: an open Decision or Incident, a dependency, its
  documents, a landing queue, or User who holds it.
- **A hold of an engine:** no free launch slot or a pause, which keep every ticket from that engine, and a usage limit
  or a missing sign-in, which hold only the steps on one agent service (D26). A
  usage limit's hold gives the time it ends and never the share used (D20). An engine on a laptop stands for its owner,
  so the record names neither the engine nor its machine: an id made afresh at each connection pairs the start with the
  end (Proposed, from D25).

A ticket waits on engines only while no connected engine can take it, so that wait is worked out from the engines' holds
and the times each engine was connected, which are logged as well (Proposed). Today the present cause is in two places
and its history in neither: Hestia's ticket holds the ticket's own causes, and only the running engine knows its own.
Afterwards a full slot, a pause and a usage limit look the same. The same records time the wait for a reviewer's launch.

**D22. Statistics read records that come in start and end pairs.** Replaced by [`data-model.md`](data-model.md), where
one record holds both timestamps. What it has to serve stays: the time per phase, split into work and waits, rests on
it. It covers the phases (D7), the waits on a person (D3) and the holds of D21.

**D23. Tokens spent outside a ticket.** Dropped on 23 December 2026. The Assistant will be removed, and Flint is only
code that uses no tokens. Any other agent outside a ticket, such as an Intake, is a Job and is counted as one (D6).

**D24. A launch names the red it repairs.** Turned around by [`data-model.md`](data-model.md), since a return is written
before its launch exists. The tokens and time of that launch (D6, D9) can so be added up per gate.

**D25. Statistics count roles, never named people.** Decided on 23 December 2026. Several people may take the same step,
depending on their role, so a wait belongs to the role the step needs. No record kept for statistics holds a person's
name, or anything that stands for one.

**The paper trail keeps its names.** Decided on 23 December 2026. Who signed off on what, on which version and when,
stays recorded with the work, as git keeps the authors of commits. It answers "who approved this?" for one ticket. No
statistic reads the name. On `hestia-local` a sign-off already holds the person (`personId`), with the version and the
moment. Forge writes the fixed value `USER` there until people have an identity, so a shared forge needs that first.

What follows for the statistics is Proposed:

- **Each human step logs** the role it needs, when it became available, when someone took it, when it was put back or
  finished, and how many people held the role at that time. This refines the waits of D2 and D3.
- **The wait has two parts:** until someone takes the step, and until it is finished. A long first part says a role has
  too few people or nobody noticed; a long second part says the step itself is hard. Taking a step is an action of its
  own, since opening something is not yet working on it. With one person in the role nothing is shown, and the wait is
  one.
- **The changes a person makes (D11, D15)** are counted for the role they acted in.
- **The engine's name and machine leave the measurements.** Every measurement holds both today (`about.engine`), and on
  a laptop they point to its owner. No statistic groups by them.

A role held by one person still points to that person. That cannot be avoided, and the count of people in the role makes
it visible.

**D26. A forge is complete by itself, and Gaia adds up.** Decided on 23 December 2026. Each agent of a forge can be
configured to come from a different vendor, so one forge can use several subscriptions, and pay for some of its agents
per token.

- **A forge's Statistics hold everything about that forge:** its usage limits, tokens, waiting, quality and changes.
  They need nothing from Gaia, but for one line: which other forges on this machine share a subscription.
- **The limits of every subscription its agents use** stand at the top of Cost, the one that runs out first as a
  chart. Only the limits a subscription has are shown: not every one has a five-hour limit. Forges on one subscription
  each show the same limit. An agent paid per token has no limit and shows its spend there.
- **Gaia shows what can be added up over the forges:** tokens, tickets landed, agents in flight and cost, in total,
  over time and per forge. Waiting, quality and changes are not shown there.
- **Tokens lead, and cost comes second.** On a subscription money is not what runs out. Cost is one figure, and in
  Gaia also a switch of the chart.
- **Agents in flight** needs no new record: it is counted from the start and end of each launch (D9), and the launches
  that still run come from the engines.
- **A forge has a list of agent services.** Decided. An agent service is one way to run agents: a vendor's program,
  and the subscription or API key that pays for it. There can be several, also two subscriptions of one vendor. User
  sets them up in the onboarding, in the step that asks for billing today, and changes them later in the Agent
  services tab of the pipeline designer.
- **An agent only picks an agent service,** in a dropdown of its step, beside its model and effort. Nothing about
  an agent service is defined there. Decided.
- **One agent service is the one for new steps,** and also runs the pipeline agent during the onboarding. Proposed.
- **An agent service's name says what it is and never who owns it** (D25). The sign-in itself stays on each engine's
  machine: Hestia holds the list, and no key, account or address. Proposed.
- **The Forge settings page goes.** Decided. What it holds moves to the Agent services tab: the agent, its program and
  how it is paid into each agent service, and the tools, which hold for every agent, below the list.
- **Today a forge has one agent and one billing** (`PipelineAgent`, "the agent every job of the forge runs", and
  `PipelineBilling`). Each launch's run configuration will record the agent of the Pipeline, its agent service, its
  vendor and how it was paid.

**D27. Each model has a price with a period, typed in the pipeline designer.** Decided on 23 December 2026, but for
the points marked. It replaces the decision of earlier that day to keep prices in the browser. Every model has its own
price, so a cost is added up per model and is never a number of tokens times an average price.

- **User types prices in an optional tab of the pipeline designer.** The statistics decide which models it lists, not
  the Pipeline: every exact model that has tokens there, such as a subagent's.
- **Older models keep their price.** After a move from Opus 5.5 to Opus 5.6 the statistics hold both, so both need a
  price. Each has its own, and none is taken over from another version.
- **Statistics that meet a model without a price** name it and link to the Prices tab of that forge.
- **A forge shows its costs in one currency,** dollars or euros, and never in both. All its prices and costs are in
  it, and nothing is converted.
- **A price has a valid-from and a valid-to date.** Its end is set by itself, to the start of that model's next price;
  the latest price has none. A launch uses the price that held when it started, so a new price
  leaves past costs alone. Correcting an old price corrects the costs of its period.
- **A cost is always calculated when it is asked for,** and never stored. Editing a price rewrites no statistics.
- **A price is for the exact model,** such as one version of Opus, since the Pipeline's "opus" can come to mean
  another.
- **A price has five parts,** per million tokens: new input, short cache writes, long cache writes, cache reads and
  output. Claude keeps a cache write for five minutes or an hour, OpenAI for 30 minutes or 12 hours. Tokens read from
  the cache cost money although "tokens" leaves them out.
- **Hestia keeps the prices per forge and calculates the cost;** Gaia adds up the forges. Prices stand beside the
  Pipeline, not in a version of it, or a new price would look like a new Pipeline.
- **User can ask the pipeline agent to fill the prices in.** Decided. How is Proposed: it reads only the vendors'
  price lists, names its source, and proposes; nothing counts until User saves it. Those lists are in dollars, so for
  a forge that shows euros it says so and fills in nothing.
- **Forges with different currencies are never added into one amount.** Proposed. Gaia shows a total per currency, and
  its cost chart shows one currency at a time.
- **Some models charge more for a long prompt,** so the tokens are kept per prompt length and a price can have a
  second set of five parts. Proposed.
- **A total that leaves out a model without a price** is marked as incomplete. Proposed.
- **The cost a vendor reports** (D17) stays recorded, and these views do not show it. Proposed.

### Later

**D18. An experiment mark** is not added now. When experiments are designed, the mark goes on every record kind in
one go. Decided.

**D19. Full agent sessions** are not part of the statistics. Decided. On 17 December the product was not to keep them
at all; [the transcripts plan](../transcripts/plan.md) of 23 December replaces that. It keeps one transcript per
launch in Hestia, for the newest 100 tickets, and is a feature of its own.

## What forge records today

From a sweep of `apps/forge` on 17 December 2026. The Board's log is `log.jsonl`; its record kinds are in
`apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts`.

| Fact | Today | Gap for this plan |
| --- | --- | --- |
| Tokens and cost per Job | `agent-stopped`: input (with cache), cache read, output, cost, top-level calls | Per launch; cache writes apart, short and long; thinking; per exact model and prompt length; turns; API time; held time; per-tool figures |
| Tokens of a subagent | One number, without its model (`SubagentFacts.tokens` on `hestia-local`) | Per exact model and kind, like the agent's own (D17) |
| Prices | None; only the cost the vendor reports | A price per model with its period, in the forge's currency (D27) |
| Turns | Only the bound (`session-bound.json`) | Not recorded |
| Session id | Derived from tracker id and Job id, passed with `--session-id` | Not logged |
| Spec and Plan | `ticket-document-versioned`, `ticket-document-approved` | — |
| Hook points | `hook-point-entered`, `hook-point-left` | The hook point as a phase (D7) |
| Jobs | `job-launched`, `job-ended`, `job-resumed` with cause `handoff-red` | — |
| Red handoff detail | `red-handoff.json`, one per Job, overwritten | Cause, gate or check id, exit code, resume count |
| Review | `review-recorded`: findings with severity, class, outcome; rework lines | — |
| Conflicts | `merge-started` predicted conflict files; Merge agent outcome | Conflicting files and the other ticket per attempt |
| Gate items | `pipeline-step-ran`: step, gate, phase, run time, ending; subject the Board | Job, ticket, tree, place, exit code, timestamps, slot wait, red output |
| Your commits | Start and end commit of each User run in the ticket's `meta.json`, kept under refs | Pushed with the branch on forges that push |
| Configuration | Each instruction file's hash per launch (`instructions-<n>.json`), the Constitution's included; the Constitution's commit on `pipeline-applied` | The content kept by hash; the pipeline version per launch and the real model id (Proposed) |
| Ticket size | Optional `size`, XS to XXL | Required when readied |
| Phases | Planned as `stages` in the Hestia contract plan | Renamed to phases; hook-point phases |
| Gate statistics | Served in the pipeline record as `gateStatistics` since Forge 7.4 | — |
| Usage limit readings | `usage-windows.json`, the newest reading of each window | Every changed reading, with its time, on that machine only (D20) |
| Launch holds | The ticket's own present causes on the ticket; a full slot or a pause only in the running forge; `usage-limit-hit` | Start, end and cause of each hold, of the ticket or of an engine; when each engine was connected (D21) |
| Human steps | When a wait starts and ends; a sign-off names who gave it | The role, when it was taken, how many people held the role; no name (D25) |

## The artboards

Drawn on 23 December 2026 on one canvas: https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF. The figures are made up; the
prices are the vendors' list prices of that day.

| Board | Place | Question | Rests on |
| --- | --- | --- | --- |
| [Statistics](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-Main) | Gaia's rail | What do all forges spend, and how busy are they? | D9, D17, D26, D27 |
| [Cost](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-ForgeCost) | A forge's Statistics menu | Will the usage limit last, what does a ticket cost, and which stand out? | D6, D13, D17, D20, D21, D26, D27 |
| [Bottlenecks](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-ForgeBottlenecks) | A forge's Statistics menu | Which phase blocks, and on what? | D2, D3, D7, D14, D21, D22, D25 |
| [Quality](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-ForgeQuality) | A forge's Statistics menu | Which checks cost us, and what do reviews catch? | D5, D10, D14, D24 |
| [Changes](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-ForgeChanges) | A forge's Statistics menu | Did the last pipeline version help, and what is next? | D16, D17 |
| [Phases](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-PipelinePhases) | A tab of the pipeline designer: the page of today | How does a ticket travel? | D26 |
| [Agent services](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-PipelineConnections) | A tab of the pipeline designer | Which agents and subscriptions can this forge use? | D26 |
| [Prices](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-PipelinePrices) | A tab of the pipeline designer | What does each model cost, and from when? | D26, D27 |
| [Ticket cost](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-TicketCost) | The ticket panel | Why did this ticket cost this much? | D5, D6, D17 |
| [Inventory](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-Inventory) | Canvas only | What do we collect, and what is missing? | All |
| [Use cases](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-WhenWeLook) | Canvas only | When do we look at which figure? | — |
| [Screen briefs](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-Briefs) | Canvas only | What is each screen for? | — |

The states each screen can be in, on the same canvas:

- [One forge not read](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StatePartial)
- [Paid per token](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateBilling)
- [A model without a price](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StatePrices), and [the same on a forge's Cost](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateCostNoPrice)
- [Two currencies](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateCurrencies)
- [Reading](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateLoading)
- [Nothing landed yet](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateNothingLanded)
- [Too few tickets](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateFewTickets)
- [One version](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateOneVersion)
- [Still building](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateTicketRunning)
- [A price being changed](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StatePriceChange)
- [Prices proposed by the pipeline agent](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StatePriceProposal)
- [Prices of a new forge](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StatePricesFirst), where its currency is picked
- [A price being corrected](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StatePriceCorrection), here with its second set for long prompts
- [The currency being changed](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateCurrencyChange)
- [Agent services in the onboarding](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateSetupConnections), its first step
- [Adding an agent service](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateConnectionForm), the same form in the onboarding and the tab
- [Changing an agent service](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateServiceEdit), with why one cannot be removed
- [A step that picks an agent service](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateAgentStep), in the Pipeline's step dialog
- [Taking a step](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateTakeStep) on the ticket panel, for a role with more than one person
- [Several people and engines](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF#artboard-StateTeam)

Most boards show a forge with one person, so they say "waits on you". "Several people and
engines" shows roles (D25) and several engines (D21).

**Colours in the charts.** User asked for more colour on 23 December 2026.

- **Gaia's Statistics uses the colours of the phase chart,** as User asked: teal, orange, grey and green, in that
  order, for forges and for models. There they stand for a forge or a model and not for a phase. Another order puts
  grey beside teal, which is hard to tell apart. In the dark theme grey and green are close too, so a name always
  stands beside them.
- **Models on a forge's Cost view** take blue, sand, sky and brown, since the phase colours mean phases on that page.
  So one model has another colour there than in Gaia. They passed a check for colour-blind readers in both themes.
  Sand and sky are weak on white, and brown on the dark theme, so a name or a figure always stands beside them.

  | Series | Light | Dark |
  | --- | --- | --- |
  | 1, blue | `#14619c` | `#2f7fc4` |
  | 2, sand | `#d99a2b` | `#c9922e` |
  | 3, sky | `#5bb0e5` | `#52a3da` |
  | 4, brown | `#9c5a20` | `#9a5518` |

- **A fifth series** has no colour in either set: group the smallest as "Other". User does not want pink or purple.
- **Usage limits** are teal: the line, the area under it and the bars.
- **The two pipeline versions** on Changes are sand (before) and blue (after). **Ticket sizes** on Cost are five
  shades of blue.
- **Findings** on Quality are shades of teal, the colour of the review phase. "Ships a bug" has the crimson diamond of
  a failure beside its name.
- **Crimson** is never a series colour, since it means failure.
- **This is an exception to rule FC10** of the colour guidelines, which keeps identity colours for epics. The
  guidelines do not say so yet.

## Out of scope

- Working calendars and attribution rules (analysis). The figures themselves are in `data-model.md`, section 5.
- The compounding process itself, and the agents that analyse diffs.
- Experiments and their mark (D18).
- Keeping transcripts (D19), which has its own plan.

## Open risks

- **Claude Code prunes local transcripts,** after 30 days by default (`cleanupPeriodDays`). Until the transcripts plan
  is built, compounding on a local machine sees about a month.
- **Custom refs on a code host.** Whether every code host accepts and keeps the pushed kept refs (D15) is unverified.
- **Kept refs grow without bound.** Only `clear --all` removes a ticket's kept refs, so they are kept for as long as
  compounding needs them, and are never pruned.
- **The Airlock ignores dependencies.** It picks by priority, clean merges first, fewest conflicts caused, readiness
  and ticket id, or by User's accepts under merge approval (`AirlockAllocation.ts`). So the Airlock itself can land a
  dependent before its dependency, and a conflict of D12's second cause is not always User's.
- **Glossary.** "Phase" changes from "one of four stages" to "a timed span of a ticket's progress, of one of five
  kinds, a hook point being one". That is a glossary change for the build, not made now.

## Next steps

The order of building, and what is still open, are in [`README.md`](README.md).

## Sources

- The dashboards, with an inventory of what is recorded: https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF
- `docs/monorepo/hestia/plan-of-attack.md`, section 3.6: measurements and statistics.
- `.claude/.evidence/hestia-contract-direction/plan.md`, section 6.3: the ticket's stages.
- `docs/research/remote-state/remote-state-v4.html`: transient engines, code in git, Hestia without git.
- `docs/research/compounding/compounding-v2.html` and `apps/forge/docs/research/compounding/data-and-improvements.md`:
  the session digest, the configuration fingerprint, retention, experiments.
- `apps/forge/GLOSSARY.md`: Phase, Job, Red handoff, Hook point, Merge agent.
- `apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts`: the log's record kinds.
- `apps/forge/src/lib/claude-code/ClaudeCodeAdapter.ts`: the derived session id.
- `apps/forge/skills/forge-po/SKILL.md`: how the Product owner merges and orders drafts.
- `apps/forge/docs/cli.md`: dependencies settle when reviewed; the Merge queue's order.
- Claude Code monitoring docs, https://code.claude.com/docs/en/monitoring-usage: the OpenTelemetry export.
- Claude API data retention, https://platform.claude.com/docs/en/manage-claude/api-and-data-retention: conversation
  content is not retained by default.
- Claude Compliance API, https://platform.claude.com/docs/en/manage-claude/compliance-sessions: serves Claude Code
  transcripts only for Claude Enterprise sign-ins, not for API-key or Microsoft Foundry sessions.
- Claude Code settings, https://code.claude.com/docs/en/settings-reference: `cleanupPeriodDays`, 30 days by default.
- `apps/forge/src/services/hephaestus/AirlockAllocation.ts`: the Airlock's order.
- `apps/forge/docs/reference/hephaestus-api.md`: the gate statistics served since Forge 7.4.
