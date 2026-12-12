---
title: Designing an agentic software factory
deck: My moving ideal of a factory: an orchestrated workflow in which a deterministic loop runs the process, agents do the work and gates decide what moves on.
eyebrow: Part 1: the concept
author: Alex de Mulder
date: 12 December 2026
---

An agentic software factory is an orchestrated workflow, integrated in the company landscape, that governs how a team works and keeps humans in the loop. It is more than a ticket-to-code pipeline: a deterministic **Workflow Loop** runs the process, agents do the work inside it, and gates the agents cannot skip decide what moves on. [[1]]

This post is my ideal of such a factory, and the ideal moves: it changes as I learn, and this is where it stands on 12 December 2026. The next post is about foundry, the software that runs its first stages today: one factory, for one owner, on one machine, moving toward this ideal.

::: note
**How to read this.** The concept is written as a paper you can click through: walk a ticket through a pipeline, break a gate, select a part of a diagram. An earlier post of 21 November 2026 covered the same ground three weeks before; this one stands alone. [[4]]
:::


## 1. Why a workflow management system

A company runs on a number of workflows, and AI changes what each of them needs from its tooling. [[1]]

- **Business analysis.** The vision and strategy are researched and translated into implementable products and features.
- **Software development lifecycle.** Building features, monitoring, architecture.
- **Product design.** User research, mockups, visual design, flow design, content.
- **Measure, monitor and analyse.** Decide what to measure in the user-facing parts of the company, how to analyse it, and feed the results back into descriptions of work.

With the advent of AI, a company needs a workflow management system that covers five bases. Select a base to see where the factory picks it up.

::: widget five-bases wide kind=selector
The five bases a workflow management system has to cover, and where this post picks each one up.

### Empowers employees
@tag: People
Personal dashboards show each person what needs their attention. Specs and plans are co-created by a person and an agent, and a person signs them off (chapters 3 and 4).

### Robust against user error and technical issues
@tag: Robustness
A deterministic Workflow Loop runs the process, and gates the agent cannot skip decide what moves on (chapters 3, 5 and 6). The factory itself is software, so a crash is a bug and should be fixed. A machine can be lost without losing a ticket, because the state lives in the factory state and the code on the code host. The factory also needs monitoring of its own, including burn rates of tokens and credits.

### Agentic AI where it adds value
@tag: Agents
Agents work inside phases, and people sign off (chapter 4). Team members work with phases, sign-offs and a dashboard. They do not manage agents, prompts or models.

### Iterative improvements for the whole company
@tag: Compounding
The factory measures its own finished work and turns what it finds into proposed improvements. A person decides which are applied (chapter 7).

### Governance of AI tooling
@tag: Governance
Governance is configured above the factory: which models and tools are allowed, cost limits, audit trails, contracts with model providers, or hosting local models. No part of the factory decides it. The machines only claim work.
:::

## 2. What an agentic software factory is

> An agentic software factory is an orchestrated workflow, integrated in the company landscape. It guides people in the workflows and connects services, and its boundaries are systems the company owns.

Three things make it more than a ticket-to-code pipeline: [[1]]

1. It governs the team workflow as a first-class citizen.
2. It abstracts the agentic parts.
3. It defines a process that keeps humans in the loop.

**What "abstracts" means.** Team members work with phases, sign-offs and a dashboard, and never manage agents, prompts or models themselves. The exception is the human-in-the-loop phases. There a person can spar with an agent, and during human review a developer can use agentic coding to get to the result they want. All other agents are run by the factory machine, following the workflow and delivering commits or artifacts.

**One factory per repository, and so usually per team.** The scope of a software factory can be drawn at any range. In this post a factory serves one repository. Most teams work in one repository, or a monorepo, so a team usually has one factory. A team with five repositories has five, each with its own pipeline, stack and constitution, and one dashboard over all of them. A configured factory can be added to or removed from any layer of the company's setup without anything breaking.

**The word "factory".** It does not fit the more business-oriented workflows well. This post still uses it as the umbrella term for those too. Read "agentic software factory" and "orchestrated agentic workflow" as the same thing. The rest of this post uses the software development workflow to illustrate the concept.

