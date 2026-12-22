# Forge

forge runs AI coding agents on a repository's tickets and lands their verified work on the main line. Code drives each
ticket from ready to merged; agents only report, and code decides what is true and what comes next.

## Language

### Tickets and the board

**Board**:
One repository's work as one model: its **Tickets**, **Rows**, **Jobs**, **Decisions**, **Incidents** and **Log**.
_Avoid_: Tracker, project

**Ticket**:
A work item on a **Board**, held to its **Acceptance** and built from its **Brief**.
_Avoid_: Task, issue, story

**Draft ticket**:
A **Ticket** that has been filed but is not yet ready to be worked on.
_Avoid_: Draft (alone), filing draft

**Filing draft**:
A working record a **Product owner** builds **Tickets** from during an **Intake**; it is never a **Ticket** itself.
_Avoid_: Draft (alone), draft ticket

**Ready**:
To move a **Draft ticket** into the work that may start, once it has an **Acceptance** and a **Brief**.
_Avoid_: Commit, approve

**Acceptance**:
A **Ticket**'s numbered list of what must hold for its work to count as done.
_Avoid_: Acceptance criteria, test criteria, definition of done

**Brief**:
The part of a **Ticket** its **Builder** reads as the work to do; on the spec-then-plan route the approved **Plan**
takes its place.
_Avoid_: Description, role brief

**Spec**:
A **Ticket**'s document that states what is wanted and holds its **Acceptance**, written and signed off before a
**Plan**.

**Plan**:
A **Ticket**'s document, written against one approved **Spec**, that replaces its **Brief** once approved.

**Epic**:
A named collection of **Tickets** with no lifecycle of its own; its progress is the sum of its **Tickets**.
_Avoid_: Group, milestone

**Track**:
An **Epic** whose **Tickets** land together on a branch of their own and reach the **Main line** only through **Merge
to main**.
_Avoid_: Feature branch, group branch

**Main line**:
The repository's main branch, the **Target** of every **Ticket** on no **Track**.
_Avoid_: Trunk, master

**Target**:
Where a **Ticket**'s work lands: the **Main line**, or its **Track**'s branch.

**Row**:
One line of a **Board**'s progress chart, the bar a **Ticket** shows its status on.
_Avoid_: Task

**Review bar**:
A **Row** of its own in which one **Review round** of a **Ticket** runs, apart from the **Ticket**'s own **Row**.

**Reviewed**:
The status of a **Ticket** whose review passed and that has **Integrated** on its **Track** but is not yet on the
**Main line**.
_Avoid_: Done, merged

**Delivered**:
The status of a **Ticket** whose work has **Landed** on the **Main line**; done means merged.
_Avoid_: Done, closed, complete

**Hold**:
A mark on a **Ticket** that stops anything from launching on it, such as a **Park** or a stop by **User**.
_Avoid_: Ticket hold, block, pause

**Park**:
To put a **Hold** on a **Ticket** with a cause and open a **Decision** for **User**, as when work failed too often.

**Failed try**:
One **Job** on a **Ticket** that ended failed or whose review did not hold; enough of them **Park** the **Ticket**.
_Avoid_: Failed pass, failed attempt

### People and trouble

**User**:
The person running the **Board**, who readies **Tickets**, answers **Decisions** and approves what code may not
decide alone.
_Avoid_: Operator, owner

**Decision**:
A question that waits for **User**'s answer, such as a **Park** or a **Waiver**.
_Avoid_: Question, prompt

**Incident**:
Operational trouble addressed to the **Assistant**, which always ends: by the **Assistant**'s move, or else by its
default move.
_Avoid_: Alert, error

**Notice**:
A warning shown on the **Board** that nobody answers and nothing stores.
_Avoid_: Alert, incident

**Waiver**:
Dropping one **Acceptance** item, proposed by a session and granted or refused by **User** through a **Decision**.

**Finding**:
Something a **Review round** found wrong, with a severity; a low **Ticket** a **Job** files about something it noticed
is a filed finding.
_Avoid_: Issue, comment

### The pipeline

**Pipeline**:
A **Board**'s own definition of how work runs: its **Phases** with their **Steps**, **Gates**, **Prepare steps** and
**Hooks**.
_Avoid_: Workflow, process

**Phase**:
One of the **Pipeline**'s four stages, Ticket, Build, Review and Merge, each a list of **Steps**.
_Avoid_: Stage

**Step**:
One place in a **Phase** where work happens, such as the build, the review or **Approve the code**; a step can be
switched off.

**Gate**:
One named check the **Pipeline** runs on a tree, which comes out green, red or could not run.
_Avoid_: Check, checks line, test

**Gate step**:
A **Step** Hephaestus runs that places **Gates** in order and says what a red does: return the work, or halt for
**User**.

**Prepare step**:
A **Step** that sets a tree up before its **Gates** run.

**Hook**:
A **Board**'s own extra work at a **Hook point**, done by an agent, a script or a **User** sign-off, that ends yes, no
or could not run.

