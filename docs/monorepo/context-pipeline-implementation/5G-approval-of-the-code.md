# 5.G The approval of the code: the design note

The design of package 5.G of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 5).
It settles what "Approve the code" does when a person approves, what the notes of a review are, how a branch is brought
up to date before the approval starts, and how the code is put before the person again after an agent changed it at the
merge. For each of the four parts the handoff names, it says what today's code becomes: the accept, the state
`merging-main` with `merge-update`, the stale-green regate, and the Airlock's conflict path. It writes no code.

Decisions: [12], [22], [24], [36], [53], [68], [80], [121], [128] to [131], [137], [138], [149], [158] to [163], [166],
[168], [174] to [176], [180], [182], [183]; the readings B15, B16, D22 to D25 of `owner-questions.md`. It designs
against 2.A's note (`2A-storage-and-artifacts.md`), which stage 2 builds: the ticket's record `meta.json` with its
`sign-off` entry (2.A section 5), the write path (2.A section 6.2) and the artifacts forge makes itself (2.A section
10); against 1.A's record
(`CodeApprovalStep`, `askedAgainAfterMergeThresholdLines`, 1.A section 3.2); against 3.A's hook points
(`3A-hook-point-state.md`); and beside 5.H's note (`5H-commits-of-a-ticket.md`), whose entries this package writes at
its own sites. Where this note and `docs/monorepo/context-pipeline.md` section 2, the handoff or those notes differ,
they are right and this note is corrected.

## 1. The choices, in short

- **The approval of the code applies where it does today:** `codeApprover` is `you-approve-the-code` and the ticket
  lands on the main line, the track's merge-to-main ticket included. A ticket that lands on its track has no approval of
  the code and no bring-up; with `airlock-only` nothing of this note runs [163] (D25e).
- **Where a ticket stands at the approval is computed, never stored**, as 2.A computes an artifact's step: a pure
  function over the ticket's position, the log since it last reached Approve the code, its approvals of the code in
  `meta.json`, the live jobs, and two git readings handed in as values, the branch's commit and how far it is behind
  (section 2).
- **An approval of the code is a `sign-off` entry with `subject.kind: 'code'` whose `approvalRowId` is Approve the
  code's `StepKey`.** A code sign-off at a hook done by User [51], [180] is the sign-off of that hook and counts for
  nothing of this note: not for N, not for the merge order, not for asking again.
- **Approving signs the code off in the record:** one such entry with the commit taken, one for each file of Approve the
  code's "You must sign off" still open, as the one button that signs all still open [80], and in the same change the
  notes as `code-approval-notes-N.md`, delivered by forge [128], [138]; the same change enters 3.A's hook point
  `after-approve-the-code`, in place of today's `setTicketMergeAccepted(true)` [36]. `mergeAccepted` and the log's
  `merge-acceptance-set` go. The accept is refused neither for a stale green nor for a predicted conflict [159], [163];
  it asks one confirm for uncommitted changes [168] and one for a commit that does not descend from the review's start
  [163] (D24c).
- **A ticket the approval applies to is queued whatever its green** at its review pass or its gated build [159]: no
  green is asked of it, and the merge's gates check it at the Airlock and nowhere else.
- **A ticket is a merge candidate while its code is approved for this pass**: an approval of the code made since it last
  reached Approve the code, at the branch's current commit, or a move by hand past Approve the code [12]; and while no
  hook after Approve the code holds it (3.A). Its place in the order is the first of these since it was queued, so a
  later sign-off keeps it [22], [160].
- **`merging-main` goes; the bring-up is an agent's job.** A passing review, or a gated build without a review, no
  longer merges the main line unasked [129]. "Bring up to date first" launches a job of a new kind, `bring-up`: the
  agent that last had the code, resumed in its session [53], merges the main line into the branch and clears up what
  that breaks, then the review's gates run [129]. No conflict re-review (D25c). `merge-update` goes, and with no entry
  left the state `merging-main` and `MainMergeRounds.ts` go with it.
- **An abandoned bring-up resets the branch** to the commit it started from, after 5.H has recorded and kept the
  bring-up's end, and never over uncommitted changes nobody confirmed dropping (section 11, reading 1, the open point of
  handoff section 9).
- **The stale-green regate no longer touches a ticket the approval applies to.** In its place the sweep checks that a
  signed ticket's branch still holds the commit signed off; a branch that moved asks the code again (section 11,
  reading 2).
- **Asked again after the merge is a release of the slot that keeps the branch.** Where a person approved the code at
  this pass and the agents' change in the slot is over Approve the code's threshold, the merged tree's green is
  recorded, the slot is given up without resetting the branch, and the ticket returns to Approve the code with its place
  kept [130], [160].

## 2. Where a ticket stands at the approval

`apps/forge/src/domain/tracker-model/CodeApprovals.ts`, a new file beside `MergeQueueMarks.ts`, holds this function
(`standingOf`); the approval's moves sit beside it in `CodeApprovalMoves.ts` (5.B's), and the types below in
`@types/CodeApproval.ts`, since several files read them. `Board.ts` delegates to both, as it delegates to
`MergeQueueMarks.ts`.

```ts
/** Where a ticket at Approve the code stands; computed from what is stored, never stored itself. */
type CodeApprovalStanding =
  | { stage: 'choosing';         review: number; commitsBehind: number | null; branchCommit: string | null }
  | { stage: 'bringing-up';      review: number; jobId: string | null }   // null from the ask until the pass launches the job
  | { stage: 'bring-up-stalled'; review: number; jobId: string; ending: JobEnding }
  | { stage: 'in-review';        review: number; startedAt: string; startedHow: CodeReviewStart; askedAgain: CodeAskedAgain | null }
  | { stage: 'signed-off';       review: number; signedCommit: string }
  | { stage: 'moved-by-hand';    review: number; movedAt: string };

/** How a review of the code started, as the `code-review-started` record names it. */
type CodeReviewStart = 'up-to-date' | 'as-it-is' | 'brought-up-to-date' | 'bring-up-abandoned';

/** The git readings the domain cannot make, read by `CodeApprovalReadings.ts` and handed in. */
interface CodeBranchReading {
  branchCommit:  string | null;     // refs/heads/<ticket branch> as forge's repository has it [158]
  commitsBehind: number | null;     // rev-list --count <ticket branch>..<main line>
}
```

- **An approval of the code**, in this note, is a `sign-off` entry of `meta.json` with `subject.kind: 'code'` and
  `approvalRowId` equal to Approve the code's `StepKey`. One whose `approvalRowId` is a `HookId` is a hook's sign-off
  [51], [180] and is left out of everything below.
- **A held ticket** [182], whose `meta.json` is damaged or whose storage cannot be reached, keeps its stage and is
  listed in what waits on User under the held kind, not the approval's. Nothing of this note starts or writes for it
  until it is released: the Playbook steps `start-code-review` and `launch-bring-up` pass over it; `code-approve`,
  `code-review-as-it-is`, `code-bring-up` and `code-bring-up-abandon` are refused as 5.B refuses a sign-off of a held
  ticket, since each writes the record or 5.H's entries in it, or starts a run; the Airlock takes it as no candidate,
  its place kept; and the sweep of section 8 passes over it (section 11, reading 14).