## 3. The moving parts

Factory machines each run a Workflow Loop and claim ready work from the factory state. Nothing assigns it. The factory state is a data service that owns the factory's data: it answers queries on it, keeps its history and measurements, streams every change, and forwards between the interface and the machines. The workflow's rules stay in the loop on each machine. Select a part to read what it is and what it does. [[1]]

::: widget factory-parts wide
Machines claim work from the factory state; nothing assigns it. The interface never talks to a machine directly. The dashed parts are optional.

### Workflow Loop
@id: workflow-loop
**Code: a state machine with steps and hooks, configured by the team and the organization.** It runs the process deterministically. Its steps and transitions are code and never a model's decision, while the agents working inside a step stay non-deterministic. It holds the workflow's rules, runs the gates and does all the git work, and it writes what it decides to the factory state.

### Factory state
@id: factory-state
**A data service, one per factory, that owns the factory's data, with one configurable storage adapter behind it: files on disk, or a database.** It knows the data's models and answers queries close to the data, keeps the history of every change and the measurements compounding needs, streams every change as events, and forwards commands and live sessions between the interface and the machines. It never decides what a command means or whether it is allowed. Keeping the rules out of it keeps it small and slow to change, and a loop can restart or update without taking the state, or anyone's view of it, down.

### Factory machine
@id: factory-machine
**A machine that runs a factory's Workflow Loop and its supervisor.** It claims ready stages when it has room and spins up subagents, parallelized to the capacity of the hardware. Machines can run in the cloud, on a developer's laptop, anywhere.

### Subagents
@id: subagents
**The agents that do the work inside a phase.** The Workflow Loop spins them up where needed. They deliver commits or artifacts. The Workflow Loop, not the agents, decides when a phase is done.

### Agent bridge
@id: agent-bridge
**A narrow tool the loop hands to each agent it starts.** It carries an agent's requests to its loop and offers only what that agent's role may ask. An agent has no way to start or stop anything.

### Personal dashboard
@id: personal-dashboard
**One view per team member, in the factory's interface.** It shows each person what needs their attention, like a personal TODO list: a spec to refine, a plan to sign off, a review to do. People act on the factory only here. Slack or Teams notifications are possible too.

### Company systems
@id: company-systems
**Jira, Azure DevOps, Confluence, or any other source of data.** A connector, through triggers or polling, is a client of the factory state: it writes each item into an inbox the state server keeps. Each item carries its origin: the source system and its key there. They are the factory's boundaries.

### Code host
@id: code-host
**Where code moves between machines.** A ticket's branch leaves a machine only by a push to the code host. No machine reads another machine's disk. A merge is done when the code host has it.

### Other machines
@id: other-machines
**More capacity, when the team needs it.** Every machine runs the same loop. A machine claims only when it has a free slot, so the machines with room take the ready work.

### Scaler
@id: scaler
**Something that starts and stops machines on the amount of ready work.** It adds capacity and assigns nothing. It is optional, and it is a proposal that is not confirmed: the concept works without it, with machines added by hand.
:::

### Claims: how machines share the work

An earlier version of this concept put a fleet manager in the cloud to balance load over the machines. Designing it for foundry showed that it is not needed. [[2]] [[3]]

A machine with room claims one stage of a ticket: an agentic step and the gates after it, since a failing gate must be able to call the agent back. The claim ends where no agent can be called again: at a wait for a person, or at the handoff to the next agentic stage.

- **A claim is a lease.** The holder renews it while the agent or its gates run. A lease that runs out shows the stage as needing a person.
- **The first claim wins.** The state server settles a race. Machines claim only when they have a free slot, which spreads the load without a balancer.
- **Waiting holds nothing.** A ticket waiting on a person, for a review, an approval or an answer, is state, not work. It holds no machine and no slot.
- **A stage gets what it needs from the state.** The pipeline declares the artifacts each stage reads and writes. Whichever machine claims a stage gets them from the factory state, and the ticket's code from the code host.

::: widget claim-walk wide kind=selector layout=rail
One ticket, stage by stage. Select a stage to see what holds a claim on it.

