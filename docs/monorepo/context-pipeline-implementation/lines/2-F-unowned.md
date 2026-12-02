# Lines from 2.F for files the cut of stage 2 does not give it

Paths are from `apps/forge/`.

1. Specs 2.F changed because the change of its own files broke them, each only where it broke, so that
   `bun run verify:forge` stays green at S2-F as the cut asks: `cli/tickets/TicketCommand.review.spec.ts` and
   `cli/tracking/task/TaskCommand.spec.ts` (the review bar's round is read from the log, and the test verb
   `board-record` is gone from `cli/testing/HephaestusTicketMoves.ts`); `src/services/hephaestus/BuildJobPass.*.spec.ts`
   (`gating`, `mergingMain`, `projectScope`, `retry`, `unreadableFiles`: no `handoff` in a report, no `## Handoff` in a
   body); `cli/hephaestus/HephaestusBuildJob.folderTracker.spec.ts`, `HephaestusBuildJob.integration.spec.ts` and
   `HephaestusDrivePass.pipelineRecord.integration.spec.ts` (no `handoff` in a report);
   `src/domain/tracker-model/AgentQuestions.spec.ts`, `IncidentMoves.spec.ts` and `Playbook.reviewPhase.spec.ts` (specs
   of Board's classes, which 2.F holds in group 1). After review, two more: `src/adapters/log/LogFileIngestion.spec.ts`
   gains a case that reads a stored claim still holding `handoffContradicted`, and the comment of
   `cli/tracking/task/TaskCommand.spec.ts` on the round now names the recorded rounds. Proposed owner: 2.F for these
   changes, which pass with its merge; then as the cut gives each (`cli/tickets/` to 2.D, then 2.E).
2. `src/domain/tracker-model/utils/FailedPassUtil.ts`: its rule is unchanged and holds, but its docblock and the name
   `reviewResumesTheBuilder` say a review that does not hold resumes the builder. Since 2.F, such a review resumes its
   own reviewer, or the builder only when its branch could not be brought up to the target; neither is a failed pass.
   Proposed: rename the flag to say "a review that does not hold, after a build that was built" and reword the docblock.
   Proposed owner: 2.D, alone in group 2.
3. `src/domain/tracker-model/constants/DecisionAndIncidentVocabulary.ts`: `QUESTIONS_SECTION_HEADING` has no reader
   left. Proposed: remove it. Proposed owner: 2.D.
4. `docs/glossary.md` ("Handoff", line 569; "Review round", line 990; the reviewer's role, line 1000; line 461 on the
   handoff cycle), `docs/concepts/ticket-lifecycle.md` (lines 61, 68, 104, 208, 223), `docs/concepts/overview.md`
   (lines 72, 76, 77 and the row of line 209, which names `BuildReport.bodyWithHandoffOf`, gone),
   `docs/operations/runbook.md` (line 346: an answer goes under `## Questions`) and
   `docs/operations/running-a-board.md` ("Questions", line 325): each still says forge writes a `## Handoff`, a
   `## Review <n>` or an answer under `## Questions` into the ticket, or that a review that does not hold resumes the
   builder. They should follow `docs/cli.md` and `.claude/rules/forge.md` as 2.F left them. Proposed owner: 2.E, which
   closes the stage and holds `docs/cli.md` in group 4.
5. `src/services/hephaestus/MonitorSnapshotAssembly.ts` and Gaia: User's answer to a question that outlived its job is
   kept in the log (`decision-answered`, `incident-answered`) and reaches the next agent; it is "shown on the ticket"
   [152] only as far as a client shows those records beside the ticket. No file names the ticket in those records but
   the `decision-opened` or `incident-opened` before them. This part of [152] is open after 2.F. Proposed owners: 2.G
   puts a ticket's answered questions in the contract (the answer, the question and the job kind that asked), and 2.H
   shows them on Gaia's ticket page. The cut of stage 2 should name them as a leftover of 2.F.
6. `src/domain/tracker-model/ReviewBars.ts`, the docblock of `startReviewBar` (line 27): "The round is the caller's to
   count from the ticket's body" is no longer true. Proposed: "The round is the caller's to read from the log
   (`Playbook`), so the Board reads no markdown; it names the bar and is stored on it." Proposed owner: 2.D, alone in
   group 2.
7. `src/services/hephaestus/TargetCatchUps.ts`, the docblock at line 68: "its ticket goes back `in-progress`, as a
   review whose claim did not hold" is no longer true; a claim that does not hold leaves the ticket in review. Proposed:
   "The review ends `does-not-hold` and its ticket goes back `in-progress`: the builder's session is resumed with the
   catch-up kept in the review's job folder, and the return counts in its handoff cycle, which parks the ticket past its
   resumes." Proposed owner: 2.D.
8. `src/services/hephaestus/BuildJobPass.ts`, the file's docblock (line 3): "through the builder, Customs and the gate
   to the Handoff" names a section no longer written. Proposed: "through the builder, Customs and the gate to the
   ticket in review". Proposed owner: 2.D.
