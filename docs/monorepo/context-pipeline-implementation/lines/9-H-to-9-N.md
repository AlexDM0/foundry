# Lines from 9.H to 9.N

Paths are from `apps/forge/`.

1. **The closing spec's turn of the Ticket step's agent.** The Ticket step's agent (`ticket-writer`) proposes on `ticket.md` with
   `document propose`; its request is held to its turn end (`HatchInbox.applyPendingRequests`) and applied with the snapshot's commit
   stamped (`HatchInbox.applyTurnEndRequests`, `DocumentAgentSessions.verifyTurnEnds`). In ask-first (the default) the edit waits:
   User applies it with `artifact-session-proposal-apply` on `ticket.md`; in auto-apply it applies at once. The new version is stamped
   `{ kind: 'edit-session', rowId: 'ticket', jobId }` and logged `artifact-handed-over` with no file read and the snapshot's commit. Its
   `document ready` sets the session's `readyAtNumber` and approves nothing; its `document ask` opens an `agent-question` decision of its
   job, whose answer is queued in `ticket.md`'s session. `src/domain/tracker-model/ArtifactSessions.agents.spec.ts` and
   `src/services/control/DocumentAgentControls.spec.ts` hold each move at the Board and the control.
2. **No git or Talos call shape is new.** A file agent's move reads and writes only the board's records; its snapshot is the document
   agent's of 6.P, and its launch, turn and Customs at the turn end are unchanged. The frozen route passed in twenty separate runs at
   9.H's end.
3. **The ticket's record is of format 2.** A recorded flow or fixture that plants a stored `meta.json` with `"formatVersion": 1` now
   reads it as older and holds the ticket; forge's own specs that did were moved to 2
   (`cli/hephaestus/routes/HephaestusRoutes.ticketArtifacts.spec.ts`, `src/services/store/BoardStore.contract.spec.ts`).
4. **A move by hand past Approve the spec** for the closing spec, where it wants one: `ticket move-past-approval <id> --reason <why>`
   at a draft whose spec its agent called ready records `approval-moved-past` on `meta.json` and approves the spec at its head, as
   `src/domain/tracker-model/ApprovalMovesByHand.spec.ts` holds.
5. **`ticket show`'s moves by hand offered, end to end** (review 9.H-D4). The lines are held by
   `cli/tickets/utils/TicketMovesByHandTextUtil.spec.ts` and the Board's `movesByHandOfferedOf` by
   `src/domain/tracker-model/ApprovalMovesByHand.spec.ts`, but no spec runs `ticket show` on a ticket that waits at an
   approval. Where the closing spec stands at Approve the spec, run `ticket show <id>` and expect `moves by hand offered:` with
   `past approve-the-spec: forge ticket move-past-approval <id> --reason "<why>"`.
