# Lines from 9.G for files no later package of stage 9 owns

Paths are from `apps/gaia/`.

1. **The design documents' pointers to the visual pass** (proposed owner: 9.P, which closes the by-eye pass). `docs/design/README.md`
   (lines 26 and 27) and `docs/design/screens.md` (lines 548 and 549, the onboarding's `SETUP_SCREENS`) name
   `page/testing/ArtboardScreens.tsx` and `page/Screens.visual.spec.ts` for every screen; the pipeline's, the setup's and the board
   documents' screens are painted from `page/testing/PipelineArtboards.tsx` by `page/PipelineScreens.visual.spec.ts` since 9.G, which
   rewrote `.claude/rules/gaia.md` rule 12 to say so.
