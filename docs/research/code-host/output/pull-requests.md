---
title: Pull requests and the code host
deck: A feature design for landing forge's work through pull requests on GitHub or GitLab, so a team reviews and merges the factory's output the way it already works.
author: Draft for Alex de Mulder
date: a living document, kept current as the design moves
---

Forge builds a ticket, reviews it and lands it on the main line by itself. Many teams do not let anything reach main that way: their code goes through a pull request, a colleague approves it, and the code host's CI checks it. This feature lets forge work inside that habit. A ticket can land through a pull request on GitHub or GitLab, as an official flow that ships with forge, while local work without any host stays the default. Nothing on this page is built yet.

::: note
**How to read this.** This page explains how the feature works, with pictures: what it is, how a ticket travels, how it is set up and what happens when something goes wrong. Every decision behind it is numbered `#1` to `#63` in `plan.md` beside this folder, marked Decided, Proposed, Postponed or Cut; the page cites one as `#n` where it rests on it. Why each was taken, and the facts checked about the hosts with their sources, are in `history.md`.
:::

## 1. What the feature is

**The problem.** Today forge lands a ticket with a fast-forward of the main checkout on the machine it runs on. Git never leaves that machine. A team that protects its main branch, wants a person to approve every change, or relies on its CI, has no way to put forge's work through that process.

**What changes.**

- A board can choose to **land through a pull request**. Forge then opens a pull request for each ticket, and the ticket is done when the code host says it is merged.
- A board that stays local can **push to origin** after each landing, so a team shares one main line without pull requests.
- Forge talks to the code host **as a bot of its own**, so the people on the team can review and approve its work.
- **Who merges stays a choice of the board**: forge's Airlock, or User after reviewing.

