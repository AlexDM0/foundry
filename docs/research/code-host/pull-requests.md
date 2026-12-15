---
title: Pull requests and the code host
deck: How foundry opens a pull request on GitHub or GitLab, who merges it, and how the board learns that it is merged, on top of the remote-state design v4.
author: Draft for Alex de Mulder
date: 12 December 2026
---

Remote-state v4 lets a ticket's branch leave a machine by a push to origin, and calls a merge done only when origin has it. [[1]] It says nothing yet about a team whose way of working requires a pull request, or about a person who reviews and merges on the code host. This page proposes how both fit: two switches in the pipeline, a code-host connector beside Hestia, and one rule about the main line. Nothing on this page is built.

::: note
**How to read this.** Chapter 1 is the whole idea: two switches and the four combinations they give. Chapter 2 is what the code does today. Chapters 3 and 4 walk through the two combinations that use a pull request. Chapters 5 to 8 cover how a merge is learned, the connector, credentials and the main line. Chapter 9 lists what this asks of the other pages, and chapter 10 asks the decisions that are still open.
:::

## 1. Two switches, four combinations

Today the merge phase of a pipeline has one switch, the code approver: User approves the code, or the Airlock alone decides. [[2]] A pull request is not a third approver. It is a second switch beside the first: does the team's way of working require that code reaches the main line through a pull request?

| | No pull request | Pull request required |
| --- | --- | --- |
| **Airlock only** | The Airlock lands, as today | The Airlock opens the pull request and merges it |
| **User approves the code** | User approves in Gaia, the Airlock lands | User reviews and merges on the code host |

::: widget four-combinations wide kind=selector
Select a combination. The left column is what foundry does today; the right column is this page.

### Airlock only, no pull request
**As today.** The Airlock merges the main line into the ticket's tree, runs the merge gates and lands. With v4's option to push on merge, landing is a fast-forward pushed to origin, which origin refuses if the main line moved. [[1]]

### User approves, no pull request
**As today.** The ticket waits at Approve the code. User signs off in Gaia, and the order of approving is the order of merging. Then the Airlock lands as in the first combination. [[3]]

### Airlock only, pull request required
**The Airlock opens the pull request and merges it.** The Airlock still owns the branch, the merge order and the gates. Landing changes from "push a fast-forward" to "ask the code host to merge this pull request at this commit". Chapter 3 has the steps.

### User approves, pull request required
**User decides the merge on the code host.** The Airlock does not land. Once the pull request is open the branch is User's, and foundry only watches for "merged" or "closed". Chapter 4 has the steps.
:::

The owner set three of these rules on 12 December 2026: with User review configured, User decides the merge and the Airlock does not; with the Airlock only and pull requests required, the Airlock creates the pull request and merges it; and a change User wants during the review is made by User, outside foundry. Chapter 10 lists them.

## 2. Where foundry starts

Read from the code on 12 December 2026.

- **The run order ends in the Airlock.** After the review comes the hook point after the review, then Approve the code, its hook point, Airlock merge, done on main, and the hook point after the merge. A row is dormant when the board's switches leave it out. [[4]]
- **The code approver has two values,** `you-approve-the-code` and `airlock-only`. The default is the Airlock alone. [[2]]
- **A program lands, not an agent.** The Airlock merges the target's tip into the tree, runs the merge gates, and fast-forwards the main checkout only if the target has not moved. An agent appears only on a conflict or a red gate. [[5]]
- **Git never leaves the machine.** Forge's git code makes no fetch, pull or push call, and `push` is a denied command for a worker. [[1]] [[6]]
- **Forge writes the main line in one more place.** A change to the board's documents under `forge/`, the constitution and the agents' instructions, is one commit that an Airlock job makes and lands. The rules call it the one tracked write to the main line outside a ticket's landing. [[7]]
- **A script hook can already call the outside.** It may run after Approve the code or after the merge, with network, and with secrets named as machine variables if it reads no code. [[8]]

What v4 adds, and this page builds on: [[1]]

- **Branches travel** (milestone 7). A ticket's branch is pushed when a stage releases its claim. A worker still may not push.
- **A merge is done when origin has it.**
- **Waiting holds nothing.** A stage that waits on User holds no claim and no slot.
- **Stage 4 of the roadmap** needs the same fetch and push for pull requests, and puts the final gates on a runner no agent touched.

