# 0.C The frozen table of [47]: the plan

The plan of package 0.C (handoff section 7, stage 0). It writes no code. The build of 0.C follows it, and where this
plan and `docs/monorepo/context-pipeline.md` section 2 or the handoff differ, they are right and this file is corrected.
Where section 2 and the handoff differ, section 2 wins.

## 1. What the table holds, and what it leaves out

- [47]: a board with the plan off and no hook is held against a frozen table of what forge does today: the git calls
  and a ticket's status at each point. Its log gains records and loses or changes none.
- [42]: the board of the table is a new board's pipeline: the route "Single ticket", the approval of the ticket on, no
  hook, the Assistant off. The approval of the code (today's merge approval) is off on a new board, and on in two
  variants.
- [163] (B8): the table holds every move but those [124] and [147] change. The handoff's 0.C "Owns" names only the four
  variants of "one ticket" with and without review and merge approval; [163] is wider, and wins.
- Held: the route "one ticket", from `ticket add` to the landing, in four variants, and the four moves off that route
  that today's recorded flows reach and no decision changes: a board with no gate, a red build gate that returns the
  work to the builder ([53] keeps it: "Before the review that is the builder"), a conflict with a moved main line
  resolved by the Airlock agent, and `ticket reopen` back to committed ([163], D17). Held too, as verbs run on the
  same route: `ticket unready`, `ticket abandon`, a pause in the middle of the route, and `merge update` while the
  ticket waits for User's merge after the main line moved, both of its outcomes: `merged` (the main line merged into
  the worktree, `merge-updated` logged, the stale green gated again, the ticket queued again) and `conflicted` (the
  merge aborted, `merge-updated` logged, the ticket out of the queue and back to its agent)
  (`apps/forge/src/services/control/AirlockControls.ts:79`-`:99`). With the main line unmoved the verb only reads that
  the branch descends from the main tip and logs nothing (`AirlockControls.ts:91`), so that path holds none of the
  move. `merge update` is changed by [129], [161] and [163] (B15, D25c, D25d, D25f); [163] (B8) excepts only [124]
  and [147], so it is held, and stage 5 amends it (section 7). Thirteen variants (section 2).
- Not held: the route "spec, then plan". Stages 2 and 5 change it by design (handoff section 7, 0.C).
- Not held, and how (section 5): today's move of a review that does not hold back to the builder [147]; the hand-over
  and the review account [124] (`## Handoff` and `## Review` written into the ticket, the report fields `handoff` and
  `reviewText`, the claim mark `handoffContradicted`).
- Not frozen, a gap against [163] (B8): four moves need a harness the drive does not have (a track board, a session
  that crashes, a job that is lost, a gate that could not run). No spec freezes them today.
  `TicketMoveLegality.spec.ts` holds only the table of legal source statuses (`TicketMoveLegality.ts:8`-`:17`), not
  the status a verb or a failure moves to; no spec freezes their git calls, and under recorded git an added call that
  has an answer passes. They are:
  - an agent that could not run, a crashed session or a lost job: changed by [162] (it stalls the ticket, is logged and
    waits on User, who runs it again);
  - a track's merge to main: its approval changed by [163] (D25e); its delivery and hooks after the merge are today's
    by [163] (D5), and the table's board has no hook;
  - a merge acceptance cleared: changed by [128] and [130] (the accept becomes a sign-off that holds for the code
    signed off);
  - `gate retry`: changed by no decision.

  The table names each under `leftOut`, as `notFrozen`, with the decision that changes it or "none", and the harness
  it lacks. 0.C raises the gap with the orchestrator. A later package that builds the harness adds the variant by an
  amendment that adds its points (section 7); for a move a decision changes, it records today's points before the
  change.

## 2. The variants and how each is driven

| Variant (its key in the table) | Gate | Review phase | Merge approval | Beyond the route |
| --- | --- | --- | --- | --- |
| `one ticket` | `checks`, `true` | off | off | |
| `one ticket, review` | `checks`, `true` | on | off | |
| `one ticket, merge approval` | `checks`, `true` | off | on | |
| `one ticket, review and merge approval` | `checks`, `true` | on | on | |
| `no gate` | `gate none` | off | off | |
| `a red build gate` | `tests`, a red line | off | off | the work returns to the builder |
| `a conflict with the moved main line` | `checks`, `true` | off | off | the main line moves once the ticket is queued; the Airlock agent resolves |
| `ticket reopen` | `checks`, `true` | off | off | after the landing, User's `ticket reopen 001` |
| `ticket unready` | `checks`, `true` | off | off | once the ticket is committed, before the first pass, User's `ticket unready 001` |
| `ticket abandon` | `checks`, `true` | off | off | once the ticket is committed, before the first pass, User's `ticket abandon 001` |
| `a pause` | `checks`, `true` | off | off | once the build job launched, User's `pause`; after one pass that changes nothing, `unpause`; it lands |
| `merge update` | `checks`, `true` | off | on | once the ticket waits for User's merge, the main line moves cleanly (flow stage `main moved`) and, before the next pass, User's `merge update 001`; the stale green is gated again; once the ticket waits again, `merge accept 001` |
| `merge update, conflicted` | `checks`, `true` | off | on | once the ticket waits for User's merge, the main line moves to a conflict (flow stage `branch conflicting with main`) and, before the next pass, User's `merge update 001`; the ticket leaves the queue |

