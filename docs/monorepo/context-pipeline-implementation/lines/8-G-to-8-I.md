# Lines from 8.G to 8.I

Paths are from `apps/gaia/page/board/` unless they start at `apps/`. 8.G built Billing, Research and Constitution as answer areas with
their models and `.dom.tsx` specs, and the pipeline agent beside a board document in the editor. Each step keeps an interim wrapper
(`setup/BillingStep.tsx`, `ResearchStep.tsx`, `ConstitutionStep.tsx`) so today's router still draws it; 8.I composes the answers in 8.E's
frame and removes the wrappers' own footers, titles and panels.

1. **The steps in the frame.** Each answer takes the frame's question as its title, from one reference: `BILLING_QUESTION`
   (`setup/BillingStepModel.ts`), `RESEARCH_QUESTION` (`setup/ResearchStepModel.ts`), `CONSTITUTION_QUESTION`
   (`setup/ConstitutionStepModel.ts`).
   - Billing: `setup/BillingAnswer.tsx`, `<BillingAnswer facts setup billing={useBillingChoice(facts, setup)} />`. A way to bill is
     saved as it is chosen and a cap once its field is left, so forge's hold reads it. The frame's primary sends
     `BillingStepModel.continueCommandsOf(record, billing.choice, billing.cards)` (the shown choice first while the record holds none),
     disabled while `BillingStepModel.continueIsHeld(setup)`; `billing-not-chosen` is no hold the footer words, since the primary saves
     the shown choice. "Change the agent" opens `views/pipeline/agent/AgentChangeDialog.tsx`.
   - Research: `setup/ResearchAnswer.tsx`, `<ResearchAnswer setup recheckingFindingIds onNotRight />` with `useFindingCorrections(findings)`.
     "Not right" calls `onNotRight(subject)` with `{ findingId, name, chipText: 'About <name>' }`: 8.E's composer shows the chip with
     "Remove About <name>"; once it sends the message with the chip, the frame calls `markCorrectionSent(findingId)`, and the row shows
     "Rechecking" until forge records the finding again (or marks it `needsRecheck`). The interim wrapper shows the chip under the
     conversation only. "Still reading" follows forge's hold `agent-reading`.
   - Constitution: the answer is the editor `SetupConstitutionEditor` of `views/documents/BoardDocumentView.tsx`, which a pipeline view
     cannot import: the board's shell hands it in. `ConstitutionStep` takes it as `editor`; today's router passes none, so the interim
     step draws only its question. Pass `<SetupConstitutionEditor board agentWrites={ConstitutionStepModel.agentWrites(setup)}
     onSelectText followTranscript />` (the shell's `services.followTranscript`, from which the editor reads each comment's chip and state
     in the setup agent's transcript) from `shell/BoardTabViews.tsx`'s `PipelineTabView` through `PipelineView` (see `lines/8-G-unowned.md` item 1).
     `onSelectText` receives `{ line, quote }` of a selection in the constitution: the setup panel's composer shows it as its chip and
     sends the message as a comment, in the format `DocumentAgentPanelModel.commentMessageOf` writes
     (`Comment on line <n>: "<quote>"` and the text after a blank line). That second reader hoists `commentMessageOf` and `commentOf` to
     `page/board/shared/`.
2. **The router.** The interim wrappers keep their current props. Screens and specs that read them: `apps/gaia/page/Screens.visual.spec.ts`
   `SETUP_SCREEN_STATES['Setup step 3, Research']` expects "Step 2 of 5" and "What Example Storefront is made of", which the interim
   Research wrapper still draws for it alone; once the frame draws Research, expect "Did the agent read your repository right?" and drop
   both. `AgentStep*` is still reached by `setup/agent` with no record (8.D's interim); Billing's "Change the agent" no longer needs it, so
   it goes with that route.
3. **The classes**, styled beside their old rules so every commit stays green, to paint at S8-I: in `apps/gaia/page/styles/board/pipeline.css`
   `board-pipeline-billing` (with `data-muted` for no agent program), the research card `board-pipeline-research-layers`, `-layer`,
   `-layer-head`, `-layer-chevron`, `-findings`, `-finding`, `-finding-end`; the old research, script, constitution, setup card and
   sources rules were removed with their components. In `apps/gaia/page/styles/board/documents.css` the agent beside a board document:
   `board-document-agent-state` (`data-look`), `-conversation`, `-messages`, `-message` (`data-user`), `-comment` (`data-state`
   waiting, answering, applied), `-edit`, `-edit-lines`, `-edit-line` (`data-sign`).
4. **Fixtures and artboards.** No shared fixture changed; the specs build each state from today's fixtures: SU1b with
   `record.agentNotFound` and `continueHold: no-agent-program`, SU1c with `billingKey: { isSet: false }` and `api-key-not-set`, SU1d with
   `billing: { mode: 'api', maximumBudgetDollars: 0 }` and `cap-invalid`; SU2b with `continueHold: agent-reading` (and no finding for its
   first moment); SU2c by pressing "Not right"; SU4b with the artifacts' constitution `inDraft: null` and `agentWrites`. The editor's agent
   paints from `PaintedDocumentDraftContext` (`views/documents/DocumentAgentPanel.tsx`) holding a draft whose `artifactAgent` is beside
   the document: ED1, ED4 and ED5 beside Builder's copy, ED8 beside the constitution "Working" under "Ask first" | "Auto-apply" with its
   comments, ED7's proposed edit by `proposedEdit`. `BoardDocumentView`'s `followTranscript` is optional, so `testing/ArtboardScreens.tsx`
   paints as before.
5. **The deviation that goes** from `apps/gaia/docs/design/pipeline.md`, "Deviations from the guidelines": "A board document has no comments
   and no conversation with the pipeline agent yet". **Deviations to list there** (readings in `run-readings.md`, "8.G"): Research has
   five layers, no "Layout" (forge records no layout finding); the setup's Constitution offers no "Ask first" | "Auto-apply" (forge
   refuses the agent beside a document while a setup is open, and the setup's agent writes its draft); a comment is made on a selection in
   Preview and Split's preview, not in Code; beside a board document no "N questions for you" (forge serves that agent no questions) and
   an agent between turns shows no state word.
