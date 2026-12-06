# Lines from 4.H with no owner in stage 4

Paths are from `apps/forge/`. What 4.H did not build, each with the owner it proposes.

1. **The agent hook in the end to end** (`lines/4-D-to-4-H.md` item 10). `HephaestusDrivePass.hooks.spec.ts` and its twin
   still drive script hooks only. An agent hook that says no and passes on the next version, and one with "May change
   the code" whose commits pass Build gates again, need the git recording to hold the hook's instructions on the main line
   (`show <main>:forge/agents/<hookId>.md`), the snapshot's and the worktree's calls (`status`, `for-each-ref`,
   `worktree list`, `reset --hard`) in `src/lib/git/RecordedGitAnswers.integration.spec.ts` and `RecordedGitFlow.ts`,
   and a fake agent scenario that reports a hook's verdict (`FakeAgentAdapter`'s session planner, per launch request). The
   worktree hook's own git calls have no recorded answer either: `status --porcelain=v1 --untracked-files=all` (the first
   launch's clean check, as a snapshot's) and `clean -f -d --quiet` (`restoreWorktreesAtHandedOverCode`), so the first
   launch's start, the move of a run that committed from `in-customs` to `gating` in `settleRuns`, and the worktree put back
   have no spec. Each needs its shape in the recording first. This is part of 4.H's "Done when" (the cut's end to end,
   section 2, and `lines/4-D-to-4-H.md` item 10), not met; it waits only for a git recording the workflow schedules, since
   recordings run one at a time. The Board, the sessions file, the gating and the launch texts
   are held by `HookRuns.spec.ts`, `AgentHookSessions.spec.ts`, `HookCommitGates.spec.ts`,
   `HephaestusWording.nextGates.spec.ts` and `LaunchFacts.returnedWork.spec.ts`. Proposed owner: a recording step of 4.H
   that the workflow schedules before stage 4 closes; else 9.C, which retakes every recording.
2. **The gate verbs and [178]** (`lines/4-D-to-4-H.md` item 5): a `gate` verb still applies a draft that holds an agent
   hook with no instructions on the main line; such a hook's run is refused at its launch (`instructions-missing`).
   Proposed: move `PipelineDraftControls.instructionsProblemOf` to a file of its own under `src/services/control/` and join
   it to `SettingControls.definitionProblemOf`. Proposed owner: 6.B, which owns the setup's controls next.
3. **A script hook's instance** (`lines/4-D-to-4-H.md` item 8): a line paused by a clean quit is launched again as its
   next instance while its job's `childInstance` stays 1, so `RunContextFiles` may remove that instance's read copies.
   Proposed: a `Jobs` move that records the instance when `ScriptHookRuns.recordLaunches` sees a higher one. Proposed
   owner: the next package that owns `ScriptHookRuns.ts`.
4. **The red handoff message of a hook** (`resources/prompts/RedHandoffMessage.md`): its last sentence says a red after
   the last resume "parks the ticket for User"; for a hook with "May change the code" the run could not run and the
   ticket waits for User at its hook point. Proposed: a fill for that sentence, worded per job kind. Proposed owner: 9.B,
   with the glossary.
