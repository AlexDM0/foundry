# Lines from 9.N with no owner in the cut

Paths are from `apps/forge/`. Each names the owner it proposes. Each case is one the cut gave 9.N that 9.N did not build; the reason
is in `run-readings.md`, "9.N", "The cases of the cut's list no spec holds". Every one needs flow stages recorded in
`src/lib/git/RecordedGitAnswers.integration.spec.ts` (on the landed constitution through `landedTicketStageOf` in
`src/testing/RecordedGitFlow.ts`, where the case walks after a setup), retaken with `bun run record src/lib/git/GitProcess.ts`. No
package after 9.N in the stage takes a recording, so "the run's backlog" below is the stage's leftovers file at the stage's end.

1. **An agent hook in the end to end** (`stage-4-leftovers.md` items 1 and 2, `lines/4-H-unowned.md` item 1): a hook that says no
   and passes on the next version, one with "May change the code" whose commits pass Build gates again, the worktree hook's
   calls, and an agent hook's environment holding no secret. A setup that proposes an agent hook commits its instructions file
   beside the constitution at Apply (`forge/agents/hook-1.md`, read first at `<main tip>:forge/agents/hook-1.md`), so it needs
   its own Apply stages and the hook's snapshot `sessions/<job>/code` with its Customs calls. Proposed owner: the run's backlog,
   after stage 9.
2. **After-the-merge hooks on a track board** (`stage-4-leftovers.md` item 4): a DrivePass case on a track board; no track
   branch is a recorded flow stage. Proposed owner: the run's backlog.
3. **The approval of the code's cases** (`stage-5-leftovers.md` items 3 and 4, `lines/5-I-unowned.md` item 7): a person's commit
   accepted, the review count over three reviews with one asked again, 5.G's conflict resolved with `resolvedFiles`, a bring-up's
   launch in the crash matrix, 5.I's four crash tests, and the landing after a new sign-off where the main line moved
   (`stage-6-leftovers.md` item 20). Proposed owner: the run's backlog.
4. **A reviewer that fixes its own findings and Approve the code with a bring-up in the closing walk.** The walk's review round
   changes nothing and the main line does not move; the reviewer's commit and the moved main line are stages on the landed
   constitution. The bring-up is held on the main line's first tip by the frozen route's `code bring-up` variants. Proposed
   owner: the run's backlog.
5. **The Ticket step's agent's turn** (`stage-6-leftovers.md` item 17, `lines/6-C-unowned.md` item 1): built in 9.N's review, a case
   of `cli/hephaestus/HephaestusDrivePass.ticketArtifacts.spec.ts` on the flow stage `ticket agent worktree made`. Its turn on the
   landed constitution, in the closing walk, is not: "Spec, then plan" has no Ticket step. No owner is needed.
6. **A constitution changed between a launch and its resume, the [179] draft holding a model for a fixed agent, a main line that
   moved before or during Apply** (`stage-6-leftovers.md` items 18 and 22, `stage-8-leftovers.md` item 8). Proposed owner: the
   run's backlog.
7. **9.J's end to end and crash case** (`lines/9-J-to-9-N.md` items 1 and 2): a second ticket filed under version 2 while the
   first builds needs a second ticket branch in the recorded flow, and the crash case a `gating` ticket of version 1 in
   `src/services/hephaestus/CrashMatrix.spec.ts`. 9.J's own specs hold both at the unit level. Proposed owner: the run's backlog.
8. **The instruction-file scenarios that lost their V11 cases** (`lines/6-A-unowned.md` item 4): `INSTRUCTION_EDIT_IN_THE_MERGE`, which
   no spec entered, is dropped with its recording in 9.N's review; `INSTRUCTION_FILE_COMMITTED`, `MAIN_INSTRUCTION_FILE_MERGED` and
   `OWN_INSTRUCTION_EDIT_AFTER_MERGE` are entered by `Customs.verification.spec.ts`, `Customs.projectScope.spec.ts` and
   `BuildJobPass.projectScope.spec.ts`. No owner is needed. **`artifact-findings-send`'s end to end** (`stage-5-leftovers.md`,
   "Notes"): the closing walk reaches no findings file. Proposed owner: the run's backlog.
9. **`0C-frozen-table-plan.md` section 7** lists an amendment's entry as `git call`, `record`, `status` or `point`; the table now
   also takes `variant name` (`src/testing/FrozenRouteTable.ts`), whose `before` and `after` are the variant's old and new names.
   Proposed owner: 9.C, with the run's last document lines.
10. **Six forge boundaries still have no darwin recording** after 9.N recorded `ToolGuard.ts`, `TrackerIsolation.ts`,
    `TestRunReport.ts` and the test run's own boundaries (`package.json`, `bunfig.toml`, `SharedCaseDeadlinePreload.ts`,
    `CheckRecordingStamps.ts`, `InstalledSystemVersion.ts`, `RecordBoundary.ts`, `RecordedAnswers.ts`, `RecordingStamps.ts`):
    `.platform-probes/`, `agent-progress.ts`, `cli/testing/CliProcess.ts`, `setup.sh`, `setup.ts` and
    `src/shared/ToolRuntimeUtil.ts`. Their specs run the built CLI and the setup script as processes; they are retaken with the
    install recording. Proposed owner: 9.C, which retakes the install recording at the stage's end.
11. **The authorship's and the code change's recorded shapes have no spec that plays them.** `src/testing/RecordedGit.ts` holds
    `AUTHORSHIP_OF_A_COMMIT`, `AUTHORSHIP_UNDER_SHOW_SIGNATURE`, `AUTHORSHIP_OF_AN_UNKNOWN_COMMIT`, `FORK_POINT_OF_A_BRANCH`,
    `COMMITS_SINCE_THE_TARGET`, `FILES_SINCE_THE_TARGET` and `DIFF_SINCE_THE_TARGET`, recorded for `src/lib/git/CommitAuthorship.ts`
    and `src/services/hephaestus/CodeApprovalGitReads.ts`. Play them in `src/services/hephaestus/BoardDocumentVersions.spec.ts`
    (through `BoardDocumentVersions.authorshipOf`, beside its `rev-list` cases, as `lines/9-I-to-9-N.md` item 1 asks) and in a spec
    of `CodeApprovalGitReads.ts`, which has none. A `lib/` spec cannot play them: only a boundary's integration specs there import
    `src/testing/`. Proposed owner: the run's backlog.
