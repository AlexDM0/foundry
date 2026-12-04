# Lines from 4.C to 4.D

Paths are from `apps/forge/`. What 4.C built for 4.D's join, and what 4.D wires, records or words.

## The job kinds and their states

1. `JobKind` has `agent-hook` and `script-hook`, `JobRole` has `hook-agent`, and `JobOutcome` has `said-yes`, `said-no`
   and `could-not-run` (`@types/Job.ts`, `constants/JobStates.ts`). A hook's job carries `hookId` (`Job.hookId`,
   `JobLaunch.hookId`), stored in `progress.json` (`hookId: "hook-<n>"`, validated as a numbered id) and logged on
   `job-launched` as `hookId`. A `script-hook` job has role `null`, so no agent child launches for it
   (`AgentChildLaunch.jobsNeedingAChild` takes jobs with a role only): 4.D launches it through 4.B's line.
2. `job-ended` has `findings` (`optional-findings`, a list of text), set only when a hook's agent reported findings with
   its verdict (`JobEnding.findings`). The work that a `said-no` returns reads them there; 4.D's return names them.
3. Both kinds launch while their ticket waits at a hook point (`Jobs.ts`, `JOB_KINDS_LAUNCHED_AT_A_HOOK_POINT`). Neither
   holds a launch slot (`LaunchSlotUtil`): a hook's run is the hook point's own work. `launchJob` does not check that
   the ticket waits at a hook point, nor that its version names the hook: the Playbook's step that launches a run does.
4. Neither kind is in the monitor nor the summary (`MonitorSnapshotAssembly.ts`, `BoardState.ts`), as a document agent
   and an effect reading are not; 4.I adds them to the board document.

## The agent hook's launch

5. 4.C takes the hook from `DrivePassRequest.agentHookRunOf` (`AgentHookSessions.AgentHookRun`): its id, name,
   instructions' name under `forge/agents/`, model, effort, bound in turns, Context names, whether the Context names the
   constitution, whether it reads code, its Delivers. Absent, `NO_AGENT_HOOK_RUNS` answers `null`. 4.D wires it in
   `HephaestusForeground.ts` and the harness from 4.A's hook of the ticket's version
   (`TicketAtHookPoint.pipelineVersion`, [176]); the hook has no secret field, so an agent hook gets none [21].
6. The launch (`AgentChildLaunch.launchAgentChild`) reads `forge/agents/<name>.md` at the main line
   (`AgentHookSessions.documentsOf`; missing or unreadable is the notice `instructions-missing` naming that path), and
   the constitution at the main line when the Context names it. A run whose hook is unknown, or whose code was not
   handed over, spawns nothing (`talosDidNotLaunch`) and the hold ends it (item 9). A run whose snapshot git could not
   make also spawns nothing, but no hold ends it: the next pass tries the checkout again, with nothing said to User.
   4.D, which owns `DrivePass.ts`, gives that refusal a voice of its own (an incident, as `sandbox-unavailable` is) or
   ends the run `could-not-run` after a counted number of tries.
7. Its place is `<worktrees>/sessions/<job>/` (Regrouping's `sessions`); a hook that reads code gets a detached checkout
   of `handedOver.commit` at `sessions/<job>/code` (`git worktree add --quiet --detach <code> <commit>`, then
   `rev-parse`, `status`, and `reset --hard` and `clean -f -d -x` when it is not clean at the commit), its start in
   `hook-agent-start.json` of the job folder. Its profile writes only its Hatch, denies writes to its own session folder
   (an agent writes its working folder by default, and the snapshot is in it), denies the ticket's worktree read and
   write, and keeps every instruction file from its folder up to the repository root away. The git recording holds none
   of these calls in a `sessions/<job>/code` folder, nor `show <main>:forge/agents/<name>.md`: 4.D records them for its
   end to end, with the Customs calls in that folder (`CUSTOMS_SCENARIO_CALLS`).
8. Its first message is `resources/prompts/HookAgentPrompt.md` through `cli/hephaestus/HookLaunchText.ts`; its role
   brief is the hook's instructions. Its Context is read through `readFilesForRun` (`RunContextFiles.runContextOf` with
   `hookContext`), the ticket's own text included when named.

## How a run ends, and what 4.D wires into the pass

