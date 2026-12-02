# 3.A The state of a ticket at a hook point: the design note

The design of package 3.A of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 3).
It designs one state for a ticket at a hook point, places the seven hook points on today's flow, and gives the list of
every path that starts a phase, queues a merge, resumes, parks or lands, each with where it checks the state, made by
the search the handoff's entry prescribes. It says what 3.B builds from it and which later package builds each part.
It writes no code.

Decisions: [6], [10], [11], [24], [25], [26], [35], [36], [37], [38], [43], [47], [50], [53], [163] (C2, C8, D5, D23d),
[167], [171], [176]. Authority: `docs/monorepo/context-pipeline.md` section 2 wins over this note, the screens'
specification `apps/gaia/docs/design/pipeline.md` comes next; where this note differs from either, it is wrong and is
corrected. It builds on 1.A's record (`HookPointName`, the run order) and on 2.A's design (the ticket's state in the
board store, `TicketPipelineView`, an artifact's step), which stage 2 built.

The search ran at `59c2d3b3b`, the run's branch after S2-H, the end of stage 2, from which stage 3 is cut. The same
word searches at `d822b89b0` (S2-G, this worktree's base) return the same 59 lines, line for line. The code is cited
at `59c2d3b3b`, paths from `apps/forge/` unless they start with `apps/`.

## 1. The choices, in short

- **One stored state, never a status.** A ticket at a hook point carries a `hookPoint` in its state in the board store
  (`<data>/ticket-states/<number>.json`, 2.A section 3), absent between hook points. Statuses do not change: the frozen
  table of [47] compares them, and 0.C expects stage 3 to change none (`0C-frozen-table-plan.md` section 7).
- **A ticket enters a hook point where the step before it ends, and leaves it where the step after it may start.**
  While there, it keeps the status of the phase the hook point closes. Today one hold ends the step and starts the next
  (handoff 4.1, "Nothing holds a ticket between phases"); 3.B splits that hold's move into the entry (the job's end)
  and the exit (the status into the next phase, the queue, the commit), and the exit is made when the ticket leaves.
- **Two moves, on the Board:** `enterHookPoint` and `leaveHookPoint`. An entry whose list is empty leaves in the same
  change. So with empty lists every path runs through both moves, nothing waits, no pass is added, no record is
  written, and the frozen table holds with no amendment.
- **A ticket that waits leaves only by the Playbook,** through a new step `leave-hook-point`. The Playbook is pure and
  reads the stored state, so a crash between the entry's hold and the leave derives the same step again.
- **Checked at four choke points in the domain,** which refuse with `ticket-at-a-hook-point`: the launch of a job of the
  ticket (`Jobs.launchJob`, `Jobs.launchOrResumeDocumentAgent`), a phase job's move to `running`, the queue
  (`MergeQueueMarks.queueTicketForMerge`), and the moves of `TicketMoves` into the next phase's status. The Airlock's
  lists (`AirlockClaims.mergeCandidatesOf`, `ticketsAwaitingGreenOf`) and the Playbook's facts leave a ticket at a hook
  point out, so no caller asks for a refused move; the refusal is the guard that turns a missed path into a failure
  instead of a skipped hook [11].
- **The list a ticket entered with is the version it entered with** [43]: the state stores the applied version's
  number at entry, and the hooks are read from that version. Nothing of the list is copied.
- **Parking keeps the state.** A held ticket does not leave; when the hold goes, it is still at its hook point.
  Abandoning and reopening clear it.

## 2. The state

```ts
/** `StoredTicketState.hookPoint`: written when the ticket waits at a hook point, removed when it leaves. */
interface TicketAtHookPoint {
  hookPoint:       HookPointName;
  /** The applied version when the ticket entered; its list at this hook point is that version's [43]. Null: none applied. */
  pipelineVersion: number | null;
  enteredAt:       string;
  /** What was handed over, from the build on [24]: the commit, its tree and where it lands. Null in the Ticket phase. */
  handedOver:      HandedOverCode | null;
}

interface HandedOverCode {
  commit: string;
  tree:   string;
  /** The target the entering hold named (`job.target`), which the queue's `merge-queued` record carries. */
  target: string;
}
```

- **Where:** an optional key `hookPoint` of `StoredTicketState`
  (`src/adapters/ticket-states/constants/TicketStateFormat.ts`, `OPTIONAL_KEYS`), written only while set, as every
  optional key there is (`.claude/rules/forge.md`, "Stored files"). The format stays 1; reading 9.1 argues it.
- **Why the board store and not the log:** 2.A section 12 gives 3.B "the ticket's position stored, with since when";
  the state is the board's state of a ticket [78], [140], read by the Board in every hold as the status is. A position
  read back from the log would need every path's records, which is the fragility 2.A section 9 rejects.
- **Why not the list itself:** [43] keeps the list a ticket entered with. Versions are written once and kept while a
  ticket names them (1.A section 3.7), so the number is the list; a copy could disagree with the version a screen shows.
- **What it does not hold:** the hooks that ran and their outcomes, counts and run identities. Those are the log's
  (handoff 3.10, 3.14; 4.D). The exit: it is computed at the leave (section 3, reading 9.4).
- **`handedOver`** is [24]'s "the commit handed over", the version a hook that reads the code runs on, and the tree the
  queue's exit checks the green against. It is read by git in the entering hold (the gate's `treeId`, the review's
  `headTree`), so the leave in a Playbook pass, which reads no git, needs nothing of its own.

