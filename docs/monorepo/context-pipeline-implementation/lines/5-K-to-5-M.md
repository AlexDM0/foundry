# Lines from 5.K to 5.M

Gaia's paths are from `apps/gaia/`.

1. **The editor's entry.** `BoardRouter.artifactEditorRouteOf(ticketId, fileName)` opens any markdown artifact of a ticket in
   the editor (`documents/ticket/<id>/file/<fileName>`); `documentsRouteOf(ticketId, 'spec' | 'plan')` still opens the spec or
   the plan. A ticket's approval's "Open" on a markdown file, and the Artifacts page's "Open" of a markdown file
   (`views/ticket-artifacts/TicketArtifactsModel.ts`, `openActionOf`, today the read-only file page), lead there.
2. **The sign-off in the editor.** `views/documents/ArtifactEditorModel.ts`, `signOffCommandOf`, sends `ticket-document-approve`
   for the spec and the plan, and 5.L's `ticket-sign-off` (`TicketDocumentCommands.signOffOf`, the file at its head's version) for
   any other file, so ED3's "Sign off test-criteria.md" is drawn, locked as `lockReasonOf` says. Once the ticket's page signs off
   through `ticket-sign-off`, send it for the spec and the plan too, and `approveOf` and the page's `ticket-document-approve` can go.
   After a sign-off the bar reads "Signed off by you at `<hash>`" already.
3. **The fixture's artifacts.** `board/testing/TicketDocumentsFixture.ts`: `DOCUMENT_STATES` (the spec of `#004` at its step,
   past it, cleared), `TEST_CRITERIA_STATES` (`test-criteria.md`, made by the hook Test criteria, signed off at `51ab` and at
   `7d02` now, `+2, ~1`; with an edit of the editing agent waiting), `editedFileOf` and `documentsBoardOf`, whose board applies
   Example Storefront's pipeline version 3.
4. **The painted screens.** `ArtboardScreens.tsx` paints ED3 and ED7 in `TICKET_DOCUMENT_SCREENS`; `pipeline.css`,
   `ArtboardScreens.tsx`, `Screens.visual.spec.ts`, `ControlCommandSender.ts` and `docs/design/pipeline.md` pass to 5.M as
   `cut-stage-5.md` section 3 says.
