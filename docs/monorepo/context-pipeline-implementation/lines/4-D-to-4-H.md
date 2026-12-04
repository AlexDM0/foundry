# Lines from 4.D to 4.H

Paths are from `apps/forge/`. 4.D took `lines/3-B-to-4-D.md`, `lines/4-A-to-4-D.md`, `lines/4-B-to-4-D.md` and
`lines/4-C-to-4-D.md`. These are for files 4.E owns while 4.D ran, or for work the cut gives 4.H after both.

## The returned work's message

1. **What a return leaves.** A blocking no that returns the work leaves the hook point with `hook-point-left`
   `{ how: 'returned', hookId }` (`HookPointMoves.leaveReturningTheWork`, `HookRuns.returnTheWork`); the run that said no
   is the newest `job-ended` `said-no` of that hook on the ticket, its `findings` the hook agent's (a script hook's no
   has none: its cause is `exit-status-<n>`). Before the review the Playbook then launches `launch-build` with the same
   attempt, which carries the builder's session (`JobResumption.sessionOwnerJobIdOf`, the build ended `built`); after
   the review, and after Approve the code, `launch-review` with the same round.
2. **The message, in 4.E's files.** The builder's and the reviewer's resuming message after a return must name the hook,
   its findings and the gates of the next gate step (4.E's function): `JobResumption.ts` and the launch's facts
   (`LaunchFacts.ts`, `@types/JobLaunchFacts.ts`) read the return from the log as above. Today the resumed builder gets
   the message a carried-over build gets, which names no hook.
3. **The reviewer's session.** [53] resumes the reviewer in its own session. `JobResumption.sessionOwnerJobIdOf`
   carries a review's session only after `does-not-hold` (`SESSION_CARRYING_OUTCOME`), so a review launched after a
   hook's return is a fresh reviewer of the same round. Proposed: a review ended `reviewed` carries its session to the
   next review of the same round when a `hook-point-left` `returned` of the ticket lies between them.
4. **The planner's message** is worded in `src/adapters/utils/HookReturnWordingUtil.ts` (ASD-STE100) and queued by
   forge (`TicketDocuments.queueBoardMessage`); 4.H may move it beside the other launch texts if 4.E's function should
   reach it.

## The gate verbs and [178] (`lines/4-A-to-4-D.md` item 5)

5. Not built. A `gate` verb applies the open draft as the next version with `SettingControls.definitionProblemOf`,
   which does not check an agent hook's instructions on the main line; `PipelineDraftControls.instructionsProblemOf`
   needs the control context. Importing it into `SettingControls.ts` makes a cycle (`PipelineDraftControls.ts` imports
   `SettingControls.ts`). Proposed: move `instructionsProblemOf` to a file of its own under `src/services/control/`, give
   the gate verbs' appliers their `ControlContext` and join it to their `problemOf`, with a spec of a verb refused over a
   draft that holds such a hook. Until then such a hook's run is refused at its launch (`instructions-missing`).

## The production wiring

6. `HephaestusForeground.ts` sets no `agentHookRunOf`: `DrivePass.ts` and `AgentChildLaunch.ts` default to
   `RECORDED_AGENT_HOOK_RUNS` (`AgentHookSessions.ts`), the hook of the version its ticket's wait entered with. Nothing
   for 4.H to wire unless a test seam is wanted.
7. A run whose snapshot git could not make spawns nothing and is tried at every pass, with no voice
   (`lines/4-C-to-4-D.md` item 6): not built. Proposed with 4.H's sessions file: end it `could-not-run` after
   `CRASH_RESUMES_BEFORE_WAITING` tries counted in the log, or an incident as `sandbox-unavailable` is.
8. A script hook's line paused by a clean quit is launched again as its next instance (`due-again`), but the job's
   `childInstance` stays 1, so `RunContextFiles` may remove the new instance's read copies as not live. Proposed: a
   `Jobs` move that records the line's instance on the job when `ScriptHookRuns.recordLaunches` sees an instance above
   it.

## The rule file, `docs/cli.md` and the refusals' reference

9. 4.D took every sentence its lines named; 4.H owns the three files next. The section "A ticket's hooks" of
   `docs/cli.md` says what a return does at each hook point: change it with items 2 and 3.

## The end to end spec

10. `cli/hephaestus/HephaestusDrivePass.hooks.spec.ts` drives two script hooks after the build on recorded Talos stages
    and recorded git: a yes, a run that ended at its time bound and waits for User, User's `ticket rerun-hook`, a yes, and
    the ticket delivered. Its twin, `HephaestusDrivePass.hooks.integration.spec.ts`, runs the same board on the real
    Talos with the second hook's program missing from the machine and User's `ticket move-past-hook`. The agent hook
    that says no and passes on the next version is not in either yet: its launch reads
    `show master:forge/agents/<hookId>.md` and "Update pipeline" reads `<main tip>:forge/agents/<hookId>.md` ([178]),
    which the git recording holds in no stage, and a hook that returns the work must read what its phase changes (the
    code, or a file the builder delivers), whose snapshot calls the recording lacks too (`lines/4-C-to-4-D.md` items 7
    and 16). Proposed with 4.H's re-gate recordings: commit the hook's instructions on the recorded flow's main line in
    `src/lib/git/RecordedGitAnswers.integration.spec.ts`, add those calls and the snapshot's calls in
    `sessions/<job>/code` to `RecordedGitFlow.ts`, retake the git recording, and add the case; the Board-level spec
    `src/domain/tracker-model/HookRuns.spec.ts` holds the return, the count and the park meanwhile.
11. The return after the plan is held by no spec: it needs a ticket with opened documents (`TicketDocumentFixtures.ts`).
