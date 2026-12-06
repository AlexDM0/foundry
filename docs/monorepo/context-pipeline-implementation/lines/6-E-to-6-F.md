# Lines from 6.E to 6.F

Gaia's paths are from `apps/gaia/`. The page types are in `page/@types/board/BoardPipelineRecordDocuments.ts`; Gaia 4.16 relays
forge 7.3.

1. **The page types of an agent step.** Every agent step carries `context`, a list of `BoardStepContextEntryDocument`
   (`{ kind: 'delivered-file', fileName }` with the exact text of an earlier Delivers entry, or `{ kind: 'constitution' }`;
   never a file the forge keeps). Spec and Ticket are `BoardDocumentAgentStepDocument` with `turnsUntilFirstDelivery`; Plan is
   `BoardPlanAgentStepDocument`, which adds `howThePlanIsMade` (`BoardHowThePlanIsMadeDocument`, `the-planner-works-alone` or
   `in-a-conversation-with-you`). Builder is `BoardBuilderStepDocument` with `boundTurns`; Reviewer and Re-review are
   `BoardReviewerStepDocument` with `boundTurns` and `readsTheCode` ("A snapshot of the code"), Re-review also `thresholdLines`.
   The forge's defaults: 75 turns until the first delivery, 150 for the builder and 75 for each reviewer, the plan in a
   conversation with User, the code read. A bound over 200 is stored as sent; the dialog's warning is Gaia's.
2. **The page types of a gate step.** Every gate step carries `whenAGateFails` (`BoardGateFailureActionDocument`,
   `{ kind: 'returns-the-work', atMostTimes }`, 2 by default and at least 1, or `{ kind: 'halts-for-you' }`). Build gates and Review
   gates are `BoardSwitchableGateStepDocument` with `enabled` ("Run build gates", "Run review gates"); Airlock merge holds
   `runMergeGates` ("Run merge gates") and no `enabled`.
3. **The edits.** `save-agent-step` carries `context`, `turnsUntilFirstDelivery`, `howThePlanIsMade`, `boundTurns` and `readsTheCode`
   beside its earlier fields, each `null` to keep the stored value; one sent to a step that does not hold it is refused
   `draft-edit-field-not-of-its-step` at that field. `save-gate-step` carries `whenAGateFails`, `null` to keep it. `set-step-switch`
   takes `build-gates`, `review-gates` and `airlock-merge` beside the approvals; Airlock merge's switch sets "Run merge gates".
4. **Where a refusal falls.** A step's refusal is at `{ row: { kind: 'step', stepKey }, field }`, the field one of the names above,
   `context[<n>]` for a Context entry, and `whenAGateFails` for a gate step's count. A refusal an edit raises at another row, such as
   `delivery-still-read` when a save takes away the one deliverer of a file a hook reads, is at that hook's row; a refused Update is at
   the row and field of the stored draft it falls at.
5. **Page files 6.E changed to compile, for 6.F to accept.** `page/board/testing/PipelineFixture.ts`: `exampleRecordDefinition` gives
   each step the new fields at the forge's defaults (the Context of 1.A section 5.2, the bounds, the plan's way, each gate step on and
   returning the work twice). `page/board/views/pipeline/view/ViewModeModel.spec.ts`: a gate step with no gate keeps its other fields
   (`{ ...base.buildPhase.buildGates, placedGateIds: [] }`). No view reads a new field yet.