### Spec
@tag: A person and an agent
An interactive session. The machine that runs the agent holds the claim while the conversation runs. The person talks to it through the interface, and the factory state forwards both ways.

### Sign-off
@tag: A person
No claim, no machine, no slot. The ticket is state that waits. It can wait for days and cost nothing.

### Build and its gates
@tag: Machine A
Machine A had a free slot and claimed first. The claim covers the builder and the gates after it: a red gate calls the same agent back on the same machine. When the gates are green, the branch is pushed to the code host and the claim is released.

### A question
@tag: A person
The builder may stop on a question instead. It leaves a continuation record and the claim ends. Nothing runs until the person answers.

### Review and its gates
@tag: Machine B
Another machine may claim the next stage. It fetches the branch from the code host and the stage's artifacts from the factory state. That fetch is the cost of claiming per stage.

### Merge
@tag: Any machine
The loop that claims the merge gates the merged result, then pushes. The push fails if the main line moved in the meantime, and the landing starts again.
:::

### The interface reads the state; commands need a loop

The interface always shows the factory's state, from the stored state and its stream of changes, even with no machine running. A command needs the workflow's rules, so it needs a running loop. With no loop connected the interface says so, shows the state as of the last loop with its running work marked accordingly, switches every action off and says why. It offers to start a loop, ideally on the person's own machine. Nothing is queued: a command is never accepted to be applied later. Every change a person makes shows a clear loading state while it is being made, and a modal with an explanation when it takes longer than two seconds. [[1]]

Some work is a conversation between a person and an agent: intake, co-creating a spec or a plan, editing a document, setting up the pipeline. Those sessions are essential, and the agent may run on any machine. Machines only dial out, so the interface cannot reach one. The state server forwards: the agent's output goes to the session's channel, and the person's input comes back the same way. The conversation is kept, what the person wrote and what the agent answered; the agent's transcript is not.

### Waiting on a person: the continuation record

An agent that stops on a question may be continued by another machine, hours later, after a person answers. Its session stays on the machine it ran on, which may be gone by then. So the question and what led to it become state: a continuation record. It holds the question and why it matters, the options weighed, what the agent read and concluded, and the commit it researched against. When the person answers, the next session first writes the answer into the spec, ticket or plan it belongs to, then compares the recorded commit with the main line and checks again only what changed. [[1]]

### One machine is the same shape as many

A developer's laptop runs the same parts as the cloud: the state server, bound to the laptop and writing to disk, a loop, and its supervisor. Local or remote is a configuration, not a different system. Where the state server runs and what it writes to are independent choices: files on disk are a storage adapter like a database.

In the cloud, machines started on demand prove who they are by the platform's workload identity, and the state server sits in a private network. The network alone is never trusted, because agents run code a model wrote inside it. Every connection carries a machine's token, and an agent gets none.

**Where machines run.** In the cloud they are easier to manage from the company's point of view. One machine, a VPS or an EC2 instance for example, can run two to four agents depending on its CPU cores, with one core reserved for the Workflow Loop. So the team adds machines when more developers want to start features. [[1]]

::: widget machine-capacity
Plain arithmetic on the paper's rule of thumb: two to four agents per machine, and one core kept for the Workflow Loop.
:::

**Who defines the workflow.** The organization provides the boundaries, or the workflow itself. Depending on how much control it hands to the teams, a team can modify more or less of the workflow. This is an access control question more than a system question.

## 4. The Workflow Loop, phase by phase

In the example workflow a feature moves through six phases: spec, plan, build, agent review, human review and merge. Each part of the flow is configurable. Agents do the work, people co-create and sign off, and the Workflow Loop executes every phase and decides when it is done. Each agentic phase is one or more claimed stages. A phase that waits on a team member holds no machine. [[1]]

How much of that a team switches on is configuration. Below are three mock pipelines on the same loop, from hands-off to a plan phase with sign-offs. Pick one and walk a ticket through it. You play the person: the flow stops at you wherever the pipeline needs one.

::: widget pipeline-flows full
Three mock pipelines on the same loop. They are examples, not the configuration of any product.

