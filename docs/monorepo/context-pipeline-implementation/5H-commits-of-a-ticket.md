# 5.H The commits of a ticket: the design note

The design of package 5.H of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 5).
It settles how forge records, for every ticket, the commit at the start and the end of each run that can change the
code, how that record reaches a hook as `meta.json`, and how every recorded commit stays reachable. It writes no code.

Decisions: [10], [24], [34], [51], [53], [75], [116], [127] to [131], [133], [135], [137], [138], [140], [147], [150],
[158] to [163], [166], [175], [180], [182]; the run's own B17 and B19 (`owner-questions.md`). It designs against 2.A's
note (`2A-storage-and-artifacts.md`), which stage 2 builds: the ticket's record `meta.json` (2.A section 5), the write path
(2.A section 6.2) and the one call that serves a run its files (2.A section 6.3); and beside 5.G's note
(`5G-approval-of-the-code.md`). Where this note and `docs/monorepo/context-pipeline.md` section 2, the handoff or 2.A's
note differ, they are right and this note is corrected. `cut-stage-5.md` is the word on who builds what (section 8).
The design is built on the run's branch: 5.H the record, the refs and `meta.json` served, 5.I every run's entries, 9.A
the state's key `commit`. Where the built code took another reading, the section says so and names it in
`run-readings.md`; a file and line named as "today" or "before stage 5" is the code this note was designed against.

## 1. The choices, in short

- **One entry kind, `commit-recorded`,** added to the union of `TicketRecordEntry` with no format raise (2.A section
  5.4): a start or an end, who made the change, which run of it, the commit and the time. The end of an approval of
  the code that signs off is the sign-off of the code (handoff 3.14, 2.A section 5.4); an approval that ends without
  one gets a `person` end of this kind.
- **A run is one job of a row's work, from its first launch up to its hand-over.** A resume of the running job that
  carries returned work (its red hand-off) starts the next round of the same run; a resume after a crash, a usage
  limit, an answer or a stop continues the round it interrupted; a fresh job that replaces a job continues that job's
  run and round. Returned work that resumes a session in a new job is a new run with `returnedBy` set. Each round has
  its own start and end entry.
- **Starts and ends are read where forge already reads them.** The first round's start is today's `startCommit` in the
  job folder (`JobLaunch.ts`, `recordJobStart`); an end is the commit forge already passes to `job-ended` or to the red
  hand-back. A read is added only where forge has none: the branch's commit when a person's run starts or ends without
  a sign-off, and the worktree's head where a settling hold's `job-ended` carries no commit.
- **Entries are queued in the Board's change, never written beside it**, through 2.A's write path: the change queues,
  the tracker pipeline writes the record, then the hold. A round's start is queued by the first hold that appends
  anything for the ticket while the round runs, and at the latest by the hold that ends it, before its end.
- **A ref per recorded commit, named by the tracker and the ticket:** `refs/<program>/kept/<tracker id>/<ticket
  number>/<commit>`, for example `refs/forge/kept/6f0c…e2/3/9c1e…44`. Made right after the hold that wrote the entry,
  in one `git update-ref --stdin`; dropped with the ticket's record [166]. Not under `refs/heads/` or `refs/tags/`, so
  no ordinary push or fetch moves it, and forge pushes nothing.
- **`meta.json` reaches a run as the record's bytes at the call** (2.A section 6.3), with no version, and never counts
  among the versions that decide a hook's runs [135].
- **The `commit` of the ticket's state goes** [140]: the builder's end entry replaces it; `ticket show` prints the
  ticket's last recorded commit; the board document's `commit` and Gaia's "commit" fact go (section 10, reading 2).

## 2. Which runs record their commits

B19: a commit at the start and the end of each step that can change the code. The handoff widens the owner's list of
[131] with the agent that brings the branch up to date [129], a hook whose "May change the code" is on [116], "Builder
fixes the merge", and each round of returned work [53] (handoff 3.14). This note adds forge's own merges of the main
line and a hook done by User (section 10, readings 1 and 10).

| Run | `madeBy` | Start | End | Today's code |
| --- | --- | --- | --- | --- |
| Builder | `step`, `builder` | the job's `startCommit` | the verified head, `job-ended.commit` (`built`) | `JobLaunch.ts`, `GateSettlement.ts` (`settleBuilt`) |
| A round of a running agent after a red gate or Customs check (its red hand-off) | that run's own, next round | the head the red was found on | the next hand-over's head | `GateSettlement.ts`, `BuildJobHold.ts` (`handoff-red`) |
| Returned work that resumes a session in a new job: the reviewer fixing its own findings [147], the builder after the no of a reviewer without the code [175], a gate or hook after the agent's job ended | the resumed row's, a new run at round 1, `returnedBy` set | the job's `startCommit` | that job's end | `ReviewOutcome.ts`, stage 4's hook outcome, `DrivePass.ts` |
| Merge main into the tree in Review, before the reviewer | `step`, `merge-main-into-the-tree-in-review` | the branch's head before the merge | the merge's commit; null on a conflict | `TargetCatchUps.ts` |
| Builder fixes the merge: the merge before the reviewer stopped on a conflict | `step`, `builder-fixes-the-merge` | the branch's head before the merge | the resolution's head | `TargetCatchUps.ts`, `BuildJobHold.ts` |
| Reviewer, re-review | `step`, `reviewer` or `re-review` | the job's `startCommit` | the review's head, `job-ended.commit` or read (section 4.2) | `ReviewOutcome.ts` |
| A hook with "May change the code" | `hook`, its `HookId` | the worktree's head, read in the hold that logs its launch | the hook's head at its outcome | stage 4's hook launch and outcome (4.C, 4.D, 4.E) |
| Bringing the branch up to date [129], each round [161] | `bring-up` | the job's `startCommit` | its head after its merge and its fixes | 5.G's bring-up, in place of `merge-update` |
| The approval of the code, each review N [128], [130] | `person`, `approve-the-code`, review N | the branch's commit as forge's repository has it when the approval starts [158] | the sign-off of the code (its `version`); without one, a `person` end with the branch's commit then | 5.G, 5.B (`merge-accept` today), 5.C (a move by hand past it), `TicketControls.ts` (`ticket-abandon`) |
| A hook done by User [51], [180] after the build, after the review or after Approve the code | `person`, its `HookId` | the commit its hook point holds as handed over, the branch's when the hook halts the ticket | its sign-off of the code; without one, a `person` end with the branch's commit then | 5.C, 5.B |
| The Airlock's merge of the main line | `airlock`, `merge-main-in` | the commit the slot took | the merged tree's commit; null on a conflict | `AirlockMergeIn.ts`, `Airlocks.ts` |
| An agent's change at the merge [130] | `airlock`, `agent-change` | the head before its turn | its head, read (section 4.2) | `AirlockAgents.ts`, `MergedTreeGating.ts` |
| The Airlock's conflict re-reviewer | `airlock`, `conflict-re-review` | the head before its turn | its head, read (section 4.2) | `AirlockAgents.ts` |
| What was merged | `airlock`, `landing` | the tree that lands | the target's new commit, `merge-landed.commit` | `AirlockLandings.ts` |
| A move by hand that names a commit | `by-hand` | none | the named commit | `TicketControls.ts` (`ticket-abandon`, `ticket-deliver-by-hand`) |

Not recorded: the steps of the Ticket phase (a snapshot of the main line, no branch), a hook done by User before the
build (no branch) or after the merge (the code is on the main line [116]; built so far at every halt, `run-readings.md`,
5.H, and `lines/5-H-unowned.md` item 3), gate steps and prepare steps
(they read the tree and never commit), a hook without "May change the code" (a snapshot [17]), a hook after Approve the
code (never offered "May change the code" [163] D7), the edit session [40]. The merge of the main line in Build and
the conflict re-reviewer of today's `merging-main` (`MainMergeRounds.ts`, `settleConflictReReviewer`) go with 5.G, and
`merging-main` and `MainMergeRounds.ts` with them: nothing merges the main line unasked [129], and the bring-up is a job
of its own with no conflict re-review (5.G section 6, D25c). `CrossingStageSettlement.ts`, which the handoff
names, went with 0.E [139].

## 3. The entry

