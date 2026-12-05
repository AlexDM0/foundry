# Lines from 9.G for files no later package of stage 9 owns

Paths are from `apps/gaia/`.

1. **The design documents' pointers to the visual pass** (proposed owner: 9.P, which closes the by-eye pass). `docs/design/README.md`
   (lines 26 and 27) and `docs/design/screens.md` (lines 548 and 549, the onboarding's `SETUP_SCREENS`) name
   `page/testing/ArtboardScreens.tsx` and `page/Screens.visual.spec.ts` for every screen; the pipeline's, the setup's and the board
   documents' screens are painted from `page/testing/PipelineArtboards.tsx` by `page/PipelineScreens.visual.spec.ts` since 9.G, which
   rewrote `.claude/rules/gaia.md` rule 12 to say so.
2. **`docs/design/board.md`, the old flow's sections** (proposed owner: 9.P; 9.F owns the file at C9 and makes it true against C9's code,
   where the flow still stands). Its section "The pipeline flow: what a node opens" describes the removed flow and names its removed files
   (`flow/PipelineFlowModel.ts`, `flow/StepCard.tsx`, `gates/GateRow.tsx`, `dialogs/PipelineDialogs.tsx`, `dialogs/GateDialog.dom.tsx`);
   "The pipeline artboards and their fixtures" lists the removed fixtures `A3`, `A4`, `A5` ("The flow goes live", now `view-mode`), `A6`,
   `A6b`, `A7` and the `flow-…` and `profile-…` ones, and names `A2-question-open` as its example, removed with its last reader; and
   "Flint in a strip's slot" names the removed `agent-panel/AgentStrip.tsx`. Remove the flow's section, list the fixtures
   `page/board/testing/PipelineFixture.ts` holds since 9.G (`lines/9-G-to-9-D.md` item 6), and name the strips that draw the slot now.
