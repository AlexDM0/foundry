# Lines from 5.G to 5.I

Paths are from `apps/forge/`. What 5.I takes of the note [`5G-approval-of-the-code.md`](../5G-approval-of-the-code.md)
on 5.G's build: section 7 (asked again in the Airlock) and section 8 (the sweep) stand as written; this file names what
5.G built for them.

1. **Asked again in the Airlock.** `releaseSlotKeepingTheBranch` beside `freeSlot` in `AirlockSlots.ts` ends the merge
   job's agent `stopped` with the cause `CODE_ASKED_AGAIN_CAUSE` (`'code-asked-again'`, `JobResumption.ts`):
   `JobResumption.lastWorkerOf` counts an Airlock agent ended with that cause as the ticket's last worker, a conflict
   re-reviewer included, so the bring-up after it resumes that agent's session. The agents' change is
   `CodeApprovalReadings.agentChangeAtTheMergeOf(worktree, mergeCommit)`: `MergeRun.resolutionLinesOf(worktree,
   mergeCommit)` plus the lines of every commit after the merge commit up to HEAD; `null` asks again. Log
   `code-asked-again` (its kind and fields are in the log's types).
2. **The landing of the judged tree** and **the sweep** of section 8, with `ticketsAwaitingGreenOf` leaving out a ticket
   the approval applies to.
3. **The abandon's recovery.** Built in 5.G, not in `DrivePass.ts`: `BringUps.resetAbandonedBringUps` runs after every
   hold from `BuildJobPass.runBuildJobEffects` and resets each abandoned bring-up's branch to the job's `startCommit`,
   a pass after a crash included; `BringUps.openIncidentsOverUncommittedChanges` opens `setup-failed` in the hold
   where uncommitted changes stand in the way. 5.H's end entry and its kept ref of the head come before the reset
   (5.H section 5.2): add them in the hold that abandons (`BringUps.ts`, `abandon`), before any pass resets.
4. **The integration spec of `CodeApprovalReadings.ts`** and its recording: each reading against a real repository
   (the count behind with commits in the range, a rename in the status, the descent both ways, the agents' change of a
   merge commit with a commit after it), listed in `BOUNDARY_SPECS` and recorded with `bun run record
   src/lib/git/GitProcess.ts`.
5. **5.H's sites at the bring-up's files** in place of `MainMergeRounds.ts`: the bring-up's start
   (`JobLaunch.recordJobStart`, which runs for it as a worktree job), its red rounds (`BringUps.sendBack`,
   `GateSettlement.settleJudgedGate`) and its end (`BringUps.ts`).
6. **A held ticket in the sweep** (note review 5.G-N0-11; note section 2 and reading 14) [182]. The sweep's check of a
   signed branch that moved passes over a ticket whose record is held and checks it again on the first pass after its
   release; no `code-asked-again` is logged for it while held. Test: a held signed ticket whose branch moved, not asked
   again until released, then asked again with its place kept.