The Board's queries: `hookPointOfTicket(ticketId): Readonly<TicketAtHookPoint> | null` and `ticketIsAtAHookPoint`. A
pure util, `HookPointStateUtil` (`src/domain/tracker-model/utils/`), holds the rules: the hook point that follows a
step on the ticket's route, with dormancy from `PipelineRunOrderUtil.hookPointIsDormant` [38]; the hooks entered with;
whether a waiting ticket may leave; and the exit.

**The records.** `hook-point-entered` (`hookPoint`, `pipelineVersion`) and `hook-point-left` (`hookPoint`, `how`:
`passed`, and from 4.D `returned`, from 5.C `moved-past-by-hand`) are logged only when the ticket waits, that is when
the list it entered with is not empty. An empty hook point writes nothing: the audit trail (handoff 3.14) is of hook
runs, and with no hook there is none; it also keeps the frozen table free of amendments. Both are records [47] lets
the log gain.

**The list at a hook point a ticket passed,** which `TicketPipelineView` needs for a hook's Delivers (2.A sections 9,
12): the version of the newest `hook-point-entered` of that hook point; none means the ticket passed it empty, so its
list is empty. At the hook point the ticket is at, the state's version; ahead of it, the applied version.

## 3. The hook points on today's flow

Each row: where the ticket enters (the end of the step before), the status it keeps while there, and the exit, the move
made when it leaves. The exit is today's move at that boundary; with an empty list it follows the entry in the same
change, which is today's behaviour exactly.

| Hook point (1.A `HookPointName`) | Entered where | Status there | Exit when it leaves |
| --- | --- | --- | --- |
| `after-the-spec-or-ticket-step`, "Single ticket" ("after the ticket step" [163] C8) | `TicketMoves.submitDraftTickets`, for each complete draft [35]; `TicketMoves.putBeforeReview` from `Findings.ts`, a ticket a job filed ("whoever filed it" [35]) | `draft` | The submit's own move: `putBeforeReview` where the ticket's version has ticket review on, else `readyDraftTickets` (the commit, which enters `after-the-ticket`) |
| `after-the-spec-or-ticket-step`, "Spec, then plan" | `TicketDocuments.markReady` of the spec | `draft` | With the spec's review on, nothing moves: "Approve the spec" may be given. With it off, forge approves the head, as `markReady` does today |
| `after-the-plan` (dormant on "Single ticket" [38]) | `TicketDocuments.markReady` of the plan | `draft` | As above, for the plan; the approval that leaves both documents approved commits the ticket (`readyWhenBothApproved`), which enters `after-the-ticket` |
| `after-the-ticket` | Every move into `committed`: `readyDraftTickets` (`ticket-committed`) and `applyTicketMove` to `committed` (`ticket reopen`, reading 9.6) | `committed` | Nothing moves: `launch-build` may be derived |
| `after-the-build` | `GateSettlement.settleBuilt`, where the build job ends `built` (called by `settleGate` and, for a build job, `MainMergeRounds.finishMainMerge`) | `in-progress` | `moveTicket` to `in-review` with the branch and commit; where Review is off (so `after-the-review` is dormant), the queue too, while the green is current on the handed-over tree |
| `after-the-review` (dormant while Review is off [38]) | Where a review job ends `reviewed` and today's code queues: `ReviewOutcome.settleReviewPass` (`merge-queued`), `ReviewOutcome.actOnWaiverAnswer` (a grant), `MainMergeRounds.finishMainMerge` for a review job; and a stale green gated green again (`StaleGreenRegates.settleRegate`, reading 9.5) | `in-review` | The queue, while the green is current on the handed-over tree; for a ticket of a track under "You approve the code", then `after-approve-the-code` [171] |
| `after-approve-the-code` ([163] C2; dormant under "Airlock only" [38]) | `MergeQueueMarks.setTicketMergeAccepted` with `true` (`merge-accept`); for a ticket of a track, the queue itself, with no approval before it [171] | `in-review`, queued, accepted | Nothing moves: `mergeCandidatesOf` lists it, and an Airlock may take it [36] |
| `after-the-merge` | Every move into `delivered`: `TicketMoves.releaseTickets` (a landing on the main line, and every ticket of a track that merges to main through `Tracks.deliverTrack`, [163] D5) and `ticket deliver-by-hand` (reading 9.7). Not `Tracks.landTicketOnTrack`: a ticket landed on its track waits for the track [163] D5 | `delivered` | Nothing: it holds no Airlock and nothing blocks there [37] |

What follows from the table:

- **The status at a hook point is the phase's it closes** (reading 9.2). `after-the-build` is the Build phase's last
  row, so `in-progress`; the move to `in-review` is its exit. With a list, a ticket so shows as still in its phase
  while its hooks run, and the inbox never lists a ticket that waits for its hooks as waiting for User's approval [25].
- **The queue is always an exit,** of the hook point before Approve the code: `after-the-review`, or `after-the-build`
  where Review is off. Six of today's seven queue calls become exits (section 5.1). The seventh,
  `StaleGreenRegates.ts:147`, queues a ticket that left that hook point already and found its green not current; it
  stays a plain queue, behind the choke point.
- **Forge's own merge of the main line before User's merge** (`merging-main`, merge approval on) stays inside the job
  until 5.G replaces it [129]: the hook point is entered where the job ends, after it (reading 9.3).
- **The exit is computed when the ticket leaves,** from the hook point, the ticket's route and its version's switches
  for the Ticket phase, and the applied version for the rest, as today's code reads them at the move (reading 9.4).

