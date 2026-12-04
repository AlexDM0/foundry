# Lines from 5.H to 5.I

Paths are from `apps/forge/`. These are the lines of `5H-commits-of-a-ticket.md` section 8 that need a site of a run,
read with `cut-stage-5.md` section 1's two corrections: `MainMergeRounds.ts` is gone with `merging-main`, so its sites
are the bring-up's files (5.G section 6), and the accept's commit is read in the applier, inside the change (5.G
section 4 step 2). 5.H built the half with no site; what it built is named first, so each line can use it as it is.

## What 5.H built

1. **The entry** `commit-recorded` is in `src/domain/tracker-model/@types/TicketRecord.ts`: `CommitRecordedEntry`
   with `moment`, `madeBy` (`CommitMaker`: `step`, `hook`, `bring-up`, `airlock` with its `part`, `person` with its
   `review`, `by-hand` with its `move`), `commit` (a full object name or null) and `returnedBy`
   (`ReturnedWorkSource`: `row` with its `rowId`, or `customs`). The ingestion refuses a short commit as `not-a-commit`
   and a `by-hand` start on its `moment`. The format stays 1.
2. **The moves** are `src/domain/tracker-model/TicketCommits.ts`: `new TicketCommits(records, ticketArtifactMoves)` and
   `recordCommit(request: CommitRecordRequest, at)`. A start names `returnedBy`, an end passes `null`; a `by-hand`
   maker is accepted on an end only, by its type. A run's moment that the record, as read or as the change queued it,
   holds already is a no-op (keyed by kind, row, part, run identity and round, never the job); a person's start is a
   no-op while the row's last person entry or sign-off of the code is a start, and an end while it is an end. A commit
   that is no full object name (an empty text, a short name) is written as `null`; a tree's name has the same form, so
   the caller keeps it out. A held ticket throws `BoardRefusal` `ticket-record-unusable`.
3. **The refs** are `src/services/artifact-storage/TicketCommitRefs.ts`, on `src/lib/git/KeptCommitRefs.ts`:
   `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`, `KEPT_COMMIT_REFS_ROOT` the root. `writeTracker` keeps
   every commit the change's queued entries name after the hold (commit entries and sign-offs of the code), and drops
   a ticket's refs before its record is removed, at `clear` and at a filing over a leftover record, only for a record
   that names a commit or cannot be read; a record whose drop git refused is not removed, and stays as a leftover the
   next filing of its number drops. Neither throws: `TrackerWritten.commitRefProblems` returns each
   `CommitRefProblem` (`keep`: ticket, commit, git's failure; `drop`: ticket, git's failure).
4. **`meta.json` served**: `FilesForRunRequest.keptByForge?: readonly 'meta.json'[]`. `readFilesForRun` answers it with
   the record's bytes as read at the call, seal included, `version: null`, `keptByForge: true`; `namedFiles` never
   matches it, with `*` or without.
5. **Customs** exempts every ref under `KEPT_COMMIT_REFS_ROOT` in `CustomsRefMovesCheck.foreignRefsMovedOf`.
6. **The recorded git** has the call shapes `KEPT_REFS_*` in `src/testing/RecordedGit.ts`, with the placeholder
   `<ref prefix>`, recorded by `src/lib/git/KeptCommitRefs.integration.spec.ts` into the git recording.

## The lines

7. **`Board.recordCommit(request, at)`** in `Board.ts`, delegating to a `TicketCommits` built beside
   `ticketDocumentRules`, as `TicketDocuments` is: `new TicketCommits(this.records, this.ticketArtifactMoves)`.
8. **The log record `recorded-commit-not-kept`** (`ticketId`, `commit`, `problem`) in `LogRecord.ts` and
   `LogRecordSchema.ts`, worded on output, logged for each `keep` problem of `TrackerWritten.commitRefProblems` by the
   caller of `writeTracker` that drives a run (the drive pass, the Airlock, the control commands). A `drop` problem
   needs a record too, or the same one with no commit; 5.I decides which and words it.
9. **The sweep** at Hephaestus's start and at the pass after a `keep` problem:
   `createTicketCommitRefs({ repositoryDirectory, trackerId }).keepUnkeptCommits(records)`, where `records` is every
   ticket's record that reads `read` (delivered and abandoned tickets included), each as `{ ticketNumber, entries }`,
   and `repositoryDirectory` is `projectLocationOf(workspace.rootDirectory).repositoryRoot`, as `TrackerPipeline.ts`
   passes it. It lists `refs/<program>/kept/<tracker id>/` once and keeps what has no ref at its own commit.