### Hands-off
@kind: example
@key: hands-off
@done: Merged. After your first sentence, no person was needed.
You say what you want. Agents make the tickets, build and review, and the loop checks every step.

### With approvals
@kind: example
@key: approvals
@done: Merged. You approved the tickets and the code. The loop did the rest.
The same flow with two moments for a person: approve the tickets before the build, and review the code before the merge.

### With a plan
@kind: example
@key: plan
@done: Merged. Three sign-offs are on record: the tickets, the plan and the code.
A plan phase comes between ticket and build: a planning agent drafts the technical design with a developer, who signs it off.

### Describe
@actor: person
@in: hands-off, approvals, plan
@card: you say what you want
@button: Describe the work
@waiting: Tell the system what you want built.
You described the work.

### Tickets
@actor: agent
@in: hands-off, approvals, plan
@card: an agent writes them
An agent turns your description into tickets with acceptance criteria.

### Ticket approval
@actor: person
@in: approvals, plan
@card: you check the tickets
@button: Approve the tickets
@waiting: Are these the right tickets?
You approved the tickets. The loop stores the approval.

### Plan
@actor: person
@in: plan
@card: you and a planning agent
@button: Sign off the plan
@waiting: A planning agent drafted the technical design with you. It needs your sign-off.
You signed off the plan. The loop stores the sign-off.

### Build
@actor: agent
@in: hands-off, approvals, plan
@card: agents write the code
@gate: The loop runs the gates on the build: green.
Agents build what the ticket describes.

### AI review
@actor: agent
@in: hands-off, approvals, plan
@card: a fresh agent
@gate: The loop runs the gates again after the review: green.
A fresh agent reviews the code and addresses what it finds.

### Code review
@actor: person
@in: approvals, plan
@card: you read the code
@button: Approve the code
@waiting: The code passed the gates and the AI review. Now it needs your review.
You approved the code.

### Merge slot
@actor: loop
@in: hands-off, approvals, plan
@card: one ticket at a time
@gate: The loop runs the gates on the merged result: green.
The ticket takes the merge slot. The loop merges main in.

### Merged
@actor: done
@in: hands-off, approvals, plan
@card: the work has landed
:::

### Intake: what arrives from the ticketing system

Tickets contain the business requirements. What the factory does with a ticket depends on what sits upstream.

- **With a business analysis and design workflow upstream,** the ticket is assumed to fit the factory's input requirements. If that workflow delivers specs, business analysis signs them off. An optional intake agent processes the spec to the software team's own standards, such as a format or acceptance criteria.
- **Without one, option 1:** an agentic intake form. An agent goes back and forth with the business on the requirements, analyses edge cases, and delivers a business spec with business sign-off. It is an interactive session, forwarded by the factory state to whichever machine runs the agent.
- **Without one, option 2:** the Workflow Loop ingests the ticket and the design, and alerts one or more team members to refine it and review the spec.

What a ticket needs before it enters is a definition-of-ready question. A ticket labelled as a backend job does not need a design, for example. Once a ticket is labelled ready, it becomes input for the factory. By default one outside ticket becomes one factory ticket.

### Spec and plan

A spec is a co-creation between a human and an agent. MCP servers can expose relevant company resources, such as product databases, and a knowledge graph or RAG can let agents search the company documentation. The spec is reviewed and signed off, and the sign-off is stored for traceability.

Once the spec is signed off, the Workflow Loop notifies a developer that a plan is needed; when exactly depends on the team's workflow. Developer and planning agent work out a technical design from the signed-off spec, the constitution and the architecture guardrails. The developer who co-created the plan signs it off.

**The constitution.** Similar to Spec Kit, the constitution holds the ground rules of the repository: the stack, the way of working, the definition of done. It is an input to planning and building, and one of the things compounding can improve.

### Build and agent review

The agents build what the plan describes, from the spec, the plan, the constitution, the architecture guidelines and the repository.

Then the Workflow Loop merges main into the branch, and an adversarial reviewer does a first pass over the code and addresses the findings. If the reviewer itself changed more than a configurable number of lines, 500 for example, that can trigger a re-review.

