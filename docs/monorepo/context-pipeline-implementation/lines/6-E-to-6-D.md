# Lines from 6.E to 6.D

Paths are from `apps/forge/`.

1. **`docs/reference/refusals.md`, the row of `draft-edit-field-not-of-its-step`.** Its cause names only a model or an effort on the
   Ticket step, none on another agent step and a threshold off Re-review or Airlock merge. From forge 7.3 the API also takes
   `turnsUntilFirstDelivery` (Spec, Ticket, Plan), `howThePlanIsMade` (Plan), `boundTurns` (Builder, Reviewer, Re-review) and
   `readsTheCode` (Reviewer, Re-review), and refuses each on a step that does not hold it (`docs/reference/hephaestus-api.md`, "The
   pipeline's draft"). Add them to the cause. The file is 6.D's in this stage (`cut-stage-6.md` section 3).