Every variant runs in a default spec on the recorded boundaries, as the cases of
`apps/forge/cli/hephaestus/HephaestusBuildJob.spec.ts` do, and inside
`describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, ...)` as that spec's suites do (`HephaestusBuildJob.spec.ts:381`),
the only skip `apps/forge/architecture/SpecSkips.spec.ts` allows:

- The board: `createInitializedRecordedGitRepository` (`apps/forge/cli/testing/InitializedScratchRepository.ts`) at the
  flow stage `tracker ready` of `apps/forge/src/testing/RecordedGitFlow.ts`; `unpause`; the variant's gate verb. The
  review phase is set by hand in `pipeline.json` as `setReviewPhase` does (`HephaestusBuildJob.spec.ts:158`); merge
  approval by `gate approval merge on`. The Assistant stays off, as on a new board [42]: the drive takes the Assistant
  as an explicit setting (section 6), which this spec passes as off. `HephaestusBuildJob.spec.ts` keeps it on.
- Hephaestus: `createScratchDrivePass` (`apps/forge/src/testing/DrivePassHarness.ts`) over
  `useRecordedTalosStages` (`apps/forge/src/testing/RecordedTalosStages.ts`), driven by the wait of `passUntil`.
- The sessions: `fakeAgentAdapter` (`apps/forge/src/testing/FakeAgentAdapter.ts`). The builder commits in the ticket
  worktree, which enters the flow stage `tree changed`, and reports `built`, as `buildingSession` does. The reviewer
  plays a scenario of its own: it starts, makes no commit and reports the report of `reviewerReportOf`
  (`apps/forge/src/testing/FakeReportingSessions.ts:96`), every claim `holds`. The Airlock agent of the conflict
  variant plays `airlockAgentResolvingTheConflict`, as the frozen flow does.
- Git: `useRecordedGit` (`apps/forge/src/testing/RecordedGit.ts`) answers from the flow stages. A call with no recorded
  answer fails the case and names the call (`apps/forge/src/testing/RecordedBoundariesGuard.ts`).
- User's moves are verbs run through `runCommandLine`: `ticket add --type ticket`, the moves of `fileReadyTicket`
  (`apps/forge/cli/testing/ReadyTicketFiling.ts`), in the merge approval variants `merge accept 001` once the ticket
  waits for User's merge, in `ticket reopen` the reopen once the ticket landed, and in the four verb variants the
  verbs of their row.
- A variant that lands ends when a `job-ended` record with outcome `landed` belongs to a job of ticket 001 (the
  Airlock's merge job, `apps/forge/src/services/hephaestus/AirlockLandings.ts:66`; the build job ends `built`,
  `GateSettlement.ts:147`) and one more pass changes nothing. `a red build gate` ends when the returned work is
  launched again (a second build `job-launched` of ticket 001), or, if today launches none, when one more pass changes
  nothing. `merge update, conflicted` ends the same way: on the next agent `job-launched` of ticket 001, or one pass
  that changes nothing. `ticket reopen`, `ticket unready` and `ticket abandon` end one pass after their verb, once that pass
  changes nothing more. `a pause` and `merge update` end as a variant that lands.

The setup before `ticket add` is outside the capture. It is how the board is configured, not how it behaves, and
stage 1 changes it by design ([144]: no verb writes the applied pipeline directly). The frozen flows of
`HephaestusBuildJob.spec.ts` set up in another order (`unpause` and `fileReadyTicket` in `beforeEach`, `:309`-`:310`,
then the gate verb); the order of the setup is outside the capture.

### Can each variant be driven today?

The harness was read for this, not run. The build runs each variant first, before it takes anything. The frozen flows
named below ran with the Assistant on; with it off, each is to be proven by the first run.

- `one ticket`: probably yes. It is the frozen flow "one gate in every phase" (`HephaestusBuildJob.spec.ts:352`), which
  lands today on the stages `tracker ready`, `worktree made`, `tree changed` and `branch merged`.
- `one ticket, review`: no, not to the landing. A review that holds with no commit of its own makes forge commit the
  round, `commit --allow-empty --no-verify -q -m "Review round 1 of #001: no changes"`
  (`apps/forge/src/services/lifecycle/ReviewOutcome.ts:103`, called at `:200`). No flow stage records that commit or
  the reads after it: the rework diff, the change size, the gate on the new tree, the landing reads and the fast
  forward to the new tip. The existing frozen flow stops at the reviewer's launch for that reason
  (`HephaestusBuildJob.spec.ts:348`). Missing: a flow stage, named `review round committed` here, with the placeholders
  of its commit and tree, and the stage it lands in, `reviewed branch landed`.
