# Lines from 5.D for files its entry in the cut does not name

Paths are from `apps/forge/`. Each change passes with 5.D's merge; no file of `apps/gaia` or `packages/` changed.

1. `src/domain/tracker-model/utils/TicketDocumentStandingUtil.ts`, `TicketDocumentReadingUtil.ts`,
   `TicketDocumentReadinessUtil.ts` with their specs: no plan is out of date and `if-person-approved` reads as `always`
   [163]. They are the document's own utilities, beside `EditedDocumentUtil.ts` in the document agent's row. Proposed
   owner: 5.B, with the document agent's files.
2. `src/adapters/board-document/utils/TicketDocumentsMappingUtil.spec.ts` (5.E's at the time): two cases now read a plan
   written for an older spec as `approved`, with no `outOfDate`, since the standing no longer judges it. Proposed owner:
   5.J, which removes the field with the documents endpoint.
3. `cli/hephaestus/routes/HephaestusRoutes.ticketDocuments.spec.ts`: the effect read through the command route is
   refused `effect-readings-gone`, with a pass serving or none. Proposed owner: 5.J, which removes the endpoint.
4. `src/adapters/utils/HookReturnWordingUtil.ts`: the returned work's message names the file the agent makes, not "the
   plan" (`documentAgentMessageOf`), since a hook's no after the spec or the ticket step returns the work too.
   Proposed owner: 5.B, with `DrivePass.ts` (`lines/5-D-to-5-B.md` item 3).
5. `src/domain/tracker-model/TicketCommits.spec.ts` (5.H's) builds `TicketArtifactMoves` with two arguments; the third,
   the hook wait reader, defaults to none so it needs no change. Proposed owner: none.
6. `src/domain/tracker-model/BoardRecords.ts`: `ticketDocumentsAreUnreadable` returns `false` for a session record with
   `documentsOpened: false`, as `EditedDocumentUtil.editedDocumentsOf` reads it: such a record holds only the sessions
   of files that are no spec or plan, so the ticket has no documents to be unreadable, and its readiness is judged by
   its text (review finding 5.D-C4). Spec: a single-ticket ticket with a `ticket.md` session and an unreadable record
   gets no `spec-unapproved` gap. Proposed owner: 5.B, with 5.D's other lines on the domain.
