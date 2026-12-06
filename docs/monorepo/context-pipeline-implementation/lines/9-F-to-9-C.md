# Lines from 9.F to 9.C

1. **`.claude/rules/gaia.md`, rule 7** ("The server binds `127.0.0.1` only"): checked at C9, true. It names the artifact frame beside
   the diagram frame as the second frame with a policy of its own, a sandbox with scripts and no origin of its own that loads what an
   HTML artifact shows over https and refuses every connection, form, frame and worker (decision 165), as
   `apps/gaia/page/board/views/ticket-artifacts/ArtifactFrame.tsx` (`ARTIFACT_FRAME_SANDBOX`) and
   `apps/gaia/src/shared/utils/ArtifactFramePolicyUtil.ts` build it. No change, unless 9.E or 9.A changes the frame.
2. **`.claude/rules/gaia.md`, rule 10** ("Colour lives only in tokens"): checked at C9, true. It names the two argued exceptions under
   4.5:1 that `apps/gaia/architecture/StyleContract.spec.ts` holds by name: white on the primary button (3.31:1 light, 3.86:1 dark,
   decision 171) and the count pill (decision 98). The dark link `#ff914c`, the third colour deviation `apps/gaia/docs/design/pipeline.md`
   lists, keeps the 4.5:1 floor, so the rule needs no third exception. No change.