And from the connector page, as revised on 12 December: a connector is an independent program and a client of Hestia. It holds its own credential for the outside system, sends no command, writes into an inbox, and follows public events that engines write. [[9]]

## 3. Airlock only, with a pull request

The Airlock keeps everything it has today but the last move. It no longer pushes the main line; it asks the code host to merge.

::: widget airlock-merges wide kind=steps
Select a step. An engine acts in steps 1, 2, 4 and 7; the connector in steps 3, 5 and 6.

### The review ends
@tag: 1
The reviewer's stage releases its claim, and v4 pushes the ticket's branch to origin at that moment. The description of the pull request is a file the review's last agent delivers, like any other artifact. No agent talks to the code host.

### The Airlock brings the branch up to date
@tag: 2
An engine claims the merge. It merges the main line into the branch, an agent fixes a conflict if there is one, the merge gates run on the merged tree, and the engine pushes the branch.

### The connector opens the pull request
@tag: 3
The engine writes a public event that the code is ready, with the branch, its head commit and the description. The connector opens the pull request and reports its number and address through the inbox, so Gaia can link to it.

### The Airlock asks for the merge
@tag: 4
The engine records an intent: merge this pull request at this head commit. It is the first half of a step in two parts, the shape milestone 1 of v4 gives every step that leaves the store. [[1]]

### The connector makes the call
@tag: 5
The connector asks the code host to merge and names the head commit it expects. Both GitHub and GitLab refuse the merge when the branch's head is another commit. [[10]] [[11]]

### The outcome comes back
@tag: 6
The connector reports through the inbox: merged, with the merge commit, or refused, with the host's reason.

### The engine settles it
@tag: 7
On "merged" an engine fetches, checks that the merge commit is on origin's main line, marks the ticket done and runs the hooks after the merge. On "refused" the landing starts again at step 2, as v4 already says for a refused push.
:::

Two things keep this as safe as today's landing.

- **The head is compared.** Naming the expected head commit on the merge call is the Airlock's compare-and-swap, moved to the host.
- **The main line must be compared too, and only the host can do that.** The merge call names the head and nothing about the base, so by itself it lets the host merge onto a main line that moved since the gates ran. GitHub's branch protection has a setting for it: with required status checks set to strict, a branch must be up to date with the base branch before it merges; a merge queue is the host's other way to the same end. [[12]] Without such a rule the host merges a tree the Airlock never gated. The pipeline setup should say so when it finds the rule missing.

**One limit.** This combination works where the way of working asks for a pull request and green checks. It does not work where it also asks for a person's approval. On GitHub the author of a pull request cannot approve it, [[13]] and the pull request's author here is the bot. GitLab prevents approval by the author by default. [[14]] A host can be told to let an actor bypass its rules, [[15]] but then the rule no longer says what the team meant. A board on such a host is in the other combination, whatever its pipeline says.

## 4. User approves, on the code host

Here the merge is User's decision and User's act. The Airlock's merge step is dormant.

::: widget user-merges wide kind=steps
Select a step. An engine acts in steps 1 and 5; the connector in steps 2 and 4; User in step 3.

### The review ends
@tag: 1
As in chapter 3: the branch is on origin, and the description is a delivered file. The ticket reaches Approve the code and waits. Under v4 that wait holds no claim and no slot.

### The connector opens the pull request
@tag: 2
On the public event that the code is ready, the connector opens the pull request and reports its number and address. Gaia shows the ticket as waiting on User, with a link to the pull request.

### The branch is User's
@tag: 3
From here foundry does not push to the branch. User reviews on the code host. If something is wrong User changes it, by hand or with an agent of User's own, and pushes. Updating the branch with the main line and fixing a conflict are User's too. All of it is outside foundry.

### The connector sees the end
@tag: 4
The connector reports "merged", with the merge commit, or "closed".

### An engine settles it
@tag: 5
On "merged" an engine claims a short stage, fetches, checks the merge commit on origin's main line, records it on the ticket, marks the ticket done and runs the hooks after the merge. What happens on "closed" is an open decision in chapter 10.
:::

What follows from handing the branch over:

