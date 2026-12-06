# Lines from 8.D to 8.I

Paths are from `apps/gaia/`.

1. **The router's interim choice** (`views/pipeline/PipelineView.tsx`): a setup step `pipeline` draws today's `DesignStep`, and the
   `agent` step's branch is gone, since no record stands at it; `setup/agent` with no record still draws `AgentStep` with no setup, the
   start of a setup with the agent. Routing the frame and the five steps by `shownStep` replaces both.
2. **The recordings' fixtures.** `hephaestus-fetch-board`'s `board-at-work` is now a second setup at its constitution over the applied
   version 1, its open question holding Continue (`continueHold: questions-open`, `applyRefusal: setup-question-open`), the benchmark of
   the draft's new gate `e2e` in the statistics; `setup-choosing-billing` is a first setup at Billing held `billing-not-chosen`;
   `setup-step-left` shows the research while the setup stands at its constitution. `hephaestus-fetch-supported-forge`'s `not-set-up` is a
   monitor with no pipeline and no record, and `serving-every-contract` a monitor whose setup stands at its research step.
3. **The shared page files 8.D touched for the type change only**: `page/board/testing/PipelineFixture.ts` (five steps, `shownStep`,
   `leftAt`, `agentNotFound`, `continueHold`, `billingKey`, `apply`, the draft's `artifactAgent`), `page/testing/ArtboardScreens.tsx`
   (`stepCount: 5`), `page/Screens.visual.spec.ts` (the onboarding screens' "step 1 of 5" and "step 2 of 5", Billing current),
   `page/testing/PipelineDocumentArtboards.tsx` and its spec (artboard 9 at `setup/pipeline`), `setup/DesignStep.tsx`,
   `DesignStepModel.ts` with their specs, `editing/EditingAside.tsx` (the panel's step `pipeline`).
4. **`.claude/rules/gaia.md`**, rule 10's recordings, names forge 7.7 and the new situations; it passes to 8.I with the file.