## 4. Where the state is checked

### 4.1 The four choke points

Each refuses with `BoardRefusal` reason `ticket-at-a-hook-point` (`ticketId`, `hookPoint`, the move), worded in
`OperationRefusalWordingUtil.ts`. A path that reaches one has missed its check; the refusal is its failure, never a
wait User sees.

| Choke point | Refuses, for a ticket at a hook point | Lets through |
| --- | --- | --- |
| `Jobs.launchJob` and `Jobs.launchOrResumeDocumentAgent` (`src/domain/tracker-model/Jobs.ts:117`, `:256`) | Any job whose `ticketIds` hold the ticket | A job with no ticket (intake, the pipeline agent, the Assistant, a constitution commit); from 4.B and 4.C a hook's own run |
| `Jobs.moveJob` to `running` (`Jobs.ts`) | A job of the ticket of kind `build`, `review`, `merge`, `merge-agent` or `document-agent` | Every other move; a hook's run |
| `MergeQueueMarks.queueTicketForMerge` (`MergeQueueMarks.ts:37`) | Every queue | The exit itself, which clears the state before it queues |
| `TicketMoves`: `readyDraftTickets`, `putBeforeReview`, `moveTicket`, `rereviewTicket` and `releaseTickets` into `ready-for-review`, `committed`, `in-review`, `reviewed`, `delivered` (`TicketMoves.ts:64`, `:89`, `:126`, `:201`, `:213`) | A move into the next phase's status | The exit; `abandoned` and `ticket reopen`, which clear the state; `ticket status` set by hand, which clears it with a record (reading 9.6) |

A phase job never runs while its ticket is at a hook point: every entry is at a job's end, and every start is
refused. The one exception the decisions allow is the step before the hook point taking the work back (a return [30],
[53]), which leaves the hook point first (reading 9.8).

### 4.2 The readers, which never ask for a refused move

- **The Playbook** (`Playbook.ts`): `PlaybookFacts` gains each ticket's hook point. `ticketIsHeld` (`:411`) is true for
  a ticket at a hook point, which keeps `candidateOf` (`launch-build`, `launch-review`) from it through
  `launchStepsOf`; `parkStepsOf` (`:598`) and `documentAgentCandidatesOf` (`:732`) leave it out; and a new
  `leaveHookPointStepsOf` derives `{ kind: 'leave-hook-point'; ticketId; how: 'passed' }` for a waiting ticket that is
  not held and whose every hook entered with has passed. `PlaybookMoves.applyPlaybookStep` applies it through
  `leaveHookPoint`. The step comes before the launch steps in `nextStepsOf`, and `launchStepsOf` reads the facts as the
  leave left them, so a ticket that leaves is launched in the same pass, as today.
- **The Airlock's lists** (`AirlockClaims.ts`): `queuedOrAwaitingTicketsOf` (`:160`) leaves out a ticket at a hook
  point, which covers `mergeCandidatesOf` (so `claimAirlock`, `ticketsWaitingForMergeOf` and the forecast's
  `src/services/hephaestus/BoardState.ts:143`) and `ticketsAwaitingGreenOf` (so `StaleGreenRegates` never gates a
  ticket whose hooks run on the commit handed over). An Airlock takes "the earliest accepted ticket whose hooks have
  passed" [36].
- **The offers:** `MoveOffers.ts` offers no `ticket ready`, `ticket-document-approve` or `merge-accept` for a ticket at
  the hook point before that approval.
- **The forecast:** `TicketForecasts.ts` gives a ticket at a hook point the forecast step "at <hook point>", first, so
  `Playbook.forecast.spec.ts` still holds it to the Playbook's own first step (3.B "Done when").
- **What waits on User** (`src/shared/monitor/AttentionEntries.ts`) is not changed in stage 3: no ticket waits there
  with empty lists. 4.D leaves a ticket at a hook point out of the draft and ready-for-review entries and adds the
  waits of [29] and [32].

## 5. The list, made by the search

The search the handoff's entry prescribes, over the shipping files of `apps/forge`: `src`, `cli`, `talos` and the
root's `.ts` files, without specs and without the test support in every `testing/` folder. At the repository root:

```bash
R=59c2d3b3b
S=(apps/forge/src apps/forge/cli apps/forge/talos 'apps/forge/*.ts'
   ':(exclude)*.spec.ts' ':(exclude)*.spec.tsx' ':(exclude)**/testing/**')
git grep -nw queueTicketForMerge $R -- "${S[@]}"                       # 9 lines, 6 files
git grep -nw claimAirlock $R -- "${S[@]}"                              # 4 lines, 3 files
git grep -nw recordMergeLanded $R -- "${S[@]}"                         # 6 lines, 4 files
git grep -nE "'(launch-build|launch-review|launch-document-agent|resume-job|park)'" $R -- "${S[@]}"
                                                                       # 24 lines, 4 files
git grep -nw parkTicket $R -- "${S[@]}"                                # 9 lines, 5 files
git grep -nw PARKED_HOLD_PREFIX $R -- "${S[@]}"                        # 15 lines, 8 files
git grep -nw moveTicket $R -- "${S[@]}"                                # 16 lines, 9 files
git grep -nE "moveTicket\(.*'in-review'" $R -- "${S[@]}"               # 1 line, 1 file
git grep -nw moveTicketStage $R -- "${S[@]}"                           # 0
```

