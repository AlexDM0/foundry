# Lines from 6.E to 6.O

Gaia's paths are from `apps/gaia/`.

1. **`page/board/views/ticket-artifacts/CodeApprovalModel.spec.ts`**, for 6.O to accept: the case of a bring-up with no Review gates
   built a gate step of a name and its gates alone, which no longer compiles since every gate step carries `whenAGateFails` and Review
   gates `enabled` (`lines/6-E-to-6-F.md` item 2). 6.E changed it to keep the fixture's other fields
   (`{ ...reviewPhase.reviewGates, placedGateIds: [] }`) and changed nothing else.
