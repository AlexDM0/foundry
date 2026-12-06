# Lines from 9.H to 9.A

Paths are from `apps/forge/`. Each is a removal 9.H left for the last owner, once its reader in 9.E's files has moved.

1. **`TicketHookPointFacts.forecastSteps`** (`src/domain/tracker-model/utils/TicketHookPointViewUtil.ts`): read by no rule since the
   view stands each hook as the Board does. Remove the field once `BoardDocumentAssembly.ts` stops passing it (`lines/9-H-to-9-E.md`
   item 1).
2. **`CodeApprovalAssembly.movePastIsOffered`** (`src/services/hephaestus/CodeApprovalAssembly.ts`): an alias of
   `MoveOffers.approvalMovePastIsOffered` kept for `BoardDocumentAssembly.approvalOf`. Remove it once that reader imports the rule from
   `MoveOffers.ts` (`lines/9-H-to-9-E.md` item 2).
3. **`approval-move-not-offered`** (`BoardRefusal.ts`, its wording, `docs/reference/refusals.md`): every approval a ticket waits at
   now takes the move by hand; it is raised only where the document of a spec's or a plan's approval holds no version, which no wait
   reaches. Remove it with the other refusals no path raises, or keep it as the guard it is.