The `launch-*`, `resume-job` and `park` steps are the members of `PlaybookStep` (`@types/PlaybookStep.ts:25`, `:26`,
`:28`, `:41`, `:49`); the union has no other `launch-*`. The test support the exclusion drops holds 17 lines of the word
searches (`src/testing/EveryBoardLogRecord.ts` 12, `src/domain/tracker-model/testing/LifecycleWorld.ts` 3,
`src/testing/GreenQueue.ts` 1, `cli/testing/HephaestusTicketMoves.ts` 1); none is a path of the program.

`moveTicketStage` finds nothing, and `TicketStageRows.ts` is gone: 0.E took the stages of a crossing ticket out [139].
So, as the entry foresees, neither is in the list. Of the entry's checks, `TargetCatchUps.ts` is in it through
`moveTicket` (`:74`), `AirlockAllocation.ts`, `AirlockLandings.ts` and `ConstitutionCommitAirlock.ts` through the
Airlock's two calls, and `Airlocks.ts` only for the parked hold it reads (`:122`).

Every line, by search. "Check" is where the state is checked after 3.B; "3.B" is what changes. A line that only
declares or delegates is named once.

### 5.1 `queueTicketForMerge`: queues a merge

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `src/domain/tracker-model/MergeQueueMarks.ts:37` | The queue: the mark and `merge-queued` | It is a choke point | Refuses at a hook point |
| `src/domain/tracker-model/Board.ts:620`, `:621` | Delegates | Through the choke point | None |
| `src/services/hephaestus/GateSettlement.ts:164` | `settleGate`, Review off: a gated build queued at once | `after-the-build`, entered by `settleBuilt` (`:105`) | The line goes: the queue is the exit of `after-the-build` |
| `src/services/hephaestus/MainMergeRounds.ts:219` | `finishMainMerge`: after forge's merge of the main line, the ticket waits for User's merge | `after-the-build` (a build job, through `settleBuilt`) or `after-the-review` (a review job, entered after its `reviewed` end) | The line goes: the queue is the exit |
| `src/services/lifecycle/ReviewOutcome.ts:194` | `settleReviewPass`, move `merge-queued` with merge approval off | `after-the-review`, entered after `endJob` `reviewed` | The line goes: the queue is the exit |
| `src/services/lifecycle/ReviewOutcome.ts:238` | `actOnWaiverAnswer`: a granted waiver queues | `after-the-review`, entered after `endJob` `reviewed` | The line goes: the queue is the exit |
| `src/services/hephaestus/StaleGreenRegates.ts:107` | `settleRegate`: a queued ticket whose green went stale, gated green again | The hook point before Approve the code, entered again (reading 9.5); `ticketsAwaitingGreenOf` never lists a ticket at a hook point | Enters the hook point; the queue is its exit |
| `src/services/hephaestus/StaleGreenRegates.ts:147` | `settleTicketsAwaitingGreen`: Review off, a current green not queued, after the exit found it stale | The choke point; `ticketsAwaitingGreenOf` leaves out a ticket at a hook point | None: the ticket passed the hook point already |

### 5.2 `claimAirlock`: an Airlock takes a ticket [36]

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `src/domain/tracker-model/AirlockClaims.ts:188` | The claim: re-derives the candidates in its hold, launches the merge job | `mergeCandidatesOf` (`:78`) through `queuedOrAwaitingTicketsOf`; then `Jobs.launchJob` | The candidates leave out a ticket at a hook point |
| `src/domain/tracker-model/Board.ts:763`, `:764` | Delegates | As above | None |
| `src/services/hephaestus/AirlockAllocation.ts:78` | `allocate`: claims the first of the candidates read in an earlier hold | The claim re-derives inside its own hold, so a ticket that entered `after-approve-the-code` between the two holds is refused `merge-candidate-not-queued`, as a ticket that left the queue is today | None |

### 5.3 `recordMergeLanded`: a ticket lands [37]

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `src/domain/tracker-model/AirlockClaims.ts:232` | Logs `merge-landed`; moves nothing | None needed | None |
| `src/domain/tracker-model/Board.ts:785`, `:786` | Delegates | None needed | None |
| `src/services/hephaestus/AirlockLandings.ts:56` | `landOnTheBoard` on a track: `landTicketOnTrack` moves the ticket `reviewed` on its track | No hook point: its hooks after the merge wait for its track [163] D5; its hooks after Approve the code ran before the claim [171] | None |
| `src/services/hephaestus/AirlockLandings.ts:65` | `landOnTheBoard` on the main line: `releaseTickets`, or `deliverTrack` for a track's merge to main | `releaseTickets` enters `after-the-merge` for each delivered ticket, every ticket of the track included [163] D5 | The entry in `releaseTickets` |
| `src/services/hephaestus/ConstitutionCommitAirlock.ts:177` | An Apply's constitution commit lands; no ticket | None: no ticket, no hook point | None |

