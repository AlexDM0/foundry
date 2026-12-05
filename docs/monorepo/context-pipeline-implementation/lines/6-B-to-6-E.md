# Lines from 6.B to 6.E

Paths are from `apps/forge/`. The types are in `src/domain/tracker-model/@types/Pipeline.ts` and
`src/domain/tracker-model/@types/PipelineDraftEdit.ts`; the definition's format is 10.

1. **The agent steps' fields to map.** Every agent step: `context: StepContextEntry[]` (`{ kind: 'delivered-file',
   fileName }` or `{ kind: 'constitution' }`, never `kept-by-forge`). `ticketPhase.spec`, `ticket`, `plan`
   (`DocumentAgentStep`): `turnsUntilFirstDelivery`, a whole number of at least 1, 75 by default. `ticketPhase.plan`
   (`PlanAgentStep`): `howThePlanIsMade`, `'the-planner-works-alone' | 'in-a-conversation-with-you'`, the second by
   default. `buildPhase.builder` (`BuilderStep`): `boundTurns`, 150. `reviewPhase.reviewer` and `reReview`
   (`ReviewerStep`): `boundTurns`, 75, and `readsTheCode`, true. A bound over 200 is stored; the dialog's warning is
   Gaia's (6.F).
2. **The gate steps' fields to map.** `buildPhase.buildGates` and `reviewPhase.reviewGates` (`SwitchableGateStep`):
   `enabled`, true. `mergePhase.airlockMerge`: `runMergeGates`, true, and no `enabled`. Every gate step:
   `whenAGateFails`, `{ kind: 'returns-the-work', atMostTimes }` (2 by default, at least 1) or `{ kind: 'halts-for-you' }`.
   `GateStep` still names what every gate step holds, so the mapper's `gateStepOf` takes all three.
3. **The edits.** `save-agent-step` takes optional `context`, `turnsUntilFirstDelivery` (Spec, Ticket, Plan),
   `howThePlanIsMade` (Plan), `boundTurns` (Builder, Reviewer, Re-review) and `readsTheCode` (Reviewer, Re-review); an
   absent one keeps the stored value, one sent to a step that does not hold it is refused
   `draft-edit-field-not-of-its-step` with its `field`. `save-gate-step` takes an optional `whenAGateFails` (a
   `returns-the-work` sent with no count reads as 2). `set-step-switch` takes `build-gates`, `review-gates` and
   `airlock-merge` beside the approvals (Airlock merge's sets `runMergeGates`). `DraftEditPayloadSchemas.ts` reads all of
   them.
4. **The narrowing to take out.** `src/adapters/board-commands/utils/BoardCommandReadingUtil.ts` (6.E's) gained
   `editIsOfTheContract`, which refuses a gate step's `set-step-switch` as malformed while the contract's
   `SwitchableApprovalStepKeyDocument` has no gate step. Widen the contract's `set-step-switch` and remove the guard.
5. **The problems at rows.** New field paths under a step's record: `context[<n>]` and `context[<n>].fileName`,
   `turnsUntilFirstDelivery`, `howThePlanIsMade`, `boundTurns`, `readsTheCode`, `enabled`, `runMergeGates`,
   `whenAGateFails` and `whenAGateFails.atMostTimes`. `reads-what-nothing-earlier-delivers` now also names an agent
   step's Context entry (at "Update pipeline"); `delivery-still-read` may name any reader: a step's `context`, an
   approval's lists, an agent hook's `context`, a script hook's `reads`, a hook done by User's lists. A new problem code,
   `not-a-git-object-name`, is the version's and the draft's.
6. **The place of a refusal raised inside an edit** (`lines/5-E-unowned.md` item 2, `stage-5-leftovers.md` item 11).
   `PipelineDefinitionEditUtil.definitionAfterEdit` no longer throws `delivery-still-read` or `moved-after-its-sign-off`:
   it returns them as `problem` beside the definition it made, and the draft's moves throw them. For
   `CommandRoute.editedDefinitionOf`, fold the command's edits with
   `PipelineDefinitionEditUtil.uncheckedDefinitionAfterEdits(base, identifiersIssued, edits)`, where the base is the
   open draft's definition and counters, else the applied version's, else `PipelineDefinitionUtil.defaultDefinitionOf()`
   with `NO_IDENTIFIERS_ISSUED` (as `PipelineDraftMoves.workingDefinition` reads them); it stops at the first refused
   edit, so the refusal's path indexes into what it returns. `PipelineDraftControls.steps.spec.ts` holds both cases
   (a builder's save that leaves a hook's file undelivered, and a move of that hook) placed at `{ kind: 'hook', hookId }`.
7. **A refusal of `pipeline-update` with its place.** "Update pipeline" refuses with `pipeline-draft-refused` and a
   problem whose field is a path into the stored draft (a step's Context entry, a hook's, an approval's). The route
   places only a refused `pipeline-edit` or check (`CommandRoute.ts`, `draftEditRefusedAnswerOf`), so a refused
   `pipeline-update` comes with no place; answer it as `draftEditRefusedAnswerOf` does, placing it with
   `PipelineDraftRefusalMappingUtil.placeOf(detail, () => board.pipelineDraft()?.definition ?? null)`. The spec shows the
   place: `{ row: { kind: 'step', stepKey: 'builder' }, field: 'context[4]' }`.
8. **The formats.** The version's `formatVersion` is 10 and carries `boardDocumentsCommit` (null until 6.D); the draft's
   `formatVersion` is 2 with `boardDocumentChanges` and `leftDialogs` (empty until 6.D). Map them when 6.K serves the
   board documents; the route recording and Gaia's recordings hold format 9 and are retaken by 6.E.
9. **Specs of 6.E's changed to stay green.** `src/adapters/board-document/utils/PipelineRecordMappingUtil.spec.ts`
   compares the mapped definition with `definitionTheContractCarries`, the definition without the new fields of items 1
   and 2; remove the helper once the mapper carries them. `cli/hephaestus/routes/HephaestusRoutes.pipelineRecord.spec.ts`
   writes its malformed version at format 10, so it stays malformed rather than older.
