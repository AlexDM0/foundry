# Context pipeline: where the build stands, and how to go on

Written on 2 December 2026, when User paused the run in stage 3, brought up to date on 6 December 2026, when User
paused it again in stage 9, and on 11 December 2026, when the run ended: every package is merged and stage 9 is
closed. The leftovers round after it and a second, third, fourth and fifth leftovers round are done too (section 3). What is left is in
[`stage-9-leftovers.md`](stage-9-leftovers.md) and section 6. It is a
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
  `.claude/worktrees/<stage>-<letter>`. Every package branch of stages 0 to 9 is merged into the
  run's branch; the worktrees still exist and can be removed when the run is done (section 6). The drafted cuts ran on
  branches `...-cut-<stage>`, each merged.
- **Not pushed, not on `main`.** `main` is still at `feb77846d`.
- **The run's folder** (this folder): the design notes, the cuts, `run-readings.md` (every reading Claude built where
  no decision settled the behaviour), `stage-<n>-leftovers.md` for stages 1 to 6, 8 and 9, `lines/` (lines handed between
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
| 9 | 9.A to 9.Q, all 17 merged, 9.M and 9.P last; closed on 11 December | `d562dabb1` (9.P), then the close's doc commits |

Each stage closed with `bun run verify` green at the root (19 of 19) and `cd apps/forge && bun run verify:integration`
green: at stage 8's close 892 pass, 1 skip (the fake agent's network-outage session, not recorded yet, the owner's gate
G1), 0 fail. What each stage left, with its owner, is in its `stage-<n>-leftovers.md`; `run-readings.md` holds every
reading Claude built where no decision settled the behaviour.

Decisions 174 to 182 are User's answers of 1 December (Claude's recommendation for each); decision 183, of 2 December,
makes the next gate step's gates each code agent's definition of done.

## 3. How stage 9 ended

9.M continued from its paused branch, took its two fixing reviewers and was merged; 9.P followed with its reviewers and
its merge (`d562dabb1`). The close ran `bun install --frozen-lockfile`, `bun run verify` and `verify:integration`, all
green (results in `stage-9-leftovers.md`), pointed Gaia's design documents at the pipeline's own artboards
(`lines/9-G-unowned.md` items 1 and 2), and wrote `stage-9-leftovers.md`. The items earlier leftovers files gave to
stage 9's close (`stage-5-leftovers.md` items 27 to 29, `lines/6-P-unowned.md` items 5 and 6) are code changes of
forge's domain; the close lists them there for a round after the run rather than building them.

**The leftovers round**, also on 11 December, took the items of `stage-9-leftovers.md` in nine packages, L-A to L-H and
L-S, each in `.claude/worktrees/L-<letter>` on `claude/forge-context-pipeline-eb2941-L-<letter>`, merged one at a time
(`bee685d6b` to `fad8511d9`). Forge is at 7.10, Gaia at 4.22. Its close ran `bun run verify` (19 of 19) and
`verify:integration` green and marked each item done, partly done or open; its readings are in `run-readings.md`,
"Leftovers".

**The second leftovers round**, also on 11 December, took items 13, 14, 26, 27 and 28 in four packages, M-26, M-27,
M-28 and M-E, each in `.claude/worktrees/M-<key>` on `claude/forge-context-pipeline-eb2941-M-<key>`, merged one at a time
(`f78b21718` to `850124a41`). Its close ran `bun run verify` (19 of 19) and `verify:integration` (899 pass, 1 skip, 0
fail) green with no fix, and marked each item in `stage-9-leftovers.md`; its readings are in `run-readings.md`, "Leftovers".

**The third leftovers round**, on 12 December, took item 14's open cases and item 26's last case in four packages, N-A,
N-B, N-C and N-D, each in `.claude/worktrees/N-<key>` on `claude/forge-context-pipeline-eb2941-N-<key>`, merged one at a time
(`a9c010319` to `c9e23db0f`). Its close ran `bun run verify` (19 of 19) and `verify:integration` (912 pass, 1 skip, 0
fail) green with no fix, and marked each item in `stage-9-leftovers.md`; its readings are in `run-readings.md`, "Leftovers".

**The fourth leftovers round**, on 12 December, took item 29 and item 14's last two parts in two packages, P-29 and P-14,
each in `.claude/worktrees/P-<key>` on `claude/forge-context-pipeline-eb2941-P-<key>`, merged one at a time (`8806fb5aa` and
`6b2a744f1`). Its close ran `bun run verify` (19 of 19) and `verify:integration` (915 pass, 1 skip, 0 fail) green with no
fix, and marked items 14 and 29 done in `stage-9-leftovers.md`; its readings are in `run-readings.md`, "Leftovers".

**The fifth leftovers round**, on 12 December, took item 30 and item 14's last case in two packages, Q-30 and Q-14, each in
`.claude/worktrees/Q-<key>` on `claude/forge-context-pipeline-eb2941-Q-<key>`, merged one at a time (`3b68772cd` and
`50f6eda3d`). Its close ran `bun run verify` (19 of 19) and `verify:integration` (920 pass, 1 skip, 0 fail) green with no
fix, and marked items 14 and 30 done in `stage-9-leftovers.md`; its readings are in `run-readings.md`, "Leftovers".

Never resume a stopped workflow run of this pipeline (`resumeFromRunId`): its cache is positional, and the stage workflow
starts agents in parallel, so on 6 December such a resume ran stages 3 to 6 again instead of reusing them.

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

- **For User, none of it done:** merging the run's branch `claude/forge-context-pipeline-eb2941` into `main` (still at
  `feb77846d`), pushing, and removing the merged package worktrees and branches (`git worktree remove`, then
  `git branch -d`), the leftovers rounds' `L-<letter>`, `M-<key>`, `N-<key>`, `P-<key>` and `Q-<key>` ones included, with `design-ahead` and the `cut-<stage>` branches.
- **For later rounds:** the one item of `stage-9-leftovers.md` still open after the fifth leftovers round, 15 (the
  owner's gate G1, which needs User); and the open items of the earlier leftovers files whose owners are rounds after the run.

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

## 8. The next session

The run and its five leftovers rounds need no further session. A round that takes an open item of `stage-9-leftovers.md`
starts from that item, the
decisions of `../context-pipeline.md` section 2 and `~/coding-conventions-new.md`, on a branch of its own.