10. **The sites of the runs** (note section 2, section 4.2), each queuing through `Board.recordCommit` in the hold that
    already settles the moment:
    - the builder, the reviewers and their rounds: `GateSettlement.ts` (`settleBuilt`, the red hand-off),
      `ReviewOutcome.ts` (ends from `job-ended.commit`; `actOnWaiverAnswer` at `:222` and `:237` reads the worktree's
      `rev-parse --verify HEAD^{commit}` before the hold, a head it cannot read written as null),
      `BuildJobHold.ts` (a red round's end and the next round's start from one read of the head; a `merge-conflict`
      hand-off is the merge row's null end and `builder-fixes-the-merge`'s start, returned by the merge row, never a
      builder or reviewer round);
    - the first round's start from the job folder's `start` file (`JobLaunch.recordJobStart`), read by the service
      before the transaction, as 2.E reads the hand-over folder, and queued by the first hold that appends for the
      ticket while the round runs (the pass that observes the job, a hand-over relayed mid-run, at the latest the hold
      that ends it), before that hold's own entries;
    - returned work in a new job a new run at round 1, `returnedBy` from `JobResumption.lastEndedPredecessorOf`; a
      replaced job writes no end, and the fresh job carries the replaced job's run identity and round, so its own start
      is the no-op of line 2 (`JobResumption.ts`, `JobLaunch.ts`, `DrivePass.ts`);
    - forge's merges of the main line in Build and Review (`TargetCatchUps.ts`), "Builder fixes the merge", the
      bring-up's rounds (5.G's bring-up files in place of `MainMergeRounds.ts`; a conflict inside a bring-up adds no
      entry), the Airlock's parts and the landing (`AirlockMergeIn.ts`, `AirlockAgents.ts` with its ends at `:160` and
      `:221` read, `MergedTreeGating.ts:100` read as a commit and never the tree, `AirlockLandings.ts` from
      `merge-landed.commit`, `Airlocks.ts`); asked again, the hold that asks queues the ends of the slot's parts, and
      the next take of the slot is a new run;
    - the person's start at Approve the code (the branch's `rev-parse --verify refs/heads/<branch>^{commit}` in the
      main checkout before the hold that logs `code-review-started`) and at a hook done by User (before the hold that
      halts the ticket), `review` counted from the sign-offs of the code whose `approvalRowId` is `approve-the-code`;
      its end is the sign-off of the code, or a `person` end with the branch's commit where the approval or the hook
      ends without one (a move by hand past it, returned work, `ticket abandon`);
    - the order of note section 5.2: the end entry, then its ref (which `writeTracker` makes after the hold), then any
      reset or removal of the branch (the landing's cleanup, the abandon's, 5.G's reset of an abandoned bring-up).
11. **The `by-hand` entries** in `TicketControls.ts`: `ticket abandon --commit` and `ticket deliver-by-hand --commit`
    record a `by-hand` end (`move` `abandoned` or `delivered-by-hand`), and a commit that does not resolve in the
    repository is refused before the change, with its wording in the refusals and `docs/reference/refusals.md`.
12. **`keptByForge` filled** by the callers of `readFilesForRun` from a run's Context or Reads entry `meta.json` (5.A's
    `kept-by-forge` entry): `src/services/hephaestus/RunContextFiles.ts` and `ScriptHookReads.ts`.
13. **`Playbook.ts`** leaves `meta.json` out of the versions a hook reads [135]; `HookRunUtil.readsVersionOf` holds it
    today, and a spec shows a hook that reads only `meta.json` run once per pass through its hook point while the
    record grows.
14. **`ticket show`** prints the ticket's last recorded commit (`TicketReadingSubcommands.ts`): the last
    `commit-recorded` entry with a commit, or the last sign-off of the code where that is later.
    `RecordedCommitUtil.commitsNamedBy` names the commits in the record's order.
15. **The frozen route** (`FrozenOneTicketRoute.json`), named `5.H` with [131] and [166]: an added `update-ref --stdin`
    after each hold that records a commit, a `rev-parse` of the ticket's branch when an approval of the code starts, a
    `for-each-ref` for the sweep at the drive's first point; and their answers in `RecordedGitFlow.ts` and
    `RecordedGitScenarioCalls.ts`.
16. **The end to end case**: a hook that names `meta.json` is launched with the entries written before its start.
17. **The rule file** gains, in `.claude/rules/forge.md`: a ticket's recorded commits are kept under
    `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`, never pushed, dropped with the record, and a keep that
    fails is logged and repaired by the sweep; Customs never counts a kept ref, and a tracker still watches only its own
    refs; `meta.json` reaches a run only through a `kept-by-forge` entry, as stored at the call.
