# Lines from 5.M to 5.O

Paths are from `apps/gaia/`.

1. **The approval's page.** `page/board/views/ticket-artifacts/TicketApprovalModel.ts` builds a ticket at an approval and returns `null`
   at `approve-the-code`, whose page is yours; `TicketArtifactsView.tsx` then shows the list. The parts Approve the code reuses:
   `TicketApproval.tsx`'s `ApprovalHeadLine` (the approval over its phase), the head's tag in `TicketHead`, "Also available" through
   `ApprovalEntries` and `FileRow` (Preview, Open, the changes fold), `History` ("Sign-offs on this ticket") and `useShownVersions` for a
   commit that moved while the screen stood open. The code's row of a hook done by User is `codeRowOf` ("The code of the ticket", at the
   commit, signed off with `file: null`).
2. **The reads.** `TicketArtifactsReads.ts` holds the reader context, `useArtifactsRead` (with `keepsLastReading`, so a page read again
   keeps its place) and the painted screen's fields (`fileTexts`, `openedChanges`, `shownVersions`).
3. **The form's lead.** `TicketOverviewModel.ts`'s `waitsForSignOff` is false at Approve the code; give that ticket its own lead.
4. **The fixture and the screens.** `page/board/testing/TicketApprovalFixture.ts` holds the plan's approval in four states; TK1, TK3, TK4
   and TK7 are in `TICKET_ARTIFACTS_SCREENS` with `approval`. `pipeline.css`, `ArtboardScreens.tsx`, `Screens.visual.spec.ts`,
   `PipelineFixture.ts`, `BoardStateFixture.ts`, `ControlCommandSender.ts`, `docs/design/pipeline.md`, the detail panel, the ticket's
   artifacts views, `DetailBoardFixture.ts`, `detail-panel.css` and `artifacts.css` pass to 5.O as the cut's section 3 says.
5. **`movePastOffered`** on a ticket's approval is not drawn on this page; the moves by hand on the ticket are yours.
