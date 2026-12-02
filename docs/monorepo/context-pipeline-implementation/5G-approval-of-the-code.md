# 5.G The approval of the code: the design note

The design of package 5.G of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 5).
It settles what "Approve the code" does when a person approves, what the notes of a review are, how a branch is brought
up to date before the approval starts, and how the code is put before the person again after an agent changed it at the
merge. For each of the four parts the handoff names, it says what today's code becomes: the accept, the state
`merging-main` with `merge-update`, the stale-green regate, and the Airlock's conflict path. It writes no code.

Decisions: [22], [24], [53], [68], [121], [128] to [131], [137], [138], [149], [158] to [163], [166], [168]; the
readings B15, B16, D22 to D25 of `owner-questions.md`. It designs against 2.A's note (`2A-storage-and-artifacts.md`),
which stage 2 builds: the ticket's record `meta.json` with its `sign-off` entry (2.A section 5), the write path (2.A
section 6.2) and the artifacts forge makes itself (2.A section 10); against 1.A's record (`CodeApprovalStep`,
`askedAgainAfterMergeThresholdLines`, 1.A section 3.2); and beside 5.H's note (`5H-commits-of-a-ticket.md`), whose
entries this package writes at its own sites. Where this note and `docs/monorepo/context-pipeline.md` section 2, the
handoff or those notes differ, they are right and this note is corrected.

## 1. The choices, in short

- **The approval of the code applies where it does today:** `codeApprover` is `you-approve-the-code` and the ticket
  lands on the main line, the track's merge-to-main ticket included. A ticket that lands on its track has no approval of
  the code and no bring-up; with `airlock-only` nothing of this note runs [163] (D25e).
- **Where a ticket stands at the approval is computed, never stored**, as 2.A computes an artifact's step: a pure
  function over the ticket's position, the log since it reached Approve the code, its code sign-offs in `meta.json`, the
  live jobs, and two git readings handed in as values, the branch's commit and how far it is behind (section 2).
- **Approving signs the code off in the record:** one `sign-off` entry with `subject.kind: 'code'` and the commit taken,
  and in the same change the notes as `code-approval-notes-N.md`, delivered by forge [128], [138]. `mergeAccepted` and
  the log's `merge-acceptance-set` go. The accept is refused neither for a stale green nor for a predicted conflict
  [159], [163]; it asks one confirm for uncommitted changes [168] and one for a commit that does not descend from the
  review's start [163] (D24c).
- **A ticket is a merge candidate while its code is signed off at the branch's current commit.** No green is asked of
  it: the merge's gates check it at the Airlock and nowhere else [159]. Its place in the order is its first code
  sign-off since it was queued, so a later sign-off keeps it [22], [160].
- **`merging-main` becomes the bring-up's rounds.** A passing review, or a gated build without a review, no longer
  merges the main line unasked [129]. "Bring up to date first" launches a job of a new kind, `bring-up`, which carries
  the session of the agent that last had the code [53] and runs today's rounds of `MainMergeRounds.ts` without the
  conflict re-review (D25c). `merge-update` goes.
- **An abandoned bring-up resets the branch** to the commit it started from, after 5.H has recorded and kept the
  bring-up's end (section 11, reading 1, the open point of handoff section 9).
- **The stale-green regate no longer touches a ticket the approval applies to.** In its place the sweep checks that a
  signed ticket's branch still holds the commit signed off; a branch that moved asks the code again (section 11,
  reading 2).
- **Asked again after the merge is a release of the slot that keeps the branch.** Where the agents' change in the slot
  is over Approve the code's threshold, the merged tree's green is recorded, the slot is given up without resetting the
  branch, and the ticket returns to Approve the code with its place kept [130], [160].

## 2. Where a ticket stands at the approval

`apps/forge/src/domain/tracker-model/CodeApprovals.ts`, a new file beside `MergeQueueMarks.ts`, holds the approval's
moves and this function. `Board.ts` delegates to it, as it delegates to `MergeQueueMarks.ts`.

```ts
/** Where a ticket at Approve the code stands; computed from what is stored, never stored itself. */
type CodeApprovalStanding =
  | { stage: 'choosing';         review: number; commitsBehind: number; branchCommit: string }
  | { stage: 'bringing-up';      review: number; jobId: string }
  | { stage: 'bring-up-stalled'; review: number; jobId: string; ending: JobEnding }
  | { stage: 'in-review';        review: number; startedAt: string; startedHow: CodeReviewStart; askedAgain: CodeAskedAgain | null }
  | { stage: 'signed-off';       review: number; signedCommit: string };

/** How a review of the code started, as the `code-review-started` record names it. */
type CodeReviewStart = 'up-to-date' | 'as-it-is' | 'brought-up-to-date' | 'bring-up-abandoned';

/** The git readings the domain cannot make, read by `CodeApprovalReadings.ts` and handed in. */
interface CodeBranchReading {
  branchCommit:  string | null;     // refs/heads/<ticket branch> as forge's repository has it [158]
  commitsBehind: number | null;     // rev-list --count <ticket branch>..<main line>
}
```