### 5.4 The steps `launch-*`, `resume-job` and `park` of the Playbook

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `src/domain/tracker-model/@types/PlaybookStep.ts:25`, `:26`, `:28`, `:41`, `:49` | The five members | | Adds `leave-hook-point` |
| `src/domain/tracker-model/Playbook.ts:633`, `:642`, `:651` | `candidateOf`: `launch-review` for `in-review`, `launch-build` for a rebuild and for `committed` | `ticketIsHeld` (`:411`) in `launchStepsOf` (`:750`) | `ticketIsHeld` holds a ticket at a hook point |
| `src/domain/tracker-model/Playbook.ts:741` | `documentAgentCandidatesOf`: the spec's or plan's agent | Its own filter (`:732`) | Leaves out a ticket at a hook point, but for a queued message to the agent of the step before it, which returns the work (reading 9.8) |
| `src/domain/tracker-model/Playbook.ts:762`, `:767` | `await-machine-slot` in place of a launch; the launch's ticket | Follows the launch steps | None |
| `src/domain/tracker-model/Playbook.ts:483` | `resumeStepsOf`: `resume-job` | No phase job exists while its ticket is at a hook point (section 4.1) | None; the choke point of `moveJob` guards it |
| `src/domain/tracker-model/Playbook.ts:557` | `redHandoffStepsOf`: `park` of a job's ticket past its red resumes | The job is live, so its ticket is at no hook point | None |
| `src/domain/tracker-model/Playbook.ts:602`, `:603` | `parkStepsOf`: `park` of an `in-progress` or `in-review` ticket with no job, by failed passes or spent review resumes | A ticket at `after-the-build` is `in-progress` with no job | Leaves out a ticket at a hook point |
| `src/domain/tracker-model/Playbook.ts:819` | `ticketIdsOfStep`: a park's ticket | | None |
| `src/domain/tracker-model/PlaybookMoves.ts:117`, `:121` | Applies `launch-build`, `launch-review` through `Jobs.launchJob` | The choke point | None |
| `src/domain/tracker-model/PlaybookMoves.ts:136` | Applies `resume-job` through `Jobs.moveJob` to `running` | The choke point | None |
| `src/domain/tracker-model/PlaybookMoves.ts:144` | Applies `park`: ends the job, holds `parked:`, opens `parked` | A park keeps the state (section 1) | None |
| `src/domain/tracker-model/PlaybookMoves.ts:160` | Applies `launch-document-agent` through `Jobs.launchOrResumeDocumentAgent` | The choke point | None |

The pattern also finds `src/services/hephaestus/MergedTreeGating.ts:61`, `:106`, `:119`: the local type
`RedMergedTreeSettlement`, whose `'park'` is the Airlock's own park, listed under 5.6.

### 5.5 `parkTicket`: User or an incident parks a ticket

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `cli/tickets/TicketPark.ts:15`, `cli/tickets/TicketMoveSubcommands.ts:19`, `:164` | `ticket park`: sends `ticket-park` | Through the applier | None |
| `src/services/control/IncidentControls.ts:78`, `:80`, `:84` | The applier of `ticket-park` | A park keeps the state | None |
| `src/domain/tracker-model/Board.ts:455`, `:456` | Delegates | | None |
| `src/domain/tracker-model/IncidentMoves.ts:68` | `parkTicket`, through `parkUnder` (`:131`): holds `parked:<kind>`, ends a waiting job, opens `parked` | Keeps the state: a ticket parked at a hook point is still there when the hold is lifted, and the Playbook's leave waits for the hold (`ticketIsHeld`) | None |

### 5.6 `PARKED_HOLD_PREFIX`: the services park a ticket themselves

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `src/domain/tracker-model/constants/DecisionAndIncidentVocabulary.ts:65` | The prefix | | None |
| `src/domain/tracker-model/IncidentMoves.ts:19`, `:139` | `parkUnder`, for `ticket-park` and an incident's default | As 5.5 | None |
| `src/domain/tracker-model/PlaybookMoves.ts:24`, `:147` | The `park` step | As 5.4 | None |
| `src/services/hephaestus/AirlockLandings.ts:8`, `:163` | `settleMovedTarget`: parked after the target moved too often, in the slot | The ticket holds the slot, so it passed every hook point before the merge | None |
| `src/services/hephaestus/Airlocks.ts:9`, `:122` | `advanceTheSlot` reads a parked hold and aborts the slot's merge; moves no ticket into a phase | None needed | None |
| `src/services/hephaestus/MergedTreeGating.ts:9`, `:129` | `abortAndPark`: the merged tree's gate red past the agent's resumes, in the slot | As `AirlockLandings.ts:163` | None |
| `src/services/hephaestus/StaleGreenRegates.ts:11`, `:86` | `returnStaleGreenRed`: a stale green turned red past its ladder | Only a ticket `ticketsAwaitingGreenOf` lists, so at no hook point | None |
| `src/services/hephaestus/UnreadableJobFileIncident.ts:10`, `:33` | Reads the parked hold so an incident does not open again; parks nothing | None needed | None |

### 5.7 `moveTicket`: every move of a status, and the one to `in-review`

