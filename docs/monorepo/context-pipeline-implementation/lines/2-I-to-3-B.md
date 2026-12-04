# Lines from 2.I to 3.B

Paths are from `apps/forge/`. 3A cites the code at `59c2d3b3b`; each item says where a name it cites lives at S2-I. The
names 3A sections 3 to 6 cite were searched at S2-I: none is gone, and only the items below moved or changed their
signature. Every other `File.ts:line` of 3A still points at the line it cites.

1. **The document's ready, `markReady`.** It stays `TicketDocuments.markReady(ticketId, document, judges, at)` in
   `src/domain/tracker-model/TicketDocuments.ts` (line 419), with the same name and arguments. What it changes moved:
   the version the agent called ready is `session.readyAtNumber` of the ticket's session record
   (`<data>/artifact-sessions/<number>.json`, `@types/ArtifactSession.ts`), marked changed through
   `BoardRecords.markArtifactSessionChanged`. With the review off it approves the head through the private
   `approveHead(inHand, 'pipeline', judges, at)`, which writes no sign-off entry. The agent's side is the function
   `markReady` of `src/services/control/DocumentAgentControls.ts` (line 119; 3A's `DocumentAgentControls.ts:93` is now
   line 123), which also logs the run's hand-over (item 5).
2. **User's approval of a document, `approve`.** `TicketDocuments.approve(ticketId, document, versionNumber, judges, at)`
   (line 450; 3A's `TicketDocuments.ts:459`). It lost its `constitutionCommit` argument: what a version was made from is
   the hand-over record's `madeFrom` now. User's approval is queued as a `sign-off` entry of the ticket's `meta.json`
   through `TicketArtifactMoves.queueDocumentSignOff`, at the document's approval row
   (`EditedDocumentUtil.APPROVAL_ROW_OF_DOCUMENT`); the entry is written after the change, with the other artifact
   writes. Its caller is `src/services/control/TicketDocumentControls.ts` line 47 (3A's `:54`).
3. **The commit of a "Spec, then plan" ticket, `readyWhenBothApproved`.** Still a private member of `TicketDocuments.ts`
   (line 488), called at the end of `approveHead`, the one path of both approvals (User's `approve` and the pipeline's at
   `markReady`). It calls the `readyDraftTicket` callback that `Board.ts` passes at construction, now line 382 (3A's
   `Board.ts:380`): `new TicketDocuments(this.records, this.ticketArtifactMoves, ...)`, the artifact moves added as the
   second argument. The callback is still `TicketMoves.readyDraftTickets`.
4. **The document agent's turn.** Launch and resume are unchanged: `Jobs.launchOrResumeDocumentAgent` (`Jobs.ts` line
   256, with 3A's lines 261 and 262 where they were) and the Playbook's `documentAgentCandidatesOf` (`Playbook.ts` line
   732). The turn's end is `DocumentAgentSessions.verifyTurnEnds` in `src/services/hephaestus/DocumentAgentSessions.ts`:
   a turn whose snapshot is untouched applies its requests in `applyVerifiedTurn`; a `document ready` there is judged by
   Customs V21 first (`Board.runEndShortfallOf` on the document's row), and while a file of the step is missing or too
   large the ready is refused `document-run-short-of-files` and the job ends `failed`. A ready that passes reaches item
   1. The other moves of 3A's list in `AgentQuestions.ts` moved one line: 3A's `:124` is `:125`, `:130` is `:131`.
5. **The kind of the hand-over record**: `artifact-handed-over`, subject `ticket`, fields `jobId`, `runIdentity`, `rowId`,
   `stored`, `withdrawn` (file names) and `madeFrom` (`{ files: [{ fileName, version }], mainCommit }`, `mainCommit`
   `null` where no start commit is recorded); type `@types/MadeFrom.ts`, field shape `made-from` in
   `constants/LogRecordSchema.ts`, written only through `Board.logArtifactHandOver`. It is written at each `artifact
   hand-over` of a run (`ArtifactControls.ts`) and at each version a document agent's propose or ready writes
   (`DocumentAgentControls.ts`). `MonitorSnapshotAssembly.ts` maps it to no actor. If 3.B's `hook-point-entered` needs a
   run's commit or files, this record holds them; it is not a hold of the ticket and changes no state.
6. **The ticket's text** is `BoardRecords.ticketTextOf(ticketId)`: the current version of the ticket's own document (the
   first Delivers entry of its version's first step, `TicketArtifactMoves.ownDocumentNameOf`) once one is delivered, the
   request until then. `TicketMoves.readinessGapsOfTicket` reads it, with the documents from
   `BoardRecords.editedDocumentsOf`, `'unreadable'` while the session record cannot be read.
7. **`FrozenLogProblems.json`** gained one row, for the `made-from` shape (`run-readings.md`, 2.I). 3.B's retake for its
   two records starts from that table.
