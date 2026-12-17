# Pull requests on the code host: plan

The design for landing forge's work through pull requests on GitHub or GitLab, as it stands. Settled terms are in
`apps/forge/GLOSSARY.md`. Why each decision was taken, what was rejected, the facts checked and the reviews are in
`history.md` beside this file.

Each point is **Decided** (User settled it), **Proposed** (Claude's proposal, not confirmed), **Postponed**, **Cut** or
**Open**.

## Goal

A ticket can land through a pull request on GitHub or GitLab as an official, built-in flow, with other hosts later,
while local work without any host stays the default and keeps working.

## What this builds on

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

## Vocabulary

- **Decided.** A **Forge** is Hephaestus and Talos together. Hestia and Gaia are applications of their own; Hestia
  lives outside every forge. "Engine" in older documents means a forge.
- **Decided.** A **Port** is called by the forge's core and answered inside the forge by an **Adapter**. A
  **Connector** is an independent client of Hestia that writes data only and never commands a forge.
- **Decided.** **Reviewed** means available for merge, by the Airlock or by User; the merge queue's tickets are
  `reviewed`, no longer `in-review`. A merge that sends the work back returns the ticket to review.
- **Postponed.** The name of the unit Gaia shows (one repository with its Hestia, state and forges); today **Board**,
  a word to go once Gaia's data refactor is done; left until then.

## Glossary changes for the build

Settled here, but they change what the system does, so `apps/forge/GLOSSARY.md` takes them when the build lands:

- **Reviewed**: the status of a **Ticket** whose review passed and that is available for merge, by the **Airlock** or by
  **User**, but is not yet on the **Main line**; a merge that sends the work back returns it to review.
- **Merge queue**: the **Reviewed** **Tickets** waiting per **Target** for the **Airlock**.
- **Port** and **Adapter** name the code host among their examples once its port exists (**Code host** itself is
  already in the glossary).

## Decisions

### The flow and the pipeline

1. **Decided.** The pull-request flow is official and built in for GitHub and GitLab, and is not the default.
   Reason: teams need it, but a forge must work with no host at all.
2. **Decided.** The landing mode is pipeline: local fast-forward (the default, as today) or pull request. A board set
   up local can add the pull request later through Update pipeline.
3. **Decided.** "Push to origin" is a toggle on the Airlock merge step, on by default, not a landing mode of its
   own. With it on, the push is the landing: a fast-forward origin refuses if main moved, which starts the landing
   again. Only a board with no origin configured ignores the toggle, silently. Any other refusal (a protected
   branch, rights, the network) leaves the landing undone: the ticket stays `reviewed` with a Decision, which
   suggests pull-request mode for a protected branch. Reason: a silent failure would leave local main ahead of
   origin, and new worktrees are based on origin's main (24). The default is the same for every board: before 1.0 a
   pipeline of an older format is set up again, so an existing board meets the toggle in its new setup, never silently.
4. **Proposed.** Setup detects the host and repository from origin's URL, User confirms them, and the Git tab (49)
   stores the confirmed host, owner and repository; each landing checks origin against them. Reason: detection can be
   confidently wrong (ssh aliases, `insteadOf`, mirrors, forks, Enterprise domains).
5. **Decided.** The default code approver stays `airlock-only`, as today.
6. **Decided.** Forge never commits to the main line directly: everything lands as a branch
   through the board's merge road, the board documents included.

### When the pull request opens (from the discussion, stated on the research page)

- **Proposed.** In the User-approves flow the bot pushes the branch and opens the pull request when the ticket becomes
  `reviewed`, after the review's catch-up (25), with forge's gate result as a commit status (45).
- **Proposed.** In the Airlock-only flow the Airlock merges main in, runs the merge gates, then pushes, opens the pull
  request and asks the host to merge at the gated head (47).
- **Proposed.** Forge learns a merge from the host's word (merged, and the merge commit) and checks with git that the
  merge commit is on origin's main; a squash merge leaves the branch's commits off main.
- **Decided.** The port's starting shape (9): change request, its state, head and merge commit, `{ canMerge,
  blockers[] }` in forge's words, merge at a named head, who acted, a commit status.

### Where the code host lives

7. **Decided.** The code host is a **Port** of the forge, not a connector. Reason: opening, merging and updating a pull
   request are things the core tells something to do as part of landing; a connector may not be commanded (What this builds on).
8. **Decided.** Its adapters are workspace packages shipped with forge (`packages/code-host-github` first). An
   out-of-process plug-in comes only when a provider appears that forge will not ship.
9. **Decided.** The port is shaped against GitHub and GitLab both, and only GitHub is built. The starting shape: change
   request, its state, head and merge commit, whether it can merge now and why not (`{ canMerge, blockers[] }` in
   forge's words), merge at a named head, who acted, and a commit status for forge's verdict. Review threads,
   comments, labels and assignees stay out.
10. **Decided.** Polling is the truth to start with: the forge polls the pull requests of tickets with an open pull
    request. A webhook later, or Gaia's "check now" button (a relayed forge command), only triggers a poll.
11. **Decided.** Gaia's merge button, "check now" and Bring-up on a pull request are relayed forge commands; no new
    channel.

### Identity and credentials

12. **Decided.** Forge acts on the host as a bot identity (a GitHub App; on GitLab a project or group access token).
    Reason: a pull request's author cannot approve it (fixed on GitHub, a default setting on GitLab).
13. **Decided.** In pull-request mode the bot opens the pull request and is the git author and committer of forge's
    commits. User has full power to change the branch and pushes changes directly; another reviewer then approves.
    Comments for a bot to pick up are not part of the flow. Who may approve after whose push (GitHub's "most recent
    reviewable push" rule, GitLab's "users who add commits") is the team's choice on the host; forge takes no
    position and setup does not mention it. **Proposed:** forge pushes with the bot's token, the credential the port
    already holds.
14. **Cut.** A "personal mode" with User's own token: it would put a broad personal token in the forge, against 13,
    15 and 17, and local mode with the push already serves a solo repository.
15. **Decided.** The credential flow starts in pipeline setup, run by Gaia and the forge, never by the setup agent: no
    session gets a credential.
16. **Proposed.** Locally the App's key is in the operating system's secret store (a platform port, darwin first),
    keyed by App, shared by every forge on the machine that uses that App; per forge nothing is secret.
17. **Proposed.** The forge never reads the key: a small token port answers "a token for owner/repo", minted per call
    and never kept through a long gate run. Its local adapter mints from the key; a fleet adapter later asks whatever
    holds the keys.
18. **Proposed.** A fleet manager, later, spins forges up and down and is in charge of their keys, brokering narrowed
    one-hour tokens rather than handing out the key. User raised it as a possibility, not a decision.

### Reviewing and merging

19. **Decided.** User reviews in their own IDE (the ticket's branch is already in User's repository, no push needed)
    or in the browser on the host.
20. **Decided.** After signing off, User merges through Gaia or on the host. Gaia offers its merge button only where
    the host would accept the merge; elsewhere it links to the pull request and says why, and User approves on the
    host. Gaia never approves on User's behalf.
21. **Decided.** A merge on the host is the sign-off. The approval record names who acted: the host user for a merge
    on the host, the person for a merge through Gaia (55).
22. **Decided.** A pull request closed on the host opens a **Decision** in Gaia: reopen (push the branch again if it
    is gone, reopen or open a new pull request), rework (back to the builder, User's note required), or abandon (a
    modal warns; the branch on the host is deleted, which needs that right). Reopening on the host clears the Decision
    by itself. That User may act twice is accepted for now.
23. **Decided.** A merging pass that does not land ends; the ticket rests in `reviewed` ("Awaiting merge") with a
    **Decision**, visible on the ticket in the kanban and every other view. A ticket whose pull request is open and
    waits for User's merge on the host rests in `reviewed` too, with no Decision.

### Keeping main fresh

24. **Decided.** Main is fresh wherever it is read: every operation that reads main fetches origin first: creating a
    worktree (the spec's included), the pipeline agent's worktree, merging main into the branch before landing, the
    board documents' branch, the check of a merge commit. No button, no setting; no effect in local mode.
25. **Decided.** A ticket reaches Approve the code up to date as part of the pipeline: the review step merges main
    into the branch before it hands off to User. This is today's behaviour, the review's target catch-up
    (`apps/forge/src/services/hephaestus/TargetCatchUps.ts`), so no rule changes. The system cannot know when User
    reviews; if main moved on, User may merge main in again by hand, which is today's **Bring-up**. Forge never does it
    again by itself.
26. **Proposed.** Gaia shows on a waiting ticket how far it is behind main and whether main's new commits touch the
    ticket's files. The sign-off names the head commit it approves and is refused if the branch moved.
27. **Decided.** Forge touches a pull request's branch only while its newest commit is committed as the bot. Once a
    person has pushed (User's own commit, or the host's "Update branch" made in User's name), forge does not touch it
    again, for now: no Bring-up, no push. The test is the git identity, not a cryptographic signature *(Claude's
    reading of "signed")*. User updates it. A pull request with only forge's commits keeps today's Bring-up, which
    pushes the result *(inferred)*. Reason: Customs, an agent's fixes and an abandon's reset would otherwise judge, change or
    throw away User's work.
28. **Decided.** Setup does not recommend the host's "require branches to be up to date" rule where User approves:
    the code host's CI, with its merge queue or merge trains, is in charge of the newest-main check there. (On an
    Airlock-only board 53 still needs the rule.)

### Containers

29. **Decided.** A forge may run as a container image, several copies working for one repository over one Hestia.
30. **Postponed.** Whether the container is the only form ("always"). Claude argued against: User's Claude login lives in
    the macOS keychain, forge's confinement is unreliable inside a container, IDE review needs the repository mounted.
31. **Proposed.** A container gets tokens, never the App's key, and never a key baked into the image.

### The stage model

32. **Decided.** A pull request's identity (host, number, URL, state) is part of the ticket's git part, beside branch,
    base and commits, written by the forge. Reason: a pull request outlives a pass (a refused merge is retried, a
    Bring-up pushes to it, a reopen revives it), and the forge acts on it.
33. **Decided.** What one merging pass did with it (the expected head, the host's refusal reason, the merge commit)
    goes in that pass's `data`. Reason: stages record what one pass did.
34. **Decided.** External references stay the connectors' records, meaning only "known over there"; the forge writes
    none for a pull request. Gaia shows the pull request's link from the ticket's git part. Reason: each kind of record has
    one writer, and an external reference implies no behaviour (What this builds on).
35. **Proposed.** A pass runs from its first launch until its work is handed over or given up, and may span several
    claims and machines (a forge releases its claim while the ticket waits for an answer). A wait that interrupts unfinished
    work (an agent's question, a halt for User, a usage limit) is inside the pass; a wait for an approval of finished
    work (a document's sign-off, the code's, a merge) is between passes. Approvals are their own models, never stages.
36. **Decided.** A refused merge, like a closed pull request, is a Decision the User resolves after looking. Its
    answers follow the reason: Bring-up where the branch is behind main or conflicts, a link to the host where an
    approval or a host check is missing.
37. **Proposed.** A merging pass the host or origin refuses ends with the outcome `refused`, the reason in its `data`.
    A red merge gate or a conflict nobody could resolve keeps its own outcome. `refused` is a new outcome beside those a
    stage has today.
38. **Decided.** A ticket whose pull request is open waits on User (`waitsOn: user`); where to act, merging on the
    host, is in its state's `data`. Reason: forge waits on the host only for its pipelines, which are out of scope.
39. **Decided.** A board document's pull request (constitution, pipeline update) is merged by User on the host where
    User approves the code, and by the Airlock on an Airlock-only board. The pipeline version is written when origin
    has the merge, so a board set up in pull-request mode starts no ticket until User merges the setup's pull request.
    Gaia forwards User to that pull request on the host, even where the host would accept a merge from Gaia (an
    exception to 20). Where the host requires a review and refuses pushes to main, this is the only road: the bot
    authored the pull request and cannot approve it.
40. **Decided.** A switch to pull-request mode applies to a ticket when it becomes `reviewed`: after the agent review,
    the review gates and the hooks after the review. A ticket already `reviewed` keeps landing locally; one sent back
    to review takes the road again when it next becomes `reviewed`. Reason: that is the checkpoint the ticket reaches
    next, and where the landing road starts to matter.
41. **Decided.** Setup warns, never refuses, when the pipeline does not fit the host's rules (such as Airlock only
    on a host that requires an approving review), so User can reconfigure the host to keep that pipeline.
42. **Decided.** The forge, not the pipeline agent, reads the host's rules for main through the code-host port after
    the credential step, and records them as research findings of a topic `code-host`; the agent proposes with them
    and the warning comes from them. On GitHub, rulesets are readable with the Metadata permission every App has
    (`GET /repos/{o}/{r}/rules/branches/{branch}`); classic branch protection needs Administration: read, a
    read-only permission the App requests. On GitLab, protected branches and `merge_method` look readable by a
    Developer bot, approval rules only on Premium; the docs state no role, so a real call confirms it. Where the rules
    cannot be read, setup warns in general terms.
43. **Decided.** In local mode a forge's commits keep User's git identity, as today. Reason: the bot identity exists
    only because of the host's approval rules, and local mode has none.
44. **Decided.** In pull-request mode forge adds no `Co-authored-by` trailer naming User by default; it is
    configurable, as a matter of preference. Neither host's documented approval rules count a co-author.
45. **Decided.** Forge posts its gate result on the pull request as a commit status, never as a required check.
    Reason: reviewers on the host see that the handed-over commit passed; a commit User adds does not block the merge.
46. **Decided.** Where User approves and merges in the pull-request flow, the merge gates are the host's CI on the
    pull request; forge runs no gates on the merged tree. Forge's last gates are those of the review's catch-up (25) or
    a later Bring-up; the host's CI, with its merge queue or merge trains, decides whether main gets tested code (28).
47. **Decided.** On an Airlock-only board in pull-request mode, forge keeps its merge gates: the Airlock merges main
    into the branch, runs the merge gates, and if they pass asks the host to merge at that head. The host's CI is
    extra: if the team makes it required, waiting for it is the team's choice, and forge does not design around it (a
    merge refused while it runs is a Decision).
48. **Decided.** Forge does not count commits User adds to a pull request as rework, for now. User is expected to
    correct the factory's result in the pull request.
49. **Decided.** The pipeline has a Git tab for git details, not flow: the code host (which adapter of the port),
    a self-hosted base URL where detection cannot decide, and the co-author switch. It shows the host detected from
    origin and never holds a secret. Flow stays in the merge part: "Push to origin" and the code approver, and the
    landing mode (local or pull request) *(inferred from "git tab is for git details, not flow")*.
50. **Decided.** A dependency settles when the ticket's work has landed on its target (or integrated on its track),
    not on its status. Reason: under the new `reviewed` a ticket in the merge queue or with an open pull request is
    not on main yet; today `reviewed` settles a dependency (`TICKET_STATUSES_THAT_SETTLE_A_DEPENDENCY` in
    `apps/forge/src/domain/tracker-model/constants/Statuses.ts`), which the build changes with its specs.
51. **Decided.** Origin's main is the truth when "Push to origin" is on; local main is the truth when it is off. With
    the push on, worktrees, the target tip and "behind main" read origin's main, and local main is fast-forwarded
    after each landing and each merge seen on the host. **Proposed:** commits on local main that origin lacks (User's
    own, never pushed) stop the landing with a Decision; forge never publishes them silently.
52. **Decided.** In pull-request mode forge does not choose the merge method (merge commit, squash, rebase): that is
    the team's setting on the host. The only fact is whether the pull request was merged, and the merge commit the
    host reports, confirmed on origin's main. Forge's checks that a branch's commits reached main (kept refs,
    ancestry, `commitsNotKept`) do not run in pull-request mode.
53. **Decided.** On an Airlock-only board in pull-request mode the host guards against a main that moved after the
    merge gates: setup warns unless the host requires branches to be up to date (41), the host then refuses such a
    merge, and the Airlock starts the landing again, as for a refused push. Reason: an ungated tree never reaches main.
54. **Decided.** A ticket in flight when the board switches to pull-request mode may carry User as author and still
    land by pull request; where the host's rules then keep User from approving, someone else approves or it is fixed
    outside the system. A ticket's commit identity follows the pipeline version it was filed under *(inferred from
    "accept")*.
55. **Decided.** The design has a **person** abstraction as if a team exists: a name, a role and a git identity.
    Today there is one person, User; managing a team comes later. A person is used for three things only: who
    approved something, who has to do something, and who changed something. The host always sees the bot: a merge
    through Gaia is made with the bot's token, and forge's approval record names the person. **Proposed:** every write
    to Hestia names its person, an added field of the record envelope and the change history, carried into the Hestia
    reshape.
56. **Decided.** On a track only **Merge to main** goes through a pull request; the track's tickets land on the
    track's branch as today (pushed, when "Push to origin" is on). Reason: a track is a staging line, and main is what
    the team protects. **Proposed:** after a squash or rebase merge of the track, forge closes the track and starts
    further work from main rather than reuse the diverged branch.
57. **Decided.** Where User approves in pull-request mode, the hook point after Approve the code does not exist: the
    merge on the host is the sign-off. Setup warns when the pipeline has hooks there, and the team moves them to before
    the pull request opens or after the merge, whichever fits what each hook means.
58. **Proposed.** The GitHub App's permissions: Metadata read (every App), Contents write (push branches, delete
    branches, merge pull requests), Pull requests write (open them), Commit statuses write (forge's gate result),
    Administration read (classic branch protection, 42). Workflows write is needed only to push changes under
    `.github/workflows/`. **Decided:** the App requests Workflows write, so forge can land changes to CI too; review and
    the gates are then the only guard on a change to what runs with the repository's secrets.
59. **Decided.** On a repository with no commit, the first commit is the `.gitignore` forge's setup writes (its data
    and worktrees folders), pushed directly to main: the one exception to 6. Where the host refuses even that push (a
    ruleset restricting creation of the default branch), setup's inventory (42) shows it and the team makes the first
    commit.
60. **Decided.** When a board document's pull request is edited on the host before its merge, forge reads the
    documents as main has them after the merge, runs the checks of "Update pipeline" on them, and writes the version
    from what landed. A failed check leaves the pipeline as it was, with a Decision saying why. Reason: the main line is
    already the source of truth for board documents (a change that came by a merge is read as main has it).
61. **Decided.** After a switch from pull-request mode back to local, a ticket with an open pull request keeps it
    until it is merged or closed on the host; tickets that become `reviewed` after the switch land locally (40 in
    reverse). **Proposed:** a reworked ticket's pull request stays open and the rework pushes to it while its newest
    commit is the bot's (27); an abandoned ticket's branch is deleted on the host (22).
62. **Decided.** A fork is just a repository: forge's pull requests go into the repository forge works on, the fork
    itself, never across to its original. Nothing about forks needs special support.
63. **Proposed.** The build details: the pull request's title is the ticket's title, its body the ticket's summary
    with a link to the ticket in Gaia; `blockers[]` is needs-approval, checks-pending, checks-failing, behind-main,
    conflict, protected, unknown (with the host's words); forge polls about once a minute with conditional requests,
    only tickets with an open pull request; the Decisions use forge's Decision model with the reason and the answers
    they offer; after a merge forge deletes the branch unless the host's own setting already does; the pipeline
    update that switches the mode lands by the old road, since work in flight keeps the landed version.

## Open

- **Auth and onboarding**: postponed by User; includes the fleet broker and a containerised forge's authentication to
  Hestia, which Hestia does not have yet.

## Out of scope

- How to spin up several forges for one repository: the fleet, the fleet manager and its keys (18), containers as the
  only form (30). Postponed by User.
- The Airlock's state shared by several forges. Direction, Decided: Hestia keeps each target's Airlock slot and the
  merge order as records (a lease, first claim wins); the forge holding the slot merges, gates and lands; Hestia stays
  data. Designed with the fleet, not in this plan.
- Gaia offering a re-review when commits from outside forge land on a pull request. For later.
- The host's own CI pipelines, and waiting on them.
- Managing a team (members, roles, invitations); assigning stages to team members and waiting on a named person (with
  roles; an added field of `waitsOn`, non-breaking).
- Connectors such as Jira or GitHub issues; a webhook receiver; out-of-process adapters; Bitbucket and other hosts.
- Hestia's authentication and roles; agents each in a container of their own.

## Open risks

- Changing `reviewed` touches the lifecycle's legality matrix, what settles a dependency (50) and their specs; code that
  reads a main-line `reviewed` as "landing right now" becomes wrong.
- A bot as commit author changes what every forge in pull-request mode does today.
- Not yet checked against the hosts' docs: the GitHub App manifest flow, whether conditional requests answered 304 leave
  the rate limit untouched, and each host's exact mergeability fields. GitLab's read roles need a real call with a
  Developer bot.

## Next steps

1. Carry the stage-model points (32 to 38) into Hestia's ticket model before that work is sized.
2. Check the open-risk facts against the hosts' docs, and make the GitLab read calls.
3. Settle authentication and onboarding.

**Resume here.** Every point raised is Decided, Proposed, Postponed or out of scope. A new discussion starts with
authentication and onboarding, or with a Proposed point User wants settled. The page
`output/pull-requests.md` beside this file (compiled to `output/pull-requests.html` with `template/`) explains this plan
for people; `history.md` holds
the host facts' sources.