| Line | What it does | Check | 3.B |
| --- | --- | --- | --- |
| `src/domain/tracker-model/TicketMoves.ts:64` | The move | A choke point for the moves into the next phase's status | Refuses at a hook point; clears the state on `abandoned`, on `committed` by `ticket reopen` and on `ticket status` |
| `src/domain/tracker-model/Board.ts:371`, `:1290`, `src/domain/tracker-model/Tracks.ts:44` | Delegate, and the hands `Tracks` moves by | | None |
| `src/services/hephaestus/GateSettlement.ts:105` | `settleBuilt`: the build ends `built` and the ticket moves `in-review`: **the one `moveTicket` to `in-review`** | Becomes `enterHookPoint('after-the-build')` | The move becomes the exit of `after-the-build` |
| `src/services/hephaestus/BuildJobPass.ts:205` | A build job prepares: `committed` to `in-progress` | The build was launched through `Jobs.launchJob`, after `after-the-ticket` | None |
| `src/services/hephaestus/TargetCatchUps.ts:74` | `returnToBuilder`: the review's catch-up conflicts or its gate is red; `in-review` back to `in-progress` | A review job is live, so the ticket left `after-the-build` | None |
| `src/services/hephaestus/StaleGreenRegates.ts:91` | `returnStaleGreenRed`, Review off: back to `in-progress` for the builder | Only a ticket `ticketsAwaitingGreenOf` lists | None |
| `src/domain/tracker-model/Tracks.ts:297` | `landTicketOnTrack`: `reviewed` on the track, by the Airlock | As `AirlockLandings.ts:56` | None |
| `src/services/control/TicketByHandControls.ts:38`, `:42`, `:65`, `:66` | `ticket reopen` (to `committed`) and `ticket status` (any status, legality off) | The choke point | Clears the state with `hook-point-left` (reading 9.6); `ticket status` to `in-review` is the only other way into that status |
| `src/services/control/TicketControls.ts:111` | `ticket abandon` | The choke point | Clears the state |
| `src/services/control/TicketControls.ts:135` | `ticket deliver-by-hand` | The choke point | Enters `after-the-merge` (reading 9.7) |

## 6. Paths beyond the search

The prescribed search binds, and section 5 is its list. A wider search finds the other moves of the same kinds, which
the choke points and the entries above must cover; each is listed so a reviewer can see none is missed.

```bash
git grep -nP '\blaunchJob\(' $R -- "${S[@]}"                                            # 15 lines, 8 files
git grep -nP "moveJob\(.*'running'" $R -- "${S[@]}"                                     # 8 lines, 6 files
git grep -nP '\blaunchOrResumeDocumentAgent\(' $R -- "${S[@]}"                          # 2 lines, 2 files
git grep -nP '\b(readyDraftTickets|submitDraftTickets|putBeforeReview|applyTicketMove|rereviewTicket|releaseTickets|landTicketOnTrack|deliverTrack)\(' $R -- "${S[@]}"
                                                                                        # 40 lines, 9 files
git grep -nP '\b(setTicketMergeQueued|setTicketMergeAccepted|recordMergeUpdated)\(' $R -- "${S[@]}"
                                                                                        # 20 lines, 9 files
git grep -nP '\b(unholdTicket|liftInterruptedHold|resumeInterruptedTicket|instructResume[A-Za-z]*)\(' $R -- "${S[@]}"
                                                                                        # 28 lines, 7 files
git grep -nP '\.(markReady|approve)\(' $R -- "${S[@]}"                                  # 2 lines, 2 files
```

| Kind | Paths (beside delegations in `Board.ts`) | Check |
| --- | --- | --- |
| Starts a phase | `PlaybookMoves.ts:118`, `:122`; `AirlockClaims.ts:198` (the merge job); `Jobs.ts:262` (a document agent) | `Jobs.launchJob` |
| Starts work inside a phase already under way | `AirlockAgents.ts:47` (an Airlock agent in a slot); `MainMergeRounds.ts:231` (a conflict re-reviewer in `merging-main`); `TicketClaims.ts:52` (a claim moves `in-progress`) | `Jobs.launchJob`; the ticket holds a job, so it is at no hook point |
| Launches no ticket's job | `AirlockClaims.ts:173` (a constitution commit), `JobControls.ts:154`, `:161`, `:214` (intake, the pipeline agent, a refreshed intake), `PlaybookMoves.ts:131` (the Assistant), `EffectReadings.ts:165` (goes with [169]) | None |
| Resumes a job | `PlaybookMoves.ts:137`; `AgentQuestions.ts:124`, `:185` (an answered question); `Jobs.ts:261` (a waiting document agent); `BuildJobPass.ts:147`, `ChildEvents.ts:130`, `TargetCatchUps.ts:104`, `:126` (a launched job starts) | `Jobs.moveJob` to `running` |
| Lifts a hold | `TicketControls.ts:171` (`ticket unhold`), `IncidentMoves.ts:138`, `AgentQuestions.ts:130`, `ResumeControls.ts:28`, `:32`, `:39`, `:42`, `:43` | None needed: a hold is not the state; a ticket parked at a hook point is still there |
| Moves into the next phase's status | `TicketControls.ts:67`, `:155`, `IntakeCloses.ts:40` (submit); `TicketControls.ts:74` (`ticket ready`); `TicketMoves.ts:177`, `:178`; `Findings.ts:38`, `:53`; `Board.ts:380` (a document approval commits); `TicketByHandControls.ts:32` (`ticket rereview`, which stays `in-review` and lets the Playbook launch a review) | The entries of section 3 and the `TicketMoves` choke point |
| Approves | `DocumentAgentControls.ts:93` (`markReady`), `TicketDocumentControls.ts:54` (`approve`), `AirlockControls.ts:61` (`merge-accept`) | `markReady` enters; `approve` refuses at the hook point before it; `setTicketMergeAccepted` enters `after-approve-the-code` |
| Leaves the queue | `ReviewOutcome.ts:177`, `AirlockLandings.ts:141`, `AirlockSlots.ts:62`, `Airlocks.ts:73`, `MergedTreeGating.ts:128`, `StaleGreenRegates.ts:162`, `MergeQueueMarks.ts:64` (from `AirlockControls.ts:99`) | None needed: leaving the queue starts nothing. Work returned from `after-approve-the-code` leaves it with its acceptance [36], which 4.D builds with this same call |

