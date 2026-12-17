# Pull requests on the code host: history

The record behind `plan.md`, for the implementation handoff: how each decision came about, what was rejected and why,
the facts checked with their sources, the reviews and what became of them, and the earlier documents the plan
supersedes. Append only; `plan.md` holds the design as it stands.

## Documents the plan supersedes

- `docs/research/code-host/pull-requests.md` as written on 12 December 2026 described a **code-host connector beside
  Hestia**, an **inbox** for the connector's reports and **public events** for its work, and said that with User review
  configured **User decides the merge on the host only** and a closed pull request makes the ticket wait in Gaia with
  today's moves. It called the system "foundry". All of that is replaced: the code host is a port of the forge (#7),
  the forge polls the host itself (#10), User may merge through Gaia (#20), a close is a Decision (#22). The living
  design page made from this plan now lives in `output/` beside this file.
- The Hestia contract direction of 16 December (`.claude/.evidence/hestia-contract-direction/plan.md`) replaced the
  inbox with ticket requests and external references; the plan builds on that model (its chapter "What this builds
  on").
- The memory "remote-state storage server decisions" (12 December) still describes the connector inbox; the Hestia
  direction of 16 December already superseded that part.

## How the decisions came about

In order of the discussion, with User's words where they settled something.

1. **First-class PR flow.** User: the PR flow "has to be a first-class citizen", GitHub and GitLab, may be a connector
   or part of the pipeline; review in the IDE or browser; merge via Gaia or the host; ticket state always current;
   local work and direct landing stay supported. Later: "NOT default, but supported out of the box" (#1, #2).
2. **Merge through Gaia.** This reversed the 12 December rule "User decides the merge on the host only". The hard case:
   a Gaia sign-off is no host approval. User chose (a) Gaia merges only where the host would accept it, plus (c) User
   approves on the host; (b) Gaia approving with User's token was rejected (#20).
3. **Merge on the host is the sign-off; close.** User agreed. A close first became "rejected" (branch alive) or
   "abandoned" (branch deleted); User then replaced both with "PR closed in Gaia and have the user decide", accepting
   that User acts twice ("it will be sorted when the system is in use") (#21, #22).
4. **Port or connector.** Claude argued a connector cannot be commanded under the Hestia rework (§7). User asked for a
   glossary of port and connector, then "could we make it a port as a plug-in?". Claude separated (a) workspace
   packages, (b) runtime-loaded packages, (c) out-of-process plug-ins; User: "building A will be first. That settles
   the connector / port" (#7, #8).
5. **Polling.** User: "polling is fine to start with", with a retrigger from Gaia (#10).
6. **Approve vs merge.** User believed an author can approve their own PR ("This is false, I have made a PR … and I can
   merge it"). Claude showed the screenshot had no review requirement: merging and approving are separate; User: "I
   misunderstood" (#12).
7. **Fact check on approval rules** (User: "fact check this"): see Facts below. It showed the bot must also be the
   committer on GitLab, and that GitHub's last-push rule depends on who pushes.
8. **Credentials.** User: setup of GitHub/GitLab/local is part of pipeline setup, local can add a host later; the flow
   originates there. User raised a fleet manager "in charge of making sure a forge has the keys"; Claude amended it to
   a broker of narrowed tokens (#15, #17, #18). Later User postponed the fleet entirely.
9. **Docker.** User proposed a forge per docker image, N agents inside, keys inside. Claude: the image is the engine
   (User: "hestia lives outside of it"), "always" breaks the macOS Claude login, confinement and IDE review, keys never
   in an image. User clarified "forge" means Hephaestus and Talos; Gaia and Hestia are apps of their own (#29–#31).
10. **Fresh main.** User wanted Gaia able to update a ticket's branch with main at any point; clarified: "an up to date
    main when main is needed … making worktrees … and merging main into the worktree before merge", "same for pipeline
    setup", Gaia offers "update branch" with optional re-review; "I want to use it to only review branches that are
    actually up to date", "I want the user", "the system does not know when a user started his review", "so a manual
    update button so that the user can choose to update is fine". Claude then found the button already exists as
    Bring-up. Later (review finding 6) User: "When a stage reaches User Code approval, it is already up to date as
    part of the pipeline. The review step will merge main into the branch before handing off" — the review's catch-up,
    today's behaviour (#24, #25).
11. **Stages.** "If a merging pass does not land, it goes to awaiting-merge with a notification"; Claude checked that
    "Awaiting merge" is how `reviewed` is shown. User: "reviewed means that it is available for merge, Airlock can do
    this, or the user does it". The notification is a Decision, visible on the ticket in the kanban and other views
    (#23, #36). PR facts: User first suggested external references, then "I agree with your position" (git part)
    (#32–#34). `waitsOn: code-host` was rejected: "we don't wait on code-host unless we actually wait on pipelines" (#38).
12. **Push to origin.** User: "a default on toggle on the pipeline merge step. If no origin, then fail silently";
    refined to "only ignore the toggle if no origin is configured, the rest should be addressed"; "push to origin should
    be in the merge part, git tab is for git details, not flow" (#3, #49).
13. **Document PRs.** "only user merges on host if they are the ones to approve"; "In the case of a pipeline edit,
    forward the user to the pr to merge. If the repo is configured not to push to main and that a review is required
    then we can't do it another way" (#39).
14. **Mode switch timing.** "PR mode will affect tickets that are finishing review mode … after the agent review and
    the review gates?" (#40).
15. **Setup and host rules.** "can we inventory how the repo is configured with the pipeline agent?" — Claude: the
    forge reads, the agent reasons; User accepted after the fact check, and preferred "a warning so we can reconfigure
    things" over refusing (#41, #42).
16. **Identity details.** Local mode keeps User's identity; no `Co-authored-by` by default, configurable "subject to
    preference", on the Git tab ("the pipeline would have a git tab") (#43, #44, #49).
17. **Gates.** "post it" (#45); "if there is a pr-flow, the merge gates should be in the pipelines, not in forge"
    (meaning the host's CI); "in airlock mode, gaia runs the merge gates, and merges if they pass" (read as forge);
    "the CI is extra" (#46, #47). Rework counting: "not for now … Gaia could offer a re-review … but thats for later"
    (#48).
18. **Defaults and identities after the first review.** "Default stays airlock-only"; "bot authors and makes the pr.
    User should be [able] to make changes, then another reviewer approves … The optional most recent push should be
    disabled for this flow", then "1 and 2 are up to the team, not our problem" (#5, #13).
19. **After the Fable review:** dependencies settle on landing (#50); origin is the truth when the push is on (#51);
    one default for every board (#3); "if there is a pr, the merge method is that that pr is merged or not" (#52); "host
    compares" (#53); identity at a mode switch: "accept, fine edgecase" (#54); Gaia's merge records the bot: "thats fine,
    will be better once there is identity in forge" (#55, first form); then "we will have a team in gaia, with roles and
    names and code signatures … design the abstraction as if it's already there", "the actual team management can come
    later", persons are for "tracking who approved something, determining who has to do something, tracking who changed
    something", "not much more", "a merge action is something forge will keep, there is no commit for a merge that can
    be signed by the user" (#55, final form).
20. **Airlock in Hestia.** "for airlock, we may need to centralize it in hestia"; Claude: state, not behaviour; User:
    "centralise the Airlock's state, not part of this plan".
21. **Branches User touched.** "if the pr is hand edited, for now forge will not touch it again"; "so if the last commit
    is not signed by a bot, forge cant touch it" (#27).
22. **Tracks, hooks, first commit, edited docs, mode switch back, forks, CI files, board name:** "only Merge to main
    through a PR" (#56); hook point: "agreed" (#57); "first commit can be the .gitignore, directly to main" (#59);
    edited document PR: "agreed" (#60); switch back: "agreed" (#61); forks: "If we work on a forked repo, we merge
    things into the [forked] repo, not its original" (#62); Workflows permission: "request it" (#58); board name: "leave
    for now".

## Argued and rejected

- The code host as a connector: landing commands it, and a connector may not be commanded.
- A plug-in loader for adapters: one adapter, a public API before 1.0, third-party code with merge rights.
- Gaia approving with User's own host token; later, acting on the host as a person at all (persons are records only).
- Inferring abandoned or rejected from a close and a deleted branch.
- Refusing a pipeline that does not fit the host's rules; refusing the sign-off while behind main.
- `waitsOn: code-host` for an open pull request.
- The pull request as an external reference.
- Waiting on the host's CI or its auto-merge for Airlock-only boards; choosing the merge method.
- Centralising the Airlock's behaviour in Hestia.
- A "personal mode" with User's own token (cut by Claude after the review).
- A pipeline option to update branches at every stage start (Claude dropped it once main is fresh where it is read).

## Reviews

**Fable review of the plan** (findings and outcomes):

1. `reviewed` settles dependencies (`Statuses.ts`): accepted, #50.
2. Local main vs origin's main undefined; push default for existing boards: accepted, #51 and #3.
3. Airlock-only merge on a moved main; squash breaks ancestry checks: accepted, #52 and #53.
4. Commit identity vs the mode switch: accepted, #54.
5. Gaia merge recorded as the bot; anyone reaching Gaia merges: accepted, #55.
6. The update at entry reversed a rule and was unspecified: resolved, the review's catch-up already does it (#25).
7. Recommending "require up to date" fights #25: accepted, #28 (host CI and merge trains in charge).
8. Bring-up on a PR: lease, Customs, reset: accepted, #27.
9. Edge cases (hook point, tracks, empty repo, switch back, forks, workflows, token lifetime): #56–#62, #58, #17.
10. Weak proposals 4, 14, 16, 35, 37, 10 vs 38: revised or cut.
11. Build gaps: #63 (Proposed).
12. Plan and page disagreed: fixed.

**Fable evaluation of the brainstorm skill** (same session): led to the skill's rules on checking for existing
features first, short answers, one question per turn, unconfirmed points kept as Proposed, the `❓ Next` heading,
research in background subagents, the glossary describing the system as it is, and this history file.

## Facts checked, with sources

- GitHub: a pull request's author cannot approve it, not a setting —
  docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews
- GitHub: "Require approval of the most recent reviewable push" blocks only the last pusher; no rule for adding
  commits — docs.github.com/…/managing-protected-branches/about-protected-branches; rulesets: docs.github.com/…/available-rules-for-rulesets
- GitLab (Premium/Ultimate): "Prevent approval by merge request creator" on by default, overridable; "Prevent approvals
  by users who add commits" off by default, excludes git author and committer; co-authors not mentioned —
  docs.gitlab.com/user/project/merge_requests/approvals/settings/
- GitLab: project access tokens create a bot user, API and git over HTTPS; Premium on GitLab.com —
  docs.gitlab.com/user/project/settings/project_access_tokens/
- GitHub: App installation tokens for git over HTTPS (`x-access-token`), one hour —
  docs.github.com/…/authenticating-as-a-github-app-installation
- GitHub App permissions: rules for a branch Metadata read (from a summary of the page); branch protection
  Administration read; a branch Contents read; Workflows needed for `.github/workflows` —
  docs.github.com/en/rest/authentication/permissions-required-for-github-apps,
  docs.github.com/…/choosing-permissions-for-a-github-app
- GitLab: protected branches readable, no role documented; `merge_method` readable by any role; approval rules Premium —
  docs.gitlab.com/api/protected_branches/, docs.gitlab.com/api/projects/, docs.gitlab.com/api/merge_request_approvals/
- GitHub auto-merge takes `expectedHeadOid`, App use undocumented; GitLab `auto_merge` with `sha`, 409 on mismatch —
  docs.github.com/en/graphql/reference/pulls, docs.gitlab.com/api/merge_requests/
- Forge code: default approver `airlock-only` (`PipelineDefaults.ts`), worktrees made with `git worktree add -b`
  (`RecordedGitFlow.ts`), `reviewed` settles dependencies (`Statuses.ts`), the review's catch-up
  (`TargetCatchUps.ts`), Bring-up and "nothing merges main unasked" (`.claude/rules/forge.md`, Tickets), the setup's
  research findings (`apps/forge/skills/forge-pipeline/SKILL.md`).

**Unverified:** the GitHub App manifest flow; whether 304 answers leave the rate limit untouched; each host's exact
mergeability fields; GitLab read roles (needs a real call with a Developer bot); GitLab issue tracker on co-author
trailers.