### Human review and merge

If the workflow asks for a human review, there are two ways to do it. With a **pull request**, the factory opens it, the team reviews there, and CI runs in the pull request environment. With **IDE and dashboard**, the developer reviews in their IDE and approves in the dashboard. Which way it works must be configurable, so it fits the team. Either way the approval reaches the factory through the interface or the code host, never through an agent's tool.

Merging is either left to the version control system or orchestrated by the Workflow Loop. Either way it is guarded by the loop's gates and the repository's CI. Hooks keep agents from modifying CI to get through it.

## 5. Gates: the checks the agent cannot skip

At fixed points in the process the work has to pass the gates, and the agent is not trusted to run them itself. Gates are part of the agent's harness, but the Workflow Loop runs them, and only when they pass does the task move to the next phase. [[1]]

Gates are things like the compiler and typechecker, the linter, unit, integration and end-to-end tests, architecture tests, security scanning and SonarQube.

::: widget gate-bench
What happens when a gate fails. Press the buttons to play the outcomes of one gate run.
:::

**Where gates run.** In the build workspace when the agents finish, again after the latest main is merged in before review, after the review changes, and on the merged result right before it lands. Spec and plan have no gates of their own beyond the definition of ready and the sign-offs.

**Gates and claims.** The gates after an agentic step belong to the same claim as the step, on the same machine, so a red gate can call the agent back. A gate out of retries releases the claim with an incident, never silently.

**Trust between machines.** An agent's report is only its word until a loop has checked it, and only a loop turns it into state. A loop's verdict is trusted, as the factory's own code. What may not be trusted is the agent, not the machine: a deterministic gate pass, run by the loop, is trusted wherever it runs.

## 6. Fitting into the company's systems

The factory lives next to the ticketing system, the wiki and the codebase. Under every integration option sits one question: is Jira a report-out of the factory's state, or is it the actual state of the system? Letting Jira dictate the workflow has a downside: moving a ticket that is not done into the review lane could lead to user error. [[1]]

The paper's answer: **the ticketing board is an event source for input.** A ticket is selected by a filter, by a swimlane, or by whatever works for the team, and the selected ticket triggers the intake flow. A connector files it with the factory state, keyed by its origin, so the same ticket never starts a second intake. From then on the factory holds the actual state, as a shadow of the ticket, and feeds updates back one way only: from the factory to the board.

A connector is a client of the factory state that writes its inbox. Two questions here are open in the concept: what happens when an outside ticket changes after its intake ran, and where the credential for the outside system lives.

### Hooks: the Workflow Loop moves the ticket

The Workflow Loop has hooks at fixed points in the workflow. At each one it can change the state of the ticket, so the board shows where the work is without anyone moving it by hand.

| Hook | Fires when |
| --- | --- |
| In development | The plan is signed off and the agents start building |
| In agent review | The build is done and the adversarial reviewer takes its pass |
| Ready for user review | The gates are green and the pull request waits for a team member |
| Ready for merge | The team member has approved and the final gates run |
| Done | The work is merged |

Which hooks are active, and which state each one sets, is part of the configuration, so the hooks can follow each team's own board. The hooks only write. A lane moved by hand is not read back as an instruction.

### Add or remove at any layer

A layer is any part of how the factory is set up. Adding or removing a factory in any of these places should not break any existing structure or require changes to it. The factory is a process, and the process works with the tools that are available.

::: widget layers wide kind=selector
Five layers, each with and without the company system. The factory in the middle stays the same.

### Ticketing
@tag: Layer
**With:** Jira or Azure DevOps is the event source. The factory keeps a shadow of the ticket and writes its state back one way, through the hooks. **Without:** work is described in the factory's own intake. Foundry, the subject of the next post, runs this way today.

### Code host
@tag: Layer
**With:** the factory opens a pull request, CI runs there, and a trigger from GitHub or GitLab tells the loop about the merge. **Without:** the work stays local, and the Workflow Loop runs the gates itself.

### Documentation
@tag: Layer
**With:** the factory writes documentation that follows the company's guidelines to Confluence or a published wiki. **Without:** the factory writes no documentation outside the repository.

