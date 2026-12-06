# Lines from 9.E to 9.A

Paths are from `apps/forge/` unless they start at `apps/gaia/` or `packages/`. 9.E removed the retired documents, command kinds and
values from the contract, forge's mappers and control, and Gaia; these are the forge internals that removal leaves unread, and the
readings 9.E did not take. Readings are in `run-readings.md`, "9.E".

1. **Refusal codes no path raises.** `command-replaced`, `setup-mode-retired` and `effect-readings-gone` (`src/shared/OperationRefusal.ts`,
   `src/adapters/utils/OperationRefusalWordingUtil.ts` with its `apiEveryDetail` spec, `src/adapters/utils/RefusalDocumentUtil.ts`,
   `docs/reference/refusals.md`): their raisers went with the retired kinds. Remove them with the other refusals no path raises.
2. **`TicketDocuments.ts`'s moves of the removed kinds.** The `ticket-document-*` control kinds (save, comment, approve, effect read,
   turn stop and the rest) are gone from `src/shared/@types/ControlCommand.ts` and `TicketDocumentControls.ts` is deleted; the moves of
   `src/domain/tracker-model/TicketDocuments.ts` and `Board.ts` that only they reached (the document's `approve` with its
   `document-has-open-questions`, among them) have no caller but their specs. The document agent's verbs (`ticket-document-agent-*`)
   stay.
3. **The old pipeline file and its record helpers.** `BoardStore.storedPipelineText` (`src/services/store/BoardStore.ts`,
   `LocalFilesBoardStore.ts`) has no reader but its spec since the board stopped serving the stored pipeline; `if-person-approved` stays
   in `@types/Pipeline.ts`, `src/adapters/pipeline/PipelineFile.ts` and the contract's `BoardVocabulary.ts` (with Gaia's mirror, which
   `BoardVocabulary.parity.spec.ts` holds), read by the old record and the limits' defaults. Remove them with the old record.
4. **The log kinds of the removed commands.** `pipeline-draft-edited`, `-undone` and `-discarded` and the advice and update-start kinds
   (`src/domain/tracker-model/constants/LogRecordSchema.ts`, `src/adapters/utils/LogUtil.ts`, `MonitorSnapshotAssembly.ts`'s activity
   words, `src/domain/tracker-model/utils/PipelineChangeUtil.ts`): no command writes them now; an older log still holds them, so keep
   them readable as long as the log's format reads them.
5. **The job's internal `callBudget`.** The contract serves `boundTurns`; forge's own names (`BuildJobSessions.callBudgetOf`,
   `BuildJobPass.ts`, `AirlockAgents.ts`, `JobLiveFactsReader.ts`, the Assistant brief's `callBudget` placeholder in
   `HephaestusWording.ts` and `resources/templates/AssistantBrief.md`) keep the old word. Rename them to the bound in turns where they
   are not a stored key.
6. **9.H's two leftovers, now unread.** `TicketHookPointFacts.forecastSteps` and `CodeApprovalAssembly.movePastIsOffered`: 9.E's
   `BoardDocumentAssembly.ts` no longer passes the one or reads the other (`lines/9-H-to-9-A.md` items 1 and 2).
7. **9.J's readings of the applied version** (`lines/9-J-to-9-E.md` items 2 to 4), not taken by 9.E: `Board.reviewIsSetFor` with its
   five mirrors (`HookPointMoves.ts`, `PlaybookMoves.ts`, `AirlockClaims.ticketsAwaitingGreenOf`, `AirlockLandings.ts`,
   `TicketForecasts.ts`), `Board.gateRunStampOf(phase)` and `Board.gateWritablePaths()`. Each moves to the ticket's own version as
   that file proposes, in one change with its readers.
8. **`PipelineSetupFacts.draftPipeline`** is gone; `@types/PipelineFacts.ts` keeps only what the board document serves.
9. **`docs/cli.md` and `.claude/rules/forge.md`** name none of the removed kinds now but the history of the setup record's format;
   when 9.A removes the items above, rewrite each sentence that names them.
10. **A removed kind in `HatchInbox.documentAgents.spec.ts`** (`src/services/hephaestus/`, 9.H's file, then 9.A's). The case "asks a
    move outside its three" sends `ticket-document-turn-stop`, which 9.E removed from `ControlCommand.ts`; the Bouncer still refuses it
    `command-not-allowed-for-role`, but only as a kind it does not know. Send a kind a client sends, such as
    `{ kind: 'artifact-session-turn-stop', ticketReference: '4', fileName: 'spec.md' }`, so the case holds a real move outside the three.
