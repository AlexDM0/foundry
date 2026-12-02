# 5.H The commits of a ticket: the design note

The design of package 5.H of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 5).
It settles how forge records, for every ticket, the commit at the start and the end of each run that can change the
code, how that record reaches a hook as `meta.json`, and how every recorded commit stays reachable. It writes no code.

Decisions: [10], [24], [34], [53], [75], [116], [127] to [131], [133], [135], [137], [138], [140], [150], [158] to
[163], [166]; the run's own B17 and B19 (`owner-questions.md`). It designs against 2.A's note
(`2A-storage-and-artifacts.md`), which stage 2 builds: the ticket's record `meta.json` (2.A section 5), the write path
(2.A section 6.2) and the one call that serves a run its files (2.A section 6.3). Where this note and
`docs/monorepo/context-pipeline.md` section 2, the handoff or 2.A's note differ, they are right and this note is
corrected.

## 1. The choices, in short

- **One entry kind, `commit-recorded`,** added to the union of `TicketRecordEntry` in format 1 (2.A section 5.4): a
  start or an end, who made the change, which run of it, the commit and the time. The end of an approval of the code is
  no entry of this kind: it is the sign-off of the code (handoff 3.14, 2.A section 5.4).
- **A run is one launch of a row's work up to its hand-over.** A job's first launch starts one; a resume that carries
  returned work starts the next round of the same run; a resume after a crash, a usage limit, an answer or a stop
  continues the round it interrupted. Each round has its own start and end entry.
- **Starts and ends are read where forge already reads them.** The first round's start is today's `startCommit` in the
  job folder (`JobLaunch.ts`, `recordJobStart`); an end is the commit forge already passes to `job-ended` or to the red
  hand-back. Only the approval of the code adds a read, the branch's commit when the approval starts.
- **Entries are queued in the Board's change, never written beside it**, through 2.A's write path: the change queues,
  the tracker pipeline writes the record, then the hold. A round's start is queued by the first hold that finds its
  start, and at the latest by the hold that ends it, before its end.
- **A ref per recorded commit, named by the commit:** `refs/<program>/kept/<ticket branch>/<commit>`, for example
  `refs/forge/kept/ticket-003/9c1e…44`. Made right after the hold that wrote the entry, in one `git update-ref --stdin`;
  dropped with the ticket's record [166]. Not under `refs/heads/` or `refs/tags/`, so no ordinary push or fetch moves
  it, and forge pushes nothing.
- **`meta.json` reaches a run as the record's bytes at the call** (2.A section 6.3), with no version, and never counts
  among the versions that decide a hook's runs [135].
- **The `commit` of the ticket's state goes** [140]: the builder's end entry replaces it; `ticket show` prints the
  ticket's last recorded commit; the board document's `commit` and Gaia's "commit" fact go (section 10, reading 2).

## 2. Which runs record their commits

B19: a commit at the start and the end of each step that can change the code. The handoff widens the owner's list of
[131] with the agent that brings the branch up to date [129], a hook whose "May change the code" is on [116], "Builder
fixes the merge", and each round of returned work [53] (handoff 3.14). This note adds forge's own merges of the main
line (section 10, reading 1).