- `review` is N: the count of the ticket's code sign-offs, plus one while a review is open (3.5). The bring-up is no
  review round and changes no N [163] (D25d).
- The inputs: the ticket's position (at Approve the code, and since when, 3.B); the log records of section 3 after that
  moment; the code's `sign-off` entries of `meta.json`, which the Board opens with (2.A section 6.2); the live `bring-up`
  job; the `CodeBranchReading`.
- The order of the stages: reaching the approval starts the review at once where the branch is not behind
  (`up-to-date`); a branch behind waits in `choosing`; "Review it as it is" starts it (`as-it-is`); "Bring up to date
  first" moves to `bringing-up`, which ends `in-review` (`brought-up-to-date` or `bring-up-abandoned`) or stalls
  [161], [162]; approving moves to `signed-off`; asked again returns to the start of this list with N one higher.
- A ticket in `choosing` or `in-review` is in what waits on User under the kind for a ticket at an approval (5.B, 5.E),
  or, after an ask again, under the kind for a code asked again; one in `bring-up-stalled` under the kind for an agent
  of a bring-up that could not run [162]. A ticket in `bringing-up` waits on no one.

`apps/forge/src/services/lifecycle/CodeApprovalReadings.ts` makes every git read of this note, in the main checkout
and forge's worktree of the ticket, each answering `null` where git cannot tell: the branch's commit, the count behind,
the uncommitted paths of the worktree (`status --porcelain`, untracked files not ignored included), whether one commit
descends from another (`merge-base --is-ancestor`), and the agents' change at the merge (section 7).

## 3. The records

The log's new kinds, in `LogRecord.ts` and `LogRecordSchema.ts` (5.B's files, on 5.G's lines). Each names the review N
it belongs to.

