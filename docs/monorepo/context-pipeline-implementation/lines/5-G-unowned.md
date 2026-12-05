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