### Chat
@tag: Layer
**With:** notifications also go to Slack or Teams. **Without:** notifications and the personal TODO list land in the personal dashboard.

### Cloud machines
@tag: Layer
**With:** the state server runs in a private network, and machines in the cloud claim stages from it. **Without:** one machine runs the same parts: the state server on loopback writing to disk, a loop and its supervisor.
:::

### Boundaries between teams

The boundaries of a team's factory are defined in the company's own systems. Factories of different teams should not communicate with each other. This isolates them and keeps them maintainable, and it is what lets a configured factory be added or removed without anything breaking. Each factory has its own factory state; no state server spans teams.

::: widget team-boundaries wide
Factories never talk to each other. Work that crosses teams flows as it does today: each team gets its own tickets, and each team's factory picks up its own.
:::

## 7. Compounding: how the factory improves

Compounding is the factory learning from its own past work. It measures finished features and sessions, and turns what it finds into proposed improvements. A person decides which of them are applied. [[1]]

::: widget compounding-loop wide
Compounding proposes, a human decides. The loop closes when the next features run on the improved factory and become case studies in turn. The order of steps 3 to 5 is one reading. An experiment is optional, and compounding can also work from the data alone.

### 1. Finished work
@id: finished-work
Finished features and sessions are measured, and past features serve as case studies.

### 2. Measure
@id: measure
Deterministic checks on past sessions and build statistics, plus agentic analysis of each feature. The lists below name the metrics.

### 3. Propose improvements
@id: propose
To the constitution, the agent briefs, the gates, the skills, model selection and more. The levers are listed below.

### 4. Experiment (optional)
@id: experiment
Re-run a past feature in isolation under a changed configuration, old against new. An experiment is a tool to use when wanted, not a required step.

### 5. A human decides
@id: decide
Nothing is applied automatically. Automatic application can lead to recursive overfitting on bad practice.

### 6. Improved factory
@id: improved
The next features run on the new configuration. The elements the team controls are versioned, and every compounded modification leaves an audit trail.
:::

**What to measure.** Compounding runs on custom metrics, of two kinds. Deterministic checks on past sessions and build statistics: [anti-slop](https://github.com/dmmulroy/anti-slop) checks, lines of comments added, the number of times the gates failed, the amount of rework in agentic reviews and by humans, tokens used per phase, the duration of the gates, and code coverage by feature. And agentic analysis of each feature the loop processes: test quality per criteria, adherence to the coding conventions, and code complexity. The factory state keeps the plain measurements as they happen, and a statistic is a query over them, so a metric added later also covers past work.

**What can be improved.** The agent briefs for spec, plan, build and review; the guidance agents read, such as the constitution, `agents.md` or `claude.md`, skills and docs; architecture descriptions; model selection and effort; the gates and CI; and the codebase and platform themselves.

**Two rules.** Compounding runs periodically, by itself, on a reminder or when a user triggers it. And its outcomes are never applied automatically. Who approves an improvement depends on the team's way of working and on company policy.

**Experiments on past features.** Take a delivered feature, change a parameter, re-run it in isolation, and compare old against new. The comparison is judged both on the metrics and by a person.

## Sources

1. *Agentic Software Factory: Structured Whitepaper v2*, the concept document by Alex de Mulder, 12 December 2026. [claude.ai/artifact/W6nLUqAF5UsteDbwB9vWnM](https://claude.ai/artifact/W6nLUqAF5UsteDbwB9vWnM)
2. *Agentic Software Factory: Structured Whitepaper*, the first version of the concept document, 20 November 2026. [claude.ai/artifact/AjfAP5hJDYQrZT8dcAcbKc](https://claude.ai/artifact/AjfAP5hJDYQrZT8dcAcbKc)
3. *Shared state and many machines*, versions 2, 3 and 4: `docs/research/remote-state/` in [github.com/AlexDM0/foundry](https://github.com/AlexDM0/foundry). Version 1: `apps/forge/docs/research/remote-state/findings.md`, same repository.
4. *The agentic software factory*, the first post, 21 November 2026.