- **Foundry and User never push to the same branch at the same time.** Before the pull request the branch is foundry's; after it, User's.
- **The wait needs no engine.** Only the connector watches. A board with no engine running still learns of the merge when an engine next starts, because the report waits in the inbox.
- **Foundry's gates cover the commit it handed over, not what is merged.** A commit User adds is checked by the host's own checks, or by nothing. Foundry's verdict can be shown on the pull request, but as a required check it would block the merge after User's first extra commit, since no engine gates that commit.
- **The ticket records the merge commit.** Gaia's view of the ticket's code then shows what landed, User's changes included, and the hooks after the merge run against that.
- **A fix User pushes may need a second person.** GitHub's branch protection can require that the most recent push is approved by someone other than the person who pushed it. [[12]] On a host with that rule, User cannot approve a pull request after pushing a change to it. That is the host's rule working as the team set it; foundry does nothing about it.

## 5. How foundry learns of a merge

Git alone cannot answer it. A merge commit keeps the branch's commits on the main line, so "is my head an ancestor of main" works. A squash merge does not: the host combines the pull request's commits into one new commit on the base branch, and the branch's own commits never reach the main line. [[16]] So foundry needs two things.

- **The host's word:** this pull request is merged, and this is the merge commit. GitHub's API gives both, as `merged` and `merge_commit_sha`; after a squash merge that is the squashed commit on the base branch, and after a rebase merge the commit the base branch was updated to. [[17]]
- **Git as the check:** an engine fetches and confirms that commit is on origin's main line before it marks the ticket done. That keeps v4's rule that a merge is done when origin has it.

The connector learns it by asking the host at an interval, which works on a laptop and inside a private network. Where the connector has a public address, the host's webhook can tell it sooner. Which one is the build's choice; the board behaves the same.

An engine's own main checkout follows origin: with the host merging, the engine fetches and fast-forwards its main line, and no longer moves it itself.

## 6. The code-host connector

It is a connector as the connector page defines one: its own program, a client of Hestia with a connector's rights, holding its own credential for the code host. [[9]] It keeps the differences between GitHub and GitLab in one place, so that engines speak only git.

| The connector does | When |
| --- | --- |
| Opens a pull request, with the delivered description | On the event that a ticket's code is ready, on a board where pull requests are required |
| Merges a pull request at a named head commit | On the Airlock's recorded intent, in the Airlock-only combination |
| Reports opened, merged, closed and refused through the inbox | When the host says so |
| Shows foundry's gate verdict on the pull request | On the event that a gate run ended for a commit, if the board wants it |

It never decides. Whether a ticket is done, whether a refusal restarts the landing, and what a closed pull request means are an engine's to judge when it reads the report.

**Why not the engine itself.** An engine could hold the host's credential and make these calls. Then every engine of a fleet holds it, on every machine where agents run, and both hosts' APIs live inside the domain. v4 lists the same question as open for Jira, [[1]] and the connector page answers it the same way. [[9]]

**Why not a script hook.** A hook after Approve the code can run a command with a secret today. [[8]] But a hook runs on whichever engine holds the claim, so the secret is on every machine, and a hook cannot wait days for a merge.

## 7. Credentials

Three credentials, kept apart. The split is Claude's proposal.

| Credential | Held by | Used for |
| --- | --- | --- |
| The code host's API credential: a GitHub App's key, or a GitLab project token | The connector | Opening, reading and merging pull requests |
| A git credential that may fetch, and push branches other than the main line | Each engine, outside every sandbox | Ticket branches and document branches |
| A person's sign-in | Hestia's way in for people, as v4 has it | Saying who sent a command |

- **A bot is the author of the pull request.** On GitHub an author cannot approve the author's own pull request, [[13]] so a pull request opened with User's own credential is one User cannot approve. With a bot as its author, User is not the author.
- **An engine never needs to push the main line.** Chapter 8 makes that a rule, so the main line can be protected with no exception for foundry.
- **An engine's git credential comes from its deployment:** a deploy key or a secret of its platform in the cloud, and User's own git credential on a laptop. A GitHub App's installation token expires after one hour, [[18]] which would suit v4's wish for a git credential that ends with the lease, but something would have to hand it to engines. Hestia holds no outside credential since the connector page's revision, so that stays hardening for later.
- **No session gets any of them.** The sandbox stays the boundary, and `push` stays denied for a worker. [[6]]

## 8. Foundry never commits to the main line directly

The owner's rule of 12 December 2026: nothing reaches the main line from foundry but by landing a branch through the board's merge road. On a board without pull requests that road is the Airlock's fast-forward, as today. On a board with them it is a pull request.

