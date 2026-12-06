# Lines from 5.G to 5.B

Paths are from `apps/forge/`. What 5.G built that 5.B wires into the flow, and the sentences of the files 5.G does not
own. Every line of section 9 of [`5G-approval-of-the-code.md`](../5G-approval-of-the-code.md) addressed to 5.B stands
as written there ("Lines 5.G hands. To 5.B"); this file adds what the build of 5.G settled and changed.

## What 5.G built, for 5.B to wire

1. **The standing.** `src/domain/tracker-model/CodeApprovals.ts`: `CodeApprovals.standingOf(input)` answers the
   `CodeApprovalStanding` of `@types/CodeApproval.ts` from `CodeApprovalStandingInput`: the ticket, the log records of
   this pass (from the record that brought the ticket to Approve the code, an ask again included), the approvals of
   the code before this pass, the commits approved in this pass, the time of a move by hand past Approve the code with
   no approval after it, the live bring-up's id and the `CodeBranchReading`. `CodeApprovals.approvalsOfTheCodeOf`
   filters a ticket's `sign-off` entries to those of `subject.kind: 'code'` at `APPROVE_THE_CODE_STEP_KEY`. `choosing`
   carries `commitsBehind` and `branchCommit` as `number | null` and `string | null`, and `bringing-up` a `jobId` of
   `string | null`: an ask logged before its job launched names none (`run-readings.md`, 5.G). Turn the file into
   the class of the approval's moves beside `MergeQueueMarks.ts`, as the note says, keeping `standingOf` pure.
2. **The git readings.** `src/services/lifecycle/CodeApprovalReadings.ts`: `branchReadingOf(repositoryRoot, branch,
   mainLine)` (the `CodeBranchReading`), `branchCommitOf`, `commitsBetweenOf`, `uncommittedPathsOf(worktree)` (`status
   --porcelain=v1 -z --untracked-files=all`, both sides of a rename), `descentOf(directory, ancestor, descendant)` and
   `agentChangeAtTheMergeOf(worktree, mergeCommit)`. Hand their answers to the standing and to the offers from
   `BoardState.ts` and `BoardDocumentAssembly.ts`; the applier of `code-approve` reads the branch's commit, the
   uncommitted paths and the descent from the review's start through them, inside the change.
3. **The log's kinds.** `code-review-started`, `code-bring-up-asked`, `code-bring-up-abandoned` and `code-asked-again`
   are in `LogRecordSchema.ts`, `LogRecord.ts`, the log's ingestion (shapes `code-review-start`,
   `bring-up-abandon-cause`, `code-asked-again-cause`), `LogUtil.ts`'s words, `MonitorSnapshotAssembly.ts`'s activity
   map and `EveryBoardLogRecord.ts` (built as stored). No Board move writes them yet: add the moves in
   `CodeApprovals.ts` and `Board.ts`'s delegation, and build the fixture's records from them. `code-asked-again`'s
   `mergeCommit` and `jobId` are `null`, and `changedLines` and `thresholdLines` absent, for
   `changed-after-the-sign-off`; `changedLines` is absent too where git could not measure the change.
4. **The bring-up job.** The kind `bring-up` with the outcomes `brought-up-to-date` and `bring-up-abandoned` (cause: a
   `BringUpAbandonCause`). `src/services/hephaestus/BringUps.ts`: `BringUps.bringUpLaunchOf(board, ticketId, target)`
   is the `JobLaunch` of the next bring-up (the last worker's role, the reviewer or the builder with none ended, one
   attempt on per run again); launch it with `board.launchJob` from the Playbook step `launch-bring-up`, and not for a
   held ticket [182]. The job is a worktree job: `BuildJobPass.ts` prepares it as a build, launches it resuming the
   last worker's session (`JobResumption.sessionOwnerJobIdOf`) with `BringUpToDateMessage.md`, checks its report and
   merge in Customs, gates it in its role's phase and ends it. Its agent merges the `mainLineCommit` of the ticket's
   newest `code-bring-up-asked`, or the target's branch where none is logged.