**Hook point**:
One of the places between **Steps** where a **Ticket** waits while its **Hooks** run.

**Pipeline version**:
One applied **Pipeline**, kept forever; the newest is the one that runs, and a **Ticket** keeps the version it was filed
under.

**Pipeline draft**:
The one editable copy of the applied **Pipeline**, which becomes the next **Pipeline version** when applied.
_Avoid_: Draft (alone)

**Pipeline setup**:
The initial stage of a **Board**'s **Pipeline**, in which **User** and the **Pipeline agent** set up its first
**Pipeline** and **Constitution**; only **User**'s apply turns it into the first **Pipeline version**. It is not a
**Phase**.
_Avoid_: Setup record, onboarding

**Constitution**:
The repository's own rules, a document on the **Main line** that agents receive as context, never as instructions.
_Avoid_: Rules file, guidelines

**Role brief**:
The instructions a **Step**'s agent reads for its **Role**: the **Board**'s own copy on the **Main line**, else forge's
installed default.
_Avoid_: Brief, installed brief, prompt

### Jobs, sessions and roles

**Job**:
The **Board**'s unit of work: one run of a kind of work on a **Ticket** or the **Board**, such as a build, a review or
a merge.
_Avoid_: Task, run, dispatch

**Role**:
What an agent is in a **Job**, such as **Builder** or **Reviewer**, which fixes what it may do.
_Avoid_: Job kind, persona

**Agent**:
An AI coding session launched for a **Job**, running one **Role**.
_Avoid_: Bot, worker

**Session**:
One conversation with the vendor's agent CLI; a **Session** can outlive a **Job**, as when a build sent back by review
is resumed.
_Avoid_: Agent (when the conversation itself matters), chat

**Attempt**:
One fresh try at building a **Ticket**; a **Resume** continues an **Attempt**, a fresh agent starts the next.
_Avoid_: Retry

**Resume**:
Carrying on a stopped **Job**'s **Session** in a new launch, as opposed to starting a fresh **Job**.
_Avoid_: Restart, retry

**Builder**:
The **Role** that does a **Ticket**'s work in its own checkout and reports.
_Avoid_: Developer, coder, fixer

**Reviewer**:
The **Role** that reviews a **Ticket**'s change independently, judges each **Acceptance** item and fixes its own
**Findings**.

**Re-reviewer**:
A fresh **Reviewer** that runs a further **Review round** when the review's own fixes, or a conflict resolution in the
**Airlock**, changed more than the **Pipeline** allows unreviewed.
_Avoid_: Second reviewer

**Worker**:
A **Builder** or **Reviewer**, the **Roles** that work on a **Ticket**'s code under the same **Bouncer** rules.

**Last worker**:
The **Worker** whose **Job** on a **Ticket** ended most recently, who fixes that **Ticket**'s conflicts and red
**Gates** in the **Airlock**.

**Product owner**:
The **Role** that files **Tickets** with **User** through an **Intake**.
_Avoid_: PO agent

**Intake**:
A **Product owner**'s filing conversation, which ends by submitting its **Draft tickets** for **User**'s review.

**Pipeline agent**:
The **Role** that designs a repository's **Pipeline** and **Constitution** with **User** and files no **Ticket**.

**Assistant**:
The one long-lived agent session of a **Board** that takes **Incidents** before **User** does; it writes no code.
_Avoid_: Orchestrator

**Review round**:
One review of a **Ticket**, numbered on its **Review bar**.
_Avoid_: Review pass

**Report**:
The structured result a session leaves when it ends, a claim that **Customs** checks and nobody believes as is.
_Avoid_: Summary, handover note

**Handoff**:
The moment a session ends and Hephaestus verifies what it left.
_Avoid_: Handover

**Red handoff**:
A **Handoff** whose **Gate** or **Customs** check went red, after which the same **Session** is resumed to fix it.

**Launch slot**:
Room for one more build or review **Job** under the **Board**'s limit on **Jobs** at once.
_Avoid_: Slot (alone), dispatch capacity

**Turn bound**:
The number of turns a **Step**'s or **Hook**'s agent may spend before it is asked to **Wind down**.
_Avoid_: Call budget

**Wind down**:
Asking a session to finish its work and report.

### Hephaestus and its parts

**Forge**:
**Hephaestus** and **Talos** together: the program that runs a **Board**'s **Pipeline** and its **Agents**. Hestia,
which stores the **Board**, and the application through which **User** works, are programs of their own.
_Avoid_: Engine

**Hephaestus**:
The one long-running process per **Board** that launches, stops and lands every **Job**; everything else only records
facts.
_Avoid_: Daemon, server, orchestrator

**Pass**:
One turn of **Hephaestus**'s loop: observe, change the **Board** in one write, run the **Playbook**, then act.
_Avoid_: Tick, cycle, review pass

**Playbook**:
The pure policy that derives from the **Board** and what a **Pass** observed what runs next.
_Avoid_: Scheduler, dispatcher

