# Context pipeline: where the build stands, and how to go on

Written on 2 December 2026, when User paused the run in stage 3, and brought up to date on 6 December 2026, when User
paused it again in stage 9, two packages before its end. It starts the next session. It is a
map of the run's state and of User's standing instructions; the behaviour stays in
[`../context-pipeline.md`](../context-pipeline.md) section 2 (decisions 1 to 183), the plan in
[`../context-pipeline-handoff.md`](../context-pipeline-handoff.md) section 7, and the status per package in
[`README.md`](README.md). Where this page and those differ, they win.

## 1. Where everything is

- **The run's branch:** `claude/forge-context-pipeline-eb2941`, in the worktree
  `.claude/worktrees/forge-context-pipeline-eb2941` of the main checkout. It was fast-forwarded on 1 December to the
  earlier branch `claude/forge-context-pipeline-6348af` (`2d0eb83b7`), which the handoff still names; the run goes on
  only on `eb2941`.
- **Package branches:** `claude/forge-context-pipeline-eb2941-<stage>-<letter>`, each in
  `.claude/worktrees/<stage>-<letter>`. Every package branch of stages 0 to 8 and 15 of stage 9's 17 are merged into the
  run's branch; the worktrees still exist and can be removed when the run is done (section 6). The drafted cuts ran on
  branches `...-cut-<stage>`, each merged.
- **Not pushed, not on `main`.** `main` is still at `feb77846d`.
- **The run's folder** (this folder): the design notes, the cuts, `run-readings.md` (every reading Claude built where
  no decision settled the behaviour), `stage-<n>-leftovers.md` for stages 1 to 6 and 8, `lines/` (lines handed between
  packages), `reviews/` (each package's review findings and their answers), `owner-questions.md`, and `workflows/`
  (the workflow scripts, section 5).

## 2. What is done

| Stage | State | Run's branch after it |
| --- | --- | --- |
| 0 | 0.A, 0.B, 0.D done on 1 December; 0.C (the frozen route table of [47]) and 0.E (entities taken out, forge 6.0, Gaia 4.7) built and merged | `360686a83` |
| 1 | 1.A designed; 1.B to 1.J built and merged: the versioned record, its draft, the commands, the contract, Gaia's view and edit mode's frame, the dark theme | `3c12fb764` |
| 2 | 2.A designed; 2.B to 2.H built and merged: the storage port and the files adapter, `forge/`, artifacts in the model, the job folder and the hand-over, the frozen ticket, the contract, Gaia's artifacts | `b733ea95f` |
| Design ahead | The notes of 3.A, 5.G, 5.H and 6.A written and reviewed | `d0578e6bb` |
| 3 | 2.I (finished from its branch) and 3.B: the hook-point state on every path | `73f27232b`, closed Fri 20:19 |
| 4 | 4.A to 4.J: hooks by a script and an agent, outcomes and counts, "May change the code", decision 183 (4.E), the contract and Gaia | `43a79cf1b`, closed Sat 00:14 |
| 5 | 5.A to 5.O: approvals in the record, sign-offs, the edit session, halts and moves by hand, the bring-up, the commits of a ticket, the approval of the code, the contract and Gaia | closed Sat 09:52 |
| 6 | 6.A to 6.P: instructions, agent steps, gate steps and prepare steps, board documents in the draft, the gates' statistics, the contract and Gaia's steps, gates and editors | closed Sat 15:35 |
| 7 | none: rewinding is parked [154] | |
| 8 | 8.A to 8.I: the setup record, the pipeline a setup starts from, the pipeline agent, Apply, the contract, Gaia's setup | `e800d4741`, closed Sat 20:50 |
| 9 | 15 of 17 merged: 9.A, 9.B, 9.C, 9.D, 9.E, 9.F, 9.G, 9.H, 9.I, 9.J, 9.K, 9.L, 9.N, 9.O, 9.Q | `a0d2c845b` (9.C, Sun 02:40) |

Each stage closed with `bun run verify` green at the root (19 of 19) and `cd apps/forge && bun run verify:integration`
green: at stage 8's close 892 pass, 1 skip (the fake agent's network-outage session, not recorded yet, the owner's gate
G1), 0 fail. What each stage left, with its owner, is in its `stage-<n>-leftovers.md`; `run-readings.md` holds every
reading Claude built where no decision settled the behaviour.

Decisions 174 to 182 are User's answers of 1 December (Claude's recommendation for each); decision 183, of 2 December,
makes the next gate step's gates each code agent's definition of done.

## 3. Where stage 9 stopped