```ts
/** A commit a round of a run started from or ended on [131] (B19); entries are only ever added [133]. */
interface CommitRecordedEntry {
  entry:      'commit-recorded';
  moment:     'start' | 'end';
  madeBy:     CommitMaker;
  /** The full object name of a commit, 40 or 64 hex digits; null only on an end that has no commit (section 4.4). */
  commit:     string | null;
  /** On a start: the row or check whose no returned the work; null on an end and on a start the flow or User made. */
  returnedBy: ReturnedWorkSource | null;
  at:         string;
}

type CommitMaker =
  | { kind: 'step';     rowId: CodeChangingStepRowId; runIdentity: string; round: number; jobId: string }
  | { kind: 'hook';     rowId: string;                runIdentity: string; round: number; jobId: string }   // a HookId
  | { kind: 'bring-up'; rowId: 'approve-the-code';    runIdentity: string; round: number; jobId: string }
  | { kind: 'airlock';  rowId: 'airlock-merge'; part: AirlockMergePart; runIdentity: string; round: number; jobId: string }
  | { kind: 'person';   rowId: string; review: number | null; userId: 'USER' }   // `approve-the-code` with its review, or a HookId
  | { kind: 'by-hand';  move: 'abandoned' | 'delivered-by-hand'; userId: 'USER' };    // an end only

type CodeChangingStepRowId =
  | 'builder' | 'merge-main-into-the-tree-in-build' | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review' | 'reviewer' | 're-review';

type AirlockMergePart = 'merge-main-in' | 'agent-change' | 'conflict-re-review' | 'landing';

type ReturnedWorkSource =
  | { kind: 'row'; rowId: string }    // a gate step's StepKey, a merge row's FixedRowKey, a hook's HookId, the reviewer
  | { kind: 'customs' };
```

- `rowId` is 1.A's stable id: a `StepKey`, a `FixedRowKey` or a `HookId` (1.A choice 3), so an entry names its step as
  a sign-off and a version do (2.A section 5).
- `runIdentity` names the run of a row, [34]'s identity at the level the record counts rounds in: the id of the job
  that started the run. A hand-over's `runIdentity` is `<job id>/<child instance>` (`TicketDocuments.ts`, 2.E), new at
  every resume, so it names one session and cannot hold a run across its rounds; a reader joins a commit to the files a
  round delivered by `jobId`, which the hand-over's log record carries too. A job that replaces another (a resume that
  failed, a fresh agent) carries the replaced job's identity. Forge's own merge in a job carries that job's id; an
  Airlock agent's part carries its merge job's id, a later agent of the same part in that slot the next round; `rowId`
  and `part` tell them apart.
- `round` counts from 1 within one run identity: 1 at the first launch, plus one for each red hand-off of the running
  job. How often a row got returned work is the count of its starts with `returnedBy` set, across its runs; so the
  record keeps "the round of returned work" (handoff 3.14) without a second counter.
- `review` is N of `code-approval-notes-N.md`, the review's number (3.5): the person's start for review N is the
  start of the run whose end is the N-th sign-off of the code whose `approvalRowId` is `approve-the-code`. A sign-off
  of the code at a hook done by User [180] is not counted. `review` is null for a hook done by User.
- `userId` stays `USER` until people have an identity [49], [68].

The writer's key order (2.A section 5.2, `TicketRecordFormat.ts`): `entry`, `moment`, `madeBy`, `commit`,
`returnedBy`, `at`; in `madeBy`, `kind` first, then the fields in the order above; in `returnedBy`, `kind`, `rowId`.
The ingestion refuses, with the field's path, in `TicketRecordProblem`'s codes: a `round` or a `review` below 1 as
`not-a-whole-number-of-at-least` with `lowest: 1`; a `moment`, a `kind` or a `part` outside its words as
`not-a-word-of`, and a `by-hand` start as `not-a-word-of` on its `moment` with the vocabulary `['end']`; a `commit`
that is not 40 or 64 lower-case hex digits as the new code `not-a-commit`, worded in `TicketRecordProblemWording.ts`
("is not the full name of a commit, 40 or 64 lower-case hexadecimal digits"). Each is frozen in
`FrozenTicketRecordProblems.json` beside 2.B's cases. The entry raises no format (2.A section 5.4); the record is of
format 2 on the run's branch, raised later for the `approval-moved-past` entry (`.claude/rules/forge.md`).

## 4. When entries are written, and in what order

### 4.1 Through the write path

Every entry is queued in a Board change and written by 2.A's write path: content, then the record, then the hold
(2.A section 6.2). The domain's new file `TicketCommits.ts` holds the moves; `Board.ts` delegates to it as it delegates
to `TicketArtifactMoves.ts`:

```ts
/** A start names the source of returned work, an end never does; a move by hand records only the commit it ended on. */
type CommitRecordRequest = { ticketId: string; commit: string | null } & (
  | { moment: 'start'; madeBy: Exclude<CommitMaker, { kind: 'by-hand' }>; returnedBy: ReturnedWorkSource | null }
  | { moment: 'end'; madeBy: CommitMaker; returnedBy: null }
);

/** Queues one start or end of a round; throws `BoardRefusal` for a held ticket, as `TicketArtifactMoves.ts` does. */
recordCommit(request: CommitRecordRequest, at: string): void;
```

A commit handed in that is no full object name is written as null (`run-readings.md`, 5.H, "A commit that is no full
object name"). Built, the flow queues the entries of every run in one place, `RunCommitEntries.ts` (5.I's reading
"Where the runs' commit entries are queued"): before the drive pass's own moves the first round's start of each
running build, review and bring-up, and after them and after each hold of the Airlock the start of an Airlock agent or
a code-changing hook it launched, a red hand-off's end and next start, and the end of each such job it ended. The
Airlock's merge-in and landing queue theirs where they run; the person's start at Approve the code is queued by
`CodeApprovalMoves.startReview`, a hook done by User's by `Board.startPersonRunsAtSignOffHooks`, and an unsigned
person's end by `TicketCommits.endOpenPersonRuns`.

The same start or end is never written twice. For a run's maker, an entry with the same `moment`, `kind`, `rowId`,
`part`, `runIdentity` and `round` (not `jobId`, which a replacing job changes) already in the record, as the Board
opened it, or queued earlier in the change, makes the call a no-op. For a `person` maker, a start is a no-op while the
row's last `person` entry is a start, and an end while it is an end. So a hold that runs again after a crash adds
nothing.

### 4.2 Where each moment is read

- **The first round's start** is the `startCommit` that `JobLaunch.recordJobStart` writes to the job folder's `start`
  file at the session's first launch, as today. The child launch runs after the pass's write (`DrivePass.ts`),
  outside a hold, so the start is queued by the first hold after it that appends anything for the ticket while the
  round runs: the pass that observes the running job, the hold of a hand-over relayed mid-run [65] (2.E), or at the
  latest the hold that ends it. Each of these queues the missing start before its own entries. The Board's change
  never reads a file (2.A section 6.2): built, `RunCommitEntries.ts`, the service's code inside the hold, reads the
  `start` file of every running build, review and bring-up at each hold of the drive pass and hands the commit in, a
  start the record holds already being a no-op. A start file that cannot be read is today's `StoredFileUnreadable`
  path and queues nothing. A run that keeps no `start` file, a hook with "May change the code" or an Airlock agent,
  starts at the worktree's head, read in the hold that logs its launch.
- **A later round's start** is the head the returned work was found on: the red hand-off of the running job (the red
  gate or Customs check in `GateSettlement.ts` and `BuildJobHold.ts`) queues the round's end and the next round's start
  together, both from one read of the head. Nothing moves the branch between that hold and the resume: the agent is
  stopped and forge commits nothing there.
- **A conflict of the merge before the reviewer** is no round of the builder or the reviewer. Built, no red hand-off of
  kind `merge-conflict` exists after 5.G: `TargetCatchUps.ts` records the merge as a run of its own in the review's
  job, from the branch's head before it to a null end, and the review job ends; the build job that follows is a new run
  of `builder-fixes-the-merge`, returned by `merge-main-into-the-tree-in-review`, whose end is the resolution's head
  (the next bullet). Nothing merges the main line in Build [129], so `merge-main-into-the-tree-in-build` stays a word
  of the entry that nothing writes. In a `bring-up` job (5.G section 6) the conflict is part of the bring-up's round and
  adds no entry.