**Customs**:
The checks that verify what a session left against git and the **Ticket** instead of believing its **Report**.
_Avoid_: Validation, verification step

**Hatch**:
The request channel through which a confined session asks **Hephaestus** for something and reads the reply.
_Avoid_: Mailbox, inbox

**Bouncer**:
The table that judges each **Hatch** request against the **Role** of the **Job** that sent it.
_Avoid_: Permission check, guard

**Relayed command**:
A **Verb** run inside a **Job** that travels through its **Hatch** and that **Hephaestus** applies.

**Verb**:
One forge command a person types, such as readying a **Ticket**.
_Avoid_: Subcommand

**Hephaestus lock**:
The numbered record that says which **Hephaestus** owns a **Board**, so only one ever does.

**Regrouping**:
What a starting **Hephaestus** does before its first **Pass**: reconnect to **Talos**, catch up on each **Job**, and
clean up what died.
_Avoid_: Recovery

**Restart**:
The checked replacement of **Hephaestus** by a successor on the code on disk, which touches no running agent.
_Avoid_: Reload, resume

**Install hold**:
The state in which a **Hephaestus** launches and resumes nothing because forge's installed version changed under it,
until a **Restart**.
_Avoid_: Hold (alone)

**Talos**:
The **Board**'s one detached supervisor that runs every agent and every **Gate** line, records each, and outlives
**Hephaestus**.
_Avoid_: Watcher, runner

**Supervision lease**:
How long **Talos** lets agents run without a **Hephaestus** making progress before it winds them down.

### Landing work

**Airlock**:
The one-at-a-time door into a **Target**: it merges the **Target** into a **Ticket**'s branch, gates the **Merged
tree** and lands only if the **Target** has not moved.
_Avoid_: Merge queue, merger

**Airlock slot**:
The one place per **Target** in its **Airlock**, held by the **Merge job** going through it.
_Avoid_: Slot (alone)

**Merge queue**:
The **Tickets** whose review passed, waiting per **Target** for the **Airlock**; a queued **Ticket** is still in
review.
_Avoid_: Airlock

**Approve the code**:
An optional **Step** in which **User** signs off a **Ticket**'s code in the **Merge queue**; the order of approving is
the order of merging.

**Merge job**:
A **Job** with no agent of its own that carries one **Ticket** through the **Airlock**.

**Merge agent**:
The **Last worker**, brought back inside the **Airlock** to resolve a conflict or fix a red **Merged tree**.

**Merged tree**:
The tree a **Target** would receive, its tip merged with the **Ticket**'s branch; the **Airlock** gates this, not the
branch.

**Landing**:
Moving a gated commit onto its **Target**, which either **Lands** on the **Main line** or **Integrates** on a **Track**.
_Avoid_: Merge, deploy

**Landed**:
The outcome of a **Landing** on the **Main line**, which makes a **Ticket** **Delivered**.
_Avoid_: Merged, shipped

**Integrated**:
The outcome of a **Landing** on a **Track**'s branch, which leaves a **Ticket** **Reviewed** until its **Track** merges
to main.
_Avoid_: Landed

**Bring-up**:
A **Job** **User** asks for before **Approve the code**, in which the **Last worker** brings a **Ticket**'s branch up
to date with the **Main line**.
_Avoid_: Rebase, refresh

**Line merge**:
**Hephaestus**'s merge of the **Main line**'s tip into the checkout of a **Ticket** that moves work between a **Track**
and the **Main line**.

**Bring main in**:
**User**'s command that files a **Ticket** whose build brings the **Main line** into a **Track** through a **Line
merge**.
_Avoid_: Refresh, sync

**Merge to main**:
**User**'s command that files the **Ticket** whose **Landing** on the **Main line** delivers every **Ticket** of a
**Track**.

**Frozen track**:
A **Track** with an open **Merge to main** **Ticket**, on which nothing joins, reopens or lands until that **Ticket**
settles.

**Constitution commit**:
The **Job** that commits the **Board**'s changed documents, such as the **Constitution**, to the **Main line** through
its **Airlock**; it has no agent and no **Gate**.

### Ports and connectors

**Port**:
A capability the **Forge** calls and owns, named for what it does, never for a vendor or platform: the operating
system, the agent, the store. An **Adapter** answers it inside the **Forge**, as part of the
**Forge**'s own work.
_Avoid_: Plug-in, integration

**Adapter**:
One implementation of a **Port** for one outside thing, such as Claude Code for the agent or local files for
the store; it runs inside the program that owns the **Port**.
_Avoid_: Driver, provider

**Connector**:
An independent program that links an outside system, such as Jira, to a **Board**: it calls Hestia, writes data only,
never commands a **Forge**, and a **Board** works the same without one.
_Avoid_: Plug-in, integration, Adapter

**Code host**:
The service that holds the repository's origin and its pull requests, such as GitHub or GitLab.
_Avoid_: Git host, git provider, code origin, remote
