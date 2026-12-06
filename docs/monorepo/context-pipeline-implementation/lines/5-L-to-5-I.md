# Lines from 5.L to 5.I

Paths are from `apps/forge/`. 5.L declared these in the contract and Gaia; the files that make forge send them are the chain's, which
5.C held while 5.L ran, so they go to 5.I, their last owner in stage 5.

1. **The attention kind `sign-off`.** `src/shared/monitor/AttentionEntries.ts`: a ticket at an approval that waits for User's sign-off
   of its files is an entry of kind `sign-off`, keyed `sign-off:<ticket>`, stamp word `waiting since`, label `Open`, its stamp the wait's
   start (`Board.signOffWaitsOf().since` for a hook done by User, the ticket's `updated` for a step of the Ticket phase, as the board
   document's `approval.waitingSince` reads it), opening the ticket. Built in 5.L's reading: it replaces the `hook-wait` entry worded
   "waits for User's sign-off" of a hook done by User; whether ticket review's `review` and a document approval's `draft-ticket` become
   `sign-off` too is 5.I's to judge against Gaia's Tickets view (both open the ticket already). The kind and stamp word exist in
   `MonitorAttentionKind` and `BoardAttentionKind` (forge 7.1); `docs/reference/hephaestus-api.md`'s `attention[]` row says forge 7.1
   still words a hook done by User as `hook-wait`, which this change makes untrue.
2. **The asking job of a question.** `decision-opened` and `incident-opened` (`constants/LogRecordSchema.ts`) name no job, and a
   decision leaves the board when it is answered, so `AnsweredQuestions.ts` names the asking job's kind only while the job is on the
   board. Proposed: log the asking job's id with the opening (optional, as a hephaestus-opened decision has none), so a ticket's answered
   questions name the job kind that asked for as long as the log keeps the job's launch. The frozen log table is retaken with it.
3. **`src/adapters/reports/ReportSchemas.ts`**: `EFFECT_READING_REPORT_SCHEMA`, its title "effect reading report" and its spec cases
   have no reader since 5.B removed the effect reader. Remove them, so no file names the effect reading.