- **Returned work in a new job.** A no that ends the agent's job and resumes a session in a new job (the reviewer's
  `does-not-hold` [147], the builder's resumption under [175], a gate or hook after the job ended) starts a new run.
  Its start is queued as a first round's start, with `returnedBy` the no that returned the work. Built, it is read
  from the log, not from the predecessor job (5.I's readings "Which row a builder's new run is, and who returned the
  work" and "Who returned the work to a run's first round"): a build after a review that ended on its catch-up conflict
  is `builder-fixes-the-merge`, returned by `merge-main-into-the-tree-in-review`; after its catch-up gate's red,
  `builder` returned by `build-gates`; after any other no of the review, by `reviewer`; any other new run by the hook
  whose `hook-point-left` `returned` came after the ticket's last ended run, else by nobody.
- **A replaced job.** A job that ends `replaced` (`JobResumption.ts`, a resume that failed; `BuildJobHold.ts`'s `job
  fresh` stop and `JobControls.ts`, a fresh agent) writes no end, and the fresh job that replaces it continues its run
  identity and round: the start already queued, at the first launch or by the red hand-off before it, stays the
  round's start, and the fresh job's own `start` file queues nothing (section 10, reading 9).
- **An end** is the commit the settling hold has where `job-ended.commit` names a commit (`built`, `round-granted`,
  `landed`, `integrated`, and `reviewed` and `does-not-hold` from `ReviewOutcome.ts`'s verdicts on a report), the
  merge's commit for forge's own merge, and `merge-landed.commit` for the landing. Where it does not, the service reads
  the worktree's head before the hold (`rev-parse --verify HEAD^{commit}`) and hands it in, and a head it cannot read is
  written as `commit: null`. The sites, all 5.I's in the cut: `ReviewOutcome.ts`'s `actOnWaiverAnswer`, which ends the
  job with no commit; `AirlockAgents.ts`'s `resolved` and `reviewed` ends, whose `job-ended` still logs
  `MergeRun.headOf(...) ?? ''`; the merged tree's gating, which named a tree before stage 5. An empty string or a tree
  name is never written as a commit: `recordCommit` writes anything but a full object name as null.
- **The person's start** is the commit `code-review-started` names, the branch's ref as forge's repository has it
  (`rev-parse --verify refs/heads/<ticket branch>^{commit}`), read in the change that logs it (5.G sections 3 and 4);
  `CodeApprovalMoves.startReview` queues the start with that commit and reads the branch no second time. Asked again
  after the merge [130], [160], the start is the commit put before User, as 5.G names it. A hook done by User after
  the build, after the review or after Approve the code starts at the commit its hook point holds as handed over;
  before the build and after the merge it records nothing (section 2). Built so far:
  `Board.startPersonRunsAtSignOffHooks` starts one at every halt (`lines/5-H-unowned.md` item 3).
- **The person's end** is the sign-off of the code that 5.G queues, with the commit the accept took (5.B's command); no
  `commit-recorded` end is added beside it. Where the approval or the User-done hook ends without a sign-off of the
  code (a move by hand past it [12], returned work that takes the ticket out of it, `ticket abandon`), the hold that
  moves the ticket on queues a `person` end with the branch's commit, read as the start is.

### 4.3 The order

- Entries are appended in the order the moments happen. One thing happens to a ticket at a time [10], so the runs of
  one ticket never overlap, and the record reads start, end, start, end, where a person's run is closed by its end or
  by the next sign-off of the code at its row. A later run of a row, and a later round of a run, is appended after the
  earlier one; nothing is rewritten [133].
- What a round hands over (its `artifact-version` and `artifact-withdrawn` entries) sits between its start and its
  end: a hand-over relayed mid-run is written by its own hold, after the start it queued. Within a hold that does
  several, the round's hand-over comes first, then its end, then the next round's start.
- A round's start queued late, by the hold that ends it, still precedes its end.
- The Airlock's parts follow each other in one take of the slot: `merge-main-in`, then an `agent-change` and a
  `conflict-re-review` where the merge needed them, then `landing`. Asked again [160], the hold that asks queues the
  ends of the slot's parts and the slot is given up (5.G section 7); after the new sign-off the next take of the slot
  is a new merge job, so a new run identity, with its own `merge-main-in` and `landing`. An agent at the merge is a
  part of its merge job's run.

### 4.4 Ends without a commit

An end is written for every round that started, whatever the outcome, by the hold that logs its end (`job-ended`, the
red hand-back, the hook's outcome); a round continued by a replacing job ends with that job. Its `commit` is the head
forge read at that hold; it is null where there is no commit to read: a merge stopped on a conflict, a worktree that is
gone, a job that is lost. A person's run ends with its sign-off of the code or its `person` end. A reader takes a run
start with no end before the next start, and a person start with neither, as a round cut off by a crash that no hold
settled (section 10, reading 5).

### 4.5 A held ticket

A ticket whose `meta.json` reads `damaged` or whose storage is not installed or unreachable is held [182] (2.A section
6.2): no run of it starts, and `recordCommit` throws `BoardRefusal` like any write to it. A round already running still
settles: the hold that ends it leaves that ticket's entries out and goes on (`recordCommitWhereUsable`), since a hold
refused over a fact for later analysis [131] would stop the drive pass for every ticket, where [182] holds only the one.
Its commit stays in the log's `job-ended` and on its branch, and an agent may not move the branch's history
(`WorkerProfiles.ts`: no `rebase`, `reset`, `commit --amend`, `update-ref`).

### 4.6 An example

A ticket on main, built, returned once by the build gates, merged with main in Review, reviewed with a fix over the
re-review threshold, brought up to date, approved with User's own commit, fixed by an agent at the merge over Approve
the code's threshold, approved again and merged, `main` not having moved. Commits `A` to `J`; run identities, the job
that started each run, shortened:

| # | Entry | Commit |
| --- | --- | --- |
| 1 | start, `step` `builder`, `run-1` round 1 | `A`, main's tip the worktree was cut from |
| 2 | end, `step` `builder`, `run-1` round 1 | `B`, gated red |
| 3 | start, `step` `builder`, `run-1` round 2, returned by `build-gates` | `B` |
| 4 | end, `step` `builder`, `run-1` round 2 | `C` |
| 5, 6 | start and end, `step` `merge-main-into-the-tree-in-review`, `run-2` | `C`, `D` |
| 7, 8 | start and end, `step` `reviewer`, `run-2` | `D`, `E` |
| 9, 10 | start and end, `step` `re-review`, `run-3` | `E`, `F` |
| 11, 12 | start and end, `bring-up`, `run-4` round 1 | `F`, `G` |
| 13 | start, `person` `approve-the-code`, review 1 | `G` |
| 14 | `sign-off`, the code, `approve-the-code` | `H`, User's commit |
| 15, 16 | start and end, `airlock` `merge-main-in`, `run-5` | `H`, null (a conflict) |
| 17, 18 | start and end, `airlock` `agent-change`, `run-5` round 1 | `H`, `I` (the end queued by the hold that asks again) |
| 19 | start, `person` `approve-the-code`, review 2 | `I` |
| 20 | `sign-off`, the code, `approve-the-code` | `I` |
| 21, 22 | start and end, `airlock` `merge-main-in`, `run-6`, the next take of the slot | `I`, `I` (the branch already holds main's tip) |
| 23, 24 | start and end, `airlock` `landing`, `run-6` | `I`, `J`, main's new commit |

## 5. Keeping the commits reachable

[166]: as long as the ticket's record, under a local namespace that is never pushed, dropped with it.

### 5.1 The refs

- **One ref per recorded commit**, `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`: `<program>` is
  `PRODUCT_NAMES.PROGRAM` (`forge` for this build, `agent-progress` released); `<tracker id>` is the tracker
  progress's `trackerId`, a UUID made once at `init` (`cli/adoption/init/InitCommand.ts:135`) and the key that tells
  the trackers of one repository apart in `RepositoryLandings.ts`; `<ticket number>` is 2.A's `TicketNumber`. Neither
  changes for a tracker and a ticket, so a later branch namespace leaves the refs where they are, and two trackers that
  share a repository never share a ref (section 10, reading 12).
- **Every commit the record names is kept:** each `commit-recorded` entry's commit and each code sign-off's version.
- **Named by its commit,** a ref is its own check: a ref whose target differs from its name was moved, and recording
  the same commit twice (an end and the next start) makes one ref.
- **Refs, not one keeper commit:** a commit object that names every recorded commit as a parent would keep them under
  one ref, but forge would write objects into the person's repository and rewrite that ref at every entry. A ticket
  records some tens of commits; `git pack-refs`, which `git gc` runs, packs them.
- **Shared by every worktree:** `refs/<program>/` is no per-worktree ref (`refs/worktree/`, `refs/bisect/`), so the main
  checkout and each worktree see the same refs.
- **Never pushed:** not under `refs/heads/` or `refs/tags/`, so `git push`, `git push --all`, `--tags`, `git fetch` and a
  clone leave them out, and forge pushes nothing. `git push --mirror` or a configured push refspec of `refs/*` would
  send them; that is the person's own command (section 10, reading 6). `git log --all` and graph tools show them, as
  B20's option said.

### 5.2 Made and dropped

- **Made right after the write.** After a write's `commitHold`, for each commit entry and code sign-off the write
  appended, the tracker pipeline asks `TicketCommitRefs.keepRecordedCommits`, which runs one `git update-ref --stdin`
  at the repository's root (`projectLocationOf(...).repositoryRoot`; git runs at a toplevel only,
  `architecture/GitRunsAtAToplevel.spec.ts`) with an `update <ref> <commit>` line per commit, one transaction,
  idempotent because the name is the commit. When the transaction fails, each ref is tried alone, so a commit git lost
  keeps no other from its ref (`run-readings.md`, 5.H, "A keep that fails"). Entry first, ref second: the commit is
  still on its branch or in its worktree when its entry is written, and git keeps an unreachable object for at least
  `gc.pruneExpire` (two weeks by default), so the seconds between the two lose nothing. Anything that rewrites or
  removes a branch runs after the hold that recorded its commits and after the keep was tried: the landing's cleanup,
  the abandon's cleanup, 5.G's reset of an abandoned bring-up, and a slot that aborts (`AirlockSlots.freeSlot`,
  `MergeRun.restoreBranchTip`), whose reset ran before its hold until now: its agent's end is queued and kept first,
  so an agent's change at the merge stays recorded and reachable [130], [131].
- **A commit that cannot be kept** (git fails, or the commit is gone) leaves the hold standing and the flow going on,
  the cleanup above included. `TicketCommitRefs` returns it, never throws or logs (`TrackerWritten.commitRefProblems`),
  and the store logs it `recorded-commit-not-kept` with the ticket, `commit` and `gitMessage`, in a hold of its own
  after the write; a drop git refuses is logged the same with `commit` null. Hephaestus repairs it
  (`KeptCommitSweep.ts`): at its first pass, and at the pass after a new such record, it reads the record of every
  ticket, delivered and abandoned tickets included, and keeps every commit a record names in one `update-ref --stdin`,
  a ref already at its commit left as it is. It lists no refs first, and asks git nothing where no record names a
  commit (5.I's reading "How the sweep finds what is not kept"). A commit whose branch was removed meanwhile is
  unreachable but still in the repository until `gc.pruneExpire` passes, so the next pass keeps it (section 10,
  reading 7).
- **Dropped with the record**, just before the record itself is removed, and only for a record that names a commit or
  cannot be read, through the hold's `dropKeptCommitsOf` in `TicketArtifacts.performArtifactWrites`: for `clear`, each
  ticket of `queue.removedTickets`, whose record 2.A removes after `commitHold`; for a filing that starts a record,
  each `startsRecord` ticket whose leftover record 2.A removes before the hold. A drop is one `for-each-ref` of
  `refs/<program>/kept/<tracker id>/<ticket number>/` and one `update-ref --stdin` with a `delete` line each. Drop
  first, remove second: `clear` lists only tickets with a state, so a ref left behind once its record and state are
  gone would never be dropped. A drop git refuses at `clear` keeps the record, a leftover that the next filing of its
  number drops and removes; a crash between the drop and the removal leaves a record with no refs, removed by the next
  `clear` or filing. A drop refused at a refiling cannot keep the leftover, which the filing replaces; its refs share
  the number's prefix and go with the next drop of a record of that number that names a commit. A record read whole
  that names none is removed without asking git, so where the new ticket records no commit before its `clear`, the
  refs of a drop git refused twice stay until the person drops them (`run-readings.md`, 5.H, "A drop git refuses at a
  refiling"). Short of that, no ref outlives the record of its number [166]. Abandoned
  and delivered tickets keep their record, so they keep their refs; pruning old tickets is a later round [166].

### 5.3 The library

`apps/forge/src/lib/git/KeptCommitRefs.ts`, portable like the rest of `lib/git/`, knows refs and commits only:

```ts
function keepCommits(repositoryDirectory: string, keptRefs: readonly KeptRef[]): KeepOutcome;   // { refName, commit }
function keptRefsUnder(repositoryDirectory: string, refPrefix: string): KeptRefsReading;
function dropKeptRefs(repositoryDirectory: string, refPrefix: string): DropOutcome;
```

Forge's side, `apps/forge/src/services/artifact-storage/TicketCommitRefs.ts`, composes the prefix from the program,
the tracker id and the ticket number, picks the commits from the queued entries, and returns each keep or drop git
refused as a `CommitRefProblem`; it logs nothing (section 5.2). It sits in the
artifact-storage layer, which `architecture/ImportDirection.spec.ts` places below every service (`BELOW_EVERY_SERVICE`),
so `TrackerPipeline.ts` (tracker-service) and Hephaestus's sweep reach it, and it reaches `lib/git/`; no new layer is
needed. Its integration spec, `src/lib/git/KeptCommitRefs.integration.spec.ts` beside `RefSnapshot.integration.spec.ts`,
shows a kept commit resolving after its branch is deleted with `-D` and `git gc --prune=now`, the refs listed by
`for-each-ref`, absent from `git push --dry-run --all` to a scratch bare remote, and gone after the drop. It is listed
in `BOUNDARY_SPECS` (`src/testing/BoundarySpecs.ts`) under `src/lib/git/GitProcess.ts`, which
`architecture/RealSystemSpecs.spec.ts` checks, and its answers are recorded with `bun run record
src/lib/git/GitProcess.ts` on a real machine, the recording committed under `src/testing/recordings/darwin/`.

**The recorded git of the default specs.** `RecordedBoundariesGuard.ts` fails a default spec whose git call has no
recorded answer, and the new calls run in every drive spec that settles a build, a review or a merge: `update-ref
--stdin` after each recording hold and for the sweep, `rev-parse --verify HEAD^{commit}` where an end is read,
`rev-parse` of the branch when a person's run ends without a sign-off, `for-each-ref` for the drop. Their call shapes
are in `src/testing/RecordedGit.ts` (`KEPT_REFS_MADE` and its siblings; `run-readings.md`, 5.H, "The call shapes of the
kept refs"), recorded as above; the flow stages that answer them, `src/testing/RecordedGitFlow.ts` and
`RecordedGitScenarioCalls.ts`, are 5.G's, then 5.B's, 5.C's and 5.I's (the cut, section 3). The tables of where a
tracker's git runs compare without the keeps (`GitCallLog.callsBesideTheKeptRefs`, 5.I).

### 5.4 Customs

The ref-moves check (`apps/forge/src/services/lifecycle/CustomsRefMovesCheck.ts`) refuses a job whose turn saw a ref
move that it did not allow. Forge makes kept refs while other jobs run, for its own ticket and, in a shared repository,
for a sibling tracker's; a tracker with bare branch names watches every ref, so each would read `foreign-ref-moved`. The
check exempts every ref under `refs/<program>/kept/`, created or deleted, for every job and session that takes a
launch snapshot. What it gives up is small: no gate, landing or launch reads those refs, a worker may not run
`update-ref` (`WorkerProfiles.ts`), and a moved ref names its own commit (section 10, reading 8).

## 6. `meta.json` served to a run

- **The request.** `FilesForRunRequest` (`@types/TicketArtifact.ts`) holds `namedFiles`, plain names where `*`
  matches any run of characters. It gains `keptByForge?: readonly TicketRecordFileName[]` (`'meta.json'`), the run's
  `kept-by-forge` entries (1.A section 3.4), optional so that absent asks for no kept file (`run-readings.md`, 5.H,
  "`keptByForge` optional"). Its callers fill it from the run's Context or Reads through
  `HookReadsUtil.keptRecordNamesOf`: `RunContextFiles.ts` for an agent hook and `ScriptHookReads.ts` for a script hook.
  `namedFiles` is matched against the stored files alone, as today; `meta.json` is answered only through
  `keptByForge`.
- **The answer.** `readFilesForRun` (2.A section 6.3) answers `meta.json` in `keptByForge` with the record's bytes as
  the storage holds them at the call, the seal included: every entry written before the call, `version: null`,
  `keptByForge: true`. A hook given it at its launch sees what the steps before it recorded, and not its own start,
  which the hold after its launch writes. That is "as it stands at that moment" [131], [135]. A record that reads
  other than `read` holds the ticket, and the run does not start (`heldBy`).
- **Only by name.** A `delivered-file` entry never matches `meta.json`, with `*` or without, since `namedFiles` never
  sees it: forge's files are offered only under "Kept by forge" and never by default [137]; 5.A refuses `meta.json`
  and the notes in a Delivers entry [156].
- **No earlier state** [133]: the record has no version, and `readArtifact` with a version answers `not-delivered` for
  it. 2.A section 10 keeps no earlier state of it.
- **Not a version that decides a hook's runs** [135]: `Playbook.ts` leaves `meta.json` out of the versions a hook reads,
  so a hook that reads only `meta.json` runs once per pass through its hook point, as a hook that reads nothing does.
  The notes of a review are ordinary stored files with versions and still count [137].
- **A script hook** gets the same bytes in its read copy, `<data>/tickets/read-copies/<number>/<run identity>/meta.json`
  (4.B, 2.A section 6.3).

## 7. The `commit` of the ticket's state

Before stage 5, the move to `in-review` wrote `branch` and `commit` into the ticket's state (`settleBuilt`,
`TicketMoves.ts`), and `ticket abandon` and `ticket deliver-by-hand` took a `commit` option (`TicketControls.ts`). 2.D
built the state as `TICKET_STATE_FORMAT` (`adapters/ticket-states/constants/TicketStateFormat.ts`, `VERSION: 1`,
`'commit'` among its `OPTIONAL_KEYS`), read and written by `TicketStateFile.ts`, with the domain field
`TicketFrontmatter.commit` (`@types/Ticket.ts`). Its readers were display only: `ticket show`
(`cli/tickets/TicketReadingSubcommands.ts`); the board document's `commit` (`BoardPageMappingUtil.ts`) in the contract
(`packages/forge-contracts/@types/BoardPageDocuments.ts`); Gaia's mappers and type (`BoardMapUtil.ts`,
`BoardDocumentMapUtil.ts`, `BoardTicket.ts`) and its detail fact (`RowDetailModel.ts`). Gaia's deliver-by-hand dialog
sends a free-text commit (`TicketMoves.tsx`, through `BoardCommandMapUtil.ts` and forge's `BoardCommandMappingUtil.ts`).

- `'commit'` leaves `TICKET_STATE_FORMAT.OPTIONAL_KEYS` and `TicketFrontmatter`; the format stays 1, since nothing is
  released between stages [46] and this format is new in the run. Built by 9.A (`lines/5-H-unowned.md` item 1; the
  cut's reading "The state's key `commit` until 9.A"): `'commit'` is the format's one `RETIRED_KEYS` entry, which a
  read passes over and the next write leaves out (`.claude/rules/forge.md`).
- `settleBuilt` passes no commit to the move; the builder's end entry holds it.
- `ticket abandon --commit` and `ticket deliver-by-hand --commit` record a `by-hand` end entry and keep its ref, and a
  commit that does not resolve is refused (section 10, reading 3). Gaia's dialog shows that refusal as it shows any
  refused command.
- `ticket show` prints the ticket's last recorded commit, read from its record through forge's side: the last
  `commit-recorded` entry with a commit, or the last code sign-off where that is later.
- The board document's `commit`, the contract's field, Gaia's mappers' and type's `commit` and Gaia's "commit" fact go
  (section 10, reading 2). Per `packages/forge-contracts/README.md` ("Versions") a removed field is a package major
  bump; 9.C's raise of the run's versions absorbs it.

## 8. Who builds what

`cut-stage-5.md` (5.H's and 5.I's entries, sections 1 and 3) is the word on who builds what, and it cuts this note in
two. 5.H builds the half that needs no site of a run: this note's record, library, refs and `meta.json` served, in
`apps/forge/src/domain/tracker-model/TicketCommits.ts` with its spec, beside `TicketDocuments.ts`;
`apps/forge/src/lib/git/KeptCommitRefs.ts` with its integration spec;
`apps/forge/src/services/artifact-storage/TicketCommitRefs.ts`; and its rows of the cut's section 3. 5.I builds every
site of a run, in the files 5.G and 5.B hold before it (`JobLaunch.ts`, `GateSettlement.ts`, `ReviewOutcome.ts`,
`BuildJobHold.ts`, `JobResumption.ts`, `DrivePass.ts`, the Airlock's services, `TargetCatchUps.ts`).

| Part | Package |
| --- | --- |
| The entry's type, ingestion, writer keys and frozen problems with `not-a-commit`; `TicketCommits.recordCommit` with its dedupe; the refs made and dropped, the library and the service; the Customs exemption; `meta.json` in `readFilesForRun` and `keptByForge`; the integration spec listed and the git recording taken first | 5.H |
| `Board.recordCommit`; the entries of every run of section 2 (`RunCommitEntries.ts`), returned work in a new job, a replaced job, the starts read before the transaction and the ends read where `job-ended` has none; the person's start and end at Approve the code and at a hook done by User; the `by-hand` entries and their refusal; the log record `recorded-commit-not-kept` and the sweep at Hephaestus's start (`KeptCommitSweep.ts`); the callers that fill `keptByForge`; `ticket show`'s last recorded commit; the frozen route's amendments; the end to end case; the rule file's sentences | 5.I, on `lines/5-H-to-5-I.md` |
| A hook's Context and Reads naming `meta.json`, refused in a step's Context and an approval's lists | 5.A |
| `meta.json`, "Kept by forge", in a hook's menu | 5.E |
| `meta.json` "Kept by forge" in a ticket's artifacts; the board document and the contract without `commit` | 5.L, on `lines/5-H-to-5-L.md` |
| The hook menu's last entry drawn | 5.F |
| Gaia's "commit" fact gone; the deliver-by-hand dialog's refusal of a commit that does not resolve | 5.M |
| The state's key `commit` retired | 9.A, on `lines/5-H-unowned.md` |

**Lines 5.H hands**, by what each needs. The person's runs: `Board.recordCommit`, delegating to `TicketCommits`; in
`AirlockControls.ts` (`merge-accept`) the commit taken read in the applier, inside the change (5.G section 4 step 2),
and its ref kept with the sign-off; in `TicketControls.ts` the `by-hand` entry for `ticket-abandon` and
`ticket-deliver-by-hand` with the refusal of a commit that does not resolve, and its wording, and the `person` end where
`ticket-abandon` ends an approval; in `TicketByHandControls.ts` and its halt, the `person` start where a hook done by
User halts the ticket and the `person` end where a move by hand leaves an approval or such a hook without a sign-off of
the code. The log: `recorded-commit-not-kept` in `LogRecord.ts` and `LogRecordSchema.ts` (built with `commit`, null for
a failed drop, and `gitMessage`). The hooks: the versions a hook reads without `meta.json` [135]. The runs: each site of
the table in section 2, with the moment, the maker and where its commit is read; the conflict of the merge before the
reviewer as `builder-fixes-the-merge`, and a conflict in a bring-up as part of its round; the ends read where
`job-ended` has no commit (`AirlockAgents.ts`, the merged tree's gating); the ends of the slot's parts in the hold that
asks again, and the next take of the slot as a new run (5.G section 7); the order of section 5.2 (the bring-up's end
and its ref before any reset, and a slot's agent's end and its ref before `freeSlot`'s reset). The reference: in the
command files and `docs/cli.md`, `ticket show`'s line. Gaia and the contract: the `kept-by-forge` entry `meta.json` in a
hook's menu, drawn last; the board document's `commit` removed with the contract's field; the detail fact and Gaia's
`commit` field removed (`BoardMapUtil.ts`, `BoardDocumentMapUtil.ts`, `BoardTicket.ts`), and the refusal shown in
`TicketMoves.tsx`'s dialog. The record: the refusal's exception for `meta.json` in a hook's Context or Reads.

**Files this note proposed owners for**, with the owner the cut gave each (section 3, 5.H's and 5.I's entries):

| File | Why it changes | Owner in the cut |
| --- | --- | --- |
| `apps/forge/src/domain/tracker-model/@types/TicketRecord.ts`, `apps/forge/src/adapters/ticket-record/` (`TicketRecordIngestion.ts`, `TicketRecordWriter.ts`, `constants/TicketRecordFormat.ts`, `TicketRecordProblemWording.ts`, `FrozenTicketRecordProblems.json`) | The entry `commit-recorded`; the code `not-a-commit` | 5.H; then 5.I |
| `apps/forge/src/domain/tracker-model/@types/TicketArtifact.ts`, `apps/forge/src/services/artifact-storage/TicketArtifacts.ts` | `keptByForge` in `FilesForRunRequest`; `meta.json` in `readFilesForRun`; the drop before a record is removed | 5.H; then 5.I |
| `RunContextFiles.ts`, `ScriptHookReads.ts` | The callers that fill `keptByForge` | 5.I |
| `apps/forge/src/services/tracker/TrackerPipeline.ts` | Refs kept after the hold; the hold's drop | 5.H; then 5.I |
| `apps/forge/src/services/lifecycle/CustomsRefMovesCheck.ts` | The kept namespace exempt | 5.H; then 5.I |
| `apps/forge/src/services/hephaestus/BuildJobHold.ts`, `JobResumption.ts` | A red round's end and next start; a replaced job's run carried on | 5.G; then 5.I |
| `apps/forge/src/services/hephaestus/DrivePass.ts`, `AirlockMergeIn.ts` and the Airlock's other services | The first round's start queued by the pass; the Airlock's entries | 5.I (`DrivePass.ts` 5.B first) |
| `apps/forge/src/adapters/ticket-states/constants/TicketStateFormat.ts`, `TicketStateFile.ts`, `apps/forge/src/domain/tracker-model/@types/Ticket.ts` | `commit` retired, format 1 kept | 9.A (`TicketMoves.ts` 5.D, 5.B, 5.C, then 5.I) |
| `apps/forge/cli/tickets/TicketReadingSubcommands.ts` | `ticket show` prints the last recorded commit | 5.I |
| `apps/forge/src/testing/BoundarySpecs.ts`, `src/testing/RecordedGit.ts` | The new spec listed; the kept refs' call shapes | 5.H; then 5.I (`RecordedGit.ts` with the git recording) |
| `src/testing/recordings/darwin/src__lib__git__GitProcess.ts.json` | The new git calls recorded | 5.H; then 5.B, 5.C, 5.I |
| `RecordedGitFlow.ts`, `RecordedGitScenarioCalls.ts` | The new git calls answered in the flow | 5.G; then 5.B, 5.C, 5.I |
| Stage 4's hook outcome and launch files | The hook's start and end entries, returned work's `returnedBy` | 5.D; then 5.B, 5.C, 5.I, as lines only: the launch itself does not change (handoff, 5.H) |

**The frozen table** (`FrozenOneTicketRoute.json`, 0.C section 7): 5.I, which takes the tables again last in the
stage, writes 5.H's amendments, named `5.H` with [131] and [166]: an added `update-ref --stdin` after each hold that
records a commit (the builder's start and end, the review's, the landing's), in the variants where such a hold runs.
No `rev-parse` of the ticket's branch is added when the approval starts, since the person's start takes the commit
`code-review-started` names (section 4.2), and no `for-each-ref` at the drive's first point, since the sweep lists no
refs and asks git nothing where no record names a commit (5.I's reading "The frozen route's sweep").

**Tests.** The example of section 4.6 driven on the build job drive, its entries compared in order; a red round's two
entries from one read; a hand-over relayed mid-run before the first pass, its start queued first and its versions
between start and end; a reviewer's `does-not-hold` and a [175] builder resumption, each a new run with `returnedBy`;
a resume that fails and a fresh agent, the fresh job adding no start and the round ending once; a hook after the build
with "May change the code" that commits, its start and end in the record and the commit kept; a merge of the main
line that conflicts in `TargetCatchUps.ts` (5.G's line), its null end, then `builder-fixes-the-merge`'s start and end
and no builder round; an end where `job-ended` has no commit (`actOnWaiverAnswer`) read from the worktree, and none
written as `''`; an approval ended by `ticket abandon`, with its `person` end; a hook done by User that signs off the
code, review 1 still numbered 1 at the approval; a crash between a start and its hold, and between an end's hold and
its ref, each repaired by the next pass; a keep that fails at the landing, the branch deleted, the commit kept by the
next pass; a held ticket's round settled with its entries left out; `readFilesForRun` with `meta.json` at a hook's launch,
every earlier entry and not its own start; a hook reading only `meta.json` run once per pass while the record grows;
a `namedFiles` entry `*` that leaves `meta.json` out; refs kept, resolving after the branch is gone, not pushed,
dropped by `clear`; a leftover ref dropped at the number's next filing; a branch namespace taken after delivered
tickets, their refs still dropped by `clear`; two trackers of one repository with the same ticket number keeping
separate refs; a job of another ticket not refused by Customs when a kept ref appears in its turn; `ticket show` and
`ticket abandon --commit` as section 7 says. The stage's "End to end" spec gains one case, which 5.I writes (the
cut): a hook that names `meta.json` is launched with the entries written before its start.

## 9. The run's own

Mechanics this note decides, listed so a reviewer can find them:

- The entry `commit-recorded` with `moment`, `madeBy`, `commit`, `returnedBy`, `at`, its key order and its refusals,
  with the new code `not-a-commit`; no format raise.
- A run's round: a first launch or a red hand-off of the running job; other resumes continue a round; a replacing job
  continues the replaced job's run and round; returned work in a new job is a new run with `returnedBy` the no that
  returned it, read from the log.
- A conflict of the merge before the reviewer ends that merge's run with no commit, and the build that follows is a run
  of `builder-fixes-the-merge`, never a builder or reviewer round.
- The first round's start comes from the job folder's `start` file, read before the transaction, and is queued by the
  first hold that appends for the ticket while the round runs; a later round's start and the previous end come from
  one read in the hold that hands the work back.
- An end with no commit in `job-ended` is read from the worktree; `''` and a tree are never written.
- A person's run: a start, then the sign-off of the code or a `person` end; a hook done by User after the build,
  after the review or after Approve the code is one too.
- Within a hold: a round's hand-over, then its end, then the next start.
- One ref per commit, `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`, made after the hold in one
  `update-ref --stdin` (each ref alone when it fails), dropped just before a removed or refiled ticket's record is
  removed, a refused drop keeping the record; a sweep that keeps every record's commits in one `update-ref --stdin`
  at Hephaestus's first pass and at the pass after a failed keep.
- `meta.json` served with its seal, `version: null`, asked for only through `keptByForge`.
- `commit` retired from the ticket's state at format 1.

## 10. Readings the run builds

Behaviour that no decision settles. User asked for no more questions; each is built as recommended, for the stage's
cut to carry into `run-readings.md`.

1. **Are forge's own merges of the main line recorded?** "Merge main into the tree" in Build and in Review, and the
   Airlock's merge-in, are commands Hephaestus runs, not agents, and the owner's list of [131] does not name them.
   Options: (a) recorded as runs, start and end; (b) not recorded, a reader infers them from the gap between one run's
   end and the next start. Reading: (a). Why: B19 is "each step that can change the code", and these make a merge
   commit; without them "what each step added" [131] charges the main line's changes to the next agent.
2. **What becomes of the "commit" a ticket shows?** Options: (a) the field goes from the ticket's state, the board
   document and Gaia's detail panel, and `ticket show` prints the last recorded commit; (b) the board document keeps
   `commit`, filled from each ticket's record; (c) the state keeps it as a second copy of the build's end. Reading:
   (a). Why: [140] takes the ticket file and names no `commit` among the board's state; (b) reads every open ticket's
   record for each board document; (c) keeps a copy that can disagree with the record. The full list is on the
   ticket, as `meta.json` [138].
3. **A commit named by hand.** `ticket abandon --commit` and `ticket deliver-by-hand --commit` name a commit today as
   free text. Options: (a) recorded as a `by-hand` end entry and kept, and a commit that does not resolve in the
   repository is refused; (b) recorded as given, kept only where it resolves; (c) dropped. Reading: (a). Why: a
   recorded hash that resolves to nothing is worth nothing [131], and the refusal tells User at once, while the
   commit can still be named again.
4. **What was merged, for a ticket of a track.** Options: (a) its landing on its track, the track's new commit; the
   track's merge to the main line is recorded on the ticket that merges the track, as that ticket's landing; (b) also
   an entry on every ticket of the track when the track merges. Reading: (a). Why: each ticket's record holds its own
   merge; the track's merge is the log's `track-merged-to-main`, which names every ticket it delivered.
5. **A round that ends without a commit, and a person's run.** Options: (a) an end entry with `commit: null`, and a
   person's run closed by its sign-off of the code or, without one, a `person` end with the branch's commit; (b) no end
   entry, and a person's start left open where no sign-off follows. Reading: (a). Why: a hook that reads `meta.json`
   cannot read the log, a missing end reads like a run still going or cut off by a crash, and the branch's commit when
   an approval ends unsigned keeps what User did there; handoff 3.14 keeps the sign-off as the approval's end, so no
   second end is written beside it.
6. **A person's push of every ref.** Options: (a) leave it: `git push --mirror` or a `refs/*` push refspec is the
   person's command; (b) refuse to start while such a refspec is configured. Reading: (a). Why: [166] says forge never
   pushes them, and no ordinary push, fetch or clone moves them.
7. **A commit that cannot be kept.** Options: (a) logged, the flow goes on, kept by a sweep over every ticket's record
   at the next pass and at each start; (b) as (a), but the landing's and the abandon's cleanup wait until the ticket's
   keep succeeded; (c) the ticket stalls and waits on User, as [162] does for an agent. Reading: (a). Why: the record
   is for later analysis and no screen needs it [131]; git keeps an unreachable commit for `gc.pruneExpire`, so the
   sweep a pass later keeps it with no wait in the flow, and only a person's `git gc --prune=now` in those seconds
   loses it; (b) ties the merge's cleanup to a ref, and (c) costs User a turn for nothing.
8. **Customs and the kept refs.** Options: (a) every ref under `refs/<program>/kept/` exempt from the ref-moves check;
   (b) exempt only the refs forge's records name, read at the check. Reading: (a). Why: (b) needs every sibling
   tracker's records at each check; no gate, landing or launch reads these refs, a worker may not run `update-ref`,
   and a moved ref names its own commit.
9. **A job that is replaced.** A resume that fails, or User's fresh agent, ends a job `replaced` and starts a fresh job.
   Options: (a) the fresh job continues the replaced job's run identity and round, and the round ends once, with the
   fresh job; (b) the replaced job's round ends at the head read in the replacing hold, and the fresh job starts a new
   run. Reading: (a). Why: the fresh job takes over the same work, the predecessor's red facts included
   (`JobResumption.ts`), so it is the same round to a reader; (b) adds a start and an end with the same commit
   that tell nothing.
10. **A hook done by User.** [180] lets User sign off the code at a hook done by User, and User works on the same
    branch then as at the approval [158]. Options: (a) recorded as a `person` run of its `HookId`, as the approval is,
    at every hook point; (b) as (a), but only at the hook points that hold the ticket's code, after the build, after the
    review and after Approve the code; (c) not recorded. Reading: (b). Why: B19 records each step that can change the
    code; unrecorded, User's commits there are charged to the next run; before the build no branch exists, and after
    the merge the code is on the main line [116], so a run there could change no code of the ticket and would only add
    a start and an end with no commit. Its sign-off does not count as a review of the code (section 3).
11. **Returned work that starts a new job.** The reviewer fixing its own findings [147], the builder under [175], and a
    gate or hook after the agent's job ended resume a session in a new job. Options: (a) a new run at round 1 with
    `returnedBy` from the ended predecessor; (b) the next round of the predecessor's run. Reading: (a). Why: [34]
    gives every run its own identity and the new job's hand-over and log carry its own; the count of returned work
    stays readable from the starts with `returnedBy`.
12. **What names a ticket's refs.** Options: (a) the tracker's `trackerId` and the ticket number; (b) the ticket's
    branch; (c) a prefix recorded in the ticket's record. Reading: (a). Why: (b) moves when a board takes a branch
    namespace after delivered tickets and lets a later bare tracker of the same repository share refs; (c) adds a field
    to every record for what two stable ids already give. The refs of a tracker removed from a repository stay until
    the person drops them, as its branches do.

## Review

Round 1, 21 findings; each verified against the note, the decisions and the run branch's code.

- 5.H-N0-1, major, a failed keep at the last hold never repaired: fixed. Right: the sweep read only open tickets and
  5.2 claimed the cleanup runs after the refs. The sweep now reads every ticket's record, delivered and abandoned
  included; 5.2 says the cleanup runs after the keep was tried and why an unreachable commit is still kept within
  `gc.pruneExpire`; reading 7 names the waiting cleanup as option (b); a test keeps a commit after a failed keep at the
  landing (sections 5.2, 8, 10).
- 5.H-N0-2, major, refs named by the ticket branch: fixed. Right: `refusalOf` refuses a namespace only while branches
  exist. Refs are named `refs/<program>/kept/<tracker id>/<ticket number>/`, by the progress's `trackerId`
  (`InitCommand.ts:135`, the key of `RepositoryLandings.ts`); reading 12; tests for a later namespace and two trackers
  (sections 1, 5.1, 5.2, 8, 10).
- 5.H-N0-3, major, a person start with no end: fixed. Right that an approval ending unsigned left the run open. The
  handoff (3.14) keeps the sign-off as the approval's end, so no `commit-recorded` end is written beside it; 4.3, 4.4
  and reading 5 now close a person start by that sign-off or by a new `person` end with the branch's commit, written
  where the approval ends unsigned (a move by hand, returned work, `ticket abandon`); the ingestion no longer refuses a
  `person` end (sections 2, 3, 4.1 to 4.4, 8, 10).
- 5.H-N0-4, major, a mid-run hand-over before the start: fixed. Every hold that appends for a ticket with a running
  round queues its missing start first; the service reads the `start` file before the transaction; 4.3 places the
  hand-over between start and end; a test (sections 1, 4.2, 4.3, 8).
- 5.H-N0-5, major, returned work in a new job: fixed. [147] and [175] added; a table row; per source, a red hand-off of
  the running job is round+1 and a resumed session in a new job is a new run with `returnedBy` taken by the pass from
  the ended predecessor; the count of returned work is the starts with `returnedBy`; reading 11 (sections 2 to 4.2,
  10).
- 5.H-N0-6, major, tests missing two Done-when items: fixed. Tests for a code-changing hook after the build and for a
  conflicted merge of the main line fixed by `builder-fixes-the-merge`, on 5.G's `TargetCatchUps.ts` line (section 8).
- 5.H-N0-7, minor, a User-done hook's sign-off: fixed. `review` counts only sign-offs whose `approvalRowId` is
  `approve-the-code`; a hook done by User is a `person` run of its `HookId`, reading 10, 5.C's lines (sections 2, 3, 8,
  10).
- 5.H-N0-8, minor, the landing's run identity after asking again: fixed. Right under [160] and 5.G section 7: the slot
  is given up and the next take is a new merge job. The example lands under `run-7`, with its own `merge-main-in`
  (sections 4.3, 4.6, 8).
- 5.H-N0-9, minor, the ticket state's format raised: fixed. Its format stays 1 for the reason the record's does; the
  codes are `TicketRecordProblem`'s and the constant as 2.D built it (sections 3, 7). See N1-7 and N1-8.
- 5.H-N1-1, major, `services/ticket-commits/` has no layer: fixed. Verified at `ImportDirection.spec.ts:238` and `:91`.
  `TicketCommitRefs.ts` moves to `services/artifact-storage/`, below every service (sections 5.3, 8).
- 5.H-N1-2, major, the recorded git machinery: fixed. The spec is listed in `BOUNDARY_SPECS`, recorded with `bun run
  record src/lib/git/GitProcess.ts`, and the new calls are answered in `RecordedGitFlow.ts` and
  `RecordedGitScenarioCalls.ts`; 5.H proposed as their owner (sections 5.3, 8).
- 5.H-N1-3, major, a replaced job: fixed. Verified at `JobResumption.ts:105`, `:279` and `BuildJobHold.ts:89`. The
  fresh job continues the replaced job's run and round, adds no start, and the replaced job writes no end; dedupe keys
  leave out `jobId`; reading 9; a test (sections 3, 4.1, 4.2, 4.4, 8, 10).
- 5.H-N1-4, major, a merge conflict recorded twice: fixed. Verified at `MainMergeRounds.ts:282`. A `merge-conflict`
  hand-off writes the merge row's null end and `builder-fixes-the-merge`'s start, returned by the merge row, and
  `BuildJobHold.ts` skips it as a red round; in a bring-up job it stays in the bring-up's round (sections 2, 4.2).
- 5.H-N1-5, major, the main-merge conflict re-reviewer left out: wrong for this run's end state, so the note argues it
  under "Not recorded". The code is as the finding says, but 5.G section 6 removes that re-reviewer (D25c:
  `settleConflictReReviewer` and its kin go) and keeps `MainMergeRounds.ts` for the bring-up alone, so no such run
  exists to record after stage 5 (section 2).
- 5.H-N1-6, major, ends with no commit, `''` or a tree: fixed. Verified at each site. Where `job-ended` has no commit
  the service reads `HEAD^{commit}` before the hold; a head it cannot read is null; `''` and a tree are never written;
  sites named for 5.H and 5.G; a test (sections 4.2, 8).
- 5.H-N1-7, minor, `field-invalid` does not exist: fixed. `not-a-whole-number-of-at-least` with `lowest: 1`,
  `not-a-word-of` (the `by-hand` start on its `moment`), and the new `not-a-commit` with its wording (section 3).
- 5.H-N1-8, minor, ticket state names: fixed. `TICKET_STATE_FORMAT` in `TicketStateFormat.ts`, `TicketStateFile.ts`,
  `TicketFrontmatter.commit` and the frozen state problems named, in the text and the table (sections 7, 8).
- 5.H-N1-9, minor, readers of `commit` incomplete: fixed. The contract field (a package major bump, absorbed by 9.C),
  Gaia's two mappers and type, and the dialog's refusal, on 5.E's and 5.F's lines (sections 7, 8).
- 5.H-N1-10, minor, the request cannot tell entry kinds apart: fixed. Verified at `TicketArtifact.ts:39`.
  `FilesForRunRequest` gains `keptByForge`; `namedFiles` never sees `meta.json`; the file and its callers in the table
  (sections 6, 8).
- 5.H-N1-11, minor, a refiled record is removed before the hold: fixed. Verified at `TicketArtifacts.ts:216` and
  `:231`. The drops are described apart, both after the hold, before the same write's keeps (section 5.2).
- 5.H-N1-12, minor, names that do not exist: fixed. The ref name no longer uses `BranchNames` (N0-2); `recordCommit`
  returns `void` and throws `BoardRefusal` as its siblings do; `AirlockMergeIn.ts` is on 5.G's lines and in the table
  (sections 4.1, 5.1, 8).

Round 2, against the decisions and the specification, 6 findings; each checked against section 2 of
`context-pipeline.md`, the handoff (3.14 and 5.H's entry), 5.G's note, the cut and the code on the run's branch.

- 5.H-N0-10, major, the run identity named a string that changes at every resume: fixed. Section 3 said `runIdentity`
  is the string the run's hand-over carries, but a hand-over's is `<job id>/<child instance>` (`TicketDocuments.ts`,
  2.E), new at each resume, so it could not hold one run across its rounds as 3.14 ("which run of it") and the dedupe
  need. It is now the id of the job that started the run, carried by a replacing job; an Airlock agent is a part of its
  merge job's run; the join to delivered files is by `jobId`. The example's agent at the merge is `run-5` round 1 and
  the next take `run-6`, as 5.I built (sections 3, 4.3, 4.6).
- 5.H-N0-11, major, refs could outlive their record, against [166]: fixed. 5.2 dropped after the hold and said a crash
  before the drop is repaired by the next `clear`; `clear` lists only tickets with a state, so nothing drops them (the
  code review's 5.H-D1). 5.2 now drops just before the record is removed, a refused drop keeping the record as a
  leftover, as built (`run-readings.md`, 5.H, "When a record's kept refs are dropped") (sections 5.2, 8, 9).
- 5.H-N0-12, minor, a hook done by User recorded where it can change no code: fixed. Section 2 recorded it at every hook
  point, reading a branch that does not exist before the build, against B19 ("a step that can change the code") and
  the note's own exclusion of the Ticket phase; after the merge the code is on the main line [116]. Recorded now after
  the build, after the review and after Approve the code; reading 10 (b), in `run-readings.md`; the built code records
  it at every halt, so `lines/5-H-unowned.md` item 3 hands the change (sections 2, 4.2, 9, 10).
- 5.H-N0-13, minor, the note kept what 5.G, the later word, removed: fixed. `MainMergeRounds.ts` "for the bring-up
  alone", a merge of the main line in Build, the accept's commit read "before the hold" and the person's start read
  apart from `code-review-started`; 5.G sections 3, 4 and 6 and `cut-stage-5.md` section 1 remove `merging-main` with
  `MainMergeRounds.ts` [129] and read both in the change. Section 8 names the cut as the later word on owners
  (sections 2, 4.2, 8).
- 5.H-N0-14, minor, a slot's abort reset the branch before its agent's end was recorded: fixed. 5.2's order left out
  `AirlockSlots.freeSlot`, whose reset ran before its hold, so an agent's change at the merge [130], [131] could end on
  the reset head; it is now listed with its end and ref first, as built (sections 5.2, 8).
- 5.H-N0-15, minor, a held ticket's running round: fixed. 4.5 refused the settling hold and deferred the entries to a
  later hold, which would stop the drive pass for every ticket over a fact for later analysis [131], where [182] holds
  one ticket; the entries are now left out and the hold goes on, as 5.I built (its reading "A held ticket"); [182] added
  to the decisions (sections 4.5, 8).

Round 3, against the code and the rules, 10 findings; each checked against the files on the run's branch
(`claude/forge-context-pipeline-eb2941`), `cut-stage-5.md`, `run-readings.md`, `.claude/rules/forge.md` and the
conventions.

- 5.H-N1-13, major, section 8 gave owners the cut does not: fixed. It had 5.H own `JobLaunch.ts`, `GateSettlement.ts`
  and `ReviewOutcome.ts`, the sites of the runs, the state's key and `ticket show`, and gave the person's runs, the
  log record and the Airlock's sites to 5.B, 5.C and 5.G. The cut gives 5.H the record, the refs and `meta.json`
  served, 5.I every site, 5.L and 5.M the contract's and Gaia's `commit`, 9.A the state's key. Section 8's text, its
  parts table and its file table now name the cut's owners (section 8).
- 5.H-N1-14, major, the sweep and the frozen route described a listing that was not built: fixed. 5.2 said the sweep
  lists `refs/<program>/kept/<tracker id>/` and keeps what has no ref, and section 8 added a `for-each-ref` at the
  drive's first point and a `rev-parse` at the approval's start "in all thirteen variants". `KeptCommitSweep.ts` keeps
  every recorded commit in one `update-ref --stdin` and lists nothing; the person's start takes `code-review-started`'s
  commit; the frozen route holds only `update-ref` amendments named `5.H` (5.I's readings) (sections 5.2, 5.3, 8, 9).
- 5.H-N1-15, minor, the keep's place, retry and logging: fixed. Built at the repository's root
  (`GitRunsAtAToplevel.spec.ts`), each ref alone after a failed transaction, `TicketCommitRefs` returning problems and
  never logging, the record's fields `commit` (null for a drop) and `gitMessage`, not `problem` (sections 5.2, 5.3, 8).
- 5.H-N1-16, minor, `recordCommit`'s request and where entries are queued: fixed. The request is the built
  `CommitRecordRequest` (no `by-hand` start, no `returnedBy` on an end), a commit that is no full name is written as
  null, and 4.1 names `RunCommitEntries.ts`, `CodeApprovalMoves.startReview`, `Board.startPersonRunsAtSignOffHooks`
  and `TicketCommits.endOpenPersonRuns` (sections 4.1, 4.2).
- 5.H-N1-17, minor, `returnedBy` from `JobResumption.lastEndedPredecessorOf`: fixed. That function is the module's
  own, and the built source is read from the log, as 5.I's two readings on who returned the work say (sections 4.2, 9).
- 5.H-N1-18, minor, line numbers that no longer hold: fixed. `DrivePass.ts:646`, `JobResumption.ts:105` and `:277`,
  `BuildJobHold.ts:89`, `ReviewOutcome.ts:170` to `:237`, `AirlockAgents.ts:160` and `:221`, `MergedTreeGating.ts:100`
  (its `?? treeId` is gone), `TicketArtifacts.ts:216` and `:231`, `TicketArtifact.ts:39` and the readers of section 7
  are named by file and function; `InitCommand.ts:135` still holds and stays (sections 4.2, 5.2, 6, 7, 10).
- 5.H-N1-19, minor, "the format stays 1": fixed. The entry raised none, but the record is of format 2 on the run's
  branch, raised for `approval-moved-past` (`TICKET_RECORD_FORMAT_VERSION`, the rule file) (sections 1, 3, 9).
- 5.H-N1-20, minor, the state's `commit` described as removed with its frozen problems retaken: fixed. 9.A built it as
  the format's one `RETIRED_KEYS` entry, read past and left out at the next write, as the rule file states; section 7
  speaks of the readers before stage 5 in the past (sections 7, 9).
- 5.H-N1-21, minor, `keptByForge` and its callers: fixed. Built optional, `readonly TicketRecordFileName[]`, filled
  through `HookReadsUtil.keptRecordNamesOf` by `RunContextFiles.ts` and `ScriptHookReads.ts`, not by
  `TicketArtifacts.ts` (section 6).
- 5.H-N1-22, minor, the recorded git's call shapes: fixed. They are in `src/testing/RecordedGit.ts` (5.H's reading),
  the flow files are 5.G's then 5.B's, 5.C's and 5.I's, and the tracker git tables compare without the keeps
  (section 5.3).
