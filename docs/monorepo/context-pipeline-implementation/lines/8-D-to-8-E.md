# Lines from 8.D to 8.E

Paths are from `apps/gaia/`. 8.D serves forge 7.7's setup in Gaia 4.20; these are the page types the frame and the agent's panel read,
and the page files 8.D changed only to keep them compiling, which 8.E now builds to the design.

1. **The five steps.** `BoardSetupStep` (`page/@types/board/BoardVocabulary.ts`) is `billing`, `research`, `constitution`, `pipeline`,
   `apply`; `BoardSetupQuestionStep` is `research`, `constitution`, `pipeline`. Gaia's server maps an earlier forge's `agent` to `billing`
   and `design` to `pipeline` (`VocabularyMapUtil.ts`), so the page never sees either. `PIPELINE_SETUP_STEPS` in
   `views/pipeline/PipelineViewModel.ts` lists the five; `SETUP_STEP_LABELS.pipeline` is still "Pipeline design" and the Billing summary
   names the agent too, the smallest change that kept the resume sentences readable: the design's step name "Pipeline" is 8.E's.
2. **The step left.** `BoardSetupRecordDocument.shownStep` is the step to show and `leftAt` when it was opened (the date of "You left off
   here on <date>."). "Back" and a finished step's link send `{ kind: 'pipeline-setup-step', setupId, step, move: 'open' }`
   (`page/@types/board/BoardCommandDocument.ts`); `continue` is the footer's primary. The router still routes by the route's item, not by
   `shownStep`: routing by it is 8.I's.
3. **The hold.** `BoardPipelineSetupDocument.continueHold` is the hold of the current step's Continue, `null` when nothing holds it and on
   Apply: `{ kind }` for `agent-not-started`, `agent-reading`, `agent-writing`, `agent-proposing`, `agent-stopped`, `no-agent-program`,
   `billing-not-chosen`, `cap-invalid`; `{ kind: 'questions-open', count }`; `{ kind: 'api-key-not-set', keyVariableName }`. The footer
   words each; a finished step shown before the current one holds nothing (its Continue shows the next).
4. **The rail.** Each forge of the fleet document carries `pipeline` (`page/@types/FleetDocument.ts`, `FleetDocumentPipeline`):
   `readingVerdict` and, while a setup is open, `{ mode, currentStep, stepCount }` (5), read from the forge's monitor alone; `null` for a
   forge not read in full, and a dormant forge keeps its last. Every fixture of `page/testing/fixtures/fleet-*.ts` carries `pipeline: null`:
   a forge "Setting up · step 2 of 5" and one "Not set up yet" from it, without `checks-not-set`, are 8.E's (`page/shell/RailModel.ts`).
   `page/testing/ArtboardScreens.tsx`'s two setup screens now say `stepCount: 5`, Research step 2.
5. **Page files 8.D touched for the type change only**: `views/pipeline/PipelineViewModel.ts` (steps, labels, summaries, the agent's
   choice route now Billing's), `agent-panel/PipelineAgentPanelModel.ts` (strips keyed `pipeline`), `setup/ResumeSummaryModel.ts` (no
   agent row), `shell/HeaderModel.spec.ts`, `PipelineViewModel.spec.ts`, `setup/ResumeSummaryModel.spec.ts`,
   `setup/SetupWelcomeModel.spec.ts`, `agent-panel/PipelineAgentPanel.dom.tsx` and `PipelineAgentPanelModel.spec.ts`. The setup start
   before a record (`setup/agent`, `AgentStep` with no record) still starts the setup with the agent: the frame's first screen is yours.