- `one ticket, merge approval`: probably yes, to be proven by the first run. With merge approval on, a gated build with
  no review phase moves to `merging-main` before its ticket waits (`apps/forge/src/services/hephaestus/GateSettlement.ts:137`,
  `:209`). The main line has not moved, so the merge-in reads that the branch already descends from the main tip: the
  call `merge-base --is-ancestor <main tip> <ticket tip>` is in the stage `tree changed` (`RecordedGitFlow.ts:238`).
  `merge accept` asks `refs/heads/ticket-001^{tree}` and `merge-tree` (`apps/forge/src/services/control/AirlockControls.ts:47`),
  which the same stage answers. No DrivePass spec has driven this path before, so a call may lack its answer; the guard
  names it.
- `one ticket, review and merge approval`: no, for the review's reason. Past that, the passing review moves to
  `merging-main` (`ReviewOutcome.ts:270`) on the same reads as the variant before.
- `no gate`: probably yes. It is the frozen flow "no gate" (`HephaestusBuildJob.spec.ts:351`), which lands today.
- `a conflict with the moved main line`: probably yes. It is the frozen flow of that name (`HephaestusBuildJob.spec.ts:353`),
  which lands today on the stages `branch conflicting with main` and `conflict resolved`.
- `a red build gate`: to its build job's end, yes: the frozen flow "a red handoff" reaches it. Past it, the launch of the
  returned work may ask git for calls no flow stage answers; the guard names them, and the build records them as for
  the review round.
- `ticket reopen`: to be proven by the first run. No spec drives a reopen after a landing on recorded git; a missing
  answer is named by the guard and recorded.
- `ticket unready`, `ticket abandon`: to be proven by the first run. Each is one verb on a committed ticket with no
  worktree yet; a git call the move makes with no answer is named by the guard and recorded.
- `a pause`: to be proven by the first run. A paused Hephaestus launches nothing new; the pass while paused is
  expected to make the calls of a pass that has nothing to launch.
- `merge update`: to be proven by the first run. `merge update` merges the main line into the ticket worktree in the
  control process with no agent (`AirlockControls.ts:79`-`:92`, `MergeRun.mergeInOnce` over `BranchMerge.ts:mergeIn`):
  `rev-parse` of the worktree's HEAD and of `refs/heads/main`, `merge-base --is-ancestor`, `merge --no-ff`. The drive
  enters the existing flow stage `main moved` (`apps/forge/src/testing/RecordedGitFlow.ts:651`, used by
  `apps/forge/src/services/hephaestus/BoardState.mergeQueue.spec.ts`) once the ticket waits, and runs the verb before any pass, so the Airlock does not
  merge first. The stage's answers (`MOVED_MAIN_MERGE_IN`, `RecordedGitFlow.ts:337`) move it to `main merged in`, whose
  reads (`MERGED_IN_READS`, `:344`) and fast forward (`MERGED_FAST_FORWARD`) carry the regate by `StaleGreenRegates.ts`,
  the wait, `merge accept` and the landing in `merged branch landed`. Calls the control process asks in another place
  or form than the Airlock (the resolve of `refs/heads/main` in the main checkout, `AirlockControls.ts:84`) may lack an
  answer; the guard names them and they are recorded.
- `merge update, conflicted`: to be proven by the first run. The drive enters `branch conflicting with main`
  (`RecordedGitFlow.ts:654`, as the conflict variant does at `HephaestusBuildJob.spec.ts:357`) once the ticket waits,
  then runs the verb before any pass. The merge conflicts (`CONFLICTED_MERGE_IN`), the verb aborts it
  (`undoMergeUpdate`, `AirlockControls.ts:68`-`:72`: `merge --abort`, and a reset when the head moved) and logs
  `merge-updated` with `conflicted`, which takes the ticket out of the queue (`apps/forge/src/domain/tracker-model/MergeQueueMarks.ts:81`). The abort's
  calls and the launch of the agent that takes the ticket back may lack answers; the guard names them and they are
  recorded. `AirlockControls.spec.ts:87`-`:174` holds both outcomes on stubbed reads only.