9. In the hold, after the child events: `AgentHookSessions.settleRuns(change, { context, readings, agentHookRunOf })`,
   with `readings` from `AgentHookSessions.readingsOf(children, adapter, jobs)` read outside the lock and `context` the
   pass's `TurnEndContext`. It ends a run with no live session (`launching`, `interrupted`, `in-customs`) whose hook no
   version names (`could-not-run`, cause `hook-unknown`), and a `launching` run whose hook reads code with no commit
   handed over (`no-code-handed-over`); moves a `running` run that started a turn past its bound to `stopping`; and
   judges an `in-customs` run by its Customs column (`hook-agent` with no code: V1, V21; `hook-agent-on-snapshot`: V1,
   V16, V4, V13, V14, V21): a verified `yes` ends `said-yes`, a verified `no` `said-no` with its findings, a refusal
   `could-not-run` with the check's reason (a missing or too large delivered file is `expected-artifact-missing`, [65],
   [181]).
10. `ChildEvents.ts` sends a run's `result` to `in-customs`; a session that exits with no `result` ends `could-not-run`
    `no-verdict`; a `stopping` run whose child is gone ends `could-not-run`, `turn-bound-reached` or, after User's stop,
    `stopped`. A crash or a lost Talos interrupts it as any job, and the Playbook resumes it by today's crash rules.
    `JobControlDelivery.ts` stops a `stopping` run's session after the grace.
11. After the hold: `AgentHookSessions.removeUnheldSnapshots(board, workspace, triedSnapshots)` removes each code
    snapshot no run holds and answers the ones it left; 4.D logs them (a Hephaestus log kind such as
    `hook-agent-snapshot-left-over`, beside `document-agent-snapshot-left-over`).

## The hand-over of a hook's Delivers

12. The Bouncer admits `artifact-hand-over` from a `hook-agent`, stamped with its job, and nothing else. The applier
    (`ArtifactControls.handOverJobFolder`) still reads the row from `deliveringRowOfRole`, which has no row for a hook,
    so it refuses the hand-over `hand-over-without-job`. 4.D gives a hook its row: `ArtifactHandOver.rowId` takes a
    `HookId` (`TicketArtifactMoves.ts`), `ArtifactStepUtil.deliversOfRow` and `spanOf` answer a hook's Delivers from the
    ticket's version, and `ArtifactControls` reads the row of an `agent-hook` job as its `hookId`
    (`lines/4-C-unowned.md` item 1). `Board.hookRunShortfallOf` already judges a run's end against the files its hook's
    row holds.

## The rule file, `docs/cli.md` and the refusals' reference

13. `.claude/rules/forge.md`, "Stored files": a hook's agent gets the ticket's files through `readFilesForRun` at its
    launch, exactly the names its Context gives, its hook's instructions from `forge/agents/<name>.md` at the main line,
    no secret, and, when it reads code, a read-only detached checkout of the commit its hook point handed over in its
    session folder, removed once no run holds it; nothing it writes reaches the ticket's worktree.
14. `docs/cli.md`, the job's keys of `progress.json`: `kind` adds `agent-hook` and `script-hook`; `role` adds
    `hook-agent` ("an `agent-hook` job's role is `hook-agent`; a `script-hook` job's is null"); a new optional key
    `hookId` ("`hook-<n>`, on a hook's run only: the hook of its ticket's version it runs"). The log's records:
    `job-launched` adds `hookId` on a hook's run only; `job-ended` adds `findings`, only when a hook's agent reported
    some with its verdict, and the outcomes `said-yes`, `said-no` and `could-not-run` with the causes of
    `HOOK_RUN_CAUSES` (`src/services/hephaestus/constants/HookRunCauses.ts`) or a Customs check's reason.
15. `docs/reference/refusals.md`: no new refusal. `hand-over-without-job` answers a hook's hand-over until item 12.

## What no spec of 4.C drives yet

16. No spec launches a planted `agent-hook` job through `AgentChildLaunch.launchAgentChild`: its launch reads git (the
    instructions at the main line, and for a hook that reads code the snapshot's checkout and Customs calls of item 7),
    and the git recording holds none of these calls. 4.D's end to end drives the launch; with the recording it takes,
    a spec of the drive shows for a planted run of each kind (no code, and on a snapshot): the hook's model and effort
    and its report schema in the launch, the first message of `HookAgentPrompt.md`, the profile that writes only the
    Hatch and denies the ticket's worktree, and a write into the snapshot refused by Customs (V4) and reset before the
    next instance.