## 7. What 3.B builds

3.B owns every file section 5 names, and in this stage `Playbook.ts`, `Board.ts` and the log's types (handoff 7). From
this note:

- **The state:** `TicketAtHookPoint` and `HandedOverCode` in `@types/Ticket.ts` beside the state's other fields; the key
  `hookPoint` in `TicketStateFormat.ts`'s `OPTIONAL_KEYS`, its ingestion check and writer in
  `src/adapters/ticket-states/` (`TicketStateFile.ts`), with a stored case of a malformed value; the format stays 1
  (reading 9.1).
- **The moves:** a Board part `HookPointMoves.ts` in `src/domain/tracker-model/` with `enterHookPoint`,
  `leaveHookPoint` and the refusal; `HookPointStateUtil.ts` in `utils/` with the follow, dormancy, list, passing and exit
  rules of sections 2 and 3; `hookPointOfTicket` and `ticketIsAtAHookPoint` on the Board. The list reader
  `hooksAtHookPointOf(pipelineVersion, hookPoint): readonly HookId[]` answers `[]` until 4.A puts hooks in the record,
  and a spec gives it a list. Which hooks have passed is a reader too, answering none until 4.D reads the log.
- **The entries:** the calls of section 3 in `TicketMoves.ts`, `TicketDocuments.ts`, `GateSettlement.ts`,
  `ReviewOutcome.ts`, `MainMergeRounds.ts`, `StaleGreenRegates.ts`, `MergeQueueMarks.ts` and `Tracks.ts` (through
  `releaseTickets`); the six queue calls and the one move to `in-review` replaced by exits (sections 5.1, 5.7).
- **The checks:** the four choke points of section 4.1 in `Jobs.ts`, `MergeQueueMarks.ts`, `TicketMoves.ts`; the
  readers of 4.2 in `Playbook.ts`, `PlaybookMoves.ts`, `@types/PlaybookStep.ts`, `AirlockClaims.ts`, `MoveOffers.ts`,
  `TicketForecasts.ts`; the reason in `BoardRefusal.ts` and its words in `OperationRefusalWordingUtil.ts`.
- **The records:** `hook-point-entered` and `hook-point-left` in `LogRecord.ts` and `LogRecordSchema.ts`, with their
  wording, the frozen log problems retaken with their reason, and `src/testing/EveryBoardLogRecord.ts`.
- **The position** that 2.A section 9 reads: `ArtifactStepUtil.positionOf` takes the hook point, placed by
  `PipelineRunOrderUtil`'s order, and `TicketArtifactMoves.standingOfFile` passes it; `TicketPipelineView` gains
  `hookPoints`, read by section 2's rule (2.A section 12 gives that part to 3.A; 3.B builds it).
- **Done when** (handoff 7, 3.B): the frozen table of 0.C holds with no amendment (no record is written with empty
  lists); no ticket reaches the merge queue or a next phase on a path that does not check the state, held by the
  interleavings spec; `Playbook.forecast.spec.ts` still holds the forecast to the Playbook's first step.
- **Tests:** an interleavings spec per hook point, with a list given by the spec: the ticket waits, and every path of
  sections 5 and 6 that could start, queue, claim or launch is run against it and refused or passes it by; it leaves
  once its hooks have passed and the exit's move follows. A crash spec: a hold that entered with a list, then a fresh
  Board from the stored files derives `leave-hook-point` again and the exit happens once. A choke point spec per
  refusal with its allowed twin. An empty list per hook point, in the same change, against today's records.

## 8. Who builds what

| Part | Package |
| --- | --- |
| The state, its key, the two moves, the util, the choke points, the readers, the entries and exits, the records, the position, the forecast step | 3.B |
| The hooks of each hook point in the record and the draft, so `hooksAtHookPointOf` reads a version's list; a hook's stable `HookId` | 4.A |
| A script hook's and an agent hook's runs while the ticket waits, let through the launch choke point as a hook's own job | 4.B, 4.C |
| The passing rule from the log (each hook's yes, could not run, a move past), once per version [24]; the return that leaves with `how: 'returned'`, the work going to the agent of [53] and leaving the queue with its acceptance after Approve the code [36]; the count per hook and the park at a hook point, which keeps the state; "run again"; what waits on User for a ticket at a hook point; the forecast steps of hooks | 4.D |
| "May change the code": the hook's commits pass the gates again while the ticket stays at its hook point, by the gate run outside a slot that `StaleGreenRegates.ts` uses today (`mergedTreeGateOf` in the hook point's phase: build after the build, review after the review), its green updating `handedOver`, its red returning the work | 4.E |
| A ticket's hook point and its hook runs in the board document; the attention kind of a hook that could not run | 4.F, 4.G |
| A sign-off hook done by you: the ticket halts at its hook point until User signs off [51] | 5.A, 5.B |
| The move past a hook by hand (`how: 'moved-past-by-hand'`, with who and why [12], [29]) | 5.C |
| A person's edit or findings while a ticket is halted at a hook point, the hooks then due again (handoff 3.6) | 5.D |
| The approval of the code by [128] to [130]: `merging-main` goes, so `after-the-review` is entered where the review job ends and Approve the code follows it; a bring-up asked by User returns to the hook point before Approve the code | 5.G |
| Gate steps' `whenAGateFails` on a red at the Airlock and after a stale green | 6.C |

## 9. Readings the run builds

Behaviour no decision settles. User asked for no more questions; each is built as recommended, for the stage's cut to
carry into `run-readings.md`.

