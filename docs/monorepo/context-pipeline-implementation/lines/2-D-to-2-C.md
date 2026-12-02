# Lines from 2.D to 2.C

Paths are from `apps/forge/`.

1. **Where the launch joins the constitution.** A run's context is still built by
   `src/services/hephaestus/JobTicketDocuments.ts` and the launch facts (`LaunchFacts.ts`), which read the constitution
   through today's sources: 2.D did not move a run's context onto `readFilesForRun` (README, 2.D). When 2.C reads
   `forge/constitution.md` at the main line's commit, join it where `LaunchFacts.ts` fills the instructions today; the
   ticket's files are the storage port's (`BoardStore.reads.ticketArtifacts().readFilesForRun`).
2. **The Customs checks of the ticket's text and documents are gone** (V6 and V18, `ticket-content-changed` and
   `ticket-documents-changed`), with `contentHashAtLaunch` and `documentVersionsAtLaunch` of the job's start; the
   start's format is 2 (`src/adapters/job-start/`). A Customs check of the changed paths under `forge/` goes beside the
   others in `src/services/lifecycle/Customs.ts`; `VerificationCheck` no longer holds `V6` or `V18`.
3. **The shared forge files pass to 2.C at S2-D** with these changes: `Board.ts` (artifact moves, the waiver,
   `ticketRecordReadings`), `BoardRefusal.ts` (`artifact-not-at-its-step`, `artifact-delivered-by-another-row`,
   `ticket-record-unusable`), `OperationRefusalWordingUtil.ts` (their words, `ticket-artifacts-not-written`, the older ticket
   store), `LogRecordSchema.ts` (`ticket-content-restored` retired), `.claude/rules/forge.md` ("Stored files",
   "Tickets") and `docs/cli.md` (the ticket's state). The frozen route of 0.C reads the status from
   `ticket-states/001.json`.
