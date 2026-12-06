# Lines from 6.J to 6.O

Gaia's paths are from `apps/gaia/`. 6.J hands Gaia's shared page files on as below; it changed nothing of a ticket's artifacts page.

1. **The fixture's ticket artifacts.** `page/board/testing/TicketArtifactsFixture.ts`, `TicketApprovalFixture.ts`,
   `CodeApprovalFixture.ts` and the TK screens of `page/testing/ArtboardScreens.tsx` are as 6.F left them: 6.J's screens read
   `pipelineBoardStateOf('view-mode-with-draft')` and add no ticket. `PipelineFixture.ts` gained `drawnGatesDefinitionOf`,
   `DRAWN_GATE_FIGURES` and `gatesBoardStateOf` for the gates' screens, and `renderViewMode` a sixth parameter, the board artifacts'
   relay (`fakeBoardArtifactsClient` of the new `page/board/testing/BoardArtifactsFixture.ts`), so a spec of the Pipeline tab reads them
   with no relay of its own.
2. **The documents tab.** `views/documents/TicketDocumentsView.tsx` hands a route of `documents/board/...` to
   `views/documents/BoardDocumentView.tsx`, the editor of a board document; a ticket's file is opened as before. A ticket's artifact
   past its step still opens read only in the ticket's editor.
3. **The side panels.** The pipeline's three panels are opened through `views/pipeline/panels/PipelineSidePanels.tsx`;
   `useArtifactsPanel` and `ArtifactsPanelButton` are gone. A painted screen opens one with `artifactsPanel`, `boardArtifactsPanel` or
   `gatesPanel`, and the painted record carries `boardArtifacts` (`PipelineRecordReading.ts`).
4. **The shared stylesheets.** `page/styles/board/pipeline.css` gained the Gates panel's matrix, a placed gate's row, "Runs in" and a
   closed Board artifacts row; `documents.css` the board document's crumbs, earlier-version strip, versions menu, the agent's column and
   the foot. Nothing of `artifacts.css` changed.