5. **What the hold does not log yet.** The hold that ends a bring-up `brought-up-to-date` must log
   `code-review-started` (`how: 'brought-up-to-date'`, the job's head as `commit`); the hold that abandons one must log
   `code-bring-up-abandoned` with `resetTo` (the job's `startCommit`, `JobLaunch.jobStartOf`), `leftAt` (the ending's
   `commit`), `commitsTakenOff` (`CodeApprovalReadings.commitsBetweenOf(worktree, resetTo, leftAt)`) and
   `droppedPaths`; and the pass that finds an abandoned bring-up's branch back at `resetTo` logs `code-review-started`
   with `how: 'bring-up-abandoned'`. Add these with the Board's moves: `BringUps.ts` calls them where it now only ends
   the job. `BringUps.abandonedBringUpsAwaitingResetOf` stops awaiting a ticket at its next `code-review-started`.
6. **The stall's abandon.** `code-bring-up-abandon` with `drops-uncommitted-changes` confirmed: today
   `BringUps.resetAbandonedBringUps` never resets over uncommitted paths and the hold opens `setup-failed`
   (`facts.step: 'bring-up-reset'`). Let a confirmed drop reset over exactly the paths the record names.
7. **The queue whatever the green [159].** A passing review and a gated build without a review now end their job and
   enter their hook point; the queue is that hook point's exit, `MergeQueueMarks.queueWhileGreen`, which still queues
   only on a current green, and `queueTicketForMerge` refuses `merge-queue-without-a-current-green`. Where
   `mergeApprovalAppliesTo` the ticket's target, queue it whatever its green, with the test "a reviewed ticket whose
   gate run read a changed pipeline, queued all the same" (`run-readings.md`, 5.G).

## Sentences for the files 5.G does not own

8. `.claude/rules/forge.md`, the bullet on [183]: after "Airlock merge after a conflict at the merge;" add "the gates of
   the phase the ticket ends in before Approve the code after a bring-up: Review gates where it runs a review, Build
   gates where it does not;". In the same bullet, "a merge of the main line in the review" stays (`TargetCatchUps.ts`).
   Add a bullet: "Nothing merges the main line into a reviewed or gated branch unasked: a passing review and a gated
   build end their job; User's "Bring up to date first" launches a `bring-up` job, the ticket's last worker resumed in
   its session, which merges, then its gates run; a red past its count, `cannot-resolve` or User's stop abandon it, and
   its branch goes back to where the job started, never over uncommitted changes."
9. `docs/cli.md`, "Merge approval": the paragraph and the table on `merging-main` go; a passing review with merge
   approval on ends `reviewed` and queues as with approval off. The review's outcome table's "otherwise" row loses "with
   merge approval on, the job first moves to `merging-main`". The job's `state` row loses `merging-main`, and
   `parentJobId` loses "or the build or review job in `merging-main` a conflict re-reviewer works under". The bring-up:
   its kind in the job kinds, its two outcomes and its causes (`red-past-its-count`, `cannot-resolve`,
   `review-as-it-was-before`, `stopped-by-user`), and its rounds, with the verbs 5.B adds.
10. `resources/templates/Reference.md` (installed as `.forge/reference.md`): "A conflict re-reviewer can also run under a
    `build` or `review` job in `merging-main`, when merge approval is on." goes; name the `bring-up` job. Retake
    `cli/adoption/FrozenClaudeInstall.json` at 56.
11. `docs/reference/refusals.md`: the rows of `merge accept` and `merge update` go with the verbs, and the rows of the
    four `code-*` commands come with them (5.G's note, section 9).

## Git call shapes the default specs lack

12. `BuildJobPass.bringUp.spec.ts` answers the bring-up's reads from recorded shapes (`BRANCH_COMMIT_RESOLVED`,
    `ANCESTOR_CONFIRMED`, `ANCESTOR_DENIED`, `NUL_STATUS_OF_A_CLEAN_CHECKOUT`, `NUL_STATUS_OF_A_MODIFIED_PATH`,
    `HARD_RESET_TO_A_COMMIT`). The recordings lack `rev-list --count <commit>..refs/heads/<main line>` with commits in
    the range (the count behind) and `log --patch` after a merge commit (`agentChangeAtTheMergeOf`); record them with the
    first spec that drives a stall, a resolved conflict or an ask again.

## Found in review

13. **The head of an abandoned bring-up before its reset** (review 5.G-D7). `BringUps.resetAbandonedBringUps` resets the
    branch after the hold that abandons; 5.H's end entry and kept ref of the head come with 5.I (`lines/5-G-to-5-I.md`
    item 3). From the step `launch-bring-up` on, an abandoned bring-up's commits are reachable only by git's reflog until
    5.I lands. Where 5.B wires the launch, keep the head first: the hold that abandons queues the head for
    `TicketCommitRefs.keepRecordedCommits` (5.H's, on the run's branch), or the effects keep it before the reset; or
    leave the step unlaunched until 5.I.
14. **The V20 sentence of `.claude/rules/forge.md`** (review 5.G-C6). The bullet on the board's documents says Customs V20
    refuses "a folder tracker's Airlock work that does: a resolution, a red gate's fix and a conflict re-reviewer's
    fix". A folder tracker's bring-up is now judged too (`BRING_UP_CHECKS.inProjectScope`, the Airlock agent's scope
    checks over its commits since the job's start). Add "and a bring-up's merge and fixes" to that list.
15. **The files of Approve the code's "You must sign off"** (note review 5.G-N0-10; note section 4 step 4). Besides the
    fixed row "The code of the ticket", a board may list files there, and the ticket goes on only when each is signed
    off [80]. `approveTheCode` queues, in its one change, a `sign-off` entry at the current version for each file of
    that list, by the ticket's own version [176] and none that nothing on its route delivers [174], that 5.B's passing
    rule still asks for, with `approvalRowId` Approve the code's `StepKey`; a file signed by itself before is left as
    signed. The hook point and the candidacy then need no check of their own. Test: a board file at Approve the code
    signed by the approve, and one signed by itself before.
16. **A held ticket at the approval** (note review 5.G-N0-11; note section 2 and reading 14) [182]. `code-approve`,
    `code-review-as-it-is`, `code-bring-up` and `code-bring-up-abandon` are refused as a sign-off of a held ticket is;
    the Playbook steps `start-code-review` and `launch-bring-up` pass over it (`recordHeldTicketIds`);
    `mergeCandidatesOf` leaves it out, its `mergeQueued` and so its place kept. Test: a held ticket in `choosing` and in
    `in-review`, each command refused, no step and no claim, then released and going on in its place.