What 0.C adds so that all thirteen run (test support only; forge's shipping code is not changed):

1. The flow stages above in `RecordedGitFlow.ts`, and any answer the first runs show missing, recorded on a real
   repository by `apps/forge/src/lib/git/RecordedGitAnswers.integration.spec.ts`, with the recording under
   `apps/forge/src/testing/recordings/darwin/` committed. `bun run record src/lib/git/GitProcess.ts` from
   `apps/forge` runs every integration spec that touches the git boundary (`apps/forge/src/testing/RecordBoundary.ts:33`-`:37`,
   `integrationSpecsTouchedBy`), that one among them. The run's machine is darwin; a recording for another OS is listed
   as not finished when `bun run verify` runs on that OS (`CheckRecordingStamps.ts:2`), as for every boundary.
2. The reviewer's scenario over `reviewerReportOf`, which 0.C exports from `FakeReportingSessions.ts`. So 2.F, which owns
   that file in stage 2, takes `reviewText` and `handoffContradicted` out in one place.

## 3. What is captured at each point

A point is a status of the ticket. The case observes after every pass of the wait, once `drivePass.idle()` returned in
`passUntil` and the pass's holds are written, after every verb it runs, and once more when the variant's end holds.
Nothing is read inside a hold: the `afterHoldPhase` hook runs inside the hold's transaction, before the write
(`apps/forge/src/services/hephaestus/DrivePass.ts:503`-`:509`, `:598`), so the stored files there still show the
pass before. When the status observed differs from the last point's, a new point starts. What happened since the last
observation belongs to the point observed now. A status that the ticket holds only within one pass is never observed;
that is the same at every run, and its moves still show in the records.

Each point holds:

- `status`: the ticket's status by name, one of the names of `TicketStatus`
  (`apps/forge/src/domain/tracker-model/@types/Ticket.ts:10`, `abandoned` among them). One function of the spec reads
  it, from the stored ticket's files and never through git. [140] moves the status into the board store; the package
  that does it changes that one function, and the names are compared as they are.
- `gitCalls`: each distinct git call of the point, sorted by its text, as `startGitCallLog`
  (`apps/forge/src/testing/GitCallLog.ts`) logs it: the folder, the arguments, the hook policy, the standard input and
  the ceiling. Distinct and sorted, because the number of passes is the wait's, not forge's
  (`GitCallLog.ts:19`). The order between points is held by the points. Normalised only as the log does today: each
  scratch folder as its placeholder (`<repository>`, `<monitor>`, `<scratch root>`); the replay already gives every
  commit and tree a fixed id (`REPLAYED_OBJECT_IDS`). A git line that Talos runs as a child (the merge of the target
  into the tree, `apps/forge/src/services/hephaestus/MergeIntoTree.ts`) is not a `GitProcess` call. No variant is
  expected to run one: the main line moves only in the conflict variant, after the ticket is queued, where the
  Airlock's merge is a `GitProcess` call, and in the two `merge update` variants, where the control process merges
  through `GitProcess` (`BranchMerge.ts`). If a first run shows one, the build takes it from
  `world.launchOf(folder, instance).argv` and adds it to its point with the same placeholders, never from
  `world.linesRun()`, which keeps only a launch's last argument (`RecordedTalosStages.ts:430`).
- `records`: the records the stored log gained since the last observation, in log order. Each is its `kind`, the names
  of its fields as logged, and the values of its closed fields. A closed field is one whose shape in
  `apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts` is a closed set of names (such as `job-outcome`,
  `review-verdict`, `job-kind`, `job-role`, `gate-phase`, `landing-kind`), or a `text` field with a closed meaning:
  `merge-acceptance-set.state` (`LogRecordSchema.ts:126`), `merge-queued.target` (`:124`, the main line here),
  `merge-updated.target` and `.outcome`, `pipeline-approval-set.approval` and `.state` (`:323`) and
  `ticket-filed.status`. The spec names both lists; the build reads every `text` field of the records the variants log
  and adds each one with a closed meaning to the second. Free text, ids, commits, counts and stamps are not held, and
  neither is any nested value, such as a claim of `review-recorded`.

No path is normalised beyond the folders. A git call on a path that a later stage moves is a changed call, and the
package that moves it amends the table (section 7). A normalised path would hide exactly the change [47] holds.

## 4. The comparison

Per variant, after the base and the amendments are applied (section 7):

- Points: the same number, the same status names in the same order. Else it fails.
- Git calls: per point, the observed set equals the table's. A lost, an added or a changed call fails; a changed call
  is reported as one lost and one added.
- Records: per point, the table's records are found in the observed ones, in order. An observed record matches a
  table's record when its kind is the same, its field names include every field name of the table's record, and each
  closed value the table holds is equal. A field the observed record adds passes; a field it lacks, so a lost or
  renamed one, fails. An observed record that the table lacks is an added record and passes. A lost record, one with a
  changed kind, a lost or renamed field or a changed closed value, or one that moved to another point, fails.

One record added of the same kind as one lost in the same point could hide the loss. The closed values and the field
names make that rare; the plan accepts it.

The comparison is a pure function, `apps/forge/src/testing/FrozenRouteTable.ts`, held by its own spec
`FrozenRouteTable.spec.ts` with one planted case per claim: a lost, an added and a changed git call; a lost point, an
added point and a renamed status; a lost record, a changed kind, a lost field, a renamed field and a changed closed
value, each failing; an added record and an added field, each passing; an amendment applying; a stale amendment
failing; a changed base failing. This is how "Done when" is proven without editing forge.

### The failure messages

Each names the variant, the point's number and status, and the entry:

- `one ticket, review: point 4 (in-review): git call lost: <repository> git merge-tree --write-tree ... [hooks-off]`
- `one ticket, review: point 4 (in-review): git call added: <repository> git update-ref ...`
- `one ticket: point 3 was "in-review", now "reviewed"`, and `one ticket: 6 points frozen, 7 observed`
- `one ticket, merge approval: point 5 (in-review): record lost or changed: merge-acceptance-set {state: accepted}`
- `one ticket: point 2 (in-progress): record lost or changed: job-launched lacks the field kind`
- After the list, the observed points of the variant as JSON, so a retake of the base before 0.C closes, or an
  amendment's `after`, is copied from the failure.

Two more messages, with section 5 and section 7:

- `one ticket, review: the review recorded "does-not-hold", not "released": the table leaves out the move [147] changes,
  so no variant may reach it`
- `amendment 3 (2.C, [75]) no longer applies: one ticket, point 2 (in-progress) holds no git call <before>`
- `the base of FrozenOneTicketRoute.json changed: it is taken once, at <commit>; add an amendment instead`

## 5. What [124] and [147] change, and how it is left out

The exclusion is by what the variants drive and what the table holds. No entry is filtered, so it cannot hide another
change.

- [147]. No variant drives a review that does not hold: the reviewer reports every claim `holds`. Today's move
  (`ReviewOutcome.ts:251`: the job ends `does-not-hold`, the ticket goes back to `in-progress`, the builder is resumed)
  is never reached. A guard of the spec reads the review's verdict from its `review-recorded` record and fails with its
  own message unless it is `released`, so a variant can never drift into that move unseen. The re-review over the
  threshold [147] is not reached either: the review makes no commit, so its rework is 0 lines. The table names both
  under `leftOut`, with [147]. The package that changes the move is 2.F (handoff section 7, 2.F: "The frozen table of
  0.C leaves that move out").
- [124]. The hand-over and the review account are in the ticket's body and in report fields. Neither is held: the body
  is not captured, and a body edit logs no record (`apps/forge/src/domain/tracker-model/TicketEdits.ts:55`, only a
  retitle logs). `handoffContradicted` is a nested value of `review-recorded`'s claims, which the table does not hold;
  the record's own field names do not change. The report fields `handoff` and `reviewText` are inputs of the fake
  sessions: 2.F, which takes them out of `apps/forge/src/adapters/reports/ReportSchemas.ts` and owns
  `FakeReportingSessions.ts` in stage 2 (handoff section 7, 2.F), takes them out of the variants' reports too, and the
  table holds unchanged. 2.D only retakes `FrozenLogProblems.json` for the review record's claim, on 2.F's lines. The
  table names this under `leftOut`, with [124].

## 6. The files, and how the table is taken

- `apps/forge/cli/hephaestus/FrozenOneTicketRoute.json`: the table, beside `FrozenRootTrackerGitCalls.json`.
  Its keys: `takenAt` (the commit), `baseOfTheRun` (`feb77846d`), `retake` (how, in one sentence), `leftOut` (section
  1 and section 5, each entry with its decision, and for `notFrozen` the harness it lacks), `baseDigest` (sha-256 of the
  canonical JSON of `base`), `base` (per variant, its points), `amendments` (section 7, empty when taken).
- `apps/forge/cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts`: the spec, a second suite of the module as the
  conventions name one. Its docblock says what it holds, what it leaves out and how the table is taken.
- `apps/forge/cli/testing/BuildJobDrive.ts`: the drive of a build job that both specs use, out of
  `HephaestusBuildJob.spec.ts`. The functions there run on the spec's module state and on the hooks of `useRecordedGit`
  and `useRecordedTalosStages` (`HephaestusBuildJob.spec.ts:77`, `:84`), so the drive is a factory,
  `createBuildJobDrive({ recordedGit, world, assistant })`, that each spec calls once at module level. It holds the
  case state (`repositoryDirectory`, `ports` with a way to replace them, `monitorFolder`, `hephaestusLog`,
  `buildStates`, `launchRequests`, `afterEachLaunchPlan`, `afterEachHoldPhase`, `sessionStepsOfReportTitle`,
  `jobsNotingStateAssignments`) and a reset that each spec's `beforeEach` calls, up to the flow stage `tracker ready`.
  It takes: `run`, `noteBuildState`, `noteEveryStateAssignmentOf`, `recordBuildStateChanges`,
  `launchCapturingAdapterOf`, `setReviewPhase`, `setAgentSettings`, `turnTheAssistantOn`, `drivePassPlaying` (which
  turns the Assistant on only when `assistant` is on), `passUntil` (with an optional observation after each pass),
  `jobFolderOf`, `loggedEntries`, `firstBuildJobId`, `buildJobEnding`, `builderReport`, `commitInTicketWorktree`,
  `buildingSession`, `resolveConflictInTicketWorktree`, `airlockAgentResolvingTheConflict` and `passUntilLanded`, the
  constants they read (`SPEC_CLOCK`, `RED_TESTS_LINE`, `CLAIMED_GATE_NAMES`), and the reviewer's scenario. The build
  moves any other helper these reach. `HephaestusBuildJob.spec.ts` keeps its own `beforeEach` steps after the reset
  (`unpause`, `fileReadyTicket`) and passes `assistant` on: its cases and its frozen table stay as they are.
- `apps/forge/src/testing/GitCallLog.ts`: gains a way to take the distinct calls since the last take, beside
  `distinctCalls`, which stays.
- `apps/forge/src/testing/FrozenRouteTable.ts` with `FrozenRouteTable.spec.ts`: the comparison and the amendments.
- `apps/forge/src/testing/FakeReportingSessions.ts`: exports `reviewerReportOf`, unchanged.
- `apps/forge/src/testing/RecordedGitFlow.ts`, `apps/forge/src/lib/git/RecordedGitAnswers.integration.spec.ts` and
  the git recording under `apps/forge/src/testing/recordings/darwin/`: the flow stages of section 2.
- `apps/forge/docs/development/architecture-tests-and-testing.md`: names the spec.
- `docs/monorepo/context-pipeline-implementation/README.md`: 0.C's status line.
- `.claude/rules/forge.md` is not 0.C's: in stage 0 it is a hot file of 0.E (handoff section 7, 0.E "Owns"). 0.C hands
  0.E two lines. The rule, beside the one of `FrozenRootTrackerGitCalls.json` ("Trackers in a repository"): a board
  with the plan off and no hook asks git, moves its ticket and logs as `FrozenOneTicketRoute.json` holds, and a change
  is an amendment with its decision. One row in "Deviations": the table is amended, never retaken, because [47] holds
  the base of this run.

Who owns these files. No package of stage 0 names them but the table and its spec (handoff section 7, 0.C "Owns"). So,
before the build starts, the session writes in `docs/monorepo/context-pipeline-implementation/README.md` under stage 0
(0.D, handoff section 7: "the session gives it one ... and writes that in the run's folder") that 0.C owns every file of
the list above but `.claude/rules/forge.md`. The git recording is one of section 7's hot "recordings", which 0.E retakes
last in the stage; 0.C, which merges before 0.E starts, owns it for its own commit only, since its spec cannot pass on a
stale recording. `DrivePassHarness.ts` is unchanged and has no owner in stage 0 (it is 1.E's in stage 1).

Taking the base:

1. The check that forge's shipping code is still the run's base covers the shipping files only, since 0.C's test
   support differs from `feb77846d` once it lands:
   `git diff --quiet feb77846d -- apps/forge packages ':(exclude)*.spec.ts' ':(exclude)apps/forge/src/testing' ':(exclude)apps/forge/cli/testing' ':(exclude)apps/forge/docs' ':(exclude)apps/forge/cli/hephaestus/FrozenOneTicketRoute.json'`.
   It runs on the worktree at the moment the base is taken (step 3), and the table's `takenAt` is the commit that
   worktree stands on.
2. The test support of section 2 lands first, in the same package, and changes no shipping file.
3. From `apps/forge`, with `base` empty: `bun test cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts`. Each
   variant fails and prints its observed points; they are copied into `base`, and the printed digest into
   `baseDigest`. The check of step 1 is run again here and must hold.
4. `bun test --rerun-each 20 cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` is green, so the points do not
   depend on the passes' timing. Then `bun run verify` from the root.

The base is retaken only until 0.C is merged into the run's branch, and only at the same base. After that it is never
retaken: a later run's observation is not today's behaviour.

## 7. Later changes: amendments

A later package that changes, by a decision, what the table holds adds an amendment; it never edits `base`. Each
amendment has: `package`, `decision` (as `[N]`), `reason` (one sentence), `variants` (one or more), `point` (its number
and status), `entry` (`git call`, `record`, `status` or `point`), `before` and `after` (either may be absent, for an
added or a removed entry). A variant renamed where a decision retired the move it was named for is an amendment of
its own: `package`, `decision`, `reason`, `entry` `variant name`, and `before` and `after`, the variant's old and new
names, both required; it names no point and changes none (`FrozenRouteVariantRenaming` in
`apps/forge/src/testing/FrozenRouteTable.ts`). Every amendment before it names the old name, every one after it the
new. The spec applies the amendments to the base in order and compares the result. An amendment whose `before` is not
where it says fails, and a renaming whose `before` names no variant or whose `after` names one already there fails,
so a stale or wrong amendment cannot pass. Hot-file rule (handoff section
7): the frozen tables are taken again by one package, last in the stage; that package writes the stage's amendments,
each naming the package whose change made it.

What counts as what:

- An added record, or a field added to a record, passes with no amendment. That is [47]'s "gains records".
- A lost or changed record, any lost, added or changed git call, and any changed status or point needs an amendment.
- A status is compared by its name. A status that moves to the board store [140] but keeps its name is no change.
- A git call is compared with its arguments as given. A path that moves is a changed call.
- A change of status, or of a record that no decision names, is a change of behaviour [47] forbids: the stage does not
  amend for it; it fixes it or asks User.

What each stage is expected to change, by what is known now. A stage that changes more argues each entry in its
amendment by its decision; a stage listed "none" that fails the spec has found a change of behaviour and fixes it or
asks User.

| Stage | Expected entries | Decisions |
| --- | --- | --- |
| 0.E | None. A root tracker without entities asks git what it asked before. | [139] |
| 1 | None. The variants' setup moves to the draft and Update, outside the capture: `pipeline.json` is gone, so 1.E, which owns `BuildJobDrive.ts` and both build job specs in stage 1 (1.A section 10), sets the review phase and the agents through the draft and the Assistant through the board settings. A record or a field added at a point, such as the pipeline version a committed ticket keeps, passes. | [43], [144] |
| 2 | All thirteen variants. The drive itself changes: with no verb or command kind of its own for the ticket's text [140], `ticket add` files only the ticket's request and writes no version, `ticket edit --append` in `fileReadyTicket` goes, and the Ticket step's agent delivers `ticket.md` (2.A section 8), so the Ticket-phase points (`ticket add` to `committed`) are driven anew. 2.E owns the drive, `ReadyTicketFiling.ts`, the spec and the stage's amendments, with 2.D's line for the status reader (2.A section 12). The amendments hold the new points' git calls and records, each named with [140] or [75]; the base stays as taken. No changed status is expected: the status moves to the board store and keeps its name [140]. The builder reads the constitution by its file path (`apps/forge/src/services/hephaestus/InstructionFiles.ts:74`, `:91`), not through git, so its move changes no git call. A read of a board's copy of an instruction on the main line, if one is added, is an added git call. Not changed by 2.F's work on [124] and [147] (section 5). | [75], [140] |
| 3 | None. With no hook, an empty hook point gives no status of its own; only added records or fields (3.B "Done when"). | [26], [47] |
| 4 | None: no hook in any variant. | |
| 5 | Variants with merge approval: the merge of the main line into the tree before User's merge ends, so its git calls (`merge-base --is-ancestor`, the merged tree's gate reads) and its records go from those points; `merge update` becomes the person's bring-up by an agent, asked, with no re-review and no review round ([129], [161], [163] B15, D25c, D25d, D25f), so the points of both `merge update` variants from the verb on change (the merge, the `merge-updated` record, the regate and, conflicted, the return to the agent); the accept becomes a sign-off of the code, so `merge-acceptance-set` and the accept's prediction may change. At the approval, added reads: the status of forge's worktree of the ticket, for uncommitted changes [168], and the ancestry of the approved commit against the gated one [163] (D24c). All thirteen variants: a read of the ticket's commit at the start and the end of each step that can change the code [131] (B19), and the refs that keep each recorded commit reachable [166], add git calls at the points of the builder, the review and the approval (5.H). | [128], [129], [130], [131], [161], [163], [166], [168] |
| 6 | None. A gate defined once and placed per step [172] names no change to the log. | [172] |
| 8, 9 | None: setup is outside the capture. | [139] |

## 8. Owner, files and size

- Owner: 0.C. Effort medium: the drive exists; the new parts are the review round's recorded stage, the answers the
  new variants show missing, the capture by point and the comparison. Before 0.E.
- New: `FrozenOneTicketRoute.json` (about 220 to 340 KB: thirteen variants of two to ten points, the existing table is
  61 KB for five flows), `HephaestusBuildJob.frozenRoute.spec.ts` (about 300 lines), `BuildJobDrive.ts` (about 300
  lines, most moved), `FrozenRouteTable.ts` (about 160 lines) and its spec (about 220 lines).
- Changed: `HephaestusBuildJob.spec.ts` (about 300 lines out), `GitCallLog.ts` (about 20 lines),
  `FakeReportingSessions.ts` (an export), `RecordedGitFlow.ts` (about 80 lines), `RecordedGitAnswers.integration.spec.ts`
  (about 40 lines), the darwin git recording, `architecture-tests-and-testing.md` (a line), the run's `README.md`.
- Handed to 0.E as lines: the rule and the "Deviations" row of `.claude/rules/forge.md`.
- Not changed: any shipping file of `apps/forge`, `FrozenRootTrackerGitCalls.json`, `DrivePassHarness.ts`.
- Done when: the thirteen variants run on the recorded boundaries with the Assistant off; the spec fails on any changed or
  lost git call, status or record and passes on an added record or field, proven by the planted cases of
  `FrozenRouteTable.spec.ts`; the table says how to retake it and was taken on a worktree whose shipping files of
  `apps/forge` and `packages` equal `feb77846d` (the check of section 6, step 1); `--rerun-each 20` and `bun run
  verify` are green.

## Questions for User

None. What the table holds is settled by [47], [42] and [163] (B8); the rest is the run's mechanics. A stage that would
change a status, or a record no decision names, asks User then (section 7).

## Review

Round 1:

- 0C-D1, major, table holds four happy paths only against [163]'s every move: fixed. Four variants added for the moves
  the recorded flows reach and no decision changes (no gate, a red build gate back to the builder, the Airlock conflict
  with approval off, `ticket reopen`); every other move named under `leftOut` as `heldElsewhere` with its spec. For
  the orchestrator: the handoff's 0.C "Owns" names four variants, narrower than [163].
- 0C-D2, major, stage 2 and 6 rows pre-approve status and gate-record changes: fixed. Stage 2 expects no changed status
  and only the records [140] and [75] name; stage 6 expects none; a change of status or of an unnamed record asks
  User and is not amended.
- 0C-D3, major, an added field reads as a changed field name: fixed. A record matches when it holds every field of the
  table's record; an added field passes, a lost or renamed one fails; planted cases for both.
- 0C-D4, minor, report fields and [147]'s move given to 2.D, not 2.F: fixed. 2.F named for both; 2.D only retakes
  `FrozenLogProblems.json`.
- 0C-D5, minor, stage 5 misses [168], [163] D24c and [131]'s reads: fixed. Added with the reads each needs.
- 0C-D6, minor, stage 2 changes the variants' own drive: fixed. Stage 2's row says the Ticket-phase drive is driven
  anew under [140], held by amendments.
- 0C-D7, minor, status list lacks `abandoned`: fixed. Now "the names of `TicketStatus`".
- 0C-C1, major, reads inside `afterHoldPhase` come before the write: fixed. Observation after each pass's
  `drivePass.idle()`, after each verb and once at the end; the claim about one hold phase restated for one pass.
- 0C-C2, major, the reused drive turns the Assistant on: fixed. The drive takes the Assistant as a setting, off here,
  on in `HephaestusBuildJob.spec.ts`; `one ticket` is now "to be proven by the first run".
- 0C-C3, major, end condition names the build job, which ends `built`: fixed. A variant ends on the `landed`
  `job-ended` of a job of ticket 001 (the Airlock's merge job).
- 0C-C4, major, closed-meaning `text` fields not held: fixed. The spec names a second list of `text` fields with a
  closed meaning, `merge-acceptance-set.state` and `merge-queued.target` among them.
- 0C-C5, major, base check on `apps/forge` breaks once test support lands: fixed. The check covers shipping files
  only, runs when the base is taken, and `takenAt` is that worktree's commit; Done when says the same.
- 0C-C6, major, 0.C changes hot files of 0.E and unowned files: fixed. `.claude/rules/forge.md` handed to 0.E as
  lines; the session records 0.C's other files in README.md before the build, the git recording for 0.C's own commit;
  `DrivePassHarness.ts` unchanged and unowned in stage 0.
- 0C-C7, major, BuildJobDrive's list incomplete and ignores module state: fixed. A factory,
  `createBuildJobDrive({ recordedGit, world, assistant })`, holding the case state and reset, with every function and
  constant it takes.
- 0C-C8, minor, Talos git lines cannot come from `linesRun()`: fixed. No variant is expected to run one; if one does,
  it comes from `world.launchOf(...).argv`.
- 0C-C9, minor, the constitution read through git does not exist: fixed. Dropped from section 3 and stage 2; the
  builder reads it by path (`InstructionFiles.ts:74`, `:91`).
- 0C-C10, minor, a reviewer report already exists: fixed. `reviewerReportOf` of `FakeReportingSessions.ts` is exported
  and used.
- 0C-C11, minor, citations, record command and suite guard: fixed. Lines `:352` and `:348`; the record command runs
  every integration spec of the git boundary; a missing recording is listed on its OS; the suite runs inside
  `describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, ...)`.

Round 2:

- 0C-R1, major, `heldElsewhere` moves are frozen by no spec, and several are changed by decisions: fixed.
  `TicketMoveLegality.spec.ts` holds only source statuses (`TicketMoveLegality.ts:8`-`:17`), so the claim is dropped.
  [163] (B8) excepts only [124] and [147], so a move a decision changes is held and amended, not left out: four verb
  variants added (`ticket unready`, `ticket abandon`, `a pause`, `merge update`, the last amended by stage 5 under
  [129], [161], [163] B15, D25c, D25d, D25f). The four moves the drive cannot reach are `notFrozen` in `leftOut`,
  each with its decision ([162]; [163] D25e for the track merge, D5 confirming today's delivery; [128], [130]; none
  for `gate retry`) and raised with the orchestrator as a gap against B8. Not taken: D5 changes a track's delivery;
  it confirms today's.

Round 3:

- 0C-R2, major, `merge update` variant drives only the no-op of an unmoved main line: fixed. With the main line
  unmoved the verb returns `already-descends` and logs nothing (`AirlockControls.ts:91`, `BranchMerge.ts:74`). The
  variant now enters the flow stage `main moved` once the ticket waits and runs the verb before the next pass, so it
  holds the merge in the worktree, `merge-updated` `merged`, the regate by `StaleGreenRegates.ts`, the second wait and
  the landing on the existing stages `main merged in` and `merged branch landed`. A thirteenth variant,
  `merge update, conflicted`, enters `branch conflicting with main` and holds the abort, `merge-updated` `conflicted`
  and the ticket out of the queue. Section 1, the variant rows, the end conditions, the drivability notes, section 3's
  note on merges, the stage 2 and 5 rows and the counts say so.

Cross-check against 1.A and 2.A:

- CROSS-1, the stage 1 row left the setup's move without an owner, while 1.A removes `pipeline.json`, which the drive
  writes by hand: fixed. 1.E owns the drive in stage 1 and sets up through the draft and the board settings.
- CROSS-2, the stage 2 row had `ticket add` and `ticket ready` give way, while 2.A keeps `ticket add` for filing the
  request and drops only the body's edits: fixed. The row follows 2.A section 8 and names 2.E as the drive's owner.