**What stays the same.** A board with no origin works exactly as today. Building, reviewing and gating a ticket do not change; only the last step, how the work reaches main, does. The default for a new board is still the Airlock landing locally (#5).

**Not part of this feature.** Running several forges for one repository, managing a team in Gaia, waiting on the host's own CI, connectors such as Jira, and hosts other than GitHub and GitLab. Chapter 12 lists them.

## 2. What this builds on

Everything a reader needs from the rest of forge's design, in one place.

**Forge today.** A board's forge builds a ticket, reviews it, and lands it with its Airlock: one merge at a time per target, main merged into the ticket's branch, the merge gates run on that tree, and the main checkout fast-forwarded only if main has not moved. Git never leaves the machine: forge makes no fetch and no push. Where User approves the code, a ticket waits at **Approve the code** in the merge queue until User signs it off in Gaia. The review already merges main into the branch before its reviewer starts (the *catch-up*), and **Bring-up** is User's "bring this branch up to date first", which merges main in again and runs the gates.

**Three applications.**

- **Forge**: Hephaestus and Talos together, the program that runs the pipeline and its agents.
- **Hestia**: one per repository, a data service. It stores the repository's state, streams its changes as events, and relays commands between Gaia and the forges. It holds no state machine, no rules and no git.
- **Gaia**: the window User works through. It shows what Hestia holds and passes every change User makes to a forge as a relayed command; it writes nothing itself.

**Hestia's rules this design relies on.**

- Each kind of record has one writer.
- A program outside forge that links another system, a **connector**, writes data only: requests for new tickets and external references. It never sends a forge a command.
- An **external reference** only says "this ticket is known over there"; nothing behaves differently because of it.
- Hestia has no authentication or roles yet.

**A ticket in Hestia.** A ticket has its identity and metadata, a **git part** (branch, base, commits), and an append-only list of **stages**: `ticketing`, `building`, `reviewing` and `merging`, one entry per pass, each with its start, end, outcome (such as `built`, `failed`, `approved`, `returned`, `merged`, `abandoned`), its jobs and a `data` field of its own. From these facts the forge derives the ticket's **state**: its status, whom it waits on, the commands it accepts and its place in the launch order. The state is stored, so Gaia can show a board while no forge runs. Approvals and sign-offs are records of their own.

**Several machines, later.** When several forges work for one repository, a forge claims one stage at a time and releases the claim while the ticket waits for someone. A merge counts as done when origin has it.

## 3. Four ways to land

Two settings of the pipeline's merge part decide how a ticket lands: who approves the code, and whether landing goes through a pull request. Together they give four combinations.

::: widget combinations wide kind=selector
Select a combination. The two local ones are what forge does today, with the push to origin added.

### Airlock only, local
**As today.** The Airlock merges main into the ticket's branch, runs the merge gates and lands. With "Push to origin" on, which is the default, the push is the landing: a fast-forward that origin refuses if main moved, which starts the landing again.

### User approves, local
**As today.** The review merges main in before it hands off. The ticket waits at Approve the code; User signs off in Gaia, and the Airlock lands as above.

### Airlock only, pull request
**Forge opens and merges the pull request.** The Airlock merges main into the branch, runs its merge gates, and if they pass asks the code host to merge at that head. The host refuses if main moved since, when it requires branches to be up to date, and the landing starts again. The host's own CI is extra.

### User approves, pull request
**User reviews and merges.** The bot opens the pull request when the ticket's review has passed. User reviews in the IDE or on the host, may push changes, and merges through Gaia where the host allows it, or on the host. A merge on the host is the sign-off, and the host's CI is the merge gate.
:::

Where each setting lives in the pipeline:

| Setting | Where | Values | Default |
| --- | --- | --- | --- |
| Who approves the code | merge part | Airlock only, or User approves | Airlock only (#5) |
| Landing | merge part | local, or pull request | local (#2) |
| Push to origin | Airlock merge step | on or off; ignored when there is no origin | on (#3) |
| Code host | Git tab | GitHub or GitLab, detected from origin and confirmed | detected (#4, #49) |
| Self-hosted base URL | Git tab | only where detection cannot decide | none (#49) |
| `Co-authored-by` User | Git tab | on or off | off (#44) |

The Git tab holds git details, never flow and never a secret (#49).

## 4. Who does what

Forge reaches the code host through a **port**: a capability its core calls and owns, answered by an adapter for each host. GitHub's adapter comes first; the port is shaped against GitLab too, so GitLab is an adapter, not a redesign (#7, #8, #9). It is a port, not a connector, because landing *commands* the code host, and a connector is a program that only offers data to Hestia and never takes a command (#7).

::: widget host-map full kind=diagram
Select a part of the picture.

### User
@id: user
User reviews forge's work in the IDE, where the ticket's branch already is, or in the browser on the host (#19). User may push changes to the pull request; another reviewer approves where the host requires it (#13). User merges through Gaia or on the host (#20).

### Gaia
@id: gaia
Gaia shows the ticket's state and the pull request's link, offers the merge button where the host would accept the merge, Bring-up while the branch holds only forge's commits, and the Decisions when something needs User (#20, #22, #27). Every action is a command relayed to the forge (#11). Gaia never approves on User's behalf and holds no host credential.

### Hestia
@id: hestia
Hestia stores what the ticket looks like: its git part with the pull request's number, link and state, each merging pass with what it did, and the derived state that says who has to act (#32, #33, #38). It decides nothing and never talks to the host.

### Pipeline and Airlock
@id: airlock
The forge's pipeline decides when a pull request opens, when the Airlock asks for a merge, and what a refusal means. The Airlock keeps its merge gates on an Airlock-only board (#47).

### Code-host port
@id: port
One shape for every host: a change request with its state, its head and merge commit, whether it can merge now and why not, merge at a named head, who acted, and a commit status for forge's gate result (#9). Review threads and comments stay out. The forge polls the pull requests that are open; a webhook later only speeds that up (#10).

### Token port
@id: token
The port never sees the App's key. It asks for "a token for this repository" for each call, so a long gate run never holds an expired token (#17).

### Secret store
@id: secret
On a laptop the GitHub App's key lives in the operating system's secret store, once per App, shared by every forge on the machine (#16). No session and no agent ever gets it (#15).

### Code host
@id: host
GitHub or GitLab holds the pull request, runs the team's CI, enforces the branch rules and records who approved and merged. Forge acts there as its bot: it opens the pull request, authors and pushes forge's commits, and merges (#12, #13).
:::

**The bot.** Forge acts on the host as a bot identity: a GitHub App, or a project or group access token on GitLab. A pull request's author can never approve it on GitHub, and by default not on GitLab either, so the pull request must not be User's own if User is to approve it (#12). The bot opens the pull request and is the author and committer of forge's commits; the host also records the bot for a merge made through Gaia, and forge's own record says which person pressed the button (#13, #55).

## 5. A ticket's journey

The common case: User approves the code, and the board lands through pull requests.

::: widget user-merges wide kind=steps
The flow where User approves the code. Select a step.

### The review ends
@tag: 1
The review merges main into the branch before its reviewer, as it does today, the review and its gates pass, the hooks after the review run, and the ticket becomes `reviewed`: available for merge (#25, #40).

### The pull request opens
@tag: 2
The bot pushes the branch and opens the pull request, titled after the ticket, with forge's gate result as a commit status (#45, #63). The ticket waits on User, and Gaia shows where to act (#38).

### User reviews and changes
@tag: 3
User reviews in the IDE or on the host and may push changes; from then on forge does not touch the branch (#27). Gaia shows how far the branch is behind main and, while only forge's commits are on it, offers Bring-up.

### The merge
@tag: 4
User merges through Gaia where the host allows it, or on the host, after whatever approval the host requires. The host's CI is the merge gate, and the host decides the merge method (#46, #52).

### Forge settles it
@tag: 5
Polling sees the merge. A short merging pass checks with git that the merge commit is on origin's main, records who merged, fast-forwards local main, and the ticket is delivered (#21, #51, #52).
:::

On an **Airlock-only** board nobody waits: the Airlock does the merge, and keeps forge's own merge gates.

::: widget airlock-merges wide kind=steps
The flow on an Airlock-only board. Select a step.

### The review ends
@tag: 1
The ticket becomes `reviewed` and joins the merge queue.

### The Airlock gates the merge
@tag: 2
The Airlock merges main into the branch, a merge agent resolves a conflict if there is one, and the merge gates run on that tree (#47).

### The pull request is merged at its head
@tag: 3
The bot pushes the branch, opens the pull request, and asks the host to merge at the head the gates passed. The host refuses if the head is another commit, or, when it requires up-to-date branches, if main moved (#53).

### The outcome
@tag: 4
Merged: the ticket is delivered once git confirms the merge commit on origin's main. Refused because main moved: the landing starts again. Refused for another reason: the ticket rests in `reviewed` with a Decision (#23, #37).
:::

**What a dependent ticket waits for.** A ticket that depends on another starts once the other's work has *landed* on its target, not when its review passed. An open pull request is not on main yet (#50).

## 6. Setting it up

Pull-request mode is chosen in the pipeline's setup, and can be added later to a board that started local, through Update pipeline (#2).

::: widget setup wide kind=steps
Setting up a board that lands through pull requests. Select a step.

### Choose the landing
@tag: 1
In the merge part User chooses pull request, and who approves the code. The Git tab shows the host and repository read from origin, which User confirms (#4, #49).

### Connect the host
@tag: 2
Gaia and the forge, never the setup agent, create the GitHub App through GitHub's App manifest flow and put its key in the machine's secret store. User installs the App on the repository (#15, #16, #58).

### Read the host's rules
@tag: 3
The forge reads main's rules through the port (required reviews, required up-to-date branches, who may push) and records them as research findings beside what the setup agent found in the repository (#42).

### Propose and warn
@tag: 4
The setup agent proposes the pipeline with those facts. Where the pipeline does not fit the host, setup warns and does not refuse, so the team can change the host instead: an Airlock-only board on a host that requires an approval, a missing "require up to date" rule on an Airlock-only board, hooks placed after Approve the code (#41, #53, #57).

### The first pull request
@tag: 5
The pipeline and constitution go to main as a pull request too. Where User approves the code, Gaia sends User to it on the host, and the pipeline takes effect when it is merged; until then no ticket starts (#39).
:::

The App asks for these permissions on GitHub: Metadata read, Contents write, Pull requests write, Commit statuses write, Administration read (to read classic branch protection), and Workflows write, so forge can also land changes to the repository's CI (#58).

## 7. Keeping main fresh

**Two mains.** With an origin, there is the main on origin and the main in User's checkout. When "Push to origin" is on, origin's main is the truth: new worktrees start from it, "behind main" is measured against it, and the local main is fast-forwarded after each landing. When it is off, the local main is the truth, as today (#24, #51).

| Moment | What happens to main |
| --- | --- |
| A worktree is made, for a ticket or the pipeline agent | origin is fetched first |
| The review starts | main is merged into the branch, the catch-up forge does today (#25) |
| The ticket waits for User | nothing by itself; Gaia shows how far behind it is (#26) |
| User asks for Bring-up | main is merged in again, while only forge's commits are on the branch (#27) |
| The merge | the host checks, with its CI and, if the team uses them, its merge queue or merge trains (#28, #46) |

**When forge stops touching a branch.** Forge works on a pull request's branch only while its newest commit is the bot's. As soon as a person has pushed, including the host's own "Update branch" button, the branch is that person's, and forge leaves it alone: no Bring-up and no push. That keeps forge's checks and agents away from User's work (#27).

## 8. When something goes wrong

Every problem that needs a person becomes a **Decision** on the ticket, visible in the kanban and every other view, and its answers follow the cause (#23, #36).

::: widget problems wide kind=selector
Select what happened.

### The pull request is closed
Someone closed it on the host without merging. Gaia asks User: **reopen** (push the branch again if it is gone, then reopen or open a new pull request), **rework** (back to the builder with User's note), or **abandon** (a warning, then the branch on the host is deleted). Reopening on the host clears the question by itself (#22).

### The merge is refused
The host would not merge: an approval or a check is missing, the branch is behind main, or it conflicts. The ticket rests in `reviewed` with a Decision whose answers fit the reason: Bring-up where the branch is behind or conflicts, a link to the host where an approval or check is missing (#23, #36).

### Main moved during the landing
On an Airlock-only board the host refuses a merge onto a main the gates never saw, when it requires up-to-date branches, and the Airlock simply starts the landing again (#53).

### The push to origin is refused
With "Push to origin" on, a refusal for a moved main restarts the landing. Any other refusal, such as a protected branch, leaves the ticket in `reviewed` with a Decision that suggests pull-request mode (#3).

### User has unpushed commits on main
Commits on the local main that origin lacks stop the landing with a Decision; forge never publishes them silently (#51).

### The board switches mode
A ticket takes its road when it becomes `reviewed`: one already waiting keeps its road, and an open pull request finishes on the host even after a switch back to local (#40, #61).
:::

## 9. Who is who

| Identity | What it does | Where it shows |
| --- | --- | --- |
| The bot | opens pull requests, authors, commits and pushes forge's work in pull-request mode, merges for the Airlock and for Gaia | on the host |
| A person | approves, has to act, changes something; today the only person is User (#55) | in forge's records and Gaia |
| User's own git identity | authors forge's commits in local mode, as today (#43) | in git |

A merge is an action forge records with the person who made it, not a commit a person signs (#55). A ticket that was built before the board switched to pull requests keeps User as author; if the host's rules then keep User from approving, someone else approves (#54).

## 10. What Hestia stores

A ticket in Hestia has facts, a git part, an append-only list of stages and a derived state (chapter 2). This feature adds:

| What | Where in Hestia | Written by |
| --- | --- | --- |
| The pull request: host, number, link, state | the ticket's git part, beside branch, base and commits (#32) | the forge |
| What one merge attempt did: expected head, refusal reason, merge commit | that merging pass's `data` (#33) | the forge |
| A refused attempt | the merging pass ends `refused` (#37) | the forge |
| Who has to act on an open pull request | `state.waitsOn: user` (#38) | the forge |
| A link from another system, such as Jira | an external reference (#34) | a connector, never the forge |

## 11. Special cases

- **Tracks.** On a track, only **Merge to main** goes through a pull request. The track's own tickets land on the track's branch as today: a track is a staging line, and main is what the team protects (#56).
- **Forks.** A fork is just a repository. Forge's pull requests go into the repository it works on, never across to the original (#62).
- **An empty repository.** The first commit is forge's `.gitignore`, pushed straight to main, the one direct commit forge ever makes (#6, #59).
- **Hooks after Approve the code.** Where User approves through pull requests, a merge on the host is the sign-off, so that hook point does not exist; setup warns and the team moves those hooks (#57).
- **Board documents edited on the host.** If someone edits the pipeline's pull request before merging, forge checks and uses what landed (#60).
- **Changes to CI.** The App may push under `.github/workflows/`, so forge can land CI changes; review and the gates are the guard there (#58).

## 12. Not in this feature yet

- **Authentication and onboarding** of people and of forges in containers, which Hestia does not have yet.
- **Several forges for one repository**: the fleet, a fleet manager holding the keys, and the Airlock's state moving into Hestia so they share one merge order.
- **Managing a team** in Gaia: members, roles, assigning stages to a person.
- **Waiting on the host's own CI**, and offering a re-review when someone else's commits land on a pull request.
- **Connectors** such as Jira or GitHub issues, a webhook receiver, and hosts beyond GitHub and GitLab.
