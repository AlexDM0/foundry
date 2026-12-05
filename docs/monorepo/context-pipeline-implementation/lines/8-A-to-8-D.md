# Lines from 8.A to 8.D

Paths are from `apps/forge/`. 8.D maps 8.A's record into the contract and Gaia's server.

1. **The record, format 6.** Removed: `mode`, `baseContentHash`, `constitution`, `draft`, `draftRevision`, `edits`,
   `nextNumbers.edit`. Added: `shownStep` (the step User looks at), `leftAt` (when it opened) and `agentNotFound` (`{
   cause, programPath }` or `null`). The steps are `billing`, `research`, `constitution`, `pipeline`, `apply`;
   `readyToContinue` and a question's `step` take `pipeline`. `BoardPipelineMappingUtil.setupRecordOf` still serves the
   contract's old shape (the agent step done with an agent, `design` for `pipeline`, `mode: 'setup'`, `edits: []`,
   `constitution: null`, `draft` the setup draft as a pipeline through `PipelineSetupFacts.draftPipeline`); the page
   types replace it.
2. **What holds back Continue.** `Board.setupContinueHoldOf(setupId, step, billingKeyReadingOf)` answers the hold of a
   step; `ControlContext.billingKeyReadingOf` gives the API key's variable and whether it is set
   (`cli/CommandControlContext.ts`). The refusal is `setup-continue-held` `{ setupId, step, hold }`, the hold one of
   `agent-not-started`, `agent-reading`, `agent-writing`, `agent-proposing`, `questions-open` (`count`),
   `agent-stopped`, `no-agent-program`, `billing-not-chosen`, `api-key-not-set` (`keyVariableName`), `cap-invalid`.
3. **The commands.** `pipeline-setup-start` takes `agent` optional with `agentNotFound`; `pipeline-setup-step` takes
   `move: 'open'` besides `continue`; `gate-profile-start` takes `fromDraft`, which `BoardCommandMappingUtil` sets from
   the contract's `setupId`. The contract's `pipeline-update-start`, `pipeline-agent-advise`,
   `pipeline-constitution-edit`, `pipeline-draft-edit`, `-undo` and `-discard` reach forge raw and are refused
   `setup-mode-retired` (`commandKind`), served as is by `RefusalDocumentUtil`.
4. **The agent beside a board document.** Four kinds: `pipeline-document-agent-start` (`document`, `writes`), `-message`
   (`text`), `-writes` (`writes`) and `-proposal` (`move`: `apply` or `discard`); the draft holds `documentAgent`
   (`jobId`, `document`, `writes`, `proposedEdit` `{ markdown, at }` or `null`). Refusals:
   `pipeline-agent-already-beside-a-document`, `no-pipeline-agent-beside-a-document`, `no-proposed-document-edit`.
5. **A board document's change in the draft** names its kind (`write-board-document`, `copy-instructions`,
   `return-instructions-to-default`) and the row `{ kind: 'board-document', document }`; `PipelineRecordMappingUtil`
   filters those rows out until the contract's row reference takes them. The draft's format is 3.
6. **The setup's draft is the one draft.** `pipeline/draft` serves it with `purpose: 'setup'`; its gates against forge's
   default are what a check runs (`PipelineSetupChecks.touchedGatesOf`), for the statistics' reading in `BoardState.ts`.
7. **The log.** `pipeline-setup-step-opened` (`step`) is new, its monitor category `null` (`MonitorSnapshotAssembly.ts`,
   taken); `pipeline-constitution-set`, `pipeline-draft-edited`, `-undone` and `-discarded` are retired, read and never
   logged.
8. **Files of 8.D taken to keep each commit green**: `BoardPipelineMappingUtil.ts` with its spec,
   `PipelineRecordMappingUtil.ts`, `BoardCommandMappingUtil.ts` and `BoardCommandReadingUtil.ts` with their specs,
   `DraftEditMappingUtil.ts`, `MonitorSnapshotAssembly.ts`, `PipelineFactsAssembly.ts` with its spec and
   `@types/PipelineFacts.ts`, `BoardState.spec.ts` (its main-line texts block removed), `BoardDocumentAssembly.spec.ts`
   with `testing/BoardStateFixture.ts` (the fixture's draft is the setup's, made on version 1),
   `CommandRoute.boardContract.spec.ts` and `CommandRoute.controlContract.spec.ts`.