1. **The format of the ticket's state.** Options: (a) an optional key `hookPoint`, the format stays 1; (b) a required
   key with `null`, the format rises to 2 and every board's ticket states are refused and set up again [46]. Reading:
   (a). Why: a state without the key means exactly a ticket at no hook point, so nothing stored before 3.B reads
   wrongly; the reader already refuses an unknown key, so a newer file never reads as older. 0.E argued the same for
   `pipeline.json`'s retired keys (`run-readings.md`, 0.E).
2. **The status of a ticket at a hook point.** Options: (a) the status of the phase the hook point closes, the move
   into the next being the exit; (b) the next phase's status at entry, as today's hold moves at once; (c) a status of
   its own. Reading: (a). Why: (c) changes the statuses the frozen table holds and every reader of a status; (b) puts a
   ticket whose hooks run among those waiting for User's approval (`ready-for-review`) and lets the Airlock's lists and
   `candidateOf` see a ticket as ready for the next phase [25], [26]; (a) shows the ticket in the phase whose work is
   being checked, the place the screens draw the hook point (handoff 3.1, "Then [after the build]").
3. **Where `after-the-review` and `after-the-build` sit around forge's merge of the main line** (`merging-main`, merge
   approval on). Options: (a) entered where the job ends, after that merge; (b) entered before it, and the merge made
   on leaving. Reading: (a), until 5.G. Why: the merge is part of today's job and is gated as the job's own; (b) runs
   it outside a job. 5.G removes it [129], [163] (B15), and the hook point then follows the review directly.
4. **The exit when the board changes while a ticket waits.** Options: (a) computed at the leave from the applied version
   (the review phase's switch, who approves the code) and the ticket's version for the Ticket phase; (b) stored at
   entry. Reading: (a). Why: [43] keeps only the list of hooks; today's code reads the review switch at each move
   (`reviewIsSetFor`), so a ticket that leaves after "Run the review phase" was switched behaves as one that reached
   that boundary then. The Ticket phase reads the ticket's own version [176].
5. **A queued ticket whose green went stale and was gated green again** (`StaleGreenRegates.ts:107`, also after `merge
   update`). Options: (a) it enters the hook point before Approve the code again; (b) it is queued again directly.
   Reading: (a). Why: it left the queue and its acceptance [36], and its code or its gates changed, so it passes
   Approve the code again today; [24] then runs only the hooks whose input changed, and [163] D23d holds the same for
   after Approve the code. A re-queue of a ticket whose exit only found its green not current (`:147`) is not a new
   pass and does not enter.
6. **A move by hand on a ticket at a hook point.** Options: (a) `ticket abandon` and `ticket reopen` clear the state
   with `hook-point-left`; `ticket status` set by hand, the override, clears it too and logs who moved it; (b) all
   three refused while the ticket waits; (c) the state kept across them. Reading: (a). Why: abandoning ends the
   ticket; [163] D17 returns a reopened ticket to `committed`, which enters `after-the-ticket` as every commit does,
   and [24] runs there only what changed; `ticket status` is the deliberate override (`checksLegality: false`) that
   repairs a stuck ticket and must not be trapped by a state it cannot see. 5.C's move past a hook is the move by hand
   that keeps the trail [12].
7. **A delivery by hand.** Options: (a) `ticket deliver-by-hand` enters `after-the-merge`; (b) it does not. Reading:
   (a). Why: [37] runs those hooks "when a ticket is delivered", and a notifier or a report to another system should
   not depend on who landed it. Hephaestus runs them at its next pass, as it runs every hook.
8. **The agent of the step before a hook point while the ticket waits.** Options: (a) a queued message of User's to the
   spec's or plan's agent, or findings to the builder, returns the work: the ticket leaves the hook point and the agent
   resumes, and the new version enters again; (b) the agent resumes while the ticket stays at its hook point. Reading:
   (a). Why: one thing at a time [10] and nothing beside the flow at a hook point [6]; [30] and section 6 of the design
   send findings back to the builder and through every later hook point again. In stage 3 no ticket waits, so only the
   rule's spec runs it; 4.D and 5.D build the returns.
9. **Records of an empty hook point.** Options: (a) none: `hook-point-entered` and `hook-point-left` only when the
   ticket waits; (b) both at every pass. Reading: (a). Why: the audit trail is of hook runs (handoff 3.14); seven
   pairs per ticket with no hook add noise to the log, its readers and Gaia's activity, and a person notices nothing in
   stage 3 (handoff 7, stage 3). The position at a passed hook point needs no record: none means it passed empty
   (section 2).
10. **The age of a ticket's position.** Options: (a) only a hook point stores since when (`enteredAt`); a step's age is
    read as stage 2 does, and an approval's from the log (5.B); (b) every move stores the position with since when.
    Reading: (a). Why: 2.A section 12 gives 3.B "the ticket's position stored, with since when"; at a step the status
    and jobs already give the position (`ArtifactStepUtil.positionOf`), and a stored position at every move is the
    mark that one forgotten path makes wrong (2.A section 9).
11. **A ticket of a track at `after-approve-the-code`.** Options: (a) entered at its queue under "You approve the
    code", with no approval before it, and dormant under "Airlock only"; (b) entered under both. Reading: (a). Why:
    [171] runs those hooks for a track's ticket with no approval; [38] makes a hook point whose step is off dormant,
    and under "Airlock only" Approve the code is off for every ticket.

## Review

Not reviewed yet.
