# Context pipeline: where the build stands, and how to go on

Written on 2 December 2026, when User paused the run in the middle of stage 3. It starts the next session. It is a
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
  `.claude/worktrees/<stage>-<letter>`. Every branch of stages 0, 1 and 2 is merged into the run's branch; their
  worktrees still exist and can be removed (section 6).
- **Not pushed, not on `main`.** `main` is still at `feb77846d`.
- **The run's folder** (this folder): the design notes, the cuts, `run-readings.md` (every reading Claude built where
  no decision settled the behaviour), `stage-1-leftovers.md` and `stage-2-leftovers.md`, `lines/` (lines handed between
  packages), `reviews/` (each package's review findings and their answers), `owner-questions.md`, and `workflows/`
  (the two workflow scripts, section 5).

## 2. What is done

| Stage | State | Run's branch after it |
| --- | --- | --- |
| 0 | 0.A, 0.B, 0.D done on 1 December; 0.C (the frozen route table of [47]) and 0.E (entities taken out, forge 6.0, Gaia 4.7) built and merged | `360686a83` |
| 1 | 1.A designed; 1.B to 1.J built and merged: the versioned record, its draft, the commands, the contract, Gaia's view and edit mode's frame, the dark theme | `5741334c7`, then `3c12fb764` |
| 2 | 2.A designed; 2.B to 2.H built and merged: the storage port and the files adapter, `forge/`, artifacts in the model, the job folder and the hand-over, the frozen ticket, the contract, Gaia's artifacts | `b733ea95f` |
| Design ahead | The notes of 3.A, 5.G, 5.H and 6.A written and reviewed, each finding answered in the note | `d0578e6bb` |
| 3 | Cut (`cut-stage-3.md`, committed `8f3b23ab6`); 2.I in progress; 3.B not started | `8f3b23ab6` |

At `b733ea95f`, the end of stage 2: `bun run verify` green at the root (19 of 19), and `cd apps/forge && bun run
verify:integration` 871 pass, 1 skip (the fake agent's network-outage session, not recorded yet), 0 fail.

Decisions 174 to 182 are User's answers of 1 December to the nine questions of the 1.A and 2.A notes: User took
Claude's recommendation for each.

## 3. Where stage 3 stopped

Stage 3 has two groups, one package each (`cut-stage-3.md` section 2): **2.I**, the work 2.D left (the ticket's text as
its own document, the spec and plan on the storage port, the artifact sessions, a run's context through
`readFilesForRun`, what a run made its files from), then **3.B**, the hook-point state on every path, cut from the
commit after 2.I is merged.

The workflow was stopped while 2.I's builder was working. Its work is kept:

- `.claude/worktrees/2-I`, branch `claude/forge-context-pipeline-eb2941-2-I`, five commits ahead of the run's branch,
  the last `bb4a4310b`, which commits the builder's unfinished edits of `.claude/rules/forge.md`,
  `apps/forge/docs/cli.md` and `apps/forge/docs/reference/refusals.md` so that nothing is lost. Every commit passed the
  pre-commit hook (lint and typecheck).
- Not done in 2.I: whatever its "Done when" in `cut-stage-3.md` section 4 still lacks, its review and its merge. The
  builder had not reported, so nobody has checked its state against the "Done when".

To go on: run the stage workflow for stage 3 again (section 5). Its cut step sees `cut-stage-3.md` already committed;
tell it so in `extra`, and that 2.I's branch exists and its builder resumes from it (the build prompt brings in the
run's branch and continues in an existing worktree). Or resume the stopped run with `resumeFromRunId:
"wf_d20d2878-168"` while its journal still exists; the cut comes from cache and 2.I's build runs again on the existing
worktree.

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

| Stage | Packages | Note | Rough time |
| --- | --- | --- | --- |
| 3 | 2.I (finish), 3.B | 3.A done | 3 to 5 h |
| 4 | 4.A to 4.G (hooks) | none needed | 6 to 8 h |
| 5 | 5.A, 5.B, 5.G, 5.H, 5.C, 5.D, 5.E, 5.F (approvals) | 5.G and 5.H done | 7 to 9 h |
| 6 | 6.A to 6.F (steps, instructions, gates) | 6.A done | 6 to 8 h |
| 7 | none: rewinding is parked [154] | | |
| 8 | 8.A to 8.E (setting up a board) | none | 4 to 6 h |
| 9 | 9.A to 9.D (remove the replaced, documents and rules, versions and recordings, the by-eye pass) | | 3 to 5 h |

The times assume the review loop of section 4; stage 1 took about 9 hours and stage 2 about 7 on the earlier, heavier
loop. Each stage's leftovers file names what an earlier stage handed to it; the stage's cut gives each an owner.

Added to the plan on 2 December by User, as decision 183: **the gates are each code agent's definition of done.**
Every agent that works on the code is given the gates of the next gate step that runs on its commits, and runs them
itself before it hands over, so no red gate of that step sends the work back. It is built in 4.E with the function
that answers "the next gate step after this run" (handoff section 3.9 and 4.E); 5.G, 6.B and 6.C use the same
function.

Known items that wait for a later stage, beside the leftovers files:

- The setup's draft still lives in `pipeline-setup.json`, and the old `Pipeline` type stays for it and for Gaia's old
  documents: 8.A, 6.D and 9.A.
- Gate profiles keyed by the gate's id: 6.C.
- `apps/gaia/docs/design/pipeline.md` still draws the Entities step, the level rail and the Mono screens: 9.B.
- Once the run is done: remove the package worktrees and branches (`git worktree remove`, then `git branch -d`), all
  merged; `design-ahead` too.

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
cut-stage-3.md and the handoff's section 7 for stages 3 to 9. User's standing instructions are in
continuation.md section 4: build the full job without questions, record readings in run-readings.md, run
verify and verify:integration unasked at each stage's end, commits on the run's branch and its package
branches only, never main, never a push. Go on with stage 3 (2.I from its branch, then 3.B) using
workflows/context-pipeline-stage.js, then stages 4, 5, 6, 8 and 9 the same way.
```