Tickets already obey it. The board's documents do not: today an Airlock job makes their one commit and lands it on the main line itself, and the pipeline's new version is written in the hold that lands it. [[7]] Under the rule that commit goes on a branch of its own.

- **A document change is a quick one-off branch with a merge.** One commit, merged straight away, the branch deleted. The owner confirmed this shape.
- **The pipeline's version is written when origin has the merge,** reported by the connector as for a ticket. "Update pipeline" already has a waiting state for the documents' commit; the wait only lasts longer.
- **Tickets in flight keep the landed version until then,** which is the rule today.
- **Two document changes in flight can conflict.** The later branch is brought up to date with the main line before it lands, as a ticket's is.

Who merges a document's pull request where User approves the code is an open decision in chapter 10.

## 9. What this asks of the other pages

**Of the connector page.** [[9]]

- **A second kind of inbox entry.** The inbox holds intake requests, each known by its origin. A code-host connector reports facts about tickets that exist: opened, merged, closed, refused. The rule stays the same: an outside writer appends, and only an engine turns the entry into board state.
- **A second case for "its own".** A connector sees its own origins and nothing else. A code-host connector concerns every ticket of a board that requires pull requests, whatever its origin, and the board's document branches. Its rights are better scoped by what it may read: the tickets that wait on a pull request, with their branch, head commit and description.
- **More public events.** The vocabulary has `stage-entered` and `ticket-merged`. This page needs three more: a ticket's code is ready, with its branch, head commit and description; the Airlock wants a pull request merged at a head commit; and a gate run ended for a commit, with its verdict.

**Of remote-state v4.** [[1]]

- **Landing gets a second form.** "Pushes a fast-forward that origin refuses if the main line moved" becomes one of two; the other is "has a pull request merged at a head commit, on a host that refuses if the main line moved".
- **"Committing them is an engine's work"** stays true for the board's documents, but the commit goes on a branch.
- **Milestone 7 is the entry ticket.** A board needs branches on origin before it can require pull requests. It does not need several engines: everything on this page works with one.

**Of the pipeline.** The second switch belongs in the merge phase beside the code approver. Which host and which repository are not pipeline. This page proposes that they are the connector's settings, committed in `forge/` with no secret, as v4 commits the address of a remote board. [[1]]

## 10. Decisions

### Closed on 12 December 2026

| Asked | The owner's answer |
| --- | --- |
| With User review configured, who decides the merge? | User does. The Airlock does not. |
| With the Airlock only, and pull requests required by the way of working? | The Airlock creates the pull request and merges it too. |
| User finds something wrong during the review. Does the ticket go back to the builder? | No. User changes it, with an agent of User's own if wanted. That is outside foundry. |
| May foundry commit to the main line directly? | Never. |
| How does a board document reach the main line, then? | A quick one-off branch with a merge. |
| Is a connector a plugin inside Hestia? | No. It is an independent client of Hestia, as the revised connector page has it. |

### Open, for the owner

Each question carries Claude's recommendation. Mechanics, such as asking the host at an interval or by webhook, are the build's to choose.

::: question closed-without-merge
User closes a pull request without merging it. What happens to the ticket?

### It waits for User in Gaia
@recommended: yes
Gaia shows the ticket as closed on the host and offers the moves a ticket at Approve the code has today. Nothing is lost, and a pull request closed by accident costs one click. The cost is one more state that waits on User.

### The ticket is abandoned
Closing the pull request is the decision. It is fast, but a mistaken close throws away a reviewed build, and the host's close button becomes a board command.

### It goes back to the builder
The close is read as "not good enough". But a close carries no findings, so the builder has nothing to work from.
:::

::: question document-branch-merger
Where User approves the code and pull requests are required, who merges the pull request of a board document's branch?

### The Airlock, always
@recommended: yes
User already signed the document off in Gaia, so a second review on the host adds nothing, and the change stays quick. It fails only on a host that demands a person's approval on every pull request; there the pull request waits for User.

### User, on the host
One rule for everything on the board: where User approves the code, User merges. The cost is two acts for every document change, and a pipeline that stays on its old version until the second one.

### The host's merge is the sign-off
User does not sign documents off in Gaia on such a board; the merge on the host is the approval. One act, but documents are then reviewed as a raw diff on the host, not in Gaia's editor.
:::

::: question airlock-only-needs-approval
A board is set to Airlock only with pull requests required, and its host demands a person's approval. What does the pipeline setup do?