Stage 9 (`cut-stage-9.md`) has 17 packages. Two are left, in this order:

1. **9.M, the by-eye pass of the ticket's screens, the shell and the fleet** (`cut-stage-9.md`, 9.M). Its builder was
   working when User paused the run. Its work is kept: `.claude/worktrees/9-M`, branch
   `claude/forge-context-pipeline-eb2941-9-M`, one commit ahead of the run's branch, `663113388`, "Paint the ticket's
   screens, the shell and the fleet by eye, unfinished", which passed the pre-commit hook (lint and typecheck). It
   holds 38 files: the ticket's detail panel, artifacts and approval views, the inbox, the shell's waiting pill, Flint's
   habitats, the board's stylesheets on the library's popover tokens, `ArtboardScreens.tsx` and
   `Screens.visual.spec.ts`. A copy of the same change as a patch is in the main checkout's
   `.claude/.evidence/paused-2026-12-06/9-M-uncommitted.patch`; its screenshots are in `.claude/.evidence/stage-9-9M/`.
   Not done: whatever its "Done when" still lacks (nobody has checked it), its two reviewers and its merge.
2. **9.P, the by-eye pass closed** (`cut-stage-9.md`, 9.P), after 9.M is merged: the lines 9.D and 9.M wrote for each
   other's files, the complete deviations list in `apps/gaia/docs/design/pipeline.md`, each changed screen painted again.

Then stage 9's close: `bun run verify`, `verify:integration`, `stage-9-leftovers.md` (with `stage-5-leftovers.md` items 27
to 29, which stage 5's second pass gave it), the README, and the run is done.

**Why it was slow overnight.** From 00:18 to 07:29 (local time) 9.M's builder waited on a permission prompt for access
to the evidence folder, `.claude/.evidence/` of the main checkout, which lies outside the package's worktree; nobody
was there to answer it. It cost time, not tokens: nothing else ran after 02:40. User chose on 6 December to allow that
folder in the main checkout's `.claude/settings.local.json` (`additionalDirectories` and Read, Edit and Write rules for
`//Users/alexdemulder/development/forge/.claude/.evidence/**`): it is per machine and gitignored, and a worktree session
uses the main checkout's local file (code.claude.com, settings). A relative rule cannot name the root's folder from a
worktree, since `/path` resolves against the session's working directory. User adds the rule, since Claude does not
change its own permission settings. Before 9.M and 9.P paint again, check that a write there goes through without a prompt; a
painting agent that is still refused keeps its probes in its own worktree's `.claude/.evidence/` (gitignored there
too) and names that path in its report.

**To go on**, either:

- Resume the stopped run: Workflow with `scriptPath` `workflows/context-pipeline-stages.js`, `resumeFromRunId:
  "wf_2acdf2f9-3dd"`, and the same `args` as before (below). Every finished agent comes from cache, and 9.M's builder
  runs again on its existing worktree: its prompt brings in the run's branch and continues from `663113388`. This works
  only while that run's journal exists in the session's folder (`subagents/workflows/wf_2acdf2f9-3dd/`) and only in
  this same session; a changed `args` or script breaks the cache.
- Or, in a new session, start a small workflow for 9.M and 9.P only, with the build, review and integrate steps of
  `workflows/context-pipeline-stages.js` (section 5), then the stage's close; tell 9.M's builder to continue from its
  branch, not to start again.

The `args` of the stopped run, exactly, are in `workflows/stopped-run-args.json`; for a resume they must be identical.

## 4. User's standing instructions

- **Build the full job, without stopping.** "No more questions": where a behaviour comes up that no decision settles,
  build Claude's recommendation and record it in `run-readings.md` (package, question, options, reading, why). Report
  at the end.
- **Run the tests unasked.** At each stage's end run `bun run verify` and `cd apps/forge && bun run verify:integration`
  without asking. The cuts and the handoff still say "ask User first"; User overruled that on 2 December.
- **Commits:** a standing yes for the run's branch and its package branches; never `main`, never a push, never
  `--no-verify`, no AI attribution, one plain subject line.
- **Never** run a forge verb against a real home, and never touch `~/.forge-monitor` or `~/.gaia`.
- **Subagents:** `opus` on every call, effort `medium`, `high` only where a package is marked so.
- **The review loop from stage 3 on** (User, 2 December, after the data of section 7):
  1. One builder per package.
  2. The decisions-and-design reviewer reviews and fixes what it finds itself, then the code-and-rules reviewer does
     the same, one after the other so they never edit at once. The code reviewer checks
     `~/coding-conventions-new.md` section by section and cites the section of each convention finding.
  3. A re-review, which also fixes, only when the reviewers' fixes changed 200 lines or more of code and specs
     (docs, recordings and frozen tables not counted); at most two.
  4. A finding a package cannot fix is escalated to its owner as lines and not raised again.
  5. Every agent, whatever its role, reads `~/coding-conventions-new.md` in full with the Read tool before it touches
     code.
  6. A design note gets the two reviewers, one after the other, each fixing the note.