| Run | `madeBy` | Start | End | Today's code |
| --- | --- | --- | --- | --- |
| Builder | `step`, `builder` | the job's `startCommit` | the verified head, `job-ended.commit` (`built`) | `JobLaunch.ts`, `GateSettlement.ts` (`settleBuilt`) |
| A round of the builder after a red gate or Customs check | `step`, `builder`, next round | the head the red was found on | the next hand-over's head | `GateSettlement.ts`, `BuildJobHold.ts` (`handoff-red`) |
| Merge main into the tree, in Build and in Review | `step`, `merge-main-into-the-tree-in-build` or `-in-review` | the branch's head before the merge | the merge's commit; null on a conflict | `MainMergeRounds.ts`, `TargetCatchUps.ts` |
| Builder fixes the merge | `step`, `builder-fixes-the-merge` | the branch's head before the merge | the resolution's head | `MainMergeRounds.ts` |
| Reviewer, re-review, and each of their rounds | `step`, `reviewer` or `re-review` | the job's `startCommit` | the review's head, `job-ended.commit` | `ReviewOutcome.ts` |
| A hook with "May change the code" | `hook`, its `HookId` | the job's `startCommit` | the hook's head at its outcome | stage 4's hook launch and outcome (4.C, 4.D, 4.E) |
| Bringing the branch up to date [129], each round [161] | `bring-up` | the job's `startCommit` | its head after its merge and its fixes | 5.G's bring-up, in place of `merge-update` |
| The approval of the code, each review N [128], [130] | `person`, review N | the branch's commit as forge's repository has it when the approval starts [158] | the sign-off of the code (its `version`) | 5.G, 5.B (`merge-accept` today) |
| The Airlock's merge of the main line | `airlock`, `merge-main-in` | the commit the slot took | the merged tree's commit; null on a conflict | `AirlockMergeIn.ts`, `Airlocks.ts` |
| An agent's change at the merge [130] | `airlock`, `agent-change` | the head before its turn | its head, `job-ended.commit` (`resolved`) | `AirlockAgents.ts`, `MergedTreeGating.ts` |
| The conflict re-reviewer | `airlock`, `conflict-re-review` | the head before its turn | its head, `job-ended.commit` (`reviewed`) | `AirlockAgents.ts` |
| What was merged | `airlock`, `landing` | the tree that lands | the target's new commit, `merge-landed.commit` | `AirlockLandings.ts` |
| A move by hand that names a commit | `by-hand` | none | the named commit | `TicketControls.ts` (`ticket-abandon`, `ticket-deliver-by-hand`) |

Not recorded: the steps of the Ticket phase (a snapshot of the main line, no branch), gate steps and prepare steps
(they read the tree and never commit), a hook without "May change the code" (a snapshot [17]), a hook after Approve the
code (never offered "May change the code" [163] D7), the edit session [40]. `CrossingStageSettlement.ts`, which the
handoff names, went with 0.E [139].

## 3. The entry

```ts
/** A commit a round of a run started from or ended on [131] (B19); entries are only ever added [133]. */
interface CommitRecordedEntry {
  entry:      'commit-recorded';
  moment:     'start' | 'end';
  madeBy:     CommitMaker;
  /** The full object name, 40 or 64 hex digits; null only on an end that has no commit (section 4.4). */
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
  | { kind: 'person';   rowId: 'approve-the-code'; review: number; userId: 'USER' }   // a start only
  | { kind: 'by-hand';  move: 'abandoned' | 'delivered-by-hand'; userId: 'USER' };    // an end only

type CodeChangingStepRowId =
  | 'builder' | 'merge-main-into-the-tree-in-build' | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review' | 'reviewer' | 're-review';

type AirlockMergePart = 'merge-main-in' | 'agent-change' | 'conflict-re-review' | 'landing';

type ReturnedWorkSource =
  | { kind: 'row'; rowId: string }    // a gate step's StepKey, a hook's HookId, the reviewer
  | { kind: 'customs' };
```

- `rowId` is 1.A's stable id: a `StepKey`, a `FixedRowKey` or a `HookId` (1.A choice 3), so an entry names its step as
  a sign-off and a version do (2.A section 5).
- `runIdentity` is [34]'s identity of the run, the same string the run's hand-over and its log records carry (2.A
  section 5), so a reader joins a commit to the files the run delivered. Forge's own merge in a job carries that job's
  run identity; `rowId` and `part` tell it from the agent's.
- `round` counts from 1 within one run identity: 1 at the first launch, plus one for each resume that carries
  returned work. Returned work that starts a new job is a new run identity at round 1 with `returnedBy` set.
- `review` is N of `code-approval-notes-N.md`, the review's number (3.5): the person's start for review N is the
  start of the run whose end is the N-th sign-off of the code.
- `userId` stays `USER` until people have an identity [49], [68].