### It refuses the combination
@recommended: yes
The setup names the host's rule and asks for User approval of the code. No pull request can then sit unmergeable. The cost is that the setup must read the host's rules, through the connector.

### It warns and goes on
The board works until the first merge is refused, and the refusal then says why. Simpler to build, but the first ticket pays for it.

### The bot is given a bypass
The team lets the bot past the rule on the host. Everything runs unattended, but the host's rule no longer means what it says.
:::

::: question gate-verdict-on-pull-request
Does foundry show its gate verdict on the pull request?

### Yes, shown but never required
@recommended: yes
The reviewer sees that the handed-over commit was green. It is not a required check, so a commit User adds does not block the merge. In the Airlock-only combination the team may still make it required on the host, since there every commit is gated.

### No
The pull request shows only the host's own checks. Less to build, but a reviewer cannot see on the host what foundry already ran.

### Yes, and required everywhere
The main line only takes what foundry gated. Then an engine must gate every commit User pushes, which brings User's changes back inside foundry and contradicts the owner's answer above.
:::

::: question outside-commits-as-rework
When a pull request is merged with commits foundry did not make, does the board record that?

### It counts them on the ticket
@recommended: yes
The ticket records how many commits and changed lines came from outside. Stage 2's measurements then see reviews that needed a hand fix, which is rework no log shows today. The cost is one comparison at the merge.

### It records nothing
The merge commit is on the ticket, and anyone can look. Nothing to build, and the measurements of cost and rework stay blind to this.
:::

## Sources

1. *Shared state and many machines*, remote-state roadmap v4, 12 December 2026: `docs/research/remote-state/remote-state-v4.html`, sections "Where foundry starts", "The target", "Engines and their identity", "Claims per stage", "Input from outside", "Milestones" and "Among the other stages".
2. The code approver in the pipeline model: `apps/forge/src/domain/tracker-model/@types/Pipeline.ts` (`CodeApprover`) and `apps/forge/src/domain/tracker-model/constants/PipelineDefaults.ts`.
3. Forge's rules, "Tickets", on Approve the code: `.claude/rules/forge.md`.
4. The pipeline's run order: `apps/forge/src/domain/tracker-model/utils/PipelineRunOrderUtil.ts`.
5. The Airlock and its landing: `apps/forge/src/services/hephaestus/Airlocks.ts`, `apps/forge/src/services/hephaestus/AirlockLandings.ts` and `apps/forge/src/services/lifecycle/Landing.ts`.
6. The commands a worker is denied: `apps/forge/src/services/hephaestus/WorkerProfiles.ts`.
7. The board documents' commit: `apps/forge/src/services/hephaestus/ConstitutionCommits.ts`, `apps/forge/src/services/hephaestus/ConstitutionCommitAirlock.ts`, and forge's rules, "Tickets", on the board's documents: `.claude/rules/forge.md`.
8. Hooks in the pipeline model and a script hook's run: `apps/forge/src/domain/tracker-model/@types/Pipeline.ts` (`ScriptHook`) and `apps/forge/src/services/hephaestus/ScriptHookLines.ts`.
9. *A Jira connector beside Hestia*, as revised on 12 December 2026: `docs/research/connectors/jira-connector.md`.
10. GitHub REST API, "Merge a pull request", parameter `sha`: [docs.github.com/en/rest/pulls/pulls#merge-a-pull-request](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request)
11. GitLab Merge requests API, "Merge a merge request", attribute `sha`: [docs.gitlab.com/api/merge_requests/#merge-a-merge-request](https://docs.gitlab.com/api/merge_requests/#merge-a-merge-request)
12. GitHub, "About protected branches", "Require status checks before merging" and "Require pull request reviews before merging": [docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
13. GitHub, "Approving a pull request with required reviews": [docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews)
14. GitLab, "Merge request approval settings", "Prevent approval by merge request creator": [docs.gitlab.com/user/project/merge_requests/approvals/settings/](https://docs.gitlab.com/user/project/merge_requests/approvals/settings/)
15. GitHub, "About rulesets", bypass list: [docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)
16. GitHub, "About pull request merges", "Squash and merge your commits": [docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges)
17. GitHub REST API, "Get a pull request", the field `merged` and the description of `merge_commit_sha`: [docs.github.com/en/rest/pulls/pulls#get-a-pull-request](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request)
18. GitHub, "Generating an installation access token for a GitHub App": [docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)
