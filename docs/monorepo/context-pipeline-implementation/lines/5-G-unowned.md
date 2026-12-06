# Lines from 5.G for files its entry in the cut does not name

Paths are from `apps/forge/`. Each item says what 5.G needed of a file it does not own, or what it changed beside its
entry and why, and proposes the owner of the file's next change.

1. 6.C, as the note's section 9 says: in the bring-up's gating (`BringUps.ts`), "Run review gates" and "Run build gates"
   off run no gate, `whenAGateFails.atMostTimes` in place of `LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING`
   (`BringUps.redResumesAreSpent`), and a gate step that halts for you abandons at its first red (reading 6 of the
   note); in `MergedTreeGating.ts`, "Run merge gates" off measures the agents' change with no gate run. Proposed owner:
   6.C.
2. `resources/prompts/RedHandoffMessage.md`: a bring-up's red handoff resumes with this message, which ends "a red
   handoff after the last resume parks the ticket for User"; for a bring-up it abandons the bring-up instead. Word the
   last sentence for both, or give the bring-up a line of its own. Proposed owner: 9.B (`lines/4-H-unowned.md` item 4
   gives the prompt to 9.B).
3. `src/adapters/red-handoff/RedHandoffIngestion.ts`, `src/services/hephaestus/RedHandoff.ts`: the red handoff kind
   `merge-conflict` has no writer since `MainMergeRounds.ts` went; `HephaestusWording.ts` words one stored as "the merge
   of …". Remove the kind with the stored format's next change. Proposed owner: 9.A.
4. `src/services/hephaestus/constants/BuildJobCauses.ts`: `reReviewFailed` has no reader since the conflict re-review
   before User's review went (the Airlock's own cause is in `AirlockCauses.ts`). Proposed owner: 9.A.
5. `docs/glossary.md`: `JobKind` lacks `agent-hook`, `script-hook` and `bring-up`; the job state's sentence on
   `merging-main` goes ("a value the contract still lists, entered by nothing"); the outcomes `brought-up-to-date` and
   `bring-up-abandoned`. Proposed owner: 9.B.
6. `src/services/hephaestus/JobGateRuns.ts`: `gatePhaseOfJob` answers `build` for a bring-up, whose gates run in its
   role's phase; `BuildJobPass.ts` asks `BringUps.gateRunOf` for it instead. Fold the bring-up into `gatePhaseOfJob`
   with the file's next change. Proposed owner: 5.I.
7. `src/services/hephaestus/BuildJobSessions.ts`: `callBudgetOf` gives a bring-up the builder's budget whatever its
   role, which `BringUpToDateMessage.md`'s `{{callBudget}}` names. Proposed owner: 5.I.
8. `src/services/hephaestus/AirlockAgentHistory.ts` (review 5.G-C4): `homeWorkerScopeOf` takes the role of
   `JobResumption.lastWorkerOf`, which now counts a `merge-agent` whose slot was given up keeping the branch, a conflict
   re-reviewer included. Once 5.I writes `CODE_ASKED_AGAIN_CAUSE`, the next Airlock of such a ticket would launch its
   resolving agent in the role `conflict-re-reviewer`. Give the home scope the role of the worker that agent stood in
   for, or `reviewer` (`builder` with no review step) where the agent was a conflict re-reviewer. Proposed owner: 5.I.
9. `src/domain/tracker-model/JobControls.ts` (review 5.G-C5): `requestJobStop` ends a job in a state with no session
   (`interrupted`, `launching`, `preparing`, `awaiting-answer`) at once, `stopped` with `STOPPED_BY_USER_CAUSE`. For a
   `bring-up` that waits on a red handoff, User's stop then ends it `stopped`, not `bring-up-abandoned`
   (`stopped-by-user`): its branch is never reset (`BringUps.abandonedBringUpsAwaitingResetOf`) and the standing reads
   it as stalled, against reading "User's stop and a session past its budget" (`run-readings.md`, 5.G). End a
   sessionless bring-up `bring-up-abandoned` with cause `stopped-by-user`, and decide whether its ticket is held, where
   the stop of a bring-up is wired. Proposed owner: 5.B.
10. **The note review's late lines** (`lines/5-G-to-5-B.md` items 15 and 16, `lines/5-G-to-5-I.md` item 6) were
    written after 5.B and 5.I were merged, so neither took them. Item 15 is not built: 5.B built "the code last"
    (`code-approval-files-not-signed-off`, `run-readings.md`, 5.B), so at Approve the code no one control signs all
    that are still open [80]: `ticket sign-off --all` leaves the code out, and `code approve`, the spec's one primary
    "Approve the code", is refused while a file is open. Items 16 and 6 are built only in part [182]:
    `CodeApprovalMoves.approve` refuses a held ticket and the Playbook launches no bring-up for it, but
    `reviewAsItIs`, `askBringUp` and `abandonStalledBringUp` do not refuse it, the Playbook's `start-code-review`
    does not pass over it, `AirlockClaims.mergeCandidatesOf` does not leave it out, and the sweep
    (`StaleGreenRegates.askAgainWhereTheBranchMoved`) asks its code again while it is held. The owners of these files
    after stage 5 (`cut-stage-9.md` section 3) are merged already: 9.H for `CodeApprovalMoves.ts`, 9.Q for
    `Playbook.ts`, 9.J for `AirlockClaims.ts` and `StaleGreenRegates.ts`, each with 9.A after it. Proposed owner:
    stage 9's close, which writes `stage-9-leftovers.md` and gives each item its owner.