- **This pass** is the time since the ticket last reached Approve the code (3.B's stored position, with its time). Work
  returned from a hook after Approve the code leaves the queue and its acceptance [36], and reaches Approve the code
  again through its review, so an approval of an earlier pass never counts, even at the same commit [24].
- `review` is N: the count of the ticket's approvals of the code, plus one while a review is open (3.5). The bring-up is
  no review round and changes no N [163] (D25d). A move by hand past Approve the code is no review and changes no N.
- `signed-off` is an approval of the code made in this pass; `moved-by-hand` is 5.C's logged move by hand past Approve
  the code [12] made in this pass, with no approval after it.
- The inputs: the ticket's position (at Approve the code, and since when, 3.B); the log records of section 3, and 5.C's
  move by hand, in this pass; the approvals of the code; the live `bring-up` job; the `CodeBranchReading`. On the change
  face the Board opens with the `sign-off` entries of `meta.json` (2.A section 6.2). On the read face the Board holds no
  record (2.A section 6.2, "Reads"): `BoardDocumentAssembly.ts`, through `CodeApprovalAssembly.ts`, reads the entries
  through forge's side and the `CodeBranchReading` through `CodeApprovalReadings.ts`, and hands them to the Board's
  `codeApprovalStandingOf`, whose standing `codeApprovalOffersOf` (`MoveOffers.ts`) reads for the offers.
  `ticketOffersOf` takes no git reading: its `mergeWait` goes with the prediction (section 4).
- The order of the stages: reaching the approval starts the review at once where the branch is not behind
  (`up-to-date`); a branch behind waits in `choosing`; "Review it as it is" starts it (`as-it-is`); "Bring up to date
  first" moves to `bringing-up`, which ends `in-review` (`brought-up-to-date` or `bring-up-abandoned`) or stalls
  [161], [162]; approving moves to `signed-off`; asked again returns to the start of this list with N one higher.
- A ticket in `choosing` or `in-review` is in what waits on User under the kind for a ticket at an approval (5.B, 5.E),
  or, after an ask again, under the kind for a code asked again; one in `bring-up-stalled` under the kind for an agent
  of a bring-up that could not run [162]. A ticket in `bringing-up` waits on no one.

`apps/forge/src/services/lifecycle/CodeApprovalReadings.ts` makes every git read of this note, each answering `null`
where git cannot tell: the branch's commit, the count behind, the uncommitted paths of the worktree (`status
--porcelain`, untracked files not ignored included), whether one commit descends from another (`merge-base
--is-ancestor`), the commits between two commits, and the agents' change at the merge (section 7). It runs git at a
toplevel only: the repository root, the main checkout's toplevel, for a branch's ref, and forge's worktree of the
ticket for its state; never at `workspace.rootDirectory`, a tracker's folder (`architecture/GitRunsAtAToplevel.spec.ts`).

## 3. The records

The log's new kinds, in `LogRecord.ts` and `LogRecordSchema.ts` (the log's types: 5.G's first in the stage's cut, then
5.B's, which removes the old kinds with their writers). Each names the review N it belongs to.

| Kind | Written when | Fields beside `ticketId` |
| --- | --- | --- |
| `code-review-started` | A review of the code starts | `review`, `commit` (the branch's commit then), `how` (`CodeReviewStart`), `commitsBehind` |
| `code-bring-up-asked` | User chose "Bring up to date first", or "Run again" at a stall | `review`, `branchCommit`, `commitsBehind`, `mainLineCommit` (the tip the agent is asked to merge) |
| `code-bring-up-abandoned` | A bring-up was abandoned [161] | `review`, `jobId`, `because` (`red-past-its-count`, `cannot-resolve`, `review-as-it-was-before`, `stopped-by-user`), `resetTo`, `leftAt`, `commitsTakenOff`, `droppedPaths` (the uncommitted paths User confirmed dropping; empty otherwise) |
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
   "A ticket at the approval of the code", the table). A ticket already `signed-off` in this pass at the branch's commit
   answers `changed: false`, as a second accept does today.
2. Reads, through `CodeApprovalReadings.ts`, inside the change (2.A section 6.2 allows reads there), the branch's commit
   as forge's repository has it, never a worktree's HEAD [128], [158]; the uncommitted paths of forge's worktree of the
   ticket; and whether that commit descends from the review's start (`code-review-started.commit`). A branch git cannot
   read refuses with `code-branch-unreadable`. 5.H's line to 5.B reads the commit "before the hold"; this note reads it
   in the applier, so that the commit signed off is the branch's at the moment of the change (section 12, 5.G-N1-8).
3. Where the worktree holds uncommitted paths and `confirmed` lacks `uncommitted-changes`, or the commit does not
   descend from the review's start and `confirmed` lacks `not-descending-from-the-review-start`, refuses with
   `code-approval-needs-a-confirm`, naming each fact: the count of paths and the worktree, or the review's start and
   the commit taken. Gaia shows the confirm and sends the command again with the facts confirmed; the CLI takes
   `--confirm uncommitted-changes` and `--confirm not-descending`. One confirm per fact, then the commit is taken
   [168], [163] (D24c). The control is never disabled; only the command asks.
4. Queues, in one Board change through 2.A's write path: the `sign-off` entry (`subject: { kind: 'code' }`, `version`
   the commit, `userId: 'USER'`, `approvalRowId` Approve the code's `StepKey`); then the version of
   `code-approval-notes-N.md`, N the count of approvals of the code with this one, `deliveredBy: { kind: 'forge', rowId }`
   with Approve the code's `StepKey` (2.A section 10). Beside the code, the same change signs off each file of Approve
   the code's "You must sign off" that 5.B's passing rule still asks for, at its current version, with the same
   `approvalRowId`: "Approve the code" is the one button that signs all that are still open [80]. The lists are those
   of the ticket's own pipeline version [176], and a file that nothing on the ticket's route delivers is not asked for
   [174]. A file may be signed off by itself before, through 5.B's sign-off of a file at an approval; so an approval of
   the code in this pass means the whole approval passed. In the same change the ticket enters 3.A's hook point
   `after-approve-the-code`, in place of `setTicketMergeAccepted(true)`, 3.A's entry today; the hook point's exit moves
   nothing and leaves the ticket to `mergeCandidatesOf` [36]. The entry hands over the code: the commit signed off, its
   tree and the ticket's target (`handedOver`), so a hook there that reads the code has a commit to check out; a move by
   hand hands over the branch's commit at the move (section 11, reading 15). 5.B's `sign-off` log record and 5.H's ref of the signed
   commit follow from the sign-off (5.H section 8).

Every approval enters the hook point: the first, the one after an ask again (section 7), and the one after the sweep
asked again (section 8). By [24], in 4.D's rule, the hooks there run again only where what they read changed: a hook
that reads the code runs again at a new commit, one that reads only the notes or the ticket runs again only where those
changed. A move by hand past Approve the code enters the hook point too, as 3.A has every move past a step do; 5.C owns
the move. Approving ends the approval: no second review by another person is built, neither its flow nor its switch
[128].

What goes from today: the refusal of a stale green (`refuseAMergeAcceptOfATicketNotWaiting` and the green filter of
`ticketsWaitingForMergeOf`), the refusals `merge-accept-would-conflict`, `merge-accept-prediction-failed` and
`merge-accept-of-a-ticket-not-waiting`, the `git merge-tree` prediction in the applier, `MoveOffers.ts` offering the
accept only for a clean prediction, and `mergeAccepted` on the task row with `setTicketMergeAccepted`. `MoveOffers.ts`
offers `code-approve` in `in-review` whatever git predicts; the prediction stays where the Airlock orders candidates
(`AirlockAllocation.ts`).

**The queue.** For a ticket the approval applies to, a passing review (`ReviewOutcome.ts`, the `merge-queued` case) and
a gated build without a review (`GateSettlement.ts`) queue it whatever its green: today they queue only while the green
is current, and leave a ticket whose gate run read a changed pipeline to the green sweep, which section 8 takes away
from such a ticket. No green is asked of it [159]. 3.A's exit of `after-the-review` (and of `after-the-build` with
Review off), "the queue, while the green is current", reads the same way for such a ticket. With the approval off,
queueing is as today. The two jobs end and enter their hook point in their own files; the queue is that hook point's
exit, `MergeQueueMarks.queueWhileGreen` (5.B's), which skips the green check where the approval applies.

**The merge order.** `AirlockClaims.mergeCandidatesOf`, for a target the approval applies to, takes the queued tickets
that no hook point holds (3.A) and whose code is approved for this pass: their newest approval of the code is in this
pass and at the branch's current commit (a `BranchCommitOf`, as `BranchTreeOf` is handed in today), or they were moved
by hand past Approve the code in this pass. No green filter [159]. A candidate's readiness is the log position of the
first of these after its last `merge-queued`: its first approval of the code, or the move by hand. Every later approval
of the same ticket, asked again or not, keeps its place [22], [160]. The claim takes the branch's commit as the slot's
`branchTip`; a claim whose branch moved since a sign-off is refused as `merge-candidate-not-queued`, as a ticket that
left the queue is. A ticket moved by hand is taken at the branch's commit when the claim is made (section 11, reading
13). `mergeQueued` on the task row stays: it is the ticket's place, which the board store keeps [78].

## 5. The notes

- **Written by forge, from the command.** The bytes are the UTF-8 of `notes` exactly as sent: no trimming, no newline
  added, line endings as they came (section 11, reading 10). An empty string is an empty file, stored and listed [128];
  it is not "missing or empty" by [65], since no Delivers names it (2.A section 10). On the CLI `--notes <text>` gives
  the text, `--notes-file <path>` gives the file's text, and giving neither stores an empty file. `--notes ""` is
  accepted and stores an empty file too.
- **One version, ever.** The file is past its step once written [127], [149]. The Board's change refuses a second
  version, as it refuses any change to a file past its step (2.A section 6.2); `performArtifactWrites`' standing check
  is only the backstop, whose answer is a fault. A notes file whose N already exists can only be a replay of the same
  hold, which the sign-off's `changed: false` stops before it queues anything.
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

**Nothing merges unasked [129].** The two moves to `merging-main` go (`ReviewOutcome.ts` and `GateSettlement.ts`, 5.G's
in the stage's cut): a passing review and a gated build end their job and queue the ticket (section 4, "The queue"),
and the ticket goes on through the hooks after the review to Approve the code. With nothing left to enter it, the state
`merging-main` goes: from `constants/JobMoveLegality.ts`, `TicketForecasts.ts`' customs states, `BuildJobPass.ts`'s
observation and drive, and `@types/BuildJobObservation.ts`. Its value stays in `JOB_STATES` (`constants/JobStates.ts`),
entered by nothing, a stored job in it refused as older, until the contract drops it too, since
`BoardVocabulary.parity.spec.ts` holds the two lists equal (9.A removes both). With it go `MainMergeRounds.ts`, the
stored files of `adapters/main-conflict/` and `adapters/main-resolution/` (their frozen specs and problems, and their
entries in `adapters/@types/UnreadableFileProblem.ts`), and the prompt `MainMergeConflictMessage.md` with its wording in
`cli/hephaestus/HephaestusWording.ts`. `MergeIntoTree.ts` stays, for `TargetCatchUps.ts` and `LineMerge.ts`.
`TargetCatchUps.ts`, the review's "Merge main into the tree" before its reviewer, stays as it is but for 5.H's entries
at its merge.

**"Bring up to date first"** is offered only in `choosing`, and as "Run again" in `bring-up-stalled`:

```ts
| { kind: 'code-bring-up';         ticketReference: string }   // also "Run again" at a stall [162]
| { kind: 'code-review-as-it-is';  ticketReference: string }   // in `choosing` only
| { kind: 'code-bring-up-abandon'; ticketReference: string; confirmed: readonly 'drops-uncommitted-changes'[] }   // at a stall only
```

- `code-bring-up` refuses outside those two stages (`code-bring-up-not-offered`) and where forge's worktree of the
  ticket holds uncommitted paths (`code-bring-up-with-uncommitted-changes`, naming them; section 11, reading 8). It logs
  `code-bring-up-asked` with the main line's tip it asks the agent to merge. The pass's Playbook step `launch-bring-up`
  (5.B's `Playbook.ts`, `@types/PlaybookStep.ts` and `PlaybookMoves.ts`, on 5.G's lines) launches the job on the next
  pass.
- `code-review-as-it-is` logs `code-review-started` with `how: 'as-it-is'` and the branch's commit. It is offered in
  `choosing` only, where it does what the spec's control table says: it starts the review on the branch as it is.
- `code-bring-up-abandon` is the stall's second control, with words of its own, "Review it as it was before" (5.F;
  section 11, reading 7): it abandons the bring-up (`because: 'review-as-it-was-before'`), as below. Where the worktree
  holds uncommitted paths after `merge --abort` and `confirmed` lacks `drops-uncommitted-changes`, it refuses with
  `code-bring-up-abandon-needs-a-confirm`, naming them, as [168]'s confirm does.

**The job.** A new job kind `bring-up` in `@types/Job.ts`, one at a time per ticket, holding the ticket's worktree and
no Airlock slot; `WorktreeJobs.ts` counts it a worktree job, so `BuildJobPass.ts` observes and drives it as it does a
build. Its agent is the one [53] gives returned work to at that point: `JobResumption.lastWorkerOf`, which today counts
only `build` and `review` jobs, also counts, by its session owner, a `bring-up` job and a `merge-agent` job whose slot
was released keeping the branch (section 7): the Airlock agent that changed the code where the code was asked again,
whether it carried the last worker's session on or ran as a fresh session, a conflict re-reviewer included
(`airlockSessionOwnerJobIdOf`). A `merge-agent` of a slot that reset the branch stays out, as today's comment there
says. By [175], a reviewer whose "A snapshot of the code" is off never gets the bring-up: `lastWorkerOf` counts none of
its role's reviews since the last other worker, so it goes to the agent that last had the code before them, the builder
or a reviewer of another role that read the code (`.claude/rules/forge.md`); until 6.B every reviewer reads the code. The job resumes that agent's
session, as an Airlock agent does (`AirlockAgentHistory.homeWorkerScopeOf`).

**Its launch.** The Playbook step launches it through `AgentChildLaunch.ts` like any worktree job, into `running` with
its session. `JobLaunch.recordJobStart` (5.H's, at `AgentChildLaunch.ts`), which runs for a worktree job, records its
`startCommit`, the branch's commit at the launch and 5.H's start of the round. The prompt is
`apps/forge/resources/prompts/BringUpToDateMessage.md`: User asked for the branch to be brought up to date before
reviewing the code; merge the main line's tip (`code-bring-up-asked.mainLineCommit`) into the ticket's branch, resolve
what conflicts, clear up what that breaks, commit, and report `resolved`, or `cannot-resolve` with the reason. The
report is the Airlock agent's (`resolved` or `cannot-resolve`, `ReportSchemas.ts`), read in the hold where
`BuildJobPass.ts` reads a build's handoff. Its first message, and each message that resumes it (a red handed back, "Run
again"), names the gates of its next gate step as its definition of done, through 4.E's function and no list of its
own [183]: the run `bring-up` of `NextGateStepUtil.CodeChangingRun`, whose next gate step is the review's gates where
the Review phase is on and the build's where it is off, and none where that step is switched off (from 6.C). The
agent runs them and fixes what is red before it reports `resolved`; forge still runs every gate itself.

**Its rounds.** The agent makes the merge [129]:

- `resolved`: forge checks that the head descends from the main line's tip it asked for and that the worktree is clean
  (`CodeApprovalReadings.ts`), and, where the merge commit had conflicts, that the resolution is sound
  (`MergeRun.resolutionIsSound`, as the Airlock's). A check that fails goes back to the same session as a red does.
  Then the job moves to `gating`.
- `cannot-resolve`: the bring-up is abandoned [161].
- No conflict re-review (D25c): `conflictReReviewNeedOf`, `settleConflictReReviewer`, `stopTheConflictReReviewer`,
  `conflictReReviewReadingOf` (with their calls in `BuildJobPass.ts`), the placement `before-human-code-review` of
  `LaunchFacts.ts`, `@types/PipelineFacts.ts`, `@types/JobLaunchFacts.ts` and `render/PipelineFactsAssembly.ts`, and
  the prompt `HumanCodeReviewReReviewMessage.md` with its wording in `HephaestusWording.ts` go.
- The gates. Until 6.C lands, every gate step runs: the review gates where the Review phase is on, the build's gates
  where it is off [129]. A red goes back to the same session as today's red hand-back, at most
  `LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING`; past it the bring-up is abandoned [161], not parked. From 6.C
  on, the gates follow "Run review gates" and "Run build gates", none where the switch is off (B15, D25f), and the
  count is the gate step's `whenAGateFails.atMostTimes` (1.A section 3.2); a step that halts for you abandons at its
  first red (section 11, reading 6). These are 6.C's lines (section 9).
- The end. Green, or no gates: the job ends with the new outcome `brought-up-to-date` and its head as `commit`, and the
  same hold logs `code-review-started` with `how: 'brought-up-to-date'`.

**Abandoned** [161]: a red past its count, a `cannot-resolve` report, "Review it as it was before" at a stall, or
User's stop of the job. Three steps, in this order, since 5.H's end entry and its ref come before any reset (5.H section
5.2):

1. The hold ends the job with the new outcome `bring-up-abandoned` and a cause naming why, queues 5.H's end entry with
   the head, and logs `code-bring-up-abandoned` with `resetTo` (the job's `startCommit`), `leftAt` (the head),
   `commitsTakenOff` (the count of commits from `resetTo` to `leftAt` that the target's branch does not hold, so the main line's own
   commits a merge brought in are not counted; all are kept under 5.H's ref), and `droppedPaths`.
2. After the write, and after 5.H's ref of the head is made, the effects reset forge's worktree of the ticket to
   `resetTo` with `MergeRun.restoreBranchTip` (`merge --abort`, then the reset), as the Airlock does when it frees a
   slot. Where uncommitted paths remain after `merge --abort` that the record does not name as dropped, or git refuses
   the reset, nothing is reset: today's `setup-failed` incident opens with `worktree-repair` as its default move, naming
   the paths, and nothing starts until it is repaired. Only a stall's abandon can confirm dropping paths: a stop, a red
   or a report ends a running agent, and paths left then may be User's [158].
3. The next pass that finds the branch at `resetTo` logs `code-review-started` with `how: 'bring-up-abandoned'`. User
   sees why on the approval ("Could not bring up to date: …", 5.F), with the commits taken off the branch and kept, and
   any paths dropped.

A crash between steps 1 and 2 leaves the branch at `leftAt` with the bring-up abandoned. The pass that finds a
`code-bring-up-abandoned` with no `code-review-started` after it and the branch not at `resetTo` does step 2 again;
`restoreBranchTip` to the same commit is idempotent, and its checks are the same. Today's `freeSlot` resets before its
hold; this order is the other way round for 5.H's ref, and the pass is what makes it whole.

**Could not run** [162]: a session that ends with no report, out of its calls, or unable to reach its model or the
network ends the job as an agent's job ends today (`failed` with its cause). The standing is then `bring-up-stalled`:
logged, in what waits on User, the branch as the agent left it. "Run again" launches a new `bring-up` job with the next
attempt, which carries the same session on and finds the worktree as it was; "Review it as it was before" abandons.

## 7. Asked again after the merge: what the Airlock's conflict path becomes

Today a conflict at the Airlock resumes the ticket's last worker in the slot (`AirlockAgents.ts`), the conflict
re-reviewer runs over `airlock.reReview.thresholdLines`, the merged tree is gated (`MergedTreeGating.ts`) and lands
(`AirlockLandings.ts`). The accept is not cleared, so the agent's change lands without User seeing it (handoff 4.1, "A
conflict at the Airlock after the accept").

**What stays.** The merge-in, the agent's resolution, "Re-review after a conflict" by its own threshold and its rule
[121], a red merged tree resumed in the slot, the merge's gates. The agent that resolves the conflict, also where the
code is then asked again, is told the merge's gates as its definition of done, as the run `conflict-at-the-merge` of
4.E's function gives them [183]; asking again adds no list. Until 6.C lands the merge's gates always run; from 6.C
on, with "Run merge gates" off, the person's commits land ungated [159].

**What is added, in `MergedTreeGating.ts`,** after a merged tree's gates pass (from 6.C on, also with the merge's gates
off), and before the phase moves to `landing`: where the ticket is `signed-off` in this pass, so a person approved its
code [130], and an agent committed in this slot, the agents' change is measured
(`CodeApprovalReadings.agentChangeAtTheMergeOf`: the merge commit's resolution against git's automatic merge of its
parents, as `MergeRun.resolutionLinesOf` counts it, plus the lines of every commit after the merge commit up to the
gated head; section 11, reading 4). Over `askedAgainAfterMergeThresholdLines`, or not measurable, the code is asked
again. At or under it, with the approval off, or for a ticket moved by hand past Approve the code, nothing is asked and
the tree lands [130].

**Asking again** is one hold and one release:

1. The hold records the merged tree's green in the merge phase on the ticket's row (`recordPipelineJudgedBy` with the
   gate's stamp), which today happens only for a tree that is the branch's own; logs `code-asked-again` with
   `because: 'agent-change-at-the-merge'`, the signed commit, the gated head as `putBeforeUser`, the merge commit, the
   lines and the threshold; queues 5.H's ends of the slot's parts; and moves the ticket's position back to Approve the
   code (3.B's stored position), which starts a new pass.
2. The slot is given up without resetting the branch: a new `releaseSlotKeepingTheBranch` beside `freeSlot` in
   `AirlockSlots.ts` stops the merged tree's gates, ends the merge job and its agent `stopped` with the cause
   `code-asked-again`, and leaves the merge commit and the agents' commits on the ticket's branch. `mergeQueued`
   stays, so the ticket keeps its place [160]; `lastWorkerOf` now counts that agent (section 6).

The ticket is then at Approve the code with N one higher. The ordinary start applies: not behind, the review starts at
once; behind, User chooses. User is shown the agent's resolution, with the whole change one step away [163] (B16b): 5.E
serves both from the record's commits, the resolution from the merge commit to `putBeforeUser` with git's automatic
merge as the base, the whole change from the signed commit; 5.F draws TK13.

**After the new sign-off** [160]. The sign-off enters `after-approve-the-code` again (section 4), where the hooks run
again only where what they read changed [24], [163] (D23d), by 4.D's rule; the Airlock takes the ticket once they have
passed [36]. It is then the first candidate again by its kept place. Where `main` did not move, the merge-in finds the
branch already holds the target's tip, the merged tree is the branch's own tree with a current green in the merge phase,
and `mergedTreeWasLastPassed` lands it with no gate run. Where `main` moved, the main line is merged in and the merge's
gates run again. Where User changed the code at that review, the tree differs and meets the merge's gates again when
they are on [163] (D23c). An agent's change over the threshold in that round asks again; each round waits for User, so
no count bounds it (section 11, reading 11).

**The landing** lands only the tree the gating phase judged. A head whose tree differs when `AirlockLandings.ts` reads
it, a commit made in forge's worktree while the slot held it [158], releases the slot keeping the branch and asks the
code again with `because: 'changed-after-the-sign-off'` (section 11, reading 3); for a ticket moved by hand past Approve
the code, which has no signed code, the slot aborts as today instead. A slot that aborts resets the branch as today;
5.H's end entry of the slot's part keeps the head reachable first.

## 8. Nobody is called back: what the stale-green regate becomes

Today `StaleGreenRegates.ts` gates again, outside any slot, a queued ticket whose green went stale, a person's commit
included, and a red there returns the work to its reviewer or builder (handoff 4.1).

- `AirlockClaims.ticketsAwaitingGreenOf` leaves out every ticket the approval applies to. Such a ticket at the approval
  of the code, or signed off, is never gated again for a commit of the person's, no red sends it to an agent, and a green
  made stale by a change of the gates does nothing [159], [163] (D22c). Since such a ticket is queued whatever its green
  (section 4, "The queue"), none waits unqueued for this sweep.
- In their place, the sweep's loop over a target checks each ticket the approval applies to that is `signed-off` in
  this pass and that no slot holds: where the branch's commit is not the commit of that approval of the code, it logs
  `code-asked-again` with `because: 'changed-after-the-sign-off'` and moves the ticket back to Approve the code, its
  place kept (section 11, reading 2). No gate runs. A ticket in review, not yet signed off, is never asked again, and a
  code sign-off at a hook done by User is no approval of the code for this check.
- A ticket moved by hand past Approve the code is not asked again [130]: no person reviewed its code. The Airlock takes
  its branch as it is when it claims it (section 11, reading 13).
- A ticket the approval does not apply to (`airlock-only`, or a ticket that lands on its track) is regated as today.

## 9. Who builds what

The stage's cut (`cut-stage-5.md` sections 3 and 4) gives every file its owners in order and wins where this section
differs; the owners below are the cut's. 5.G owns, in stage 5: this note;
`apps/forge/src/domain/tracker-model/CodeApprovals.ts` with its spec, beside `MergeQueueMarks.ts`; `apps/forge/src/services/lifecycle/CodeApprovalReadings.ts` with its default
spec on recorded git answers (the real answers of its call shapes are gathered by the git boundary's own spec,
`src/lib/git/CodeApprovalGitReadings.integration.spec.ts`, listed in `BOUNDARY_SPECS`, as `RealSystemSpecs.spec.ts`
lets only the git boundary's specs run real git); `apps/forge/src/services/hephaestus/MainMergeRounds.ts` (removed),
`MergeIntoTree.ts`, `LaunchFacts.ts`, `ReviewOutcome.ts`, `GateSettlement.ts`, `MergeRun.ts`, the job kinds' files and
the log's types first in the stage; the prompts `HumanCodeReviewReReviewMessage.md` and `MainMergeConflictMessage.md`,
removed, and the new `BringUpToDateMessage.md`. The Airlock's services (`Airlocks.ts`, `AirlockAgents.ts`,
`AirlockSlots.ts`, `AirlockLandings.ts`, `MergedTreeGating.ts`, `StaleGreenRegates.ts`), `TargetCatchUps.ts` and
`DrivePass.ts` are 5.I's, which builds sections 7 and 8 on 5.G's lines.

| Part | Package |
| --- | --- |
| The standing, the git readings | 5.G |
| The `bring-up` job and its rounds, the run `bring-up` of 4.E's function [183], the reset and its recovery (`BringUps.ts`), the stall, the launch facts, the conflict re-review before User's review removed, `merging-main` removed, the node `merge-before-human-code-review` of `PipelineFlowGraph.ts` removed with its placement | 5.G |
| No move to `merging-main` after a passing review or a gated build; a bring-up's red past its count abandons rather than parks | 5.G |
| Asked again in the Airlock, the slot released keeping the branch, the landing of the judged tree | 5.I, on 5.G's lines |
| No regate of a ticket the approval applies to; a signed branch that moved asks again | 5.I, on 5.G's lines |
| 5.H's entries at the merges, the bring-up, the person's start and the Airlock's parts | 5.I, on 5.H's lines |
| The moves (start a review, sign off the code with its notes) in `CodeApprovalMoves.ts`, `code-approve`, `code-bring-up`, `code-review-as-it-is`, `code-bring-up-abandon` with their refusals and words, the CLI verbs, the offers, the candidates and their order, the entry into `after-approve-the-code`, queueing whatever the green at the hook point's exit, `mergeAccepted` and the two old log kinds removed, the Playbook steps, `Board.ts`'s delegation, the attention entries | 5.B, on 5.G's lines |
| The move by hand past Approve the code, as the candidacy and the order read it | 5.C, on 5.G's lines |
| `askedAgainAfterMergeThresholdLines` in the record and the draft | 5.A; 5.G reads it |
| The standing, the summary and the two changes of TK13 in the contract | 5.E, on 5.G's lines |
| TK9 to TK13, the notice of an abandoned bring-up, the confirms, the stall's "Review it as it was before" | 5.F |
| The switches and the count a bring-up and `MergedTreeGating.ts` read, once they exist | 6.C, on 5.G's lines |

**Lines 5.G hands.** To 5.B: in `AirlockControls.ts` `approveTheCode` in place of `acceptMerge`, signing off with the
code each file of Approve the code's "You must sign off" still open [80] and entering `after-approve-the-code` in its
change, the four commands refused for a held ticket and the Playbook steps passing over it [182], and `updateBranch`
removed, its undo with it; in `ControlCommand.ts`, `CommandTable.ts`, `HelpText.ts`, `cli/merges/MergeCommand.ts`,
`cli/merges/MergesCommand.ts`, `cli/constants/JobVerbs.ts`, `apps/forge/docs/cli.md`, `apps/forge/docs/reference/refusals.md` and
`apps/forge/docs/reference/hephaestus-api.md` the four kinds and the verbs `code approve`, `code bring-up`,
`code review-as-it-is` and `code bring-up-abandon`, with `merge accept` and `merge update` gone; in `BoardRefusal.ts`,
`shared/OperationRefusal.ts`, `adapters/utils/RefusalDocumentUtil.ts` and `OperationRefusalWordingUtil.ts` the refusals
`code-approval-off`, `code-review-not-started`, `code-branch-unreadable`, `code-approval-needs-a-confirm`,
`code-bring-up-not-offered`, `code-bring-up-with-uncommitted-changes` and `code-bring-up-abandon-needs-a-confirm`, with
`merge-accept-would-conflict`, `merge-accept-prediction-failed`, `merge-accept-of-a-ticket-not-waiting`,
`merge-update-failed` and `merge-update-of-a-ticket-not-waiting` gone, and with them
`adapters/MergeUpdateProblemWording.ts` and `shared/@types/MergeUpdateProblem.ts`; in `MergeQueueMarks.ts`
`setTicketMergeAccepted`, `ticketIsMergeAccepted` and `recordMergeUpdated` removed, and `mergeAccepted` from
`@types/Task.ts` and `utils/TaskRecordUtil.ts`; in `AirlockClaims.ts` the candidates and readiness of section 4,
`ticketsWaitingForMergeOf` and `refuseAMergeAcceptOfATicketNotWaiting` removed, and `ticketsAwaitingGreenOf` of section
8; in `MoveOffers.ts` the offers of sections 4 and 6; in `Playbook.ts`, `@types/PlaybookStep.ts` and `PlaybookMoves.ts`
the steps `start-code-review` (a ticket that reaches Approve the code with its branch not behind) and `launch-bring-up`;
in the log's types, which 5.G adds the kinds of section 3 to, and `services/hephaestus/MonitorSnapshotAssembly.ts`'
per-kind map, `merge-acceptance-set` and `merge-updated` removed with their writers; in `MergeQueueMarks.ts` the queue
whatever the green at the hook point's exit (section 4, "The queue"); in `AttentionEntries.ts` the three entries of
section 2. To 5.C: the move by hand past Approve the code read by the standing, the candidates and the order (section
4). To 5.I (`lines/5-G-to-5-I.md`): sections 7 and 8, 5.H's entries at the bring-up's and the Airlock's sites, and the
integration spec of the readings with its recording; in `JobLaunch.ts` nothing new, since `recordJobStart` already runs
for a worktree job. To 5.E: the standing with N, the review's start and how, the gated commit, how far behind,
uncommitted paths, an abandoned bring-up's reason, commits taken off and paths dropped, a stall's ending, and an ask
again's commits and lines. To 6.C: in the
bring-up's gating, "Run review gates", "Run build gates", `whenAGateFails.atMostTimes` in place of
`RED_HANDOFF_RESUMES_BEFORE_PARKING`, and "halts for you" abandoning at the first red (reading 6); in
`MergedTreeGating.ts`, "Run merge gates" off measuring the agents' change with no gate run. To the stage's owner of
`InstallVersion.ts`: two prompts removed, one added.

**Files that no package of stage 5 named** when this note was written; the owner is the cut's (section 3):

| File | Why it changes | Owner in the cut |
| --- | --- | --- |
| `apps/forge/src/domain/tracker-model/@types/Job.ts` | The kind `bring-up`; the outcomes `brought-up-to-date` and `bring-up-abandoned`; the state `merging-main` gone | 5.G |
| `apps/forge/src/domain/tracker-model/constants/JobStates.ts`, `constants/JobMoveLegality.ts` | `merging-main` gone | 5.G |
| `apps/forge/src/domain/tracker-model/TicketForecasts.ts` | `merging-main` out of the customs states; `ticketIsMergeAccepted` replaced by the standing | 5.G |
| `apps/forge/src/services/hephaestus/JobResumption.ts` | `lastWorkerOf` counts a `bring-up` job and a `merge-agent` of a slot released keeping the branch | 5.G |
| `apps/forge/src/services/hephaestus/WorktreeJobs.ts` | `bring-up` is a worktree job | 5.G |
| `apps/forge/src/services/hephaestus/BuildJobPass.ts` | Observes and drives a `bring-up`; reads its report; the `merging-main` branches and the conflict re-review calls go | 5.G |
| `apps/forge/src/services/hephaestus/AgentChildLaunch.ts` | Launches a `bring-up` with its prompt | 5.G |
| `apps/forge/cli/hephaestus/HephaestusWording.ts` | The two removed prompts' wording goes; the bring-up's message is filled | 5.G |
| `apps/forge/src/services/hephaestus/AirlockSlots.ts` | `releaseSlotKeepingTheBranch` | 5.I |
| `apps/forge/src/services/hephaestus/@types/BuildJobObservation.ts`, `@types/AirlockParts.ts`, `@types/Airlocks.ts` | The conflict re-review reading of `merging-main` goes; the readings of section 2 handed in | 5.G for `BuildJobObservation.ts`; 5.I for the Airlock's two |
| `apps/forge/src/services/hephaestus/BoardState.ts`, `BoardDocumentAssembly.ts` | `waitingForMerge` from the candidates; the approvals of the code and the branch readings read and handed to the standing and the offers | 5.G for the job kind and log kinds; then 5.B |
| `apps/forge/src/services/hephaestus/AirlockAllocation.ts`, `src/domain/tracker-model/testing/LifecycleWorld.ts` | `mergeCandidatesOf` takes a `BranchCommitOf` | `AirlockAllocation.ts` 5.B, then 5.I; `LifecycleWorld.ts` 5.G for `merging-main`, then 5.B |
| `apps/forge/src/services/lifecycle/MergeRun.ts` | The lines after the merge commit, beside `resolutionLinesOf` | 5.G |
| `apps/forge/src/domain/tracker-model/@types/PipelineFacts.ts`, `@types/JobLaunchFacts.ts`, `render/PipelineFactsAssembly.ts` | The placement `before-human-code-review` goes | 5.G |
| `apps/forge/src/adapters/main-conflict/`, `adapters/main-resolution/`, `adapters/@types/UnreadableFileProblem.ts` | Removed with `merging-main`; their problems out of the union | 5.G |
| `apps/forge/architecture/GitRunsAtAToplevel.spec.ts` | `AirlockControls.ts` out of `TRACKER_FOLDER_GIT_CALLERS`, since `updateBranch` was its only call at a tracker's folder | 5.B, with `updateBranch` |
| `apps/forge/src/adapters/progress/@types/StoredProgressFile.ts` and its ingestion | `mergeAccepted` goes; the board store's format is raised | 5.G first for the job kinds; then 5.B, beside `MergeQueueMarks.ts` |
| `apps/forge/src/services/hephaestus/DrivePass.ts` | Hands the branch readings to the Airlock | 5.B, then 5.I; the reset after a crash is built in `BringUps.ts` (5.G) |

**The frozen table** (`FrozenOneTicketRoute.json`, 0.C section 7, row 5): 5.G, its first owner in the stage's cut,
writes its amendments, named `5.G` with [128], [129], [161], [163], [168]. In the variants with merge approval
the merge of the main line before User's merge goes (its git calls, gate reads and records); the accept becomes
`code approve` with the sign-off, the notes file's write and the two reads of [168] and D24c, and without the
`merge-tree` prediction; `merge-acceptance-set` goes. The two `merge update` variants become `code bring-up` variants: a
clean bring-up and a conflict resolved by the resumed session, each the agent's merge and then the gates, each ending
in `code-review-started`.

**Tests.** The review count over three reviews, one asked again; an empty review's empty file, from the CLI with no
notes option and with `--notes ""`; an accept of a branch whose green is stale and of one git predicts a conflict for,
both offered and taken; an accept with uncommitted changes and of a rewritten branch, each refused, then taken after its
confirm; a hook after Approve the code that runs after the first sign-off and, reading the code, again after a re-sign-off
at a new commit, and one reading only the ticket that does not run again; a hook done by User after the review that
signs off the code before Approve the code, counting for neither N nor the order, the ticket no candidate until User
approves at Approve the code; a ticket returned from a hook after Approve the code with no new commit, asked again and
no candidate until re-signed; a ticket moved by hand past Approve the code, a candidate in the order of its move, landing
with no ask again after an agent's change at the merge, and not asked again for a later commit; a reviewed ticket whose
gate run read a changed pipeline, queued all the same; a person's commit during the review not gated again and calling
no agent; a passing review that merges nothing unasked, waiting in `choosing` when behind and `in-review` when not; a
bring-up merged clean by the agent, with a conflict resolved, with a red past its count and with `cannot-resolve`, each
abandoned one reset to its start with the head still resolving under 5.H's ref; an abandoned bring-up whose worktree
holds uncommitted paths, not reset and the incident opened; a crash after the abandonment's hold, the reset done by the
next pass; a bring-up whose agent could not run, stalled, run again and resumed; "Review it as it was before" at a
stall, refused for uncommitted paths and taken after the confirm; a bring-up after an ask again in which the Airlock
agent ran as a fresh session, resuming that session; the review gates or the build gates by the Review phase (from 6.C,
by the switches of B15 and D25f); no approval and no bring-up for a ticket that lands on its track; at the Airlock a
change over and under the threshold, with the approval on and off, the slot given up, the place kept, landing with no
gate run where `main` did not move, merged and gated again where it moved, gated again where User changed the code; a
commit after the sign-off asked again with its place kept; a commit in the worktree during the slot not landed; a file
of Approve the code's "You must sign off" signed off by the approve where still open, and kept as signed where signed
by itself before, the hook point entered and the ticket a candidate only with every file signed; a held ticket at the
approval with no review started, no bring-up launched, each command refused and no claim, its place kept once
released; the bring-up's first and resuming messages naming the review's gates, or the build's with Review off. The
stage's "End to end" spec gains one case, which 5.B writes: the accept of a branch with a person's commit.

## 10. The run's own

Mechanics this note decides, listed so a reviewer can find them:

- The standing as a pure function, never stored; `CodeApprovals.ts` and `CodeApprovalReadings.ts`.
- An approval of the code as a sign-off at Approve the code's row; this pass as the time since the ticket last reached
  Approve the code.
- The log kinds `code-review-started`, `code-bring-up-asked`, `code-bring-up-abandoned`, `code-asked-again`; the
  commands `code-approve` with its `confirmed` list, `code-bring-up`, `code-review-as-it-is`, `code-bring-up-abandon`,
  and their refusals.
- A confirm as a refusal that names the facts, answered by the same command with the facts confirmed.
- Candidacy by an approval of the code in this pass at the branch's current commit, or a move by hand, with no green;
  readiness by the first of these since the last `merge-queued`; queueing whatever the green where the approval applies.
- "Approve the code" as the one button of [80], signing the files still open with the code; a held ticket [182] passed
  over by every move of this note.
- The job kind `bring-up` as a worktree job whose resumed agent makes the merge, then the gates; its outcomes
  `brought-up-to-date` and `bring-up-abandoned`; the message `BringUpToDateMessage.md`; the Airlock agent's report;
  `lastWorkerOf` counting it and an Airlock agent whose change was kept.
- The order of an abandonment: the hold with 5.H's end, the ref, the reset, then the review's start; the reset redone by
  a pass after a crash, and never over uncommitted paths nobody confirmed dropping.
- Asked again as a release that keeps the branch, with the merged tree's green recorded so an unmoved `main` lands
  without a gate run.

## 11. Readings the run builds

Behaviour that no decision settles. User asked for no more questions; each is built as recommended, for the stage's
cut to carry into `run-readings.md`.

1. **Is the branch reset when a bring-up is abandoned?** The open point of handoff section 9: [161] starts the approval
   "on the branch as it was before the bring-up", which [131], [166] and [158] touch. Options: (a) reset the ticket's
   branch to the commit the bring-up started from, after 5.H has recorded the bring-up's end and kept its head under a
   ref; (b) start the approval on the branch as the agent left it; (c) run the bring-up on a side branch and move the
   ticket's branch only when it succeeds. Reading: (a), never over uncommitted paths nobody confirmed dropping. Why: (a)
   is what [161] says, and it is what the Airlock already does to the same branch in the same worktree whenever it frees
   a slot (`freeSlot`, `MergeRun.restoreBranchTip`). 5.H's order, the end entry and its ref before any reset, keeps
   every commit reachable for [131] and [166]. It does touch [158]: forge's worktree is User's working place, and a
   commit User made there during the bring-up is taken off the branch with the agent's. It stays under 5.H's ref and is
   counted on the notice (`commitsTakenOff`), so User can take it back. Uncommitted paths are never dropped unnamed:
   at a stall, where they may be User's or the stalled agent's, "Review it as it was before" asks a confirm naming them;
   any other abandonment that finds them resets nothing and opens `worktree-repair`. Reading 8 keeps the worktree clean
   when the bring-up starts. (b) puts a red or half-merged branch before User, which [161] rules out. (c) leaves the
   branch alone but needs a second worktree or a detached head and a fast-forward of a branch another worktree holds,
   for a case (a) already covers.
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
5. **Withdrawn.** Who makes the bring-up's merge is settled by [129]: the agent that last had the code merges the main
   line in. The bring-up is built that way (section 6; review 5.G-N0-5).
6. **A gate step that halts for you, during a bring-up** (from 6.C on, when the switch exists). [161] counts returns,
   and "halts for you" has no count. Options: (a) abandon at the first red, naming it; (b) halt for User with 5.C's
   halt. Reading: (a). Why: the approval that follows is User's own look at the code, and a halt inside an optional
   step adds a second wait for the same person.
7. **What "could not run" covers for the bring-up's agent, and what a stall offers.** Options: (a) no report, out of
   calls, or no model or network is [162]'s stall, offering "Run again" and "Review it as it was before", which
   abandons; (b) the same, offering only "Run again"; (c) out of calls abandons as `cannot-resolve`. Reading: (a), and
   User's stop of a bring-up abandons it. Why: [162] names an agent that "ended without a result"; offering a review at
   the stall keeps [161]'s promise that the bring-up never leaves the ticket worse off. The control has words of its
   own: the spec's "Review it as it is" starts the review on the branch as it is, while this one resets it first, so the
   same label would do the opposite of its definition. 5.F draws "Review it as it was before"; the spec's control table
   gains the row.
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
13. **A ticket moved by hand past Approve the code, at the merge.** [12] keeps the move, and [130] asks again only where
    a person reviewed the code. Options: (a) the move is the ticket's place in the order and stands in for the sign-off;
    the Airlock takes the branch as it is when it claims it, and nothing is asked again; (b) the move pins the branch's
    commit then, and a later commit sends the ticket back to Approve the code. Reading: (a). Why: no code was signed
    off, so there is nothing for a later commit to break; asking again would put an approval before User that User
    chose to pass, which [12] keeps. The merge's gates still check the tree [159].
14. **A held ticket at the approval of the code** [182]. [182] starts no run for a held ticket; the approval's moves
    that start none, "Review it as it is" and the sweep's ask again, it does not name. Options: (a) every move of this
    note passes over a held ticket until it is released: the four commands refused, the two Playbook steps and the
    sweep passing over it, the Airlock taking it as no candidate with its place kept; (b) refuse only what starts a run
    (the bring-up, the Airlock's claim) and let the review start and the ask again go on. Reading: (a). Why: the review's
    start queues 5.H's entry of the person into the record, which a held record cannot take, and an ask again moves a
    ticket whose head [182] keeps as its state; the checks run again on the first pass after the release, so nothing
    is lost by waiting.
15. **The code handed over at the hook point after Approve the code.** 4.D's line asks for a commit there, since a hook
    that reads the code cannot start without one. Options: (a) the commit signed off, with its tree and target; (b) the
    commit the review started at (reading 9). Reading: (a); a move by hand hands over the branch's commit at the move.
    Why: the hook checks the code User approved, which [24] holds at its version; a commit User made during the review
    is in (a) and not in (b), and (a) is the commit the Airlock lands.

## 12. Review

The review of this note (findings 5.G-N0-1 to 5.G-N0-9 and 5.G-N1-1 to 5.G-N1-9), each verified against the documents
and the code of this branch.

- **5.G-N0-1, right.** 3.A's table enters `after-approve-the-code` at `setTicketMergeAccepted(true)`, which the note
  removed with no replacement. Section 4 step 4 now enters the hook point in the approve's own change, and says every
  approval, after an ask again and after the sweep's, enters it again, where [24] reruns only the hooks whose input
  changed. The entry is among 5.B's lines; a test covers the first run and the rerun at a new commit.
- **5.G-N0-2, right.** 2.A's `approvalRowId` holds a `StepKey` or a sign-off hook's `HookId`, and [51], [180] let a hook
  done by User sign off the code. Section 2 defines an approval of the code as a sign-off at Approve the code's row, and
  N, the stages, candidacy, readiness and the sweep use only that. Test added.
- **5.G-N0-3, right.** Candidacy took a sign-off of any pass. Section 2 defines this pass, and `signed-off`, candidacy
  and the sweep require an approval in it; readiness keeps "since the last `merge-queued`". Test added.
- **5.G-N0-4, right.** [12]'s move by hand was missing. It is now a stage, stands in for the sign-off in candidacy and
  the order, and is never asked again by section 7 or 8, which require a sign-off in this pass ([130]); reading 13 for
  the commit it is taken at. 5.C gets the line. Tests added.
- **5.G-N0-5, right.** [129] settles who merges; reading 5 overrode it. The bring-up now resumes the agent, which makes
  the merge and clears up, then the gates run; reading 5 is withdrawn. This also removes `merging-main` entirely.
- **5.G-N0-6, right.** `lastWorkerOf` counts only build and review jobs. It now also counts a `merge-agent` whose slot
  was released keeping the branch, by its session owner, a fresh session included; [175] is cited. Test added.
- **5.G-N0-7, right.** The stall's control is now `code-bring-up-abandon`, "Review it as it was before", handed to 5.F;
  `code-review-as-it-is` keeps the spec's meaning, in `choosing` only. Reading 7 says why.
- **5.G-N0-8, right.** The claim that [158] is untouched is dropped. Reading 1 states that User's commits are taken off
  the branch but kept and counted, and uncommitted paths are never dropped without a confirm at a stall; elsewhere the
  reset stops and opens `worktree-repair`. The record gains `commitsTakenOff` and `droppedPaths`.
- **5.G-N0-9, right.** Reworded: giving neither option stores an empty file, and `--notes ""` does too.
- **5.G-N1-1, right.** `ReviewOutcome.ts` and `GateSettlement.ts` queue only on a current green, and the sweep that
  queues later is taken from such tickets. Section 4 "The queue" queues them whatever the green [159]; 5.H gets the
  lines; 3.A's exit reads the same way. Test added.
- **5.G-N1-2, right.** `GateStep` has no `enabled`, and there is no `runMergeGates` or `whenAGateFails` until 6.C.
  Sections 6 and 7 say what stage 5 builds until then (every gate runs, `RED_HANDOFF_RESUMES_BEFORE_PARKING`, no
  halt, merge gates always run), and 6.C gets the lines.
- **5.G-N1-3, right.** Settled by following [129]: the bring-up is a worktree job launched with its session, so
  `recordJobStart` records its `startCommit`, `BuildJobPass.ts` drives it and reads its report, and `merging-main`,
  `MainMergeRounds.ts` and `MainMergeConflictMessage.md` go. Every file is named with an owner.
- **5.G-N1-4, right.** Each caller is named in section 9 with an owner; `merge-accept-of-a-ticket-not-waiting` is
  listed as gone; the docs paths are corrected to `apps/forge/docs/`.
- **5.G-N1-5, right.** `updateBranch`'s `resolvedCommitOf(change.workspace.rootDirectory, …)` is AirlockControls.ts'
  only listed call. The spec's entry goes with it (5.B), and section 2 says `CodeApprovalReadings.ts` never runs git at
  `workspace.rootDirectory`.
- **5.G-N1-6, right.** Section 2 names `BoardState.ts` and `BoardDocumentAssembly.ts` as the read face that hands in the
  approvals and the readings; section 5 says the Board's change refuses the second notes version, with
  `performArtifactWrites` the backstop.
- **5.G-N1-7, right.** Both descriptions are corrected (section 6); the "every launch" clause is dropped.
- **5.G-N1-8, right that the notes disagree.** 5.G keeps the read inside the applier, so the commit signed off is the
  branch's at the change; 2.A section 6.2 allows reads there. This note cannot edit 5.H's: the stage's cut corrects
  5.H's line to 5.B ("resolved before the hold") to read in the applier.
- **5.G-N1-9, right.** Section 6 adds the recovery: a pass that finds an abandonment with no review started and the
  branch not at `resetTo` does the reset again, idempotently. Test added.

The review of the note against the decisions and the specification (findings 5.G-N0-10 to 5.G-N0-13; the numbers
go on from the first review), each checked against section 2 of `docs/monorepo/context-pipeline.md` with [174] to
[183], handoff 3.5 and the handoff's 5.G entry, and the specification's "Approvals" and TK9 to TK13.

| Id | Severity | Claim | How fixed |
| --- | --- | --- | --- |
| 5.G-N0-10 | major | Approve the code has a "You must sign off" list beside its fixed row "The code of the ticket" (spec: "Approvals", PD22; handoff 3.5), and the ticket goes on only when each file is signed off, one button signing all still open [80]. The note signed only the code, entered `after-approve-the-code` and made the ticket a candidate with a board's file at Approve the code still open | Section 4 step 4: the approve signs, in the same change, each file 5.B's passing rule still asks for, by the ticket's own version's lists [176], with no file that nothing on the route delivers [174]; a file may be signed by itself before. Sections 1, 9 (5.B's line), 10 and the tests follow |
| 5.G-N0-11 | major | [182] holds a ticket whose `meta.json` is damaged or whose storage cannot be reached: no run starts, and it waits under a kind of its own. The note named no held ticket: the review's start, the bring-up's launch, the four commands, the claim and the sweep would all act on one | Section 2 gains "A held ticket": every move of the note passes over it, the commands are refused as 5.B refuses a held sign-off, the Airlock takes it as no candidate with its place kept. The sweep and the review's start, which [182] does not name, are reading 14, recorded in `run-readings.md`. 5.B's line and a test added |
| 5.G-N0-12 | minor | [183] gives every agent that works on the code the gates of its next gate step in its first and resuming message, naming the agent that brings the branch up to date and the one that resolves a conflict at the merge. The note's bring-up prompt and its Airlock section did not; the cut and the code already build it | Section 6 "Its launch" names the run `bring-up` of 4.E's function (the review's gates, the build's with Review off, none with the step off); section 7 "What stays" names the run `conflict-at-the-merge` for the agent before an ask again; [183] in the decisions and section 9; a test added |
| 5.G-N0-13 | minor | The handoff's 5.G "Done when" has "No second review. Approving ends the approval; no path of a second review by another person is built [128]"; the note did not say it | Section 4 says it after the hook point's entry |

The review of the note against the code and the rules (findings 5.G-N1-10 to 5.G-N1-16; the numbers go on from the
first such review), each checked against the run's branch at `1f3c26035`, which already holds 5.G's build, the stage's
cut, `.claude/rules/forge.md`, the architecture specs and `~/coding-conventions-new.md`.

| Id | Severity | Claim | How fixed |
| --- | --- | --- | --- |
| 5.G-N1-10 | major | Section 9 and the parentheticals of sections 3 and 6 gave owners the stage's cut overrides: the Airlock's services, `TargetCatchUps.ts`, `StaleGreenRegates.ts`, `AirlockSlots.ts` and `DrivePass.ts` are 5.I's, not 5.G's or 5.H's; `ReviewOutcome.ts`, `GateSettlement.ts`, the log's types, `PipelineFlowGraph.ts` and the frozen route are 5.G's first, not 5.H's, 5.B's, 5.E's or the stage's last package's; the abandon's recovery is built in `BringUps.ts`, not `DrivePass.ts` | Section 9 says the cut's owners win and lists them; the table, the lines 5.G hands and the unowned table follow `cut-stage-5.md` section 3 and `lines/5-G-to-5-I.md`; sections 3 and 6 name the cut's owners |
| 5.G-N1-11 | major | Section 6 removed `merging-main` from `constants/JobStates.ts`. `BoardVocabulary.parity.spec.ts` holds forge's `JOB_STATES` equal to the contract's, which 5.E owns while 5.G runs, so the removal in stage 5 turns that spec red | Section 6: the value stays in the list, entered by nothing and refused in a stored job, until 9.A removes it on both sides, as the cut says |
| 5.G-N1-12 | major | The standing's type could not be built under the strict compiler: `choosing` took a non-null `commitsBehind` and `branchCommit`, while `CodeBranchReading` answers `null` where git cannot tell; `bringing-up` took a `jobId`, while `code-bring-up-asked` is logged before the next pass launches the job | Section 2: both fields of `choosing` and the `jobId` of `bringing-up` may be `null`, as built in `@types/CodeApproval.ts` |
| 5.G-N1-13 | major | `lines/4-D-to-5-G.md` was not applied: the entry into `after-approve-the-code` named no code handed over, so a hook there that reads the code could not run at any approval | Section 4 step 4 hands over the commit signed off with its tree and target, and a move by hand the branch's commit; reading 15, recorded in `run-readings.md` |
| 5.G-N1-14 | minor | `CodeApprovalReadings.ts` was to have its own integration spec. `RealSystemSpecs.spec.ts` and conventions section 13 let only a boundary's own specs touch git; the real answers belong to the git boundary's spec, listed in `BOUNDARY_SPECS` | Section 9: a default spec on recorded git answers, the real answers in `src/lib/git/CodeApprovalGitReadings.integration.spec.ts` |
| 5.G-N1-15 | minor | Section 2 put the types and the moves in `CodeApprovals.ts` and handed the readings to the offers "as `mergeWait` is handed to `ticketOffersOf`". On the run's branch the types are in `@types/CodeApproval.ts` (conventions section 5), the moves in `CodeApprovalMoves.ts`, the offers in `codeApprovalOffersOf` over the standing, and `mergeWait` is gone; section 4 had the queue in `ReviewOutcome.ts` and `GateSettlement.ts`, built at the hook point's exit `MergeQueueMarks.queueWhileGreen` (`run-readings.md`, 5.G) | Sections 2 and 4 name the files and functions as built |
| 5.G-N1-16 | minor | Section 6 sent the bring-up to the builder where a reviewer has no snapshot of the code. `.claude/rules/forge.md` and `JobResumption.lastWorkerOf` skip only that role's reviews since the last other worker, so a reviewer of another role that read the code still gets it | Section 6 states the rule as `lastWorkerOf` holds it |