The writer's key order (2.A section 5.2, `TicketRecordFormat.ts`): `entry`, `moment`, `madeBy`, `commit`,
`returnedBy`, `at`; in `madeBy`, `kind` first, then the fields in the order above; in `returnedBy`, `kind`, `rowId`.
The ingestion refuses a `commit` that is not 40 or 64 lower-case hex digits, a `round` or `review` below 1, a `person`
entry that is an end and a `by-hand` entry that is a start, each as `field-invalid` with its path, frozen in
`FrozenTicketRecordProblems.json` beside 2.B's cases. The format stays 1 (2.A section 5.4).

## 4. When entries are written, and in what order

### 4.1 Through the write path

Every entry is queued in a Board change and written by 2.A's write path: content, then the record, then the hold
(2.A section 6.2). The domain's new file `TicketCommits.ts` holds the moves; `Board.ts` delegates to it as it delegates
to `TicketArtifactMoves.ts`:

```ts
/** Queues one start or end of a round; refused for a held ticket, and a no-op when the record already holds it. */
recordCommit(request: { ticketId: string; moment: 'start' | 'end'; madeBy: CommitMaker; commit: string | null;
                        returnedBy: ReturnedWorkSource | null }, at: string): MoveResult;
```

The same start or end is never written twice: an entry with the same `moment` and `madeBy` (round included) already
in the record, as the Board opened it, or queued earlier in the change, makes the call a no-op. So a hold that runs
again after a crash adds nothing.

### 4.2 Where each moment is read

- **The first round's start** is the `startCommit` that `JobLaunch.recordJobStart` writes to the job folder's `start`
  file at the session's first launch, as today. The child launch runs after the pass's write (`DrivePass.ts:646`),
  outside a hold, so the start is queued by the first hold after it: the pass that observes a running job of a run in
  section 2 and finds no start entry for its round queues it. A start file that cannot be read is today's
  `StoredFileUnreadable` path and queues nothing.
- **A later round's start** is the head the returned work was found on: the hold that hands the work back (the red
  gate or Customs check in `GateSettlement.ts` and `BuildJobHold.ts`, a hook's returned work in stage 4's outcome)
  queues the round's end and the next round's start together, both from one read of the head. Nothing moves the branch
  between that hold and the resume: the agent is stopped and forge commits nothing there.
- **An end** is the commit the settling hold already has: `job-ended.commit` for `built`, `reviewed`,
  `does-not-hold`, `round-granted`, `resolved`, `landed` and `integrated`; the merge's commit for forge's own merge;
  `merge-landed.commit` for the landing.