| Kind | Written when | Fields beside `ticketId` |
| --- | --- | --- |
| `code-review-started` | A review of the code starts | `review`, `commit` (the branch's commit then), `how` (`CodeReviewStart`), `commitsBehind` |
| `code-bring-up-asked` | User chose "Bring up to date first", or "Run again" at a stall | `review`, `branchCommit`, `commitsBehind` |
| `code-bring-up-abandoned` | A bring-up was abandoned [161] | `review`, `jobId`, `because` (`red-past-its-count`, `cannot-resolve`, `review-it-as-it-is`, `stopped-by-user`), `resetTo`, `leftAt` |
| `code-asked-again` | The code is put before User again | `review`, `because` (`agent-change-at-the-merge`, `changed-after-the-sign-off`), `signedCommit`, `putBeforeUser`, `mergeCommit`, `changedLines`, `thresholdLines`, `jobId` |

The sign-off itself is 5.B's `sign-off` record beside the `meta.json` entry (3.14). `merge-acceptance-set` and
`merge-updated` go; a stored log that holds either is an older format, refused and set up again before 1.0 (handoff
section 6). The person's start of review N, 5.H's `person` entry, is queued by the same hold that logs
`code-review-started`, from the same read of the branch (5.H section 4.2).

## 4. Approving: what today's accept becomes

Today `merge-accept` carries only `ticketReference`, accepts only a ticket whose green is current on its branch's tree,
refuses a predicted conflict, is not offered on one, and sets `mergeAccepted` on the task row (handoff 4.1, "The
approval of the code today"). It becomes one command:

```ts
| { kind: 'code-approve'; ticketReference: string; notes: string; confirmed: readonly CodeApprovalConfirm[] }

type CodeApprovalConfirm = 'uncommitted-changes' | 'not-descending-from-the-review-start';
```

The applier, `approveTheCode` in `AirlockControls.ts` (5.B's file, on 5.G's lines), in this order:

1. Refuses where the approval of the code does not apply (`code-approval-off`, today's `merge-approval-off`), and where
   the standing is not `in-review` (`code-review-not-started`): the control is absent before the review starts (spec:
   "A ticket at the approval of the code", the table). A ticket already `signed-off` at the branch's commit answers
   `changed: false`, as a second accept does today.
2. Reads, through `CodeApprovalReadings.ts`, the branch's commit as forge's repository has it, never a worktree's HEAD
   [128], [158]; the uncommitted paths of forge's worktree of the ticket; and whether that commit descends from the
   review's start (`code-review-started.commit`). A branch git cannot read refuses with `code-branch-unreadable`.
3. Where the worktree holds uncommitted paths and `confirmed` lacks `uncommitted-changes`, or the commit does not
   descend from the review's start and `confirmed` lacks `not-descending-from-the-review-start`, refuses with
   `code-approval-needs-a-confirm`, naming each fact: the count of paths and the worktree, or the review's start and
   the commit taken. Gaia shows the confirm and sends the command again with the facts confirmed; the CLI takes
   `--confirm uncommitted-changes` and `--confirm not-descending`. One confirm per fact, then the commit is taken
   [168], [163] (D24c). The control is never disabled; only the command asks.
4. Queues, in one Board change through 2.A's write path: the `sign-off` entry (`subject: { kind: 'code' }`, `version`
   the commit, `userId: 'USER'`, `approvalRowId` Approve the code's `StepKey`); then the version of
   `code-approval-notes-N.md`, N the count of code sign-offs with this one, `deliveredBy: { kind: 'forge', rowId }` with
   Approve the code's `StepKey` (2.A section 10). 5.B's `sign-off` log record and 5.H's ref of the signed commit follow
   from the sign-off (5.H section 8).

What goes from today: the refusal of a stale green (`refuseAMergeAcceptOfATicketNotWaiting` and the green filter of
`ticketsWaitingForMergeOf`), the refusals `merge-accept-would-conflict` and `merge-accept-prediction-failed`, the
`git merge-tree` prediction in the applier, `MoveOffers.ts` offering the accept only for a clean prediction, and
`mergeAccepted` on the task row with `setTicketMergeAccepted`. `MoveOffers.ts` offers `code-approve` in `in-review`
whatever git predicts; the prediction stays where the Airlock orders candidates (`AirlockAllocation.ts`).

**The merge order.** `AirlockClaims.mergeCandidatesOf`, for a target the approval applies to, takes the queued tickets
whose newest code sign-off is at the branch's current commit (a `BranchCommitOf`, as `BranchTreeOf` is handed in
today), with no green filter [159]. A candidate's readiness is the log position of its first code sign-off after its
last `merge-queued`, so every later sign-off of the same ticket, asked again or not, keeps its place [22], [160]. The
claim takes that commit as the slot's `branchTip`; a claim whose branch moved since is refused as
`merge-candidate-not-queued`, as a ticket that left the queue is. `mergeQueued` on the task row stays: it is the
ticket's place, which the board store keeps [78].

## 5. The notes

- **Written by forge, from the command.** The bytes are the UTF-8 of `notes` exactly as sent: no trimming, no newline
  added, line endings as they came (section 11, reading 10). An empty string is an empty file, stored and listed [128];
  it is not "missing or empty" by [65], since no Delivers names it (2.A section 10). On the CLI `--notes <text>` gives
  the text and `--notes-file <path>` gives the file's text; neither gives an empty file.
- **One version, ever.** The file is past its step once written [127], [149]; a second version is refused by the
  standing check of `performArtifactWrites` (2.A section 6). A notes file whose N already exists can only be a replay of
  the same hold, which the sign-off's `changed: false` stops before it queues anything.
- **Listed and read like the ticket's other artifacts.** Ordinary stored files with versions, after the ticket's own
  document, "Kept by forge", each shown once its review happened [138]; served to a hook after Approve the code or after
  the merge that names them [137] by `readFilesForRun` (2.A section 6.3). Every later review shows the earlier ones in
  the fixed row "Notes of earlier reviews"; who wrote each and when is read from the sign-off of that review (3.5). 5.E
  serves the row, 5.F draws it.

## 6. Bringing the branch up to date: what `merging-main` and `merge-update` become

Today, with merge approval on, a passing review (`ReviewOutcome.ts`, the case `merge-queued`) and a gated build without
a review (`GateSettlement.ts`, `buildMergesMainFirst`) move their job to `merging-main`, where `MainMergeRounds.ts`
merges the target in, gates the tree in the job's phase, sends a conflict to the job's own session, has a resolution
over `airlock.reReview.thresholdLines` re-reviewed by the conflict re-reviewer, and queues the ticket
(`finishMainMerge`). `merge-update` merges in the control process with no agent, lets `StaleGreenRegates.ts` gate the
result, and sends a conflicted ticket back to its reviewer (handoff 4.1, "Bringing a branch up to date today").

**Nothing merges unasked [129].** The two moves to `merging-main` go (5.H's files, on 5.G's lines): a passing review and
a gated build end their job and queue the ticket as they do with the approval off, and the ticket goes on through the
hooks after the review to Approve the code. `TargetCatchUps.ts`, the review's "Merge main into the tree" before its
reviewer, stays as it is but for 5.H's entries at its merge.

**"Bring up to date first"** is offered only in `choosing`, and as "Run again" in `bring-up-stalled`:

```ts
| { kind: 'code-bring-up';        ticketReference: string }   // also "Run again" at a stall [162]
| { kind: 'code-review-as-it-is'; ticketReference: string }
```

- `code-bring-up` refuses outside those two stages (`code-bring-up-not-offered`) and where forge's worktree of the
  ticket holds uncommitted paths (`code-bring-up-with-uncommitted-changes`, naming them; section 11, reading 8). It logs
  `code-bring-up-asked`. The pass's Playbook step `launch-bring-up` (5.B's `Playbook.ts`, on 5.G's lines) launches the
  job on the next pass, as every launch is a Playbook step.
- `code-review-as-it-is` logs `code-review-started` with `how: 'as-it-is'` and the branch's commit. At a stall it first
  abandons the bring-up (`because: 'review-it-as-it-is'`), as below (section 11, reading 7).

**The job.** A new job kind `bring-up` in `@types/Job.ts`, one at a time per ticket, holding the ticket's worktree and
no Airlock slot. Its role is that of `JobResumption.lastWorkerOf`, the agent [53] gives returned work to at that point
(the builder, the reviewer, the re-reviewer, or the Airlock agent that changed the code where the code was asked again),
and its session carries that agent's session on, as an Airlock agent's does (`AirlockAgentHistory.homeWorkerScopeOf`);
`lastWorkerOf` counts a `bring-up` job as the worker whose session it carried. It is launched straight into
`merging-main`, with no session: forge makes the merge, and the agent is resumed only for a conflict or a red gate
(section 11, reading 5). Its `startCommit` is the branch's commit at the launch, 5.H's start of the round.

**Its rounds** are `MainMergeRounds.ts`, kept for this kind alone:

- The merge of the main line's tip into the ticket's worktree, by `MergeIntoTree.ts` as today.
- A conflict goes to the resumed session as today's red hand-back of kind `merge-conflict`, with a new message,
  `apps/forge/resources/prompts/BringUpToDateMessage.md`: User asked for the bring-up before reviewing the code; resolve
  and commit, or report `cannot-resolve` with the reason. The session reports as an Airlock agent reports (`resolved` or
  `cannot-resolve`, `ReportSchemas.ts`), and a resolution is checked by `MergeRun.resolutionIsSound`, as the Airlock's.
- No conflict re-review (D25c): `conflictReReviewNeedOf`, `settleConflictReReviewer`, `stopTheConflictReReviewer`,
  `conflictReReviewReadingOf`, the placement `before-human-code-review` of `LaunchFacts.ts` and the prompt
  `HumanCodeReviewReReviewMessage.md` go.
- The gates: the review gates where the Review phase is on and "Run review gates" is on; the build's gates where the
  Review phase is off and "Run build gates" is on; none otherwise [163] (B15, D25f). With none, a clean merge, or a
  resolution that holds, ends the bring-up.
- A red gate goes back to the same session, at most the gate step's `whenAGateFails.atMostTimes`, read from the record
  (1.A section 3.2); past it the bring-up is abandoned [161]. A gate step that halts for you abandons it at its first
  red (section 11, reading 6).
- The end. Green, or no gates: the job ends with the new outcome `brought-up-to-date` and its head as `commit`, and the
  same hold logs `code-review-started` with `how: 'brought-up-to-date'`. `finishMainMerge` no longer queues anything:
  the ticket was queued before it reached the approval.

**Abandoned** [161]: a red past its count, a `cannot-resolve` report, "Review it as it is" at a stall, or User's stop
of the job. Three steps, in this order, since 5.H's end entry and its ref come before any reset (5.H section 5.2):

1. The hold ends the job with the new outcome `bring-up-abandoned` and a cause naming why, queues 5.H's end entry with
   the head, and logs `code-bring-up-abandoned` with `resetTo` (the job's `startCommit`) and `leftAt` (the head).
2. After the write, and after 5.H's ref of the head is made, the effects reset forge's worktree of the ticket to
   `resetTo` with `MergeRun.restoreBranchTip`, as the Airlock does when it frees a slot. A reset git refuses opens
   today's `setup-failed` incident with `worktree-repair` as its default move, and nothing starts until it is repaired.
3. The next pass that finds the branch at `resetTo` logs `code-review-started` with `how: 'bring-up-abandoned'`. User
   sees why on the approval ("Could not bring up to date: …", 5.F).

**Could not run** [162]: a session that ends with no report, out of its calls, or unable to reach its model or the
network ends the job as an agent's job ends today (`failed` with its cause). The standing is then `bring-up-stalled`:
logged, in what waits on User, the branch as the agent left it. "Run again" launches a new `bring-up` job with the next
attempt, which carries the same session on and finds the worktree as it was; "Review it as it is" abandons.

## 7. Asked again after the merge: what the Airlock's conflict path becomes

Today a conflict at the Airlock resumes the ticket's last worker in the slot (`AirlockAgents.ts`), the conflict
re-reviewer runs over `airlock.reReview.thresholdLines`, the merged tree is gated (`MergedTreeGating.ts`) and lands
(`AirlockLandings.ts`). The accept is not cleared, so the agent's change lands without User seeing it (handoff 4.1, "A
conflict at the Airlock after the accept").

**What stays.** The merge-in, the agent's resolution, "Re-review after a conflict" by its own threshold and its rule
[121], a red merged tree resumed in the slot, the merge's gates. With "Run merge gates" off the person's commits land
ungated [159].

**What is added, in `MergedTreeGating.ts`,** after a merged tree's gates pass, or with the merge's gates off, and before
the phase moves to `landing`: where the approval applies to the slot's target and an agent committed in this slot, the
agents' change is measured (`CodeApprovalReadings.agentChangeAtTheMergeOf`: the merge commit's resolution against git's
automatic merge of its parents, as `MergeRun.resolutionLinesOf` counts it, plus the lines of every commit after the
merge commit up to the gated head; section 11, reading 4). Over `askedAgainAfterMergeThresholdLines`, or not measurable,
the code is asked again. At or under it, or with the approval off, nothing is asked and the tree lands [130].

**Asking again** is one hold and one release:

1. The hold records the merged tree's green in the merge phase on the ticket's row (`recordPipelineJudgedBy` with the
   gate's stamp), which today happens only for a tree that is the branch's own; logs `code-asked-again` with
   `because: 'agent-change-at-the-merge'`, the signed commit, the gated head as `putBeforeUser`, the merge commit, the
   lines and the threshold; queues 5.H's ends of the slot's parts; and moves the ticket's position back to Approve the
   code (3.B's stored position).
2. The slot is given up without resetting the branch: a new `releaseSlotKeepingTheBranch` beside `freeSlot` in
   `AirlockSlots.ts` stops the merged tree's gates, ends the merge job `stopped` with the cause `code-asked-again`, and
   leaves the merge commit and the agents' commits on the ticket's branch. `mergeQueued` stays, so the ticket keeps its
   place [160].

The ticket is then at Approve the code with N one higher. The ordinary start applies: not behind, the review starts at
once; behind, User chooses. User is shown the agent's resolution, with the whole change one step away [163] (B16b): 5.E
serves both from the record's commits, the resolution from the merge commit to `putBeforeUser` with git's automatic
merge as the base, the whole change from the signed commit; 5.F draws TK13.

**After the new sign-off** [160]. The hooks after Approve the code run again only where what they read changed [163]
(D23d), by [24] in 4.D's rule. The ticket is the first candidate again by its kept place. Where `main` did not move, the
merge-in finds the branch already holds the target's tip, the merged tree is the branch's own tree with a current green
in the merge phase, and `mergedTreeWasLastPassed` lands it with no gate run. Where `main` moved, the main line is merged
in and the merge's gates run again. Where User changed the code at that review, the tree differs and meets the merge's
gates again when they are on [163] (D23c). An agent's change over the threshold in that round asks again; each round
waits for User, so no count bounds it (section 11, reading 11).

**The landing** lands only the tree the gating phase judged. A head whose tree differs when `AirlockLandings.ts` reads
it, a commit made in forge's worktree while the slot held it [158], releases the slot keeping the branch and asks the
code again with `because: 'changed-after-the-sign-off'` (section 11, reading 3). A slot that aborts resets the branch as
today; 5.H's end entry of the slot's part keeps the head reachable first.

## 8. Nobody is called back: what the stale-green regate becomes

Today `StaleGreenRegates.ts` gates again, outside any slot, a queued ticket whose green went stale, a person's commit
included, and a red there returns the work to its reviewer or builder (handoff 4.1).

- `AirlockClaims.ticketsAwaitingGreenOf` leaves out every ticket the approval applies to. Such a ticket at the approval
  of the code, or signed off, is never gated again for a commit of the person's, no red sends it to an agent, and a green
  made stale by a change of the gates does nothing [159], [163] (D22c).
- In their place, the sweep's loop over a target checks each signed ticket the approval applies to that no slot holds:
  where the branch's commit is not the commit signed off, it logs `code-asked-again` with
  `because: 'changed-after-the-sign-off'` and moves the ticket back to Approve the code, its place kept (section 11,
  reading 2). No gate runs.
- A ticket the approval does not apply to (`airlock-only`, or a ticket that lands on its track) is regated as today.

## 9. Who builds what

5.G owns, in stage 5: this note; `apps/forge/src/domain/tracker-model/CodeApprovals.ts` with its spec, beside
`MergeQueueMarks.ts`; `apps/forge/src/services/lifecycle/CodeApprovalReadings.ts` with its integration spec;
`apps/forge/src/services/hephaestus/MainMergeRounds.ts`, `MergeIntoTree.ts`, `TargetCatchUps.ts`, `LaunchFacts.ts`,
`Airlocks.ts`, `AirlockAgents.ts`, `AirlockLandings.ts`, `StaleGreenRegates.ts` and `MergedTreeGating.ts`; the prompt
`HumanCodeReviewReReviewMessage.md`, removed, and the new `BringUpToDateMessage.md`.

| Part | Package |
| --- | --- |
| The standing, the moves (start a review, sign off the code with its notes, ask again), the git readings | 5.G |
| The `bring-up` job and its rounds, the reset, the stall, the launch facts, the conflict re-review before User's review removed | 5.G |
| Asked again in the Airlock, the slot released keeping the branch, the landing of the judged tree | 5.G |
| No regate of a ticket the approval applies to; a signed branch that moved asks again | 5.G |
| 5.H's entries at the merges, the bring-up, the person's start and the Airlock's parts | 5.G, on 5.H's lines |
| `code-approve`, `code-bring-up`, `code-review-as-it-is` with their refusals and words, the CLI verbs, the offers, the candidates and their order, the four log kinds, `mergeAccepted` and the two old log kinds removed, the Playbook steps, `Board.ts`'s delegation, the attention entries | 5.B, on 5.G's lines |
| No move to `merging-main` after a passing review or a gated build; a bring-up's red past its count abandons rather than parks | 5.H, on 5.G's lines |
| `askedAgainAfterMergeThresholdLines` in the record and the draft | 5.A; 5.G reads it |
| The standing, the summary and the two changes of TK13 in the contract; the node `merge-before-human-code-review` of `PipelineFlowGraph.ts` removed | 5.E, on 5.G's lines |
| TK9 to TK13, the notice of an abandoned bring-up, the confirms | 5.F |

**Lines 5.G hands.** To 5.B: in `AirlockControls.ts` `approveTheCode` in place of `acceptMerge`, and `updateBranch`
removed, its undo with it; in `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts` and `docs/cli.md` the three kinds and
the verbs `code approve`, `code bring-up` and `code review-as-it-is`, with `merge accept` and `merge update` gone; in
`BoardRefusal.ts` and `OperationRefusalWordingUtil.ts` the refusals `code-approval-off`, `code-review-not-started`,
`code-branch-unreadable`, `code-approval-needs-a-confirm`, `code-bring-up-not-offered` and
`code-bring-up-with-uncommitted-changes`, with `merge-accept-would-conflict`, `merge-accept-prediction-failed`,
`merge-update-failed` and `merge-update-of-a-ticket-not-waiting` gone; in `MergeQueueMarks.ts` `setTicketMergeAccepted`,
`ticketIsMergeAccepted` and `recordMergeUpdated` removed; in `AirlockClaims.ts` the candidates and readiness of section
4, `ticketsWaitingForMergeOf` and `refuseAMergeAcceptOfATicketNotWaiting` removed, and `ticketsAwaitingGreenOf` of
section 8; in `MoveOffers.ts` the offers of sections 4 and 6; in `Playbook.ts` the steps `start-code-review` (a ticket
that reaches Approve the code with its branch not behind) and `launch-bring-up`; in the log's types the kinds of
section 3; in `AttentionEntries.ts` the three entries of section 2. To 5.H: in `ReviewOutcome.ts` the `merge-queued`
case without `merging-main`; in `GateSettlement.ts` `buildMergesMainFirst` removed, and `settleJudgedGate` ending a
`bring-up` job past its count as abandoned. To 5.E: the standing with N, the review's start and how, the gated commit,
how far behind, uncommitted paths, an abandoned bring-up's reason, a stall's ending, and an ask again's commits and
lines; the node of `PipelineFlowGraph.ts`. To the stage's owner of `InstallVersion.ts`: one prompt removed, one added.

**Files that no package of stage 5 names**, proposed owners, for the stage's cut:

| File | Why it changes | Proposed owner |
| --- | --- | --- |
| `apps/forge/src/domain/tracker-model/@types/Job.ts` | The kind `bring-up`; the outcomes `brought-up-to-date` and `bring-up-abandoned` | 5.G |
| `apps/forge/src/services/hephaestus/JobResumption.ts` | `lastWorkerOf` counts a `bring-up` job | 5.G |
| `apps/forge/src/services/hephaestus/AirlockSlots.ts` | `releaseSlotKeepingTheBranch` | 5.G |
| `apps/forge/src/services/hephaestus/@types/BuildJobObservation.ts`, `@types/AirlockParts.ts`, `@types/Airlocks.ts` | The conflict re-review reading of `merging-main` goes; the readings of section 2 handed in | 5.G |
| `apps/forge/src/services/lifecycle/MergeRun.ts` | The lines after the merge commit, beside `resolutionLinesOf` | 5.G |
| `apps/forge/src/adapters/progress/@types/StoredProgressFile.ts` and its ingestion | `mergeAccepted` goes; the board store's format is raised | 5.B, beside `MergeQueueMarks.ts` |
| `apps/forge/src/services/hephaestus/DrivePass.ts` | Observes a `bring-up` job's rounds; hands the branch readings to the Airlock | 5.H, which proposes it for itself, on 5.G's lines |
| `apps/forge/src/adapters/main-conflict/`, `adapters/main-resolution/` | Kept for the bring-up; the resolution kept only for its measure, no longer for a re-review | 5.G |

**The frozen table** (`FrozenOneTicketRoute.json`, 0.C section 7, row 5): the package that takes the tables last in the
stage writes 5.G's amendments, named `5.G` with [128], [129], [161], [163], [168]. In the variants with merge approval
the merge of the main line before User's merge goes (its git calls, gate reads and records); the accept becomes
`code approve` with the sign-off, the notes file's write and the two reads of [168] and D24c, and without the
`merge-tree` prediction; `merge-acceptance-set` goes. The two `merge update` variants become `code bring-up` variants: a
clean bring-up and a conflict resolved by the resumed session, each ending in `code-review-started`.

**Tests.** The review count over three reviews, one asked again; an empty review's empty file; an accept of a branch
whose green is stale and of one git predicts a conflict for, both offered and taken; an accept with uncommitted changes
and of a rewritten branch, each refused, then taken after its confirm; a person's commit during the review not gated
again and calling no agent; a passing review that merges nothing unasked, waiting in `choosing` when behind and
`in-review` when not; a bring-up with a clean merge, with a conflict resolved, with a red past its count and with
`cannot-resolve`, each abandoned one reset to its start with the head still resolving under 5.H's ref; a bring-up whose
agent could not run, stalled, run again and resumed; "Review it as it is" at a stall; review gates, build gates and none
by the switches of B15 and D25f; no approval and no bring-up for a ticket that lands on its track; at the Airlock a
change over and under the threshold, with the approval on and off, the slot given up, the place kept, landing with no
gate run where `main` did not move, merged and gated again where it moved, gated again where User changed the code; a
commit after the sign-off asked again with its place kept; a commit in the worktree during the slot not landed. The
stage's "End to end" spec gains one case, which 5.B writes: the accept of a branch with a person's commit.

## 10. The run's own

Mechanics this note decides, listed so a reviewer can find them:

- The standing as a pure function, never stored; `CodeApprovals.ts` and `CodeApprovalReadings.ts`.
- The log kinds `code-review-started`, `code-bring-up-asked`, `code-bring-up-abandoned`, `code-asked-again`; the
  commands `code-approve` with its `confirmed` list, `code-bring-up`, `code-review-as-it-is`, and their refusals.
- A confirm as a refusal that names the facts, answered by the same command with the facts confirmed.
- Candidacy by the code's sign-off at the branch's current commit, with no green; readiness by the first code sign-off
  since the last `merge-queued`.
- The job kind `bring-up` launched into `merging-main`, carrying the last worker's session; its outcomes
  `brought-up-to-date` and `bring-up-abandoned`; the message `BringUpToDateMessage.md`; the Airlock agent's report.
- The order of an abandonment: the hold with 5.H's end, the ref, the reset, then the review's start.
- Asked again as a release that keeps the branch, with the merged tree's green recorded so an unmoved `main` lands
  without a gate run.

## 11. Readings the run builds

Behaviour that no decision settles. User asked for no more questions; each is built as recommended, for the stage's
cut to carry into `run-readings.md`.

1. **Is the branch reset when a bring-up is abandoned?** The open point of handoff section 9: [161] starts the approval
   "on the branch as it was before the bring-up", which [131], [166] and [158] touch. Options: (a) reset the ticket's
   branch to the commit the bring-up started from, after 5.H has recorded the bring-up's end and kept its head under a
   ref; (b) start the approval on the branch as the agent left it; (c) run the bring-up on a side branch and move the
   ticket's branch only when it succeeds. Reading: (a). Why: (a) is what [161] says, and it is what the Airlock already
   does to the same branch in the same worktree whenever it frees a slot (`freeSlot`, `MergeRun.restoreBranchTip`).
   5.H's order, the end entry and its ref before any reset, keeps the agent's work reachable for [131] and [166], so
   nothing is lost. [158] is not touched: the approval has not started and shows no approval bar during a bring-up, and
   reading 8 keeps uncommitted work out of the way. (b) puts a red or half-merged branch before User, which [161] rules
   out. (c) leaves the branch alone but needs a second worktree or a detached head and a fast-forward of a branch
   another worktree holds, for a case (a) already covers.
2. **A commit on the branch after the sign-off, before the Airlock takes it.** Options: (a) the code is asked again as
   review N+1, the ticket keeping its place; (b) the Airlock lands the signed commit and leaves the later one; (c) the
   Airlock lands the branch's latest commit. Reading: (a). Why: "a sign-off of the code holds for the code that was
   signed off" [130] and holds only at its version [24]; (b) loses the commit when the branch goes after the landing,
   and (c) lands what nobody signed. Asking again costs User one approve.
3. **A commit in forge's worktree while the Airlock holds the slot.** [158] lets User work in the same worktree the
   Airlock merges in. Options: (a) as today, the landing lands the worktree's head; (b) the landing lands only the tree
   the gating judged, and a head that differs releases the slot keeping the branch and asks again, as reading 2.
   Reading: (b). Why: (a) lands a commit no gate and no sign-off saw. A slot that aborts resets as today, after 5.H's
   end entry has kept the head.
4. **What "an agent's change at the merge" measures** [130]. Options: (a) the merge commit's resolution only, as the
   conflict re-review measures it; (b) that, plus every commit an agent made after it in the slot up to the gated head.
   Reading: (b), with a change git cannot measure asked again. Why: a fix of a red merged tree is also an agent's change
   at the merge (3.5), and the re-review's rule is to fail closed.
5. **Who makes the bring-up's merge.** [129] says the agent merges. Options: (a) forge merges and resumes the agent only
   for a conflict or a red gate, as `merging-main` and the Airlock do today; (b) the agent is resumed to merge every
   time. Reading: (a). Why: a clean merge needs no agent, and git's merge is the same either way; the agent still
   "clears up what that breaks".
6. **A gate step that halts for you, during a bring-up.** [161] counts returns, and "halts for you" has no count.
   Options: (a) abandon at the first red, naming it; (b) halt for User with 5.C's halt. Reading: (a). Why: the approval
   that follows is User's own look at the code, and a halt inside an optional step adds a second wait for the same
   person.
7. **What "could not run" covers for the bring-up's agent, and what a stall offers.** Options: (a) no report, out of
   calls, or no model or network is [162]'s stall, offering "Run again" and "Review it as it is", which abandons; (b)
   the same, offering only "Run again"; (c) out of calls abandons as `cannot-resolve`. Reading: (a), and User's stop of
   a bring-up abandons it. Why: [162] names an agent that "ended without a result"; offering the as-it-is review at the
   stall keeps [161]'s promise that the bring-up never leaves the ticket worse off.
8. **Uncommitted changes when "Bring up to date first" is asked.** Options: (a) refuse, naming them; (b) bring up
   anyway, so the merge or the reset may stop on them. Reading: (a). Why: the merge and an abandonment's reset both need
   a clean worktree; [168]'s confirm is about approving and is unchanged.
9. **"The gated commit" of D24c.** Options: (a) the commit the review started at (`code-review-started.commit`); (b)
   the commit of the row's green tree. Reading: (a). Why: it is the commit the gates passed wherever gates ran, it
   exists where none ran (D25f), and after an ask again it is the commit put before User.
10. **The notes' bytes.** Options: (a) the command's text unchanged; (b) trimmed, with one closing newline. Reading:
    (a). Why: [128] keeps them "as the person wrote it", and an empty file stays empty.
11. **A bound on asking again.** D23b's recommendation mentioned the Airlock's attempt count as a bound. Options: (a) no
    bound of its own: each ask waits for User, and today's park after moves of the target in a row stays; (b) park after
    a count of asks. Reading: (a). Why: no ask repeats without User's sign-off between, so nothing loops unattended.
12. **When "how far behind" is read.** Options: (a) once, when the ticket reaches Approve the code, and again at each
    ask; (b) live, so a review already started returns to `choosing` when `main` moves. Reading: (a), with the count on
    the screen read live. Why: [129] puts the choice before the approval starts; a started review is not taken away,
    and the Airlock merges the main line in any case.

## Review

Not reviewed yet.