## 5. How the workflows run

`workflows/context-pipeline-stage.js` is the stage workflow with the loop of section 4. It takes `args`:
`{ "stage": "<n>", "extra": "<what the cut step must know>" }`. One run:

1. **Cut:** an agent (opus, high) writes `cut-stage-<n>.md` from the handoff's stage, the code on the run's branch,
   the lines and the leftovers, commits it with the README, and returns the groups and the merge order.
2. **Per group:** its packages in parallel worktrees: a design note first where the cut says so, then build, then the
   reviews of section 4.
3. **Integrate:** each package, in the merge order, brings in the run's branch and is merged with `--no-ff`; typecheck
   and lint after each merge, plus the checks the cut names.
4. **Stage end:** `bun run verify` and `verify:integration`, fixed until green; `stage-<n>-leftovers.md`; README
   "Next".

Start it with the Workflow tool: `{ scriptPath: "<this folder>/workflows/context-pipeline-stage.js", args: {...} }`.
`workflows/context-pipeline-design-notes.js` wrote the design-ahead notes; a later design note can be written the same
way.

Agents in a workflow are refused writes outside the session's first worktree unless they switch into their package's
worktree with EnterWorktree; the prompts say so.

**From 4 December:** `workflows/context-pipeline-stages.js` runs the remaining stages back to back (`args`: `{ "stages":
["3", "4", "5", "6", "8", "9"], "extra": { "<stage>": "<what its cut must know>" } }`), at User's instruction to run as
much in parallel as possible: a stage's cut returns a dependency graph, every package starts as soon as the packages it
depends on are merged, merges go in one at a time as packages finish, and the next stage's cut is drafted on its own
branch while the current stage builds.

## 6. What is left

- **9.M and 9.P, then stage 9's close** (section 3): about 3 to 4 hours, if nothing stalls.
- **After the run:** remove the package worktrees and branches (`git worktree remove`, then `git branch -d`), all
  merged; `design-ahead` and the `cut-<stage>` branches too. Nothing is pushed and nothing is on `main`: merging the
  run's branch into `main` and pushing are User's to ask for.

Added to the plan on 2 December by User, as decision 183: **the gates are each code agent's definition of done.**
Every agent that works on the code is given the gates of the next gate step that runs on its commits, and runs them
itself before it hands over. It is built in 4.E (merged).

## 7. The review data of 2 December

Mined from the workflows of stages 0 to 2 and the design notes (22 units):

- The two reviewer lenses found 142 and 155 defects; 42 (14%) were found by both. Each lens found 83 to 108 fixed
  defects the other did not. Only 6 of 297 findings were rejected as wrong.
- The first recheck found 10 new defects, mostly regressions of the fixes; the second 2 majors; the third nothing new
  (it re-raised escalated blockers).
- Review fixes changed a median of 216 lines of code and specs per round (278 in the first round, at most 766). Every
  code regression came from a fix of 200 lines or more (1.H 200, 2.E 621, 2.D 674, 1.F 766), hence the threshold of
  section 4.
- Builders mostly read the conventions (8 of 10 seen); reviewers (7 of 34) and fixers (1 of 26) mostly did not, hence
  rule 5 of section 4.

## 8. The prompt of the next session

Start a session in `.claude/worktrees/forge-context-pipeline-eb2941` and paste:

```
Continue forge's context pipeline in this worktree. Read
docs/monorepo/context-pipeline-implementation/continuation.md first and in full, then its README.md,
cut-stage-9.md (9.M and 9.P) and stage-8-leftovers.md. User's standing instructions are in continuation.md
section 4: build without questions, record readings in run-readings.md, run verify and verify:integration
unasked at the stage's end, commits on the run's branch and its package branches only, never main, never a
push. Finish stage 9: 9.M from its branch (continue, do not start again), its two fixing reviewers and its
merge, then 9.P, then the stage's close, with the build, review and integrate steps of
workflows/context-pipeline-stages.js. First check that the main checkout's .claude/.evidence/ is allowed
without a prompt (continuation.md section 3); a painting agent that is refused it keeps its probes in its own
worktree's .claude/.evidence/ and names the path in its report.
```