- **The person's start** is read when the approval of the code starts: `rev-parse --verify
  refs/heads/<ticket branch>^{commit}` in the main checkout, before the hold that starts the approval (5.G's move),
  which queues it. Asked again after the merge [130], [160], the start is the commit put before User, as 5.G names it.
- **The person's end** is the sign-off of the code that 5.G queues, with the commit the accept took (5.B's command).
  No `commit-recorded` end is added beside it.

### 4.3 The order

- Entries are appended in the order the moments happen. One thing happens to a ticket at a time [10], so the runs of
  one ticket never overlap, and the record reads start, end, start, end. A later run of a row, and a later round of a
  run, is appended after the earlier one; nothing is rewritten [133].
- Within one hold, the end of a round comes before what the round handed over (its `artifact-version` and
  `artifact-withdrawn` entries), and the next round's start after both.
- A round's start queued late, by the hold that ends it, still precedes its end.
- The Airlock's parts follow each other in one merge: `merge-main-in`, then an `agent-change` and a
  `conflict-re-review` where the merge needed them, then `landing`. A merge asked again [160] adds the person's review
  N+1 and, where `main` moved, a second `merge-main-in` before the landing.

### 4.4 Ends without a commit

An end is written for every round that started, whatever the outcome, by the hold that logs its end (`job-ended`, the
red hand-back, the hook's outcome). Its `commit` is the head forge read at that hold; it is null where there is no
commit to read: a merge stopped on a conflict, a worktree that is gone, a job that is lost. A reader takes a start with
no end before the next start as a round cut off by a crash that no hold settled (section 10, reading 5).

### 4.5 A held ticket

A ticket whose `meta.json` reads `damaged` or whose storage is not installed or unreachable is held (2.A section 6.2):
no run of it starts, and `recordCommit` is refused like any write to it. A round already running keeps its end in the
job's folder and its commit in the log; the hold that settles it once the ticket is usable queues the start and the
end. The commit's ref is made then too; until then the branch keeps the commit reachable, and an agent may not move
the branch's history (`WorkerProfiles.ts`: no `rebase`, `reset`, `commit --amend`, `update-ref`).

### 4.6 An example

A ticket on main, built, returned once by the build gates, merged with main in Review, reviewed with a fix over the
re-review threshold, brought up to date, approved with User's own commit, fixed by an agent at the merge over Approve
the code's threshold, approved again and merged. Commits `A` to `J`; run identities shortened:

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
| 13 | start, `person`, review 1 | `G` |
| 14 | `sign-off`, the code, `approve-the-code` | `H`, User's commit |
| 15, 16 | start and end, `airlock` `merge-main-in`, `run-5` | `H`, null (a conflict) |
| 17, 18 | start and end, `airlock` `agent-change`, `run-6` | `H`, `I` |
| 19 | start, `person`, review 2 | `I` |
| 20 | `sign-off`, the code, `approve-the-code` | `I` |
| 21, 22 | start and end, `airlock` `landing`, `run-5` | `I`, `J`, main's new commit |

## 5. Keeping the commits reachable

[166]: as long as the ticket's record, under a local namespace that is never pushed, dropped with it.

### 5.1 The refs

- **One ref per recorded commit**, `refs/<program>/kept/<ticket branch>/<commit>`: `<program>` is
  `PRODUCT_NAMES.PROGRAM` (`forge` for this build, `agent-progress` released), `<ticket branch>` is
  `BranchNames.ticketBranchOf(ticketNumber)`, so a tracker with a branch namespace keeps under
  `refs/forge/kept/forge/web/ticket-003/`, and two trackers that share a repository never share a ref.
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
  appended, the tracker pipeline asks `TicketCommitRefs.keepRecordedCommits`, which runs one `git update-ref --stdin` in
  the main checkout with an `update <ref> <commit>` line per commit, one transaction, idempotent because the name is the
  commit. Entry first, ref second: the commit is still on its branch or in its worktree when its entry is written, and
  git keeps an unreachable object for at least `gc.pruneExpire` (two weeks by default), so the seconds between the two
  lose nothing. Anything that rewrites or removes a branch runs after the hold that recorded its commits, and so after
  their refs: the landing's cleanup, the abandon's cleanup, and 5.G's reset of an abandoned bring-up, where 5.G resets
  [161].
- **A commit that cannot be kept** (git fails, or the commit is gone) leaves the hold standing. It is logged as
  `recorded-commit-not-kept` with the ticket, the commit and git's problem, and Hephaestus tries again: at each start,
  and at the pass after a failed keep, it lists `refs/<program>/kept/` once and keeps every commit the records of open
  tickets name that has no ref (section 10, reading 7).
- **Dropped with the record.** Where 2.A's write path removes a ticket (`removeTicket` after `commitHold`: `clear`, and
  the leftover record a filing replaces), the tracker pipeline then drops the ticket's refs: one `for-each-ref` of
  `refs/<program>/kept/<ticket branch>/` and one `update-ref --stdin` with a `delete` line each. A crash between the two
  leaves refs that no record names; the next `clear`, or the next filing of that number, drops them, as 2.A's leftover
  record is removed. Abandoned and delivered tickets keep their record, so they keep their refs; pruning old tickets is
  a later round [166].

### 5.3 The library

`apps/forge/src/lib/git/KeptCommitRefs.ts`, portable like the rest of `lib/git/`, knows refs and commits only:

```ts
function keepCommits(repositoryDirectory: string, keptRefs: readonly { refName: string; commit: string }[]): KeepOutcome;
function keptRefsUnder(repositoryDirectory: string, refPrefix: string): KeptRefsReading;
function dropKeptRefs(repositoryDirectory: string, refPrefix: string): DropOutcome;
```

Forge's side, `apps/forge/src/services/ticket-commits/TicketCommitRefs.ts`, composes the prefix from the program and
`BranchNames`, picks the commits from the queued entries, and logs. Its integration spec, beside
`RefSnapshot.integration.spec.ts`, shows a kept commit resolving after its branch is deleted with `-D` and
`git gc --prune=now`, the refs listed by `for-each-ref`, absent from `git push --dry-run --all` to a scratch bare
remote, and gone after the drop.

### 5.4 Customs

The ref-moves check (`apps/forge/src/services/lifecycle/CustomsRefMovesCheck.ts`) refuses a job whose turn saw a ref
move that it did not allow. Forge makes kept refs while other jobs run, for its own ticket and, in a shared repository,
for a sibling tracker's; a tracker with bare branch names watches every ref, so each would read `foreign-ref-moved`. The
check exempts every ref under `refs/<program>/kept/`, created or deleted, for every job and session that takes a
launch snapshot. What it gives up is small: no gate, landing or launch reads those refs, a worker may not run
`update-ref` (`WorkerProfiles.ts`), and a moved ref names its own commit (section 10, reading 8).

## 6. `meta.json` served to a run

- **The answer.** `readFilesForRun` (2.A section 6.3) answers a `kept-by-forge` entry `meta.json` (1.A section 3.4)
  with the record's bytes as the storage holds them at the call, the seal included: every entry written before the
  call, `version: null`, `keptByForge: true`. A hook given it at its launch sees what the steps before it recorded, and
  not its own start, which the hold after its launch writes. That is "as it stands at that moment" [131], [135]. A
  record that reads other than `read` holds the ticket, and the run does not start (`heldBy`).
- **Only by name.** A `delivered-file` entry never matches `meta.json`, with `*` or without: forge's files are offered
  only under "Kept by forge" and never by default [137]; 5.A refuses `meta.json` and the notes in a Delivers entry
  [156].
- **No earlier state** [133]: the record has no version, and `readArtifact` with a version answers `not-delivered` for
  it. 2.A section 10 keeps no earlier state of it.
- **Not a version that decides a hook's runs** [135]: `Playbook.ts` leaves `meta.json` out of the versions a hook reads,
  so a hook that reads only `meta.json` runs once per pass through its hook point, as a hook that reads nothing does.
  The notes of a review are ordinary stored files with versions and still count [137].
- **A script hook** gets the same bytes in its read copy, `<data>/tickets/read-copies/<number>/<run identity>/meta.json`
  (4.B, 2.A section 6.3).

## 7. The `commit` of the ticket's state

Today the move to `in-review` writes `branch` and `commit` into the ticket file's frontmatter (`settleBuilt`,
`TicketMoves.ts:243`), and `ticket abandon` and `ticket deliver-by-hand` take a `commit` option
(`TicketControls.ts:114`, `:139`). 2.A moved the field into `StoredTicketState` "until 5.H's record replaces it". Its
readers are display only: `ticket show` (`cli/tickets/TicketReadingSubcommands.ts:61`), the board document's `commit`
(`adapters/board-document/utils/BoardPageMappingUtil.ts:113`), and Gaia's detail fact
(`apps/gaia/src/adapters/forge-api/utils/BoardMapUtil.ts:154`, `page/board/views/detail-panel/RowDetailModel.ts:200`).

- `commit` leaves `StoredTicketState` and the domain's `frontmatter`; `TICKET_STATE_FORMAT_VERSION` becomes 2, and a
  state of format 1 is refused and set up again [46].
- `settleBuilt` passes no commit to the move; the builder's end entry holds it.
- `ticket abandon --commit` and `ticket deliver-by-hand --commit` record a `by-hand` end entry and keep its ref
  (section 10, reading 3).
- `ticket show` prints the ticket's last recorded commit, read from its record through forge's side: the last
  `commit-recorded` entry with a commit, or the last code sign-off where that is later.
- The board document's `commit` and Gaia's "commit" fact go (section 10, reading 2).

## 8. Who builds what

5.H owns, in stage 5: this note; `apps/forge/src/domain/tracker-model/TicketCommits.ts` with its spec, beside
`TicketDocuments.ts`; `apps/forge/src/lib/git/KeptCommitRefs.ts` with its integration spec;
`apps/forge/src/services/ticket-commits/TicketCommitRefs.ts`; the port of 2.B for the part of `meta.json` that holds
commits and for the answer of `readFilesForRun` that serves `meta.json`; `apps/forge/src/services/hephaestus/JobLaunch.ts`,
`GateSettlement.ts`, `apps/forge/src/services/lifecycle/ReviewOutcome.ts`. It takes 5.G's lines for `GateSettlement.ts`
and `ReviewOutcome.ts` (a passing review or a gated build no longer moves its job to `merging-main`).

| Part | Package |
| --- | --- |
| The entry's type, ingestion, writer keys and frozen problems; `recordCommit`; the builder's, the reviewers' and their rounds' entries; the start from the job's `start` file; the refs made, swept and dropped; the Customs exemption; `meta.json` in `readFilesForRun`; `commit` out of the ticket's state | 5.H |
| `Board.ts`'s delegation to `TicketCommits`; the log record `recorded-commit-not-kept`; `Playbook.ts` leaving `meta.json` out of a hook's versions [135]; the accept's commit kept and queued as the sign-off's version; the `by-hand` entries in `TicketControls.ts`; the end to end case | 5.B, on 5.H's lines |
| The entries of forge's merges in Build and Review, Builder fixes the merge, the bring-up, the person's start, the Airlock's parts and the landing, in `MainMergeRounds.ts`, `TargetCatchUps.ts`, `AirlockAgents.ts`, `AirlockLandings.ts`, `MergedTreeGating.ts`, `Airlocks.ts` and the bring-up's file | 5.G, on 5.H's lines |
| A hook's Context and Reads naming `meta.json`, refused in a step's Context and an approval's lists | 5.A |
| `meta.json`, "Kept by forge", in a hook's menu; the board document without `commit` | 5.E |
| The hook menu's last entry drawn; Gaia's "commit" fact removed | 5.F |

**Lines 5.H hands.** To 5.B: `Board.recordCommit`, delegating to `TicketCommits`; the log record
`recorded-commit-not-kept` (`ticketId`, `commit`, `problem`) in `LogRecord.ts` and `LogRecordSchema.ts`; in
`Playbook.ts` the versions a hook reads without `meta.json` [135]; in `AirlockControls.ts` (`merge-accept`) the
commit taken is resolved before the hold and its ref kept with the sign-off; in `TicketControls.ts` the `by-hand`
entry for `ticket-abandon` and `ticket-deliver-by-hand` with the refusal of a commit that does not resolve, and its
wording; in the command files and `docs/cli.md`, `ticket show`'s line. To 5.G: each site of the table in section 2
that is 5.G's, with the moment, the maker and where its commit is read; the order of section 5.2 (the bring-up's end
and its ref before any reset). To 5.A: the refusal's exception for `meta.json` in a hook's Context or Reads. To 5.E:
the `kept-by-forge` entry `meta.json` in a hook's menu, and the board document's `commit` removed. To 5.F: that menu
entry drawn last, and the detail fact removed.

**Files that no package of stage 5 names**, proposed owners, for the stage's cut:

| File | Why it changes | Proposed owner |
| --- | --- | --- |
| `apps/forge/src/domain/tracker-model/@types/TicketRecord.ts`, `apps/forge/src/adapters/ticket-record/` (`TicketRecordIngestion.ts`, `TicketRecordWriter.ts`, `constants/TicketRecordFormat.ts`, `TicketRecordProblemWording.ts`, `FrozenTicketRecordProblems.json`) | The entry `commit-recorded` | 5.H |
| `apps/forge/src/services/artifact-storage/TicketArtifacts.ts` | `meta.json` in `readFilesForRun` | 5.H |
| `apps/forge/src/services/tracker/TrackerPipeline.ts` | Refs kept after the hold, dropped after `removeTicket` | 5.H |
| `apps/forge/src/services/lifecycle/CustomsRefMovesCheck.ts` | The kept namespace exempt | 5.H |
| `apps/forge/src/services/hephaestus/BuildJobHold.ts`, `DrivePass.ts` | A red round's end and next start; the first round's start queued by the pass | 5.H |
| The ticket state's ingestion and writer (2.D's, `<data>/ticket-states/<number>.json`), `TicketMoves.ts`'s `commit` field | `commit` out, format 2 | 5.H, with 5.B's line for `TicketMoves.ts` |
| `apps/forge/cli/tickets/TicketReadingSubcommands.ts` | `ticket show` prints the last recorded commit | 5.H |
| Stage 4's hook outcome file (4.D) and launch files (4.C, 4.E) | The hook's start and end entries | 5.H, as lines only: the launch itself does not change (handoff, 5.H) |

**The frozen table** (`FrozenOneTicketRoute.json`, 0.C section 7): the package that takes the tables again last in the
stage writes 5.H's amendments, named `5.H` with [131] and [166]: in all thirteen variants an added `update-ref --stdin`
after each hold that records a commit (the builder's start and end, the review's, the landing's), and in the variants
with merge approval an added `rev-parse` of the ticket's branch when the approval starts. The keep's sweep at
Hephaestus's start adds a `for-each-ref` at the drive's first point.

**Tests.** The example of section 4.6 driven on the build job drive, its entries compared in order; a red round's two
entries from one read; a crash between a start and its hold, and between an end's hold and its ref, each repaired by
the next pass; a held ticket's round settled once it is usable; `readFilesForRun` with `meta.json` at a hook's launch,
every earlier entry and not its own start; a hook reading only `meta.json` run once per pass while the record grows;
a `delivered-file` entry `*` that leaves `meta.json` out; refs kept, resolving after the branch is gone, not pushed,
dropped by `clear`; a leftover ref dropped at the number's next filing; a job of another ticket not refused by Customs
when a kept ref appears in its turn; `ticket show` and `ticket abandon --commit` as section 7 says. The stage's "End
to end" spec gains one case, which 5.B writes: a hook that names `meta.json` is launched with the entries written
before its start.

## 9. The run's own

Mechanics this note decides, listed so a reviewer can find them:

- The entry `commit-recorded` with `moment`, `madeBy`, `commit`, `returnedBy`, `at`, its key order and its refusals;
  the format stays 1.
- A run's round: a first launch or a resume carrying returned work; other resumes continue a round.
- The first round's start comes from the job folder's `start` file and is queued by the first hold that finds it; a
  later round's start and the previous end come from one read in the hold that hands the work back.
- Within a hold: a round's end, then what it handed over, then the next start.
- One ref per commit, `refs/<program>/kept/<ticket branch>/<commit>`, made after the hold in one `update-ref --stdin`,
  dropped after `removeTicket`; a sweep at Hephaestus's start and after a failed keep.
- `meta.json` served with its seal, `version: null`, matched only by its `kept-by-forge` entry.
- `TICKET_STATE_FORMAT_VERSION` 2 without `commit`.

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
5. **A round that ends without a commit.** Options: (a) an end entry with `commit: null`; (b) no end entry. Reading:
   (a). Why: a hook that reads `meta.json` cannot read the log, and a missing end reads like a run still going.
6. **A person's push of every ref.** Options: (a) leave it: `git push --mirror` or a `refs/*` push refspec is the
   person's command; (b) refuse to start while such a refspec is configured. Reading: (a). Why: [166] says forge never
   pushes them, and no ordinary push, fetch or clone moves them.
7. **A commit that cannot be kept.** Options: (a) logged, the flow goes on, kept at the next try; (b) the ticket stalls
   and waits on User, as [162] does for an agent. Reading: (a). Why: the record is for later analysis and no screen
   needs it [131]; stopping a ticket for a ref that the next pass makes costs User a turn for nothing.
8. **Customs and the kept refs.** Options: (a) every ref under `refs/<program>/kept/` exempt from the ref-moves check;
   (b) exempt only the refs forge's records name, read at the check. Reading: (a). Why: (b) needs every sibling
   tracker's records at each check; no gate, landing or launch reads these refs, a worker may not run `update-ref`,
   and a moved ref names its own commit.

## Review

Not reviewed yet.
